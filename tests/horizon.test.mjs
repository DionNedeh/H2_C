import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {globe,seaLevel,seaMesh} from '../src/world.js'
import {tide,rail,elevation} from '../src/land.js'
import {cameraRange,facadeDistance} from '../src/sight.js'
import {coarsePatch,prepareScenery} from '../src/distance.js'
import {batcher} from '../src/art.js'
import {shops} from '../src/places.js'

test('the sea is flat through the shore, curves continuously, and faces upward around the entire seam',()=>{
  const {x,z,coast}=globe
  assert.equal(seaLevel(x,z),tide)
  assert.equal(seaLevel(x+coast,z),tide)
  assert.ok(Math.abs(seaLevel(x+coast+.01,z)-tide)<.000001)
  const g=seaMesh(),p=g.attributes.position,indices=g.index.array
  const point=i=>new T.Vector3().fromBufferAttribute(p,i)
  for(let i=0;i<p.count;i++){
    const a=point(i)
    assert.ok(Math.abs(a.y-seaLevel(a.x,a.z))<.000026)
  }
  const edges=new Map()
  for(let i=0;i<indices.length;i+=3){
    const a=point(indices[i]),b=point(indices[i+1]),c=point(indices[i+2])
    assert.ok(b.sub(a).cross(c.sub(a)).y>0)
    for(let j=0;j<3;j++){
      const u=indices[i+j],v=indices[i+(j+1)%3]
      const key=Math.min(u,v)*p.count+Math.max(u,v)
      edges.set(key,(edges.get(key)??0)+1)
    }
  }
  let perimeter=0
  for(const [key,n] of edges){
    if(n===2)continue
    assert.equal(n,1)
    for(const i of [Math.floor(key/p.count),key%p.count]){
      const a=point(i)
      assert.ok(Math.abs(Math.hypot(a.x-x,a.z-z)-globe.reach)<.0001)
    }
    perimeter++
  }
  assert.ok(perimeter>100)
})

test('the sea hides its outer edge from the rail, including a raised chase camera',()=>{
  const {x,z,reach}=globe
  for(const p of rail.getSpacedPoints(64)){
    for(let k=0;k<36;k++){
      const a=k*Math.PI/18,dx=Math.sin(a),dz=Math.cos(a)
      const end=new T.Vector3(x+reach*dx,0,z+reach*dz)
      end.y=seaLevel(end.x,end.z)
      // Raise and move the observer seaward beyond the normal ride framing.
      const eye=p.clone().add(new T.Vector3(11*dx,16,11*dz))
      const between=eye.lerp(end,.74)
      assert.ok(seaLevel(between.x,between.z)>between.y+.5)
    }
  }
})

test('the lagoon shop blocks the lens before it touches the sign, while an unobstructed camera keeps its full travel',()=>{
  const shop=shops.find(o=>o.name==='Nine Lives')
  const facade={...shop,y:elevation(shop.x,shop.z)-.12,scale:.97,stretch:1.15}
  const target=new T.Vector3(32,3.22,-17)
  const dir=new T.Vector3(.729,.221,-.684).normalize()
  const obstacles=[{x:shop.x,z:shop.z,r:2,facade}]
  const d=facadeDistance(target,dir,facade)
  assert.ok(d>1.1&&d<3.19)
  assert.ok(cameraRange(target,dir,6.52,obstacles,[])<d)
  assert.equal(cameraRange(target,dir.clone().negate(),6.52,obstacles,[]),6.52)
  assert.equal(cameraRange(target.clone().setY(16),dir,6.52,obstacles,[]),6.52)
  assert.equal(cameraRange(target,dir,6.52,[],[facade]),cameraRange(target,dir,6.52,obstacles,[]))
})

test('the camera can face every shop from its doorstep without passing through the doors when reversed',()=>{
  for(const shop of shops){
    const target=shop.door.clone()
    target.y+=1.22
    const away=new T.Vector3(Math.sin(shop.angle),.21,Math.cos(shop.angle)).normalize()
    const inward=away.clone().negate();inward.y=-inward.y
    for(const stretch of [.971,1.247]){
      const facade={...shop,y:elevation(shop.x,shop.z)-.12,scale:.97,stretch}
      const walls=[{x:shop.x,z:shop.z,r:2,facade}]
      const distance=cameraRange(target,inward,5.81,walls,[])
      assert.equal(cameraRange(target,away,5.81,walls,[]),5.81,shop.name)
      assert.ok(distance>=.39&&distance<1.26,shop.name)
      const camera=target.clone().addScaledVector(inward,distance)
      const forwardDepth=(camera.x-shop.x)*Math.sin(shop.angle)+(camera.z-shop.z)*Math.cos(shop.angle)
      assert.ok(forwardDepth>1.91,shop.name)
    }
  }
})

test('a coarse bloom keeps atlas corners, bend attributes and instance colors',()=>{
  const plant=new T.PlaneGeometry(1,1,5,6),n=plant.attributes.position.count
  plant.setAttribute('bend',new T.Float32BufferAttribute(Array.from({length:n},(_,i)=>i/n),1))
  const patch=coarsePatch(plant,5,6,2,2)
  assert.equal(patch.attributes.position.count,9)
  for(const [low,hi] of [[0,0],[2,5],[6,36],[8,41]]){
    for(const key of ['uv','bend','position','normal']){
      const attr=plant.attributes[key],size=attr.itemSize
      assert.deepEqual(patch.attributes[key].array.slice(low*size,(low+1)*size),attr.array.slice(hi*size,(hi+1)*size))
    }
  }
  const scene=new T.Group(),batch=batcher(scene)
  for(let i=0;i<100;i++)batch.put('leaf',0x457a68,.01*i,0,0,1)
  batch.flush()
  const update=prepareScenery(scene),camera=new T.PerspectiveCamera()
  update(0,camera)
  const a=scene.children.find(it=>it.visible)
  camera.position.z=44;update(1,camera)
  const b=scene.children.find(it=>it.visible)
  assert.notEqual(a,b)
  assert.equal(a.instanceColor,b.instanceColor)
  assert.equal(a.instanceMatrix,b.instanceMatrix)
  assert.equal(a.count,100)
  camera.position.z=12;update(2,camera)
  assert.equal(scene.children.find(it=>it.visible),a)
})
