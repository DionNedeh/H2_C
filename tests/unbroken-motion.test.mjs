import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createPlayer,v} from '../src/motion.js'
import {installVisits} from '../src/visits.js'
import {newJournal} from '../src/progress.js'
import {berths,chimes,conductor,pip} from '../src/journey.js'
import {elevation} from '../src/land.js'
import {strideController} from '../src/stride.js'
import {lunaFlight} from '../src/luna-flight.js'

// Faults that show for a single frame: something that lives in the world is
// suddenly somewhere else, faces another way or never reacts at all.
const old=Object.getOwnPropertyDescriptor(globalThis,'document')
const brush=new Proxy({},{get:(o,k)=>o[k]??(()=>brush)})
globalThis.document={createElement:()=>({getContext:()=>brush})}
const {whales}=await import('../src/skywhales.js')
const {moon}=await import('../src/creatures.js')
const {magic}=await import('../src/magic.js')
const {footwork}=await import('../src/footwork.js')
const {sparkPool,recipes}=await import('../src/fx.js')
const {ribbonSet}=await import('../src/trails.js')
test.after(()=>{old?Object.defineProperty(globalThis,'document',old):delete globalThis.document})
const player=()=>{
  const s=createPlayer(()=>{})
  installVisits(s,()=>{});s.journal=newJournal();s.ground=true
  return s
}

test('the whales hold their heading from one frame to the next, all along the route',()=>{
  const scene=new T.Scene(),pod=whales(scene),s={quest:{nursery:false},p:v()}
  const beasts=['Vesper whale','Vesper calf'].map(name=>({name,o:scene.getObjectByName(name),q:new T.Quaternion(),worst:0,at:0}))
  // One time round takes 102 seconds.
  for(let i=1;i<60*104;i++){
    pod(i/60,s)
    for(const b of beasts){
      const turn=i>1?b.q.angleTo(b.o.quaternion):0
      if(turn>b.worst){b.worst=turn;b.at=i/60}
      b.q.copy(b.o.quaternion)
    }
  }
  const [mother,calf]=beasts
  assert.ok(mother.worst<.03,`the mother turned ${mother.worst.toFixed(2)} at ${mother.at.toFixed(2)} s`)
  assert.ok(calf.worst<.05,`the calf turned ${calf.worst.toFixed(2)} at ${calf.at.toFixed(2)} s`)
})

test('the light from the wing tips starts at the wing tips, on the first glide and on every other',()=>{
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(56,1.6,.075,400),update=moon(scene),s=player()
  const ribbon=scene.getObjectByName('Luna ribbon'),{position,tint}=ribbon.geometry.attributes,rows=31
  const a=v(),b=v(),middle=(n,out)=>out.set(position.getX(n)+position.getX(n+1),position.getY(n)+position.getY(n+1),position.getZ(n)+position.getZ(n+1)).multiplyScalar(.5)
  s.room=null;s.p.set(300,40,300);s.yaw=0;s.ground=false
  let lit=0
  for(let i=0;i<60*8;i++){
    const t=i/60,glide=t>1&&t<3||t>5&&t<7
    s.luna.gliding=glide;s.vel.set(0,glide?-3.4:0,glide?7:0);s.p.addScaledVector(s.vel,1/60)
    camera.position.set(s.p.x,s.p.y+2.5,s.p.z-5.2);camera.lookAt(s.p.x,s.p.y+1.4,s.p.z);camera.updateMatrixWorld()
    scene.updateMatrixWorld()
    update(t,1/60,s,camera,null)
    if(!ribbon.visible)continue
    for(const strand of [3,4])for(let r=0;r<rows-1;r++){
      const n=(strand*rows+r)*2
      if(Math.max(tint.getY(n),tint.getY(n+2))<.004)continue
      lit++
      const long=middle(n,a).distanceTo(middle(n+2,b))
      assert.ok(long<.5,`a lit piece ${long.toFixed(1)} m long at ${t.toFixed(2)} s`)
    }
  }
  assert.ok(lit>1000)
})

