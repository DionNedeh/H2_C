import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {familiar} from '../src/nightlife.js'
import {resident} from '../src/citizens.js'
import {tradeSigns} from '../src/tradesigns.js'
import {wisteria} from '../src/wisteria.js'
import {medallion} from '../src/inlay.js'
import {allShops} from '../src/places.js'

function paintOnly(t){
  const c=new Proxy({},{get:(o,k)=>o[k]??(()=>c)})
  const original=Object.getOwnPropertyDescriptor(globalThis,'document')
  t.after(()=>{
    if(original)Object.defineProperty(globalThis,'document',original)
    else delete globalThis.document
  })
  globalThis.document={createElement:()=>({getContext:()=>c})}
}

test('rolled enamel rims stay registered with their atlas and clear the pavilion soffit',t=>{
  paintOnly(t)
  const group=new T.Group(),p=new T.Vector3()
  for(const [region,r] of [[0,2.73*1.167],[1,.42],[2,2.37]]){
    const ring=medallion(group,region,0,0,0,r)
    const {position,normal,uv}=ring.geometry.attributes
    ring.updateMatrix()
    let highest=0
    for(let i=0;i<position.count;i++){
      p.fromBufferAttribute(position,i).applyMatrix4(ring.matrix)
      assert.ok(Math.abs(p.x/r-(2*uv.getX(i)-1))<1e-6)
      assert.ok(Math.abs(-p.z/r-(2*uv.getY(i)-1))<1e-6)
      assert.ok(normal.getZ(i)>0)
      highest=Math.max(highest,p.y)
    }
    assert.ok(highest>0&&highest<4.081-4.074)
  }
})

test('the Pollen bun keeps both shells and their fur on separate sides of its head',t=>{
  paintOnly(t)
  const pet=familiar(new T.Group(),'hare'),point=new T.Vector3()
  for(const side of [-1,1]){
    const ear=pet.root.getObjectByName('ear'+side)
    const shell=ear.children.find(o=>!o.userData.fibres).geometry.attributes.position
    // The centre line widens through the middle, then turns back gently.
    const xs=row=>side*shell.getX(row*24)
    assert.ok(xs(0)<xs(13)&&xs(13)<xs(18))
    assert.ok(xs(18)>xs(26)&&xs(26)>xs(0))
    for(let i=0;i<91;i++)for(const attention of [0,.5,1]){
      pet.pose(i*.061,attention,true)
      ear.updateMatrix()
      assert.ok(side*ear.rotation.z<=0)
      for(const mesh of ear.children){
        const positions=mesh.geometry.attributes.position
        for(let j=0;j<positions.count;j++){
          point.fromBufferAttribute(positions,j).applyMatrix4(ear.matrix)
          assert.ok(side*point.x>.06)
        }
      }
    }
  }
})

test('Tickmouse and the resident rabbit keep an outward ear tilt through their animation cycles',t=>{
  paintOnly(t)
  const scene=new T.Group(),mouse=familiar(scene,'mouse')
  const rabbit=resident(scene,'rabbit',0,0,0,1,{city:1,variant:1,detail:true})
  const viewer={p:new T.Vector3(1,0,0)}
  for(let i=0;i<84;i++){
    const time=.07*i
    mouse.pose(time,.5+.5*Math.sin(time),true)
    const root=rabbit(time,viewer,.1,i>24)
    for(const side of [-1,1]){
      const ear=mouse.root.getObjectByName('ear'+side)
      const other=root.getObjectByName('ear'+side)
      assert.ok(ear.rotation.z*side<0&&other.rotation.z*side<=0)
    }
  }
})

test('every field guide model assembles into finite geometry and animated transforms',t=>{
  paintOnly(t)
  for(const kind of ['hare','mouse','ray','moth','bell']){
    const pet=familiar(new T.Group(),kind)
    pet.pose(9,.8,true)
    pet.root.updateMatrixWorld()
    pet.root.traverse(o=>{
      assert.ok(o.matrixWorld.elements.every(Number.isFinite))
      if(o.geometry)assert.ok(o.geometry.attributes.position.array.every(Number.isFinite))
    })
  }
})

test('a single batch holds all 30 shop seals on their own door planes',t=>{
  paintOnly(t)
  const parent=new T.Group(),signs=tradeSigns(parent),frames=[]
  for(const shop of allShops){
    const frame=new T.Matrix4().makeRotationY(shop.angle).setPosition(shop.x,shop.door.y,shop.z)
    frames.push(frame)
    signs.add(shop.trade,frame)
  }
  signs.finish()
  assert.equal(frames.length,30)
  assert.equal(parent.children.length,1)
  const {position,uv}=parent.children[0].geometry.attributes
  const tiles=new Set(),point=new T.Vector3()
  const perSeal=position.count/frames.length
  frames.forEach((m,i)=>{
    const inverse=m.clone().invert()
    tiles.add([uv.getX(i*perSeal),uv.getY(i*perSeal)].join('/'))
    for(let j=0;j<perSeal;j++){
      point.fromBufferAttribute(position,i*perSeal+j).applyMatrix4(inverse)
      assert.ok(Math.abs(point.z-1.937)<.00002)
      assert.ok(Math.hypot(point.x,point.y-1.34)<.337)
    }
  })
  assert.equal(tiles.size,6)
})

test('wisteria is rooted on the same curves as the supporting boughs',()=>{
  const scene=new T.Scene(),flowers=wisteria(scene)
  const points=[[0,2,0],[1,3,-1],[1,3.6,1],[2,3.2,1]].map(x=>new T.Vector3(...x))
  flowers.drape(points,1.2,2)
  const update=flowers.bloom(),bunch=scene.children[0]
  const m=new T.Matrix4(),branch=new T.CatmullRomCurve3(points)
  for(const [i,f] of [.46,.68,.88].entries()){
    bunch.getMatrixAt(i,m)
    assert.ok(new T.Vector3().setFromMatrixPosition(m).distanceTo(branch.getPoint(f))<1e-6)
  }
  const camera=new T.PerspectiveCamera()
  camera.position.z=100;update(1,camera)
  assert.equal(bunch.visible,false)
  camera.position.z=0;update(2,camera)
  assert.equal(bunch.visible,true)
})
