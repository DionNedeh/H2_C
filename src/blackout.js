// A driver restart, a laptop changing its graphics chip or a shortage of
// memory can take the picture away while the window keeps its focus. Three
// stops drawing without a word, and Nyx would run on unseen with a letter's
// clock ticking. Say what happened, and let the game hold until the browser
// hands the context back.
// Some never do. After a while ask for a fresh canvas, and keep asking.
export function blackouts({current,notice,restore,replace,patience=5000}){
  let dark=false,timer=0
  function set(on){
    dark=on;notice.hidden=!on
    clearTimeout(timer)
    if(on&&replace)timer=setTimeout(retry,patience)
  }
  function retry(){
    replace()
    if(dark)timer=setTimeout(retry,patience)
  }
  return {
    get dark(){return dark},
    clear(){set(false)},
    // Call this once Three has its own listeners on the canvas. They have to
    // run first, so that it can draw again by the time the scene is restored.
    watch(canvas){
      // A change of detail gives up the old canvas on purpose. That is no loss.
      const own=react=>()=>{if(canvas===current())react()}
      canvas.addEventListener('webglcontextlost',own(()=>set(true)))
      canvas.addEventListener('webglcontextrestored',own(()=>{set(false);restore()}))
    }
  }
}
