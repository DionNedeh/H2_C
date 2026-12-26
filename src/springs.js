import {Vector3} from 'three'

// Shared motion maths. Nothing here knows about Nyx, Luna or the frame rate:
// every helper gives the same path at 30, 60 or 144 Hz.

// Exact solution for a damped spring over one frame. `rate` is how quickly it
// answers and `drag` how soon it settles. Below one it overshoots and returns.
const wave=()=>({dt:NaN,loss:0,c:0,s:0})
function axis(rate,drag,terms){
  const decay=rate*drag,swing=rate*rate-decay*decay,omega=swing>1e-9?Math.sqrt(swing):0
  let x=0,velocity=0
  const step=(goal,dt,reset=false)=>{
    if(reset){velocity=0;return x=goal}
    // A point has independent velocities, but the same damped wave on
    // every axis. Reuse it for consecutive steps of equal length too.
    if(dt!==terms.dt||dt===0){
      terms.dt=dt
      terms.loss=Math.exp(-(omega?decay:rate)*dt)
      if(omega){terms.c=Math.cos(omega*dt);terms.s=Math.sin(omega*dt)/omega}
    }
    const {loss,c,s}=terms,offset=x-goal
    if(omega){
      x=goal+loss*(offset*c+(velocity+decay*offset)*s)
      velocity=loss*(velocity*c-(decay*velocity+rate*rate*offset)*s)
    }else{
      // At or past critical damping. Treat both as critical.
      const push=velocity+rate*offset
      x=goal+loss*(offset+push*dt)
      velocity=loss*(velocity-rate*push*dt)
    }
    return x
  }
  // Add speed at once, for a landing or a change of direction.
  step.kick=amount=>{velocity+=amount}
  Object.defineProperties(step,{value:{get:()=>x},velocity:{get:()=>velocity}})
  return step
}
export function spring(rate,drag){
  return axis(rate,drag,wave())
}

// The same spring on three axes, for a point in the world.
export function springPoint(rate,drag){
  const terms=wave(),axes=Array.from({length:3},()=>axis(rate,drag,terms))
  const value=new Vector3(),velocity=new Vector3()
  const step=(goal,dt,reset=false)=>{
    value.set(axes[0](goal.x,dt,reset),axes[1](goal.y,dt,reset),axes[2](goal.z,dt,reset))
    velocity.set(axes[0].velocity,axes[1].velocity,axes[2].velocity)
    return value
  }
  step.kick=(x,y,z)=>{axes[0].kick(x);axes[1].kick(y);axes[2].kick(z)}
  return Object.assign(step,{value,velocity})
}

// Carry the difference between two poses across a change of state and let it
// die away, so a new state can start at full strength without a visible cut.
// Call `shift` with the old value minus the new one on the frame they switch.
export function inertia(halflife=.07){
  let offset=0,velocity=0
  const y=2*Math.LN2/halflife
  return {
    shift(by,speed=0){offset+=by;velocity+=speed},
    step(dt){
      const j=velocity+offset*y,fall=Math.exp(-y*dt)
      offset=fall*(offset+j*dt);velocity=fall*(velocity-j*y*dt)
      return offset
    },
    clear(){offset=velocity=0}
  }
}

// Smooth, repeatable drift between -1 and 1 for breathing, idling and gaze.
// Two seeds never move together, and neither looks like a sine wave.
const fold=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return 2*(x-Math.floor(x))-1}
export function wander(t,seed=0){
  const i=Math.floor(t),f=t-i,ease=f*f*f*(f*(6*f-15)+10)
  const a=fold(i+seed*57.31),b=fold(i+1+seed*57.31)
  return a+(b-a)*ease
}

// Follow-through for anything hung from a moving joint: a tail, a coat, an
// ear. The points trail the root through the world and settle back to the
// rest pose they are given. Lengths never change.
//   rest: Vector3[] in the root's frame, the first at the root.
//   opts per point (number or function of 0..1 along the chain):
//     stiffness  pull back to the rest pose, 1/s²
//     drag       air resistance, 1/s
//     gravity    m/s², along world -y
export function chain(rest,{stiffness=90,drag=6,gravity=0,limit=1.2}={}){
  const count=rest.length,at=(o,i)=>typeof o==='function'?o(i/(count-1)):o
  const points=rest.map(p=>p.clone()),speed=rest.map(()=>new Vector3())
  const lengths=rest.map((p,i)=>i?p.distanceTo(rest[i-1]):0)
  const goal=new Vector3(),span=new Vector3(),home=new Vector3(),old=new Vector3()
  let owed=0,ready=false
  function pose(i,matrix,out){return out.copy(rest[i]).applyMatrix4(matrix)}
  function reset(matrix){
    for(let i=0;i<count;i++){pose(i,matrix,points[i]);speed[i].set(0,0,0)}
    owed=0;ready=true
  }
  const h=1/240
  // `matrix` is the root's world matrix this frame. Animate `rest` freely
  // between calls to direct the shape while the points keep their inertia.
  function step(matrix,dt,wind){
    if(!ready){reset(matrix);return points}
    owed=Math.min(owed+dt,.1)
    const steps=Math.max(1,Math.round(owed/h)),d=owed/steps
    owed=0
    const from=span.copy(points[0]).clone(),to=pose(0,matrix,new Vector3())
    for(let n=1;n<=steps;n++){
      points[0].lerpVectors(from,to,n/steps)
      for(let i=1;i<count;i++){
        const p=points[i],s=speed[i]
        old.copy(p)
        pose(i,matrix,goal)
        s.addScaledVector(home.subVectors(goal,p),at(stiffness,i)*d)
        s.y-=at(gravity,i)*d
        if(wind)s.addScaledVector(wind,d*i/(count-1))
        s.multiplyScalar(Math.exp(-at(drag,i)*d))
        p.addScaledVector(s,d)
        // Hold the length, then the greatest bend away from the rest pose.
        span.subVectors(p,points[i-1]).setLength(lengths[i])
        p.copy(points[i-1]).add(span)
        const max=at(limit,i),far=p.distanceTo(goal)
        if(far>max)p.lerp(goal,1-max/far)
        s.subVectors(p,old).divideScalar(d)
      }
    }
    return points
  }
  return {step,reset,points,rest,lengths}
}
