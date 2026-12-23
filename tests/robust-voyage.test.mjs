import test from 'node:test'
import assert from 'node:assert/strict'
import {createPlayer,v,forward,natural} from '../src/motion.js'
import {berths,conductor} from '../src/journey.js'
import {brass,pearl} from '../src/isles.js'
import {allAddresses,guestHouses,shops} from '../src/places.js'
import {installVisits,visitGoal} from '../src/visits.js'
import {installSave} from '../src/save.js'
import {chapter,chase,clock,doors,entryById,keepers,lens,prisms,vigil,wildlife} from '../src/almanac.js'
import {conversations,lunaAction,lunaStep,memories,postcards} from '../src/luna.js'
import {fieldUI} from '../src/field-ui.js'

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

test('the ending is recorded with its last card, however the player leaves it',()=>{
  const ways={
    continue:g=>g.E(),
    leave:g=>g.step({cancel:true}),
    reset:g=>g.step({reset:true}),
    'back to garden':g=>{g.visits.exit();g.s.rescue(true);g.step()},
    'close the tab':()=>{}
  }
  for(const [name,leave] of Object.entries(ways)){
    const g=fixture(11),{s,E}=g
    g.at(lens);E()
    const {lines}=s.voyage.panel
    for(let i=1;i<lines.length;i++){
      assert.equal(s.voyage.stage,11)
      assert.ok(!g.reload().voyage.marks.has('chapter/11'))
      E()
    }
    assert.match(lines[s.voyage.panel.index][1],/^The end/)
    leave(g)
    assert.equal(!!s.voyage.panel,name==='close the tab')
    if(!s.voyage.panel)assert.equal(s.voyage.stage,chapter.length,name)
    const back=g.reload().voyage
    assert.equal(back.stage,chapter.length,name)
    assert.ok(back.marks.has('chapter/11'),name)
  }
})
test('the end card adds one light, and its closing chime and first lights play once',()=>{
  const g=fixture(11),{s,E,step}=g,before=s.voyage.marks.size
  g.at(lens)
  for(const first of [true,false]){
    E()
    while(s.voyage.panel.index<s.voyage.panel.lines.length-1)E()
    assert.equal(s.voyage.marks.size,before+1)
    g.events.length=0
    step({},14*120)
    assert.equal(count(g,'chime'),0)
    E()
    assert.equal(s.voyage.panel,null)
    assert.equal(count(g,'chime'),Number(first))
    assert.equal(s.voyage.firstLight,first?12:0)
    step({},13*120)
    assert.equal(s.voyage.firstLight,0)
  }
  assert.equal(s.voyage.marks.size,before+1)
  assert.equal(s.voyage.stage,chapter.length)
})

// Pass a checkpoint in the air at a given height and distance to one side.
function crosses(stage,start,index,height,side=0){
  const g=fixture(stage),{s,step}=g
  g.at(start);g.E();g.E()
  const {run}=s.voyage
  run.index=index;run.fish.copy(run.path[index])
  s.p.copy(run.path[index]);s.p.x+=side;s.p.y+=height
  s.vel.set(0,0,0);s.ground=false
  step()
  return s.voyage.run!==run||run.index>index
}
test('a jump through any part of a gold arch counts, a leap over it or beside it does not',()=>{
  for(const i of chase.keys()){
    for(const height of [.1,1.2,2.44,2.7,4.1])assert.ok(crosses(3,clock,i,height),'arch '+(i+1)+' at '+height)
    assert.ok(crosses(3,clock,i,2.44,1.2))
    assert.ok(!crosses(3,clock,i,4.8));assert.ok(!crosses(3,clock,i,1.2,2.6))
  }
  for(const i of vigil.slice(1).keys())assert.ok(crosses(10,vigil[0],i,2.6),'lantern '+(i+1))
  // The ray pools lie in the water. A leap across the top is not a stop.
  assert.ok(crosses(8,chapter[8].p,0,.2));assert.ok(!crosses(8,chapter[8].p,0,2.6))
})
test('sprinting and jumping through the first arch advances the chase at every timing',()=>{
  for(let lead=1;lead<8.5;lead+=.5){
    const g=fixture(3),{s,step}=g
    g.at(clock);g.E();g.E()
    const {run}=s.voyage,[p,next]=run.path
    const dir=next.clone().sub(p).setY(0).normalize()
    s.restore(p.x-dir.x*11,p.z-dir.z*11,0)
    const along=()=>dir.x*(s.p.x-p.x)+dir.z*(s.p.z-p.z)
    let jumped=false
    while(along()<3){
      const jump=!jumped&&along()>-lead
      step({move:dir.clone(),sprint:true,up:true,jump});jumped||=jump
    }
    assert.ok(jumped&&run.index===1,'jumping '+lead+' m before the arch')
  }
})

test('Luna talks at every conversation spot, whatever else is tracked',()=>{
  for(const spot of conversations)for(const pin of [doors[2],shops[3],keepers[1],memories.find(m=>m!==spot)]){
    const g=fixture(5),{s}=g
    s.visits.pin=pin
    s.restore(spot.p.x,spot.p.z,0)
    assert.equal(lunaAction(s),'Talk to Luna',spot.name)
    for(let i=0;i<3;i++)lunaStep(s,1/120,{call:true},()=>{})
    assert.ok((spot.city?s.luna.postcards:s.luna.memories).has(spot.region),spot.name)
    assert.equal(s.visits.pin,pin)
    for(let i=0;i<9&&s.luna.chat;i++)lunaStep(s,1/120,{call:true},()=>{})
    assert.equal(lunaAction(s),'Mooncall')
  }
  assert.equal(conversations.length,memories.length+postcards.length)
})

