import test from 'node:test'
import assert from 'node:assert/strict'
import {createPlayer,v} from '../src/motion.js'
import {berths,conductor} from '../src/journey.js'
import {porters} from '../src/isles.js'
import {depart} from '../src/crossing.js'
import {shops} from '../src/places.js'
import {startPost} from '../src/post.js'
import {installVisits} from '../src/visits.js'
import {installSave} from '../src/save.js'

function session(raw=null){
  const file={raw,writes:0,getItem(){return this.raw},setItem(_,data){this.raw=data;this.writes++}}
  const s=createPlayer(),visits=installVisits(s),save=installSave(s,file)
  return {s,q:s.quest,visits,save,file}
}
function protectedRecord(data){
  const raw=JSON.stringify(data),{s,file,save}=session(raw)
  save.step(7)
  assert.ok(!s.journal.restored)
  assert.match(s.journal.status,/protected/)
  assert.equal(file.raw,raw)
  assert.equal(file.writes,0)
}

test('returning to known stations saves landing immediately and keeps the departure point in transit',()=>{
  const {s,q,visits,save,file}=session()
  Object.assign(q,{stage:'open',roundTrip:true,train:true,docked:0,finale:1})
  q.inn.copy(berths[0].p)
  const {city,p}=porters[0]
  const dt=1/120,input={move:v()}
  // Both stations are already in the journal. Discovery cannot trigger a save.
  for(const stop of [p,conductor]){
    s.restore(stop.x,stop.z,0)
    save.step(dt)
  }
  for(const returning of [false,true]){
    const start=s.p.clone()
    if(!returning)q.interact(s,city.id)
    assert.ok(depart(s,city,returning))
    for(let frame=0;q.trip&&frame<3000;frame++){
      visits.step(dt,input)
      save.step(dt)
      if(q.trip&&frame%240===0)assert.deepEqual(session(file.raw).s.p,start)
    }
    assert.equal(q.trip,null)
    const back=session(file.raw).s
    assert.ok(back.journal.restored)
    assert.deepEqual(back.p,s.p)
    assert.equal(back.yaw,s.yaw)
    assert.equal(back.quest.trip,null)
  }
})

test('a letter with a cross-island origin cannot corrupt the next delivery star',()=>{
  const {s,save,file}=session()
  s.visits.done.add(shops[0].id)
  startPost(s,shops[0],()=>{})
  save.step(.01)
  const data=JSON.parse(file.raw)
  data.post[3]=null
  assert.ok(session(JSON.stringify(data)).s.journal.restored)
  data.post[3]=7
  protectedRecord(data)
})

test('a docking route must reach its berth, while an unfinished lead can still resume',()=>{
  const {s,q,save,file}=session()
  q.stage='lead'
  q.road.add(q.inn)
  s.restore(berths[0].p.x,berths[0].p.z,0)
  save.step(.01)
  assert.equal(session(file.raw).q.stage,'lead')
  assert.ok(q.interact(s))
  save.step(.01)
  const back=session(file.raw)
  assert.equal(back.q.stage,'docking')
  for(let i=0;i<600&&back.q.stage==='docking';i++)back.q.tick(back.s,1/60)
  assert.equal(back.q.stage,'open')
  const data=JSON.parse(file.raw)
  protectedRecord({...data,berth:1})
  data.road.at(-1)[3]=data.road[0][3]
  protectedRecord(data)
})
