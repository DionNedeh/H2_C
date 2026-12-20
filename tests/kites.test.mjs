import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {cities,brass} from '../src/isles.js'
import {brassLots,pearlLots} from '../src/plots.js'
import {clock,shell} from '../src/almanac.js'
import {mailSwallow} from '../src/mail-swallow.js'
import {paperFlights} from '../src/streets.js'

function paperCanvas(t){
  const canvas=new Proxy({},{get:(o,k)=>o[k]??(()=>canvas)})
  const original=Object.getOwnPropertyDescriptor(globalThis,'document')
  t.after(()=>{
    if(original)Object.defineProperty(globalThis,'document',original)
    else delete globalThis.document
  })
  globalThis.document={createElement:()=>({getContext:()=>canvas})}
}
function flight(t,city){
  paperCanvas(t)
  const close=new T.Group(),updates=[]
  paperFlights({city,close,updates,accent:0xffbc63})
  return {letters:close.children,update:updates[0]}
}

// Every edge must be traversed twice, in opposite directions. Require
// positive volume too so a pair of back-to-back planes cannot pass.
function checkSolid(g,minimum=.005){
  const points=g.attributes.position
  const vertices=Array.from({length:points.count},(_,i)=>new T.Vector3().fromBufferAttribute(points,i))
  const ids=g.index?.array??vertices.keys()
  const corners=Array.from(ids,i=>vertices[i])
  const edges=new Set()
  let volume=0
  for(let i=0;i<corners.length;i+=3){
    const [a,b,c]=corners.slice(i,i+3)
    const area=b.clone().sub(a).cross(c.clone().sub(a))
    assert.ok(area.length()>1e-8)
    volume+=a.dot(area)/6
    for(const [p,q] of [[a,b],[b,c],[c,a]]){
      const forward=p.toArray()+'|'+q.toArray(),reverse=q.toArray()+'|'+p.toArray()
      assert.ok(!edges.has(forward))
      if(!edges.delete(reverse))edges.add(forward)
    }
  }
  assert.equal(edges.size,0)
  assert.ok(volume>minimum)
}

test('both cities fly closed folded wings and lacquered spindles, sharing moulds between letters',t=>{
  for(const city of cities){
    const {letters}=flight(t,city)
    assert.equal(letters.length,3)
    const [left,right,body]=letters[0].children
    checkSolid(left.geometry);checkSolid(body.geometry)
    assert.equal(left.geometry,right.geometry)
    assert.equal(left.geometry,letters[1].children[0].geometry)
    assert.equal(left.material,letters[2].children[1].material)
    assert.equal(left.material.side,T.FrontSide)
  }
})

test('a complete orbit keeps the flying letters clear of rooftops and both plaza landmarks',t=>{
  for(const city of cities){
    const {letters,update}=flight(t,city)
    const camera=new T.PerspectiveCamera(),s={p:new T.Vector3(city.x,city.y,city.z)}
    camera.position.copy(s.p)
    const shops=Object.values(city===brass?brassLots:pearlLots)
    const plaza=city===brass?clock:shell
    for(let i=0;i<180;i++){
      update(i*2*Math.PI/(180*.38),camera,s)
      for(const {position:p,visible} of letters){
        assert.ok(visible)
        // Allow for the folded wings beyond the roof's corner radius.
        for(const [u,w] of shops)assert.ok(Math.hypot(p.x-city.x-u,p.z-city.z-w)>3.9)
        assert.ok(Math.hypot(p.x-plaza.x,p.z-plaza.z)>7)
      }
    }
  }
})

