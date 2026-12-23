import * as T from 'three'
import {showBranch,fixed} from './rendering.js'
import {doors,chapter,lens,clock} from './almanac.js'
import {mesh,batcher,joint,halo,staticHalo,lit,random,staticShadow} from './art.js'
import {tau} from './motion.js'
import {elevation} from './land.js'
import {knoll,burrow,left} from './burrows.js'

const gold=0xf9bd6a,vanilla=0xffe6ae,moon=0x93fff3
const up=new T.Vector3(0,1,0)
// Express the local grade in the marker's frame, with Y left upright
// on the lantern, bird or door mounted above the inclined footprint.
function seatOnSlope(node,p,yaw,r){
  const dx=elevation(p.x-r,p.z)-elevation(p.x+r,p.z)
  const dz=elevation(p.x,p.z-r)-elevation(p.x,p.z+r)
  const normal=new T.Vector3(dx,2*r,dz).normalize().applyAxisAngle(up,-yaw)
  node.quaternion.setFromUnitVectors(up,normal)
}
function smallDoors({scene,solid,foliage,updates}){
  const frames=doors.map((door,i)=>{
    const {p}=door,g=joint(scene,p.x,p.y,p.z)
    g.rotation.y=door.city?Math.atan2(door.city.x-p.x,door.city.z-p.z):i?-.76:1.67
    const {put,flush}=batcher(g)
    const col=[0x77436d,0x854449,0x405974,0x92374d,0x32677b,0x3f3965][i]
    // Behind the door is the hill it opens into, with somebody at home.
    const hill=mesh(g,...knoll())
    hill.name='Pocket door · hill'
    hill.castShadow=hill.receiveShadow=true
    fixed(hill)
    burrow(put,i)
    // The answer to the riddle has been left lying about outside.
    const c=Math.cos(g.rotation.y),n=Math.sin(g.rotation.y)
    left[i](put,-.96,elevation(p.x-.96*c-.6*n,p.z+.96*n-.6*c)-p.y,-.6)
    put('walnut',0x48263c,0,.437,0,.84,.86,.352)
    put('enamel',col,0,.737,.013,.392,.35,.396,Math.PI/2)
    put('casing',col,0,.381,.131,.73,.72,.138)
    // A recessed panel, two strap hinges and a stepped sill. The
    // back of the door extends into the ground on the uphill side.
    const trim=[0xffb8c5,0xffd483,0x8afaf0][door.city?.id||0]
    put('walnut',0x48263c,0,-.018,.063,.89,.186,.537)
    put('gilt',gold,0,.076,.207,.818,.063,.133)
    put('walnut',0x4d2031,0,.349,.205,.614,.398,.023)
    put('casing',col,0,.349,.221,.561,.357,.023)
    for(const y of [.206,.495]){
      put('gilt',gold,-.293,y,.25,.217,.041,.026)
      put('copper',0xb56941,-.385,y,.226,.025,.127,.027)
      put('bud',vanilla,-.204,y,.267,.014)
    }
    for(const k of [-1,1]){
      put('copper',gold,.381*k,.418,.18,.043,.784,.043)
      put('gem',gold,k*.143,.349,.235,.099,.156,.025)
      put('gem',trim,k*.143,.349,.25,.065,.115,.024)
      put('bud',0x447459,.413*k,.147,.16,.172,.154,.133)
      for(let j=0;j<4;j++)put('bud',j%2?0xf78e96:0xb29dff,k*(.34+.076*j),.29-.036*j,.253,.042)
    }
    for(let k=0;k<15;k++){
      const a=k*Math.PI/14
      const u=Math.cos(a),w=Math.sin(a)
      put('walnut',k%2?0x723547:0x56283f,u*.393,.769+.393*w,.13,.113,.082,.17,0,0,a)
      put('bud',k%2?gold:vanilla,u*.383,.769+.376*w,.206,.049)
      if(k%2)put('gem',trim,u*.279,.769+.273*w,.197,.034,.012,.02,0,0,a)
    }
    put('gilt',gold,0,.672,.216,.105,.189,.037)
    put('bud',gold,0,.771,.215,.117,.117,.036)
    put('casing',0x251834,0,.672,.247,.059,.149,.028)
    put('bud',0x251834,0,.771,.247,.069,.069,.028)
    put('bud',0x76384b,.247,.567,.244,.082,.082,.031)
    put('bud',gold,.247,.567,.289,.061)
    put('gem',trim,.247,.567,.344,.028,.034,.016)
    flush()
    solid(p.x,p.y-.25,p.z,.49,1.54)
    const shade=joint(g)
    seatOnSlope(shade,p,g.rotation.y,.66)
    staticShadow(shade,0,.014,0,1.92,1.29,.63)
    // The bush leaves the window at the back clear.
    const u=p.x+.66*Math.cos(g.rotation.y)-.5*Math.sin(g.rotation.y),w=p.z-.66*Math.sin(g.rotation.y)-.5*Math.cos(g.rotation.y)
    foliage.bush(u,elevation(u,w),w,.78)
    const light=halo(g,0,.77,.276,1.68,gold,.57)
    const badge=mesh(g,'gem',lit(vanilla),0,1.31,0,.076,.158,.076)
    const key=mesh(g,'gem',lit(moon),0,.772,.274,.049,.057,.024)
    return {door,g,light,badge,key}
  })
  updates.push((t,camera,s)=>{
    frames.forEach(({door,g,badge,light,key},i)=>{
      showBranch(scene,g,s.p.distanceToSquared(door.p)<(g.parent?51:48)**2)
      if(!g.visible)return
      const solved=s.voyage.marks.has(door.id)
      light.material.color.set(solved?moon:gold)
      light.material.opacity=.55+.22*Math.sin(t*3+i)
      badge.visible=key.visible=solved;badge.rotation.y=t*2.1
    })
  })
}
function passage(scene){
  const g=joint(scene),gate=joint(g),b=batcher(gate)
  gate.name='Minute chase · arch'
  for(let i=0;i<48;i++){
    const a=i*tau/48,x=1.92*Math.sin(a),y=1.97*Math.cos(a)
    b.put('gem',i%4?vanilla:gold,x,y,0,.045,i%4?.073:.216,.061,0,0,-a,true)
  }
  b.put('ring',gold,0,0,0,1.89,1.947,.67,0,0,0,true)
  b.flush()
  const bird=joint(g,0,1.33,0),wings=[]
  mesh(bird,'orb',gold,0,0,0,.117,.126,.266)
  mesh(bird,'orb',vanilla,0,.088,.193,.119)
  mesh(bird,'gem',lit(0xffb134),0,.067,.335,.054,.047,.108)
  for(const side of [-1,1]){
    mesh(bird,'bud',0x1c163b,side*.093,.118,.249,.022)
    mesh(bird,'gem',gold,.078*side,-.018,-.296,.068,.032,.237).rotation.y=-side*.36
    const wing=joint(bird,side*.083,.027,0)
    for(let i=0;i<4;i++)mesh(wing,'orb',lit(i%2?gold:vanilla),side*(.176+.027*i),0,.073-.061*i,.202+.026*i,.019,.048).rotation.y=i*.11*side
    wings.push(wing)
  }
  const pool=joint(g)
  pool.name='Lantern road · ripples'
  for(let i=0;i<3;i++)mesh(pool,'ring',lit(moon),0,.05+i*.086,0,1.79-i*.25,1.79-i*.25,.75).rotation.x=Math.PI/2
  const lamp=joint(g)
  mesh(lamp,'orb',lit(vanilla),0,.13,0,.221,.371,.225)
  for(const i of [-1,1])mesh(lamp,'post',gold,0,.121+i*.343,0,.21,.107,.21)
  staticHalo(lamp,0,.1,0,4.34,0xff934b)
  const ahead=joint(scene)
  let lastTarget
  for(let i=0;i<3;i++)mesh(ahead,'gem',lit(gold),0,1.56+i*.44,0,.083,.197,.082)
  return (t,cam,s)=>{
    const run=s.voyage.run
    showBranch(scene,g,!!run)
    showBranch(scene,ahead,!!run&&run.index<run.path.length-1)
    if(!run)return
    const target=run.path[run.index],next=run.path[run.index+1]
    const race=run.kind==='race'
    g.position.copy(target)
    if(next)ahead.position.copy(next)
    gate.visible=bird.visible=race
    pool.visible=!race;lamp.visible=run.kind==='vigil'
    lamp.position.y=1.52+.14*Math.sin(3*t)
    // Leave space below the rotating diamonds, including on the quay.
    gate.position.y=2.32;gate.rotation.z=t*.57
    const dir=next||target,from=run.path[run.index-1]||clock
    g.rotation.y=Math.atan2(dir.x-from.x,dir.z-from.z)
    bird.position.y=1.67+.23*Math.sin(t*4.33)
    wings.forEach((wing,i)=>wing.rotation.z=(i?1:-1)*.84*Math.sin(t*13))
    if(!race){
      const nursery=run.kind==='nursery'
      const size=nursery ? .5 : next ? .68 : .395
      if(lastTarget!==target){
        seatOnSlope(pool,target,g.rotation.y,1.83*size)
        lastTarget=target
      }
      const r=size*(.91+.11*Math.sin(t*2.63))
      pool.scale.set(r,1,r)
      pool.position.y=nursery ? .022 : .064
    }
  }
}
function windowLights(scene){
  const root=joint(scene,...lens.toArray())
  const field=new T.InstancedMesh(new T.OctahedronGeometry(.052),lit(0xffffff),96)
  root.add(field)
  field.frustumCulled=false
  const rnd=random(108),dummy=new T.Object3D()
  const seeds=Array.from({length:96},(_,i)=>{
    field.setColorAt(i,new T.Color([moon,gold,0xf7abe6,vanilla][i%4]))
    return [rnd(),rnd()*tau,rnd()*6.4]
  })
  return (t,cam,s)=>{
    const a=s.voyage,fire=Math.max(a.flare,a.firstLight)
    const lasting=a.stage===chapter.length
    root.visible=(lasting||fire>0||a.run?.kind==='vigil')&&s.p.distanceToSquared(lens)<38**2
    if(!root.visible)return
    field.count=fire?96:a.run?10*(a.run.index+1):24
    for(let i=0;i<field.count;i++){
      const [u,r,b]=seeds[i],h=(u+t*(fire?.16:.09))%1
      const wide=fire?2+7*h:1.36
      const k=t*.76+r+h*2.7
      dummy.position.set(wide*Math.cos(k),.66+(fire?13:2.79)*h+.19*Math.sin(t+b),wide*Math.sin(k))
      dummy.rotation.y=t*3+b
      const f=Math.sin(Math.PI*h)*(.79+.32*Math.cos(t*4+b))
      dummy.scale.set(f,f*2.6,f);dummy.updateMatrix();field.setMatrixAt(i,dummy.matrix)
    }
    field.instanceMatrix.needsUpdate=true
  }
}
export function keepsakes(context){
  smallDoors(context)
  context.updates.push(passage(context.scene),windowLights(context.scene))
}
