import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createPlayer,v} from '../src/motion.js'
import {installVisits,visitGoal} from '../src/visits.js'
import {addresses,inn} from '../src/places.js'
import {postalRun,box} from '../src/post.js'

function setup(){
  const events=[]
  const s=createPlayer(),visits=installVisits(s,(name,data)=>events.push({name,data}))
  const step=(keys={})=>visits.step(1/120,{move:v(),aim:v(0,0,-1),bend:0,...keys})
  const begin=room=>{
    s.p.copy(room===inn?s.quest.inn:room.door)
    visits.enter(room)
    s.visits.done.add(room.id)
    step({post:true})
    assert.equal(s.room,null)
    assert.equal(s.visits.post.id,room.id)
  }
  return {s,visits,step,events,begin}
}
test('Night Post unlocks after service and sends all nineteen guests along five routes to the garden',()=>{
  const {s,visits,step,events,begin}=setup()
  visits.enter(inn);step({post:true})
  assert.equal(s.room,inn);assert.equal(s.visits.post,null)
  visits.exit()
  const regions=new Set()
  for(const shop of addresses){
    begin(shop)
    const post=s.visits.post
    regions.add(post.region)
    assert.equal(post.route.length,6)
    assert.equal(post.route.at(-1),box)
    for(const point of post.route){
      assert.equal(visitGoal(s).p,point)
      s.p.copy(point);step()
    }
    assert.equal(s.visits.post,null)
    assert.ok(s.visits.best.has(shop.id))
  }
  assert.equal(regions.size,5);assert.equal(s.visits.best.size,19)
  assert.equal(events.filter(e=>e.name==='chime').length,95)
  assert.equal(events.filter(e=>e.name==='posted').length,19)
})
test('Delivery progress ignores skipped chimes, can be cancelled, and retains the faster time',()=>{
  const {s,step,begin}=setup()
  begin(inn)
  s.p.copy(box);step()
  assert.equal(s.visits.post.index,0)
  step({cancel:true})
  assert.equal(s.visits.post,null)
  const finish=()=>{for(const p of postalRun(inn).route){s.p.copy(p);step()}}
  begin(inn);finish()
  const best=s.visits.best.get(inn.id)
  begin(inn);step();step();finish()
  assert.equal(s.visits.best.get(inn.id),best)
  assert.equal(s.quest.stage,'intro')
})
