import * as T from 'three'
import {tileSurface} from './visibility.js'
import {seaLevel,globe} from './world.js'
import {elevation,tide,waterLevel} from './land.js'
import {brass,pearl,spot} from './isles.js'
import {mistBanks,sunBeams} from './atmosphere.js'
import {parkTrees} from './vesper.js'
import {mesh,random,rgb} from './art.js'
import {tau} from './motion.js'
import {cloudBanks} from './clouds.js'
import {weather} from './noise.js'
import {horizonProjection} from './firmament.js'
import {pointScale} from './rendering.js'

// The two outer ranges sit beyond the outlying towns. A closer crescent of
// broken foothills backs the open western lake. Every seam is periodic.
const {smoothstep:fade,lerp}=T.MathUtils
function mountains(scene){
  const pos=[],ind=[],col=[],rnd=random(275)
  // Sample a continuous 2-D landscape. Crests fork at different depths
  // instead of extruding one jagged silhouette straight to sea level.
  const grid=Float32Array.from({length:16384},()=>rnd())
  const cell=(x,z)=>grid[(x&127)+((z&127)<<7)]
  function hill(x,z){
    const i=Math.floor(x),j=Math.floor(z),a=fade(x-i,0,1),b=fade(z-j,0,1)
    return lerp(lerp(cell(i,j),cell(i+1,j),a),lerp(cell(i,j+1),cell(i+1,j+1),a),b)
  }
  function range(distance,resolution,depth,base,amplitude,i){
    const span=pos.length/3,rows=13,offset=i*81.3
    for(let n=0;n<resolution;n++){
      const a=n*tau/resolution,dx=Math.sin(a),dz=Math.cos(a)
      const sun=fade(-dx-.24*dz,.842,1.024)
      const west=fade(-dx-.132*dz,.39,.88)
      const gap=hill(dx*6+offset,dz*6)
      const crest=1-Math.abs(.78*Math.sin(a*6+offset)+.173*Math.sin(a*11-i))
      const shoulder=.042*Math.sin(a*5+offset)+.053*Math.cos(a*13+i)
      const shade=rgb([0x7464a9,0x42396e,0x322f59][i]).lerp(rgb([0xe0939f,0x9f597d,0x5b3866][i]),west)
      const high=rgb(0xbdbcf6).lerp(rgb(0xffc790),west)
      const low=rgb(0x8b79be).lerp(rgb(0xf39c99),west)
      const thickness=i===2?fade(-dx,.593,.862):1.
      for(let k=0;k<=rows;k++){
        const f=k/rows
        const r=distance*(1+shoulder)+depth*(f-1)
        const x=globe.x+dx*r,z=globe.z+dz*r
        const u=x*.043+offset,w=z*.043
        const big=hill(u,w),grain=hill(u*2.93,w*2.93)
        const vein=hill(u*7.97,w*7.97)
        // Knolls and saddles keep the nearest skyline from running level.
        const knoll=i===2?.5*(grain-.5)+.4*(hill(u*1.71+9.3,w*1.71+4.1)-.5):0
        const peak=.68*crest+.5*gap+.41*big+.244*grain+.116*vein-.6+knoll
        const height=base+amplitude*(peak-.56*sun)
        const stratum=Math.pow(Math.sin(f*Math.PI*.8),1.37)
        const bottom=seaLevel(x,z)-2.1
        const y=lerp(bottom,Math.max(bottom,height),stratum*thickness)
        pos.push(x,y,z)
        const air=1-fade(y,-4.6,6.1+i*.35)
        const facing=fade(grain+.52*big+.19*vein,.45,1.4)
        const top=fade(y,2,base+.84*amplitude)
        const tint=shade.clone().lerp(high,top*(.08+.48*facing))
          .multiplyScalar(.74+.16*big+.3*facing+.075*vein)
        if(i===2){
          // The foothills are close enough to show their folds, and the
          // sun behind the giant still finds the crest beside its gap.
          const lit=Math.exp(-(((f-.625)/.07)**2))*fade(y-bottom,2.6,4.6)
          tint.multiplyScalar(lerp(.58,1.25,fade(.7*grain+.3*vein,.28,.72))).lerp(low,air*.68)
            .lerp(high,lit*.58*west*(.45+.55*fade(-dx-.24*dz,.5,.95)))
        }else tint.lerp(low,air*.882)
        col.push(tint.r,tint.g,tint.b)
        if(k){
          const u=span+n*(rows+1)+k,w=span+((n+1)%resolution)*(rows+1)+k
          ind.push(u-1,w-1,u,w-1,w,u)
        }
      }
    }
  }
  range(266,1024,46,4.85,19.6,0)
  range(206,880,40,.23,9.5,1)
  range(137,608,31,.32,5.3,2)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('color',new T.Float32BufferAttribute(col,3))
  g.setIndex(ind)
  // The painted colours already hold the shade of each fold. True slopes let
  // the late sun and the sky find them again, pixel by pixel.
  g.computeVertexNormals()
  const m=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false})
  m.onBeforeCompile=program=>{
    program.uniforms.stoneField={value:weather()}
    program.vertexShader='varying vec3 ridge,slopes; varying float rise;\n'+program.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      ridge=position;
      slopes=normal.y<0.?-normal:normal;
      float beyond=max(0.,length(position.xz-vec2(${globe.x.toFixed(1)},${globe.z.toFixed(1)}))-${globe.coast.toFixed(1)});
      rise=position.y+beyond*beyond/${(2*globe.radius).toFixed(1)};`).replace('#include <project_vertex>',`
      #include <project_vertex>
      ${horizonProjection}`)
    program.fragmentShader='uniform sampler2D stoneField; varying vec3 ridge,slopes; varying float rise;\n'+program.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 plan=ridge.xz-vec2(${globe.x.toFixed(1)},${globe.z.toFixed(1)});
      float away=length(plan);
      vec2 bearing=plan/away;
      // Nought on the foothills, one on the middle range, two on the giants.
      float rank=smoothstep(150.,185.,away)+smoothstep(222.,238.,away);
      vec2 slope=ridge.xz*.121+vec2(ridge.y*.04,ridge.y*.17);
      vec3 fleck=texture2D(stoneField,slope*.184).rgb-.5;
      vec3 fold=texture2D(stoneField,ridge.xz*.0061+vec2(0.,ridge.y*.0049)).rgb-.5;
      // Gullies run down from the crest, finer the closer the range. Whole
      // turns of the field keep them seamless all the way round.
      float turns=rank<.5?9.071831:rank<1.5?7.002817:5.092958;
      float gully=texture2D(stoneField,vec2(atan(bearing.x,-bearing.y)*turns,rise*.006+.17*fold.g)).r-.5;
      vec3 normal=normalize(slopes+vec3(fold.x+.5*fleck.x,.3*fleck.g,fold.y+.5*fleck.y)*1.15+gully*vec3(-bearing.y,0.,bearing.x)*2.6);
      float bevel=smoothstep(.106,.24,fleck.x+.31*fleck.y+.14*normal.x);
      float exposure=dot(vec3(.65,.66,.35),normal);
      outgoingLight*=1.+.2*exposure*smoothstep(-2.,8.,ridge.y);
      outgoingLight*=1.+.23*fleck.x+.36*gully+.179*bevel*smoothstep(4.,14.,ridge.y);
      // Away from the sunset the ranges are night-blue rock and old snow.
      float sunset=smoothstep(.2,.86,-bearing.x-.132*bearing.y);
      float key=max(0.,dot(normal,normalize(vec3(-.9,.34,-.27))));
      float sky=.5+.5*normal.y;
      float line=rise+fleck.b*13.+22.*gully+9.*fold.r;
      float snow=smoothstep(27.,43.,line+rank*4.)*smoothstep(.3,.56,normal.y+.5*fleck.g+.9*gully+.1)*smoothstep(.6,1.3,rank);
      // Dark firs climb the lower slopes and thin out toward the bare rock.
      float firs=texture2D(stoneField,vec2(atan(bearing.x,-bearing.y)*turns*2.,rise*.034+.3*fold.r)).r-.5;
      float wood=smoothstep(-.12,.2,firs+.5*gully+.3*fold.g)*(1.-smoothstep(14.,26.,rise));
      vec3 rock=mix(vec3(.05,.036,.115),vec3(.115,.074,.215),clamp(.5+fleck.x+1.4*gully,0.,1.));
      rock=mix(rock,vec3(.017,.02,.062),.72*wood);
      vec3 hills=mix(rock*(.5+.9*sky),vec3(.15,.17,.43)*(.22+.95*sky*sky),snow);
      // The highest snow still sees the sun and blushes with it.
      hills+=mix(rock*2.4,vec3(1.),snow)*vec3(.72,.27,.33)*key*key*1.5*smoothstep(14.,46.,rise)*(.3+.7*snow);
      // Air settles in the valleys, each range paler than the one before.
      float pool=exp(-max(0.,rise-1.5*rank)/(3.6+3.4*rank))*(.72+1.1*fold.b);
      hills=mix(hills,mix(vec3(.13,.082,.3),vec3(.18,.115,.38),.5*rank),clamp(.04+.13*rank+.85*pool,0.,1.));
      outgoingLight=mix(hills,outgoingLight,sunset);
      // The last light catches high, upward-facing bands of rock.
      float cap=smoothstep(11.,22.,ridge.y+fleck.b*9.+3.*normal.y);
      outgoingLight+=vec3(.102,.085,.146)*cap*smoothstep(.09,.78,normal.y+fleck.g*.59)*sunset;
      #include <opaque_fragment>`)
  }
  // The far ridges come after the water (9, 10) and before the sky (16).
  const ridge=mesh(scene,g,m)
  ridge.renderOrder=12
  const cull=tileSurface(ridge,68)
  hearths(scene,pos)
  const view={projectionMatrix:new T.Matrix4()}
  return (t,camera)=>{
    // Cull the source ridges before depth compression, keeping the original
    // side planes. The temporary projection never changes the play camera.
    view.matrixWorldInverse=camera.matrixWorldInverse
    const p=view.projectionMatrix.copy(camera.projectionMatrix).elements
    p[10]=-(490+camera.near)/(490-camera.near)
    p[14]=-980*camera.near/(490-camera.near)
    cull(t,view)
  }
}

