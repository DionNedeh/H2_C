import * as T from 'three'
import {v} from './motion.js'
import {mesh,joint,batcher,lit,halo,shadow,taper,random,tube} from './art.js'
import {elevation} from './land.js'
import {pip,chimes,nursery,conductor,berths} from './journey.js'

const gold=0xe4a65a,silk=0xffddae,night=0x28192e,ivory=0xf1d6a5
export function resident(parent,kind,x,y,z,size=1){
  const root=joint(parent,x,y,z),coat=joint(root),head=joint(coat,0,1.085,.024)
  const owl=kind==='owl',cat=kind==='cat',moth=kind==='moth'
  const color=owl?0x845341:cat?0x3e354f:moth?0x9775c6:0x9f5835
  const trim=cat?0x394988:owl?0x6e263c:moth?0x8762b5:0x126669
  root.scale.setScalar(size)
  const body=batcher(coat),face=batcher(head),eyes=[],wings=[]
  body.put('orb',trim,0,.56,0,.379,.47,.284)
  body.put('orb',silk,0,.572,.196,.214,.314,.131)
  body.put('post',gold,0,.738,0,.386,.075,.305)
  body.put('bud',0xcd4b52,0,.724,.316,.094,.096,.072)
  for(let i=0;i<3;i++)body.put('bud',gold,0,.366+.119*i,.326,.028,.028,.019)
  for(const s of [-1,1]){
    body.put('orb',trim,s*.195,.533,.222,.11,.221,.084,0,0,-s*.24)
    body.put('orb',0xb43850,s*.095,.731,.342,.105,.074,.047,0,0,s*.21)
  }
  face.put('orb',color,0,0,0,.497,.431,.408)
  for(const s of [-1,1]){
    body.put('orb',color,s*.182,.098,.067,.143,.108,.181)
    body.put('orb',color,s*.34,.537,.13,.111,.21,.136,.36,0,s*.312)
    if(owl||cat){
      face.put('spike',color,s*.314,.318,-.049,.178,.457,.145,0,0,-s*.538)
      face.put('spike',0xd28b89,s*.321,.327,.01,.116,.282,.116,0,0,-s*.538)
    }else if(!moth){
      face.put('orb',color,s*.366,.273,0,.143,.143,.096)
      face.put('orb',0xf39680,s*.366,.279,.063,.091,.091,.054)
    }else{
      face.put('pole',night,s*.197,.474,0,.019,.361,.018,0,0,-s*.556)
      face.put('bud',silk,s*.292,.624,0,.062)
      const wing=joint(coat,s*.212,.71,-.094);wings.push(wing)
      for(let j=0;j<2;j++){
        mesh(wing,'orb',j?0x718aec:0xc58bdd,s*.352,j?-.212:.17,0,.369,.211,.053).rotation.z=j?-s*.38:s*.566
        mesh(wing,'orb',lit(j?0xacf8ff:0xffd2fd),s*.52,j?-.27:.29,.049,.085,.075,.023)
      }
    }
    face.put('orb',owl?0xffebc3:0xf6c79b,s*(owl?.198:.109),owl?.031:-.111,owl?.319:.324,owl?.25:.224,owl?.267:.149,.109)
    const eye=joint(head,s*.185,.042,owl?.423:.376);eyes.push(eye)
    const iris=batcher(eye)
    iris.put('orb',night,0,0,0,owl?.133:.072,owl?.148:.098,.06)
    iris.put('bud',0xfff4ed,-.021,.034,.054,.021,.022,.012,0,0,0,true)
    iris.flush()
    face.put('orb',0xfa9c8f,s*.294,-.062,.342,.059,.028,.017)
    if(!owl)for(let j=0;j<2;j++)face.put('pole',ivory,s*.418,-.081-.039*j,.329,.005,.243,.005,0,0,1.39+.23*j)
  }
  if(kind==='otter'){
    // Pip's brass goggles rest above the eyes on a leather band.
    face.put('post',0x512635,0,.28,0,.386,.091,.328)
    for(const s of [-1,1]){
      face.put('orb',0x2c506e,s*.149,.314,.24,.134,.126,.042,-.39)
      face.put('hoop',gold,s*.149,.314,.246,.141,.14,.295,-.39)
      face.put('orb',0x9edbf2,s*.15-.032,.341,.279,.052,.017,.009,-.34,0,.45)
      face.put('orb',0x663427,s*.19,.168,.364,.076,.018,.021,0,0,-s*.16)
      body.put('orb',trim,s*.379,.498,.125,.128,.126,.153)
    }
  }
  if(cat){
    face.put('post',0x1f2847,0,.396,0,.369,.189,.324)
    face.put('post',gold,0,.354,0,.369,.054,.335)
    face.put('orb',night,0,.324,.267,.318,.026,.229)
  }
  if(owl)face.put('spike',gold,0,-.058,.445,.081,.177,.093,Math.PI)
  else{
    face.put('orb',night,0,-.05,.435,.079,.048,.046)
    tube(head,[v(-.096,-.126,.43),v(0,-.154,.433),v(.096,-.126,.43)],.009,night,9)
  }
  if(kind==='otter'){
    body.put('orb',color,0,.304,-.446,.145,.139,.41,-.266)
    body.put('pole',gold,.497,.787,.16,.019,1.329,.019)
    body.put('post',0xffb361,.498,1.35,.157,.124,.314,.124,0,0,0,true)
    body.put('spike',gold,.498,1.59,.157,.174,.199,.174)
    halo(coat,.497,1.34,.16,1.28,0xff9244,.78)
  }
  body.flush();face.flush()
  if(!owl)shadow(root,0,.033,0,1.45,1.07,.52)
  const phase=x*.317+z
  return (t,p,angle=0)=>{
    if(p)root.rotation.y=angle
    coat.position.y=.018*Math.sin(t*3.76+phase)+(moth?.42+.21*Math.sin(t*2.53):0)
    head.rotation.set(.064*Math.cos(t*1.86+phase),.18*Math.sin(t+phase),.078*Math.cos(t*1.52+phase))
    for(const eye of eyes)eye.scale.y=1-.956*Math.max(0,Math.cos(t*1.75+phase))**159
    wings.forEach((wing,i)=>wing.rotation.y=(i?1:-1)*(.7+.52*Math.sin(t*8)))
    return root
  }
}
function carillon({scene,put,glow}){
  const {x,y,z}=chimes,hang=[]
  for(const s of [-1,1]){
    put('post',0x774354,x+s*2.29,y+1.95,z,.144,3.9,.148)
    for(const h of [.22,3.74,3.94])put('post',gold,x+s*2.29,y+h,z,.208,.149,.212)
    glow('orb',silk,x+s*2.29,y+4.24,z,.235)
  }
  put('cube',0x733b43,x,y+3.77,z,4.75,.253,.286)
  for(let i=0;i<3;i++){
    const g=joint(scene,x+(i-1)*1.34,y+3.72,z)
    mesh(g,'post',gold,0,-.43,0,.046,.86,.046)
    mesh(g,'orb',gold,0,-.92,0,.336,.281,.336)
    taper(g,0xb87337,0,-1.21,0,.338,.482,.604)
    taper(g,gold,0,-1.526,0,.497,.547,.118)
    mesh(g,'orb',night,0,-1.63,0,.133)
    const light=halo(g,0,-1.261,.341,2.55,[0x80eeff,0xffac5d,0xef91ff][i],.41)
    hang.push({g,light})
  }
  return (t,camera,s)=>{
    hang.forEach(({g,light},i)=>{
      const playing=s.quest.stage==='music'&&s.quest.beat===i
      g.rotation.z=(playing?.322:.04)*Math.sin(6.8*t+i)
      light.material.opacity=playing?1:.154
    })
  }
}
export function citizens(context){
  const {scene,updates}=context
  updates.push(carillon(context))
  for(const [point,kind] of [[pip,'otter'],[conductor,'cat'],[nursery,'moth']]){
    const update=resident(scene,kind,...point.toArray(),1.11)
    updates.push((t,camera,s)=>{
      const delta=s.p.clone().sub(point)
      update(t,s,Math.atan2(delta.x,delta.z))
    })
  }
  // Port residents stroll between shop fronts, independent of the quest.
  for(const [x,z,a,kind] of [[-18,-52,4,'cat'],[-16,-53,3.15,'otter'],[19,-61,2.9,'moth'],[12,-31,1.83,'cat'],[6,3,2.64,'moth'],[-5,-13,3,'moth']]){
    const animate=resident(scene,kind,x,0,z,.83)
    updates.push(t=>{
      const phase=t*.56+x,xx=x+a*Math.sin(phase),zz=z+Math.cos(phase)
      const root=animate(t,true,Math.atan2(a*Math.cos(phase),-Math.sin(phase)))
      root.position.set(xx,elevation(xx,zz)+.055*Math.abs(Math.cos(phase*9)),zz)
      root.rotation.z=.071*Math.sin(phase*9)
    })
  }
  // Alternate arrivals change the district that hosts the festival.
  const rnd=random(143)
  berths.forEach(({p},id)=>{
    const festival=joint(scene,...p.toArray()),drift=[]
    for(let j=0;j<32;j++){
      const a=j*2.4,d=2.55+3.58*rnd()
      const b=joint(festival,Math.cos(a)*d,.4+3*rnd(),Math.sin(a)*d)
      if(id===0){
        mesh(b,'post',lit(0xff994d),0,0,0,.141,.351,.141)
        for(const h of [-.173,.174])mesh(b,'post',gold,0,h,0,.145,.039,.145)
        halo(b,0,0,0,1.4,0xff8233,.69)
      }else{
        for(const s of [-1,1])mesh(b,'leaf',lit(j%2?0x9efaff:0xffb9fd),s*.1,0,0,.111,.171,.026).rotation.z=-s*.8
        halo(b,0,0,0,1.18,0xcb67ff,.58)
      }
      drift.push(b)
    }
    updates.push((t,camera,s)=>{
      festival.visible=s.quest.stage==='open'&&s.quest.berth===id
      if(!festival.visible)return
      festival.rotation.y=t*.14
      drift.forEach((b,j)=>{b.position.y=2.3+1.73*Math.sin(t*.84+j);b.rotation.y=t*2+j})
    })
  })
}
