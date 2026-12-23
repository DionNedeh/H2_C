import {BufferGeometry,Float32BufferAttribute} from 'three'
import {tide} from './land.js'

// The playable plateau stays level. At its coast the sea rolls away with a
// horizontal tangent, so the angle of the horizon changes with the observer.
export const globe={x:-2,z:-29,coast:62,radius:510,reach:322}
export function seaLevel(x,z){
  const dx=x-globe.x,dz=z-globe.z,beyond=Math.max(0,Math.sqrt(dx*dx+dz*dz)-globe.coast)
  return tide-beyond*beyond/(2*globe.radius)
}
export function seaMesh(){
  const points=[globe.x,tide,globe.z],indices=[]
  const sectors=192,rings=57
  for(let j=0;j<rings;j++){
    const radius=globe.coast+(globe.reach-globe.coast)*j/(rings-1)
    for(let i=0;i<sectors;i++){
      const a=i*2*Math.PI/sectors
      const x=globe.x+Math.sin(a)*radius,z=globe.z+Math.cos(a)*radius
      points.push(x,seaLevel(x,z),z)
      const current=1+sectors*j+i,next=1+sectors*j+(i+1)%sectors
      if(!j)indices.push(0,current,next)
      else indices.push(current-sectors,current,next,next,next-sectors,current-sectors)
    }
  }
  const mesh=new BufferGeometry()
  mesh.setAttribute('position',new Float32BufferAttribute(points,3))
  mesh.setIndex(indices)
  return mesh
}
