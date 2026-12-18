import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createPlayer,v,flat,forward} from '../src/motion.js'
import {inn,shops,addresses,allAddresses,furniture} from '../src/places.js'
import {installVisits,visitGoal,outsidePrompt,roomTask} from '../src/visits.js'
import {lookControls} from '../src/look.js'

function game(){
  const signals=[]
  const signal=(...args)=>signals.push(args)
  const s=createPlayer(signal),visits=installVisits(s,signal)
  const step=(k={},n=1)=>{
    for(let i=0;i<n;i++)visits.step(1/120,{move:v(),aim:forward(s.yaw),bend:0,...k})
  }
  const walk=(x,z)=>{
    const point=v(x,0,z)
    for(let n=0;n<510&&flat(s.p,point)>.34;n++){
      step({move:point.clone().sub(s.p).setY(0).normalize()})
    }
    step({},35)
    assert.ok(flat(s.p,point)<.46,'Cannot reach '+[x,z]+' from '+s.p.toArray())
  }
  const interact=()=>step({catch:true})
  return {s,signals,visits,step,walk,interact}
}
function finishAction({s,step,interact}){
  const a=s.visits,d=a.dialog
  assert.ok(d,'Expected station interaction');assert.ok(roomTask(s).length>0)
  const initial=a.active.progress
  if(d.kind==='pick'){
    step({note:(d.answer+1)%3})
    assert.equal(a.active.progress,initial)
    assert.ok(a.dialog.error)
    step({note:d.answer})
  }else if(d.kind==='time'){
    interact()
    assert.equal(a.active.progress,initial)
    for(let n=0;n<360&&!d.inBand;n++)step()
    assert.ok(d.inBand);interact()
  }else if(d.kind==='trace'){
    step({note:(d.pattern[0]+1)%3})
    assert.equal(d.index,0)
    for(const note of d.pattern)step({note})
  }else if(d.kind==='dial'){
    interact();assert.ok(d.error)
    for(let i=0;i<12&&d.hour!==d.answer;i++)step({choice:1})
    interact()
  }else assert.fail(d.kind)
  assert.equal(a.dialog,null)
  assert.equal(a.active.progress,initial+1)
}

