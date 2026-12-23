import test from 'node:test'
import assert from 'node:assert/strict'
import {createPlayer,flat,forward,obstacles,surface,v} from '../src/motion.js'
import {districts,elevation,shore} from '../src/land.js'
import {berths,conductor} from '../src/journey.js'
import {brass,pearl} from '../src/isles.js'
import {allShops} from '../src/places.js'
import {shopContact} from '../src/plots.js'
import {installVisits} from '../src/visits.js'
import {cameraRange,facadeDistance,headroom,lensHeight} from '../src/sight.js'

const dt=1/120,rest={move:v(),aim:v(0,0,1),bend:0}
// Everything learned, the inn moored and the trains running.
function free(){
  const events=[],s=createPlayer((kind,data)=>events.push([kind,data]))
  Object.assign(s.quest,{stage:'open',finale:1,docked:0,berth:0,train:true,roundTrip:true})
  s.quest.inn.copy(berths[0].p);s.unlocked=s.finished=true;s.luna.memories.add(0)
  const step=(keys={})=>s.step(dt,{...rest,...keys})
  const count=(kind,text='')=>events.filter(([k,d])=>k===kind&&(!text||d?.includes(text))).length
  return {s,q:s.quest,events,step,count}
}
// The longest way Nyx is moved along the ground in one tick.
function longest(s,ticks,act,until=()=>false){
  let most=0
  for(let i=0;i<ticks&&!until();i++){
    const before=s.p.clone()
    act(i);most=Math.max(most,flat(before,s.p))
  }
  return most
}
function stand(t,...solids){
  const n=obstacles.length
  obstacles.push(...solids)
  t.after(()=>obstacles.length=n)
}
const front=shop=>({x:shop.x,y:elevation(shop.x,shop.z)-.12,z:shop.z,angle:shop.angle,scale:shop.city?1:.97,stretch:1.13})
const building=shop=>({x:shop.x,y:elevation(shop.x,shop.z)-.5,z:shop.z,r:2,h:9,facade:front(shop)})
const at=(shop,u,w)=>v(shop.x+u*Math.cos(shop.angle)+w*Math.sin(shop.angle),0,shop.z-u*Math.sin(shop.angle)+w*Math.cos(shop.angle))

test('letting go of a long glide over land is a drop and not a rescue',()=>{
  for(const wait of [2,6,10,14])for(const keys of [{},{cast:true,catch:true,hold:true}]){
    const g=free(),{s}=g
    s.restore(conductor.x,conductor.z,0)
    g.step({catch:true})
    for(let i=0;i<4000&&s.quest.trip.phase!=='cruise';i++)g.step()
    for(let i=0;i<wait/dt;i++)g.step()
    g.step({jump:true,up:true})
    // A second press late in the leap gives the longest time in the air.
    for(let i=0;!s.ground&&i<4.6/dt;i++)g.step({up:true,jump:i===84})
    for(let i=0;!s.ground&&i<4/dt;i++)g.step(i?{hold:keys.hold&&i<20}:keys)
    assert.ok(s.ground)
    assert.equal(g.count('rescue'),0,wait+' s along the line')
  }
})

test('coming down on a shop slides Nyx off the nearest side of its roof',t=>{
  stand(t,building(allShops[0]))
  for(const shop of allShops){
    obstacles[obstacles.length-1]=building(shop)
    for(const [u,w] of [[0,0],[0,-1.5],[1.6,-1.4],[-1.7,.2],[-1.6,1.7]]){
      const g=free(),{s}=g,p=at(shop,u,w)
      s.restore(p.x,p.z,0)
      s.p.set(p.x,obstacles.at(-1).y+9.6,p.z);s.ground=false
      const way=v()
      const most=longest(s,600,()=>{
        const before=s.p.clone();g.step()
        const now=s.p.clone().sub(before).setY(0)
        assert.ok(now.dot(way)>=0,'shaken to and fro on '+shop.name)
        way.copy(now)
      },()=>s.ground)
      assert.ok(most<.35,`${shop.name} moved him ${most.toFixed(2)} m in one tick`)
      assert.ok(s.ground&&!g.count('rescue'))
      g.step()
      assert.equal(shopContact(s.p.x,s.p.z,shop,.32),null)
      // Off the back means behind the shop, not in front of its door.
      if(w<-1)assert.ok(flat(s.p,shop.door)>3,shop.name)
    }
  }
})

