import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {waters} from '../src/water.js'
import {tidepools} from '../src/tidepools.js'
import {here,tide} from '../src/land.js'
import {cities,quaySurvey} from '../src/isles.js'
import {quayArcades} from '../src/quay-arcades.js'
import {seaLevel} from '../src/world.js'
import {strideController} from '../src/stride.js'
import {createPlayer} from '../src/motion.js'

function pool(harbors=[]){
  const scene=new T.Scene(),clock={value:0}
  scene.userData.contour=new T.Texture()
  scene.userData.harbors=harbors
  const update=waters(scene,{clock})
  const {paws,ports}=scene.children[0].material.uniforms
  return {paws:paws.value,ports:ports.value,step(t,p,m){clock.value=t;update(p,m)}}
}

function lakeMirror(){
  const world=new T.Scene(),outside=new T.Group()
  world.add(outside)
  waters(outside,{clock:{value:0}})
  const {live}=outside.children[0].material.uniforms
  const p=here(-8,-12),camera=new T.PerspectiveCamera(56,1.6,.075,418)
  camera.position.set(p.x,4,p.z)
  const before={target:{},face:3,mip:2,color:new T.Color(0x211345),alpha:.7}
  const state={...before,color:before.color.clone()}
  const renderer={
    shadowMap:{autoUpdate:true},calls:0,
    getRenderTarget:()=>state.target,getActiveCubeFace:()=>state.face,getActiveMipmapLevel:()=>state.mip,
    setRenderTarget(target,face=0,mip=0){Object.assign(state,{target,face,mip})},
    getClearColor:out=>out.copy(state.color),getClearAlpha:()=>state.alpha,
    setClearColor(color,alpha){state.color.set(color);state.alpha=alpha},
    render(scene,eye){
      assert.equal(scene,world)
      assert.equal(eye.layers.mask,1<<2)
      assert.notEqual(state.target,before.target)
      assert.equal(state.alpha,0)
      assert.equal(this.shadowMap.autoUpdate,false)
      this.calls++
      if(this.fail)throw Error('interrupted reflection')
    }
  }
  function reflect(high=true,at=p){
    outside.userData.reflect(renderer,camera,at,high)
    return live.value
  }
  return {data:outside.userData,camera,renderer,reflect,state,before,live}
}

test('the mirror follows a changing view and does no second render when every walker is behind it',()=>{
  const {data,camera,renderer,reflect,state,before}=lakeMirror()
  const inn={x:-8,y:3.5,z:-36,scale:1}
  data.movingFacades=[inn,{x:-12,y:2,z:-43,scale:.69}]
  camera.lookAt(-8,tide,-36)
  assert.equal(reflect(),1)
  assert.deepEqual(state,before)
  assert.equal(renderer.shadowMap.autoUpdate,true)
  camera.lookAt(-8,tide,8)
  assert.equal(reflect(),0)
  assert.equal(renderer.calls,1)
  inn.z=8
  assert.equal(reflect(),1)
  assert.equal(reflect(false),0)
  assert.equal(reflect(true,here(22,-12)),0)
  assert.equal(renderer.calls,2)
})

test('a sliver of roof, gangway or swinging foot keeps the reflection at all three walker scales',()=>{
  const {data,camera,reflect}=lakeMirror()
  camera.fov=1
  camera.updateProjectionMatrix()
  for(const scale of [1,.69,.65])for(const lift of [1.67,3.66+.117]){
    const inn={x:-8,y:tide+lift*scale,z:-36,scale}
    data.movingFacades=[{...inn,z:10},inn]
    // Aim a very narrow reflected cone at the extremity, missing the
    // facade centre. Each target is reflected across the water plane.
    for(const [dx,y] of [[-2,inn.y+7.8*scale],[3.5,inn.y],[-4,tide]]){
      camera.lookAt(inn.x+dx*scale,2*tide-y,inn.z)
      assert.equal(reflect(),1)
    }
  }
})

test('missing walker data keeps the lake live and a failed mirror restores renderer state',()=>{
  const {data,camera,renderer,reflect,state,before,live}=lakeMirror()
  camera.lookAt(-8,tide,8)
  for(const walkers of [undefined,[],[{}],[{x:-8,y:-30,z:-36,scale:1}]]){
    data.movingFacades=walkers
    assert.equal(reflect(),1)
  }
  renderer.fail=true
  assert.throws(()=>reflect(),/interrupted reflection/)
  assert.deepEqual(state,before)
  assert.equal(renderer.shadowMap.autoUpdate,true)
  assert.equal(live.value,0)
})

test('wet strides leave stationary rings at successive paw contacts until a cut',()=>{
  const {paws,step}=pool(),stride=strideController(),s=createPlayer()
  s.yaw=-Math.PI/2
  let contacts=0
  for(let i=0;i<90;i++){
    s.p.copy(here(-19-i*.09,-20))
    const m=stride(1/60,s),t=i/60
    const old=paws[0].clone()
    step(t,s.p,m)
    if(paws[0].w===t){
      const foot=m.feet.find(f=>f.planted)
      assert.ok(foot)
      assert.deepEqual(paws[0].toArray(),[foot.x,tide,foot.z,t])
      assert.ok(old.equals(paws[1]))
      contacts++
    }else assert.ok(old.equals(paws[0]))
  }
  assert.ok(contacts>=5)
  s.p.copy(here(27,-11))
  step(2,s.p,stride(1/60,s))
  assert.ok(paws.every(p=>p.w<0))
})

