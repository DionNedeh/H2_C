import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {wisteria} from '../src/wisteria.js'
import {botany} from '../src/herbarium.js'
import {batcher,geo} from '../src/art.js'
import {tide} from '../src/land.js'

// Group triangles by shared vertices so detached petals cannot hide in
// the bounding box of a whole bunch.
function connectedParts(g){
  const p=g.attributes.position,ids=g.index.array,faces=new Map()
  const owner=Array.from({length:p.count},(_,i)=>i)
  const root=i=>owner[i]===i?i:root(owner[i])
  const points=owner.map(i=>new T.Vector3().fromBufferAttribute(p,i))
  for(let i=0;i<ids.length;i+=3){
    owner[root(ids[i+1])]=root(ids[i]);owner[root(ids[i+2])]=root(ids[i])
  }
  for(let i=0;i<ids.length;i+=3){
    const id=root(ids[i])
    if(!faces.has(id))faces.set(id,[])
    faces.get(id).push([points[ids[i]],points[ids[i+1]],points[ids[i+2]]])
  }
  return [...faces.values()]
}
function touches(stem,part){
  const ray=new T.Ray(),hit=new T.Vector3()
  for(const tri of part)for(let i=0;i<3;i++){
    const a=tri[i],b=tri[(i+1)%3]
    ray.origin.copy(a)
    ray.direction.subVectors(b,a).normalize()
    for(const face of stem){
      if(ray.intersectTriangle(...face,false,hit)&&hit.distanceToSquared(a)<=b.distanceToSquared(a))return true
    }
  }
  return false
}

function grove(){
  const scene=new T.Group(),flowers=wisteria(scene)
  for(const x of [-6,6]){
    const branch=[[0,2,0],[.5,3,-1],[1,3.6,1],[1.5,3.2,1]]
    flowers.drape(branch.map(([u,y,z])=>new T.Vector3(x+u,y,z)),1.46,2)
  }
  const update=flowers.bloom()
  assert.equal(scene.children.length,1)
  return {bunch:scene.children[0],update}
}

test('all wisteria petals, bracts and buds meet the curved stem without collapsed triangles',()=>{
  const {bunch}=grove(),g=bunch.geometry
  const [stem,...pieces]=connectedParts(g)
  assert.ok(pieces.length>22)
  for(const part of pieces)assert.ok(touches(stem,part))
  assert.ok(g.index.count/3<=1352)
  for(const [a,b,c] of [stem,...pieces].flat()){
    assert.ok(new T.Triangle(a,b,c).getArea()>1e-10)
  }
  for(const attr of Object.values(g.attributes))assert.ok(attr.array.every(Number.isFinite))
})

test('turning between trees keeps branch transforms intact and avoids idle uploads',()=>{
  const {bunch,update}=grove(),camera=new T.PerspectiveCamera(30,1,.05,100)
  const matrices=()=>Array.from(bunch.instanceMatrix.array.slice(0,bunch.count*16))
  const original=matrices()
  camera.position.set(0,2.6,8)
  for(const side of [1,-1,1]){
    camera.lookAt(6*side+.8,2.6,0);camera.updateMatrixWorld()
    update(1,camera)
    assert.equal(bunch.count,3)
    assert.deepEqual(matrices(),side>0?original.slice(48):original.slice(0,48))
    const version=bunch.instanceMatrix.version
    update(2,camera)
    assert.equal(bunch.instanceMatrix.version,version)
  }
})

test('both ponds keep pads clear of the water and all three petal rows seated through a full bob',()=>{
  const colors=[]
  for(const water of [tide,.934])for(const scale of [.52,1]){
    const scene=new T.Group(),garden=botany(scene),parts=batcher(scene)
    garden.lotus(0,water+.02,0,scale,parts.put)
    garden.build(()=>30)
    parts.flush()
    const [pads,petals]=scene.children.filter(o=>o.userData.aquatic)
    const support=scene.children.find(o=>o.geometry===geo.bud&&!o.material.isMeshBasicMaterial)
    const local=new T.Matrix4()
    support.getMatrixAt(0,local);local.invert()
    const m=new T.Matrix4(),p=new T.Vector3()
    assert.equal(petals.count,21)
    const color=new T.Color()
    petals.getColorAt(0,color);colors.push(color)
    for(let i=0;i<petals.count;i++){
      petals.getMatrixAt(i,m)
      for(const bob of [-.006,.006]){
        p.setFromMatrixPosition(m);p.y+=bob
        assert.ok(p.applyMatrix4(local).length()<1)
      }
    }
    const {position,uv}=pads.geometry.attributes
    for(let i=0;i<pads.count;i++){
      pads.getMatrixAt(i,m)
      for(let j=0;j<position.count;j++){
        p.fromBufferAttribute(position,j).applyMatrix4(m)
        const bob=.006+.018*uv.getY(j)*m.elements[5]
        assert.ok(p.y-bob>water)
      }
    }
  }
  assert.ok(!colors[0].equals(colors[2]))
})
