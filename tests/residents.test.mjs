import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {resident,orderParcel} from '../src/citizens.js'
import {faceVisitor,framePortrait,roomCast} from '../src/resident-framing.js'
import {keepers} from '../src/almanac.js'
import {trades} from '../src/places.js'
import {elevation} from '../src/land.js'
import {v} from '../src/motion.js'

// Exercise real joint transforms and mesh intersections without WebGL.
// A no-op canvas replaces only the paint used to make fabric textures.
function paintOnly(t){
  const paint=new Proxy({},{get:(target,key)=>target[key]||(()=>paint)})
  const original=Object.getOwnPropertyDescriptor(globalThis,'document')
  t.after(()=>{
    if(original)Object.defineProperty(globalThis,'document',original)
    else delete globalThis.document
  })
  globalThis.document={createElement:()=>({getContext:()=>paint})}
}
function character(t,kind,options){
  paintOnly(t)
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

test('standing residents turn with both paws and the lantern staff planted on sloped quays',t=>{
  paintOnly(t)
  const point=v()
  for(const {kind,p,name} of keepers){
    if(kind==='moth')continue // Hovering residents do not plant a foot.
    const update=resident(new T.Group(),kind,...p.toArray(),1.03,{detail:false})
    for(let i=0;i<12;i++){
      const root=update(i*.13,{p,quest:{}},i*.59,i%4<2)
      root.updateMatrixWorld()
      for(const side of [-1,1]){
        const sole=root.getObjectByName('shoe'+side)
        let low=Infinity
        sole.traverse(m=>{
          if(!m.isMesh)return
          const a=m.geometry.attributes.position
          for(let j=0;j<a.count;j++){
            point.fromBufferAttribute(a,j).applyMatrix4(m.matrixWorld)
            low=Math.min(low,point.y-elevation(point.x,point.z))
          }
        })
        assert.ok(Math.abs(low)<.005,name+' has a lifted or sunken foot')
      }
      const staff=root.getObjectByName('shaft')
      if(staff){
        staff.localToWorld(point.set(0,-1,0))
        assert.ok(Math.abs(point.y-elevation(point.x,point.z))<.005,name+' has a floating staff')
      }
    }
  }
})

test('portrait angles clear the workbench and frame both rabbit ears, in shops and the inn',t=>{
  paintOnly(t)
  const camera=new T.PerspectiveCamera(51,1.6,.075,20),point=v()
  for(const [trade,{kind}] of Object.entries(trades))for(const role of ['guest','host']){
    const guest=role==='guest',species=guest?roomCast.guests[trade]:kind
    const update=resident(new T.Group(),species,...roomCast[role].toArray(),guest?1.07:1.18,
      {detail:false,trade:guest?'':trade,variant:1})
    const gift=guest?orderParcel(new T.Group(),2):null
    for(const side of [-1,1]){
      const s={portrait:true,p:v(4,0,side*4),room:{kind,trade},visits:{dialog:{target:role}}}
      framePortrait(camera,s)
      assert.ok(camera.position.x<4&&Math.abs(camera.position.z)<6)
      const pose=faceVisitor(s.p,role,true)
      update(0,s,pose,false)
      const root=update(.1,s,pose,true,0,gift)
      root.updateMatrixWorld()
      const head=root.getObjectByName('head')
      assert.equal(!!head.getObjectByName('toque'),!guest&&trade==='bakery')
      head.traverse(m=>{
        if(!m.isMesh)return
        const a=m.geometry.attributes.position
        for(let j=0;j<a.count;j+=5){
          point.fromBufferAttribute(a,j).applyMatrix4(m.matrixWorld).project(camera)
          assert.ok(point.y<.965,trade+' crops the '+role)
        }
      })
      if(gift){
        assert.equal(gift.parent,root.getObjectByName('body'))
        assert.equal(gift.children.length,2)
        for(const prop of ['lantern','tea'])assert.ok(!root.getObjectByName(prop)?.visible)
        for(let j=2;j<=6;j++)update(j*.1,s,pose,true,0,gift)
        root.updateMatrixWorld()
        const local=gift.matrixWorld.clone().invert()
        for(const hand of [-1,1]){
          let grip=Infinity
          root.getObjectByName('arm'+hand).traverseVisible(m=>{
            if(!m.isMesh)return
            const a=m.geometry.attributes.position
            for(let j=0;j<a.count;j++){
              point.fromBufferAttribute(a,j).applyMatrix4(m.matrixWorld).applyMatrix4(local)
              const edge=Math.max(Math.abs(point.x)-.256,Math.abs(point.y)-.158,Math.abs(point.z)-.184)
              grip=Math.min(grip,edge)
            }
          })
          assert.ok(grip<0&&grip>-.04,trade+' parcel grip')
        }
      }else{
        // A visitor can approach the side of the counter in free play.
        root.rotation.y=faceVisitor(v(4*side,0,-5),role,false)
        root.updateMatrixWorld()
        root.getObjectByName('body').traverseVisible(m=>{
          if(!m.isMesh)return
          const a=m.geometry.attributes.position
          for(let j=0;j<a.count;j+=4){
            point.fromBufferAttribute(a,j).applyMatrix4(m.matrixWorld)
            assert.ok(point.y>.88||point.z< -3.83,trade+' counter overlap')
          }
        })
      }
    }
  }
})
