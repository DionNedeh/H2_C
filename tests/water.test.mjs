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
