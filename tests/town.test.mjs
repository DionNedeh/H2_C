import test,{after} from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import * as T from 'three'
import {createPlayer,v} from '../src/motion.js'
import {installVisits} from '../src/visits.js'
import {newJournal} from '../src/progress.js'
import {prepareDraws} from '../src/rendering.js'
import {lighting} from '../src/light.js'
import {cities,spot} from '../src/isles.js'
import {doors,keepers,wildlife} from '../src/almanac.js'

// One full outdoor world, built as in the game but without its pictures.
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
const scene=new T.Scene(),town=new T.Group();scene.add(town)
const lights=lighting(scene),draw=createGarden(town),s=createPlayer(),eye=new T.PerspectiveCamera(56,16/9,.075,418)
installVisits(s);s.journal=newJournal();prepareDraws(scene)
let time=0
function look(p,yaw=0){
  s.p.copy(p)
  eye.position.set(p.x-5*Math.sin(yaw),p.y+2.4,p.z-5*Math.cos(yaw));eye.lookAt(p.x,p.y+1.2,p.z);eye.updateMatrixWorld()
  draw(time+=1/60,eye,s,lights.prepareSun(s.p,false,!town.userData.reduced,eye))
}
const drawn=o=>{for(;o;o=o.parent){if(!o.visible)return false;if(o===town)return true}return false}
const glows=main=>main.children.filter(o=>o.isInstancedMesh&&o.material.blending===T.AdditiveBlending&&o.geometry.attributes.density)
// The pools of light on the ground mark the part that comes and goes.
const street=main=>main.children.find(o=>o.children.some(m=>m.geometry?.attributes.density&&m.material.blending===T.NormalBlending))

test('a city keeps its lantern glows when its street detail sleeps',()=>{
  for(const city of cities){
    const main=town.getObjectByName(city.name)
    look(spot(city,0,0))
    const close=street(main),light=glows(main)
    assert.ok(close&&drawn(close),city.name)
    assert.equal(light.length,1)
    assert.ok(light[0].count>200)
    // The pools below them cannot be seen from across the water.
    assert.equal(glows(close).length,0)
    look(v(-20,0,-27))
    assert.ok(!close.parent&&drawn(light[0]),city.name)
    const at=light[0].material,shader={uniforms:{},vertexShader:'',fragmentShader:''}
    at.onBeforeCompile(shader)
    const before=shader.uniforms.lamplight.value
    look(v(-20,0,-27))
    assert.ok(shader.uniforms.lamplight.value>before,'the glows still flicker')
  }
})

test('turning the camera never switches a city, and both Vesper plazas lie inside its line',()=>{
  const plazas=[[cities[1],v(17,0,-63)],[cities[0],v(29,0,-11)]]
  for(const [city,p] of plazas){
    const main=town.getObjectByName(city.name),center=spot(city,0,0)
    look(center)
    const close=street(main),d=Math.hypot(p.x-center.x,p.z-center.z)
    assert.ok(d>72&&d<86,city.name+' '+d)
    for(let i=0;i<24;i++){look(p,i*Math.PI/12);assert.ok(close.parent,city.name+' at turn '+i)}
    // Nyx decides, with two metres between leaving and returning.
    const away=x=>{const q=p.clone().sub(center).setY(0).setLength(x).add(center);look(q,i*Math.PI/12);return !!close.parent}
    let i=0
    for(;i<24;i++)assert.ok(away(89.5))
    for(i=0;i<24;i++)assert.ok(!away(90.5))
    for(i=0;i<24;i++)assert.ok(!away(88.5))
    assert.ok(away(87.5))
  }
})

test('Light keeps its shorter distance to the cities',()=>{
  const [city]=cities,center=spot(city,0,0)
  look(center)
  const close=street(town.getObjectByName(city.name))
  town.userData.reduced=true
  look(center.clone().add(v(-61,0,0)));assert.ok(close.parent)
  look(center.clone().add(v(-65,0,0)));assert.ok(!close.parent)
  town.userData.reduced=false
})

test('doors, wildlife and residents appear from farther away without flickering',()=>{
  const beyond=(p,d)=>p.clone().add(v(d,0,0))
  const steps=(target,p,on,off)=>{
    look(beyond(p,off+1));assert.ok(!drawn(target()),'far away')
    look(beyond(p,on+1));assert.ok(!drawn(target()),'before '+on)
    look(beyond(p,on-1));assert.ok(drawn(target()),'within '+on)
    look(beyond(p,on+1));assert.ok(drawn(target()),'a step back')
    look(beyond(p,off+1));assert.ok(!drawn(target()),'after '+off)
  }
  // Compare what is attached beside each place with what is there from afar.
  for(const {p,name} of [doors[0],wildlife[0]]){
    look(beyond(p,90))
    const before=new Set(town.children)
    look(beyond(p,20))
    const found=town.children.filter(o=>!before.has(o)&&Math.hypot(o.position.x-p.x,o.position.z-p.z)<1.5)
    assert.equal(found.length,1,name)
    steps(()=>found[0],p,48,51)
  }
  for(const k of keepers){
    look(k.p)
    const root=town.getObjectByName(k.name)
    assert.ok(drawn(root),k.name)
    look(beyond(k.p,k.city===cities[0]?-40:40))
    assert.ok(drawn(root),k.name+' from 40 m')
  }
})
