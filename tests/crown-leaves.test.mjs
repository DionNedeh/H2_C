import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {leafPage,leafMass,dressCanopy} from '../src/canopy.js'
import {batcher,geo} from '../src/art.js'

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
  for(const loose of ['twig','leaf']){
    const scene=new T.Group(),{put,flush}=batcher(scene)
    put('crown',0x9e4646,0,4,0,.78,.42,.77)
    put('twig',0x593345,0,3,0,.05,1,.05)
    put('leaf',0xb74f45,0,4,0,.24,.73,.1)
    put('leaf',0xffffff,0,4,0,.1,.1,.1,0,0,0,true)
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
  }
})
