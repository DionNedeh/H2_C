import {Frustum,Matrix4,Vector3} from 'three'

// The sun is directional. An object outside the view can still throw a
// shadow into it. Sweep its bounds along the rays, clipping the possible
// travel interval to all six camera planes. Reject only an empty interval.
// Keep a generous margin for the PCF footprint, bias and wind.
export class SunView extends Frustum{
  constructor(shadow){
    // Share the six live light planes. Three updates these in place, once
    // during scenery selection and again for the actual shadow pass.
    super(...shadow.getFrustum().planes)
    this.eye=new Frustum()
    this.clip=new Matrix4()
    this.dir=new Vector3()
    this.slopes=new Float64Array(6)
    this.enabled=false
  }
  aim(camera,sun,enabled){
    this.enabled=enabled
    if(!enabled)return
    this.eye.setFromProjectionMatrix(this.clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    this.dir.subVectors(sun.target.position,sun.position).normalize()
    for(let i=0;i<6;i++)this.slopes[i]=this.eye.planes[i].normal.dot(this.dir)
  }
  reaches(center,radius,box){
    let enter=0,leave=Infinity
    for(let i=0;i<6;i++){
      const plane=this.eye.planes[i],n=plane.normal,slope=this.slopes[i]
      const edge=box?
        n.x*(n.x>0?box.max.x:box.min.x)+n.y*(n.y>0?box.max.y:box.min.y)+n.z*(n.z>0?box.max.z:box.min.z)+plane.constant:
        plane.distanceToPoint(center)+radius
      const d=edge+.32
      if(slope>0)enter=Math.max(enter,-d/slope)
      else if(slope<0)leave=Math.min(leave,-d/slope)
      else if(d<0)return false
      if(enter>leave)return false
    }
    return true
  }
  intersectsSphere(s){
    return super.intersectsSphere(s)&&(!this.enabled||this.reaches(s.center,s.radius))
  }
  intersectsBox(b){
    return super.intersectsBox(b)&&(!this.enabled||this.reaches(null,0,b))
  }
}
