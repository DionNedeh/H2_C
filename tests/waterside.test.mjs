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