function ticket(g){
  g.at(conductor);g.E()
  assert.equal(g.s.voyage.panel.kind,'rail')
  return g.s.voyage.panel.choice
}
test('Cato opens his window on the line to the marker in the HUD',()=>{
  // The story is over and Vesper is complete. Only city lights are left.
  for(const city of [brass,pearl]){
    const g=fixture(chapter.length),{s,q}=g
    for(const id of entryById.keys())s.voyage.marks.add(id)
    s.voyage.marks.delete(wildlife.find(e=>e.city===city).id)
    for(const key of ['pip','leap','bells','moor','rail','festival','tide','weave','ring',1,2,3,4,5,6])
      s.journal.earned.set(Number.isInteger(key)?'district/'+key:key,0)
    for(const r of allAddresses){s.visits.done.add(r.id);s.visits.best.set(r.id,40)}
    g.at(conductor)
    assert.equal(s.visits.pin,null)
    assert.equal(visitGoal(s).label,'Cato · '+city.name)
    assert.equal(ticket(g),city.id)
    g.E()
    assert.equal(q.trip.line.city,city)
  }
  for(const [stage,pin,choice] of [
    [0,null,1],[5,null,2],[10,null,0],[chapter.length,null,0],
    [chapter.length,doors[2],1],[chapter.length,doors[4],2],[0,doors[4],1],[6,doors[2],1],[6,doors[0],2]
  ]){
    const g=fixture(stage)
    g.s.visits.pin=pin
    assert.equal(ticket(g),choice,'chapter '+stage+' with '+(pin?.name||'no marker'))
  }
})

test('Orla offers the other berth first and leaving her menu keeps the present one',()=>{
  for(const docked of [0,1]){
    const g=fixture(),{s,q,E,step,reload}=g
    q.docked=q.berth=docked;q.inn.copy(berths[docked].p)
    const talk=()=>{s.restore(q.inn.x+3.2,q.inn.z,0);step();E();assert.equal(q.stage,'choose')}
    talk()
    assert.equal(q.berth,1-docked)
    assert.deepEqual([reload().quest.stage,reload().quest.berth],['open',docked])
    step({cancel:true})
    assert.deepEqual([q.stage,q.berth],['open',docked])
    talk();step({choice:docked});E()
    assert.deepEqual([q.stage,q.berth],['lead',docked])
  }
})
test('while the inn is on the move, the marker and Cato explain why the sea lines wait',()=>{
  const g=fixture(),{s,q,E,step,at,events}=g
  s.visits.pin=keepers[0]
  assert.match(visitGoal(s).hint,/^Board the Skytrain to Brasswick/)
  s.restore(q.inn.x+3.2,q.inn.z,0);step();E();E()
  assert.equal(q.stage,'lead')
  assert.match(visitGoal(s).hint,/^Moor the inn .*Brasswick/)
  const cato=()=>{
    events.length=0
    at(conductor);E()
    assert.ok(q.trip&&!q.trip.line)
    return events.find(e=>e[0]==='say')[1]
  }
  assert.match(cato(),/sea lines .* moored/)
  s.rescue();q.roundTrip=false
  assert.match(cato(),/Jump off wherever you like/)
})

test('the prism panel offers E to leave only when E leaves',t=>{
  const node=()=>({dataset:{},style:{},textContent:'',classList:{add(){},remove(){},toggle(){}},children:[],append(){},animate(){},
    replaceChildren(...list){this.children=list},querySelector:node,querySelectorAll:()=>[],get firstElementChild(){return node()}})
  const before=globalThis.document
  t.after(()=>{globalThis.document=before})
  globalThis.document={createElement:node}
  const nodes={},g=fixture(7),{s,E,step}=g,ui=fieldUI(id=>nodes[id]??=node(),s)
  for(const [i,p] of prisms.entries()){
    if(i===2)break
    g.at(p.p);E()
    for(let turns=0;turns<4;turns++){
      const offered=/\[E\]/.test(ui()),aligned=s.voyage.prisms[i]===p.target
      assert.equal(offered,aligned)
      assert.match(ui(),/\[X\]/)
      E()
      assert.equal(!s.voyage.panel,offered)
      if(offered)E()
      step({choice:1})
    }
    while(s.voyage.prisms[i]!==p.target)step({choice:1})
    step({cancel:true})
  }
})

test('a landing finishes its bend after E opens a conversation outdoors or in a shop',()=>{
  for(const indoors of [false,true]){
    const g=fixture(),{s,step,E}=g
    if(indoors){
      g.at(shops[0].door);step({door:true})
      s.p.set(0,0,-1.8);step()
    }else g.at(keepers[0].p)
    step({jump:true})
    for(let i=0;i<300&&!s.ground;i++)step()
    E()
    assert.ok(indoors?s.visits.dialog:s.voyage.panel)
    let last=s.impact
    assert.ok(last>.3)
    // Ease out of the crouch like any other landing. A cut would show.
    for(let i=0;i<120;i++){
      step()
      assert.ok(s.impact<last&&s.impact>last*.9);last=s.impact
    }
    assert.ok(s.impact<.01)
    assert.ok(indoors?s.visits.dialog:s.voyage.panel)
  }
})

test('a route run again for fun leaves the player\'s own marker alone',()=>{
  for(const [stage,kept] of [[3,false],[5,true]]){
    const g=fixture(stage),pin=guestHouses[1]
    g.at(clock);g.s.visits.pin=pin
    g.E();assert.equal(g.s.voyage.panel?.kind,'race')
    g.E();assert.equal(g.s.voyage.run?.kind,'race')
    assert.equal(g.s.visits.pin,kept?pin:null)
    // While the route runs, it alone says where to go.
    assert.equal(visitGoal(g.s).p,chase[0])
    g.step({cancel:true})
    if(kept)assert.equal(visitGoal(g.s).label,pin.name)
  }
})
