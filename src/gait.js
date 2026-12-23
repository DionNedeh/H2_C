import * as T from 'three'
import {joint,mesh,lit} from './art.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {queueRig} from './rig-batches.js'
import {spring} from './springs.js'
import {v,tau} from './motion.js'
import {silhouette} from './breeze.js'

// The machinery under a walking house. Every moving part is a joint, and
// all the brass on those joints is packed into one skinned draw per colour
// pass, so pistons, coils and claws cost less than the bare rods once did.
const brass=0xc28549,gold=0xe7b066,lead=0x352736,leather=0x7a3140,honey=0xffdb93
export const link=2.18

// Three claws and a spur. The foot joints move independently, and the claws
// curl on a joint of their own as the foot leaves the ground.
const toes=mergeGeometries([-1,0,1].map(j=>new T.TubeGeometry(new T.CatmullRomCurve3([
  v(0,.14,0),v(j*.148,.13,.179),v(j*.385,.047,.57),v(j*.476,.009,.74)
]),8,.052,6)))
const ball=new T.SphereGeometry(1,14,9)
const coil=new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({length:41},(_,i)=>
  v(Math.sin(i*tau/8),i/40,Math.cos(i*tau/8)))),36,.17,3)

const up=v(0,1,0),span=v()
function aim(o,from,to){
  span.subVectors(to,from)
  const length=span.length()
  o.position.copy(from);o.quaternion.setFromUnitVectors(up,span.multiplyScalar(1/length))
  return length
}

