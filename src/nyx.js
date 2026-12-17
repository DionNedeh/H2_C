import * as T from 'three'
import {mesh,joint,sweep,halo,rgb,lit,random} from './art.js'
import {v,clamp,damp,tau,angleDiff} from './motion.js'
import {portrait} from './portrait.js'
import {tailoring} from './tailoring.js'
const fur=0x332940,coal=0x191426
const gilt=new T.MeshStandardMaterial({color:0xffcb8f,metalness:.31,roughness:.26})
// Give the plume a broken, feathery outline. A root and a tip follow
// neighboring sections of the animated mesh so the strands never detach.
function groom(tail,colors){
  const rnd=random(733),count=8700
  const geom=new T.BufferGeometry(),strand=new Float32Array(count*9),tints=[]
  const shape=new T.BufferAttribute(strand,3)
  const normals=new T.BufferAttribute(new Float32Array(strand.length),3)
  const bases=[]
  for(let k=0;k<count;k++){
    const section=1+Math.floor(rnd()*32),j=Math.floor(rnd()*22)
    const i=section*22+j,next=section*22+(j+1)%22
    const phase=rnd(),turn=rnd(),length=.33+rnd()*.73
    bases.push({i,next,phase,turn,length})
    const color=colors(section/36).multiplyScalar(.62+rnd()*.85)
    tints.push(...color.toArray(),...color.toArray(),...color.multiplyScalar(1.18).toArray())
  }
  geom.setAttribute('position',shape)
  geom.setAttribute('normal',normals)
  geom.setAttribute('color',new T.Float32BufferAttribute(tints,3))
  const strands=mesh(tail,geom,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.92}))
  strands.userData.fibres=true
  strands.frustumCulled=false
  const a=v(),b=v(),d=v(),q=v(),h=v(),n=v()
  function sample(pos,i,next,t,u,out){
    out.fromBufferAttribute(pos,i).lerp(q.fromBufferAttribute(pos,next),t)
    return out.lerp(h.fromBufferAttribute(pos,i+22).lerp(q.fromBufferAttribute(pos,next+22),t),u)
  }
  return ()=>{
    const pos=tail.geometry.attributes.position,normal=tail.geometry.attributes.normal
    for(let k=0;k<count;k++){
      const {i,next,phase,turn,length}=bases[k]
      sample(normal,i,next,phase,turn,n)
      sample(pos,i,next,phase,turn,a).addScaledVector(n,-.005)
      sample(pos,i,next,phase+.19,turn,b).addScaledVector(n,-.005)
      sample(pos,i+22,next+22,phase+.12,turn,d).addScaledVector(n,.051*length)
      shape.setXYZ(k*3,a.x,a.y,a.z)
      shape.setXYZ(k*3+1,b.x,b.y,b.z)
      shape.setXYZ(k*3+2,d.x,d.y,d.z)
      for(let j=0;j<3;j++)normals.setXYZ(k*3+j,n.x,n.y,n.z)
    }
    shape.needsUpdate=true
    normals.needsUpdate=true
  }
}
function makeTail(body){
  const root=joint(body,0,.609,-.172)
  const curve=[v(0,0,0),v(.02,-.09,-.37),v(.09,.026,-.79),v(.23,.31,-1.09),v(.36,.672,-1.18),v(.48,.84,-1.081),v(.58,.93,-.91)]
  const colors=t=>rgb(0x322544).lerp(rgb(0x583e75),t).lerp(rgb(0xc244fc),T.MathUtils.smoothstep(t,.58,.8)).lerp(rgb(0xffdfff),T.MathUtils.smoothstep(t,.81,1))
  const tailMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.8})
  tailMat.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance += vColor.rgb * smoothstep(.28,.87,vColor.b)*.9;')}
  const tail=mesh(root,sweep(curve,[.09,.203,.327,.36,.274,.15,.002],1,22,36,colors),tailMat)
  const comb=groom(tail,colors)
  const glow=halo(root,.443,.76,-1.15,1.4,0xc746ff,.72)
  // Bend the plume around its base with a slight delay along its length.
  const base=tail.geometry.attributes.position.array.slice()
  const pos=tail.geometry.attributes.position
  function wave(t,amount){
    for(let i=0;i<pos.count;i++){
      const f=tail.geometry.attributes.uv.getY(i),a=amount*f*Math.sin(t*3.2-f*2.1)
      const y=base[i*3+1],z=base[i*3+2]
      pos.setXYZ(i,base[i*3]+f*f*.13*Math.sin(t*2.1),y*Math.cos(a)-z*Math.sin(a),y*Math.sin(a)+z*Math.cos(a))
    }
    pos.needsUpdate=true
    tail.geometry.computeVertexNormals()
    comb()
  }
  return {root,glow,tail,wave}
}
export function createNyx(scene){
  const root=joint(scene),body=joint(root)
  const {head,ears,eyes,brows,locks,nose}=portrait(body),tail=makeTail(body)
  const {cloth,tails}=tailoring(body,gilt)
  const components=[]
  mesh(body,'orb',coal,0,.584,0,.222,.184,.163)
  for(const s of [-1,1]){
    const leg=joint(body,s*.119,.578,0),shin=joint(leg,0,-.255,0)
    mesh(leg,'orb',fur,0,-.127,0,.104,.19,.112)
    mesh(shin,'orb',coal,0,-.13,-.024,.079,.167,.082)
    const paw=joint(shin,0,-.255,0)
    mesh(paw,'orb',0x281e37,0,.017,.041,.112,.096,.143)
    for(let j=-1;j<=1;j++)mesh(paw,'orb',fur,j*.057,-.017,.134,.049,.061,.063)
    const arm=joint(body,s*.23,1.055,0),elbow=joint(arm,0,-.222,0)
    mesh(arm,'orb',cloth,0,-.1,0,.094,.163,.099)
    mesh(elbow,'orb',cloth,0,-.101,0,.083,.154,.092)
    mesh(elbow,'post',cloth,0,-.166,0,.097,.077,.095)
    mesh(elbow,'post',gilt,0,-.194,0,.099,.013,.096)
    mesh(elbow,'orb',coal,0,-.246,.014,.083,.098,.081)
    mesh(elbow,'bud',fur,-s*.056,-.241,.068,.036,.049,.035)
    mesh(elbow,'orb',gilt,s*.096,-.158,0,.009,.028,.027)
    components.push({s,leg,shin,paw,arm,elbow})
  }
  // Backlighting on the edges of the ears, fur, fabric and plume.
  const materials=new Map()
  root.traverse(m=>{
    if(!m.isMesh||!m.material.isMeshStandardMaterial)return
    if(m.userData.fibres){
      m.material.onBeforeCompile=shader=>{
        shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
          #include <normal_fragment_maps>
          normal*=gl_FrontFacing?1.:-1.;
        `).replace('#include <opaque_fragment>',`
          float edge=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
          outgoingLight+=vec3(.28,.089,.45)*edge+vColor.rgb*max(0.,vColor.b-vColor.g-.13)*.78;
          #include <opaque_fragment>`)
      }
      return
    }
    m.castShadow=!m.userData.fibres
    const old=m.material
    if(!materials.has(old)){
      const next=old.clone()
      next.onBeforeCompile=shader=>{
        old.onBeforeCompile(shader)
        shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>', `
          float fresnel=pow(1.-max(dot(normal,normalize(vViewPosition)),0.),3.);
          outgoingLight+=fresnel*mix(vec3(.17,.034,.56),vec3(.76,.225,.81),smoothstep(-.1,.76,normal.y))*(.37+.63*smoothstep(-.56,.4,normal.y));
          #include <opaque_fragment>`)
      }
      const plume=m===tail.tail
      next.customProgramCacheKey=()=>plume?'plume':'character'
      materials.set(old,next)
    }
    m.material=materials.get(old)
  })
  let phase=0,run=0,fly=0,skate=0,lean=0,swish=0,lift=0,turn=0,focus=0,compression=0,heading=null
  function animate(dt,t,state){
    if(heading===null)heading=state.yaw
    heading+=angleDiff(heading,state.yaw)*(1-Math.exp(-25*dt))
    root.position.copy(state.p);root.rotation.y=heading
    const speed=Math.hypot(state.vel.x,state.vel.z)
    run=damp(run,state.ground&&!state.dash?Math.min(1,speed/4):0,17,dt)
    fly=damp(fly,!state.ground&&!state.ride?1:0,14,dt)
    skate=damp(skate,state.ride?1:0,11,dt)
    focus=damp(focus,state.aim?1:0,12,dt)
    lift=damp(lift,clamp(state.vel.y/10,-1,1),13,dt)
    lean=damp(lean,state.dash?1:0,18,dt)
    turn=damp(turn,state.bank,8,dt)
    const intensity=clamp(speed/7.8,0,1)
    phase+=dt*run*(7+intensity*11.8)
    const beat=Math.sin(phase),bounce=Math.cos(phase*2),breath=Math.sin(t*2.7)
    compression=damp(compression,state.impact,23,dt)
    const settle=compression
    const drift=Math.max(0,1-run-skate-fly-focus)
    const dip=.036*run+settle*.111+skate*.081+lean*.082+focus*.05
    body.position.y=.016+drift*.009*breath+run*(.034*bounce)-dip
    body.rotation.set(run*.156+lean*.42+skate*(.21-lift*.15)+focus*.107+.08*settle,
      beat*run*.104-skate*.82+focus*.37,-turn*.15+.055*skate)
    body.scale.y=1-.058*settle+.032*fly
    head.rotation.y=-body.rotation.y*.77+Math.sin(t*.89)*.168*drift+turn*.10
    head.rotation.x=.034*breath-body.rotation.x*.81-.18*lift
    head.rotation.z=.052*Math.sin(t*1.27)*drift-turn*.083
    locks.rotation.x=run*.081*Math.sin(phase*2-.81)-lean*.23-skate*.109+.27*settle
    nose.position.y=-.054+.004*Math.pow(Math.max(0,Math.cos(t*7)),8)*drift
    const blink=1-.975*Math.pow(Math.max(0,Math.sin(t*1.56+.4)),252)
    for(let i=0;i<2;i++){
      const {s,leg,shin,paw,arm,elbow}=components[i],cycle=s*beat*run
      ears[i].rotation.x=-.16*run-.18*fly-.295*skate-.48*lean+.07*Math.sin(phase*2-1.12)*run+.2*Math.pow(Math.max(0,Math.cos(3*t+s)),24)+.21*settle
      ears[i].rotation.z=-s*(.051+.045*breath+.09*turn*s)
      eyes[i].scale.y=blink*(1.14-.24*focus-.17*lean+.08*fly)
      brows[i].position.y=.018+.019*s+.01*breath+.028*fly-.019*focus
      // Two-link gait. The paw rolls back under the hip on the planted part of the stride.
      const z=cycle*(.163+.133*intensity)-.057*skate*s
      const sole=.49+body.position.y-.165*run*Math.max(0,s*Math.cos(phase))-.042*skate
      const bend=2*Math.acos(clamp(Math.hypot(sole,z)/.51,.15,1))
      let thigh=-Math.atan2(z,sole)-bend*.5-body.rotation.x
      let knee=bend
      thigh=T.MathUtils.lerp(thigh,-.51+s*.63+lift*.286,fly)
      knee=T.MathUtils.lerp(knee,1.08-.39*lift,fly)
      leg.rotation.x=thigh-skate*s*.31+lean*.3*s
      shin.rotation.x=knee
      paw.rotation.x=-(thigh+knee+body.rotation.x)*(1-fly)+fly*.21
      leg.rotation.z=s*(.056+skate*.364+focus*.091)
      arm.rotation.z=s*(.185+.039*breath+.145*run+fly*(1.03-lift*.42)+skate*(1.19+.15*s)+focus*.61)
      arm.rotation.x=-cycle*.94+.06+lean*1.57+fly*(.48+.32*s)-skate*s*.46-.44*focus
      elbow.rotation.x=-.19-run*.84-fly*.37-.23*skate-.35*focus
      tails[i].rotation.x=.055+run*(.276-.145*cycle)+fly*(.36-.122*lift)+skate*.43+lean*.62+.125*turn*s
      tails[i].rotation.z=s*(.012+.061*run+.09*fly)+.131*turn
    }
    swish=damp(swish,-turn*.72,5.3,dt)
    tail.root.rotation.set(.054+.045*breath+run*(.087+.115*Math.sin(phase-1))-skate*.17-fly*.21-lean*.26,
      swish*(1-.68*skate)-.93+.215*Math.sin(t*1.92)+run*.14*Math.sin(phase*.5)+1.59*skate,.17*Math.cos(t*2))
    tail.wave(t,.103+.084*run+.048*fly)
    tail.glow.material.opacity=.43+.125*breath+.41*focus
  }
  return {root,animate}
}
