import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createNyx} from '../src/nyx.js'
import {createPlayer,v} from '../src/motion.js'

test('the cut star clears its enamel seat and swinging pendant through turns and glides',t=>{
  const paint=new Proxy({},{get:(o,k)=>o[k]??(()=>paint)})
  const original=Object.getOwnPropertyDescriptor(globalThis,'document')
  t.after(()=>{
    if(original)Object.defineProperty(globalThis,'document',original)
    else delete globalThis.document
  })
  globalThis.document={createElement:()=>({getContext:()=>paint})}
  const scene=new T.Scene(),nyx=createNyx(scene),s=createPlayer()
  const torso=nyx.root.getObjectByName('Nyx pelvis').children.filter(o=>o.isSkinnedMesh)
  const amber=torso.find(o=>o.material.emissive.getHex())
  const setting=torso.find(o=>o.material.metalness>0)
  const coat=torso.find(o=>o.material.map)
  const pendant=nyx.root.getObjectByName('Nyx pendant')
  const local=new T.Matrix4(),ray=new T.Raycaster(),p=v()
  s.voyage={stage:10}
  nyx.animate(.016,0,s)
  assert.ok(!pendant.visible)
  s.voyage.stage=12
  for(let i=0;i<90;i++){
    s.yaw+=.15*Math.sin(i*.07)
    s.sprint=1;s.p.z+=.19
    s.ground=i<46
    s.luna.gliding=i>52
    nyx.animate(1/60,i/60,s)
    scene.updateMatrixWorld()
    assert.ok(pendant.visible)
    // Compare the whole link and the lowermost facet in the moving
    // chest frame, after applying the coat's actual skin weights.
    local.copy(nyx.chest.matrixWorld).invert()
    let low=Infinity,high=-Infinity
    for(let j=0;j<amber.geometry.attributes.position.count;j++){
      amber.getVertexPosition(j,p).applyMatrix4(amber.matrixWorld).applyMatrix4(local)
      low=Math.min(low,p.y)
    }
    for(const piece of pendant.children){
      const a=piece.geometry.attributes.position
      for(let j=0;j<a.count;j++){
        p.fromBufferAttribute(a,j).applyMatrix4(piece.matrixWorld).applyMatrix4(local)
        high=Math.max(high,p.y)
      }
    }
    assert.ok(high<low)
    if(i%10)continue
    ray.ray.origin.set(.003,.26,-.4).applyMatrix4(nyx.chest.matrixWorld)
    ray.ray.direction.set(0,0,1).transformDirection(nyx.chest.matrixWorld)
    const [face,rim,fabric]=[amber,setting,coat].map(mesh=>{
      mesh.computeBoundingSphere()
      return ray.intersectObject(mesh,false)[0]?.distance
    })
    assert.ok(face<rim&&rim<fabric)
  }
})
