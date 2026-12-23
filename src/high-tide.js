import * as T from 'three'
import {mesh,random,staticHalo} from './art.js'
import {lotusPool} from './land.js'
import {v} from './motion.js'
import {weather} from './noise.js'
import {lakebed} from './lakebed.js'
import {pointScale} from './rendering.js'

// Above Lotus Lagoon the tide runs away from the ground.
export function highTide(scene){
  const clock={value:0},crest={value:0}
  const {common,dusk}=scene.userData.firmament??{}
  // Without a sky of its own a scene still has the colour of deep night.
  const sky=dusk??`uniform sampler2D weather;uniform float west;
    vec3 heavens(vec3 ray){return mix(vec3(.03,.05,.2),vec3(.012,.01,.06),abs(ray.y));}`
  const sheet=new T.ShaderMaterial({
    uniforms:{weather:{value:weather()},west:{value:0},...common,time:clock,rise:crest,net:{value:lakebed()}},
    side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
    vertexShader:`uniform float time;varying vec2 coord;varying vec3 place;varying float swell;
      void main(){
        vec3 p=position;
        coord=p.xz;
        float d=dot(coord,coord);
        // The water sags toward the column that feeds it, where the swell
        // is held taut. It stays well above the backs of the whales.
        float throat=exp(-d/11.);
        swell=.46*sin(p.x*.45+time)+.32*sin(p.z*.61+time*.76+p.x*.38);
        p.y+=swell*(1.-.72*throat)-1.*throat;
        vec4 world=modelMatrix*vec4(p,1.);
        place=world.xyz;
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader:sky+`
      varying vec2 coord;varying vec3 place;varying float swell;
      uniform float time,rise;uniform sampler2D net;
      // Turn about the column, faster near it. Two copies half a cycle apart
      // take over from one another, so the water winds without ever tearing.
      vec2 whirl(vec2 q,float d,float phase){
        float a=(phase-.5)*4.6/(1.+.13*d)-.9*log(1.+.4*d);
        float c=cos(a),s=sin(a);
        return mat2(c,s,-s,c)*q*(1.+.09*(phase-.5));
      }
      void main(){
        float d=length(coord);
        vec3 eddy=texture2D(weather,coord*.026+vec2(.014,-.009)*time).rgb-.5;
        float f=sin(coord.x*.73+cos(coord.y*.43-time*.38)*3.+.28*time);
        float g=cos(coord.y*.75+cos(coord.x*.216+time*.59)*5.);
        // Toward its rim the sheet thins, parts into threads and lets go in
        // islands of foam. Stop there before the rest.
        float edge=d+.7*f+.7*g+7.*eddy.r+4.*eddy.g;
        float dissolve=1.-smoothstep(15.,34.,edge);
        if(dissolve<=0.)discard;
        float phase=fract(.055*time),other=fract(phase+.5),swap=abs(2.*phase-1.);
        vec2 a=whirl(coord,d,phase),b=whirl(coord,d,other);
        vec3 wave=mix(texture2D(weather,a*.085+.05*eddy.rg).rgb,texture2D(weather,b*.085+.05*eddy.rg+.37).rgb,swap)-.5;
        vec3 fine=mix(texture2D(weather,a*.27+.09*wave.gb).rgb,texture2D(weather,b*.27+.09*wave.gb+.61).rgb,swap)-.5;
        // The stars beyond are seen through moving water, and swim in it.
        vec3 ray=normalize(place-cameraPosition);
        vec2 tilt=.62*wave.gb+.34*fine.gb+.22*eddy.gb+.05*vec2(f,g);
        vec3 through=heavens(normalize(ray+vec3(tilt.x,-.12,tilt.y)*.62));
        float facing=abs(dot(ray,normalize(vec3(tilt.x,1.,tilt.y))));
        float skin=pow(1.-facing,2.2);
        float thick=1.-smoothstep(3.,26.,d);
        vec3 color=mix(vec3(.02,.075,.27),vec3(.024,.44,.62),clamp(.5+.2*f+.2*g+.9*wave.r,0.,1.));
        color=mix(color,vec3(.2,.13,.5),smoothstep(9.,34.,d)*(.55+.3*eddy.r));
        color=color*(.75+.55*eddy.g+.5*wave.r)+through*vec3(.62,1.,1.16)*(.62+.3*dissolve);
        // Rings travel out from the column across the whole sheet.
        float r=sin(d*2.-time*2.+.7*f+.55*g+1.3*eddy.r+3.*wave.r);
        float crest=pow(.5+.5*r,7.);
        color+=vec3(.05,.34,.46)*crest*(.35+.65*dissolve)*(.5+1.2*wave.g+.5*rise);
        // Moonlight focused by the upper side falls through as a net.
        vec2 q=a*.052+.03*tilt;
        float light=min(texture2D(net,q+.012*time).b,texture2D(net,b.yx*.047-.05*tilt-.009*time).b);
        float web=max(light*1.5,.4*texture2D(net,a*.11+.05*fine.gb).b*(.3+wave.r));
        color+=mix(vec3(.2,.82,.86),vec3(.5,.42,1.),smoothstep(6.,28.,d))*web*(.42+.5*rise+.4*crest);
        // Facets that happen to face the moon shine for a moment.
        float glint=pow(clamp(.62+fine.g+.55*wave.b,0.,1.),14.);
        color+=vec3(.55,.92,1.)*glint*(.5+.4*rise);
        color+=vec3(.22,.72,.78)*pow(max(0.,1.-d/8.),3.)*(.8+.7*wave.g);
        color+=mix(vec3(.06,.3,.42),vec3(.32,.16,.52),smoothstep(8.,28.,d))*skin*(.6+.5*eddy.g);
        // Foam gathers wherever the sheet is about to part.
        float hem=smoothstep(.0,.16,dissolve)*(1.-smoothstep(.2,.62,dissolve));
        float lace=texture2D(net,a*.14+.06*fine.gb+.004*time).b;
        float torn=smoothstep(.05,.5,dissolve+.55*(lace-.32)+.5*fine.r);
        color+=vec3(.34,.56,.86)*hem*lace*(.7+.5*rise);
        float alpha=(.72+.1*thick+.12*eddy.b+.12*skin)*mix(torn,1.,smoothstep(.45,.8,dissolve))*smoothstep(0.,.2,dissolve);
        gl_FragColor=vec4(color,clamp(alpha,0.,.96));
        #include <colorspace_fragment>
      }`
  })
  const geometry=new T.PlaneGeometry(72,72,88,88)
  geometry.rotateX(Math.PI/2)
  const ocean=mesh(scene,geometry,sheet,37,24,-14)
  const spray=new T.ShaderMaterial({
    uniforms:{time:clock,rise:crest,currents:{value:weather()}},transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,forceSinglePass:true,
    vertexShader:`varying vec2 coord;varying float facing;uniform float time;
      void main(){
        coord=uv;
        vec3 p=position;
        float h=uv.y;
        float width=.525+2.2*pow(h,6.)+.137*pow(1.-h,12.);
        width+=.209*sin(uv.x*18.84956+time+h*7.)+.071*cos(uv.x*50.26548+h*19.-time*3.);
        p.x+=.121*sin(h*14.-time*1.42);
        p.z+=.165*cos(h*11.-time*1.16);
        // The flutes turn the wall away from the radius.
        float turn=.627*cos(uv.x*18.84956+time+h*7.)-.568*sin(uv.x*50.26548+h*19.-time*3.);
        vec2 wall=normalize(width*position.xz-turn*vec2(p.z,-p.x));
        p.xz*=width;
        p.x-=11.*pow(1.-h,2.);
        p.z+=3.*pow(1.-h,2.);
        // Seat the open foot just under the surface of the pool.
        p.y-=.1*pow(1.-h,60.);
        // The column leans along its curved centre line. Seen from close
        // by, its walls thin out to nothing where they turn edge-on.
        float lean=(1.-h)/23.;
        vec3 n=normalize(vec3(wall.x,-lean*(22.*wall.x-6.*wall.y),wall.y));
        vec4 mv=modelViewMatrix*vec4(p,1.);
        facing=dot(normalize(normalMatrix*n),normalize(mv.xyz));
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`varying vec2 coord;varying float facing;uniform float time,rise;uniform sampler2D currents;
      void main(){
        vec2 uv=vec2(coord.x+sin(13.*coord.y-time)*.014,coord.y*1.19-.273*time);
        vec3 stream=texture2D(currents,uv).rgb;
        vec2 bent=uv*vec2(3.,2.)+.049*stream.gb;
        float trace=texture2D(currents,bent).r;
        float s=sin(75.4*coord.x+1.56*cos(coord.y*10.-time))+cos(coord.x*169.65+sin(coord.y*15.-time*2.));
        float v=cos(148.*coord.y-14.*time+sin(coord.x*18.85)*5.);
        float stripe=pow(max(0.,trace*.766+stream.g*.58),3.);
        float thread=.047+.062*s+.036*v+.147*stripe+.106*stream.r;
        // Bright cords wind up the column between the flutes, each with
        // beads of water racing along it.
        float wind=coord.x*18.84956+coord.y*21.-time*1.7+3.*stream.g;
        float cord=pow(.5+.5*cos(wind),22.),twin=pow(.5+.5*cos(1.6667*wind+1.7),34.);
        float bead=smoothstep(.55,.95,.5+.5*sin(coord.y*92.-time*7.+4.*stream.r));
        thread+=(.2*cord+.13*twin)*(.45+.75*bead)*(.5+stream.r);
        // Churned foam where the column leaves the pool. It hugs the waterline:
        // both walls add their light to a pool that is already bright.
        thread+=.16*(1.-smoothstep(0.,.016,coord.y))*(.6+.8*stream.g);
        // Broken water climbs a little way up from the foot, in tongues.
        thread+=.2*(1.-smoothstep(.0,.13,coord.y+.16*trace))*smoothstep(.42,.75,trace+.2*stream.b);
        float opacity=(1.-smoothstep(.9,1.,coord.y+.05*stream.r))*(.68+.32*rise);
        // From across the island the column keeps its bright fluted outline.
        float close=1.-smoothstep(16.,44.,1./gl_FragCoord.w);
        float turned=abs(facing),body=mix(1.,1.2*smoothstep(.02,.6,turned),close);
        vec3 shade=mix(vec3(.282,.34,.913),vec3(.153,.813,1.),stream.g);
        // The rim of the water parts the light a little, red to the outside.
        float rim=turned+.22*(trace-.5);
        vec3 split=vec3(1.-smoothstep(.0,.2,abs(rim-.2)),1.-smoothstep(.0,.2,abs(rim-.33)),1.-smoothstep(.0,.22,abs(rim-.47)));
        shade+=split*vec3(.62,.34,.4)*(.35+.65*close);
        gl_FragColor=vec4(shade,max(.0,thread)*opacity*body);
        #include <colorspace_fragment>
      }`
  })
  const plume=mesh(scene,new T.CylinderGeometry(1,1,23,40,60,true),spray,37,12.5,-14)
  // Its foot and spray drift outside the undeformed cylinder's bounds.
  plume.geometry.boundingSphere=new T.Sphere(v(-4.5,0,1.5),17.2)
  scene.add(droplets(clock,crest),moonbow(clock,crest))
  staticHalo(scene,37,23,-14,16,0x6deafa,.74)
  let last=0
  return (t,camera,s)=>{
    const dt=t-last;last=t
    crest.value=T.MathUtils.damp(crest.value,s.quest.nursery?1:0,2,dt)
    clock.value+=dt*(1+.89*crest.value)
    ocean.scale.set(1+.3*crest.value,1+.2*crest.value,1+.32*crest.value)
  }
}

// The first drops wind up around the column. The next rise from the whole
// pool like slow rain going home, and the last wander under the rim of the
// sheet, where it is letting go.
export const drops={column:294,pool:190,rim:170}
function droplets(time,rise){
  const first=random(8727),more=random(33191),count=drops.column+drops.pool+drops.rim
  const foam=new T.BufferGeometry()
  const seeds=Float32Array.from({length:count*3},(_,i)=>i<drops.column*3?first():more())
  foam.setAttribute('position',new T.BufferAttribute(seeds,3))
  foam.setAttribute('course',new T.BufferAttribute(Float32Array.from({length:count},(_,i)=>i<drops.column?0:i<drops.column+drops.pool?1:2),1))
  foam.boundingSphere=new T.Sphere(v(35,14,-13),31)
  const dew=new T.Points(foam,new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{time,rise,pointScale},vertexShader:`
      attribute float course;
      uniform float time,rise,pointScale;
      varying float opacity,stretch;
      void main(){
        float h,size;
        vec3 drop;
        if(course<.5){
          h=fract(position.y+time*(.13+.11*position.x));
          float angle=6.283*position.z+7.*h-time*.63;
          float r=(.439+position.x*1.061)*(1.+1.45*pow(h,6.)+.53*pow(1.-h,9.));
          drop=vec3(37.,1.,-14.)+vec3(-11.,0.,3.)*(1.-h)*(1.-h);
          drop+=vec3(r*sin(angle),23.*h,r*cos(angle));
          size=72.*(.36+position.x);
          opacity=(.443+.331*rise)*(.727+.26*sin(7.*time+angle))*smoothstep(.0,.061,h)*(1.-smoothstep(.91,1.,h));
          stretch=1.;
        }else if(course<1.5){
          // A drop swells on the surface, lets go and gathers speed.
          h=fract(position.y+time*(.075+.05*position.x));
          float angle=6.283*position.z+.8*h,r=${(lotusPool.r-.35).toFixed(2)}*sqrt(position.x);
          float up=max(0.,h-.16)/.84;
          r*=1.-.55*up*up;
          drop=vec3(${lotusPool.x.toFixed(1)}+r*sin(angle)+2.6*up*up*up,${(lotusPool.y+.02).toFixed(3)}+9.*up*up,${lotusPool.z.toFixed(1)}+r*cos(angle)-.7*up*up*up);
          size=46.*(.5+fract(position.x*7.3))*smoothstep(0.,.16,h);
          opacity=(.5+.3*rise)*(1.-smoothstep(.55,1.,h));
          stretch=1.+1.3*up;
        }else{
          h=fract(position.y+time*(.03+.02*position.x));
          float angle=6.283*position.z+.035*time*(1.5-position.x),r=11.+21.*position.x;
          drop=vec3(37.+r*sin(angle),20.6+4.6*h+.7*sin(3.*angle),-14.+r*cos(angle));
          size=88.*(.4+fract(position.x*5.7));
          opacity=(.34+.3*rise)*(.6+.4*sin(1.7*time+30.*position.z))*smoothstep(0.,.3,h)*(1.-smoothstep(.7,1.,h));
          stretch=1.2;
        }
        vec4 view=modelViewMatrix*vec4(drop,1.);
        gl_Position=projectionMatrix*view;
        gl_PointSize=pointScale*clamp(size/-view.z,1.,21.);
      }`,
    fragmentShader:`
      varying float opacity,stretch;
      void main(){
        vec2 d=(gl_PointCoord-.5)*vec2(1.369*stretch,.956);
        float r=length(d);
        // A bright bead with a softer shell and a highlight on its shoulder.
        float bead=.72*(1.-smoothstep(.039,.45,r))+.5*(1.-smoothstep(.0,.12,length(d-vec2(-.1,-.12))));
        gl_FragColor=vec4(mix(vec3(.3,.86,1.),vec3(.8,1.,1.),bead*bead),opacity*bead);
        #include <colorspace_fragment>
      }`
  }))
  dew.name='Lotus Lagoon · rising drops'
  return dew
}

