import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'

// Three's own ways first. The faster ones replace them for good.
const {clone,computeVertexNormals}=T.BufferGeometry.prototype
const {clone:copyList,applyMatrix4,applyNormalMatrix}=T.BufferAttribute.prototype
const {spline}=await import('../src/forms.js')
const {batcher,random}=await import('../src/art.js')
const {shaderDraws}=await import('../src/rendering.js')
const {groundGrid,groundSteps,patchFaces,tileGround,tileSurface}=await import('../src/visibility.js')
const {coins}=await import('../src/turf.js')
const {chores,later,meanwhile,spareTime}=await import('../src/chores.js')

test('shader warmup keeps every material and every change of vertex inputs',()=>{
  const g=new T.BoxGeometry(),m=new T.MeshStandardMaterial(),n=m.clone()
  const first=new T.Mesh(g,m),other=new T.Mesh(g,n),same=new T.Mesh(new T.PlaneGeometry(),m)
  const inst=new T.InstancedMesh(g,m,2),tint=new T.InstancedMesh(g,m,1),skin=new T.SkinnedMesh(g,m)
  tint.setColorAt(0,new T.Color())
  const shape=g.clone(),rgba=g.clone()
  shape.morphAttributes.position=[g.attributes.position.clone()]
  rgba.setAttribute('color',new T.BufferAttribute(new Float32Array(4*g.attributes.position.count),4))
  const morph=new T.Mesh(shape,m),alpha=new T.Mesh(rgba,m),group=new T.Mesh(g,[m,n])
  const draws=[first,other,same,inst,inst,tint,skin,skin,first,morph,first,alpha,first,group,other,first]
  assert.deepEqual(shaderDraws(draws),[first,other,inst,tint,skin,first,morph,first,alpha,first,group,other,first])
  assert.deepEqual(shaderDraws([same,first]),[same],'the next canvas gets its own warmup')
})

const slow={clone,computeVertexNormals},swift={clone:T.BufferGeometry.prototype.clone,computeVertexNormals:T.BufferGeometry.prototype.computeVertexNormals}
const slowList={clone:copyList,applyMatrix4,applyNormalMatrix},swiftList={}
for(const k in slowList)swiftList[k]=T.BufferAttribute.prototype[k]
function as(ways,lists,run){
  Object.assign(T.BufferGeometry.prototype,ways);Object.assign(T.BufferAttribute.prototype,lists)
  try{return run()}
  finally{Object.assign(T.BufferGeometry.prototype,swift);Object.assign(T.BufferAttribute.prototype,swiftList)}
}
const told=g=>({type:g.type,parameters:g.parameters,index:g.index&&[g.index.array.constructor.name,...g.index.array],groups:g.groups,
  lists:Object.entries(g.attributes).map(([name,a])=>[name,a.array.constructor.name,a.itemSize,a.normalized,a.usage,a.gpuType,...a.array]),
  morphs:Object.entries(g.morphAttributes).map(([name,l])=>[name,...l.map(a=>[...a.array])]),ball:g.boundingSphere,box:g.boundingBox})