test('the way out of a shop front leads through the nearest wall',()=>{
  for(const shop of allShops)for(const [u,w] of [[1.7,-1.5],[-1.8,-.4],[.3,-1.5],[1.2,1.8],[-1.8,1.5]]){
    const p=at(shop,u,w),out=shopContact(p.x,p.z,shop,.32)
    assert.ok(Math.hypot(out.x-p.x,out.z-p.z)<.65,shop.name)
    assert.equal(shopContact(out.x,out.z,shop,.3199),null)
  }
})

test('the inn ushers Nyx off its mooring while it comes to rest',()=>{
  for(const [berth,{p}] of berths.entries())for(const [x,z] of [[0,0],[.5,.3],[0,-2]]){
    const g=free(),{s,q}=g
    s.restore(p.x+x,p.z+z,0)
    q.inn.set(-29,q.inn.y,-24);q.road.reset();q.road.add(q.inn)
    Object.assign(q,{stage:'lead',berth,travel:0})
    g.step({catch:true})
    assert.equal(q.stage,'docking')
    const most=longest(s,1600,()=>g.step())
    assert.equal(q.stage,'open')
    assert.ok(most<.1,'moved '+most.toFixed(2)+' m in one tick')
    assert.ok(flat(s.p,q.inn)>=2.4-1e-6)
    // It is as solid as ever once it stands there.
    for(let i=0;i<120;i++){
      g.step({move:q.inn.clone().sub(s.p).setY(0).normalize(),sprint:true})
      assert.ok(flat(s.p,q.inn)>=2.4-1e-6)
    }
  }
})

test('a leap from a koi arc beyond the city wall drifts back over it',()=>{
  for(const [city,x,z,yaw,bend] of [[brass,124.4,-41.526,1.909,-1],[brass,139.703,-10.361,.963,-1],
    [pearl,33.875,-139.788,2.345,1],[pearl,-22.044,-164.712,4.528,1]]){
    const g=free(),{s}=g,aim=forward(yaw)
    s.restore(x,z,yaw)
    g.step({aim,bend,cast:true,catch:true,hold:true})
    for(let i=0;i<105;i++)g.step({aim,bend,hold:true})
    g.step({aim})
    assert.ok(s.ride)
    while(s.ride.u<.55)g.step()
    const beyond=()=>flat(s.p,city)-(city.r-.76)
    assert.ok(beyond()>3)
    let last=beyond()
    g.step({jump:true})
    const most=longest(s,900,()=>{
      g.step()
      assert.ok(beyond()<=Math.max(0,last)+1e-6);last=beyond()
    },()=>s.ground)
    assert.ok(most<.25,'moved '+most.toFixed(2)+' m in one tick')
    assert.ok(s.ground&&beyond()<=1e-6&&!g.count('rescue'))
  }
})

test('a wade along the shore ends a few steps from where the tide took Nyx',()=>{
  const g=free(),{s}=g
  const out=()=>{
    const h=shore(s.p.x,s.p.z),e=.02
    return v(shore(s.p.x+e,s.p.z)-h,0,shore(s.p.x,s.p.z+e)-h).normalize()
  }
  for(const depth of [.985,1.005]){
    g.events.length=0
    s.restore(20,18,0)
    while(shore(s.p.x,s.p.z)<depth-.002)g.step({move:out()})
    const entry=s.p.clone()
    for(let i=0;i<8/dt;i++){
      const away=out(),k=(depth-shore(s.p.x,s.p.z))*50
      g.step({move:v(away.z,0,-away.x).addScaledVector(away,k).normalize()})
    }
    assert.ok(flat(entry,s.p)>40&&!g.count('rescue'))
    let last
    for(let i=0;i<600&&!g.count('rescue');i++){last=s.p.clone();g.step({move:out()})}
    assert.equal(g.count('rescue'),1)
    assert.ok(flat(last,s.p)<7,'put back '+flat(last,s.p).toFixed(0)+' m away')
    assert.ok(s.ground&&shore(s.p.x,s.p.z)<.98)
    assert.equal(s.p.y,surface(s.p).p.y)
  }
})

