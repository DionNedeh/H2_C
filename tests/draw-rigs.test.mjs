import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createPlayer,v} from '../src/motion.js'
import {createNyx} from '../src/nyx.js'
import {resident,orderParcel} from '../src/citizens.js'
import {familiar} from '../src/nightlife.js'
import {prepareDraws,checkFixed} from '../src/rendering.js'
import {queueRig,simplify} from '../src/rig-batches.js'

function paintOnly(t){
  const paint=new Proxy({},{get:(o,k)=>o[k]??(()=>paint)})
  const original=globalThis.document
  globalThis.document={createElement:()=>({getContext:()=>paint})}
  t.after(()=>{if(original)globalThis.document=original;else delete globalThis.document})
}
function checkGroom(root,brush=false){
  let rigid=0,dynamic=0
  root.traverse(o=>{
    if(!o.isMesh||!o.userData.fibres)return
    const {uv,position}=o.geometry.attributes
    if(o.userData.dynamic){
      assert.equal(uv.count,position.count)
      dynamic++
    }else{
      assert.ok(!o.material.map&&!o.material.bumpMap&&!o.material.normalMap)
      assert.equal(uv,undefined)
      rigid++
    }
  })
  assert.ok(rigid>0)
  assert.equal(dynamic>0,brush)
}

test('packed triangles keep their corners, material ranges and last joint across the byte boundary',()=>{
  const triangle=new T.BufferGeometry()
  triangle.setAttribute('position',new T.Float32BufferAttribute([0,0,0, 0,1,0, 0,0,1],3))
  const reversed=triangle.clone().setIndex([2,1,0])
  const first=new T.MeshBasicMaterial(),second=new T.MeshBasicMaterial()
  function pack(n,last=triangle){
    const root=new T.Group()
    for(let i=0;i<n;i++){
      const end=i===n-1,part=new T.Mesh(end?last:triangle,end?second:first)
      part.userData.rigid=true;part.castShadow=true;part.position.x=i
      root.add(part)
    }
    queueRig(root)
    prepareDraws(root)
    root.updateMatrixWorld()
    return root.children
  }
  for(const n of [256,257]){
    const [a,b]=pack(n),{skinIndex}=b.geometry.attributes
    assert.equal(skinIndex.normalized,false)
    assert.equal(skinIndex.array.BYTES_PER_ELEMENT,n===256?1:2)
    assert.equal(a.geometry.index,null)
    assert.equal(b.geometry.index,null)
    assert.deepEqual(a.geometry.drawRange,{start:0,count:3*(n-1)})
    assert.deepEqual(b.geometry.drawRange,{start:3*(n-1),count:3})
    assert.deepEqual(b.getVertexPosition(3*n-1,v()),v(n-1,0,1))
    a.onBeforeShadow()
    assert.deepEqual(a.geometry.drawRange,{start:0,count:3*n})
    a.onAfterShadow()
    assert.deepEqual(a.geometry.drawRange,{start:0,count:3*(n-1)})
    assert.equal(pack(n)[0].geometry.attributes.skinIndex,skinIndex)
  }
  const [mixed]=pack(2,reversed)
  assert.deepEqual([...mixed.geometry.index.array],[0,1,2,5,4,3])
})

