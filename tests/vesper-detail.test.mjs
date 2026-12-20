import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {orrery,belfryBell} from '../src/orrery.js'
import {keepsakes} from '../src/keepsakes.js'
import {doors} from '../src/almanac.js'
import {pathLamps} from '../src/path-lamps.js'
import {nightMail} from '../src/postbird.js'
import {allShops} from '../src/places.js'
import {postalRadius,postalRun} from '../src/post.js'
import {elevation,waterLevel} from '../src/land.js'
import {obstacles} from '../src/motion.js'

function sceneFor(t){
  const brush=new Proxy({},{get:(o,k)=>o[k]??(()=>brush)})
  const original=Object.getOwnPropertyDescriptor(globalThis,'document')
  globalThis.document={createElement:()=>({getContext:()=>brush})}
  t.after(()=>{
    if(original)Object.defineProperty(globalThis,'document',original)
    else delete globalThis.document
  })
  return new T.Scene()
}

test('the orreries fit above the table and walkway and below the bell at every orientation',t=>{
  const scene=sceneFor(t),updates=[]
  orrery({scene,updates},7.6,0,-1.2)
  orrery({scene,updates},17,6,-65)
  const [garden,belfry]=scene.children
  assert.equal(garden.children[0].geometry,belfry.children[0].geometry)
  assert.equal(garden.children[1].material,belfry.children[1].material)
  const p=new T.Vector3()
  for(const root of [garden,belfry]){
    const meshes=root.children.filter(o=>o.isMesh)
    const [cage,earth,...moons]=meshes
    const radius=m=>{
      const pos=m.geometry.attributes.position
      let r=0
      for(let j=0;j<pos.count;j++)r=Math.max(r,p.fromBufferAttribute(pos,j).length())
      return r*m.scale.x
    }
    const pins=radius(cage),core=radius(earth),extents=moons.map(radius)
    for(let k=0;k<128;k++){
      updates[root===garden?0:1](k*.27)
      let outer=core
      for(const [i,moon] of moons.entries()){
        const d=moon.position.length()
        assert.ok(d-extents[i]>outer)
        outer=d+extents[i]
      }
      const r=Math.max(pins,outer)*root.scale.x
      const y=root.position.y
      if(root===garden)assert.ok(y-r>1.175&&y+r<4.08)
      else{
        const clapper=10.919-.273-.831-.164
        assert.ok(y-r>6+1.78&&y+r<clapper)
      }
    }
  }
})

test('copper lanterns keep the lit chamber seated in each scaled pedestal',()=>{
  const scene=new T.Scene(),sites=[[0,0,0,.49],[1,2,4,.99],[-1,3,5,1.31]]
  pathLamps(scene,sites)
  const [heads]=scene.children
  const g=heads.geometry,m=new T.Matrix4()
  g.computeBoundingBox()
  assert.ok(heads.isInstancedMesh&&heads.count===sites.length)
  for(const [i,[x,y,z,s]] of sites.entries()){
    heads.getMatrixAt(i,m)
    const {min,max}=g.boundingBox.clone().applyMatrix4(m)
    assert.ok(min.y<y+.356*s&&min.y>y+.3*s&&max.y<y+.84*s)
    assert.ok(max.x-x<.249*s&&max.z-z<.249*s)
  }
  assert.ok(g.attributes.position.array.every(Number.isFinite))
  assert.ok(g.attributes.color.array.some(c=>c>1))
})

test('every Night Post ring clears the path or water and fits the corresponding catch radius',t=>{
  const scene=sceneFor(t),update=nightMail({scene,solid(){}})
  const s={p:new T.Vector3(),visits:{best:new Map()}}
  const seen=new Set()
  for(const shop of allShops){
    const post=postalRun(shop)
    s.visits.post=post
    for(const [index,target] of post.route.entries()){
      if(seen.has(target))continue
      seen.add(target);post.index=index
      s.p.copy(target)
      update(1,null,s)
      scene.updateMatrixWorld()
      const rings=scene.getObjectsByProperty('name','Night Post · boundary')
      assert.equal(rings.length,2)
      const p=new T.Vector3()
      let outer=0
      for(const ring of rings){
        const pos=ring.geometry.attributes.position,version=pos.version
        for(let i=0;i<pos.count;i++){
          p.fromBufferAttribute(pos,i).applyMatrix4(ring.matrixWorld)
          const gap=p.y-Math.max(elevation(p.x,p.z),waterLevel(p.x,p.z))
          assert.ok(gap>.08&&gap<.12,shop.name)
          outer=Math.max(outer,Math.hypot(p.x-target.x,p.z-target.z))
        }
        update(2,null,s)
        assert.equal(pos.version,version)
      }
      assert.ok(outer<postalRadius(post)&&outer>postalRadius(post)-.02)
    }
  }
  assert.ok(seen.size>32)
})

