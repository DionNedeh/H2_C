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

// Fixed scenery alone is eligible. Keep the existing 19 m detail decisions,
// then test smaller groups against each view. A camera cannot decide which
// offscreen trees, awnings and lamps cast shadows onto a visible street.
function visibleBatches(scene,src,low,close,distant,cell=2,ordered=false){
  const m=new T.Matrix4(),item=new T.Sphere(),box=new T.Box3()
  const g=src.geometry,finish=g.attributes.finishId
  if(!g.boundingSphere)g.computeBoundingSphere()
  if(!g.boundingBox)g.computeBoundingBox()
  const extent=g.boundingBox.clone()
  if(low){
    if(!low.boundingBox)low.computeBoundingBox()
    extent.union(low.boundingBox)
  }
  const clusters=[],levels=[]
  const sways=!!g.attributes.bend||src.userData.rosettes||src.userData.aquatic
  // Preserve the original order of overlapping shelf decorations and
  // atlas layers. Combine adjacent items on the same shelf into one run.
  for(const ids of ordered?[Array.from({length:src.count},(_,i)=>i)]:cellsOf(src)){
    const level={near:true,bounds:new T.Sphere()},bins=new Map()
    levels.push(level)
    let previous,run=0
    for(const id of ids){
      src.getMatrixAt(id,m)
      item.copy(g.boundingSphere).applyMatrix4(m)
      level.bounds.union(item)
      const p=item.center
      const location=Math.floor(p.x/cell)*1048576+Math.floor(p.z/cell)*1024+Math.floor(p.y/(cell*1.5))
      if(ordered&&location!==previous)run++
      const key=ordered?run:location
      previous=location
      if(!bins.has(key))bins.set(key,{level,box:new T.Box3(),ids:[],draw:0,offset:-1,shadow:-1})
      const bin=bins.get(key)
      // Include both detail levels and the full wind excursion.
      box.copy(extent).applyMatrix4(m)
      const margin=sways?.08*m.getMaxScaleOnAxis()+.012:.002
      bin.box.union(box.expandByScalar(margin))
      bin.ids.push(id)
    }
    // Reject whole offscreen neighbourhoods before testing each shelf
    // or flower bed. Use the padded boxes, including all wind motion.
    if(bins.size>4){
      level.box=new T.Box3()
      for(const bin of bins.values())level.box.union(bin.box)
    }
    clusters.push(...bins.values())
  }
  const matrices=new Float32Array(src.count*16),colors=new Float32Array(src.count*3)
  const finishes=finish&&new Float32Array(src.count)
  const color=new T.Color()
  let cursor=0
  for(const bin of clusters){
    const start=cursor
    for(const id of bin.ids){
      src.getMatrixAt(id,m);m.toArray(matrices,16*cursor)
      src.getColorAt(id,color);color.toArray(colors,3*cursor)
      if(finish)finishes[cursor]=finish.getX(id)
      cursor++
    }
    bin.count=cursor-start
    bin.matrices=matrices.subarray(16*start,16*cursor)
    bin.colors=colors.subarray(3*start,3*cursor)
    if(finish)bin.finishes=finishes.subarray(start,cursor)
    bin.ids=null
  }
  function draw(geometry,depth){
    const batch=new T.InstancedMesh(geometry,src.material,src.count)
    batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
    if(!depth){
      batch.instanceColor=new T.InstancedBufferAttribute(new Float32Array(src.count*3),3).setUsage(T.DynamicDrawUsage)
      if(finish)finish.setUsage(T.DynamicDrawUsage)
    }
    batch.receiveShadow=!depth&&src.receiveShadow
    batch.name=src.name
    batch.renderOrder=src.renderOrder
    batch.layers.mask=src.layers.mask
    batch.frustumCulled=false
    batch.visible=false
    scene.add(batch)
    return batch
  }
  const draws=[null,ordered?src:draw(g,false)]
  if(low)draws.push(draw(low,false))
  const caster=src.castShadow?draw(g,true):null
  let shadowCount=0
  if(caster){
    // Three visits the same object for the shadow and colour passes.
    // Enable this matrix stream only while drawing the depth map.
    caster.castShadow=true
    caster.count=0
    caster.onBeforeShadow=()=>{caster.count=shadowCount}
    caster.onAfterShadow=()=>{caster.count=0}
  }
  if(ordered){
    // Keep the full bound and object ID for stable opaque depth sorting.
    src.computeBoundingSphere()
    src.castShadow=false
    src.visible=false
    for(const attr of [src.instanceColor,src.instanceMatrix,finish])if(attr)attr.setUsage(T.DynamicDrawUsage)
  }else scene.remove(src)
  function write(batch,n,first,end,depth){
    batch.visible=n>0
    if(depth)shadowCount=n
    else batch.count=n
    if(!end)return
    const matrix=batch.instanceMatrix
    // Include changes that a hidden city hasn't uploaded yet.
    const pending=matrix.updateRanges[0]
    if(pending){
      first=Math.min(first,pending.start/16)
      end=Math.max(end,(pending.start+pending.count)/16)
    }
    for(const attr of [matrix,batch.instanceColor,depth?null:finish]){
      if(!attr)continue
      attr.clearUpdateRanges()
      attr.addUpdateRange(first*attr.itemSize,(end-first)*attr.itemSize)
      attr.needsUpdate=true
    }
  }
  return (p,light,changed,frustum,sun)=>{
    for(const level of levels){
      if(changed){
        const d=p.distanceTo(level.bounds.center)
        level.near=d<=close*(light?.745:1)+(level.near?1.7:0)
        level.draw=level.near?1:d<distant?2:0
      }
      level.visible=level.draw&&(!level.box||frustum.intersectsBox(level.box))
    }
    let dirty=0,shadows=0,start=Infinity,end=0
    for(const bin of clusters){
      if(caster){
        if(!light&&bin.level.near&&(!sun||sun.intersectsBox(bin.box))){
          if(bin.shadow!==shadows){
            caster.instanceMatrix.array.set(bin.matrices,16*shadows)
            bin.shadow=shadows
            start=Math.min(start,shadows);end=shadows+bin.count
          }
          shadows+=bin.count
        }else bin.shadow=-1
      }
      const draw=bin.level.visible&&frustum.intersectsBox(bin.box)?bin.level.draw:0
      if(bin.draw===draw)continue
      dirty|=bin.draw|draw
      bin.draw=draw;bin.offset=-1
    }
    if(caster)write(caster,shadows,start,end,true)
    for(let i=1;i<draws.length;i++){
      if(!(dirty&i))continue
      const batch=draws[i]
      let n=0,first=Infinity,last=0
      for(const bin of clusters)if(bin.draw===i){
        if(bin.offset!==n){
          first=Math.min(first,n);last=n+bin.count
          batch.instanceMatrix.array.set(bin.matrices,16*n)
          batch.instanceColor.array.set(bin.colors,3*n)
          if(finish)finish.array.set(bin.finishes,n)
          bin.offset=n
        }
        n+=bin.count
      }
      write(batch,n,first,last,false)
    }
  }
}

