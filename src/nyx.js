import * as T from 'three'
import {queueRig} from './rig-batches.js'
import {localLights,pavingRelief} from './lamplight.js'
import {joint} from './art.js'
import {v,clamp,damp,angleDiff,tau} from './motion.js'
import {portrait} from './portrait.js'
import {tailoring,limbs,skyClasp} from './tailoring.js'
import {batchRig} from './groom.js'
import {strideController} from './stride.js'
import {makeTail,bindHem,skinPart,followThrough} from './follow.js'
export {bindHem}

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
          #include <opaque_fragment>`)
      }
      next.customProgramCacheKey=()=>'nyx-'+Number(hair)+Number(plume)
      materials.set(old,next)
    }
    m.material=materials.get(old)
  })
}
// Solve the leg in body space from a floor-relative ankle target. Compensate
// for roll, crouch and yaw before bending the knee, then level the sole.
export function footSolver(body){
  const ankle=v(),inverse=new T.Quaternion(),sole=new T.Quaternion(),toe=new T.Euler()
  return ({leg,shin,paw,s},stride,raise,spread,fly,skate,lean,lift,relax,turn,motion)=>{
    inverse.copy(body.quaternion).invert()
    ankle.set(s*(.151+spread)-body.position.x,.078+raise-body.position.y,stride-body.position.z)
      .applyQuaternion(inverse).divide(body.scale).sub(leg.position)
    const vertical=Math.hypot(ankle.x,ankle.y)
    const bend=2*Math.acos(clamp(ankle.length()/(-2*shin.position.y),0,1))
    const thigh=-Math.atan2(ankle.z,vertical)-bend*.5
    const foot=motion?.feet[s<0?0:1],lead=s*(motion?.lead??1)
    const glide=motion?.glide??0
    const front=(1+lead)*.5,coil=motion?.coil??0,crest=motion?.apex??0,fold=motion?.fold??0
    const thighArc=T.MathUtils.lerp(.075-.21*lift,-1.1-.26*lift,front)
    const tuck=T.MathUtils.lerp(thighArc-.41*coil-.16*crest,.07-.49*front,glide)
    const knee=1.57-.23*front+.15*lift-.49*glide+.46*coil+.17*crest
    leg.rotation.x=T.MathUtils.lerp(thigh,T.MathUtils.lerp(tuck,-1.45-.18*front,fold),fly)-skate*s*.31
    leg.rotation.z=Math.atan2(ankle.x,-ankle.y)+s*(skate*.32+fly*.11)
    shin.rotation.x=T.MathUtils.lerp(bend,T.MathUtils.lerp(knee,2.14,fold),fly)
    const toeRoll=foot?.pitch??raise*(.99+.47*lean)
    toe.set(toeRoll+fly*(.76-.49*front+.18*coil+.1*lift),foot?.swivel??(s*.19*relax+.16*turn-.53*skate),.24*turn*skate)
    sole.copy(body.quaternion).multiply(leg.quaternion).multiply(shin.quaternion).invert()
    paw.quaternion.setFromEuler(toe).premultiply(sole)
  }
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
  batchRig(root)
  const chest=bindSpine(body,head,components)
  const follow=followThrough({tail,ears,locks,tails:panels.map(bindHem)})
  const moonLight=v(25,25,25)
  shade(root,moonLight)
  // Nyx's coat and fur have some 36 triangles for every pixel of shadow.
  queueRig(body,{shadowCell:.02})
  const clasp=skyClasp(chest)
  const sample=strideController()
  const hand=v()
  const upright=v(0,1,0),tilt=new T.Quaternion()
  let idle=0,listen=0,working=0,toolAngle=0,reply=0
  let attend=0,lookUp=0,syllable=0
  function animate(dt,t,state){
    const m=sample(dt,state)
    if(m.reset){
      idle=listen=working=toolAngle=reply=0
      attend=lookUp=syllable=0
    }
    const {heading,phase,run,turn,lean,fly,skate,focus,glide,lift,relax,transfer,aboard,
      rest,settle,push,brake,reach,tuck,lead,coil,sweep,apex,extend,fold,spin,clothLag,tipLag}=m
    root.position.copy(state.p);root.rotation.set(0,heading,0)
    if(state.deckUp&&state.quest?.trip?.phase==='cruise'){
      root.quaternion.premultiply(tilt.setFromUnitVectors(upright,state.deckUp))
    }
    // Rotate around the lower ribs in facing space. Keep the root on
    // the jump path and lift the hips slightly as the knees come up.
    const angle=m.flip%tau,pivot=1.105
    roll.rotation.x=angle
    roll.position.set(0,pivot*(1-Math.cos(angle))+.1*fold,-pivot*Math.sin(angle))
    clasp(t,state.voyage?.stage??0,glide,turn)
    const beat=Math.sin(phase),support=Math.cos(phase),bounce=Math.cos(2*phase-.28)
    const breath=Math.sin(t*2.7),drive=push-brake,plant=run*(1-.65*brake)
    const drift=Math.max(0,1-run-skate-fly-focus-aboard)
    const pose=state.title??0
    const panel=state.voyage?.panel,line=panel?.lines?.[panel.index]?.[0]
    const speaking=line?line==='Nyx':state.luna?.speaker==='Nyx'&&state.luna.voice>0
    reply=damp(reply,speaking?1:0,9,dt)
    const age=(line?panel.time:state.luna?.age)??0
    const vowel=speaking?clamp(.29+.56*Math.sin(18*age)+.28*Math.sin(29*age),0,1)*(1-T.MathUtils.smoothstep(age,2.2,3.3)):0
    syllable=damp(syllable,vowel,29,dt)
    const work=state.room&&state.visits?.dialog
    const active=work&&!state.portrait
    working=damp(working,active?1:0,10,dt)
    // Follow the timing needle with the wrist, or turn the clock crown
    // by the same increment as the selected hour.
    const target=work?.kind==='time'?work.needle-.5:work?.kind==='dial'?work.hour*Math.PI/6:Math.sin(t*4.2)*.22
    toolAngle+=angleDiff(toolAngle,target)*(1-Math.exp(-dt*12))
    idle=rest?idle+dt:0
    // At rest one ear catches a sound, then the head turns to listen. The
    // magician's outstretched palm belongs exclusively to the opening shot.
    const curious=idle%10.76
    const speaker=line==='Luna'||line==='Nyx'?state.luna.look:
      state.visits?.speaking?.p||panel?.creature?.p||(state.luna?.chat?state.luna.look:null)
    const targetAngle=speaker?angleDiff(heading,Math.atan2(speaker.x-state.p.x,speaker.z-state.p.z)):0
    const train=state.quest?.trip?.phase
    const stargaze=rest&&!active&&!pose&&!speaker&&curious>7.85&&curious<9.63
    lookUp=damp(lookUp,train==='approach'&&!pose?.29:stargaze?.16:0,4.8,dt)
    attend=damp(attend,rest&&speaker?clamp(targetAngle,-.72,.72):0,7,dt)
    listen=damp(listen,rest&&!active&&!pose&&!speaker&&curious>3.7&&curious<5.36?1:0,6,dt)
    // Move the hips over the loaded paw. Rotate around the hip joint,
    // not the soles, so a banking shoulder never drags the legs with it.
    const sway=relax*(1-pose)*Math.sin(t*1.3)
    const offer=pose*(.92+.08*Math.cos(idle*1.17))
    // Turn the pads toward the coat as the arms hang or swing. Let the
    // opening flourish, tools and outstretched poses take over smoothly.
    const atSide=(1-pose)*(1-working)*(1-Math.max(fly,skate,focus,aboard))
    const hanging=atSide*relax
    const bank=turn*(.34+.59*run+.29*fly+.61*skate)
    // Shift weight between the leading and trailing paws on a wake. Let
    // the arms trim the arc as the climb turns into a descent.
    const balance=skate*(.58*lift+.26*Math.sin(t*3.7)+.37*m.follow)
    const twist=plant*Math.sin(phase-.12)
    const pitch=(.034+.047*m.pace)*run+.071*lean+.078*drive+.036*settle+.11*skate+.06*focus+.075*aboard
    const pitchPulse=run*.029*Math.sin(phase*2-.38)
    const drop=.047*run+.016*lean+.097*settle+.082*skate+.052*focus+.055*aboard+
      .032*push+.079*brake+.032*Math.abs(bank)+.042*reach
    const shift=.018*sway+.022*aboard*Math.sin(t*2.4)-plant*(.042-.012*lean)*Math.cos(phase-.21)
    const spring=run*(.016+.026*m.pace+.016*lean)*bounce
    body.rotation.set(pitch+pitchPulse-.074*fly+.06*transfer-.103*extend+.113*coil-.081*sweep+.12*fold,
      -.118*twist-.063*m.follow-skate*.72+focus*.31-.28*aboard+.047*sway+.145*transfer-.17*tuck*lead,
      -.088*bank+.049*skate-.039*relax+.029*sway+.082*transfer+.037*support*plant+.11*coil*lead,'YXZ')
    body.scale.y=1-.038*settle+.021*fly+.016*extend-.047*coil+.022*sweep-.03*fold
    body.position.set(0,.597*body.scale.y,0).applyQuaternion(body.quaternion).negate()
    body.position.x+=shift+.041*bank+.023*relax+.044*balance
    body.position.y+=.603+drift*.009*breath-spring-drop
    body.position.z+=.046*drive+.037*run-.036*settle+.053*skate-.035*balance
    // Ribs counter the pelvis. Shoulders lead a change of direction while
    // the head holds the horizon and looks farther into the corner.
    chest.rotation.set(
      working*.126+(.032+.081*m.pace)*run+.151*lean+.117*push-.225*brake+.17*settle+
        skate*(.124-lift*.15)+.063*focus+.096*aboard+.078*transfer+
        .16*tuck+.202*glide+.136*reach+.019*drift*breath-.63*pitchPulse+.151*coil-.086*apex+.16*fold,
      .118*twist+plant*(.126+.066*lean)*Math.sin(phase-.31)+.224*bank+
        .064*turn-.10*skate+.06*focus-.031*aboard+.035*sway+.21*tuck*lead+.083*attend,
      -.199*bank-.06*plant*Math.cos(phase-.35)+.043*aboard*Math.sin(t*2.4)+
        .044*transfer+.086*tuck*lead-.052*glide*Math.sin(3.7*t)-.089*balance,'YXZ')
    const chestPitch=body.rotation.x+chest.rotation.x
    const chestYaw=body.rotation.y+chest.rotation.y
    head.position.x=-.033*pose
    head.position.y=.801+.28*spring-.02*settle
    head.rotation.y=-chestYaw*.79+Math.sin(t*.89)*.063*drift+turn*.27+.044*pose+.36*listen+attend-.49*lookUp
    head.rotation.x=.186*working+.029*breath-chestPitch*.78-.145*lift-.065*pose-.096*listen-lookUp+
      reply*(.065*Math.sin(t*9)-.12)+.035*run*Math.sin(2*phase-.84)+.067*reach+.24*fold
    head.rotation.z=.041*Math.sin(t*1.27)*drift+.117*bank+.124*pose-.129*listen+.03*twist
    expression(dt,t,{focus,lean,fly,drift,turn,pose,attend,lookUp,working,syllable})
    for(let i=0;i<2;i++){
      const {s,arm,elbow,wrist,fingers}=components[i]
      const cycle=s*run*Math.sin(phase-.17),lag=s*run*Math.sin(phase-.63)
      const leading=s*lead
      const f=m.feet[i]
      plantFoot(components[i],f.stride,f.raise,f.spread,m.legFlight,skate,lean,lift,relax,turn,m)
      // The outside arm opens to catch a turn. Wrists and elbows trail
      // shoulder rotation, with a more folded forearm on the forward swing.
      arm.position.y=.381+.022*s*support*plant+.014*drift*breath
      arm.position.z=-.025*cycle-.026*s*bank
      const open=Math.max(0,-bank*s)
      arm.rotation.z=s*(.263+.039*breath+.081*run+.087*lean+.37*open+.215*brake+
        fly*(.92-lift*.59-.22*leading)+skate*(1.19+.15*s)+focus*.61+.61*aboard+.22*apex+.45*sweep)
        +.38*transfer+.083*sway+.252*balance+(s<0?-.616*pose:.884*offer)
      arm.rotation.x=cycle*(.62+.363*m.pace+.238*lean)+.044+run*.36+fly*(.21+.68*leading)-
        skate*s*.46-.44*focus-.28*brake+.16*push-(s<0?.519:.263)*pose+.094*sway*s+.278*aboard*s-.51*s*transfer
      elbow.rotation.x=-.22-run*(.47+.32*m.pace+.284*lean)-fly*.51-.23*skate-.35*focus-.086*sway*s+.29*lag-.14*push-.39*coil+.27*sweep
      // Keep the fingers beside the flared coat at both ends of the sway.
      arm.rotation.z+=hanging*(s*(.032-.026*breath)-.065*sway)
      elbow.rotation.x-=.11*hanging
      arm.rotation.z=T.MathUtils.lerp(arm.rotation.z,s*(1.57+.072*Math.sin(5.2*t))+.14*m.follow,glide)
      arm.rotation.x=T.MathUtils.lerp(arm.rotation.x,.22+s*.12*turn,glide)
      elbow.rotation.x+=.47*glide
      arm.rotation.x=T.MathUtils.lerp(arm.rotation.x,-.38-.13*leading,fold)
      arm.rotation.z=T.MathUtils.lerp(arm.rotation.z,s*.51,fold)
      elbow.rotation.x=T.MathUtils.lerp(elbow.rotation.x,-1.17,fold)
      elbow.rotation.z=(s<0?1.666*pose:.695*offer)+s*(.073*lag+.12*open)
      wrist.rotation.x=.179*s*Math.sin(phase-.84)*run+.042*sway-.19*brake+.125*tuck
      wrist.rotation.y=(s<0?1.39*pose:1.28*offer)+.148*lag-s*atSide*Math.PI/2
      wrist.rotation.z=(s<0?.31*pose:.032*offer)+.123*s*fly+.067*cycle-.22*balance
      const reachTool=working*(s>0?1:.71)
      arm.rotation.x-=reachTool*(.79+.12*Math.cos(4.2*t+s))
      elbow.rotation.x-=reachTool*.723
      wrist.rotation.y+=reachTool*toolAngle
      wrist.rotation.x+=reachTool*(.23+.09*Math.sin(4.2*t+s))
      for(let j=0;j<3;j++){
        fingers[j].rotation.x=-.59+.21*hanging-.28*run+.23*glide+.084*lag+(s<0?-.49*pose:offer*(.28+.14*Math.cos(3*t+j)))
        fingers[j].rotation.z=(j-1)*(.094+(s>0?.133*offer:0))
      }
    }
    follow(dt,t,m,{breath,drift,bounce,drive,beat,working,listen,lookUp,attend})
    if(pose>0)components[1].wrist.localToWorld(hand.set(0,-.091,.048))
    return m
  }
  return {root,animate,hand,moonLight,tailTip:follow.tip,chest}
}
