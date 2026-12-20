import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {sweep,rgb} from '../src/art.js'
import {barkDetail} from '../src/bark.js'

function tree(detail,x){
  const pieces=[]
  for(let i=0;i<14;i++){
    const points=[[0,0,0],[.11,.6,.04],[.42,1.4,.15],[1.04,2.3,.23]]
    const path=points.map(([u,y,z])=>new T.Vector3(x+u,y,z+i*.3))
    pieces.push(sweep(path,[i?.21:.55,.18,.13,.045],1,detail.sides,detail.steps,()=>rgb(0x995757)))
  }
  const mesh=new T.Mesh(mergeGeometries(pieces),new T.MeshStandardMaterial({vertexColors:true}))
  mesh.castShadow=mesh.receiveShadow=true
  detail.add(mesh)
  return mesh
}

test('distant wood retains the trunk, every spine ring and the bark seam without reversing triangles',()=>{
  const detail=barkDetail(),mesh=tree(detail,0),near=mesh.geometry
  const {sides,steps}=detail,limb=sides*(steps+1),trunk=sides*steps*6
  detail.update(0,{position:new T.Vector3(0,0,100)})
  const far=mesh.geometry,ids=far.index.array
  assert.ok(ids.length<near.index.count*.6)
  assert.deepEqual(ids.slice(0,trunk),near.index.array.slice(0,trunk))
  for(const [name,attr] of Object.entries(near.attributes))assert.equal(far.attributes[name],attr)
  const {position,normal}=near.attributes
  const used=new Set(ids)
  for(let row=0;row<position.count;row+=sides){
    assert.ok(used.has(row)&&used.has(row+sides-1))
  }
  const face=new T.Triangle(),n=new T.Vector3(),a=new T.Vector3()
  for(let i=0;i<ids.length;i+=3){
    const [u,v,w]=ids.subarray(i,i+3)
    assert.ok(Math.max(u,v,w)<position.count)
    assert.equal(Math.floor(u/limb),Math.floor(v/limb))
    assert.equal(Math.floor(u/limb),Math.floor(w/limb))
    face.setFromAttributeAndIndices(position,u,v,w)
    face.getNormal(n)
    assert.ok(n.dot(a.fromBufferAttribute(normal,u))>0)
  }
})

test('each tree restores its close mesh with hysteresis and reuses the distant index across trees',()=>{
  const detail=barkDetail(),one=tree(detail,-50),two=tree(detail,50)
  const near=one.geometry,other=two.geometry,material=one.material,camera=new T.PerspectiveCamera()
  function at(d){
    camera.position.copy(near.boundingSphere.center)
    camera.position.z+=near.boundingSphere.radius+d
    detail.update(0,camera)
  }
  at(40)
  assert.equal(one.geometry,near)
  assert.notEqual(two.geometry,other)
  at(43)
  const far=one.geometry
  assert.equal(far.index,two.geometry.index)
  assert.notEqual(far.attributes.position,two.geometry.attributes.position)
  assert.equal(far.boundingSphere,near.boundingSphere)
  at(40)
  assert.equal(one.geometry,far)
  at(37)
  assert.equal(one.geometry,near)
  assert.equal(one.material,material)
  assert.ok(one.castShadow&&one.receiveShadow)
  at(60)
  assert.equal(one.geometry,far)
  at(0)
  assert.equal(one.geometry,near)
})
