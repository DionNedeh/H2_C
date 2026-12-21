// Apply the same decay at every refresh rate. Long turns cruise at a bounded
// speed until they are close enough to ease into the requested heading.
export function orbitAngle(current,target,dt,rate=17,speed=9){
  const delta=target-current
  const cruise=Math.max(0,Math.abs(delta)/speed-1/rate)
  if(cruise>=dt)return current+Math.sign(delta)*speed*dt
  const remaining=delta-Math.sign(delta)*speed*cruise
  return target-remaining*Math.exp(-rate*(dt-cruise))
}

// Only absolute cues (F, T, the train and Koi) choose a winding. A moving
// subject crossing directly behind the lens must keep its chosen side.
function nearest(reference,angle){
  const delta=angle-reference
  return reference+Math.atan2(Math.sin(delta),Math.cos(delta))
}
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n))

// Steering and the lens share the 120 Hz movement clock. A render frame
// can contain several mouse packets and several simulation ticks. Spread
// the input over those ticks, then filter the rate as well as the angle.
export function createOrbit(yaw,pitch){
  let inputYaw,inputPitch,leadYaw,leadPitch
  let goalYaw,goalPitch,subject,automatic
  const state={reset,step,turn,face,follow,endFollow,advance,get automatic(){return automatic}}
  function retarget(a,b){
    leadYaw=inputYaw=goalYaw=a
    leadPitch=inputPitch=goalPitch=b
    automatic=false;subject=null
  }
  function reset(a,b){
    state.previousYaw=state.yaw=a
    state.previousPitch=state.pitch=b
    retarget(a,b)
  }
  function turn(dx,dy){
    // Interrupt a recenter at the visible heading. Bound queued input so
    // even a burst during a slow frame can't spin the view after it ends.
    if(automatic)retarget(state.yaw,state.pitch)
    const ahead=goalYaw-state.yaw
    if(dx*ahead<0&&Math.abs(ahead)>.4)goalYaw=leadYaw
    goalYaw=clamp(goalYaw+dx,state.yaw-.84,state.yaw+.84)
    goalPitch=clamp(goalPitch+dy,Math.max(-.16,state.pitch-.42),Math.min(1.005,state.pitch+.42))
  }
  function face(angle,tilt){
    automatic=true;subject=null
    goalYaw=nearest(state.yaw,angle)
    goalPitch=tilt
  }
  function follow(dt,angle,tilt){
    automatic=true
    subject=nearest(subject??state.yaw,angle)
    goalYaw=orbitAngle(goalYaw,subject,dt,3.2,3.4)
    goalPitch+=(tilt-goalPitch)*(1-Math.exp(-3*dt))
  }
  function endFollow(){
    if(subject!==null)retarget(leadYaw,leadPitch)
  }
  function advance(dt,remaining){
    step(dt,goalYaw,goalPitch,remaining)
  }
  function step(dt,a,b,remaining=1){
    state.previousYaw=state.yaw
    state.previousPitch=state.pitch
    inputYaw+=(a-inputYaw)/remaining
    inputPitch+=(b-inputPitch)/remaining
    const rate=34,blend=1-Math.exp(-dt*rate)
    leadYaw=orbitAngle(leadYaw,inputYaw,dt,rate,automatic?4.6:9)
    leadPitch=orbitAngle(leadPitch,inputPitch,dt,rate,4.5)
    state.yaw+=(leadYaw-state.yaw)*blend
    state.pitch+=(leadPitch-state.pitch)*blend
  }
  reset(yaw,pitch)
  return state
}

// Pointer lock is available on the local file in supporting desktop browsers.
// Embedded browsers can deny it, so a click can still engage bounded mouse look.
export function lookControls(canvas,paused,begin,turn,stop=()=>{}){
  const doc=canvas.ownerDocument
  let wanted=false,locked=false,free=false,unlockedAt=-Infinity
  let last=-Infinity,magnitude=0,lastX=0,lastY=0,pending=null
  function clearMotion(){
    last=-Infinity;magnitude=lastX=lastY=0;pending=null
  }
  function show(){
    canvas.classList.toggle('looking',locked||free)
    const label=doc.getElementById('lookKey')
    label.textContent=locked||free?'Esc':'Click'
    label.nextElementSibling.textContent=locked||free?' Release':' Look'
  }
  function fallback(){
    if(!wanted||paused()||locked)return
    clearMotion()
    free=true;show()
  }
  function release(){
    if(locked||free)stop()
    clearMotion()
    wanted=free=false
    if(doc.pointerLockElement===canvas)doc.exitPointerLock()
    show()
  }
  function engage(e){
    if(paused()||e.button!==0||locked)return
    begin()
    if(free){release();return}
    wanted=true
    if(!canvas.requestPointerLock){fallback();return}
    try{
      canvas.requestPointerLock()?.catch(fallback)
    }catch{fallback()}
  }
  canvas.addEventListener('click',engage)
  function replaceCanvas(next){
    release()
    canvas.removeEventListener('click',engage)
    canvas=next
    canvas.addEventListener('click',engage)
    show()
  }
  doc.addEventListener('pointerlockerror',fallback)
  doc.addEventListener('pointerlockchange',()=>{
    const before=locked
    clearMotion()
    locked=doc.pointerLockElement===canvas
    if(locked){
      free=false
      if(!wanted||paused())release()
    }else if(before){
      if(wanted)stop()
      wanted=free=false;unlockedAt=performance.now()
    }
    show()
  })
  doc.addEventListener('mousemove',e=>{
    if(!wanted||!(locked||free)||paused())return
    const {movementX:x,movementY:y,timeStamp:now}=e
    if(!Number.isFinite(x)||!Number.isFinite(y)||(!x&&!y))return
    // Recentring can report two screen-sized movements in the same
    // direction. Those must never confirm each other as a deliberate flick.
    const gap=now-last,size=Math.hypot(x,y)
    if(size>320){pending=null;return}
    const threshold=gap<50?Math.max(78,Math.min(180,8*gap),Math.min(260,3*magnitude)):145
    last=now
    const confirms=pending&&gap>=0&&gap<50&&size>pending.size*.55&&size<pending.size*1.8&&
      x*pending.x+y*pending.y>pending.size*size*.85
    if(confirms&&!pending.reversal){
      turn(pending.x,pending.y)
    }else if(size>threshold){
      // For an abrupt spike against the current turn, require one more
      // matching packet before changing direction. Small reversals pass now.
      const reversal=!confirms&&gap<50&&x*lastX+y*lastY<-.65*magnitude*size
      pending={x,y,size,reversal}
      return
    }
    pending=null;magnitude=size;lastX=x;lastY=y
    turn(x,y)
  })
  return {release,replaceCanvas,escape(){
    if(!wanted&&!locked&&!free)return performance.now()-unlockedAt<220
    release();return true
  }}
}
