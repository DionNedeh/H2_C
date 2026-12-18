import {MathUtils} from 'three'
import {v,angleDiff,tau} from './motion.js'
import {elevation} from './land.js'

const {clamp,damp,smoothstep,lerp}=MathUtils

// Exact solution for a damped spring over one frame. Use separate response
// times for the weight of the body and the loose ends of the costume.
function spring(rate,drag){
  const decay=rate*drag,omega=Math.sqrt(rate*rate-decay*decay)
  let x=0,velocity=0
  return (goal,dt,reset=false)=>{
    if(reset){velocity=0;return x=goal}
    const offset=x-goal,loss=Math.exp(-decay*dt)
    const c=Math.cos(omega*dt),s=Math.sin(omega*dt)/omega
    x=goal+loss*(offset*c+(velocity+decay*offset)*s)
    velocity=loss*(velocity*c-(decay*velocity+rate*rate*offset)*s)
    return x
  }
}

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

// A stance travels backwards at the speed of the ground. The free paw
// follows the same tangent at release and strike, with a high heel on the
// way back and a low, reaching arc coming forward.
function footPath(foot,side,m,state){
  const {phase,metres,run,pace,heading,lean,turn,brake,grounded}=m
  const theta=Math.atan2(side*Math.sin(phase),-side*Math.cos(phase))
  const length=.19+.049*pace,contact=length/metres
  const stance=Math.abs(theta)<=contact
  let z=theta*metres,y=0,pitch=0
  if(!stance){
    const arc=tau-2*contact
    const u=((tau-theta-contact)%tau)/arc
    const heel=.155,reach=.206
    const back=length+.042+.078*pace+.04*lean,front=length+.04+.059*pace+.036*lean
    if(u<heel){
      const f=u/heel
      z=-lerp(length,back,smoothstep(f,0,1))-metres*arc*heel*f*(1-f)**2
    }else if(u>1-reach){
      const f=(1-u)/reach
      z=lerp(length,front,smoothstep(f,0,1))+metres*arc*reach*f*(1-f)**2
    }else z=lerp(-back,front,smoothstep(u,heel,1-reach))
    const recovery=smoothstep(u,0,.41)*(1-smoothstep(u,.41,1))
    y=(.112+.127*pace+.067*lean)*recovery
    pitch=(.46+.37*pace)*smoothstep(u,0,.35)*(1-smoothstep(u,.35,.7))-.24*Math.sin(Math.PI*smoothstep(u,.59,1))
    // The toes are 21 cm ahead of the ankle. Delay the roll until the
    // back of the paw has lifted enough to clear the road.
    pitch=clamp(pitch,-y*6.6,y*4.5)
  }
  const {x:px,z:pz}=state.p,sn=Math.sin(heading),cs=Math.cos(heading)
  let x=side*(.151+.094*m.relax+.046*m.focus+.11*m.aboard+.04*brake-.031*run)
  z=z*run+.027*run-.057*m.skate*side-.063*side*m.relax-.109*side*m.aboard
  z+=side*(.122*brake*m.brace+.093*m.reach*m.lead)
  y*=run;pitch*=run
  // Retain the actual contact point through a change in speed or heading.
  // On a sharp pivot, let the paw turn rather than stretching the leg.
  const plant=stance&&grounded&&run>.58&&!m.reset
  if(plant&&!foot.planted){
    foot.x=px+cs*x+sn*z;foot.z=pz-sn*x+cs*z;foot.yaw=heading
  }
  foot.planted=plant
  const swivel=.19*side*m.relax+.15*turn-.53*m.skate
  if(plant){
    const dx=foot.x-px,dz=foot.z-pz
    const errorX=cs*dx-sn*dz-x,errorZ=sn*dx+cs*dz-z
    const amount=1-smoothstep(Math.hypot(errorX,errorZ),.073,.211)
    foot.dx=amount*errorX;foot.dz=amount*errorZ
    foot.twist=(clamp(angleDiff(heading,foot.yaw),-.49,.49)-swivel)*amount
  }else{
    foot.dx=m.reset?0:foot.dx*m.release
    foot.dz=m.reset?0:foot.dz*m.release
    foot.twist=m.reset?0:foot.twist*m.release
  }
  x+=foot.dx;z+=foot.dz
  const onRoad=!state.room&&!state.quest?.trip&&grounded
  if(onRoad){
    const floor=elevation(px+cs*x+sn*z,pz-sn*x+cs*z)
    y+=clamp(floor-state.p.y,-.07,.08)
  }
  foot.stride=z;foot.raise=y;foot.spread=side*x-.151
  foot.pitch=pitch;foot.swivel=swivel+foot.twist
}

