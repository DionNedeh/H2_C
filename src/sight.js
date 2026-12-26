// A shop's door, sloping awning and sign extend past the circular obstacle
// used for walking. Intersect them in the local frame of the building, so
// turning quickly towards a wall never sends the camera through the fascia.
function box(x,y,z,dx,dy,dz,w,lo,hi,back,front,radius,height){
  // For a Koi segment sweep the soles against a box enlarged by Nyx's
  // radius and height. A camera ray has neither and keeps the exact trim.
  w+=radius;back-=radius;front+=radius;lo-=height
  let near=0,far=Infinity
  if(Math.abs(dx)<1e-7){
    if(Math.abs(x)>w)return Infinity
  }else{
    const a=(-w-x)/dx,b=(w-x)/dx
    near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b))
  }
  if(Math.abs(dy)<1e-7){
    if(y<lo||y>hi)return Infinity
  }else{
    const a=(lo-y)/dy,b=(hi-y)/dy
    near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b))
  }
  if(Math.abs(dz)<1e-7){
    if(z<back||z>front)return Infinity
  }else{
    const a=(back-z)/dz,b=(front-z)/dz
    near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b))
  }
  // A camera pivot or a launch point resting just inside the padding
  // can still retreat. Flight intervals are fractions of a segment.
  if(near>far)return Infinity
  if(near===0){
    if(!height)return far<.52?Infinity:0
    // A diagonal can move away from the centre while still entering
    // a side wall. Test the outward normal of the closest face.
    const side=w-Math.abs(x),low=y-lo,high=hi-y,rear=z-back,face=front-z
    const edge=Math.min(side,low,high,rear,face)+1e-7
    if(side<=edge&&dx*x>=0||low<=edge&&dy<=0||high<=edge&&dy>=0||
      rear<=edge&&dz<=0||face<=edge&&dz>=0)return Infinity
  }
  return near
}
export function facadeDistance(target,offset,building,radius=0,height=0){
  const {x,y=0,z,angle,scale=1,stretch=scale}=building
  const a=Math.cos(angle),b=Math.sin(angle)
  const px=((target.x-x)*a-(target.z-z)*b)/scale,pz=((target.x-x)*b+(target.z-z)*a)/scale
  const py=(target.y-y)/stretch
  const dx=(offset.x*a-offset.z*b)/scale,dz=(offset.x*b+offset.z*a)/scale,dy=offset.y/stretch
  const r=radius/scale,h=height/stretch
  // Nyx can leap up beneath an awning. The lens on the street is not behind it.
  const beneath=!height&&pz>1.6&&dz>0
  return Math.min(
    box(px,py,pz,dx,dy,dz,1.964,-.28,5.11,-1.679,1.779,r,h),
    box(px,py,pz,dx,dy,dz,.816,-.14,2.05,1.6,2.063,r,h),
    beneath?Infinity:box(px,py,pz,dx,dy,dz,1.994,1.658,2.946,1.39,2.576,r,h),
    box(px,py,pz,dx,dy,dz,2.22,4.82,6.12,-1.93,1.93,r,h),
    box(px,py,pz,dx,dy,dz,1.59,6.1,7.52,-1.93,1.93,r,h)
  )
}

// A lamp post or the pole of a stall is thinner than Nyx's arm. It never keeps
// the lens from standing behind it.
export const slender=o=>!o.facade&&o.r<.2