// The story as far as the fry go, drawn as the page draws it: 120 steps a
// second, and the moment between two of them on the screen.
function school(hz){
  const scene=new T.Group(),fx=magic(scene),s=player(),q=s.quest,before=v(),pose=Object.create(s)
  pose.p=v();s.p.copy(pip);s.p.x+=1
  const fish=[];scene.traverse(o=>{if(o.name==='Koi')fish.push(o.parent)})
  const w={s,q,fish,full:fish.map(o=>o.scale.x),t:0,debt:0,places:null,group:fish[0].parent}
  const at=o=>o.position
  w.frame=(goal,speed)=>{
    w.debt+=1/hz
    while(w.debt>=1/120-1e-9){
      before.copy(s.p)
      if(goal){
        const x=goal.x-s.p.x,z=goal.z-s.p.z,d=Math.hypot(x,z),k=Math.min(1,speed/120/Math.max(1e-9,d))
        s.p.x+=x*k;s.p.z+=z*k;s.p.y=elevation(s.p.x,s.p.z)
      }
      q.tick(s,1/120);w.debt-=1/120;w.t+=1/120
    }
    pose.p.lerpVectors(before,s.p,Math.max(0,w.debt*120))
    fx.update(w.t+w.debt,1/hz,pose)
    const seen=fish.map((o,i)=>w.group.visible&&o.scale.x>.06*w.full[i])
    w.speeds=w.places?fish.map((o,i)=>seen[i]&&w.seen[i]?at(o).distanceTo(w.places[i])*hz:0):fish.map(()=>0)
    w.places=fish.map(o=>at(o).clone());w.seen=seen
  }
  w.run=(seconds,goal,speed,most,why)=>{
    for(let i=0;i<seconds*hz;i++){
      w.frame(goal,speed)
      for(const n of w.speeds)assert.ok(n<most,`${why}: a fish moved at ${n.toFixed(0)} m/s at ${w.t.toFixed(2)} s`)
    }
  }
  return w
}
const behind=w=>Math.max(...w.fish.map(o=>Math.hypot(o.position.x-w.s.p.x,o.position.z-w.s.p.z)))

test('the fry glide after Nyx instead of hopping from mark to mark, at any refresh rate',()=>{
  for(const hz of [30,60,144]){
    const w=school(hz),{s,q}=w
    assert.ok(q.interact(s));assert.equal(q.stage,'shoal')
    let least=99,most=0
    for(let i=0;i<hz*2.6;i++){
      w.frame(chimes,12.2)
      if(i>hz*1.4){least=Math.min(least,...w.speeds);most=Math.max(most,...w.speeds)}
    }
    assert.ok(least>10&&most<15,`${hz} Hz: between ${least.toFixed(1)} and ${most.toFixed(1)} m/s behind a sprint of 12.2`)
    assert.ok(behind(w)<5)
  }
})

test('the fry never vanish from one place and appear in another, through the whole story',()=>{
  const w=school(60),{s,q}=w
  assert.ok(q.interact(s))
  w.run(6,chimes,9,14,'to the bells')
  assert.ok(behind(w)<5)
  // The call: they swim up and down the path from where they are.
  assert.ok(q.interact(s));assert.equal(q.stage,'music')
  w.run(9,null,0,14,'while the bells play')
  assert.ok(behind(w)>8)
  // Leave the bells again. They come back to him, quickly but in the water.
  q.menu({cancel:true});assert.equal(q.stage,'shoal')
  w.run(8,null,0,32,'after the bells were left')
  assert.ok(behind(w)<5,'they came back')
  assert.ok(q.interact(s));w.run(4,null,0,14,'the second call')
  // Orla's road starts somewhere else and later it ends somewhere else.
  q.stage='choose';s.p.copy(q.inn);s.p.x+=2
  q.menu({catch:true});assert.equal(q.stage,'lead')
  w.run(6,berths[q.berth].p,9,14,'on the road')
  assert.ok(w.seen.every(Boolean)&&behind(w)<5,'they follow him on the road')
  s.ground=true;assert.ok(q.interact(s));assert.equal(q.stage,'docking')
  for(let i=0;i<30&&q.stage==='docking';i++)w.run(1,null,0,32,'as the inn docks')
  assert.equal(q.stage,'open')
  w.run(3,null,0,14,'after the inn has docked')
  assert.ok(w.seen.every(Boolean)&&w.fish.every((o,i)=>o.scale.x>.99*w.full[i]),'they are back at the first road')
  assert.ok(Math.min(...w.fish.map(o=>Math.hypot(o.position.x-pip.x,o.position.z-pip.z)))<20)
})

