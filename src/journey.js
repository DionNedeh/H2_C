import {intercity,roofHeight} from './crossing.js'
import {MathUtils,Vector3} from 'three'
import {here,rail,carriageGap} from './land.js'

export const pip=here(1.23,3.6),chimes=here(2,-31.7),landing=here(-13,-32)
export const berths=[
  {p:here(-26,-44),name:'Bellwater',effect:'The night market is open. Follow the lanterns!'},
  {p:here(-36,-10),name:'Poppy Cove',effect:'The inn has opened in Poppy Cove. Watch the moths take flight!'}
]
export const phrases=[[0,2,1],[0,2,1,0,2]]
export const notes=['[A]','[S]','[D]']
export const conductor=here(13,-60),nursery=here(24,-14)
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const toward=(a,b,d)=>a.lerp(b,Math.min(1,d/Math.max(.0001,dist(a,b))))

// A trail is measured by distance so a pause, a sprint and a koi leap can
// all be echoed at the followers' own speeds.
export class Trail{
  constructor(){this.reset()}
  reset(){this.keys=[];this.length=0}
  add(p,force=false){
    const last=this.keys.at(-1)
    const delta=last?p.distanceTo(last.p):0
    if(last&&delta<(force?.001:.28))return
    this.length+=delta
    this.keys.push({p:p.clone(),s:this.length})
    if(this.keys.length>1600)this.keys.shift()
  }
  at(d,out=new Vector3()){
    const path=this.keys
    if(!path.length)return out.set(0,0,0)
    let i=0,j=path.length-1
    if(path[0].s>=d)return out.copy(path[0].p)
    if(d>=this.length)return out.copy(path[j].p)
    while(j-i>1){
      const m=(i+j)>>1
      if(path[m].s>d)j=m
      else i=m
    }
    return out.lerpVectors(path[i].p,path[j].p,(d-path[i].s)/(path[j].s-path[i].s))
  }
}

// At the belfry the first passenger car stops over the same mooring at
// both ends of the loop. The step on the promenade sits clear of the track.
const step=here(11.8,-58.65),roof=rail.getPointAt(0)
roof.y+=roofHeight
const heading=rail.getTangentAt(0).setY(0).normalize()
const cruiseSpeed=.053,ramp=1.28,loopTime=1/cruiseSpeed+ramp
const prepare=.16,flight=1.27,transferTime=prepare+flight+.17
const {smoothstep,smootherstep,lerp}=MathUtils
const shortest=a=>Math.atan2(Math.sin(a),Math.cos(a))
// Integral of smoothstep velocity. Acceleration and braking each cover
// exactly half a ramp at cruise speed, so the carriage returns to its mark.
function distanceAt(t){
  if(t<ramp){
    const x=t/ramp
    return cruiseSpeed*ramp*x*x*x*(1-x*.5)
  }
  if(t>loopTime-ramp)return 1-distanceAt(loopTime-t)
  return cruiseSpeed*(t-ramp*.5)
}
function face(s,x,z,dt){
  s.yaw+=shortest(Math.atan2(x,z)-s.yaw)*(1-Math.exp(-9*dt))
}
// Walk around Cato and the rail support to line up the leap, even if Nyx
// approached from the far side. The train brakes to a complete stop.
const pivot=here(13,-60.6)
const bearing=p=>Math.atan2(p.x-pivot.x,p.z-pivot.z)
function callTrain(p,engine){
  const angle=bearing(p),delta=shortest(bearing(step)-angle)
  const r=dist(p,pivot),end=dist(step,pivot)
  const walk=.4+.214*Math.hypot(r-end,delta*(r+end)*.5)
  const gap=(carriageGap-engine+1)%1
  const wait=Math.max(walk+.12,gap/.172+.64)
  return {phase:'approach',time:-wait,wait,gap,angle,delta,r,end,walk}
}

