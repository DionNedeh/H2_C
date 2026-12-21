import {label} from '../src/bindings.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {createPlayer,v} from '../src/motion.js'
import {installVisits} from '../src/visits.js'
import {conductor,berths} from '../src/journey.js'
import {branches} from '../src/crossing.js'
import {carriageGap,rail} from '../src/land.js'
import {shell} from '../src/almanac.js'

function session(){
  const s=createPlayer(),visits=installVisits(s)
  Object.assign(s.quest,{stage:'open',roundTrip:true,train:true,docked:0,finale:1})
  s.quest.inn.copy(berths[0].p)
  s.voyage.stage=9
  const step=(input={})=>visits.step(1/120,{move:v(),...input})
  return {s,step}
}

test('both intercity returns restart from rest at Cato, just like the local circuit',()=>{
  function departAgain(destination){
    const {s,step}=session(),q=s.quest
    s.restore(conductor.x,conductor.z,0)
    // Let the unoccupied express reach cruising speed before hailing it.
    for(let i=0;i<240;i++)step()
    for(const returning of destination?[false,true]:[false]){
      step({catch:true})
      assert.equal(s.voyage.panel.kind,returning?'return':'rail')
      step({catch:true,note:destination})
      assert.ok(q.trip)
      for(let i=0;q.trip&&i<4000;i++)step()
      assert.equal(q.trip,null)
    }
    assert.equal(s.last,3)
    const distances=[]
    for(let i=0;i<180;i++){
      distances.push((q.engine-carriageGap)*rail.getLength())
      step()
    }
    return distances
  }
  const local=departAgain(0)
  assert.ok(local[0]<.001&&local.at(-1)>10)
  for(const line of branches){
    const distance=departAgain(line.city.id)
    distance.forEach((d,i)=>assert.ok(Math.abs(d-local[i])<1e-6,line.city.name+' · tick '+i))
  }
})

test('rescue leaves the local train at its current speed in each phase',()=>{
  for(const phase of ['board','cruise','exit']){
    const {s,step}=session(),q=s.quest
    s.restore(conductor.x,conductor.z,0)
    // Approach a standing train for the cruise case and a moving one for
    // the two transfers. The speed before the call should not survive.
    if(phase!=='cruise')for(let i=0;i<240;i++)step()
    step({catch:true});step({catch:true,note:0})
    for(let i=0;q.trip?.phase!==phase&&i<4000;i++)step()
    for(let i=0;i<(phase==='cruise'?300:80);i++)step()
    assert.equal(q.trip.phase,phase)
    const prev=q.engine
    step()
    const now=q.engine
    step({reset:true})
    assert.equal(q.trip,null)
    assert.ok(Math.abs((q.engine-now)-(now-prev))*rail.getLength()<.001,phase)
  }
})

test('replaying the shell clears the old answer hint before the first note',()=>{
  const {s,step}=session()
  s.restore(shell.x,shell.z+3,0)
  step({catch:true})
  const d=s.voyage.panel
  for(let i=0;d.listen&&i<300;i++)step()
  step({note:1});step({call:true})
  assert.match(label(d.error,'keys'),/Play D/)
  step({catch:true})
  assert.equal(d.listen,true)
  assert.equal(d.index,0)
  assert.equal(d.beat,-1)
  assert.equal(d.error,'')
})
