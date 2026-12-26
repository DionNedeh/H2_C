import {Frustum,Matrix4,Vector3} from 'three'

// Allow for the PCF footprint, bias and wind.
const reach=.32

// Long lists of boxes keep them as six numbers each, one after the other, and
// a view as the four numbers of each of its planes.
export function flatten(boxes){
  const out=new Float64Array(6*boxes.length)
  for(let i=0;i<boxes.length;i++){
    const {min,max}=boxes[i],k=6*i
    out[k]=min.x;out[k+1]=min.y;out[k+2]=min.z
    out[k+3]=max.x;out[k+4]=max.y;out[k+5]=max.z
  }
  return out
}
export function layPlanes({planes},out){
  for(let i=0,k=0;i<6;i++,k+=4){
    const {normal:n,constant}=planes[i]
    out[k]=n.x;out[k+1]=n.y;out[k+2]=n.z;out[k+3]=constant
  }
  return out
}
// As Frustum.intersectsBox has it.
export function meets(planes,boxes,i){
  for(let k=0,b=6*i;k<24;k+=4){
    const x=planes[k],y=planes[k+1],z=planes[k+2]
    if(x*boxes[x>0?b+3:b]+y*boxes[y>0?b+4:b+1]+z*boxes[z>0?b+5:b+2]+planes[k+3]<0)return false
  }
  return true
}

// The sun is directional. An object outside the view can still throw a
// shadow into it. Sweep its bounds along the rays, clipping the possible
// travel interval to all six camera planes. Reject only an empty interval.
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
    this.slack=reach
    this.flat=new Float64Array(24)
    this.flatEye=new Float64Array(24)
  }
  aim(camera,sun,enabled){
    this.enabled=enabled
    if(!enabled)return
    this.dir.subVectors(sun.target.position,sun.position).normalize()
    this.look(camera)
  }
  look(camera){
    this.eye.setFromProjectionMatrix(this.clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    for(let i=0;i<6;i++)this.slopes[i]=this.eye.planes[i].normal.dot(this.dir)
  }
  reaches(center,radius,box){
    let enter=0,leave=Infinity
    for(let i=0;i<6;i++){
      const plane=this.eye.planes[i],n=plane.normal,slope=this.slopes[i]
      const edge=box?
        n.x*(n.x>0?box.max.x:box.min.x)+n.y*(n.y>0?box.max.y:box.min.y)+n.z*(n.z>0?box.max.z:box.min.z)+plane.constant:
        plane.distanceToPoint(center)+radius
      const d=edge+this.slack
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
  // The same answer for one box of a long list. Call lay() first, whenever the
  // light or the camera has moved.
  lay(){
    layPlanes(this,this.flat)
    if(this.enabled)layPlanes(this.eye,this.flatEye)
  }
  takes(boxes,i){
    if(!meets(this.flat,boxes,i))return false
    if(!this.enabled)return true
    const {flatEye:planes,slopes,slack}=this
    let enter=0,leave=Infinity
    for(let j=0,k=0,b=6*i;j<6;j++,k+=4){
      const x=planes[k],y=planes[k+1],z=planes[k+2],slope=slopes[j]
      const d=x*boxes[x>0?b+3:b]+y*boxes[y>0?b+4:b+1]+z*boxes[z>0?b+5:b+2]+planes[k+3]+slack
      if(slope>0)enter=Math.max(enter,-d/slope)
      else if(slope<0)leave=Math.min(leave,-d/slope)
      else if(d<0)return false
      if(enter>leave)return false
    }
    return true
  }
  // Nothing inside this box needs its own test.
  containsBox(b){
    return encloses(this,b)&&(!this.enabled||encloses(this.eye,b))
  }
}

export function encloses(frustum,{min,max}){
  for(let i=0;i<6;i++){
    const {normal:n,constant}=frustum.planes[i]
    if(!(n.x*(n.x>0?min.x:max.x)+n.y*(n.y>0?min.y:max.y)+n.z*(n.z>0?min.z:max.z)+constant>=0))return false
  }
  return true
}

// A copy of the light's view with room to spare. Whatever it selects stays
// complete while the live one moves, turns or slides inside it.
const swing=.008,depth=76
export class RoomySun extends SunView{
  constructor(){
    super({getFrustum:()=>new Frustum()})
    // Over the depth of the light box, a small change in its direction
    // moves the far end of a shadow by this much.
    this.slack=reach+swing*depth
    this.corner=new Vector3()
  }
  fit(sun,camera,room){
    for(let i=0;i<6;i++)this.planes[i].copy(sun.planes[i]).constant+=room
    this.enabled=!!sun.enabled
    if(!this.enabled)return
    this.dir.copy(sun.dir)
    this.look(camera)
  }
  covers(sun){
    if(this.enabled!==!!sun.enabled||this.enabled&&this.dir.distanceToSquared(sun.dir)>swing*swing)return false
    // Opposite faces of the light box are neighbours in the list. Its axes
    // are square to each other, so three faces give a corner directly.
    const {planes}=sun
    for(let i=0;i<8;i++){
      this.corner.set(0,0,0)
      for(let k=0;k<3;k++){
        const {normal,constant}=planes[2*k+(i>>k&1)]
        this.corner.addScaledVector(normal,-constant)
      }
      if(!this.containsPoint(this.corner))return false
    }
    return true
  }
}
