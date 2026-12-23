import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {loom,tiled,reefSkin} from '../src/nacre.js'
import {anemone,fluted,frame,scallop,turret} from '../src/shells.js'
import {leaves} from '../src/reef-page.js'
import {coralBough} from '../src/coral-trees.js'
import {drifts,moonJellies} from '../src/moon-jellies.js'
import {footfalls,glimmer,tideLight} from '../src/tide-light.js'
import {reefCity} from '../src/pearl-details.js'
import {current} from '../src/nacre.js'
import {random} from '../src/art.js'
import {elevation} from '../src/land.js'
import {cityRoutes,pearl,spot,wards} from '../src/isles.js'
import {shell,prisms,floats,keepers,doors,wildlife} from '../src/almanac.js'
import {guestHouses} from '../src/places.js'
import {obstacles} from '../src/motion.js'

const each=(attribute,visit)=>{
  const p=new T.Vector3()
  for(let i=0;i<attribute.count;i++)visit(p.fromBufferAttribute(attribute,i),i)
}
function easel(t){
  const old=Object.getOwnPropertyDescriptor(globalThis,'document')
  const pen=new Proxy({},{get:(o,k)=>o[k]??(()=>pen)})
  globalThis.document={createElement:()=>({getContext:()=>pen})}
  t.after(()=>{
    if(old)Object.defineProperty(globalThis,'document',old)
    else delete globalThis.document
  })
}

test('woven shells are finite, evenly lit across their seam and count each triangle once',()=>{
  const l=loom()
  turret(l,frame(2,1,-3,.4),{sides:7,whorls:4})
  scallop(l,frame(-4,2,1,1,1,.2,.3),{tier:1})
  anemone(l,frame(1,0,1))
  fluted(l,[new T.Vector3(),new T.Vector3(.4,3,0),new T.Vector3(3,5,0)],[.4,.2,.1],{paint:()=>{}})
  const count=l.triangles,g=l.build(),{position,normal,craft,root}=g.attributes
  assert.equal(g.index.count,3*count)
  assert.equal(g.userData.tiers.length,count)
  assert.equal(l.triangles,0)
  each(normal,n=>assert.ok(Math.abs(n.length()-1)<1e-5))
  for(const name of Object.keys(g.attributes))assert.ok(g.attributes[name].array.every(Number.isFinite),name)
  // The first column of the turret lies on its last and shares its light.
  const row=8,m=new T.Vector3(),n=new T.Vector3()
  for(let j=0;j<=9;j++){
    m.fromBufferAttribute(normal,j*row);n.fromBufferAttribute(normal,j*row+row-1)
    assert.ok(m.distanceTo(n)<1e-6)
  }
  // Only what can close is shy, and it closes towards its own mouth.
  let shy=0
  for(let i=0;i<position.count;i++)if(craft.getZ(i)){
    shy++
    assert.ok(Math.hypot(root.getX(i)-1,root.getZ(i)-1)<1e-6)
  }
  assert.ok(shy>150)
})

