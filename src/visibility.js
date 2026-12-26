import * as T from 'three'
import {fixed} from './rendering.js'
import {flatten,layPlanes,meets} from './sun-view.js'

// The planes of a view, worked out once for all surfaces that ask about it.
const frustum=new T.Frustum(),clip=new T.Matrix4(),lastClip=new T.Matrix4().makeScale(0,0,0),planes=new Float64Array(24)
export function planesOf(camera){
  clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  if(!clip.equals(lastClip)){
    lastClip.copy(clip)
    layPlanes(frustum.setFromProjectionMatrix(clip),planes)
  }
  return planes
}
// Who can be noticed in the coming picture: in the view itself, or by a shadow
// that falls into it. The rest go on living, but need no face and no paws.
const outlook=new Float64Array(24),ball=new T.Sphere()
let daylight=null
export function lookOut(camera,sun){outlook.set(planesOf(camera));daylight=sun}
export function noticed({x,y,z},rise,r){
  ball.center.set(x,y+rise,z);ball.radius=r
  let shown=true
  for(let k=0;k<24&&shown;k+=4)shown=outlook[k]*x+outlook[k+1]*(y+rise)+outlook[k+2]*z+outlook[k+3]>=-r
  return shown||!!daylight&&daylight.intersectsSphere(ball)
}
// As Box3.distanceToPoint has it.
function away(boxes,i,p){
  const b=6*i,x=Math.max(boxes[b],Math.min(boxes[b+3],p.x))-p.x
  const y=Math.max(boxes[b+1],Math.min(boxes[b+4],p.y))-p.y,z=Math.max(boxes[b+2],Math.min(boxes[b+5],p.z))-p.z
  return Math.sqrt(x*x+y*y+z*z)
}

// Static, indexed surfaces in world space. Share all vertex attributes,
// including smoothed normals at the seams. Sort just the triangles into
// neighbouring patches once, then submit contiguous visible runs without
// changing a GPU buffer as the camera moves. A surface with a reach leaves
// out the patches that lie wholly beyond it. One made of many small pieces
// may thin out: past `thin.from` only the faces that `thin.keep` picks are
// drawn.
const enclose=(position,ids)=>{
  const p=position.array,n=position.itemSize,box=new T.Box3(),{min,max}=box
  let a=Infinity,b=Infinity,c=Infinity,d=-Infinity,e=-Infinity,f=-Infinity
  for(let i=0;i<ids.length;i++){
    const k=n*ids[i],x=p[k],y=p[k+1],z=p[k+2]
    if(x<a)a=x
    if(y<b)b=y
    if(z<c)c=z
    if(x>d)d=x
    if(y>e)e=y
    if(z>f)f=z
  }
  min.set(a,b,c);max.set(d,e,f)
  return box
}
function sortFaces(g,size,wind,cover,thin){
  const position=g.attributes.position,places=position.array,wide=position.itemSize
  const groups=new Map(),index=g.index.array,next=new Int32Array(index.length/3)
  // Link each triangle to the next in its patch. Walking backwards here
  // keeps the original face order without growing an array for each cell.
  for(let i=next.length*3-3;i>=0;i-=3){
    const u=index[i]
    // Snake through adjacent columns so a visible edge continues into
    // the next column instead of breaking the draw at every boundary.
    const x=Math.floor(places[wide*u]/size),z=Math.floor(places[wide*u+2]/size)
    let key=x*65536+(x%2?-z:z)
    // Keep the covered part contiguous at the end of the same index buffer.
    if(cover&&cover.mask[u]&&cover.mask[index[i+1]]&&cover.mask[index[i+2]])key+=2**32
    next[i/3]=groups.get(key)??-1
    groups.set(key,i)
  }
  const cells=[],source=index.slice()
  let cursor=0
  for(const key of [...groups.keys()].sort((a,b)=>a-b)){
    const start=cursor
    for(let i=groups.get(key);i!==-1;i=next[i/3]){
      index[cursor++]=source[i];index[cursor++]=source[i+1];index[cursor++]=source[i+2]
    }
    const box=enclose(position,index.subarray(start,cursor)).expandByScalar(wind)
    cells.push({box,start,count:cursor-start,covered:key>=2**31})
  }
  if(!thin)return {cells}
  // Reuse the scratch space for the thinned index, retaining only its
  // occupied prefix once all patches have been measured.
  let kept=0
  for(const cell of cells){
    cell.far=kept
    const end=cell.start+cell.count
    for(let i=cell.start;i<end;i+=3)if(thin.keep(index[i])){
      source[kept++]=index[i];source[kept++]=index[i+1];source[kept++]=index[i+2]
    }
    cell.few=kept-cell.far
  }
  return {cells,few:new T.BufferAttribute(source.slice(0,kept),1)}
}
export function tileSurface(mesh,size,wind=0,cover=null,reach=null,thin=null){
  const {geometry:g,parent}=mesh
  const {cells,few}=sortFaces(g,size,wind,cover,thin),draws=[],fewDraws=[]
  g.computeBoundingSphere()
  function addDraw(pool=draws,ids=g.index){
    const part=new T.BufferGeometry()
    for(const [name,attr] of Object.entries(g.attributes))part.setAttribute(name,attr)
    part.setIndex(ids)
    part.boundingSphere=g.boundingSphere
    const draw=new T.Mesh(part,mesh.material)
    draw.layers.mask=mesh.layers.mask
    draw.renderOrder=mesh.renderOrder
    draw.receiveShadow=mesh.receiveShadow
    draw.name=mesh.name
    draw.frustumCulled=false
    parent.add(fixed(draw))
    pool.push(draw)
    return draw
  }
  parent.remove(mesh)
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
  const boxes=flatten(cells.map(c=>c.box))
  // Make the surface available to shader compilation before the first cull.
  addDraw().visible=false
  if(few)addDraw(fewDraws,few).visible=false
  // Where a surface is broken up by its thin patches, a few faces out of
  // sight cost less than another draw.
  const spill=thin?1500:0
  let used=0,usedFew=0
  const show=(draw,start,count)=>{
    draw.visible=true
    draw.geometry.drawRange.start=start;draw.geometry.drawRange.count=count
    return draw.geometry.drawRange
  }
  return (t,camera)=>{
    const view=planesOf(camera),eye=camera.position
    let n=0,m=0,run=null,thinRun=null
    for(let i=0;i<cells.length;i++){
      const cell=cells[i]
      if(cover&&cell.covered&&eye.y>cover.height)break
      const seen=meets(view,boxes,i),d=seen&&(reach||thin)?away(boxes,i,eye):0
      if(!seen||reach&&d>reach.value){
        if(!thin)run=null
        continue
      }
      // One spare metre keeps a patch on the line from changing its mind.
      cell.thinned=!!thin&&d>thin.from-(cell.thinned?1:0)
      if(cell.thinned){
        if(!thinRun||cell.far-thinRun.start-thinRun.count>4*spill)thinRun=show(fewDraws[m++]??addDraw(fewDraws,few),cell.far,0)
        thinRun.count=cell.far+cell.few-thinRun.start
        continue
      }
      if(!run||cell.start-run.start-run.count>spill)run=show(draws[n++]??addDraw(),cell.start,0)
      run.count=cell.start+cell.count-run.start
    }
    for(let i=n;i<used;i++)draws[i].visible=false
    for(let i=m;i<usedFew;i++)fewDraws[i].visible=false
    used=n;usedFew=m
  }
}

