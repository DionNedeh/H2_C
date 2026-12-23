import * as T from 'three'
import {geo,halo,joint,mesh,rgb} from './art.js'
import {localLights} from './lamplight.js'
import {tau,v,angleDiff} from './motion.js'
import {spring,springPoint} from './springs.js'
import {loosePages} from './loose-pages.js'

const paper=0xffedc5,apricot=0xffbb83,gold=0xf8b14b,red=0xbb354a,ink=0x492746

// Build a single coloured mesh for each moving part. Each cross-section is
// wound around the spine, with one vertex at a pointed end or a closed cap.
function folds(){
  const pos=[],colors=[]
  function face(a,b,c,tint){
    pos.push(...a,...b,...c)
    const {r,g,b:blue}=rgb(tint)
    for(let i=0;i<3;i++)colors.push(r,g,blue)
  }
  function loft(rings,color){
    for(let k=1;k<rings.length;k++){
      const a=rings[k-1],b=rings[k]
      for(let j=0;j<Math.max(a.length,b.length);j++){
        const tint=color(k-1,j),i=(j+1)%a.length,n=(j+1)%b.length
        if(a.length>1)face(a[j],a[i],b[j%b.length],tint)
        if(b.length>1)face(a[i],b[n],b[j],tint)
      }
    }
  }
  function detail(shape,tint,x,y,z,w,h,d,tilt=0){
    const g=geo[shape],p=g.attributes.position
    const rotate=new T.Matrix4().makeRotationZ(tilt),scale=v(w,h,d)
    const corners=Array.from({length:p.count},(_,i)=>{
      const point=v().fromBufferAttribute(p,i).multiply(scale).applyMatrix4(rotate)
      return [x+point.x,y+point.y,z+point.z]
    })
    const ids=g.index.array
    for(let i=0;i<ids.length;i+=3)face(corners[ids[i]],corners[ids[i+1]],corners[ids[i+2]],tint)
  }
  function finish(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    g.computeVertexNormals()
    return g
  }
  return {loft,detail,finish}
}

function swallowBody(){
  const {loft,detail,finish}=folds()
  const section=([z,y,w,h,x=0])=>!w?[[x,y,z]]:Array.from({length:8},(_,i)=>
    [x+w*Math.cos(i*tau/8),y+h*Math.sin(i*tau/8),z])
  // Deep keel under the hinge, crimson throat and a gold folded beak.
  loft([[-.286,.049],[-.17,.023,.051,.043],[-.074,.012,.09,.078],[.11,.01,.104,.108],
    [.128,.016,.101,.102],[.18,.05,.086,.08],[.225,.068,.074,.069],[.281,.074,.045,.038],
    [.287,.071,.042,.022],[.369,.062]].map(section),(k,j)=>{
    if(k>=7)return j<4?0xffcb57:0xd87931
    if(k===3)return gold
    if(j===1||j===2)return k>=5?red:ink
    if(j===0||j===3)return k>=5?ink:0xf78e6c
    return k===4?red:j===4||j===7?apricot:paper
  })
  for(const s of [-1,1]){
    // Two folded streamers grow from a common rump. The tips rise
    // above the spine so the fork reads in silhouette from below.
    loft([[-.527,.146,0,0,s*.239],[-.349,.08,.061,.014,s*.103],
      [-.202,.035,.049,.021,s*.036],[-.103,.021,0,0,0]].map(section),
      (k,j)=>j===0||j===3?gold:j>=4?apricot:k===0?red:0xe75758)
    detail('bud',gold,s*.069,.079,.223,.016,.029,.028)
    detail('bud',0x231833,s*.075,.079,.224,.015,.022,.022)
    detail('bud',0xfffdea,s*.087,.087,.232,.004,.006,.006)
  }
  return finish()
}

function sail(){
  const {loft,finish}=folds()
  // The upper ridges meet a thinner layer of paper wrapped back under
  // the wing. The last two bands turn into a pinstripe along the spar.
  const section=[[1,.004],[.82,.012],[.61,.046],[.22,.027],[.12,.021],[.065,.016],
    [0,.004],[0,-.006],[.065,-.011],[.12,-.012],[.22,-.013],[.61,-.023],[.82,-.01],[1,-.005]]
  const tints=[red,0xff916a,paper,apricot,ink,gold,0xcf692c,gold,ink,apricot,paper,0xff916a,red,gold]
  // Stations along the spar. Between them the trailing edge is cut back in
  // steps, so the hem reads as a row of folded paper feathers.
  const spar=[[0,.014,1,.157,-.165],[.096,.026,1,.144,-.179],[.13,.034,.97,.128,-.158],
    [.2,.047,.9,.099,-.199],[.222,.051,.88,.089,-.172],[.28,.062,.82,.063,-.211],[.302,.062,.77,.045,-.187],
    [.36,.061,.66,-.009,-.231],[.38,.061,.6,-.03,-.212],[.435,.065,.46,-.091,-.252],[.456,.068,.4,-.115,-.236],
    [.505,.074,.27,-.178,-.264]]
  const rings=spar.map(([x,y,k,front,back])=>section.map(([u,h])=>[x,y+h*k,front+u*(back-front)]))
  rings.unshift([[0,.014,0]])
  rings.push([[.566,.102,-.266]])
  loft(rings,(k,j)=>k===0?apricot:(j===12||j===0)&&k%2?gold:tints[j])
  return finish()
}

