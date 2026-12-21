import test from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import * as T from 'three'
import {batcher} from '../src/art.js'
import {desktop} from '../src/desktop.js'
import {automata,lintel} from '../src/housemarks.js'
import {allAddresses,trades} from '../src/places.js'
import {framePortrait} from '../src/resident-framing.js'

// The browser build embeds the atlas. These checks only need its slots
// and the finished geometry, without loading a browser or decoding images.
const atlas=registerHooks({load(url,context,next){
  if(url.endsWith('/assets/parlour.png'))return {format:'module',source:"export default ''",shortCircuit:true}
  return next(url,context)
}})
const [{parlour},{furnish,stock}]=await Promise.all([
  import('../src/parlour.js'),import('../src/furnishings.js')
]).finally(()=>atlas.deregister())

function room(t){
  const old=Object.getOwnPropertyDescriptor(globalThis,'document')
  const paint=new Proxy({},{get:(o,k)=>o[k]??(()=>paint)})
  globalThis.document={createElement:()=>({getContext:()=>paint})}
  t.after(()=>{
    if(old)Object.defineProperty(globalThis,'document',old)
    else delete globalThis.document
  })
  const maps={rug:new T.Texture(),silk:new T.Texture(),glass:new T.Texture(),sky:new T.Texture()}
  return {root:new T.Group(),maps}
}

test('the ledger curves around its spine and stays on the counter below all keeper portraits',t=>{
  const {root}=room(t),batch=batcher(root),camera=new T.PerspectiveCamera(51,16/9,.075,418)
  desktop(root,batch)
  const book=root.getObjectByName('Counter · open ledger')
  const {position,uv}=book.geometry.attributes
  const pages=[],peaks=[0,0]
  let spine=0
  for(let i=0;i<position.count;i++){
    const p=new T.Vector3().fromBufferAttribute(position,i)
    if(uv.getY(i)>=.0625){
      const side=Number(p.x>0)
      peaks[side]=Math.max(peaks[side],p.y)
      if(!p.x)spine=Math.max(spine,p.y)
    }
    book.localToWorld(p)
    assert.ok(Math.abs(p.z+3.2)<1.215/2&&p.y>.874&&p.x>-.9&&p.x<.24)
    pages.push(p)
  }
  assert.ok(spine>0&&peaks.every(y=>y>spine+.03))
  const paint=lintel(root),fixed=root.children.length
  for(const shop of allAddresses){
    paint(shop)
    assert.equal(root.children.length,fixed)
    for(const x of [-2.25,0,2.25]){
      framePortrait(camera,{room:shop,p:new T.Vector3(x,0,-2.2),visits:{dialog:{target:'host'}}})
      const view=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
      assert.ok(pages.every(p=>p.clone().applyMatrix4(view).y<-.1),shop.name)
    }
  }
})

test('all seven trades fit the shelf openings, including the end slots on the long wall',t=>{
  room(t)
  const m=new T.Matrix4(),p=new T.Vector3()
  for(const trade in trades){
    const g=new T.Group()
    stock(g,trade)
    const rows=new Set()
    let gap=Infinity
    for(const part of g.children)for(let j=0;j<part.count;j++){
      part.getMatrixAt(j,m)
      const x=m.elements[12],y=m.elements[13],long=x>6
      const width=long?5.224:2.55,pitch=((long?4.47:4.65)-.839)/5
      const row=Math.round((y-.889-.31)/pitch),bottom=.837+row*pitch+.052
      rows.add([long?'side':Math.sign(x),row].join('/'))
      const points=part.geometry.attributes.position
      for(let i=0;i<points.count;i++){
        p.fromBufferAttribute(points,i).applyMatrix4(m)
        const u=long?p.z:p.x-Math.sign(x)*5.048,v=long?6.873-p.x:6.88+p.z
        gap=Math.min(gap,width/2-.103-Math.abs(u),v-.083,.645-v,p.y-bottom,bottom+pitch-.104-p.y)
      }
    }
    assert.equal(rows.size,15)
    assert.ok(gap>-.00001,trade+' shelf clearance '+gap)
  }
})

