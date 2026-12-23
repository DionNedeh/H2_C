import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createNyx} from '../src/nyx.js'
import {acts,director,idleActs} from '../src/acting.js'
import {blankPose,posture} from '../src/poses.js'
import {strideController} from '../src/stride.js'
import {createPlayer,v,forward} from '../src/motion.js'
import {installVisits} from '../src/visits.js'

// Pose the real rig without a renderer. Only the texture painters are
// stubbed, and every number below is read from the joints themselves.
const paint=new Proxy({}, {get:(target,key)=>target[key]??(()=>paint)})
globalThis.document={createElement:()=>({getContext:()=>paint})}
const nyx=createNyx(new T.Scene()),find=n=>nyx.root.getObjectByName(n)
function player(){
  const s=createPlayer(),visits=installVisits(s)
  s.luna.look=v(1.13,1.7,-.2)
  return {s,visits}
}
// He takes a while to build, so every scene shares one Nyx. Walking through a
// door settles him, and nothing of the last scene may come along.
function actor(){
  const elsewhere=player().s,{s,visits}=player()
  elsewhere.room={};nyx.animate(1/60,0,elsewhere)
  const joints={hips:find('Nyx pelvis'),chest:nyx.chest,head:find('Nyx head')},limbs={}
  for(const side of ['right','left']){
    const wrist=find(`Nyx ${side} wrist`),paw=find(`Nyx ${side} paw`)
    Object.assign(joints,{[side+' arm']:wrist.parent.parent,[side+' elbow']:wrist.parent,[side+' wrist']:wrist})
    Object.assign(limbs,{[side+' leg']:paw.parent.parent,[side+' shin']:paw.parent,[side+' paw']:paw})
  }
  const all={...joints,...limbs}
  return {nyx,s,visits,joints:all,trunk:Object.keys(joints),
    animate(dt,t){
      const m=nyx.animate(dt,t,s)
      nyx.root.updateMatrixWorld(true)
      return m
    },
    pose:()=>Object.fromEntries(Object.entries(all).map(([n,o])=>[n,o.quaternion.clone()])),
    at:(name,x=0,y=0,z=0)=>all[name].localToWorld(v(x,y,z)).sub(s.p),
    // The lowest of the toes and the heel, measured from the floor.
    sole:side=>Math.min(...[.185,-.075].map(z=>all[side+' paw'].localToWorld(v(0,-.078,z)).y))-s.p.y}
}
const turned=(a,b)=>2*Math.acos(Math.min(1,Math.abs(a.dot(b))))
const between=(a,b,names)=>Math.max(...names.map(n=>turned(a[n],b[n])))
// Level ground in an empty room, at a steady pace.
function steady({s},speed,sprint=0){
  s.room={};s.p.set(0,0,0);s.yaw=0;s.ground=true;s.sprint=sprint
  return dt=>{s.p.z+=speed*dt}
}

test('a sprint leaves the ground between strides, a walk never does, and neither digs in',()=>{
  const measure=(speed,sprint)=>{
    const a=actor(),move=steady(a,speed,sprint),dt=1/120,height=[]
    let air=0,low=1,n=0,swing=0
    for(let i=0;i<360;i++){
      move(dt)
      a.animate(dt,i*dt)
      if(i<120)continue
      const right=a.sole('right'),left=a.sole('left')
      n++;air+=Math.min(right,left)>.02;low=Math.min(low,right,left)
      height.push(a.at('hips',0,.6,0).y);swing=Math.max(swing,a.at('right paw').z-a.at('left paw').z)
    }
    return {air:air/n,low,bob:Math.max(...height)-Math.min(...height),lean:a.at('head').z-a.at('hips',0,.6,0).z,swing}
  }
  const walk=measure(3.25,0),jog=measure(7.8,0),dash=measure(12.5,1)
  assert.equal(walk.air,0)
  assert.ok(jog.air>.15&&dash.air>jog.air+.1,`${jog.air} ${dash.air}`)
  for(const gait of [walk,jog,dash])assert.ok(gait.low>-.02,'sole at '+gait.low)
  // Lower, longer and further forward with speed, with a real rebound.
  assert.ok(dash.bob>.09&&jog.bob>walk.bob,`${walk.bob} ${jog.bob} ${dash.bob}`)
  assert.ok(dash.swing>jog.swing&&jog.swing>walk.swing*.95)
  assert.ok(dash.lean>jog.lean+.12&&jog.lean>walk.lean+.1)
})

