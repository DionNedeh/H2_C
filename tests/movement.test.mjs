import {test} from 'node:test'
import assert from 'node:assert/strict'
import {v,createPlayer,flat,home,guidance,natural,surface,obstacles} from '../src/motion.js'
import {guideRange} from '../src/moonlight.js'
import {districts,here,tide,rail,carriageGap} from '../src/land.js'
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
test('jump height varies with hold, and sprint cannot launch Nyx in midair',()=>{
  const heights=[false,true].map(up=>{
    const p=createPlayer()
    step(p,{jump:true,up})
    step(p,{up},34)
    const h=p.p.y
    step(p,{sprint:true},4)
    assert.equal(flat(p.p,home),0)
    assert.equal(p.sprint,0)
    step(p,{},155)
    assert.ok(p.ground)
    return h
  })
  assert.ok(heights[1]>heights[0]+.25)
})
test('sprinting ramps up, holds, coasts back to running and never moves a stationary player',()=>{
  const s=createPlayer(),move=v(0,0,-1)
  step(s,{sprint:true},80)
  assert.equal(s.p.distanceTo(home),0)
  step(s,{move,sprint:true})
  assert.ok(s.sprint>0&&s.sprint<.1&&s.vel.length()<2)
  step(s,{move,sprint:true},120)
  assert.ok(s.sprint>.99&&-s.vel.z>12.4)
  step(s,{move,sprint:true},96)
  assert.ok(-s.vel.z>12.4&&-s.vel.z<=12.5)
  step(s,{move},86)
  assert.ok(s.sprint<.01&&Math.abs(s.vel.z+7.8)<.05)
  step(s,{move,sprint:true,slow:true},90)
  assert.ok(Math.abs(s.vel.z+3.25)<.01)
})
test('Koi preview stops at solid objects, allows height clearance and can bend around a blocked route',t=>{
  const wall={x:0,y:0,z:3.5,r:.46,h:8}
  obstacles.push(wall)
  t.after(()=>obstacles.pop())
  const s=createPlayer(),aim={cast:true,hold:true}
  s.unlocked=true
  step(s,{...aim,catch:true})
  const hit=s.aim.blocked
  assert.ok(hit.t>0&&hit.t<.5)
  assert.ok(Math.abs(hit.point.z-wall.z-wall.r-.32)<.01)
  step(s)
  assert.ok(!s.aim&&!s.ride&&s.canCast&&s.ground)
  assert.equal(s.p.distanceTo(home),0)
  wall.h=3
  step(s,{...aim,catch:true})
  assert.equal(s.aim.blocked,null)
  wall.y=5.62;wall.h=.2
  step(s,aim)
  assert.ok(s.aim.blocked,'head clearance under the canopy')
  wall.y=0;wall.h=8
  step(s,{...aim,bend:1},65)
  assert.equal(s.aim.blocked,null)
  step(s)
  rideToEnd(s)
  assert.ok(s.p.z<0)
})
test('a moving inn crossing a live Koi route interrupts the ride before impact',()=>{
  const s=createPlayer()
  s.unlocked=true
  step(s,{cast:true,catch:true})
  assert.ok(s.ride)
  step(s,{},20)
  s.quest.inn.copy(here(0,2))
  for(let i=0;i<180&&s.ride;i++)step(s)
  assert.ok(!s.ride&&s.p.z>=4.39&&s.p.z<5)
  assert.ok(s.canCast&&s.links.length===1)
  step(s,{},130)
  assert.ok(s.ground)
})
test('turning within a district can steer a blocked landing to a clear spot at equal range',t=>{
  const s=learn(),aim=districts[2].p.clone().sub(s.p).setY(0).normalize()
  step(s,{cast:true,catch:true,hold:true,aim})
  const end=s.aim.curve.getPoint(1)
  obstacles.push({x:end.x,y:end.y,z:end.z,r:1.54,h:8})
  t.after(()=>obstacles.pop())
  step(s,{hold:true,aim})
  assert.ok(s.aim.blocked)
  aim.applyAxisAngle(v(0,1,0),-.39)
  step(s,{hold:true,aim})
  assert.equal(s.aim.b,2)
  assert.equal(s.aim.blocked,null)
  const shifted=s.aim.curve.getPoint(1)
  assert.ok(flat(shifted,end)>4)
  assert.ok(Math.abs(flat(end,s.p)-flat(shifted,s.p))<.001)
  step(s,{aim});rideToEnd(s)
  assert.equal(s.last,2)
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
    const dir=rail.getTangentAt(0),start=rail.getPointAt(0)
    const poses=new Set()
    for(let i=0;q.trip&&i<3600;i++){
      const prev=s.p.clone()
      step(s)
      assert.ok(s.p.distanceTo(prev)<.16,'no position snaps')
      const phase=q.trip?.phase
      if(phase==='board'||phase==='exit'){
        assert.equal(q.engine,carriageGap,'stationary throughout the transfer')
        if(Math.abs(s.transfer)>.9)poses.add(Math.sign(s.transfer))
        const d=s.p.clone().sub(start)
        if(d.y<2.36)assert.ok(d.z*dir.x-d.x*dir.z>1.2,'clear of the carriage before descending')
      }
      if(phase==='cruise'){
        const u=(1+q.engine-carriageGap)%1
        const roof=rail.getPointAt(u);roof.y+=2.396
        assert.ok(s.p.distanceTo(roof)<.001)
        if(exit&&i>=760)break
      }
    }
    assert.ok(poses.has(1))
    if(exit){
      const from=s.p.clone(),d=rail.getTangentAt((1+q.engine-carriageGap)%1)
      step(s,{jump:true})
      assert.ok(!q.trip&&!s.ground&&s.vel.y>0)
      // Even holding the opposite direction, leave from the side first.
      step(s,{move:v(d.z,0,-d.x).normalize()},60)
      const offset=s.p.clone().sub(from)
      assert.ok(offset.z*d.x-offset.x*d.z>1.2)
      step(s,{},264)
      assert.ok(s.ground)
    }else{
      assert.ok(poses.has(-1))
      assert.ok(!q.trip&&s.ground&&s.p.distanceTo(conductor)<2.5)
      assert.equal(s.p.y,surface(s.p).p.y)
      assert.ok(s.p.distanceTo(conductor)>1,'land beside Cato')
      assert.equal(s.transfer,0)
      assert.match(q.prompt(s),/Board/)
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

test('Koi preview, the moving rider and Mooncall see a rotated corner outside the shop cylinder',t=>{
  const s=createPlayer(),aim=v(0,0,-1)
  const wall={x:2.5,y:-.54,z:3,r:2,h:8,facade:{x:2.5,y:-.12,z:3,angle:Math.PI/4,scale:.97}}
  s.unlocked=true
  const launch={aim,cast:true,catch:true,hold:true}
  const count=obstacles.length
  t.after(()=>obstacles.length=count)
  obstacles.push(wall)
  step(s,launch)
  const hit=s.aim.blocked
  assert.ok(hit&&hit.point.z>3)
  assert.ok(guideRange(s.p,aim,13)<7)
  step(s)
  assert.ok(!s.ride&&s.ground)

  // Introduce the facade after launch to check the independent live sweep.
  obstacles.pop()
  step(s,launch)
  assert.equal(s.aim.blocked,null)
  step(s)
  assert.ok(s.ride)
  obstacles.push(wall)
  for(let i=0;i<200&&s.ride;i++)step(s)
  assert.ok(!s.ride&&s.p.distanceTo(hit.point)<.1)
})

test('a free Koi cast beyond the coast is flagged before launch and can be steered inland',()=>{
  const s=createPlayer(),aim=v(0,0,1)
  s.restore(0,21,0);s.unlocked=true
  const launch={aim,cast:true,catch:true,hold:true}
  step(s,launch)
  assert.equal(s.aim.blocked.offshore,true)
  assert.equal(surface(s.aim.blocked.point),undefined)
  step(s,{aim})
  assert.ok(!s.ride&&s.canCast&&s.ground)
  step(s,launch)
  step(s,{hold:true,aim:v(0,0,-1)})
  assert.equal(s.aim.blocked,null)
  step(s)
  rideToEnd(s)
  assert.equal(s.last,0)
})
