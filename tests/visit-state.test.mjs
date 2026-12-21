import test from 'node:test'
import {label} from '../src/bindings.js'
import assert from 'node:assert/strict'
import {createPlayer,flat,v} from '../src/motion.js'
import {inn,shops,furniture} from '../src/places.js'
import {installVisits,roomTask} from '../src/visits.js'
import {postalRadius} from '../src/post.js'

const dt=1/120
function session(){
  const events=[]
  const s=createPlayer(),visits=installVisits(s,(...event)=>events.push(event))
  const step=(keys={})=>visits.step(dt,{move:v(),aim:v(0,0,-1),bend:0,...keys})
  return {s,a:s.visits,visits,step,events}
}

test('a closer idle workstation does not block a keeper or a waiting guest',()=>{
  for(const [target,x,z,kind] of [['guest',3.92,1.06,'delivery'],['host',-2.9,-3.3,'offer']]){
    const {s,a,visits,step}=session(),r=shops[0]
    if(target==='guest')a.orders.set(r.id,{id:r.id,progress:3})
    visits.enter(r)
    s.p.set(x,0,z)
    step()
    assert.equal(a.target,target)
    const distance=flat(s.p,furniture[target])
    assert.ok(distance<(target==='guest'?2.43:3.14))
    assert.ok(flat(s.p,furniture[target==='guest'?'right':'back'])<distance)
    assert.match(label(roomTask(s),'keys'),/^E .* (Serve|Talk to) /)
    step({catch:true})
    assert.equal(a.dialog?.kind,kind)
  }
})

test('after service, the door only offers E when Nyx can step out',()=>{
  const {s,a,visits,step}=session()
  a.done.add(inn.id)
  visits.enter(inn)
  s.p.set(0,0,5.4)
  step({jump:true})
  assert.ok(!s.ground)
  assert.doesNotMatch(roomTask(s),/Step outside/)
  step({catch:true})
  assert.equal(s.room,inn)
  for(let i=0;i<100&&!s.ground;i++)step()
  assert.match(roomTask(s),/Step outside/)
  step({catch:true})
  assert.equal(s.room,null)
})

test('the last visible tick inside the gold band counts on both passes at all three speeds',()=>{
  for(const r of shops.filter(r=>r.trade==='teahouse'))for(const pass of [1,2]){
    const {s,a,visits,step}=session()
    a.orders.set(r.id,{id:r.id,progress:1})
    visits.enter(r)
    s.p.set(3.1,0,0)
    step({catch:true})
    const d=a.dialog
    assert.equal(d.kind,'time')
    let crossings=0
    for(let i=0;i<500;i++){
      const next=.5-.5*Math.cos((d.age+dt)*d.speed)
      if(d.inBand&&Math.abs(next-d.center)>.15&&++crossings===pass)break
      step()
    }
    assert.equal(crossings,pass)
    assert.ok(Math.abs(d.needle-d.center)<.15)
    step({catch:true})
    assert.equal(a.active.progress,2,r.name+' pass '+pass)
  }
})

test('Night Post records chimes and the final delivery on the movement tick that reaches them',()=>{
  const {s,a,visits,step,events}=session()
  a.done.add(inn.id)
  visits.enter(inn)
  step({post:true})
  const post=a.post
  for(const [index,point] of post.route.entries()){
    const radius=postalRadius(post)
    s.restore(point.x+radius+.01,point.z,0)
    s.vel.set(-7.8,0,0)
    assert.ok(flat(s.p,point)>radius)
    step({move:v(-1,0,0)})
    assert.ok(flat(s.p,point)<radius)
    assert.equal(post.index,index+1)
  }
  step({cancel:true})
  assert.equal(a.post,null)
  assert.equal(events.filter(([name])=>name==='posted').length,1)
  assert.ok(Math.abs(a.best.get(inn.id)-post.route.length*dt)<1e-10)
})

test('a second shop pauses the same letter and X cancels a Koi preview before the letter',()=>{
  const {s,a,visits,step,events}=session()
  a.done.add(inn.id)
  a.done.add(shops[0].id)
  visits.enter(inn)
  step({post:true})
  const post=a.post
  visits.enter(shops[0])
  step({post:true})
  assert.equal(s.room,shops[0])
  step({door:true})
  assert.equal(post.elapsed,0)
  s.unlocked=true
  step({cast:true,catch:true,hold:true})
  assert.ok(s.aim)
  step({cancel:true})
  assert.equal(s.aim,null)
  assert.equal(a.post,post)
  assert.equal(post.elapsed,2*dt)
  s.p.copy(post.route[0])
  step({cancel:true})
  assert.equal(a.post,null)
  assert.ok(!events.some(([name])=>name==='chime'))
})
