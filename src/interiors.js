import * as T from 'three'
import {mergeFixed,prepareDraws,showBranch} from './rendering.js'
import {v,damp} from './motion.js'
import {joint,mesh,lit,shadow,staticShadow,halo,batcher,geo,finishes} from './art.js'
import {resident,orderParcel} from './citizens.js'
import {roomCast,faceVisitor} from './resident-framing.js'
import {loadFabrics,parlour} from './parlour.js'
import {furnish,stock,finish} from './furnishings.js'
import {mobiles} from './mobiles.js'
import {automata,lintel} from './housemarks.js'
import {benches,workshops} from './workshop.js'
import {prepareFixtures} from './distance.js'
import {furniture,stationKeys} from './places.js'
import {paletteOf,homeOf} from './households.js'
import {roomState,stirring,wax} from './roomlight.js'
import {centrepieces} from './centrepieces.js'
import {mementoes,gallery} from './mementoes.js'
import {craftwork} from './craft.js'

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
    if(player.portrait)focus.copy(roomCast[player.visits.dialog.target]).setY(1.2)
    ray.subVectors(camera.position,focus)
    return occluded
  }
}
function actor(g,room,host){
  const target=host?'host':'guest',p=roomCast[target],kind=host?room.kind:roomCast.guests[room.trade]
  const animate=resident(g,kind,p.x,0,p.z,host?1.18:1.07,
    {trade:host?room.trade:'',variant:host?room.variant:1,detail:true,city:room.city?.id,who:host?room.host:room.guest})
  const root=animate(0,true,0),gift=host?null:orderParcel(root,room.city?.id)
  return (t,s,occluded)=>{
    const talking=s.visits.dialog?.target===target
    const direction=faceVisitor(s.p,target,talking&&s.portrait)
    showBranch(g,root,talking||!occluded(p,.641,2.31))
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
  mergeFixed(crown,crown.children)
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
  let shell,fire,guide,current,host,footprint,sign,decor,showRoom,hang,work
  // Whoever asked their system for less motion gets lamps that hardly sway.
  const calm=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
  function decorate(){
    const fabrics=maps()
    shell=parlour(root,fabrics,lamps)
    const batch=batcher(root)
    sign=lintel(root,batch)
    benches(root,batch)
    fire=furnish(root,batch,fabrics,lamps,firmament)
    hang=gallery(root)
    batch.flush()
    finish(root)
    wax(root,finishes.enamel)
    // Leaves and blossoms are the only loose things in these two draws.
    const loose=root.children.filter(m=>m.isInstancedMesh&&(m.geometry===geo.bud||m.geometry===geo.leaf)&&m.material.isMeshLambertMaterial)
    if(loose.length){
      const breeze=stirring(loose[0].material)
      for(const m of loose)m.material=breeze
    }
    showRoom=prepareFixtures(root,{indoors:true})
    guide=guidance(root,lamps)
    work=craftwork(root)
    lamps.push(Object.assign(v(.463,3.731,-5.571),{color:0x87a2ff,power:8.39}))
    footprint=shadow(root,0,.009,0,1.43,1.22,.62)
  }
  function enter(room){
    if(!shell)decorate()
    // Detaching unused branches skips their matrix and skeleton walks.
    if(current)root.remove(current.g,host.g,decor.g)
    const id=room.city?.id||0
    decor=towns[id]??=automata(root,id)
    sign(room);hang(room)
    if(!trades.has(room.trade)){
      const g=new T.Group()
      const clocks=stock(g,room.trade)
      const stands=workshops(g,room.trade)
      centrepieces(g,room.trade,clocks)
      wax(g,finishes.enamel)
      if(roomCast.guests[room.trade]==='owl')staticShadow(g,roomCast.guest.x,.015,roomCast.guest.z,1.55,1.211,.51)
      trades.set(room.trade,{g,stands,showStock:prepareFixtures(g,{indoors:true}),display:mobiles(g,room.trade)})
    }
    if(!hosts.has(room.id)){
      const g=new T.Group()
      mementoes(g,room)
      hosts.set(room.id,{g,update:actor(g,room,true),guest:actor(g,room,false),palette:paletteOf(room)})
    }
    current=trades.get(room.trade)
    host=hosts.get(room.id)
    root.add(current.g,host.g,decor.g)
    roomState.outside.value=homeOf(room).sky
    roomState.street.value=room.name.length*1.37+id
    prepareDraws(root)
  }
  function update(t,dt,s,camera){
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
    const {palette}=host,quiet=calm?.matches||s.steady
    roomState.time.value=t
    roomState.sway.value=quiet?.25:palette.sway
    roomState.walking.value=s.room.trade==='inn'&&!quiet?1:0
    roomState.flame.value=.86+.1*Math.sin(t*5.3)+.07*Math.sin(t*8.27+.51*Math.sin(5.73*t))
    shell(t,camera,palette)
    showRoom(camera)
    current.showStock(camera)
    decor.tick(t)
    fire(t)
    current.stands(t,s.visits.dialog,occluded,s.room.variant,work(t,dt,s,camera))
    current.display(t,camera)
    host.guest(t,s,occluded)
    host.update(t,s,occluded)
    guide(t,dt,s)
    return lamps
  }
  update.preload=room=>{
    if(root.parent||shell)return
    enter(room)
    return root
  }
  return update
}
