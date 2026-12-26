import * as T from 'three'
import {joint} from './art.js'
import {v} from './motion.js'
import {bend,jointIndices} from './rig-batches.js'

// Give a finished part a row of joints along `path`, one at each cut. Between
// two cuts the surface follows one joint. Around a cut it blends over to the
// next, so a tail or an ear bends without a crease. The weights go into the
// shared geometry, and every copy of the model binds them to joints of its own.
export function limber(group,path,cuts){
  const curve=new T.CatmullRomCurve3(path.map(p=>v(...p))),samples=curve.getSpacedPoints(36)
  const rest=[v(),...cuts.map(u=>curve.getPointAt(u))],names=[group.name]
  let last=group
  for(const [i] of cuts.entries()){
    const step=rest[i+1].clone().sub(rest[i])
    last=joint(last,step.x,step.y,step.z)
    names.push(last.name=group.name+'.'+(i+1))
  }
  const edges=[0,...cuts,1],p=v()
  const reach=cuts.map((u,i)=>.5*Math.min(u-edges[i],edges[i+2]-u))
  function along(){
    let best=0,near=Infinity
    for(let i=0;i<samples.length;i++){
      const d=samples[i].distanceToSquared(p)
      if(d<near){near=d;best=i}
    }
    return best/(samples.length-1)
  }
  for(const m of group.children){
    if(!m.isMesh)continue
    const {position}=m.geometry.attributes,n=position.count
    const index=jointIndices(n,names.length),weight=new Uint8Array(n*4)
    let u=0
    for(let i=0;i<n;i++){
      // A hair is one loose triangle. It goes wherever its root does.
      if(!m.userData.fibres||i%3===0)u=along(p.fromBufferAttribute(position,i))
      let k=0,share=0
      for(let j=0;j<cuts.length;j++){
        const f=T.MathUtils.smoothstep(u,cuts[j]-reach[j],cuts[j]+reach[j])
        if(f>0){k=j;share=f}
      }
      const w=Math.round(255*share)
      if(w===255)index[4*i]=k+1
      else{index[4*i]=k;index[4*i+1]=w?k+1:0}
      weight[4*i]=w===255?255:255-w
      weight[4*i+1]=w===255?0:w
    }
    m.geometry.setAttribute('skinIndex',new T.BufferAttribute(index,4))
    m.geometry.setAttribute('skinWeight',new T.BufferAttribute(weight,4,true))
    m.userData.hinges={names,rest:rest.map(q=>q.toArray())}
  }
  return group
}

// Bind a fresh copy of a model. Copies share the shapes and nothing else.
export function hinge(root){
  const loose=[]
  root.traverse(o=>{if(o.userData.hinges)loose.push(o)})
  for(const m of loose){
    const {names,rest}=m.userData.hinges
    bend(m,names.map(name=>root.getObjectByName(name)),rest)
  }
}

// Move the origin of a part to its hinge and leave everything where it was.
export function pivot(group,x,y,z){
  group.position.x+=x;group.position.y+=y;group.position.z+=z
  for(const o of group.children){o.position.x-=x;o.position.y-=y;o.position.z-=z}
  return group
}