test('Luna crouches before she leaps to his other side, unless calm is asked for',()=>{
  const gathers=gentle=>{
    const s=player(),camera=new T.PerspectiveCamera(56,1.6,.075,400),flight=lunaFlight({walls:[],gentle}),right=v()
    s.room=null;s.p.set(300,0,300);s.yaw=0
    let least=9
    for(let i=0;i<60*6;i++){
      const t=i/60
      camera.position.set(s.p.x,s.p.y+2.5,s.p.z-5.2);camera.lookAt(s.p.x,s.p.y+1.4,s.p.z);camera.updateMatrixWorld()
      right.setFromMatrixColumn(camera.matrixWorld,0)
      // Someone begins to talk on her side of the picture.
      s.partner=t>4?s.p.clone().addScaledVector(right,2):null
      flight.step(1/60,s,camera,null,null)
      // She has not left her side yet.
      if(t>4&&t<4.2)least=Math.min(least,flight.stretch)
      if(i===60*6-1)assert.ok(flight.at.clone().sub(s.p).dot(right)<-.5,'she changed sides')
    }
    return least
  }
  assert.ok(gathers(()=>false)<.86,'she gathers herself')
  assert.ok(gathers(()=>true)>.95,'a gentle Luna just moves')
})

test('Nyx lands on the train and beside it with a ring, and leaps off it without touching the road below',()=>{
  const pool=sparkPool(new T.Group(),900),stride=strideController(),s=player(),q=s.quest
  const keys={move:v(),aim:v(0,0,-1)},rings=[],stray=[],{put}=pool
  let t=0
  pool.put=(kind,x,y,z,...a)=>{
    if(kind===recipes.ring)rings.push({t,trip:!!q.trip,lift:y-s.p.y})
    if(Math.abs(y-s.p.y)>2)stray.push(kind)
    return put(kind,x,y,z,...a)
  }
  const steps=footwork(pool,ribbonSet(new T.Group()))
  Object.assign(q,{finale:1,stage:'open',docked:0,train:true});s.finished=true
  const board=()=>{
    s.p.copy(conductor);s.p.x+=1.5;s.p.y=elevation(s.p.x,s.p.z);s.vel.set(0,0,0);s.ground=true
    for(let i=0;i<60;i++)s.step(1/120,keys)
    assert.ok(q.interact(s))
  }
  const frame=()=>{
    t+=1/60
    for(let k=0;k<2;k++)s.step(1/120,keys)
    s.stride=stride(1/60,s);steps.update(t,1/60,s,{tail:null,calm:false})
  }
  // Once round, from the leap on to the leap down to the promenade.
  board()
  const landed=[]
  for(let ground=true;q.trip;){
    frame()
    if(s.ground&&!ground)landed.push(t)
    ground=s.ground
  }
  assert.equal(landed.length,2)
  for(const at of landed)assert.ok(rings.some(r=>r.trip&&Math.abs(r.t-at)<.02&&Math.abs(r.lift)<.1),'no ring at '+at.toFixed(2))
  assert.ok(rings.every(r=>landed.some(at=>Math.abs(r.t-at)<.02)))
  // And a leap from the roof on the way, high above the lake.
  board()
  while(q.trip?.phase!=='cruise')frame()
  for(let i=0;i<240;i++)frame()
  assert.ok(s.p.y-elevation(s.p.x,s.p.z)>5)
  rings.length=stray.length=0
  q.passenger(s,1/120,true);assert.equal(q.trip,null)
  for(let i=0;i<6;i++)frame()
  assert.equal(rings.length,1);assert.ok(Math.abs(rings[0].lift)<.2)
  assert.equal(stray.length,0,'something was thrown up from the road far below him')
})
