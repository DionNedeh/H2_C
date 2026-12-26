import * as T from 'three'
import {localLights} from './lamplight.js'

// Defer packing until construction, dyeing and animation binding are done.
// The joints remain in the graph. Only their rigid surface meshes move.
const rigs=new WeakMap()
export function queueRig(body,options={}){
  rigs.set(body,options)
}

// Bone numbers are unnormalized vertex attributes. A byte can name all
// 256 joints without rounding, including joint 255.
export function jointIndices(count,bones){
  return bones<=256?new Uint8Array(count*4):new Uint16Array(count*4)
}

const dyes=new WeakSet()
export function solidColor(material){
  dyes.add(material)
}
const plain=new T.MeshStandardMaterial({vertexColors:true,roughness:.7})
plain.onBeforeCompile=localLights
const lit=new T.MeshBasicMaterial({vertexColors:true})
const surfaces=new WeakMap()
function rigidSurface(source){
  if(!surfaces.has(source)){
    if(source.isMeshStandardMaterial&&source.onBeforeCompile===T.Material.prototype.onBeforeCompile)source.onBeforeCompile=localLights
    const material=source.clone(),key=source.customProgramCacheKey()
    material.onBeforeCompile=shader=>{
      source.onBeforeCompile(shader)
      // Nearly every vertex follows one joint. Only a tail, an ear or a wing
      // that bends pays for a second one. Inverse transpose also preserves
      // normals on a blinking eye, scaled ear or breathing torso.
      shader.vertexShader=shader.vertexShader
        .replace('#include <skinbase_vertex>',`mat4 joint = getBoneMatrix(skinIndex.x);
          if(skinWeight.y>0.)joint=joint*skinWeight.x+getBoneMatrix(skinIndex.y)*skinWeight.y;
          joint=bindMatrixInverse*joint;`)
        .replace('#include <skinnormal_vertex>','objectNormal = transpose(inverse(mat3(joint))) * objectNormal;')
        .replace('#include <skinning_vertex>','transformed = (joint * vec4(transformed, 1.)).xyz;')
    }
    material.customProgramCacheKey=()=>key+'-rigid'
    surfaces.set(source,material)
  }
  return surfaces.get(source)
}

// Bend one smooth surface over a row of joints, such as the length of a tail.
// `joints` starts with the parent of the mesh and `rest` holds where each one
// sits in that parent. The geometry carries two weights a vertex. The result
// is drawn by Three as it is, or packed with the rigid parts of its rig.
export function bend(mesh,joints,rest){
  const {geometry,material,parent}=mesh
  const skin=new T.SkinnedMesh(geometry,material)
  skin.name=mesh.name
  skin.castShadow=mesh.castShadow;skin.receiveShadow=mesh.receiveShadow
  skin.layers.mask=mesh.layers.mask
  skin.userData=mesh.userData
  skin.userData.bends=true
  skin.bind(new T.Skeleton(joints,rest.map(([x,y,z])=>new T.Matrix4().makeTranslation(-x,-y,-z))),new T.Matrix4())
  parent.add(skin)
  mesh.removeFromParent()
  return skin
}

// Weld corners that follow the same joints and share a small cell, and drop
// the triangles that collapse. Too fine to see in a shadow's outline. Keep
// the original corners, so the result still moves with the rig.
export function simplify({position,skinIndex,skinWeight},index,cell){
  const p=position.array,joint=skinIndex.array,weight=skinWeight.array
  const full=skinWeight.normalized?255:1
  const holds=new Map(),cells=new Map(),corners=[],off=[],kept=new Int32Array(position.count).fill(-1)
  // One key says which four joints hold a corner, and another where it is.
  // The hem hangs from its last joint alone, so leaving that out would sew
  // his two coat tails together. Keep the shadow at full detail if a number
  // outgrows its place.
  let fits=position.count<131072
  function corner(i){
    if(kept[i]>=0)return kept[i]
    let key=0,far=0
    for(let k=0;k<4;k++){
      const w=Math.round(weight[4*i+k]/full*4),bone=w?joint[4*i+k]:0
      if(bone>255)fits=false
      key=key*2048+bone*8+w
    }
    if(!holds.has(key))holds.set(key,holds.size)
    key=holds.get(key)
    for(let k=0;k<3;k++){
      const at=Math.round(p[3*i+k]/cell)+128
      if(!(at>=0&&at<256))fits=false
      key=key*256+at
      far+=(p[3*i+k]/cell+128-at)**2
    }
    if(!cells.has(key)){cells.set(key,corners.length);corners.push(i);off.push(far)}
    const id=cells.get(key)
    // The corner nearest the middle speaks for its cell.
    if(far<off[id]){corners[id]=i;off[id]=far}
    return kept[i]=id
  }
  const seen=new Set(),out=[]
  for(let j=0;j<index.length;j+=3){
    let a=corner(index[j]),b=corner(index[j+1]),c=corner(index[j+2])
    if(!fits)return null
    if(a===b||b===c||a===c)continue
    // The same three corners in the same turn are one triangle.
    if(b<a&&b<c)[a,b,c]=[b,c,a]
    else if(c<a&&c<b)[a,b,c]=[c,a,b]
    const id=(a*131072+b)*131072+c
    if(seen.has(id))continue
    seen.add(id)
    out.push(corners[a],corners[b],corners[c])
  }
  return out
}