test('shared joints keep piece boundaries in shadows and respect different attachment layouts',()=>{
  const triangle=new T.BufferGeometry()
  triangle.setAttribute('position',new T.Float32BufferAttribute([0,0,0, 0,1,0, 0,0,1],3))
  const fabric=new T.MeshBasicMaterial()
  function pack(split){
    const root=new T.Group(),left=new T.Group(),right=new T.Group()
    root.add(left,right)
    for(let i=0;i<4;i++){
      const part=new T.Mesh(triangle,fabric),parent=i<split?left:right
      part.userData.rigid=part.castShadow=true
      if(i===3)part.position.x=.5
      parent.add(part)
    }
    queueRig(root,{shadowCell:.05})
    prepareDraws(root)
    left.position.x=-2;right.position.x=3
    root.updateMatrixWorld()
    const draw=root.children.find(o=>o.isSkinnedMesh)
    assert.deepEqual(draw.skeleton.bones,[left,right,right])
    draw.onBeforeShadow()
    assert.equal(draw.geometry.drawRange.count,12)
    draw.onAfterShadow()
    for(let i=0;i<4;i++)assert.equal(draw.getVertexPosition(3*i,v()).x,i<split?-2:i===3?3.5:3)
    return draw.geometry.attributes.skinIndex
  }
  const a=pack(1),b=pack(2)
  assert.notEqual(a,b)
  assert.equal(pack(1),a)
})

test('a weighted seam can refer to the same four joints in the opposite order',()=>{
  const root=new T.Group(),cloth=new T.MeshStandardMaterial()
  const bones=[-8,-4,4,8].map(x=>{
    const bone=new T.Bone()
    bone.position.x=x;root.add(bone)
    return bone
  })
  const triangle=new T.BufferGeometry()
  triangle.setAttribute('position',new T.Float32BufferAttribute([0,0,0, 0,1,0, 0,0,1],3))
  triangle.setAttribute('skinIndex',new T.Uint8BufferAttribute(Array(3).fill([0,1,2,3]).flat(),4))
  triangle.setAttribute('skinWeight',new T.Float32BufferAttribute(Array(3).fill([.125,.25,.125,.5]).flat(),4))
  for(const order of [bones,[...bones].reverse()]){
    const seam=new T.SkinnedMesh(triangle,cloth)
    seam.userData.rigid=true
    seam.bind(new T.Skeleton(order,order.map(()=>new T.Matrix4())),new T.Matrix4())
    root.add(seam)
  }
  queueRig(root)
  prepareDraws(root)
  root.updateMatrixWorld()
  const draw=root.children.find(o=>o.isSkinnedMesh)
  assert.equal(draw.skeleton.bones.length,4)
  assert.deepEqual(draw.getVertexPosition(0,v()),v(2.5,0,0))
  assert.deepEqual(draw.getVertexPosition(3,v()),v(-2.5,0,0))
})

// Compare the actual posed vertices in each pass. Draw order can change,
// so accumulate spatial moments over the submitted triangles.
function measure(root,depth){
  root.updateMatrixWorld()
  const p=v(),values=new Float64Array(7)
  let draws=0
  root.traverseVisible(o=>{
    if(!o.isMesh||depth&&!o.castShadow)return
    draws++
    const g=o.geometry,range={...g.drawRange}
    if(depth)o.onBeforeShadow()
    const {start,count}=g.drawRange
    const end=Math.min(start+count,g.index?.count??g.attributes.position.count)
    for(let i=start;i<end;i++){
      o.getVertexPosition(g.index?g.index.getX(i):i,p)
      if(o.isSkinnedMesh&&o.boundingSphere)assert.ok(o.boundingSphere.containsPoint(p))
      p.applyMatrix4(o.matrixWorld)
      values[0]++
      values[1]+=p.x;values[2]+=p.y;values[3]+=p.z
      values[4]+=p.x*p.x;values[5]+=p.y*p.y;values[6]+=p.z*p.z
    }
    if(depth)o.onAfterShadow()
    assert.deepEqual(g.drawRange,range)
  })
  return {draws,values}
}
function compare(a,b,reduce=true,passes=[false,true]){
  checkFixed(b)
  for(const depth of passes){
    const original=measure(a,depth),packed=measure(b,depth)
    if(reduce&&!depth)assert.ok(packed.draws<original.draws)
    assert.ok(packed.draws<=original.draws)
    assert.equal(original.values[0],packed.values[0])
    packed.values.forEach((value,i)=>{
      const expected=original.values[i]
      assert.ok(Math.abs(value-expected)<1e-7*Math.max(1,Math.abs(expected)),[depth,i,value,expected].join(' '))
    })
  }
}

