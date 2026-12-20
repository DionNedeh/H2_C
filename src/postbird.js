import * as T from 'three'
import {postRuns} from './isles.js'
import {box,postalGoal} from './post.js'
import {tau,v} from './motion.js'
import {batcher,mesh,joint,shadow,halo,lit,taper,tube,rgb} from './art.js'

const red=0xb73546,ink=0x362134,gold=0xeab36a,ivory=0xffdb9d,sky=0x97ffff
function postbox({scene,solid},box){
  const root=joint(scene,box.x,box.y,box.z)
  root.rotation.y=-.83
  const {put,flush}=batcher(root)
  solid(box.x,box.y,box.z,.38,2.02)
  shadow(root,0,.01,0,1.97,1.78,.8)
  put('post',ink,0,.117,0,.46,.232,.46)
  put('enamel',red,0,.947,0,.333,1.53,.333)
  for(const y of [.225,.403,1.17,1.648,1.72])
    put('giltPost',gold,0,y,0,.364,.036,.364)
  for(let i=0;i<14;i++){
    const a=tau*i/14
    put('pole',0x923451,.33*Math.sin(a),.799,.33*Math.cos(a),.027,.69,.027)
  }
  put('lustre',red,0,1.716,0,.379,.263,.379)
  put('bud',gold,0,1.989,0,.087,.124,.087)
  put('gilt',gold,0,1.368,.348,.537,.174,.072)
  put('cube',ink,0,1.369,.387,.426,.104,.023)
  put('gilt',gold,0,.916,.326,.466,.321,.058)
  put('cube',ivory,0,.916,.345,.415,.269,.043,0,0,0,true)
  for(const s of [-1,1]){
    put('cube',red,s*.094,.967,.369,.237,.023,.023,0,0,s*.59)
    // Nested enamel feathers and a cap over each wing root.
    for(let i=0;i<4;i++){
      const x=s*(.44+i*.055),y=1.26+i*.124,a=s*(.2+i*.14)
      put('bud',gold,x,y,-.077,.286,.076,.055,0,0,a)
      put('ceramic',i%2?ivory:0xffb97b,x,y,-.077,.249,.051,.069,0,0,a)
    }
    put('giltPost',gold,s*.358,1.328,-.073,.111,.137,.111,Math.PI/2)
    put('ceramic',red,s*.358,1.328,.008,.086,.086,.042)
    put('gem',ivory,s*.358,1.328,.051,.038,.062,.017,0,0,0,true)
  }
  put('ceramic',red,0,.905,.385,.056,.056,.019)
  put('gem',gold,0,.905,.404,.025,.034,.007)
  for(let i=0;i<14;i++){
    const a=tau*i/14
    put('gem',gold,.339*Math.sin(a),1.536,.339*Math.cos(a),.041,.074,.014,0,a)
    put('bud',ivory,.345*Math.sin(a),1.54,.345*Math.cos(a),.017,.029,.014,0,a,0,true)
  }
  flush()
  const flag=joint(root,.382,1.29,.035)
  mesh(flag,'pole',ink,0,.244,0,.023,.511,.023)
  mesh(flag,'cube',red,.118,.478,0,.226,.141,.055)
  mesh(flag,'bud',lit(ivory),.121,.472,.04,.05)
  const glint=halo(root,0,1.028,.472,1.15,0xffbb57,.38)
  return (t,s)=>{
    flag.rotation.z=s.visits.best.size?.08:-1.62
    glint.material.opacity=.43+.14*Math.cos(3*t)
  }
}