test('the hinges mirror one another, all sparks stay in bounds and the letter clears the camera',t=>{
  const city=cities[0],{letters,update}=flight(t,city),letter=letters[0]
  const camera=new T.PerspectiveCamera(),s={p:new T.Vector3(city.x,city.y,city.z)}
  const [left,right]=letter.children,tail=letter.children.find(m=>m.isInstancedMesh)
  const m=new T.Matrix4(),p=new T.Vector3()
  for(let i=0;i<50;i++){
    const time=i*.29
    camera.position.copy(s.p)
    update(time,camera,s)
    assert.ok(letter.visible)
    assert.equal(left.rotation.z,-right.rotation.z)
    for(let k=0;k<tail.count;k++){
      tail.getMatrixAt(k,m)
      p.setFromMatrixPosition(m)
      assert.ok(tail.boundingSphere.distanceToPoint(p)+m.getMaxScaleOnAxis()<0)
    }
    camera.position.copy(letter.position)
    update(time,camera,s)
    assert.ok(!letter.visible)
  }
  s.p.set(0,0,0)
  update(0,camera,s)
  assert.ok(letters.every(g=>!g.visible))
})

test('letter noses follow all six flight tangents and the tail stays attached after a long absence',t=>{
  const camera=new T.PerspectiveCamera(),m=new T.Matrix4(),p=new T.Vector3(),last=new T.Vector3()
  for(const city of cities){
    const {letters,update}=flight(t,city),s={p:new T.Vector3(city.x,city.y,city.z)}
    camera.position.copy(s.p)
    for(const time of [0,.13,2.22,3.2,4.07,6.9,13.1,1500,86400]){
      update(time-.0001,camera,s)
      const before=letters.map(l=>l.position.clone())
      update(time+.0001,camera,s)
      const direction=letters.map((l,i)=>l.position.clone().sub(before[i]).normalize())
      update(time,camera,s)
      letters.forEach((l,i)=>{
        assert.ok(new T.Vector3(0,0,1).applyQuaternion(l.quaternion).dot(direction[i])>.999999)
        const tail=l.children.find(m=>m.isInstancedMesh)
        for(let k=0;k<tail.count;k++){
          tail.getMatrixAt(k,m)
          p.setFromMatrixPosition(m)
          assert.ok(m.determinant()>0&&m.getMaxScaleOnAxis()<.09)
          assert.ok(p.length()+m.getMaxScaleOnAxis()<2.3)
          assert.ok(tail.boundingSphere.distanceToPoint(p)+m.getMaxScaleOnAxis()<0)
          if(k)assert.ok(p.distanceTo(last)<.26&&p.distanceTo(last)>.072)
          else assert.ok(p.distanceTo(new T.Vector3(0,0,-.56))<1e-6)
          last.copy(p)
        }
      })
    }
  }
})

test('the Night Post swallow has closed mirrored sails and carries its seal through turns and relocations',t=>{
  paperCanvas(t)
  const parent=new T.Group(),guide=mailSwallow(parent)
  const [bird]=parent.children,[body,left,right,letter]=bird.children
  assert.equal(left.geometry,right.geometry)
  checkSolid(left.geometry,.003)
  assert.ok(body.geometry.attributes.position.array.every(Number.isFinite))
  const s={p:new T.Vector3(),visits:{post:{}}}
  const target=new T.Vector3()
  for(let i=0;i<256;i++){
    if(i===120)s.p.set(102,4,-18)
    if(i===203)s.visits.post={}
    target.copy(s.p).add(new T.Vector3(Math.sin(i*.09)*11,0,Math.cos(i*.09)*11))
    guide(i/60,1/60,s,target)
    bird.updateMatrixWorld()
    assert.ok(bird.position.distanceTo(s.p)<4.2)
    assert.equal(left.rotation.z,-right.rotation.z)
    assert.ok(Math.abs(letter.rotation.z)<.64)
    const seal=new T.Vector3(0,-.119,-.034).applyMatrix4(letter.matrixWorld)
    assert.ok(seal.y<bird.position.y-.1)
    for(const wing of [left,right]){
      const socket=new T.Vector3().setFromMatrixPosition(wing.matrixWorld)
      assert.ok(socket.distanceTo(bird.position)<.05)
    }
  }
  // Reversing at the frame cap while the wings are fully folded.
  const now=28.5377593533
  s.visits.post={}
  s.p.set(0,0,0)
  guide(now-.17,.085,s,target.set(0,0,10))
  guide(now-.085,.085,s,target.set(-.001,0,-10))
  guide(now,.085,s,target)
  assert.ok(right.rotation.z<-.7)
  assert.ok(Math.abs(letter.rotation.z)<.35)
})
