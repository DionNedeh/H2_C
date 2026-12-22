import test,{after} from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import * as T from 'three'
import {createPlayer,obstacles,tau} from '../src/motion.js'
import {installVisits} from '../src/visits.js'
import {newJournal} from '../src/progress.js'
import {prepareDraws} from '../src/rendering.js'
import {lighting} from '../src/light.js'
import {shore} from '../src/land.js'
import {cities,spot} from '../src/isles.js'
import {parkTrees,moorings} from '../src/vesper.js'
import {rgb} from '../src/art.js'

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
const {createGarden}=await import('../src/garden.js'),{lawns,lawn}=await import('../src/meadow.js')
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

// A blade stands where its two root vertices meet the turf.
const foot=(position,i)=>[(position.getX(i)+position.getX(i+1))/2,(position.getZ(i)+position.getZ(i+1))/2]
// The paving of an isle is a square grid. What it holds is read here between
// its vertices, as it is drawn.
function ground(city,name){
  const floor=town.children.find(o=>o.name===city.name).children.find(o=>o.geometry?.attributes.street)
  const {[name]:held,position}=floor.geometry.attributes
  const row=Math.sqrt(held.count),x0=position.getX(0),z0=position.getZ(0)
  const dx=position.getX(1)-x0,dz=position.getZ(row)-z0,at=(i,j)=>held.getX(j*row+i)
  return (x,z)=>{
    const u=(x-x0)/dx,w=(z-z0)/dz,i=Math.floor(u),j=Math.floor(w),f=u-i,g=w-j
    return (at(i,j)*(1-f)+at(i+1,j)*f)*(1-g)+(at(i,j+1)*(1-f)+at(i+1,j+1)*f)*g
  }
}
// The first meadow ends at this vertex, and the grass sown later begins.
const first=125900

test('the first meadow and the petals sown after it stay exactly where they were',()=>{
  const {position}=field.attributes,corners=field.index.array
  const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,a+' '+b)
  // One draw more or less in the first sowing moves its last tuft, the
  // tuft after it and every petal, which continue the same stream.
  const stands=(i,x,z)=>{
    const [u,w]=foot(position,i)
    near(u,x);near(w,z)
  }
  stands(0,4.391336,-4.941402)
  stands(first-5,6.393753,-13.21311)
  stands(first,-33.914637,-55.331882)
  let triangles=0
  for(let i=0;i<corners.length;i+=3)if(corners[i]<first)triangles++
  assert.equal(triangles,first*3/5)
  const petals=town.children.find(o=>o.isInstancedMesh&&o.count===315&&o.material.vertexColors)
  const m=new T.Matrix4()
  for(const [i,x,z,turn,size] of [[0,-1.034239,-9.11217,2.984125,.040646],[314,-3.66836,-9.694718,-.507309,.028029]]){
    petals.getMatrixAt(i,m)
    near(m.elements[12],x);near(m.elements[14],z)
    near(m.elements[0],size*Math.cos(turn));near(m.elements[2],-size*Math.sin(turn))
  }
})

test('the animated meadow builds finite petal transforms and visible grass patches',()=>{
  look(new T.Vector3(0,0,10))
  const petals=town.children.find(o=>o.isInstancedMesh&&o.count===315&&o.material.vertexColors)
  assert.ok(petals.instanceMatrix.array.every(Number.isFinite))
  // The leaves of the trees bend in the wind as well. A patch of the meadow
  // is told by the blades it shares with the rest.
  assert.ok(town.children.some(o=>o.visible&&o.geometry?.attributes.bend===field.attributes.bend&&o.geometry.drawRange.count>0))
})