// Somebody lives up there. A few windows, each on a slope of the middle range
// or the foothills, away from the glare of the sunset.
function hearths(scene,pos){
  const rnd=random(60413),spots=[],hue=[],dot=new T.Color()
  for(let tries=0;tries<900&&spots.length<3*34;tries++){
    const near=rnd()<.3,first=near?(1024+880)*14:1024*14
    const n=Math.floor(rnd()*(near?608:880)),k=4+Math.floor(rnd()*4),i=3*(first+n*14+k)
    const [x,y,z]=[pos[i],pos[i+1],pos[i+2]],r=Math.hypot(x-globe.x,z-globe.z)
    const above=y-seaLevel(x,z),lift=rnd(),shade=rnd()
    if(above<2.4||above>20||-(x-globe.x)/r>.35)continue
    spots.push(x-(x-globe.x)/r*1.2,y+.7+lift*.8,z-(z-globe.z)/r*1.2)
    dot.set(shade<.78?0xffa348:0x8fd9ff).multiplyScalar(.55+.45*lift)
    hue.push(dot.r,dot.g,dot.b)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(spots,3))
  g.setAttribute('color',new T.Float32BufferAttribute(hue,3))
  const lights=new T.Points(g,new T.ShaderMaterial({
    uniforms:{pointScale},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`uniform float pointScale;attribute vec3 color;varying vec3 tint;void main(){
      tint=color;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      gl_PointSize=pointScale*(5.+900./gl_Position.w);
      ${horizonProjection}
    }`,
    fragmentShader:`varying vec3 tint;void main(){
      float r=length(gl_PointCoord-.5)*2.;
      gl_FragColor=vec4(tint*(1.6*exp(-22.*r*r)+.3*exp(-4.*r)),1.-smoothstep(.6,1.,r));
      #include <colorspace_fragment>
    }`
  }))
  lights.name='Mountain hearths'
  lights.frustumCulled=false
  scene.add(lights)
}

