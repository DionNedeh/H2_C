import test,{after} from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import * as T from 'three'
import {createPlayer,v,obstacles} from '../src/motion.js'
import {installVisits} from '../src/visits.js'
import {newJournal} from '../src/progress.js'
import {prepareDraws} from '../src/rendering.js'
import {lighting} from '../src/light.js'
import {cities,spot} from '../src/isles.js'
import {doors,keepers,wildlife} from '../src/almanac.js'
import {ramblers} from '../src/places.js'
import {allAddresses} from '../src/places.js'
import {roomCast} from '../src/resident-framing.js'
import {postalRun} from '../src/post.js'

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
// The solid surfaces and their place in the draw order, before any view
// attaches the parts it needs.
const opening=[]
town.traverse(o=>{if(o.isMesh&&![o.material].flat().some(m=>m.transparent))opening.push([o,o.renderOrder])})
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

// This one comes first. Any visit to a city would dress its residents and hide
// a character that is missing from the wardrobe.
test('no shop or city has to sculpt a character once the cover lifts',async()=>{
  const {resident,dressCast}=await import('../src/citizens.js')
  dressCast()
  // Shapes are numbered as they are made. A copy needs a few dozen for its
  // pin and dyes, and a new character takes hundreds.
  const made=build=>{const from=new T.BufferGeometry().id;build();return new T.BufferGeometry().id-from}
  const room=new T.Group(),seen=new Set()
  const people=[...allAddresses.flatMap(r=>[[r.kind,{trade:r.trade,variant:r.variant}],[roomCast.guests[r.trade],{variant:1}]]),
    ...[...keepers,...ramblers].map(k=>[k.kind,{variant:1}])]
  for(const [kind,options] of people){
    const count=made(()=>resident(room,kind,0,0,0,1,options)(0,true,0))
    assert.ok(count<90,kind+' '+options.trade+': '+count)
    seen.add(kind+options.trade)
  }
  assert.ok(seen.size>10)
  // The measure itself: a character nobody asked for is built from scratch.
  const scratch=made(()=>resident(room,'mouse',0,0,0,1,{trade:'clockworks'}))
  assert.ok(scratch>200,'only '+scratch)
})

test('a city dresses its residents one frame at a time',()=>{
  const people=[...keepers,...ramblers]
  for(const city of cities){
    const local=people.filter(r=>r.city===city),there=()=>local.filter(r=>town.getObjectByName(r.name)).length
    const {p}=keepers.find(k=>k.city===city)
    assert.ok(local.length>4)
    let before=there()
    assert.equal(before,0)
    for(let i=0;i<local.length;i++){
      look(p)
      const now=there()
      assert.ok(now-before<=1,city.name+' '+before+' to '+now)
      before=now
    }
    assert.equal(before,local.length)
  }
})

test('the ground and the far ridges wait for whatever stands in front of them',()=>{
  const at=k=>opening.filter(([,order])=>order===k).map(([o])=>o)
  const wide=o=>{o.geometry.computeBoundingSphere();return o.geometry.boundingSphere.radius}
  assert.ok(at(0).length>100)
  // The foliage, then Vesper's ground and the paving of both cities.
  assert.equal(at(4).length,8)
  assert.equal(at(8).length,3)
  for(const o of at(8))assert.ok(wide(o)>20)
  assert.equal(at(12).length,1)
  assert.ok(wide(at(12)[0])>60)
  assert.equal(at(16).length,1)
  // The camera is shown patches of each surface, which keep its place.
  for(const p of [v(0,0,10),...cities.map(c=>spot(c,0,0))])look(p)
  for(const o of at(8)){
    const patches=[]
    town.traverse(m=>{if(m!==o&&m.isMesh&&m.geometry.attributes.position===o.geometry.attributes.position)patches.push(m)})
    assert.ok(patches.length>0)
    for(const m of patches)assert.equal(m.renderOrder,8)
  }
})

// The paving of each city. Its patches share the material and vertex data.
const floors=opening.map(([o])=>o).filter(o=>o.geometry.attributes.street)