test('shapes are copied, moved and lit as Three does it, to the last bit',()=>{
  const {clone:own}=swift
  assert.notEqual(own,clone);assert.notEqual(swiftList.applyMatrix4,applyMatrix4)
  const rnd=random(41)
  const make=[()=>new T.SphereGeometry(1.3,9,7),()=>new T.TorusGeometry(1,.3,6,11),()=>new T.BoxGeometry(1,2,3),()=>new T.LatheGeometry([new T.Vector2(.1,0),new T.Vector2(1,.5)],8),
    ()=>new T.PlaneGeometry(2,2,5,4),()=>new T.IcosahedronGeometry(1,1),()=>{
      // Paint in bytes, a morph, a hole in the numbers and a corner used twice.
      const g=new T.SphereGeometry(1,6,5),n=g.attributes.position.count
      g.setAttribute('color',new T.BufferAttribute(Uint8Array.from({length:4*n},(_,i)=>i*7&255),4,true))
      g.morphAttributes.position=[g.attributes.position.clone()]
      g.index.array[4]=g.index.array[3];g.addGroup(0,12,1);g.computeBoundingSphere()
      return g
    }]
  for(const build of make)for(let turn=0;turn<6;turn++){
    const matrix=new T.Matrix4().compose(new T.Vector3(rnd()*9,rnd(),-rnd()),new T.Quaternion(rnd(),rnd(),rnd(),rnd()).normalize(),new T.Vector3(rnd()+.1,turn%2?rnd()+.1:-1,rnd()+.1))
    const play=()=>{const g=build().clone();g.applyMatrix4(matrix);const h=g.clone();h.computeVertexNormals();return [told(g),told(h)]}
    assert.deepEqual(play(),as(slow,slowList,play))
  }
  const from=new T.InstancedBufferAttribute(new Float32Array([1,2,3]),3,false,2)
  assert.equal(from.clone().meshPerAttribute,2)
  const g=new T.SphereGeometry(),copy=g.clone()
  copy.attributes.position.array[0]=9;copy.parameters.radius=4
  assert.notEqual(g.attributes.position.array[0],9);assert.equal(g.parameters.radius,1)
})

test('a line through given points runs where the curve of Three does',()=>{
  const rnd=random(7),a=new T.Vector3(),b=new T.Vector3()
  for(let round=0;round<60;round++){
    const points=Array.from({length:2+round%6},()=>new T.Vector3(rnd()*4-2,rnd()*4,rnd()*4-2))
    // Two of them may fall in one place.
    if(round%7===3)points[1].copy(points[0])
    const curve=new T.CatmullRomCurve3(points),line=spline(points)
    for(let i=0;i<=40;i++)for(const ask of ['getPoint','getTangent'])
      assert.deepEqual(line[ask](i/40,a).toArray(),curve[ask](i/40,b).toArray(),`${ask} ${i} of ${points.length} points`)
  }
})

test('growing a batch keeps every transform, tint and finish in placement order',()=>{
  const root=new T.Group(),frame=new T.Matrix4(),batch=batcher(root),put=batch.inFrame(frame)
  const count=77,plain=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),count)
  const part=new T.Object3D(),paint=new T.Color(),ids=[]
  for(let i=0;i<count;i++){
    frame.makeRotationY(.17*i).setPosition(1,i/7,-.3)
    paint.setRGB(i/80,.52,.18)
    const tint=i%3?paint:0xdf8041
    put(i%2?'walnut':'gilt',tint,1,-i,.1,.8,.04,i+1,.2,-.8,i/9)
    part.position.set(1,-i,.1);part.scale.set(.8,.04,i+1);part.rotation.set(.2,-.8,i/9,'YXZ')
    part.updateMatrix()
    plain.setMatrixAt(i,part.matrix.premultiply(frame))
    plain.setColorAt(i,new T.Color(tint))
    ids.push(i%2?2:3)
  }
  batch.flush()
  const [draw]=root.children
  assert.equal(draw.count,count)
  for(const key of ['instanceMatrix','instanceColor'])assert.deepEqual(draw[key].array,plain[key].array)
  assert.deepEqual(draw.geometry.attributes.finishId.array,new Float32Array(ids))
})

test('survey grids retain the translated coordinates, triangles and smooth normals of Three’s planes',()=>{
  // A fractional spacing and a distant origin expose rounding before
  // translation. The larger grid also needs 32-bit vertex addresses.
  for(const [w,d,n,m,x,z] of [[72,72,39,40,106,-13],[136,130,340,325,-2,-29]]){
    const plain=new T.PlaneGeometry(w,d,n,m).rotateX(-Math.PI/2).translate(x,0,z)
    const grid=groundGrid(w,d,n,m,x,z)
    for(const g of [plain,grid]){
      const p=g.attributes.position
      for(let i=0;i<p.count;i++)p.setY(i,Math.sin(p.getX(i))+.3*Math.cos(p.getZ(i)))
      g.computeVertexNormals()
    }
    assert.deepEqual(grid.index.array,plain.index.array)
    for(const key of ['position','normal'])assert.deepEqual(grid.attributes[key].array,plain.attributes[key].array)
  }
})