function seaMist(scene,clock){
  const g=new T.CylinderGeometry(1,1,1,144,1,true)
  const m=new T.ShaderMaterial({
    uniforms:{clock,eddy:{value:weather()}},side:T.BackSide,transparent:true,depthWrite:false,
    vertexShader:`
      varying float height;
      varying vec3 place;
      void main(){
        height=position.y+.5;
        place=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(place,1.);
      }`,
    fragmentShader:`
      uniform float clock;
      uniform sampler2D eddy;
      varying float height;
      varying vec3 place;
      void main(){
        vec2 p=(place.xz+vec2(2.,29.))*.009;
        vec3 billow=texture2D(eddy,p+vec2(.0013*clock,.23*height)).rgb;
        float cover=texture2D(eddy,p*3.3+vec2(.0022*clock,.51*height)+.063*billow.gb).r;
        float west=smoothstep(.37,.88,-normalize(p).x);
        float limit=height-.62*billow.r-.3*cover;
        // On the island rims the chase camera can pass through the near
        // curtain. Feather it away before it can wash across the lens.
        float haze=(1.-smoothstep(-.13,.548,limit))*smoothstep(0.,.27,height);
        haze*=smoothstep(3.,19.,distance(cameraPosition,place));
        // Denser drifts catch more of the sky, so the banks have tops.
        haze*=.4+1.1*smoothstep(.22,.66,.6*billow.g+.5*cover);
        vec3 tint=mix(mix(vec3(.15,.1,.33),vec3(.3,.23,.52),height+.3*cover),vec3(.972,.533,.488),west);
        gl_FragColor=vec4(tint*(.8+.45*cover),haze*(.17+.14*west+.15*billow.g));
        #include <colorspace_fragment>
      }`
  })
  for(const [r,y,h] of [[179,4,24],[148,2.41,14]]){
    const veil=mesh(scene,g,m,globe.x,y,globe.z,r,h,r)
    veil.renderOrder=-10
  }
}
// Where the evening mist gathers: the western lake, the pond, the lagoon and
// the low lawns, then the gardens and pools of both cities and the straits
// between them.
function eveningMist(scene,clock){
  const rnd=random(41809),banks=[]
  const bank=(x,y,z,w,strength=1)=>banks.push([x,y,z,w*(.85+.3*rnd()),1.5+1.3*rnd(),rnd()<.5?-.7-rnd()*.5:.7+rnd()*.5,strength])
  for(const [x,z,w,strength] of [[-34,-27,20],[-45,-13,24],[-54,-35,28],[-31,-39,16],[-42,-50,24],[-63,-19,30],
    [-25,-21,15,.8],[-5,2,9,.7],[28,-10,13,.8],[12,9,12,.6],[9,-17,12,.55],[25,-45,14,.6],[-7,-41,12,.6],[-12,-22,12,.5],
    [55,-22,30],[50,2,30],[58,-52,34],[18,-86,34],[-14,-93,34],[-42,-78,32]]){
    const ground=elevation(x,z)
    bank(x,Math.max(ground,waterLevel(x,z)??tide,tide)+.02,z,w,strength)
  }
  for(const [city,places] of [[brass,[[-14,-6],[9,8],[15,-3],[-5,-15],[-20,-14]]],[pearl,[[-21,-7],[-10,14],[8,-4],[17,7],[-2,-15]]]])
    for(const [u,w] of places){
      const p=spot(city,u,w)
      bank(p.x,p.y+.02,p.z,12,.6)
    }
  mistBanks(scene,banks,clock)
}

