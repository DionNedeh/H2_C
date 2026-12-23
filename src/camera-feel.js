import {MathUtils} from 'three'
import {spring,wander} from './springs.js'

// The weight of the camera. The orbit in look.js decides where the player
// looks and nothing here ever turns it. These are small offsets on top: a
// lens with some mass that trails a start, leads a run, sinks with a landing
// and leans into a flight. All of them are springs, so they meet and part
// without a corner, and every one is at rest in the steady camera.
const {clamp,smoothstep,smootherstep}=MathUtils
const tau=Math.PI*2

export const limits={lead:1,dip:.24,lift:.62,tip:.5,roll:.08,lens:7,pull:2.4,yaw:.56,pitch:.12}
export const dreamAfter=25

// A critically damped pull whose pace can change on the way. Position and
// speed stay continuous, so a slow drift can turn into a quick return.
export function seek(){
  let x=0,velocity=0
  return {
    get value(){return x},
    step(goal,dt,rate){
      const offset=x-goal,push=velocity+rate*offset,fall=Math.exp(-rate*dt)
      x=goal+fall*(offset+push*dt)
      velocity=fall*(velocity-rate*push*dt)
      return x
    },
    // Move the origin, for a part of the offset that something else took over.
    shift(by){x+=by},
    set(value=0){x=value;velocity=0}
  }
}

// How far the lens turns onto somebody and how close it comes, so that Nyx
// and whoever he talks to stand on the two vertical thirds of the picture.
// `free(angle,range)` tells how far back the lens could stand on a side.
const quarter=.8
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
export function twoShot(nyx,other,yaw,{aspect=16/9,lens=49,free=(_,range)=>range}={}){
  const dx=other.x-nyx.x,dz=other.z-nyx.z,apart=Math.hypot(dx,dz)
  const shot={x:dx/2,z:dz/2,turn:0,range:0}
  const across=Math.tan(MathUtils.degToRad(lens/2))*Math.max(.8,aspect)
  const bearing=Math.atan2(dx,dz),now=wrap(yaw-bearing),lean=Math.abs(now)
  // Most views from the side do already. Turn only from straight behind one
  // of them, and then no further than it takes.
  const open=lean<.6?quarter:lean>Math.PI-.6?Math.PI-quarter:lean
  // Stay on the side the camera is on already, unless a wall is there.
  let best=-Infinity
  for(const side of now<0?[-1,1]:[1,-1]){
    const angle=side*open
    const width=apart*Math.abs(Math.sin(angle)),range=clamp(1.5*width/across,3.7,5.6)
    const room=Math.min(range,free(bearing+angle,range))
    if(room<=best+.4)continue
    best=room;shot.turn=wrap(angle-now);shot.range=range
  }
  // Boxed in on both sides. Leave the view alone and only lean in a little.
  if(best<2.3)return Object.assign(shot,{turn:0,range:0,x:dx*.2,z:dz*.2})
  // The nearer one looks further out. Shift the middle until both match.
  const a=yaw+shot.turn,fx=Math.sin(a),fz=Math.cos(a)
  const shift=(dx*fz-dz*fx)*(dx*fx+dz*fz)/(4*shot.range)
  shot.x+=fz*shift*-1;shot.z+=fx*shift
  return shot
}

