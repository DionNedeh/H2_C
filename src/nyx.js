import * as T from 'three'
import {queueRig} from './rig-batches.js'
import {localLights,pavingRelief} from './lamplight.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {mesh,joint,sweep,halo,rgb} from './art.js'
import {v,clamp,damp,angleDiff,tau} from './motion.js'
import {portrait} from './portrait.js'
import {tailoring,limbs,skyClasp} from './tailoring.js'
import {batchRig,comb} from './groom.js'
import {strideController} from './stride.js'

// Skin, guard hairs and the depth pass all bend about the same spine. Only
// four sway parameters cross the CPU/GPU boundary each frame.
function makeTail(body){
  const root=joint(body,0,.674,-.157)
  const path=[v(),v(.034,-.107,-.32),v(.059,-.063,-.651),v(.02,.113,-.909),
    v(-.07,.405,-1.043),v(-.17,.707,-1.114),v(-.212,.927,-1.235),v(-.281,.979,-1.401),
    v(-.382,.936,-1.563)]
  const lock=(t,a)=>Math.cos(6*a-4.3*t)+.72*Math.sin(11*a-6.53*t)
  const colors=(t,a)=>{
    const ridge=lock(t,a),tip=t+.041*ridge
    return rgb(0x21192a).lerp(rgb(0x4b3853),t)
      .lerp(rgb(0x9824ea),T.MathUtils.smoothstep(tip,.561,.808))
      .lerp(rgb(0xef82ff),T.MathUtils.smoothstep(tip,.748,.952))
      .multiplyScalar(.89+.104*ridge+.085*Math.sin(a*8-t*11)+.082*Math.sin(5*a+t*7))
  }
  const coat=new T.MeshStandardMaterial({vertexColors:true,roughness:.91})
  const fibres=coat.clone();fibres.side=T.DoubleSide
  const geometry=sweep(path,[.104,.218,.336,.382,.348,.247,.147,.071,.001],1.04,38,48,colors)
  const spine=new T.CatmullRomCurve3(path)
  const {position,uv}=geometry.attributes,spinePoint=v(),delta=v()
  for(let i=0;i<position.count;i++){
    const t=uv.getY(i),a=Math.PI*2*uv.getX(i)
    spine.getPoint(t,spinePoint)
    delta.fromBufferAttribute(position,i).sub(spinePoint)
    const amount=.033+.035*T.MathUtils.smoothstep(t,.46,.82)
    delta.multiplyScalar(1+amount*lock(t,a)).add(spinePoint)
    position.setXYZ(i,delta.x,delta.y,delta.z)
  }
  geometry.computeVertexNormals()
  // Break up the edge of the luminous brush with curved locks. Parameterize
  // them along the same backbone as the guard hairs and their shadow pass.
  const brush=[geometry]
  function curl(start,points,widths){
    const lock=sweep(points,widths,.8,10,16,(t,a)=>colors(start+(1-start)*t,a))
    const uv=lock.attributes.uv
    for(let i=0;i<uv.count;i++)uv.setY(i,start+(1-start)*uv.getY(i))
    brush.push(lock)
  }
  curl(.66,[v(-.169,.701,-1.123),v(-.213,.929,-1.218),v(-.266,1.037,-1.342),
    v(-.336,1.082,-1.511),v(-.389,1.041,-1.608)],[.06,.084,.048,.017,.001])
  curl(.64,[v(-.211,.697,-1.124),v(-.313,.848,-1.218),v(-.397,.917,-1.357),
    v(-.487,.922,-1.507),v(-.526,.874,-1.564)],[.066,.081,.052,.022,.001])
  curl(.69,[v(-.143,.747,-1.143),v(-.118,.896,-1.264),v(-.178,1.013,-1.429),
    v(-.231,1.041,-1.538),v(-.258,1.017,-1.635)],[.072,.061,.04,.013,.001])
  const tail=mesh(root,mergeGeometries(brush),coat)
  const tangents=Array.from({length:64},(_,i)=>spine.getTangent(i/63))
  const layer=comb(tail,28100,844,(d,p,t)=>{
    d.copy(tangents[Math.floor(t*63)])
    const wind=T.MathUtils.smoothstep(t,.43,.81)
    d.x+=wind*.266*Math.sin(27*p.x-4*t)
    d.y+=wind*.183*Math.sin(33*p.z+8*t)
    return (.089+.031*Math.sin(t*9))*(1-.38*T.MathUtils.smoothstep(t,.76,1))
  },fibres)
  const bend={value:new T.Vector4()}
  function deform(shader){
    shader.uniforms.sway=bend
    shader.vertexShader='uniform vec4 sway;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float f=uv.y;
      float a=sway.y*f*sin(sway.x*3.2-f*2.1)+sway.w*f*f;
      transformed.yz=mat2(cos(a),sin(a),-sin(a),cos(a))*transformed.yz;
      float curl=sway.z*f*f;
      transformed.xz=mat2(cos(curl),-sin(curl),sin(curl),cos(curl))*transformed.xz;
      transformed.x+=f*f*.14*sin(sway.x*2.1);
    `).replace('#include <beginnormal_vertex>',`
      #include <beginnormal_vertex>
      float ang=sway.y*uv.y*sin(sway.x*3.2-uv.y*2.1)+sway.w*uv.y*uv.y;
      objectNormal.yz=mat2(cos(ang),sin(ang),-sin(ang),cos(ang))*objectNormal.yz;
      float twist=sway.z*uv.y*uv.y;
      objectNormal.xz=mat2(cos(twist),-sin(twist),sin(twist),cos(twist))*objectNormal.xz;
    `)
  }
  tail.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
  tail.customDepthMaterial.onBeforeCompile=deform
  for(const m of [tail,layer]){
    m.userData.dynamic=true
    m.frustumCulled=false
    m.material.onBeforeCompile=shader=>{
      deform(shader)
      shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        totalEmissiveRadiance+=vColor.rgb*smoothstep(.31,.83,vColor.b)*1.42;
      `)
    }
  }
  const glow=halo(root,-.283,.855,-1.17,1.14,0xcc50ff,.55)
  return {root,glow,wave(t,amount,swivel,rise){
    bend.value.set(t,amount,swivel,rise)
    // Keep the glow and Luna's avoidance point on the deformed brush.
    const angle=amount*.86*Math.sin(t*3.2-1.806)+rise*.86**2
    const c=Math.cos(angle),s=Math.sin(angle),yaw=swivel*.86**2
    const z=-1.387*c+.974*s
    glow.position.set(-.276*Math.cos(yaw)+z*Math.sin(yaw)+.104*Math.sin(t*2.1),
      .974*c+1.387*s,z*Math.cos(yaw)+.276*Math.sin(yaw))
  }}
}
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
// Batch first so cloth, piping and buttons all get their weights from
// the same bind-space height. The shadow pass uses the same skeleton.
function skinPart(parent,part,skeleton,weights){
  const {geometry,material}=part
  const pos=geometry.attributes.position
  const joints=new T.Uint16BufferAttribute(new Uint16Array(pos.count*4),4)
  const influence=new T.Float32BufferAttribute(new Float32Array(pos.count*4),4)
  for(let i=0;i<pos.count;i++){
    joints.setXYZW(i,0,1,skeleton.bones.length-1,0)
    weights(influence,i,pos.getY(i))
  }
  geometry.setAttribute('skinIndex',joints);geometry.setAttribute('skinWeight',influence)
  const cloth=new T.SkinnedMesh(geometry,material)
  cloth.userData.fibres=part.userData.fibres
  cloth.userData.rigid=part.userData.rigid
  parent.remove(part);parent.add(cloth)
  cloth.bind(skeleton,parent.matrixWorld)
  cloth.frustumCulled=false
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
// Start the coat's motion below the waist seam and delay the last fold.
export function bindHem(panel){
  const waist=new T.Bone(),swing=new T.Bone(),hem=new T.Bone()
  panel.add(waist);waist.add(swing);swing.add(hem)
  hem.position.y=-.32
  panel.updateWorldMatrix(true,true)
  const skeleton=new T.Skeleton([waist,swing,hem])
  const blend=(weights,i,y)=>{
    const a=T.MathUtils.smoothstep(-y,.017,.25),b=T.MathUtils.smoothstep(-y,.32,.559)
    weights.setXYZW(i,1-a,a-b,b,0)
  }
  for(const part of [...panel.children])if(part.isMesh)skinPart(panel,part,skeleton,blend)
  return {swing,hem}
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
  const tails=panels.map(bindHem)
  const moonLight=v(25,25,25)
  shade(root,moonLight)
  // Nyx's coat and fur have some 36 triangles for every pixel of shadow.
  queueRig(body,{shadowCell:.02})
  const clasp=skyClasp(chest)
  const sample=strideController()
  const hand=v(),tailTip=v()
  const upright=v(0,1,0),tilt=new T.Quaternion()
  let idle=0,earLag=0,hairLag=0,skirtLag=0,listen=0,working=0,toolAngle=0,reply=0
  let attend=0,lookUp=0,trail=0,tailFloat=0,syllable=0
  function animate(dt,t,state){
    const m=sample(dt,state)
    if(m.reset){
      idle=earLag=hairLag=skirtLag=listen=working=toolAngle=reply=0
      attend=lookUp=trail=tailFloat=syllable=locks.rotation.z=0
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
    hairLag=damp(hairLag,run*.139*Math.sin(phase*2)-lean*.21-skate*.109+.41*settle-.12*lift-.18*drive,23,dt)
    locks.rotation.x=hairLag
    locks.rotation.z=damp(locks.rotation.z,.172*m.follow-.046*run*Math.sin(phase-.96)+.008*drift*breath,13,dt)
    earLag=damp(earLag,-.18*run-.18*fly-.32*skate-.46*lean+.142*bounce*run+.34*settle-.26*aboard-.18*drive-.21*extend-.24*coil-.22*spin,18,dt)
    skirtLag=damp(skirtLag,run*.28+fly*(.37-.117*lift)+skate*.34+lean*.34+.19*settle+aboard*.29+.21*glide+.12*drive+.23*sweep,11,dt)
    expression(dt,t,focus,lean,fly,drift,turn,pose,attend,lookUp,working,syllable)
    for(let i=0;i<2;i++){
      const {s,arm,elbow,wrist,fingers}=components[i]
      const cycle=s*run*Math.sin(phase-.17),lag=s*run*Math.sin(phase-.63)
      const leading=s*lead
      ears[i].rotation.x=earLag+.151*Math.pow(Math.max(0,Math.cos(3*t+s)),24)*drift-.14*lookUp+.068*attend*s+.048*lag
      ears[i].rotation.z=-s*(.051+.041*breath+.14*m.follow*s+(i?.39:.05)*listen)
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
      const billow=Math.sin(phase*2-.68+s*.51)*run
      const panel=tails[i]
      // Ease out the flare before a fast trailing panel folds up the back.
      const flare=.04+skirtLag-.136*lag+.112*m.follow*s+.049*billow-.135*spin+.11*clothLag
      panel.swing.rotation.x=flare<.52?flare:.52+.18*Math.tanh((flare-.52)/.18)
      panel.swing.rotation.z=s*(.012+.06*run+.048*fly+.103*brake+.14*clothLag)+.124*m.follow
      panel.swing.rotation.y=-.145*m.flutter+.062*cycle
      panel.hem.rotation.x=.036*Math.sin(3*t+s)+skirtLag*.38-.12*s*run*Math.sin(phase-1.12)+.052*billow-.18*clothLag+.21*tipLag
      panel.hem.rotation.z=.137*m.flutter+s*(.057*lift+.093*settle+.094*tipLag)
    }
    // The brush swings wide on the exit of a turn. The tip follows the
    // base after the shoulders have already changed direction.
    const swish=-.42*turn+.94*m.swish
    trail=damp(trail,run*.126*beat+working*.22-lean*.085,8.6,dt)
    tailFloat=damp(tailFloat,.17*brake-.11*push-.143*lift+.205*settle-.29*coil+.2*sweep,8,dt)
    // Curl the brush to one side during the tuck. Countersteering on
    // a short indoor flip must still leave room for the tip to swing by.
    const tailYaw=swish*(1-.68*skate)+.396-.139*relax+.144*Math.sin(t*1.92)+
      run*.147*Math.sin(phase*.5)+.62*skate+.17*lean+.21*listen+trail
    tail.root.rotation.set(.013+.045*breath+run*(-.066+.106*Math.sin(phase-1))-.103*skate-.12*fly-.099*lean+tailFloat-.18*spin+.13*clothLag,
      T.MathUtils.lerp(tailYaw,.94,.86*clothLag),
      .13*Math.cos(t*2)+.133*m.follow+.045*run*Math.sin(phase-.71))
    const arc=.58*(m.swish-m.follow)*(1-.75*clothLag)+.17*run*Math.sin(phase-1.74)+.215*lead*(apex+sweep)+.29*tipLag
    const flare=-.092*run-.146*lean+.19*brake+.13*glide-.093*lift+.067*run*Math.sin(phase*2-1.19)-.205*clothLag+.22*tipLag
    tail.wave(t,.093+.057*run+.048*fly,arc,flare)
    tail.glow.material.opacity=.435+.093*breath+.31*focus
    tail.glow.getWorldPosition(tailTip)
    if(pose>0)components[1].wrist.localToWorld(hand.set(0,-.091,.048))
    return m
  }
  return {root,animate,hand,moonLight,tailTip,chest}
}
