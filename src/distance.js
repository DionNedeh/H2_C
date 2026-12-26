import * as T from 'three'
import {fixed,shadowLayer} from './rendering.js'
import {geo} from './art.js'
import {splitBuildings} from './visibility.js'
import {RoomySun,encloses,flatten,layPlanes,meets} from './sun-view.js'

const shadowOnly=new T.MeshBasicMaterial()

// The garden uses world-space instances. Retain their transforms (including
// their wind phase) in both levels of detail. Shadow casters stay in
// independent cells so they can cast into the view from outside it.
const leaves=[()=>new T.OctahedronGeometry(1),24,102]
const lowPlans=new Map([
  [geo.leaf,leaves],[geo.shard,leaves],
  [geo.bud,[()=>new T.SphereGeometry(1,5,3),19,Infinity]],
  [geo.crown,[()=>new T.IcosahedronGeometry(1),23,Infinity]],
  [geo.ring,[()=>new T.TorusGeometry(1,.018,4,26),19,Infinity]],
  [geo.orb,[()=>new T.SphereGeometry(1,9,6),26,Infinity]]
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
  near.renderOrder=far.renderOrder=source.renderOrder
  near.computeBoundingSphere()
  // Allow for the small sway and slightly different silhouette of the
  // replacement geometry. The same conservative bounds work for either.
  near.boundingSphere.radius+=1.25
  far.boundingSphere=near.boundingSphere.clone()
  fixed(near);fixed(far)
  return {near,far,sphere:near.boundingSphere}
}

// For an affine instance each world axis reaches its two extremes at
// opposite corners. Pick those coordinates directly, adding the terms in
// the same order as Box3.applyMatrix4, even for a reflected or sheared mesh.
function instanceBox(box,extent,matrix){
  const e=matrix.elements
  if(e[3]||e[7]||e[11]||e[15]!==1||extent.isEmpty())return box.copy(extent).applyMatrix4(matrix)
  const {min,max}=extent
  for(let i=0;i<3;i++){
    const a=e[i],b=e[i+4],c=e[i+8],d=e[i+12]
    box.min.setComponent(i,a*(a<0?max.x:min.x)+b*(b<0?max.y:min.y)+c*(c<0?max.z:min.z)+d)
    box.max.setComponent(i,a*(a<0?min.x:max.x)+b*(b<0?min.y:max.y)+c*(c<0?min.z:max.z)+d)
  }
}

// A plan without a simpler shape draws the full one, up to its close range.
// Fixed scenery alone is eligible. Keep the existing 19 m detail decisions,
// then test smaller groups against each view. A camera cannot decide which
// offscreen trees, awnings and lamps cast shadows onto a visible street.
function visibleBatches(scene,src,low,close,distant,{cell=2,ordered=false,roomy=false}={}){
  const m=new T.Matrix4(),item=new T.Sphere(),box=new T.Box3()
  const g=src.geometry,finish=g.attributes.finishId
  if(!g.boundingSphere)g.computeBoundingSphere()
  if(!g.boundingBox)g.computeBoundingBox()
  const extent=g.boundingBox.clone()
  if(low){
    if(!low.boundingBox)low.computeBoundingBox()
    extent.union(low.boundingBox)
  }
  const levels=[]
  const sways=!!(g.attributes.bend||g.attributes.sway)||src.userData.rosettes||src.userData.aquatic||src.userData.sways
  // Pack plants and other loose shapes from near to far, so close leaves
  // hide the ones behind before they are lit. Leave buildings alone. Their
  // panels can share a plane, where the last one drawn has to stay on top.
  const layered=roomy&&!ordered&&(low||sways)
  // Preserve the original order of overlapping shelf decorations and
  // atlas layers. Combine adjacent items on the same shelf into one run.
  for(const ids of ordered?[null]:cellsOf(src)){
    const level={near:true,bounds:new T.Sphere()},bins=new Map()
    const length=ordered?src.count:ids.length
    let previous,run=0
    for(let i=0;i<length;i++){
      const id=ordered?i:ids[i]
      src.getMatrixAt(id,m)
      item.copy(g.boundingSphere).applyMatrix4(m)
      level.bounds.union(item)
      const p=item.center
      const location=Math.floor(p.x/cell)*1048576+Math.floor(p.z/cell)*1024+Math.floor(p.y/(cell*1.5))
      if(ordered&&location!==previous)run++
      const key=ordered?run:location
      previous=location
      let bin=bins.get(key)
      if(!bin)bins.set(key,bin={box:new T.Box3(),ids:ordered?null:[],count:0,draw:0,offset:-1,shadow:-1})
      // Include both detail levels and the full wind excursion.
      instanceBox(box,extent,m)
      const margin=sways?.32*m.getMaxScaleOnAxis()+.03:.002
      bin.box.union(box.expandByScalar(margin))
      if(!ordered)bin.ids.push(id)
      bin.count++
    }
    // Ordered fixtures on distant shelves and quays all have full detail.
    // Break long lists into consecutive groups to cull them in bulk
    // without changing the order of overlapping panels.
    const members=[...bins.values()]
    if(ordered&&members.length>32){
      for(let i=0;i<members.length;i+=32)levels.push({near:true,bounds:level.bounds,bins:members.slice(i,i+32)})
    }else{
      level.bins=members
      levels.push(level)
    }
  }
  // Reject whole offscreen neighbourhoods before testing each shelf
  // or flower bed. Use the padded boxes, including all wind motion.
  for(const level of levels)if(level.bins.length>4){
    level.box=new T.Box3()
    for(const bin of level.bins)level.box.union(bin.box)
  }
  const matrices=new Float32Array(src.count*16),colors=new Float32Array(src.count*3)
  const finishes=finish&&new Float32Array(src.count)
  // Ordered runs already occupy consecutive slots. Snapshot the original
  // streams before the visible prefix starts overwriting the source mesh.
  if(ordered){
    matrices.set(src.instanceMatrix.array.subarray(0,matrices.length))
    colors.set(src.instanceColor.array.subarray(0,colors.length))
    if(finish)for(let i=0;i<src.count;i++)finishes[i]=finish.getX(i)
  }
  const color=new T.Color()
  let cursor=0
  const all=levels.flatMap(level=>level.bins),boxes=flatten(all.map(bin=>bin.box))
  for(const [i,bin] of all.entries()){
    const start=cursor
    bin.i=i
    if(ordered)cursor+=bin.count
    else for(const id of bin.ids){
      src.getMatrixAt(id,m);m.toArray(matrices,16*cursor)
      src.getColorAt(id,color);color.toArray(colors,3*cursor)
      if(finish)finishes[cursor]=finish.getX(id)
      cursor++
    }
    bin.matrices=matrices.subarray(16*start,16*cursor)
    bin.colors=colors.subarray(3*start,3*cursor)
    if(finish)bin.finishes=finishes.subarray(start,cursor)
    bin.ids=null
    if(layered)bin.center=bin.box.getCenter(new T.Vector3())
  }
  // The depth pass reads face orientation, cutouts and displacement
  // from the source material, even when it never draws in colour.
  const surface=src.material
  const depthSource=surface.side!==T.FrontSide||surface.shadowSide!=null||surface.alphaTest||
    surface.alphaToCoverage||surface.clipShadows||surface.displacementMap?surface:shadowOnly
  function draw(geometry,depth){
    const batch=new T.InstancedMesh(geometry,depth?depthSource:surface,src.count)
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
    scene.add(fixed(batch))
    return batch
  }
  // What each draw shows, nearest first or in the order of the shelves. From one
  // choice to the next little changes, so each list is kept and only mended.
  const draws=[null,ordered?src:draw(g,false)],lines=[null,[]]
  if(low)draws.push(draw(low,false)),lines.push([])
  const straight=!layered&&!low
  const order=layered?(a,b)=>a.range-b.range||a.i-b.i:(a,b)=>a.i-b.i
  const caster=src.castShadow?draw(g,true):null
  let shadowCount=0
  if(caster){
    // Keep empty shadow streams out of the colour render list.
    caster.layers.set(shadowLayer)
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
  function copy(batch,bin,n){
    batch.instanceMatrix.array.set(bin.matrices,16*n)
    batch.instanceColor.array.set(bin.colors,3*n)
    if(finish)finish.array.set(bin.finishes,n)
    bin.offset=n
  }
  return (p,light,changed,frustum,sun,planes)=>{
    const swept=!!sun?.takes
    let dirty=0,shadows=0,start=Infinity,end=0
    let count=0,first=Infinity,last=0
    for(const level of levels){
      if(changed){
        const d=p.distanceTo(level.bounds.center)
        level.near=d<=close*(light?.745:1)+(level.near?1.7:0)
        level.draw=level.near?1:low&&d<distant?2:0
      }
      level.visible=level.draw&&(!level.box||frustum.intersectsBox(level.box))
      const depth=caster&&!light&&level.near&&(!sun||!level.box||sun.intersectsBox(level.box))
      // Clear offsets once when the whole district leaves both views.
      // Subsequent camera pans can bypass all its individual bins.
      if(!level.visible&&!depth&&!level.active)continue
      level.active=level.visible||depth
      // A neighbourhood fully inside a view needs no tests of its own.
      const whole=level.visible&&level.box&&encloses(frustum,level.box)
      const cast=depth&&(!sun||level.box&&sun.containsBox?.(level.box))
      for(const bin of level.bins){
        if(depth&&(cast||(swept?sun.takes(boxes,bin.i):sun.intersectsBox(bin.box)))){
          if(bin.shadow!==shadows){
            caster.instanceMatrix.array.set(bin.matrices,16*shadows)
            bin.shadow=shadows
            start=Math.min(start,shadows);end=shadows+bin.count
          }
          shadows+=bin.count
        }else if(caster)bin.shadow=-1
        const draw=whole||level.visible&&meets(planes,boxes,bin.i)?level.draw:0
        // The shelves and buildings have a single mesh and are already
        // visited in draw order. Pack them on this walk without sorting.
        if(straight){
          if(draw){
            if(bin.offset!==count){
              copy(draws[1],bin,count)
              first=Math.min(first,count);last=count+bin.count
            }
            count+=bin.count
          }else bin.offset=-1
          continue
        }
        if(bin.draw===draw)continue
        dirty|=bin.draw|draw
        bin.draw=draw;bin.offset=-1
        if(draw)lines[draw].push(bin)
      }
    }
    if(caster)write(caster,shadows,start,end,true)
    if(straight){
      const batch=draws[1]
      if(last||batch.visible&&batch.count!==count)write(batch,count,first,last,false)
      return
    }
    for(let i=1;i<draws.length;i++){
      if(!(dirty&i))continue
      const batch=draws[i],line=lines[i]
      let n=0,first=Infinity,last=0,held=0
      for(const bin of line)if(bin.draw===i){
        if(layered)bin.range=bin.center.distanceToSquared(p)
        line[held++]=bin
      }
      line.length=held
      line.sort(order)
      for(const bin of line){
        if(bin.offset!==n){
          first=Math.min(first,n);last=n+bin.count
          copy(batch,bin,n)
        }
        n+=bin.count
      }
      write(batch,n,first,last,false)
    }
  }
}

// A still camera need not walk all the static bins each frame. Three
// mutates both camera matrices and shadow planes in place. Compare their
// values, including the direction used to sweep offscreen shadow casters.
function staticView(){
  const picked={view:null,sun:null}
  const view=new T.Frustum(),clip=new T.Matrix4(),last=new T.Matrix4()
  const shadow=new T.Frustum(),ray=new T.Vector3()
  let previous,enabled
  return (camera,sun,reset)=>{
    clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    if(!reset&&clip.equals(last)&&previous===sun){
      if(!sun)return
      if(sun.planes&&sun.enabled===enabled&&(!enabled||ray.equals(sun.dir))&&
        shadow.planes.every((p,i)=>p.equals(sun.planes[i])))return
    }
    last.copy(clip)
    previous=sun
    if(sun?.planes){
      shadow.copy(sun)
      enabled=sun.enabled
      if(enabled)ray.copy(sun.dir)
    }
    picked.view=view.setFromProjectionMatrix(clip);picked.sun=sun
    return picked
  }
}

// Nyx walks and looks around almost all the time. Select for a slightly
// larger view and keep that selection until a corner of the real one, or of
// the light box, leaves it. One test covers steps, turns, zoom and resizing.
const corners=[-1,1].flatMap(x=>[-1,1].flatMap(y=>[-1,1].map(z=>new T.Vector3(x,y,z))))
export const spare={metres:.6,turn:T.MathUtils.degToRad(3),light:1.2}
export function roomyView(){
  const picked={view:new T.Frustum(),sun:null}
  const wide=new T.PerspectiveCamera(),light=new RoomySun()
  const clip=new T.Matrix4(),corner=new T.Vector3()
  let previous
  function widen(camera){
    const v=Math.atan(Math.tan(T.MathUtils.degToRad(camera.fov/2))/camera.zoom),h=Math.atan(Math.tan(v)*camera.aspect)
    const pull=spare.metres/Math.sin(Math.min(v,h))
    const up=Math.min(1.5,v+spare.turn),across=Math.min(1.5,h+spare.turn)
    wide.fov=T.MathUtils.radToDeg(2*up)
    wide.aspect=Math.tan(across)/Math.tan(up)
    // The far corners swing out by many metres in a small turn. Nothing
    // packed is anywhere near them, so simply reach well past them.
    wide.near=camera.near;wide.far=2*camera.far
    wide.updateProjectionMatrix()
    wide.quaternion.setFromRotationMatrix(camera.matrixWorld)
    wide.position.set(0,0,pull).applyMatrix4(camera.matrixWorld)
    wide.updateMatrixWorld()
  }
  function covers(camera){
    clip.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse)
    // A view that is not a number, from a window without a size, covers nothing.
    return corners.every(c=>{
      corner.copy(c).applyMatrix4(clip)
      return picked.view.planes.every(p=>p.distanceToPoint(corner)>=0)
    })
  }
  return (camera,sun,reset)=>{
    if(!reset&&previous===sun&&covers(camera)&&(!sun||light.covers(sun)))return
    previous=sun
    widen(camera)
    picked.view.setFromProjectionMatrix(clip.multiplyMatrices(wide.projectionMatrix,wide.matrixWorldInverse))
    if(sun)light.fit(sun,wide,spare.light)
    picked.sun=sun&&light
    return picked
  }
}

// A short row of fine pottery can still contain thousands of triangles.
const costly=o=>o.userData.fixture&&o.count*(o.geometry.index?.count??o.geometry.attributes.position.count)>=6000

// Counter stock and the permanent harbour skyline never change detail.
// A single shelf batch used to draw every bottle on all four walls, even
// for a portrait. Pack only visible clusters, keeping the same full meshes
// and a separate view of the outdoor shadow casters. Both roots use world
// coordinates. Moving fittings on child joints are deliberately excluded.
export function prepareFixtures(root,{indoors=false,minimum=24,roomy=false}={}){
  const packed=[]
  for(const src of [...root.children]){
    if(!src.userData.fixture||src.count<minimum&&!costly(src)||src.material.transparent||src.layers.mask!==1)continue
    if(indoors&&src.castShadow)continue
    packed.push(visibleBatches(root,src,null,Infinity,Infinity,{cell:indoors?.58:2,ordered:true}))
  }
  const select=roomy?roomyView():staticView(),planes=new Float64Array(24)
  let first=true
  return (camera,sun)=>{
    const picked=select(camera,sun,first)
    if(!picked)return
    layPlanes(picked.view,planes);picked.sun?.lay?.()
    for(const pack of packed)pack(camera.position,!sun,first,picked.view,picked.sun,planes)
    first=false
  }
}
export function prepareScenery(scene,{roomy=false}={}){
  const swapped=[],packed=[],cache=new Map()
  for(const source of [...scene.children]){
    if(!source.isInstancedMesh)continue
    const g=source.geometry
    let plan=source.userData.detailPlan||lowPlans.get(g)
    if(g.type==='PlaneGeometry'&&g.attributes.bend&&g.parameters.widthSegments===5){
      plan=[()=>coarsePatch(g,5,6,2,2),22,Infinity]
    }
    if(source.userData.rosettes)plan=[()=>coarsePatch(g,4,6,2,2),25,98]
    if(source.userData.flowers)plan=[()=>coarsePatch(g,15,3,5,2),22,102]
    const fixed=source.userData.architecture||source.userData.aquatic
    const opaque=source.instanceColor&&!source.material.transparent&&source.frustumCulled&&source.layers.mask===1
    // Keep a single small group at full resolution. A sparse batch of
    // ornate fixtures spanning several districts still benefits from LOD.
    // So do wild plants, which stand by the dozen all over an island.
    const spread=plan&&source.count<80&&opaque&&(source.userData.scattered||costly(source))&&Array.from(cellsOf(source)).length>1
    if(!plan||source.count<80&&!spread){
      // Even a few dozen full-resolution lanterns, saucers or gilt rings
      // can cover an entire island. Cull them without changing the mesh.
      // A simpler rock would show, as its faces catch the light differently.
      if(opaque&&(costly(source)||(fixed||g===geo.rock)&&source.count>=80))
        packed.push(visibleBatches(scene,source,null,Infinity,Infinity,{roomy}))
      continue
    }
    const [coarsen,close,distant]=plan
    if(!cache.has(g))cache.set(g,coarsen?.()??null)
    // One small patch needs only one shared matrix and colour buffer
    // between both detail levels. Pack small groups only if they span cells.
    if(opaque&&(spread||source.count>=180||source.castShadow||Array.from(cellsOf(source)).length>1)){
      packed.push(visibleBatches(scene,source,cache.get(g),close,distant,{roomy}))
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
  const select=roomy?roomyView():staticView(),planes=new Float64Array(24)
  let prevLight
  return (t,camera,s,sun)=>{
    const p=camera.position,light=scene.userData.reduced
    const changed=last.distanceToSquared(p)>=.45||light!==prevLight
    // Turns, changes of aspect and zoom can all reveal a cluster in place.
    if(packed.length){
      const picked=select(camera,sun,changed)
      if(picked){
        layPlanes(picked.view,planes);picked.sun?.lay?.()
        for(const pack of packed)pack(p,light,changed,picked.view,picked.sun,planes)
      }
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
