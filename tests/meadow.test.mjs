import test,{after} from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import * as T from 'three'
import {createPlayer} from '../src/motion.js'
import {installVisits} from '../src/visits.js'
import {newJournal} from '../src/progress.js'
import {prepareDraws} from '../src/rendering.js'
import {lighting} from '../src/light.js'
import {shore} from '../src/land.js'
import {cities,spot} from '../src/isles.js'
import {parkTrees,moorings} from '../src/vesper.js'

// One full outdoor world, built as in the game but without its pictures.
const pictures=registerHooks({load(url,context,next){
  return url.endsWith('.png')?{format:'module',source:'export default ""',shortCircuit:true}:next(url,context)
}})
const old=Object.getOwnPropertyDescriptor(globalThis,'document')
const brush=new Proxy({measureText:text=>({width:text.length*8.75})},{get:(o,k)=>o[k]??(()=>brush)})
globalThis.document={createElement:()=>({getContext:()=>brush})}
T.TextureLoader.prototype.load=()=>new T.Texture()
after(()=>{
  if(old)Object.defineProperty(globalThis,'document',old)
  else delete globalThis.document
})
const {createGarden}=await import('../src/garden.js')
pictures.deregister()
const scene=new T.Scene(),town=new T.Group();scene.add(town)
const lights=lighting(scene),draw=createGarden(town),s=createPlayer(),eye=new T.PerspectiveCamera(56,16/9,.075,418)
installVisits(s);s.journal=newJournal();prepareDraws(scene)
let time=0
function look(p,yaw=0){
  s.p.copy(p)
  eye.position.set(p.x-5*Math.sin(yaw),p.y+2.4,p.z-5*Math.cos(yaw));eye.lookAt(p.x,p.y+1.2,p.z);eye.updateMatrixWorld()
  draw(time+=1/60,eye,s,lights.prepareSun(s.p,false,!town.userData.reduced,eye))
}
// Every patch of a sward shares its vertices. Five make a blade: two at the
// root, two halfway up and the tip.
const sward=parent=>parent.children.find(o=>o.isMesh&&o.geometry.attributes.bend&&o.geometry.index.count>9000).geometry
const field=sward(town),sown=Float32Array.from(field.attributes.color.array)
const first=125900
const sum=(array,from=0,to=array.length)=>{let n=0;for(let i=from;i<to;i++)n+=array[i];return n}

test('the first meadow and the petals sown after it stay exactly where they were',()=>{
  const {position}=field.attributes,corners=field.index.array
  assert.ok(position.count>first)
  assert.equal(sum(position.array,0,first*3).toFixed(3),'-2231328.906')
  let triangles=0
  for(let i=0;i<corners.length;i+=3)if(corners[i]<first)triangles++
  assert.equal(triangles,75540)
  // The petals continue the stream that placed those blades.
  const petals=town.children.find(o=>o.isInstancedMesh&&o.count===315&&o.material.vertexColors)
  assert.equal(sum(petals.instanceMatrix.array).toFixed(4),'190.6980')
})

test('grass reaches the banks, the hills and the strip above the tide',()=>{
  const {position}=field.attributes,parts={west:0,north:0,east:0,shore:0}
  for(let i=first;i<position.count;i+=5){
    const x=position.getX(i),z=position.getZ(i),tide=shore(x,z)
    // A blade stands within a hand of the tuft that was tested.
    assert.ok(tide<1&&(tide>.92||x<-33.8||x>47.8||z<-69.8||z>16.8),[x,z].join())
    // The dial inlaid at each berth stays clear.
    for(const [u,w] of moorings)assert.ok(Math.hypot(x-u,z-w)>2.7,[x,z].join())
    parts[x<-34?'west':z<-70?'north':x>48?'east':'shore']++
  }
  for(const [part,blades] of Object.entries(parts))assert.ok(blades>300,part+' '+blades)
})

test('blades take the shade under a wisteria and the glow of a lamp from the ground',()=>{
  look(new T.Vector3(0,0,10))
  const {position,color}=field.attributes
  const light=(a,i)=>a[i*3]+a[i*3+1]+a[i*3+2]
  let shaded=0
  for(const [x,z,size] of parkTrees){
    let before=0,after=0
    for(let i=4;i<position.count;i+=5){
      if(Math.hypot(position.getX(i)-x,position.getZ(i)-z)>1.2*size)continue
      before+=light(sown,i);after+=light(color.array,i)
    }
    if(!before)continue
    assert.ok(after<.7*before,'tree at '+[x,z])
    shaded++
  }
  assert.ok(shaded>5)
  let warmed=0,plain=0
  for(let i=4;i<position.count;i+=5){
    const x=position.getX(i),z=position.getZ(i)
    const near=town.userData.lanterns.reduce((d,p)=>Math.min(d,Math.hypot(p.x-x,p.z-z)),9)
    // The root warms too, but stays below the blade above it.
    if(near<.7&&color.array[i*3]>sown[i*3]+.08&&color.array[i*3-12]>sown[i*3-12]+.04
      &&color.array[i*3-12]<color.array[i*3])warmed++
    if(near>8&&light(color.array,i)===light(sown,i))plain++
  }
  assert.ok(warmed>400,'warmed '+warmed)
  assert.ok(plain>4000,'plain '+plain)
})

test('each isle lawn is a group of its own that sleeps before the streets around it',()=>{
  for(const city of cities){
    const main=town.getObjectByName(city.name),center=spot(city,0,0)
    look(center)
    const close=main.children.find(o=>o.children.some(m=>m.geometry?.attributes.density))
    const lawn=close.children.find(o=>o.isGroup&&o.children.some(m=>m.geometry?.attributes.bend))
    const {position}=sward(lawn).attributes
    assert.ok(position.count>50000&&position.count<70000,city.name+' '+position.count)
    for(let i=0;i<position.count;i+=5){
      assert.ok(Math.hypot(position.getX(i)-city.x,position.getZ(i)-city.z)<33.5)
    }
    const drawn=()=>lawn.visible&&lawn.children.some(m=>m.visible&&m.geometry.drawRange.count>0)
    assert.ok(drawn())
    for(const m of lawn.children)assert.equal(m.renderOrder,0)
    look(center.clone().add(new T.Vector3(0,0,60)),Math.PI)
    assert.ok(close.parent&&close.visible&&!lawn.visible)
    look(center.clone().add(new T.Vector3(0,0,50)),Math.PI)
    assert.ok(drawn())
  }
})
