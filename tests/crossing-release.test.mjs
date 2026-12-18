import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {consist} from '../src/express.js'
import {guideways} from '../src/railway.js'
import {cities,quaySurvey} from '../src/isles.js'
import {quayArcades} from '../src/quay-arcades.js'
import {archipelago} from '../src/archipelago.js'
import {globe,seaLevel} from '../src/world.js'

test('both sides of every flexible coach collar have the same folded profile',()=>{
  const scene=new T.Scene(),cars=Array.from({length:5},()=>new T.Group())
  const place=consist(scene,cars),g=scene.children[0].geometry
  const p=g.attributes.position,span=p.count/(cars.length-1)
  for(const line of guideways){
    place(line,line.length*.48)
    for(let i=0;i<p.count;i++){
      assert.ok(g.boundingSphere.containsPoint(new T.Vector3().fromBufferAttribute(p,i)))
    }
    for(const [i,car] of cars.slice(0,-1).entries()){
      const inv=car.matrix.clone().invert(),ring=[]
      for(let j=i*span;j<(i+1)*span;j++){
        const q=new T.Vector3().fromBufferAttribute(p,j).applyMatrix4(inv)
        if(Math.abs(q.z+1.536)>.0001)break
        ring.push(q)
      }
      assert.ok(ring.length>=8)
      for(const p of ring)assert.ok(ring.some(q=>Math.abs(p.x+q.x)+Math.abs(p.y-q.y)<.0001))
    }
  }
})

test('both sea walls have a continuous outer face from waterline to coping',()=>{
  const ray=new T.Raycaster()
  for(const city of cities){
    const rim=quaySurvey(city),wall=quayArcades({city,main:new T.Group(),material:new T.MeshBasicMaterial(),
      metal:0xe4a463,roof:0x39366f},rim)
    for(const [i,p] of rim.entries()){
      const q=rim[(i+1)%rim.length]
      const n=new T.Vector3(p.nx+q.nx,0,p.nz+q.nz).normalize()
      const x=(p.x+q.x)*.5,z=(p.z+q.z)*.5
      const tide=seaLevel(x-2*n.x,z-2*n.z)
      for(const y of [tide+.064,(tide+p.y)*.5,(p.y+q.y)*.5-.632]){
        ray.set(new T.Vector3(x-3*n.x,y,z-3*n.z),n)
        ray.far=3
        assert.ok(ray.intersectObject(wall).length,city.name+' gap at bay '+i+' y='+y)
      }
    }
  }
})

test('the outer harbors leave a channel beyond both seawalls and stay within the far view',t=>{
  // Only canvas painting is stubbed. Include rocks, piers, staircases and
  // foliage in the measurements, since those overhang a nominal quay.
  const ctx=new Proxy({}, {get:(target,key)=>target[key]??(()=>ctx)})
  const original=Object.getOwnPropertyDescriptor(globalThis,'document')
  t.after(()=>{
    if(original)Object.defineProperty(globalThis,'document',original)
    else delete globalThis.document
  })
  globalThis.document={createElement:()=>({getContext:()=>ctx})}
  const scene=new T.Scene(),p=new T.Vector3(),origin=new T.Vector3(globe.x,0,globe.z)
  archipelago(scene,[],null)
  scene.updateMatrixWorld()
  let radius=0,clearance=Infinity
  scene.traverse(o=>{
    if(!o.geometry||o.material.transparent)return
    const a=o.geometry.attributes.position
    for(let j=0;j<a.count;j++){
      p.fromBufferAttribute(a,j).applyMatrix4(o.matrixWorld)
      radius=Math.max(radius,p.distanceToSquared(origin))
      for(const city of cities){
        const d=(city.x-p.x)**2+(city.z-p.z)**2
        if(d<(city.r+clearance)**2&&p.y>=seaLevel(p.x,p.z))clearance=Math.sqrt(d)-city.r
      }
    }
  })
  assert.ok(Math.sqrt(radius)+157<418)
  assert.ok(Number.isFinite(clearance)&&clearance>5)
})