test('Night Post bells tuck inward beside a pillar and open back out at the next stop',t=>{
  const scene=sceneFor(t),update=nightMail({scene,solid(){}})
  const n=obstacles.length
  t.after(()=>obstacles.length=n)
  const a=new T.Vector3(0,1,10),b=new T.Vector3(6,1,10)
  const post={route:[a,b],index:0}
  const s={p:a.clone(),visits:{post,best:new Map()}}
  obstacles.push({x:1.44,y:1,z:10,r:.34,h:5})
  for(const [index,expected] of [[0,.5],[1,1.59],[0,.5]]){
    post.index=index
    update(1,null,s)
    const bells=scene.getObjectsByProperty('name','Night Post · chime')
    assert.equal(bells.length,3)
    for(const {position:p,scale} of bells){
      assert.ok(Math.abs(Math.hypot(p.x,p.z)-expected)<1e-6)
      assert.equal(scale.x<1,index===0)
    }
  }
})

test('the belfry bell has an inner wall and leaves the swinging clapper free inside it',()=>{
  const scene=new T.Scene(),updates=[]
  belfryBell({scene,updates})
  const bell=scene.children[0],clapper=bell.children[0]
  const ray=new T.Raycaster(),p=new T.Vector3()
  // Look outward from the axis. Back faces of the outer casting cannot
  // stand in for the inside wall on a single-sided material.
  for(const h of [-.38,-.53,-.7,-.867,-.99]){
    ray.set(p.set(bell.position.x,bell.position.y+h,bell.position.z),new T.Vector3(1,0,0))
    scene.updateMatrixWorld()
    const [hit]=ray.intersectObject(bell,false)
    assert.ok(hit&&hit.distance>.2&&hit.distance<.46)
  }
  const pos=clapper.geometry.attributes.position
  for(let i=0;i<60;i++){
    updates[0](i*2*Math.PI/(60*2.34))
    scene.updateMatrixWorld()
    for(let j=0;j<pos.count;j++){
      p.fromBufferAttribute(pos,j).applyMatrix4(clapper.matrixWorld)
      assert.ok(p.y>9.64)
      p.fromBufferAttribute(pos,j).applyMatrix4(clapper.matrix)
      // Lower limits on the open radius at successive shoulders.
      if(p.y<-.957)assert.ok(Math.hypot(p.x,p.z)<.424)
      else if(p.y<-.836)assert.ok(Math.hypot(p.x,p.z)<.327)
      else if(p.y<-.709)assert.ok(Math.hypot(p.x,p.z)<.276)
      else if(p.y<-.378)assert.ok(Math.hypot(p.x,p.z)<.204)
    }
  }
})

test('both downhill corners of each pocket-door sill reach the ground',t=>{
  const scene=sceneFor(t),frame=new T.Matrix4(),corner=new T.Vector3()
  keepsakes({scene,solid(){},foliage:{bush(){}},updates:[]})
  scene.updateMatrixWorld()
  for(const door of doors){
    const root=scene.children.find(o=>o.position.equals(door.p))
    let found=false
    for(const m of root.children.filter(o=>o.isInstancedMesh&&o.geometry.type==='BoxGeometry')){
      for(let i=0;i<m.count;i++){
        m.getMatrixAt(i,frame)
        if(Math.abs(frame.elements[0]-.89)>.001)continue
        found=true
        for(const x of [-.5,.5])for(const z of [-.5,.5]){
          corner.set(x,-.5,z).applyMatrix4(frame).applyMatrix4(m.matrixWorld)
          assert.ok(corner.y<elevation(corner.x,corner.z),door.name)
        }
      }
    }
    assert.ok(found,door.name)
  }
})

test('lanterns keep their lit profile while distant fittings change detail',async()=>{
  const {prepareScenery}=await import('../src/distance.js')
  const scene=new T.Scene(),eye=new T.PerspectiveCamera(60,1,.05,130)
  const sites=Array.from({length:100},(_,i)=>[(i%5)*.17,0,-9-Math.floor(i/50)*46,1])
  pathLamps(scene,sites)
  const near=scene.children[0].geometry,update=prepareScenery(scene)
  update(0,eye)
  const draws=scene.children.filter(o=>o.visible)
  assert.equal(draws.length,2)
  const far=draws.find(o=>o.geometry!==near).geometry
  assert.ok(far.index.count<near.index.count/4)
  for(const draw of draws){
    assert.equal(draw.count,50)
    const g=draw.geometry
    g.computeBoundingBox()
    assert.equal(g.boundingBox.min.y,near.boundingBox.min.y)
    assert.equal(g.boundingBox.max.y,near.boundingBox.max.y)
    assert.ok(g.attributes.color.array.some(c=>c>1))
  }
  eye.position.z=-46
  eye.updateMatrixWorld()
  update(1,eye)
  const visible=scene.children.filter(o=>o.visible)
  assert.equal(visible.length,1)
  assert.equal(visible[0].geometry,near)
  assert.equal(visible[0].instanceMatrix.array[14],-55)
})
