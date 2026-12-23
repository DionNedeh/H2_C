import {MathUtils,Vector3} from 'three'

// A camera on a rope. It turns around a point, the point can walk, and all of
// it eases after the hand that moves it. It starts at exactly the view the
// game was showing and hands that view back untouched.
const {clamp,lerp,degToRad,radToDeg}=MathUtils
export const reach={lens:[18,96],distance:[.55,15],roll:.8,walk:15}
const keys=['yaw','pitch','distance','lens','roll']

export function freeCamera({floor=()=>-Infinity,room=()=>null,clear=(_,__,length)=>length,range=(_,__,length)=>length}={}){
  const goal={pivot:new Vector3()},now={pivot:new Vector3()},first={pivot:new Vector3()},home=new Vector3()
  const ahead=new Vector3(),right=new Vector3(),up=new Vector3(),level=new Vector3(),step=new Vector3(),back=new Vector3()
  let kept=null,far=Infinity,moved=false,limit=Infinity
  const copy=(from,to)=>{for(const k of keys)to[k]=from[k];to.pivot.copy(from.pivot);return to}
  function enter(camera,subject){
    kept={position:camera.position.clone(),quaternion:camera.quaternion.clone(),fov:camera.fov}
    camera.updateMatrixWorld()
    camera.getWorldDirection(ahead)
    // Turn around the spot in the picture that is as far away as Nyx.
    const distance=clamp(step.subVectors(subject,camera.position).dot(ahead),1.2,12)
    goal.yaw=Math.atan2(ahead.x,ahead.z);goal.pitch=-Math.asin(clamp(ahead.y,-1,1))
    goal.distance=distance;goal.lens=camera.fov
    goal.pivot.copy(camera.position).addScaledVector(ahead,distance)
    right.set(-Math.cos(goal.yaw),0,Math.sin(goal.yaw));level.crossVectors(right,ahead)
    up.set(1,0,0).applyQuaternion(camera.quaternion)
    goal.roll=Math.atan2(up.dot(level),up.dot(right))
    home.copy(subject)
    copy(goal,now);copy(goal,first)
    moved=false;limit=Infinity;far=Math.max(reach.walk,goal.pivot.distanceTo(home)+1)
  }
  function orbit(x,y){
    moved=true
    goal.yaw+=x;goal.pitch=clamp(goal.pitch+y,-1.35,1.5)
  }
  function basis(yaw){
    right.set(-Math.cos(yaw),0,Math.sin(yaw));ahead.set(Math.sin(yaw),0,Math.cos(yaw))
  }
  // Across and forward along the ground, and straight up.
  function walk(x,y,z){
    if(!x&&!y&&!z)return
    moved=true
    basis(goal.yaw)
    const {pivot}=goal
    step.set(0,0,0).addScaledVector(right,x).addScaledVector(ahead,z)
    const length=step.length()
    // Shops and trunks stop the point it turns around, as they stop Nyx.
    if(length>1e-5)pivot.addScaledVector(step.divideScalar(length),clear(pivot,step,length))
    pivot.y+=y
    const inside=room()
    if(inside){
      pivot.x=clamp(pivot.x,-inside.wide,inside.wide);pivot.z=clamp(pivot.z,-inside.wide,inside.wide)
      pivot.y=clamp(pivot.y,.12,inside.high)
      return
    }
    step.subVectors(pivot,home).setY(0)
    if(step.length()>far){step.setLength(far);pivot.x=home.x+step.x;pivot.z=home.z+step.z}
    const ground=floor(pivot.x,pivot.z)
    pivot.y=clamp(pivot.y,Math.min(home.y-1,ground+.08),Math.max(home.y,ground)+8)
  }
  const dolly=by=>{if(by){moved=true;goal.distance=clamp(goal.distance*Math.exp(by),...reach.distance)}}
  const zoom=by=>{goal.lens=clamp(goal.lens+by,...reach.lens)}
  const tilt=by=>{goal.roll=clamp(goal.roll+by,-reach.roll,reach.roll)}
  const set=(key,value)=>{key==='lens'?zoom(value-goal.lens):tilt(value-goal.roll)}
  const reset=()=>{copy(first,goal);goal.yaw=now.yaw+Math.atan2(Math.sin(first.yaw-now.yaw),Math.cos(first.yaw-now.yaw));moved=false}
  // Returns whether anything on the screen would change.
  function advance(dt){
    const ease=1-Math.exp(-11*dt)
    back.set(-Math.sin(goal.yaw)*Math.cos(goal.pitch),Math.sin(goal.pitch),-Math.cos(goal.yaw)*Math.cos(goal.pitch))
    limit=moved?range(goal.pivot,back,goal.distance):Infinity
    let change=0
    const move=(key,to)=>{
      const next=Math.abs(to-now[key])<1e-5?to:lerp(now[key],to,ease)
      change=Math.max(change,Math.abs(next-now[key]))
      now[key]=next
    }
    for(const key of keys)move(key,key==='distance'?Math.min(goal.distance,Math.max(.35,limit)):goal[key])
    step.copy(now.pivot)
    if(now.pivot.distanceToSquared(goal.pivot)<1e-9)now.pivot.copy(goal.pivot)
    else now.pivot.lerp(goal.pivot,ease)
    return Math.max(change,step.distanceTo(now.pivot))>0
  }
  function apply(camera){
    const {yaw,pitch,distance,pivot}=now,inside=room()
    camera.position.set(pivot.x-Math.sin(yaw)*Math.cos(pitch)*distance,pivot.y+Math.sin(pitch)*distance,pivot.z-Math.cos(yaw)*Math.cos(pitch)*distance)
    if(moved){
      if(inside)camera.position.y=clamp(camera.position.y,.14,inside.high)
      else camera.position.y=Math.max(camera.position.y,floor(camera.position.x,camera.position.z)+.14)
    }
    camera.lookAt(pivot);camera.rotateZ(now.roll)
    camera.fov=now.lens
    camera.updateProjectionMatrix();camera.updateMatrixWorld()
  }
  function leave(camera){
    if(!kept)return
    camera.position.copy(kept.position);camera.quaternion.copy(kept.quaternion);camera.fov=kept.fov
    camera.updateProjectionMatrix();camera.updateMatrixWorld()
    kept=null
  }
  return {enter,orbit,walk,dolly,zoom,tilt,set,reset,advance,apply,leave,now,goal}
}
// A lens as photographers name it, on a full 36 by 24 frame.
export const millimetres=fov=>Math.round(12/Math.tan(degToRad(fov)/2))
export const lensOf=mm=>2*radToDeg(Math.atan(12/mm))