test('grass reaches the banks, the hills and the strip above the tide',()=>{
  const {position}=field.attributes,parts={west:0,north:0,east:0,shore:0}
  for(let i=first;i<position.count;i+=5){
    const x=position.getX(i),z=position.getZ(i),coast=shore(x,z)
    // A blade stands within a hand of the tuft that was tested.
    assert.ok(coast<1&&(coast>.92||x<-33.8||x>47.8||z<-69.8||z>16.8),[x,z].join())
    // The dial inlaid at each berth stays clear, and so does every path.
    for(const [u,w] of moorings)assert.ok(Math.hypot(x-u,z-w)>2.7,[x,z].join())
    assert.ok(draw.roadAt(x,z)>0,[x,z].join())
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

test('the tufts of an isle lawn keep off the slate, the things that stand on it and the boles',()=>{
  for(const [k,city] of cities.entries()){
    const {position}=sward(isle(city)[1]).attributes,street=ground(city,'street')
    // An orchard tree is told from the other obstacles by the height it
    // has for its girth.
    const tall=k?4.66:4.01
    const boles=obstacles.filter(o=>Math.hypot(o.x-city.x,o.z-city.z)<city.r&&Math.abs(o.h-.63-tall*o.r/.366)<1e-9)
    assert.equal(boles.length,14)
    for(let i=0;i<position.count;i+=5){
      // A blade stands within a hand of its tuft, and the paving is read
      // between vertices that lie farther apart than that.
      const [x,z]=foot(position,i),at=city.name+' '+x.toFixed(2)+', '+z.toFixed(2)
      assert.ok(street(x,z)>-.25,at)
      for(const o of obstacles)assert.ok(Math.hypot(x-o.x,z-o.z)>o.r-.34,at)
      for(const o of boles)assert.ok(Math.hypot(x-o.x,z-o.z)>.26,at)
    }
  }
})

test('the tufts of an isle lawn dim under its trees and warm in the lamplight of their ground',()=>{
  for(const city of cities){
    const {position,color}=sward(isle(city)[1]).attributes
    // Every root is sown in one colour. Only shade lowers it and only a
    // lamp raises it.
    const root=rgb(lawns[city.id-1].root),sown=root.r+root.g+root.b
    const lamp=ground(city,'lamp'),lanterns=town.userData.lanterns.filter(p=>Math.hypot(p.x-city.x,p.z-city.z)<city.r+4)
    let dim=0,lit=0,rim=0
    for(let i=0;i<position.count;i+=5){
      const now=light(color.array,i)
      if(now<.8*sown)dim++
      if(now>1.2*sown)lit++
      // The pool drawn at a lamp's foot ends 1.4 m out. The light the ground
      // keeps reaches farther, and so does the warmth of the blades.
      const [x,z]=foot(position,i)
      if(now>1.1*sown&&lamp(x,z)>.1&&lanterns.every(p=>Math.hypot(p.x-x,p.z-z)>1.45))rim++
    }
    assert.ok(dim>800,city.name+' dim '+dim)
    assert.ok(lit>100,city.name+' lit '+lit)
    assert.ok(rim>100,city.name+' rim '+rim)
  }
})

test('an isle lawn sinks its far blades and leaves out the patches beyond their reach',()=>{
  const compiled=material=>{
    const shader={uniforms:{},vertexShader:'#include <begin_vertex>'}
    material.onBeforeCompile(shader)
    return shader
  }
  const p=new T.Vector3(),view=new T.Frustum(),clip=new T.Matrix4()
  for(const city of cities){
    const lawn=isle(city)[1],{attributes:{position},index}=sward(lawn)
    const blades=lawn.children[0].material,{uniforms,vertexShader}=compiled(blades)
    const sunk=vertexShader.match(/transformed\.y-=([.\d]+)\*smoothstep\(([.\d]+)\*reach,reach,distance\(transformed,cameraPosition\)\);/)
    assert.ok(sunk,vertexShader)
    // At its reach a blade is wholly under its turf.
    let tallest=0
    for(let i=0;i<position.count;i+=5)tallest=Math.max(tallest,position.getY(i+4)-position.getY(i))
    assert.ok(tallest>.2&&tallest<+sunk[1]&&+sunk[2]<1,city.name+' '+tallest)
    const drawn=()=>{
      const shown=new Uint8Array(index.count/3)
      let far=0,count=0,gone=Infinity
      for(const m of lawn.children){
        if(!m.visible)continue
        const {start,count:n}=m.geometry.drawRange
        for(let i=start;i<start+n;i+=3,count++){
          shown[i/3]=1
          far=Math.max(far,eye.position.distanceTo(p.fromBufferAttribute(position,index.getX(i))))
        }
      }
      // The nearest blade in view that is not drawn.
      view.setFromProjectionMatrix(clip.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse))
      for(let i=0;i<index.count;i+=3){
        if(shown[i/3]||!view.containsPoint(p.fromBufferAttribute(position,index.getX(i))))continue
        gone=Math.min(gone,eye.position.distanceTo(p))
      }
      return {far,count,gone}
    }
    // From the rim, looking across the isle. A patch is seven metres wide
    // and stays while any of it is within reach, so that no blade in view
    // goes before it has sunk.
    const rim=spot(city,0,0).add(new T.Vector3(0,0,31))
    look(rim,Math.PI)
    const high=drawn()
    assert.equal(uniforms.reach.value,44)
    assert.ok(high.count>3000&&high.count<index.count/3&&high.far<54,city.name+' '+high.count+' '+high.far)
    assert.ok(high.gone>44&&high.gone<54,city.name+' '+high.gone)
    town.userData.reduced=true
    look(rim,Math.PI)
    const low=drawn()
    town.userData.reduced=false
    assert.equal(uniforms.reach.value,28)
    assert.ok(low.count>1500&&low.count<high.count&&low.far<38,city.name+' '+low.count+' '+low.far)
    assert.ok(low.gone>28&&low.gone<38,city.name+' '+low.gone)
    look(rim,Math.PI)
  }
  // The meadow has no reach, and a program of its own to stay that way.
  const meadow=town.children.find(o=>o.isMesh&&o.geometry.attributes.bend&&o.geometry.index.count>9000).material
  const lawnBlades=isle(cities[0])[1].children[0].material
  assert.notEqual(meadow.customProgramCacheKey(),lawnBlades.customProgramCacheKey())
  assert.doesNotMatch(compiled(meadow).vertexShader,/reach/)
})

test('a tuft sown in a root or a bole is left out and every other tuft keeps its hand',()=>{
  const city=cities[0],roots=[]
  for(let k=0;k<16;k++){
    const a=k*tau/16,c=Math.cos(a),s=Math.sin(a)
    roots.push([city.x+6*c,city.z+6*s,city.x+7.2*c,city.z+7.2*s])
  }
  const grown=roots=>{
    const close=new T.Group()
    lawn({city,close,street:()=>9,free:()=>true,lamps:{pools:[]},roots})
    return close.children[0].children[0].geometry.attributes.position.array
  }
  const plain=grown([]),kept=grown(roots)
  const along=(x,z,[ax,az,bx,bz])=>{
    const ux=bx-ax,uz=bz-az,f=Math.min(1,Math.max(0,((x-ax)*ux+(z-az)*uz)/(ux*ux+uz*uz)))
    return Math.hypot(x-ax-f*ux,z-az-f*uz)
  }
  let at=0,out=0
  for(let i=0;i<plain.length;i+=15){
    let same=true
    for(let k=0;k<15;k++)same&&=plain[i+k]===kept[at+k]
    if(same){at+=15;continue}
    // A blade left out grew from a tuft in a root, within a hand of it.
    const x=(plain[i]+plain[i+3])/2,z=(plain[i+2]+plain[i+5])/2
    assert.ok(roots.some(root=>along(x,z,root)<.66),[x,z].join())
    out++
  }
  assert.equal(at,kept.length)
  assert.ok(out>40,'left out '+out)
  for(let i=0;i<kept.length;i+=15){
    const x=(kept[i]+kept[i+3])/2,z=(kept[i+2]+kept[i+5])/2
    for(const [ax,az] of roots)assert.ok(Math.hypot(x-ax,z-az)>.26,[x,z].join())
  }
})