// One vertex buffer per compatible shadow group. The colour pass uses
// one range per material. The first caster draws the whole range for
// depth, including the original weighted waist and coat seams, or a
// simplified copy kept at the end of the same index.
// Neighbours of the same build share all but what sets them apart, so a
// dyed coat or a paler muzzle costs the colours and nothing else.
const buffers=new WeakMap()
function cached(first,key,build){
  let cache=buffers.get(first)
  if(!cache)buffers.set(first,cache=new Map())
  if(!cache.has(key))cache.set(key,build())
  return cache.get(key)
}
function channel(pieces,name,size,count){
  const source=o=>o.geometry.attributes[name]
  const solid=o=>name==='color'&&(!source(o)||dyes.has(o.material))?o.material.color.toArray():null
  const key=pieces.map(o=>(solid(o)?.join()??source(o)?.id??'')+'x'+o.geometry.attributes.position.count).join('/')
  return cached(pieces[0].geometry.attributes.position,name+key,()=>{
    const out=new T.BufferAttribute(new Float32Array(count*size),size)
    let cursor=0
    for(const part of pieces){
      const n=part.geometry.attributes.position.count,tint=solid(part)
      if(tint){
        const [r,g,b]=tint
        for(let j=cursor;j<cursor+n;j++)out.setXYZ(j,r,g,b)
      }else if(source(part))out.array.set(source(part).array,cursor*size)
      cursor+=n
    }
    return out
  })
}
function pack(pieces,weighted,boneCount,cell,slots){
  let count=0,total=0
  for(const {geometry:g} of pieces){
    count+=g.attributes.position.count
    total+=g.index?.count??g.attributes.position.count
  }
  const attributes={}
  for(const [name,size] of [['position',3],['normal',3],['uv',2],['color',3]]){
    if(name==='color'||pieces.some(o=>o.geometry.attributes[name]))attributes[name]=channel(pieces,name,size,count)
  }
  const shape=({geometry:g,skeleton})=>{
    const a=g.attributes
    return [a.position.id,g.index?.id,skeleton?.bones.length,a.skinIndex?.id,a.skinWeight?.id].join(':')
  }
  const key='joints'+pieces.map(shape).join('/')+'/'+weighted+'/'+cell+'/'+(slots?slots.join(','):'')
  const {skinIndex,skinWeight,index,shadow}=cached(pieces[0].geometry.attributes.position,key,()=>{
    const skinIndex=new T.BufferAttribute(jointIndices(count,boneCount),4)
    const skinWeight=new T.BufferAttribute(weighted?new Float32Array(count*4):new Uint8Array(count*4),4,!weighted)
    // Loose triangles such as fur already come in draw order. Only build an
    // index when a piece uses one or the shadow needs a second triangle list.
    let index=null
    if(cell||pieces.some(o=>o.geometry.index))index=new T.BufferAttribute(count>65535?new Uint32Array(total):new Uint16Array(total),1)
    let start=0,cursor=0,bone=0
    for(const part of pieces){
      const g=part.geometry,a=g.attributes,n=a.position.count
      if(weighted||part.userData.bends){
        skinWeight.array.set(a.skinWeight.array,cursor*4)
        for(let i=0;i<n*4;i++)skinIndex.array[cursor*4+i]=bone+a.skinIndex.array[i]
        bone+=part.skeleton.bones.length
      }else{
        for(let j=cursor;j<cursor+n;j++){
          skinIndex.array[j*4]=bone
          skinWeight.array[j*4]=255
        }
        bone++
      }
      if(index){
        const length=g.index?.count??n
        for(let j=0;j<length;j++)index.array[start++]=cursor+(g.index?g.index.array[j]:j)
      }
      cursor+=n
    }
    let shadow={start:0,count:total}
    const coarse=cell?simplify({position:attributes.position,skinIndex,skinWeight},index.array,cell):null
    // Cloth is a sparse grid already. A copy that saves next to nothing there
    // would only move the hem.
    if(coarse&&coarse.length<total*.8){
      const both=new index.array.constructor(total+coarse.length)
      both.set(index.array);both.set(coarse,total)
      index=new T.BufferAttribute(both,1)
      shadow={start:total,count:coarse.length}
    }
    // Shadow welding distinguishes the original piece boundaries. Only
    // translate the joints after both passes have their final triangles.
    if(slots){
      const ids=skinIndex.array
      for(let i=0;i<ids.length;i++)ids[i]=slots[ids[i]]
    }
    return {skinIndex,skinWeight,index,shadow}
  })
  Object.assign(attributes,{skinIndex,skinWeight})
  return {attributes,index,shadow}
}

