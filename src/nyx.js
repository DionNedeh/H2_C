import * as T from 'three'
import {queueRig} from './rig-batches.js'
import {localLights,pavingRelief} from './lamplight.js'
import {joint} from './art.js'
import {v,clamp,damp,angleDiff,tau} from './motion.js'
import {portrait} from './portrait.js'
import {tailoring,limbs,skyClasp} from './tailoring.js'
import {batchRig} from './groom.js'
import {strideController,tiptoe} from './stride.js'
import {blankPose,follower,copier,posture,gait,tuckIn} from './poses.js'
import {director} from './acting.js'
import {makeTail,bindHem,skinPart,followThrough} from './follow.js'
export {bindHem}

// The end of his brush shines in its own colour. Whatever lamps stand over it
// as well, the sum must stay violet and pink: it closes in on a ceiling instead
// of running past it, and green, which alone can turn it white, stays behind.
// Only the brightest hairs keep a pale heart. The colour of a hair thinner than
// a pixel can fall below zero at its edge, so that is mended first.
const lantern=`{
            outgoingLight=max(outgoingLight,vec3(0.));
            float top=max(outgoingLight.r,outgoingLight.b);
            float held=top>.7?.7+.42*(1.-exp((.7-top)/.42)):top;
            outgoingLight*=held/max(top,1e-4);
            outgoingLight.g=min(outgoingLight.g,held*mix(.27,.55,smoothstep(1.2,3.,top)));
          }`
