import {MathUtils} from 'three'
import {v,angleDiff,tau} from './motion.js'
import {elevation} from './land.js'
import {spring} from './springs.js'

const {clamp,damp,smoothstep,lerp}=MathUtils

// Integrate a smooth acceleration ramp at either end of the somersault.
// The middle carries angular momentum, with zero speed at both endpoints.
const spinRamp=.27
function flipAngle(u){
  const x=Math.min(u,1-u),t=x/spinRamp
  const arc=x<spinRamp?x*t*t*(1-.5*t):x-.5*spinRamp
  const turn=arc/(1-spinRamp)
  return tau*(u<.5?turn:1-turn)
}

// Estimate the earliest landing using tap gravity and the grade ahead.
// Leaving Space held can only extend the arc. Never change physics to
// fit the animation, even on the shorter indoor hop.
function landingTime({p,vel,room}){
  const g=room?34:33
  const floor=room?0:elevation(p.x,p.z)
  const ahead=room?0:elevation(p.x+.15*vel.x,p.z+.15*vel.z)
  const rise=vel.y-Math.max(0,(ahead-floor)/.15)
  return (rise+Math.sqrt(rise*rise+2*g*Math.max(0,p.y-floor)))/g
}

// Three ways to cover ground, not one cycle played at three speeds. The walk
// always has a paw down and rolls from heel to toe. The jog springs off the
// toes. The dash spends most of its time in the air, with both paws thrown
// clear of the road.
//   duty   share of the cycle each paw spends on the ground
//   split  that contact divided into heel, flat ahead of the hips, flat
//          behind them and the last roll over the toes
//   roll   how far the heel lifts before the toes let go, heel how far the
//          toes point up at the strike
//   span   the contact length the swing below was drawn for
//   swing  three points of the free paw's arc: time, reach, height, pitch
const gaits=[
  {duty:.565,split:[.14,.25,.24,.37],roll:.92,heel:.33,span:.8,
    swing:[[.27,-.27,.15,.98],[.56,.06,.1,.22],[.82,.31,.075,-.4]]},
  {duty:.21,split:[0,.3,.31,.39],roll:1.1,heel:0,span:.664,
    swing:[[.24,-.4,.25,1.5],[.55,.06,.19,.6],[.8,.31,.14,-.22]]},
  {duty:.175,split:[0,.39,.2,.41],roll:1.25,heel:0,span:.87,
    swing:[[.2,-.5,.31,1.8],[.5,.05,.2,1],[.77,.42,.26,-.1]]}
]
const ankle=.078,ball=.185,heel=.075
// Radians of stride per metre, longer with speed. A straight line in pace, so
// that the phase below can be integrated exactly at any refresh rate.
const strideLength=pace=>.0264+.0611*pace

// A curve through a few keys with a given slope at either end. The keys in
// between ease through, and stop dead at the top or the bottom of an arc.
const slope=(t,v,i)=>{
  const a=(v[i]-v[i-1])/(t[i]-t[i-1]),b=(v[i+1]-v[i])/(t[i+1]-t[i])
  if(a*b<=0)return 0
  const wa=t[i+1]-t[i],wb=t[i]-t[i-1]
  return (a*wa+b*wb)/(wa+wb)
}
export function trace(t,v,start,end,x){
  let i=1
  const last=t.length-1
  while(i<last&&x>t[i])i++
  const h=t[i]-t[i-1],f=clamp((x-t[i-1])/h,0,1),g=1-f
  const a=i===1?start:slope(t,v,i-1),b=i===last?end:slope(t,v,i)
  return v[i-1]*g*g*(1+2*f)+v[i]*f*f*(3-2*f)+h*f*g*(a*g-b*f)
}

