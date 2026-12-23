import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createPlayer,flat,v} from '../src/motion.js'
import {installVisits} from '../src/visits.js'
import {fieldPrompt} from '../src/voyage.js'
import {lunaStep} from '../src/luna.js'
import {idles,lunaFlight,scenes} from '../src/luna-flight.js'
import {createDirector} from '../src/director.js'
import {clock,doors,wildlife} from '../src/almanac.js'
import {chimes} from '../src/journey.js'
import {furniture,shops} from '../src/places.js'

const idle={move:v(),aim:v(0,0,1)}
// Nyx stands somewhere, the lens is behind him and Luna does as she likes.
function company(at,{walls=[],hz=60,turn=0,behave=true}={}){
  const s=createPlayer(()=>{}),flight=lunaFlight({walls}),camera=new T.PerspectiveCamera(56,1.6,.075,400);installVisits(s,()=>{})
  s.p.copy(at);s.ground=true;s.luna.quiet=99
  return {s,flight,frame(){
    if(behave)lunaStep(s,1/hz,idle,()=>{})
    camera.position.set(s.p.x-5.2*Math.sin(turn),s.p.y+2.5,s.p.z-5.2*Math.cos(turn))
    camera.lookAt(s.p.x,s.p.y+1.4,s.p.z);camera.updateMatrixWorld();flight.step(1/hz,s,camera,null)
  }}
}
const open=s=>{s.quest.stage='open';s.quest.docked=0;s.quest.finale=1;s.quest.roundTrip=s.quest.train=true}

test('a jump beside a tree or a shop leaves Luna in his company',()=>{
  const trunk={x:0,z:0,y:-1,h:9,r:.6},shop={x:0,z:0,y:-1,h:12,r:2.1,facade:{x:0,y:0,z:0,angle:0,scale:1}}
  for(const [name,solid,near] of [['tree',trunk,1.1],['shop',shop,2.9]])for(const hz of [30,60,144])for(const gap of [0,.7])for(let k=0;k<8;k++){
    const a=k*Math.PI/4,at=v(300+(near+gap)*Math.sin(a),0,300+(near+gap)*Math.cos(a))
    const walls=[{...solid,x:300,z:300,...solid.facade&&{facade:{...solid.facade,x:300,z:300}}}]
    const {s,flight,frame}=company(at,{walls,hz,turn:a+Math.PI+1.6*(k%2)}),off=v(),last=v()
    for(let i=0;i<2*hz;i++)frame()
    s.ground=false;s.vel.y=10.6;last.subVectors(flight.at,s.p)
    for(let i=0;i<1.5*hz;i++){
      if(!s.ground){s.vel.y-=33/hz;s.p.y+=s.vel.y/hz;if(s.p.y<=0){s.p.y=s.vel.y=0;s.ground=true}}
      frame();off.subVectors(flight.at,s.p)
      const where=`${name} ${(near+gap).toFixed(1)} m away, side ${k}, ${hz} Hz`
      assert.ok(off.length()<3.8,`${where}: she is ${off.length().toFixed(1)} m from him`)
      assert.ok(off.distanceTo(last)*hz<26,`${where}: she flies at ${(off.distanceTo(last)*hz).toFixed()} m/s`)
      last.copy(off)
    }
  }
})

test('a jump in a room keeps Luna in the room',()=>{
  for(const hz of [30,60])for(let k=0;k<48;k++){
    const a=k*2.4,at=v(4.9*Math.sin(a),0,4.9*Math.cos(a)),{s,flight,frame}=company(at,{hz,turn:1.7*k}),off=v(),last=v()
    // He cannot stand on a bench.
    if(['left','right','back','host','guest'].some(name=>flat(furniture[name],at)<1.5))continue
    s.room=shops[k%shops.length]
    for(let i=0;i<2*hz;i++)frame()
    s.ground=false;s.vel.y=7;last.subVectors(flight.at,s.p)
    for(let i=0;i<1.5*hz;i++){
      if(!s.ground){s.vel.y-=34/hz;s.p.y+=s.vel.y/hz;if(s.p.y<=0){s.p.y=s.vel.y=0;s.ground=true}}
      frame();off.subVectors(flight.at,s.p)
      const {x,z}=flight.at,where=`spot ${k}, ${hz} Hz`
      assert.ok(Math.max(Math.abs(x),Math.abs(z))<6.04,`${where}: through the wall at ${x.toFixed(1)},${z.toFixed(1)}`)
      assert.ok(off.distanceTo(last)*hz<26,`${where}: she flies at ${(off.distanceTo(last)*hz).toFixed()} m/s`)
      last.copy(off)
    }
  }
})

