import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createPlayer,v,natural} from '../src/motion.js'
import {installVisits} from '../src/visits.js'
import {newJournal} from '../src/progress.js'
import {sceneBlend} from '../src/blend.js'
import {guideways} from '../src/railway.js'
import {seatPassenger} from '../src/express.js'
import {roofHeight} from '../src/crossing.js'

const loop=guideways[0]
// The same frame loop as the game, without a screen.
function screen(rate,setup){
  const s=createPlayer(),visits=installVisits(s),pose=Object.create(s),previous=v()
  s.journal=newJournal();pose.p=v()
  setup(s)
  const between=sceneBlend(s,pose);let debt=0
  return {s,pose,view:between.view,frame(){
    debt+=1/rate
    while(debt>=1/120){previous.copy(s.p);between.hold();visits.step(1/120,{move:v()});debt-=1/120}
    const f=previous.distanceToSquared(s.p)>4?1:debt*120
    pose.p.lerpVectors(previous,s.p,f)
    between.blend(f)
    return f
  }}
}
const even=(steps,speed,rate,name)=>{
  for(const d of steps)assert.ok(Math.abs(d*rate/speed-1)<.03,name+' at '+rate+' Hz: '+d*rate+' of '+speed)
}

for(const rate of [60,75,100,144,165,240])test('the train, inn and koi move evenly at '+rate+' Hz',()=>{
  // The empty train, straight through the point where its loop starts again.
  let game=screen(rate,s=>{s.quest.train=true;s.quest.engine=.985})
  for(let i=0;i<4*rate;i++)game.frame()
  let last=game.view.quest.engine,wrapped=0;const metres=[]
  for(let i=0;i<4*rate;i++){
    game.frame()
    const {engine}=game.view.quest
    assert.ok(engine>=0&&engine<1)
    wrapped+=engine<last
    metres.push((engine-last+(engine<last?1:0))*loop.length);last=engine
  }
  assert.ok(wrapped<=1)
  const speed=metres.reduce((a,b)=>a+b)*rate/metres.length
  assert.ok(speed>4)
  even(metres,speed,rate,'train')

  // The inn on its way to the first landing.
  game=screen(rate,s=>{s.quest.stage='arrival'})
  for(let i=0;i<rate;i++)game.frame()
  const steps=[],strides=[],was=v();let count=game.view.quest.steps
  was.copy(game.view.quest.inn)
  for(let i=0;i<rate;i++){
    game.frame()
    const {inn,steps:n}=game.view.quest
    steps.push(Math.hypot(inn.x-was.x,inn.z-was.z));was.copy(inn)
    strides.push(n-count);count=n
  }
  even(steps,3.56,rate,'inn');even(strides,3.56,rate,'stride')

  // A koi under way. Only its place on the trail is its own.
  game=screen(rate,s=>s.p.copy(natural.curve.getPoint(0)))
  const ride={line:natural,reverse:false,u:.2},places=[]
  game.s.ride=ride
  const between=sceneBlend(game.s,game.pose);let debt=0,u=0
  for(let i=0;i<rate;i++){
    debt+=1/rate
    while(debt>=1/120){between.hold();ride.u+=.004/1.2;debt-=1/120}
    between.blend(debt*120)
    const at=between.view.ride.u
    if(i>2)places.push(at-u)
    u=at
  }
  even(places,.4,rate,'koi')
  assert.equal(between.view.ride.line,natural)
  assert.equal(game.s.ride,ride)
})