// Mix the three gaits for this pace and scale them to the stride. Both paws
// then read the same numbers.
function gaitMixer(){
  const g={time:[0,0,0,0,1],z:[0,0,0,0,0],y:[0,0,0,0,0],pitch:[0,0,0,0,0]}
  const mix=(m,get)=>m.walk*get(gaits[0])+m.jog*get(gaits[1])+m.dash*get(gaits[2])
  return m=>{
    const contact=mix(m,o=>o.duty)*tau*m.metres,size=contact/mix(m,o=>o.span)
    const part=i=>mix(m,o=>o.split[i])*contact
    g.flat=part(1);g.strike=g.flat+part(0)
    g.back=-part(2);g.off=g.back-part(3)
    g.away=tau*m.metres-(g.strike-g.off)
    g.roll=mix(m,o=>o.roll)*Math.min(1,.3+.7*size);g.heel=mix(m,o=>o.heel)*Math.min(1,size)
    for(let i=0;i<3;i++){
      g.time[i+1]=mix(m,o=>o.swing[i][0])
      g.z[i+1]=mix(m,o=>o.swing[i][1])*size
      g.y[i+1]=mix(m,o=>o.swing[i][2])*(.25+.75*size)*(1+.55*Math.max(0,m.grade))
      g.pitch[i+1]=mix(m,o=>o.swing[i][3])*Math.min(1,.3+.7*size)
    }
    return g
  }
}
// The ankle while the paw tips about its toes (positive) or its heel.
function tip(pose,pitch){
  const arm=pitch>0?-ball:heel,s=Math.sin(pitch),c=Math.cos(pitch)
  pose.y=ankle*c-arm*s-ankle
  pose.z=ankle*s+arm*c-arm
}
export function tiptoe(out,pitch){tip(out,pitch);return out}
const pose={y:0,z:0}

// One paw in body space, `s` metres ahead of the hips along the road. In
// contact it travels backwards at exactly the speed of the ground. Off it, it
// leaves and arrives along the same tangent, so the arc has no corners.
function gaitPath(foot,side,m,g){
  const theta=Math.atan2(side*Math.sin(m.phase),-side*Math.cos(m.phase)),s=theta*m.metres
  foot.s=s;foot.down=s<=g.strike&&s>=g.off
  foot.flat=s<=g.flat&&s>=g.back
  if(foot.flat){foot.gz=s;foot.gy=foot.gp=0;foot.load=1;return}
  if(foot.down){
    const ahead=s>g.flat,r=ahead?(s-g.flat)/(g.strike-g.flat):(g.back-s)/(g.back-g.off)
    foot.gp=ahead?-g.heel*r*r:g.roll*r*r*(2-r)
    tip(pose,foot.gp)
    foot.gz=s+pose.z;foot.gy=pose.y;foot.load=1
    return
  }
  const u=clamp((s<g.off?g.off-s:g.off-s+tau*m.metres)/g.away,0,1)
  const {time,z,y,pitch}=g
  tip(pose,g.roll)
  const spin=g.roll/(g.back-g.off)*g.away
  z[0]=g.off+pose.z;y[0]=pose.y;pitch[0]=g.roll
  const leave=-g.away+(ankle*Math.cos(g.roll)+ball*Math.sin(g.roll))*spin
  tip(pose,-g.heel)
  z[4]=g.strike+pose.z;y[4]=pose.y;pitch[4]=-g.heel
  foot.gz=trace(time,z,Math.min(0,leave)*.6,-g.away*.42,u)
  foot.gp=trace(time,pitch,2.4*(pitch[1]-pitch[0])/time[1],0,u)
  foot.gy=trace(time,y,1.8*(y[1]-y[0])/time[1],-.32*y[3]/(1-time[3]),u)
  // Neither the toes nor the heel may dip under the road on the way.
  tip(pose,foot.gp)
  foot.gy=Math.max(foot.gy,pose.y)
  foot.load=Math.max(1-smoothstep(u,0,.13),smoothstep(u,.86,1))
}

