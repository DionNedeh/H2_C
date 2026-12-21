import test from 'node:test'
import assert from 'node:assert/strict'
import {buttonKey,takeInput,padActions,puzzleOpen} from '../src/controls.js'
import {createPad} from '../src/gamepad.js'
import {installVisits} from '../src/visits.js'
import {shops} from '../src/places.js'
import {phrases} from '../src/journey.js'
import {doors,prisms} from '../src/almanac.js'
import {melody} from '../src/voyage.js'
import {label} from '../src/bindings.js'
import {createPlayer} from '../src/motion.js'

test('a held interaction key cannot keep a Koi preview alive after Q is released',()=>{
  const s=createPlayer(),held=new Set(['KeyQ']),pressed=new Set(held)
  s.unlocked=true
  const tick=()=>{
    const k=takeInput(held,pressed,Math.PI,!!s.aim)
    s.step(1/120,k)
    return k
  }
  tick()
  assert.ok(s.aim&&!s.aim.blocked)
  held.add('KeyE');pressed.add('KeyE')
  tick()
  assert.ok(s.aim)
  held.delete('KeyQ')
  const release=tick()
  assert.ok(release.aiming&&!release.hold)
  assert.equal(s.aim,null)
  assert.ok(s.ride?.cast)
  assert.equal(tick().aiming,false)
})

test('a short tap survives a missed frame but queued actions only apply to one physics step',()=>{
  const held=new Set(['KeyW','KeyD','ShiftLeft']),pressed=new Set(['KeyQ','Space','KeyL','KeyA'])
  const first=takeInput(held,pressed,.76,false),next=takeInput(held,pressed,.76,false)
  assert.ok(first.cast&&first.catch&&!first.hold&&first.jump&&!first.up&&first.call)
  assert.ok(!next.cast&&!next.catch&&!next.jump&&!next.call)
  assert.equal(first.note,0)
  assert.equal(next.note,null)
  assert.equal(next.bend,1)
  assert.ok(next.sprint)
  assert.ok(Math.abs(next.move.length()-1)<1e-8)
  assert.deepEqual(next.move,first.move)
})

test('HUD buttons receive native activation once without producing gameplay commands',()=>{
  for(const code of ['Enter','NumpadEnter','Space']){
    let prevented=false
    const e={code,target:{tagName:'BUTTON'},repeat:false,preventDefault:()=>prevented=true}
    assert.equal(buttonKey(e),true)
    assert.equal(prevented,false)
    e.repeat=true
    assert.equal(buttonKey(e),true)
    assert.equal(prevented,true)
    e.target.tagName='CANVAS'
    assert.equal(buttonKey(e),false)
  }
  assert.equal(buttonKey({code:'KeyQ',target:{tagName:'BUTTON'}}),false)
})

test('keyboard movement and actions keep their original values without a controller',()=>{
  const k=takeInput(new Set(['KeyW','KeyD','KeyC','ShiftRight','Space']),new Set(['KeyD','KeyE','KeyP','KeyT','KeyL']),0,false)
  assert.deepEqual({...k,move:k.move.toArray(),aim:k.aim.toArray()},Object.freeze({
    move:[-1/Math.sqrt(2),0,1/Math.sqrt(2)],aim:[0,0,1],aiming:false,bend:1,choice:1,note:2,
    call:true,cast:false,catch:true,hold:false,cancel:false,jump:false,up:true,door:false,
    post:true,sprint:true,slow:true,reset:false
  }))
})

test('a partial stick preserves strength, bends the wake and combines with keys without faster diagonals',()=>{
  const pad=createPad().state
  pad.moveX=.3;pad.moveY=-.4
  const partial=takeInput(new Set(),new Set(),.23,true,pad)
  assert.ok(Math.abs(partial.move.length()-.5)<1e-12)
  assert.equal(partial.bend,.3)
  const mixed=takeInput(new Set(['KeyD','KeyW']),new Set(),.23,true,pad)
  assert.ok(Math.abs(mixed.move.length()-1)<1e-12)
  assert.equal(mixed.bend,1)
})

function controller(){
  const s=createPlayer(),visits=installVisits(s)
  const p={mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:16},()=>({value:0}))}
  const pad=createPad(()=>[p]),pressed=new Set(),held=new Set()
  let time=0
  function tick(buttons=[],x=0,y=0){
    p.axes[0]=x;p.axes[1]=y
    p.buttons.forEach((b,i)=>{b.value=Number(buttons.includes(i))})
    pad.poll(time+=16)
    padActions(pad,{puzzle:puzzleOpen(s),room:!!s.room,aiming:!!s.aim},code=>pressed.add(code==='Enter'?'KeyE':code))
    const input=takeInput(held,pressed,Math.PI,!!s.aim,pad.state)
    visits.step(1/120,input)
    return input
  }
  function tap(button){tick([button]);tick()}
  return {s,tick,tap,note:n=>tap([14,13,15][n])}
}

