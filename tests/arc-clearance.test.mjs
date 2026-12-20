import test from 'node:test'
import assert from 'node:assert/strict'
import {createPlayer,obstacles,v,flat} from '../src/motion.js'
import {elevation} from '../src/land.js'
import {berths} from '../src/journey.js'

function aim(s,x,z,yaw,bend){
  s.restore(x,z,yaw)
  s.unlocked=true
  const step={move:v(),aim:v(Math.sin(yaw),0,Math.cos(yaw)),bend,catch:true,cast:true,hold:true}
  for(let j=0;j<105;j++){
    s.step(1/120,step)
    step.cast=step.catch=false
  }
  return step
}

test('tight curves clear the hillside both leaving and approaching the Bellwater berth',()=>{
  const s=createPlayer()
  for(const [x,z,yaw,bend] of [[-40.6,-47.1,7.922389,-1],[-26.5,-47.1,10.951495,1]]){
    const step=aim(s,x,z,yaw,bend)
    const {curve,blocked}=s.aim
    assert.equal(blocked,null)
    const end=curve.getPoint(1)
    assert.ok(Math.abs(flat(end,s.p)-13)<1e-6)
    for(let j=0;j<=400;j++){
      const p=curve.getPoint(j/400)
      assert.ok(p.y>elevation(p.x,p.z),`preview below ground at ${j}/400`)
    }
    step.hold=false
    s.step(1/120,step)
    assert.ok(s.ride)
    for(let j=0;j<480&&s.ride;j++){
      s.step(1/120,step)
      assert.ok(s.p.y>=elevation(s.p.x,s.p.z)-1e-6)
    }
    assert.ok(s.ground&&flat(s.p,end)<1e-5)
  }
})

test('a bend skimming a crown between preview samples warns before release',t=>{
  const n=obstacles.length
  t.after(()=>obstacles.length=n)
  const s=createPlayer()
  // Rim of a canopy near the natural trail's southern approach.
  obstacles.push({x:-4.93831,y:5.55514,z:11.31837,r:1.1972,h:1.533,koiOnly:true})
  const step=aim(s,-12.4,14,19.726593,-1)
  assert.ok(s.aim.blocked)
  step.hold=false
  s.step(1/120,step)
  assert.ok(!s.ride&&s.ground&&s.canCast)
})

test('a launch touching a rotated wall may retreat but cannot skim into its side',t=>{
  const n=obstacles.length
  t.after(()=>obstacles.length=n)
  const s=createPlayer()
  for(const [x,y,z,angle,scale,stretch,u,w,yaw,inward] of [
    [14,3.819,-121,-2.95,1,1,-2.251,-1.1,-.188407,true],
    [-26.1,2.88,-54.8,1.59,.97,1.137,2.1931,-1.6,1.86,false]
  ]){
    const facade={x,y,z,angle,scale,stretch}
    obstacles.push({x,y:y-.34,z,r:2,h:8.4,facade})
    const px=x+u*Math.cos(angle)+w*Math.sin(angle)
    const pz=z-u*Math.sin(angle)+w*Math.cos(angle)
    aim(s,px,pz,yaw,0)
    assert.equal(s.aim.blocked?.t===0,inward)
    obstacles.pop()
  }
})

test('an aerial cast includes the rise from the paws to the start of the trail',t=>{
  const n=obstacles.length
  t.after(()=>obstacles.length=n)
  obstacles.push({x:-5.2983986767,y:4.9560408752,z:-34.2884834997,r:.7462,h:.9555,koiOnly:true})
  const s=createPlayer(),a=5.75958653158
  s.restore(-5.5833986767,-33.7948490195,0)
  s.unlocked=true
  const k={move:v(),aim:v(Math.sin(a),0,Math.cos(a)),bend:0,jump:true}
  for(let j=0;j<24;j++){s.step(1/120,k);k.jump=false}
  s.step(1/120,{...k,cast:true,catch:true,hold:true})
  assert.ok(s.aim.blocked&&s.aim.blocked.t<.015)
  s.step(1/120,k)
  assert.ok(!s.ride&&s.canCast)
})