test('a patch of ground keeps its area and its rim at every step',()=>{
  const columns=23,flat=(p,q,r)=>{
    const [a,b,c]=[p,q,r].map(k=>[k%columns,Math.floor(k/columns)])
    return ((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))/2
  }
  for(const [w,d] of [[20,20],[7,20],[1,1],[13,5]])for(const step of [1,2,4]){
    let area=0
    const edges=new Map()
    patchFaces(columns,2,3,w,d,step,(...f)=>{
      const part=flat(...f)
      assert.ok(part<0,'a face lies on its back')
      area-=part
      f.forEach((p,i)=>{const q=f[(i+1)%3],back=q+'/'+p;if(edges.has(back))edges.delete(back);else edges.set(p+'/'+q,1)})
    })
    assert.equal(area,w*d)
    // What no neighbour shares is the rim, one step of the grid at a time.
    assert.equal(edges.size,2*(w+d),`${w} by ${d} in steps of ${step}`)
  }
})

test('patch sorting preserves overlapping faces, including covered and sparse copies',()=>{
  const root=new T.Group(),g=new T.BufferGeometry(),mesh=new T.Mesh(g)
  const pos=[],mask=[],ids=[],order=[]
  for(let i=0;i<120;i++){
    const x=(i%3)-1,z=(i%5)-2,a=3*i,wet=i%7<3
    pos.push(x,0,z,x+.5,0,z,x,0,z+.5)
    mask.push(1,1,+wet)
    ids.push(a,a+2,a+1)
    order.push({wet,x,z:x?-z:z,a})
  }
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  // A trailing vertex that cannot form another triangle stays outside every run.
  g.setIndex([...ids,1]);root.add(mesh)
  const original=g.index.array,keep=a=>a%2===0
  tileSurface(mesh,1,.1,{mask,height:1},null,{from:10,keep})
  order.sort((a,b)=>a.wet-b.wet||a.x-b.x||a.z-b.z)
  const face=({a})=>[a,a+2,a+1]
  assert.equal(g.index.array,original)
  assert.deepEqual(original,new Uint16Array([...order.flatMap(face),1]))
  assert.equal(root.children[0].geometry.index.array,original)
  const sparse=root.children[1].geometry.index.array
  assert.deepEqual(sparse,new Uint16Array(order.filter(o=>keep(o.a)).flatMap(face)))
  assert.equal(sparse.buffer.byteLength,sparse.byteLength)
})

test('a stable ground selection keeps its draw ranges after the detail margin settles',()=>{
  const root=new T.Group(),g=new T.PlaneGeometry(8,8,8,8).rotateX(-Math.PI/2),mesh=new T.Mesh(g)
  root.add(mesh)
  const mask=Uint8Array.from({length:81},(_,i)=>+(i%9<5))
  const height=groundSteps[0][1]+.4,show=tileGround(mesh,9,{mask,height})
  const eye=new T.OrthographicCamera(-10,10,10,-10,.01,100)
  function count(y){
    eye.position.set(0,y,0);eye.lookAt(0,0,-.01);eye.updateMatrixWorld()
    show(0,eye)
    return root.children.reduce((n,o)=>n+(o.visible?o.geometry.drawRange.count:0),0)
  }
  const above=height+.1
  assert.ok(count(above)<8*4*6)
  assert.equal(count(above),8*4*6)
  let writes=0
  const part=root.children[0].geometry
  part.drawRange=new Proxy(part.drawRange,{set(target,k,v){writes++;target[k]=v;return true}})
  assert.equal(count(above+.01),8*4*6)
  assert.equal(writes,0)
  assert.equal(count(height),8*8*6)
  assert.equal(count(above),8*4*6)
})

