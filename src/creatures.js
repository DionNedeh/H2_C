import * as T from 'three'
import {v,tau} from './motion.js'
import {joint,mesh,halo,lit,sweep,rgb} from './art.js'
import {batchRig,latitudes} from './groom.js'

const smooth=T.MathUtils.smoothstep
// Sample the surface in local coordinates, so tiny features stay seated in
// the lit crescent even after changes to its horns or the cheek contour.
function faceDepth(geometry){
  const ray=new T.Ray(v(),v(0,0,-1)),hit=v(),a=v(),b=v(),c=v()
  const points=geometry.attributes.position,ids=geometry.index.array
  return (x,y)=>{
    let depth=-1
    ray.origin.set(x,y,1)
    for(let j=0;j<ids.length;j+=3){
      a.fromBufferAttribute(points,ids[j]);b.fromBufferAttribute(points,ids[j+1]);c.fromBufferAttribute(points,ids[j+2])
      if(ray.intersectTriangle(a,b,c,false,hit))depth=Math.max(depth,hit.z)
    }
    return depth
  }
}
function crescent(body){
  const path=[v(.207,-.14,0),v(.016,-.184,0),v(-.132,-.081,0),v(-.139,.094,0),v(-.033,.211,0),v(.082,.239,0)]
  const skin=sweep(path,[.001,.08,.121,.112,.056,.001],1.18,32,46,()=>rgb(0xffffff))
  const {position,color}=skin.attributes
  const craters=[[-.207,.092,.022],[-.175,.127,.011],[-.04,-.181,.025],[.017,-.189,.011],[-.144,-.194,.014]]
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
    const warmth=.29+.47*smooth(y,-.22,.155)+.24*smooth(x,-.15,.08)
    const c=rgb(0xf38a39).lerp(rgb(0xfff2a8),warmth).lerp(rgb(0xfff5d1),.52*smooth(x,.034,.156))
    for(const [cx,cy,r] of craters){
      const d=Math.hypot(cx-x,cy-y)/r
      c.lerp(rgb(0xc05938),.44*(1-smooth(d,.48,1)))
      c.lerp(rgb(0xffefac),.6*(1-smooth(Math.abs(d-1),0,.42)))
    }
    if(z>0)for(const side of [-1,1]){
      const blush=Math.exp(-(((y+.018)/.018)**2+((x+.138-side*.074)/.029)**2))
      c.lerp(rgb(0xf26c65),blush*.95)
    }
    color.setXYZ(i,c.r,c.g,c.b)
  }
  mesh(body,skin,new T.MeshStandardMaterial({
    vertexColors:true,emissive:0xfe8426,emissiveIntensity:.48,roughness:.54
  }))
  const depth=faceDepth(skin),eyes=joint(body,0,.015,0)
  const dark=new T.MeshBasicMaterial({vertexColors:true})
  for(const side of [-1,1]){
    const x=-.138+side*.055,z=depth(x,.015)+.002
    const pupil=latitudes(9,14,(t,a)=>{
      const r=Math.sin(Math.PI*t),tone=rgb(0x2c1431).lerp(rgb(0x804349),1-smooth(t,.04,.46))
      return [v(x+.015*r*Math.sin(a),-.024*Math.cos(Math.PI*t),z+.014*r*Math.cos(a)),tone]
    })
    mesh(eyes,pupil,dark)
    mesh(eyes,'bud',lit(0xfffaeb),x-.004,.008,z+.013,.0042)
  }
  const smile=[]
  for(let i=0;i<5;i++){
    const u=.5*i-1,x=-.138+.021*u,y=-.036+.01*u*u
    smile.push(v(x,y,depth(x,y)+.002))
  }
  mesh(body,sweep(smile,[.001,.004,.0041,.004,.001],1,6,11,()=>rgb(0x762833)),dark)
  // A tiny four-point sparkle hangs between the two tips.
  const star=joint(body,.096,.094,.012)
  for(let i=0;i<2;i++)mesh(star,'gem',lit(0xffec96),0,0,0,.009,.033,.012).rotation.z=i*Math.PI/2
  batchRig(body)
  return {eyes,star}
}

