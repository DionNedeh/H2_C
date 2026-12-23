import {branches} from './crossing.js'
import {guideways,viaductStart,viaductEnd} from './railway.js'
import {shopContact} from './plots.js'
import {facadeDistance} from './sight.js'
import {islandAt,cityOf,wards} from './isles.js'
import {districts,allDistricts,here,elevation,shore,districtAt,rail,carriageGap} from './land.js'
import {journey,berths} from './journey.js'
import {newLuna} from './luna.js'
import { Box3, Vector3, CatmullRomCurve3, MathUtils } from 'three'
export const v=(x=0,y=0,z=0)=>new Vector3(x,y,z)
export const up=v(0,1,0), tau=Math.PI*2, clamp=MathUtils.clamp, damp=MathUtils.damp
const {lerp}=MathUtils
export const angleDiff=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a))
export const flat=(a,b)=>{
  const x=a.x-b.x,z=a.z-b.z
  return Math.sqrt(x*x+z*z)
}
export const forward=(a,out=v())=>out.set(Math.sin(a),0,Math.cos(a))
export const heading=d=>Math.atan2(d.x,d.z)
export const obstacles=[]
export const home=v(0,0,10)
export const passage=(a,b,points)=>({a,b,curve:new CatmullRomCurve3(points)})
export const natural=passage(0,1,[v(0,.12,-4.7),v(-2,2,-10),v(-1,6,-16),v(4,6,-21),v(5,2.12,-28)])

