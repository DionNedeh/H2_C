import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createPlayer,v,forward,passage} from '../src/motion.js'
import {conductor,berths} from '../src/journey.js'
import {brass,pearl,porters,cityOf,wards} from '../src/isles.js'
import {branches} from '../src/crossing.js'
import {installVisits,visitGoal} from '../src/visits.js'
import {guestHouses,allAddresses,inn} from '../src/places.js'
import {installSave} from '../src/save.js'
import {travelTo,rankAt,observeProgress,districtPins,awardKeys} from '../src/progress.js'
import {moonStars,moonLines} from '../src/fox-chart.js'
import {postcards,lunaStep,nearMemory} from '../src/luna.js'
import {chapter,entryById,wildlife,doors,prisms,keepers,clock,shell,lens} from '../src/almanac.js'
import {fieldPrompt,melody,beatCenter,needle} from '../src/voyage.js'
import {atlas} from '../src/atlas.js'

function fixture(file={value:null,getItem(){return this.value},setItem(_,v){this.value=v}}){
  const s=createPlayer(),visits=installVisits(s),save=installSave(s,file)
  const step=(input={},frames=1)=>{
    for(let i=0;i<frames;i++){
      visits.step(1/120,{move:v(),aim:forward(s.yaw),bend:0,...input})
      save.step(1/120)
    }
  }
  const E=()=>step({catch:true})
  const at=p=>{s.restore(p.x,p.z,0);step()}
  const reload=()=>{
    save.flush()
    const f=fixture(file)
    assert.ok(f.s.journal.restored,f.s.journal.status)
    return f
  }
  const opened=()=>{
    Object.assign(s.quest,{stage:'open',roundTrip:true,train:true,docked:0,berth:0,finale:1})
    s.quest.inn.copy(berths[0].p);s.finished=s.unlocked=true
    step()
  }
  return {s,E,at,step,opened,reload,file}
}
function talk(g,p,kind){
  g.at(p)
  assert.equal(fieldPrompt(g.s)?.kind,kind)
  g.E()
  const {lines}=g.s.voyage.panel
  for(const _ of lines)g.E()
  assert.equal(g.s.voyage.panel,null)
}
function finishCourse({s,step}){
  const r=s.voyage.run
  for(const [i,p] of r.path.entries()){
    assert.equal(visitGoal(s).p,p)
    s.p.copy(p)
    for(let n=0;n<800&&r.index===i;n++)step()
    assert.equal(r.index,i+1)
  }
  assert.equal(s.voyage.run,null)
}
function brasswick(g){
  g.opened()
  talk(g,keepers[0].p,'roux')
  assert.equal(g.s.voyage.stage,1)
  g.s.visits.done.add(guestHouses[0].id)
  g.step()
  assert.equal(g.s.voyage.stage,2)
  g.at(clock);g.E()
  for(const note of [0,0,0,1,1,1,2,2])g.step({note})
  assert.equal(g.s.voyage.stage,3)
  talk(g,clock,'race')
  finishCourse(g)
  assert.ok(g.s.voyage.best>0)
  g.at(clock);g.E()
  const d=g.s.voyage.panel
  assert.equal(d.kind,'beats')
  g.E();assert.ok(d.error)
  for(let i=0;i<3;i++){
    for(let n=0;n<350&&Math.abs(needle(d)-beatCenter(i))>.03;n++)g.step()
    g.E()
    assert.equal(d.index,i+1)
  }
  assert.equal(g.s.voyage.stage,5)
}
function ride(g,city,back=false){
  const {s,step,at,E}=g
  const line=branches[city.id-1]
  at(back?line.step:conductor)
  E()
  assert.equal(s.voyage.panel.kind,back?'return':'rail')
  if(!back)step({note:city.id})
  E()
  assert.equal(s.quest.trip.line,line)
  const phases=new Set()
  for(let n=0;n<3000&&s.quest.trip;n++){
    const trip=s.quest.trip,before=s.p.clone(),prev=trip.metres
    step()
    assert.ok(before.distanceTo(s.p)<.29,'sudden movement at '+trip.phase)
    phases.add(trip.phase)
    if(trip.phase==='cruise'){
      assert.ok(Math.abs(trip.metres-prev)<.12)
      assert.ok(back?trip.metres<=prev:trip.metres>=prev)
      const roof=line.at(trip.metres);roof.y+=2.396
      assert.ok(roof.distanceTo(s.p)<.001)
      if(n%300===0){
        const fresh=g.reload()
        assert.equal(cityOf(fresh.s.last),back?city:null)
        assert.equal(fresh.s.quest.trip,null)
      }
    }
  }
  assert.deepEqual([...phases],['approach','board','cruise','exit'])
  assert.equal(s.quest.trip,null)
  assert.ok(s.ground)
  assert.equal(cityOf(s.last),back?null:city)
  assert.equal(s.quest.parked,back?null:line)
  assert.equal(g.reload().s.quest.parked,back?null:line)
}
test('A full local circuit unlocks the east platform. The restored clock opens Pearlveil. Rail transitions stay continuous in both directions.',()=>{
  const g=fixture()
  g.at(conductor)
  assert.equal(fieldPrompt(g.s),null)
  g.opened();g.E();g.step({note:2})
  assert.match(g.s.voyage.panel.error,/clock/)
  assert.equal(g.s.voyage.panel.choice,1)
  g.step({cancel:true})
  ride(g,brass)
  assert.equal(visitGoal(g.s).p,keepers[0].p)
  ride(g,brass,true)
  brasswick(g)
  assert.equal(visitGoal(g.s).p,porters[0].p)
  ride(g,pearl)
  assert.equal(visitGoal(g.s).p,keepers[1].p)
  ride(g,pearl,true)
  assert.equal(visitGoal(g.s).p,conductor)
})
test('All twelve chapters, partial prism saves, escort, music, vigil, permanent ending and replay',()=>{
  const g=fixture()
  brasswick(g)
  talk(g,keepers[1].p,'mira')
  g.s.visits.done.add(guestHouses[6].id)
  g.step()
  assert.equal(g.s.voyage.stage,7)
  for(const [i,p] of prisms.entries()){
    g.at(p.p);g.E()
    assert.equal(g.s.voyage.panel.i,i)
    for(let k=0;k<p.target;k++)g.step({choice:1})
    if(i<2)g.E()
    assert.equal(g.s.voyage.panel,null)
    assert.equal(g.reload().s.voyage.prisms[i],p.target)
  }
  const f=g.reload(),{s,at,E,step}=f
  assert.equal(s.voyage.stage,8)
  talk(f,chapter[8].p,'nursery')
  s.p.copy(s.voyage.run.path[0]);step()
  assert.equal(s.voyage.run.index,0)
  finishCourse(f)
  assert.equal(s.voyage.stage,9)
  at(shell);E()
  for(const tune of melody){
    const d=s.voyage.panel
    assert.equal(d.kind,'song')
    step({},400);assert.ok(!d.listen)
    step({note:(tune.at(-1)+1)%3})
    assert.ok(d.error)
    for(const note of [...tune].reverse())step({note})
  }
  assert.equal(s.voyage.stage,10)
  talk(f,chapter[10].p,'vigil')
  step({cancel:true});assert.equal(s.voyage.stage,10)
  talk(f,chapter[10].p,'vigil')
  finishCourse(f)
  for(const p of wards)at(p.p)
  at(conductor)
  s.quest.nursery=true
  s.visits.done.add('inn');s.visits.done.add('library0')
  observeProgress(s)
  assert.ok(rankAt(s.journal.earned.size)>=2)
  assert.equal(travelTo(s,wards[1].id),false)
  talk(f,lens,'finale')
  assert.ok(s.voyage.firstLight)
  assert.equal(s.voyage.stage,chapter.length)
  const last=f.reload(),n=last.s.voyage.marks.size
  talk(last,lens,'finale')
  assert.equal(last.s.voyage.marks.size,n)
  assert.equal(last.s.voyage.stage,chapter.length)
  for(const e of chapter)assert.ok(last.s.voyage.marks.has(e.id))
  for(const w of wards){
    assert.ok(travelTo(last.s,w.id))
    assert.ok(last.s.p.distanceTo(w.p)<.01)
    assert.equal(last.s.quest.parked.city,w.city)
  }
  assert.ok(travelTo(last.s,0))
  assert.equal(last.s.quest.parked,null)
})
test('The 54 Moon atlas lights have distinct IDs. Doors, wildlife, visited wards, orders and letters persist separately from Vesper stars.',()=>{
  assert.equal(entryById.size,54)
  const g=fixture(),{s,at,E,step}=g
  brasswick(g)
  for(const w of wards){
    at(w.p)
    assert.ok(s.voyage.marks.has('ward/'+w.id),w.name)
  }
  for(const d of doors){
    at(d.p);E()
    assert.equal(s.voyage.panel?.kind,'door',d.name)
    step({note:(d.answer+1)%3})
    assert.ok(!s.voyage.marks.has(d.id))
    step({note:d.answer});E()
    assert.ok(s.voyage.marks.has(d.id))
  }
  for(const animal of wildlife){
    at(animal.p);step({},60);E();E()
    assert.ok(s.voyage.marks.has(animal.id),animal.name)
  }
  const base=s.journal.earned.size
  for(const room of guestHouses){
    at(room.door);E();assert.equal(s.room,room)
    s.visits.done.add(room.id);step()
    step({post:true})
    const r=s.visits.post
    assert.equal(r.port,room.city.name)
    for(const [i,p] of r.route.entries()){
      at(p)
      if(i===2)assert.equal(g.reload().s.visits.post.index,3)
    }
    assert.ok(s.voyage.marks.has('post/'+room.id))
    assert.equal(s.visits.post,null)
  }
  assert.equal(s.journal.earned.size,base)
  assert.equal(s.voyage.marks.size,54-12+5)
  assert.equal(g.reload().s.voyage.marks.size,s.voyage.marks.size)
})
test('An existing v1 checkpoint starts at the east line. Inconsistent chapter data is protected.',()=>{
  const g=fixture()
  g.opened()
  const raw=JSON.parse(g.file.value)
  delete raw.voyage
  g.file.value=JSON.stringify(raw)
  const legacy=fixture(g.file)
  assert.equal(legacy.s.journal.restored,true)
  assert.equal(legacy.s.voyage.stage,0)
  assert.equal(visitGoal(legacy.s).p,conductor)
  raw.voyage={marks:['chapter/8'],prisms:[0,0,0],best:0}
  const bad=g.file.value=JSON.stringify(raw)
  const corrupt=fixture(g.file)
  assert.match(corrupt.s.journal.status,/protected/)
  assert.equal(g.file.value,bad)
})
test('Luna collects six postcards at real stops without replacing the seven Vesper memories',()=>{
  const g=fixture()
  brasswick(g)
  const {s,at}=g
  for(const spot of postcards){
    s.visits.pin=spot
    at(spot.p)
    assert.equal(nearMemory(s),spot)
    for(let i=0;i<4;i++)lunaStep(s,1/120,{call:true},()=>{})
    assert.ok(s.luna.postcards.has(spot.region))
    assert.equal(s.visits.pin,null)
    assert.equal(s.luna.chat,null)
    assert.equal(nearMemory(s),null)
  }
  const {luna}=g.reload().s
  assert.equal(luna.memories.size,0)
  assert.equal(luna.postcards.size,6)
})
test('The full atlas can coexist with all 54 original stars, 31 letters and shortcuts in both new cities',()=>{
  const g=fixture(),{s,step,at}=g
  g.opened()
  for(const d of districtPins)at(d.p)
  s.quest.berth=s.quest.docked=1
  s.quest.inn.copy(berths[1].p)
  s.rings++;s.quest.nursery=true
  for(const i of [0,3]){
    const a=wards[i],b=wards[i+1]
    s.links.push(passage(a.id,b.id,Array.from({length:6},(_,k)=>a.p.clone().lerp(b.p,k/5))))
  }
  for(const r of allAddresses){s.visits.done.add(r.id);s.visits.best.set(r.id,40)}
  step()
  assert.equal(s.journal.earned.size,awardKeys.length)
  const raw=JSON.parse(g.file.value)
  raw.voyage={marks:[...entryById.keys()],prisms:prisms.map(p=>p.target),best:21.4,postcards:wards.map(w=>w.id)}
  g.file.value=JSON.stringify(raw)
  const full=fixture(g.file)
  assert.ok(full.s.journal.restored,full.s.journal.status)
  assert.equal(full.s.links.length,3)
  assert.match(visitGoal(full.s).hint,/Both constellations/)
  const after=full.reload().s
  assert.equal(after.visits.best.size,31)
  assert.equal(after.journal.earned.size+after.voyage.marks.size,108)
  assert.equal(after.voyage.marks.size,moonStars.length)
  for(const line of moonLines)assert.ok(line.every(i=>i>=0&&i<moonStars.length))
})
test('Reopening a city door clears velocity, buffered jumps and old dialogue, and reload resumes on the correct street',()=>{
  const g=fixture()
  brasswick(g)
  for(const r of guestHouses){
    const {s,at,E,step}=g
    at(r.door)
    step({jump:true,door:true})
    assert.equal(s.room,r)
    s.p.set(0,0,-2);E()
    assert.ok(s.visits.dialog)
    const back=g.reload().s
    assert.ok(!back.room&&back.p.distanceTo(r.door)<.001)
    assert.equal(back.quest.parked.city,r.city)
    step({door:true});step()
    assert.ok(!s.room&&!s.visits.dialog&&!s.visits.active)
    assert.ok(s.ground&&s.vel.length()===0)
    assert.ok(s.p.distanceTo(r.door)<.001)
    step({door:true});step({reset:true})
    assert.equal(s.room,null)
    assert.ok(s.p.distanceTo(r.door)<.001)
  }
})
test('A mid-crossing rescue keeps the current station and the same destination can be selected again',()=>{
  const g=fixture(),{s,E,step,at}=g
  g.opened()
  for(const back of [false,true]){
    at(back?porters[0].p:conductor)
    E();E()
    for(let i=0;i<1700&&s.quest.trip?.phase!=='cruise';i++)step()
    assert.equal(s.quest.trip.phase,'cruise')
    step({reset:true})
    assert.equal(s.quest.trip,null)
    assert.ok(s.ground)
    assert.equal(cityOf(s.last),back?brass:null)
    assert.equal(s.quest.parked,back?branches[0]:null)
    assert.equal(fieldPrompt(s)?.kind,back?'return':'rail')
  }
})
test('The map labels the current shore, changes to the railway in transit and retains a local goal on arrival',()=>{
  const g=fixture(),{s}=g
  const labels=[],circles=[]
  const coords=(...values)=>assert.ok(values.every(Number.isFinite))
  const ctx=new Proxy({
    createLinearGradient:()=>({addColorStop(){}}),
    fillText(label,x,y){labels.push(label);coords(x,y)},
    arc(x,y,r){circles.push([x,y,r]);coords(x,y,r)},
    moveTo:coords,lineTo:coords,translate:coords
  },{get:(o,k)=>o[k]??(()=>{})})
  const draw=atlas({getContext:()=>ctx})
  function refresh(){
    labels.length=circles.length=0
    draw(s,s.yaw)
  }
  brasswick(g)
  g.at(conductor);refresh()
  assert.ok(labels.some(t=>t.includes('Belfry')))
  for(const city of [brass,pearl]){
    g.at(conductor);g.E();g.step({note:city.id});g.E();refresh()
    assert.deepEqual(labels,['Vesper','Brasswick','Pearlveil'])
    for(let i=0;i<3000&&s.quest.trip;i++)g.step()
    assert.equal(cityOf(s.last),city)
    if(city===pearl){
      talk(g,keepers[1].p,'mira')
      s.visits.done.add(guestHouses[6].id);g.step()
      assert.equal(s.voyage.stage,7)
      s.voyage.prisms[0]=prisms[0].target
    }
    refresh()
    for(const room of guestHouses)assert.equal(labels.includes(room.name),room.city===city)
    const goal=visitGoal(s).p
    assert.deepEqual(circles.at(-1),[230+5.55*(goal.x-city.x),225+5.55*(goal.z-city.z),10])
  }
})

test('a marker for the wandering inn survives the return trip and follows the live berth',()=>{
  const g=fixture(),{s}=g
  g.opened()
  s.visits.pin=inn
  ride(g,brass,true)
  assert.equal(s.visits.pin,inn)
  s.quest.inn.copy(berths[1].p)
  assert.equal(visitGoal(s).p,s.quest.inn)
  assert.equal(g.reload().s.visits.pin,inn)
  ride(g,brass)
  assert.equal(s.visits.pin,null)
})
