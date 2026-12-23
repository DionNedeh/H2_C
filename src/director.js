import {MathUtils,Quaternion,Vector3} from 'three'
import {createOrbit,orbitAngle} from './look.js'
import {cameraBoom,cameraRange,lensHeight,lookout,roomRange,roomShoulder,sidestep,stepAside,stepRoom} from './sight.js'
import {cameraFeel,dreamAfter,seek,twoShot} from './camera-feel.js'
import {forward,flat} from './motion.js'
import {elevation as terrainY} from './land.js'
import {framePortrait} from './resident-framing.js'
import {furniture} from './places.js'
import {clock,shell,prisms} from './almanac.js'
import {pip,conductor,nursery} from './journey.js'

// Everything about where the camera stands. Three layers, from the player
// outwards: the orbit (look.js) obeys the mouse and the sticks, this module
// frames rides, rooms, talks and the opening around it, and camera-feel.js
// adds weight. Only the orbit steers Nyx, so no framing can bend his path.
const {clamp,damp,lerp,smoothstep,smootherstep}=MathUtils
const tellers={Pip:pip,Cato:conductor,Nell:nursery}

// Whoever Nyx is talking to, or whatever he is working on. The quiet lines
// people say as he passes count only while he stands and listens.
const subject={p:null,kind:''}
const person=(p,kind='person')=>{subject.p=p;subject.kind=kind;return subject}
export function subjectOf(s,said=null){
  const {dialog,speaking}=s.visits,panel=s.voyage?.panel
  if(s.room)return dialog&&furniture[dialog.target]?person(furniture[dialog.target],'bench'):null
  if(panel){
    const {kind}=panel
    if(kind==='finale')return null
    if(panel.person||panel.creature)return person((panel.person||panel.creature).p)
    if(panel.door)return person(panel.door.p,'thing')
    if(kind==='prism')return person(prisms[panel.i].p,'thing')
    if(kind==='song')return person(shell,'thing')
    return ['gears','beats','race'].includes(kind)?person(clock,'thing'):null
  }
  if(s.quest.trip||s.ride||s.aim||!s.ground)return null
  if(s.luna.chat)return person(null,'luna')
  if(s.vel.lengthSq()>.3)return null
  if(speaking)return person(speaking.p)
  return said&&flat(said,s.p)<4.2?person(said):null
}