const ease=x=>x*x*(3-2*x)
// Turn the gait into a paw in the world: where it stands, what it braces
// against, and which patch of ground it is holding.
function placeFoot(foot,side,m,g,state,other,dt){
  const {run,step,heading,turn,grounded,skid,crouch,skate}=m
  gaitPath(foot,side,m,g)
  const {x:px,z:pz}=state.p,sn=Math.sin(heading),cs=Math.cos(heading)
  const {jog,dash,walk}=m
  const lead=side*m.brace,front=.5+.5*lead
  let x=side*(.151+.094*m.relax+.05*m.focus+.11*m.aboard+(.02*skid+.05*crouch)-
    run*(.026*walk+.03*jog+.052*dash)+(foot.down?0:.03*walk*run*Math.sin(Math.PI*clamp(foot.gy/.15,0,1)*.5)))
  let z=foot.gz*step,y=foot.gy*step,pitch=foot.gp*step
  z+=-.063*side*m.relax+.185*side*m.aboard-side*.15*m.focus+side*.14*m.reach*m.lead
  // Slide on a braced front leg, or behind when he turns on his heel and has
  // to push off the way he came.
  if(skid>.001){
    const reach=front>.5?.31:-.19
    x=lerp(x,x*.72+Math.sin(m.slip)*reach,skid);z=lerp(z,Math.cos(m.slip)*reach+.02,skid)
    const tilt=(front>.5?-.34:.62)*Math.cos(m.slip)
    pitch=lerp(pitch,tilt,skid)
    tip(pose,tilt);y=lerp(y,Math.max(0,pose.y),skid)
  }
  if(crouch>.001){
    const back=1-front
    z=lerp(z,front*.2-back*.27,crouch);pitch+=.72*back*crouch
    tip(pose,.72*back);y+=pose.y*crouch
  }
  // Stand across the wake on two bent legs, left paw leading.
  if(skate>.001){
    x=lerp(x,-.03+.045*side,skate);z=lerp(z,.02+.285*side,skate)
    y=lerp(y,(z-.02)*Math.tan(m.climb)*.72,skate);pitch=lerp(pitch,-.5*m.climb,skate)
  }
  const still=grounded&&m.speed<.12&&run<.35
  const contact=foot.down&&grounded&&run>.58&&!m.reset&&skid<.35
  const swivel=(.19*m.relax+.1*skid+.12*crouch)*side+.15*turn*run+m.focus*(side>0?.62:-.08)+
    m.aboard*(side>0?-.12:-.6)-skate*(side>0?.62:1.24)
  if(m.reset){
    foot.dx=foot.dz=foot.twist=0;foot.still=foot.held=false;foot.move=1
  }else if(contact){
    // Retain the actual contact point through a change in speed or heading.
    // On a sharp pivot, let the paw turn rather than stretching the leg.
    const nx=x,nz=foot.s*step
    if(!foot.held){
      foot.x=px+cs*nx+sn*nz;foot.z=pz-sn*nx+cs*nz;foot.yaw=heading
    }
    const dx=foot.x-px,dz=foot.z-pz
    const errorX=cs*dx-sn*dz-nx,errorZ=sn*dx+cs*dz-nz
    const amount=1-smoothstep(Math.hypot(errorX,errorZ),.073,.211)
    foot.dx=amount*errorX;foot.dz=amount*errorZ
    foot.twist=(clamp(angleDiff(heading,foot.yaw),-.49,.49)-swivel)*amount
  }else if(still){
    // Standing, a paw stays where it is until the body has moved or turned
    // too far from it. Then it takes a small step, one paw at a time.
    if(!foot.still){
      const ax=x+foot.dx,az=z+foot.dz
      foot.x=px+cs*ax+sn*az;foot.z=pz-sn*ax+cs*az;foot.yaw=heading+swivel+foot.twist
      foot.move=1
    }
    const dx=foot.x-px,dz=foot.z-pz
    const errorX=cs*dx-sn*dz-x,errorZ=sn*dx+cs*dz-z,errorYaw=angleDiff(heading+swivel,foot.yaw)
    if(foot.move>=1&&other.move>=1&&(Math.hypot(errorX,errorZ)>.05||Math.abs(errorYaw)>.36)&&
      m.skid<.4&&m.crouch<.3){
      foot.move=0;foot.fromX=errorX;foot.fromZ=errorZ;foot.fromYaw=errorYaw
    }
    if(foot.move<1){
      foot.move=Math.min(1,foot.move+dt/.21)
      const k=1-ease(foot.move),hop=4*foot.move*(1-foot.move)
      foot.dx=foot.fromX*k;foot.dz=foot.fromZ*k;foot.twist=foot.fromYaw*k
      const height=Math.min(1,.35+3*Math.hypot(foot.fromX,foot.fromZ)+.5*Math.abs(foot.fromYaw))
      y+=.07*hop*height;pitch+=.42*Math.sin(tau*foot.move)*(1-foot.move)*height
      if(foot.move===1){
        foot.x=px+cs*x+sn*z;foot.z=pz-sn*x+cs*z;foot.yaw=heading+swivel
      }
    }else{
      foot.dx=errorX;foot.dz=errorZ;foot.twist=errorYaw
    }
  }else{
    foot.dx*=m.release;foot.dz*=m.release;foot.twist*=m.release;foot.move=1
  }
  foot.held=contact;foot.still=still&&!m.reset
  foot.planted=contact&&foot.flat
  x+=foot.dx;z+=foot.dz
  const onRoad=!state.room&&!state.quest?.trip&&grounded
  if(onRoad){
    const floor=elevation(px+cs*x+sn*z,pz-sn*x+cs*z)
    y+=clamp(floor-state.p.y,-.07,.08)
    pitch-=.85*m.grade*(foot.planted||foot.still?1:.5)
  }
  foot.stride=z;foot.raise=y;foot.spread=side*x-.151
  foot.pitch=pitch;foot.swivel=swivel+foot.twist
  if(!grounded||still)foot.load=1
}