// The first thing in the way, or the whole requested length.
// Nyx walks under a roof on posts, but the lens cannot look through it. Its
// `shade` says how far below it the wares hang that would hide him.
function reach(target,offset,requested,obstacles,walkers,shades=false){
  let limit=requested
  const flat=offset.x*offset.x+offset.z*offset.z
  for(const o of obstacles){
    if(o.koiOnly&&!(shades&&o.shade>=0))continue
    const x=o.x-target.x,z=o.z-target.z
    const radius=o.r+.222
    if(Math.abs(x)>limit+radius+1||Math.abs(z)>limit+radius+1)continue
    if(o.facade){
      limit=Math.min(limit,facadeDistance(target,offset,o.facade))
      continue
    }
    const dot=x*offset.x+z*offset.z
    if(dot<=0||flat<1e-6)continue
    // The lens needs room beside a trunk, but far less where Nyx himself
    // brushes past it. There the whole view shut at a mere graze.
    const wide=o.r+.222*Math.min(1,.25+.6*dot/flat)
    const across=wide*wide*flat-(x*offset.z-z*offset.x)**2
    if(across<0)continue
    let hit=(dot-Math.sqrt(across))/flat
    if(hit>limit)continue
    if(hit<-.03){
      // Within a hand of a trunk, Nyx can still be seen from beside it and from
      // the far side, but not through it.
      if(dot<=0||x*x+z*z-dot*dot/flat>=o.r*o.r)continue
      hit=0
    }
    const y=target.y+hit*offset.y
    if(y<o.y-(o.shade??0)-.14||y>o.y+o.h+.16)continue
    limit=Math.min(limit,hit)
  }
  for(const house of walkers){
    if(Math.abs(house.x-target.x)>limit+4||Math.abs(house.z-target.z)>limit+4)continue
    limit=Math.min(limit,facadeDistance(target,offset,house))
  }
  return limit
}
export function cameraRange(target,offset,requested,obstacles,walkers,shades){
  const limit=reach(target,offset,requested,obstacles,walkers,shades)
  return Math.max(.39,limit===requested?requested:limit-.044)
}
// How much of a level step away from Nyx stays clear. The camera leads the
// way by moving its pivot, and a pivot inside a shop would see only plaster.
// Look twice as far as the step, so it shortens well before the wall.
export function stepRoom(target,direction,length,obstacles,walkers){
  if(length<1e-4)return 0
  const limit=reach(target,direction,2*length+.3,obstacles,walkers)
  return Math.max(0,Math.min(length,(limit-.3)*.5))
}

// The lens rises over Nyx when a wall pins it. Below the awning of a shop it
// has no room for that and would look at him through the cloth. Give the
// limit back over the last metre in front, so no step there is sudden.
export function headroom(p,rise,obstacles){
  for(const {facade} of obstacles){
    if(!facade||Math.abs(facade.x-p.x)>4.2||Math.abs(facade.z-p.z)>4.2)continue
    const {x,y=0,z,angle,scale=1,stretch=scale}=facade
    const a=Math.cos(angle),b=Math.sin(angle)
    const u=Math.abs((p.x-x)*a-(p.z-z)*b),w=(p.x-x)*b+(p.z-z)*a
    const beside=Math.hypot(Math.max(0,u-1.994*scale),Math.max(0,w-2.576*scale,1.39*scale-w))
    const above=p.y-y-1.658*stretch
    rise=Math.min(rise,1.5*beside+(above<0?Math.max(0,-above-.12):2*above))
  }
  return rise
}
// Pinned at arm's length even the raised lens sees the crown of his head and
// little else. Where nothing hangs over it, let it climb another step, until
// his paws and the street before them are both in the frame. It climbs
// without haste: a post that Nyx runs past is gone before it has begun.
export function lookout(obstacles){
  let height=0,x=Infinity,z=Infinity
  return (dt,lens,zoom,rise)=>{
    const fresh=Math.abs(lens.x-x)+Math.abs(lens.z-z)>2.4
    x=lens.x;z=lens.z
    const u=Math.max(0,Math.min(1,(1.7-zoom)/.9))
    let goal=1.15*u*u*(3-2*u)
    if(goal)for(const o of obstacles){
      if(o.facade||o.y<lens.y||Math.abs(o.x-x)>o.r+.5||Math.abs(o.z-z)>o.r+.5)continue
      goal=Math.min(goal,Math.max(0,o.y-.45-lens.y-rise))
    }
    height+=(goal-height)*(fresh?1:1-Math.exp(-dt*(goal<height?6:2.6)))
    return height
  }
}
// The height of the lens at its end of the boom. The ground holds it up
// whatever Nyx is doing. While he stands it also stays level with his knees,
// and eases out of that when he jumps instead of dropping in one frame.
export function lensHeight(obstacles,floor){
  let knees=0,cut=0,x=Infinity,z=Infinity
  return (dt,lens,rise,p,ground)=>{
    // A door or a rescue is a new shot. Anything less finds its place gently.
    const fresh=Math.abs(lens.x-x)+Math.abs(lens.z-z)>2.4
    x=lens.x;z=lens.z
    const ease=rate=>fresh?1:1-Math.exp(-dt*rate)
    cut+=(rise-headroom(lens,rise,obstacles)-cut)*ease(12)
    const y=lens.y+rise-cut
    knees+=((ground?Math.max(0,p.y+.49-y):0)-knees)*ease(ground?18:8.7)
    return Math.max(y+knees,floor(x,z)+.51)
  }
}

