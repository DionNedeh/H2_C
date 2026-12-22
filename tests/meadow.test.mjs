import test,{after} from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import * as T from 'three'
import {createPlayer,tau} from '../src/motion.js'
import {installVisits} from '../src/visits.js'
import {newJournal} from '../src/progress.js'
import {prepareDraws} from '../src/rendering.js'
import {lighting} from '../src/light.js'
import {elevation,shore} from '../src/land.js'
import {cities,spot} from '../src/isles.js'
import {parkTrees,moorings} from '../src/vesper.js'
import {random,rgb} from '../src/art.js'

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
const {createGarden}=await import('../src/garden.js'),{lawns}=await import('../src/meadow.js')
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
const light=(a,i)=>a[i*3]+a[i*3+1]+a[i*3+2]
// The street detail of an isle, and the lawn that grows inside it.
const isle=city=>{
  const close=town.userData.streets[cities.indexOf(city)]
  return [close,close.children.find(o=>o.isGroup&&o.children.some(m=>m.geometry?.attributes.bend))]
}

// The meadow as it was first sown, drawn again from its own stream on the
// land as it lies today, and the petals that continue the same stream.
const original=(()=>{
  const rnd=random(8701),pos=[],tint=[],petals=[]
  for(let i=0;i<8840;i++){
    const x=rnd()*82-34,z=rnd()*87-70,d=draw.roadAt(x,z),base=elevation(x,z)
    if(base<-.08||shore(x,z)>.923||d<.06||d>3&&rnd()<.52)continue
    const height=(.109+rnd()*.315)*Math.min(1,d+.32)
    const tip=rgb(0x245769).lerp(rgb(0x90ab7e),.47+.42*Math.sin(x*2.714+z*1.23))
    if(rnd()<.16)tip.set(0x9471b6)
    const low=rgb(0x102939),shade=low.clone().lerp(tip,.32),sun=low.clone().lerp(tip,.62)
    for(let j=0;j<(d<1.6?10:6);j++){
      const a=j*2.4+rnd()*.35,c=Math.cos(a),s=Math.sin(a),h=height*(.51+.867*rnd())
      const r=.021+.176*rnd(),aX=x+r*c,aZ=z+r*s,y=elevation(aX,aZ)-.035,w=.011+rnd()*.023
      const curl=(.19+.86*rnd())*h,lift=h*(.87+.26*rnd())
      pos.push(aX+w*s,y,aZ-w*c,aX-w*s,y,aZ+w*c,aX+.79*w*s+curl*.26*c,y+h*.681,aZ-.79*w*c+curl*.26*s,
        aX-.79*w*s+curl*.26*c,y+h*.67,aZ+.79*w*c+curl*.26*s,aX+curl*c,y+lift,aZ+curl*s)
      for(const col of [low,low,s>c?sun:shade,s>c?shade:sun,tip])tint.push(col.r,col.g,col.b)
    }
  }
  for(let i=0;i<315;i++)petals.push([10*rnd()-5,21*rnd()-11,rnd()*tau,.023+rnd()*.022])
  return {pos:Float32Array.from(pos),tint:Float32Array.from(tint),petals}
})()
const first=original.pos.length/3

test('the first meadow and the petals sown after it stay exactly where they were',()=>{
  const {position}=field.attributes,corners=field.index.array
  assert.ok(first>100000&&position.count>first)
  // The first number that differs, or none.
  const strays=(now,then)=>then.findIndex((n,i)=>n!==now[i])
  assert.equal(strays(position.array,original.pos),-1)
  assert.equal(strays(sown,original.tint),-1)
  let triangles=0
  for(let i=0;i<corners.length;i+=3)if(corners[i]<first)triangles++
  assert.equal(triangles,first*3/5)
  const petals=town.children.find(o=>o.isInstancedMesh&&o.count===315&&o.material.vertexColors)
  const m=new T.Matrix4(),near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' '+b)
  for(const [i,[x,z,turn,size]] of original.petals.entries()){
    petals.getMatrixAt(i,m)
    near(m.elements[12],x);near(m.elements[14],z)
    near(m.elements[0],size*Math.cos(turn));near(m.elements[2],-size*Math.sin(turn))
  }
})

test('the animated meadow builds finite petal transforms and visible grass patches',()=>{
  look(new T.Vector3(0,0,10))
  const petals=town.children.find(o=>o.isInstancedMesh&&o.count===315&&o.material.vertexColors)
  assert.ok(petals.instanceMatrix.array.every(Number.isFinite))
  assert.ok(town.children.some(o=>o.visible&&o.geometry?.attributes.bend&&o.geometry.drawRange.count>0))
})

test('grass reaches the banks, the hills and the strip above the tide',()=>{
  const {position}=field.attributes,parts={west:0,north:0,east:0,shore:0}
  for(let i=first;i<position.count;i+=5){
    const x=position.getX(i),z=position.getZ(i),coast=shore(x,z)
    // A blade stands within a hand of the tuft that was tested.
    assert.ok(coast<1&&(coast>.92||x<-33.8||x>47.8||z<-69.8||z>16.8),[x,z].join())
    // The dial inlaid at each berth stays clear.
    for(const [u,w] of moorings)assert.ok(Math.hypot(x-u,z-w)>2.7,[x,z].join())
    parts[x<-34?'west':z<-70?'north':x>48?'east':'shore']++
  }
  for(const [part,blades] of Object.entries(parts))assert.ok(blades>300,part+' '+blades)
})

test('blades take the shade under a wisteria and the glow of a lamp from the ground',()=>{
  look(new T.Vector3(0,0,10))
  const {position,color}=field.attributes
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
    const center=spot(city,0,0),[close,lawn]=isle(city)
    look(center)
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

test('the tufts of an isle lawn dim under its trees and warm at the foot of its lamps',()=>{
  for(const city of cities){
    const {position,color}=sward(isle(city)[1]).attributes
    // Every root is sown in one colour. Only shade lowers it and only a
    // lamp raises it.
    const root=rgb(lawns[city.id-1].root),sown=root.r+root.g+root.b
    let dim=0,lit=0
    for(let i=0;i<position.count;i+=5){
      const now=light(color.array,i)
      if(now<.8*sown)dim++
      if(now>1.2*sown)lit++
    }
    assert.ok(dim>800,city.name+' dim '+dim)
    assert.ok(lit>100,city.name+' lit '+lit)
  }
})
