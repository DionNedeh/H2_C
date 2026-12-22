import test,{after} from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import * as T from 'three'
import {cities} from '../src/isles.js'

// The outdoor world, built as in the game but without its pictures.
const pictures=registerHooks({load(url,context,next){
  return url.endsWith('.png')?{format:'module',source:'export default ""',shortCircuit:true}:next(url,context)
}})
const old=Object.getOwnPropertyDescriptor(globalThis,'document')
const brush=new Proxy({measureText:text=>({width:text.length*8.75})},{get:(o,k)=>o[k]??(()=>brush)})
globalThis.document={createElement:()=>({getContext:()=>brush})}
T.TextureLoader.prototype.load=()=>new T.Texture()
after(()=>{
  if(old)Object.defineProperty(globalThis,'document',old)
  else delete globalThis.document
})
const {createGarden}=await import('../src/garden.js')
pictures.deregister()
const town=new T.Group()
createGarden(town)
// A patch of each island's ground. Every patch shares the vertex data.
const floors=cities.map(c=>town.getObjectByName(c.name).children.find(o=>o.isMesh&&o.geometry.attributes.street))

test('both island lawns are shaded by one ground program that keeps every hook',()=>{
  const [a,b]=floors.map(o=>{
    const shader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader}
    o.material.onBeforeCompile(shader)
    return shader
  })
  // The palettes travel as uniforms, so the source is the same text twice.
  assert.equal(a.vertexShader,b.vertexShader)
  assert.equal(a.fragmentShader,b.fragmentShader)
  assert.equal(a.uniforms.sward.value.length,4)
  assert.notDeepEqual(a.uniforms.sward.value,b.uniforms.sward.value)
  // No WebGL here, so a hook that missed its place would only show in a
  // browser, as slate joints and a polished sheen coming back to the grass.
  const text=a.fragmentShader,at=line=>{
    assert.equal(text.split(line).length,2,line)
    return text.indexOf(line)
  }
  const turf=at('float sod='),matte=at('roughnessFactor=mix(roughnessFactor,.95,herb);')
  const dull=at('metalnessFactor*=1.-herb;'),relief=at('slope=mix(slope,')
  assert.ok(turf<at('#include <color_fragment>'))
  assert.ok(at('#include <color_fragment>')<matte&&matte<dull&&dull<relief)
  assert.ok(at('vec2 slope=')<relief&&relief<at('normal=perturbNormalArb('))
})