// Sweep Nyx's whole body, including the vertical span from paws to ears.
// Both the preview and the live ride use this test, even at ring boost speed.
const radius=.32,height=1.48
// The straight preview chords can miss a grazing hit between stations.
// Keep a small clearance in the prediction only, not on a live rider.
const previewMargin=.005
function separate(p,o,r,angle){
  const x=p.x-o.x,z=p.z-o.z
  // Only nearby facades need the extra corner test after separation.
  const extent=o.facade?Math.max(3,r):r
  if(Math.abs(x)>=extent||Math.abs(z)>=extent)return Infinity
  const d=Math.hypot(x,z)
  if(d<r){
    // The inn can settle exactly over the mooring while Nyx waits
    // there. At the centre there is no radial direction to normalise.
    p.x=o.x+r*(d>1e-5?x/d:Math.sin(angle))
    p.z=o.z+r*(d>1e-5?z/d:Math.cos(angle))
  }
  return d
}
function contact(a,b,o,margin){
  const r=o.r+radius+margin,low=o.y-height-margin,high=o.y+o.h+margin
  if(Math.max(a.y,b.y)<low||Math.min(a.y,b.y)>high)return Infinity
  const x=a.x-o.x,z=a.z-o.z,dx=b.x-a.x,dz=b.z-a.z,dy=b.y-a.y
  if(Math.abs(x)>r+Math.abs(dx)||Math.abs(z)>r+Math.abs(dz))return Infinity
  let enter=0,leave=1
  if(dy!==0){
    const y0=(low-a.y)/dy,y1=(high-a.y)/dy
    enter=Math.max(enter,Math.min(y0,y1))
    leave=Math.min(leave,Math.max(y0,y1))
  }
  const c=x*x+z*z-r*r,dot=dx*x+dz*z,len=dx*dx+dz*dz
  // Allow a retreat from contact. If only the preview padding touches,
  // the actual sweep can still enter a canopy from below while moving
  // away from the trunk. Resolve that boundary with the live dimensions.
  if(c<=1e-7&&dot>=0&&enter===0)return margin?contact(a,b,o,0):Infinity
  if(len>0){
    const delta=dot*dot-len*c
    if(delta<0)return Infinity
    const root=Math.sqrt(delta)
    enter=Math.max(enter,(-dot-root)/len)
    leave=Math.min(leave,(-dot+root)/len)
  }else if(c>0)return Infinity
  return enter<=leave?enter:Infinity
}
const track=guideways.flatMap(line=>{
  const count=Math.ceil(line.length/.86)
  return Array.from({length:count},(_,i)=>{
    const d=(i+.5)*line.length/count,{x,y,z}=line.at(d)
    const depth=line.closed&&d>=viaductStart&&d<=viaductEnd ? .72 : .32
    return {x,y:y-depth,z,r:.781,h:depth+.15}
  })
})
const cars=Array.from({length:10},()=>({r:.99,h:2.44}))
const segment=v()
let lastEngine=-1,lastBranch=null
function obstruction(a,b,q,fixed=obstacles,railings=track,margin=0){
  let first=Infinity
  segment.subVectors(b,a)
  for(const o of fixed){
    first=Math.min(first,contact(a,b,o,margin))
    // The walking cylinders miss the bay corners, awnings and roof.
    // Check those same local boxes on both preview and live segments.
    if(o.facade&&Math.abs(a.x-o.x)<4+Math.abs(segment.x)&&Math.abs(a.z-o.z)<4+Math.abs(segment.z))
      first=Math.min(first,facadeDistance(a,segment,o.facade,radius+margin,height+margin))
  }
  const {x,y,z}=q.inn
  first=Math.min(first,contact(a,b,{x,y,z,r:2.08,h:q.stage==='open'?9.25:11.24},margin))
  const branch=q.parked
  if(Math.max(a.y,b.y)+height+margin<7.5)return first
  for(const o of railings)first=Math.min(first,contact(a,b,o,margin))
  if(lastEngine!==q.engine||lastBranch!==branch){
    for(let i=0;i<cars.length;i++){
      const offset=-Math.floor(i/2)+(i%2?1:-1)*.234
      const u=q.engine+offset*carriageGap
      const {x,y,z}=branch?branch.at(branch.length+(1+offset)*3.46):rail.getPointAt((1+u)%1)
      Object.assign(cars[i],{x,y,z})
    }
    lastEngine=q.engine;lastBranch=branch
  }
  for(const o of cars)first=Math.min(first,contact(a,b,o,margin))
  return first
}
// Sample the preview, including the two steep shoulders. Reject geometry
// outside their combined bounds once per cast. Rebuild the shortlist for
// every aim change so new obstacles and moving buildings take effect at once.
function previewSweep(){
  const slices=80,path=Array.from({length:slices+1},()=>v()),fixed=[],railings=[]
  const lo=v(),hi=v()
  function collect(source,out){
    out.length=0
    for(const o of source){
      const r=o.facade?4:o.r+radius+previewMargin
      if(o.x<lo.x-r||o.x>hi.x+r||o.z<lo.z-r||o.z>hi.z+r)continue
      if(!o.facade&&(o.y>hi.y+height+previewMargin||o.y+o.h+previewMargin<lo.y))continue
      out.push(o)
    }
  }
  function survey(line,lift=true){
    lo.setScalar(Infinity);hi.setScalar(-Infinity)
    let rise=0
    for(let i=0;i<=slices;i++){
      const p=line.curve.getPoint(i/slices,path[i])
      lo.min(p);hi.max(p)
      if(!i||i===slices)continue
      const gap=p.y-elevation(p.x,p.z)
      if(gap>=.04)continue
      if(!lift)return {point:p.clone(),t:i/slices}
      // Interior controls are spaced at fifths. Near either endpoint
      // only a fraction of their lift reaches the sampled position.
      const weight=Math.min(1,5*i/slices,5*(slices-i)/slices)
      rise=Math.max(rise,(.05-gap)/weight)
    }
    if(!rise)return null
    // Lift the original six-point curve, preserving its endpoints, the
    // saved path format and the hoop's offset. Re-check the raised arc
    // against the hillside and all overhead obstacles before committing.
    const {curve,hoop}=line
    for(let i=1;i<curve.points.length-1;i++)curve.points[i].y+=Math.min(3,rise*1.18)
    if(hoop)hoop.y=curve.getPoint(.5).y
    return survey(line,false)
  }
  let previous,hillside
  return (line,q,launch)=>{
    if(previous!==line){
      previous=line
      hillside=survey(line)
      // The live ride eases up from Nyx's paws. The visible thread
      // starts slightly higher and could already be inside a canopy.
      path[0].copy(launch)
      lo.min(launch)
    }
    if(hillside)return hillside
    // Only the samples and terrain are static. Re-read every obstruction
    // including the inn, train, and moved or replaced scenery.
    collect(obstacles,fixed)
    if(hi.y+height+previewMargin>=7.5)collect(track,railings)
    for(let i=0;i<slices;i++){
      const a=path[i],b=path[i+1],part=obstruction(a,b,q,fixed,railings,previewMargin)
      if(part<=1)return {point:a.clone().lerp(b,part),t:(i+part)/slices}
    }
    // A free cast can otherwise preview a landing in open water and
    // send Nyx straight back to the last checkpoint.
    const end=path[slices]
    if(!surface(end)||islandAt(end.x,end.z)!==cityOf(line.a))return {point:end.clone(),t:1,offshore:true}
    return null
  }
}
export function surface(p){
  if(shore(p.x,p.z)>1.02&&!islandAt(p.x,p.z))return
  const id=districtAt(p.x,p.z)
  return {p:here(p.x,p.z),id,name:allDistricts[id].name}
}
// The landing is on the near side of a terrace. Measure the actual span.
function inReach(dist,isle){return dist-isle.r*.53<=37}
function curveTarget(p,dir,from){
  let best=.78, dest
  const city=cityOf(from)
  for(const isle of city?wards:districts){
    if(city&&isle.city!==city)continue
    const delta=isle.p.clone().sub(p).setY(0)
    const dist=delta.length()
    if(isle.id===from||!inReach(dist,isle)||dist<isle.r)continue
    const score=dir.dot(delta.normalize())-.002*dist
    if(score>best){dest=isle;best=score}
  }
  return dest
}
export const guidance=s=>s.quest.goal()
function makeArc(p,dir,from,bend){
  const island=curveTarget(p,dir,from)
  const start=p.clone().addScaledVector(up,.08)
  const end=p.clone()
  if(island){
    // Keep the district snap and the same reach. Turning the camera nudges
    // the landing sideways, while the bend keys steer the middle of the arc.
    const range=flat(island.p,p)-island.r*.53
    const toward=island.p.clone().sub(p).setY(0).normalize()
    const right=toward.clone().cross(up)
    const aim=dir.dot(right)
    const side=Math.sign(aim)*MathUtils.smoothstep(Math.abs(aim),.035,.395)*Math.min(island.r*.51,range*.5)
    end.addScaledVector(toward,Math.sqrt(range*range-side*side)).addScaledVector(right,side)
  }else end.addScaledVector(dir,13)
  const city=cityOf(from)
  if(city){
    const d=Math.hypot(end.x-city.x,end.z-city.z)
    if(d>city.r-1){
      end.x=city.x+(end.x-city.x)*(city.r-1)/d
      end.z=city.z+(end.z-city.z)*(city.r-1)/d
    }
  }
  end.y=elevation(end.x,end.z)+.09
  const normal=end.clone().sub(start).setY(0).normalize().cross(up)
  const points=[start]
  for(let i=1;i<5;i++){
    const f=i/5,h=Math.sin(f*Math.PI)
    points.push(start.clone().lerp(end,f).addScaledVector(up,h*(3+flat(start,end)*.14)).addScaledVector(normal,h*bend))
  }
  points.push(end)
  const line=passage(from,island?.id??-1,points)
  line.bName=island?.name
  if(island&&flat(start,end)>15){
    const offset=(island.id%2?1:-1)*3.6
    line.hoop=line.curve.getPoint(.5).addScaledVector(normal,offset-bend)
    line.aligned=Math.abs(offset-bend)<1.06
  }
  return line
}
// One fresh Space press can redirect a fall, including a glide. Keep
// horizontal momentum and a little of the lift from an early second tap.
export function airJump(s,signal){
  if(s.ground||s.airJumped||s.ride||s.aim||s.quest.trip)return false
  s.airJumped=true
  s.vel.y=Math.max(s.room?6.4:9.6,(s.room?4.7:6.9)+.45*s.vel.y)
  s.luna.gliding=false
  signal('airJump')
  return true
}