test('Every address has a reachable door and a unique host. All 31 orders can be served on foot.',()=>{
  const g=game(),{s,step,interact,walk}=g,a=s.visits
  assert.equal(addresses.length,19)
  assert.equal(allAddresses.length,31)
  assert.equal(new Set(allAddresses.map(r=>r.host)).size,31)
  for(const room of allAddresses){
    const door=room===inn?s.quest.inn.clone().add(v(3,0,0)):room.door
    if(room.city)s.restore(door.x,door.z,0)
    else s.p.copy(door)
    a.pin=room
    assert.equal(outsidePrompt(s)?.place,room)
    assert.equal(visitGoal(s).label,room.name)
    step(room===inn?{door:true}:{catch:true})
    assert.equal(a.pin,null)
    assert.equal(s.room,room)
    assert.equal(a.target,'host')
    assert.equal(visitGoal(s).p,furniture.host)
    walk(0,-2)
    interact()
    assert.equal(a.dialog.kind,'offer');assert.match(roomTask(s),/Take the order/)
    interact()
    for(let i=0;i<3;i++){
      const target=a.target
      if(target==='left')walk(-3.1,-.25)
      if(target==='right'){walk(0,0);walk(3.07,-.12)}
      if(target==='back'){walk(-3.6,-1);walk(-3.86,-2.81)}
      assert.ok(roomTask(s).includes('Use '),room.name+' '+target)
      interact()
      finishAction(g)
      if(target==='back')walk(-3.55,-1.44)
    }
    assert.equal(a.target,'guest')
    walk(0,.6);walk(2.42,2.6);interact()
    assert.equal(a.dialog.kind,'delivery')
    interact();assert.ok(a.done.has(room.id));assert.equal(a.target,'exit')
    assert.match(roomTask(s),/Carry a letter/)
    interact();assert.match(roomTask(s),/Night Post/)
    walk(0,5.34);assert.match(roomTask(s),/Step outside/);interact()
    assert.equal(s.room,null)
    assert.ok(s.p.distanceTo(door)<.001)
    assert.equal(s.quest.stage,'intro')
  }
  assert.equal(a.done.size,31)
  assert.equal(a.orders.size,0)
})
test('An order survives an exit, another visit, and an inn in motion without teaching it an indoor path',()=>{
  const g=game(),{s,step,interact,walk,visits}=g,a=s.visits
  s.quest.stage='lead'
  s.quest.road.add(s.quest.inn)
  s.p.copy(s.quest.inn).add(v(2.92,0,0))
  const returnPoint=s.p.clone(),length=s.quest.road.length
  step({door:true})
  walk(.2,-2);interact();interact();walk(-3.1,-.3);interact()
  step({cancel:true});assert.equal(a.active.progress,0)
  interact();finishAction(g)
  step({door:true})
  assert.equal(s.quest.road.length,length)
  assert.equal(s.quest.stage,'lead')
  assert.ok(s.p.equals(returnPoint))
  visits.enter(shops[1]);assert.equal(a.active,null);visits.exit()
  step({door:true});assert.equal(a.active.progress,1)
  assert.equal(a.target,'back')
  step({reset:true});assert.equal(s.room,null)
  assert.equal(s.quest.road.length,length)
})
test('The inn and story interaction use separate controls at Orla, menus and train rides take priority',()=>{
  const {s,step,interact}=game()
  s.p.copy(s.quest.inn).add(v(3,0,0))
  s.quest.stage='open';s.quest.finale=1
  interact();assert.equal(s.quest.stage,'choose')
  assert.equal(outsidePrompt(s),null)
  step({cancel:true});step({door:true})
  assert.equal(s.room,inn);step({door:true})
  s.quest.trip={phase:'cruise'};assert.equal(outsidePrompt(s),null)
})
test('Talking to a passing resident pauses their walk and leaves the story, pin and Koi ability alone',()=>{
  const {s,signals,step,interact}=game()
  const passer=s.visits.locals[0]
  s.visits.pin=shops.at(-1)
  passer.p.copy(s.p).x+=1.3
  interact()
  assert.equal(s.visits.speaking,passer)
  assert.equal(signals.at(-1)[0],'say')
  assert.ok(signals.at(-1)[1].includes(passer.name))
  assert.equal(s.quest.stage,'intro')
  assert.equal(s.unlocked,false)
  assert.equal(visitGoal(s).p,shops.at(-1).door)
  step({move:v(0,0,-1)},85)
  assert.equal(s.visits.speaking,null)
})
test('An airborne approach or Koi preview cannot trigger a door transition',()=>{
  const {s,step}=game()
  s.p.copy(shops[0].door);s.ground=false
  assert.equal(outsidePrompt(s),null)
  s.ground=true;s.unlocked=true
  step({cast:true,catch:true,hold:true})
  assert.ok(s.aim)
  assert.equal(outsidePrompt(s),null)
  step({door:true,hold:true});assert.equal(s.room,null)
  step({cancel:true});step({door:true})
  assert.equal(s.room,shops[0])
  assert.equal(s.aim,null)
})
test('Walls, the counter and furniture block indoor sprinting even during a jump',()=>{
  const {s,step,visits}=game()
  visits.enter(inn)
  step({move:v(0,0,-1),sprint:true},155)
  step({move:v(0,0,-1),sprint:true,jump:true},20)
  assert.ok(s.p.z>=-2.21)
  step({move:v(0,0,1),sprint:true},500)
  assert.ok(s.p.z<=5.75)
  step({move:v(-1,0,0),sprint:true},500)
  assert.ok(s.p.x>=-5.47)
  s.p.set(0,0,0)
  step({move:v(-1,0,0),sprint:true},410)
  assert.ok(s.p.x>=-3.52)
})
test('Click enters mouse look without dragging, Escape releases it, and denied locks still support bounded look',()=>{
  let dx=0,began=false
  const doc=new EventTarget(),node=new EventTarget()
  node.classList={toggle(){}}
  node.ownerDocument=doc
  doc.getElementById=()=>({nextElementSibling:{}})
  const change=canvas=>{doc.pointerLockElement=canvas;doc.dispatchEvent(new Event('pointerlockchange'))}
  node.requestPointerLock=()=>change(node)
  doc.exitPointerLock=()=>change(null)
  const controls=lookControls(node,()=>false,()=>{began=true},x=>dx+=x)
  const click=()=>node.dispatchEvent(Object.assign(new Event('click'),{button:0}))
  const move=()=>doc.dispatchEvent(Object.assign(new Event('mousemove'),{movementX:5,movementY:0}))
  move();assert.equal(dx,0)
  click();move();assert.equal(dx,5);assert.ok(began)
  assert.ok(controls.escape());move();assert.equal(dx,5)
  node.requestPointerLock=()=>{throw new Error('unavailable')}
  click();move();assert.equal(dx,10)
  controls.escape();move();assert.equal(dx,10)
})
