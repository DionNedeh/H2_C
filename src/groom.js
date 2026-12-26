import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import {mesh, rgb, random} from './art.js'
import {v, tau} from './motion.js'

// A surface made of elliptical rings. Use a smooth cross section even at the seam.
export function latitudes(rows,sides,sample){
  const count=sides*(rows+1),[positions,colors,uv]=[3,3,2].map(n=>new Float32Array(n*count))
  const indices=new (count>65535?Uint32Array:Uint16Array)(6*sides*rows)
  for(let i=0;i<=rows;i++)for(let j=0;j<sides;j++){
    const [p,c]=sample(i/rows,j*tau/sides),a=i*sides+j,o=3*a
    positions[o]=p.x;positions[o+1]=p.y;positions[o+2]=p.z
    colors[o]=c.r;colors[o+1]=c.g;colors[o+2]=c.b
    uv[2*a]=j/sides;uv[2*a+1]=i/rows
    if(i){
      const b=i*sides+(j+1)%sides,k=6*(a-sides)
      indices[k]=a-sides;indices[k+1]=b-sides;indices[k+2]=a
      indices[k+3]=b-sides;indices[k+4]=b;indices[k+5]=a
    }
  }
  const g=new T.BufferGeometry()
  g.setIndex(new T.BufferAttribute(indices,1))
  g.setAttribute('position',new T.BufferAttribute(positions,3))
  g.setAttribute('color',new T.BufferAttribute(colors,3))
  g.setAttribute('uv',new T.BufferAttribute(uv,2))
  g.computeVertexNormals()
  return g
}
// Cubic interpolation of the measured profile. Values are keyed to height.
export function profile(rows,y){
  let i=0
  while(i<rows.length-2&&rows[i+1][0]<y)i++
  const a=rows[Math.max(i-1,0)],b=rows[i],c=rows[i+1],d=rows[Math.min(i+2,rows.length-1)]
  const step=c[0]-b[0],f=T.MathUtils.clamp((y-b[0])/step,0,1)
  return b.slice(1).map((p,j)=>{
    const n=j+1
    const left=(c[n]-a[n])*step/(c[0]-a[0]),right=(d[n]-b[n])*step/(d[0]-b[0])
    return p+(c[n]-p)*f*f*(3-2*f)+f*(1-f)*((1-f)*left-f*right)
  })
}
export const velvet=new T.MeshStandardMaterial({vertexColors:true,roughness:.93})
const hair=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.95})
// The triangles inherit the colour and normals of the underlying skin. A few
// longer guard hairs give the silhouette a soft outline at grazing angles.
// Tens of thousands of hairs are combed at the start. They are written
// straight into their buffers.
const spare=v()
const within=(attr,a,b,c,u,w,out)=>out.fromBufferAttribute(attr,a).multiplyScalar(1-u-w)
  .addScaledVector(spare.fromBufferAttribute(attr,b),u).addScaledVector(spare.fromBufferAttribute(attr,c),w)