// Fill the shadow as the light sees it, in squares the size of one pixel of
// the shadow map.
function outline(root,light,size=.022){
  root.updateMatrixWorld()
  const n=160,map=new Uint8Array(n*n),side=v(0,1,0).cross(light).normalize(),rise=light.clone().cross(side)
  const at=root.getWorldPosition(v()),p=v(),corner=[[0,0],[0,0],[0,0]]
  let triangles=0
  root.traverseVisible(o=>{
    if(!o.isMesh||!o.castShadow)return
    const g=o.geometry,places=new Map()
    o.onBeforeShadow()
    const {start,count}=g.drawRange,end=Math.min(start+count,g.index?.count??g.attributes.position.count)
    for(let i=start;i<end;i+=3){
      for(let k=0;k<3;k++){
        const id=g.index?g.index.getX(i+k):i+k
        if(!places.has(id)){
          o.getVertexPosition(id,p);p.applyMatrix4(o.matrixWorld).sub(at)
          places.set(id,[p.dot(side)/size+n/2,(p.dot(rise)-.8)/size+n/2])
        }
        corner[k]=places.get(id)
      }
      triangles++
      const [[ax,ay],[bx,by],[cx,cy]]=corner,area=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax)
      if(!area)continue
      for(let y=Math.max(0,Math.ceil(Math.min(ay,by,cy)-.5));y<=Math.min(n-1,Math.max(ay,by,cy)-.5);y++)
        for(let x=Math.max(0,Math.ceil(Math.min(ax,bx,cx)-.5));x<=Math.min(n-1,Math.max(ax,bx,cx)-.5);x++){
          const u=((bx-x-.5)*(cy-y-.5)-(by-y-.5)*(cx-x-.5))/area,w=((cx-x-.5)*(ay-y-.5)-(cy-y-.5)*(ax-x-.5))/area
          if(u>=0&&w>=0&&u+w<=1)map[y*n+x]=1
        }
    }
    o.onAfterShadow()
  })
  return {map,triangles}
}

test('Nyx keeps the weighted hems, head and tail through a turn, and the shadow keeps its outline',t=>{
  paintOnly(t)
  const a=createNyx(new T.Group()),b=createNyx(new T.Group()),s=createPlayer()
  prepareDraws(b.root)
  checkGroom(b.root,true)
  for(const [time,stage] of [[.07,0],[.4,5],[.6,12]]){
    s.voyage={stage}
    s.yaw+=.8;s.p.x+=.31;s.vel.set(3,0,-2)
    a.animate(.04,time,s);b.animate(.04,time,s)
    compare(a.root,b.root,true,[false])
    // The low sun of the garden and the lamp above a shop floor.
    for(const light of [v(-.53,.62,.58),v(.2,.95,.24)]){
      const full=outline(a.root,light.normalize()),coarse=outline(b.root,light)
      let area=0,off=0
      full.map.forEach((on,i)=>{area+=on;off+=on!==coarse.map[i]})
      assert.ok(area>1500,'no shadow: '+area)
      assert.ok(off<area*.015,off+' of '+area+' pixels moved')
      assert.ok(coarse.triangles<full.triangles*.55,coarse.triangles+' of '+full.triangles)
    }
  }
})

