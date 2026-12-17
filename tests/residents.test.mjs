import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {resident} from '../src/citizens.js'
import {v} from '../src/motion.js'

// Exercise real joint transforms and mesh intersections without WebGL.
// A no-op canvas replaces only the paint used to make fabric textures.
function character(t,kind,options){
  const paint=new Proxy({},{get:(target,key)=>target[key]||(()=>paint)})
  const original=Object.getOwnPropertyDescriptor(globalThis,'document')
  t.after(()=>{
    if(original)Object.defineProperty(globalThis,'document',original)
    else delete globalThis.document
  })
  globalThis.document={createElement:()=>({getContext:()=>paint})}
  return resident(new T.Group(),kind,0,0,0,1,options)
}

test('goggle lenses stay clear of the leather strap, forehead and lantern during conversation',t=>{
  const update=character(t,'otter',{variant:1,detail:true})
  const root=update(0,true)
  const head=root.getObjectByName('head')
  const lens=head.children.find(m=>m.material?.name==='Swimmer lenses')
  assert.ok(lens)
  const ray=new T.Raycaster(),origin=v(0,1.57,2.12)
  const viewer={portrait:true,p:v(0,0,2)}
  for(const time of [.01,.21,.55,1.32]){
    update(time,viewer,0,true)
    root.updateMatrixWorld()
    const visible=[]
    root.traverseVisible(o=>{if(o.isMesh)visible.push(o)})
    for(const side of [-1,1])for(const x of [-.04,0,.04])for(const y of [-.04,0,.04]){
      const aim=head.localToWorld(v(.161*side+x,.369+y,.276))
      ray.set(origin,aim.sub(origin).normalize())
      const first=ray.intersectObjects(visible,false)[0]
      assert.ok(first?.object===lens,'A lens was covered at '+[time,side,x,y])
    }
  }
})

test('staff ferrule stays grounded as the otter steps, then gives way to the parcel',t=>{
  const update=character(t,'otter',{variant:0,detail:false})
  const root=update(0,true)
  const staff=root.getObjectByName('shaft'),lamp=root.getObjectByName('lantern')
  const viewer={p:v(1,0,1)}
  for(let i=0;i<18;i++){
    update(i*.13,viewer,i*.221,i<7,Math.sin(i*.91))
    assert.ok(Math.abs(staff.localToWorld(v(0,-1,0)).y)<1e-6)
  }
  const gift=new T.Group()
  update(3,viewer,0,true,0,gift)
  assert.equal(lamp.visible,false)
  assert.ok(gift.parent===root.getObjectByName('body'))
})

test('a blink moves both lashes and the eye while leaving neighbouring faces alone',t=>{
  const a=character(t,'moth',{detail:false})
  const b=resident(new T.Group(),'moth',0,0,0,1,{detail:false})
  const awake=a(0,true),sleepy=b(.256,true)
  for(const s of [-1,1]){
    const eye=awake.getObjectByName('eye'+s),closed=sleepy.getObjectByName('eye'+s)
    assert.ok(eye.children.length>1)
    for(const [i,part] of eye.children.entries()){
      const other=closed.children[i]
      assert.equal(part.geometry,other.geometry)
      assert.equal(part.morphTargetInfluences[0],0)
      assert.ok(other.morphTargetInfluences[0]>.98)
    }
    const iris=eye.getObjectByName('cornea'+s),other=closed.getObjectByName('cornea'+s)
    assert.equal(iris.material.map.repeat.y,1)
    assert.ok(other.material.map.repeat.y<.02)
  }
})