test('a catch between trail stations uses the intervening length of thread',()=>{
  const s=createPlayer()
  aim(s,32.0135484713,-2.3291659681,3.37246870397,0)
  const line=s.aim
  assert.equal(line.blocked,null)
  s.restore(9.5694383103,-28.9130852529,0)
  s.links.push(line)
  const step={move:v(),aim:v(0,0,1),bend:0}
  s.step(1/120,step)
  assert.ok(s.near&&s.near.line===line)
  assert.ok(s.p.distanceTo(line.curve.getPointAt(s.near.u))<2.9)
  s.step(1/120,{...step,catch:true})
  assert.equal(s.ride?.line,line)
})

test('standing on the exact mooring leaves Nyx outside the inn and close enough to talk',()=>{
  for(const [berth,{p}] of berths.entries()){
    const s=createPlayer(),q=s.quest,k={move:v(),aim:v(0,0,1),bend:0}
    s.restore(p.x,p.z,0)
    q.stage='lead';q.berth=berth;q.road.add(q.inn)
    s.step(1/120,{...k,catch:true})
    assert.equal(q.stage,'docking')
    for(let i=0;i<1400&&q.stage!=='open';i++)s.step(1/120,k)
    assert.equal(q.stage,'open')
    s.step(1/120,k)
    assert.ok(flat(s.p,q.inn)>=2.4-1e-6)
    assert.ok(s.ground)
    s.step(1/120,{...k,catch:true})
    assert.equal(q.stage,'choose')
  }
})

test('a restored checkpoint dead centre in a solid resolves to its outer rim',t=>{
  const n=obstacles.length
  t.after(()=>obstacles.length=n)
  const s=createPlayer()
  obstacles.push({x:s.p.x,y:s.p.y,z:s.p.z,r:.31,h:2})
  s.step(1/120,{move:v(),aim:v(0,0,1),bend:0})
  assert.ok(Math.abs(flat(s.p,obstacles.at(-1))-.63)<1e-6)
})

test('holding a steady bearing reuses terrain but notices changes to every obstacle',t=>{
  const n=obstacles.length
  t.after(()=>obstacles.length=n)
  const s=createPlayer(),step=aim(s,0,10,Math.PI,0),dt=1/120
  const {curve}=s.aim,mid=curve.getPoint(.5),copy=curve.points.map(p=>p.clone())
  assert.equal(s.aim.blocked,null)
  const post={...mid,r:.34,h:1}
  obstacles.push(post)
  s.step(dt,step)
  assert.equal(s.aim.curve,curve)
  assert.ok(s.aim.blocked)
  post.y+=10
  s.step(dt,step)
  assert.equal(s.aim.blocked,null)
  obstacles[n]={...post,y:mid.y}
  s.step(dt,step)
  assert.ok(s.aim.blocked)
  obstacles.pop()
  s.quest.inn.copy(mid)
  s.step(dt,step)
  assert.ok(s.aim.blocked)
  s.quest.inn.x+=5
  s.step(dt,step)
  assert.equal(s.aim.blocked,null)
  assert.equal(s.aim.curve,curve)
  assert.deepEqual(curve.points,copy)
  step.aim.set(.6,0,-.8)
  s.step(dt,step)
  const turn=s.aim.curve
  assert.notEqual(turn,curve)
  s.step(dt,{...step,bend:1})
  const bent=s.aim.curve
  assert.notEqual(bent,turn)
  s.step(dt,{...step,cancel:true})
  s.step(dt,{...step,cast:true,catch:true,bend:1})
  assert.notEqual(s.aim.curve,bent)
})

test('a falling launch just outside a canopy cannot use the padding to escape through it',t=>{
  const n=obstacles.length
  t.after(()=>obstacles.length=n)
  const canopy={x:-5.2983986767,y:4.9560408752,z:-34.2884834997,r:.7462,h:.9555,koiOnly:true}
  obstacles.push(canopy)
  const s=createPlayer(),a=5.75958653158,k={move:v(),aim:v(Math.sin(a),0,Math.cos(a)),bend:0}
  s.restore(-6.1333986767,-34.2948490195,0)
  s.unlocked=true
  for(let i=0;i<47;i++)s.step(1/120,{...k,jump:i===0})
  s.step(1/120,{...k,cast:true,catch:true,hold:true})
  const gap=canopy.y-(s.p.y+1.48)
  assert.ok(gap>0&&gap<.005)
  s.step(1/120,k)
  assert.ok(!s.ride&&s.canCast)
})
