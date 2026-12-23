import test from 'node:test'
import assert from 'node:assert/strict'
import {createPlayer,v,forward,natural} from '../src/motion.js'
import {berths,conductor} from '../src/journey.js'
import {guestHouses} from '../src/places.js'
import {installVisits} from '../src/visits.js'
import {installSave} from '../src/save.js'
import {chapter,prisms} from '../src/almanac.js'
import {lunaStep,memories} from '../src/luna.js'

// A session with the inn at home, a full circuit behind it and the first
// chapters done, driven by the same steps as the running game.
function fixture(stage=0,file={value:null,getItem(){return this.value},setItem(_,x){this.value=x}}){
  const events=[],signal=(kind,data)=>events.push([kind,data])
  const s=createPlayer(signal),visits=installVisits(s,signal),save=installSave(s,file)
  const step=(keys={},frames=1)=>{
    for(let i=0;i<frames;i++){
      const k={move:v(),aim:forward(s.yaw),bend:0,...keys}
      visits.step(1/120,k)
      lunaStep(s,1/120,k,signal)
      save.step(1/120)
    }
  }
  const E=()=>step({catch:true})
  const at=p=>{s.restore(p.x,p.z,0);step()}
  if(!s.journal.restored){
    Object.assign(s.quest,{stage:'open',roundTrip:true,train:true,docked:0,berth:0,finale:1})
    s.quest.inn.copy(berths[0].p);s.finished=s.unlocked=true
    for(const entry of chapter.slice(0,stage))s.voyage.marks.add(entry.id)
    s.voyage.stage=stage
    if(stage>1)s.visits.done.add(guestHouses[0].id)
    if(stage>6)s.visits.done.add(guestHouses[6].id)
    if(stage>7)s.voyage.prisms=prisms.map(p=>p.target)
    step()
  }
  const reload=()=>{
    const back=fixture(0,file)
    assert.ok(back.s.journal.restored,back.s.journal.status)
    return back.s
  }
  return {s,q:s.quest,visits,save,file,events,step,E,at,reload}
}
const count=(g,kind)=>g.events.filter(e=>e[0]===kind).length

// Board the local express and leap off after some seconds of the circuit.
function leap(seconds){
  const g=fixture()
  g.s.luna.memories.add(0)
  g.at(conductor);g.E();g.step({note:0,catch:true})
  g.q.trip.time=1.61+seconds;g.step()
  assert.equal(g.q.trip.phase,'cruise')
  g.events.length=0
  g.step({jump:true,up:true})
  assert.ok(!g.s.ground&&!g.q.trip)
  return g
}
// Keep going until Nyx lands, with the keys chosen from the time in the air.
function descend(g,keys){
  let t=0
  while(!g.s.ground&&t<12){
    g.step(keys(t));t+=1/120
  }
  assert.ok(g.s.ground)
  return t
}
test('a long glide from the Skytrain can end in a drop or a second jump without a rescue',()=>{
  for(let at=1;at<18;at+=1.7){
    const full=descend(leap(at),()=>({up:true}))
    for(const early of [.06,.2,.35])for(const jump of [false,true]){
      const g=leap(at),end=full-early
      descend(g,t=>({up:jump||t<end,jump:jump&&Math.abs(t-end)<1/240}))
      assert.equal(count(g,'rescue'),0,at+' s along, '+early+' s above the ground')
      if(jump)assert.equal(count(g,'airJump'),1)
    }
  }
})
test('looking around for a Koi landing after a double jump off the Skytrain does not send Nyx back to Cato',()=>{
  for(let at=1;at<18;at+=1.7){
    const g=leap(at),{s}=g
    let longest=0
    descend(g,t=>{
      const tick=Math.round(t*120)
      longest=Math.max(longest,t)
      return {up:true,jump:tick===72,cast:tick===78,catch:tick===78,hold:tick>=78}
    })
    assert.ok(s.aim&&longest>4.2)
    assert.equal(count(g,'rescue'),0,at+' s along')
  }
})
test('catching a trail on the way down starts a new time in the air',()=>{
  const g=fixture(),{s,step}=g,middle=natural.curve.getPointAt(.5)
  s.p.copy(middle);s.p.y+=3;s.ground=false
  // Hop off the trail and back on. Every leap is short, their sum is not.
  let air=0,longest=0,hop=0
  for(let i=0;i<4000&&air<6;i++){
    const back=middle.clone().sub(s.p).setY(0)
    step(s.ride?{jump:true}:{catch:!!s.near&&s.vel.y<-5,move:back.lengthSq()>.1?back.normalize():v()})
    hop=s.ride?0:hop+1/120
    if(!s.ride)air+=1/120
    longest=Math.max(longest,hop)
    assert.ok(!s.ground&&!count(g,'rescue'),'after '+air.toFixed(1)+' s')
  }
  assert.ok(air>=6&&longest<1.5)
})
test('falling or gliding with no ground in reach still brings Nyx back',()=>{
  for(const [height,up] of [[600,false],[60,true]]){
    const g=fixture(),{s,step}=g
    s.luna.memories.add(0)
    s.p.y+=height;s.ground=false
    step({up},8.3*120)
    assert.equal(count(g,'rescue'),1)
    assert.ok(s.ground)
  }
})