test('welding keeps joints and sides apart, and gives up rather than mixing them',()=>{
  const build=(joints,shift=0,slot=0)=>{
    // Two small triangles a millimetre apart, and one of ordinary size.
    const at=[0,0,0, .1,0,0, 0,.1,0,  .001,0,0, .101,0,0, .001,.1,0,  0,0,0, .001,0,0, 0,.001,0].map(x=>x+shift)
    const skinIndex=new Uint16Array(36),skinWeight=new Uint8Array(36)
    for(let i=0;i<9;i++){skinIndex[4*i+slot]=joints[i/3|0];skinWeight[4*i+slot]=255}
    return {position:new T.BufferAttribute(new Float32Array(at),3),
      skinIndex:new T.BufferAttribute(skinIndex,4),skinWeight:new T.BufferAttribute(skinWeight,4,true)}
  }
  const index=[0,1,2,3,4,5,6,7,8]
  // The twin is dropped, and so is the triangle smaller than a cell.
  assert.deepEqual(simplify(build([0,0,0]),index,.02),[0,1,2])
  // The same place on another joint may move away from it.
  assert.deepEqual(simplify(build([0,7,0]),index,.02),[0,1,2,3,4,5])
  // A face seen from behind is another face.
  assert.equal(simplify(build([0,0,0]),[0,1,2,3,5,4],.02).length,6)
  // A skirt and two ears need more joints than a hand has fingers.
  assert.deepEqual(simplify(build([0,32,0]),index,.02),[0,1,2,3,4,5])
  assert.deepEqual(simplify(build([31,255,31]),index,.02),[0,1,2,3,4,5])
  assert.equal(simplify(build([0,256,0]),index,.02),null)
  // A hem that hangs from its last joint alone still knows which side it is.
  for(const slot of [1,2,3])assert.deepEqual(simplify(build([12,29,12],0,slot),index,.02),[0,1,2,3,4,5])
  assert.equal(simplify(build([0,0,0],2.7),index,.02),null)
})

test('packed clothing, fur and lashes follow a resident through LOD changes and a parcel handoff',t=>{
  paintOnly(t)
  const create=()=>resident(new T.Group(),'otter',0,0,0,1.1,{variant:1})
  const a=create(),b=create(),s=createPlayer()
  a(0,null);b(0,null)
  prepareDraws(b.root)
  checkGroom(b.root)
  const lashes=new Set()
  b.root.traverse(o=>{if(o.morphTargetInfluences)lashes.add(o.material)})
  assert.ok(lashes.size)
  for(const [i,z] of [3,23,15,2].entries()){
    s.p.z=z
    a(.1*i,s,.7);b(.1*i,s,.7)
    b.root.traverseVisible(o=>{
      if(o.isMesh&&!o.morphTargetInfluences)assert.ok(!lashes.has(o.material))
    })
    compare(a.root,b.root,z<19)
  }
  const first=orderParcel(a.root),second=orderParcel(b.root)
  a(3,s,1,true,0,first);b(3,s,1,true,0,second)
  compare(a.root,b.root)
})

test('a new dye shares the woven geometry but keeps its colours after packing',t=>{
  paintOnly(t)
  const coats=[0,1].map(variant=>{
    const {root}=resident(new T.Group(),'otter',0,0,0,1,{variant})
    const coat=root.getObjectByName('torso').children.find(o=>o.material?.map&&o.material.bumpMap)
    const fabric=coat.material.map
    prepareDraws(root)
    const packed=root.getObjectByName('body').children.find(o=>o.isSkinnedMesh&&o.material.map===fabric)
    return [coat.geometry,packed.geometry]
  })
  for(const [i,base] of coats[0].entries()){
    const dye=coats[1][i]
    assert.equal(base.index,dye.index)
    assert.deepEqual(base.groups,dye.groups)
    for(const [name,attribute] of Object.entries(base.attributes)){
      if(name==='color')assert.notDeepEqual(attribute.array,dye.attributes.color.array)
      else assert.equal(attribute,dye.attributes[name],name)
    }
  }
})

test('the same pose and silhouettes survive a familiar blink and ear tilt',t=>{
  paintOnly(t)
  for(const kind of ['hare','ray']){
    const a=familiar(new T.Group(),kind,1.25),b=familiar(new T.Group(),kind,1.25)
    prepareDraws(b.root)
    a.pose(.79,.73,true);b.pose(.79,.73,true)
    compare(a.root,b.root)
  }
})
