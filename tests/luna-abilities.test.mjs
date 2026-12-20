import test from 'node:test'
import assert from 'node:assert/strict'
import {createPlayer,heading,obstacles,v} from '../src/motion.js'
import {takeInput} from '../src/controls.js'
import {installVisits} from '../src/visits.js'
import {lunaStep,lunaAction,memories,postcards,duet} from '../src/luna.js'
import {lunaUI} from '../src/luna-ui.js'
import {guideRange} from '../src/moonlight.js'
import {districts,here} from '../src/land.js'
import {conductor} from '../src/journey.js'
import {shops} from '../src/places.js'
import {facadeDistance} from '../src/sight.js'

function setup(worldSignal){
  const s=createPlayer(worldSignal),visits=installVisits(s,worldSignal),l=s.luna
  const events=[],signal=(kind,data)=>events.push([kind,data])
  function step(keys={},send=signal){
    const k={move:v(),aim:v(0,0,-1),bend:0,...keys}
    visits.step(1/120,k)
    lunaStep(s,1/120,k,send)
  }
  return {s,l,events,step}
}

function portrait(s,message){
  const nodes={},el=id=>nodes[id]??={classList:{toggle(){}}}
  return {el,ui:lunaUI(el,s,{burst(){}},()=>{},message)}
}

test('the reward notice leaves Luna’s third line and the final duet readable',()=>{
  for(const spot of [memories.at(-1),postcards.at(-1)]){
    const {s,l,step}=setup()
    s.restore(spot.p.x,spot.p.z,0)
    if(!spot.city)for(const m of memories.slice(0,-1))l.memories.add(m.region)
    let notice=false
    const {el,ui}=portrait(s,()=>{notice=true})
    const lines=spot.city?spot.lines:[...spot.lines,...duet]
    for(const [i,line] of lines.entries()){
      step({call:true},ui.signal)
      assert.equal(notice,i>=2)
      ui.update(false,notice)
      assert.equal(el('companion').hidden,false)
      assert.equal(el('lunaLine').textContent,line)
      assert.equal(el('lunaAction').textContent,i===lines.length-1?'Close':'Next')
    }
    ui.update(true,notice)
    assert.ok(el('companion').hidden)
    step({call:true},ui.signal)
    ui.update(false,notice)
    assert.ok(el('companion').hidden)
    ui.update(false,false)
    assert.equal(el('lunaAction').textContent,'Mooncall')
  }
})

test('Cato’s boarding notice cannot hide an entire Skytrain reply',()=>{
  let notice=false
  const {s,l,step}=setup(kind=>{if(kind==='say')notice=true})
  const {el,ui}=portrait(s)
  s.restore(conductor.x,conductor.z,0)
  Object.assign(s.quest,{stage:'open',finale:1,train:true})
  step({catch:true})
  assert.ok(notice&&s.quest.trip)
  assert.equal(lunaAction(s),'Chat')
  ui.update(false,notice)
  assert.ok(el('companion').hidden)
  step({call:true})
  ui.update(false,notice)
  assert.equal(el('companion').hidden,false)
  assert.ok(l.voice>0&&l.voice<6)
  assert.equal(el('lunaLine').textContent,l.line)
})

test('cancel on the same tick as a reply leaves the postcard unclaimed',()=>{
  const {s,l,step}=setup(),spot=postcards[0]
  s.restore(spot.p.x,spot.p.z,0)
  s.visits.pin=spot
  step({call:true})
  step({call:true})
  step({call:true,cancel:true})
  assert.equal(l.postcards.size,0)
  assert.equal(l.chat,null)
  assert.equal(l.guide,0)
  assert.equal(s.visits.pin,spot)
  assert.equal(lunaAction(s),'Talk to Luna')
})

test('a ring tune on the release tick cannot also trigger Mooncall or ride dialogue',t=>{
  const before=obstacles.length
  t.after(()=>obstacles.length=before)
  for(const blocked of [false,true]){
    const {s,l,step,events}=setup()
    s.restore(5,-32,0)
    s.unlocked=true
    l.memories.add(0).add(1).add(2)
    const yaw=heading(districts[2].p.clone().sub(s.p))
    step(takeInput(new Set(['KeyQ']),new Set(['KeyQ']),yaw,!!s.aim))
    assert.equal(lunaAction(s),'Tune ring')
    const p=s.aim.hoop
    if(blocked)obstacles.push({x:p.x,y:p.y-1,z:p.z,r:.65,h:2})
    step(takeInput(new Set(),new Set(['KeyL']),yaw,!!s.aim))
    assert.equal(s.aim,null)
    assert.equal(!!s.ride,!blocked)
    assert.equal(l.guide,0)
    assert.equal(events.length,0)
    if(!blocked){
      assert.ok(s.ride.line.aligned)
      assert.equal(lunaAction(s),'Chat')
      step({call:true})
      assert.equal(events.at(-1)[0],'lunaVoice')
    }
  }
})

test('Mooncall stops at the uphill shop on the climb from the lagoon to the belfry',()=>{
  const p=here(27,-37),dir=districts[3].p.clone().sub(p).setY(0).normalize()
  const {x,z,angle}=shops.find(shop=>shop.id==='clockworks1')
  const y=here(x,z).y,facade={x,y:y-.12,z,angle,scale:.97}
  const wall={x,y:y-.54,z,r:2,h:8,facade}
  const hit=facadeDistance(p.clone().setY(y+.24),dir,facade)
  assert.ok(hit>11&&hit<12)
  const stop=guideRange(p,dir,13,[wall])
  assert.ok(stop>10&&stop<hit)
  assert.equal(guideRange(p.clone().setY(y+10),dir,13,[wall]),stop)
  assert.equal(guideRange(p,dir,13,[{...wall,koiOnly:true}]),13)
})
