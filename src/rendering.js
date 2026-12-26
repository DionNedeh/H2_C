import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {packRig} from './rig-batches.js'
import {localLights} from './lamplight.js'

// Shaders size their points in pixels. This follows the height the scene is
// drawn at, so stars and fireflies look the same at every resolution. One
// means 1080 rows. sceneScale is the scene's share of the canvas in High,
// for Three's own points material, which measures the canvas instead.
export const pointScale={value:1},sceneScale={value:1}

export function fixed(object){
  object.updateMatrix()
  object.matrixAutoUpdate=false
  if(object.material)remember(object)
  return object
}

const expected=new T.Matrix4()
export function checkFixed(root){
  root.traverse(o=>{
    if(o.matrixAutoUpdate)return
    if(!expected.compose(o.position,o.quaternion,o.scale).equals(o.matrix))
      throw Error('Changed fixed transform: '+(o.name||o.id))
  })
}

// Remove entire sleeping branches from the world matrix walk. Keep the
// visible flag too, since animation and distance hysteresis read it.
export function showBranch(parent,object,visible){
  object.visible=visible
  if(visible&&!object.parent)parent.add(object)
  if(!visible&&object.parent)parent.remove(object)
}

export function copyMaterial(material){
  const copy=material.clone()
  copy.onBeforeCompile=material.onBeforeCompile
  copy.customProgramCacheKey=material.customProgramCacheKey
  return copy
}

// Three remembers the last program per material. Share it only between
// draws with matching vertex inputs. Cache across lazy room construction.
const variants=new WeakMap(),depths=new Map()

// Three tests the viewer's layers in the shadow pass as well. Enable
// the extra layer only inside that pass, after the colour list is built.
export const shadowLayer=3
const shadowMaps=new WeakSet()
export function enableShadowLayer(map,flat){
  if(shadowMaps.has(map))return
  shadowMaps.add(map)
  const render=map.render
  map.render=function(lights,scene,camera){
    const mask=camera.layers.mask
    camera.layers.enable(shadowLayer)
    const kids=flat?.shorten(lights)
    try{return render.call(this,lights,scene,camera)}
    finally{
      camera.layers.mask=mask
      if(kids)scene.children=kids
    }
  }
}

function kindOf(o){
  if(o.isInstancedMesh)return o.instanceColor?'tinted':'instances'
  if(o.isSkinnedMesh)return 'skin'
  if(o.morphTargetInfluences){
    const m=o.geometry.morphAttributes
    return 'morph:'+Object.keys(m).map(k=>k+m[k].length).join(',')
  }
  return 'plain'
}

// compileAsync still looks up the program for every mesh, even when a
// thousand patches share it. Keep the first of each run per material.
// Leave uncommon vertex layouts to Three and remember changes of layout
// so the last program of each material is still the same one.
export function shaderDraws(draws){
  const last=new Map()
  return draws.filter(o=>{
    const m=o.material
    if(Array.isArray(m)){
      for(const part of m)last.delete(part)
      return true
    }
    const {attributes:a,morphAttributes:b}=o.geometry??{}
    if(!o.isMesh||o.isBatchedMesh||o.morphTexture||b.position||b.normal||b.color||a.tangent||a.color?.itemSize===4){
      last.delete(m)
      return true
    }
    const kind=kindOf(o)
    if(last.get(m)===kind)return false
    last.set(m,kind)
    return true
  })
}

// Room and LOD branches can be detached during a preset change. Release
// their GPU listeners too, without retaining retired scenery or effects.
const registered=new WeakSet(),draws=new Set()
function remember(o){
  if(registered.has(o))return
  registered.add(o)
  draws.add(new WeakRef(o))
}
// A texture that a material only hands to its shader as it compiles is known
// to the renderer alone. Each one left out keeps a whole retired renderer.
export function releaseDraws(renderer){
  const resources=new Set()
  for(const ref of draws){
    const o=ref.deref()
    if(!o){draws.delete(ref);continue}
    if(o.isInstancedMesh)resources.add(o)
    if(o.skeleton)resources.add(o.skeleton)
    if(o.geometry)resources.add(o.geometry)
    for(const m of [o.material,o.customDepthMaterial]){
      if(!m||resources.has(m))continue
      resources.add(m)
      for(const value of Object.values(m))if(value?.isTexture)resources.add(value)
      for(const set of [m.uniforms,renderer?.properties.get(m).uniforms])for(const u of Object.values(set??{}))
        if(u.value?.isTexture&&!u.value.isRenderTargetTexture)resources.add(u.value)
    }
  }
  for(const resource of resources)resource.dispose()
}

export function prepareDraws(root){
  root.traverse(o=>{
    if(o.isGroup)packRig(o)
    const m=o.material
    if(!m||Array.isArray(m))return
    remember(o)
    if(!o.isMesh)return
    if((m.isMeshStandardMaterial||m.isMeshLambertMaterial)&&m.onBeforeCompile===T.Material.prototype.onBeforeCompile)
      m.onBeforeCompile=localLights
    const kind=kindOf(o)
    let group=variants.get(m)
    if(!group)variants.set(m,group=new Map([[kind,m]]))
    if(!group.has(kind)){
      const copy=copyMaterial(m)
      group.set(kind,copy)
      variants.set(copy,group)
    }
    o.material=group.get(kind)
    // Preserve custom deformation, alpha cutouts and Three's private
    // per-material clipping and displacement variants.
    if(!o.castShadow||o.customDepthMaterial||m.alphaTest||m.alphaToCoverage||m.clipShadows||m.displacementMap)return
    const key=kind+':'+(m.shadowSide??m.side)
    if(!depths.has(key))depths.set(key,new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking}))
    o.customDepthMaterial=depths.get(key)
  })
}

// Bake explicitly selected, opaque pieces into a common local frame.
// Animated siblings, shader coordinates and shadow flags stay independent.
export function mergeFixed(root,parts){
  const groups=new Map()
  for(const part of parts){
    const key=[part.material.id,part.castShadow,part.receiveShadow,part.layers.mask,part.renderOrder].join('/')
    if(!groups.has(key))groups.set(key,[])
    groups.get(key).push(part)
  }
  for(const pieces of groups.values()){
    if(pieces.length<2)continue
    const shapes=pieces.map(part=>{
      const matrix=new T.Matrix4()
      for(let p=part;p!==root;p=p.parent){
        p.updateMatrix()
        matrix.premultiply(p.matrix)
      }
      return part.geometry.clone().applyMatrix4(matrix)
    })
    const geometry=mergeGeometries(shapes)
    if(!geometry)continue
    const draw=pieces[0].clone(false)
    draw.geometry=geometry
    draw.position.setScalar(0);draw.quaternion.identity();draw.scale.setScalar(1)
    for(const part of pieces)part.removeFromParent()
    root.add(fixed(draw))
  }
}
