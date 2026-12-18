import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {lookControls,orbitAngle,createOrbit} from '../src/look.js'
import {createPlayer,forward} from '../src/motion.js'
import {cameraBoom,cameraRange,roomRange,roomShoulder} from '../src/sight.js'

const direction=(a,b)=>new Vector3(-Math.sin(a)*Math.cos(b),Math.sin(b),-Math.cos(a)*Math.cos(b))

test('Holding W through a continuous mouse turn follows the same arc across uneven render intervals',()=>{
  function walk(frames){
    const s=createPlayer(),orbit=createOrbit(0,.245)
    const dt=1/120,rate=2.25
    for(let i=0,j=0;i<240;){
      const n=Math.min(240-i,frames[j++%frames.length])
      orbit.turn(n*dt*rate,0)
      for(let remaining=n;remaining>0;remaining--){
        orbit.advance(dt,remaining)
        const steer=forward(orbit.yaw)
        s.step(dt,{move:steer,aim:steer})
        if(i>60)assert.ok(Math.abs((orbit.yaw-orbit.previousYaw)/dt-rate)<.001)
        i++
      }
    }
    return s.p
  }
  const reference=walk([1])
  for(const frames of [[2],[4],[1,4,3,1,1,2]])assert.ok(walk(frames).distanceTo(reference)<1e-6)
})

test('Batched mouse deltas ease into the orbit, and a doorway cut clears residual motion',()=>{
  const orbit=createOrbit(0,.18),dt=1/120
  let speed=0
  for(let i=0;i<240;i+=2){
    const target=Math.floor((i+2)/4)*dt*4*2.25
    const last=orbit.yaw
    orbit.step(dt,target,.29,2);orbit.step(dt,target,.29,1)
    const next=(orbit.yaw-last)/(2*dt)
    if(i>60)assert.ok(Math.abs(next-speed)<.06)
    speed=next
  }
  orbit.reset(-1,.3);orbit.step(dt,-1,.3)
  assert.equal(orbit.yaw,-1);assert.equal(orbit.previousYaw,-1)
  assert.equal(orbit.pitch,.3);assert.equal(orbit.previousPitch,.3)
})

test('Long mouse sweeps keep their direction through a half-turn and settle at the same heading at different frame rates',()=>{
  const start=3.1,goal=start+Math.PI*1.36
  for(const hz of [30,60,120,144]){
    let yaw=start
    for(let i=0;i<hz;i++){
      const next=orbitAngle(yaw,goal,1/hz)
      assert.ok(next>=yaw&&next<=goal&&next-yaw<=9/hz+1e-10)
      yaw=next
    }
    assert.ok(Math.abs(goal-yaw)<.0001)
    assert.ok(orbitAngle(yaw,start,1/hz)<yaw)
  }
  const a=orbitAngle(goal,start,.25)
  assert.ok(Math.abs(a-orbitAngle(orbitAngle(goal,start,.15),start,.1))<1e-10)
})

function mouse(turn,locked=true,stop){
  const doc=new EventTarget(),node=new EventTarget()
  node.ownerDocument=doc;node.classList={toggle(){}}
  doc.getElementById=()=>({nextElementSibling:{}})
  function lock(value){
    doc.pointerLockElement=value
    doc.dispatchEvent(new Event('pointerlockchange'))
  }
  if(locked)node.requestPointerLock=()=>lock(node)
  doc.exitPointerLock=()=>lock(null)
  const controls=lookControls(node,()=>false,()=>{},turn,stop)
  function move(time,x,y){
    const ev=Object.assign(new Event('mousemove'),{movementX:x,movementY:y})
    Object.defineProperty(ev,'timeStamp',{value:time})
    doc.dispatchEvent(ev)
  }
  node.dispatchEvent(Object.assign(new Event('click'),{button:0}))
  return {move,controls}
}

test('Mouse look discards a lone lock jump but keeps ordinary motion and confirmed fast swipes',()=>{
  const deltas=[]
  const {move,controls}=mouse((x,y)=>deltas.push([x,y]))
  move(1,7,2);move(4,-950,-480);move(7,6,1)
  move(8,-143,25);move(9,5,1)
  move(11,240,0);move(15,205,-2)
  controls.escape();move(18,6,1)
  assert.deepEqual(deltas,[[7,2],[6,1],[5,1],[240,0],[205,-2]])
})

test('Repeated mouse orbits keep their direction through paired recenter spikes, with and without pointer lock',()=>{
  const dt=1/120
  for(const locked of [true,false])for(const sign of [-1,1]){
    const orbit=createOrbit(sign*3.11,.245)
    const {move,controls}=mouse((dx,dy)=>orbit.turn(-dx*.00345,dy*.0031),locked,
      ()=>orbit.reset(orbit.yaw,orbit.pitch))
    for(let j=0;j<720;j++){
      const spike=j===95||j===96?465:j===320||j===321?220:0
      move(j*dt*1000,sign*(spike||-6),spike?41:0)
      orbit.advance(dt)
      const delta=sign*(orbit.yaw-orbit.previousYaw)
      assert.ok(delta>0&&delta<=6*.00345+1e-10)
      assert.equal(orbit.pitch,.245)
    }
    assert.ok(sign*orbit.yaw>3.11+4*Math.PI)
    controls.escape()
    const released=orbit.yaw
    orbit.advance(dt)
    assert.equal(orbit.yaw,released)
  }
})

