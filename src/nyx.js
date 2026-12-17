import * as T from 'three'
import {mesh,joint,sweep,halo,rgb} from './art.js'
import {v,clamp,damp,angleDiff} from './motion.js'
import {portrait} from './portrait.js'
import {tailoring,limbs} from './tailoring.js'
import {batchRig,comb} from './groom.js'

// Skin, guard hairs and the depth pass all bend about the same spine. Only
// time and amplitude cross the CPU/GPU boundary each frame.
function makeTail(body){
  const root=joint(body,0,.674,-.157)
  const path=[v(),v(.034,-.107,-.32),v(.059,-.063,-.651),v(.02,.113,-.909),
    v(-.07,.405,-1.043),v(-.17,.706,-1.114),v(-.22,.905,-1.229),v(-.297,.95,-1.449)]
  const colors=(t,a)=>rgb(0x21182b).lerp(rgb(0x45334f),t)
    .lerp(rgb(0xba41f7),T.MathUtils.smoothstep(t+.026*Math.sin(7*a),.614,.836))
    .lerp(rgb(0xffadff),T.MathUtils.smoothstep(t,.792,1))
    .multiplyScalar(.87+.08*Math.sin(a*8-t*11)+.108*Math.sin(5*a+t*7))
  const coat=new T.MeshStandardMaterial({vertexColors:true,roughness:.91})
  const fibres=coat.clone();fibres.side=T.DoubleSide
  const tail=mesh(root,sweep(path,[.104,.218,.331,.392,.356,.237,.101,.002],1.04,36,49,colors),coat)
  const spine=new T.CatmullRomCurve3(path)
  const tangents=Array.from({length:64},(_,i)=>spine.getTangent(i/63))
  const layer=comb(tail,24900,844,(d,p,t)=>{
    d.copy(tangents[Math.floor(t*63)]);return .095+.034*Math.sin(t*8)
  },fibres)
  const bend={value:new T.Vector2()}
  function deform(shader){
    shader.uniforms.sway=bend
    shader.vertexShader='uniform vec2 sway;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float f=uv.y;
      float a=sway.y*f*sin(sway.x*3.2-f*2.1);
      transformed.yz=mat2(cos(a),sin(a),-sin(a),cos(a))*transformed.yz;
      transformed.x+=f*f*.14*sin(sway.x*2.1);
    `).replace('#include <beginnormal_vertex>',`
      #include <beginnormal_vertex>
      float ang=sway.y*uv.y*sin(sway.x*3.2-uv.y*2.1);
      objectNormal.yz=mat2(cos(ang),sin(ang),-sin(ang),cos(ang))*objectNormal.yz;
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
  return {root,glow,wave(t,amount){
    bend.value.set(t,amount)
    const angle=amount*.86*Math.sin(t*3.2-1.806)
    glow.position.set(-.283+.104*Math.sin(t*2.1),.855+1.17*angle,-1.17+.855*angle)
  }}
}
function shade(root){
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
        if(hair)shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
          #include <normal_fragment_maps>
          normal*=gl_FrontFacing?1.:-1.;
        `)
        shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
          vec3 eyeDir=normalize(vViewPosition);
          float fresnel=pow(1.-abs(dot(normal,eyeDir)),${hair?'2.7':'3.7'});
          float gate=.21+.79*smoothstep(-.51,.42,normal.y-.22*normal.x);
          vec3 sheen=mix(vec3(.217,.052,.59),vec3(.98,.325,.89),smoothstep(.0,.91,normal.y));
          float rim=smoothstep(.09,.87,abs(normal.x+.24*normal.y));
          float scatter=pow(1.-abs(dot(normal,eyeDir)),1.6);
          outgoingLight+=vec3(.39,.072,.72)*rim*scatter*${hair?'1.68':'.64'};
          outgoingLight+=fresnel*sheen*gate*${hair?'1.26':'.56'};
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
  return ({leg,shin,paw,s},stride,raise,spread,fly,skate,lean,lift,relax,turn)=>{
    inverse.copy(body.quaternion).invert()
    ankle.set(s*(.151+spread)-body.position.x,.078+raise-body.position.y,stride-body.position.z)
      .applyQuaternion(inverse).divide(body.scale).sub(leg.position)
    const vertical=Math.hypot(ankle.x,ankle.y)
    const bend=2*Math.acos(clamp(ankle.length()/(-2*shin.position.y),0,1))
    const thigh=-Math.atan2(ankle.z,vertical)-bend*.5
    leg.rotation.x=T.MathUtils.lerp(thigh,-.51+s*.63+lift*.286,fly)-skate*s*.31
    leg.rotation.z=Math.atan2(ankle.x,-ankle.y)+s*(skate*.32+fly*.11)
    shin.rotation.x=T.MathUtils.lerp(bend,1.08-.39*lift,fly)
    toe.set(raise*(.99+.47*lean)+.34*fly-.11*lift,s*.19*relax+.16*turn-.53*skate,.24*turn*skate)
    sole.copy(body.quaternion).multiply(leg.quaternion).multiply(shin.quaternion).invert()
    paw.quaternion.setFromEuler(toe).premultiply(sole)
  }
}
// Start the coat's motion below the waist seam and delay the last fold.
export function bindHem(panel){
  const waist=new T.Bone(),swing=new T.Bone(),hem=new T.Bone()
  panel.add(waist);waist.add(swing);swing.add(hem)
  hem.position.y=-.32
  panel.updateWorldMatrix(true,true)
  const skeleton=new T.Skeleton([waist,swing,hem])
  for(const part of [...panel.children]){
    if(!part.isMesh)continue
    const {geometry,material}=part
    const pos=geometry.attributes.position
    const joints=new T.Uint16BufferAttribute(new Uint16Array(pos.count*4),4)
    const influence=new T.Float32BufferAttribute(new Float32Array(pos.count*4),4)
    for(let i=0;i<pos.count;i++){
      const drop=-pos.getY(i)
      const a=T.MathUtils.smoothstep(drop,.017,.25),b=T.MathUtils.smoothstep(drop,.32,.559)
      joints.setXYZW(i,0,1,2,0)
      influence.setXYZW(i,1-a,a-b,b,0)
    }
    geometry.setAttribute('skinIndex',joints);geometry.setAttribute('skinWeight',influence)
    const cloth=new T.SkinnedMesh(geometry,material)
    panel.remove(part);panel.add(cloth)
    cloth.bind(skeleton,panel.matrixWorld)
    cloth.frustumCulled=false
  }
  return {swing,hem}
}
export function createNyx(scene){
  const root=joint(scene),body=joint(root)
  const {head,ears,locks,expression}=portrait(body),tail=makeTail(body)
  const {cloth,tails:panels}=tailoring(body)
  const components=[-1,1].map(s=>limbs(body,cloth,s))
  const plant=footSolver(body)
  batchRig(root)
  const tails=panels.map(bindHem)
  shade(root)
  let phase=0,run=0,fly=0,skate=0,lean=0,swish=0,lift=0,turn=0,focus=0,compression=0,heading=null
  const hand=v()
  let idle=0,relax=1,earLag=0,hairLag=0,skirtLag=0,transfer=0,aboard=0,listen=0,working=0,toolAngle=0
  function animate(dt,t,state){
    if(heading===null)heading=state.yaw
    heading+=angleDiff(heading,state.yaw)*(1-Math.exp(-25*dt))
    root.position.copy(state.p);root.rotation.y=heading
    const speed=Math.hypot(state.vel.x,state.vel.z)
    const rooftop=state.quest?.trip?.phase==='cruise'
    aboard=damp(aboard,rooftop?1:0,9,dt)
    transfer=damp(transfer,state.transfer||0,18,dt)
    run=damp(run,state.ground&&!rooftop?Math.min(1,speed/4):0,17,dt)
    fly=damp(fly,!state.ground&&!state.ride?1:0,14,dt)
    skate=damp(skate,state.ride?1:0,11,dt)
    focus=damp(focus,state.aim?1:0,12,dt)
    lift=damp(lift,clamp(state.vel.y/10,-1,1),13,dt)
    lean=damp(lean,(state.sprint||0)*run,12,dt)
    turn=damp(turn,state.bank,8,dt)
    // Advance the gait with distance. The length of one radian grows
    // with speed, so a sprint extends the stride as well as the cadence.
    const pace=Math.min(speed,12.5),metres=.174+.0296*pace
    const intensity=clamp(pace/7.8,0,1)
    if(state.ground&&!rooftop)phase=(phase+dt*pace/metres)%(Math.PI*4)
    const beat=Math.sin(phase),bounce=Math.cos(phase*2),breath=Math.sin(t*2.7)
    compression=damp(compression,state.impact,23,dt)
    const settle=compression
    const drift=Math.max(0,1-run-skate-fly-focus-aboard)
    const pose=state.title??0
    const work=state.room&&state.visits?.dialog
    const active=work&&!state.portrait
    working=damp(working,active?1:0,10,dt)
    // Follow the timing needle with the wrist, or turn the clock crown
    // by the same increment as the selected hour.
    const target=work?.kind==='time'?work.needle-.5:work?.kind==='dial'?work.hour*Math.PI/6:Math.sin(t*4.2)*.22
    toolAngle+=angleDiff(toolAngle,target)*(1-Math.exp(-dt*12))
    const rest=state.ground&&!state.aim&&!rooftop&&speed<.12
    idle=rest?idle+dt:0
    relax=damp(relax,rest?1:0,rest?3.6:15,dt)
    // At rest one ear catches a sound, then the head turns to listen. The
    // magician's outstretched palm belongs exclusively to the opening shot.
    const curious=idle%10.76
    listen=damp(listen,rest&&!active&&!pose&&curious>3.7&&curious<5.36?1:0,6,dt)
    const sway=relax*(1-pose)*Math.sin(idle*1.3)
    const offer=pose*(.92+.08*Math.cos(idle*1.17))
    const dip=.039*run+settle*.104+skate*.082+lean*.023+focus*.05+aboard*.055
    body.position.y=.006+drift*.008*breath-run*(.03+.013*lean)*bounce-dip
    body.position.x=.018*sway+.022*aboard*Math.sin(t*2.4)
    body.rotation.set(working*.126+run*.156+lean*.174+skate*(.21-lift*.15)+focus*.107+.08*settle+.16*aboard+.119*transfer,
      -beat*run*(.104+.058*lean)-skate*.82+focus*.37-.31*aboard+.067*sway+.165*transfer,
      -turn*.15+.055*skate-.039*relax+.029*sway+.116*transfer+.04*aboard*Math.sin(t*2.4))
    body.scale.y=1-.051*settle+.032*fly
    head.rotation.y=-body.rotation.y*.77+Math.sin(t*.89)*.063*drift+turn*.13+.044*pose+.36*listen
    head.rotation.x=.186*working+.029*breath-body.rotation.x*.81-.18*lift-.065*pose-.096*listen
    head.rotation.z=.041*Math.sin(t*1.27)*drift-turn*.083+.124*pose-.129*listen
    hairLag=damp(hairLag,run*.123*Math.sin(phase*2)-lean*.21-skate*.109+.29*settle-.12*lift,24,dt)
    locks.rotation.x=hairLag
    earLag=damp(earLag,-.18*run-.18*fly-.32*skate-.46*lean+.096*bounce*run+.22*settle-.26*aboard,19,dt)
    skirtLag=damp(skirtLag,run*.22+fly*(.31-.117*lift)+skate*.34+lean*.27+.105*settle+aboard*.29,12,dt)
    expression(dt,t,focus,lean,fly,drift,turn,pose)
    for(let i=0;i<2;i++){
      const {s,arm,elbow,wrist,fingers}=components[i],cycle=s*beat*run
      ears[i].rotation.x=earLag+.151*Math.pow(Math.max(0,Math.cos(3*t+s)),24)*drift
      ears[i].rotation.z=-s*(.051+.041*breath+.09*turn*s+(i?.39:.05)*listen)
      // While a pad bears weight, its ankle travels back by exactly the
      // distance covered by the hips. Blend to a curved recovery on lift.
      const step=s*Math.cos(phase),theta=Math.atan2(s*beat,-step)
      const contact=(.194+.047*intensity)/metres,fromPlant=Math.abs(theta)
      const blend=T.MathUtils.smoothstep(fromPlant,contact,contact+.725)
      const reach=.173+.163*intensity+.053*lean
      const sweep=T.MathUtils.lerp(theta*metres,s*beat*reach,blend)
      const stride=Math.min(1,run*2)*sweep+run*(.08+.089*lean)-.057*skate*s-.063*s*relax-.109*s*aboard
      const raise=run*((.142+.078*lean)*Math.max(0,step-.29*beat*s)+.075*T.MathUtils.smoothstep(fromPlant,contact,contact+.443))
      plant(components[i],stride,raise,.094*relax+.046*focus+.11*aboard,fly,skate,lean,lift,relax,turn)
      arm.rotation.z=s*(.263+.039*breath+.123*run+fly*(1.03-lift*.42)+skate*(1.19+.15*s)+focus*.61+.61*aboard)
        +.38*transfer+.083*sway
        +(s<0?-.616*pose:.69*offer)
      arm.rotation.x=cycle*(.961+.229*lean)+.044+run*.36+fly*(.48+.32*s)-skate*s*.46-.44*focus
        -(s<0?.519:.133)*pose+.094*sway*s+.278*aboard*s-.51*s*transfer
      elbow.rotation.x=-.22-run*(.82+.237*lean)-fly*.37-.23*skate-.35*focus-.086*sway*s-.091*cycle
      elbow.rotation.z=s<0?1.666*pose:1.035*offer
      wrist.rotation.x=.117*s*Math.sin(phase-.64)*run+.042*sway
      wrist.rotation.y=s<0?1.39*pose:1.11*offer
      wrist.rotation.z=s<0?.31*pose:.109*offer
      const reachTool=working*(s>0?1:.71)
      arm.rotation.x-=reachTool*(.79+.12*Math.cos(4.2*t+s))
      elbow.rotation.x-=reachTool*.723
      wrist.rotation.y+=reachTool*toolAngle
      wrist.rotation.x+=reachTool*(.23+.09*Math.sin(4.2*t+s))
      for(let j=0;j<3;j++){
        fingers[j].rotation.x=-.59-.28*run+(s<0?-.49*pose:offer*(.28+.14*Math.cos(3*t+j)))
        fingers[j].rotation.z=(j-1)*(.094+(s>0?.133*offer:0))
      }
      tails[i].swing.rotation.x=.04+skirtLag-.106*cycle+.117*turn*s
      tails[i].swing.rotation.z=s*(.012+.046*run+.038*fly)+.071*turn
      tails[i].hem.rotation.x=.036*Math.sin(3*t+s)+skirtLag*.33-.079*run*s*Math.sin(phase-.82)
    }
    swish=damp(swish,-turn*.72,5.3,dt)
    tail.root.rotation.set(.013+.045*breath+run*(-.179+.095*Math.sin(phase-1))-skate*.18-fly*.21-lean*.26,
      swish*(1-.68*skate)+.355-.139*relax+.144*Math.sin(t*1.92)+run*.12*Math.sin(phase*.5)+.62*skate+.17*lean+.21*listen,.13*Math.cos(t*2))
    tail.wave(t,.093+.084*run+.048*fly)
    tail.glow.material.opacity=.58+.114*breath+.41*focus
    if(pose>0)components[1].wrist.localToWorld(hand.set(0,-.091,.048))
  }
  return {root,animate,hand}
}
