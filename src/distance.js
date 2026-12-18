import * as T from 'three'
import {geo} from './art.js'
import {splitBuildings} from './visibility.js'

// The garden uses world-space instances. Retain their transforms (including
// their wind phase) in both levels of detail. Shadow casters stay in
// independent cells so they can cast into the view from outside it.
const lowPlans=new Map([
  [geo.leaf,[()=>new T.OctahedronGeometry(1),24,63]],
  [geo.bud,[()=>new T.SphereGeometry(1,5,3),27,Infinity]],
  [geo.crown,[()=>new T.IcosahedronGeometry(1),36,Infinity]],
  [geo.ring,[()=>new T.TorusGeometry(1,.018,4,26),30,Infinity]],
  [geo.orb,[()=>new T.SphereGeometry(1,9,6),26,Infinity]],
  [geo.rock,[()=>new T.IcosahedronGeometry(1),26,Infinity]]
])

// Downsample a folded patch, keeping the original UVs at the boundaries.
// Its centerline stays in place, so the atlas never bleeds into another tile.
export function coarsePatch(g,cols,rows,nx,ny){
  const shared=new T.BufferGeometry(),selection=[],index=[]
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
    const x=Math.round(i*cols/nx),y=Math.round(j*rows/ny)
    selection.push(x+y*(cols+1))
    if(i&&j){
      const k=selection.length-1,p=k-nx-1
      index.push(p-1,k-1,p,p,k-1,k)
    }
  }
  for(const [key,attr] of Object.entries(g.attributes)){
    const size=attr.itemSize,data=new attr.array.constructor(size*selection.length)
    let to=0
    for(const v of selection)for(let i=0;i<size;i++)data[to++]=attr.array[size*v+i]
    shared.setAttribute(key,new T.BufferAttribute(data,size,attr.normalized))
  }
  shared.setIndex(index)
  return shared
}

function cellsOf(source){
  const cells=new Map(),data=source.instanceMatrix.array
  for(let i=0;i<source.count;i++){
    const x=data[i*16+12],z=data[i*16+14]
    const key=Math.floor((x+9)/19)*100+Math.floor((z+7)/19)
    if(!cells.has(key))cells.set(key,[])
    cells.get(key).push(i)
  }
  return cells.values()
}
function partition(source,low,ids){
  const near=new T.InstancedMesh(source.geometry,source.material,ids.length)
  const far=new T.InstancedMesh(low,source.material,ids.length)
  const m=new T.Matrix4(),c=new T.Color()
  ids.forEach((id,i)=>{
    source.getMatrixAt(id,m);near.setMatrixAt(i,m)
    if(source.instanceColor){
      source.getColorAt(id,c);near.setColorAt(i,c)
    }
  })
  far.instanceColor=near.instanceColor
  far.instanceMatrix=near.instanceMatrix
  near.castShadow=source.castShadow
  near.receiveShadow=far.receiveShadow=source.receiveShadow
  near.layers.mask=far.layers.mask=source.layers.mask
  near.computeBoundingSphere()
  // Allow for the small sway and slightly different silhouette of the
  // replacement geometry. The same conservative bounds work for either.
  near.boundingSphere.radius+=1.25
  far.boundingSphere=near.boundingSphere.clone()
  return {near,far,sphere:near.boundingSphere}
}

