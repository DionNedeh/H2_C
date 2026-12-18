import * as T from 'three'
import {v,damp} from './motion.js'
import {joint,mesh,lit,shadow,halo,batcher} from './art.js'
import {resident} from './citizens.js'
import {loadFabrics,parlour} from './parlour.js'
import {furnish,stock,finish} from './furnishings.js'
import {mobiles} from './mobiles.js'
import {automata,lintel} from './housemarks.js'
import {benches,workshops} from './workshop.js'
import {furniture,stationKeys} from './places.js'

const themes={
  inn:        {velvet:0xbe3150,wall:0xffecd8,rug:0xfff3e4,guest:'otter'},
  bakery:     {velvet:0xec7353,wall:0xffc792,rug:0xffd7ad,guest:'mouse'},
  clockworks: {velvet:0x236397,wall:0xbad8ff,rug:0xd8cbff,guest:'rabbit'},
  apothecary: {velvet:0x3c9874,wall:0xb6ffcc,rug:0xccffcf,guest:'mouse'},
  lanterns:   {velvet:0xd24b2e,wall:0xffdbab,rug:0xffefbb,guest:'cat'},
  library:    {velvet:0x74509c,wall:0xeadcff,rug:0xc9abff,guest:'rabbit'},
  teahouse:   {velvet:0xd97096,wall:0xffdee7,rug:0xffc7ee,guest:'owl'}
}
// The three branches of each trade dress their rooms for dawn, daylight
// and twilight. Orla's inn keeps the exact burgundy and gold of its sign.
const tints=[0xffffff,0xffefa9,0xbec8ff]
function fabricsFor(room){
  const {velvet,wall,rug}=themes[room.trade]
  const region=room.city?.id||0
  const tone=new T.Color(tints[room.variant]).multiply(new T.Color([0xffffff,0xffd7ac,0xbdeaff][region]))
  const hue=[0,.087,-.118][room.variant]+[0,-.061,.178][region]
  return {
    velvet:new T.Color(velvet).offsetHSL(hue,0,0),
    wall:new T.Color(wall).multiply(tone),
    rug:new T.Color(rug).multiply(tone)
  }
}

function parcel(root){
  const g=joint(root,0,.631,.532)
  mesh(g,'cube',0x2e827c,0,0,0,.513,.316,.368)
  mesh(g,'cube',0x4a998e,0,.13,0,.537,.091,.394)
  mesh(g,'cube',0xffba59,0,0,0,.056,.356,.406)
  mesh(g,'cube',0xffba59,0,0,0,.552,.351,.042)
  for(const s of [-1,1])mesh(g,'hoop',0xffc87b,.062*s,.21,0,.081,.047,.128).rotation.z=.38*s
  mesh(g,'bud',0xffffbf,0,.204,.017,.042)
  return g
}