export function cameraFeel(){
  const out={x:0,z:0,dip:0,lift:0,tip:0,roll:0,lens:0,pull:0,yaw:0,pitch:0,dream:0}
  const slideX=spring(7.2,1),slideZ=spring(7.2,1)
  const dip=spring(13.5,.56),lift=spring(6.6,.96),tip=spring(4,1)
  const roll=spring(4.4,.94),lens=spring(6.2,.76),pull=spring(4.4,1)
  const springs=[slideX,slideZ,dip,lift,tip,roll,lens,pull]
  const drift={yaw:seek(),pitch:seek(),pull:seek(),lens:seek(),dream:seek()}
  let known=false,x=0,y=0,z=0,heading=0,vx=0,vz=0,fall=0,air=0,age=0,grounded=true

  // Forget where Nyx was. The offsets themselves can stay or go.
  function forget(){known=false;vx=vz=fall=air=0}
  function reset(){
    forget()
    for(const s of springs)s(0,0,true)
    for(const d of Object.values(drift))d.set()
    age=0
    for(const key in out)out[key]=0
  }
  // `angle` is the direction of the view and `idle` the time since the player
  // last touched anything. `calm` holds everything at its resting place.
  function step(dt,s,angle,{calm=false,idle=0,small=false}={}){
    const {p}=s
    const travel=known?Math.hypot(p.x-x,p.y-y,p.z-z):0
    // A door, a rescue or the end of a journey is a cut, not a very fast run.
    if(travel>Math.max(2.4,dt*42))forget()
    const wx=known?(p.x-x)/dt:0,wz=known?(p.z-z)/dt:0,rise=known?(p.y-y)/dt:0
    const spin=known?wrap(s.yaw-heading)/dt:0
    x=p.x;y=p.y;z=p.z;heading=s.yaw
    const riding=!!s.ride,aboard=!!s.quest?.trip,gliding=!!s.luna?.gliding
    const live=known&&!calm,scale=(small ? .42 : 1)*(aboard||riding ? .3 : 1)
    if(live){
      // Mass. A sudden start or stop leaves the lens behind for a moment.
      const weight=.5*scale
      slideX.kick(clamp(vx-wx,-9,9)*weight);slideZ.kick(clamp(vz-wz,-9,9)*weight)
      // The arc stretches with the drop, never past what a rescue would cut.
      if(s.ground&&!grounded&&air>.1&&!aboard)dip.kick(-5.6*(small ? .6 : 1)*smoothstep(fall,3.5,19))
    }
    vx=wx;vz=wz
    if(s.ground)air=fall=0
    else{air+=dt;fall=Math.max(0,-rise)}
    grounded=s.ground
    known=true

    // Look ahead of the run. Less of it straight up the street, where Nyx
    // would hide what he runs towards, and most of it to the sides.
    const fx=Math.sin(angle),fz=Math.cos(angle)
    const ahead=wx*fx+wz*fz,across=wz*fx-wx*fz
    const kf=.082*scale*(ahead>0 ? .55 : 1.1),ka=.1*scale
    const gx=live?kf*ahead*fx-ka*across*fz:0,gz=live?kf*ahead*fz+ka*across*fx:0
    const far=Math.max(1,Math.hypot(gx,gz)/(limits.lead*.94))
    out.x=slideX(gx/far,dt);out.z=slideZ(gz/far,dt)
    const reach=Math.hypot(out.x,out.z)/limits.lead
    if(reach>1){out.x/=reach;out.z/=reach}

    // Rise over the top of a second jump and tip down to show the landing.
    const top=live&&s.airJumped&&!s.ground&&!riding?Math.exp(-((rise/6.2)**2)):0
    const sprint=live&&!riding?(s.sprint||0)**2:0,glide=live&&gliding?1:0
    out.dip=clamp(dip(0,dt),-limits.dip,limits.dip)
    out.lift=clamp(lift(.6*top+.12*glide,dt),-limits.lift,limits.lift)
    out.tip=clamp(tip(-.36*glide,dt),-limits.tip,limits.tip)
    const lean=!live?0:riding?clamp(spin/1.15,-1,1)*.078:gliding?clamp(spin/1.7,-1,1)*.066:
      s.ground&&!small?clamp(spin/3,-1,1)*.013*sprint:0
    out.roll=clamp(roll(lean,dt),-limits.roll,limits.roll)

    // Left alone, wander slowly around Nyx as if admiring the evening. The
    // first touch sends everything but the view's direction home again.
    const dreaming=!calm&&idle>=dreamAfter&&known
    age=dreaming?age+dt:0
    const pace=dreaming?.62:4.6,ease=smootherstep(age,0,9)
    drift.yaw.step(dreaming?(small ? .26 : .5)*ease*Math.sin(age*tau/83):0,dt,pace)
    drift.pitch.step(dreaming?ease*(.034-.05*Math.cos(age*tau/59)+.004*wander(age*.4,3)):0,dt,pace)
    drift.pull.step(dreaming?ease*(small ? .25 : 1.05-.45*Math.cos(age*tau/47)):0,dt,pace)
    drift.lens.step(dreaming?-3.2*ease:0,dt,pace)
    out.dream=drift.dream.step(dreaming?1:0,dt,dreaming?.7:5)
    out.yaw=clamp(drift.yaw.value,-limits.yaw,limits.yaw)
    out.pitch=clamp(drift.pitch.value,-limits.pitch,limits.pitch)
    out.lens=clamp(lens(3.1*sprint+3.4*glide,dt)+drift.lens.value,-limits.lens,limits.lens)
    out.pull=clamp(pull(.3*sprint+.6*glide+.45*top,dt)+drift.pull.value,-limits.pull,limits.pull)
    return out
  }
  // The orbit takes over the direction that is on the screen, so the first
  // step after a long rest goes where the picture says it will.
  function release(){
    const {value}=drift.yaw
    drift.yaw.set();out.yaw=0;age=0
    return value
  }
  // A ring in the sky widens the lens for a moment.
  const rush=()=>lens.kick(34)
  return {step,reset,forget,release,rush,out}
}