test('a view is sent every shell inside it in three draws, and the small ones sleep beyond their reach',()=>{
  const l=loom(),rnd=random(5),reach={value:20},parent=new T.Group()
  for(let i=0;i<260;i++)scallop(l,frame(90*rnd()-45,3*rnd(),90*rnd()-45),{flutes:3,rows:2,tier:i%2})
  const g=l.build(),tiers=g.userData.tiers.slice(),cull=tiled(parent,g,reefSkin(),{name:'test',reach})
  // Sorting must not lose or repeat a triangle.
  assert.equal(new Set(Array.from({length:g.index.count/3},(_,i)=>g.index.array.slice(3*i,3*i+3).join())).size,tiers.length)
  const camera=new T.PerspectiveCamera(56,1.6,.1,300),view=new T.Frustum(),p=new T.Vector3()
  let slept=0
  for(const yaw of [0,1.3,2.9,4.4]){
    camera.position.set(4*yaw-8,1.6,3);camera.rotation.y=yaw;camera.updateMatrixWorld()
    cull(camera)
    view.setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    const draws=parent.children.filter(m=>m.visible)
    assert.ok(draws.length&&draws.length<=3)
    const sent=new Uint8Array(g.attributes.position.count)
    for(const {geometry:{drawRange:{start,count},index}} of draws)for(let i=start;i<start+count;i++)sent[index.array[i]]++
    const small=new Uint8Array(sent.length),used=new Uint8Array(sent.length)
    // Large shells fill the front of the sorted index.
    const large=3*tiers.reduce((n,tier)=>n+(tier===0),0)
    for(let i=0;i<g.index.count;i++){used[g.index.array[i]]=1;if(i>=large)small[g.index.array[i]]=1}
    each(g.attributes.position,(q,i)=>{
      if(!used[i])return
      const seen=view.containsPoint(p.copy(q)),far=q.distanceTo(camera.position)
      if(seen&&(!small[i]||far<reach.value))assert.ok(sent[i])
      if(small[i]&&seen&&far>reach.value+16&&!sent[i])slept++
    })
  }
  assert.ok(slept>20)
  // With nothing in sight nothing is sent.
  camera.position.set(0,1,400);camera.rotation.y=Math.PI;camera.updateMatrixWorld();cull(camera)
  assert.ok(parent.children.every(m=>!m.visible))
})

test('coral boughs draw the same hand from the city as the boughs they replace',()=>{
  const calls=[],flower=()=>{calls.push('flower');return 0xffffff},rnd=()=>{calls.push('rnd');return .5}
  const put=[],ctx={far:(...a)=>put.push(a),put:(...a)=>put.push(a),lamps:{light:(...a)=>put.push(a.slice(0,3))}}
  for(let tree=1;tree<6;tree++)for(let bough=0;bough<7;bough++){
    calls.length=0
    coralBough(ctx,{x:0,z:0,u:1.2,top:4,w:.7,scale:1,turn:bough,tree,bough},flower,rnd)
    assert.deepEqual(calls,Array.from({length:18},(_,i)=>i%2?'rnd':'flower'))
  }
  assert.equal(ctx.canopies.length,35)
  // Pearl strings and fans stay above the heads below.
  let low=Infinity
  each(ctx.lace.build().attributes.position,p=>low=Math.min(low,p.y))
  assert.ok(low>1.9)
})

test('every motif of the coral page keeps to its own part of it',()=>{
  const areas=Object.values(leaves)
  for(const [i,[x0,y0,x1,y1]] of areas.entries()){
    assert.ok(x0>=0&&y0>=0&&x1<=1&&y1<=1&&x1>x0&&y1>y0)
    for(const [a0,b0,a1,b1] of areas.slice(i+1))assert.ok(x1<=a0||a1<=x0||y1<=b0||b1<=y0)
  }
})

