import * as T from 'three'
import {tileSurface} from './visibility.js'
import {seaLevel,globe} from './world.js'
import {mesh,random,rgb} from './art.js'
import {tau} from './motion.js'
import {cloudBanks} from './clouds.js'
import {weather} from './noise.js'
import {horizonProjection} from './firmament.js'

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
  const m=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false})
  m.onBeforeCompile=program=>{
    program.uniforms.stoneField={value:weather()}
    program.vertexShader='varying vec3 ridge;\n'+program.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      ridge=position;`).replace('#include <project_vertex>',`
      #include <project_vertex>
      ${horizonProjection}`)
    program.fragmentShader='uniform sampler2D stoneField; varying vec3 ridge;\n'+program.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 slope=ridge.xz*.121+vec2(ridge.y*.04,ridge.y*.17);
      vec3 fleck=texture2D(stoneField,slope*.184).rgb-.5;
      vec3 normal=normalize(cross(dFdx(ridge),dFdy(ridge)));
      float bevel=smoothstep(.106,.24,fleck.x+.31*fleck.y+.14*normal.x);
      float exposure=dot(vec3(.65,.66,.35),normal);
      outgoingLight*=1.+.34*exposure*smoothstep(-2.,8.,ridge.y);
      outgoingLight*=1.+.23*fleck.x+.179*bevel*smoothstep(4.,14.,ridge.y);
      // The last light catches high, upward-facing bands of rock.
      float cap=smoothstep(11.,22.,ridge.y+fleck.b*9.+3.*normal.y);
      outgoingLight+=vec3(.102,.085,.146)*cap*smoothstep(.09,.78,normal.y+fleck.g*.59);
      #include <opaque_fragment>`)
  }
  // The far ridges come after the water (9, 10) and before the sky (16).
  const ridge=mesh(scene,g,m)
  ridge.renderOrder=12
  const cull=tileSurface(ridge,68)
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
        float limit=height-.49*billow.r-.22*cover;
        // On the island rims the chase camera can pass through the near
        // curtain. Feather it away before it can wash across the lens.
        float haze=(1.-smoothstep(-.13,.548,limit))*smoothstep(0.,.27,height);
        haze*=smoothstep(3.,19.,distance(cameraPosition,place));
        vec3 tint=mix(vec3(.244,.194,.437),vec3(.972,.533,.488),west);
        gl_FragColor=vec4(tint*(.85+.36*cover),haze*(.154+.156*west+.145*billow.g));
        #include <colorspace_fragment>
      }`
  })
  for(const [r,y,h] of [[179,4,24],[148,2.41,14]]){
    const veil=mesh(scene,g,m,globe.x,y,globe.z,r,h,r)
    veil.renderOrder=-10
  }
}
export function outerLands(scene){
  const cull=mountains(scene)
  const clock={value:0}
  seaMist(scene,clock)
  const clouds=cloudBanks(scene)
  return (t,camera)=>{clock.value=t;clouds(t);cull(t,camera)}
}