// Mist hangs about the foot of the column. Moonlight bends in it twice, in
// a bow over the pool and a fainter one outside with its colours reversed.
function moonbow(time,rise){
  const g=new T.PlaneGeometry(13,8,1,1)
  g.translate(0,4,0)
  g.boundingSphere=new T.Sphere(v(0,4,0),8)
  const veil=new T.Mesh(g,new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    uniforms:{time,rise,currents:{value:weather()}},
    vertexShader:`varying vec2 at;varying float range;
      void main(){
        at=position.xy;
        vec3 foot=(modelMatrix*vec4(0.,0.,0.,1.)).xyz;
        // It turns about its own upright to face whoever looks at it.
        vec2 eye=normalize(cameraPosition.xz-foot.xz+1e-4);
        vec3 p=foot+vec3(eye.y,0.,-eye.x)*position.x+vec3(0.,position.y,0.);
        range=length(cameraPosition-foot);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`varying vec2 at;varying float range;uniform float time,rise;uniform sampler2D currents;
      vec3 spectrum(float t){
        return clamp(vec3(1.4-2.6*abs(t-.96),1.15-2.7*abs(t-.55),1.1-2.6*abs(t-.12)),0.,1.)*smoothstep(-.12,.1,t)*(1.-smoothstep(.95,1.15,t));
      }
      void main(){
        vec3 mist=texture2D(currents,at*vec2(.055,.035)-vec2(.006,.021)*time).rgb;
        vec3 wisp=texture2D(currents,at*vec2(.16,.09)+.08*mist.gb-vec2(-.01,.046)*time).rgb;
        float density=smoothstep(.36,.74,.55*mist.r+.45*wisp.r+.12*wisp.g);
        vec2 q=at-vec2(0.,.3);
        float r=length(q),inside=smoothstep(0.,.9,at.y)*(1.-smoothstep(4.8,6.4,abs(at.x)))*(1.-smoothstep(6.6,8.,at.y));
        vec3 color=spectrum((r-3.5)/.86)*.2+spectrum((5.55-r)/1.)*.06;
        // Moonlight is nearly white, and so is what it is made of.
        color=mix(color,vec3(dot(color,vec3(.34))),.32)*(.4+.9*density);
        // Bright water smoke at the foot, thinning as it climbs.
        float smoke=density*exp(-.62*at.y-.16*at.x*at.x)*smoothstep(.02,.5,at.y);
        color+=vec3(.22,.55,.68)*smoke*.42;
        float show=inside*(1.-smoothstep(26.,60.,range))*smoothstep(3.2,7.5,range);
        gl_FragColor=vec4(color,show*(.62+.38*rise)*(.86+.14*sin(.4*time)));
        #include <colorspace_fragment>
      }`
  }))
  veil.name='Lotus Lagoon · moonbow'
  veil.position.set(lotusPool.x-1,lotusPool.y,lotusPool.z)
  return veil
}