test('the hips sink into a push-off and rise from it without a jolt',()=>{
  // A paw left behind by the first stride used to hold them down until it let
  // go, and they sprang back six centimetres in a single frame.
  for(const [speed,sprint] of [[3.25,0],[7.8,0],[12.5,1]]){
    const a=actor(),{s}=a,dt=1/144
    s.room={};s.p.set(0,0,0);s.yaw=0;s.ground=true
    let pace=0,last=0,up=0,down=0
    for(let i=0;i<288;i++){
      const t=i*dt-.5,go=t>0
      pace=T.MathUtils.damp(pace,go?speed:0,12,dt)
      s.sprint=go?sprint*Math.min(1,4*t):0;s.p.z+=pace*dt
      a.animate(dt,i*dt)
      const y=a.at('hips',0,.6,0).y
      if(go){up=Math.max(up,y-last);down=Math.max(down,last-y)}
      last=y
    }
    assert.ok(up<.021&&down<.033,`${speed} m/s: up ${up.toFixed(4)}, down ${down.toFixed(4)}`)
  }
})

const ahead=v(0,0,-1),inside=(t,a,b)=>t>=a&&t<b
const talk=(s,t,from,to)=>{
  const l=s.luna;l.look=v(s.p.x+1.2,s.p.y+1.7,s.p.z+.3)
  if(inside(t,from,to)){
    const u=(t-from)%2.4
    Object.assign(l,{chat:{index:0,lines:['',''],spot:{p:s.p}},speaker:(t-from)%4.8<2.4?'Luna':'Nyx',age:u,voice:2.4-u})
  }else Object.assign(l,{chat:null,voice:0})
}
// Seconds, and the keys held at each step of the physics.
const moments={
  'start and stop':[3.4,(s,t)=>({move:inside(t,.4,1.5)||inside(t,1.75,2.1)?ahead:v(),sprint:true})],
  'walk and stop':[3,(s,t)=>({move:inside(t,.3,1.6)?ahead:v(),slow:true})],
  'sharp turns':[3.4,(s,t)=>({move:t<.3?v():t<1.1?ahead:t<1.9?v(0,0,1):t<2.5?v(1,0,0):t<3?v(-.7,0,.7):v()})],
  'weaving at speed':[3.5,(s,t)=>({move:forward(Math.PI+1.2*Math.sin(3*t)),sprint:t>1.5})],
  'jumping on the run':[3.4,(s,t,i)=>({move:t<2.5?ahead:v(),jump:i===96||i===230,up:t<1.2})],
  'double jumps':[4.6,(s,t,i)=>({move:t<2.8?ahead:v(),jump:[110,150,320,336].includes(i),up:t<1.4,sprint:t>1.6})],
  'hops on the spot':[3.4,(s,t,i)=>({jump:[60,200,240].includes(i)})],
  gliding:[4.6,(s,t,i)=>{
    s.luna.memories.add(0)
    return {move:t<3.8?forward(Math.PI+.8*Math.sin(2*t)):v(),jump:i===60,up:inside(t,.5,3)}
  }],
  riding:[4.4,(s,t,i)=>{
    s.unlocked=true;if(i<2)s.restore(-.5,-4.2,0)
    return {catch:i===90}
  }],
  aiming:[3.4,(s,t,i)=>{
    s.unlocked=true
    return {hold:inside(t,.6,2),catch:i===72,cast:i===72,cancel:i===240,bend:Math.sin(3*t)}
  }],
  talking:[7,(s,t)=>{talk(s,t,.4,5.9);return {}}],
  cheering:[6.6,(s,t,i)=>{
    const l=s.luna
    if(i===40)l.cheer=.56;if(i===150)l.cheer=.82;if(i===290)l.cheer=1.25;if(i===470)l.cheer=2.2
    return {move:inside(t,3,3.2)||inside(t,5.6,6)?ahead:v()}
  }],
  'dropping an idle act to run':[11,(s,t)=>({move:t>5&&t%2.1>1.7?ahead:v()})]
}
test('no joint ever jumps, whatever he goes from and to',()=>{
  for(const [name,[seconds,keys]] of Object.entries(moments)){
    const a=actor(),dt=1/120
    let last,seen=0,jolt={}
    for(let i=0;i<seconds*120;i++){
      a.visits.step(dt,{move:v(),aim:v(0,0,-1),bend:0,...keys(a.s,i*dt,i)})
      const m=a.animate(dt,i*dt),pose=a.pose()
      if(last&&!m.reset)for(const n in pose){
        const step=turned(last[n],pose[n]),limb=!a.trunk.includes(n)
        // A leg at full sprint turns quickest. The trunk and arms never
        // need to, and neither may change speed all at once.
        assert.ok(step<(limb?.65:.3),`${name}: ${n} turned ${step.toFixed(3)} at ${(i*dt).toFixed(3)}`)
        if(jolt[n]!==undefined)assert.ok(Math.abs(step-jolt[n])<(limb?.55:.09),`${name}: ${n} jolted ${(step-jolt[n]).toFixed(3)} at ${(i*dt).toFixed(3)}`)
        jolt[n]=step
      }
      if(m.reset)jolt={}
      last=pose;seen++
      assert.ok(a.nyx.root.position.equals(a.s.p))
    }
    assert.ok(seen>300)
  }
})