// Three beams through every wisteria, and a few between the roofs of the town.
function lowSun(scene,clock){
  const rnd=random(27653),beams=[]
  const beam=(x,z,length,width,strength)=>beams.push([x,Math.max(elevation(x,z),waterLevel(x,z)??-9)+.05,z,length,width,strength])
  for(const [x,z,s,sign=1] of parkTrees){
    // The crown hangs over the side the trunk leans to. Light comes from the
    // north-west and lands beyond it.
    for(const across of [-2.6,.3,2.9]){
      const past=.6+1.6*rnd(),u=across*s+rnd()-.5
      beam(x+sign*1.5*s+.61*past+.79*u,z+.79*past-.61*u,7.5+2.5*rnd(),.9+1.1*rnd(),.7+.5*rnd())
    }
  }
  for(const [x,z] of [[3,-27],[8.5,-31],[-7,-28],[-13,-43],[13,-47],[17,-32],[24,-26],[-17,-37],[4,-42],[29,-38]])
    beam(x,z,10+3*rnd(),1.5+1.2*rnd(),.55+.35*rnd())
  sunBeams(scene,beams,clock)
}

export function outerLands(scene){
  const cull=mountains(scene)
  const clock={value:0}
  seaMist(scene,clock)
  eveningMist(scene,clock)
  lowSun(scene,clock)
  const clouds=cloudBanks(scene)
  return (t,camera)=>{clock.value=t;clouds(t);cull(t,camera)}
}
