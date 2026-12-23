import * as T from 'three'
import {mesh,texture} from './art.js'
import {chapter,floats,shell} from './almanac.js'
import {elevation} from './land.js'
import {tau} from './motion.js'
import {lakebed} from './lakebed.js'

// A single glazed tile for the whole trail. The ray's nose points to
// the next nursery pool, and the long tail marks the way back to shore.
function mosaic(){
  const map=texture(256,c=>{
    c.translate(128,128)
    const water=c.createRadialGradient(0,-22,0,0,0,128)
    for(const [stop,tint] of [[0,'#54bece'],[.6,'#296db0'],[.78,'#302856'],[1,'#322349']])
      water.addColorStop(stop,tint)
    c.fillStyle=water;c.fillRect(-128,-128,256,256)
    const ring=(r,tint,w)=>{
      c.beginPath();c.arc(0,0,r,0,tau)
      c.strokeStyle=tint;c.lineWidth=w;c.stroke()
    }
    for(let k=0;k<24;k++){
      c.save();c.rotate(k*tau/24)
      c.fillStyle=['#ecc495','#ac9bfc','#8be7e6'][k%3]
      c.beginPath();c.moveTo(0,-105);c.lineTo(-11,-114);c.lineTo(0,-122);c.lineTo(11,-114)
      c.fill()
      c.fillStyle='#77ddf6';c.beginPath();c.arc(0,-92,k%6?1.5:4,0,tau);c.fill()
      c.restore()
    }
    for(const r of [99,104,124])ring(r,'#ffe5b2',r===104?1:2)
    c.lineCap='round'
    c.beginPath();c.moveTo(0,11);c.bezierCurveTo(-11,62,59,24,4,82)
    c.strokeStyle='#ffd897';c.lineWidth=3;c.stroke()
    for(const side of [-1,1]){
      c.save();c.scale(side,1)
      c.fillStyle='#83f8ec';c.strokeStyle='#ffdfb8';c.lineWidth=3
      c.beginPath();c.moveTo(0,-47);c.bezierCurveTo(24,-58,34,-21,82,-25)
      c.bezierCurveTo(64,15,28,8,0,34);c.fill();c.stroke()
      c.strokeStyle='#2e6681';c.lineWidth=2
      for(let i=0;i<4;i++){
        c.beginPath();c.moveTo(4,-25+i*15);c.quadraticCurveTo(23,-14+i*9,68-i*10,-19+i*6);c.stroke()
      }
      c.fillStyle='#251d54';c.beginPath();c.arc(12,-34,5,0,tau);c.fill()
      c.fillStyle='#ffffff';c.beginPath();c.arc(11,-36,2,0,tau);c.fill()
      c.restore()
    }
  })
  map.anisotropy=4
  return map
}

export function rayPools({close,updates}){
  const path=[chapter[8].p,...floats]
  const positions=[],uv=[],order=[],indexes=[]
  const segments=40
  path.forEach((p,i)=>{
    const end=path[i+1]||shell
    const angle=Math.atan2(p.x-end.x,p.z-end.z),c=Math.cos(angle),s=Math.sin(angle)
    const center=order.length
    function point(u,w){
      const x=p.x+c*u-s*w,z=p.z-s*u-c*w
      positions.push(x,elevation(x,z)+.013,z)
      uv.push(.5+.5*u,.5+.5*w)
      order.push(i)
    }
    point(0,0)
    // A single flat disc would disappear into the uphill side by as
    // much as a paw's height. Sample the same terrace as the quay.
    for(let band=1;band<=4;band++){
      const start=order.length
      for(let j=0;j<segments;j++){
        const a=j*tau/segments,id=start+j,next=start+(j+1)%segments
        point(Math.cos(a)*band/4,Math.sin(a)*band/4)
        if(band===1)indexes.push(center,id,next)
        else indexes.push(id-segments,id,next,next,next-segments,id-segments)
      }
    }
  })
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('pool',new T.Float32BufferAttribute(order,1))
  g.setIndex(indexes)
  g.computeVertexNormals()
  const tide={value:new T.Vector2(0,-1)}
  const glass=new T.MeshBasicMaterial({map:mosaic()})
  glass.onBeforeCompile=shader=>{
    shader.uniforms.nursery=tide
    shader.uniforms.net={value:lakebed()}
    shader.vertexShader='attribute float pool; varying float poolNumber;varying vec3 basin;\n'+
      shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npoolNumber=pool;basin=position;')
    shader.fragmentShader='uniform vec2 nursery;uniform sampler2D net; varying float poolNumber;varying vec3 basin;\n'+
      shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        float activePool=1.-step(.5,abs(nursery.y-poolNumber));
        float litPool=step(poolNumber,nursery.y);
        vec2 q=vMapUv-.5;
        float wave=sin(q.y*21.-nursery.x+sin(q.x*14.+nursery.x*.62));
        float gleam=smoothstep(.72,1.,wave);
        diffuseColor.rgb*=.51+.31*litPool+.31*activePool+.16*gleam;
        diffuseColor.rgb+=vec3(.05,.47,.39)*activePool*gleam;
        // A finger of clear water lies over the glaze. Two nets of light
        // slide across the tiles, strongest where a lantern ray has woken.
        float r=length(q)*2.,wet=1.-smoothstep(.7,.8,r);
        vec2 at=basin.xz*.31,slow=vec2(.013,-.009)*nursery.x;
        float web=min(texture2D(net,at+slow).b,texture2D(net,at.yx*vec2(-1.13,1.07)-1.2*slow).b);
        diffuseColor.rgb+=vec3(.12,.5,.52)*web*wet*(.55+.45*litPool+.5*activePool);
        // The surface mirrors the night at a low angle, and the gilt rim and
        // the lip of the basin each keep a thread of light.
        vec3 toEye=normalize(cameraPosition-basin);
        float skin=pow(1.-clamp(toEye.y,0.,1.),3.);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.15,.42)+.25*web,wet*skin*.6);
        float lip=1.-smoothstep(.0,.022,abs(r-.79));
        float sweep=.5+.5*cos(atan(q.y,q.x)*2.+.5*nursery.x*.37);
        diffuseColor.rgb+=vec3(.42,.58,.6)*lip*(.25+.5*sweep);
        diffuseColor.rgb+=diffuseColor.rgb*smoothstep(.8,.84,r)*(.18+.5*pow(sweep,6.));
      `)
  }
  mesh(close,g,glass).name='Lacewater · lantern ray pools'
  updates.push((t,cam,s)=>{
    const {run,stage}=s.voyage
    const next=run?.kind==='nursery'?run.index+1:stage>=9?path.length:stage===8?0:-1
    tide.value.set(t*2.7,next)
  })
}
