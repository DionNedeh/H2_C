import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {batcher,geo} from '../src/art.js'
import {createBloom,pairedTaps} from '../src/bloom.js'
import {prepareScenery} from '../src/distance.js'
import {localLights} from '../src/lamplight.js'
import {splitBuildings,tileSurface} from '../src/visibility.js'

function aim(camera,z){
  camera.lookAt(0,0,z)
  camera.updateMatrixWorld()
}

test('patches share buffers and keep triangles crossing a cell or screen edge',()=>{
  const scene=new T.Scene(),g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute([
    0,0,8, 1,0,8, 0,1,8,
    0,0,-8, 1,0,-8, 0,1,-8,
    12,0,-8, 0,0,-8, 12,1,-8
  ],3))
  g.setIndex([0,1,2,3,4,5,6,7,8])
  const mesh=new T.Mesh(g)
  mesh.receiveShadow=true
  scene.add(mesh)
  const cull=tileSurface(mesh,4)
  const camera=new T.PerspectiveCamera(50,1,.1,100)
  function seen(z){
    aim(camera,z)
    cull(0,camera)
    return scene.children.filter(draw=>draw.visible).flatMap(draw=>{
      assert.equal(draw.geometry.attributes.position,g.attributes.position)
      assert.equal(draw.geometry.index,g.index)
      assert.equal(draw.receiveShadow,true)
      const {start,count}=draw.geometry.drawRange
      return [...g.index.array.slice(start,start+count)]
    })
  }
  assert.deepEqual(seen(-1),[3,4,5,6,7,8])
  assert.deepEqual(seen(1),[0,1,2])
  camera.position.set(0,0,50)
  assert.deepEqual(seen(0),[3,4,5,0,1,2,6,7,8])
  assert.equal(scene.children.filter(o=>o.visible).length,1)
  assert.equal(g.index.version,0)
})

test('shadow patches keep independent caster bounds outside the camera view',()=>{
  const scene=new T.Scene(),g=new T.PlaneGeometry(40,2,4,1)
  const mesh=new T.Mesh(g)
  mesh.castShadow=true
  scene.add(mesh)
  tileSurface(mesh,10)
  assert.ok(scene.children.length>1)
  let count=0
  for(const part of scene.children){
    assert.ok(part.frustumCulled&&part.castShadow&&part.visible)
    const {start,count:n}=part.geometry.drawRange
    count+=n
    for(let i=start;i<start+n;i++){
      const p=new T.Vector3().fromBufferAttribute(g.attributes.position,g.index.getX(i))
      assert.ok(part.geometry.boundingSphere.distanceToPoint(p)<1e-6)
    }
  }
  assert.equal(count,g.index.count)
})

test('moving between architecture batches preserves each finish, colour and transform',()=>{
  const scene=new T.Scene(),batch=batcher(scene)
  for(let i=0;i<200;i++)batch.put(['lime','gilt','walnut'][i%3],0x282950+i,i%2?50:-50,i,0,.6,1,.5,0,i)
  batch.flush()
  const original=scene.children[0]
  splitBuildings(scene)
  assert.equal(scene.children.length,2)
  const ids=new Set()
  for(const part of scene.children){
    assert.ok(part.castShadow&&part.receiveShadow)
    assert.equal(part.material,original.material)
    assert.equal(part.geometry.index,original.geometry.index)
    for(let j=0;j<part.count;j++){
      const m=new T.Matrix4(),c=new T.Color()
      part.getMatrixAt(j,m)
      const id=m.elements[13]
      ids.add(id)
      part.getColorAt(j,c)
      const om=new T.Matrix4(),oc=new T.Color()
      original.getMatrixAt(id,om)
      original.getColorAt(id,oc)
      assert.ok(c.equals(oc)&&m.equals(om))
      assert.equal(part.geometry.attributes.finishId.getX(j),[0,3,2][id%3])
    }
  }
  assert.equal(ids.size,original.count)
})

