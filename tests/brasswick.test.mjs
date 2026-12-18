import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {clockDrive,clockworks,windmills} from '../src/brasswick.js'
import {brass,cityRoutes} from '../src/isles.js'
import {guestHouses} from '../src/places.js'
import {v,tau} from '../src/motion.js'

// Read the unrounded outer wall at the widest part of the bevel. Each wheel
// repeats after a single tooth advances, including the short reverse stroke.
function outline(wheel){
  const p=wheel.geometry.attributes.position,byAngle=new Map()
  let r=0
  for(let i=0;i<p.count;i++)r=Math.max(r,Math.hypot(p.getX(i),p.getY(i)))
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i)
    if(Math.hypot(x,y)<r-.168||Math.abs(p.getZ(i))>.059)continue
    byAngle.set(Math.atan2(y,x),v(x,y,0))
  }
  return [...byAngle.keys()].sort((a,b)=>a-b).map(k=>byAngle.get(k))
}
function gap(from,to){
  let distance=Infinity
  const segment=new T.Line3(),q=v()
  for(const p of from)for(let i=0;i<to.length;i++){
    segment.set(to[i],to[(i+1)%to.length])
    segment.closestPointToPoint(p,true,q)
    distance=Math.min(distance,p.distanceToSquared(q))
  }
  return Math.sqrt(distance)
}

test('the clock gears stay meshed without touching through a complete tooth cycle',t=>{
  const paint=new Proxy({}, {get:(target,key)=>target[key]??(()=>paint)})
  const original=Object.getOwnPropertyDescriptor(globalThis,'document')
  t.after(()=>{
    if(original)Object.defineProperty(globalThis,'document',original)
    else delete globalThis.document
  })
  globalThis.document={createElement:()=>({getContext:()=>paint})}
  const g=new T.Group(),updates=[]
  clockworks({updates,far(){},put(){},metal:0xd1974e},g)
  const wheels=[18,12].map(n=>g.getObjectByName('Escapement · '+n))
  const profiles=wheels.map(outline)
  assert.deepEqual(profiles.map(p=>p.length),[90,60])
  for(let i=0;i<=36;i++){
    for(const update of updates)update((i/36)*tau/18/.52,null,{voyage:{stage:5}})
    const [a,b]=wheels.map((wheel,j)=>{
      wheel.updateMatrix()
      return profiles[j].map(p=>p.clone().applyMatrix4(wheel.matrix))
    })
    const clearance=Math.min(gap(a,b),gap(b,a))
    assert.ok(clearance>.004&&clearance<.016,'tooth clearance '+clearance)
  }
})

test('the repaired clock starts from the same pose and keeps running',()=>{
  const drive=clockDrive(2,.21)
  const before=drive(293.17,4)
  assert.ok(Math.abs(drive(293.17,5)-before)<1e-9)
  assert.ok(Math.abs(drive(296.17,6)-before-3)<1e-9)
})

test('the two mills clear the avenues and turn their full sail sweep away from shop roofs',()=>{
  const main=new T.Group(),foundations=[]
  windmills({city:brass,main,metal:0xd1974e,roof:0x234a57,put(){},far(){},updates:[],
    solid(x,y,z,r){foundations.push({x,z,r})},lamps:{light(){}}})
  assert.equal(foundations.length,2)
  for(const [index,{x,z,r}] of foundations.entries()){
    for(const [i,path] of cityRoutes[0].entries())for(const p of path){
      assert.ok(Math.hypot(x-p.x,z-p.z)>r+(i?1.43:2.04)+.25)
    }
    const frame=main.children[index]
    const sails=frame.getObjectByName('Striped sails')
    const point=v(),matrix=new T.Matrix4()
    let radius=0,near=Infinity
    for(const mesh of sails.children){
      const p=mesh.geometry.attributes.position
      for(let j=0;j<mesh.count;j++){
        mesh.getMatrixAt(j,matrix)
        for(let i=0;i<p.count;i++){
          point.fromBufferAttribute(p,i).applyMatrix4(matrix)
          radius=Math.max(radius,Math.hypot(point.x,point.y))
          near=Math.min(near,point.z+sails.position.z)
        }
      }
    }
    assert.ok(radius>4.5&&near>1.79,'the sails must clear the cap of the mill')
    for(const shop of guestHouses.filter(h=>h.city===brass)){
      // The shaft is the local Z axis, so axial clearance holds through
      // the full rotation. More distant shops lie outside the outer sweep.
      const p=frame.worldToLocal(v(shop.x,0,shop.z))
      if(Math.abs(p.x)>radius+2.72)continue
      assert.ok(p.z+2.72<near,shop.name)
    }
  }
})
