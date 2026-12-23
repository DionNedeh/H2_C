import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createPlayer,natural,v} from '../src/motion.js'
import {wildlife} from '../src/almanac.js'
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
const {creatures}=await import('../src/nightlife.js')
const {carillon}=await import('../src/citizens.js')
const {stream}=await import('../src/koi.js')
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

test('the koi of a leap swims to him, leads him and swims away again, nose first and without a jump',()=>{
  // Wherever it is on its round when he sets off, in either direction.
  for(const wait of [1,3,4,6,8])for(const reverse of [false,true]){
    const path=stream(new T.Scene(),natural.curve,true),length=path.length,rider={u:reverse?1:0,reverse,length},was=v(),step=v(),old=v(),nose=v()
    let koi,t=0,known=0,backwards=0
    path.g.traverse(o=>{if(o.name==='Koi')koi=o.parent})
    for(let i=0;i<60*(wait+6);i++){
      const on=i>=wait*60&&rider.u>=0&&rider.u<=1
      t+=1/60
      if(on)rider.u+=(reverse?-1:1)*16.3/length/60
      path.update(t,1/60,on?rider:null)
      step.subVectors(koi.position,old)
      if(known++>1){
        const jolt=step.distanceTo(was),speed=step.length()*60
        assert.ok(jolt<.4,`${jolt.toFixed(2)} m out of line at ${t.toFixed(2)} s, he set off at ${wait}`)
        backwards=speed>3&&nose.set(0,0,1).applyQuaternion(koi.quaternion).dot(step)<0?backwards+1:0
        assert.ok(backwards<9,'it swims tail first at '+t.toFixed(2)+' s')
      }
      was.copy(step);old.copy(koi.position)
      if(on&&i>(wait+.8)*60&&rider.u>.1&&rider.u<.85&&rider.u*length>5&&(1-rider.u)*length>5){
        const him=natural.curve.getPointAt(rider.u),way=natural.curve.getTangentAt(rider.u).multiplyScalar(reverse?-1:1)
        assert.ok(him.sub(koi.position).dot(way)<-1.5,'it is not ahead of him at '+t.toFixed(2)+' s')
      }
    }
  }
  // On a path drawn a moment ago it is there from the first frame.
  const fresh=stream(new T.Scene(),natural.curve,false),rider={u:0,reverse:false,length:fresh.length}
  let koi
  fresh.g.traverse(o=>{if(o.name==='Koi')koi=o.parent})
  for(let i=0;i<30;i++){
    rider.u+=16.3/fresh.length/60;fresh.update(i/60,1/60,rider)
    assert.ok(koi.position.distanceTo(natural.curve.getPointAt(rider.u))>2.5,'he swims through it')
  }
})

test('a creature greets a sketch and a second look without a snap',()=>{
  for(const kind of ['hare','mouse','moth','bell','ray'])for(const again of [false,true]){
    const entry=wildlife.find(e=>e.kind===kind),scene=new T.Scene(),updates=[],camera=new T.PerspectiveCamera(),why=kind+(again?', seen before':', new')
    const s=Object.assign(createPlayer(),{voyage:{marks:new Set(again?[entry.id]:[]),panel:null,still:false,stage:0,run:null}})
    creatures({scene,updates})
    s.p.copy(entry.p);s.p.z+=2.2
    const away=o=>Math.hypot(o.position.x-entry.p.x,o.position.z-entry.p.z)
    const joints=new Map(),turn=new T.Quaternion(),at=v(),q=new T.Quaternion()
    let pet,glad=0,rest=0
    for(let i=0;i<60*7;i++){
      if(i===240){s.voyage.panel={creature:entry};s.voyage.marks.add(entry.id)}
      updates.forEach(f=>f(i/60,camera,s))
      pet??=scene.children.filter(o=>o.name.startsWith('Field guide')).sort((a,b)=>away(a)-away(b))[0]
      pet.updateMatrixWorld(true)
      if(i<200)continue
      pet.getWorldQuaternion(q)
      if(i>200)assert.ok(turn.angleTo(q)<.35,`${why}: turned ${turn.angleTo(q).toFixed(2)} at ${(i/60-4).toFixed(2)} s`)
      turn.copy(q)
      let top=-99
      pet.traverse(o=>{top=Math.max(top,o.getWorldPosition(at).y)})
      if(joints.size)assert.ok(Math.abs(top-joints.get('top'))<.06,`${why}: its top moved ${(top-joints.get('top')).toFixed(2)} m at ${(i/60-4).toFixed(2)} s`)
      joints.set('top',top)
      if(i===239)rest=top
      if(i>240)glad=Math.max(glad,top-rest)
    }
    assert.ok(glad>.08,why+' is glad')
  }
})

test('a pier bell swings out when it is struck and dies away, it never jumps',()=>{
  const scene=new T.Scene(),ring=carillon({scene,put(){},glow(){}}),bells=scene.children,s={quest:{stage:'shoal',beat:-1}}
  const old=[0,0,0],reach=[0,0,0]
  for(let i=0;i<60*12;i++){
    const t=i/60,n=Math.floor((t-2)/.61)
    s.quest.stage=t>1?'music':'shoal'
    s.quest.beat=n>=0&&n<12?[0,2,1,0,2,-1][n%6]:-1
    ring(t,null,s)
    bells.forEach((bell,k)=>{
      const angle=bell.rotation.z
      if(i)assert.ok(Math.abs(angle-old[k])<.09,`bell ${k} moved ${(angle-old[k]).toFixed(2)} at ${t.toFixed(2)} s`)
      old[k]=angle;reach[k]=Math.max(reach[k],Math.abs(angle))
      if(t<2||t>11.5)assert.ok(Math.abs(angle)<.06)
    })
  }
  assert.ok(Math.min(...reach)>.25,'every bell rang')
})
