import {forward,v} from './motion.js'
import {padKey,buttons as bit} from './bindings.js'

export function puzzleOpen(s){
  return !!(s.visits.dialog||s.voyage.panel||s.quest.stage==='music'||s.quest.stage==='choose')
}

// B and the left trigger mean something else out of doors. For as long as
// the street takes to fade in, a second tap of the one that led outside is
// still the same request to leave. It must not return the letter or cast a
// leap from the doorstep.
const doorway=600,changing=bit.back|bit.aim
// Never put virtual buttons in the keyboard's held set. A physical key
// release cannot cancel a trigger, or vice versa.
export function padActions(pad,context,send){
  const s=pad.state,{buttons,pressed,held}=s
  held.clear()
  s.bend=s.zoom=0
  if(s.puzzle&&!context.puzzle&&(s.moveX||s.moveY))pad.consumeStick()
  s.puzzle=context.puzzle
  if(!context.room&&s.room)s.leftAt=s.time
  if(context.room&&pressed)s.leaving=pressed&changing
  s.room=context.room
  const spent=s.time-s.leftAt<doorway&&!s.room?s.leaving:0
  if(pressed&bit.map){send(padKey(9,context));return}
  if(pressed&bit.journal){send(padKey(8,context));return}
  if(context.menu){
    if(pressed&bit.back)send(padKey(1,context))
    else if(pressed&bit.leftClick)send(padKey(10,context))
    return
  }
  // Wait for stick-click release to distinguish a staggered safety
  // chord from a single camera command. Releasing a chord does neither.
  const both=bit.leftClick|bit.rightClick,clicks=buttons&both
  if(clicks===both){
    if(!s.chord)send('KeyR')
    s.chord=true
  }else if(!clicks){
    if(s.click&&!s.chord)send(padKey(s.click,context))
    s.click=0;s.chord=false
  }else if(pressed&clicks)s.click=clicks===bit.leftClick?10:11
  // A held middle note must not start zooming as the panel closes.
  s.noteButtons=context.puzzle?buttons&0xf000:s.noteButtons&buttons
  if(context.puzzle){
    if(s.flick>=13&&!(pressed&0xf000))send(padKey(s.flick,context))
    if(s.flick>=0)pad.consumeStick()
    s.moveX=s.moveY=0
  }else{
    const directions=buttons&~s.noteButtons
    s.zoom=Number(!!(directions&bit.down))-Number(!!(directions&bit.up))
    if(context.aiming)s.bend=Number(!!(directions&bit.right))-Number(!!(directions&bit.left))
  }
  for(let i=0;i<16;i++){
    if(!(buttons&(1<<i))||i>=8&&i<12)continue
    const code=padKey(i,context)
    if(!code||code==='ZoomIn'||code==='ZoomOut')continue
    if(i===0||i===4||i===6||i===7)held.add(code)
    if(pressed&~spent&(1<<i))send(code)
  }
}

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
export function takeInput(held,pressed,yaw,aiming,pad=null,input={move:v(),aim:v()},right=v()){
  const x=Number(held.has('KeyD'))-Number(held.has('KeyA'))
  const z=Number(held.has('KeyW'))-Number(held.has('KeyS'))
  const {move,aim}=input
  forward(yaw,aim)
  move.copy(aim).multiplyScalar(z).addScaledVector(forward(yaw-Math.PI/2,right),x).normalize()
  if(pad&&(pad.moveX||pad.moveY)){
    move.addScaledVector(aim,-pad.moveY).addScaledVector(right,pad.moveX)
    if(move.lengthSq()>1)move.normalize()
    else if(move.lengthSq()<.16*.16)move.set(0,0,0)
  }
  input.aiming=aiming
  input.bend=pad?Math.min(1,Math.max(-1,x+pad.moveX+(pad.bend||0))):x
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
  if(pad){
    input.hold||=pad.held.has('KeyQ')
    input.up||=pad.held.has('Space')
    input.sprint||=pad.held.has('ShiftLeft')
    input.slow||=pad.held.has('KeyC')
  }
  input.reset=pressed.has('KeyR')
  pressed.clear()
  return input
}
