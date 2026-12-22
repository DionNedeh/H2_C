import test,{after} from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import * as T from 'three'
import {seaLevel} from '../src/world.js'

// The horizon and the air, built as in the game but without their pictures.
const pictures=registerHooks({load(url,context,next){
  return url.endsWith('.png')?{format:'module',source:'export default ""',shortCircuit:true}:next(url,context)
}})
const old=Object.getOwnPropertyDescriptor(globalThis,'document')
const brush=new Proxy({},{get:(o,k)=>o[k]??(()=>brush)})
globalThis.document={createElement:()=>({getContext:()=>brush})}
T.TextureLoader.prototype.load=()=>new T.Texture()
after(()=>{
  if(old)Object.defineProperty(globalThis,'document',old)
  else delete globalThis.document
})
const {outerLands}=await import('../src/outerlands.js')
pictures.deregister()

test('the foothills fold and catch the sun without moving the two far ranges or reaching the bloom',()=>{
  const scene=new T.Scene()
  outerLands(scene)
  const {geometry:g}=scene.children.find(o=>o.isMesh&&o.renderOrder===12)
  const p=g.attributes.position,c=g.attributes.color
  assert.equal(g.index.count/3,65312)
  // Columns of fourteen: 1,024 and 880 for the ranges, 608 for the foothills.
  const far=(1024+880)*14
  assert.equal(p.count,far+608*14)
  let height=0,paint=0
  for(let i=0;i<far;i++){
    height+=p.getY(i)
    paint+=c.getX(i)+c.getY(i)+c.getZ(i)
  }
  assert.ok(Math.abs(height+116876.7866)<.01,'heights '+height)
  assert.ok(Math.abs(paint-26252.7464)<.01,'colours '+paint)
  let crest=0,brightest=0,travel=0,last=0
  for(let n=0;n<608;n++){
    let top=0
    for(let k=0;k<14;k++){
      const i=far+n*14+k
      top=Math.max(top,p.getY(i)-seaLevel(p.getX(i),p.getZ(i)))
      brightest=Math.max(brightest,.2126*c.getX(i)+.7152*c.getY(i)+.0722*c.getZ(i))
      assert.ok(Math.max(c.getX(i),c.getY(i),c.getZ(i))<1)
    }
    crest=Math.max(crest,top)
    travel+=Math.abs(top-last)
    last=top
  }
  // Still a foothill in front of the middle range, with knolls and
  // saddles along a skyline that never runs level for long.
  assert.ok(crest>8&&crest<11,'crest '+crest)
  assert.ok(travel>38,travel+' m along the skyline')
  // The ridge shader can lift a facet by about a third; bloom starts at .8.
  assert.ok(brightest*1.36<.8,'brightest '+brightest)
})
