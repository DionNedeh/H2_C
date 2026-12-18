import test from 'node:test'
import assert from 'node:assert/strict'
import {createPlayer,v,tau} from '../src/motion.js'
import {strideController} from '../src/stride.js'
import {installVisits} from '../src/visits.js'
import {allShops} from '../src/places.js'

function rig(){
  const events=[],signal=kind=>events.push(kind)
  const s=createPlayer(signal),visits=installVisits(s,signal)
  const tick=(keys={},frames=1)=>{
    for(let i=0;i<frames;i++)visits.step(1/120,{move:v(),aim:v(0,0,-1),bend:0,...keys})
  }
  return {events,s,visits,tick}
}
test('one second press per flight, with glide, horizontal momentum and a clean landing',()=>{
  const {s,events,tick}=rig()
  s.luna.memories.add(0)
  const run={move:v(0,0,-1),up:true,sprint:true}
  tick(run,30)
  tick({...run,jump:true});tick(run,63)
  assert.ok(s.luna.gliding&&!s.airJumped)
  const z=s.vel.z,y=s.p.y
  tick({...run,jump:true})
  assert.ok(s.airJumped&&!s.luna.gliding&&s.p.y>y&&Math.abs(s.vel.z-z)<.1)
  tick(run,10)
  const speed=s.vel.y
  tick({...run,jump:true})
  assert.ok(s.vel.y<speed)
  tick({up:true},57)
  assert.ok(s.luna.gliding)
  tick({},150)
  assert.ok(s.ground&&!s.airJumped)
  assert.deepEqual(events.filter(k=>['jump','airJump','land'].includes(k)),['jump','airJump','land'])
  tick({jump:true});tick({},12);tick({jump:true})
  assert.ok(s.airJumped)
  s.rescue()
  assert.ok(s.ground&&!s.airJumped)
})
test('a held key never triggers a rebound and cancelling Koi aim does not spend it',()=>{
  const {s,events,tick}=rig()
  tick({jump:true,up:true});tick({up:true},120)
  assert.ok(s.ground&&!events.includes('airJump'))
  s.unlocked=true
  tick({jump:true});tick({},24)
  tick({catch:true,cast:true,hold:true})
  assert.ok(s.aim)
  tick({jump:true,hold:true})
  assert.ok(!s.aim&&!s.airJumped)
  tick({jump:true})
  assert.ok(s.airJumped)
  s.restore(0,10,Math.PI)
  assert.ok(!s.airJumped&&s.ground)
})
test('shop double jumps respect the low ceiling and clear on exit',()=>{
  const {s,visits,tick,events}=rig()
  visits.enter(allShops[0])
  tick({jump:true,up:true});tick({up:true},30)
  tick({jump:true,up:true});tick({up:true},10);tick({jump:true})
  assert.ok(s.p.y>1.2&&s.airJumped)
  for(let i=0;i<100;i++){
    tick({up:true})
    assert.ok(s.p.y<1.8)
  }
  assert.equal(events.filter(k=>k==='airJump').length,1)
  assert.ok(s.ground&&!s.airJumped)
  tick({jump:true});tick({},10);tick({jump:true})
  visits.exit()
  assert.ok(!s.room&&!s.airJumped&&s.ground)
})
test('the second takeoff folds before extending and switches leading legs continuously',()=>{
  for(const hz of [30,60,120,144]){
    const {s}=rig(),sample=strideController(),dt=1/hz
    const m=sample(dt,s)
    s.ground=false;s.vel.y=6;s.p.y=1
    for(let i=0;i<hz/4;i++)sample(dt,s)
    const lead=m.lead
    s.airJumped=true;s.vel.y=9.6
    let coil=0,sweep=0
    for(let i=0;i<hz*.5;i++){
      const prev=m.lead
      sample(dt,s)
      assert.ok(Math.abs(m.lead-prev)<=14*dt)
      assert.ok(m.tuck>.9)
      coil=Math.max(m.coil,coil);sweep=Math.max(m.sweep,sweep)
      if(m.sweep>.8)assert.ok(coil>.9)
    }
    assert.ok(coil>.9&&sweep>.9&&m.lead===-lead)
    s.p.y=.02;s.vel.y=-8
    sample(dt,s)
    assert.equal(m.legFlight,0)
    s.airJumped=false;s.ground=true;s.p.y=0
    sample(dt,s)
    assert.equal(m.coil+m.sweep+m.extend+m.apex,0)
  }
})
test('only the second press turns Nyx once, with the coat and tip trailing the turn',()=>{
  for(const hz of [30,60,120,144]){
    const {s}=rig(),sample=strideController(),dt=1/hz
    const m=sample(dt,s)
    s.ground=false;s.p.y=1;s.vel.y=5
    for(let i=0;i<hz/5;i++)assert.equal(sample(dt,s).flip,0)
    s.airJumped=true;s.vel.y=9.6
    for(let frame=1;frame<=hz;frame++){
      const before=m.flip
      if(frame/hz>.42){s.luna.gliding=true;s.vel.y=-2}
      sample(dt,s)
      assert.ok(m.flip>=before&&m.flip-before<tau*3*dt)
      if(frame===Math.round(hz*.12))assert.ok(m.spin>m.clothLag&&m.clothLag>m.tipLag&&m.tipLag>0)
      if(frame===Math.round(hz*.245))assert.ok(Math.abs(m.flip-Math.PI)<.3&&m.fold===1)
      if(frame===Math.ceil(hz*.49)){
        assert.equal(m.spin+m.fold,0)
        assert.ok(m.tipLag>m.clothLag&&m.clothLag>0)
      }
      if(frame/hz>=.5)assert.equal(m.flip,tau)
    }
    assert.ok(Math.abs(m.tipLag)<.01)
    s.restore(0,10,Math.PI)
    assert.equal(sample(dt,s).flip,0)
  }
})
