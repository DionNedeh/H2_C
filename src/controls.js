import {forward} from './motion.js'

// Enter and Space activate the focused button without also becoming a
// gameplay action. Holding a key across a dialog change must not press
// the newly focused button.
export function buttonKey(event){
  if(event.target?.tagName!=='BUTTON')return false
  if(!['Enter','NumpadEnter','Space'].includes(event.code))return false
  if(event.repeat)event.preventDefault()
  return true
}

// Take the pending presses exactly once, even on frames with multiple
// simulation steps. Only Q sustains aiming. E may still be down on release.
export function takeInput(held,pressed,yaw,aiming){
  const x=Number(held.has('KeyD'))-Number(held.has('KeyA'))
  const z=Number(held.has('KeyW'))-Number(held.has('KeyS'))
  const aim=forward(yaw),move=aim.clone().multiplyScalar(z).addScaledVector(forward(yaw-Math.PI/2),x).normalize()
  const note=['KeyA','KeyS','KeyD'].findIndex(code=>pressed.has(code))
  const choice=pressed.has('KeyA')?0:pressed.has('KeyD')?1:null
  const cast=pressed.has('KeyQ')
  const input={
    move,aim,aiming,bend:x,choice,note:note===-1?null:note,
    call:pressed.has('KeyL'),catch:cast||pressed.has('KeyE'),cast,hold:held.has('KeyQ'),
    cancel:pressed.has('KeyX'),jump:pressed.has('Space'),up:held.has('Space'),
    door:pressed.has('KeyB'),post:pressed.has('KeyP'),reset:pressed.has('KeyR'),
    sprint:held.has('ShiftLeft')||held.has('ShiftRight'),slow:held.has('KeyC')
  }
  pressed.clear()
  return input
}
