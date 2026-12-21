import test from 'node:test'
import assert from 'node:assert/strict'
import {createPlayer,flat,passage,v} from '../src/motion.js'
import {districts,here} from '../src/land.js'
import {inn,shops,addresses} from '../src/places.js'
import {conductor,berths} from '../src/journey.js'
import {installVisits,visitGoal} from '../src/visits.js'
import {postalRun,tickPost,startPost} from '../src/post.js'
import {foxStars,foxLines} from '../src/fox-chart.js'
import {shopRows,storyRows} from '../src/journal.js'
import {awardKeys,chooseTrail,districtPins,nextGoal,observeProgress,rankAt,ranks,
  totalStars,travelTo,travelStatus,sourceOf,placeOf} from '../src/progress.js'
import {installSave} from '../src/save.js'

function memory(value=null){
  return {value,writes:0,getItem(){return this.value},setItem(key,next){this.value=next;this.writes++}}
}
function session(storage=memory()){
  const s=createPlayer(),visits=installVisits(s),save=installSave(s,storage)
  return {s,save,visits,storage,q:s.quest,j:s.journal,a:s.visits}
}
function dock(s,berth){
  const q=s.quest
  q.stage='open';q.docked=q.berth=berth;q.finale++;q.train=true
  q.inn.copy(berths[berth].p)
  observeProgress(s)
}
function shortcut(){
  const line=passage(0,1,Array.from({length:6},(_,i)=>v(0,1+Math.sin(i*.6)*5,2-6*i)))
  line.hoop=v(2,6,-15)
  return line
}

