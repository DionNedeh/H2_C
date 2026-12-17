import {MathUtils,Vector3} from 'three'
import {here,rail,carriageGap} from './land.js'

export const pip=here(1.23,3.6),chimes=here(2,-31.7),landing=here(-13,-32)
export const berths=[
  {p:here(-26,-44),name:'Bellwater',effect:'The night market is open. Follow the lanterns!'},
  {p:here(-36,-10),name:'Poppy Cove',effect:'The inn has opened in Poppy Cove. Watch the moths take flight!'}
]
export const phrases=[[0,2,1],[0,2,1,0,2]]
export const notes=['A','S','D']
export const conductor=here(13,-60),nursery=here(24,-14)
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const toward=(a,b,d)=>a.lerp(b,Math.min(1,d/Math.max(.0001,dist(a,b))))

// A trail is measured by distance so a pause, a dash and a koi leap can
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
export function journey(signal){
  const school=new Trail(),road=new Trail()
  const inn=here(-29,-24)
  const q={stage:'intro',school,road,inn,direction:1.86,steps:0,walking:false,berth:0,
    round:0,progress:0,beat:-1,playing:false,callTime:0,travel:0,finale:0,train:false,nursery:false,engine:carriageGap,trip:null}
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
    if(q.stage==='intro'&&near(p,pip))return 'E  ·  Talk to Pip'
    if(q.stage==='shoal'&&near(p,chimes))return 'E  ·  Play the inn’s call'
    if(q.stage==='arrival'&&near(p,inn,4)&&dist(inn,landing)<.2)return 'E  ·  Talk to Orla the innkeeper'
    if(q.stage==='lead'&&near(p,goal().p,3.35))return 'E  ·  Moor the inn here'
    if(q.stage==='open'&&near(p,inn,4))return 'E  ·  Take the inn to another berth'
    if(near(p,conductor))return q.finale?'E  ·  Board the midnight train':'E  ·  Talk to Cato'
    if(near(p,nursery))return 'E  ·  '+(q.nursery?'Lower the tide':'Lift the tide')
    if(near(p,pip)&&q.stage!=='intro')return 'E  ·  Talk to Pip'
    return ''
  }
  function listen(){
    q.stage='music';q.playing=true;q.callTime=-.31;q.beat=-1;q.progress=0
  }
  function interact(s){
    if(!prompt(s))return false
    const p=s.p
    if(near(p,pip)){
      if(q.stage==='intro'){
        school.add(p);q.stage='shoal'
        signal('say','Pip  ·  My fry remember every turn. Lead them to the pier bells to call the lost inn.')
      }else signal('say',q.stage==='open'?'Pip  ·  The fry still swim the very first road you showed them.':'Pip  ·  Press T to face the next stop. The bells carry sound across the lake.')
    }else if(near(p,conductor)){
      if(q.finale){
        const approach=(carriageGap-q.engine+1)%1
        q.trip={time:-approach/.216,from:p.clone()}
        signal('say','Cato  ·  One loop of Vesper. Jump off wherever you like!')
      }else signal('say','Cato  ·  The inn is lost! I’ll sound the whistle once it’s safe in port.')
    }else if(near(p,nursery)){
      q.nursery=!q.nursery
      signal('say',q.nursery?'Nell  ·  The tide is rising! Look up for the whales.':'Nell  ·  Let the tide rest for a little while.')
    }else if(q.stage==='shoal'){
      school.add(p,true);q.round=0;listen()
    }else if(q.stage==='arrival'||q.stage==='open'){
      q.stage='choose'
    }else if(q.stage==='lead'){
      road.add(here(goal().p.x,goal().p.z),true)
      q.stage='docking'
      signal('say','Orla  ·  Stand clear of the front step. It’s a size twelve.')
    }
    return true
  }
  function menu(k){
    if(q.stage==='choose'){
      if(k.choice!=null)q.berth=k.choice
      if(k.catch&&!k.cast){
        road.reset();road.add(inn);q.travel=0;q.stage='lead'
        signal('say','Orla  ·  Draw us a road through the shallows. My inn will put its feet where you walked.')
      }else if(k.cancel)q.stage=q.finale?'open':'arrival'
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
    if(q.train)q.engine=(q.engine+(q.trip?.time<0 ? .216 : .053)*dt)%1
    if(q.stage==='shoal')school.add(s.p)
    if(q.stage==='music'&&q.playing){
      q.callTime+=dt
      const i=Math.floor(q.callTime/.61),tune=phrases[q.round]
      if(i>=tune.length){q.playing=false;q.beat=-1}
      else if(i>=0&&tune[i]!==q.beat){q.beat=tune[i];signal('note',q.beat)}
    }
    target.copy(inn)
    if(q.stage==='arrival')target.copy(landing)
    if(q.stage==='lead'&&s.p.x<=-9&&s.p.z>=-46&&s.p.z<=-4&&s.p.x>=-45)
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
      q.finale++;q.stage='open';s.finished=true;q.train=true
      signal('complete',berths[q.berth].effect)
    }
  }
  function passenger(s,dt,jump){
    if(!q.trip)return false
    const trip=q.trip
    trip.time+=dt
    if(trip.time<0){s.vel.set(0,0,0);return true}
    const u=(q.engine+1-carriageGap)%1
    rail.getPointAt(u,target);target.y+=2.396
    const tangent=rail.getTangentAt(u)
    s.yaw=Math.atan2(tangent.x,tangent.z)
    if(jump&&trip.time>.72){
      q.trip=null;s.vel.copy(tangent).multiplyScalar(8);s.vel.y=5
      s.ground=false;s.airDash=true;signal('jump')
      return true
    }
    const cycle=1/.053
    const f=MathUtils.smootherstep(trip.time,0,1.54)
    const out=MathUtils.smootherstep(trip.time,cycle,cycle+1.54)
    s.p.lerpVectors(trip.from,target,f).lerp(trip.from,out)
    s.p.y+=3.1*Math.sin(Math.PI*(f-out))
    s.vel.set(0,0,0)
    if(out===1){
      q.trip=null;s.p.copy(trip.from);signal('say','Moon  ·  Look at that! They can follow your light now. Can we stay out a little longer?')
    }
    return true
  }
  return Object.assign(q,{goal,prompt,tick,interact,menu,passenger})
}
