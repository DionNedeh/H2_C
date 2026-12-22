import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {batcher,geo,random} from '../src/art.js'
import {botany} from '../src/herbarium.js'
import {meadow} from '../src/meadow.js'
import {prepareScenery} from '../src/distance.js'
import {elevation} from '../src/land.js'
import {cities} from '../src/isles.js'

test('the animated meadow builds finite petal transforms and visible grass patches',()=>{
  const scene=new T.Group(),update=meadow(scene,()=>1)
  const eye=new T.PerspectiveCamera(55,1,.075,140)
  eye.position.set(0,3,10)
  eye.lookAt(0,1,0)
  eye.updateMatrixWorld()
  update(1,eye)
  const petals=scene.children.find(o=>o.isInstancedMesh)
  assert.ok(petals.count>0&&petals.instanceMatrix.array.every(Number.isFinite))
  assert.ok(scene.children.some(o=>o.visible&&o.geometry.attributes.bend&&o.geometry.drawRange.count>0))
})

test('flowers follow sloping quays and keep the glowing centers inside the tilted petals',()=>{
  const garden=botany(new T.Group())
  for(const city of cities){
    const close=new T.Group(),fine=batcher(close)
    for(let i=0;i<12;i++){
      garden.blossom(fine.put,city.x+i*.23,city.z-i*.27,.22,.1,.17,i,0x649356,0xffb872,0xffd6c3)
    }
    garden.flushFlowers(close)
    fine.flush()
    const heads=close.children.find(o=>o.userData.flowers)
    const stems=close.children.find(o=>o.geometry===geo.leaf)
    const centers=close.children.find(o=>o.geometry===geo.gem)
    assert.equal(heads.count,stems.count)
    for(let i=0;i<heads.count;i++){
      const head=new T.Matrix4(),stem=new T.Matrix4(),center=new T.Matrix4()
      heads.getMatrixAt(i,head);stems.getMatrixAt(i,stem);centers.getMatrixAt(i,center)
      const base=new T.Vector3().setFromMatrixPosition(head)
      const root=new T.Vector3(0,-1,0).applyMatrix4(stem)
      assert.ok(root.y<elevation(root.x,root.z))
      assert.ok(new T.Vector3(0,1,0).applyMatrix4(stem).y>base.y)
      const pollen=new T.Vector3().setFromMatrixPosition(center).applyMatrix4(head.invert())
      assert.ok(Math.hypot(pollen.x,pollen.z)<.001&&pollen.y>0&&pollen.y<1)
    }
  }
})

test('distant flowers retain their rim and foot and share transforms with close detail',()=>{
  const close=new T.Group(),garden=botany(new T.Group())
  for(let i=0;i<90;i++)garden.blossom(()=>{},.01*i,0,.2,.09,.19,.31,0x649356,0xffb872)
  garden.flushFlowers(close)
  const update=prepareScenery(close),eye=new T.PerspectiveCamera(60,1,.06,100)
  const at=z=>{
    eye.position.z=z
    eye.updateMatrixWorld()
    update(0,eye)
    return close.children.find(o=>o.visible)
  }
  const near=at(4),far=at(40)
  assert.equal(near.instanceMatrix,far.instanceMatrix)
  assert.ok(far.geometry.index.count<near.geometry.index.count)
  for(const {geometry:g} of [near,far]){
    g.computeBoundingBox()
    assert.equal(g.boundingBox.min.y,0)
    assert.equal(g.boundingBox.max.y,1)
    const {position,normal}=g.attributes
    for(let i=0;i<position.count;i++)assert.ok(Math.abs(new T.Vector3().fromBufferAttribute(normal,i).length()-1)<.0001)
  }
})

test('a planting with its own stream leaves every scattered rosette where it was',()=>{
  const leaves=dress=>{
    const scene=new T.Group(),garden=botany(scene)
    dress(garden)
    garden.build(()=>1)
    return scene.children.find(o=>o.userData.rosettes)
  }
  const own=random(4410)
  const wild=leaves(()=>{}),dressed=leaves(garden=>{for(let i=0;i<5;i++)garden.rosette(i,0,-i,.6,own)})
  assert.ok(wild.count>900)
  assert.equal(dressed.count,wild.count+45)
  // The new leaves come first. Compare the rest value by value.
  const kept=(after,before)=>before.every((value,i)=>value===after[after.length-before.length+i])
  for(const key of ['instanceMatrix','instanceColor'])assert.ok(kept(dressed[key].array,wild[key].array),key)
  // A rosette that borrows the shared stream moves all of those after it.
  const moved=leaves(garden=>garden.rosette(0,0,0,.6))
  assert.ok(!kept(moved.instanceMatrix.array,wild.instanceMatrix.array))
})
