import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createPlayer,natural} from '../src/motion.js'
import {installVisits} from '../src/visits.js'
import {newJournal} from '../src/progress.js'
import {rgb} from '../src/art.js'
import {imageURL} from '../src/images.js'

test('a colour can be changed without staining the next one',()=>{
  for(const c of [0xff851a,0,0xffffff]){
    const a=rgb(c);a.multiplyScalar(.3).addScalar(.2)
    const b=rgb(c),plain=new T.Color(c)
    assert.notEqual(a,b)
    assert.deepEqual(b.toArray(),plain.toArray())
  }
  assert.deepEqual(rgb('#ff851a').toArray(),new T.Color('#ff851a').toArray())
  const mixed=new T.Color(.1,.2,.3);assert.deepEqual(rgb(mixed).toArray(),mixed.toArray())
})

test('built-in images decode to the same bytes with and without the fast path',async t=>{
  const bytes=Uint8Array.from({length:3001},(_,i)=>i*31&255),encoded=Buffer.from(bytes).toString('base64')
  const own=Object.getOwnPropertyDescriptor(Uint8Array,'fromBase64'),make=URL.createObjectURL
  let blob
  t.after(()=>{
    URL.createObjectURL=make
    if(own)Object.defineProperty(Uint8Array,'fromBase64',own)
    else delete Uint8Array.fromBase64
  })
  URL.createObjectURL=b=>{blob=b;return 'blob:test'}
  let quick=0
  for(const fast of [undefined,text=>{quick++;return new Uint8Array(Buffer.from(text,'base64'))}]){
    Object.defineProperty(Uint8Array,'fromBase64',{value:fast,configurable:true,writable:true})
    assert.equal(imageURL(encoded),'blob:test')
    assert.equal(blob.type,'image/webp')
    assert.deepEqual(new Uint8Array(await blob.arrayBuffer()),bytes)
  }
  assert.equal(quick,1)
})

test('koi share one shape, swim on their own and survive a trail being removed',async t=>{
  const old=Object.getOwnPropertyDescriptor(globalThis,'document')
  const brush=new Proxy({},{get:(o,k)=>o[k]??(()=>brush)})
  globalThis.document={createElement:()=>({getContext:()=>brush})}
  t.after(()=>{
    if(old)Object.defineProperty(globalThis,'document',old)
    else delete globalThis.document
  })
  const {magic}=await import('../src/magic.js')
  const scene=new T.Group(),fx=magic(scene),s=createPlayer()
  installVisits(s);s.journal=newJournal()
  const swimmers=()=>{const list=[];scene.traverse(o=>{if(o.name==='Koi tail')list.push(o.parent)});return list}
  // The school of four leaves the scene until the story calls for it.
  const school=swimmers()
  assert.equal(school.length,4)
  s.links=[natural,{...natural},{...natural}]
  for(let i=0;i<5;i++)fx.update(i/60,1/60,s)
  const trails=swimmers(),fish=[...trails,...school]
  assert.equal(trails.length,3)
  const meshes=f=>{const list=[];f.traverse(o=>{if(o.isMesh)list.push(o)});return list}
  const silk=f=>meshes(f).find(m=>m.material.emissiveMap)
  const beats=new Set()
  for(const f of fish){
    meshes(f).forEach((m,i)=>assert.equal(m.geometry,meshes(fish[0])[i].geometry))
    const shader={uniforms:{},vertexShader:'',fragmentShader:''}
    silk(f).material.onBeforeCompile(shader)
    beats.add(shader.uniforms.beat)
    assert.equal(silk(f).material.customProgramCacheKey(),silk(fish[0]).material.customProgramCacheKey())
  }
  assert.equal(beats.size,7);assert.equal(new Set(fish.map(f=>silk(f).material)).size,7)
  const lost=new Set(),watch=o=>o.addEventListener('dispose',()=>lost.add(o))
  for(const f of fish)for(const m of meshes(f)){watch(m.geometry);watch(m.material)}
  // Everything a path draws besides its fish belongs to that path alone.
  const paths=trails.map(f=>{
    const own=[]
    f.parent.traverse(o=>{if((o.isMesh||o.isPoints)&&!o.userData.shared){own.push(o.geometry,o.material);watch(o.geometry);watch(o.material)}})
    assert.ok(own.length>=4)
    return own
  })
  s.links=[natural]
  fx.update(.2,1/60,s)
  // Only the silk of the two fish that left, and the braids of their paths.
  assert.deepEqual(lost,new Set([...trails.slice(1).map(f=>silk(f).material),...paths.slice(1).flat()]))
  assert.equal(trails[1].parent.parent,null);assert.ok(trails[0].parent.parent)
})
