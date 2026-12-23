import {Quaternion,Vector3} from 'three'
import {spring} from './springs.js'

// Everything loose on Nyx is a strand, a cloth or a sprung joint, simulated in
// the world from where his bones really went. The helpers here know nothing
// about foxes: they take world positions in and hand world positions back.
// The step is short enough that every usual frame rate divides into steps of
// nearly the same length, so they all see the same whip of the tail.
const pace=1/288
export const substeps=dt=>Math.max(1,Math.round(Math.min(dt,.1)/pace))
const X=new Vector3(1,0,0),a=new Vector3(),b=new Vector3(),c=new Vector3()

// Solids are capsules between two points. Each remembers where it was last
// frame, so that a fast knee sweeps through the substeps instead of jumping.
//   far    radius at the second point      from   first link that can touch it
//   reach  how much of the fur's own radius counts, since fur gives way
export function capsule(r,{far=r,from=0,reach=1}={}){
  const start=new Vector3(),end=new Vector3(),lastStart=new Vector3(),lastEnd=new Vector3()
  const solid={a:new Vector3(),b:new Vector3(),r,far,from,reach}
  let placed=false
  solid.place=(p,q,reset=false)=>{
    lastStart.copy(placed&&!reset?start:p);lastEnd.copy(placed&&!reset?end:q)
    start.copy(p);end.copy(q);placed=true
    solid.sweep(1)
  }
  solid.sweep=f=>{solid.a.lerpVectors(lastStart,start,f);solid.b.lerpVectors(lastEnd,end,f)}
  return solid
}
// Push a ball of radius r out of a capsule. Returns how deep it was, and
// leaves the way out in `out`. Lean that way with `aside` near the axis.
export function clear(p,r,solid,out,aside){
  // Nearly every question is about something out of reach, so answer those
  // in plain numbers first.
  const o=solid.a,e=solid.b,ax=e.x-o.x,ay=e.y-o.y,az=e.z-o.z,length=ax*ax+ay*ay+az*az
  const f=length>1e-9?Math.min(1,Math.max(0,((p.x-o.x)*ax+(p.y-o.y)*ay+(p.z-o.z)*az)/length)):0
  const wide=r+solid.r+(solid.far-solid.r)*f
  out.set(p.x-o.x-ax*f,p.y-o.y-ay*f,p.z-o.z-az*f)
  if(out.lengthSq()>=wide*wide)return 0
  const far=out.length()
  b.copy(out)
  if(aside)out.addScaledVector(aside,wide-far)
  if(out.lengthSq()<1e-10)out.copy(X)
  out.normalize()
  // Along the new way out, how far is it to the surface?
  const along=b.dot(out),deep=Math.sqrt(Math.max(0,along*along+wide*wide-b.lengthSq()))-along
  p.addScaledVector(out,deep)
  return deep
}

// Hold a unit vector inside a cone around another.
function within(dir,axis,cos,sin){
  const d=dir.dot(axis)
  if(d>=cos)return
  c.copy(dir).addScaledVector(axis,-d)
  if(c.lengthSq()<1e-10){
    c.set(Math.abs(axis.x)<.9?1:0,Math.abs(axis.x)<.9?0:1,0)
    c.addScaledVector(axis,-c.dot(axis))
  }
  dir.copy(axis).multiplyScalar(cos).addScaledVector(c.normalize(),sin)
}

