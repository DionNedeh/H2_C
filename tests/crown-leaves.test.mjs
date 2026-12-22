import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {leafPage,leafMass,dressCanopy} from '../src/canopy.js'
import {batcher,geo} from '../src/art.js'
import {prepareScenery} from '../src/distance.js'

test('the leaf page wraps without a seam and keeps a crown at its own colour',()=>{
  const page=leafPage(),{data,width:n}=page.image
  assert.equal(leafPage(),page)
  assert.equal(data.length,n*n)
  assert.equal(page.wrapS,T.RepeatWrapping)
  assert.equal(page.wrapT,T.RepeatWrapping)
  assert.ok(page.generateMipmaps)
  // A crown multiplies its colour by 2.5 times the page, so the average
  // leaf changes nothing and the palest tip still fits in a byte.
  const mean=data.reduce((a,b)=>a+b)/data.length
  assert.ok(Math.abs(mean-102)<1.5,mean)
  assert.ok(Math.max(...data)<255)
  // The step over either edge is no rougher than the steps inside.
  const step=(a,b)=>{
    let sum=0
    for(let i=0;i<n;i++)sum+=Math.abs(data[i*n+a]-data[i*n+b])+Math.abs(data[a*n+i]-data[b*n+i])
    return sum/(2*n)
  }
  const inside=Array.from({length:n-1},(_,i)=>step(i,i+1))
  assert.ok(step(n-1,0)<=Math.max(...inside))
})

test('crowns on every island extend the same shader and keep the sightline',()=>{
  const {vertexShader,fragmentShader}=T.ShaderLib.lambert
  const compiled=material=>{
    const shader={uniforms:{},vertexShader,fragmentShader}
    material.onBeforeCompile(shader)
    return shader
  }
  const warm=leafMass(0xe9a24f,0xffbc63),cool=leafMass(0x86e6e0,0x91ffee),a=compiled(warm),b=compiled(cool)
  // Each addition has to find its place in Three's own source.
  for(const shader of [a,b]){
    // One layer of leaves for the sides and one for the cap, and no more.
    assert.equal(shader.fragmentShader.match(/texture2D\(leafPage/g).length,2)
    // A crown's height rides in the last slot of its leaf position, and the
    // page spreads over the other two.
    assert.match(shader.vertexShader,/leafAt=vec3\([^;]+,position\.y\);/)
    assert.match(shader.fragmentShader,/leafAt\.xy\b/)
    assert.match(shader.fragmentShader,/leafAt\.z\b/)
    assert.doesNotMatch(shader.fragmentShader,/leafAt\.(xz|y)\b/)
    // Only an instanced crown has a matrix of its own to read.
    assert.doesNotMatch(shader.vertexShader.replace(/#ifdef USE_INSTANCING[^]*?#endif/g,''),/instanceMatrix/)
    assert.match(shader.fragmentShader,/branchView\.w/)
    assert.equal(shader.uniforms.leafPage.value,leafPage())
  }
  assert.equal(warm.customProgramCacheKey(),cool.customProgramCacheKey())
  assert.equal(a.vertexShader,b.vertexShader)
  assert.equal(a.fragmentShader,b.fragmentShader)
  // Only the colours belong to one island.
  assert.notEqual(a.uniforms.leafLamp,b.uniforms.leafLamp)
  assert.ok(a.uniforms.leafLamp.value.r>b.uniforms.leafLamp.value.r)
  assert.ok(compiled(leafMass(0x5f9c8c)).uniforms.leafLamp.value.equals(new T.Color(0)))
})

test('dressing a canopy leaves flowers, glows and shadow flags as they were',()=>{
  const sightline=material=>{
    const shader={uniforms:{},vertexShader:'',fragmentShader:''}
    material.onBeforeCompile(shader)
    return !!shader.uniforms.branchView
  }
  for(const loose of ['twig','shard']){
    const scene=new T.Group(),{put,flush}=batcher(scene)
    put('crown',0x9e4646,0,4,0,.78,.42,.77)
    put('twig',0x593345,0,3,0,.05,1,.05)
    put('shard',0xb74f45,0,4,0,.24,.73,.1)
    put('shard',0xffffff,0,4,0,.1,.1,.1,0,0,0,true)
    // A flower stem in the bed below has the form of a shard.
    put('leaf',0x6f845a,0,.2,0,.04,.14,.03)
    flush()
    scene.add(new T.Group())
    const batches=scene.children.filter(o=>o.isInstancedMesh)
    const before=batches.map(o=>[o.material,o.castShadow,o.receiveShadow])
    if(loose==='twig')dressCanopy(scene.children,0x5f9c8c)
    else dressCanopy(scene.children,0xe9a24f,0xffbc63,loose)
    batches.forEach((o,i)=>{
      const [material,cast,receive]=before[i]
      const opens=o.geometry===geo.crown||o.geometry===geo[loose]&&!!material.isMeshLambertMaterial
      assert.equal(o.material!==material,opens)
      assert.equal(opens&&sightline(o.material),opens)
      assert.equal(o.castShadow,cast)
      assert.equal(o.receiveShadow,receive)
    })
    assert.equal(batches.filter(o=>o.material.isMeshBasicMaterial).length,1)
    // The stem is low and slender, and stays whole under either canopy.
    assert.ok(!sightline(batches.find(o=>o.geometry===geo.leaf).material))
  }
})

test('a shard keeps the form, the shadows and the distances of a leaf',()=>{
  assert.notEqual(geo.shard,geo.leaf)
  for(const key of ['position','normal','uv'])assert.deepEqual(geo.shard.attributes[key].array,geo.leaf.attributes[key].array)
  assert.deepEqual(geo.shard.index.array,geo.leaf.index.array)
  const eye=new T.PerspectiveCamera(60,1,.05,150)
  // A patch of each, seen from beside it, from past its detail and from past its last.
  const seen=kind=>{
    const scene=new T.Scene(),{put,flush}=batcher(scene)
    for(let i=0;i<200;i++)put(kind,0xb74f45,i%20*.3,4,-.3*Math.floor(i/20),.24,.73,.1)
    flush()
    const update=prepareScenery(scene)
    return [5,40,120].map(z=>{
      eye.position.set(3,4,z);eye.lookAt(3,4,0);eye.updateMatrixWorld()
      update(z,eye)
      return scene.children.filter(o=>o.visible).map(o=>[o.count,o.geometry.attributes.position.count,o.castShadow,o.receiveShadow])
    })
  }
  const leaves=seen('leaf')
  assert.deepEqual(leaves,[[[200,35,false,true]],[[200,24,false,true]],[]])
  assert.deepEqual(seen('shard'),leaves)
})