test('rising along a bank that is steeper than the leap never sinks Nyx into it',()=>{
  const {s,step}=free()
  let met=0
  for(const [x,z] of [[47.6,-42.3],[17.32,-76.58],[44,-30],[20,-74]])for(let i=0;i<16;i++){
    const up=forward(i*Math.PI/8)
    s.restore(x,z,0)
    s.ground=false;s.p.y+=.05;s.vel.copy(up).multiplyScalar(12).setY(2)
    for(let j=0;j<30&&!s.ground;j++){
      step({move:up,sprint:true,up:true})
      const floor=elevation(s.p.x,s.p.z)
      assert.ok(s.p.y>=floor-1e-9,`${(floor-s.p.y).toFixed(3)} m under the hill`)
      if(!s.ground&&s.p.y===floor)met++
    }
  }
  assert.ok(met>10)
})

test('walking along the front wall of a shop curves around the sofas',()=>{
  const s=createPlayer(),visits=installVisits(s),shop=allShops[0]
  s.restore(shop.door.x,shop.door.z,0);visits.enter(shop)
  for(const side of [-1,1])for(const back of [false,true]){
    s.p.set(back?side*5.4:0,0,back?5.12:5.75);s.vel.set(0,0,0)
    const move=v(back?-side:side,0,.3).normalize()
    const most=longest(s,170,()=>visits.step(dt,{...rest,move,sprint:true}))
    assert.ok(most<.12,'moved '+most.toFixed(2)+' m in one tick')
    // The doorway keeps its depth, and the sofas keep theirs.
    if(back)assert.ok(Math.abs(s.p.x)<5.4)
    else assert.ok(Math.abs(s.p.x)>5&&s.p.z<=5.12)
  }
  s.p.set(0,0,5);s.vel.set(0,0,0)
  for(let i=0;i<60;i++)visits.step(dt,{...rest,move:v(0,0,1)})
  assert.equal(s.p.z,5.75)
})

test('a shortcut drawn beside a post can be ridden back to it',t=>{
  const {p}=districts[1],post={x:p.x,y:p.y-1,z:p.z,r:.42,h:4}
  stand(t,post)
  let returned=0
  for(let i=0;i<24;i++){
    const g=free(),{s}=g,a=i*Math.PI/12,aim=districts[6].p.clone().sub(p).setY(0).normalize()
    s.restore(p.x+Math.cos(a),p.z+Math.sin(a),0)
    const inward=v(-Math.cos(a),0,-Math.sin(a))
    for(let j=0;j<30;j++)g.step({move:inward})
    const bend=i%2?1:-1
    g.step({aim,bend,cast:true,catch:true,hold:true})
    for(let j=0;j<60;j++)g.step({aim,bend,hold:true})
    if(s.aim.blocked)continue
    g.step({aim})
    while(s.ride)g.step()
    if(!g.count('weave'))continue
    for(let j=0;j<30;j++)g.step()
    g.step({catch:true})
    assert.ok(s.ride?.reverse)
    while(s.ride)g.step()
    returned++
    assert.equal(g.count('hint','blocked'),0)
    assert.ok(flat(s.p,s.links.at(-1).curve.points[0])<.4)
  }
  assert.ok(returned>5)
})