test('whatever she begins when a line of hers is over, she also finishes',()=>{
  let after=0
  for(let evening=0;evening<4;evening++){
    const {s,flight,frame}=company(v(300,0,300),{behave:false})
    let act='home',from=0,spoke=-9
    for(let i=0;i<60*150;i++){
      const t=i/60,line=t%31;s.luna.voice=line>11+2*evening&&line<16+2*evening?1:0
      if(s.luna.voice)spoke=t
      const before=flight.act;frame()
      if(flight.act===act&&flight.act===before)continue
      if(idles[act]&&!s.luna.voice){
        assert.ok(Math.abs(t-from-idles[act])<.1,`${act} ran for ${(t-from).toFixed(1)} s of ${idles[act]}`)
      }
      act=flight.act;from=t
      if(idles[act]&&t-spoke<.1)after++
    }
  }
  assert.ok(after>5,'nothing began right after a line')
})

test('she makes no scene beside a clock, a hidden door or a creature that waits for an answer',()=>{
  const spots=[[clock.p??clock,s=>{s.voyage.stage=2}],[doors[0].p],...wildlife.slice(0,2).map(w=>[w.p])]
  const acts=(at,set,asked)=>{
    const {s,flight,frame}=company(at),seen=new Set()
    open(s);s.restore(at.x,at.z,0);set?.(s);s.luna.quiet=99
    assert.equal(!!fieldPrompt(s),asked)
    for(let i=0;i<60*60;i++){frame();seen.add(flight.act);if(s.luna.idle>8)s.luna.idle=0}
    return [...seen]
  }
  assert.ok(acts(v(12,0,14),null,false).some(x=>scenes.includes(x)),'she has nothing to do at all')
  for(const [at,set] of spots){
    const seen=acts(at,set,true)
    assert.ok(seen.length>2&&!seen.some(x=>scenes.includes(x)),seen.join())
  }
})

test('she stays awake and attentive while he thinks about a berth, a tune or a clock',()=>{
  for(const [name,set] of Object.entries({
    berth:s=>{s.quest.stage='choose'},bells:s=>{s.quest.stage='music';s.p.copy(chimes)},
    clock:s=>{open(s);s.voyage.panel={kind:'gears',hands:[1,2,3],index:0,time:0}}
  })){
    const {s,flight,frame}=company(v(300,0,300));set(s)
    for(let i=0;i<60*40;i++){
      frame()
      assert.ok(!s.luna.nap&&flight.mood.sleep<.01&&flight.mood.drowsy<.01,name+': asleep after '+(i/60).toFixed()+' s')
      assert.ok(!idles[flight.act],name+': '+flight.act)
    }
    // Afterwards she may rest again.
    s.quest.stage='open';s.voyage.panel=null
    for(let i=0;i<60*20;i++)frame()
    assert.ok(s.luna.nap)
  }
})

test('Nyx walks where the picture points, even when no new key told the camera that he goes',()=>{
  // Beside the Pearlveil arch the view turns along the wall as he rests. Two
  // opposite keys hold him there, and he sets off as one of them is let go.
  const obstacles=[{x:5,z:-142,y:4.56,r:2.75,h:5.77},{x:10.43,z:-142.76,y:4.83,r:.62,h:7.33},{x:8.37,z:-146.32,y:4.8,r:.62,h:7.33},{x:9.65,z:-139.1,y:4.58,r:.62,h:7.33}]
  const player=createPlayer(()=>{}),camera=new T.PerspectiveCamera(56,16/9,.075,418);installVisits(player,()=>{});player.restore(8,-144,2.2)
  let t=0
  const shot=createDirector({camera,player,view:{steady:false},obstacles,clock:()=>t}),look=v(),before=v()
  shot.cut(2.2,.245);shot.settle(5.37);shot.skip()
  const frame=()=>{t+=1/60;shot.blend(1);shot.update(1/60,player);camera.getWorldDirection(look)}
  for(let i=0;i<180;i++)frame()
  assert.ok(Math.abs(shot.shown-shot.orbit.yaw)>.3,'the view has turned along the wall')
  for(let i=0;i<30;i++){
    before.copy(look)
    const a=shot.orbit.yaw;player.vel.set(Math.sin(a),0,Math.cos(a)).multiplyScalar(Math.min(7.8,i+1));player.p.addScaledVector(player.vel,1/60)
    frame()
    if(i<9)assert.ok(look.angleTo(before)<.01,'and the picture does not jump')
    if(i)assert.ok(Math.abs(shot.shown-shot.orbit.yaw)<.01,'off by '+(shot.shown-shot.orbit.yaw).toFixed(2))
  }
})