function letter(){
  const {detail,finish}=folds()
  for(const s of [-1,1]){
    detail('cube',gold,s*.033,-.029,0,.019,.079,.017,s*.46)
  }
  detail('cube',apricot,0,-.117,0,.264,.15,.032)
  detail('cube',paper,0,-.117,0,.247,.135,.036)
  for(const side of [-1,1]){
    // Both faces carry the envelope fold and its pressed wax seal.
    for(const s of [-1,1]){
      detail('cube',red,s*.059,-.087,side*.019,.146,.009,.005,s*.549)
      detail('cube',gold,s*.059,-.15,side*.019,.135,.006,.004,-s*.448)
    }
    detail('bud',red,0,-.119,side*.023,.031,.031,.011)
    detail('cube',gold,0,-.119,side*.034,.018,.018,.004,Math.PI/4)
  }
  return finish()
}

function stationery(){
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.53,emissive:0x452319,flatShading:true})
  m.onBeforeCompile=localLights
  return m
}

// A swallow rows with the whole wing but steers with the hand. Everything
// beyond the wrist lags the arm, tucks in as it rises and spreads as it falls.
const wrist=`#include <beginnormal_vertex>
  vec3 bent=position;
  {
    float k=smoothstep(.12,.34,position.x),reach=max(0.,position.x-.2);
    float a=hand.x*k,back=hand.y*k;
    bent.x-=reach*(1.-cos(a)*cos(back));
    bent.y+=reach*sin(a);
    bent.z-=reach*sin(back);
    // The loose hem ripples from the shoulder out to the tip.
    float hem=(1.-smoothstep(-.2,.02,position.z))*smoothstep(.05,.3,position.x);
    bent.y+=hem*.016*sin(hand.z-19.*position.x)*(1.+hand.w);
  }`
// The two long streamers behind it swing out of a turn and flutter in turn.
const streamers=`#include <beginnormal_vertex>
  vec3 bent=position;
  {
    float k=1.-smoothstep(-.53,-.14,position.z);
    float side=position.x<0.?-1.:1.;
    bent.x+=k*k*(hand.x+side*hand.w)+.021*k*sin(hand.z*.61+side*1.3+9.*position.z);
    bent.y+=k*k*hand.y+.028*k*sin(hand.z*.53+side*.9+11.*position.z);
  }`
function supple(material,hand,shape){
  const lit=material.onBeforeCompile
  material.onBeforeCompile=shader=>{
    lit(shader)
    shader.uniforms.hand=hand
    shader.vertexShader='uniform vec4 hand;\n'+shader.vertexShader
      .replace('#include <beginnormal_vertex>',shape)
      .replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed=bent;')
  }
  // Without this Three draws the wings with the program of the body.
  material.customProgramCacheKey=()=>shape
  return material
}