test('camera turns refresh foliage without motion or repeated stationary uploads',()=>{
  const scene=new T.Scene(),batch=batcher(scene)
  for(let i=0;i<200;i++)batch.put('leaf',i%2?0xff0000:0x00ff00,0,0,i%2?21:-21,.2)
  batch.flush()
  const update=prepareScenery(scene),camera=new T.PerspectiveCamera(60,1,.05,150)
  function check(z){
    aim(camera,z)
    update(0,camera)
    const visible=scene.children.filter(o=>o.visible)
    assert.equal(visible.length,1)
    const [draw]=visible
    assert.equal(draw.count,100)
    assert.equal(draw.receiveShadow,true)
    for(let i=0;i<100;i++){
      assert.equal(draw.instanceMatrix.array[i*16+14],z)
      assert.equal(draw.instanceColor.array[i*3],z>0?1:0)
    }
    return draw
  }
  const near=check(-21),version=near.instanceMatrix.version
  assert.equal(near.geometry,geo.leaf)
  assert.equal(check(-21).instanceMatrix.version,version)
  assert.ok(check(21).instanceMatrix.version>version)
  scene.userData.reduced=true
  assert.notEqual(check(21).geometry,geo.leaf)
  camera.position.z=-90
  aim(camera,0)
  update(1,camera)
  assert.equal(scene.children.filter(o=>o.visible).length,0)
  camera.position.z=0
  scene.userData.reduced=false
  assert.equal(check(-21).geometry,geo.leaf)
})

test('only newly visible foliage needs uploading as the view widens',()=>{
  const scene=new T.Scene(),batch=batcher(scene)
  for(const x of [0,7,12])for(let i=0;i<80;i++)batch.put('leaf',0x359f77,x,0,-15,.1)
  batch.flush()
  const update=prepareScenery(scene),camera=new T.PerspectiveCamera(30,1,.05,150)
  update(0,camera)
  const draw=scene.children.find(o=>o.visible)
  assert.equal(draw.count,80)
  draw.instanceMatrix.clearUpdateRanges()
  draw.instanceColor.clearUpdateRanges()
  for(const fov of [60,90]){
    camera.fov=fov
    camera.updateProjectionMatrix()
    update(1,camera)
  }
  assert.equal(draw.count,240)
  assert.deepEqual(draw.instanceMatrix.updateRanges,[{start:80*16,count:160*16}])
  assert.deepEqual(draw.instanceColor.updateRanges,[{start:80*3,count:160*3}])
})

test('paired bloom taps reconstruct every original Gaussian weight',()=>{
  for(const radius of [3,5,7,9,11]){
    const weights=Array.from({length:radius},(_,i)=>Math.exp(-.5*i*i/(radius*radius)))
    const norm=1+2*weights.slice(1).reduce((sum,x)=>sum+x,0)
    const recovered=new Float64Array(radius)
    for(const {weight,offset} of pairedTaps(weights)){
      const i=Math.floor(offset),fraction=offset-i
      recovered[i]+=weight*(1-fraction)
      recovered[i+1]+=weight*fraction
    }
    weights.forEach((w,i)=>assert.ok(Math.abs(recovered[i]-w/norm)<1e-12))
  }
})

test('bloom retains all five scales without intermediate depth or a full-size blend',()=>{
  const bloom=createBloom(),image=new T.Texture(),sizes=[]
  let target
  const renderer={
    autoClear:true,
    setRenderTarget(t){target=t},
    render(quad){
      assert.equal(this.autoClear,false)
      assert.equal(target.depthBuffer,false)
      assert.equal(quad.material.depthTest,false)
      assert.equal(quad.material.depthWrite,false)
      sizes.push(target.width)
    }
  }
  bloom.setSize(512,256)
  bloom.render(renderer,image)
  assert.deepEqual(sizes,[256,256,256,128,128,64,64,32,32,16,16,256])
  assert.equal(bloom.texture,target.texture)
  assert.equal(renderer.autoClear,true)
})

test('finite light cutoff wraps only the point response and preserves the shadow loop',()=>{
  const shader={fragmentShader:'#include <lights_fragment_begin>'}
  localLights(shader)
  const code=shader.fragmentShader
  assert.match(code,/pointLight\.distance <= 0\.0/)
  assert.match(code,/getPointLightInfo[\s\S]*getPointShadow[\s\S]*RE_Direct\(/)
  const tail='#if ( NUM_SPOT_LIGHTS'
  assert.equal(code.slice(code.indexOf(tail)),T.ShaderChunk.lights_fragment_begin.slice(T.ShaderChunk.lights_fragment_begin.indexOf(tail)))
})