// A chain of fixed lengths, led from its root. Every link has a direction it
// would like to take (`aim`, in the root's frame, free to change from frame to
// frame) and an elastic joint which carries on whatever the link before it is
// doing. That is what sends an S along the chain instead of a stiff wag.
//   firm   pull towards the aim, 1/s²    calm  damping between links, 1/s
//   air    drag through the world, 1/s   heavy gravity, m/s²
//   loose  0 aims at the frame, 1 only continues the previous link
//   bend   the sharpest corner between two links, radians
//   radius how thick it is, for solids and the floor    pile  how far its fur
//          stands above that floor
export function strand(lengths,{firm,calm,air,heavy,loose,bend,radius=()=>0,pile=()=>0}){
  const n=lengths.length,table=f=>Float64Array.from({length:n},(_,i)=>typeof f==='function'?f(n>1?i/(n-1):0):f)
  const k=table(firm),ci=table(calm),ca=table(air),g=table(heavy),slack=table(loose),size=table(radius),nap=table(pile)
  const corner=table(bend),cos=corner.map(Math.cos),sin=corner.map(Math.sin)
  const points=Array.from({length:n+1},()=>new Vector3()),speed=points.map(()=>new Vector3())
  const aim=lengths.map(()=>new Vector3(0,0,-1)),meant=aim.map(a=>a.clone()),wish=aim.map(a=>a.clone())
  const lastAt=new Vector3(),lastFrame=new Quaternion(),frame=new Quaternion(),carry=new Quaternion()
  const at=new Vector3(),old=new Vector3(),want=new Vector3(),rel=new Vector3(),dir=new Vector3(),before=new Vector3()
  const out=new Vector3(),push=new Vector3()
  let ready=false
  function reset(origin,turn){
    points[0].copy(origin)
    for(let i=0;i<n;i++){
      points[i+1].copy(aim[i]).applyQuaternion(turn).multiplyScalar(lengths[i]).add(points[i])
      speed[i+1].set(0,0,0)
      meant[i].copy(aim[i]);wish[i].copy(aim[i]).applyQuaternion(turn)
    }
    speed[0].set(0,0,0);lastAt.copy(origin);lastFrame.copy(turn);ready=true
  }
  //   floor  height of the ground at x,z    tense  muscle over the whole chain, 1/s²
  //   hold   how far a link moves along with a turn of the frame, not after it
  function step(origin,turn,dt,{wind=null,solids=null,floor=null,tense=0,hold=.25}={}){
    if(!ready)reset(origin,turn)
    const steps=substeps(dt),d=Math.min(dt,.1)/steps
    if(!(d>0))return points
    for(let q=1;q<=steps;q++){
      const f=q/steps
      at.lerpVectors(lastAt,origin,f);frame.slerpQuaternions(lastFrame,turn,f)
      speed[0].subVectors(at,points[0]).divideScalar(d);points[0].copy(at)
      if(solids)for(const s of solids)s.sweep(f)
      carry.identity()
      for(let i=0;i<n;i++){
        const root=points[i],p=points[i+1],s=speed[i+1]
        old.copy(p)
        want.lerpVectors(meant[i],aim[i],f).applyQuaternion(frame).normalize()
        const grip=k[i]+tense,ease=ci[i]*Math.sqrt(grip/k[i])
        // The speed this link would have if it only did as it is told.
        s.addScaledVector(rel.subVectors(want,wish[i]),ease*hold*lengths[i])
        wish[i].copy(want)
        dir.copy(want)
        if(i){
          rel.copy(want).applyQuaternion(carry)
          dir.lerp(rel,slack[i]).normalize()
        }else before.copy(want)
        // Spring towards the place this link would like to end.
        s.addScaledVector(rel.copy(root).addScaledVector(dir,lengths[i]).sub(p),grip*d)
        s.y-=g[i]*d
        s.addScaledVector(speed[i],ease*d)
        if(wind)s.addScaledVector(wind,ca[i]*d)
        s.multiplyScalar(1/(1+(ease+ca[i])*d))
        // Fur parts for a slow swing and catches the air in a quick one. The
        // links pull only outwards along the chain, so without this a kick at
        // the root would leave the tip like the crack of a whip.
        rel.subVectors(s,speed[i])
        s.copy(speed[i]).addScaledVector(rel,1/(1+5*rel.length()*d))
        p.addScaledVector(s,d)
        dir.subVectors(p,root).normalize()
        within(dir,before,cos[i],sin[i])
        p.copy(root).addScaledVector(dir,lengths[i])
        // Slide along whatever is in the way, then restore the length.
        push.set(0,0,0)
        let hit=false
        const r=size[i]
        for(let pass=0;pass<4;pass++){
          let deep=0
          if(solids)for(const solid of solids){
            if(i<solid.from)continue
            const depth=clear(p,r*solid.reach,solid,out)
            if(depth){deep+=depth;push.addScaledVector(out,depth)}
          }
          if(floor){
            const low=floor(p.x,p.z)+r*.98+nap[i]-p.y
            if(low>0){p.y+=low;push.y+=low;deep+=low}
          }
          if(!deep)break
          hit=true
          dir.subVectors(p,root).normalize()
          p.copy(root).addScaledVector(dir,lengths[i])
        }
        s.subVectors(p,old).divideScalar(d)
        if(hit){
          const l=push.length()
          if(l>1e-7){
            // A push takes speed away. It never throws the fur back out.
            push.multiplyScalar(1/l)
            const away=rel.subVectors(s,speed[0]).dot(push)
            if(away>.4)s.addScaledVector(push,.4-away)
          }
        }
        carry.setFromUnitVectors(want,dir)
        before.copy(dir)
      }
    }
    lastAt.copy(origin);lastFrame.copy(turn)
    for(let i=0;i<n;i++)meant[i].copy(aim[i])
    return points
  }
  return {points,speed,aim,lengths,step,reset,size}
}

// How far something soft trails behind a point that is dragged through the
// world. Exact between frames for a point that moves evenly: a change of
// speed is a kick, and steady speed leans it back by `air`.
export function trail(rate,drag,air,most){
  const axes=[spring(rate,drag),spring(rate,drag),spring(rate,drag)]
  const last=new Vector3(),speed=new Vector3(),now=new Vector3(),value=new Vector3()
  return Object.assign((at,dt,reset=false)=>{
    if(reset){
      last.copy(at);speed.set(0,0,0)
      for(const s of axes)s(0,0,true)
      return value.set(0,0,0)
    }
    now.subVectors(at,last).divideScalar(Math.max(dt,1e-4));last.copy(at)
    axes[0].kick(speed.x-now.x);axes[1].kick(speed.y-now.y);axes[2].kick(speed.z-now.z)
    speed.copy(now)
    value.set(axes[0](-air*now.x,dt),axes[1](-air*now.y,dt),axes[2](-air*now.z,dt))
    // Ease into the limit, so a sprint cannot pin it there.
    const far=value.length()
    return far>1e-6?value.multiplyScalar(most*Math.tanh(far/most)/far):value
  },{value})
}
