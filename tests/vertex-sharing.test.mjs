import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {geo,batcher,shareVertices} from '../src/art.js'

// Compare the original sequence of triangle corners. A position-only
// comparison would miss a lost hard edge, texture seam or colour change.
function sameCorners(raw,packed){
  assert.equal(packed.type,raw.type)
  assert.deepEqual(packed.groups,raw.groups)
  assert.deepEqual(packed.drawRange,raw.drawRange)
  const expected=raw.index?raw.toNonIndexed():raw
  const actual=packed.toNonIndexed()
  assert.deepEqual(Object.keys(actual.attributes),Object.keys(expected.attributes))
  for(const [name,attr] of Object.entries(expected.attributes)){
    const got=actual.attributes[name]
    assert.equal(got.itemSize,attr.itemSize)
    assert.equal(got.normalized,attr.normalized)
    assert.deepEqual(got.array,attr.array,name)
  }
}

test('repeated scenery primitives share vertices without changing any triangle corner or group',()=>{
  const raw={
    post:new T.CylinderGeometry(1,1,1,16),pole:new T.CylinderGeometry(1,1,1,8),
    crown:new T.IcosahedronGeometry(1,1),spike:new T.ConeGeometry(1,1,9),rock:new T.DodecahedronGeometry(1,0)
  }
  for(const [name,g] of Object.entries(raw)){
    const packed=geo[name]
    assert.ok(packed.attributes.position.count<g.attributes.position.count,name)
    assert.deepEqual(packed.parameters,g.parameters)
    sameCorners(g,packed)
  }
  const root=new T.Group(),batch=batcher(root)
  for(const kind of ['giltPost','enamel'])batch.put(kind,0xb86e43,0,0,0,1)
  batch.flush()
  const [post]=root.children
  assert.deepEqual(post.geometry.index.array,geo.post.index.array)
  assert.deepEqual([...post.geometry.attributes.finishId.array],[3,4])
  assert.ok(!geo.post.attributes.finishId)
})

test('coloured corners stay split across even the smallest differences in a channel',()=>{
  const raw=new T.BufferGeometry()
  raw.setAttribute('position',new T.Float32BufferAttribute([
    0,0,0, 1,0,0, 0,1,0,
    0,0,0, 1,0,0, 0,1,0
  ],3))
  raw.setAttribute('color',new T.Float32BufferAttribute([
    1,0,0, 0,1,0, 0,0,1,
    1,0,0, 0,1,1e-9, -0,0,1
  ],3))
  const packed=shareVertices(raw.clone())
  assert.equal(packed.attributes.position.count,5)
  sameCorners(raw,packed)
})