export function strideController(){
  const previous=v()
  const drive=spring(25,.7),bank=spring(28,.79),compress=spring(29,.59)
  const twist=spring(20,.69),brush=spring(14,.62),coat=spring(17,.69)
  const clothLag=spring(27,.72),tipLag=spring(19,.64)
  const pullX=spring(23,.72),pullZ=spring(23,.72),slide=spring(24,.92)
  const knees=spring(19,.72),surge=spring(15,.6),rock=spring(11.5,.3),pivot=spring(44,.94)
  // The three gaits as the trunk and arms feel them, a moment behind the paws.
  const airborne=spring(26,1),legs=spring(26,1)
  const beats=[spring(30,1),spring(30,1),spring(30,1)]
  const m={feet:[{},{}],beat:[0,0,0],heading:null,phase:0,sway:0,run:0,lean:0,fly:0,skate:0,glide:0,focus:0,
    aboard:0,transfer:0,relax:1,lift:0,lead:1,reach:0,brace:1,
    // Which of the three gaits this pace belongs to, and how far the paws
    // have left their resting stance.
    walk:1,jog:0,dash:0,step:0,speed:0,
    // Acceleration in his own frame (left, forward), the direction he is
    // still sliding in, the skid itself, how the trunk rocks on after it and
    // the slope ahead.
    pullX:0,pullZ:0,slip:0,skid:0,recoil:0,grade:0,
    // Seconds in the air, since touchdown and since the second jump. `hit`
    // is how hard the last landing was, `crouch` how deep he still kneels.
    aloft:0,landed:9,since:9,hit:0,crouch:0,
    // Riding: the angle of the wake underfoot and the push of its dips.
    climb:0,heave:0}
  const mixGait=gaitMixer()
  let room,facing=0,pace=0,cruise=0,wasGrounded=false,wasJumping=false
  let launchSide=1,second=false,rotation=1,cadence=0,coast=0
  let fastX=0,fastZ=0,slowX=0,slowZ=0,rise=0,trend=0,falling=0,kneel=0,sliding=0
  return (dt,state)=>{
    const {p,yaw,vel}=state,trip=state.quest?.trip
    const dx=p.x-previous.x,dz=p.z-previous.z,travel=Math.hypot(dx,dz),climbed=p.y-previous.y
    const reset=m.heading===null||state.room!==room||travel>.35+dt*40||Math.abs(climbed)>.6+dt*70
    const rooftop=trip?.phase==='cruise',grounded=state.ground&&!rooftop&&!state.ride
    m.reset=reset;m.grounded=grounded
    previous.copy(p);room=state.room
    // Come round on a spring. A pivot winds up and unwinds instead of
    // snapping to its full speed, and still takes no longer than a stride.
    facing=reset?yaw:facing+angleDiff(facing,yaw)
    const delta=reset?0:facing-m.heading
    m.heading=pivot(facing,dt,reset)
    // Velocity is still nonzero while pushing against a wall. Only actual
    // displacement can turn the walk cycle, even while holding sprint.
    // Keep the length of a running stride in flight. The first footfall
    // after a long jump should not start from a standstill again.
    const jumping=!state.ground&&!state.ride
    const moving=grounded||(jumping&&!trip)
    const speed=reset||!moving?0:Math.min(travel/Math.max(1e-5,dt),12.5)
    m.speed=speed
    const previousPace=pace
    pace=reset?0:damp(pace,speed,23,dt)
    const accel=!reset&&grounded&&wasGrounded?clamp((pace-cruise)/3.7,-1,1):0
    cruise=reset||!moving?0:damp(cruise,pace,6.5,dt)
    const force=drive(accel,dt,reset)
    // One leg takes the whole skid. Choosing again halfway through would throw
    // the paws past each other.
    if(m.brake<.05&&force<=-.05&&m.skid<.02&&m.crouch<.02)m.brace=Math.sin(m.phase)>=0?1:-1
    m.push=clamp(force,0,1);m.brake=clamp(-force,0,1)
    // The same two filters on the velocity itself. Their difference is the
    // push he has to lean into, whichever way it points: ahead on a start,
    // back on a stop, inward through a bend, and all of it on a pivot.
    const go=reset||!moving?0:Math.min(1,12.5*dt/Math.max(1e-6,travel))/Math.max(1e-5,dt)
    fastX=reset?0:damp(fastX,dx*go,23,dt);fastZ=reset?0:damp(fastZ,dz*go,23,dt)
    const accelX=(fastX-slowX)/3.7,accelZ=(fastZ-slowZ)/3.7,much=grounded&&wasGrounded?1/Math.max(1,Math.hypot(accelX,accelZ)):0
    const fast=Math.hypot(fastX,fastZ),slow=Math.hypot(slowX,slowZ)
    slowX=reset||!moving?0:damp(slowX,fastX,6.5,dt);slowZ=reset||!moving?0:damp(slowZ,fastZ,6.5,dt)
    const worldX=pullX(accelX*much,dt,reset),worldZ=pullZ(accelZ*much,dt,reset)
    const sn=Math.sin(m.heading),cs=Math.cos(m.heading)
    m.pullX=clamp(cs*worldX-sn*worldZ,-1,1);m.pullZ=clamp(sn*worldX+cs*worldZ,-1,1)
    // Turning back, he is soon faster the new way than he still slides the
    // old. Let him finish the slide he began, it must not swing round with him.
    if(slow>.6&&(slow>fast||m.skid<.02))sliding=Math.atan2(slowX,slowZ)
    m.slip=angleDiff(m.heading,sliding)
    m.skid=clamp(slide(reset||!grounded||!wasGrounded?0:clamp((slow-fast-2)/3,0,1),dt,reset),0,1)
    m.recoil=clamp(rock(Math.max(m.skid,.5*m.brake),dt,reset),-1,1)
    m.turn=clamp(bank(reset?0:clamp(.84*delta+.74*state.bank,-1,1),dt,reset),-1,1)
    m.follow=twist(m.turn,dt,reset)
    m.swish=brush(m.turn,dt,reset)
    m.flutter=coat(m.turn,dt,reset)
    m.settle=compress(reset?0:state.impact,dt,reset)
    m.pace=smoothstep(pace,1.9,8.2)
    m.walk=1-smoothstep(pace,3.4,6.6)
    m.dash=smoothstep(pace,8.1,12.1)
    m.jog=1-m.walk-m.dash
    m.release=Math.exp(-39*dt)
    m.metres=strideLength(pace)
    // Integrate speed / stride length while the cadence catches up.
    // This keeps a takeoff on the same foot across different refresh rates.
    const elapsed=dt+Math.log(m.metres/strideLength(previousPace))/23
    // Count only the part of the frame he spent on the ground. A takeoff or
    // a landing falls somewhere inside it, and how high he is says where.
    let share=grounded&&wasGrounded?1:0
    if(jumping&&wasGrounded&&climbed>0&&vel.y>0)share=clamp(1-climbed/(vel.y*dt),0,1)
    else if(grounded&&wasJumping&&falling>0)share=clamp(1+climbed/(falling*dt),0,1)
    // The paws stop with the ground. His shoulders and arms do not, so let
    // their share of the stride coast on while it fades out.
    if(reset)m.phase=coast=cadence=0
    else{
      if(share>0){
        cadence=speed*elapsed/strideLength(speed)/Math.max(1e-5,dt)
        m.phase=(m.phase+share*cadence*dt)%(tau*2)
      }
      if(share===1)coast=damp(coast,0,20,dt)
      else{
        const fall=Math.exp(-6*(1-share)*dt)
        coast+=cadence*(1-fall)/6;cadence*=fall
      }
    }
    m.sway=m.phase+coast
    const blend=(key,target,rate)=>m[key]=reset?target:damp(m[key],target,rate,dt)
    blend('run',grounded?smoothstep(speed,.15,3.2):0,grounded?19:15)
    // Turning back on his heel passes through a standstill for a moment. The
    // stride must not collapse and spring open again for that.
    blend('step',grounded?smoothstep(Math.max(speed,pace),.05,.9):0,grounded?24:15)
    const carry=jumping&&!trip ? .35*m.pace : 0
    blend('lean',(state.sprint||0)*Math.max(m.run,carry),12)
    blend('skate',state.ride?1:0,12)
    blend('focus',state.aim?1:0,12)
    blend('aboard',rooftop?1:0,9)
    blend('transfer',state.transfer||0,18)
    blend('glide',state.luna?.gliding?1:0,12)
    blend('lift',clamp(vel.y/10,-1,1),16)
    m.beat[0]=beats[0](m.run*m.walk,dt,reset)
    m.beat[1]=beats[1](m.run*m.jog,dt,reset)
    m.beat[2]=beats[2](m.run*m.dash,dt,reset)
    m.rest=grounded&&!state.aim&&speed<.12
    blend('relax',m.rest?1:0,m.rest?4.5:14)
    const road=grounded&&!state.room&&!trip
    blend('grade',road?clamp((elevation(p.x+.45*sn,p.z+.45*cs)-elevation(p.x-.45*sn,p.z-.45*cs))/.9,-.5,.5):0,9)
    // Measure the wake from the ride itself. A dip pushes up through his
    // knees and a crest lets them go.
    const up=reset||!state.ride?0:climbed/Math.max(1e-5,dt)
    rise=reset||!state.ride?0:damp(rise,up,20,dt)
    m.heave=surge(state.ride?clamp((rise-trend)/2.6,-1,1):0,dt,reset)
    trend=reset||!state.ride?0:damp(trend,rise,5,dt)
    blend('climb',state.ride?Math.atan2(rise,Math.max(4,travel/Math.max(1e-5,dt))):0,10)
    // A spent jump stays latched through a glide or a ride on a wake.
    // Leave time for the paws to reach down after the turn.
    if(reset||!state.airJumped){second=false;rotation=1}
    if(jumping&&(reset||!wasJumping))launchSide=Math.cos(m.phase)>=0?1:-1
    if(jumping&&state.airJumped&&!second){
      second=true;rotation=0;m.since=0
    }
    m.since=second?m.since+dt:9
    if(rotation<1){
      const duration=state.room ? .405 : .49
      const remaining=landingTime(state)+dt-.075
      const rate=Math.max(1/duration,(1-rotation)/Math.max(.055,remaining))
      rotation=Math.min(1,rotation+dt*Math.min(rate,4.2))
    }
    if(jumping)m.lead=launchSide*(second?1-2*smoothstep(rotation,.055,.52):1)
    const pulse=(a,b,c)=>smoothstep(rotation,a,b)*(1-smoothstep(rotation,b,c))
    m.coil=pulse(0,.19,.55)
    m.sweep=pulse(.54,.81,1)
    m.flip=second?flipAngle(rotation):0
    m.fold=smoothstep(rotation,.02,.25)*(1-smoothstep(rotation,.56,.94))
    // Drive both springs from angular speed. The waist and tail base
    // lead the loose edges, which can settle even after touchdown.
    m.spin=smoothstep(Math.min(rotation,1-rotation),0,spinRamp)
    m.clothLag=clothLag(m.spin,dt,reset)
    m.tipLag=tipLag(m.clothLag,dt,reset)
    // Remember how fast he came down. The physics keeps only a short pulse
    // that tops out, and a long fall deserves a deeper answer than a hop.
    m.aloft=jumping&&!reset?m.aloft+dt:0
    if(grounded&&wasJumping&&!reset){
      m.landed=0;m.hit=clamp(falling/16,.1,1.25)
      kneel=trip?0:.46*smoothstep(m.hit,.9,1.02)
    }else m.landed=reset?9:m.landed+dt
    falling=jumping?Math.max(0,-vel.y):0
    kneel=reset||!grounded||state.aim||speed>2.2?0:Math.max(0,kneel-dt)
    m.crouch=clamp(knees(smoothstep(kneel,0,.17),dt,reset),0,1.05)
    wasJumping=jumping
    let touch=0
    if(jumping&&vel.y<0){
      if(trip){
        // Transfer is a signed sine arc. The train roof lies well above
        // the ground, so use the arc's last few degrees for landing.
        touch=1-smoothstep(Math.abs(state.transfer),.05,.37)
      }else{
        const height=p.y-(state.room?0:elevation(p.x,p.z))
        touch=1-smoothstep(height/Math.max(2,-vel.y),.015,.14)
      }
    }
    blend('reach',touch,26)
    // He gathers for the flight and leaves it on a spring. A plain fade starts
    // at its full speed, and his paws jumped as he stepped off a ride.
    m.fly=airborne(jumping?1:0,dt,reset)
    // A late air jump can start with both soles already reaching down.
    // Ease back into flight from that exact pose, keeping the landing exact.
    const held=jumping?m.fly*(1-touch):0
    m.legFlight=Math.min(held,legs(1,dt,reset))
    if(m.legFlight<legs.value)legs(m.legFlight,0,true)
    m.tuck=m.legFlight*(1-m.glide)
    m.apex=m.tuck*(1-smoothstep(Math.abs(m.lift),.025,.62))
    m.extend=m.tuck*m.lift
    wasGrounded=grounded
    const g=mixGait(m),[right,left]=m.feet
    placeFoot(right,-1,m,g,state,left,dt);placeFoot(left,1,m,g,state,right,dt)
    return m
  }
}