test('a passenger stays put on the carriage between the steps',()=>{
  const line=guideways.find(g=>g!==loop)
  for(const rate of [75,144,165]){
    const s=createPlayer(),up=v(),seat=v(),spots=[]
    s.quest.trip={phase:'cruise',line,metres:20,time:0}
    const between=sceneBlend(s,Object.create(s)),spot=v(),from=v(),to=v();let debt=0,before,slip=0
    const stand=p=>{line.at(s.quest.trip.metres,p).y+=roofHeight}
    stand(to)
    for(let i=0;i<rate;i++){
      debt+=1/rate
      while(debt>=1/120){between.hold();stand(from);s.quest.trip.metres+=13.6/120;stand(to);debt-=1/120}
      between.blend(debt*120)
      const {trip}=between.view.quest
      assert.equal(trip.phase,'cruise');assert.equal(trip.line,line)
      // Nyx is blended between two steps, and leans with the carriage there.
      seatPassenger(seat.lerpVectors(from,to,debt*120),up,trip.line,trip.metres)
      if(i>2){
        spots.push(trip.metres-before)
        // Both feet stay within millimetres of one spot on this roof.
        line.at(trip.metres,spot).y+=roofHeight
        seatPassenger(spot,up,trip.line,trip.metres)
        slip=Math.max(slip,spot.distanceTo(seat))
      }
      before=trip.metres
    }
    even(spots,13.6,rate,'crossing')
    assert.ok(slip<.004,'slipped '+slip)
    // The simulation never sees the blended numbers.
    assert.notEqual(between.view.quest.trip,s.quest.trip)
    s.quest.trip=null;between.hold();between.blend(.4)
    assert.equal(between.view.quest.trip,null)
  }
})

test('rescues, new rides and moved inns are never blended across',()=>{
  const s=createPlayer(),pose=Object.create(s),between=sceneBlend(s,pose),{view}=between
  s.quest.engine=.4;s.quest.inn.set(5,0,5)
  between.hold()
  s.quest.engine=.03;s.quest.inn.set(-20,0,-30);s.quest.steps+=9
  s.ride={line:natural,u:1,reverse:true};s.quest.trip={phase:'approach',time:-2}
  between.blend(.5)
  assert.equal(view.quest.engine,.03)
  assert.deepEqual(view.quest.inn.toArray(),[-20,0,-30])
  assert.equal(view.quest.steps,s.quest.steps)
  assert.equal(view.ride.u,1)
  // A trip around the loop has no distance of its own.
  assert.equal(view.quest.trip.metres,undefined)
  s.ride=null;s.quest.trip=null
  between.blend(1)
  assert.equal(view.ride,null);assert.equal(view.quest.trip,null)
  // The live objects carry nothing over.
  assert.deepEqual(s.quest.inn.toArray(),[-20,0,-30])
})

test('koi rides and train leaps throw the same sparks on every screen',async t=>{
  const old=Object.getOwnPropertyDescriptor(globalThis,'document')
  const brush=new Proxy({},{get:(o,k)=>o[k]??(()=>brush)})
  globalThis.document={createElement:()=>({getContext:()=>brush})}
  t.after(()=>{
    if(old)Object.defineProperty(globalThis,'document',old)
    else delete globalThis.document
  })
  const {magic}=await import('../src/magic.js'),{rates}=await import('../src/footwork.js')
  // Count every spark that is born in eight seconds, and how many are in the
  // air on average. A ride adds the wind that rushes past to its own sparks.
  const thrown=(rate,change)=>{
    const scene=new T.Group(),fx=magic(scene),s=createPlayer()
    s.journal=newJournal();change(s)
    let sum=0,before=0
    for(let i=0;i<9*rate;i++){
      fx.update(i/rate,1/rate,s)
      if(i===rate-1)before=fx.sparks.born
      if(i>=rate)sum+=fx.sparks.mesh.geometry.instanceCount
    }
    return [(fx.sparks.born-before)/8,sum/(8*rate)]
  }
  const ride=s=>{s.ride={line:natural,u:.4,length:20}},leap=s=>{s.transfer=1}
  for(const [change,persecond] of [[ride,rates.ride+rates.rush],[leap,rates.leap]]){
    const [,usual]=thrown(60,change)
    for(const rate of [30,60,75,144,240]){
      const [born,alive]=thrown(rate,change)
      assert.ok(Math.abs(born-persecond)<=.25,rate+' Hz: '+born+' of '+persecond)
      assert.ok(Math.abs(alive/usual-1)<.1,rate+' Hz: '+alive+' in the air, '+usual+' at 60 Hz')
    }
  }
  assert.equal(rates.ride,160);assert.equal(rates.leap,148)
})
