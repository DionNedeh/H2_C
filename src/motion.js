import { Vector3, CatmullRomCurve3, MathUtils } from 'three'
export const v=(x=0,y=0,z=0)=>new Vector3(x,y,z)
export const up=v(0,1,0), tau=Math.PI*2, clamp=MathUtils.clamp, damp=MathUtils.damp
export const angleDiff=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a))
export const flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export const forward=a=>v(Math.sin(a),0,Math.cos(a))
export const heading=d=>Math.atan2(d.x,d.z)
export const islands=[
  ['Celestial Garden',0,0,3,13],
  ['Tideglass Pier',5,2,-32,8],
  ['Bellwater Market',-17,3,-53,10],
  ['The High Belfry',15,6,-62,9],
  ['Lotus Lagoon',28,1,-10,8]
].map(([name,x,y,z,r],id)=>({name,id,p:v(x,y,z),r}))
export const stars=[v(-19,3,-56),v(17,6,-65),v(30,1,-9)]
export const petals=[
  [14,.65,0,1.65],[18,1.2,-3,1.68],[21,1.4,-6,1.5],
  [-5,2.8,-37,1.6],[-9,3.55,-40,1.65],[-12,3.8,-44,1.6],
  [-5,4,-56,1.85],[0,4.85,-59,1.6],[4.8,5.6,-60,1.55]
].map(([x,y,z,r])=>({p:v(x,y,z),r,id:-1}))
export const pads=[...islands,...petals]
export const obstacles=[]
export const home=v(0,0,10)
export const passage=(a,b,points)=>({a,b,curve:new CatmullRomCurve3(points)})
export const natural=passage(0,1,[v(0,.12,-4.7),v(-2,2,-10),v(-1,6,-16),v(4,6,-21),v(5,2.12,-28)])
export function surface(p,margin=0){
  return pads.find(o=>flat(o.p,p)<=o.r+margin)
}
// The landing is on the near side of a terrace. Measure the actual span.
function inReach(dist,isle){return dist-isle.r*.53<=37}
function curveTarget(p,dir,from){
  let best=.78, dest
  for(const isle of islands){
    const delta=isle.p.clone().sub(p).setY(0)
    const dist=delta.length()
    if(isle.id===from||!inReach(dist,isle)||dist<isle.r)continue
    const score=dir.dot(delta.normalize())-.002*dist
    if(score>best){dest=isle;best=score}
  }
  return dest
}
// Suggest a reachable crossing. On distant returns, use the pier as a relay.
export function guidance(s){
  if(!s.unlocked)return {p:natural.curve.points[0],label:'Golden koi'}
  const todo=stars.map((p,i)=>({p,id:i+2,label:islands[i+2].name})).filter(o=>!s.taken[o.id-2])
  if(!todo.length)todo.push({p:home,label:'Home',id:0})
  const nearest=todo.sort((a,b)=>flat(a.p,s.p)-flat(b.p,s.p))[0]
  if(nearest.id===s.last)return nearest
  const target=islands[nearest.id]
  if(inReach(flat(target.p,s.p),target))return {...nearest,aim:target.p}
  const via=islands[1]
  return {p:via.p,aim:via.p,label:'Via Tideglass Pier',id:1}
}
function makeArc(p,dir,from,bend){
  const island=curveTarget(p,dir,from)
  const start=p.clone().addScaledVector(up,.08)
  const end=island?island.p.clone().addScaledVector(p.clone().sub(island.p).setY(0).normalize(),island.r*.53):p.clone().addScaledVector(dir,13)
  if(!island)end.y=surface(end)?.p.y??p.y-.3
  end.y+=.09
  const normal=end.clone().sub(start).setY(0).normalize().cross(up)
  const points=[start]
  for(let i=1;i<5;i++){
    const f=i/5,h=Math.sin(f*Math.PI)
    points.push(start.clone().lerp(end,f).addScaledVector(up,h*(3+flat(start,end)*.14)).addScaledVector(normal,h*bend))
  }
  points.push(end)
  const line=passage(from,island?.id??-1,points)
  if(island&&flat(start,end)>15){
    const offset=(island.id%2?1:-1)*3.6
    line.hoop=line.curve.getPoint(.5).addScaledVector(normal,offset-bend)
    line.aligned=Math.abs(offset-bend)<1.06
  }
  return line
}
export function createPlayer(signal=()=>{}){
  const p=home.clone(),vel=v(),safe=home.clone()
  const state={p,vel,yaw:Math.PI,floor:islands[0],last:0,ground:true,ride:null,aim:null,unlocked:false,canCast:true,
    links:[natural],taken:stars.map(()=>false),finished:false,dash:0,cooldown:0,airDash:true,impact:0,bank:0,rings:0}
  let coyote=.12,jumpBuffer=0,rideTime=0,bend=0,airTime=0
  function nearRail(){
    let best=2.9,hit=null
    for(const line of state.links){
      for(let i=0;i<=20;i++){
        line.samples??=line.curve.getSpacedPoints(20)
        const u=i/20,point=line.samples[i],dist=point.distanceTo(p)
        if(dist<best){best=dist;hit={line,u,reverse:u>.5}}
      }
    }
    return hit
  }
  function ride(line,reverse=false,u=0,cast=false){
    const length=line.curve.getLength()
    const speed=line===natural&&!state.unlocked?10.45:clamp(10+length*.16,11,17)
    state.ride={line,reverse,u,cast,length,start:p.clone(),speed}
    state.aim=null;state.near=null;state.dash=0;state.ground=false;state.airDash=true
    rideTime=0;coyote=0;state.canCast=!cast
    signal('ride')
  }
  function land(floor,hard){
    if(hard) {state.impact=clamp(-vel.y/16,.2,1);signal('land')}
    p.y=floor.p.y;vel.y=0;state.ground=true;state.floor=floor;state.airDash=true;state.canCast=true
    if(floor.id>=0){
      if(floor.id!==state.last)signal('place',floor.name)
      state.last=floor.id
      if(floor.r-flat(p,floor.p)>.8)safe.copy(p)
    }
    coyote=.115;airTime=0
  }
  function rescue(homeward=false){
    p.copy(homeward?home:safe);vel.set(0,0,0)
    state.ride=null;state.dash=0;state.aim=null;state.yaw=Math.PI
    land(surface(p),false);signal('rescue')
  }
  function step(dt,k){
    const {move}=k
    state.cooldown=Math.max(0,state.cooldown-dt)
    state.dash=Math.max(0,state.dash-dt)
    state.impact=damp(state.impact,0,10,dt)
    jumpBuffer=k.jump ? .15:Math.max(0,jumpBuffer-dt)
    coyote=Math.max(0,coyote-dt)
    if(k.reset){rescue(false);return}
    if(!state.ride){
      state.near=nearRail()
      if(k.catch&&!state.aim){
        if(state.near&&(!k.cast||!state.unlocked))ride(state.near.line,state.near.reverse,state.near.u)
        else if(state.unlocked&&!k.cast)signal('hint','Move closer to a trail or hold Q to aim')
        else if(state.unlocked&&state.canCast){state.aim={};bend=0}
        else signal('hint',state.unlocked?'Touch down to refill your tail':'Find the golden koi at the garden’s edge')
      }
      if(state.aim){
        bend=clamp(bend+k.bend*dt*7,-6,6)
        state.aim=makeArc(p,k.aim,state.last,bend)
        if(k.cancel||k.jump)state.aim=null
        else if(!k.hold)ride(state.aim,false,0,true)
      }
    }
    if(state.ride){
      const r=state.ride,sign=r.reverse?-1:1
      rideTime+=dt
      const prevU=r.u
      r.u=clamp(r.u+dt*r.speed*sign/r.length,0,1)
      const tangent=r.line.curve.getTangentAt(r.u).multiplyScalar(sign)
      const dest=r.line.curve.getPointAt(r.u)
      p.lerpVectors(r.start,dest,MathUtils.smoothstep(rideTime,0,.16))
      if(!r.bonus&&r.line.hoop&&r.line.hoop.distanceTo(p)<1.06){
        state.rings++;r.bonus=true;r.speed*=1.54;signal('ring')
      }
      vel.copy(tangent).multiplyScalar(r.speed)
      state.yaw+=angleDiff(state.yaw,heading(tangent))*(1-Math.exp(-15*dt))
      const side=r.line.curve.getTangentAt(prevU).multiplyScalar(sign)
      state.bank=damp(state.bank,clamp(angleDiff(heading(side),heading(tangent))/dt,-1,1),7,dt)
      if(jumpBuffer>0&&rideTime>.17){
        jumpBuffer=0;state.ride=null;vel.y=clamp(vel.y+7,6,14);signal('jump')
      }else if(r.u===1||r.u===0){
        const id=r.reverse?r.line.a:r.line.b
        if(r.line===natural&&!state.unlocked&&id===1){
          state.unlocked=true;signal('learn')
        }
        if(r.cast&&id>=0&&r.line.a!==id&&surface(r.start)?.id===r.line.a&&Math.abs(r.start.y-islands[r.line.a].p.y)<.5){
          const matches=l=>l!==natural&&[l.a,l.b].includes(id)&&[l.a,l.b].includes(r.line.a)
          state.links=state.links.filter(l=>!matches(l))
          state.links.push(r.line);signal('weave')
        }
        state.ride=null;vel.multiplyScalar(.33);vel.y=-1
        const floor=surface(p)
        if(floor&&Math.abs(floor.p.y-p.y)<.4)land(floor,false)
      }
      return
    }
    const hasMove=move.lengthSq()>.02&&!state.aim
    const dir=hasMove?heading(move):state.aim?heading(k.aim):state.yaw
    const turn=angleDiff(state.yaw,dir)
    state.yaw+=turn*(1-Math.exp(-dt*(state.ground?20:12)))
    state.bank=damp(state.bank,clamp(turn,-1,1),10,dt)
    if(k.dash&&state.cooldown<=0&&state.airDash&&!state.aim){
      if(!state.ground)state.airDash=false
      state.dash=.185;state.cooldown=.62;vel.copy(forward(dir)).multiplyScalar(18)
      signal('dash')
    }
    if(jumpBuffer>0&&coyote>0){
      jumpBuffer=coyote=0;state.ground=false;state.dash=0;vel.y=10.6;signal('jump')
    }
    if(!state.dash){
      const speed=k.slow?3.25:7.8
      const response=state.ground?(hasMove?14:19):(hasMove?4.9:.68)
      for(const axis of ['x','z'])vel[axis]=damp(vel[axis],hasMove?move[axis]*speed:0,response,dt)
      vel.y-=dt*(vel.y>0&&k.up?23:33)*(state.aim ? .22:1)
    }
    const old=p.y
    p.addScaledVector(vel,dt)
    for(const o of obstacles){
      if(p.y>o.y+o.h||p.y<o.y-1)continue
      const x=p.x-o.x,z=p.z-o.z,d=Math.hypot(x,z),r=o.r+.32
      if(d<r&&d>.00001){p.x=o.x+x*r/d;p.z=o.z+z*r/d}
    }
    const floor=surface(p,.045)
    if(floor&&vel.y<=0&&old>=floor.p.y-.05&&p.y<=floor.p.y){
      land(floor,!state.ground&&airTime>.12)
    }else{
      state.ground=false;airTime+=dt
      if(p.y<-5||airTime>4.5)rescue()
    }
    if(state.unlocked)for(let i=0;i<stars.length;i++){
      if(!state.taken[i]&&flat(p,stars[i])<1.55&&Math.abs(p.y-stars[i].y)<2.75){
        state.taken[i]=true;signal('star',i)
      }
    }
    if(state.taken.every(Boolean)&&!state.finished&&p.distanceTo(home)<2.65){
      state.finished=true;signal('complete')
    }
  }
  return Object.assign(state,{step,rescue})
}
