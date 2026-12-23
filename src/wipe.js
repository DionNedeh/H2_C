// Doors, the Skytrain map and rescues change the picture at once. A star of
// night closes on Nyx, the new place is drawn behind it and the star opens
// again. The veil is two layers of plain CSS, so it costs the scene nothing.
const count=96
const mix=(a,b,t)=>a+(b-a)*t

// A hole in a sheet. Small it is the four-pointed star of the crest. As it
// grows its sides fill out, through a diamond to a circle, so the corners of
// the screen clear early. One exponent describes the whole way.
export function hole(x,y,radius,width,height,span=Math.hypot(width,height)){
  const round=Math.min(1,Math.max(0,radius/(span*.62)-.2)),p=mix(.52,2,round),points=[]
  for(let i=0;i<=count;i++){
    // More corners near the points, where the outline turns fastest.
    const quarter=i*4/count,a=(Math.floor(quarter)+.5-.5*Math.cos(Math.PI*(quarter%1)))*Math.PI/2
    const s=Math.sin(a),c=Math.cos(a),r=radius*(Math.abs(s)**p+Math.abs(c)**p)**(-1/p)
    points.push((x+s*r).toFixed(1)+'px '+(y-c*r).toFixed(1)+'px')
  }
  const sheet='0px 0px,'+width+'px 0px,'+width+'px '+height+'px,0px '+height+'px,0px 0px'
  return 'polygon(evenodd,'+sheet+','+points.join()+',0px 0px)'
}

const close=u=>1-u*u*(3-2*u),open=u=>u*u*(1.6-.6*u)
// Both layers follow the same star. The gilt one has the smaller hole and
// shows as a thin rim around the night.
export function wipeFrames(x,y,width,height,opening,rim=0){
  const far=Math.max(Math.hypot(x,y),Math.hypot(width-x,y),Math.hypot(x,height-y),Math.hypot(width-x,height-y))
  const steps=opening?14:9
  return Array.from({length:steps+1},(_,i)=>{
    const u=i/steps,size=(opening?open(u):close(u))*far*1.52
    const radius=size&&size*(1+rim*.03)+rim*6
    return {clipPath:hole(x,y,radius,width,height),offset:u}
  })
}

export const pace={door:[190,430],travel:[210,470],rescue:[150,380]}
// The whole picture goes dark and comes back with every cut. Somebody hammering
// the door key could have that eight times a second. Three is the most that is
// safe for eyes that cannot bear flashes, and this allows two.
export const rest=500
export function createWipe(veil,{plain=()=>false,now=()=>performance.now()}={}){
  const layers=['rim','night'].map(name=>{
    const layer=veil.ownerDocument.createElement('i')
    layer.className=name;veil.append(layer)
    return layer
  })
  let until=0,pending=null,running=[],last=-Infinity
  const able=typeof veil.animate==='function'
  function stop(){
    for(const a of running)a.cancel()
    running=[]
  }
  function run(at,duration,opening){
    stop()
    const {innerWidth:w,innerHeight:h}=veil.ownerDocument.defaultView
    const x=Math.min(w,Math.max(0,at?.x??w/2)),y=Math.min(h,Math.max(0,at?.y??h/2))
    veil.classList.add('wiping')
    running=layers.map((layer,i)=>layer.animate(wipeFrames(x,y,w,h,opening,i),{duration,fill:'both'}))
    if(opening)running[1].onfinish=()=>{stop();veil.classList.remove('wiping')}
  }
  function fade(duration=510,from=1,easing='ease-in'){
    if(able)veil.animate([{opacity:from},{opacity:0}],{duration,easing})
  }
  // Call it when the place has changed but nothing of it has been drawn. The
  // screen still shows the last picture. Hold the next one while `covering`.
  function cut(kind,at){
    last=now()
    if(!able||plain()){pending=null;fade();return}
    const [shut,opens]=pace[kind]
    pending=opens;until=now()+shut
    run(at,shut,false)
  }
  return {cut,fade,
    get covering(){return pending!==null&&now()<until},
    get busy(){return pending!==null},
    // Too soon after a cut for the next one.
    get fresh(){return now()-last<rest},
    // The new place is on the canvas behind the closed star.
    reveal(at){
      if(pending===null||now()<until)return
      const duration=pending
      pending=null
      run(at?.(),duration,true)
    }}
}
