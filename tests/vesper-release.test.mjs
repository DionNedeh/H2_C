import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {chase,vigil,floats} from '../src/almanac.js'
import {chimes,nursery,pip,conductor} from '../src/journey.js'
import {roadPaths,elevation} from '../src/land.js'
import {shops} from '../src/places.js'
import {towers,stalls,lanterns,pathLights,parkTrees,moorings,freeForLamp} from '../src/vesper.js'
import {keepsakes} from '../src/keepsakes.js'

test('Vesper leaves clear promenades, market awnings and bell approaches',()=>{
  function clear(x,z,r){
    for(const {route,width} of roadPaths)for(const p of route)
      assert.ok(Math.hypot(p.x-x,p.z-z)>width+r,'Road crowded at '+[x,z])
  }
  for(const [x,,z,r] of towers)clear(x,z,r+.29)
  for(const [x,z,r] of parkTrees)clear(x,z,r*.53)
  for(const [x,z,a,r] of moorings)for(const s of [-1,1])
    clear(x+s*r*Math.cos(a),z+s*r*Math.sin(a),.29)
  for(const [x,z] of [...lanterns,...pathLights]){
    clear(x,z,.19)
    for(const p of [nursery,conductor,pip])assert.ok(Math.hypot(p.x-x,p.z-z)>.96)
    for(const s of [-1,1])assert.ok(Math.hypot(chimes.x+s*2.29-x,chimes.z-z)>.8)
  }
  assert.equal(freeForLamp(-21.48,-46.47),false)
  for(const [x,,z] of stalls)for(const shop of shops){
    const s=Math.sin(shop.angle),c=Math.cos(shop.angle)
    // Project the canopy onto the shop axes and include the shop sign.
    const u=(x-shop.x)*c-(z-shop.z)*s,w=(x-shop.x)*s+(z-shop.z)*c
    const halfWidth=1.42*Math.abs(c)+1.15*Math.abs(s)
    const halfDepth=1.42*Math.abs(s)+1.15*Math.abs(c)
    assert.ok(Math.max(Math.abs(u)-halfWidth-2.12,-w-halfDepth-1.8,w-halfDepth-2.42)>.2,
      shop.name+' overlaps the stall at '+[x,z])
  }
})

test('the Lantern Road, nursery and Minute Chase markers clear slopes and furniture',t=>{
  // Only the texture canvas is a stand-in. Sample actual mesh transforms.
  const canvas=new Proxy({},{get:(o,k)=>o[k]??(()=>canvas)})
  const original=Object.getOwnPropertyDescriptor(globalThis,'document')
  t.after(()=>{
    if(original)Object.defineProperty(globalThis,'document',original)
    else delete globalThis.document
  })
  globalThis.document={createElement:()=>({getContext:()=>canvas})}
  const scene=new T.Scene(),updates=[]
  keepsakes({scene,updates,solid(){},foliage:{bush(){}}})
  const arch=scene.getObjectByName('Minute chase · arch')
  const pool=scene.getObjectByName('Lantern road · ripples')
  const p=new T.Vector3(),m=new T.Matrix4()
  function checkGround(kind,index){
    assert.ok(p.y>elevation(p.x,p.z),'Buried '+kind+' marker at '+index)
  }
  for(const [kind,path] of [['vigil',vigil],['nursery',floats],['race',chase]]){
    path.forEach((target,index)=>{
      for(const t of [0,.59,1.8]){
        updates[1](t,null,{voyage:{run:{kind,path,index}}})
        scene.updateMatrixWorld()
        if(kind==='race'){
          for(const group of arch.children)for(let j=0;j<group.count;j++){
            group.getMatrixAt(j,m)
            for(const s of [-1,1]){
              p.set(0,s,0).applyMatrix4(m).applyMatrix4(group.matrixWorld)
              checkGround(kind,index)
            }
          }
          continue
        }
        const rim=pool.children[0],a=rim.geometry.attributes.position
        for(let j=0;j<a.count;j+=3){
          p.fromBufferAttribute(a,j).applyMatrix4(rim.matrixWorld)
          checkGround(kind,index)
          if(kind==='nursery')assert.ok(Math.hypot(p.x-target.x,p.z-target.z)<1)
          else if(index===path.length-1){
            assert.ok(Math.hypot(p.x-7.6,p.z+1.2)>1.12,'Under the table')
            assert.ok(Math.abs(p.x-7.6)<1.1,'Under the couch')
          }
        }
      }
    })
  }
})
