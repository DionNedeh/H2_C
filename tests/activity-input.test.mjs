import test from 'node:test'
import assert from 'node:assert/strict'
import {createPlayer,v} from '../src/motion.js'
import {berths,chimes,conductor} from '../src/journey.js'
import {clock,shell} from '../src/almanac.js'
import {installVisits} from '../src/visits.js'

function session(){
  const events=[]
  const signal=name=>events.push(name)
  const s=createPlayer(signal),visits=installVisits(s,signal)
  Object.assign(s.quest,{stage:'open',roundTrip:true,train:true,docked:0,finale:1})
  s.quest.inn.copy(berths[0].p)
  s.finished=s.unlocked=true
  const step=(keys={})=>visits.step(1/120,{move:v(),aim:v(0,0,-1),bend:0,...keys})
  return {s,step,events}
}

test('the overhead Skytrain never draws a walking route for the inn',()=>{
  const {s,step}=session(),q=s.quest
  s.restore(q.inn.x+3,q.inn.z,0)
  step({catch:true})
  step({choice:1,catch:true})
  assert.equal(q.stage,'lead')
  const distance=q.road.length
  s.restore(conductor.x,conductor.z,0)
  step({catch:true})
  assert.ok(q.trip)
  let crossed=false
  for(let i=0;q.trip&&i<4000;i++){
    step()
    if(s.p.x< -15&&s.p.z< -10&&s.p.z> -30)crossed=true
  }
  assert.ok(crossed&&!q.trip)
  assert.equal(q.road.length,distance)
  s.restore(-20,-28,0)
  step()
  assert.ok(q.road.length>distance)
})

test('rescuing during a jump in the chase cancels the course and returns Nyx to safe ground',()=>{
  const {s,step,events}=session()
  s.voyage.stage=3
  s.restore(clock.x,clock.z+3,0)
  const start=s.p.clone()
  step({catch:true})
  step({catch:true})
  assert.equal(s.voyage.run.kind,'race')
  step({jump:true})
  for(let i=0;i<10;i++)step({up:true})
  assert.ok(!s.ground)
  step({reset:true})
  assert.equal(s.voyage.run,null)
  assert.equal(s.voyage.stage,3)
  assert.equal(s.voyage.best,0)
  assert.ok(s.ground&&s.p.equals(start))
  assert.ok(events.includes('rescue'))
})

test('rescue closes the bells, berth choice and ticket window without advancing or boarding',()=>{
  const {s,step,events}=session(),q=s.quest
  s.restore(q.inn.x+3,q.inn.z,0)
  step({catch:true})
  step({choice:1})
  assert.equal(q.stage,'choose')
  step({reset:true})
  assert.equal(q.stage,'open')
  assert.equal(q.berth,q.docked)

  s.restore(conductor.x,conductor.z,0)
  step({catch:true})
  assert.equal(s.voyage.panel.kind,'rail')
  step({reset:true})
  assert.equal(s.voyage.panel,null)
  assert.equal(q.trip,null)

  q.stage='shoal'
  s.restore(chimes.x,chimes.z,0)
  step({catch:true})
  assert.equal(q.stage,'music')
  step({reset:true})
  assert.equal(q.stage,'shoal')
  assert.equal(q.playing,false)
  assert.equal(events.filter(e=>e==='rescue').length,3)
})

test('the shell hides the first phrase until its first note, just like a replay',()=>{
  const {s,step,events}=session()
  s.voyage.stage=9
  s.restore(shell.x,shell.z+3,0)
  step({catch:true})
  const panel=s.voyage.panel
  assert.equal(panel.kind,'song')
  assert.equal(panel.beat,-1)
  assert.ok(!events.includes('note'))
  step()
  assert.equal(panel.beat,0)
  assert.equal(events.at(-1),'note')
})