test('A saved checkpoint under a relocated shop resumes at its door with the order intact',()=>{
  const {s,save,storage}=session()
  const shop=shops.find(r=>r.name==='Peppermint Hall')
  s.restore(shop.x,shop.z,.91)
  s.visits.orders.set(shop.id,{id:shop.id,progress:2})
  save.flush()
  const back=session(storage)
  assert.ok(back.j.restored)
  assert.ok(back.s.p.distanceTo(shop.door)<.001)
  assert.equal(back.s.yaw,.91)
  assert.equal(back.a.orders.get(shop.id).progress,2)
  assert.deepEqual(JSON.parse(storage.value).checkpoint,[shop.door.x,shop.door.z,.91])
})
test('every star can be earned once, including both festivals, and matches the sky drawing',()=>{
  const {s,a,j,save,storage}=session()
  assert.deepEqual([...j.earned],[['district/0',0]])
  assert.equal(totalStars,54)
  assert.equal(new Set(awardKeys).size,totalStars)
  assert.equal(foxStars.length,totalStars)
  let last=0
  for(const [a,b] of foxLines){
    const end=Math.max(a,b)
    assert.ok(end>=last&&end<foxStars.length)
    last=end
  }
  for(const d of districts){s.restore(d.p.x,d.p.z,0);observeProgress(s)}
  s.unlocked=true;s.links.push(shortcut());s.rings++
  s.quest.roundTrip=true;s.quest.nursery=true
  dock(s,1);dock(s,0)
  for(const r of addresses){a.done.add(r.id);a.best.set(r.id,60)}
  save.step(.01)
  assert.deepEqual(new Set(j.earned.keys()),new Set(awardKeys))
  assert.ok(storyRows(s).every(r=>r.done))
  assert.ok(shopRows(s,true).every(r=>r.done))
  assert.equal(j.trail,ranks.length-1)
  assert.match(nextGoal(s).hint,/All stars lit/)
  const copy=[...j.earned]
  s.rings++;a.best.set(inn.id,45);dock(s,1);save.step(6)
  const restored=session(storage)
  assert.deepEqual([...restored.j.earned],copy)
  assert.ok(restored.q.roundTrip&&restored.q.nursery&&restored.s.finished)
  assert.deepEqual(restored.s.links[1].curve.points,s.links[1].curve.points)
  assert.deepEqual(restored.s.links[1].hoop,s.links[1].hoop)
  assert.equal(restored.s.rings,2)
  assert.equal(restored.a.best.get(inn.id),45)
})
test('discover on foot or at a shop, never while flying, riding, or inside a local coordinate system',()=>{
  const {s,j,a,visits}=session()
  a.pin=districtPins[3]
  s.restore(14,-58,0)
  s.ground=false;observeProgress(s)
  s.ground=true;s.quest.trip={};observeProgress(s)
  s.quest.trip=null;s.ride={};observeProgress(s)
  assert.equal(j.earned.size,1)
  s.ride=null;observeProgress(s)
  assert.equal(a.pin,null)
  assert.equal(j.earned.get('district/3'),3)
  visits.enter(shops[0]);observeProgress(s)
  assert.equal(j.earned.get('district/2'),2)
  assert.equal(j.earned.size,3)
})
test('rank thresholds unlock trails and a manual choice survives promotion and reload',()=>{
  const {s,j,save,storage}=session()
  assert.ok(!chooseTrail(j,1))
  for(const rank of ranks.slice(1))assert.ok(rankAt(rank.at)>rankAt(rank.at-1))
  dock(s,0)
  assert.equal(j.trail,1)
  assert.ok(chooseTrail(j,0))
  for(const r of shops)s.visits.done.add(r.id)
  save.step(.01)
  assert.ok(rankAt(j.earned.size)>1)
  assert.equal(session(storage).j.trail,0)
  assert.equal(session(storage).j.auto,false)
})
test('reload outside a northern shop with the right workstation and pin',()=>{
  const {s,a,visits,save,storage}=session()
  const r=shops[2]
  s.restore(r.door.x,r.door.z,1.1)
  a.orders.set(r.id,{id:r.id,progress:1})
  visits.enter(r)
  a.active.progress=2;a.pin=shops[4]
  save.step(.01)
  const next=session(storage)
  assert.equal(next.s.room,null)
  assert.deepEqual(next.s.p,r.door)
  assert.equal(next.a.pin,shops[4])
  const first=shopRows(next.s,false)[0]
  assert.equal(first.id,r.id)
  assert.match(first.hint,/2 \/ 3 steps/)
  next.visits.enter(r)
  assert.equal(next.a.active.progress,2)
  assert.equal(next.a.target,'back')
})
test('a partially delivered letter keeps its chime and timer and only the first finish earns a star',()=>{
  const {s,a,save,storage}=session(),r=shops[0]
  a.done.add(r.id)
  a.post=Object.assign(postalRun(r),{elapsed:14.5,index:4})
  save.step(.01)
  const next=session(storage)
  assert.equal(next.a.post.index,4)
  assert.equal(next.a.post.elapsed,14.5)
  assert.equal(visitGoal(next.s).p,next.a.post.route[4])
  for(const elapsed of [14.5,30,8]){
    next.a.post=Object.assign(postalRun(r),{elapsed,index:4})
    for(let i=4;i<=5;i++){
      next.s.p.copy(next.a.post.route[i])
      tickPost(next.s,.25,{},()=>{})
      next.save.step(.25)
    }
    assert.equal(next.a.post,null)
  }
  const end=session(storage)
  assert.equal(end.a.best.get(r.id),8.5)
  assert.equal(end.j.earned.size,3)
  assert.match(shopRows(end.s,true).find(x=>x.id===r.id).hint,/8.5 s/)
})
test('restore a road in progress and resume the inn and the school from their sampled trails',()=>{
  const {q,s,save,storage}=session()
  q.stage='lead';q.berth=1
  q.school.add(here(1,4));q.school.add(v(4,5,-20))
  q.road.add(q.inn);q.road.add(here(-30,-20));q.road.add(berths[1].p)
  q.travel=4;s.restore(-29,-20,.6);save.step(.01)
  const next=session(storage)
  assert.equal(next.q.stage,'lead')
  assert.deepEqual(next.q.school.keys,q.school.keys)
  assert.equal(next.q.road.length,q.road.length)
  assert.deepEqual(next.q.road.at(4),q.road.at(4))
  assert.equal(next.q.travel,4)
  next.q.tick(next.s,.1)
  assert.ok(next.q.travel>4)
  assert.equal(next.j.earned.has('moor'),false)
})
test('cancelling a berth selection cannot earn a festival and moving the inn preserves the order location',()=>{
  const {s,q,a,j,save,storage}=session()
  dock(s,0);a.done.add(inn.id);a.pin=inn;save.step(.01)
  q.stage='choose';q.menu({choice:1});save.step(.01)
  assert.equal(a.pin,null)
  assert.equal(session(storage).q.berth,0)
  q.menu({cancel:true});save.step(.01)
  assert.equal(q.berth,0)
  assert.equal(j.earned.has('festival'),false)
  assert.match(storyRows(s).find(r=>r.id==='festival').hint,/Poppy Cove/)
  dock(s,1);save.step(.01)
  assert.equal(sourceOf(s,inn),2)
  assert.equal(placeOf(s,inn),6)
  assert.match(shopRows(s,false).find(r=>r.id==='inn').where,/Bellwater Market · Now in Poppy Cove/)
  assert.equal(j.earned.get('festival'),6)
})
test('the inn can move between serving, sending and delivering without rewriting history',()=>{
  const {s,a,save,storage}=session()
  dock(s,0);a.done.add(inn.id);save.step(.01)
  dock(s,1);startPost(s,inn,()=>{});save.step(.01)
  const next=session(storage)
  dock(next.s,0)
  while(next.a.post){
    next.s.p.copy(next.a.post.route[next.a.post.index])
    tickPost(next.s,.25,{},()=>{})
    next.save.step(.25)
  }
  const end=session(storage)
  assert.equal(sourceOf(end.s,inn),2)
  assert.equal(sourceOf(end.s,inn,true),6)
  assert.match(shopRows(end.s,true).find(r=>r.id===inn.id).where,/Poppy Cove · Now in Bellwater Market/)
})
test('Skytrain credit requires the return transfer, not a jump out of a passenger car',()=>{
  for(const early of [true,false]){
    const {s,q,j}=session()
    dock(s,0)
    s.restore(conductor.x,conductor.z,0);q.interact(s)
    assert.ok(q.trip)
    for(let i=0;q.trip&&i<3600;i++){
      assert.ok(!j.earned.has('rail'))
      q.passenger(s,1/120,early&&q.trip.phase==='cruise')
      observeProgress(s)
    }
    assert.equal(q.trip,null)
    assert.equal(j.earned.has('rail'),!early)
  }
})
test('fast travel needs Wayfinder, the express, a known destination and a free outdoor player',()=>{
  const {s,a,q,j}=session()
  dock(s,0)
  q.roundTrip=true;observeProgress(s)
  assert.ok(!travelTo(s,0))
  q.roundTrip=false;j.earned.delete('rail')
  for(const r of shops.slice(0,7))a.done.add(r.id)
  observeProgress(s)
  assert.ok(rankAt(j.earned.size)>=2&&!travelTo(s,0))
  q.roundTrip=true;observeProgress(s)
  assert.equal(travelStatus(s),'')
  assert.ok(!travelTo(s,3))
  for(const [owner,key,value] of [[s,'room',inn],[s,'ride',{}],[s,'aim',{}],[s,'ground',false],[q,'trip',{}],[a,'post',postalRun(shops[0])],[q,'stage','lead']]){
    const before=owner[key]
    owner[key]=value;assert.ok(!travelTo(s,0),key);owner[key]=before
  }
  for(const d of districts){s.restore(d.p.x,d.p.z,0);observeProgress(s)}
  for(const berth of [0,1]){
    dock(s,berth)
    for(const d of districts){
      a.pin=districtPins[d.id];s.vel.set(9,2,-7);s.sprint=1
      assert.ok(travelTo(s,d.id),d.name)
      assert.equal(a.pin,null)
      assert.equal(s.last,d.id)
      assert.ok(flat(s.p,d.p)<d.r&&flat(s.p,q.inn)>4.25)
      assert.equal(s.vel.length()+s.sprint,0)
      const spot=s.p.clone()
      s.p.set(1,-40,3);s.rescue()
      assert.deepEqual(s.p,spot)
    }
  }
})
test('saving in the air returns to solid ground and the next step follows the current marker',()=>{
  const {s,a,save,storage}=session()
  s.restore(4,-29,.75);save.step(.01)
  a.pin=inn;s.p.set(24,18,-9);s.ground=false
  save.flush()
  const next=session(storage)
  assert.deepEqual(next.s.p,here(4,-29))
  assert.equal(next.s.yaw,.75)
  assert.equal(visitGoal(next.s).p,next.q.inn)
  next.a.pin=null
  assert.match(visitGoal(next.s).label,/Pip/)
})
test('invalid, inaccessible and competing saves are left intact and never stop play',()=>{
  const valid=JSON.parse(session().storage.value)
  for(const raw of ['?','{"version":2}',JSON.stringify({...valid,checkpoint:[0,-590,2]}),
    JSON.stringify({...valid,earned:null}),JSON.stringify({...valid,best:null}),
    JSON.stringify({...valid,earned:[...valid.earned,['post/inn',5]]}),
    JSON.stringify({...valid,orders:[['unknown',0]]}),JSON.stringify({...valid,links:[{}]})]){
    const file=memory(raw),{j,save}=session(file)
    save.step(10)
    assert.ok(!j.restored)
    assert.match(j.status,/protected/)
    assert.equal(file.value,raw)
    assert.equal(file.writes,0)
  }
  for(const method of ['getItem','setItem']){
    const file=memory()
    file[method]=()=>{throw Error('blocked')}
    assert.match(session(file).j.status,/Session only/)
  }
  const {storage,save,s,j}=session()
  save.step(8)
  assert.equal(storage.writes,1)
  storage.value='other session'
  s.restore(4,-29,1);save.step(.02)
  assert.match(j.status,/another tab/)
  assert.equal(storage.value,'other session')
})

test('cached routes follow a rolling window, an independent trail and a reset',()=>{
  const {q,save,storage}=session()
  for(let i=0;i<1600;i++)q.school.add(v(i%12,0,2))
  save.flush()
  const first=JSON.parse(storage.value)
  assert.equal(first.school.length,1600)
  q.school.add(v(5,0,3))
  q.road.add(v(1,0,3))
  save.flush()
  const next=JSON.parse(storage.value)
  assert.deepEqual(next.school.slice(0,-1),first.school.slice(1))
  assert.deepEqual(next.school.at(-1).slice(0,3),[5,0,3])
  assert.deepEqual(next.road,[[1,0,3,0]])
  q.school.reset();save.flush()
  assert.deepEqual(JSON.parse(storage.value).school,[])
  assert.deepEqual(JSON.parse(storage.value).road,next.road)
  const writes=storage.writes
  save.flush()
  assert.equal(storage.writes,writes)
})
