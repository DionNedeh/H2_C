import test from 'node:test'
import assert from 'node:assert/strict'
import {createPlayer,v} from '../src/motion.js'
import {installVisits,visitGoal} from '../src/visits.js'
import {newJournal,observeProgress,awardKeys,travelTo,districtPins,placeOf,stops} from '../src/progress.js'
import {chapter,doors,wildlife,wardPins,landmarks} from '../src/almanac.js'
import {fieldPrompt} from '../src/voyage.js'
import {conversations} from '../src/luna.js'
import {berths} from '../src/journey.js'
import {guestHouses} from '../src/places.js'
import {atlas} from '../src/atlas.js'

function session(){
  const s=createPlayer(),visits=installVisits(s)
  s.journal=newJournal()
  Object.assign(s.quest,{stage:'open',finale:1,roundTrip:true,docked:0})
  s.quest.inn.copy(berths[0].p)
  observeProgress(s)
  return {s,visits}
}

test('Pocket doors keep their pin until E is in reach on all three islands',()=>{
  const {s}=session()
  for(const door of doors){
    s.restore(door.p.x+2.17,door.p.z,0)
    s.visits.pin=door
    observeProgress(s)
    assert.equal(fieldPrompt(s),null)
    assert.equal(visitGoal(s).p,door.p,door.name)
    s.restore(door.p.x+1.97,door.p.z,0)
    observeProgress(s)
    assert.equal(fieldPrompt(s)?.door,door)
    assert.equal(s.visits.pin,null)
  }
})

test('A field sketch at the edge of viewing range leaves no stale pin',()=>{
  for(const creature of wildlife){
    const {s,visits}=session()
    s.restore(creature.p.x+2.6,creature.p.z,0)
    s.visits.pin=creature
    s.voyage.wait=1
    visits.step(1/120,{move:v(),catch:true})
    observeProgress(s)
    assert.ok(s.voyage.marks.has(creature.id),creature.name)
    assert.equal(s.visits.pin,null)
  }
})

test('Stops and landmarks clear on arrival while Luna pins wait for a conversation',()=>{
  const {s}=session()
  for(const site of [...stops,...landmarks,...conversations]){
    s.restore(site.p.x+(site.reach||2.5)-.2,site.p.z,0)
    s.visits.pin=site
    observeProgress(s)
    assert.equal(s.visits.pin,site.region==null?null:site,site.name)
  }
})

test('Entering Apricot & Ash across the boundary unlocks travel to its own ward',()=>{
  const {s,visits}=session()
  for(const key of awardKeys.slice(0,10))s.journal.earned.set(key,0)
  s.voyage.stage=chapter.length
  const room=guestHouses[1],ward=wardPins.find(w=>w.area===placeOf(s,room))
  s.restore(room.door.x+1.55,room.door.z,0)
  const street=s.last
  assert.notEqual(street,ward.area)
  s.visits.pin=ward
  visits.step(1/120,{move:v(),catch:true})
  observeProgress(s)
  assert.equal(s.room,room)
  assert.deepEqual([...s.voyage.marks],[ward.id])
  assert.equal(s.visits.pin,null)
  visits.exit()
  assert.equal(s.last,street)
  assert.equal(travelTo(s,street),false)
  assert.equal(travelTo(s,ward.area),true)
  assert.equal(s.last,ward.area)
})

test('Bellwater Market and the moored inn are separately selectable at their goal positions',()=>{
  const {s}=session()
  const ctx=new Proxy({createLinearGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]??(()=>{})})
  const draw=atlas({getContext:()=>ctx,getBoundingClientRect:()=>({width:460,height:450,left:0,top:0})})
  const pick=p=>draw.pick(230+3.78*(p.x+2),225+3.78*(p.z+29))
  s.visits.pin=districtPins[2]
  draw(s,0)
  assert.equal(pick(visitGoal(s).p),'district/2')
  assert.equal(pick(s.quest.inn),'inn')
})
