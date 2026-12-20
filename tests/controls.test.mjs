import test from 'node:test'
import assert from 'node:assert/strict'
import {buttonKey,takeInput} from '../src/controls.js'
import {createPlayer} from '../src/motion.js'

test('a held interaction key cannot keep a Koi preview alive after Q is released',()=>{
  const s=createPlayer(),held=new Set(['KeyQ']),pressed=new Set(held)
  s.unlocked=true
  const tick=()=>{
    const k=takeInput(held,pressed,Math.PI,!!s.aim)
    s.step(1/120,k)
    return k
  }
  tick()
  assert.ok(s.aim&&!s.aim.blocked)
  held.add('KeyE');pressed.add('KeyE')
  tick()
  assert.ok(s.aim)
  held.delete('KeyQ')
  const release=tick()
  assert.ok(release.aiming&&!release.hold)
  assert.equal(s.aim,null)
  assert.ok(s.ride?.cast)
  assert.equal(tick().aiming,false)
})

test('a short tap survives a missed frame but queued actions only apply to one physics step',()=>{
  const held=new Set(['KeyW','KeyD','ShiftLeft']),pressed=new Set(['KeyQ','Space','KeyL','KeyA'])
  const first=takeInput(held,pressed,.76,false),next=takeInput(held,pressed,.76,false)
  assert.ok(first.cast&&first.catch&&!first.hold&&first.jump&&!first.up&&first.call)
  assert.ok(!next.cast&&!next.catch&&!next.jump&&!next.call)
  assert.equal(first.note,0)
  assert.equal(next.note,null)
  assert.equal(next.bend,1)
  assert.ok(next.sprint)
  assert.ok(Math.abs(next.move.length()-1)<1e-8)
  assert.deepEqual(next.move,first.move)
})

test('HUD buttons receive native activation once without producing gameplay commands',()=>{
  for(const code of ['Enter','NumpadEnter','Space']){
    let prevented=false
    const e={code,target:{tagName:'BUTTON'},repeat:false,preventDefault:()=>prevented=true}
    assert.equal(buttonKey(e),true)
    assert.equal(prevented,false)
    e.repeat=true
    assert.equal(buttonKey(e),true)
    assert.equal(prevented,true)
    e.target.tagName='CANVAS'
    assert.equal(buttonKey(e),false)
  }
  assert.equal(buttonKey({code:'KeyQ',target:{tagName:'BUTTON'}}),false)
})
