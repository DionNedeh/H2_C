import * as T from 'three'
import {localLights} from './lamplight.js'

// Defer packing until construction, dyeing and animation binding are done.
// The joints remain in the graph. Only their rigid surface meshes move.
const rigs=new WeakMap()
export function queueRig(body,options={}){
  rigs.set(body,options)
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
      // Every vertex follows one joint. Inverse transpose also preserves
      // normals on a blinking eye, scaled ear or breathing torso.
      shader.vertexShader=shader.vertexShader
        .replace('#include <skinbase_vertex>','mat4 joint = bindMatrixInverse * getBoneMatrix(skinIndex.x);')
        .replace('#include <skinnormal_vertex>','objectNormal = transpose(inverse(mat3(joint))) * objectNormal;')
        .replace('#include <skinning_vertex>','transformed = (joint * vec4(transformed, 1.)).xyz;')
    }
    material.customProgramCacheKey=()=>key+'-rigid'
    surfaces.set(source,material)
  }
  return surfaces.get(source)
}

// One vertex buffer per compatible shadow group. The colour pass uses
// one range per material. The first caster draws the whole range for
// depth, including the original weighted waist and coat seams.
const buffers=new WeakMap()
function pack(pieces,weighted){
  const first=pieces[0].geometry
  let cache=buffers.get(first)
  if(!cache)buffers.set(first,cache=new Map())
  const key=pieces.map(o=>o.geometry.id+':'+o.material.id).join('/')
  if(cache.has(key))return cache.get(key)
  let count=0,total=0
  for(const {geometry:g} of pieces){
    count+=g.attributes.position.count
    total+=g.index?.count??g.attributes.position.count
  }
  const attributes={},index=new T.BufferAttribute(count>65535?new Uint32Array(total):new Uint16Array(total),1)
  for(const [name,size] of [['position',3],['normal',3],['uv',2],['color',3]]){
    if(name==='color'||pieces.some(o=>o.geometry.attributes[name]))
      attributes[name]=new T.BufferAttribute(new Float32Array(count*size),size)
  }
  attributes.skinIndex=new T.BufferAttribute(new Uint16Array(count*4),4)
  attributes.skinWeight=new T.BufferAttribute(weighted?new Float32Array(count*4):new Uint8Array(count*4),4,!weighted)
  let start=0,cursor=0,bone=0
  for(const part of pieces){
    const g=part.geometry,a=g.attributes,n=a.position.count
    for(const name of ['position','normal','uv','color']){
      if(a[name])attributes[name].array.set(a[name].array,cursor*a[name].itemSize)
    }
    if(!a.color||dyes.has(part.material)){
      const c=part.material.color
      for(let j=cursor;j<cursor+n;j++)attributes.color.setXYZ(j,c.r,c.g,c.b)
    }
    if(weighted){
      attributes.skinWeight.array.set(a.skinWeight.array,cursor*4)
      for(let i=0;i<n*4;i++)attributes.skinIndex.array[cursor*4+i]=bone+a.skinIndex.array[i]
      bone+=part.skeleton.bones.length
    }else{
      for(let j=cursor;j<cursor+n;j++){
        attributes.skinIndex.array[j*4]=bone
        attributes.skinWeight.array[j*4]=255
      }
      bone++
    }
    const length=g.index?.count??n
    for(let j=0;j<length;j++)index.array[start++]=cursor+(g.index?g.index.array[j]:j)
    cursor+=n
  }
  const block={attributes,index}
  cache.set(key,block)
  return block
}

function combine(body,groups,{hairs,height=.8,radius=2.6}){
  const pieces=[...groups.values()].flat(),weighted=!!pieces[0].isSkinnedMesh
  if(pieces.length<2)return
  const bones=[],inverses=[]
  for(const part of pieces){
    if(weighted){
      bones.push(...part.skeleton.bones)
      for(const inverse of part.skeleton.boneInverses)inverses.push(inverse.clone().multiply(part.bindMatrix))
    }else{
      part.updateMatrix()
      bones.push(part.parent)
      inverses.push(part.matrix)
    }
  }
  const skeleton=new T.Skeleton(bones,inverses)
  const {attributes,index}=pack(pieces,weighted)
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
    if(draw.castShadow&&length!==index.count){
      draw.onBeforeShadow=()=>geometry.setDrawRange(0,index.count)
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
    const key=[!!o.isSkinnedMesh,o.castShadow,o.receiveShadow,m.shadowSide??m.side,!!o.userData.fibres,o.layers.mask].join('/')
    if(!blocks.has(key))blocks.set(key,new Map())
    const group=blocks.get(key)
    if(!group.has(material))group.set(material,[])
    group.get(material).push(o)
  }
  gather(body)
  for(const group of blocks.values())combine(body,group,options)
  if(hairs)for(let i=hairs.length-1;i>=0;i--)if(!hairs[i].parent)hairs.splice(i,1)
}