test('both island lawns are shaded by one ground program that keeps every hook',()=>{
  assert.equal(floors.length,2)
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
  // Each is there once. A number tuned by eye is free to change.
  const text=a.fragmentShader,at=line=>{
    const parts=text.split(line)
    assert.equal(parts.length,2,String(line))
    return parts[0].length
  }
  const turf=at('float nap='),matte=at(/roughnessFactor=mix\(roughnessFactor,[.\d]+,herb\);/)
  const dull=at('metalnessFactor*=1.-herb;'),relief=at('slope=mix(slope,')
  const lit=at('totalEmissiveRadiance+=diffuseColor.rgb*threadColor*lampGlow;')
  // The painted ground is divided out of the lawn and multiplied back in.
  // Both use one value held above zero, in place of Three's own multiply,
  // or a sample off a triangle's edge comes out far below black.
  const paint=at('diffuseColor.rgb*=paint;')
  assert.match(text,/vec3 paint=max\(vColor,vec3\([.\d]+\)\);\s+diffuseColor\.rgb=mix\(diffuseColor\.rgb,\w+\/paint,herb\);/)
  assert.doesNotMatch(text,/#include <color_fragment>/)
  assert.ok(turf<paint&&paint<lit&&matte<dull&&dull<relief)
  // The tufts stand in for the slate alone. The polish of the inlay and
  // its bevel come after them.
  const polish=at(/slope\*=1\.-[.\d]+\*max\(foil,seat\);/)
  assert.ok(at('vec2 slope=')<relief&&relief<polish&&polish<at('slope+=vec2(dFdx(relief)'))
})

test('every street lamp and lit doorway leaves its light on the ground beneath',()=>{
  const peaks=cities.map((city,k)=>{
    const {lamp,position}=floors[k].geometry.attributes
    // The ground is a square grid, read here as it was laid.
    const row=Math.sqrt(lamp.count),x0=position.getX(0),z0=position.getZ(0)
    const dx=position.getX(1)-x0,dz=position.getZ(row)-z0
    assert.ok(Number.isInteger(row)&&dx>0&&dz>0)
    const at=(x,z)=>lamp.getX(Math.round((z-z0)/dz)*row+Math.round((x-x0)/dx))
    const near=town.userData.lanterns.filter(p=>Math.hypot(p.x-city.x,p.z-city.z)<city.r)
    assert.ok(near.length>15,city.name)
    for(const p of near)assert.ok(at(p.x,p.z)>.3,city.name+' at '+p.x.toFixed(1)+', '+p.z.toFixed(1))
    // The rest of the island keeps its dusk.
    let lit=0,peak=0
    for(let i=0;i<lamp.count;i++){
      const v=lamp.getX(i)
      if(v>0)lit++
      peak=Math.max(peak,v)
    }
    assert.ok(lit>near.length*60&&lit<lamp.count*.2,city.name+' '+lit)
    assert.equal(at(city.x,city.z),0)
    // No pool is so bright that it runs out of range.
    assert.ok(peak<1,city.name)
    // The ground gives a pool back in the colour of the city's lamps.
    const shader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader}
    floors[k].material.onBeforeCompile(shader)
    const {r,g,b}=shader.uniforms.threadColor.value
    return peak*(.2126*r+.7152*g+.0722*b)
  })
  // The pale lagoon glass is held back. Weighed by the brightness of its
  // colour, its strongest pool stands a fifth above the amber's, which is
  // where the two were balanced by eye on the grass. This keeps it there.
  assert.ok(peaks[1]<1.25*peaks[0],peaks.join())
})

test('the rocks of all three islands share one weathered stone',()=>{
  const worn=new Set(),beds=new Set()
  for(const p of [v(0,0,10),...cities.map(c=>spot(c,0,0))]){
    look(p)
    // A keepsake on its own joint stays matte, as do the shadow casters.
    town.traverse(o=>{
      if(!o.isInstancedMesh||o.geometry.type!=='DodecahedronGeometry'||!o.material.isMeshStandardMaterial)return
      worn.add(o.material);beds.add(o)
    })
  }
  assert.equal(worn.size,1)
  assert.equal(beds.size,3)
})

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

test('the trees and the flower beds stand where each city first put them',()=>{
  // One stream places a city's trees and then its flower beds, so a draw
  // added anywhere along the way moves what follows. The last tree and the
  // last bed have every earlier draw behind them. Only the trunks are this
  // slender for their height, and only a bed lies in shade this faint.
  const first=[[104.893,-29.076],[-11.063,-155.179]],last=[[119.86,-10.858],[-1.428,-154.138]]
  const bed=[[109.407,11.839],[20.814,-157.141]]
  for(const [i,city] of cities.entries()){
    const trunks=obstacles.filter(o=>Math.hypot(o.x-city.x,o.z-city.z)<city.r&&Math.abs(o.h-.63-(i?4.66:4.01)*o.r/.366)<1e-9)
    assert.equal(trunks.length,14)
    for(const [o,[x,z]] of [[trunks[0],first[i]],[trunks[13],last[i]]])assert.ok(Math.hypot(o.x-x,o.z-z)<.001,city.name)
    look(spot(city,0,0))
    const shade=street(town.getObjectByName(city.name)).children.find(m=>m.geometry?.attributes.density)
    const at=16*shade.geometry.attributes.density.array.findLastIndex(d=>Math.abs(d-.59)<1e-6)+12
    const [x,,z]=shade.instanceMatrix.array.subarray(at)
    assert.ok(Math.hypot(x-bed[i][0],z-bed[i][1])<.001,city.name+' beds')
  }
})