export function mailSwallow(parent){
  const bird=joint(parent),shell=stationery(),foil=stationery()
  const feather={value:new T.Vector4()},tail={value:new T.Vector4()}
  bird.name='Night Post · Swallow'
  foil.onBeforeCompile=shader=>{
    localLights(shader)
    shader.vertexShader='varying vec2 fold;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      fold=position.xz-vec2(.229,-.042);`)
    shader.fragmentShader='varying vec2 fold;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float r=length(fold);
      float aa=clamp(fwidth(r),.0004,.014);
      float star=pow(abs(fold.x),.65)+pow(abs(fold.y),.65);
      float band=1.-smoothstep(.058-aa,.058+aa,r);
      float ink=1.-smoothstep(.05-aa,.05+aa,r);
      float foil=1.-smoothstep(.11-aa,.11+aa,star);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.49,.13),band);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.52,.041,.073),ink*(1.-foil));
    `)
  }
  supple(foil,feather,wrist)
  mesh(bird,swallowBody(),supple(stationery(),tail,streamers))
  const wing=sail(),wings=[-1,1].map(s=>mesh(bird,wing,foil,s*.037,.018,0,s,1,1))
  const parcel=mesh(bird,letter(),shell,0,-.073,.036)
  halo(bird,0,.037,0,1.173,0xffbb57,.37)
  // Loose sheets slip out from under the letter whenever it hurries.
  const mail=loosePages(9),slips=Array.from({length:9},()=>({from:v(),age:9,seed:0}))
  parent.add(mail.pages)
  const flight=springPoint(6.6,.82),bank=spring(9,.7),sway=spring(8,.34),drag=spring(9,.4),lift=spring(8,.5)
  let lastPost,power=1,owed=0,turnNext=0
  const dir=v(),next=v()
  return (t,dt,s,p)=>{
    dir.subVectors(p,s.p).setY(0)
    const lead=Math.min(2.93,dir.length()*.64)
    dir.normalize()
    const yaw=Math.atan2(dir.x,dir.z),{velocity:u}=flight
    const fresh=lastPost!==s.visits.post||bird.position.distanceToSquared(s.p)>12**2
    if(fresh){
      flight(next.set(s.p.x,s.p.y+1.57,s.p.z),0,true)
      bird.rotation.y=yaw
      bank(0,0,true);sway(0,0,true);drag(0,0,true);lift(0,0,true)
      for(const slip of slips)slip.age=9
    }
    lastPost=s.visits.post
    // A long weave from side to side, highest at each end of the swing.
    next.copy(s.p).addScaledVector(dir,lead)
    const weave=Math.sin(t*2.3),along=dir.x*u.x+dir.z*u.z,aside=dir.z*u.x-dir.x*u.z
    next.y+=1.84+.2*Math.cos(t*4.6)+.06*Math.cos(t*3.34)
    next.x+=dir.z*.6*weave;next.z-=dir.x*.6*weave
    bird.position.copy(flight(next,dt))
    const turn=angleDiff(bird.rotation.y,yaw+T.MathUtils.clamp(aside*.16,-.4,.4))
    const tilt=bank(T.MathUtils.clamp(-turn*.45-aside*.26,-.6,.6),dt)
    // Quick beats to climb or to catch up, then a glide on open wings.
    const work=T.MathUtils.clamp(.5+u.y*.7+Math.abs(along)*.12+.85*Math.sin(t*1.7+3.2),.12,1)
    power=T.MathUtils.damp(power,work,5,dt)
    const flap=(.68+.21*Math.cos(3.3*t))*power,beat=12.88*t+.3*Math.sin(12.88*t)
    bird.rotation.set(T.MathUtils.clamp(-u.y*.17+.02*along,-.45,.45)-.058*power*Math.cos(beat),
      bird.rotation.y+turn*(1-Math.exp(-13*dt)),tilt,'YXZ')
    // The bird tucks the letter in on a deep downstroke. Otherwise a
    // sharp reversal can carry a corner through the folded primary.
    const raise=.11+.16*(1-power)+flap*Math.cos(beat)
    const swing=1-.42*T.MathUtils.smoothstep(-raise,.32,.74)
    const loose=sway(T.MathUtils.clamp(-.77*tilt-turn*.2,-.55,.55),dt)
    parcel.rotation.set(T.MathUtils.clamp(drag(.12*along+.2*u.y,dt),-.5,.5),0,T.MathUtils.clamp(loose,-.6,.6)*swing)
    for(const wing of wings){
      wing.rotation.z=wing.scale.x*raise
      wing.rotation.x=.14*power*Math.sin(beat)
    }
    // The hand still falls while the arm has begun to rise.
    const rise=Math.max(0,Math.sin(beat+Math.PI))
    feather.value.set(.62*power*Math.cos(beat-1.05)+.1*(1-power)*Math.sin(t*5),.16+.5*power*rise,(t*21)%628.32,.8*(1-power))
    tail.value.set(-.2*tilt-.12*T.MathUtils.clamp(turn,-1,1),lift(T.MathUtils.clamp(-u.y*.07,-.16,.16),dt),(t*21)%628.32,.05*power*Math.cos(beat)-.03*Math.abs(tilt))
    owed-=dt
    if(owed<0&&!fresh&&along*along+aside*aside>1.6){
      const slip=slips[turnNext]
      owed=.34+.3*(turnNext%3)
      slip.from.set(0,-.12,-.16).applyQuaternion(bird.quaternion).add(bird.position)
      slip.age=0;slip.seed=turnNext*1.93+1;turnNext=(turnNext+1)%slips.length
    }
    slips.forEach((slip,i)=>{slip.age+=dt;mail.fall(i,slip.from,slip.age,slip.age/3.1,slip.seed)})
    mail.show(t)
  }
}
