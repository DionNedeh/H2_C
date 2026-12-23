import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'

const paint=new Proxy({},{get:(o,k)=>o[k]??(()=>paint),set:(o,k,x)=>(o[k]=x,true)})
globalThis.document??={createElement:()=>({getContext:()=>paint})}
const {presence,meltable}=await import('../src/presence.js')
const {resident}=await import('../src/citizens.js')
const {familiar}=await import('../src/familiar.js')
const {cat}=await import('../src/strays.js')
const {lunaFlight}=await import('../src/luna-flight.js')
const {createPlayer,v}=await import('../src/motion.js')
const {installVisits}=await import('../src/visits.js')
const {allAddresses}=await import('../src/places.js')
const {prepareDraws,shadowLayer}=await import('../src/rendering.js')

const viewer=new T.Layers()
const drawn=o=>{for(let q=o;q;q=q.parent)if(!q.visible)return false;return o.layers.test(viewer)}
const parts=root=>{const list=[];root.traverse(o=>{if(o.material)list.push(o)});return list}
// What a material would send to its shader.
function uniformOf(material){
  const shader={uniforms:{},vertexShader:'',fragmentShader:'#include <clipping_planes_fragment>'}
  material.onBeforeCompile(shader)
  return shader.uniforms.presence
}
const evening=(x,z,lens,more={})=>({p:new T.Vector3(x,0,z),lens:new T.Vector3(...lens),quest:{stage:'x',inn:new T.Vector3(90,0,0)},...more})

test('whoever steps between the lens and Nyx melts as one figure and comes back softly',()=>{
  for(const hz of [30,144]){
    const root=new T.Group(),cloth=meltable(new T.MeshStandardMaterial())
    for(let i=0;i<3;i++)root.add(new T.Mesh(new T.BoxGeometry(),cloth))
    const shade=new T.Mesh(new T.PlaneGeometry(),new T.MeshBasicMaterial());shade.userData.stays=true;root.add(shade)
    const there=presence(root,{radius:.6,core:.45,high:1.7}),s=evening(0,0,[0,2.4,-6]),at=new T.Vector3(4,0,-3)
    const run=(seconds,each)=>{for(let i=0;i<Math.round(seconds*hz);i++)each?.(there(1/hz,s,at))}
    run(.5,x=>assert.equal(x,1))
    assert.equal(root.children[0].material,cloth,'a solid figure keeps the shared material')
    at.x=0
    let last=1,half=0
    run(.4,x=>{
      assert.ok(x<=last&&last-x<9/hz,'fades in one go, without a step');last=x
      if(x>0&&x<1){
        half++
        const own=root.children.slice(0,3).map(o=>uniformOf(o.material))
        assert.ok(own.every(u=>u===own[0]&&u.value===x),'one number for the whole body')
        // The same program, so nothing compiles in the middle of a walk.
        assert.equal(root.children[0].material.customProgramCacheKey(),cloth.customProgramCacheKey())
      }
    })
    assert.equal(last,0);assert.ok(half/hz>.15,'took '+half/hz)
    assert.ok(root.children.slice(0,3).every(o=>!drawn(o)&&o.layers.isEnabled(shadowLayer)),'its cast shadow stays')
    assert.ok(drawn(shade),'and so does the contact shadow')
    at.x=4;last=0
    run(.9,x=>{assert.ok(x>=last&&x-last<5/hz);last=x})
    assert.equal(last,1)
    assert.ok(root.children.every(o=>drawn(o)&&!o.layers.isEnabled(shadowLayer)));assert.equal(root.children[1].material,cloth)
  }
})

test('a lens that comes close never sees the inside of anybody, however fast it moves',()=>{
  for(const speed of [2,9,30]){
    const root=new T.Group();root.add(new T.Mesh(new T.BoxGeometry(),meltable(new T.MeshStandardMaterial())))
    // Nyx is off to one side, so this one is not in his way.
    const there=presence(root,{radius:.6,core:.45,high:1.7}),s=evening(9,0,[0,1.5,-7]),at=new T.Vector3()
    for(let z=-7;z<-.1;z+=speed/60){
      s.lens.z=z
      const x=there(1/60,s,at)
      if(z<-2)assert.equal(x,1,'solid at arm’s length');if(z>-.36)assert.equal(x,0)
    }
  }
  // Beside him, behind him, below the roof he stands on: nobody hides him there.
  const there=presence(new T.Group(),{radius:.6,core:.45,high:1.7})
  for(const [nyx,at] of [[[0,0,0],[1.9,0,-1]],[[0,0,0],[0,0,1.5]],[[0,6,0],[0,0,-2]]]){
    const s=evening(0,0,[0,nyx[1]+2.4,-6]);s.p.set(...nyx)
    assert.equal(there(1/60,s,new T.Vector3(...at),false,true),1)
  }
})