// Build the flat grid directly. Three's PlaneGeometry rounds the local
// coordinates to floats before the quarter turn and translation. Keep both
// roundings and the original order of its faces for the shared normals.
// The survey fills in the heights, UVs and normals on each island.
export function groundGrid(width,depth,nx,nz,x,z){
  const columns=nx+1,count=columns*(nz+1),dx=width/nx,dz=depth/nz
  const positions=new Float32Array(3*count),ids=new (count>65535?Uint32Array:Uint16Array)(6*nx*nz)
  let at=0
  for(let j=0;j<=nz;j++){
    const row=Math.fround(dz*j-depth/2)+z
    for(let i=0;i<=nx;i++){
      const a=j*columns+i,b=a+columns
      positions[3*a]=Math.fround(dx*i-width/2)+x
      positions[3*a+2]=row
      if(i===nx||j===nz)continue
      ids[at++]=a;ids[at++]=b;ids[at++]=a+1
      ids[at++]=b;ids[at++]=b+1;ids[at++]=a+1
    }
  }
  const g=new T.BufferGeometry()
  g.setIndex(new T.BufferAttribute(ids,1))
  g.setAttribute('position',new T.BufferAttribute(positions,3))
  g.setAttribute('normal',new T.BufferAttribute(new Float32Array(3*count),3))
  g.setAttribute('uv',new T.BufferAttribute(new Float32Array(2*count),2))
  return g
}

