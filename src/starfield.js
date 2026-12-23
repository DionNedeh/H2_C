import {Vector3,MathUtils,BufferGeometry,Float32BufferAttribute} from 'three'
import {random} from './art.js'

// The angular disc, tilted equator and plane of the rings are shared by
// the star catalogue, the view through windows and the reflected sky.
const giant=new Vector3(-1,.329,-.25).normalize()
const right=new Vector3().crossVectors(giant,new Vector3(0,1,0)).normalize().applyAxisAngle(giant,-.226)
const north=new Vector3().crossVectors(right,giant)
const moon=new Vector3(-.397,.426,-1).normalize()
const radius=.213,slope=5.195
// A second river of stars climbs from the north-east, passes overhead and
// goes down in the south-west, where the painted one leaves the sky empty.
const river=new Vector3(.68,.27,.6).normalize()
const glsl=v=>'vec3('+v.toArray().map(n=>n.toFixed(9)).join(',')+')'
export const celestialFrame=`
const vec3 giantPole=${glsl(giant)};
const vec3 moonPole=${glsl(moon)};
const vec3 riverPole=${glsl(river)};
const float ringSlope=${slope};
vec2 giantFace(vec3 ray){
  return vec2(dot(ray,${glsl(right)}),dot(ray,${glsl(north)}))/${radius};
}
`

function transmission(ray){
  if(ray.dot(giant)>.86){
    const u=ray.dot(right)/radius,v=ray.dot(north)/radius
    const edge=MathUtils.smoothstep(Math.hypot(u,v),1.02,1.11)
    const ring=Math.hypot(u,v,v*slope)
    return edge*(1-.89*MathUtils.smoothstep(ring,1.08,1.18)*(1-MathUtils.smoothstep(ring,2.23,2.32)))
  }
  // The lilac disc is painted across the +Z seam in the panorama.
  if(ray.z>0){
    const x=Math.atan2(ray.x,ray.z)/.814,y=(Math.asin(ray.y)-.522)/.52
    return MathUtils.smoothstep(Math.hypot(x,y),1.,1.07)
  }
  return 1
}

export function starField(){
  const rnd=random(639),lines=[],points=[],magnitude=[]
  const ray=new Vector3(),last=new Vector3(),mid=new Vector3()
  function star(a,h,power){
    const r=Math.sqrt(1-h*h)
    ray.set(Math.sin(a)*r,h,Math.cos(a)*r)
    const light=transmission(ray)
    if(light>0){
      points.push(ray.x*309,h*309,ray.z*309)
      magnitude.push(power*light)
    }
    return light
  }
  const tau=Math.PI*2
  for(let i=0;i<14;i++){
    let a=tau*i/14,h=.19+rnd()*.36,join=false
    for(let j=0;j<7;j++){
      a+=.023+.027*rnd();h+=rnd()*.165-.076
      const light=star(a,h/Math.hypot(1,h),.54+.39*rnd())
      if(light<1||ray.dot(moon)>.995){join=false;continue}
      if(join&&transmission(mid.addVectors(ray,last).normalize())===1){
        for(const p of [last,ray])lines.push(p.x*309,p.y*309,p.z*309)
      }
      last.copy(ray);join=true
    }
  }
  // Equal areas on the celestial sphere have equal intervals in height.
  for(let i=0;i<1394;i++)star(rnd()*tau,.069+.931*rnd(),.114+.73*Math.pow(rnd(),8))
  // Star dust: thousands too faint to name, gathered along the river. They
  // come from a stream of their own, so every older star keeps its place.
  const dust=random(77041)
  for(let i=0;i<5200;i++){
    const a=dust()*tau,h=.075+.925*dust(),r=Math.sqrt(1-h*h),size=dust(),keep=dust()
    const off=Math.sin(a)*r*river.x+h*river.y+Math.cos(a)*r*river.z
    if(keep<.16+.84*Math.exp(-off*off*34))star(a,h,.03+.15*size*size*size)
  }
  const geometry=data=>new BufferGeometry().setAttribute('position',new Float32BufferAttribute(data,3))
  const dots=geometry(points)
  dots.setAttribute('magnitude',new Float32BufferAttribute(magnitude,1))
  return {dots,lines:geometry(lines)}
}