test('tree crowns carry their leaves at every distance and still cast whole shadows',async()=>{
  const {geo}=await import('../src/art.js')
  const hooks=material=>{
    const shader={uniforms:{},vertexShader:'',fragmentShader:''}
    material.onBeforeCompile(shader)
    return shader.uniforms
  }
  const found=(root,shape)=>{
    const list=[]
    root.traverse(o=>{if(o.isInstancedMesh&&o.geometry===shape)list.push(o)})
    return list
  }
  const crowns=found(town,geo.crown),leafy=crowns.filter(o=>o.material.isMeshLambertMaterial)
  // Each island batches its own crowns, however many trees it grows.
  assert.ok(leafy.length>=3)
  for(const o of leafy)assert.ok(hooks(o.material).leafPage&&hooks(o.material).branchView)
  // Past the detail range Vesper draws a coarser shape with the same leaves.
  const coarse=[]
  town.traverse(o=>{if(o.isInstancedMesh&&!crowns.includes(o)&&leafy.some(near=>near.material===o.material))coarse.push(o)})
  assert.ok(coarse.length>0)
  for(const o of coarse)assert.equal(o.instanceMatrix.count,leafy.find(near=>near.material===o.material).instanceMatrix.count)
  const casters=crowns.filter(o=>!leafy.includes(o))
  assert.equal(casters.length,leafy.length)
  for(const o of casters)assert.ok(o.castShadow&&!hooks(o.material).branchView)
  // The shards that hang round a city's pads part with them. Vesper's
  // loose leaves are petals and flowers on the ground, and stay whole.
  const mains=cities.map(city=>town.getObjectByName(city.name))
  for(const [i,city] of cities.entries()){
    look(spot(city,0,0))
    const shards=found(mains[i],geo.leaf).filter(o=>o.material.isMeshLambertMaterial)
    assert.ok(shards.length>0,city.name)
    for(const o of shards)assert.ok(hooks(o.material).branchView&&!hooks(o.material).leafPage,city.name)
  }
  const abroad=new Set(mains.flatMap(main=>found(main,geo.leaf)))
  const petals=found(town,geo.leaf).filter(o=>!abroad.has(o)&&o.material.isMeshLambertMaterial)
  assert.ok(petals.length>0)
  for(const o of petals)assert.ok(!hooks(o.material).branchView)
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
    // They are dressed one a frame.
    for(let i=0;i<8;i++)look(k.p)
    const root=town.getObjectByName(k.name)
    assert.ok(drawn(root),k.name)
    look(beyond(k.p,k.city===cities[0]?-40:40))
    assert.ok(drawn(root),k.name+' from 40 m')
  }
})

test('the Night Post swallow and chimes are ready before the first letter',()=>{
  const names=()=>{const found=[];town.traverse(o=>{if(o.name.startsWith('Night Post'))found.push(o.name)});return found}
  s.visits.post=null
  look(v(0,0,10))
  assert.equal(names().length,0)
  const from=new T.BufferGeometry().id
  s.visits.post=postalRun(allAddresses.find(r=>!r.city&&r.trade==='bakery'))
  look(v(0,0,10))
  assert.equal(new T.BufferGeometry().id-from,1,'nothing is built when the run begins')
  assert.equal(names().filter(n=>n.endsWith('chime')).length,3)
  assert.equal(names().filter(n=>n.endsWith('boundary')).length,2)
  s.visits.post=null
  look(v(0,0,10))
  assert.equal(names().length,0)
})

test('every hand-written shader outdoors converts its colour for the screen',async()=>{
  const {magic}=await import('../src/magic.js')
  const sparkle=new T.Group();magic(sparkle)
  let found=0
  for(const root of [town,sparkle])root.traverse(({material:m})=>{
    if(!m?.isShaderMaterial||m.colorWrite===false)return
    found++
    // Light draws straight to the canvas, where nothing else would do it.
    assert.match(m.fragmentShader,/^\s*#include <colorspace_fragment>\s*$/m,m.fragmentShader.slice(0,240))
  })
  assert.ok(found>8,found+' shaders')
})
