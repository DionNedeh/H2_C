import * as T from 'three'
import {fixed} from './rendering.js'

// Static, indexed surfaces in world space. Share all vertex attributes,
// including smoothed normals at the seams. Sort just the triangles into
// neighbouring patches once, then submit contiguous visible runs without
// changing a GPU buffer as the camera moves. A surface with a reach leaves
// out the patches that lie wholly beyond it.
export function tileSurface(mesh,size,wind=0,cover=null,reach=null){
  const {geometry:g,parent}=mesh,position=g.attributes.position
  const groups=new Map(),index=g.index.array
  for(let i=0;i<index.length;i+=3){
    const u=index[i]
    // Snake through adjacent columns so a visible edge continues into
    // the next column instead of breaking the draw at every boundary.
    const x=Math.floor(position.getX(u)/size),z=Math.floor(position.getZ(u)/size)
    let key=x*65536+(x%2?-z:z)
    // Keep the covered part contiguous at the end of the same index buffer.
    if(cover&&cover.mask[u]&&cover.mask[index[i+1]]&&cover.mask[index[i+2]])key+=2**32
    if(!groups.has(key))groups.set(key,[])
    groups.get(key).push(u,index[i+1],index[i+2])
  }
  const p=new T.Vector3(),cells=[],draws=[]
  let cursor=0
  for(const key of [...groups.keys()].sort((a,b)=>a-b)){
    const ids=groups.get(key),box=new T.Box3()
    index.set(ids,cursor)
    for(const id of ids)box.expandByPoint(p.fromBufferAttribute(position,id))
    cells.push({box:box.expandByScalar(wind),start:cursor,count:ids.length,covered:key>=2**31})
    cursor+=ids.length
  }
  g.computeBoundingSphere()
  function addDraw(){
    const part=new T.BufferGeometry()
    for(const [name,attr] of Object.entries(g.attributes))part.setAttribute(name,attr)
    part.setIndex(g.index)
    part.boundingSphere=g.boundingSphere
    const draw=new T.Mesh(part,mesh.material)
    draw.layers.mask=mesh.layers.mask
    draw.renderOrder=mesh.renderOrder
    draw.receiveShadow=mesh.receiveShadow
    draw.name=mesh.name
    draw.frustumCulled=false
    parent.add(fixed(draw))
    draws.push(draw)
    return draw
  }
  parent.remove(mesh)
  groups.clear()
  if(mesh.castShadow){
    // The sun can see a different set of patches from the viewer.
    for(const cell of cells){
      const draw=addDraw()
      draw.geometry.setDrawRange(cell.start,cell.count)
      draw.geometry.boundingSphere=cell.box.getBoundingSphere(new T.Sphere())
      draw.castShadow=draw.frustumCulled=true
    }
    return
  }
  const frustum=new T.Frustum(),clip=new T.Matrix4()
  // Make the surface available to shader compilation before the first cull.
  addDraw().visible=false
  let used=0
  return (t,camera)=>{
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    let n=0,run
    for(const cell of cells){
      if(cover&&cell.covered&&camera.position.y>cover.height)break
      if(!frustum.intersectsBox(cell.box)||reach&&cell.box.distanceToPoint(camera.position)>reach.value){run=null;continue}
      if(!run){
        const draw=draws[n++]??addDraw()
        draw.visible=true
        run=draw.geometry.drawRange
        run.start=cell.start;run.count=0
      }
      run.count+=cell.count
    }
    for(let i=n;i<used;i++)draws[i].visible=false
    used=n
  }
}

// Building and street batches include shadow casters. Give each patch its
// own static bounds so the light and the viewer cull them independently.
export function splitBuildings(parent){
  for(const src of [...parent.children]){
    if(!src.isInstancedMesh||!src.userData.architecture||src.count<160)continue
    const m=new T.Matrix4(),c=new T.Color(),bins=new Map()
    for(let i=0;i<src.count;i++){
      src.getMatrixAt(i,m)
      const k=Math.floor((m.elements[12]+16)/32)*65536+Math.floor((m.elements[14]+4)/32)
      if(!bins.has(k))bins.set(k,[])
      bins.get(k).push(i)
    }
    if(bins.size<2)continue
    const kind=src.geometry.attributes.finishId
    for(const ids of bins.values()){
      let geometry=src.geometry
      if(kind){
        geometry=new T.BufferGeometry()
        for(const [name,attr] of Object.entries(src.geometry.attributes))geometry.setAttribute(name,attr)
        geometry.setIndex(src.geometry.index)
        geometry.setAttribute('finishId',new T.InstancedBufferAttribute(Float32Array.from(ids,i=>kind.getX(i)),1))
      }
      const piece=new T.InstancedMesh(geometry,src.material,ids.length)
      ids.forEach((id,i)=>{
        src.getMatrixAt(id,m);piece.setMatrixAt(i,m)
        src.getColorAt(id,c);piece.setColorAt(i,c)
      })
      piece.castShadow=src.castShadow
      piece.receiveShadow=src.receiveShadow
      piece.layers.mask=src.layers.mask
      piece.renderOrder=src.renderOrder
      piece.computeBoundingSphere()
      parent.add(fixed(piece))
    }
    parent.remove(src)
  }
}
