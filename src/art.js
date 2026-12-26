import * as T from 'three'
import {solidColor} from './rig-batches.js'
import {fixed} from './rendering.js'
import {localLights} from './lamplight.js'
import {v,tau} from './motion.js'
import {spline} from './forms.js'
// Loading asks for the same few colours hundreds of thousands of times.
// Convert each one once, and hand out copies that callers may change.
const swatches=new Map()
function swatchOf(c){
  let swatch=swatches.get(c)
  if(!swatch)swatches.set(c,swatch=new T.Color(c))
  return swatch
}
export function rgb(c){
  return typeof c==='number'?new T.Color().copy(swatchOf(c)):new T.Color(c)
}
export const random=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)

// Compact a newly built static mesh before it acquires instance data.
// Match the exact bytes of every channel so hard normals, UV seams and
// colour boundaries survive. Only the vertex addresses change.
export function shareVertices(g){
  const channels=Object.values(g.attributes).map(attr=>{
    const a=attr.array
    return {attr,bytes:new Uint8Array(a.buffer,a.byteOffset,a.byteLength),width:attr.itemSize*a.BYTES_PER_ELEMENT}
  })
  const seen=new Map(),source=[],indices=[]
  const count=g.index?.count??g.attributes.position.count
  for(let j=0;j<count;j++){
    const i=g.index?g.index.getX(j):j
    let key=''
    for(const {bytes,width} of channels)key+=String.fromCharCode(...bytes.subarray(i*width,(i+1)*width))
    if(!seen.has(key)){
      seen.set(key,source.length)
      source.push(i)
    }
    indices.push(seen.get(key))
  }
  for(const {attr} of channels){
    const {array,itemSize}=attr,packed=new array.constructor(source.length*itemSize)
    source.forEach((i,j)=>packed.set(array.subarray(i*itemSize,(i+1)*itemSize),j*itemSize))
    attr.array=packed;attr.count=source.length
  }
  g.setIndex(indices)
  return g
}