const wall=6.04
// Pull the off-centre pivot back over Nyx near any of the four walls. If it
// crosses the wall, a tiny turn changes which side of the room the ray hits.
export function roomShoulder(p){
  const edge=wall-Math.max(Math.abs(p.x),Math.abs(p.z))
  const u=Math.max(0,Math.min(1,(edge-.28)/1.79))
  return .69*u*u*(3-2*u)
}
export function roomRange(p,dir,requested){
  let extent=requested
  for(const axis of ['x','z']){
    const d=dir[axis]
    if(Math.abs(d)>.0001)extent=Math.min(extent,((d>0?wall:-wall)-p[axis])/d)
  }
  return Math.max(.18,extent)
}

// A single ray suddenly gets metres shorter when it grazes a tree or shop.
// Sweep ahead along the current walk and orbit so there is time to move the
// lens inward. The present ray is always the final hard stop.
// Coming back out has no such hurry. Once a wall has held it, the lens gathers
// speed over a third of a second, so passing a row of posts does not pump it in
// and out, and the end of a wall does not fling it back.
const settle=.34,recovery=6.6
// Whatever stands beside the line, but not on it, keeps the lens closer in
// case the next turn goes that way. It has no say while the view rests, or
// once it turns the other way, and on a walk it leaves this share of the length.
const elbow=.62,unit=x=>Math.max(0,Math.min(1,x))
// `slim` lets posts pass between Nyx and the lens. Awnings only ask the lens to
// come in front of them. It may cross one for a moment, but never a wall.
export function cameraBoom({obstacles=[],walkers=[],range:measure=cameraRange,slim=false}){
  let last=null,yaw=0,pitch=0,free=true,out=0,rush=0,pace=0
  const pivot={},ray={},solid=[],near=[]
  function cast(start,a,b,range,among=near){
    const flat=Math.cos(b)
    ray.x=-Math.sin(a)*flat;ray.y=Math.sin(b);ray.z=-Math.cos(a)*flat
    return measure(start,ray,range,among,walkers,slim)
  }
  // A metre of travel near Nyx changes the apparent scale far more than
  // one at full extension. Ease in ratios of distances instead.
  function soften(stop,range,u){
    return stop*(range/stop)**(u*u*(3-2*u))
  }
  function step(dt,target,angle,elevation,requested,zoom){
    const dx=last?target.x-last.x:0,dy=last?target.y-last.y:0,dz=last?target.z-last.z:0
    const turn=last?Math.atan2(Math.sin(angle-yaw),Math.cos(angle-yaw)):0
    const tilt=last?elevation-pitch:0
    const cut=!last
    last??={}
    last.x=target.x;last.y=target.y;last.z=target.z
    yaw=angle;pitch=elevation
    // Bound prediction around cuts, teleports and sudden reversals.
    const travel=Math.hypot(dx,dy,dz)
    const lead=Math.min(.32/dt,3.6/Math.max(.001,travel),1.55/Math.max(.001,Math.abs(turn),Math.abs(tilt)))
    const sweep=lead*(travel+requested*(Math.abs(turn)+Math.abs(tilt)))
    const steps=travel>1.5||sweep<.012?0:11
    // Also check the old lens position while zooming in. The requested
    // distance itself isn't a wall (for example when releasing Koi aim).
    const span=Math.max(zoom,requested),reach=span+travel*lead+1.23
    near.length=solid.length=0
    for(const o of obstacles){
      if(o.koiOnly?!(slim&&o.shade>=0):slim&&slender(o))continue
      if(Math.abs(o.x-target.x)>reach+o.r||Math.abs(o.z-target.z)>reach+o.r)continue
      near.push(o)
      if(!o.koiOnly)solid.push(o)
    }
    // After a cut there is no moment for anything.
    const hard=cast(target,angle,elevation,span,cut?near:solid)
    let goal=solid.length<near.length?cast(target,angle,elevation,requested):Math.min(hard,requested)
    // Slow pans need gentler damping than a sprint past the same post.
    const speed=(2*travel+2.5*Math.abs(turn)+1.8*Math.abs(tilt))/dt
    const spare=goal*(1-(1-elbow)*unit(speed*.5))
    // Give the lens room to ease in even when turning from rest next to
    // a post, tapering out to either side.
    const whole=goal,leaving=2.5*turn/dt
    for(let side=-1;side<2;side+=2){
      const behind=whole*unit(-side*leaving)
      for(let i=1;i<=10&&behind<goal;i++){
        // Farther rays can only raise this floor. Once it reaches the
        // current goal, no turn on this side can pull the lens closer.
        const floor=spare*unit((i-1)/2)
        if(floor>=goal)break
        const stop=cast(target,angle+side*i*.077,elevation,requested)
        if(stop<goal)goal=Math.min(goal,Math.max(behind,floor,soften(stop,requested,i/11)))
      }
    }
    // How fast the lens has to come in so that it is there in time. While that
    // is slow enough the easing below does it, and more gently.
    let haste=0
    for(let i=1;i<=steps;i++){
      const t=i*lead/11,a=angle+t*turn,b=elevation+t*tilt
      pivot.x=target.x+t*dx;pivot.y=target.y+t*dy;pivot.z=target.z+t*dz
      haste=Math.max(haste,(zoom-cast(pivot,a,b,requested))/(t*dt))
    }
    if(haste<16&&rush<12)haste=0
    // A little faster than it must, for the wall comes nearer meanwhile, and
    // gathered over some frames, so that not even a run past a trunk is a jolt.
    rush+=(1.35*Math.min(38,haste)-rush)*(1-Math.exp(-dt*(haste>rush?55:36)))
    const gap=Math.log(goal/zoom)
    // Only a wall has the lens wait. The wheel and a sprint stay immediate.
    const open=goal>=requested-.02
    let ease=dt*Math.min(32,7+speed)
    if(gap<=0||haste>.1)out=0
    if(gap>0){
      const want=recovery*gap,now=free&&open
      const was=now?want:Math.min(out,want)
      out=now?want:Math.min(want,out+dt*want/settle)
      ease=dt*(was+out)*.5/gap
    }
    free=open&&(free||out>=recovery*gap)
    const eased=goal*(zoom/goal)**Math.exp(-ease)
    const inward=dt*(8+Math.min(16,1.95*speed))
    // Nor may it turn round on the spot while there is time to brake.
    let next=Math.max(eased,zoom-inward,cut?0:zoom+dt*(pace-dt*(120+60*speed)))
    if(rush>.1)next=Math.min(next,zoom-dt*rush)
    next=Math.min(hard,Math.max(.39,next))
    pace=(next-zoom)/dt
    return next
  }
  return {step,reset(){last=null;free=true;out=rush=pace=0}}
}

