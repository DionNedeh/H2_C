import test,{after} from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import * as T from 'three'
import {createPlayer} from '../src/motion.js'
import {newJournal} from '../src/progress.js'
import {globe,seaLevel} from '../src/world.js'

// The horizon and the air, built as in the game but without their pictures.
const pictures=registerHooks({load(url,context,next){
  return url.endsWith('.png')?{format:'module',source:'export default ""',shortCircuit:true}:next(url,context)
}})
const old=Object.getOwnPropertyDescriptor(globalThis,'document')
const brush=new Proxy({},{get:(o,k)=>o[k]??(()=>brush)})
globalThis.document={createElement:()=>({getContext:()=>brush})}
const load=T.TextureLoader.prototype.load
T.TextureLoader.prototype.load=()=>new T.Texture()
after(()=>{
  T.TextureLoader.prototype.load=load
  if(old)Object.defineProperty(globalThis,'document',old)
  else delete globalThis.document
})
const {outerLands}=await import('../src/outerlands.js')
const {archipelago}=await import('../src/archipelago.js')
const {skyAndWater}=await import('../src/sky.js')
const {magic}=await import('../src/magic.js')
pictures.deregister()

test('the foothills fold and catch the sun, far below both ranges and short of the bloom',()=>{
  const scene=new T.Scene()
  outerLands(scene)
  const {geometry:g}=scene.children.find(o=>o.isMesh&&o.renderOrder===12)
  const p=g.attributes.position,c=g.attributes.color
  assert.equal(g.index.count/3,65312)
  // Columns of fourteen, from the giant inwards to the foothills.
  let first=0
  const [giant,middle,hills]=[1024,880,608].map(columns=>{
    const skyline=[]
    let brightest=0
    for(let n=0;n<columns;n++){
      let top=-Infinity
      for(let k=0;k<14;k++){
        const i=first+n*14+k
        top=Math.max(top,p.getY(i)-seaLevel(p.getX(i),p.getZ(i)))
        brightest=Math.max(brightest,.2126*c.getX(i)+.7152*c.getY(i)+.0722*c.getZ(i))
        assert.ok(Math.max(c.getX(i),c.getY(i),c.getZ(i))<1)
      }
      skyline.push(top)
    }
    first+=columns*14
    let travel=0
    skyline.forEach((top,n)=>travel+=Math.abs(top-(skyline[n-1]??0)))
    return {crest:Math.max(...skyline),travel,brightest}
  })
  assert.equal(p.count,first)
  // The two ranges behind keep their stature.
  assert.ok(giant.crest>60&&giant.crest<70,'giant '+giant.crest)
  assert.ok(middle.crest>27&&middle.crest<32,'middle range '+middle.crest)
  // Still a foothill in front of them, with knolls and saddles along a
  // skyline that never runs level for long.
  assert.ok(hills.crest>8&&hills.crest<11,'crest '+hills.crest)
  assert.ok(hills.travel>38,hills.travel+' m along the skyline')
  // The ridge shader can lift a facet by about a third; bloom starts at .8.
  assert.ok(hills.brightest*1.36<.8,'brightest '+hills.brightest)
})

test('every far city lights four near doors and six tower tips, each smaller and dimmer than a beacon',()=>{
  const scene=new T.Scene()
  const cities=archipelago(scene,[],null)
  let batch
  scene.traverse(o=>{if(o.name==='Vesper • waterfront lights')batch=o})
  const p=batch.geometry.attributes.position,c=batch.geometry.attributes.color,size=batch.geometry.attributes.offset
  const lights=cities.map(()=>[])
  for(let i=0;i<p.count;i+=4){
    let home=0,nearest=Infinity
    cities.forEach((city,j)=>{
      const d=Math.hypot(p.getX(i)-city.x,p.getZ(i)-city.z)-city.r
      if(d<nearest){nearest=d;home=j}
    })
    lights[home].push(i)
  }
  assert.equal(cities.filter(city=>city.far).length,14)
  cities.forEach((city,j)=>{
    if(!city.far)return
    assert.equal(lights[j].length,10)
    let doors=0
    for(const i of lights[j]){
      // A beacon burns at 1.32 across 5.6 m.
      assert.ok(Math.max(c.getX(i),c.getY(i),c.getZ(i))<1.1&&size.getZ(i)<3)
      const d=Math.hypot(p.getX(i)-city.x,p.getZ(i)-city.z)
      if(d>city.r*.79){
        // A door lamp stands proud of a wall that faces the garden.
        assert.ok(Math.hypot(p.getX(i)-globe.x,p.getZ(i)-globe.z)<Math.hypot(city.x-globe.x,city.z-globe.z))
        assert.ok(p.getY(i)>city.y+1.5&&p.getY(i)<city.y+2.6)
        doors++
      // A tower tip is high enough to clear the sea walls of the two cities.
      }else assert.ok(d<city.r*.54&&p.getY(i)>city.y+6.6)
    }
    assert.equal(doors,4)
  })
  // Both silk packets stay single hulls.
  const hulls=[]
  scene.traverse(o=>{if(o.name==='Silk packet')hulls.push(o.geometry.index.count/3)})
  assert.deepEqual(hulls,[576,576])
})