test('every idle act is seen, keeps its paws honest and gives the body back',()=>{
  assert.ok(idleActs.length>=9)
  for(const name of [...idleActs,'yawn']){
    const a=actor(),dt=1/60,trunk=a.trunk;steady(a,0)
    let before,moved=0,i=0
    // Hold the clock, so the breath and the small drift of a standing body
    // stay where they are and only the act can move him.
    const step=()=>{a.animate(dt,2);i++}
    while(i<30)step()
    before=a.pose()
    a.nyx.stage.play(name)
    const paws=['right','left'].map(n=>a.at(n+' paw'))
    for(const end=i+(acts[name].length+1.1)*60;i<end;){
      step()
      const now=a.pose()
      moved=Math.max(moved,between(before,now,trunk))
      for(const side of ['right','left'])assert.ok(a.sole(side)>-.02,`${name}: ${side} sole at ${a.sole(side)}`)
    }
    assert.ok(moved>.18,`${name} only moves ${moved}`)
    const after=a.pose()
    assert.ok(between(before,after,trunk)<.03,`${name} leaves ${between(before,after,trunk)}`)
    for(const [j,n] of ['right','left'].entries())assert.ok(paws[j].distanceTo(a.at(n+' paw'))<.005,name)
  }
})

test('an act is dropped the moment he has something to do',()=>{
  const busy={
    run:s=>{s.vel.z=3;s.p.z+=.05},
    talk:s=>talk(s,.1,0,9),
    aim:s=>{s.aim={curve:{points:[0,1,2,3,4,5].map(z=>v(0,1,z))}}},
    menu:s=>{s.visits.dialog={kind:'choice'}}
  }
  for(const [name,turn] of Object.entries(busy)){
    // The twin was never acting. A second later nobody can tell them apart.
    const dt=1/60,poses=[]
    let a
    for(const j of [0,1]){
      a=actor();steady(a,0)
      for(let i=0;i<150;i++){
        if(i===30&&!j)a.nyx.stage.play('stretch')
        if(i>=90)turn(a.s)
        a.animate(dt,i*dt)
        if(i===89&&!j)assert.equal(a.nyx.stage.out.act,'stretch')
        if(i===90)assert.equal(a.nyx.stage.out.act,'',name)
      }
      poses.push(a.pose())
    }
    const off=between(...poses,a.trunk)
    assert.ok(off<.05,`${name}: ${off} still left of the act`)
  }
})

