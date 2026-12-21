import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createPlayer,v} from '../src/motion.js'
import {createNyx} from '../src/nyx.js'
import {resident,orderParcel} from '../src/citizens.js'
import {familiar} from '../src/nightlife.js'
import {prepareDraws,checkFixed} from '../src/rendering.js'

function paintOnly(t){
  const paint=new Proxy({},{get:(o,k)=>o[k]??(()=>paint)})
  const original=globalThis.document
  globalThis.document={createElement:()=>({getContext:()=>paint})}
  t.after(()=>{if(original)globalThis.document=original;else delete globalThis.document})
}

// Compare the actual posed vertices in each pass. Draw order can change,
// so accumulate spatial moments over the submitted triangles.
function measure(root,depth){
  root.updateMatrixWorld()
  const p=v(),values=new Float64Array(7)
  let draws=0
  root.traverseVisible(o=>{
    if(!o.isMesh||depth&&!o.castShadow)return
    draws++
    const g=o.geometry,range={...g.drawRange}
    if(depth)o.onBeforeShadow()
    const {start,count}=g.drawRange
    const end=Math.min(start+count,g.index?.count??g.attributes.position.count)
    for(let i=start;i<end;i++){
      o.getVertexPosition(g.index?g.index.getX(i):i,p)
      if(o.isSkinnedMesh&&o.boundingSphere)assert.ok(o.boundingSphere.containsPoint(p))
      p.applyMatrix4(o.matrixWorld)
      values[0]++
      values[1]+=p.x;values[2]+=p.y;values[3]+=p.z
      values[4]+=p.x*p.x;values[5]+=p.y*p.y;values[6]+=p.z*p.z
    }
    if(depth)o.onAfterShadow()
    assert.deepEqual(g.drawRange,range)
  })
  return {draws,values}
}
function compare(a,b,reduce=true){
  checkFixed(b)
  for(const depth of [false,true]){
    const original=measure(a,depth),packed=measure(b,depth)
    if(reduce&&!depth)assert.ok(packed.draws<original.draws)
    assert.ok(packed.draws<=original.draws)
    assert.equal(original.values[0],packed.values[0])
    packed.values.forEach((value,i)=>{
      const expected=original.values[i]
      assert.ok(Math.abs(value-expected)<1e-7*Math.max(1,Math.abs(expected)),[depth,i,value,expected].join(' '))
    })
  }
}

test('Nyx keeps the weighted hems, head, tail and shadow through a turn',t=>{
  paintOnly(t)
  const a=createNyx(new T.Group()),b=createNyx(new T.Group()),s=createPlayer()
  prepareDraws(b.root)
  for(const [time,stage] of [[.07,0],[.4,5],[.6,12]]){
    s.voyage={stage}
    s.yaw+=.8;s.p.x+=.31;s.vel.set(3,0,-2)
    a.animate(.04,time,s);b.animate(.04,time,s)
    compare(a.root,b.root)
  }
})

test('packed clothing, fur and lashes follow a resident through LOD changes and a parcel handoff',t=>{
  paintOnly(t)
  const create=()=>resident(new T.Group(),'otter',0,0,0,1.1,{variant:1})
  const a=create(),b=create(),s=createPlayer()
  a(0,null);b(0,null)
  prepareDraws(b.root)
  const lashes=new Set()
  b.root.traverse(o=>{if(o.morphTargetInfluences)lashes.add(o.material)})
  assert.ok(lashes.size)
  for(const [i,z] of [3,23,15,2].entries()){
    s.p.z=z
    a(.1*i,s,.7);b(.1*i,s,.7)
    b.root.traverseVisible(o=>{
      if(o.isMesh&&!o.morphTargetInfluences)assert.ok(!lashes.has(o.material))
    })
    compare(a.root,b.root,z<19)
  }
  const first=orderParcel(a.root),second=orderParcel(b.root)
  a(3,s,1,true,0,first);b(3,s,1,true,0,second)
  compare(a.root,b.root)
})

test('the same pose and silhouettes survive a familiar blink and ear tilt',t=>{
  paintOnly(t)
  for(const kind of ['hare','ray']){
    const a=familiar(new T.Group(),kind,1.25),b=familiar(new T.Group(),kind,1.25)
    prepareDraws(b.root)
    a.pose(.79,.73,true);b.pose(.79,.73,true)
    compare(a.root,b.root)
  }
})