test('the drifting motes travel with Nyx and rise to the terraces of both cities',()=>{
  const scene=new T.Group(),fx=magic(scene),s=createPlayer()
  s.journal=newJournal()
  const air=scene.children.find(o=>o.isPoints&&o.geometry.attributes.position.count===1350)
  const {fox,lift}=air.material.uniforms
  // The shader repeats the field around her, so its fixed bounds no longer say where it is.
  assert.equal(air.frustumCulled,false)
  const box=new T.Box3().setFromBufferAttribute(air.geometry.attributes.position)
  const span=box.getSize(new T.Vector3())
  assert.ok(box.min.y>=-1&&box.max.y<=14)
  // One repeat is exactly the scattered field: no seam of empty air, no doubled strip.
  const [,wide,deep]=air.material.vertexShader.replace(/\s/g,'').match(/mod\(position\.xz-fox\+[^;]*?,vec2\(([\d.]+),([\d.]+)\)\)/).map(Number)
  assert.ok(span.x<=wide&&span.x>wide-1&&span.z<=deep&&span.z>deep-1,[span.x,wide,span.z,deep].join(' '))
  const at=(x,z)=>{
    s.p.set(x,0,z)
    fx.update(1,1/60,s)
    assert.deepEqual(fox.value.toArray(),[x,z])
    return lift.value
  }
  assert.equal(at(0,10),0)
  assert.equal(at(-36,-10),0)
  assert.ok(Math.abs(at(106,-12)-3.2)<1e-6)
  assert.ok(Math.abs(at(5,-135)-3.2)<1e-6)
  // Over the water the field climbs steadily, never in a step.
  let before=0
  for(let x=50;x<=90;x+=.5){
    const now=at(x,-8)
    assert.ok(now>=before&&now-before<.15)
    before=now
  }
})

test('the story constellations stand clear of the height where chart lines fade into the cloud tops',()=>{
  const scene=new T.Scene()
  skyAndWater(scene)
  const drawings=[]
  scene.traverse(o=>{if(o.isLineSegments)drawings.push(o)})
  assert.equal(drawings.length,3)
  // One program serves all three drawings.
  const programs=drawings.map(o=>{
    const shader={vertexShader:'#include <project_vertex>',fragmentShader:'#include <color_fragment>'}
    o.material.onBeforeCompile(shader)
    return (shader.vertexShader+shader.fragmentShader).replace(/\s/g,'')
  })
  assert.equal(new Set(programs).size,1)
  const [,low,high]=programs[0].match(/lift=smoothstep\(([\d.]+),([\d.]+),normalize\(position\)\.y\)/).map(Number)
  assert.ok(programs[0].includes('diffuseColor.a*=lift'))
  const ray=new T.Vector3()
  let faded=0
  for(const o of drawings){
    const p=o.geometry.attributes.position,story=o.material.opacity>.5
    for(let i=0;i<p.count;i++){
      const y=ray.fromBufferAttribute(p,i).normalize().y
      if(story)assert.ok(y>high)
      else if(y<low)faded++
    }
  }
  // The background chart does reach down into the banks.
  assert.ok(faded>8,faded+' chart ends below the fade')
  // Cloud banks top out near twelve degrees.
  assert.ok(low>=Math.sin(11.5*Math.PI/180))
})
