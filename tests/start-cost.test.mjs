import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'

// Three's own ways first. The faster ones replace them for good.
const {clone,computeVertexNormals}=T.BufferGeometry.prototype
const {clone:copyList,applyMatrix4,applyNormalMatrix}=T.BufferAttribute.prototype
const {spline}=await import('../src/forms.js')
const {random}=await import('../src/art.js')
const {patchFaces}=await import('../src/visibility.js')
const {coins}=await import('../src/turf.js')
const {chores,later,meanwhile,spareTime}=await import('../src/chores.js')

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
