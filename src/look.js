// Apply the same decay at every refresh rate. Long turns cruise at a bounded
// speed until they are close enough to ease into the requested heading.
export function orbitAngle(current,target,dt,rate=17){
  const speed=14,delta=target-current
  const cruise=Math.max(0,Math.abs(delta)/speed-1/rate)
  if(cruise>=dt)return current+Math.sign(delta)*speed*dt
  const remaining=delta-Math.sign(delta)*speed*cruise
  return target-remaining*Math.exp(-rate*(dt-cruise))
}

// Steering and the lens share the 120 Hz movement clock. A render frame
// can contain several mouse packets and several simulation ticks. Spread
// the input over those ticks, then filter the rate as well as the angle.
export function createOrbit(yaw,pitch){
  let inputYaw,inputPitch,leadYaw,leadPitch
  const state={reset,step}
  function reset(a,b){
    state.previousYaw=state.yaw=leadYaw=inputYaw=a
    state.previousPitch=state.pitch=leadPitch=inputPitch=b
  }
  function step(dt,a,b,remaining=1){
    state.previousYaw=state.yaw
    state.previousPitch=state.pitch
    inputYaw+=(a-inputYaw)/remaining
    inputPitch+=(b-inputPitch)/remaining
    const rate=34,blend=1-Math.exp(-dt*rate)
    leadYaw=orbitAngle(leadYaw,inputYaw,dt,rate)
    leadPitch+=(inputPitch-leadPitch)*blend
    state.yaw+=(leadYaw-state.yaw)*blend
    state.pitch+=(leadPitch-state.pitch)*blend
  }
  reset(yaw,pitch)
  return state
}

// Pointer lock is available on the local file in supporting desktop browsers.
// Embedded browsers can deny it, so a click can still engage bounded mouse look.
export function lookControls(canvas,paused,begin,turn){
  const doc=canvas.ownerDocument
  let wanted=false,locked=false,free=false,unlockedAt=-Infinity
  let last=-Infinity,magnitude=0,pending=null
  function show(){
    canvas.classList.toggle('looking',locked||free)
    const label=doc.getElementById('lookKey')
    label.textContent=locked||free?'Esc':'Click'
    label.nextElementSibling.textContent=locked||free?' Release':' Look'
  }
  function fallback(){
    if(!wanted||paused()||locked)return
    free=true;show()
  }
  function release(){
    wanted=free=false
    if(doc.pointerLockElement===canvas)doc.exitPointerLock()
    show()
  }
  canvas.addEventListener('click',e=>{
    if(paused()||e.button!==0||locked)return
    begin()
    if(free){release();return}
    wanted=true
    if(!canvas.requestPointerLock){fallback();return}
    try{
      canvas.requestPointerLock()?.catch(fallback)
    }catch{fallback()}
  })
  doc.addEventListener('pointerlockerror',fallback)
  doc.addEventListener('pointerlockchange',()=>{
    const before=locked
    last=-Infinity;magnitude=0;pending=null
    locked=doc.pointerLockElement===canvas
    if(locked){
      free=false
      if(!wanted||paused())release()
    }else if(before){
      wanted=free=false;unlockedAt=performance.now()
    }
    show()
  })
  doc.addEventListener('mousemove',e=>{
    if(!(locked||free)||paused())return
    const {movementX:x,movementY:y,timeStamp:now}=e
    if(!Number.isFinite(x)||!Number.isFinite(y)||(!x&&!y))return
    if(!locked){turn(x,y);return}
    // A pointer recenter can produce a single screen-sized displacement.
    // Pass normal input immediately. Only keep an isolated outlier if the
    // next event confirms a fast swipe in the same direction.
    const gap=now-last,size=Math.hypot(x,y)
    const threshold=gap<50?Math.max(78,Math.min(225,8*gap),Math.min(390,4*magnitude)):190
    last=now
    if(pending&&gap<50&&size>pending.size*.24&&x*pending.x+y*pending.y>pending.size*size*.75){
      turn(pending.x,pending.y)
    }else if(size>threshold){
      pending={x,y,size}
      return
    }
    pending=null;magnitude=size
    turn(x,y)
  })
  return {release,escape(){
    if(!wanted&&!locked&&!free)return performance.now()-unlockedAt<220
    release();return true
  }}
}