export function createPlayer(signal=()=>{}){
  const p=home.clone(),vel=v(),safe=home.clone(),previewContact=previewSweep()
  const state={p,vel,yaw:Math.PI,floor:districts[0],last:0,ground:true,ride:null,aim:null,unlocked:false,canCast:true,
    links:[natural],quest:journey(signal),luna:newLuna(),finished:false,sprint:0,transfer:0,impact:0,bank:0,rings:0,airJumped:false}
  let coyote=.12,jumpBuffer=0,rideTime=0,bend=0,airTime=0,floatTime=0,departure=0
  const origin=v(),bearing=v()
  function aim(dir,next){
    // A fresh Q starts with no curve, even at the same point as a
    // previous launch. Reuse only the active preview while holding still.
    if(state.aim.a===state.last&&origin.equals(p)&&bearing.equals(dir)&&bend===next)return
    origin.copy(p);bearing.copy(dir);bend=next
    state.aim=makeArc(p,dir,state.last,bend)
  }
  const span=v(),offset=v(),closest=v()
  function nearRail(){
    let best=2.9**2,hit=null
    for(const line of state.links){
      // Project onto the thread between samples. A spacing of two
      // metres used to leave gaps along the outside of the catch zone.
      const points=line.samples??=line.curve.getSpacedPoints(32)
      const zone=line.catchZone??=new Box3().setFromPoints(points).expandByScalar(3.1)
      if(!zone.containsPoint(p))continue
      let distance=Infinity,u=0
      for(let i=1;i<points.length;i++){
        const start=points[i-1],end=points[i]
        span.subVectors(end,start)
        offset.subVectors(p,start)
        const t=clamp(offset.dot(span)/(span.lengthSq()||1),0,1)
        const d=offset.addScaledVector(span,-t).lengthSq()
        if(d<distance){distance=d;u=(i-1+t)/(points.length-1)}
      }
      if(distance>best+1)continue
      const d=line.curve.getPointAt(u,closest).distanceToSquared(p)
      if(d<best){best=d;hit={line,u,reverse:u>.5}}
    }
    return hit
  }
  function ride(line,reverse=false,u=0,cast=false){
    const length=line.curve.getLength()
    const speed=line===natural&&!state.unlocked?10.45:clamp(10+length*.16,11,17)
    state.ride={line,reverse,u,cast,length,start:p.clone(),speed}
    state.aim=null;state.near=null;state.sprint=0;state.ground=false
    rideTime=airTime=floatTime=0;coyote=0;departure=state.transfer=0;state.canCast=!cast
    signal('ride')
  }
  function land(floor,hard){
    if(hard) {state.impact=clamp(-vel.y/16,.2,1);signal('land')}
    p.y=floor.p.y;vel.y=0;state.ground=true;state.floor=floor;state.canCast=true
    if(floor.id>=0){
      if(floor.id!==state.last)signal('place',floor.name)
      state.last=floor.id
      if(shore(p.x,p.z)<.97||islandAt(p.x,p.z,-.4))safe.copy(p)
      // Wading along the waterline, keep the way back a few steps inland.
      else if(!cityOf(floor.id)){
        const x=lerp(p.x,-2,.08),z=lerp(p.z,-29,.08)
        safe.set(x,elevation(x,z),z)
      }
    }
    coyote=.115;airTime=floatTime=0;state.airJumped=false
  }
  function rescue(homeward=false){
    state.luna.gliding=false;state.luna.guide=0;state.luna.chat=null;state.luna.voice=0
    state.quest.trip=null
    state.quest.menu({cancel:true})
    p.copy(homeward?home:safe);vel.set(0,0,0)
    if(homeward){
      state.quest.parked=null
      if(state.voyage){
        state.voyage.panel=state.voyage.run=null
        // This skips the walk that a delivery times, and Vesper's postbox
        // is nine metres from the landing. No letter comes along.
        state.visits.post=null
      }
    }
    state.ride=null;state.sprint=state.transfer=0;state.aim=null;state.yaw=Math.PI
    state.near=null;jumpBuffer=departure=0
    land(surface(p),false);signal('rescue')
  }
  function integrate(dt,k){
    const {move}=k
    state.luna.gliding=false
    state.impact=damp(state.impact,0,10,dt)
    jumpBuffer=k.jump ? .15:Math.max(0,jumpBuffer-dt)
    coyote=Math.max(0,coyote-dt)
    if(state.quest.menu(k)){vel.set(0,0,0);state.sprint=0;return}
    if(k.reset){rescue(false);return}
    if(state.quest.passenger(state,dt,k.jump)){
      jumpBuffer=coyote=0
      if(!state.quest.trip&&!state.ground)departure=.46
      return
    }
    if(departure>0){
      departure=Math.max(0,departure-dt)
      state.transfer=departure?-Math.sin(Math.PI*departure/.46):0
    }
    if(!state.ride){
      state.near=nearRail()
      if(k.catch&&!state.aim){
        if(!k.cast&&state.quest.interact(state)){vel.set(0,0,0);state.sprint=0;state.near=null;return}
        if(state.near&&(!k.cast||!state.unlocked))ride(state.near.line,state.near.reverse,state.near.u)
        else if(state.unlocked&&!k.cast)signal('hint','Move closer to a trail or hold [Q] to aim')
        else if(state.unlocked&&state.canCast){state.aim={};bend=0}
        else signal('hint',state.unlocked?'Touch down to refill your tail':'Ride the golden trail or reach Tideglass to learn Koi Leap')
      }
      if(state.aim){
        aim(k.aim,clamp(bend+k.bend*dt*7,-6,6))
        if(k.call&&state.luna.memories.size>=3&&state.aim.hoop){
          aim(k.aim,state.aim.b%2?3.6:-3.6)
        }
        state.aim.blocked=previewContact(state.aim,state.quest,p)
        if(k.cancel||k.jump){
          state.aim=null
          if(k.jump)jumpBuffer=0
        }
        else if(!k.hold){
          if(state.aim.blocked){
            signal('hint',state.aim.blocked.offshore?'Aim back toward the shore':'Path blocked · Bend with [A] / [D] or try a different angle')
            state.aim=null
          }else ride(state.aim,false,0,true)
        }
      }
    }
    if(state.ride){
      const r=state.ride,sign=r.reverse?-1:1
      rideTime+=dt
      const prevU=r.u
      r.u=clamp(r.u+dt*r.speed*sign/r.length,0,1)
      const tangent=r.line.curve.getTangentAt(r.u).multiplyScalar(sign)
      const dest=r.line.curve.getPointAt(r.u)
      dest.lerp(r.start,1-MathUtils.smoothstep(rideTime,0,.16))
      // A walking house or train can cross an otherwise clear shortcut.
      const hit=obstruction(p,dest,state.quest)
      // One drawn from beside a wall may brush it again on the way back. In
      // the last few centimetres that is an arrival.
      const arriving=p.distanceToSquared(r.line.curve.points.at(r.reverse?0:-1))<.09
      if(hit<=1&&!arriving){
        p.lerp(dest,Math.max(0,hit-.08))
        state.ride=null;state.canCast=true;vel.set(0,-1,0)
        signal('hint','The path is blocked · Try a different bend')
        return
      }
      p.copy(dest)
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
        if(r.cast&&id>=0&&r.line.a!==id&&surface(r.start)?.id===r.line.a&&Math.abs(r.start.y-elevation(r.start.x,r.start.z))<.5){
          const matches=l=>l!==natural&&[l.a,l.b].includes(id)&&[l.a,l.b].includes(r.line.a)
          state.links=state.links.filter(l=>!matches(l))
          state.links.push(r.line);signal('weave')
        }
        state.ride=null;vel.multiplyScalar(.33);vel.y=-1
        const floor=surface(p)
        if(floor&&cityOf(floor.id)===cityOf(state.last)&&p.y<floor.p.y+.4)land(floor,false)
      }
      return
    }
    const hasMove=move.lengthSq()>.02&&!state.aim
    const dir=hasMove?heading(move):state.aim?heading(k.aim):state.yaw
    const turn=angleDiff(state.yaw,dir)
    state.yaw+=turn*(1-Math.exp(-dt*(state.ground?20:12)))
    state.bank=damp(state.bank,clamp(turn,-1,1),10,dt)
    const sprinting=hasMove&&k.sprint&&!k.slow
    // Build speed underfoot. Keep the takeoff pace when the key stays held.
    const pace=sprinting?(state.ground?1:state.sprint):0
    state.sprint=damp(state.sprint,pace,sprinting?6.4:10.5,dt)
    if(jumpBuffer>0&&coyote>0){
      jumpBuffer=coyote=0;state.ground=false;vel.y=10.6;signal('jump')
    }else if(k.jump&&jumpBuffer>0&&airJump(state,signal)){
      jumpBuffer=0
    }
    const speed=k.slow?3.25:7.8+4.7*state.sprint
    // Fade steering back in after a voluntary leap clears the carriages.
    const airControl=1-MathUtils.smoothstep(departure,.08,.3)
    const glide=!state.ground&&vel.y<=0&&!!k.up&&!state.aim&&state.luna.memories.size>0
    state.luna.gliding=glide
    const response=state.ground?(hasMove?14:19):(hasMove?glide?6.3:4.9:.68)*airControl
    for(const axis of ['x','z'])vel[axis]=damp(vel[axis],hasMove?move[axis]*speed:0,response,dt)
    if(glide)vel.y=damp(vel.y,-3.48,8,dt)
    else vel.y-=dt*(vel.y>0&&k.up?23:33)*(state.aim ? .22:1)
    const old=p.y,wasX=p.x,wasZ=p.z
    p.addScaledVector(vel,dt)
    const freeX=p.x,freeZ=p.z
    for(const o of obstacles){
      if(o.koiOnly||p.y>o.y+o.h||p.y<o.y-height)continue
      const d=separate(p,o,o.r+radius,o.facade?.angle??state.yaw)
      if(o.facade&&d<3){
        const edge=shopContact(p.x,p.z,o.facade,radius)
        if(edge){p.x=edge.x;p.z=edge.z}
      }
    }
    // Coming down on a roof, slide off it instead of appearing beside it.
    const shove=Math.hypot(p.x-freeX,p.z-freeZ)
    if(shove>.3&&!state.ground){
      const part=Math.min(1,14*dt/shove)
      p.x=lerp(freeX,p.x,part);p.z=lerp(freeZ,p.z,part)
      vel.y=Math.max(vel.y,-1.5)
    }
    const q=state.quest
    // The inn settles where Nyx may be standing. Usher him off the mooring at
    // a walk as it arrives, so that he is clear when it comes to rest.
    const berth=q.stage==='docking'?berths[q.berth].p:null
    const yard=berth?flat(q.inn,berth)<3.2&&berth:(q.stage==='open'||q.stage==='arrival'&&!q.walking)&&q.inn
    if(yard&&p.y<yard.y+7)
      separate(p,yard,Math.min(2.4,Math.hypot(wasX-yard.x,wasZ-yard.z)+5*dt),q.direction)
    const city=cityOf(state.last)
    if(city){
      // A koi arc can swing out over the sea. After a leap out there, draw
      // Nyx back over the wall instead of setting him down on it at once.
      const d=Math.hypot(p.x-city.x,p.z-city.z),edge=city.r-.76
      const limit=Math.max(edge,Math.hypot(wasX-city.x,wasZ-city.z)-16*dt)
      if(d>limit){
        p.x=city.x+(p.x-city.x)*limit/d
        p.z=city.z+(p.z-city.z)*limit/d
      }
      if(limit>edge&&p.y>-5){state.ground=false;airTime+=dt;return}
    }
    const floor=surface(p)
    if(!floor||cityOf(floor.id)!==city){
      rescue()
      signal('hint','The tide carries you back to shore')
    }else if((state.ground&&vel.y<=0&&Math.abs(floor.p.y-old)<.42)||
        (vel.y<=0&&p.y<=floor.p.y+.002)){
      land(floor,!state.ground&&airTime>.12)
      state.luna.gliding=false
    }else{
      // Rising along a steep bank can be slower than the bank itself.
      p.y=Math.max(p.y,floor.p.y)
      state.ground=false;airTime+=dt
      // Gliding and aiming slow Nyx down on purpose, so neither counts as a
      // fall. Letting go just above the ground still leaves time to land.
      if(glide||state.aim)floatTime+=dt
      if(p.y<-5||floatTime>8||airTime-floatTime>4.5)rescue()
    }
  }
  function step(dt,k){
    integrate(dt,k)
    state.quest.tick(state,dt)
    if(!state.unlocked&&state.ground&&flat(p,districts[1].p)<6){
      state.unlocked=true;signal('learn')
    }
  }
  // Saved checkpoints always refer to outdoor ground, never a seat or a
  // moving trail. Rebuild the floor cache and the rescue point together.
  function restore(x,z,angle){
    state.luna.gliding=false;state.luna.guide=0;state.luna.chat=null;state.luna.voice=0
    p.copy(here(x,z));safe.copy(p);vel.set(0,0,0)
    state.ground=state.canCast=true
    state.aim=state.ride=state.near=null
    state.impact=state.bank=state.transfer=state.sprint=0;state.airJumped=false
    coyote=.115;jumpBuffer=departure=airTime=floatTime=rideTime=bend=0
    state.floor=surface(p);state.last=state.floor.id;state.yaw=angle
    const city=cityOf(state.last)
    state.quest.parked=city?branches[city.id-1]:null
    if(city)state.quest.engine=carriageGap
  }
  function clearJump(){jumpBuffer=departure=airTime=floatTime=0;coyote=.115;state.airJumped=false}
  return Object.assign(state,{step,rescue,restore,clearJump})
}