test('acts wait for a few quiet seconds, come shuffled and never repeat themselves',()=>{
  const play=director(blankPose()),still={reset:false,rest:true,steady:true,talking:false,hearing:false,age:0,cheer:0}
  const seen=[],when=[]
  let last=''
  for(let i=0;i<60*600;i++){
    const {act}=play.step(1/60,still)
    if(act&&act!==last){seen.push(act);when.push(i/60)}
    last=act
  }
  assert.ok(when[0]>4)
  assert.ok(seen.every((n,i)=>n!==seen[i-1]))
  const played=seen.filter(n=>n!=='yawn')
  // Each deck is dealt to the end before the next one is shuffled.
  for(let i=0;i+idleActs.length<=played.length;i+=idleActs.length){
    assert.equal(new Set(played.slice(i,i+idleActs.length)).size,idleActs.length)
  }
  assert.ok(played.length>idleActs.length*3)
  assert.ok(when[seen.indexOf('yawn')]>38)
  assert.notDeepEqual(played.slice(0,idleActs.length),played.slice(idleActs.length,2*idleActs.length))
})

test('he throws his weight back to stop, tips over his feet and comes to rest',()=>{
  const a=actor(),dt=1/120
  let back=0,over=0,brace=0,rest
  for(let i=0;i<420;i++){
    const time=i*dt
    a.visits.step(dt,{move:time<1.6?ahead:v(),sprint:true,aim:ahead,bend:0})
    a.animate(dt,time)
    // How far the head is ahead of the hips, in his own direction.
    const lean=a.at('head').sub(a.at('hips',0,.6,0)).dot(forward(a.s.yaw))
    if(time>1.6&&time<2){back=Math.min(back,lean);brace=Math.max(brace,...['right paw','left paw'].map(n=>a.at(n).dot(forward(a.s.yaw))))}
    if(time>2)over=Math.max(over,lean)
    rest=lean
  }
  assert.ok(back<-.12&&brace>.22,`${back} ${brace}`)
  assert.ok(over>rest+.05,`${over} ${rest}`)
})

test('landings answer the height of the fall and only a big one brings a paw to the ground',()=>{
  const land=(height,speed=0)=>{
    const a=actor(),{s}=a,dt=1/120;steady(a,0);s.room=null;s.quest.trip=null
    s.p.set(0,0,0);s.ground=true
    let palm=9,dip=9,i=0
    const floor=s.p.y
    for(;i<30;i++)a.animate(dt,i*dt)
    s.ground=false;s.p.y=floor+height;s.vel.set(0,0,speed)
    for(let k=0;k<200;k++,i++){
      if(!s.ground){
        s.vel.y-=33*dt;s.p.y+=s.vel.y*dt
        if(s.p.y<=floor){s.p.y=floor;s.ground=true;s.impact=Math.min(1,Math.max(.2,-s.vel.y/16));s.vel.y=0}
      }else s.impact*=Math.exp(-10*dt)
      s.p.z+=speed*dt
      a.animate(dt,i*dt)
      if(!s.ground)continue
      palm=Math.min(palm,...['right wrist','left wrist'].map(n=>a.at(n,0,-.09,0).y));dip=Math.min(dip,a.at('hips',0,.6,0).y)
    }
    return {palm,dip}
  }
  const light=land(.5),deep=land(7),running=land(7,7.8)
  assert.ok(light.palm>.45&&light.dip>.46,`${light.palm} ${light.dip}`)
  assert.ok(deep.palm<.16&&deep.dip<light.dip-.1,`${deep.palm} ${deep.dip}`)
  assert.ok(running.palm>.3,'he runs a landing out')
})