test('every part of every resident and creature can melt',()=>{
  const check=(root,name)=>{
    prepareDraws(root)
    for(const o of parts(root)){
      if(o.isSprite||o.userData.stays||o.material.transparent)continue
      if(o.name==='crest'||o.material.isMeshBasicMaterial&&!o.isSkinnedMesh&&!o.material.userData.melts)continue
      assert.ok(o.material.userData.melts,name+' would leave behind '+(o.name||o.material.name||o.material.type))
      assert.ok(uniformOf(o.material),name)
    }
  }
  for(const kind of ['owl','otter','cat','moth','rabbit','mouse'])check(resident(new T.Group(),kind,0,0,0,1,{detail:true}).root,kind)
  for(const kind of ['hare','mouse','moth','bell','ray'])check(familiar(new T.Group(),kind).root,kind)
  check(cat(new T.Group(),{coat:[0xffffff,0xffffff,0],iris:[0xffffff,0],collar:0},1).root,'stray')
})

test('a passer-by gives way to the picture, and somebody in a framed talk does not',()=>{
  const talk={p:null}
  for(const framed of [false,true]){
    const scene=new T.Group(),animate=resident(scene,'moth',0,0,0,.83,{who:'Dusty'})
    talk.p=animate.stand=animate.root.position
    const s=evening(0,1.4,[0,2,-3.2],{framed:framed?talk.p:null})
    for(let i=0;i<60;i++)animate(i/60,s,0,true)
    assert.equal(animate.presence.value,framed?1:0)
  }
  // A photographer may have anybody in front of the lens, but not around it.
  const animate=resident(new T.Group(),'cat',0,0,0,1),s=evening(0,2,[0,1.4,-1.1],{photo:true})
  animate(0,s,0);animate(0,s,0)
  assert.equal(animate.presence.value,1)
  s.lens.z=-.2;animate(0,s,0);assert.equal(animate.presence.value,0)
  s.lens.z=-1.1;animate(0,s,0);assert.equal(animate.presence.value,1)
})

test('in a portrait the speaker is solid and nobody else is in front of them',()=>{
  const room=allAddresses.find(r=>r.trade==='bakery'),make=who=>resident(new T.Group(),'mouse',0,0,0,1.1,{who})
  const host=make(room.host),s=evening(0,-2,[1,1.7,-2.4],{portrait:true,sitter:'host',room,visits:{dialog:{target:'host',line:''},done:new Set()}})
  host.root.position.set(0,0,-4.8)
  for(let i=0;i<30;i++)host(i/60,s,0,true)
  assert.equal(host.presence.value,1)
  // The last word is spoken, and the lens has yet to leave.
  s.visits.dialog=null
  for(let i=30;i<60;i++){host(i/60,s,0,false);assert.equal(host.presence.value,1)}
})

// Nyx and somebody he talks to, seen from where the camera would stand.
function company(partner,view){
  const s=createPlayer();installVisits(s);s.p.set(300,0,300);s.ground=true
  const camera=new T.PerspectiveCamera(48,16/9,.075,400),flight=lunaFlight({walls:[]})
  const w={s,camera,flight,frame(dt=1/60){
    const mid=v().addVectors(s.p,partner).multiplyScalar(.5)
    camera.position.set(mid.x+Math.sin(view)*4.4,1.9,mid.z+Math.cos(view)*4.4);camera.lookAt(mid.x,1.3,mid.z)
    camera.updateMatrixWorld();flight.step(dt,s,camera,null)
  }}
  return w
}
test('Luna keeps to the free side of Nyx and out of both faces while he talks',()=>{
  for(const view of [.4,1.2,2.1,3.6,4.5,5.6]){
    const partner=v(301.34,0,300),w=company(partner,view),{s,flight,camera}=w,face=v(),moon=v()
    s.yaw=Math.PI/2
    for(let i=0;i<120;i++)w.frame()
    s.partner=partner
    const before=v().copy(flight.at);let jump=0
    for(let i=0;i<300;i++){
      w.frame();jump=Math.max(jump,before.distanceTo(flight.at));before.copy(flight.at)
      if(i<90)continue
      const f=1/Math.tan(camera.fov*Math.PI/360)
      for(const [p,y,size] of [[partner,1.27,.42],[s.p,1.68,.3]]){
        moon.copy(flight.at).project(camera);face.set(p.x,y,p.z)
        const near=face.distanceTo(camera.position),mine=flight.at.distanceTo(camera.position)
        face.project(camera)
        const apart=Math.hypot((moon.x-face.x)*camera.aspect,moon.y-face.y)/(f*.38/mine+f*size/near)
        assert.ok(apart>1||mine>near,`covers a face from ${view}: ${apart.toFixed(2)}`)
      }
    }
    assert.ok(jump<.2,'she flies there: '+jump)
    // She looks at whoever speaks.
    const to=v(partner.x,1.2,partner.z).sub(flight.at).normalize().applyQuaternion(flight.quaternion.clone().invert())
    assert.ok(flight.gaze.distanceTo(to)<.05)
  }
})