test('the Koi trigger releases to cast even with interact still held',()=>{
  const {s,tick}=controller()
  s.unlocked=true
  tick([6])
  assert.ok(s.aim&&!s.aim.blocked)
  tick([6,2])
  assert.ok(s.aim)
  const input=tick([2])
  assert.ok(input.aiming&&!input.hold)
  assert.equal(s.aim,null)
  assert.ok(s.ride?.cast)
})

test('D-pad notes finish both bell phrases and the outer directions select a berth',()=>{
  const {s,tick,tap,note}=controller(),q=s.quest
  q.stage='music'
  tap(0)
  assert.ok(q.playing)
  for(const tune of phrases){
    for(let i=0;q.playing&&i<550;i++)tick()
    assert.ok(!q.playing)
    for(const n of tune)note(n)
  }
  assert.equal(q.stage,'arrival')
  q.stage='choose'
  tap(15);tap(13)
  assert.equal(q.berth,1)
  tap(14)
  assert.equal(q.berth,0)
  tap(0)
  assert.equal(q.stage,'lead')
})

test('a gradual stick flick answers only once and cannot walk on the closing frame or while held',()=>{
  const {s,tick}=controller()
  s.quest.stage='music'
  s.quest.round=1;s.quest.progress=4
  assert.equal(tick([],.32).note,null)
  assert.equal(tick([],.75).note,2)
  assert.equal(s.quest.stage,'arrival')
  assert.equal(tick([],1).move.length(),0)
  tick()
  assert.equal(tick([],1).move.length(),1)
})

test('a bookshop order accepts controller choices, a traced constellation, delivery and Night Post',()=>{
  const {s,tap,tick,note}=controller()
  const room=shops.find(r=>r.trade==='library')
  s.p.copy(room.door)
  tap(2)
  assert.equal(s.room,room)
  const at=(x,z)=>{s.p.set(x,0,z);tap(2)}
  at(0,-2);tap(0)
  for(const [x,z] of [[-3.1,-.25],[3.07,-.12]]){
    at(x,z)
    note(s.visits.dialog.answer)
    assert.equal(s.visits.dialog,null)
  }
  at(-3.86,-2.81)
  const d=s.visits.dialog
  for(const [i,n] of d.pattern.entries()){
    const [x,y]=[[-1,0],[0,1],[1,0]][n]
    assert.equal(tick([],x,y).note,n)
    assert.equal(tick([],x,y).note,null)
    assert.equal(d.index,i+1)
    tick()
  }
  assert.equal(s.visits.dialog,null)
  at(2.42,2.6);tap(0)
  assert.ok(s.visits.done.has(room.id))
  tap(6)
  assert.ok(s.visits.post)
  assert.equal(s.room,null)
})

test('repeated directions turn all three gears and answer every shell melody in reverse',()=>{
  const {s,tap,tick,note}=controller()
  const a=s.voyage
  a.panel={kind:'gears',hands:[1,2,3],time:0}
  for(const n of [0,0,0,1,1,1,2,2])note(n)
  assert.equal(a.panel,null)
  a.panel={kind:'song',round:0,listen:false,beat:-1,index:0,time:0}
  for(const tune of melody){
    const d=a.panel
    for(let i=0;d.listen&&i<550;i++)tick()
    tap(3)
    assert.match(label(d.error,'pad'),/Play D-pad [←↓→] next/)
    for(const n of [...tune].reverse())note(n)
  }
  assert.equal(a.panel,null)
})

test('door riddles accept all three directions and prisms use only the outer pair',()=>{
  const {s,tap,note}=controller(),a=s.voyage
  for(const door of doors){
    a.panel={kind:'door',door,index:0,time:0}
    note((door.answer+1)%3)
    assert.ok(a.panel.error)
    note(door.answer)
    assert.ok(a.marks.has(door.id))
    tap(0)
    assert.equal(a.panel,null)
  }
  s.journal={dirty:false}
  a.stage=7
  for(const [i,prism] of prisms.entries()){
    a.panel={kind:'prism',i,time:0}
    note(1)
    assert.equal(a.prisms[i],0)
    const direction=prism.target===3?0:2
    for(let j=0;j<3&&a.prisms[i]!==prism.target;j++)note(direction)
    assert.equal(a.prisms[i],prism.target)
    if(a.panel)tap(0)
    assert.equal(a.panel,null)
  }
  assert.equal(a.stage,8)
})
