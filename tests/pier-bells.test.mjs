import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {belfryBell} from '../src/orrery.js'
import {carillon} from '../src/citizens.js'
import {chimes} from '../src/journey.js'

const tint=new T.Color()
function colours(g){
  const count={},c=g.attributes.color
  for(let i=0;i<c.count;i++){
    const hex=tint.fromBufferAttribute(c,i).getHex()
    count[hex]=(count[hex]??0)+1
  }
  return count
}
const reach=g=>g.attributes.position.array.reduce((sum,x)=>sum+Math.abs(x),0)

test('the belfry bell keeps its own casting while the pier borrows the pattern',()=>{
  const scene=new T.Scene()
  belfryBell({scene,updates:[]})
  const bell=scene.children[0],clapper=bell.children[0]
  assert.equal(bell.geometry.attributes.position.count,3*1908)
  assert.equal(clapper.geometry.attributes.position.count,3*352)
  // Every coordinate enters the sum, so no row of either profile can move.
  assert.ok(Math.abs(reach(bell.geometry)-5657.4507)<.001)
  assert.ok(Math.abs(reach(clapper.geometry)-740.8785)<.001)
  assert.deepEqual(colours(bell.geometry),{[0xffd788]:1836,[0xd08644]:1188,[0xb26742]:1482,
    [0x582951]:450,[0x225260]:192,[0x542e32]:192,[0x663c33]:192,[0x8e4838]:192})
  assert.deepEqual(colours(clapper.geometry),{[0xd08644]:432,[0xb26742]:192,[0xffd788]:192,[0x582951]:240})
})

test('each Tideglass bell is one casting that wears its note, hides its glow and keeps its swing',t=>{
  const paint=new Proxy({},{get:(o,k)=>o[k]??(()=>paint)})
  const original=Object.getOwnPropertyDescriptor(globalThis,'document')
  globalThis.document={createElement:()=>({getContext:()=>paint})}
  t.after(()=>{
    if(original)Object.defineProperty(globalThis,'document',original)
    else delete globalThis.document
  })
  const scene=new T.Scene(),frame=[]
  const update=carillon({scene,put:(...part)=>frame.push(part),glow(){}})
  const notes=[0x80eeff,0xffac5d,0xef91ff],ray=new T.Raycaster(),p=new T.Vector3()
  // The lamp and promenade checks place the posts from the same numbers.
  for(const s of [-1,1])assert.ok(frame.some(([type,,x,,z,r,h])=>type==='post'&&x===chimes.x+s*2.29&&z===chimes.z&&r<.15&&h===3.9))
  assert.equal(scene.children.length,3)
  scene.updateMatrixWorld()
  scene.children.forEach((joint,i)=>{
    assert.deepEqual(joint.position.toArray(),[chimes.x+(i-1)*1.34,chimes.y+3.72,chimes.z])
    assert.equal(joint.children.length,2)
    const [bell,light]=joint.children,pos=bell.geometry.attributes.position
    assert.ok(bell.isMesh&&!bell.castShadow&&light.isSprite)
    assert.ok(pos.count<=3*1900)
    assert.equal(light.material.color.getHex(),notes[i])
    // The band and the twelve studs, at four fifths of the enamel's colour.
    // Amber at the glow's own strength would match the gold beside it.
    const enamel=tint.set(i===1?0xff8128:notes[i]).multiplyScalar(.8).getHex()
    assert.equal(colours(bell.geometry)[enamel],3*(2*24+12*8))
    let lip=0,tip=0
    for(let j=0;j<pos.count;j++){
      p.fromBufferAttribute(pos,j)
      tip=Math.min(tip,p.y)
      if(Math.hypot(p.x,p.z)>.45)lip=Math.min(lip,p.y)
    }
    // The lip hangs where it always has. The clapper stays above Nyx's ears.
    assert.ok(Math.abs(lip+1.585)<1e-6)
    assert.ok(3.72+tip>1.85)
    // Seen from either side, the bronze stands in front of the glow's core.
    // Aim a little off the centre line, where two facets of the shell meet.
    for(const side of [-1,1]){
      ray.set(p.set(joint.position.x+.01,joint.position.y+light.position.y,joint.position.z+side*2),new T.Vector3(0,0,-side))
      const [hit]=ray.intersectObject(bell,false)
      assert.ok(hit&&side*(hit.point.z-joint.position.z)>light.position.z+.05)
    }
  })
  for(let beat=0;beat<3;beat++){
    const swing=[0,0,0]
    for(let k=0;k<200;k++){
      update(k*.01,null,{quest:{stage:'music',beat}})
      scene.children.forEach((joint,i)=>{swing[i]=Math.max(swing[i],Math.abs(joint.rotation.z))})
    }
    scene.children.forEach((joint,i)=>{
      assert.ok(Math.abs(swing[i]-(i===beat?.322:.04))<.002)
      assert.equal(joint.children[1].material.opacity,i===beat?1:.154)
    })
  }
})
