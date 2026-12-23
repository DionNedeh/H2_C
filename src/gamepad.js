// Poll fresh snapshots even on browsers that update the same object in place.
// Slots hold numbers only. A device name is used for labels, never saved.
export function padFamily(id){
  if(/054c|dualshock|dualsense|playstation|sony/i.test(id))return 'playstation'
  if(/057e|nintendo|joy-con|switch pro/i.test(id))return 'switch'
  return 'xbox'
}

function axis(value){
  return Number.isFinite(value)?Math.min(1,Math.max(-1,value)):0
}

// Map the annulus to a circle. Even the first step out of the movement
// dead zone must clear both the outdoor and indoor facing thresholds.
function gain(radius,look){
  if(radius<=.2)return 0
  const f=Math.min(1,(radius-.2)/.75)
  return (look?f*f:.16+.84*f)/radius
}

function buttons(pad,previous){
  let bits=0
  const n=Math.min(pad.buttons.length,pad.mapping==='standard'?16:4)
  for(let i=0;i<n;i++){
    const button=pad.buttons[i]
    if(!button)continue
    const bit=1<<i
    if((i===6||i===7)&&Number.isFinite(button.value)){
      if(previous&bit?button.value>=.35:button.value>.55)bits|=bit
    }else if(button.pressed||button.value>.5)bits|=bit
  }
  return bits
}

function direction(mask,x,y){
  for(let i=12;i<16;i++)if(mask&(1<<i))return i
  if(Math.max(Math.abs(x),Math.abs(y))<.5)return -1
  return Math.abs(x)>Math.abs(y)?(x<0?14:15):(y<0?12:13)
}

// An unknown layout may have a trigger or a throttle where a stick belongs, and
// those rest at an end stop. Leave out a pair of axes that starts off centre
// until it has settled in the middle. A trigger only passes through there.
// This is the time from which the pair counts, or zero once it does.
function settle(from,radius,now){
  if(now>=from)return 0
  if(radius>.2)return Infinity
  return from===Infinity?now+250:from
}

export function createPad(read=()=>navigator.getGamepads?.()){
  const state={index:-1,connected:false,standard:true,family:'xbox',disconnected:false,
    buttons:0,pressed:0,used:false,moveX:0,moveY:0,lookX:0,lookY:0,
    direction:-1,flick:-1,held:new Set(),bend:0,zoom:0,
    time:0,room:false,leaving:0,leftAt:-Infinity}
  const slots=[]
  let probe=0,repeatAt=0,lastDir=-1,focused=true,owned=false
  function wake(){probe=0}
  function clear(){
    state.buttons=state.pressed=state.moveX=state.moveY=state.lookX=state.lookY=0
    state.bend=state.zoom=0
    state.direction=state.flick=-1
    state.used=false
    state.click=0;state.chord=false;state.noteButtons=0;state.puzzle=false
    state.held.clear()
  }
  function flush(){
    clear()
    lastDir=-1
    for(let i=0;i<slots.length;i++){
      const s=slots[i]
      if(!s)continue
      s.blocked=s.mask
      s.waitLeft=s.left>.2
      s.waitRight=s.right>.2
    }
  }
  function poll(now,focus=true){
    state.disconnected=false
    if(!focus){
      if(focused)flush()
      focused=false
      return state
    }
    if(now<probe)return state
    state.time=now
    let list
    try{list=read()}catch{/* Gamepad access may be disabled by the host. */}
    const active=state.index
    let selected=-1,first=-1
    for(let i=0;i<Math.max(list?.length??0,slots.length);i++){
      const p=list?.[i]
      if(!p||p.connected===false){
        if(slots[i])slots[i]=null
        continue
      }
      if(first<0)first=i
      const strange=!slots[i]&&p.mapping!=='standard'
      const s=slots[i]??={mask:0,blocked:0,x:0,y:0,u:0,v:0,left:0,right:0,
        family:padFamily(p.id),waitLeft:false,waitRight:false,flicked:false,leftFrom:0,rightFrom:0}
      const mask=buttons(p,s.mask)
      const x=axis(p.axes[0]),y=axis(p.axes[1]),u=axis(p.axes[2]),v=axis(p.axes[3])
      const left=Math.hypot(x,y),right=Math.hypot(u,v)
      if(!focused){
        s.blocked=mask;s.waitLeft=left>.2;s.waitRight=right>.2
      }
      s.blocked&=mask
      if(left<=.2){s.waitLeft=false;s.flicked=false}
      if(right<=.2)s.waitRight=false
      if(strange){s.leftFrom=left>.2?Infinity:0;s.rightFrom=right>.2?Infinity:0}
      if(s.leftFrom=settle(s.leftFrom,left,now))s.waitLeft=true
      if(s.rightFrom=settle(s.rightFrom,right,now))s.waitRight=true
      s.edges=mask&~s.mask&~s.blocked
      const motion=!s.waitLeft&&left>.2&&(s.left<=.2||Math.hypot(x-s.x,y-s.y)>.08)||
        !s.waitRight&&right>.2&&(s.right<=.2||Math.hypot(u-s.u,v-s.v)>.08)
      s.used=!!s.edges||!s.waitLeft&&left>.5&&s.left<=.5||!s.waitRight&&right>.5&&s.right<=.5
      if(s.used||motion&&selected<0)selected=i
      s.mask=mask;s.x=x;s.y=y;s.u=u;s.v=v;s.left=left;s.right=right
    }
    focused=true
    if(active>=0&&!slots[active]){
      state.disconnected=owned
      owned=false
    }
    if(selected<0)selected=slots[active]?active:first
    state.index=selected
    state.connected=selected>=0
    if(!state.connected){
      probe=now+1000
      clear()
      lastDir=-1
      return state
    }
    if(selected!==active){lastDir=-1;state.click=0;state.chord=false;state.noteButtons=0;state.puzzle=false}
    const s=slots[selected]
    state.standard=list[selected].mapping==='standard'
    state.family=s.family
    state.used=s.used
    state.buttons=s.mask&~s.blocked
    state.pressed=s.edges
    const m=s.waitLeft?0:gain(s.left,false),r=s.waitRight?0:gain(s.right,true)
    state.moveX=m?s.x*m:0;state.moveY=m?s.y*m:0
    state.lookX=r?s.u*r:0;state.lookY=r?s.v*r:0
    if(s.used||m||r)owned=true
    const dir=direction(state.buttons,s.waitLeft?0:s.x,s.waitLeft?0:s.y)
    state.direction=-1
    if(dir!==lastDir||now>=repeatAt){
      state.direction=dir
      repeatAt=now+(dir!==lastDir?380:110)
      lastDir=dir
    }
    state.flick=-1
    if(!s.flicked&&!s.waitLeft&&s.left>.5){
      state.flick=direction(0,s.x,s.y)
      if(state.flick>=0)s.flicked=true
    }
    return state
  }
  // Once a stick answers a puzzle it must return to neutral before it
  // can walk, even if the answer closes the puzzle on this same step.
  function consumeStick(){
    if(state.index>=0)slots[state.index].waitLeft=true
    state.moveX=state.moveY=0
  }
  return {state,poll,flush,wake,consumeStick}
}