// The ground of an island is a grid of even squares. Near the eye all of its
// corners are drawn, and farther off every second one. The rim of a patch
// always keeps all of its corners, so two neighbours meet without a gap
// whatever each of them has chosen.
export const groundSteps=[[1,34],[2,Infinity]]
export function patchFaces(columns,x,z,w,d,step,visit){
  const at=(i,j)=>(z+Math.min(j,d))*columns+x+Math.min(i,w)
  for(let j=0;j<d;j+=step)for(let i=0;i<w;i+=step){
    const r=Math.min(w,i+step),b=Math.min(d,j+step),near=j===0,far=b===d,left=i===0,right=r===w
    if(step===1||!(near||far||left||right)){
      // Nearly all of them are a plain square with four corners.
      const p=at(i,j),q=at(i,b),s=at(r,b),t=at(r,j)
      if(left)if(near){visit(s,t,p);visit(s,p,q)}else{visit(t,p,q);visit(t,q,s)}
      else if(near){visit(q,s,t);visit(q,t,p)}
      else{visit(p,q,s);visit(p,s,t)}
      continue
    }
    // Walk round the square, with every corner of the grid along an outer
    // side, and fan out from one that lies on no such side if there is one.
    const loop=[]
    if(left)for(let q=j;q<b;q++)loop.push(at(i,q));else loop.push(at(i,j))
    if(far)for(let q=i;q<r;q++)loop.push(at(q,b));else loop.push(at(i,b))
    if(right)for(let q=b;q>j;q--)loop.push(at(r,q));else loop.push(at(r,b))
    if(near)for(let q=r;q>i;q--)loop.push(at(q,j));else loop.push(at(r,j))
    const heart=loop.indexOf(at(left?r:i,near?b:j)),n=loop.length
    for(let k=1;k<n-1;k++)visit(loop[heart],loop[(heart+k)%n],loop[(heart+k+1)%n])
  }
}
export function tileGround(mesh,columns,{span=20,mask,height}){
  const {geometry:g,parent}=mesh,position=g.attributes.position,rows=position.count/columns
  const cells=[]
  for(let cx=0,x=0;x<columns-1;cx++,x+=span){
    const line=[]
    for(let z=0;z<rows-1;z+=span){
      const w=Math.min(span,columns-1-x),d=Math.min(span,rows-1-z),ids=[]
      for(let j=z;j<=z+d;j++)for(let i=x;i<=x+w;i++)ids.push(j*columns+i)
      const box=enclose(position,ids)
      line.push({x,z,w,d,box,ranges:[]})
    }
    // Go up one column and down the next, so that runs carry on.
    cells.push(...cx%2?line.reverse():line)
  }
  // Two triangles per square, plus one for each extra point along a rim.
  // Reserve the final index once and mark where each level ends.
  let length=0
  const ends=groundSteps.map(([step])=>{
    for(const {w,d} of cells){
      const across=Math.ceil(w/step),along=Math.ceil(d/step)
      length+=6*(across*along+w-across+d-along)
    }
    return length
  })
  const index=new Uint32Array(length)
  let cursor=0
  // Walk each patch once. Write the faces the sea hides from the other
  // end, then turn that tail back into the original draw order.
  for(const [k,[step]] of groundSteps.entries()){
    const end=ends[k]
    let wet=end
    for(const cell of cells){
      const start=cursor,below=wet
      patchFaces(columns,cell.x,cell.z,cell.w,cell.d,step,(a,b,c)=>{
        if(mask[a]&&mask[b]&&mask[c]){index[--wet]=a;index[--wet]=b;index[--wet]=c}
        else{index[cursor++]=a;index[cursor++]=b;index[cursor++]=c}
      })
      cell.ranges.push([start,cursor-start],[end-below,below-wet])
    }
    for(const cell of cells)cell.ranges.at(-1)[0]+=cursor
    index.subarray(cursor,end).reverse()
    cursor=end
  }
  g.setIndex(new T.BufferAttribute(index,1))
  g.computeBoundingSphere()
  const boxes=flatten(cells.map(c=>c.box)),draws=[],level=new Uint8Array(cells.length)
  function addDraw(){
    const part=new T.BufferGeometry()
    for(const [name,attr] of Object.entries(g.attributes))part.setAttribute(name,attr)
    part.setIndex(g.index);part.boundingSphere=g.boundingSphere
    const draw=new T.Mesh(part,mesh.material)
    draw.layers.mask=mesh.layers.mask;draw.renderOrder=mesh.renderOrder;draw.receiveShadow=mesh.receiveShadow
    draw.name=mesh.name;draw.frustumCulled=false
    parent.add(fixed(draw));draws.push(draw)
    return draw
  }
  parent.remove(mesh)
  addDraw().visible=false
  let used=0,lastUnder
  return (t,camera)=>{
    const eye=camera.position,under=eye.y<=height,view=planesOf(camera)
    let changed=under!==lastUnder
    for(let i=0;i<cells.length;i++){
      // One spare metre keeps a patch on the line from changing its mind.
      let k=0
      if(meets(view,boxes,i)){
        const d=away(boxes,i,eye)-(level[i]?1:0)
        for(k=1;k<groundSteps.length&&d>=groundSteps[k-1][1];)k++
      }
      if(level[i]!==k){level[i]=k;changed=true}
    }
    // A moving eye often selects exactly the same patches. The existing
    // runs then already cover them, even across the gaps between patches.
    if(!changed)return
    lastUnder=under
    let n=0
    for(let k=0;k<groundSteps.length;k++)for(let sunk=0;sunk<=+under;sunk++){
      let run=null,gap=0
      for(let i=0;i<cells.length;i++){
        const [start,count]=cells[i].ranges[2*k+sunk]
        if(level[i]!==k+1){
          // A few patches out of sight cost less than another draw, once
          // they are down to a handful of triangles each. One that is laid
          // at another level must not show through its neighbour.
          if(level[i]||(gap+=count)>(k?6000:2600))run=null
          continue
        }
        if(!count)continue
        gap=0
        if(!run){
          const draw=draws[n++]??addDraw()
          draw.visible=true
          run=draw.geometry.drawRange
          run.start=start
        }
        run.count=start+count-run.start
      }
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
