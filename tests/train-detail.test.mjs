import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {OBB} from 'three/addons/math/OBB.js'
import {express} from '../src/express.js'
import {roofHeight} from '../src/crossing.js'
import {guideways,railwayStructure} from '../src/railway.js'

// Capture the same local frame that the instance batcher uses.
function survey(parts){
  return (type,col,x,y,z,w,h,d,rx=0,ry=0,rz=0)=>{
    const frame=new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz,'YXZ')).setPosition(x,y,z)
    parts.push({type,w,h,d,frame,p:new T.Vector3(x,y,z)})
  }
}
function train(t){
  const paint=new Proxy({},{get:(o,k)=>o[k]??(()=>paint)})
  const original=Object.getOwnPropertyDescriptor(globalThis,'document')
  t.after(()=>{
    if(original)Object.defineProperty(globalThis,'document',original)
    else delete globalThis.document
  })
  globalThis.document={createElement:()=>({getContext:()=>paint})}
  const coach=express(),parts=[],cars=[]
  for(let i=0;i<5;i++){
    cars.push(new T.Group());parts.push([])
    coach.trim(cars[i],i,survey(parts[i]))
  }
  return {parts,cars,place:coach.couple(new T.Scene(),cars)}
}

test('both rods stay on three quartered pins, including reverse travel and a station stop',t=>{
  const {cars,place}=train(t)
  const drive=cars[0].children.find(m=>m.isInstancedMesh)
  const pose=new T.Matrix4(),corner=new T.Vector3()
  for(const line of guideways){
    place(line,0)
    const original=drive.instanceMatrix.array.slice()
    for(let i=1;i<=48;i++){
      place(line,Math.min(i,48-i)*.087)
      const pins=[],rods=[]
      for(let j=0;j<drive.count;j++){
        drive.getMatrixAt(j,pose)
        const scale=new T.Vector3().setFromMatrixScale(pose)
        if(scale.x>.04)pins.push(new T.Vector3().setFromMatrixPosition(pose))
        if(scale.z>1.8&&scale.y>.04)rods.push(new T.Vector3().setFromMatrixPosition(pose))
        for(const x of [-.5,.5])for(const y of [-.5,.5])for(const z of [-.5,.5]){
          corner.set(x,y,z).applyMatrix4(pose)
          assert.ok(drive.boundingSphere.containsPoint(corner))
          assert.ok(Math.abs(corner.x)<.837&&corner.y>.22&&corner.y<.564)
        }
      }
      assert.equal(rods.length,2)
      for(const rod of rods){
        const side=pins.filter(p=>p.x*rod.x>0).sort((a,b)=>a.z-b.z)
        assert.equal(side.length,3)
        side.forEach((pin,k)=>{
          assert.ok(Math.abs(pin.y-rod.y)<1e-6)
          assert.ok(Math.abs(pin.z-rod.z-.95*(k-1))<1e-6)
        })
      }
      const offsets=rods.map(p=>new T.Vector2(p.y-.391,p.z))
      assert.ok(offsets[0].length()>.1&&Math.abs(offsets[0].dot(offsets[1]))<1e-6)
      if(i===12)assert.notDeepEqual(drive.instanceMatrix.array,original)
    }
    original.forEach((v,i)=>assert.ok(Math.abs(v-drive.instanceMatrix.array[i])<1e-6))
    const v=drive.instanceMatrix.version
    place(line,0)
    assert.equal(drive.instanceMatrix.version,v)
  }
})

test('boarding treads reach the soles while skylight ribs run from the crown into the bezel',t=>{
  const {parts}=train(t)
  const treads=parts[1].filter(o=>o.type==='walnut'&&o.p.y>2)
  assert.ok(treads.some(o=>o.p.z===0))
  for(const plank of treads){
    assert.ok(plank.p.y-plank.h/2<2.368)
    assert.ok(Math.abs(plank.p.z)+plank.d/2<1.085)
    const gap=roofHeight-plank.p.y-plank.h/2
    assert.ok(gap>=0&&gap<.005)
  }
  for(const car of parts.slice(2)){
    const bars=car.filter(o=>o.type==='gilt'&&o.p.y>2.38)
    const lenses=car.filter(o=>o.type==='ceramic')
    assert.equal(lenses.length,3)
    for(const lens of lenses){
      const ribs=bars.filter(o=>o.p.distanceTo(lens.p)<.31).map(o=>
        new OBB(o.p,new T.Vector3(o.w,o.h,o.d).multiplyScalar(.5),new T.Matrix3().setFromMatrix4(o.frame)))
      const connected=new Set(ribs.filter(b=>b.center.distanceTo(lens.p)<.11))
      assert.ok(connected.size>=4)
      for(const b of connected)for(const next of ribs)if(b.intersectsOBB(next))connected.add(next)
      assert.equal(connected.size,ribs.length)
      const feet=ribs.filter(b=>b.center.distanceTo(lens.p)>.23)
      assert.ok(feet.length>=4)
      for(const b of feet){
        const end=b.center.clone().addScaledVector(new T.Vector3().setFromMatrix3Column(b.rotation,0),b.halfSize.x)
        assert.ok(end.y<lens.p.y&&end.distanceTo(lens.p)<.304)
      }
    }
  }
})

test('each sleeper has two opposed fastenings below the graded rail head',()=>{
  const parts=[]
  railwayStructure({scene:new T.Scene(),put:survey(parts),glow(){},solid(){}})
  const ties=parts.filter(o=>o.type==='walnut')
  const fasteners=parts.filter(o=>o.type==='gem'&&o.w===.094)
  assert.equal(fasteners.length,2*ties.length)
  const p=new T.Vector3()
  for(const tie of ties){
    const inverse=tie.frame.clone().invert(),sides=new Set()
    for(const clip of fasteners){
      p.copy(clip.p).applyMatrix4(inverse)
      if(Math.abs(p.z)>.001||Math.abs(p.x)>.6||Math.abs(p.y)>.1)continue
      assert.ok(p.y-clip.h<tie.h/2&&p.y+clip.h>tie.h/2)
      assert.ok(Math.abs(p.x)+clip.w>.601&&Math.abs(p.x)<.601)
      assert.ok(clip.p.y+clip.h<tie.p.y-.019+.129)
      sides.add(Math.sign(p.x))
    }
    assert.equal(sides.size,2)
  }
})

test('the spark guard spans an exposed dark opening in the brass funnel rim',t=>{
  const {parts}=train(t)
  const stack=parts[0].filter(o=>o.p.y>3&&o.p.z===1)
  const opening=stack.find(o=>o.type==='enamel')
  const rim=stack.find(o=>o.type==='giltPost')
  const bars=stack.filter(o=>o.type==='gilt')
  const top=o=>o.p.y+o.h/2
  assert.ok(top(opening)>top(rim)&&opening.w<rim.w)
  assert.ok(bars.length>3)
  for(const bar of bars){
    assert.ok(top(bar)>top(opening))
    assert.ok(bar.p.y-bar.h/2<top(rim))
    const edge=Math.hypot(bar.p.x,bar.d/2)
    assert.ok(edge>opening.w&&edge<rim.w)
  }
})
