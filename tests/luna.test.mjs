import test from 'node:test'
import assert from 'node:assert/strict'
import {createPlayer,v,obstacles} from '../src/motion.js'
import {installVisits,visitGoal} from '../src/visits.js'
import {installSave} from '../src/save.js'
import {memories,nearMemory,lunaAction,lunaStep,duet} from '../src/luna.js'
import {guideRange} from '../src/moonlight.js'
import {phrases} from '../src/journey.js'
import {districts} from '../src/land.js'
import {shops} from '../src/places.js'
import {postalRun} from '../src/post.js'

function setup(storage={data:null,getItem(){return this.data},setItem(key,value){this.data=value}}){
  const s=createPlayer(),visits=installVisits(s),save=installSave(s,storage)
  const events=[],signal=(kind,data)=>events.push([kind,data])
  const step=(k={},dt=1/120)=>{
    visits.step(dt,{move:v(),aim:v(0,0,-1),bend:0,...k})
    lunaStep(s,dt,k,signal);save.step(dt)
  }
  return {s,visits,save,step,call:()=>step({call:true}),events,storage,l:s.luna}
}
test('seven memories require finishing the exchanges in their actual districts and preserve the 54-star ledger',()=>{
  const {s,l,call,step,events,storage}=setup()
  for(const m of memories){
    s.visits.pin=m
    s.restore(m.p.x,m.p.z,0);step()
    const before=s.journal.earned.size
    assert.equal(s.last,m.region)
    assert.equal(s.visits.pin,m)
    assert.equal(nearMemory(s),m)
    assert.equal(lunaAction(s),'Talk to Luna')
    call();assert.equal(l.line,m.lines[0]);assert.equal(l.speaker,'Luna')
    step({cancel:true})
    assert.ok(!l.memories.has(m.region))
    call();call()
    assert.equal(l.line,m.lines[1]);assert.equal(l.speaker,'Nyx')
    call()
    assert.equal(l.line,m.lines[2]);assert.ok(l.memories.has(m.region))
    assert.equal(s.visits.pin,null)
    assert.equal(s.journal.earned.size,before)
    assert.ok(JSON.parse(storage.data).memories.includes(m.region))
    if(l.memories.size===7){
      assert.equal(lunaAction(s),'Next')
      call();assert.equal(l.line,duet[0])
      call();assert.equal(l.line,duet[1])
    }
    assert.equal(lunaAction(s),'Close')
    call();call()
    assert.equal(l.chat,null);assert.ok(l.guide>0)
  }
  assert.equal(events.filter(e=>e[0]==='memory').length,7)
  assert.deepEqual(setup(storage).l.memories,l.memories)
})
test('a journal from before Luna keeps its rank, goals and best times. New pins survive reload',()=>{
  const {s,storage,step}=setup()
  for(const r of shops.slice(0,10))s.visits.done.add(r.id)
  s.visits.best.set(shops[0].id,53.6);step()
  const old=JSON.parse(storage.data)
  delete old.memories
  storage.data=JSON.stringify(old)
  const b=setup(storage)
  assert.ok(b.s.journal.restored)
  assert.deepEqual(b.s.journal.earned,s.journal.earned)
  assert.equal(b.s.journal.trail,s.journal.trail)
  assert.equal(b.l.memories.size,0)
  assert.equal(b.s.visits.best.get(shops[0].id),53.6)
  b.s.visits.pin=memories[2];b.save.flush()
  assert.equal(setup(storage).s.visits.pin,memories[2])
  const broken=JSON.stringify({...old,memories:[7]})
  storage.data=broken
  assert.match(setup(storage).s.journal.status,/protected/)
  assert.equal(storage.data,broken)
})
test('Mooncall respects active mail, shop dialogue, and the edge of a solid facade',()=>{
  const {s,l,call,step,visits}=setup()
  s.visits.post=postalRun(shops[0])
  call()
  assert.equal(visitGoal(s).p,s.visits.post.route[0])
  assert.ok(l.guide>0&&!l.chat)
  step({cancel:true})
  assert.equal(l.guide,0)
  visits.enter(shops[1]);step();call()
  assert.ok(l.guide>0)
  s.visits.dialog={kind:'chat',target:'host'}
  call();assert.equal(l.guide,0);assert.equal(l.voice,0)
  assert.equal(s.visits.dialog.target,'host')
  const wall={x:0,z:3,r:1,y:0,h:4}
  assert.ok(guideRange(v(),v(0,0,1),12,[wall])<2)
  assert.equal(guideRange(v(),v(0,0,1),12,[{...wall,koiOnly:true}]),12)
  assert.equal(guideRange(v(),v(0,0,-1),12,[wall]),12)
})
test('bell echo is an audiovisual hint and never plays a phrase for the player',()=>{
  const {s,l,events,step,call}=setup()
  const q=s.quest
  Object.assign(q,{stage:'music',round:1,playing:true,progress:0})
  call();assert.equal(l.echo,-1)
  q.playing=false
  for(const [i,note] of phrases[1].entries()){
    call()
    assert.deepEqual(events.at(-1),['lunaEcho',note])
    assert.equal(q.progress,i)
    assert.equal(l.echo,note)
    step({note})
    assert.equal(l.echo,-1)
  }
  assert.equal(q.stage,'arrival')
})
test('Moonfall opens on descent only, releases on demand and never prevents landing',()=>{
  for(const unlocked of [false,true]){
    const {s,l,step}=setup()
    if(unlocked)l.memories.add(0)
    step({jump:true,up:true})
    assert.ok(s.vel.y>0&&!l.gliding)
    for(let i=0;i<82;i++)step({up:true})
    assert.equal(l.gliding,unlocked)
    if(unlocked)assert.ok(s.vel.y<0&&s.vel.y>=-3.5)
    const speed=s.vel.y
    step();assert.ok(!l.gliding&&s.vel.y<speed)
    for(let i=0;i<240&&!s.ground;i++)step({up:true})
    assert.ok(s.ground&&!l.gliding)
  }
})
test('ring tuning needs three memories and still checks the bent flight path for collisions',t=>{
  const {s,l,step}=setup()
  const count=obstacles.length
  t.after(()=>obstacles.length=count)
  s.restore(5,-32,0);s.unlocked=true
  const k={cast:true,hold:true,aim:districts[2].p.clone().sub(s.p).setY(0).normalize()}
  l.memories.add(0).add(1)
  step({...k,call:true,catch:true})
  assert.ok(s.aim.hoop&&!s.aim.aligned)
  l.memories.add(2)
  step({...k,call:true})
  assert.ok(s.aim.aligned&&!s.aim.blocked)
  const point=s.aim.curve.getPoint(.5)
  obstacles.push({x:point.x,y:point.y-1,z:point.z,r:.65,h:2})
  step({...k,call:true})
  assert.ok(s.aim.blocked)
  step({aim:k.aim})
  assert.ok(!s.ride&&!s.aim)
})