test('the lantern jellies keep above the streets, below the stars and out of the prism beams',()=>{
  const scene=new T.Group(),jellies=moonJellies(scene),beam=new T.Line3(),at=new T.Vector3(),near=new T.Vector3()
  const sphere=jellies.boundingSphere,seat=new T.Matrix4(),crown=shell.clone().add(new T.Vector3(0,5.05,0))
  for(const [i,[x,z,rx,rz,,size]] of drifts.entries()){
    jellies.getMatrixAt(i,seat)
    assert.ok(Math.hypot(x,z)+Math.max(rx,rz)<pearl.r)
    for(let k=0;k<24;k++){
      const a=k*Math.PI/12,u=pearl.x+x+rx*Math.sin(a),w=pearl.z+z+rz*Math.cos(a)
      // The longest thread hangs three sizes below the rim.
      const y=seat.elements[13]-.42-.16*size,low=y-3.02*size-elevation(u,w)
      assert.ok(low>1.6,`${x},${z}: ${low}`)
      assert.ok(sphere.containsPoint(at.set(u,y+size,w))&&sphere.containsPoint(at.set(u,y-3*size,w)))
      for(const {p} of prisms){
        beam.set(p.clone().add(new T.Vector3(0,2.11,0)),crown).closestPointToPoint(at.set(u,y,w),true,near)
        assert.ok(near.distanceTo(at)>size)
      }
    }
  }
  assert.match(jellies.material.fragmentShader,/^\s*#include <colorspace_fragment>$/m)
})

test('footfalls ring only inside the court, harder on landing, and reuse the oldest ring',()=>{
  const steps=footfalls(shell,6.4),p=new T.Vector3(shell.x+20,0,shell.z)
  const lit=()=>steps.marks.filter(m=>m.z>=0).length
  steps.step(1,p,true,5);assert.equal(lit(),0)
  p.x=shell.x+4
  steps.step(2,p,true,5);assert.equal(lit(),1)
  // Standing still makes no waves.
  for(let i=0;i<60;i++)steps.step(2+i/60,p,true,0)
  assert.equal(lit(),1)
  steps.step(3.1,p,false,5);steps.step(3.6,p,true,5)
  assert.equal(lit(),2)
  assert.ok(steps.marks[1].w>steps.marks[0].w)
  for(let i=0;i<20;i++){p.z+=.7*(i<4?1:-1);if(i>8)break;steps.step(4+i*.2,p,true,5)}
  assert.equal(lit(),steps.marks.length)
})

// Build the whole reef over the real plan of the island, with the streets
// and the places people stop at, but without the rest of the city.
const stops=[shell,...prisms.map(r=>r.p),...floats,...keepers.map(r=>r.p),...doors.map(r=>r.p),...wildlife.map(r=>r.p),
  ...guestHouses.map(r=>r.door),...wards.map(w=>w.p)]
function reef(t){
  easel(t)
  const main=new T.Group(),close=new T.Group(),updates=[];main.add(close)
  const street=(x,z)=>{
    let d=Infinity
    cityRoutes[1].forEach((road,i)=>{for(const p of road)d=Math.min(d,Math.hypot(p.x-x,p.z-z)-(i?1.43:2.04))})
    return d
  }
  // Two trees face each other over the first avenue, and one stands behind.
  const road=cityRoutes[1][0],a=road[40],b=road[41],k=Math.hypot(b.x-a.x,b.z-a.z)
  const canopies=[3.6,-3.6,9].map((d,tree)=>{
    const x=a.x-d*(b.z-a.z)/k,z=a.z+d*(b.x-a.x)/k;return {x,y:elevation(x,z)+4.9,z,hue:0xffffff,tree}
  })
  const ctx={city:pearl,main,close,updates,lamps:{light(){}},street,canopies,
    free:(x,z,r)=>stops.every(p=>Math.hypot(p.x-x,p.z-z)>r+1.43),
    dwellings:[8,9,12].map(j=>{const a=j*Math.PI*2/38,p=spot(pearl,31.3*Math.sin(a),31.3*Math.cos(a));return {...{x:p.x,y:p.y,z:p.z},w:4,h:6.4,angle:a+Math.PI,j}})}
  reefCity(ctx)
  return ctx
}
test('the gardens of the sea floor leave streets, doors and meeting places alone',t=>{
  const before=obstacles.length,{planted,street,main,close,dwellings}=reef(t)
  assert.equal(obstacles.length,before)
  assert.deepEqual([...new Set(planted.map(p=>p.kind))].sort(),['coral','crown','harp','kelp','pool','snail','vent'])
  for(const {x,z,room} of planted){
    assert.ok(street(x,z)>.45&&Math.hypot(x-pearl.x,z-pearl.z)<pearl.r-3)
    for(const p of stops)assert.ok(Math.hypot(p.x-x,p.z-z)>room+1.4)
  }
  // What rises above a paw print beside the road never reaches into it.
  const shells=close.children.find(o=>o.name==='Pearlveil · shells')
  assert.ok(main.getObjectByName('Pearlveil · lantern jellies'))
  let grown=0
  // A house is solid already, so its own lamps and tide marks are not.
  const houses=[...dwellings,...guestHouses.filter(r=>r.city===pearl)]
  const road=cityRoutes[1].flatMap((line,i)=>line.map(p=>[p,i?1.43:2.04]))
  const {position,craft}=shells.geometry.attributes
  each(position,(p,i)=>{
    const h=p.y-elevation(p.x,p.z)
    if(h<.06||h>1.9||houses.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<2.45))return
    grown++
    if(craft.getZ(i))assert.ok(street(p.x,p.z)>-.3)
    else assert.ok(road.every(([q,r])=>Math.hypot(q.x-p.x,q.z-p.z)>r-.1),p.toArray().join())
  })
  assert.ok(grown>4000)
  for(const o of close.children)if(o.isMesh||o.isPoints)for(const [name,a] of Object.entries(o.geometry.attributes))
    assert.ok(a.array.every(Number.isFinite),o.name+' '+name)
})