// Counter stock and the permanent harbour skyline never change detail.
// A single shelf batch used to draw every bottle on all four walls, even
// for a portrait. Pack only visible clusters, keeping the same full meshes
// and a separate view of the outdoor shadow casters. Both roots use world
// coordinates. Moving fittings on child joints are deliberately excluded.
export function prepareFixtures(root,indoors=false){
  const packed=[]
  for(const src of [...root.children]){
    if(!src.userData.fixture||src.count<24||src.material.transparent||src.layers.mask!==1)continue
    if(indoors&&src.castShadow)continue
    packed.push(visibleBatches(root,src,null,Infinity,Infinity,indoors?.58:2,true))
  }
  const view=new T.Frustum(),clip=new T.Matrix4()
  let first=true
  return (camera,sun)=>{
    view.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    for(const pack of packed)pack(camera.position,!sun,first,view,sun)
    first=false
  }
}
export function prepareScenery(scene){
  const swapped=[],packed=[],cache=new Map()
  for(const source of [...scene.children]){
    if(!source.isInstancedMesh)continue
    const g=source.geometry
    let plan=lowPlans.get(g)
    if(g.type==='PlaneGeometry'&&g.attributes.bend&&g.parameters.widthSegments===5){
      plan=[()=>coarsePatch(g,5,6,2,2),29,Infinity]
    }
    if(source.userData.rosettes)plan=[()=>coarsePatch(g,4,6,2,2),25,59]
    if(source.userData.flowers)plan=[()=>coarsePatch(g,15,3,5,2),22,63]
    const fixed=source.userData.architecture||source.userData.aquatic
    const opaque=source.instanceColor&&!source.material.transparent&&source.frustumCulled&&source.layers.mask===1
    if(!plan||source.count<80){
      // Even a few dozen full-resolution lanterns, saucers or gilt rings
      // can cover an entire island. Cull them without changing the mesh.
      const costly=source.userData.fixture&&source.count*(g.index?.count??g.attributes.position.count)>=6000
      if(opaque&&(costly||fixed&&source.count>=80))
        packed.push(visibleBatches(scene,source,null,Infinity,Infinity))
      continue
    }
    const [coarsen,close,distant]=plan
    if(!cache.has(g))cache.set(g,coarsen())
    // One small patch needs only one shared matrix and colour buffer
    // between both detail levels. Pack small groups only if they span cells.
    if(opaque&&(source.count>=180||source.castShadow||Array.from(cellsOf(source)).length>1)){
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
  splitBuildings(scene)
  const last=new T.Vector3(1e5,0,0)
  const frustum=new T.Frustum(),clip=new T.Matrix4()
  let prevLight
  return (t,camera,s,sun)=>{
    const p=camera.position,light=scene.userData.reduced
    const changed=last.distanceToSquared(p)>=.45||light!==prevLight
    // Turns, changes of aspect and zoom can all reveal a cluster in place.
    if(packed.length){
      frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
      for(const pack of packed)pack(p,light,changed,frustum,sun)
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
