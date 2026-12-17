import * as T from 'three'
import {geo} from './art.js'

// The garden uses world-space instances. Retain their transforms (including
// their wind phase) in both levels of detail, and let the frustum reject
// entire districts. No buffers are rebuilt or copied when the view moves.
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
export function prepareScenery(scene){
  const swapped=[],cache=new Map()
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
    for(const ids of cellsOf(source)){
      const piece=partition(source,cache.get(g),ids)
      scene.add(piece.near,piece.far)
      swapped.push({...piece,close,distant})
    }
    scene.remove(source)
  }
  const last=new T.Vector3(1e5,0,0)
  let prevLight
  return (t,camera)=>{
    const p=camera.position,light=scene.userData.reduced
    if(last.distanceToSquared(p)<.45&&light===prevLight)return
    last.copy(p);prevLight=light
    for(const {near,far,sphere,close,distant} of swapped){
      const d=p.distanceTo(sphere.center)
      const limit=close*(light?.745:1)+(near.visible?1.7:0)
      near.visible=d<=limit
      far.visible=!near.visible&&d<distant
    }
  }
}
