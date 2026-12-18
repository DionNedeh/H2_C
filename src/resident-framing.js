import {v,clamp} from './motion.js'
import {furniture} from './places.js'

// Keep the interaction point on the player's side of the host. Leave
// space behind the counter for a swinging paw, a saucer and folded wings.
export const roomCast={
  host:v(0,0,-4.8),guest:furniture.guest,
  guests:{inn:'otter',bakery:'mouse',clockworks:'rabbit',apothecary:'mouse',
    lanterns:'cat',library:'rabbit',teahouse:'owl'}
}
export function faceVisitor(player,role,portrait){
  const p=roomCast[role],dz=player.z-p.z
  const angle=Math.atan2(player.x-p.x,dz)
  // Take the guest portrait from the open floor. A reverse angle can
  // put the lens inside the display case or behind a workbench.
  if(role==='guest')return portrait?-Math.PI/2+.88*clamp(dz,-1,1):angle
  const arc=portrait?.38:1
  return clamp(angle,-arc,arc)
}
export function framePortrait(camera,s){
  const role=s.visits.dialog.target,point=roomCast[role],guest=role==='guest'
  const kind=guest?roomCast.guests[s.room.trade]:s.room.kind
  const yaw=faceVisitor(s.p,role,true)
  const moth=kind==='moth',rabbit=kind==='rabbit'
  const height=(guest?1.08:moth?1.6:1.24)+(rabbit?.22:kind==='owl'?.074:0)
  const dist=guest?(rabbit?2.65:2.46):moth?2.93:rabbit?2.91:2.72
  camera.position.set(point.x+dist*Math.sin(yaw),height+.33,point.z+dist*Math.cos(yaw))
  camera.lookAt(point.x,height-.155,point.z)
  camera.fov=51*clamp(.82/camera.aspect,1,1.32)
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
}
