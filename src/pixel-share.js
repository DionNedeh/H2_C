// A graphics card that cannot keep up gets fewer pixels to draw, and more
// again once it clearly has room. All that is known here is when each frame
// came. That needs no rate of the screen: fifty pictures a second or more are
// good enough on any of them, and what a faster screen could still gain is
// not worth a softer scene.
//
// A few fixed shares of the usual width and height. The last still draws two
// pixels in five.
export const shares=[1,.87,.75,.63]
const late=20.6,goal=16.4

export function createShare(){
  const times=new Float32Array(400)
  let count=0,spent=0,blind=0,last=NaN,settle=0
  let level=0,tardy=0,ease=0,patience=6e4,since=Infinity
  // The way down that is being tried: where it began and the pace there.
  let from=0,before=0
  // Some machines are held back by something else than their pixels: a screen
  // at 30 Hz to spare the battery, or a slow processor. `floor` is the pace
  // they were found at, and `leave` how long to leave them alone.
  let floor=0,leave=0,again=12e4
  function clear(){count=spent=blind=0}
  function go(to){
    level=to;tardy=ease=0;clear()
    // The first pictures at a new size also pay for the change itself.
    settle=600
  }
  function down(pace){
    if(!before){from=level;before=pace}
    let to=level+1
    // Undo a step up that has not lasted. The next one waits far longer, or a
    // card right at the edge would swing between two sizes for good.
    if(since<18e4)patience=Math.min(patience*10,36e5)
    // Pixels are the area. Take as many steps at once as the pace asks for.
    else while(to<shares.length-1&&(shares[to]/shares[level])**2>goal/pace)to++
    since=Infinity
    go(to)
  }
  function judge(){
    const frames=times.subarray(0,count).sort(),middle=frames[count>>1]
    // The longest few are hitches of loading and tidying up, not the pace.
    const kept=count-Math.max(2,Math.ceil(count*.06))
    let sum=0,missed=0
    for(let i=0;i<count;i++){
      if(i<kept)sum+=frames[i]
      if(frames[i]>middle*1.45)missed++
    }
    const pace=sum/kept,useless=blind>count*.1,length=spent
    clear()
    // A clock that is kept coarse on purpose tells nothing.
    if(useless){tardy=ease=0;return}
    since+=length;leave-=length
    if(since>3e5&&since<Infinity){since=Infinity;patience=6e4}
    if(pace<floor*.75)floor=0
    if(pace<=Math.max(late,floor*1.15)){
      tardy=before=0
      // Room is a steady pace, with hardly a frame missed.
      ease=missed>Math.max(1,count*.02)?Math.max(0,ease-3*length):ease+length
      if(level&&ease>patience){go(level-1);since=0}
      return
    }
    ease=0
    if(leave>0||++tardy<2)return
    if(level<shares.length-1){down(pace);return}
    tardy=0
    // At the last step. If all of them bought next to nothing, the pixels are
    // not what is slow, so give them back and stop asking for a good while.
    if(before&&pace>before*.9){
      floor=pace;leave=again;again*=4
      before=0;go(from)
    }
  }
  return {
    get share(){return shares[level]},
    // Every frame hands in its time stamp. `still` marks one that says nothing
    // about the scene: a menu, a door, a shop being furnished, a photograph.
    frame(now,still){
      const dt=now-last
      last=now
      // The tab was away, or no time was given at all.
      if(still||!(dt>=0&&dt<700)){clear();tardy=0;settle=1000;return}
      if(settle>0){settle-=dt;return}
      if(dt===0)blind++
      times[count++]=dt;spent+=dt
      if(spent>1500&&count>11||count===times.length)judge()
    },
    // The player chose another detail level, and begins it with every pixel.
    forget(){
      clear();level=tardy=ease=before=floor=leave=0
      patience=6e4;again=12e4;since=Infinity;settle=1000
    }
  }
}