// Opaque flowers, lights and leaves without shadows need only the main
// camera. Keep the existing 19 m detail decisions but test smaller clusters
// within them. Pack each visible detail level into one draw per material.
function visibleBatches(scene,src,low,close,distant){
  const m=new T.Matrix4(),item=new T.Sphere()
  const g=src.geometry
  if(!g.boundingSphere)g.computeBoundingSphere()
  const clusters=[],levels=[]
  const sways=!!g.attributes.bend||src.userData.rosettes
  for(const ids of cellsOf(src)){
    const level={near:true,bounds:new T.Sphere()},bins=new Map()
    levels.push(level)
    for(const id of ids){
      src.getMatrixAt(id,m)
      item.copy(g.boundingSphere).applyMatrix4(m)
      level.bounds.union(item)
      const p=item.center
      const key=Math.floor(p.x/5)*65536+Math.floor(p.z/5)
      if(!bins.has(key))bins.set(key,{level,bounds:new T.Sphere(),ids:[],draw:0,offset:-1})
      const bin=bins.get(key)
      if(sways)item.radius+=.08*m.getMaxScaleOnAxis()
      bin.bounds.union(item)
      bin.ids.push(id)
    }
    clusters.push(...bins.values())
  }
  // Store each cluster contiguously so a changed view only needs bulk
  // array copies. No per-instance matrix work on the animation thread.
  const matrices=new Float32Array(src.count*16),colors=new Float32Array(src.count*3)
  const color=new T.Color()
  let cursor=0
  for(const bin of clusters){
    const start=cursor
    for(const id of bin.ids){
      src.getMatrixAt(id,m);m.toArray(matrices,16*cursor)
      src.getColorAt(id,color);color.toArray(colors,3*cursor)
      cursor++
    }
    bin.count=cursor-start
    bin.matrices=matrices.subarray(16*start,16*cursor)
    bin.colors=colors.subarray(3*start,3*cursor)
    bin.ids=null
  }
  const draws=[null]
  for(const geometry of [g,low]){
    const batch=new T.InstancedMesh(geometry,src.material,src.count)
    batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
    batch.instanceColor=new T.InstancedBufferAttribute(new Float32Array(src.count*3),3).setUsage(T.DynamicDrawUsage)
    batch.receiveShadow=src.receiveShadow
    batch.layers.mask=src.layers.mask
    batch.frustumCulled=false
    batch.visible=false
    draws.push(batch)
    scene.add(batch)
  }
  scene.remove(src)
  return (p,light,changed,frustum)=>{
    if(changed)for(const level of levels){
      const d=p.distanceTo(level.bounds.center)
      level.near=d<=close*(light?.745:1)+(level.near?1.7:0)
      level.draw=level.near?1:d<distant?2:0
    }
    let dirty=0
    for(const bin of clusters){
      const draw=bin.level.draw&&frustum.intersectsSphere(bin.bounds)?bin.level.draw:0
      if(bin.draw===draw)continue
      dirty|=bin.draw|draw
      bin.draw=draw;bin.offset=-1
    }
    // Copy only clusters that changed slot or level. A stationary camera,
    // including wind animation, needs no additional GPU transfers.
    for(let i=1;i<=2;i++){
      if(!(dirty&i))continue
      const batch=draws[i],matrix=batch.instanceMatrix,color=batch.instanceColor
      let n=0,first=Infinity,end=0
      for(const bin of clusters)if(bin.draw===i){
        if(bin.offset!==n){
          first=Math.min(first,n);end=n+bin.count
          matrix.array.set(bin.matrices,16*n)
          color.array.set(bin.colors,3*n)
          bin.offset=n
        }
        n+=bin.count
      }
      batch.count=n;batch.visible=n>0
      if(!end)continue
      // A hidden city can update several times before its next draw.
      // Include any range that Three has not yet sent to the GPU.
      const pending=matrix.updateRanges[0]
      if(pending){
        first=Math.min(first,pending.start/16)
        end=Math.max(end,(pending.start+pending.count)/16)
      }
      for(const attr of [matrix,color]){
        attr.clearUpdateRanges()
        attr.addUpdateRange(first*attr.itemSize,(end-first)*attr.itemSize)
        attr.needsUpdate=true
      }
    }
  }
}
export function prepareScenery(scene){
  splitBuildings(scene)
  const swapped=[],packed=[],cache=new Map()
  for(const source of [...scene.children]){
    if(!source.isInstancedMesh||source.count<80||source.geometry.getAttribute('finishId'))continue
    const g=source.geometry
    let plan=lowPlans.get(g)
    if(g.type==='PlaneGeometry'&&g.attributes.bend&&g.parameters.widthSegments===5){
      plan=[()=>coarsePatch(g,5,6,2,2),29,Infinity]
    }
    if(source.userData.rosettes)plan=[()=>coarsePatch(g,4,6,2,2),25,59]
    if(!plan)continue
    const [coarsen,close,distant]=plan
    if(!cache.has(g))cache.set(g,coarsen())
    if(!source.castShadow&&source.instanceColor&&source.count>=180&&!source.material.transparent&&
      source.frustumCulled&&source.layers.mask===1){
      packed.push(visibleBatches(scene,source,cache.get(g),close,distant))
      continue
    }
    for(const ids of cellsOf(source)){
      const piece=partition(source,cache.get(g),ids)
      scene.add(piece.near,piece.far)
      swapped.push({...piece,close,distant})
    }
    scene.remove(source)
  }
  const last=new T.Vector3(1e5,0,0)
  const frustum=new T.Frustum(),clip=new T.Matrix4()
  let prevLight
  return (t,camera)=>{
    const p=camera.position,light=scene.userData.reduced
    const changed=last.distanceToSquared(p)>=.45||light!==prevLight
    // Turns, changes of aspect and zoom can all reveal a cluster in place.
    if(packed.length){
      frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
      for(const pack of packed)pack(p,light,changed,frustum)
    }
    if(!changed)return
    last.copy(p);prevLight=light
    for(const {near,far,sphere,close,distant} of swapped){
      const d=p.distanceTo(sphere.center)
      const limit=close*(light?.745:1)+(near.visible?1.7:0)
      near.visible=d<=limit
      far.visible=!near.visible&&d<distant
    }
  }
}