// A folded swallow. Triangular creases meet on the wing hinges instead
// of scaling a flat bird in and out as the wings flap.
function swallow(parent){
  const bird=joint(parent),wings=[]
  const paper=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,emissive:0x653920,roughness:.6})
  paper.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 leaf;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      leaf=position;`)
    shader.fragmentShader='varying vec3 leaf;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float wing=abs(leaf.x);
      float foil=1.-smoothstep(.001,.006,abs(wing-.356-.295*leaf.z));
      float seal=1.-smoothstep(.037,.043,length(vec2(wing-.222,leaf.z+.059)));
      float gold=1.-smoothstep(.011,.017,abs(wing-.222)+abs(leaf.z+.059)*.55);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.467,.045,.078),seal*.88);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.479,.099),max(foil,gold));
    `)
  }
  function fold(frame,faces){
    const pos=[],colors=[]
    for(const [col,...corners] of faces){
      const c=rgb(col)
      for(const pt of corners){pos.push(...pt);colors.push(c.r,c.g,c.b)}
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    geo.computeVertexNormals()
    mesh(frame,geo,paper)
  }
  for(const s of [-1,1]){
    fold(bird,[
      [ivory,[0,.054,-.257],[.087*s,.025,.143],[0,-.072,.118]],
      [0xf4bd89,[0,.054,-.257],[s*.087,.025,.143],[0,.091,.294]],
      [0xffe5bc,[0,-.072,.118],[s*.087,.025,.143],[0,.091,.294]],
      [0xff9679,[0,.054,-.157],[s*.224,.119,-.463],[s*.043,.014,-.122]],
      [gold,[0,.117,.241],[s*.032,.065,.211],[0,.067,.377]]
    ])
    const wing=joint(bird,s*.057,.026,0)
    const tip=[s*.546,.068,-.251],front=[0,0,.147],back=[0,0,-.154],crease=[s*.272,.075,-.035]
    fold(wing,[
      [0xfff4cd,front,tip,crease],
      [0xffe7a5,front,crease,back],
      [0xf69182,back,crease,tip],
      [0xffc574,back,tip,[s*.296,-.014,-.218]]
    ])
    wings.push({wing,s})
    mesh(bird,'bud',0x362437,s*.034,.057,.213,.013)
  }
  halo(bird,0,.037,0,1.173,0xffbb57,.37)
  mesh(bird,'cube',lit(0xffecd4),0,-.096,.04,.23,.122,.02)
  mesh(bird,'bud',red,0,-.091,.056,.024)
  let lastPost
  return (t,dt,s,p)=>{
    if(lastPost!==s.visits.post)bird.position.copy(s.p).y+=1.57
    lastPost=s.visits.post
    const dir=p.clone().sub(s.p).setY(0).normalize()
    const lead=Math.min(2.93,s.p.distanceTo(p)*.64)
    const next=s.p.clone().addScaledVector(dir,lead)
    next.y+=1.84+.235*Math.cos(t*3.34)
    next.x+=dir.z*.48*Math.sin(t*3.1);next.z-=dir.x*.48*Math.sin(t*3.1)
    bird.position.lerp(next,1-Math.exp(-dt*7.1))
    const turn=Math.atan2(dir.x,dir.z)-bird.rotation.y
    bird.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-13*dt))
    bird.rotation.z=.19*Math.cos(t*3.1)
    bird.rotation.x=.109*Math.sin(t*3.34)-.058*Math.cos(12.88*t)
    const flap=.68+.21*Math.cos(3.3*t)
    for(const {wing,s} of wings){
      wing.rotation.z=s*(.11+flap*Math.cos(12.88*t))
      wing.rotation.x=.14*Math.sin(12.88*t)
    }
  }
}
function chime(root){
  const ring=joint(root)
  for(const r of [1.63,1.84]){
    mesh(ring,'ring',lit(r===1.63?ivory:sky),0,.159,0,r,r,.86).rotation.x=Math.PI/2
  }
  const brass=0xc77e43,bells=[]
  for(let i=0;i<3;i++){
    const bell=joint(root)
    mesh(bell,'hoop',gold,0,.289,0,.118)
    taper(bell,brass,0,.088,0,.105,.258,.369)
    taper(bell,gold,0,-.09,0,.259,.31,.065)
    mesh(bell,'bud',lit(sky),0,-.171,0,.087)
    halo(bell,0,-.121,0,1.8,0xffb755,.57)
    bells.push(bell)
  }
  const ribbon=joint(root)
  for(let i=0;i<3;i++){
    const points=[]
    for(let j=0;j<23;j++){
      const a=i*tau/3+j*.085
      points.push(v(Math.sin(a)*1.696,.22+.074*j,Math.cos(a)*1.696))
    }
    tube(ribbon,points,.009,lit(0xffc57f),23,4)
  }
  return t=>{
    bells.forEach((b,i)=>{
      const a=t*1.28+i*tau/3
      b.position.set(Math.sin(a)*1.59,2.68+.22*Math.sin(a*4),Math.cos(a)*1.59)
      b.rotation.z=.316*Math.sin(t*4.2+i)
    })
    ribbon.rotation.y=t*1.07
  }
}
export function nightMail(context){
  const boxes=[box,...postRuns.map(r=>r.at(-1))].map(p=>postbox(context,p))
  const flock=joint(context.scene),target=joint(flock)
  let guide,ring,previous=0
  return (t,camera,s)=>{
    for(const update of boxes)update(t,s)
    flock.visible=!!s.visits.post
    if(!flock.visible)return
    if(!guide){guide=swallow(flock);ring=chime(target)}
    const {p}=postalGoal(s.visits.post)
    target.position.copy(p)
    target.rotation.y=t*.4
    guide(t,Math.min(.1,t-previous),s,p)
    ring(t)
    previous=t
  }
}
