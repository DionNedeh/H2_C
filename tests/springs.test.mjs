import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {spring,springPoint,inertia,wander,chain} from '../src/springs.js'

const near=(a,b,e,m)=>assert.ok(Math.abs(a-b)<e,(m??'')+' '+a+' '+b)

test('a point follows three independent springs through kicks and changing time steps',()=>{
  for(const drag of [.4,1,1.3]){
    const p=springPoint(18,drag),axes=Array.from({length:3},()=>spring(18,drag))
    for(let i=0;i<60;i++){
      const dt=[0,1/60,1/60,1/24,1/144][i%5],reset=i%29===0
      const goal=new T.Vector3(Math.sin(i*.4),i/10,2-i)
      if(i%7===0){
        p.kick(-1,0,1)
        axes.forEach((s,j)=>s.kick(j-1))
      }
      p(goal,dt,reset)
      assert.deepEqual(p.value.toArray(),axes.map((s,j)=>s(goal.getComponent(j),dt,reset)))
      assert.deepEqual(p.velocity.toArray(),axes.map(s=>s.velocity))
    }
  }
})

test('springs take the same path at every refresh rate, soft or stiff, and settle on the goal',()=>{
  for(const drag of [.4,.8,1,1.6]){
    const ends=[30,60,120,144].map(hz=>{
      const step=spring(18,drag)
      step(0,0,true);step.kick(3)
      let x
      for(let i=0;i<hz/2;i++)x=step(1,1/hz)
      return x
    })
    for(const x of ends)near(x,ends[0],1e-9,'drag '+drag)
    const step=spring(18,drag)
    step(0,0,true)
    let peak=0
    for(let i=0;i<300;i++)peak=Math.max(peak,step(1,1/60))
    near(step.value,1,1e-6);near(step.velocity,0,1e-5)
    assert.equal(peak>1.0001,drag<1,'only a soft spring overshoots')
  }
  const point=springPoint(14,.7),goal=new T.Vector3(1,-2,3)
  point(new T.Vector3(),0,true)
  for(let i=0;i<240;i++)point(goal,1/60)
  assert.ok(point.value.distanceTo(goal)<1e-5&&point.velocity.length()<1e-4)
})

test('an inertial blend starts on the old pose, never jumps and dies away',()=>{
  const blend=inertia(.07)
  blend.shift(.8)
  let last=.8,halfway
  for(let i=1;i<=60;i++){
    const x=blend.step(1/120)
    assert.ok(x<=last&&x>=0&&last-x<.08)
    if(halfway===undefined&&x<.4)halfway=i/120
    last=x
  }
  assert.ok(halfway>.05&&halfway<.16)
  assert.ok(last<.01)
})

test('idle drift is smooth, bounded and different for every seed',()=>{
  let last=wander(0,1),same=0
  for(let i=1;i<4000;i++){
    const x=wander(i*.01,1)
    assert.ok(Math.abs(x)<=1&&Math.abs(x-last)<.05)
    if(Math.abs(x-wander(i*.01,2))<.01)same++
    last=x
  }
  assert.ok(same<200)
})

test('a chain trails its root, keeps its lengths and comes to rest in the pose it is given',()=>{
  const rest=Array.from({length:7},(_,i)=>new T.Vector3(0,0,-.2*i))
  const ends=[]
  for(const hz of [30,60,120]){
    const c=chain(rest,{stiffness:u=>140-80*u,drag:7}),root=new T.Matrix4()
    c.step(root,1/hz)
    for(let i=1;i<=hz;i++){
      // A quick turn on the spot, then stillness.
      root.makeRotationY(Math.min(1,i/hz*4)*1.4)
      c.step(root,1/hz)
      for(let j=1;j<rest.length;j++)near(c.points[j].distanceTo(c.points[j-1]),.2,1e-3)
      if(i===Math.round(hz*.2)){
        const tip=rest[6].clone().applyMatrix4(root)
        assert.ok(c.points[6].distanceTo(tip)>.08,'the tip lags behind the turn at '+hz)
        ends.push(c.points[6].clone())
      }
    }
    for(let i=0;i<4*hz;i++)c.step(root,1/hz)
    c.points.forEach((p,j)=>assert.ok(p.distanceTo(rest[j].clone().applyMatrix4(root))<.004))
  }
  for(const p of ends)assert.ok(p.distanceTo(ends[2])<.06)
  // A cut to another place takes the whole chain along.
  const c=chain(rest),far=new T.Matrix4().makeTranslation(40,0,9)
  c.step(new T.Matrix4(),1/60);c.reset(far)
  c.points.forEach((p,j)=>assert.ok(p.distanceTo(rest[j].clone().applyMatrix4(far))<1e-6))
})
