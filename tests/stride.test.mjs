import {test} from 'node:test'
import assert from 'node:assert/strict'
import {strideController} from '../src/stride.js'
import {createPlayer,angleDiff} from '../src/motion.js'
import {elevation} from '../src/land.js'

function rig(hz=60){
  const s=createPlayer(),dt=1/hz,sample=strideController()
  s.p.set(0,0,-4);s.yaw=0
  const m=sample(dt,s)
  function advance(frames,speed=0){
    for(let i=0;i<frames;i++){
      s.p.z+=speed*dt
      sample(dt,s)
    }
  }
  return {s,m,advance}
}

test('stride timing follows distance across refresh rates and stops against a wall',()=>{
  let phase
  for(const hz of [30,60,120,144]){
    const {s,m,advance}=rig(hz)
    s.vel.z=7.8
    advance(Math.round(.1*hz),7.8)
    assert.ok(m.push>.65)
    advance(hz-Math.round(.1*hz),7.8)
    assert.ok(m.run>.99&&m.push<.01)
    phase??=m.phase
    assert.ok(Math.abs(m.phase-phase)<1e-6)
    // The physics velocity can still point into an obstacle.
    s.sprint=1
    advance(Math.round(.13*hz))
    assert.ok(m.brake>.75)
    advance(hz)
    assert.ok(Math.abs(m.phase-phase)<1e-6)
    assert.ok(m.brake<.01&&m.run<.001&&m.lean<.001)
  }
})

test('paws hold their ground through support, then recover higher at speed',()=>{
  let lastLift=0
  for(const speed of [3.25,7.8,12.5]){
    const {s,m,advance}=rig(120)
    s.room={} // Use a flat floor for the entire 25 m sprint.
    s.sprint=speed>10?1:0
    advance(120,speed)
    const last=[null,null],samples=[0,0]
    let high=0
    for(let i=0;i<120;i++){
      advance(1,speed)
      for(const [j,f] of m.feet.entries()){
        high=Math.max(high,f.raise)
        if(!f.planted){last[j]=null;continue}
        assert.ok(Math.abs(f.raise)<1e-6)
        const z=f.stride+s.p.z
        if(last[j]!==null){
          assert.ok(Math.abs(z-last[j])<1e-5)
          samples[j]++
        }
        last[j]=z
      }
    }
    assert.ok(samples.every(count=>count>5))
    assert.ok(high>lastLift+.05)
    lastLift=high
  }
})

test('a slope changes individual paw heights without changing the player position',()=>{
  const {s,m,advance}=rig()
  const z=-17
  s.p.set(0,elevation(0,z),z)
  const start=s.p.clone()
  advance(1)
  for(const [i,f] of m.feet.entries()){
    const x=(i?1:-1)*(.151+f.spread)
    assert.ok(Math.abs(start.y+f.raise-elevation(x,z+f.stride))<1e-6)
  }
  assert.ok(Math.abs(m.feet[0].raise-m.feet[1].raise)>.003)
  assert.deepEqual(s.p,start)
})

test('banking takes the short way around and the tail follows the body',()=>{
  const {s,m,advance}=rig()
  s.yaw=Math.PI-.01;s.p.z-=5
  advance(1)
  s.yaw=-Math.PI+.01
  advance(1)
  assert.ok(Math.abs(angleDiff(m.heading,Math.PI))<.011&&Math.abs(m.turn)<.01)
  s.bank=.93;s.yaw+=1.1
  advance(5)
  assert.ok(m.turn>.55&&m.turn>m.follow&&m.follow>m.swish)
  advance(12)
  s.bank=0
  advance(6)
  assert.ok(m.turn<m.follow&&m.follow<m.swish)
  advance(60)
  assert.ok(Math.abs(m.swish)<.002)
})

test('a sprinting jump keeps its momentum, reaches before impact and settles',()=>{
  const {s,m,advance}=rig()
  s.room={}
  s.sprint=1
  advance(60,12.5)
  const phase=m.phase
  s.ground=false;s.vel.y=9;s.p.y=1.7
  advance(16,12.5)
  assert.equal(m.phase,phase)
  assert.ok(m.legFlight>.95&&m.tuck>.95&&m.lean>.3)
  s.vel.y=-7;s.p.y=.06
  advance(2,12.5)
  assert.ok(m.reach>.5&&m.legFlight<.01)
  s.ground=true;s.p.y=0;s.vel.y=0
  let peak=0
  for(let i=0;i<60;i++){
    s.impact=.94*Math.exp(-10*i/60)
    advance(1,12.5)
    peak=Math.max(peak,m.settle)
    assert.equal(m.legFlight,0)
    assert.ok(m.push<.01)
  }
  assert.ok(peak>.4&&m.settle<.001&&m.reach<.001)
})

test('a doorway or warp clears momentum and a moving train does not cause footfalls',()=>{
  const {s,m,advance}=rig()
  s.sprint=1;s.bank=1;s.impact=.8
  advance(15,12.5)
  assert.ok(m.turn>.5&&m.lean>.8&&m.settle>.5)
  s.room={};s.yaw=2
  advance(1)
  assert.equal(m.heading,2)
  for(const k of ['phase','lean','run','turn','swish','brake','push','settle'])assert.equal(m[k],0,k)
  assert.ok(m.feet.every(f=>!f.planted&&f.dx===0&&f.dz===0))
  s.room=null;s.bank=s.impact=s.sprint=0
  advance(20,7.8)
  s.p.x+=13
  advance(1)
  assert.ok(m.reset&&m.phase===0&&m.run===0)
  s.quest.trip={phase:'board'}
  s.ground=false;s.p.y=12;s.vel.y=-3;s.transfer=.04
  advance(4)
  assert.ok(m.reach>.75&&m.legFlight===0)
  s.quest.trip.phase='cruise';s.ground=true;s.vel.y=s.transfer=0
  advance(60,10)
  assert.ok(m.aboard>.99&&m.phase===0&&m.run===0)
  assert.ok(m.feet.every(f=>f.raise===0))
})
