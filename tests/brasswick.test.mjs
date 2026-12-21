import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {clockDrive,clockworks,windmills,towerCase} from '../src/brasswick.js'
import {brass,cityRoutes,spot} from '../src/isles.js'
import {clock} from '../src/almanac.js'
import {needle} from '../src/voyage.js'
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
  const bobs=g.getObjectsByProperty('name','Brasswick · Escapement pendulum')
  assert.equal(bobs.length,2)
  for(let i=0;i<3;i++){
    const panel={kind:'beats',index:i,time:0},prev=bobs[0].rotation.z
    for(let frame=0;frame<90;frame++){
      panel.time=frame/60
      for(const update of updates)update(2*i+1+panel.time,null,{voyage:{stage:4,panel}})
      for(const bob of bobs){
        if(frame===0)assert.equal(bob.rotation.z,prev)
        assert.ok(Math.abs(bob.rotation.z)<=.311)
        if(frame>=14)assert.ok(Math.abs((bob.rotation.z/.31+1)/2-needle(panel))<1e-6)
      }
    }
  }
})

test('the repaired clock starts from the same pose and keeps running',()=>{
  const drive=clockDrive(2,.21)
  const before=drive(293.17,4)
  assert.ok(Math.abs(drive(293.17,5)-before)<1e-9)
  assert.ok(Math.abs(drive(296.17,6)-before-3)<1e-9)
})

test('three hands follow the puzzle on every face and the quay watches hang beneath the lintel',()=>{
  const station=spot(brass,...brass.station),updates=[],close=new T.Group()
  const gateway=new T.Box2().setFromCenterAndSize(new T.Vector2(station.x,station.z-2.27),new T.Vector2(5.47,.35))
  const parts=[]
  const put=(type,color,x,y,z,r,h)=>{if(x<station.x+4)parts.push({type,x,y:y-station.y,z,r,h})}
  towerCase({put,far(){},metal:0xd1974e,roof:0x234a57,close,updates,city:brass,gateway},clock)
  const hands=close.getObjectByName('Brasswick · Winding hands')
  const pose=new T.Matrix4(),axis=v(0,1,0)
  assert.equal(hands.count,16)
  function check(t,stage,values,expected){
    const panel=values&&{kind:'gears',hands:values}
    for(const update of updates)update(t,null,{voyage:{stage,panel}})
    for(let i=0;i<hands.count;i++){
      hands.getMatrixAt(i,pose)
      const p=v().setFromMatrixPosition(pose)
      assert.ok(hands.boundingSphere.containsPoint(p))
      if(i>=12){
        assert.ok(gateway.containsPoint(new T.Vector2(p.x,p.z)))
        const stem=parts.find(part=>part.type==='copper'&&Math.abs(part.x-p.x)<1e-5)
        assert.ok(stem.y+stem.h/2>3.55&&stem.y-stem.h/2<p.y-station.y+.313)
      }else{
        const up=axis.clone().transformDirection(pose),radial=p.sub(clock).setY(0)
        assert.ok(radial.length()<2.56)
        const facing=Math.atan2(radial.x,radial.z)
        up.applyAxisAngle(axis,-facing)
        const angle=expected[i%3]*tau/4
        assert.ok(up.distanceTo(v(Math.sin(angle),Math.cos(angle),0))<.0001)
      }
    }
  }
  check(0,2,null,[1,2,3])
  check(.6,2,[1,3,0],[1,3,0])
  check(1.3,3,null,[0,0,0])
  check(8,5,null,[0,0,0])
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

test('both mill hoops finish at the jambs and leave the hatch clear',()=>{
  const main=new T.Group(),parts=[]
  const put=(type,color,x,y,z,w,h,d,rx=0,ry=0)=>{
    if(h===.137)parts.push({type,p:v(x,y,z),w,d,dx:Math.sin(ry)*Math.cos(rx),dz:Math.cos(ry)*Math.cos(rx)})
  }
  windmills({city:brass,main,metal:0xd1974e,roof:0x234a57,put,far:put,updates:[],solid(){},lamps:{light(){}}})
  const mills=main.getObjectsByProperty('name','Brasswick · Mill')
  assert.equal(mills.length,2)
  for(const frame of mills){
    const joints=[]
    for(const {type,p,w,d,dx,dz} of parts){
      const q=frame.worldToLocal(p.clone())
      if(Math.abs(q.y+5.6)>.001||Math.hypot(q.x,q.z)>2)continue
      assert.equal(type,'gilt','continuous ring across the hatch')
      for(const sign of [-1,1]){
        const edge=frame.worldToLocal(p.clone().addScaledVector(v(dx,0,dz),sign*d/2))
        if(edge.z<-1.2)assert.ok(Math.abs(edge.x)-w/2>.39)
        if(edge.z<-1.33&&Math.abs(edge.x)<.54)joints.push(edge.x)
      }
    }
    assert.equal(joints.length,2)
    assert.ok(joints[0]*joints[1]<0)
  }
})