// The lens at the end of a boom that a shop front has pinned, as main.js
// places it: `close` is how far it wants to rise over Nyx.
function pinned(shop,ahead,pitch=.245){
  const solid=[building(shop)],p=at(shop,0,flat(shop,shop.door)+ahead)
  p.y=elevation(p.x,p.z)
  const target=p.clone().setY(p.y+1.22)
  const back=v(-Math.sin(shop.angle)*Math.cos(pitch),Math.sin(pitch),-Math.cos(shop.angle)*Math.cos(pitch))
  const zoom=cameraRange(target,back,5.37,solid,[]),f=Math.min(1,Math.max(0,(zoom-.35)/2.95))
  return {solid,p,target,lens:target.clone().addScaledVector(back,zoom),rise:1.13*1.5*(1-f*f*(3-2*f)),facade:solid[0].facade}
}
test('on every doorstep the lens stays under the awning and sees Nyx',()=>{
  let raised=0
  for(const shop of allShops)for(let ahead=0;ahead<3;ahead+=.25){
    const {solid,p,target,lens,rise,facade}=pinned(shop,ahead)
    if(!ahead)assert.ok(rise>1)
    lens.y=lensHeight(solid,elevation)(1/60,lens,rise,p,true)
    const sight=lens.clone().sub(target)
    assert.ok(facadeDistance(target,sight,facade)>=1,`${shop.name} hides Nyx ${ahead} m from the door`)
    assert.ok(lens.y>=p.y+1.2)
    // Beside a plain wall there is nothing to keep below.
    assert.equal(headroom(lens,rise,[{x:lens.x,z:lens.z,r:1,h:9}]),rise)
    if(headroom(lens,rise,solid)===rise)raised++
  }
  assert.ok(raised>20)
})
test('walking backwards to a shop lowers the lens without a jolt',()=>{
  for(const hz of [30,60,144]){
    const solid=[building(allShops[4])],raise=lensHeight(solid,()=>-9)
    let last
    for(let ahead=4;ahead>=0;ahead-=7.8/hz){
      const {p,lens,rise}=pinned(allShops[4],ahead)
      const y=raise(1/hz,lens,rise,p,true)
      if(last!==undefined)assert.ok(Math.abs(y-last)*hz<13,((y-last)*hz).toFixed(1)+' m/s at '+hz+' Hz')
      last=y
    }
  }
})
test('a jump with the view raised keeps the lens over the hill behind Nyx',()=>{
  // On a height with the lens out over lower ground, nothing drops either.
  const edge=lensHeight([],()=>-9),low=v(0,-.3,8)
  for(let i=0;i<60;i++)edge(1/60,low,0,v(),true)
  let y=edge(1/60,low,0,v(),true)
  assert.ok(Math.abs(y-.49)<1e-6)
  for(let i=0;i<60;i++){
    const next=edge(1/60,low,0,v(0,1,0),false)
    assert.ok(y-next<.12&&next<=y);y=next
  }
  assert.ok(Math.abs(y-low.y)<.01)
  for(const [x,z,yaw] of [[48.04,-47.75,2.58],[49.47,-45.09,2.06],[37.25,-40.83,5.61]])for(const [pitch,range] of [[-.16,5.37],[-.16,9.4],[0,5.37]]){
    const p=v(x,elevation(x,z),z),raise=lensHeight([],elevation)
    const lens=y=>v(x-Math.sin(yaw)*Math.cos(pitch)*range,y+1.22+Math.sin(pitch)*range,z-Math.cos(yaw)*Math.cos(pitch)*range)
    for(let i=0;i<30;i++)raise(1/60,lens(p.y),0,p,true)
    const still=raise(1/60,lens(p.y),0,p,true)
    assert.ok(still>=p.y+.49-1e-6)
    const first=raise(1/60,lens(p.y),0,p,false)
    assert.ok(still-first<.12,'dropped '+(still-first).toFixed(2)+' m on takeoff')
    let sank=0
    for(let i=0;i<60;i++){
      const c=lens(p.y-.2),y=raise(1/60,c,0,p,false)
      assert.ok(y>=elevation(c.x,c.z)+.51-1e-9)
      if(c.y<elevation(c.x,c.z))sank++
    }
    if(range<9&&pitch)assert.ok(sank,'the end of this boom is inside the hill')
  }
})
