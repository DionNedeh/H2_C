import test,{after} from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import * as T from 'three'
import {createPlayer,v,obstacles,tau} from '../src/motion.js'
import {installVisits} from '../src/visits.js'
import {newJournal} from '../src/progress.js'
import {prepareDraws} from '../src/rendering.js'
import {lighting} from '../src/light.js'
import {localLights,groundLights} from '../src/lamplight.js'
import {elevation,shore,tide,lotusPool} from '../src/land.js'
import {cities,spot} from '../src/isles.js'
import {lanterns as pierLamps,parkTrees,moorings} from '../src/vesper.js'
import {doors,keepers,wildlife} from '../src/almanac.js'
import {ramblers} from '../src/places.js'
import {allAddresses} from '../src/places.js'
import {roomCast} from '../src/resident-framing.js'
import {postalRun} from '../src/post.js'
import {rgb} from '../src/art.js'
import {seats} from '../src/strays.js'

// One full outdoor world, built as in the game but without its pictures.
// Building it takes most of the time, and each test file runs in a process
// of its own. So every test that needs all of it is here, behind one build.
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
const {createGarden}=await import('../src/garden.js'),{pavingRelief}=await import('../src/grove.js')
const {lawns,lawn}=await import('../src/meadow.js')
const {portClearance}=await import('../src/ports.js')
pictures.deregister()

test('harbor plantings keep the same clearance across cells and newly built walls',()=>{
  const marks=[v(-8.01,0,7.99),v(16,0,-16)],solids=[]
  const free=portClearance(marks,solids)
  function compare(){
    for(const r of [-.55,.1,.37,1.62,2.18,6])for(let i=-70;i<70;i++){
      const x=i*.24,z=Math.sin(i*.39)*12
      const fits=!marks.some(p=>(p.x-x)**2+(p.z-z)**2<(r+1.43)**2)&&
        !solids.some(o=>(x-o.x)**2+(z-o.z)**2<(r+(o.facade?2.94:o.r)+.41)**2)
      assert.equal(free(x,z,r),fits)
    }
  }
  compare()
  solids.push({x:-.01,z:0,r:.1},{x:8,z:8,r:.5,facade:{}})
  compare()
  solids.push({x:-13,z:-2,r:5})
  compare()
  const empty=portClearance([v(0,0,0)],[])
  assert.equal(empty(1.43,0,0),true)
  assert.equal(empty(1.43-1e-12,0,0),false)
})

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

// The cities, and what the world shows of itself at each distance.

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
  // added anywhere along the way moves what follows. Whatever stands solid
  // in a city is counted and its places and girths are added up, which finds
  // a tree out of place without knowing a tree by its look. The pieces of
  // the clock gardens came later and take no part in the draw. The stray
  // cat's seat has a fixed place that no stream deals, so it is looked for
  // by that place and set aside. There is one to a city.
  const seat=o=>seats.some(c=>c.x===o.x&&c.z===o.z)
  const solid=cities.map(city=>{
    const near=obstacles.filter(o=>!o.ornament&&Math.hypot(o.x-city.x,o.z-city.z)<city.r),inside=near.filter(o=>!seat(o))
    assert.equal(near.length-inside.length,1,city.name+' seat')
    return [inside.length,+inside.reduce((sum,o)=>sum+o.x+o.z+o.r,0).toFixed(3)]
  })
  assert.deepEqual(solid,[[65,5953.557],[78,-10753.202]])
  const bed=[[109.407,11.839],[20.814,-157.141]],laid=[823,729]
  for(const [i,city] of cities.entries()){
    look(spot(city,0,0))
    const shade=street(town.getObjectByName(city.name)).children.find(m=>m.geometry?.attributes.density)
    // Whatever stands on a city's ground lays a pool of shade or of light
    // at its foot, and a house on the sea wall two where the ground is even.
    assert.equal(shade.count,laid[i],city.name+' pools')
    // The last bed has every earlier draw behind it, and a pool lies where
    // it was planted.
    const at=shade.instanceMatrix.array
    let found=false
    for(let k=12;k<at.length;k+=16)found||=Math.hypot(at[k]-bed[i][0],at[k+2]-bed[i][1])<.001
    assert.ok(found,city.name+' beds')
  }
})