// A twig is a cube and a shard a leaf. Overhead foliage has shapes of its
// own, so that its batches stay apart and can open a sightline to Nyx.
export const geo={
  orb:new T.SphereGeometry(1,24,16),bud:new T.SphereGeometry(1,9,6),
  cube:new T.BoxGeometry(),twig:new T.BoxGeometry(),
  post:shareVertices(new T.CylinderGeometry(1,1,1,16)),pole:shareVertices(new T.CylinderGeometry(1,1,1,8)),
  leaf:new T.SphereGeometry(1,6,4),shard:new T.SphereGeometry(1,6,4),
  rock:shareVertices(new T.DodecahedronGeometry(1,0)),
  crown:shareVertices(new T.IcosahedronGeometry(1,1)),spike:shareVertices(new T.ConeGeometry(1,1,9)),
  ring:new T.TorusGeometry(1,.018,6,64),
  hoop:new T.TorusGeometry(1,.05,8,48),gem:new T.OctahedronGeometry(1)
}
// Material variants share one instance batch per primitive. The channel
// number selects the correct atlas tile for each piece (in its local axes).
export const finishes={}
export const variants={
  lime:['cube',0],slate:['cube',1],walnut:['cube',2],gilt:['cube',3],
  giltPost:['post',3],limestone:['post',0],copper:['pole',3],
  enamel:['post',4],casing:['cube',4],veneer:['pole',2],ceramic:['bud',5],lustre:['orb',5],facing:['gable',0],
  pane:['cube',6],printed:['cube',7],glassware:['vial',8],binding:['cube',9],
  board:['salver',2],salverRim:['salver',3],salver:['salver',4],
  tea:['china',5],saucerRim:['saucer',5],teapot:['kettle',5],giltSpout:['spout',3]
}
const mats=new Map()
export function mat(color,basic=false){
  if(color?.isMaterial)return color
  const key=color+'-'+basic
  if(!mats.has(key)){
    const material=basic?new T.MeshBasicMaterial({color}):new T.MeshStandardMaterial({color,roughness:.7})
    if(!basic)material.onBeforeCompile=localLights
    solidColor(material)
    mats.set(key,material)
  }
  return mats.get(key)
}
export const lit=c=>mat(c,true)
export function attach(group,obj,x=0,y=0,z=0){
  group.add(obj);obj.position.set(x,y,z);return obj
}
export const joint=(g,...args)=>attach(g,new T.Group(),...args)
export function mesh(g,shape,color,x=0,y=0,z=0,a=1,b=a,c=a){
  const m=attach(g,new T.Mesh(geo[shape]||shape,mat(color)),x,y,z)
  m.scale.set(a,b,c);return m
}
export function tube(g,points,r,col,n=20,rad=8){
  return mesh(g,new T.TubeGeometry(new T.CatmullRomCurve3(points),n,r,rad),col)
}
export function texture(n,paint,height=n){
  const canvas=document.createElement('canvas')
  canvas.width=n;canvas.height=height;paint(canvas.getContext('2d'),n)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;return map
}
let glowMap,shadeMap
const glows=new Map(),shades=new Map()
const matte=new T.MeshLambertMaterial()
matte.onBeforeCompile=localLights
// A sharp disc holds its weight most of the way to its rim. Whatever a pool
// on the ground tints thins by the same stops.
export const sharpStops=[[0,1],[.34,.87],[.68,.25],[1,0]]
export const radial=sharp=>texture(128,c=>{
  const grad=c.createRadialGradient(64,64,0,64,64,64)
  for(const [x,k] of (sharp?sharpStops:[[0,1],[.1,.78],[.25,.37],[.54,.09],[1,0]]))grad.addColorStop(x,'rgba(255,255,255,'+k+')')
  c.fillStyle=grad;c.fillRect(0,0,128,128)
})
export const glowTexture=()=>glowMap??=radial(false)
export function halo(g,x,y,z,size,color,opacity=.6,shared=false){
  glowTexture()
  const key=color+'-'+opacity
  const material=shared&&glows.get(key)||new T.SpriteMaterial({color,map:glowMap,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending})
  if(shared)glows.set(key,material)
  const s=attach(g,new T.Sprite(material),x,y,z)
  s.scale.setScalar(size);return s
}
// A wide glow close to a wall would be cut off along a straight line, where
// its card runs into the plaster. Drawn as if it hung a little nearer to the
// eye, it spills over whatever stands within that reach.
export function spill(glow,reach){
  glow.material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <logdepthbuf_vertex>',`
      #include <logdepthbuf_vertex>
      vec4 ahead=projectionMatrix*vec4(mvPosition.xyz*max(.2,1.-${reach.toFixed(2)}/length(mvPosition.xyz)),1.);
      gl_Position.z=ahead.z/ahead.w*gl_Position.w;
    `)
  }
  glow.material.customProgramCacheKey=()=>'spill'+reach
  return glow
}
export function staticHalo(g,x,y,z,size,color,opacity){
  return fixed(halo(g,x,y,z,size,color,opacity,true))
}
// The same radial texture, opacity and camera-facing size as an ordinary
// halo, without the lantern field's animated intensity.
export function haloBatch(parent,count,size,color,opacity=.6){
  const material=new T.MeshBasicMaterial({map:glowTexture(),color,opacity,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
  material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
      vec4 mvPosition=modelViewMatrix*instanceMatrix[3];
      mvPosition.xy+=position.xy;
      gl_Position=projectionMatrix*mvPosition;
    `)
  }
  const batch=new T.InstancedMesh(new T.PlaneGeometry(size,size),material,count)
  parent.add(fixed(batch))
  return batch
}
export function shadow(g,x,y,z,a,b,opacity=.68,col=0x110c29,shared=false){
  shadeMap??=radial(true)
  const key=col+'-'+opacity
  const material=shared&&shades.get(key)||new T.MeshBasicMaterial({map:shadeMap,color:col,transparent:true,opacity,depthWrite:false})
  if(shared)shades.set(key,material)
  const m=mesh(g,new T.PlaneGeometry(a,b),material,x,y+.012,z)
  m.rotation.x=-Math.PI/2
  return m
}
export function staticShadow(g,x,y,z,a,b,opacity,col){
  return fixed(shadow(g,x,y,z,a,b,opacity,col,true))
}
// Sweep an elliptical section over a 3D spine. Per-ring widths give tapered, curved silhouettes.
export function sweep(points,radii,aspect=1,sides=12,steps=20,gradient=null){
  // Hundreds of these are drawn out at the start, so no vertex makes a vector.
  const curve=spline(points),count=sides*(steps+1)
  const [positions,uv,colors]=[3,2,gradient?3:0].map(n=>new Float32Array(n*count))
  const indices=new (count>65535?Uint32Array:Uint16Array)(6*sides*steps)
  const center=v(),normal=v(),side=v(),axis=v(1,0,0)
  if(Math.abs(curve.getTangent(0).x)>.9)axis.set(0,0,1)
  for(let i=0;i<=steps;i++){
    const t=i/steps,f=t*(radii.length-1),k=Math.floor(f)
    const radius=T.MathUtils.lerp(radii[k],radii[Math.min(k+1,radii.length-1)],f-k)
    curve.getPoint(t,center);curve.getTangent(t,normal)
    side.crossVectors(normal,axis).normalize()
    axis.crossVectors(side,normal).normalize()
    for(let j=0;j<sides;j++){
      const a=tau*j/sides,p=radius*Math.cos(a),q=radius*aspect*Math.sin(a)
      const l=i*sides+j,o=3*l
      positions[o]=center.x+axis.x*p+side.x*q;positions[o+1]=center.y+axis.y*p+side.y*q;positions[o+2]=center.z+axis.z*p+side.z*q
      uv[2*l]=j/sides;uv[2*l+1]=t
      if(gradient){const {r,g,b}=gradient(t,a);colors[o]=r;colors[o+1]=g;colors[o+2]=b}
      if(i){
        const m=i*sides+(j+1)%sides,k=6*(l-sides)
        indices[k]=l-sides;indices[k+1]=m-sides;indices[k+2]=l
        indices[k+3]=m-sides;indices[k+4]=m;indices[k+5]=l
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(positions,3))
  geo.setAttribute('uv',new T.BufferAttribute(uv,2))
  if(gradient)geo.setAttribute('color',new T.BufferAttribute(colors,3))
  geo.setIndex(new T.BufferAttribute(indices,1));geo.computeVertexNormals();return geo
}
// Batch thousands of plant and architectural parts into a small set of draw calls.
export function batcher(g){
  const batches=new Map(),dummy=new T.Object3D()
  function grow(data){
    const next=new Float32Array(data.length*2)
    next.set(data)
    return next
  }
  function put(type,col,x,y,z,a,b=a,c=a,rx=0,ry=0,rz=0,light=false,frame=null){
    const variant=variants[type]
    const base=variant?variant[0]:type
    const key=base+light+(variant?'finish':'')
    let batch=batches.get(key)
    if(!batch)batches.set(key,batch={shape:geo[base],light,count:0,matrices:new Float32Array(16*8),colors:new Float32Array(3*8),ids:variant?[]:null})
    dummy.position.set(x,y,z);dummy.scale.set(a,b,c);dummy.rotation.set(rx,ry,rz,'YXZ');dummy.updateMatrix()
    if(frame)dummy.matrix.premultiply(frame)
    // Snapshot the numbers before the next placement reuses the frame and
    // tint. No need to keep a Matrix4 and a Color for every leaf.
    const i=batch.count++
    if(i*16===batch.matrices.length){
      batch.matrices=grow(batch.matrices)
      batch.colors=grow(batch.colors)
    }
    dummy.matrix.toArray(batch.matrices,16*i)
    const tint=typeof col==='number'?swatchOf(col):rgb(col)
    tint.toArray(batch.colors,3*i)
    if(variant)batch.ids.push(variant[1])
  }
  function flush(){
    for(const {shape,light,count,matrices,colors,ids} of batches.values()){
      const surface=!!ids
      const model=surface?shape.clone():shape
      if(surface)model.setAttribute('finishId',new T.InstancedBufferAttribute(new Float32Array(ids),1))
      const material=surface&&finishes.enamel?finishes.enamel:light?lit(0xffffff):matte
      const m=new T.InstancedMesh(model,material,count)
      m.userData.fixture=true
      m.userData.detailPlan=shape.userData.detailPlan
      m.userData.architecture=surface||shape===geo.cube||shape===geo.twig||shape===geo.post||shape===geo.pole||shape===geo.spike
      m.instanceMatrix.array.set(matrices.subarray(0,16*count))
      m.instanceColor=new T.InstancedBufferAttribute(colors.slice(0,3*count),3)
      m.castShadow=!light&&[geo.post,geo.pole,geo.rock,geo.ford,geo.crown,geo.spike,geo.cube,geo.twig].includes(shape)
      m.receiveShadow=!light&&(surface||[geo.rock,geo.crown,geo.bud,geo.leaf,geo.shard,geo.post].includes(shape))
      g.add(fixed(m))
    }
    batches.clear()
  }
  const inFrame=frame=>(type,col,x,y,z,a,b,c,rx,ry,rz,light)=>put(type,col,x,y,z,a,b,c,rx,ry,rz,light,frame)
  return {put,flush,inFrame}
}
