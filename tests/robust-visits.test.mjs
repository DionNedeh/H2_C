import test from 'node:test'
import assert from 'node:assert/strict'
import {createPlayer,v} from '../src/motion.js'
import {installVisits,visitGoal} from '../src/visits.js'
import {installSave} from '../src/save.js'
import {mapChoices} from '../src/service-ui.js'
import {allAddresses,guestHouses,inn,shops} from '../src/places.js'
import {berths} from '../src/journey.js'
import {label} from '../src/bindings.js'
import {createPad} from '../src/gamepad.js'
import {padActions,puzzleOpen,takeInput} from '../src/controls.js'

const dt=1/120
function session(storage={raw:null,getItem(){return this.raw},setItem(_,raw){this.raw=raw}}){
  const events=[],signal=(...event)=>events.push(event)
  const s=createPlayer(signal),visits=installVisits(s,signal)
  // Every shore is open and the inn is moored, as after the first evening.
  Object.assign(s.quest,{stage:'open',roundTrip:true,docked:0,finale:1})
  s.quest.inn.copy(berths[0].p);s.unlocked=true
  const save=installSave(s,storage)
  const step=(keys={})=>{visits.step(dt,{move:v(),aim:v(0,0,-1),bend:0,...keys});save.step(dt)}
  const enter=room=>{
    const p=room===inn?s.quest.inn.clone().add(v(3,0,0)):room.door
    s.restore(p.x,p.z,0)
    s.visits.done.add(room.id)
    step({door:true})
    assert.equal(s.room,room)
  }
  const reach=p=>{s.restore(p.x,p.z,0);step()}
  return {s,a:s.visits,visits,save,storage,events,step,enter,reach}
}
// The pause map only writes to its elements, so plain objects will do. Its
// moving dots are drawn on a second canvas, whose brush can ignore every call.
const brush=new Proxy({},{get:(target,name)=>target[name]??(()=>{}),set:(target,name,value)=>{target[name]=value;return true}})
function pauseMap(s){
  globalThis.Option??=class{constructor(text,value){this.text=text;this.value=value}}
  const page=new Map()
  const el=id=>{
    if(!page.has(id))page.set(id,{style:{},dataset:{},textContent:'',options:[],
      getContext:()=>brush,addEventListener(){},append(){},replaceChildren(...options){this.options=options}})
    return page.get(id)
  }
  globalThis.document??={createElement:()=>({append(){}}),createTextNode:text=>text}
  // Ask for less motion, so the map holds still and schedules no frames.
  globalThis.matchMedia??=()=>({matches:true})
  const show=mapChoices(el,s,Object.assign(()=>{},{pick:()=>null}))
  return id=>{show(0);return el(id).textContent}
}

test('going back to the garden returns a letter from any shore instead of carrying it to the postbox',()=>{
  for(const room of [shops[0],inn,guestHouses[0]]){
    const g=session(),{s,a}=g,read=pauseMap(s)
    assert.equal(read('home'),'Back to garden')
    a.best.set(room.id,40)
    g.enter(room);g.step({post:true})
    for(const p of a.post.route.slice(0,-1))g.reach(p)
    assert.equal(a.post.index,5)
    // The button has to say so before it is pressed.
    assert.equal(read('home'),'Return letter & go home',room.name)
    g.visits.exit();s.rescue(true);g.step()
    assert.equal(a.post,null,room.name)
    assert.equal(a.best.get(room.id),40)
    assert.equal(read('home'),'Back to garden')
  }
})

test('being carried back to shore keeps the letter and its clock',()=>{
  const g=session(),{s,a}=g
  g.enter(shops[0]);g.step({post:true})
  g.reach(a.post.route[0])
  const {post}=a
  s.rescue()
  assert.equal(a.post,post)
  assert.equal(post.index,1)
})

test('a tracked place waits behind the letter and returns after delivery, cancellation or a reload',()=>{
  const place=shops[12]
  for(const finish of ['deliver','cancel']){
    const g=session(),{s,a}=g
    g.enter(shops[0])
    a.pin=place
    g.step({post:true})
    assert.equal(visitGoal(s).p,a.post.route[0])
    g.reach(a.post.route[0])
    assert.equal(visitGoal(s).p,a.post.route[1])
    g.save.flush()
    const back=session(g.storage)
    assert.equal(back.s.journal.status,'Saved in this browser')
    assert.equal(back.a.post.index,1)
    assert.equal(back.a.pin,place)
    if(finish==='cancel')g.step({cancel:true})
    else for(const p of a.post.route.slice(1))g.reach(p)
    assert.equal(a.post,null)
    assert.equal(a.best.has(shops[0].id),finish==='deliver')
    assert.equal(a.pin,place)
    assert.equal(visitGoal(s).label,place.name)
  }
})