export function comb(part,count,seed,flow,material=hair){
  const rnd=random(seed),{position,normal,color,uv}=part.geometry.attributes,ids=part.geometry.index.array
  const [vertices,directions,tints,coords]=[9,9,9,6].map(n=>new Float32Array(n*count))
  const p=v(),n=v(),d=v(),q=v(),side=v(),end=v(),tint=v(),base=rgb(0xffffff)
  const areas=new Float64Array(ids.length/3)
  let area=0,at=0
  for(let i=0;i<ids.length;i+=3){
    p.fromBufferAttribute(position,ids[i])
    q.fromBufferAttribute(position,ids[i+1]).sub(p)
    d.fromBufferAttribute(position,ids[i+2]).sub(p)
    area+=q.cross(d).length()
    areas[i/3]=area
  }
  let face=0
  for(let k=0;k<count;k++){
    const w=(k+rnd())*area/count
    while(face<areas.length-1&&areas[face]<w)face++
    const i=3*face
    let u=rnd(),b=rnd()
    if(u+b>1){u=1-u;b=1-b}
    const one=ids[i],two=ids[i+1],three=ids[i+2]
    within(position,one,two,three,u,b,p);within(normal,one,two,three,u,b,n).normalize();within(color,one,two,three,u,b,tint)
    const along=uv.getY(one)*(1-u-b)+uv.getY(two)*u+uv.getY(three)*b
    const length=flow(d,p,along,n)
    if(!length)continue
    const guard=rnd()<.12
    d.addScaledVector(n,-d.dot(n)).normalize()
    side.crossVectors(n,d).normalize()
    d.addScaledVector(n,.18+.38*rnd()).addScaledVector(side,(rnd()-.5)*.34)
    end.copy(p).addScaledVector(d,length*(guard?1.41:.42+.62*rnd()))
    side.multiplyScalar(Math.min(.0029,length*.094)*(.38+.62*rnd())*(guard?.49:1))
    p.addScaledVector(n,-.00065)
    const o=9*at
    vertices[o]=p.x-side.x;vertices[o+1]=p.y-side.y;vertices[o+2]=p.z-side.z
    vertices[o+3]=p.x+side.x;vertices[o+4]=p.y+side.y;vertices[o+5]=p.z+side.z
    vertices[o+6]=end.x;vertices[o+7]=end.y;vertices[o+8]=end.z
    n.addScaledVector(d,(rnd()-.5)*.19).normalize()
    base.setRGB(tint.x,tint.y,tint.z).multiplyScalar(.58+.75*rnd())
    for(let j=0;j<3;j++){
      if(j===2)base.multiplyScalar(guard?1.67:1.26)
      const k=o+3*j
      directions[k]=n.x;directions[k+1]=n.y;directions[k+2]=n.z
      tints[k]=base.r;tints[k+1]=base.g;tints[k+2]=base.b
      coords[6*at+2*j+1]=along
    }
    at++
  }
  const g=new T.BufferGeometry()
  for(const [name,data,width] of [['position',vertices,3],['normal',directions,3],['color',tints,3],['uv',coords,2]])
    g.setAttribute(name,new T.BufferAttribute(at===count?data:data.slice(0,3*width*at),width))
  const layer=mesh(part,g,material)
  layer.userData.fibres=true
  return layer
}

// Collapse static detail into the nearest animated joint, keeping the rig light.
export function batchRig(root,{unmappedFur=false}={}){
  const joints=[]
  root.traverse(o=>{if(o.isGroup)joints.push(o)})
  for(const parent of joints){
    const groups=new Map()
    function gather(o){
      if(!o.isMesh||o.userData.dynamic)return
      for(const child of [...o.children])gather(child)
      if(o.children.length)return
      let m=o,transform=new T.Matrix4()
      while(m!==parent){m.updateMatrix();transform.premultiply(m.matrix);m=m.parent}
      if(!groups.has(o.material))groups.set(o.material,[])
      groups.get(o.material).push({o,transform})
      o.removeFromParent()
    }
    for(const child of [...parent.children])gather(child)
    for(const [mat,entries] of groups){
      const geometries=entries.map(({o,transform})=>{
        const geom=o.geometry
        // The strand's place along the skin is used while combing. Rigid,
        // vertex-coloured hair needs no copy of it in the merged buffers.
        // Dynamic hair (the brush) never goes through this path.
        if(unmappedFur&&o.userData.fibres&&!mat.map)geom.deleteAttribute('uv')
        // Only clone shared primitives. Each generated strand buffer is already unique.
        return (o.userData.fibres?geom:geom.clone()).applyMatrix4(transform)
      })
      const merged=geometries.length===1?geometries[0]:mergeGeometries(geometries)
      const part=mesh(parent,merged,mat)
      part.userData.rigid=true
      part.userData.fibres=entries[0].o.userData.fibres
    }
  }
}