test('a cheer lifts a fist, and a bigger one lifts him off both paws',()=>{
  const cheer=size=>{
    const a=actor(),dt=1/120;steady(a,0)
    let lift=0,fist=0
    for(let i=0;i<360;i++){
      if(i===60)a.s.luna.cheer=size
      a.s.luna.cheer=Math.max(0,a.s.luna.cheer-dt)
      a.animate(dt,i*dt)
      lift=Math.max(lift,Math.min(...['right','left'].map(n=>a.sole(n))))
      fist=Math.max(fist,a.at('right wrist').y)
    }
    assert.ok(Math.min(a.sole('right'),a.sole('left'))>-.01&&Math.max(a.sole('right'),a.sole('left'))<.02)
    return {lift,fist}
  }
  const pump=cheer(.82),hop=cheer(1.25),jubilee=cheer(2.2)
  assert.ok(pump.lift<.01&&pump.fist>1.1,JSON.stringify(pump))
  for(const joy of [hop,jubilee])assert.ok(joy.lift>.07&&joy.fist>1.5,JSON.stringify(joy))
})

test('his face, ears and tail are told what the body is doing',()=>{
  const state=createPlayer(),quiet={pose:0,working:0,attend:0,reply:0,hearing:0,syllable:0,stance:0,shift:0,calm:1,wait:0,tool:0,bend:0}
  state.room={};state.ground=true
  const read=(change,seconds=1)=>{
    const goal=blankPose(),sample=strideController();let m
    for(let i=0;i<seconds*60;i++){change(state,i/60);m=sample(1/60,state)}
    posture(goal,m,1,{...quiet,calm:1-m.run})
    return goal.cue
  }
  const move=speed=>(s)=>{s.p.z+=speed/60;s.vel.z=speed}
  assert.ok(Object.values(read(()=>{})).every(x=>Math.abs(x)<1e-6))
  assert.ok(read(move(12.5)).effort>.6&&read(move(3.2)).effort<.1)
  assert.ok(read((s,t)=>{move(t<.8?12.5:0)(s)},.95).wince>.2)
  const corner=read((s,t)=>{s.p.z+=.13;s.yaw+=.05})
  assert.ok(corner.gazeX>.05,'he looks to his left through a left-hand bend')
})

test('the same minute looks the same at 30, 60 and 144 frames a second',()=>{
  // One finely stepped run, then played back at every rate. The keys change
  // straight after a frame that all three share.
  const fine=720,seconds=8,source=actor(),track=[]
  for(let i=0;i<=seconds*fine;i++){
    const time=i/fine,{s,visits}=source
    visits.step(1/fine,{aim:ahead,bend:0,up:time<2.8,sprint:time>1&&time<=4.75,
      move:time<=.5||time>4.75?v():forward(Math.PI+(time>1.8&&time<2.4?.9*(time-1.8):time>=2.4?.54:0)),
      jump:i===2.5*fine+1||i===3*fine+1})
    track.push({p:s.p.clone(),vel:s.vel.clone(),yaw:s.yaw,bank:s.bank,ground:s.ground,impact:s.impact,sprint:s.sprint,airJumped:s.airJumped})
  }
  const film=hz=>{
    const a=actor(),{s}=a,frames=[]
    for(let i=0;i<=seconds*hz;i++){
      const {p,vel,...rest}=track[Math.round(i*fine/hz)]
      s.p.copy(p);s.vel.copy(vel);Object.assign(s,rest)
      const m=a.animate(1/hz,i/hz)
      if(i%(hz/6)===0)frames.push({pose:a.pose(),phase:m.phase,at:a.trunk.concat('right paw','left paw').map(n=>a.at(n))})
    }
    return frames
  }
  const fast=film(144)
  for(const [hz,angle,far] of [[60,.3,.12],[30,.36,.15]]){
    let worst=0,off=0,sum=0,n=0
    for(const [i,f] of film(hz).entries()){
      const g=fast[i],d=between(f.pose,g.pose,source.trunk);worst=Math.max(worst,d);sum+=d;n++
      for(const [j,p] of f.at.entries())off=Math.max(off,p.distanceTo(g.at[j]))
    }
    assert.ok(worst<angle&&off<far&&sum/n<.09,`${hz}: ${worst} rad, ${off} m, mean ${sum/n}`)
  }
})