// Slice out small obstructions between Nyx and the trailing camera.
function sightLine(){
  const ray=v(),offset=v(),focus=v()
  function occluded(point,r,height){
    offset.subVectors(point,focus)
    const along=T.MathUtils.clamp((offset.x*ray.x+offset.z*ray.z)/Math.max(.001,ray.x**2+ray.z**2),0,1)
    if(focus.y+along*ray.y>height)return false
    return (offset.x-along*ray.x)**2+(offset.z-along*ray.z)**2<r*r
  }
  return (camera,player)=>{
    focus.copy(player.p).setY(player.p.y+1.17)
    if(player.portrait)focus.copy(furniture[player.visits.dialog.target]).setY(1.2)
    ray.subVectors(camera.position,focus)
    return occluded
  }
}
function actor(g,room,host){
  const target=host?'host':'guest',p=furniture[target],kind=host?room.kind:themes[room.trade].guest
  const animate=resident(g,kind,p.x,0,p.z,host?1.18:1.07,
    {trade:host?room.trade:'',variant:host?room.variant:1,detail:true,city:room.city?.id})
  const root=animate(0,true,0),gift=host?null:parcel(root)
  return (t,s,occluded)=>{
    const talking=s.visits.dialog?.target===target
    const direction=Math.atan2(s.p.x-p.x,s.p.z-p.z)
    root.visible=talking||!occluded(p,.641,2.31)
    if(!root.visible)return
    if(gift)gift.visible=s.visits.done.has(s.room.id)
    animate(t,s,direction,talking,0,gift?.visible?gift:null)
  }
}
function guidance(root,lamps){
  const focus=joint(root)
  const ring=mesh(focus,'ring',lit(0xffd883))
  ring.rotation.x=Math.PI/2
  const crown=joint(focus)
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3
    mesh(crown,'gem',lit(0xffedb1),Math.sin(a),0,Math.cos(a),.043,.11,.043)
  }
  const glow=halo(root,0,3.08,6.31,2.87,0xffca51)
  const star=mesh(root,'gem',lit(0xffe8af),0,3.58,6.315,.197,.372,.173)
  const lamp=Object.assign(v(),{color:0xffca64,power:3})
  lamps.push(lamp)
  const burst=joint(root),rays=batcher(burst)
  for(let i=0;i<17;i++){
    const a=i*2.399,r=.379+.67*((i*.76)%1)
    rays.put('gem',i%2?0xffce61:0xffe5c5,Math.sin(a)*r,.51*Math.sin(i*7),Math.cos(a)*r,.024,.076,.024,0,0,i*.193,true)
  }
  rays.flush()
  const fade=burst.children[0].material=lit(0xffffff).clone()
  fade.transparent=true;fade.depthWrite=false;fade.blending=T.AdditiveBlending
  let previous,visit,rewardAt=-1
  return (t,dt,s)=>{
    const {target,done,dialog}=s.visits,desk=stationKeys.includes(target),p=furniture[target]
    const complete=done.has(s.room.id)
    if(visit!==s.visits.returnPoint||previous!==target){
      const hit=visit===s.visits.returnPoint&&stationKeys.includes(previous)
      rewardAt=hit?t:-1
      if(hit)burst.position.copy(furniture[previous])
      visit=s.visits.returnPoint;previous=target;focus.scale.setScalar(.001)
    }
    const progress=(t-rewardAt)/.91
    burst.visible=progress<1
    if(burst.visible){
      burst.rotation.y=1.46*progress
      burst.scale.setScalar(.21+Math.sin(progress*1.82))
      burst.position.y=1.1+1.84*progress
      fade.opacity=1-progress*progress
    }
    const r=damp(focus.scale.x,desk?.893:target==='exit'?1.16:.715,8,dt)
    focus.visible=!dialog
    focus.scale.setScalar(r)
    focus.position.set(p.x,desk?.942:.025,target==='exit'?5.911:target==='host'?-2.148:p.z)
    crown.rotation.y=t*1.017
    crown.position.y=.091+.037*Math.cos(3.23*t)
    lamp.copy(focus.position);lamp.y+=2.05
    lamp.power=3.03+.495*Math.cos(3.1*t)
    star.visible=glow.visible=complete
    star.rotation.y=t*2.24
    star.position.y=3.651+.093*Math.cos(2.41*t)
    glow.position.y=star.position.y
  }
}

// The entire address book shares a room shell. Only produce furniture, stock
// and characters for trades Nyx has actually visited. No new loads on entry.
export function interiors(scene,firmament){
  const maps=loadFabrics(),root=new T.Group(),lamps=[],trades=new Map(),hosts=new Map()
  const look=sightLine()
  const towns=[]
  let shell,fire,guide,current,host,footprint,sign,decor
  function decorate(){
    const fabrics=maps()
    shell=parlour(root,fabrics,lamps)
    sign=lintel(root)
    const batch=batcher(root)
    benches(root,batch)
    fire=furnish(root,batch,fabrics,lamps,firmament)
    batch.flush()
    finish(root)
    guide=guidance(root,lamps)
    lamps.push(Object.assign(v(.463,3.731,-5.571),{color:0x87a2ff,power:8.39}))
    footprint=shadow(root,0,.009,0,1.43,1.22,.62)
  }
  function enter(room){
    if(!shell)decorate()
    // Detaching unused branches skips their matrix and skeleton walks.
    if(current)root.remove(current.g,host.g,decor.g)
    const id=room.city?.id||0
    decor=towns[id]??=automata(root,id)
    sign(room)
    if(!trades.has(room.trade)){
      const g=new T.Group()
      stock(g,room.trade)
      const stands=workshops(g,room.trade)
      if(themes[room.trade].guest==='owl')shadow(g,3.65,.015,2.6,1.55,1.211,.51)
      trades.set(room.trade,{g,stands,display:mobiles(g,room.trade)})
    }
    if(!hosts.has(room.id)){
      const g=new T.Group()
      hosts.set(room.id,{g,update:actor(g,room,true),guest:actor(g,room,false),palette:fabricsFor(room)})
    }
    current=trades.get(room.trade)
    host=hosts.get(room.id)
    root.add(current.g,host.g,decor.g)
  }
  return (t,dt,s,camera)=>{
    if(!s.room){
      if(root.parent)scene.remove(root)
      return null
    }
    if(!root.parent)scene.add(root)
    if(host!==hosts.get(s.room.id)||!host)enter(s.room)
    const occluded=look(camera,s)
    footprint.visible=!s.portrait
    footprint.material.opacity=.62/(1+Math.max(0,s.p.y))
    footprint.position.set(s.p.x,.022,s.p.z)
    shell(t,camera,host.palette)
    decor.tick(t)
    fire(t)
    current.stands(t,s.visits.dialog,occluded)
    current.display(t,camera)
    host.guest(t,s,occluded)
    host.update(t,s,occluded)
    guide(t,dt,s)
    return lamps
  }
}