test('pearl garlands only cross real streets, with room for a leaping fox and the camera',t=>{
  const {garlands,street}=reef(t),p=new T.Vector3()
  assert.ok(garlands.length>0)
  for(const {a,b,mid,sag} of garlands){
    assert.ok(street(mid.x,mid.z)<0)
    for(let i=1;i<20;i++){
      const f=i/20;p.lerpVectors(a,b,f);p.y-=4*sag*f*(1-f)
      assert.ok(p.y-elevation(p.x,p.z)>3)
    }
  }
})

test('the crowns notice Nyx at the same pace on every screen',t=>{
  const {updates}=reef(t),camera=new T.PerspectiveCamera(56,1.6,.1,300),{visitor}=current
  camera.position.set(0,6,-120);camera.updateMatrixWorld()
  const s={p:new T.Vector3(0,3.5,-120),ground:true,vel:new T.Vector3()}
  const walk=fps=>{
    s.p.set(0,3.5,-120)
    // A jump across the map is followed at once.
    visitor.value.set(500,0,0)
    updates[0](walk.now=(walk.now??0)+1/fps,camera,s)
    assert.ok(visitor.value.distanceTo(s.p)<1e-9)
    s.p.x=2
    for(let i=0;i<fps/2;i++)updates[0](walk.now+=1/fps,camera,s)
    return visitor.value.x
  }
  const slow=walk(30),fast=walk(120)
  assert.ok(Math.abs(slow-fast)<.002&&slow>1.6&&slow<2)
})

test('light through water uses real kinds, soft shades and the colour of the screen',()=>{
  const glim=glimmer()
  glim.shaft(new T.Vector3(0,9,0),new T.Vector3(3,0,1),.5,1.5,{strength:.3})
  glim.sheet(1,2,2,(u,t,p)=>p.set(u,0,t))
  const mesh=tideLight(new T.Group(),glim.build(),shell,footfalls(shell,6).marks)
  const {sort}=mesh.geometry.attributes
  for(let i=0;i<sort.count;i++)assert.ok(Number.isInteger(sort.getX(i))&&sort.getX(i)<7)
  assert.ok(mesh.material.transparent&&!mesh.material.depthWrite)
  assert.match(mesh.material.fragmentShader,/^\s*#include <colorspace_fragment>$/m)
  // One word that GLSL keeps for itself is enough to lose the whole mesh.
  const reserved=/\b(?:cast|half|input|output|sample|filter|common|active|resource|patch|shared|smooth)\s*=/
  for(const code of [mesh.material.vertexShader,mesh.material.fragmentShader])assert.doesNotMatch(code,reserved)
})
