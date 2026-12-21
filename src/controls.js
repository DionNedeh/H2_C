import {forward,v} from './motion.js'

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
export function takeInput(held,pressed,yaw,aiming,input={move:v(),aim:v()},right=v()){
  const x=Number(held.has('KeyD'))-Number(held.has('KeyA'))
  const z=Number(held.has('KeyW'))-Number(held.has('KeyS'))
  const {move,aim}=input
  forward(yaw,aim)
  move.copy(aim).multiplyScalar(z).addScaledVector(forward(yaw-Math.PI/2,right),x).normalize()
  input.aiming=aiming
  input.bend=x
  input.choice=pressed.has('KeyA')?0:pressed.has('KeyD')?1:null
  input.note=pressed.has('KeyA')?0:pressed.has('KeyS')?1:pressed.has('KeyD')?2:null
  input.call=pressed.has('KeyL')
  input.cast=pressed.has('KeyQ')
  input.catch=pressed.has('KeyE')||input.cast
  input.hold=held.has('KeyQ')
  input.cancel=pressed.has('KeyX')
  input.jump=pressed.has('Space')
  input.up=held.has('Space')
  input.door=pressed.has('KeyB')
  input.post=pressed.has('KeyP')
  input.sprint=held.has('ShiftLeft')||held.has('ShiftRight')
  input.slow=held.has('KeyC')
  input.reset=pressed.has('KeyR')
  pressed.clear()
  return input
}