test('Luna flies round the furniture of a room and round the people in it',()=>{
  const solid=[[-5,0,.76],[5,0,.76],[-4,-4.65,.8],[0,-4.8,.45],[3.65,2.6,.45]]
  const s=createPlayer();installVisits(s);s.room=allAddresses[1];s.ground=true
  const camera=new T.PerspectiveCamera(56,1.6,.075,400),flight=lunaFlight({walls:[]}),last=v(),speed=v(),was=v()
  let near=9
  const stops=[[0,4],[-3.5,0],[-3.4,.6],[3.5,0],[3.4,-.7],[2.7,2.2],[-3,-3.5],[0,-2.1],[0,4]]
  s.p.set(...[0,0,4])
  for(let k=0,n=0;k<stops.length;k++)for(let i=0;i<150;i++,n++){
    const dx=stops[k][0]-s.p.x,dz=stops[k][1]-s.p.z,d=Math.hypot(dx,dz),pace=Math.min(4,5*d)/Math.max(d,.01)
    for(const [k,to] of [['x',dx],['z',dz]]){s.vel[k]=T.MathUtils.damp(s.vel[k],to*pace,14,1/60);s.p[k]+=s.vel[k]/60}
    if(d>.1)s.yaw=Math.atan2(s.vel.x,s.vel.z)
    const a=n*.012
    camera.position.set(s.p.x+3*Math.sin(a),2.2,s.p.z+3*Math.cos(a));camera.lookAt(s.p.x,1.3,s.p.z);camera.updateMatrixWorld()
    flight.step(1/60,s,camera,null)
    for(const [x,z,r] of solid)if(flight.at.y<2.1)near=Math.min(near,Math.hypot(flight.at.x-x,flight.at.z-z)-r)
    if(n>2){speed.subVectors(flight.at,last);if(n>3)assert.ok(speed.distanceTo(was)<.09,`a jolt of ${speed.distanceTo(was)} on the way to ${stops[k]}`);was.copy(speed)}
    last.copy(flight.at)
  }
  assert.ok(near>.2,'within '+near)
})

test('Luna slips past a corner of a house without a jump, wherever the lens is pushed',()=>{
  const facade={x:300,y:0,z:300,angle:.5,scale:1},shop={x:300,z:300,y:-1,h:12,r:2.1,facade},trunk={x:306,z:300,y:-1,h:9,r:1.1}
  const s=createPlayer();installVisits(s);s.ground=true
  const camera=new T.PerspectiveCamera(56,1.6,.075,400),flight=lunaFlight({walls:[shop,trunk]}),gap=v(),last=v(),turned=new T.Quaternion()
  let worst=0,spin=0
  for(let i=0;i<1800;i++){
    // Along all four walls, near enough to brush them, with the lens pinned.
    const a=i*.014,c=Math.cos(facade.angle),n=Math.sin(facade.angle)
    const grow=1/Math.max(Math.abs(Math.cos(a)),Math.abs(Math.sin(a)),.78),x=2.42*Math.cos(a)*grow,z=2.3*Math.sin(a)*grow
    s.p.set(300+x*c+z*n,0,300-x*n+z*c);s.yaw=facade.angle-a
    const b=a*1.7,r=1.6+1.4*Math.sin(i*.021)
    camera.position.set(s.p.x+r*Math.sin(b),2.9-.3*r,s.p.z+r*Math.cos(b));camera.lookAt(s.p.x,1.3,s.p.z);camera.updateMatrixWorld()
    flight.step(1/60,s,camera,null)
    gap.subVectors(flight.at,s.p)
    if(i>5){worst=Math.max(worst,gap.distanceTo(last)*60);if(!flight.arcing&&!flight.spinning)spin=Math.max(spin,flight.quaternion.angleTo(turned)*60)}
    last.copy(gap);turned.copy(flight.quaternion)
  }
  assert.ok(worst<24,`thrown at ${worst.toFixed(1)} m/s`);assert.ok(spin<24,`spun at ${spin.toFixed(1)} rad/s`)
})