test('the three islands keep the sprays and the rosette leaves they were dealt, sheet by sheet',()=>{
  // A shrub is dealt two flower sprays or three and a bough flowers or not,
  // each by chance. So a sheet holds as many cards as it does only while the
  // shared stream is drawn in the same order. A planting that takes from it
  // what a stream of its own should give deals a new hand to all that
  // follow, and a door left without its boxes is short of theirs.
  // The camera is shown a part of each batch at a time. What a batch holds
  // in all is the room it keeps.
  const sheets=new Map()
  for(const o of town.children)if(o.isInstancedMesh&&o.geometry.attributes.bend)sheets.set(o.material,o.instanceMatrix.count)
  assert.deepEqual([...sheets.values()],[2492,10526,2835,3948])
  // Vesper scatters its rosettes last and where there is room, from the
  // stream that every rosette before them drew on unless it brought its own.
  const leaves=town.children.filter(o=>o.isInstancedMesh&&o.material.customProgramCacheKey()==='leaves')
  assert.ok(leaves.length>0)
  for(const o of leaves)assert.equal(o.instanceMatrix.count,8010)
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
  // The shards that hang round a city's pads part with them. The stems in
  // its beds stay whole, as do Vesper's petals and flowers on the ground.
  for(const city of cities){
    look(spot(city,0,0))
    const main=town.getObjectByName(city.name)
    const shards=found(main,geo.shard).filter(o=>o.material.isMeshLambertMaterial)
    assert.ok(shards.length>0,city.name)
    for(const o of shards)assert.ok(hooks(o.material).branchView&&!hooks(o.material).leafPage,city.name)
    assert.ok(found(main,geo.leaf).some(o=>o.material.isMeshLambertMaterial),city.name)
  }
  const whole=found(town,geo.leaf).filter(o=>o.material.isMeshLambertMaterial)
  assert.ok(whole.length>cities.length)
  for(const o of whole)assert.ok(!hooks(o.material).branchView)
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

// Vesper's ground, read as it was built. None of these draws a frame.

const ground=opening.map(([o])=>o).find(o=>o.geometry.attributes.edge),land=ground.geometry.attributes
// The ground is a grid of even rows, read here as it was laid.
function rows(position){
  const x0=position.getX(0),z0=position.getZ(0),last=position.count-1
  let row=1
  while(position.getZ(row)===z0)row++
  const dx=(position.getX(last)-x0)/(row-1),dz=(position.getZ(last)-z0)/(position.count/row-1)
  return (x,z)=>Math.round((z-z0)/dz)*row+Math.round((x-x0)/dx)
}
const nearest=rows(land.position),lightAt=(x,z)=>land.lamp.getX(nearest(x,z))
// The cities add their own lamps to the same list, each with its colour.
const vesperLamps=town.userData.lanterns.filter(l=>l.color===undefined)
// A shader that holds Three's lights and nothing else.
const chunk=()=>({fragmentShader:'void main(){\n#include <lights_fragment_begin>\n}',uniforms:{}})

test('only the ground eases a gleam, and every other surface keeps its light',()=>{
  const plain=chunk(),again=chunk(),soft=chunk()
  localLights(plain)
  // Three hands the renderer to onBeforeCompile as a second argument.
  localLights(again,{})
  assert.equal(again.fragmentShader,plain.fragmentShader)
  assert.doesNotMatch(plain.fragmentShader,/glint/)
  groundLights(soft)
  const code=soft.fragmentShader
  groundLights(soft)
  assert.equal(soft.fragmentShader,code)
  assert.equal(soft.uniforms.localVolume,plain.uniforms.localVolume)
  assert.equal(soft.uniforms.sunDepth,plain.uniforms.sunDepth)
  // The knee follows the lanterns and the sun, outside every loop and test.
  const direct=code.slice(code.indexOf('#if ( NUM_DIR_LIGHTS'),code.indexOf('#if ( NUM_RECT_AREA_LIGHTS'))
  assert.match(direct,/RE_Direct\([\s\S]*#endif\s+float glint=reflectedLight\.directSpecular\.g;\s+if\(glint>[^\n]+\n\s*$/)
  // Without those two statements it is the same shader.
  const bare=code.split('\n').filter(line=>!line.includes('glint')).join('\n')
  assert.equal(bare.replace(/\s+/g,' '),plain.fragmentShader.replace(/\s+/g,' '))
})

test('a gleam keeps its hue as it is eased, and a faint one is left alone',()=>{
  const soft=chunk()
  groundLights(soft)
  const [,knee,factor,dull,polished]=soft.fragmentShader.match(
    /if\(glint>([.\d]+)\)reflectedLight\.directSpecular\*=mix\(([^;]+),1\.,smoothstep\(([.\d]+),([.\d]+),metalnessFactor\)\);/)
  const scale=new Function('glint','return '+factor)
  // One factor for all three channels, found from the green alone.
  const eased=green=>green>+knee?green*scale(green):green
  assert.ok(Math.abs(eased(+knee+1e-9)-knee)<1e-6)
  let last=0
  for(let green=.02;green<40;green*=1.07){
    const left=eased(green)
    assert.ok(left>last&&left<=green,'at '+green)
    last=left
  }
  // The grade reaches white a little above one. Green stays below that,
  // so a lantern keeps its amber and the low sun its rose.
  assert.ok(last<.92,last)
  // Half of a strong gleam is still left, and nearly all of an ordinary one.
  assert.ok(eased(2.5)>.75&&eased(.5)>.48)
  // The slate is eased in full and the inlay's metal not at all.
  const {vertexShader,fragmentShader}=T.ShaderLib.standard
  const shader={vertexShader,fragmentShader,uniforms:{}}
  ground.material.onBeforeCompile(shader)
  const [,foil]=shader.fragmentShader.match(/metalnessFactor=mix\(metalnessFactor,([.\d]+),foil\)/)
  assert.ok(ground.material.metalness<=+dull&&+foil>=+polished)
})

test('the ground shader finds every seam it is stitched into',()=>{
  const {vertexShader,fragmentShader}=T.ShaderLib.standard
  const shader={vertexShader,fragmentShader,uniforms:{}}
  ground.material.onBeforeCompile(shader)
  const {vertexShader:vs,fragmentShader:fs}=shader
  // Both stages must agree on what passes between them, or nothing links.
  const passed=code=>code.match(/^.*$/m)[0].match(/varying \w+ [\w,]+;/g).sort().join('')
  assert.equal(passed(vs.slice(vs.indexOf('attribute float edge'))),passed(fs.slice(fs.indexOf('uniform sampler2D loam'))))
  assert.match(vs,/verge=vec3\(edge,[^;]+;site=position\.xz;lampGlow=lamp;/)
  for(const name of ['loam','waterline','localVolume','sunDepth'])assert.ok(shader.uniforms[name],name)
  // Turf, shoreline and inlay are declared before the chunks that read them,
  // and the grass flattens the inlay's bevel along with the slate's joints.
  // The painted ground is divided out of the lawn and multiplied back in by
  // one value held above zero, in place of Three's own multiply. A sample
  // off a triangle's edge that read it at zero would otherwise be no number.
  const order=['float turf=','float matte=',/vec3 paint=max\(vColor,vec3\([.\d]+\)\);\s+dirt\*=lawn\/paint;/,'vec2 lean=','vec2 cuts=',
    'float foil=','diffuseColor.rgb*=paint;',
    /roughnessFactor=mix\(roughnessFactor,[.\d]+,wet\*turf\)/,'metalnessFactor*=1.-matte;','slope+=vec2(dFdx(relief)','slope*=1.-turf;',
    'normal=perturbNormalArb(','normal=normalize(normal+mat3(viewMatrix)*','totalEmissiveRadiance+=diffuseColor.rgb*','float glint=']
  // A number tuned by eye is free to change, so its seam is a pattern.
  let at=fs.indexOf('void main()')
  for(const part of order){
    const [before,...after]=fs.slice(at).split(part)
    assert.ok(before&&after.length,String(part))
    at+=before.length
  }
  assert.equal(fs.match(/normal=perturbNormalArb\(/g).length,1)
  // One more read of the shared field than the two the ground always made.
  assert.equal(fs.match(/texture2D\(loam,/g).length,3)
  assert.doesNotMatch(fs,/#include <(color_fragment|roughnessmap_fragment|normal_fragment_maps|lights_fragment_begin)>/)
})

test('a ground tells the paving what to do with its relief, under the inlay or over it',()=>{
  const relief=given=>{
    const shader={fragmentShader:'#include <normal_fragment_maps>'}
    pavingRelief(shader,given)
    // One statement to a line, without the comments.
    return shader.fragmentShader.split('\n').map(line=>line.trim()).filter(line=>line&&!line.startsWith('//'))
  }
  const plain=relief({}),inlay=plain.findIndex(line=>line.startsWith('slope*='))
  assert.ok(plain[inlay-1].startsWith('vec2 slope=')&&plain.at(-1).startsWith('normal=perturbNormalArb('))
  assert.deepEqual(relief({under:'slope*=.5;'}),plain.toSpliced(inlay,0,'slope*=.5;'))
  assert.deepEqual(relief({over:'slope*=.5;'}),plain.toSpliced(-1,0,'slope*=.5;'))
})

test('the lawn keeps its own colour where a road has greyed the ground',()=>{
  const {vertexShader,fragmentShader}=T.ShaderLib.standard
  const shader={vertexShader,fragmentShader,uniforms:{}}
  ground.material.onBeforeCompile(shader)
  const vs=shader.vertexShader,tone='vec3\\(([-.\\de]+),([-.\\de]+),([-.\\de]+)\\)'
  const drift=new Function('position','sin','cos','return '+vs.match(/float drift=([^;]+);/)[1])
  const sod=vs.match(new RegExp(`vec3 sod=mix\\(mix\\(${tone},${tone},drift\\),${tone},([.\\d]+)\\*smoothstep\\(([.\\d]+),([.\\d]+),-position\\.x\\)\\);`)).slice(1).map(Number)
  const lawn=vs.match(new RegExp(`lawn=color\\*sod/mix\\(${tone},sod,smoothstep\\(([-.\\d]+),([-.\\d]+),edge\\)\\);`)).slice(1).map(Number)
  const {position,color,edge}=land
  let odd=0,paved=0
  for(let i=0;i<position.count;i++){
    if(position.getY(i)<.1)continue
    // What the vertex shader works out, for each channel in turn.
    const at={x:position.getX(i),z:position.getZ(i)},n=drift(at,Math.sin,Math.cos)
    const rose=sod[9]*T.MathUtils.smoothstep(-at.x,sod[10],sod[11]),f=T.MathUtils.smoothstep(edge.getX(i),lawn[3],lawn[4])
    const kept=[0,1,2].map(k=>{
      const grass=T.MathUtils.lerp(T.MathUtils.lerp(sod[k],sod[3+k],n),sod[6+k],rose)
      return color.getComponent(i,k)/T.MathUtils.lerp(lawn[k],grass,f)
    })
    // The grass under every vertex is what the ground was painted from, so
    // all that is left is the one shade each vertex was given, on a road too.
    const even=Math.max(...kept)-Math.min(...kept)<1e-4&&kept[0]>.949&&kept[0]<1.071
    if(even&&f===0)paved++
    // The rest is in the shade of a wall, a planter, a loose stone or a
    // lantern's foot, which dims red and green alike and blue less.
    if(!even&&!(Math.abs(kept[0]-kept[1])<1e-4&&kept[2]>kept[0]))odd++
  }
  assert.equal(odd,0)
  assert.ok(paved>4000,paved)
})

test('every lantern on Vesper lights the ground at its foot',()=>{
  const {position,lamp}=land
  assert.ok(lamp.normalized&&lamp.itemSize===1&&lamp.count===position.count)
  assert.ok(vesperLamps.length>80,vesperLamps.length)
  for(const l of vesperLamps)assert.ok(lightAt(l.x,l.z)>.9,l.x+' '+l.z)
  // The tall pier lamps are not in that list, and cast a fainter pool.
  for(const [x,z] of pierLamps)assert.ok(lightAt(x,z)>.5,x+' '+z)
  const sites=[...vesperLamps.map(l=>[l.x,l.z,1.31]),...pierLamps.map(([x,z])=>[x,z,1.47])]
  let lit=0
  for(let i=0;i<lamp.count;i++){
    if(!lamp.getX(i))continue
    lit++
    // No light strays more than a lamp's reach from a lamp.
    const x=position.getX(i),z=position.getZ(i)
    assert.ok(sites.some(([u,w,s])=>Math.hypot(x-u,z-w)<2.6*s),x+' '+z)
  }
  assert.ok(lit>5000&&lit<lamp.count/6,lit)
  // The open hill above the lagoon and the lake bed stay dark.
  assert.equal(lightAt(46,-22),0)
  assert.equal(lightAt(-22,-27),0)
})

test('lamplight weakens down a wall as it does along the ground',()=>{
  const {position,lamp}=land
  const apart=(i,l)=>!vesperLamps.some(o=>o!==l&&Math.hypot(position.getX(i)-o.x,position.getZ(i)-o.z)<3.5)&&
    !pierLamps.some(([x,z])=>Math.hypot(position.getX(i)-x,position.getZ(i)-z)<3.9)
  let steep=0
  for(const l of vesperLamps){
    const foot=elevation(l.x,l.z)
    for(let a=0;a<6.28;a+=.3)for(const d of [.8,1.2,1.6,2]){
      const i=nearest(l.x+d*Math.sin(a),l.z+d*Math.cos(a))
      if(!apart(i,l))continue
      // The largest lantern reaches 3.41 m, measured from its foot.
      const reach=Math.hypot(position.getX(i)-l.x,position.getY(i)-foot,position.getZ(i)-l.z)/3.41
      assert.ok(lamp.getX(i)<=Math.max(0,1-reach*reach)**2+.004,l.x+' '+l.z)
      steep+=Math.abs(position.getY(i)-foot)>1.2
    }
  }
  assert.ok(steep>3,steep)
})

// The meadow and the lawns of the isles.

// Every patch of a sward shares its vertices. Five make a blade: two at the
// root, two halfway up and the tip.
const sward=parent=>parent.children.find(o=>o.isMesh&&o.geometry.attributes.bend&&o.geometry.index.count>9000).geometry
// The colours the meadow was sown in are copied as this file loads. A frame
// settles shade and lamplight on them, and any test here may draw the first.
const field=sward(town),sown=Float32Array.from(field.attributes.color.array)
const light=(a,i)=>a[i*3]+a[i*3+1]+a[i*3+2]
// The street detail of an isle, and the lawn that grows inside it.
const isle=city=>{
  const close=town.userData.streets[cities.indexOf(city)]
  return [close,close.children.find(o=>o.isGroup&&o.children.some(m=>m.geometry?.attributes.bend))]
}

// A blade stands where its two root vertices meet the turf.
const foot=(position,i)=>[(position.getX(i)+position.getX(i+1))/2,(position.getZ(i)+position.getZ(i+1))/2]
// The paving of an isle is a square grid. What it holds is read here between
// its vertices, as it is drawn.
function paving(city,name){
  const {[name]:held,position}=floors[cities.indexOf(city)].geometry.attributes
  const row=Math.sqrt(held.count),x0=position.getX(0),z0=position.getZ(0)
  const dx=position.getX(1)-x0,dz=position.getZ(row)-z0,at=(i,j)=>held.getX(j*row+i)
  return (x,z)=>{
    const u=(x-x0)/dx,w=(z-z0)/dz,i=Math.floor(u),j=Math.floor(w),f=u-i,g=w-j
    return (at(i,j)*(1-f)+at(i+1,j)*f)*(1-g)+(at(i,j+1)*(1-f)+at(i+1,j+1)*f)*g
  }
}
// The first meadow ends at this vertex, and the grass sown later begins.
const first=125900

test('the first meadow and the petals sown after it stay exactly where they were',()=>{
  const {position}=field.attributes,corners=field.index.array
  const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,a+' '+b)
  // One draw more or less in the first sowing moves its last tuft, the
  // tuft after it and every petal, which continue the same stream.
  const stands=(i,x,z)=>{
    const [u,w]=foot(position,i)
    near(u,x);near(w,z)
  }
  stands(0,4.391336,-4.941402)
  stands(first-5,6.393753,-13.21311)
  stands(first,-33.914637,-55.331882)
  let triangles=0
  for(let i=0;i<corners.length;i+=3)if(corners[i]<first)triangles++
  assert.equal(triangles,first*3/5)
  const petals=town.children.find(o=>o.isInstancedMesh&&o.count===315&&o.material.vertexColors)
  const m=new T.Matrix4()
  for(const [i,x,z,turn,size] of [[0,-1.034239,-9.11217,2.984125,.040646],[314,-3.66836,-9.694718,-.507309,.028029]]){
    petals.getMatrixAt(i,m)
    near(m.elements[12],x);near(m.elements[14],z)
    near(m.elements[0],size*Math.cos(turn));near(m.elements[2],-size*Math.sin(turn))
  }
})

test('the animated meadow builds finite petal transforms and visible grass patches',()=>{
  look(new T.Vector3(0,0,10))
  const petals=town.children.find(o=>o.isInstancedMesh&&o.count===315&&o.material.vertexColors)
  assert.ok(petals.instanceMatrix.array.every(Number.isFinite))
  // The leaves of the trees bend in the wind as well. A patch of the meadow
  // is told by the blades it shares with the rest.
  assert.ok(town.children.some(o=>o.visible&&o.geometry?.attributes.bend===field.attributes.bend&&o.geometry.drawRange.count>0))
})

test('grass reaches the banks, the hills and the strip above the tide',()=>{
  const {position}=field.attributes,parts={west:0,north:0,east:0,shore:0}
  for(let i=first;i<position.count;i+=5){
    const x=position.getX(i),z=position.getZ(i),coast=shore(x,z)
    // A blade stands within a hand of the tuft that was tested.
    assert.ok(coast<1&&(coast>.92||x<-33.8||x>47.8||z<-69.8||z>16.8),[x,z].join())
    // The dial inlaid at each berth stays clear, and so does every path.
    for(const [u,w] of moorings)assert.ok(Math.hypot(x-u,z-w)>2.7,[x,z].join())
    assert.ok(draw.roadAt(x,z)>0,[x,z].join())
    parts[x<-34?'west':z<-70?'north':x>48?'east':'shore']++
  }
  for(const [part,blades] of Object.entries(parts))assert.ok(blades>300,part+' '+blades)
})

test('blades take the shade under a wisteria and the glow of a lamp from the ground',()=>{
  look(new T.Vector3(0,0,10))
  const {position,color}=field.attributes
  let shaded=0
  for(const [x,z,size] of parkTrees){
    let before=0,after=0
    for(let i=4;i<position.count;i+=5){
      if(Math.hypot(position.getX(i)-x,position.getZ(i)-z)>1.2*size)continue
      before+=light(sown,i);after+=light(color.array,i)
    }
    if(!before)continue
    assert.ok(after<.7*before,'tree at '+[x,z])
    shaded++
  }
  assert.ok(shaded>5)
  let warmed=0,plain=0
  for(let i=4;i<position.count;i+=5){
    const x=position.getX(i),z=position.getZ(i)
    const near=town.userData.lanterns.reduce((d,p)=>Math.min(d,Math.hypot(p.x-x,p.z-z)),9)
    // The root warms too, but stays below the blade above it.
    if(near<.7&&color.array[i*3]>sown[i*3]+.08&&color.array[i*3-12]>sown[i*3-12]+.04
      &&color.array[i*3-12]<color.array[i*3])warmed++
    if(near>8&&light(color.array,i)===light(sown,i))plain++
  }
  assert.ok(warmed>400,'warmed '+warmed)
  assert.ok(plain>4000,'plain '+plain)
})

test('each isle lawn is a group of its own that sleeps before the streets around it',()=>{
  for(const city of cities){
    const center=spot(city,0,0),[close,lawn]=isle(city)
    look(center)
    const {position}=sward(lawn).attributes
    assert.ok(position.count>50000&&position.count<70000,city.name+' '+position.count)
    for(let i=0;i<position.count;i+=5){
      assert.ok(Math.hypot(position.getX(i)-city.x,position.getZ(i)-city.z)<33.5)
    }
    const drawn=()=>lawn.visible&&lawn.children.some(m=>m.visible&&m.geometry.drawRange.count>0)
    assert.ok(drawn())
    for(const m of lawn.children)assert.equal(m.renderOrder,0)
    look(center.clone().add(new T.Vector3(0,0,60)),Math.PI)
    assert.ok(close.parent&&close.visible&&!lawn.visible)
    look(center.clone().add(new T.Vector3(0,0,50)),Math.PI)
    assert.ok(drawn())
  }
})

test('the tufts of an isle lawn keep off the slate, the things that stand on it and the boles',()=>{
  for(const [k,city] of cities.entries()){
    const {position}=sward(isle(city)[1]).attributes,street=paving(city,'street')
    // An orchard tree is told from the other obstacles by the height that
    // src/ports.js gives it for its girth. A look that finds none says so.
    const tall=k?4.66:4.01
    const boles=obstacles.filter(o=>Math.hypot(o.x-city.x,o.z-city.z)<city.r&&Math.abs(o.h-.63-tall*o.r/.366)<1e-9)
    assert.equal(boles.length,14,city.name+': '+boles.length+' obstacles have the look src/ports.js gives a tree')
    for(let i=0;i<position.count;i+=5){
      // A blade stands within a hand of its tuft, and the paving is read
      // between vertices that lie farther apart than that.
      const [x,z]=foot(position,i),at=city.name+' '+x.toFixed(2)+', '+z.toFixed(2)
      assert.ok(street(x,z)>-.25,at)
      for(const o of obstacles)assert.ok(Math.hypot(x-o.x,z-o.z)>o.r-.34,at)
      for(const o of boles)assert.ok(Math.hypot(x-o.x,z-o.z)>.26,at)
    }
  }
})

test('the tufts of an isle lawn dim under its trees and warm in the lamplight of their ground',()=>{
  for(const city of cities){
    const {position,color}=sward(isle(city)[1]).attributes
    // Every root is sown in one colour. Only shade lowers it and only a
    // lamp raises it.
    const root=rgb(lawns[city.id-1].root),sown=root.r+root.g+root.b
    const lamp=paving(city,'lamp'),lanterns=town.userData.lanterns.filter(p=>Math.hypot(p.x-city.x,p.z-city.z)<city.r+4)
    let dim=0,lit=0,rim=0
    for(let i=0;i<position.count;i+=5){
      const now=light(color.array,i)
      if(now<.8*sown)dim++
      if(now>1.2*sown)lit++
      // The pool drawn at a lamp's foot ends 1.4 m out. The light the ground
      // keeps reaches farther, and so does the warmth of the blades.
      const [x,z]=foot(position,i)
      if(now>1.1*sown&&lamp(x,z)>.1&&lanterns.every(p=>Math.hypot(p.x-x,p.z-z)>1.45))rim++
    }
    assert.ok(dim>800,city.name+' dim '+dim)
    assert.ok(lit>100,city.name+' lit '+lit)
    assert.ok(rim>100,city.name+' rim '+rim)
  }
})

test('an isle lawn sinks its far blades and leaves out the patches beyond their reach',()=>{
  const compiled=material=>{
    const shader={uniforms:{},vertexShader:'#include <begin_vertex>'}
    material.onBeforeCompile(shader)
    return shader
  }
  const p=new T.Vector3(),view=new T.Frustum(),clip=new T.Matrix4()
  for(const city of cities){
    const lawn=isle(city)[1],{attributes:{position},index}=sward(lawn)
    const blades=lawn.children[0].material,{uniforms,vertexShader}=compiled(blades)
    const sunk=vertexShader.match(/transformed\.y-=([.\d]+)\*smoothstep\(([.\d]+)\*reach,reach,distance\(transformed,cameraPosition\)\);/)
    assert.ok(sunk,vertexShader)
    // At its reach a blade is wholly under its turf.
    let tallest=0
    for(let i=0;i<position.count;i+=5)tallest=Math.max(tallest,position.getY(i+4)-position.getY(i))
    assert.ok(tallest>.2&&tallest<+sunk[1]&&+sunk[2]<1,city.name+' '+tallest)
    const drawn=()=>{
      const shown=new Uint8Array(index.count/3)
      let far=0,count=0,gone=Infinity
      for(const m of lawn.children){
        if(!m.visible)continue
        const {start,count:n}=m.geometry.drawRange
        for(let i=start;i<start+n;i+=3,count++){
          shown[i/3]=1
          far=Math.max(far,eye.position.distanceTo(p.fromBufferAttribute(position,index.getX(i))))
        }
      }
      // The nearest blade in view that is not drawn.
      view.setFromProjectionMatrix(clip.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse))
      for(let i=0;i<index.count;i+=3){
        if(shown[i/3]||!view.containsPoint(p.fromBufferAttribute(position,index.getX(i))))continue
        gone=Math.min(gone,eye.position.distanceTo(p))
      }
      return {far,count,gone}
    }
    // From the rim, looking across the isle. A patch is seven metres wide
    // and stays while any of it is within reach, so that no blade in view
    // goes before it has sunk.
    const rim=spot(city,0,0).add(new T.Vector3(0,0,31))
    look(rim,Math.PI)
    const high=drawn()
    assert.equal(uniforms.reach.value,44)
    assert.ok(high.count>3000&&high.count<index.count/3&&high.far<54,city.name+' '+high.count+' '+high.far)
    assert.ok(high.gone>44&&high.gone<54,city.name+' '+high.gone)
    town.userData.reduced=true
    look(rim,Math.PI)
    const low=drawn()
    town.userData.reduced=false
    assert.equal(uniforms.reach.value,28)
    assert.ok(low.count>1500&&low.count<high.count&&low.far<38,city.name+' '+low.count+' '+low.far)
    assert.ok(low.gone>28&&low.gone<38,city.name+' '+low.gone)
    look(rim,Math.PI)
  }
  // The meadow has no reach, and a program of its own to stay that way.
  const meadow=town.children.find(o=>o.isMesh&&o.geometry.attributes.bend&&o.geometry.index.count>9000).material
  const lawnBlades=isle(cities[0])[1].children[0].material
  assert.notEqual(meadow.customProgramCacheKey(),lawnBlades.customProgramCacheKey())
  assert.doesNotMatch(compiled(meadow).vertexShader,/reach/)
})

test('a tuft sown in a root or a bole is left out and every other tuft keeps its hand',()=>{
  const city=cities[0],roots=[]
  for(let k=0;k<16;k++){
    const a=k*tau/16,c=Math.cos(a),s=Math.sin(a)
    roots.push([city.x+6*c,city.z+6*s,city.x+7.2*c,city.z+7.2*s])
  }
  const grown=roots=>{
    const close=new T.Group()
    lawn({city,close,street:()=>9,free:()=>true,lamps:{pools:[]},roots})
    return close.children[0].children[0].geometry.attributes.position.array
  }
  const plain=grown([]),kept=grown(roots)
  const along=(x,z,[ax,az,bx,bz])=>{
    const ux=bx-ax,uz=bz-az,f=Math.min(1,Math.max(0,((x-ax)*ux+(z-az)*uz)/(ux*ux+uz*uz)))
    return Math.hypot(x-ax-f*ux,z-az-f*uz)
  }
  let at=0,out=0
  for(let i=0;i<plain.length;i+=15){
    let same=true
    for(let k=0;k<15;k++)same&&=plain[i+k]===kept[at+k]
    if(same){at+=15;continue}
    // A blade left out grew from a tuft in a root, within a hand of it.
    const x=(plain[i]+plain[i+3])/2,z=(plain[i+2]+plain[i+5])/2
    assert.ok(roots.some(root=>along(x,z,root)<.66),[x,z].join())
    out++
  }
  assert.equal(at,kept.length)
  assert.ok(out>40,'left out '+out)
  for(let i=0;i<kept.length;i+=15){
    const x=(kept[i]+kept[i+3])/2,z=(kept[i+2]+kept[i+5])/2
    for(const [ax,az] of roots)assert.ok(Math.hypot(x-ax,z-az)>.26,[x,z].join())
  }
})

// The ponds, the plume and the lake.

const find=match=>{let found;town.traverse(o=>{if(!found&&match(o))found=o});return found}
// Every ring of foam with its place, its two radii and the tilt of its plane.
function foam(){
  const batch=find(o=>o.isInstancedMesh&&o.material.uniforms?.eddy)
  const m=new T.Matrix4(),q=new T.Quaternion()
  return Array.from({length:batch.count},(_,i)=>{
    const p=new T.Vector3(),size=new T.Vector3()
    batch.getMatrixAt(i,m);m.decompose(p,q,size)
    return {p,size,level:new T.Vector3(0,0,1).applyQuaternion(q).y}
  })
}

test('foam laps every rim stone of both ponds between the water and the lowest lily pad',()=>{
  const rings=foam()
  for(const [x,water,z,r] of [[-4.5,tide,2,3.37],[lotusPool.x,lotusPool.y,lotusPool.z,3.81]]){
    const rim=rings.filter(o=>Math.abs(Math.hypot(o.p.x-x,o.p.z-z)-r)<.01)
    assert.equal(rim.length,43)
    for(const {p,size,level} of rim){
      // A pad dips to 6 mm above the water at the bottom of its bob.
      assert.ok(p.y>water+.002&&p.y<water+.006)
      assert.ok(level>.999999)
      // No wider than the largest stone, with room to clear the smallest.
      assert.ok(size.x>.17&&size.x<.46&&size.y>.28&&size.y<.46)
    }
  }
})

test('the lake keeps the still garden pond out of its bank shade',()=>{
  const code=find(o=>o.material?.uniforms?.ports).material.fragmentShader
  const [,x,z]=code.match(/vec2 pond=p-vec2\((-?[\d.]+),(-?[\d.]+)\);/).map(Number)
  const reach=Math.sqrt(+code.match(/dot\(pond,pond\)>([\d.]+)/)[1])
  // The disc is centred on the pond's ring of rim stones and clears them.
  const rim=foam().filter(o=>Math.abs(o.p.y-tide)<.01&&Math.hypot(o.p.x-x,o.p.z-z)<reach)
  assert.equal(rim.length,43)
  const span=rim.map(o=>Math.hypot(o.p.x-x,o.p.z-z)),r=Math.max(...span)
  assert.ok(r-Math.min(...span)<.01&&reach>r+1)
  // Beyond the pond's own bank the disc holds dry ground only, so the lake
  // and the sea keep their shade.
  for(let d=r+.25;d<=reach;d+=.25)for(let i=0;i<72;i++){
    const a=i*Math.PI/36
    assert.ok(elevation(x+d*Math.sin(a),z+d*Math.cos(a))>tide)
  }
})

test('the tide plume, its ring of foam and its light in the pool share one foot',()=>{
  const plume=find(o=>o.material?.vertexShader?.includes('p.x-=11.*pow(1.-h,2.)'))
  const water=find(o=>o.material?.uniforms?.ports)
  const lean=plume.material.vertexShader
  assert.ok(lean.includes('p.z+=3.*pow(1.-h,2.)'))
  const x=plume.position.x-11,z=plume.position.z+3
  assert.deepEqual([x,z],[lotusPool.x-1,lotusPool.z])
  assert.ok(water.material.fragmentShader.includes(`vec2 foot=p-vec2(${x.toFixed(1)},${z.toFixed(1)});`))
  const ring=foam().filter(o=>Math.hypot(o.p.x-x,o.p.z-z)<.01)
  assert.equal(ring.length,1)
  assert.ok(ring[0].p.y>lotusPool.y+.002&&ring[0].p.y<lotusPool.y+.006)
  // The open end of the column sinks below the surface and stays off the bed.
  const sink=+lean.match(/p\.y-=([\d.]+)\*pow\(1\.-h,60\.\)/)[1]
  const end=plume.position.y-plume.geometry.parameters.height/2-sink
  assert.ok(end<lotusPool.y-.02&&end>elevation(x,z)+.1)
})

test('the lake hangs its threads of light on spaced lanterns that stand by the water',()=>{
  // The lake looks for its lanterns when the first frame is drawn, here if
  // not before.
  look(v(0,0,10))
  const {glints,lakeside}=find(o=>o.material?.uniforms?.glints).material.uniforms
  const lamps=glints.value.filter(g=>g.w>0),{x,y,z}=lakeside.value
  assert.ok(lamps.length>0&&lamps.length<=8)
  // The shader stops at the first empty place.
  assert.deepEqual(glints.value.slice(0,lamps.length),lamps)
  const wet=(x,z)=>elevation(x,z)<tide
  for(const [i,g] of lamps.entries()){
    const lantern=town.userData.lanterns.find(l=>l.x===g.x&&l.z===g.z)
    assert.ok(lantern&&Math.abs(lantern.y-tide-g.y)<1e-9&&g.y>0)
    let near=false
    for(let a=0;a<16;a++)for(let d=.5;d<6;d+=.5)
      near||=wet(g.x+d*Math.sin(a*Math.PI/8),g.z+d*Math.cos(a*Math.PI/8))
    assert.ok(near)
    for(const o of lamps.slice(0,i))assert.ok(Math.hypot(o.x-g.x,o.z-g.z)>4)
    // The shader only looks for a thread inside this circle.
    assert.ok(Math.hypot(g.x-x,g.z-y)+15<Math.sqrt(z))
  }
})