test('the map names the chime rather than the waiting marker when a delivery stops at a second shop',()=>{
  const g=session(),{s,a}=g,read=pauseMap(s)
  g.enter(shops[0])
  a.pin=shops[12]
  assert.equal(read('destination'),'Outside  ·  '+shops[12].name)
  g.step({post:true})
  g.enter(shops[1])
  assert.equal(read('destination'),shops[1].name+'  ·  '+visitGoal(s).label)
  assert.doesNotMatch(read('destination'),/Outside/)
})

test('a workbench explains that the order is served instead of sending Nyx to the door first',()=>{
  const g=session(),{s,a}=g
  const bench=()=>{
    s.p.set(-3.1,0,-.25);s.ground=true
    g.events.length=0;g.step({catch:true})
    assert.equal(a.dialog,null)
    return label(g.events.find(([name])=>name==='hint')[1],'keys')
  }
  for(const room of allAddresses){
    g.enter(room)
    assert.equal(bench(),'Order served · B to leave or P to carry a letter',room.name)
    g.visits.exit()
  }
  // P does nothing while a letter is already on its way.
  g.enter(shops[0]);g.step({post:true})
  g.enter(shops[1])
  assert.equal(bench(),'Order served · B to continue your route')
  // An unfinished order still points at the bench that comes next.
  a.done.delete(shops[1].id);a.orders.set(shops[1].id,{id:shops[1].id,progress:1})
  g.visits.exit();a.post=null;g.visits.enter(shops[1])
  assert.match(bench(),/^Try .+ first$/)
})

// The same path as main.js: poll, translate buttons, then two ticks a frame.
function controller(){
  const g=session(),{s,visits}=g
  const device={mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:16},()=>({value:0}))}
  const pad=createPad(()=>[device]),pressed=new Set(),held=new Set()
  let now=0
  function frame(buttons=[],ticks=2){
    device.buttons.forEach((b,i)=>{b.value=Number(buttons.includes(i))})
    pad.poll(now+=1000/60)
    padActions(pad,{puzzle:puzzleOpen(s),room:!!s.room,aiming:!!s.aim},code=>pressed.add(code==='Enter'?'KeyE':code))
    for(let i=0;i<ticks;i++)visits.step(dt,takeInput(held,pressed,s.yaw,!!s.aim,pad.state))
  }
  const tap=button=>{frame([button]);frame([button]);frame()}
  const wait=seconds=>{for(let i=0;i<seconds*60;i++)frame()}
  return {...g,frame,tap,wait,press:code=>pressed.add(code)}
}
const B=1,LT=6

test('the second tap of a double press on the way out cannot return the letter',()=>{
  const g=controller(),{s,a}=g
  g.enter(shops[0]);g.wait(.1)
  g.tap(LT)
  const {post}=a
  assert.ok(post)
  g.wait(1);g.reach(post.route[0])
  g.enter(shops[1]);g.wait(.1)
  g.tap(B)
  assert.equal(s.room,null)
  g.tap(B);g.tap(B)
  assert.equal(a.post,post)
  assert.equal(post.index,1)
  // Once the street has faded in, the same button still returns it.
  g.wait(.7);g.tap(B)
  assert.equal(a.post,null)
})

test('a double press while taking a letter does not cast a leap from the doorstep',()=>{
  const g=controller(),{s,a}=g
  g.enter(shops[0]);g.wait(.1)
  g.tap(LT)
  assert.ok(a.post)
  g.tap(LT)
  assert.equal(s.ride,null);assert.equal(s.aim,null)
  assert.ok(s.ground)
  g.wait(.7)
  g.frame([LT])
  assert.ok(s.aim)
})

test('only the button that opened the door is held back, even when a frame passes without a tick',()=>{
  const g=controller(),{s,a}=g
  g.enter(shops[0]);g.wait(.1)
  g.tap(LT);g.wait(1)
  g.enter(shops[1]);g.wait(.1)
  // A fast display can poll twice before the simulation takes the press.
  g.frame([B],0);g.frame([],0);g.frame()
  assert.equal(s.room,null)
  g.tap(B)
  assert.ok(a.post)
  g.wait(1)
  g.enter(shops[1]);g.wait(.1)
  // The right shoulder leaves as well, and B is then a fresh decision.
  g.tap(5)
  assert.equal(s.room,null)
  g.tap(B)
  assert.equal(a.post,null)
})

test('the keyboard keeps its own keys for leaving a shop and returning a letter',()=>{
  const g=controller(),{s,a}=g
  g.enter(shops[0]);g.wait(.1)
  g.press('KeyP');g.frame()
  assert.ok(a.post)
  g.press('KeyX');g.frame()
  assert.equal(a.post,null)
  assert.equal(s.room,null)
})
