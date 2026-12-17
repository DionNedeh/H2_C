import * as T from 'three'
import {mesh,joint,tube,sweep,halo,rgb,lit,random,texture} from './art.js'
import {v,clamp,damp,tau} from './motion.js'

const plum=0x342445,fur=0x332940,coal=0x191426,cream=0xffdfcf
const gilt=new T.MeshStandardMaterial({color:0xf7ad69,metalness:.35,roughness:.32})
const fleece=new T.MeshStandardMaterial({vertexColors:true,roughness:.88})
function hair(g,points,widths,base,top,aspect=1){
  return mesh(g,sweep(points,widths,aspect,10,14,t=>rgb(base).lerp(rgb(top),t*t)),fleece)
}
function face(g){
  const head=joint(g,0,1.38,.03),ears=[],eyes=[]
  mesh(head,'orb',fur,0,.01,0,.435,.39,.386)
  mesh(head,'orb',cream,0,-.14,.22,.29,.18,.18)
  const eyeTex=texture(256,c=>{
    const a=c.createLinearGradient(0,0,0,256)
    ;['#0c051b','#381154','#a83afd','#efadff'].forEach((x,i)=>a.addColorStop(i/3,x))
    c.fillStyle=a;c.fillRect(0,0,256,256)
    c.fillStyle='#180b2b';c.beginPath();c.ellipse(127,100,55,97,0,0,tau);c.fill()
    c.fillStyle='#fff';for(const [x,y,r] of [[84,67,27],[156,162,12],[101,201,5]]){c.beginPath();c.arc(x,y,r,0,tau);c.fill()}
  })
  const iris=new T.MeshBasicMaterial({map:eyeTex})
  for(const s of [-1,1]){
    const ear=joint(head,s*.264,.212,-.05);ears.push(ear)
    const spine=[v(),v(s*.05,.14,-.008),v(s*.109,.31,-.026),v(s*.16,.53,-.08)]
    hair(ear,spine,[.137,.17,.119,.004],coal,0x655076,.66)
    hair(ear,[v(0,.048,.067),v(s*.052,.16,.074),v(s*.105,.31,.022),v(s*.15,.463,-.045)],[.055,.126,.079,.002],0x8e47ac,0xf7a8de,.37)
    for(let j=0;j<3;j++)hair(ear,[v(s*.052,.06,.115),v(s*(.06+j*.035),.22+j*.025,.1)],[.055,.001],0xb087be,0xf5c5e9,.5)
    hair(head,[v(.19*s,-.095,.115),v(.356*s,-.093,.133),v(.534*s,-.036,.132)],[.17,.129,.001],0xffdecd,0xdfafc6)
    hair(head,[v(.24*s,-.1,.1),v(.43*s,-.21,.14)],[.117,.001],0xf9dacc,0xefbed8)
    for(let j=0;j<3;j++)hair(head,[v(.28*s,j*.053,-.035),v((.492-j*.016)*s,.012+j*.107,-.12)],[.11,.004],fur,0x605078)
    const eye=joint(head,.181*s,.019,.327);eyes.push(eye);eye.rotation.y=s*.45;eye.rotation.z=s*.1
    mesh(eye,'orb',coal,0,.01,0,.134,.144,.055)
    mesh(eye,'orb',0xfff0ec,0,0,.015,.127,.131,.056)
    mesh(eye,new T.CircleGeometry(1,32),iris,-.017*s,.006,.074,.086,.112,1)
    hair(head,[v(.08*s,.154,.351),v(.178*s,.195,.312),v(.282*s,.186,.218)],[.014,.044,.007],coal,0x473044,.74)
    mesh(head,'orb',cream,.06*s,-.118,.35,.125,.104,.13)
    for(let i=0;i<3;i++)mesh(head,'bud',0x744c62,s*(.108+.02*i),-.128+i%2*.025,.464-.015*i,.006)
  }
  mesh(head,'orb',0x201827,0,-.064,.465,.071,.046,.044)
  mesh(head,'bud',lit(0xffdedb),-.02,-.043,.502,.015,.007,.005)
  tube(head,[v(-.116,-.17,.445),v(0,-.182,.454),v(.12,-.163,.447),v(.147,-.139,.418)],.008,0x3b1b32)
  const rnd=random(11)
  for(let j=0;j<12;j++){
    const x=(rnd()-.5)*.37,z=.2-rnd()*.46
    hair(head,[v(x-.09,.246,z),v(x-.052,.39,z+.016),v(x+.08,.43+rnd()*.05,z-.02),v(x+.125,.55+rnd()*.055,z-.097)],[.072,.099,.061,.001],0x392132,j%2?0x9c4d47:0x704253)
  }
  hair(head,[v(-.23,.24,.151),v(-.14,.374,.193),v(.057,.34,.25),v(.22,.237,.293),v(.314,.262,.204)],[.03,.115,.113,.069,.001],0x46202c,0x9a503f)
  return {head,ears,eyes}
}
// Give the plume a broken, feathery outline. A root and a tip follow
// neighboring sections of the animated mesh so the strands never detach.
function groom(tail,colors){
  const rnd=random(733),count=8700
  const geom=new T.BufferGeometry(),strand=new Float32Array(count*9),tints=[]
  const shape=new T.BufferAttribute(strand,3)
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
  geom.setAttribute('color',new T.Float32BufferAttribute(tints,3))
  const strands=mesh(tail,geom,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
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
    }
    shape.needsUpdate=true
    geom.computeVertexNormals()
  }
}
function makeTail(body){
  const root=joint(body,0,.609,-.172)
  const curve=[v(0,0,0),v(.02,-.09,-.37),v(.09,.026,-.79),v(.23,.31,-1.09),v(.36,.672,-1.18),v(.48,.84,-1.081),v(.58,.93,-.91)]
  const colors=t=>rgb(0x322544).lerp(rgb(0x624485),t).lerp(rgb(0xc244fc),T.MathUtils.smoothstep(t,.58,.8)).lerp(rgb(0xffdfff),T.MathUtils.smoothstep(t,.81,1))
  const tailMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.8})
  tailMat.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance += vColor.rgb * smoothstep(.28,.87,vColor.b)*.9;')}
  const tail=mesh(root,sweep(curve,[.09,.203,.303,.322,.223,.116,.002],1,22,36,colors),tailMat)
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
  const root=joint(scene),body=joint(root),coat=joint(body,0,.68,0)
  const {head,ears,eyes}=face(body),tail=makeTail(body)
  const components=[]
  mesh(body,'orb',plum,0,.897,0,.256,.38,.195)
  mesh(body,'orb',coal,0,.584,0,.224,.185,.176)
  const hem=mesh(coat,new T.CylinderGeometry(.191,.34,.462,32,1,true),new T.MeshStandardMaterial({color:0x302040,side:T.DoubleSide}),0,-.038,0,1,1,.82)
  hem.rotation.x=-.15
  mesh(coat,'ring',gilt,0,-.26,.034,.34,.28,.34).rotation.x=Math.PI/2-.15
  for(let i=0;i<5;i++)for(const s of [-1,1])mesh(body,'bud',gilt,s*.065,.592+i*.107,.24-i*.014,.021,.021,.014)
  for(const s of [-1,1]){
    mesh(body,'orb',0x643467,.107*s,1.099,.108,.099,.185,.062).rotation.z=-s*.42
    tube(body,[v(s*.205,1.235,.086),v(s*.115,1.121,.172),v(s*.023,.94,.196)],.01,gilt)
    const leg=joint(body,s*.119,.578,0),shin=joint(leg,0,-.239,.03)
    mesh(leg,'orb',fur,0,-.127,0,.104,.19,.112)
    mesh(shin,'orb',coal,0,-.13,-.024,.079,.167,.082)
    mesh(shin,'orb',0x281e37,0,-.25,.049,.102,.092,.148)
    for(let j=-1;j<=1;j++)mesh(shin,'bud',fur,j*.052,-.268,.153,.044,.058,.059)
    const arm=joint(body,s*.23,1.055,0),elbow=joint(arm,0,-.222,0)
    mesh(arm,'orb',plum,0,-.1,0,.094,.163,.099)
    mesh(elbow,'orb',plum,0,-.101,0,.083,.154,.092)
    mesh(elbow,'post',0x533459,0,-.166,0,.097,.077,.095)
    mesh(elbow,'post',gilt,0,-.194,0,.099,.013,.096)
    mesh(elbow,'orb',coal,0,-.246,.014,.083,.098,.081)
    mesh(elbow,'bud',fur,-s*.056,-.241,.068,.036,.049,.035)
    components.push({s,leg,shin,arm,elbow})
  }
  mesh(body,'hoop',0x8c4388,0,1.143,0,.273,.264,.27).rotation.x=Math.PI/2
  const pin=mesh(body,'gem',lit(0xf9bcff),0,1.04,.211,.039,.061,.028)
  mesh(body,'hoop',gilt,0,1.032,-.184,.076).rotation.y=Math.PI
  mesh(body,'gem',lit(0xffc881),0,1.032,-.193,.033,.065,.022)
  for(const s of [-1,1]){
    tube(coat,[v(s*.076,.213,-.16),v(s*.123,-.012,-.21),v(s*.193,-.228,-.207)],.009,gilt)
    for(let j=0;j<3;j++)tube(coat,[v(s*.107,.082-j*.048,-.201),v(s*.176,.138-j*.048,-.142),v(s*.202,.139-j*.048,-.136)],.006,gilt)
  }
  // Backlighting on the edges of the ears, fur, fabric and plume.
  const materials=new Map()
  root.traverse(m=>{
    if(!m.isMesh||!m.material.isMeshStandardMaterial)return
    m.castShadow=true
    const old=m.material
    if(!materials.has(old)){
      const next=old.clone()
      next.onBeforeCompile=shader=>{
        old.onBeforeCompile(shader)
        shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>', `
          float fresnel=pow(1.-max(dot(normal,normalize(vViewPosition)),0.),3.);
          outgoingLight+=fresnel*mix(vec3(.33,.066,.83),vec3(1.15,.43,.83),smoothstep(-.1,.76,normal.y))*(.37+.63*smoothstep(-.56,.4,normal.y));
          #include <opaque_fragment>`)
      }
      const plume=m===tail.tail
      next.customProgramCacheKey=()=>plume?'plume':'character'+(old===fleece?'fur':'')
      materials.set(old,next)
    }
    m.material=materials.get(old)
  })
  let phase=0,run=0,fly=0,skate=0,lean=0,swish=0
  function animate(dt,t,state){
    root.position.copy(state.p);root.rotation.y=state.yaw
    const speed=Math.hypot(state.vel.x,state.vel.z)
    run=damp(run,state.ground?Math.min(1,speed/6):0,14,dt)
    fly=damp(fly,!state.ground&&!state.ride?1:0,13,dt)
    skate=damp(skate,state.ride?1:0,12,dt);lean=damp(lean,state.dash?1:0,18,dt)
    phase+=dt*(4+Math.min(speed,9)*1.65)
    const beat=Math.sin(phase),bounce=Math.cos(phase*2),breath=Math.sin(t*2.7)
    body.position.y=.01+breath*.014+run*(-.012-bounce*.045)-.108*state.impact-.069*skate
    body.rotation.set(run*.145+lean*.32+skate*.16,beat*run*.103+skate*.61,-state.bank*.23-.09*skate)
    body.scale.y=1-.115*state.impact+.026*fly
    head.rotation.y=-body.rotation.y*.94+Math.sin(t*.97)*.13*(1-run-skate-fly)
    head.rotation.x=.025*breath-body.rotation.x*.76-.08*fly
    head.rotation.z=.03*Math.sin(t*1.44)-state.bank*.11
    const blink=1-.96*Math.pow(Math.max(0,Math.sin(t*1.84+.4)),210)
    for(let i=0;i<2;i++){
      const {s,leg,shin,arm,elbow}=components[i],cycle=s*beat*run
      ears[i].rotation.x=-.13*run-.24*fly-.26*skate+.09*Math.sin(phase*2)*run+.14*Math.pow(Math.max(0,Math.cos(3*t+s)),18)
      ears[i].rotation.z=-s*(.084+.05*breath)
      eyes[i].scale.y=blink
      leg.rotation.x=cycle*.87+fly*(-.32+s*.66)+skate*(-.42+s*.43)-.18*state.impact
      shin.rotation.x=Math.max(0,s*Math.cos(phase))*.91*run+fly*.93+skate*.81+.46*state.impact
      leg.rotation.z=s*(.04+skate*.41)
      arm.rotation.z=s*(.191+.06*breath+.18*run+fly*1.1+skate*1.27)
      arm.rotation.x=-cycle*.92-.12+lean*1.4+fly*.45+skate*s*.4
      elbow.rotation.x=-.13-run*.72-fly*.3-.14*skate
    }
    coat.rotation.x=.08+run*.19+fly*.32+skate*.22
    swish=damp(swish,-state.bank*.64,6,dt)
    tail.root.rotation.set(-.015+.045*breath+run*(.077+.14*Math.sin(phase-1))-skate*.27-fly*.19,swish-.826+.22*Math.sin(t*1.92)+run*.14*Math.sin(phase*.5),.1*Math.cos(t*2))
    tail.wave(t,.11+.084*run)
    tail.glow.material.opacity=.47+.125*breath+(state.aim ? .45 : 0)
    pin.rotation.y=t
  }
  return {root,animate}
}
