// Work at the start whose result nobody can see or hear yet. Pieces that would
// hold up a picture are done under the cover, while the browser would only
// wait for its shaders. Small ones come between two pictures once the title is
// up. Whoever needs a piece sooner makes it on the spot, so a job must be able
// to come late.
const large=[],small=[]
export const meanwhile=job=>{large.push(job)}
export const later=job=>{small.push(job)}
// Timers get their turn between two of them.
export async function chores(){
  while(large.length){
    large.shift()()
    await new Promise(done=>setTimeout(done))
  }
}
const idle=run=>globalThis.requestIdleCallback?requestIdleCallback(run,{timeout:500}):setTimeout(run,50)
export function spareTime(busy=()=>false){
  if(!large.length&&!small.length)return
  idle(async()=>{
    // A large one that came too late for the cover must not be forgotten.
    try{if(!busy())await (large.shift()??small.shift())?.()}
    finally{spareTime(busy)}
  })
}
