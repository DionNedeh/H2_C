import * as T from 'three'
import {weather,reads} from './noise.js'
import {lakebed} from './lakebed.js'
import {tileSurface} from './visibility.js'
import {chart,shoreWaves} from './shoals.js'

// The strip of ground the lake wets and leaves again. It is the terrain's own
// triangles along each waterline, drawn once more as a film: a sheet of water
// runs up the sand with every wave, a hem of foam rides its edge, and both
// sink away and leave lace and dark sand behind them.
export const strandWidth=1.15
// How far a wave climbs differs from one stretch of sand to the next, in
// turns of the shared noise per metre. Read as finely as the bubbles are, the
// difference cuts a row of sharp teeth into the hem wherever the sand is flat.
export const tongues=.037
export function strandIndex(index,reach,wet,width=strandWidth){
  const kept=[]
  for(let i=0;i<index.length;i+=3){
    const a=index[i],b=index[i+1],c=index[i+2]
    const low=Math.min(reach[a],reach[b],reach[c]),high=Math.max(reach[a],reach[b],reach[c])
    // Past the coast the drawn ground plunges below the sea.
    if(high< -width||low>.05||Math.max(wet[a],wet[b],wet[c])>.4)continue
    kept.push(a,b,c)
  }
  return kept
}
export function strand(scene,land,{map,reach,wet},clock){
  const {columns,x,z,step}=chart,{position,normal}=land.attributes
  // The two ponds are left out. Stones and foam of their own ring those.
  const kept=strandIndex(land.index.array,reach,wet).filter((_,i,all)=>{
    const k=all[i-i%3],u=x+k%columns*step,w=z+Math.floor(k/columns)*step
    return Math.hypot(u+4.5,w-2)>5.2&&Math.hypot(u-27,w+11)>5.2
  })
  // Copy the vertices as they stand, so that both draws agree to the bit.
  const place=new Map(),points=[],normals=[]
  const index=kept.map(k=>{
    if(!place.has(k)){
      place.set(k,place.size)
      points.push(position.getX(k),position.getY(k),position.getZ(k))
      normals.push(normal.getX(k),normal.getY(k),normal.getZ(k))
    }
    return place.get(k)
  })
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  g.setIndex(index)
  const west=scene.userData.firmament?.common.west??{value:0}
  const material=new T.ShaderMaterial({
    uniforms:{clock,west,shoals:{value:map},eddy:{value:weather()},net:{value:lakebed()}},
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1.5,polygonOffsetUnits:-3,
    vertexShader:`
      varying vec3 place;varying float fall,range;
      void main(){
        place=position;
        fall=length(normal.xz)/max(normal.y,.05);
        vec4 view=modelViewMatrix*vec4(position,1.);
        range=length(view.xyz);
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:shoreWaves+reads+`
      varying vec3 place;varying float fall,range;
      uniform float clock,west;
      uniform sampler2D shoals,eddy,net;
      void main(){
        vec2 p=place.xz,px=dFdx(p),py=dFdy(p);
        float inland=-texture2D(shoals,survey(p)).r;
        vec3 n=texture2D(eddy,p*.31).rgb-.5;
        // A wave runs far up a flat strand and hardly at all up a steep one.
        float tongue=texture2D(eddy,p*${tongues}).b-.5;
        float extent=clamp(.052/max(fall,.02),.13,.92)*(.82+.8*tongue);
        // No wave has ever reached this far, and the rest would come to nothing.
        if(inland>max(1.12*extent+.1-.24*n.g,extent+.09*abs(n.r)+.07)){gl_FragColor=vec4(0.);return;}
        float phase=surge(p,clock);
        // Quick to climb and slow to drain, as the sand takes its share.
        float turn=fract(phase/6.283185);
        float run=smoothstep(0.,.36,turn)*(1.-smoothstep(.4,1.,turn));
        float edge=extent*(.1+.9*run)+.09*n.r;
        float d=inland-edge;
        float film=1.-smoothstep(-.06,.012,d);
        float soaked=1.-smoothstep(.72*extent,1.12*extent+.1,inland+.24*n.g);
        // Just after it has drained the sand is darkest, and shines a little.
        float fresh=(1.-smoothstep(extent*.86,extent*1.02,inland+.09*n.r))*(1.-film)*smoothstep(.4,.5,turn);
        // Two sizes of bubble, pulled about by the same eddies as the water.
        vec2 drawn=p+.34*n.gb+.12*n.r;
        float mesh=mix(readLong(net,drawn*.83,px*.83,py*.83).b,readLong(net,drawn.yx*1.71+.3,px.yx*1.71,py.yx*1.71).b,.38+.5*n.g);
        float hem=(1.-smoothstep(.0,.05+.03*run,abs(d+.02)))*(.55+.75*mesh)*smoothstep(.02,.14,run+.3*n.b);
        // The lace it leaves at its highest reach thins until the next wave.
        float left=extent+.09*n.r-inland;
        float lace=smoothstep(.22,.55,mesh)*smoothstep(-.01,.02,left)*(1.-smoothstep(.07,.34,left))
          *smoothstep(.38,.5,turn)*(1.-smoothstep(.62,1.,turn));
        // Bubbles trail a little way behind the front and are gone.
        float bubble=film*smoothstep(.22,.6,mesh)*smoothstep(-.42,-.03,d)*(.16+.5*run)*smoothstep(-.2,.2,n.b);
        float foam=clamp(hem+.7*lace+bubble,0.,1.);
        // The film goes on mirroring the sky where the lake leaves off, more
        // the lower one looks across it, and thins out toward its front.
        vec3 ray=normalize(cameraPosition-place);
        float mirror=.05+.8*pow(1.-clamp(ray.y+.5*n.g*(.3+run),0.,1.),2.9);
        vec3 water=mix(vec3(.05,.13,.2),vec3(.2,.16,.24),west)+mix(vec3(.05,.06,.2),vec3(.5,.31,.42),west)*mirror;
        water+=mix(vec3(.05,.14,.15),vec3(.2,.13,.12),west)*smoothstep(.25,.7,mesh)*(.4+n.b);
        float thin=smoothstep(.0,.3,-d+.1*n.b)*(1.-.75*smoothstep(.1,.8,inland));
        vec3 white=mix(vec3(.36,.55,.68),vec3(.83,.64,.66),west);
        float shade=.5*soaked+.14*fresh;
        float cover=max(shade*(1.-.45*film),film*(.14+.4*thin+.3*mirror));
        vec3 color=mix(vec3(.012,.012,.024),water,film*.85+.12*fresh);
        float alpha=mix(cover,1.,.74*foam);
        color=mix(color,white,.74*foam/max(alpha,.001));
        gl_FragColor=vec4(color,alpha*(1.-smoothstep(38.,58.,range)));
        #include <colorspace_fragment>
      }`
  })
  const film=new T.Mesh(g,material)
  film.name='Vesper · strand'
  film.renderOrder=-4
  scene.add(film)
  return tileSurface(film,20,0,null,{value:58})
}
