import test,{after} from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import * as T from 'three'
import {createPlayer} from '../src/motion.js'
import {installVisits} from '../src/visits.js'
import {newJournal} from '../src/progress.js'
import {prepareDraws} from '../src/rendering.js'
import {lighting} from '../src/light.js'
import {elevation,tide,lotusPool} from '../src/land.js'

// The outdoor world as the game builds it, without its pictures.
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
  draw(1/60,eye,s,lights.prepareSun(s.p,false,!town.userData.reduced,eye))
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