// Rather than press against whatever stands behind Nyx, the lens steps around
// it. For as long as the hand is on the camera the picture keeps the direction
// that it was given, and Nyx only moves a little off the middle. Left alone
// beside a wall, the view may turn after the lens and look along the street.
const stride=.08,rays=16,margin=2
export const stepAside={lean:.5,turn:.78}
// What a view of this length is worth, against the way round to it.
const worth=room=>room<.5?.2*(room-.5):1-Math.exp(.5-room)
export function sidestep({obstacles,walkers}){
  const ray={},near=[],room=new Float64Array(2*(rays+margin)+1)
  let side=0
  // How far round to go, from what stands there now. `most` is the furthest.
  return (target,angle,elevation,length,most,slim)=>{
    near.length=0
    for(const o of obstacles){
      if(o.koiOnly&&!(o.shade>=0)||slim&&slender(o))continue
      if(Math.abs(o.x-target.x)<length+o.r+.4&&Math.abs(o.z-target.z)<length+o.r+.4)near.push(o)
    }
    const flat=Math.cos(elevation),n=Math.min(rays,Math.floor(most/stride+.01)),wide=n+margin
    let free=true
    ray.y=Math.sin(elevation)
    // Cast from the centre out (0, -1, 1, -2, 2, ...). If that first
    // window has full reach, a turn can only cost more for the same view.
    // Otherwise score all the windows in the original order to keep ties.
    for(let j=0;j<=2*wide;j++){
      const i=j%2?-(j+1)/2:j/2
      const a=angle+i*stride
      ray.x=-Math.sin(a)*flat;ray.z=-Math.cos(a)*flat
      if((room[i+wide]=reach(target,ray,length,near,walkers,true))<length)free=false
      if(i===margin&&free)return side=0
    }
    let best=-Infinity,want=0
    for(let i=-n;i<=n;i++){
      let open=length
      for(let k=-margin;k<=margin;k++)open=Math.min(open,room[i+k+wide])
      const a=i*stride,value=worth(open)-.18*Math.abs(a)-.15*a*a-(i*side<0?.12:0)
      if(value>best+1e-6){best=value;want=a}
    }
    side=Math.sign(want)
    return want
  }
}
