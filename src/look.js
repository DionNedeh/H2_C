// Pointer lock is available on the local file in supporting desktop browsers.
// Embedded browsers can deny it, so a click can still engage bounded mouse look.
export function lookControls(canvas,paused,begin,turn){
  const doc=canvas.ownerDocument
  let wanted=false,locked=false,free=false,unlockedAt=-Infinity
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
    if(e.movementX||e.movementY)turn(e.movementX,e.movementY)
  })
  return {release,escape(){
    if(!wanted&&!locked&&!free)return performance.now()-unlockedAt<220
    release();return true
  }}
}
