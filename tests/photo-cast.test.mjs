import test,{after} from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import * as T from 'three'
import {createPlayer} from '../src/motion.js'
import {allAddresses} from '../src/places.js'
import {borrow,figures} from '../src/photo.js'
import {installVisits} from '../src/visits.js'
import {newJournal} from '../src/progress.js'

// Whoever is taken out of a photograph has to go with everything that the
// scene draws for them. The town stands still, so nothing would hide it later.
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
const [{magic},{createNyx},{moon},{interiors}]=await Promise.all(['magic','nyx','creatures','interiors'].map(name=>import('../src/'+name+'.js')))
pictures.deregister()

const drawn=root=>{const out=[];root.traverseVisible(o=>{if(o.isMesh||o.isPoints||o.isSprite)out.push(o)});return out}
test('Nyx and Luna leave a photograph with their shade, trails and stardust',()=>{
  const scene=new T.Scene(),outside=new T.Group();scene.add(outside)
  const camera=new T.PerspectiveCamera(56,1.6,.075,418),fx=magic(outside)
  const nyx=createNyx(scene),companion=moon(scene,nyx),s=createPlayer()
  fx.tail=nyx.tailTip;fx.eye=camera
  for(let i=1;i<31;i++){
    s.p.set(0,0,10-i*.24);s.vel.set(0,0,-7.2);s.sprint=1
    camera.position.set(0,2,s.p.z+5);camera.lookAt(0,1,s.p.z);camera.updateMatrixWorld()
    s.stride=nyx.animate(1/30,i/30,s);fx.update(i/30,1/30,s);companion(i/30,1/30,s,camera,null)
  }
  const loan=borrow(camera,()=>figures(scene,nyx.root),{enter(){},leave(){}}),before=drawn(scene)
  const names=()=>drawn(scene).map(o=>o.name),his=['Contact shade','Sparks','Ribbons'],hers=['Luna ribbon','Luna stardust','Luna aura']
  for(const name of [...his,...hers])assert.ok(names().includes(name),name)
  loan.take()
  loan.show(0,false);assert.ok(!loan.shows(0)&&loan.shows(1))
  for(const name of his)assert.ok(!names().includes(name),name)
  for(const name of hers)assert.ok(names().includes(name),name)
  // Only the koi and the lights in the air are left, which belong to the town.
  loan.show(1,false)
  for(const o of drawn(scene)){
    assert.ok(!his.includes(o.name))
    let top=o;while(top.parent!==scene)top=top.parent
    assert.equal(top,outside,o.name)
  }
  // What was not there before does not come in with them.
  loan.show(0,true);loan.show(1,true);assert.deepEqual(drawn(scene),before)
  loan.show(0,false);loan.giveBack();assert.deepEqual(drawn(scene),before)
})

test('indoors the shade under Nyx goes with him, on every new drawing of the room',()=>{
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(56,1.6,.075,418),rooms=interiors(scene,{})
  const s=createPlayer();installVisits(s);s.journal=newJournal()
  s.room=allAddresses[0]
  camera.position.set(0,2,4);camera.updateMatrixWorld()
  const under=()=>{rooms(1,0,s,camera);return drawn(scene).filter(({position:p})=>p.x===s.p.x&&p.y===.022&&p.z===s.p.z).length}
  s.p.set(.37,0,1.13)
  assert.equal(under(),1);s.absent=true;assert.equal(under(),0);s.absent=false;assert.equal(under(),1)
})