// A tiny character that follows with inertia instead of inheriting the camera transform.
export function moon(scene,nyx){
  const g=joint(scene,1.17,1.64,9.97),body=joint(g)
  g.name='Crescent';body.name='Crescent face'
  const {eyes,star}=crescent(body)
  const aura=halo(g,0,0,0,1.59,0xffb750,.53)
  const gems=[]
  for(let i=0;i<3;i++)gems.push(mesh(g,'gem',lit(0xffdb70),0,0,0,.034,.068,.034))
  const d=v(),target=v(),free=v(),overPalm=v(),tipView=v(),aimView=v()
  let room,wasHidden=false
  return (t,dt,p,camera)=>{
    g.visible=!p.portrait
    d.copy(camera.position).sub(p.p).setY(0).normalize()
    const width=p.room?-1.03:1.13
    target.set(width*d.z,1.67+.092*Math.sin(t*2.81),-width*d.x).add(p.p).addScaledVector(d,-.47)
    if(p.ride)target.y+=.47
    // A high swish can otherwise cover the companion's face. Compare their
    // projections at the same depth and let the orbit rise gently over it.
    if(!p.room&&nyx?.tailTip){
      tipView.copy(nyx.tailTip).applyMatrix4(camera.matrixWorldInverse)
      aimView.copy(target).applyMatrix4(camera.matrixWorldInverse)
      if(tipView.z<-.25&&aimView.z<tipView.z){
        const depth=aimView.z/tipView.z
        const dx=aimView.x-.132-tipView.x*depth
        const dy=aimView.y-tipView.y*depth
        const near=(1-smooth(Math.abs(dx),.22,.79))*(1-smooth(Math.abs(dy),.48,.97))
        target.y+=near*T.MathUtils.clamp(.62-dy,0,.676)
      }
    }
    // The opening crescent floats directly over the animated palm. Blend to
    // an independently smoothed shoulder orbit once control passes to Nyx.
    if(room!==p.room||wasHidden||free.distanceToSquared(target)>25)free.copy(target)
    room=p.room;wasHidden=!g.visible
    free.lerp(target,1-Math.exp(-dt*(p.ride||p.quest.trip?10.7:5.1+5*(p.sprint||0))))
    g.position.copy(free)
    const opening=T.MathUtils.smoothstep(p.title||0,.01,.98)
    body.scale.setScalar(1-.115*opening)
    if(nyx&&p.title>.001){
      overPalm.copy(nyx.hand)
      overPalm.y+=.296+.031*Math.sin(2.81*t)
      g.position.lerp(overPalm,opening)
    }
    nyx?.moonLight?.copy(g.position).applyMatrix4(camera.matrixWorldInverse)
    body.lookAt(camera.position)
    body.rotateZ(.114*Math.sin(t*1.71)+.066*(p.bank||0))
    body.rotateY(.075*Math.sin(t*1.45))
    eyes.scale.y=1-.95*Math.pow(Math.max(0,Math.sin(t*1.56)),127)
    star.rotation.z=.67*t
    star.scale.setScalar(.64+.39*Math.sin(3.12*t))
    star.position.y=.085+.012*Math.cos(2.26*t)
    aura.material.opacity=.48+.068*Math.cos(t*2.81)+(p.aim?.21:0)
    gems.forEach((m,i)=>{
      m.visible=p.quest.stage==='music'&&p.quest.beat===i||p.finished
      m.position.set(Math.cos(3*t+i*tau/3)*.317,.28+.05*Math.sin(i+t*2),.18*Math.sin(3*t+i*tau/3))
    })
  }
}
export {whales} from './skywhales.js'
