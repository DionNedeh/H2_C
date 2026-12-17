import {test} from 'node:test'
import assert from 'node:assert/strict'
import {v,createPlayer,flat,home,guidance,natural,surface} from '../src/motion.js'
import {districts,here,tide} from '../src/land.js'
import {pip,chimes,landing,berths,phrases,conductor,nursery,Trail} from '../src/journey.js'

const step=(p,keys={},n=1)=>{
  for(let i=0;i<n;i++)p.step(1/120,{move:v(),aim:v(0,0,-1),bend:0,...keys})
}
function walk(p,goal){
  for(let i=0;i<1600&&flat(goal,p.p)>.46;i++){
    step(p,{move:goal.clone().sub(p.p).setY(0).normalize()})
  }
  step(p,{},40)
  assert.ok(flat(p.p,goal)<.6,'Arrival at '+goal.toArray())
}
function rideToEnd(p){
  assert.ok(p.ride)
  for(let i=0;i<720&&p.ride;i++)step(p)
  step(p,{},38)
  assert.ok(!p.ride&&p.ground)
}
function learn(){
  const s=createPlayer()
  walk(s,natural.curve.points[0])
  step(s,{catch:true})
  rideToEnd(s)
  assert.ok(s.unlocked&&s.last===1)
  return s
}
function cast(p,id,bend=0){
  const aim=districts[id].p.clone().sub(p.p).setY(0).normalize()
  const keys={cast:true,aim,hold:true,bend}
  step(p,{...keys,catch:true})
  step(p,keys,70)
  assert.equal(p.aim.b,id)
  step(p,{aim})
  rideToEnd(p)
  assert.equal(p.last,id)
}
test('jump has variable height, single air dash and a stable landing',()=>{
  const heights=[false,true].map(up=>{
    const p=createPlayer()
    step(p,{jump:true,up})
    step(p,{up},34)
    const h=p.p.y
    step(p,{dash:true});assert.ok(!p.airDash)
    step(p,{},155)
    assert.ok(p.ground&&p.airDash)
    return h
  })
  assert.ok(heights[1]>heights[0]+.25)
})
test('the former garden edge is a continuous walk to the pier and lake',()=>{
  const s=createPlayer()
  for(const p of [here(0,-12),chimes,landing,here(-25,-29),berths[1].p]){
    walk(s,p)
    assert.ok(s.ground)
    assert.equal(s.p.y,surface(s.p).p.y)
  }
  assert.ok(here(-25,-29).y<tide&&s.unlocked)
  assert.equal(s.quest.stage,'intro')
})
test('the golden wake can be ridden both ways and jumped out of',()=>{
  const s=learn();step(s,{catch:true});assert.ok(s.ride.reverse)
  step(s,{},54);step(s,{jump:true})
  assert.equal(s.ride,null);assert.ok(s.vel.y>=6&&s.vel.z>0)
  assert.ok(s.canCast)
})
test('aim can be canceled and recast and the same shortcut can be re-shaped',()=>{
  const s=learn()
  step(s,{catch:true,cast:true,hold:true})
  step(s,{cancel:true});assert.equal(s.aim,null)
  cast(s,2,1)
  assert.equal(s.links.length,2)
  const first=s.links[1]
  step(s,{catch:true});rideToEnd(s);assert.equal(s.last,1)
  cast(s,2,-1)
  assert.equal(s.links.length,2)
  assert.notEqual(first,s.links[1])
})
function playCall(s){
  const q=s.quest
  step(s,{catch:true})
  assert.equal(q.stage,'music')
  step(s,{},300)
  step(s,{note:1})
  assert.equal(q.progress,0);assert.ok(q.playing)
  step(s,{cancel:true});assert.equal(q.stage,'shoal')
  step(s,{catch:true})
  for(const tune of phrases){
    step(s,{},510);assert.ok(!q.playing)
    for(const note of tune)step(s,{note})
  }
  assert.equal(q.stage,'arrival')
}
function guide(s,index){
  const q=s.quest
  step(s,{catch:true})
  assert.equal(q.stage,'choose')
  step(s,{choice:index})
  step(s,{catch:true})
  assert.equal(q.stage,'lead')
  assert.equal(guidance(s).p,berths[index].p)
  const bend=here(-29,-31)
  walk(s,bend);walk(s,berths[index].p)
  assert.ok(!s.quest.walking||flat(q.inn,s.p)>2)
  assert.ok(q.road.keys.some(k=>flat(k.p,bend)<.65))
  assert.equal(q.stage,'lead')
  step(s,{catch:true})
  step(s,{},660)
  assert.equal(q.stage,'open')
  assert.ok(q.train&&s.finished&&flat(q.inn,berths[index].p)<.13)
}
for(const ride of [false,true])test('call the inn, teach a road and relocate the festival '+(ride?'with a koi ride':'on foot'),()=>{
  const s=createPlayer(),q=s.quest
  walk(s,pip);step(s,{catch:true});assert.equal(q.stage,'shoal')
  if(ride){
    walk(s,natural.curve.points[0]);step(s,{catch:true});rideToEnd(s)
  }
  walk(s,chimes)
  assert.ok(q.school.length>29)
  assert.equal(q.school.keys.some(k=>k.p.y>4),ride)
  playCall(s)
  walk(s,landing);step(s,{},660)
  assert.ok(flat(q.inn,landing)<.2)
  guide(s,Number(ride));guide(s,1-Number(ride))
  assert.equal(q.finale,2)
})
test('side encounters toggle independently and do not advance the inn quest',()=>{
  const s=createPlayer()
  s.p.copy(conductor);step(s,{catch:true})
  assert.ok(!s.quest.trip&&!s.quest.train)
  for(const [point,key] of [[nursery,'nursery']]){
    s.p.copy(point)
    for(const desired of [true,false]){
      step(s,{catch:true})
      assert.equal(s.quest[key],desired)
      assert.equal(s.quest.stage,'intro')
    }
  }
})
test('the midnight train returns passengers to Cato or lets them leap away',()=>{
  for(const exit of [false,true]){
    const s=createPlayer(),q=s.quest
    q.stage='open';q.finale=1;q.train=true;q.engine=.52
    s.p.copy(conductor)
    step(s,{catch:true})
    assert.ok(q.trip)
    step(s,{},760)
    assert.ok(s.p.y>10)
    if(exit){
      step(s,{jump:true})
      assert.ok(!q.trip&&!s.ground&&s.vel.y>0)
      step(s,{},264)
      assert.ok(s.ground)
    }else{
      step(s,{},2600)
      assert.ok(!q.trip&&s.ground&&s.p.distanceTo(conductor)<.01)
    }
  }
})
test('distance sampling keeps corners and bounds a long trail',()=>{
  const path=new Trail()
  path.add(v());path.add(v(2,0,0));path.add(v(2,3,0))
  assert.deepEqual(path.at(4).toArray(),[2,2,0])
  for(let i=0;i<1850;i++)path.add(v(i,0,0))
  assert.equal(path.keys.length,1600)
  assert.equal(path.at(path.length).x,1849)
})
test('aligning a bent wake triggers one boost and crossing straight gives none',()=>{
  const p=learn()
  const keys={cast:true,hold:true,bend:-1,aim:districts[2].p.clone().sub(p.p).setY(0).normalize()}
  step(p,{...keys,catch:true});step(p,keys,61)
  assert.ok(p.aim.aligned)
  step(p,{aim:keys.aim})
  const speed=p.ride.speed
  for(let i=0;i<180&&p.rings===0;i++)step(p)
  assert.equal(p.rings,1)
  assert.ok(p.ride.speed>speed)
  rideToEnd(p)
  assert.equal(p.rings,1)
  cast(p,3)
  assert.equal(p.rings,1)
})
