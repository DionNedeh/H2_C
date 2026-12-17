import {test} from 'node:test'
import assert from 'node:assert/strict'
import {v,createPlayer,flat,home,islands,stars,guidance,natural,surface} from '../src/motion.js'

const step=(p,keys={},n=1)=>{
  for(let i=0;i<n;i++)p.step(1/120,{move:v(),aim:v(0,0,-1),bend:0,...keys})
}
function walk(p,goal){
  for(let i=0;i<720&&flat(goal,p.p)>.46;i++){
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
  const aim=islands[id].p.clone().sub(p.p).setY(0).normalize()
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
test('a late jump still works after leaving a ledge and a fall returns to a safe island',()=>{
  const s=createPlayer()
  s.p.set(0,0,-9.99);step(s,{move:v(0,0,-1)},10)
  assert.ok(!s.ground)
  step(s,{jump:true});assert.ok(s.vel.y>9)
  step(s,{},230)
  assert.ok(s.ground&&s.p.distanceTo(home)<.01)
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
test('all three stars and home are reachable using the suggested stops',()=>{
  const s=learn()
  for(let i=0;i<14&&!s.finished;i++){
    const guide=guidance(s)
    if(s.last===guide.id)walk(s,guide.p)
    else cast(s,guide.id)
  }
  assert.deepEqual(s.taken,[true,true,true])
  assert.ok(s.finished)
})
test('all visit orders can return through the pier',()=>{
  for(const order of [[2,3,4],[2,4,3],[3,2,4],[3,4,2],[4,3,2],[4,2,3]]){
    const s=learn()
    for(const goal of [...order,0]){
      if(flat(s.p,islands[goal].p)>39)cast(s,1)
      cast(s,goal);walk(s,goal===0?home:stars[goal-2])
    }
    assert.equal(surface(s.p).id,0)
    assert.equal(s.finished,true)
  }
})
test('aligning a bent wake triggers one boost and crossing straight gives none',()=>{
  const p=learn()
  const keys={cast:true,hold:true,bend:-1,aim:islands[2].p.clone().sub(p.p).setY(0).normalize()}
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