export function createDirector({camera,player,view,obstacles,walkers=[],clock:time=()=>0,reduced=()=>false,fade=()=>{}}){
  const boom=cameraBoom({obstacles,walkers,slim:true}),roomBoom=cameraBoom({range:roomRange})
  const around=sidestep({obstacles,walkers}),lean=seek(),veer=seek(),stood=new Vector3()
  let still=0,declined=false
  const raise=lensHeight(obstacles,terrainY),climb=lookout(obstacles)
  const orbit=createOrbit(Math.PI,.245),feel=cameraFeel()
  // `yaw` and `pitch` are the orbit blended to the frame on the screen.
  const shot={yaw:Math.PI,pitch:.245,distance:5.37,intro:1,framing:1,stargazing:false,
    title:false,drifting:false,orbit}
  let zoom=shot.distance,boost=0,track=0,vista=0,station=0,previewLift=0,skyTilt=0
  let focusY=player.p.y+1.25,grip=18,room=1
  let rideAngle=0,manual=null,turnTime=-10,idle=0,finalShot=false
  const calm=()=>view.steady||reduced()

  function cut(angle,tilt){
    shot.yaw=angle;shot.pitch=tilt;focusY=player.p.y+1.22
    orbit.reset(angle,tilt)
    rideAngle=0;manual=null
    feel.reset();letGo()
    for(const o of Object.values(opening))o.set()
    stage.key=null;passing=1;room=1
  }
  // Leave every trace of the last shot behind, for a new place.
  function settle(length=shot.distance){
    station=vista=track=boost=previewLift=0
    zoom=length;turnTime=time()
    boom.reset();roomBoom.reset();straighten()
  }
  function straighten(){lean.set();veer.set();still=0;declined=false}
  // No opening, or no more of it.
  function skip(){shot.intro=shot.framing=0}
  // Take over from the last displayed frame, including the Koi arc. The
  // simulation can already be up to a tick ahead of this pose.
  function takeControl(){
    const turned=hold.yaw.value+feel.release()+veer.value
    if(orbit.automatic||rideAngle||turned){
      shot.yaw+=rideAngle+turned;rideAngle=0
      hold.yaw.set();veer.set();stage.free=true
      orbit.reset(shot.yaw,shot.pitch)
    }
    manual=player.ride||player.quest.trip
    turnTime=time()
  }
  function face(angle,tilt){
    takeControl();touch()
    declined=true
    orbit.face(angle,tilt)
  }
  function turn(dx,dy){
    touch();takeControl()
    declined=true
    orbit.turn(dx,dy)
  }
  // Any sign of the player. Walking goes where the picture points, so the
  // orbit adopts a direction that the drift or a talk has turned to.
  function touch(){
    idle=0
    if(feel.out.yaw||veer.value||stage.turned&&!talking())adopt()
  }
  function adopt(){
    const turned=hold.yaw.value+feel.release()+veer.value
    hold.yaw.set();veer.set();stage.turned=false;stage.free=true
    if(!turned)return
    shot.yaw+=turned
    orbit.reset(shot.yaw,shot.pitch)
  }
  const zoomBy=by=>{idle=0;shot.distance=clamp(shot.distance+by,2.94,9.4)}
  // The lens keeps between two simulation poses, like everything else.
  function blend(f){
    shot.yaw=lerp(orbit.previousYaw,orbit.yaw,f)
    shot.pitch=lerp(orbit.previousPitch,orbit.pitch,f)
  }

  // A star or a finished job draws the lens in for a breath, then lets go.
  let wonder=9
  const breath=3.4
  function marvel(){if(wonder>breath)wonder=0}
  function rush(){if(!calm())feel.rush()}
  // Talks and discoveries. `hold` eases towards a framing and away from it.
  const hold={x:seek(),z:seek(),yaw:seek(),pitch:seek(),pull:seek(),lens:seek()}
  const stage={key:null,age:0,free:false,turned:false,shot:null}
  let said=null,saidUntil=0
  const probe=new Vector3(),from=new Vector3()
  const talking=()=>!!(player.voyage?.panel||player.visits?.dialog)
  function letGo(){
    for(const h of Object.values(hold))h.set()
    stage.key=null;stage.turned=stage.free=false
  }
  // A line of dialogue names its speaker first.
  function heard(line){
    const p=tellers[line.split('  ·  ')[0]]
    if(p){said=p;saidUntil=time()+5.5}
  }
  function compose(dt,s,angle){
    if(time()>saidUntil)said=null
    const heard=shot.title?null:subjectOf(s,said),about=calm()?null:heard,key=about&&(about.p||player.luna)
    // Luna looks for a place that leaves this face free. See luna-flight.js.
    s.partner=heard?.kind==='person'?heard.p:null
    if(key!==stage.key){
      stage.key=key;stage.age=0;stage.free=false;stage.shot=null
      if(key&&about.kind==='person'){
        from.copy(s.p).setY(focusY)
        stage.shot=twoShot(s.p,about.p,angle,{aspect:camera.aspect,free:(a,range)=>{
          probe.set(-Math.sin(a)*Math.cos(.16),Math.sin(.16),-Math.cos(a)*Math.cos(.16))
          return cameraRange(from,probe,range,obstacles,walkers)
        }})
        stage.shot.goal=hold.yaw.value+stage.shot.turn
      }
      if(!key){said=null;if(stage.turned)adopt()}
    }
    stage.age+=dt
    // The slow push that says: listen to this.
    const near=key?smootherstep(stage.age,.2,9):0
    let x=0,z=0,yaw=hold.yaw.value,pitch=0,pull=0,lens=0,turning=false
    if(key){
      const {kind,p}=about,two=stage.shot
      if(two){
        x=two.x;z=two.z;lens=-6-2.5*near
        const wanted=two.range?two.range*(1-.085*near):shot.distance*.8
        pull=clamp(wanted-shot.distance,-4.6,1.4)
        if(!stage.free&&two.turn){yaw=two.goal;pitch=.15-shot.pitch;turning=true}
      }else if(kind==='luna'){
        const side=forward(angle-Math.PI/2,probe)
        x=.42*side.x;z=.42*side.z;pull=-.9-.45*near;lens=-5-2*near
      }else{
        const dx=p.x-s.p.x,dz=p.z-s.p.z,far=Math.max(.01,Math.hypot(dx,dz)),part=Math.min(kind==='bench'?.52:.95,far*.3)/far
        x=dx*part;z=dz*part
        pull=(kind==='bench'?-.62:-.45)-.4*near;lens=-4.5-2*near
      }
    }
    stage.turned=turning||stage.turned&&!!key
    const rate=key?2.7:3.8
    hold.x.step(x,dt,rate);hold.z.step(z,dt,rate)
    hold.yaw.step(yaw,dt,2.5);hold.pitch.step(pitch,dt,rate)
    hold.pull.step(pull,dt,rate);hold.lens.step(lens,dt,rate)
  }

  // The title stands beside Nyx. Returning players see him from the front,
  // and the camera swings behind him when they continue.
  const opening={side:seek(),yaw:seek(),pull:seek(),lens:seek()}
  let greet=0
  // A narrow window has no room beside him. The title goes above instead.
  const aside=()=>.92*smoothstep(camera.aspect,1.15,1.7)
  function present(returning){
    shot.title=true
    if(calm())return
    opening.side.set(aside())
    if(!returning)return
    let best=0
    from.copy(player.p);from.y+=1.2
    // Look for the widest view of his face. Doorsteps have a wall behind.
    for(const turn of [2.55,-2.55,2.1,-2.1,1.55,-1.55]){
      const a=shot.yaw+turn
      const range=cameraRange(from,probe.set(-Math.sin(a),.2,-Math.cos(a)),5,obstacles,walkers)
      if(range>best+.6){best=range;greet=turn}
    }
    if(best<3)greet=0
    opening.yaw.set(greet);opening.pull.set(-.55);opening.lens.set(-6)
  }
  function begin(){
    shot.title=false;shot.intro=0;idle=0
  }
  function introduce(dt){
    const on=shot.title&&!calm(),rate=on?5:2.9
    opening.side.step(on?aside():0,dt,rate)
    opening.yaw.step(on?greet:0,dt,rate)
    opening.pull.step(on&&greet?-.55:0,dt,rate)
    opening.lens.step(on&&greet?-6:0,dt,rate)
  }

  // Go from one shot to another in the same room by moving there. The path
  // bows out sideways, so the lens passes Nyx instead of going through him.
  const last={position:new Vector3(),quaternion:new Quaternion(),fov:56}
  const start={position:new Vector3(),quaternion:new Quaternion(),fov:56},side=new Vector3(),turned=new Quaternion()
  let passing=1,passage=1,closeUp=false,age=0,lastRoom=null
  function pass(dt,s){
    if(passing>=1)return
    side.subVectors(camera.position,start.position)
    const way=Math.hypot(side.x,side.z)||1
    // A longer way takes a little longer, so the speed stays easy to follow.
    if(!passing)passage=clamp(.36+.115*way,.55,1.05)
    passing=Math.min(1,passing+dt/passage)
    const e=smootherstep(passing,0,1),bow=Math.sin(Math.PI*e)
    side.set(-side.z/way,0,side.x/way)
    const {position:p}=start,toward=(s.p.x-p.x)*side.x+(s.p.z-p.z)*side.z
    camera.position.lerpVectors(p,camera.position,e).addScaledVector(side,(toward>0?-1:1)*.5*bow)
    turned.copy(camera.quaternion)
    camera.quaternion.copy(start.quaternion).slerp(turned,e)
    camera.fov=lerp(start.fov,camera.fov,e)
  }
  // Nyx leaves the picture when the lens goes past him, and not before.
  let gone=false
  function hides({p},want){
    if(passing>=1)return gone=want
    camera.getWorldDirection(facing)
    const {x,y,z}=camera.position,depth=(p.x-x)*facing.x+(p.y+.9-y)*facing.y+(p.z-z)*facing.z
    return gone=want?gone||depth<.55||passing>.85:gone&&depth<.85&&passing<.85
  }
  function finish(){
    last.position.copy(camera.position);last.quaternion.copy(camera.quaternion);last.fov=camera.fov
    camera.updateProjectionMatrix();camera.updateMatrixWorld()
  }

  const facing=new Vector3(),focus=new Vector3(),offset=new Vector3(),lateral=new Vector3(),step=new Vector3()
  // The keeper's portrait breathes: a slow push over the length of a line.
  function portrait(dt,s){
    framePortrait(camera,s)
    age+=dt
    if(calm())return
    const push=smootherstep(age,.3,11)
    camera.getWorldDirection(facing)
    camera.position.addScaledVector(facing,.2*push)
    camera.fov-=1.6*push
  }
  // Indoor cameras orbit between the trim and the ceiling. At a wall the
  // view rises a little, preserving the line of sight down to Nyx's feet.
  function indoors(dt,s,o){
    const p=s.p,angle=shot.yaw+o.yaw+opening.yaw.value
    focusY=damp(focusY,p.y+1.14,grip,dt)
    const f=forward(angle,facing),center=focus.set(p.x,focusY+o.dip,p.z)
    const extent=clamp((shot.distance+o.pull+hold.pull.value)*.94,2.4,5.76)
    // Offset the shoulder line so Nyx never masks a keeper directly ahead.
    const across=forward(angle-Math.PI/2,lateral)
    center.addScaledVector(across,roomShoulder(p))
    // Leading and leaning in must not carry the pivot through a wall.
    center.x=clamp(center.x+o.x+hold.x.value,-Math.max(5.4,Math.abs(center.x)),Math.max(5.4,Math.abs(center.x)))
    center.z=clamp(center.z+o.z+hold.z.value,-Math.max(5.4,Math.abs(center.z)),Math.max(5.4,Math.abs(center.z)))
    const incline=clamp(shot.pitch+o.pitch,-.079,1.004)
    const back=offset.copy(f).multiplyScalar(-Math.cos(incline)).setY(Math.sin(incline))
    zoom=roomBoom.step(dt,center,angle,incline,extent,zoom)
    camera.position.copy(center).addScaledVector(back,zoom)
    camera.position.y=clamp(camera.position.y+Math.max(0,2.97-zoom)*1.05+o.lift*.4,.85,5.44)
    camera.lookAt(center.addScaledVector(f,clamp(zoom*.235,.25,1.15)))
    camera.fov=62+Math.max(0,2.54-zoom)*5+o.lens*.7+hold.lens.value
  }
  // How far the lens has gone round whatever stands behind Nyx. Where that is
  // not enough and he stands still, the view turns along too, unless a hand has
  // set it: then it stays until he has walked on. The next key takes it over.
  function detour(dt,{p,vel,aim},target,angle,elevation,length,vehicle){
    const pace=vel.length(),posed=stage.shot?.range&&!stage.free
    still=pace<.2?still+dt:0
    if(declined&&stood.distanceTo(p)>1.5)declined=false
    if(!declined)stood.copy(p)
    const own=vehicle||posed||aim||shot.title||shot.stargazing||shot.framing>.02?0:stepAside.lean
    const more=own&&!calm()&&!stage.key&&!declined&&still>.35&&time()-turnTime>1.1?stepAside.turn:0
    const turned=veer.value,goal=own?around(target,angle-turned,elevation,length,own+more,pace>1.5):0
    // The further round, the more of it the view takes over, so that Nyx comes
    // back towards the middle.
    veer.step(more?Math.sign(goal)*Math.min(more,1.5*Math.max(0,Math.abs(goal)-own)):turned,dt,2)
    return lean.step(clamp(goal-turned,-own,own),dt,3)
  }
  function outdoors(dt,player,o){
    const {steady}=view,t=time()
    const trip=player.quest.trip
    // Once the player pans on a ride, leave them in control through the exit.
    const vehicle=player.ride||trip
    if(!vehicle)manual=null
    const tracking=vehicle&&vehicle!==manual&&!steady
    const direct=trip&&tracking&&t-turnTime>1.2
    const crossing=direct&&trip.phase!=='cruise'
    station=damp(station,crossing?1:0,4,dt)
    if(direct){
      const remote=trip.line&&(trip.returning?trip.phase!=='exit':trip.phase==='exit')
      const angle=crossing?(remote?(trip.line.city.id===1?1.97:2.78):1.02):player.yaw
      orbit.follow(dt,angle,crossing?.18:.296)
    }else if(player.ride&&tracking&&t-turnTime>1.2){
      orbit.follow(dt,player.yaw,.31)
    }else orbit.endFollow()
    const speed=steady?0:player.ride ? .71:Math.min(.35,player.vel.length()/23)+.26*player.sprint
    boost=damp(boost,speed,5.2,dt)
    const p=player.p,{framing}=shot
    focusY=damp(focusY,p.y+1.22,grip,dt)
    // Bank out to a tracking shot mid-flight, then look into the landing.
    const cinematic=player.ride&&tracking&&t-turnTime>.3
    track=damp(track,cinematic?Math.sin(Math.PI*player.ride.u)**2:0,10,dt)
    previewLift=damp(previewLift,player.aim?.hoop ? .165 : 0,9,dt)
    const swing=cinematic?(1.53+clamp(Math.sin(player.yaw-shot.yaw),-.56,.56))*track:0
    rideAngle=orbitAngle(rideAngle,swing,dt,14,3.6)
    if(rideAngle<.0001)rideAngle=0
    const own=shot.yaw+rideAngle+o.yaw+hold.yaw.value+opening.yaw.value+veer.value
    const angle=own+.105*framing
    const f=forward(angle,facing)
    const q=player.quest
    const dx=q.inn.x-p.x,dz=q.inn.z-p.z
    const range=Math.hypot(dx,dz)
    const viewing=smoothstep((dx*f.x+dz*f.z)/Math.max(1,range),.31,.83)
    const shoreView=(1-smoothstep(range,11,34))*viewing
    const still=smoothstep(t-turnTime,.75,1.65)*(1-smoothstep(player.vel.lengthSq(),.04,2.25))
    vista=damp(vista,steady||shot.stargazing||stage.key||player.ride||q.trip?0:shoreView*still,3.7,dt)
    const target=focus.set(p.x,focusY-.094*framing+vista*1.73+o.dip,p.z)
    // Lead with the pivot only as far as the street is clear.
    const lead=Math.hypot(o.x,o.z)
    let share=1
    if(lead>.01){
      step.set(o.x/lead,0,o.z/lead)
      const open=stepRoom(target,step,lead,obstacles,walkers)/lead
      room=Math.min(open,damp(room,open,7,dt));share=room
    }else room=1
    const across=forward(angle-Math.PI/2,lateral),shift=-opening.side.value
    target.x+=o.x*share+hold.x.value+across.x*shift
    target.z+=o.z*share+hold.z.value+across.z*shift
    const elevation=clamp(shot.pitch-.186*track-previewLift-.165*framing-.272*vista+o.pitch+hold.pitch.value,-.5,1.2)
    const back=offset.copy(f).multiplyScalar(-Math.cos(elevation)).setY(Math.sin(elevation))
    const desired=Math.max(2.3,shot.distance+boost*1.12+station*1.58+(player.aim ? .78 : 0)-1.55*framing+.49*track+3.24*vista+
      o.pull+hold.pull.value+opening.pull.value)
    const past=detour(dt,player,target,angle,elevation,desired,vehicle)
    zoom=boom.step(dt,target,angle+past,elevation,desired,zoom)
    // Start rising earlier so the last metre against a wall isn't a pitch kick.
    const close=1.5*(1-smoothstep(zoom,.35,3.3))
    camera.position.copy(target).addScaledVector(back,zoom)
    // The lens steps aside and looks the same way as before.
    if(past){
      step.set(Math.sin(angle)-Math.sin(angle+past),0,Math.cos(angle)-Math.cos(angle+past)).multiplyScalar(Math.cos(elevation)*zoom)
      camera.position.add(step)
    }else step.set(0,0,0)
    const higher=climb(dt,camera.position,zoom,close*1.13+o.lift)*(1-smoothstep(Math.abs(past),.2,.55))
    camera.position.y=raise(dt,camera.position,close*1.13+o.lift+higher,p,player.ground)
    // When a wall pins the lens above the ears, keep a strip of the street
    // ahead in frame. Ease out of the wider lens before normal orbit resumes.
    const tight=1-smoothstep(zoom,.51,3)
    const sight=target.addScaledVector(forward(own,lateral),(1.61-.97*framing+.11*track)*(1-.56*close)+.88*tight+.42*higher).add(step)
    // Turn a little further into the run than the pivot has moved.
    sight.x+=.34*share*o.x;sight.z+=.34*share*o.z
    sight.y+=.3*o.lift+o.tip
    // Tilt from the collision-checked camera, keeping the lens above ground.
    if(skyTilt>.001){
      const rise=Math.hypot(camera.position.x-sight.x,camera.position.z-sight.z)*.53
      sight.y=lerp(sight.y,camera.position.y+rise,skyTilt)
    }
    camera.lookAt(sight)
    if(o.roll)camera.rotateZ(o.roll)
    camera.fov=56+boost*8+previewLift*18-5*framing+9.5*vista+11*tight+o.lens+hold.lens.value+opening.lens.value
  }

  // Place the camera for this frame. `s` is the pose between two simulation
  // steps. Afterwards `s.portrait` tells whether the lens has gone past Nyx.
  function update(dt,s){
    const {steady}=view,quiet=calm()
    const panel=player.voyage.panel
    const reveal=panel?.kind==='finale'&&panel.index>=3
    s.portrait=false;s.framed=s.partner=null;s.lens=camera.position
    if(reveal!==finalShot){
      finalShot=reveal
      boom.reset();feel.forget()
      fade()
    }
    if(reveal){
      const rise=steady?1:smootherstep(9-player.voyage.flare,0,6)
      camera.position.set(9.5,6.11+rise*1.3,4.76+rise*1.8)
      camera.lookAt(6.9,7.51+rise*2.64,-8.4)
      camera.fov=58
      finish();return
    }
    skyTilt=damp(skyTilt,shot.stargazing?1:0,shot.stargazing?4:9,dt)
    shot.framing=damp(shot.framing,steady?0:shot.intro,3.32,dt)
    const small=!!s.room
    // Follow the ground closely and a jump lazily. Changing between the two
    // on the very frame of a landing would tug at the horizon.
    const wanted=s.ground||!small&&s.ride?small?17:18:8.7
    grip=quiet?wanted:damp(grip,wanted,16,dt)
    const still=s.ground&&!s.ride&&!s.aim&&!s.quest.trip&&!shot.stargazing&&!talking()&&!s.luna.chat&&!stage.key&&
      !s.visits.post&&!s.voyage?.run&&!['music','choose'].includes(s.quest.stage)&&s.vel.lengthSq()<.05
    idle=still?idle+dt:0
    // He can set off without a new key, once one of two opposite ones is let go.
    // He goes where the orbit points, so it has to take over what turned meanwhile.
    if((veer.value||feel.out.yaw)&&s.ground&&!s.ride&&!s.quest.trip&&s.vel.lengthSq()>.04)adopt()
    const o=feel.step(dt,s,shot.yaw,{calm:quiet,small,idle:shot.title&&!shot.framing?dreamAfter:idle})
    shot.drifting=o.dream>.5&&!shot.title
    wonder+=dt
    const awe=quiet||wonder>breath?0:Math.sin(Math.PI*(wonder/breath)**.6)**2
    o.pull-=.4*awe;o.lens-=3*awe
    introduce(dt)
    compose(dt,s,shot.yaw+o.yaw+hold.yaw.value)
    const want=small&&['host','guest'].includes(s.visits.dialog?.target)
    if(want!==closeUp){
      closeUp=want;age=0
      if(!quiet&&small&&lastRoom===s.room){
        start.position.copy(last.position);start.quaternion.copy(last.quaternion);start.fov=last.fov
        passing=0
      }
    }
    lastRoom=s.room
    if(want)portrait(dt,s)
    else if(small)indoors(dt,s,o)
    else outdoors(dt,s,o)
    pass(dt,s)
    s.portrait=hides(s,want)
    // Whoever comes close to the lens or stands in front of Nyx makes room,
    // except for somebody this shot was composed around.
    s.framed=stage.shot?.range&&!stage.free?stage.key:null
    // The talk is over before the lens is back behind Nyx. Whoever sat for
    // the portrait stays its subject until then.
    if(want)s.sitter=s.visits.dialog.target
    finish()
  }
  Object.assign(shot,{cut,settle,skip,face,turn,touch,zoomBy,blend,update,heard,present,begin,marvel,rush,
    zoomTo(d){shot.distance=zoom=d}})
  // Whether the player has taken the camera on this ride, and the direction
  // on the screen including every offset.
  return Object.defineProperties(shot,{steered:{get:()=>manual},
    shown:{get:()=>shot.yaw+rideAngle+feel.out.yaw+hold.yaw.value+veer.value}})
}