test('A backlog at high sensitivity cannot turn a single frame into a spin or swallow a reversal',()=>{
  const dt=1/120
  for(const sign of [-1,1]){
    const orbit=createOrbit(0,.25)
    for(let i=0;i<25;i++)orbit.turn(sign*.23,.08)
    for(let i=0;i<4;i++){
      orbit.advance(dt,4-i)
      assert.ok(sign*orbit.yaw<=9*dt*(i+1))
      assert.ok(orbit.pitch<=.25+4.5*dt*(i+1))
    }
    const atTurn=orbit.yaw
    for(let i=0;i<12;i++){orbit.turn(-sign*.04,0);orbit.advance(dt)}
    assert.ok(sign*(orbit.yaw-atTurn)<0)
  }
})

test('Recenter and ride tracking stay on one side of the seam and yield immediately to a manual turn',()=>{
  const dt=1/120
  for(const sign of [-1,1]){
    const base=sign*10*Math.PI,orbit=createOrbit(base,.245)
    for(let i=0;i<180;i++){
      const angle=sign*(i%2?-.999:.999)*Math.PI
      orbit.follow(dt,angle,.31)
      orbit.advance(dt)
      const delta=sign*(orbit.yaw-orbit.previousYaw)
      assert.ok(delta>=0&&delta<=3.4*dt+1e-10)
    }
    assert.ok(sign*(orbit.yaw-base)>2.9)
    orbit.endFollow()
    orbit.face(sign*(-Math.PI+.1),.19)
    for(let i=0;i<100;i++)orbit.advance(dt)
    assert.ok(Math.abs(orbit.yaw-base-sign*(Math.PI+.1))<1e-6)
    orbit.face(sign*.5,.245)
    for(let i=0;i<18;i++)orbit.advance(dt)
    assert.ok(sign*(orbit.yaw-orbit.previousYaw)<0)
    orbit.turn(sign*.04,0)
    orbit.advance(dt)
    assert.ok(sign*(orbit.yaw-orbit.previousYaw)>0)
  }
})

test('A close orbit anticipates the post before the lens has to pull in sharply',()=>{
  const p=new Vector3(0,1.22,.909),obstacles=[{x:0,y:0,z:0,r:.419,h:4}]
  for(const hz of [30,60,120]){
    const boom=cameraBoom({obstacles})
    let zoom=5.37
    for(let i=-hz;i<=hz;i++){
      const angle=i*2.88/hz
      const next=boom.step(1/hz,p,angle,.245,5.37,zoom)
      assert.ok(next<=cameraRange(p,direction(angle,.245),5.37,obstacles,[])+1e-8)
      assert.ok(zoom-next<24/hz,'abrupt pull-in at '+hz+' Hz')
      zoom=next
    }
  }
})

test('Turning while walking or running eases past posts, trees and shops without ever crossing the current sight limit',()=>{
  const cases=[
    [{r:.16,h:4},1.8,3.25],
    [{r:.78,h:5},2.3,7.8],
    [{r:2,h:8,facade:{x:0,y:0,z:0,angle:.8}},4.1,7.8]
  ]
  for(const hz of [30,60,144])for(const [shape,z,speed] of cases){
    const obstacles=[{x:0,y:0,z:0,...shape}],boom=cameraBoom({obstacles})
    let zoom=5.75,min=zoom
    for(let i=-hz;i<=hz;i++){
      const t=i/hz,a=-2.1*t,p=new Vector3(t*speed,1.22,z)
      const limit=cameraRange(p,direction(a,.245),5.75,obstacles,[])
      const next=boom.step(1/hz,p,a,.245,5.75,zoom)
      assert.ok(next>=.39&&next<=limit+1e-8)
      assert.ok(Math.abs(zoom-next)<51/hz,'abrupt zoom at '+hz+' Hz')
      zoom=next;min=Math.min(min,next)
    }
    assert.ok(min<2.3&&zoom>5.55)
  }
})

test('Orbiting from rest next to a post tolerates a reversal and resets on a cut',()=>{
  const p=new Vector3(0,1.22,1.3)
  const boom=cameraBoom({obstacles:[{x:0,y:0,z:0,r:.38,h:4}]})
  let zoom=5.75
  for(let i=0;i<90;i++)zoom=boom.step(1/60,p,.51,.245,5.75,zoom)
  for(const a of [.47,.33,.29,.34,.47,.51,.6,.74,.9]){
    const next=boom.step(1/60,p,a,.245,5.75,zoom)
    assert.ok(Math.abs(next-zoom)<.34)
    zoom=next
  }
  boom.reset()
  const clear=new Vector3(30,1.22,30)
  assert.equal(boom.step(1/60,clear,Math.PI,.245,5.75,5.75),5.75)
  const easing=boom.step(1/60,clear,Math.PI,.245,5,5.75)
  assert.ok(easing>5&&easing<5.75)
})

test('Indoor turns at the doorway and in corners keep both pivot and lens inside the room',()=>{
  for(const [x,z] of [[0,5.75],[4.8,-5.7],[5.47,5.12],[-5.47,-5.7]]){
    const boom=cameraBoom({range:roomRange}),p=new Vector3(x,1.14,z)
    let zoom=5
    for(let i=-45;i<190;i++){
      const a=Math.max(0,i)*.035
      const center=p.clone().addScaledVector(new Vector3(-Math.cos(a),0,Math.sin(a)),roomShoulder(p))
      assert.ok(Math.max(Math.abs(center.x),Math.abs(center.z))<6.04)
      const next=boom.step(1/60,center,a,.19,5,zoom)
      const lens=center.addScaledVector(direction(a,.19),next)
      assert.ok(Math.max(Math.abs(lens.x),Math.abs(lens.z))<=6.040001)
      if(i>=0)assert.ok(Math.abs(next-zoom)<.4)
      zoom=next
    }
  }
})