export function journey(signal){
  const school=new Trail(),road=new Trail()
  const inn=here(-29,-24)
  const q={stage:'intro',school,road,inn,direction:1.86,steps:0,walking:false,berth:0,
    round:0,progress:0,beat:-1,playing:false,callTime:0,travel:0,finale:0,docked:null,roundTrip:false,train:false,nursery:false,engine:carriageGap,trip:null}
  let departure=0
  const near=(p,goal,r=3)=>dist(p,goal)<r&&Math.abs(p.y-goal.y)<3
  function goal(){
    switch(q.stage){
      case 'intro':return {p:pip,label:'Pip · lamplighter'}
      case 'shoal':case 'music':return {p:chimes,label:'Tideglass bells'}
      case 'arrival':case 'choose':return {p:inn,label:'The Wandering Inn'}
      case 'lead':return {p:berths[q.berth].p,label:berths[q.berth].name+' · mooring'}
      case 'open':return {p:conductor,label:'Cato · sky train'}
      default:return {p:inn,label:'The Wandering Inn'}
    }
  }
  function prompt(s){
    const p=s.p
    if(!s.ground||s.aim||s.ride||q.trip)return ''
    if(q.stage==='intro'&&near(p,pip))return '[E]  ·  Talk to Pip'
    if(q.stage==='shoal'&&near(p,chimes))return '[E]  ·  Play the inn’s call'
    if(q.stage==='arrival'&&near(p,inn,4)&&dist(inn,landing)<.2)return '[E]  ·  Talk to Orla the innkeeper'
    if(q.stage==='lead'&&near(p,goal().p,3.35))return '[E]  ·  Moor the inn here'
    if(q.stage==='open'&&near(p,inn,4))return '[E]  ·  Take the inn to another berth'
    if(near(p,conductor))return q.finale?'[E]  ·  Board the midnight train':'[E]  ·  Talk to Cato'
    if(near(p,nursery))return '[E]  ·  '+(q.nursery?'Lower the tide':'Lift the tide')
    if(near(p,pip)&&q.stage!=='intro')return '[E]  ·  Talk to Pip'
    return ''
  }
  function listen(){
    q.stage='music';q.playing=true;q.callTime=-.31;q.beat=-1;q.progress=0
  }
  function interact(s,destination){
    if(!prompt(s))return false
    const p=s.p
    if(near(p,pip)){
      if(q.stage==='intro'){
        school.add(p);q.stage='shoal'
        signal('say','Pip  ·  My fry remember every turn. Lead them to the pier bells to call the lost inn.')
      }else signal('say',q.stage==='open'?'Pip  ·  The fry still swim the very first road you showed them.':'Pip  ·  Press [T] to face the next stop. The bells carry sound across the lake.')
    }else if(near(p,conductor)){
      if(q.finale){
        q.trip=callTrain(p,q.engine)
        if(!destination)signal('say',q.roundTrip&&q.stage!=='open'?'Cato  ·  One loop of Vesper. The sea lines open again once the inn is moored.':
          'Cato  ·  One loop of Vesper. Jump off wherever you like!')
      }else signal('say','Cato  ·  The inn is lost! I’ll sound the whistle once it’s safe in port.')
    }else if(near(p,nursery)){
      q.nursery=!q.nursery
      signal('say',q.nursery?'Nell  ·  The tide is rising! Look up for the whales.':'Nell  ·  Let the tide rest for a little while.')
    }else if(q.stage==='shoal'){
      school.add(p,true);q.round=0;listen()
    }else if(q.stage==='arrival'||q.stage==='open'){
      // Orla offers another berth, so have that one ready to confirm.
      if(q.stage==='open')q.berth=1-q.docked
      q.stage='choose'
    }else if(q.stage==='lead'){
      road.add(here(goal().p.x,goal().p.z),true)
      q.stage='docking'
      signal('say','Orla  ·  Stand clear of the front step. It’s a size twelve.')
    }
    return true
  }
  function menu(k){
    // Rescue owns the reset press and cancels this menu before landing.
    if(k.reset)return false
    if(q.stage==='choose'){
      if(k.choice!=null)q.berth=k.choice
      if(k.catch&&!k.cast){
        road.reset();road.add(inn);q.travel=0;q.stage='lead'
        signal('say','Orla  ·  Draw us a road through the shallows. My inn will put its feet where you walked.')
      }else if(k.cancel){
        if(q.finale)q.berth=q.docked
        q.stage=q.finale?'open':'arrival'
      }
      return true
    }
    if(q.stage!=='music')return false
    if(k.cancel){q.stage='shoal';q.playing=false;q.beat=-1;return true}
    if(k.catch&&!k.cast){listen();return true}
    if(!q.playing&&k.note!=null){
      const tune=phrases[q.round]
      q.beat=k.note;signal('note',k.note)
      if(k.note!==tune[q.progress]){
        signal('hint','Listen again · the bells will light in order');listen()
      }else if(++q.progress===tune.length){
        if(q.round===0){q.round++;listen();q.callTime=-.78}
        else{
          q.stage='arrival';q.beat=-1
          signal('summon')
        }
      }
    }
    return true
  }
  const target=new Vector3()
  function tick(s,dt){
    if(q.train&&!q.trip&&!q.parked){
      departure+=dt
      q.engine=(q.engine+cruiseSpeed*smoothstep(departure,0,ramp)*dt)%1
    }
    if(q.stage==='shoal')school.add(s.p)
    if(q.stage==='music'&&q.playing){
      q.callTime+=dt
      const i=Math.floor(q.callTime/.61),tune=phrases[q.round]
      if(i>=tune.length){q.playing=false;q.beat=-1}
      else if(i>=0&&tune[i]!==q.beat){q.beat=tune[i];signal('note',q.beat)}
    }
    target.copy(inn)
    if(q.stage==='arrival')target.copy(landing)
    // On a second festival the train can cross the shallows overhead.
    // Keep following the old road until Nyx leaves the train.
    if(q.stage==='lead'&&!q.trip&&s.p.x<=-9&&s.p.z>=-46&&s.p.z<=-4&&s.p.x>=-45)
      road.add(here(s.p.x,s.p.z))
    if(q.stage==='lead'||q.stage==='docking'){
      const end=Math.max(0,road.length-(q.stage==='lead'?4.2:0))
      q.travel=Math.min(end,q.travel+dt*(4+Math.min(4,(end-q.travel)*.2)))
      road.at(q.travel,target)
    }
    const d=dist(inn,target)
    q.walking=d>.013
    if(q.walking){
      const angle=Math.atan2(target.x-inn.x,target.z-inn.z)
      q.direction+=Math.atan2(Math.sin(angle-q.direction),Math.cos(angle-q.direction))*(1-Math.exp(-dt*4))
      const step=Math.min(d,dt*(q.stage==='arrival'?3.56:8.3))
      toward(inn,target,step);q.steps+=step
    }
    if(q.stage==='docking'&&dist(inn,berths[q.berth].p)<.12&&q.travel>=road.length){
      q.finale++;q.docked=q.berth;q.stage='open';s.finished=true;q.train=true
      signal('complete',berths[q.berth].effect)
    }
  }
  // A transfer or an intercity crossing leaves the loop at rest. Its
  // next departure must not reuse the speed from before Cato's call.
  function stopLoop(){
    q.engine=carriageGap;departure=0
  }
  function transfer(s,dt,t,out){
    const f=MathUtils.clamp((t-prepare)/flight,0,1),u=out?1-f:f
    const lift=Math.sin(Math.PI*f)
    stopLoop()
    // Rise alongside the carriage before crossing the eaves. On the way
    // out the reverse curve puts both feet beyond the roof before descent.
    target.lerpVectors(step,roof,smootherstep(u,.43,1))
    target.y=lerp(step.y,roof.y,smootherstep(u,0,1))+2.86*lift*lift
    target.addScaledVector(heading,(out?.48:-.32)*lift*lift)
    s.vel.subVectors(target,s.p).divideScalar(dt);s.p.copy(target)
    const sign=out?-1:1
    if(!out&&u>.73)face(s,heading.x,heading.z,dt)
    else face(s,sign*(roof.x-step.x),sign*(roof.z-step.z),dt)
    const flying=f>0&&f<1
    if(t<prepare)s.impact=.57*Math.sin(Math.PI*t/prepare)
    if(flying&&s.ground)signal('jump')
    if(!flying&&!s.ground){s.impact=out?.68:.42;signal('land')}
    s.transfer=flying?sign*lift:0
    s.ground=!flying
  }
  function passenger(s,dt,jump){
    const trip=q.trip
    if(!trip)return false
    trip.time+=dt
    s.bank=MathUtils.damp(s.bank,0,8,dt)
    const t=trip.time
    if(trip.line&&(t>=0||trip.returning)){
      stopLoop()
      return intercity(s,dt,signal)
    }
    if(t<0){
      const f=(t+trip.wait)/trip.wait
      const v=Math.min(trip.gap*2,trip.wait*cruiseSpeed)
      q.engine=(1+carriageGap-trip.gap*(1-smoothstep(f,0,1))+v*f*(1-f)**2)%1
      const w=smootherstep(t+trip.wait,0,trip.walk)
      const angle=trip.angle+trip.delta*w,r=lerp(trip.r,trip.end,w)
      target.set(pivot.x+Math.sin(angle)*r,step.y,pivot.z+Math.cos(angle)*r)
      s.vel.subVectors(target,s.p).divideScalar(dt);s.p.copy(target)
      if(w<.93)face(s,s.vel.x,s.vel.z,dt)
      else face(s,roof.x-step.x,roof.z-step.z,dt)
    }else if(t<transferTime){
      trip.phase='board'
      transfer(s,dt,t,false)
    }else if(t<transferTime+loopTime){
      trip.phase='cruise'
      const elapsed=t-transferTime,u=distanceAt(elapsed)
      // Rescue can interrupt the ride between ticks. Keep the same ramp
      // position as a voluntary leap, including under braking.
      departure=Math.min(elapsed,loopTime-elapsed)
      q.engine=(u+carriageGap)%1
      rail.getPointAt(u,s.p);s.p.y+=roofHeight
      const tangent=rail.getTangentAt(u)
      face(s,tangent.x,tangent.z,dt)
      s.vel.set(0,0,0)
      if(jump){
        // Step toward the inside of the loop, clear of the following cars.
        q.trip=null;s.ground=false
        s.vel.set(7*tangent.x-8.5*tangent.z,8.1,7*tangent.z+8.5*tangent.x)
        signal('jump')
      }
    }else{
      trip.phase='exit'
      const time=t-transferTime-loopTime
      transfer(s,dt,time,true)
      if(time>=transferTime){
        const first=!q.roundTrip
        q.trip=null;q.roundTrip=true
        s.p.copy(step);s.vel.set(0,0,0)
        signal('say',first?'Cato  ·  A letter from Brasswick! Their clock has stopped. Press [E] for the east line.':
          'Luna  ·  Cato, keep my seat. Nyx and I have a little more night left.')
      }
    }
    return true
  }
  return Object.assign(q,{goal,prompt,tick,interact,menu,passenger})
}