function shade(root,moonLight){
  // Share one shader per surface type. Small fibres use the unflipped skin
  // normal on both sides, so the face stays soft as the camera orbits.
  const materials=new Map()
  root.traverse(m=>{
    if(!m.isMesh||!m.material.isMeshStandardMaterial)return
    const hair=!!m.userData.fibres,plume=!!m.userData.dynamic
    m.castShadow=!hair
    const old=m.material
    if(!materials.has(old)){
      const next=old.clone()
      next.onBeforeCompile=shader=>{
        old.onBeforeCompile(shader)
        localLights(shader)
        if(old.bumpMap&&old.map===old.bumpMap)pavingRelief(shader)
        // A local, warm bounce from the floating companion. It affects only
        // Nyx and fades before the other side of his body.
        shader.uniforms.nyxCrescentLight={value:moonLight}
        shader.fragmentShader='uniform vec3 nyxCrescentLight;\n'+shader.fragmentShader
        if(hair)shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
          #include <normal_fragment_maps>
          normal*=gl_FrontFacing?1.:-1.;
        `)
        shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
          vec3 eyeDir=normalize(vViewPosition);
          float edge=clamp(1.-abs(dot(normal,eyeDir)),0.,1.);
          float fresnel=pow(edge,${hair?'2.7':'3.7'});
          float gate=.21+.79*smoothstep(-.51,.42,normal.y-.22*normal.x);
          vec3 sheen=mix(vec3(.217,.052,.59),vec3(.98,.325,.89),smoothstep(.0,.91,normal.y));
          float rim=smoothstep(.09,.87,abs(normal.x+.24*normal.y));
          float scatter=pow(edge,1.6);
          outgoingLight+=vec3(.39,.072,.72)*rim*scatter*${hair?'1.42':'.57'};
          outgoingLight+=fresnel*sheen*gate*${hair?'1.26':'.56'};
          vec3 toMoon=nyxCrescentLight+vViewPosition;
          float d2Moon=dot(toMoon,toMoon);
          float gold=(1.-smoothstep(.03,.62,d2Moon))*max(0.,dot(normal,toMoon))*inversesqrt(d2Moon+.0025);
          outgoingLight+=gold*(vec3(.069,.024,.005)+diffuseColor.rgb*vec3(.39,.17,.044));
          ${plume?lantern:''}
          #include <opaque_fragment>`)
      }
      next.customProgramCacheKey=()=>'nyx-'+Number(hair)+Number(plume)
      materials.set(old,next)
    }
    m.material=materials.get(old)
  })
}
const ankle=.078,fold=.2,taut=.96,soften=.03
const joint3=v(),pivot=v()
// Solve the leg in body space from a floor-relative ankle target. Compensate
// for roll, crouch and yaw before bending the knee, then set the sole level
// with the floor or tipped by `pitch`, `swivel` and `roll`. `air` fades the
// whole leg into the free pose in `limb`, `length` is the share of its reach
// where the knee begins to resist straightening, and `knee` turns it out.
export function footSolver(body){
  const target=v(),inverse=new T.Quaternion(),sole=new T.Quaternion(),toe=new T.Euler(),loose=new T.Quaternion()
  const kneeward=v(),side=v(),own=new T.Matrix4(),want=new T.Matrix4(),free=new T.Euler(0,0,0,'ZXY')
  return ({leg,shin,paw,s},stride,raise,spread,air=0,pitch=0,swivel=0,roll=0,length=1,knee=0,limb=null)=>{
    inverse.copy(body.quaternion).invert()
    target.set(s*(.151+spread)-body.position.x,ankle+raise-body.position.y,stride-body.position.z)
      .applyQuaternion(inverse).divide(body.scale).sub(leg.position)
    // A knee folds only so far, and it never snaps straight. Ease into the last
    // centimetres of the reach instead. Where a high heel comes too close to
    // the hip it is led round it, mostly from below, and never let go of at a
    // corner.
    const near=target.length(),most=-2*shin.position.y,spare=near-fold+.05
    if(spare<.1){
      const apart=fold+(spare>0?spare*spare/.2:0)
      target.y-=.8*(apart-near);target.multiplyScalar(apart/Math.max(1e-6,target.length()))
    }
    const far=target.length()/most,slack=1-length
    const span=far>length&&slack?length+slack*(1-Math.exp((length-far)/slack)):far
    const bend=2*Math.acos(clamp(span,0,1))
    // The knee always points a quarter turn ahead of the ankle, seen from the
    // side: forward from a straight leg, up from one that is kicked out. That
    // holds all the way from a trailing leg to a knee against the chest.
    target.normalize()
    kneeward.set(0,target.z,-target.y).normalize()
    if(knee)kneeward.applyAxisAngle(target,-knee)
    want.makeBasis(target,kneeward,side.crossVectors(target,kneeward))
    const c=Math.cos(bend/2),sn=Math.sin(bend/2)
    own.set(0,-c,-sn,0, 0,-sn,c,0, -1,0,0,0, 0,0,0,1)
    leg.quaternion.setFromRotationMatrix(want.multiply(own))
    shin.rotation.x=bend
    if(air>0){
      leg.quaternion.slerp(loose.setFromEuler(free.set(-limb.thigh,0,s*limb.spread)),air)
      shin.rotation.x=T.MathUtils.lerp(bend,limb.knee,air)
    }
    toe.set(pitch,swivel,roll)
    sole.copy(body.quaternion).multiply(leg.quaternion).multiply(shin.quaternion).invert()
    paw.quaternion.setFromEuler(toe).premultiply(sole)
    // Off the ground the foot hangs from the shin instead.
    if(air>0)paw.quaternion.slerp(loose.setFromEuler(toe.set(limb.point,0,0)),air)
  }
}
// Bring a wrist to a point in front of the ribs, elbow down and out. The arm
// keeps its swinging pose and is only led to the solved one by `hold`.
function armSolver(){
  const reach=v(),along=v(),elbowOut=v(),side=v(),pole=v()
  const own=new T.Matrix4(),want=new T.Matrix4(),solved=new T.Quaternion()
  return ({arm,elbow,wrist,s},p)=>{
    const upper=-elbow.position.y,fore=-wrist.position.y
    reach.set(p.hx,p.hy,p.hz).sub(arm.position)
    const d=clamp(reach.length(),.16,(upper+fore)*.995)
    const flex=Math.PI-Math.acos(clamp((upper*upper+fore*fore-d*d)/(2*upper*fore),-1,1))
    // The straight line from shoulder to wrist, first as the bent arm holds
    // it and then as it should be, with the elbow on the same side of both.
    along.set(0,-upper-fore*Math.cos(flex),fore*Math.sin(flex)).normalize()
    elbowOut.set(0,-1,0).addScaledVector(along,along.y).normalize()
    own.makeBasis(along,elbowOut,side.crossVectors(along,elbowOut))
    along.copy(reach).normalize()
    pole.set(s*.75,-.72,-.32)
    elbowOut.copy(pole).addScaledVector(along,-pole.dot(along)).normalize()
    want.makeBasis(along,elbowOut,side.crossVectors(along,elbowOut))
    solved.setFromRotationMatrix(want.multiply(own.transpose()))
    const w=clamp(p.hold,0,1)
    arm.quaternion.slerp(solved,w)
    elbow.rotation.set(T.MathUtils.lerp(elbow.rotation.x,-flex,w),0,elbow.rotation.z*(1-w))
  }
}
// How far the hips must come down for a leg to reach the ground it stands on.
function slack(body,rig,foot,share){
  joint3.set(rig.leg.position.x,0,0).multiply(body.scale).applyQuaternion(body.quaternion)
  const x=rig.s*(.151+foot.spread)-pivot.x-joint3.x,z=foot.stride-pivot.z-joint3.z
  const limit=taut*.558*Math.min(1,body.scale.y),high=pivot.y+joint3.y-ankle-foot.raise
  // They start to go a little before they must, or every stride would knock.
  const short=high-Math.sqrt(Math.max(.03,limit*limit-x*x-z*z))+soften
  return (short<0?0:short<2*soften?short*short/(4*soften):short-soften)*share
}
// Split the rigid coat at the waist. The skirt and legs inherit the pelvis,
// the cuffs and collar follow the ribs, and the vest bends between them.
export function bindSpine(body,head,limbs){
  const waist=new T.Bone(),chest=new T.Bone()
  body.name='Nyx pelvis';chest.name='Nyx chest'
  body.add(waist);waist.add(chest);chest.position.y=.86
  function carry(o){chest.add(o);o.position.y-=chest.position.y}
  carry(head)
  for(const {arm} of limbs)carry(arm)
  chest.updateWorldMatrix(true,false)
  const skeleton=new T.Skeleton([waist,chest])
  const blend=(weights,i,y)=>{
    const w=T.MathUtils.smoothstep(y,.884,1.135)
    weights.setXYZW(i,1-w,w,0,0)
  }
  for(const part of [...body.children]){
    if(!part.isMesh)continue
    part.geometry.computeBoundingBox()
    const {min,max}=part.geometry.boundingBox
    if(min.y>=1.135)carry(part)
    else if(max.y>.884)skinPart(body,part,skeleton,blend)
  }
  return chest
}
export function createNyx(scene){
  const root=joint(scene),roll=joint(root),body=joint(roll)
  roll.name='Nyx somersault'
  const {head,ears,locks,expression}=portrait(body),tail=makeTail(body)
  const {cloth,tails:panels}=tailoring(body)
  const components=[-1,1].map(s=>limbs(body,cloth,s))
  tail.root.name='Nyx tail'
  for(const {s,paw,wrist} of components){
    paw.name=s<0?'Nyx right paw':'Nyx left paw'
    wrist.name=s<0?'Nyx right wrist':'Nyx left wrist'
  }
  const plantFoot=footSolver(body)
  batchRig(root,{unmappedFur:true})
  const chest=bindSpine(body,head,components)
  const follow=followThrough({tail,ears,locks,tails:panels.map(bindHem)})
  const moonLight=v(25,25,25)
  shade(root,moonLight)
  // Nyx's coat and fur have some 36 triangles for every pixel of shadow.
  queueRig(body,{shadowCell:.02})
  const clasp=skyClasp(chest)
  const sample=strideController(),lead=armSolver()
  const goal=blankPose(),chase=follower(goal),now=blankPose(),copy=copier(chase.pose,now)
  const stage=director(goal)
  const hand=v()
  const upright=v(0,1,0),tilt=new T.Quaternion()
  const gaze=new T.Quaternion(),spine=new T.Quaternion(),face=new T.Euler(0,0,0,'YXZ')
  const line=v(),flow=v(),step={y:0,z:0}
  const c={pose:0,working:0,attend:0,reply:0,hearing:0,syllable:0,stance:0,shift:0,calm:0,wait:0,tool:0,bend:0}
  const scene3={reset:false,rest:false,steady:false,talking:false,hearing:false,age:0,cheer:0}
  const told={focus:0,lean:0,fly:0,drift:0,turn:0,pose:0,attend:0,lookUp:0,working:0,syllable:0,
    smile:0,wonder:0,effort:0,sleepy:0,wince:0,gazeX:0,gazeY:0}
  const trailing={breath:0,drift:0,bounce:0,drive:0,beat:0,working:0,listen:0,lookUp:0,attend:0,
    perk:0,droop:0,wag:0,hush:0,act:''}
  let toolAngle=0,lookUp=0,joy=0,sunk=0
  // How far the drawn arc bows to one side, as a share of the most it can.
  function bow(aim){
    const points=aim?.curve?.points
    if(!points)return 0
    const a=points[0],b=points[points.length-1]
    line.subVectors(b,a).setY(0)
    if(line.lengthSq()<.01)return 0
    line.normalize()
    flow.copy(points[2]).add(points[3]).multiplyScalar(.5).sub(a)
    return clamp((flow.x*line.z-flow.z*line.x)/5,-1,1)
  }
  function animate(dt,t,state){
    const m=sample(dt,state)
    const {heading,run,turn,lean,fly,skate,focus,glide,aboard,push,brake,phase}=m
    root.position.copy(state.p);root.rotation.set(0,heading,0)
    if(state.deckUp&&state.quest?.trip?.phase==='cruise'){
      root.quaternion.premultiply(tilt.setFromUnitVectors(upright,state.deckUp))
    }
    // Rotate around the lower ribs in facing space, or around the middle of
    // the ball once he has curled up, which lies further forward. Keep the
    // root on the jump path and lift the hips slightly as the knees come up.
    const angle=m.flip%tau,centre=1.105,fore=.18*m.fold
    const rise=1-Math.cos(angle),swing=Math.sin(angle)
    roll.rotation.x=angle
    roll.position.set(0,centre*rise+fore*swing+.14*m.fold,fore*rise-centre*swing)
    clasp(t,state.voyage?.stage??0,glide,turn)

    // Who is talking, and is it him?
    const luna=state.luna,panel=state.voyage?.panel,who=panel?.lines?.[panel.index]?.[0]
    const speaking=who?who==='Nyx':luna?.speaker==='Nyx'&&luna.voice>0
    const age=(who?panel.time:luna?.age)??0
    const vowel=speaking?clamp(.29+.56*Math.sin(18*age)+.28*Math.sin(29*age),0,1)*(1-T.MathUtils.smoothstep(age,2.2,3.3)):0
    const speaker=who==='Luna'||who==='Nyx'?luna.look:
      state.visits?.speaking?.p||panel?.creature?.p||(luna?.chat?luna.look:null)
    const ease=(key,target,rate)=>c[key]=m.reset?target:damp(c[key],target,rate,dt)
    const aside=speaker?angleDiff(heading,Math.atan2(speaker.x-state.p.x,speaker.z-state.p.z)):0
    const work=state.room&&state.visits?.dialog,active=!!work&&!state.portrait
    ease('reply',speaking?1:0,9);ease('syllable',vowel,29)
    ease('working',active?1:0,10)
    ease('attend',m.rest&&speaker?clamp(aside,-1.05,1.05):0,7)
    ease('hearing',m.rest&&speaker&&!speaking?1:0,6)
    ease('bend',m.focus>.01?bow(state.aim):0,11)
    c.pose=state.title??0
    // Follow the timing needle with the wrist, or turn the clock crown
    // by the same increment as the selected hour.
    const target=work?.kind==='time'?work.needle-.5:work?.kind==='dial'?work.hour*Math.PI/6:Math.sin(t*4.2)*.22
    if(m.reset)toolAngle=0
    toolAngle+=angleDiff(toolAngle,target)*(1-Math.exp(-dt*12));c.tool=toolAngle

    // Decide what he is up to, then draw the pose he is heading for.
    scene3.reset=m.reset;scene3.steady=m.grounded&&m.speed<.35&&!state.aim&&!active&&!c.pose
    scene3.rest=m.rest&&!active&&!c.pose&&!speaker&&!panel&&m.crouch<.05
    scene3.talking=!!(speaking&&speaker&&m.rest);scene3.hearing=!!(speaker&&!speaking&&m.rest&&!active)
    scene3.age=age;scene3.cheer=luna?.cheer??0
    const act=stage.step(dt,scene3)
    c.stance=act.stance;c.shift=act.shift;c.wait=act.wait
    const drift=Math.max(0,1-run-skate-fly-focus-aboard)
    c.calm=drift*(1-c.pose)*(1-c.working)
    posture(goal,m,t,c)
    stage.apply()
    // Find Luna, wherever the camera has sent her.
    const seen=goal.cue.luna
    if(seen>0&&luna?.look){
      const {x,y,z}=luna.look,yaw=angleDiff(heading,Math.atan2(x-state.p.x,z-state.p.z)),near=clamp(yaw,-1.5,1.5)
      goal.look.yaw+=.82*near*seen;goal.ribs.yaw+=.24*near*seen;goal.hips.yaw+=.09*near*seen
      goal.look.pitch-=.42*clamp((y-state.p.y-1.55)/1.2,-.6,.8)*seen;goal.cue.gazeX+=.7*clamp(yaw,-1,1)*seen
    }
    // A cheer he has no hands free for still reaches his face.
    joy=m.reset?0:damp(joy,scene3.cheer>0?1:0,8,dt)
    goal.cue.smile+=.7*joy;goal.cue.wag+=.8*joy;goal.cue.perk+=.3*joy
    chase(dt,m.reset)
    copy()
    gait(now,m)
    // The legs take a landing first. Everything above them feels it later,
    // through the springs.
    const settle=m.settle*(1-m.crouch)
    now.hips.y-=.25*settle;now.hips.pitch+=.17*settle;now.hips.stretch-=.06*settle
    tuckIn(now,m)
    if(m.transfer){
      now.hips.roll+=.1*m.transfer;now.hips.yaw+=.16*m.transfer;now.hips.pitch+=.07*m.transfer
    }

    // Pose the trunk about the hip joints, so a banking shoulder never drags
    // the legs along.
    const {hips,ribs,look,neck}=now
    body.rotation.set(hips.pitch,hips.yaw,hips.roll,'YXZ')
    body.scale.y=1+hips.stretch;body.scale.x=body.scale.z=1-.45*hips.stretch
    pivot.set(hips.x,.603+hips.y,hips.z)
    // Never stand taller than the legs can reach.
    const ground=1-m.legFlight
    let sink=0
    for(let i=0;i<2;i++){
      const f=m.feet[i],l=now.legs[i],rig=components[i]
      if(l.heel>.001||l.toe>.001){
        tiptoe(step,l.heel>l.toe?l.heel:-l.toe)
        f.raise+=Math.max(0,step.y);f.stride+=step.z;f.pitch+=l.heel-l.toe
      }
      f.raise+=Math.max(0,l.up);f.stride+=l.fore;f.spread+=l.wide
      sink=Math.max(sink,slack(body,rig,f,ground*f.load))
    }
    // A first push leaves a paw far behind for a moment. The heel comes up
    // before the hips are dragged all the way down after it, and they rise
    // again over a few frames once that paw lets go.
    if(sink>.03)sink=.03+.035*(1-Math.exp((.03-sink)/.035))
    sunk=m.reset?sink:damp(sunk,sink,sink>sunk?200:15,dt)
    pivot.y-=sunk
    body.position.set(0,.597*body.scale.y,0).applyQuaternion(body.quaternion).negate().add(pivot)
    chest.rotation.set(ribs.pitch,ribs.yaw,ribs.roll,'YXZ')
    // The face is set against the world and the neck makes up the difference.
    head.position.set(-.033*c.pose,.801+neck.y,.045+neck.z)
    spine.copy(body.quaternion).multiply(chest.quaternion).invert()
    face.set(look.pitch+.12*(hips.pitch+ribs.pitch),look.yaw+.14*(hips.yaw+ribs.yaw),look.roll+.2*(hips.roll+ribs.roll))
    head.quaternion.copy(spine).multiply(gaze.setFromEuler(face))

    const cue=now.cue,unit=x=>clamp(x,0,1),both=x=>clamp(x,-1,1)
    lookUp=damp(m.reset?0:lookUp,state.quest?.trip?.phase==='approach'&&!c.pose?.29:0,4.8,dt)
    const up=lookUp+cue.up
    if(lookUp>.001)head.quaternion.multiply(gaze.setFromEuler(face.set(-lookUp,-.49*lookUp,0)))
    told.focus=focus;told.lean=lean;told.fly=fly;told.drift=drift;told.turn=turn;told.pose=c.pose
    told.attend=c.attend;told.lookUp=up;told.working=c.working;told.syllable=Math.max(c.syllable,unit(cue.mouth))
    told.smile=unit(cue.smile);told.wonder=unit(cue.wonder);told.effort=unit(cue.effort);told.sleepy=unit(cue.sleepy)
    told.wince=unit(cue.wince);told.gazeX=both(cue.gazeX);told.gazeY=both(cue.gazeY)
    expression(dt,t,told)

    for(let i=0;i<2;i++){
      const rig=components[i],{s,arm,elbow,wrist,fingers}=rig,a=now.arms[i],f=m.feet[i],l=now.legs[i]
      const out=.36*skate+.22*m.crouch+.1*focus
      plantFoot(rig,f.stride,f.raise,f.spread,m.legFlight,f.pitch,f.swivel,0,taut,s*(out+l.turn),l)
      arm.position.y=.381+a.lift
      arm.rotation.set(-a.swing,s*a.twist,s*a.out)
      // An elbow only bends one way.
      elbow.rotation.set(-Math.max(.03,a.flex),0,-s*a.cross)
      if(a.hold>.001)lead(rig,a)
      wrist.rotation.set(a.bend,-s*a.palm*Math.PI/2,s*a.tilt)
      for(let j=0;j<3;j++){
        const turn=fingers[j].rotation
        turn.set(-Math.max(-.3,a.curl+.05*(j-1)*s),turn.y,(j-1)*(.094+a.splay))
      }
    }
    trailing.breath=Math.sin(t*2.7);trailing.drift=drift;trailing.bounce=Math.cos(2*phase-.28)
    trailing.drive=push-brake;trailing.beat=Math.sin(phase);trailing.working=c.working
    trailing.listen=unit(cue.listen);trailing.lookUp=up;trailing.attend=c.attend
    trailing.perk=unit(cue.perk);trailing.droop=unit(cue.droop);trailing.wag=unit(cue.wag);trailing.hush=unit(cue.hush)
    trailing.act=act.act
    follow(dt,t,m,trailing)
    if(c.pose>0)components[1].wrist.localToWorld(hand.set(0,-.091,.048))
    return m
  }
  return {root,animate,hand,moonLight,tailTip:follow.tip,chest,stage}
}