function combine(body,groups,{hairs,height=.8,radius=2.6,shadowCell=0}){
  const pieces=[...groups.values()].flat(),weighted=!!pieces[0].isSkinnedMesh&&!pieces[0].userData.bends
  if(pieces.length<2)return
  // A seam, its lining and its buttons often follow the same joint from
  // the same bind pose. Store that transform once in the bone texture.
  const bones=[],inverses=[],slots=[]
  function joint(bone,inverse){
    for(let i=0;i<bones.length;i++){
      if(bones[i]===bone&&inverses[i].equals(inverse)){slots.push(i);return}
    }
    slots.push(bones.length)
    bones.push(bone);inverses.push(inverse)
  }
  for(const part of pieces){
    if(part.isSkinnedMesh){
      const {bones,boneInverses}=part.skeleton
      for(let i=0;i<bones.length;i++)joint(bones[i],boneInverses[i].clone().multiply(part.bindMatrix))
    }else{
      part.updateMatrix()
      joint(part.parent,part.matrix)
    }
  }
  const skeleton=new T.Skeleton(bones,inverses)
  const {attributes,index,shadow}=pack(pieces,weighted,slots.length,pieces[0].castShadow?shadowCell:0,
    slots.length===bones.length?null:slots)
  let start=0
  for(const [material,parts] of groups){
    const geometry=new T.BufferGeometry()
    for(const [name,attr] of Object.entries(attributes))geometry.setAttribute(name,attr)
    geometry.setIndex(index)
    let length=0
    for(const part of parts){
      length+=part.geometry.index?.count??part.geometry.attributes.position.count
      part.removeFromParent()
    }
    const first=parts[0],draw=new T.SkinnedMesh(geometry,weighted?material:rigidSurface(material))
    draw.layers.mask=first.layers.mask
    draw.receiveShadow=first.receiveShadow
    draw.castShadow=first.castShadow&&start===0
    draw.userData.fibres=first.userData.fibres
    if(hairs&&draw.userData.fibres)hairs.push(draw)
    draw.bind(skeleton,new T.Matrix4())
    // Bounds in body space cover the fur, limbs and coat throughout a pose.
    draw.boundingSphere=new T.Sphere(new T.Vector3(0,height,0),radius)
    const offset=start
    geometry.setDrawRange(offset,length)
    if(draw.castShadow&&(shadow.start||length!==shadow.count)){
      draw.onBeforeShadow=()=>geometry.setDrawRange(shadow.start,shadow.count)
      draw.onAfterShadow=()=>geometry.setDrawRange(offset,length)
    }
    body.add(draw)
    start+=length
  }
}

export function packRig(body){
  const options=rigs.get(body)
  if(!options)return
  rigs.delete(body)
  const {prop,hairs}=options
  const blocks=new Map()
  function gather(o){
    if(o===prop||o.name==='parcel'||o.userData.independent)return
    if(!o.isMesh){
      for(const child of o.children)gather(child)
      return
    }
    if(!o.userData.rigid||o.morphTargetInfluences||o.customDepthMaterial||o.material.transparent)return
    const m=o.material
    const material=dyes.has(m)?(m.isMeshBasicMaterial?lit:plain):m
    const key=[!!o.isSkinnedMesh&&!o.userData.bends,o.castShadow,o.receiveShadow,m.shadowSide??m.side,!!o.userData.fibres,o.layers.mask].join('/')
    if(!blocks.has(key))blocks.set(key,new Map())
    const group=blocks.get(key)
    if(!group.has(material))group.set(material,[])
    group.get(material).push(o)
  }
  gather(body)
  for(const group of blocks.values())combine(body,group,options)
  if(hairs)for(let i=hairs.length-1;i>=0;i--)if(!hairs[i].parent)hairs.splice(i,1)
}