test('the sea hides exactly the submerged faces of each level, including partial patches',()=>{
  const eye=new T.OrthographicCamera(-20,20,20,-20,.1,150)
  for(const span of [4,5,20]){
    const root=new T.Group(),g=new T.PlaneGeometry(13,11,13,11).rotateX(-Math.PI/2),land=new T.Mesh(g)
    root.add(land)
    const mask=Uint8Array.from({length:14*12},(_,i)=>+(i%14>i/20))
    const show=tileGround(land,14,{span,mask,height:0})
    const expected=[]
    for(const [step] of groundSteps){
      const dry=[],wet=[]
      for(let x=0;x<13;x+=span){
        const rows=[]
        for(let z=0;z<11;z+=span)rows.push(z)
        for(const z of x/span%2?rows.reverse():rows){
          patchFaces(14,x,z,Math.min(span,13-x),Math.min(span,11-z),step,(a,b,c)=>{
            const list=mask[a]&&mask[b]&&mask[c]?wet:dry
            list.push(a,b,c)
          })
        }
      }
      expected.push(...dry,...wet)
      for(const sign of [1,-1]){
        eye.position.set(0,sign*(step===1?10:80),0);eye.lookAt(0,0,0);eye.updateMatrixWorld()
        show(0,eye)
        const drawn=root.children.filter(o=>o.visible).flatMap(({geometry:{drawRange:{start,count}}})=>[...g.index.array.subarray(start,start+count)])
        assert.deepEqual(drawn,sign>0?dry:dry.concat(wet))
      }
    }
    assert.deepEqual(g.index.array,new Uint32Array(expected))
  }
})

test('a page that can wait is blank until somebody paints it, once',()=>{
  const jobs=[],page=coins(job=>jobs.push(job)),blank=page.version
  // A shade in one channel, and in the next how late it falls.
  assert.ok(page.image.data.every((v,i)=>v===(i%2?255:0)))
  assert.equal(coins(job=>jobs.push(job)),page);assert.equal(jobs.length,1)
  // Whoever needs it now has it now.
  assert.equal(coins(),page)
  const {version}=page
  assert.ok(version>blank&&page.image.data.some((v,i)=>v>0&&i%2===0))
  const painted=page.image.data.slice()
  jobs[0]()
  assert.equal(page.version,version);assert.deepEqual(page.image.data,painted)
})

test('large chores are done under the cover and small ones one at a time after it',async()=>{
  const done=[],idle=globalThis.requestIdleCallback,turns=[]
  globalThis.requestIdleCallback=run=>{turns.push(run)}
  try{
    for(const n of [1,2])meanwhile(()=>{done.push('large '+n)})
    later(()=>{done.push('small 1')});later(async()=>{done.push('small 2');throw Error('no room')});later(()=>{done.push('small 3')})
    let timer=false
    setTimeout(()=>{timer=done.length},0)
    await chores()
    assert.deepEqual(done.splice(0),['large 1','large 2'])
    assert.equal(timer,1,'the page got no turn between two chores')
    let busy=true
    spareTime(()=>busy)
    await turns.shift()();assert.deepEqual(done,[]);busy=false
    await turns.shift()();assert.deepEqual(done,['small 1'])
    // One that fails is lost, and the next still has its turn.
    await assert.rejects(turns.shift()(),/no room/)
    await turns.shift()();assert.deepEqual(done,['small 1','small 2','small 3'])
    meanwhile(()=>{done.push('late')});spareTime()
    await turns.shift()();assert.equal(done.at(-1),'late')
    assert.equal(turns.length,0)
  }finally{globalThis.requestIdleCallback=idle}
})
