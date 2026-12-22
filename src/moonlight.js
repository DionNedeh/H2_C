import * as T from 'three'
import {pointScale} from './rendering.js'
import {v,obstacles} from './motion.js'
import {elevation} from './land.js'
import {facadeDistance} from './sight.js'
import {memories} from './luna.js'

// A pair of folded, translucent fans. The ribs share a shoulder pivot but
// have different spans, sweep angles and camber like overlapping feathers.
function lightWings(scene,chest){
  const positions=[],uv=[],indices=[]
  const slices=24
  for(const side of [-1,1])for(let rib=0;rib<5;rib++){
    const start=positions.length/3
    for(let i=0;i<=slices;i++){
      const u=i/slices,bulge=Math.sin(Math.PI*u),h=bulge**.8
      const x=.058+(1.032+.53*(1-rib/4))*u
      const y=(.49-.205*rib)*u+.245*bulge
      const z=-u*(.32+rib*.16)+bulge*.13
      for(let j=0;j<=4;j++){
        const across=j*.5-1
        positions.push(side*(x-.028*across*h),y+across*h*.132,z+across*h*.07+.063*h*(1-across*across))
        uv.push(u,across)
        if(i&&j){
          const n=start+i*5+j
          indices.push(n-6,n-5,n,n-6,n,n-1)
        }
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(indices)
  const uniforms={time:{value:0},aurora:{value:0},amount:{value:0}}
  const wings=new T.Mesh(geo,new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,blending:T.AdditiveBlending,uniforms,
    vertexShader:`
      uniform float time,amount;
      varying vec2 st;
      void main(){
        st=uv;
        vec3 p=position;
        p.y+=uv.x*(.13*sin(5.2*time-2.6*uv.x)+.78*(1.-amount));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform float time,amount,aurora;
      varying vec2 st;
      void main(){
        float u=st.x,h=abs(st.y);
        float shaft=1.-smoothstep(.01,.14,h);
        float edge=smoothstep(.71,1.,h);
        float beam=pow(max(0.,cos(time*6.5-u*7.)),9.);
        vec3 pearl=mix(vec3(1.,.36,.075),vec3(1.,.93,.45),u);
        vec3 silk=.57+.42*cos(5.7*u+time*1.8+vec3(1.9,0.,-2.1));
        vec3 hue=mix(pearl,silk,aurora);
        // A pearl eye inset in the tip of each feather. Keep the veins
        // anchored to the material through the bend and landing fold.
        float eye=abs(11.*(u-.82))+1.54*h;
        float inlay=1.-smoothstep(.04,.2,abs(eye-.75));
        gl_FragColor=vec4(hue+.2*beam+.13*inlay,amount*(.115+.21*edge+.47*shaft+.18*beam+.28*inlay)*smoothstep(0.,.12,u));
        #include <colorspace_fragment>
      }`
  }))
  wings.name='Moonfall wings'
  wings.frustumCulled=false
  // The clasp is held by the ribs. The waist leans and the chest counter-
  // turns, so a root-space approximation breaks away on a hard bank.
  if(chest){
    chest.add(wings)
    wings.position.set(0,1.119-chest.position.y,-.239)
  }else scene.add(wings)
  return (t,p,amount)=>{
    wings.visible=amount>.02&&!p.room&&!p.quest.trip&&!p.ride
    if(!wings.visible)return
    uniforms.time.value=t;uniforms.amount.value=amount
    uniforms.aurora.value=Number(p.luna.memories.size===memories.length)
    if(!chest){
      wings.position.copy(p.p);wings.position.y+=.99
      wings.rotation.set(.07,p.yaw,-p.bank*.17,'YXZ')
    }
    wings.scale.set(.20+.8*amount,.4+.6*amount,.3+.7*amount)
  }
}

// Mooncall shows a bearing. Stop at the first solid facade along that
// bearing so the lights never invite Nyx to walk through a shop wall.
export function guideRange(p,dir,range,walls=obstacles){
  const start={x:p.x,y:0,z:p.z}
  for(const o of walls){
    if(o.koiOnly)continue
    const x=o.x-p.x,z=o.z-p.z,along=x*dir.x+z*dir.z,r=o.r+.22
    const cross=x*dir.z-z*dir.x,extent=o.facade?4:r
    if(along< -extent||along>range+extent||Math.abs(cross)>=extent)continue
    // Sparks follow the ground, including slopes and jumps. Only sample
    // the terrain for obstacles close enough to intersect the bearing.
    start.y=elevation(o.x,o.z)
    if(o.y+o.h<start.y||o.y>start.y+2.3)continue
    if(o.facade)range=Math.min(range,facadeDistance(start,dir,o.facade,.22,.46))
    if(along<0||Math.abs(cross)>=r)continue
    range=Math.min(range,Math.max(0,along-Math.sqrt(r*r-cross*cross)))
  }
  return range
}
export function moonlight(scene,chest){
  const wings=lightWings(scene,chest)
  const count=80,positions=new T.BufferAttribute(new Float32Array(count*3),3)
  const sizes=new T.BufferAttribute(new Float32Array(count*2),2)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',positions.setUsage(T.DynamicDrawUsage))
  geo.setAttribute('scaleTone',sizes.setUsage(T.DynamicDrawUsage))
  const material=new T.ShaderMaterial({
    uniforms:{pointScale},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec2 scaleTone;
      uniform float pointScale;
      varying float hue;
      void main(){
        hue=scaleTone.y;
        vec4 p=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*p;
        gl_PointSize=pointScale*clamp(100.*scaleTone.x/max(.25,-p.z),1.,42.);
      }`,
    fragmentShader:`
      varying float hue;
      void main(){
        vec2 d=abs(gl_PointCoord*2.-1.);
        float r=length(d);
        float shine=exp(-19.*min(d.x,d.y))*(1.-smoothstep(.04,1.,r));
        float halo=exp(-4.8*r);
        vec3 c=mix(vec3(1.,.49,.1),vec3(1.,.94,.65),hue);
        gl_FragColor=vec4(c,halo+.84*shine+1.-smoothstep(.02,.14,r));
        #include <colorspace_fragment>
      }`
  })
  const sparks=new T.Points(geo,material)
  sparks.frustumCulled=false;sparks.name='Luna stardust'
  scene.add(sparks)
  const trail=Array.from({length:18},()=>v()),dir=v()
  let n=0,cursor=0,elapsed=0
  function dot(x,y,z,size,tone){
    positions.setXYZ(n,x,y,z)
    sizes.setXY(n++,size,tone)
  }
  return (t,dt,p,g,goal,glide,reset)=>{
    wings(t,p,glide)
    const l=p.luna,base=g.position
    if(reset||trail[cursor].distanceToSquared(base)>9)for(const point of trail)point.copy(base)
    elapsed+=dt
    if(elapsed>=.024){
      cursor=(cursor+1)%trail.length;elapsed%=.024
      trail[cursor].copy(base)
    }
    n=0
    if(g.visible&&!l.nap){
      const weight=Math.min(1,.32+p.sprint*.63+glide+(p.ride||l.cheer||goal?.75:0))
      for(let i=0;i<trail.length;i++){
        const a=trail[(cursor+trail.length-i)%trail.length],u=i/trail.length
        dot(a.x+Math.sin(i*8.1+t)*.11,a.y-.15-.31*u,a.z+.13*Math.cos(i*3.1+t),
          weight*(1-u)*(.35+.35*Math.cos(i*2.1-t*5)**2),1-u)
      }
      if(goal){
        dir.copy(goal).sub(p.p).setY(0)
        const range=dir.length()
        dir.normalize()
        const reach=p.room?Math.min(range,6):guideRange(p.p,dir,Math.min(range,13))
        const fade=Math.min(1,l.guide*3,(6-l.guide)*4)
        if(reach>.5)for(let i=0;i<54;i++){
          const u=(i/54+t*.39)%1,f=u*reach
          const wave=.17*Math.sin(u*11+t*3)
          const x=p.p.x+dir.x*f+dir.z*wave,z=p.p.z+dir.z*f-dir.x*wave
          const y=(p.room?0:elevation(x,z))+.24+.12*Math.cos(u*11+t*3)+.14*Math.sin(u*Math.PI)
          dot(x,y,z,(i%6===0?1.6:.57)*fade*Math.sin(Math.PI*u)**.36,.5+.5*Math.cos(11*u-4*t))
        }
      }
    }
    sparks.visible=n>0;geo.setDrawRange(0,n)
    if(n)positions.needsUpdate=sizes.needsUpdate=true
  }
}