export function strideController(){
  const previous=v()
  const drive=spring(25,.7),bank=spring(28,.79),compress=spring(29,.59)
  const twist=spring(20,.69),brush=spring(14,.62),coat=spring(17,.69)
  const clothLag=spring(27,.72),tipLag=spring(19,.64)
  const m={feet:[{},{}],heading:null,phase:0,run:0,lean:0,fly:0,skate:0,glide:0,focus:0,
    aboard:0,transfer:0,relax:1,lift:0,lead:1,reach:0,brace:1}
  let room,pace=0,cruise=0,wasGrounded=false,wasJumping=false
  let launchSide=1,second=false,rotation=1
  return (dt,state)=>{
    const {p,yaw,vel}=state,trip=state.quest?.trip
    const dx=p.x-previous.x,dz=p.z-previous.z,travel=Math.hypot(dx,dz)
    const reset=m.heading===null||state.room!==room||travel>Math.max(2.8,dt*40)||Math.abs(previous.y-p.y)>3.6
    const rooftop=trip?.phase==='cruise',grounded=state.ground&&!rooftop&&!state.ride
    m.reset=reset;m.grounded=grounded
    previous.copy(p);room=state.room
    const delta=reset?0:angleDiff(m.heading,yaw)
    m.heading=reset?yaw:m.heading+delta*(1-Math.exp(-30*dt))
    // Velocity is still nonzero while pushing against a wall. Only actual
    // displacement can turn the walk cycle, even while holding sprint.
    // Keep the length of a running stride in flight. The first footfall
    // after a long jump should not start from a standstill again.
    const jumping=!state.ground&&!state.ride
    const moving=grounded||(jumping&&!trip)
    const speed=reset||!moving?0:Math.min(travel/Math.max(1e-5,dt),12.5)
    const previousPace=pace
    pace=reset?0:damp(pace,speed,23,dt)
    const accel=!reset&&grounded&&wasGrounded?clamp((pace-cruise)/3.7,-1,1):0
    cruise=reset||!moving?0:damp(cruise,pace,6.5,dt)
    const force=drive(accel,dt,reset)
    if(m.brake<.05&&force<=-.05)m.brace=Math.sin(m.phase)>=0?1:-1
    m.push=clamp(force,0,1);m.brake=clamp(-force,0,1)
    m.turn=clamp(bank(reset?0:clamp(.84*delta+.74*state.bank,-1,1),dt,reset),-1,1)
    m.follow=twist(m.turn,dt,reset)
    m.swish=brush(m.turn,dt,reset)
    m.flutter=coat(m.turn,dt,reset)
    m.settle=compress(reset?0:state.impact,dt,reset)
    m.pace=smoothstep(pace,1.9,8.2)
    m.release=Math.exp(-39*dt)
    m.metres=.156+.041*pace
    // Integrate speed / stride length while the cadence catches up.
    // This keeps a takeoff on the same foot across different refresh rates.
    const elapsed=dt+Math.log(m.metres/(.156+.041*previousPace))/23
    if(reset)m.phase=0
    else if(grounded&&wasGrounded)m.phase=(m.phase+speed*elapsed/(.156+.041*speed))%(tau*2)
    const blend=(key,target,rate)=>m[key]=reset?target:damp(m[key],target,rate,dt)
    blend('run',grounded?smoothstep(speed,.15,3.2):0,grounded?19:15)
    const carry=jumping&&!trip ? .35*m.pace : 0
    blend('lean',(state.sprint||0)*Math.max(m.run,carry),12)
    blend('skate',state.ride?1:0,12)
    blend('focus',state.aim?1:0,12)
    blend('aboard',rooftop?1:0,9)
    blend('transfer',state.transfer||0,18)
    blend('glide',state.luna?.gliding?1:0,12)
    blend('lift',clamp(vel.y/10,-1,1),16)
    m.rest=grounded&&!state.aim&&speed<.12
    blend('relax',m.rest?1:0,m.rest?4.5:14)
    // A spent jump stays latched through a glide or a ride on a wake.
    // Leave time for the paws to reach down after the turn.
    if(reset||!state.airJumped){second=false;rotation=1}
    if(jumping&&(reset||!wasJumping))launchSide=Math.cos(m.phase)>=0?1:-1
    if(jumping&&state.airJumped&&!second){
      second=true;rotation=0
    }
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
    m.fold=smoothstep(rotation,.035,.34)*(1-smoothstep(rotation,.56,.94))
    // Drive both springs from angular speed. The waist and tail base
    // lead the loose edges, which can settle even after touchdown.
    m.spin=smoothstep(Math.min(rotation,1-rotation),0,spinRamp)
    m.clothLag=clothLag(m.spin,dt,reset)
    m.tipLag=tipLag(m.clothLag,dt,reset)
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
    blend('fly',jumping?1:0,17)
    // A late air jump can start with both soles already reaching down.
    // Ease back into flight from that exact pose, keeping the landing exact.
    m.legFlight=jumping?Math.min(m.fly*(1-touch),reset?1:damp(m.legFlight??0,1,17,dt)):0
    m.tuck=m.legFlight*(1-m.glide)
    m.apex=m.tuck*(1-smoothstep(Math.abs(m.lift),.025,.62))
    m.extend=m.tuck*m.lift
    wasGrounded=grounded
    footPath(m.feet[0],-1,m,state);footPath(m.feet[1],1,m,state)
    return m
  }
}