export function gait(group,house,{tint,main}){
  // The packed draw may only gather from here. The innkeeper has a rig of
  // his own in the house, so the frame below follows the house beside it.
  const works=joint(group),frame=joint(works)
  const part=g=>(type,col,x,y,z,a,b=a,c=a,rx=0,ry=0,rz=0)=>{
    const m=mesh(g,type,col,x,y,z,a,b,c)
    m.rotation.set(rx,ry,rz,'YXZ');m.userData.rigid=true
    return m
  }
  // A strut is a sleeve on one bearing, a rod on the other and a coil that
  // is squeezed between their collars.
  function strut(size,reach){
    const sleeve=joint(works),rod=joint(works),bellows=joint(works)
    const a=part(sleeve),b=part(rod)
    a('pole',lead,0,reach*.5,0,size,reach,size);a('pole',brass,0,reach,0,size*1.35,size*.8,size*1.35);a('pole',brass,0,.03,0,size*1.3,size*1.3,size*1.3,0,0,Math.PI/2)
    b('pole',gold,0,reach*.5,0,size*.52,reach,size*.52);b('pole',brass,0,.05,0,size*1.35,size*.7,size*1.35);b('pole',lead,0,0,0,size*1.1,size*1.6,size*1.1,0,0,Math.PI/2)
    part(bellows)(coil,0xe0b98a,0,0,0,size*1.32,1,size*1.32)
    return (from,to)=>{
      const length=aim(sleeve,from,to);aim(rod,to,from)
      bellows.position.lerpVectors(from,to,Math.min(.8,(reach+size*.4)/length));bellows.quaternion.copy(sleeve.quaternion)
      bellows.scale.set(1,Math.max(.06,length-reach-size*.4-.09),1)
    }
  }
  const legs=[-1,1].map(s=>{
    const thigh=joint(works),shin=joint(works),knee=joint(works),foot=joint(works),claws=joint(foot)
    let put=part(thigh)
    put('pole',brass,0,0,0,.085,link,.085)
    put('pole',tint,0,-.42,0,.135,.86,.135);for(const y of [-.86,.02])put('pole',gold,0,y,0,.155,.07,.155)
    put('pole',leather,0,-.6,0,.147,.1,.147);put('gem',gold,s*.15,-.6,0,.03,.06,.05)
    put('pole',leather,0,-.26,0,.147,.1,.147);put('gem',gold,s*.15,-.26,0,.03,.06,.05)
    for(const e of [-1,1])put('pole',gold,e*.105,.52,0,.026,.86,.026)
    put('pole',lead,0,.58,0,.12,.09,.12)
    put=part(shin)
    put('pole',lead,0,0,0,.055,link,.055)
    for(const e of [-1,1])put('pole',brass,e*.083,-.06,0,.032,link-.34,.032)
    for(const y of [-.78,-.1,.62])put('pole',y===-.1?leather:gold,0,y,0,.125,.075,.09)
    // An enamelled greave with a moon on it turns the splashes.
    put('bud',tint,0,-.42,.085,.115,.46,.06);put('gem',gold,0,-.3,.146,.05,.09,.016)
    put('pole',lead,0,.9,0,.105,.24,.105);put('pole',gold,0,.76,0,.12,.05,.12)
    put=part(knee)
    put('post',lead,0,0,0,.27,.37,.27,0,0,Math.PI/2);put('post',brass,0,0,0,.207,.42,.207,0,0,Math.PI/2)
    put('post',gold,0,0,0,.285,.06,.285,0,0,Math.PI/2)
    put('bud',lit(honey),s*.214,0,0,.037,.092,.092)
    for(let k=0;k<6;k++)put('gem',gold,s*.2,.235*Math.cos(k*tau/6),.235*Math.sin(k*tau/6),.02,.03,.03)
    // A cap over the front of the joint, so that it reads as a knee.
    put('bud',tint,0,.02,.19,.17,.2,.12)
    put=part(foot)
    put(ball,brass,0,.094,0,.164,.183,.171);put('pole',gold,0,.235,0,.12,.05,.12)
    put('spike',brass,0,.05,-.24,.055,.3,.05,-Math.PI/2)
    put=part(claws)
    put(toes,brass,0,0,0,1)
    for(const j of [-1,0,1])put('spike',lead,j*.5,.012,.8,.045,.16,.03,Math.PI/2,j*.35)
    return {s,thigh,shin,knee,foot,claws,upper:strut(.062,.72),lower:strut(.05,.7)}
  })
  // Between the hips hangs the boiler that does the walking, with a lit
  // grate in front, a gauge at the side and pipes out to both bearings.
  let put=part(frame)
  put('post',tint,0,-.66,-.12,.37,1.42,.37,Math.PI/2)
  for(const z of [-.78,-.42,.18,.54])put('post',gold,0,-.66,z,.386,.055,.386,Math.PI/2)
  put('post',lead,0,-.66,.6,.3,.06,.3,Math.PI/2);put('post',lit(0xff9a4e),0,-.66,.625,.225,.03,.225,Math.PI/2)
  for(let k=-2;k<=2;k++)put('cube',lead,k*.085,-.66,.65,.022,.42,.03)
  put('bud',brass,0,-.66,-.86,.33,.33,.16)
  for(const s of [-1,1]){
    put('pole',0x9a6450,s*.62,-.52,-.3,.05,.62,.05,0,0,Math.PI/2);put('pole',0x9a6450,s*.62,-.52,.05,.05,.62,.05,0,0,Math.PI/2)
    put('cube',lead,s*.3,-.36,-.5,.06,.3,.07);put('cube',lead,s*.3,-.36,.35,.06,.3,.07)
  }
  put('pole',gold,.39,-.6,.36,.1,.05,.1,0,0,Math.PI/2);put('pole',lit(0xffe9bd),.415,-.6,.36,.08,.02,.08,0,0,Math.PI/2)
  // Four lamps swing from the corners of the floor.
  const lamps=[[-1.62,1.42],[1.62,1.42],[-1.62,-1.36],[1.62,-1.36]].map(([x,z],i)=>{
    const hook=joint(frame,x,-.3,z),put=part(hook)
    put('pole',lead,0,-.12,0,.012,.26,.012);put('spike',brass,0,-.3,0,.13,.14,.13)
    put('pole',lit(i%2?0xffc06a:0xffd18c),0,-.45,0,.075,.19,.075)
    for(let k=0;k<4;k++)put('cube',lead,.082*Math.sin(k*tau/4),-.45,.082*Math.cos(k*tau/4),.014,.2,.014)
    put('pole',brass,0,-.56,0,.1,.035,.1);put('gem',gold,0,-.62,0,.035,.06,.035)
    return {hook,x:spring(5.6+.4*i,.09),z:spring(5.9-.3*i,.09)}
  })
  // The vane looks where the wind blows, not where the house walks.
  const vane=joint(frame,0,7.62,-1.18)
  put=part(frame);put('pole',brass,0,7.6,-1.18,.02,.7,.02)
  put=part(vane)
  put(silhouette(main?'moth':tint===0x218079?'whale':'hare'),gold,0,.62,0,.8);put('pole',brass,0,.26,0,.014,.8,.014,0,0,Math.PI/2);put('spike',gold,.46,.26,0,.05,.15,.03,0,0,-Math.PI/2)
  queueRig(works,{height:3.6,radius:8})

  const a=v(),b=v(),side=v()
  let roll=0,pitch=0
  return {
    legs,
    // Pose one leg from its hip, knee and ankle, all in the group's frame.
    pose(leg,hip,knee,ankle,flight,stride){
      for(const [bone,from,to] of [[leg.thigh,hip,knee],[leg.shin,knee,ankle]]){
        bone.scale.y=aim(bone,from,to)/link
        bone.position.lerpVectors(from,to,.5)
      }
      leg.claws.rotation.x=.5*flight*stride
      leg.claws.scale.set(1-.16*flight*stride,1,1)
      // Both struts ride just outside the leg, clear of its straps.
      side.set(leg.s*.2,0,0)
      a.set(leg.s*.927,-.34,-.62).applyQuaternion(house.quaternion).add(house.position).add(side)
      b.lerpVectors(hip,knee,.6).add(side);leg.upper(a,b)
      a.lerpVectors(hip,knee,.66).add(side);b.lerpVectors(knee,ankle,.34).add(side);leg.lower(a,b)
    },
    // The lamps lag behind the floor they hang from.
    hang(t,dt,surge){
      frame.position.copy(house.position);frame.quaternion.copy(house.quaternion)
      const turn=dt>0?(house.rotation.z-roll)/dt:0,nod=dt>0?(house.rotation.x-pitch)/dt:0
      roll=house.rotation.z;pitch=house.rotation.x
      for(const lamp of lamps){
        lamp.hook.rotation.z=T.MathUtils.clamp(lamp.z(-house.rotation.z-turn*.9,dt),-.7,.7)
        lamp.hook.rotation.x=T.MathUtils.clamp(lamp.x(-house.rotation.x-nod*.9+surge,dt),-.7,.7)
      }
      vane.rotation.y=.62*Math.sin(t*.23)+.31*Math.sin(t*.61+1)-group.rotation.y
    },
    knock(force){for(const lamp of lamps){lamp.x.kick(force);lamp.z.kick(force*.6)}}
  }
}