test('only wet ground contacts and landings disturb the raised lotus pool',()=>{
  const {paws,step}=pool(),dry=here(0,8),wet=here(27,-11)
  const m={feet:[{planted:true,x:dry.x,z:dry.z},{}],grounded:true}
  step(1,dry,m)
  assert.ok(paws.every(p=>p.w<0))
  m.grounded=false
  m.feet[0].planted=false
  step(2,wet,m)
  assert.ok(paws.every(p=>p.w<0))
  m.grounded=true
  step(3,wet,m)
  step(3.1,wet,m)
  assert.deepEqual(paws[0].toArray(),[wet.x,.934,wet.z,3])
  assert.ok(paws[1].w<0)
  step(3.2,wet)
  assert.ok(paws.every(p=>p.w<0))
})

test('the lake leaves every thread it has no lantern for empty',()=>{
  const scene=new T.Scene()
  scene.userData.contour=new T.Texture()
  const update=waters(scene,{clock:{value:0}})
  const {glints}=scene.children[0].material.uniforms
  // The shader stops at the first place whose last number is not above zero.
  assert.equal(glints.value.length,8)
  assert.ok(glints.value.every(g=>g.w===0))
  // Two lanterns on the east bank of the lake, and a third too far inland.
  scene.userData.lanterns=[here(-13,-30),here(-13,-36),here(-8,-45)].map(p=>p.setY(p.y+1.2))
  update(new T.Vector3())
  assert.deepEqual(glints.value.map(g=>g.w),[1,1,0,0,0,0,0,0])
})

test('foam follows the curved sea around the entire arc of each reef and stepping stone',()=>{
  const scene=new T.Scene(),fringe=tidepools({scene,put(){},glow(){}})
  fringe.ford(-21,-20,.71,0)
  fringe.build()
  const [rings]=scene.children,m=new T.Matrix4(),p=new T.Vector3()
  let curved=false
  for(let i=0;i<rings.count;i++){
    rings.getMatrixAt(i,m)
    if(m.elements[13]<tide)curved=true
    for(let j=0;j<24;j++){
      const a=j*Math.PI/12
      p.set(1.52*Math.cos(a),1.52*Math.sin(a),0).applyMatrix4(m)
      const gap=p.y-seaLevel(p.x,p.z)
      assert.ok(gap>.01&&gap<.024)
    }
  }
  assert.ok(curved)
})

test('near-shore light wraps the actual foot of both playable seawalls',()=>{
  const {step,ports}=pool(cities),ray=new T.Raycaster()
  step(0,new T.Vector3())
  for(const [i,city] of cities.entries()){
    const port=ports[i],wall=quayArcades({city,main:new T.Group(),material:new T.MeshBasicMaterial(),
      metal:0xe4a463,roof:0x39366f})
    for(const {x,z,nx,nz} of quaySurvey(city)){
      const u=x-4*nx,w=z-4*nz
      ray.set(new T.Vector3(u,seaLevel(u,w),w),new T.Vector3(nx,0,nz))
      const [hit]=ray.intersectObject(wall)
      assert.ok(hit,city.name)
      const radius=Math.hypot(hit.point.x-port.x,hit.point.z-port.y)
      assert.ok(Math.abs(radius-port.z)<.5,city.name)
    }
  }
})

test('a pond ring lies level at the height it is given, turned with its stone',()=>{
  const scene=new T.Scene(),fringe=tidepools({scene,put(){},glow(){}})
  fringe.ring(27,-11,.3,.4,.6,.924)
  fringe.build()
  const [rings]=scene.children,m=new T.Matrix4(),p=new T.Vector3()
  rings.getMatrixAt(rings.count-1,m)
  for(let j=0;j<24;j++){
    const a=j*Math.PI/12
    p.set(1.52*Math.cos(a),1.52*Math.sin(a),0).applyMatrix4(m)
    assert.ok(Math.abs(p.y-.938)<1e-6)
  }
  p.set(1,0,0).applyMatrix4(m)
  assert.ok(Math.hypot(p.x-27-.3*Math.cos(.6),p.z+11+.3*Math.sin(.6))<1e-6)
  p.set(0,1,0).applyMatrix4(m)
  assert.ok(Math.hypot(p.x-27+.4*Math.sin(.6),p.z+11+.4*Math.cos(.6))<1e-6)
})

test('the foam batch refuses a ring laid after it is built',()=>{
  const scene=new T.Scene(),fringe=tidepools({scene,put(){},glow(){}})
  fringe.build()
  const {count}=scene.children[0]
  assert.throws(()=>fringe.ring(27,-11,.3,.4,.6,.924),TypeError)
  assert.throws(()=>fringe.ford(-15,-13,0,1),TypeError)
  assert.equal(scene.children[0].count,count)
})