test('the rug clears both the floor and the pool of projected light and the hearth stays behind its grate',t=>{
  const {root,maps}=room(t),batch=batcher(root)
  parlour(root,maps,[])
  const tick=furnish(root,batch,maps,[])
  const carpet=root.getObjectByName('Parlour · woven rug')
  const bounds=new T.Box3().setFromObject(carpet,true)
  const light=root.children.find(o=>o.material?.map===maps.glass&&o.material.transparent)
  assert.ok(bounds.min.y>0&&bounds.max.y+.002<new T.Box3().setFromObject(light,true).min.y)
  const fire=root.getObjectByName('Hearth · flames'),p=new T.Vector3(),q=new T.Vector3()
  const initial=fire.geometry.attributes.position
  let anchored=0,moving=0
  for(let k=0;k<12;k++){
    tick(k*.11)
    for(let i=0;i<initial.count;i++){
      fire.getVertexPosition(i,p)
      q.fromBufferAttribute(initial,i)
      if(!q.y){assert.ok(p.equals(q));anchored++}
      else if(p.distanceTo(q)>.04)moving++
      fire.localToWorld(p)
      assert.ok(p.x< -6.225&&p.x> -6.56&&p.y<1.69&&Math.abs(p.z)<1.06)
    }
  }
  assert.ok(moving>0&&anchored>0)
})

test('clock hands reach their planets and the swaying ornaments stay clear of the dial and inside their hoops',t=>{
  const {root,maps}=room(t),p=new T.Vector3(),m=new T.Matrix4()
  parlour(root,maps,[])
  const minute=root.getObjectByName('Lunette · minute')
  for(const name of ['hour','minute']){
    const arm=root.getObjectByName('Lunette · '+name)
    const planet=arm.children.find(o=>o.position.y>0)
    const hand=arm.children.find(o=>o.geometry?.type==='ExtrudeGeometry')
    hand.geometry.computeBoundingBox()
    assert.ok(hand.geometry.boundingBox.max.y>=planet.position.y)
  }
  let radius=0,front=-Infinity
  minute.updateMatrixWorld()
  for(const part of minute.children)if(part.isMesh){
    const a=part.geometry.attributes.position
    for(let i=0;i<a.count;i++){
      p.fromBufferAttribute(a,i).applyMatrix4(part.matrixWorld)
      front=Math.max(front,p.z)
      p.sub(minute.position)
      radius=Math.max(radius,Math.hypot(p.x,p.y))
    }
  }
  const curtains=root.getObjectsByProperty('name','Lunette · curtain')
  assert.equal(curtains.length,1)
  const sides=[0,0]
  for(const curtain of curtains){
    const a=curtain.geometry.attributes.position
    for(let i=0;i<a.count;i++){
      p.fromBufferAttribute(a,i).sub(minute.position)
      sides[Number(p.x>0)]++
      assert.ok(Math.hypot(p.x,p.y)>radius+.02)
    }
  }
  assert.deepEqual(sides,[73*55,73*55])
  for(const region of [0,1,2]){
    const art=automata(root,region)
    for(let k=0;k<16;k++){
      art.tick(k*.31);art.g.updateMatrixWorld()
      for(const arm of art.g.children){
        const wheel=arm.children.find(o=>o.isGroup)
        const hoop=arm.children.find(o=>o.geometry?.type==='TorusGeometry')
        hoop.getMatrixAt(0,m)
        const center=m.elements[13],inner=m.elements[0]*(1-hoop.geometry.parameters.tube)
        for(const part of wheel.children)for(let j=0;j<part.count;j++){
          part.getMatrixAt(j,m);m.premultiply(wheel.matrix)
          const a=part.geometry.attributes.position
          for(let i=0;i<a.count;i++){
            p.fromBufferAttribute(a,i).applyMatrix4(m)
            assert.ok(Math.hypot(p.x,p.y-center)<inner)
            assert.ok(p.applyMatrix4(arm.matrixWorld).z>front)
          }
        }
      }
    }
  }
})
