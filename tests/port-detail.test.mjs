import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {clockworks} from '../src/brasswick.js'
import {nacreCourt} from '../src/pearlveil.js'
import {clock,newVoyage} from '../src/almanac.js'
import {pearl} from '../src/isles.js'
import {v,tau} from '../src/motion.js'

function fixture(t){
  const original=Object.getOwnPropertyDescriptor(globalThis,'document')
  const pen=new Proxy({},{get:(o,k)=>o[k]??(()=>pen)})
  globalThis.document={createElement:()=>({getContext:()=>pen})}
  t.after(()=>{
    if(original)Object.defineProperty(globalThis,'document',original)
    else delete globalThis.document
  })
  const main=new T.Group(),updates=[],stock=[],voyage=newVoyage()
  const put=(...args)=>stock.push(args),noop=()=>{}
  const ctx={main,updates,close:main,metal:0xd1974e,roof:0x234a57,put,far:put,
    city:pearl,solid:noop,lamps:{light:noop},street:()=>0,glow:noop}
  const step=t=>{
    for(const update of updates)update(t,null,{voyage})
    main.updateMatrixWorld(true)
  }
  return {main,ctx,stock,step,voyage}
}

test('every raised rim, pin and enamel strip is backed by the pierced brass wheel',t=>{
  const {main,ctx}=fixture(t)
  clockworks(ctx,main)
  const ray=new T.Raycaster(v(),v(0,0,1)),p=v()
  for(const count of [12,18]){
    const wheel=main.getObjectByName('Escapement · '+count)
    const casting=new T.Mesh(wheel.geometry,wheel.material)
    const {position}=casting.geometry.attributes,checked=new Set()
    for(let i=0;i<position.count;i++){
      p.fromBufferAttribute(position,i)
      if(p.z<.068)continue
      const key=p.x+','+p.y
      if(checked.has(key))continue
      checked.add(key)
      assert.ok(Math.hypot(p.x,p.y)>.129,'trim touches the fixed axle')
      ray.ray.origin.copy(p).setZ(-1)
      const hit=ray.intersectObject(casting,false)[0]
      assert.ok(hit&&hit.point.z<-.058,'trim over a hole at '+key)
    }
    assert.ok(checked.size>0)
  }
})

test('both pointers sweep just in front of every graduation on the fixed beat scales',t=>{
  const {main,ctx,stock,step}=fixture(t)
  main.position.copy(clock)
  clockworks(ctx,main)
  const rods=main.getObjectsByProperty('name','Brasswick · Beat pointer')
  assert.equal(rods.length,2)
  const marks=stock.filter(([shape,,,,,w])=>shape==='gem'&&w===.037)
  assert.equal(marks.length,26)
  const p=v()
  for(let i=-6;i<=6;i++){
    step((tau+Math.asin(i/6))/2.47)
    for(const [j,rod] of rods.entries()){
      rod.geometry.computeBoundingBox()
      p.set(0,rod.geometry.boundingBox.min.y,0).applyMatrix4(rod.matrixWorld)
      const [,,x,y,z]=marks[j*13+i+6]
      assert.ok(Math.abs(Math.hypot(p.x-x,p.y-y)-.082)<1e-5)
      assert.ok(Math.abs(p.z-z)>.037)
    }
  }
})

test('chimes grip their flutes and the two clasped wires never touch during opening',t=>{
  const {main,ctx,voyage,step}=fixture(t)
  nacreCourt(ctx)
  const leaves=main.getObjectByName('Nacre Court · scallops')
  const tips=main.getObjectByName('Nacre Court · chimes')
  const orbits=main.getObjectsByProperty('name','Nacre Court · pearl orbit')
  assert.equal(orbits.length,2)
  const {position}=leaves.geometry.attributes
  const crown=v(),p=v(),hinge=new T.Matrix4(),socket=new T.Matrix4()
  for(let i=0;i<position.count;i++){
    if(position.getY(i)>crown.y)crown.fromBufferAttribute(position,i)
  }
  const ray=new T.Raycaster(v(),v()),jewel=new T.Mesh(tips.geometry,tips.material)
  const face=new T.Triangle(),center=v()
  for(let n=0;n<=30;n++){
    voyage.stage=n<4?9:10
    voyage.panel={kind:'song',round:0,listen:true,beat:n%3}
    step(n*.077)
    for(let i=0;i<tips.count;i++){
      leaves.getMatrixAt(i,hinge);tips.getMatrixAt(i,socket)
      p.copy(crown).applyMatrix4(hinge).applyMatrix4(socket.invert())
      for(const side of [-1,1]){
        ray.ray.origin.copy(p).z+=2*side
        ray.ray.direction.set(0,0,-side)
        assert.ok(ray.intersectObject(jewel,false)[0]?.distance<2)
      }
    }
    let previous=1.44
    for(const orbit of orbits){
      const pos=orbit.geometry.attributes.position
      let nearest=Infinity,farthest=0
      // The closest approach can occur between the wire's vertices.
      for(let i=0;i<pos.count;i+=3){
        face.a.fromBufferAttribute(pos,i).applyMatrix4(orbit.matrix)
        face.b.fromBufferAttribute(pos,i+1).applyMatrix4(orbit.matrix)
        face.c.fromBufferAttribute(pos,i+2).applyMatrix4(orbit.matrix)
        nearest=Math.min(nearest,face.closestPointToPoint(center,p).length())
        farthest=Math.max(farthest,face.a.length(),face.b.length(),face.c.length())
      }
      assert.ok(nearest>previous+.01)
      previous=farthest
    }
  }
})
