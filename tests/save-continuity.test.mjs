import test from 'node:test'
import assert from 'node:assert/strict'
import {createPlayer,v} from '../src/motion.js'
import {districts} from '../src/land.js'
import {berths} from '../src/journey.js'
import {guestHouses} from '../src/places.js'
import {installVisits,visitGoal} from '../src/visits.js'
import {installSave} from '../src/save.js'

const dt=1/120
function storage(raw=null){
  return {raw,writes:0,getItem(){return this.raw},setItem(_,data){this.raw=data;this.writes++}}
}
function session(file=storage()){
  const s=createPlayer(),visits=installVisits(s),save=installSave(s,file)
  function step(input){
    visits.step(dt,{move:v(),bend:0,...input})
    save.step(dt)
  }
  return {s,file,save,visits,step}
}

test('an idle journal detects a competing save or deletion before promising a checkpoint',()=>{
  for(const cleared of [false,true]){
    const {s,file,save}=session()
    if(cleared)file.raw=null
    else{
      const other=session(file)
      other.s.restore(4,-29,.75)
      other.save.step(dt)
    }
    const {raw,writes}=file
    if(cleared)save.step(7)
    else save.flush()
    assert.match(s.journal.status,/another tab/)
    s.restore(14,-58,0)
    save.step(dt)
    assert.equal(file.raw,raw)
    assert.equal(file.writes,writes)
  }
})

test('a city letter resumes before postcards existed, while a broken album stays protected',()=>{
  const {s,file,visits,step}=session(),room=guestHouses[0]
  Object.assign(s.quest,{stage:'open',roundTrip:true,train:true,finale:1,docked:0})
  s.quest.inn.copy(berths[0].p)
  step()
  s.restore(room.door.x,room.door.z,0)
  s.visits.done.add(room.id)
  visits.enter(room)
  step({post:true})
  const post=s.visits.post
  s.restore(post.route[0].x,post.route[0].z,0)
  step()
  const data=JSON.parse(file.raw)
  delete data.voyage.postcards
  const back=session(storage(JSON.stringify(data))).s
  assert.ok(back.journal.restored)
  assert.equal(back.luna.postcards.size,0)
  assert.equal(back.visits.post.index,1)
  assert.equal(back.visits.post.elapsed,post.elapsed)
  assert.equal(back.visits.post.origin,post.origin)
  assert.deepEqual(visitGoal(back).p,post.route[1])

  data.voyage.postcards=null
  const raw=JSON.stringify(data),broken=session(storage(raw))
  broken.save.step(7)
  assert.equal(broken.s.journal.restored,false)
  assert.match(broken.s.journal.status,/protected/)
  assert.equal(broken.file.writes,0)
  assert.equal(broken.file.raw,raw)
})

test('reshaping a Koi shortcut saves its new bend and landing without earning another star',()=>{
  const {s,file,step}=session()
  function cast(bend){
    s.restore(5,-28,0)
    step()
    const aim=districts[2].p.clone().sub(s.p).setY(0).normalize()
    step({catch:true,cast:true,hold:true,aim,bend})
    for(let i=0;i<16;i++)step({hold:true,aim,bend})
    step({aim})
    assert.ok(s.ride)
    for(let i=0;i<480&&s.ride;i++)step()
    assert.ok(s.ground)
    assert.equal(s.links.length,2)
    return s.links[1].curve.points
  }
  const first=cast(0),stars=s.journal.earned.size,second=cast(1)
  assert.notDeepEqual(second,first)
  assert.equal(s.journal.earned.size,stars)
  const back=session(file).s
  assert.ok(back.journal.restored)
  assert.deepEqual(back.links[1].curve.points,second)
  assert.deepEqual(back.p,s.p)
})
