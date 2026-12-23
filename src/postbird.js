import * as T from 'three'
import {prepareFixtures} from './distance.js'
import {showBranch} from './rendering.js'
import {mailSwallow} from './mail-swallow.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {turned,opal} from './turnery.js'
import {elevation,waterLevel} from './land.js'
import {spring} from './springs.js'
import {postRuns} from './isles.js'
import {box,postalGoal,postalRadius} from './post.js'
import {tau,v,obstacles} from './motion.js'
import {batcher,mesh,joint,staticShadow,halo,staticHalo,lit} from './art.js'

const red=0xb73546,ink=0x362134,gold=0xeab36a,ivory=0xffdb9d,sky=0x97ffff
function postbox({scene,solid},box,fixtures){
  const root=joint(scene,box.x,box.y,box.z)
  root.rotation.y=-.83
  root.updateMatrix()
  const put=fixtures.inFrame(root.matrix)
  solid(box.x,box.y,box.z,.38,2.02)
  staticShadow(root,0,.01,0,1.97,1.78,.8)
  put('post',ink,0,.117,0,.46,.232,.46)
  put('enamel',red,0,.947,0,.333,1.53,.333)
  for(const y of [.225,.403,1.17,1.648,1.72])
    put('giltPost',gold,0,y,0,.364,.036,.364)
  for(let i=0;i<14;i++){
    const a=tau*i/14
    put('pole',0x923451,.33*Math.sin(a),.799,.33*Math.cos(a),.027,.69,.027)
  }
  put('lustre',red,0,1.716,0,.379,.263,.379)
  put('bud',gold,0,1.989,0,.087,.124,.087)
  put('gilt',gold,0,1.368,.348,.537,.174,.072)
  put('cube',ink,0,1.369,.387,.426,.104,.023)
  put('gilt',gold,0,.916,.326,.466,.321,.058)
  put('cube',ivory,0,.916,.345,.415,.269,.043,0,0,0,true)
  for(const s of [-1,1]){
    put('cube',red,s*.094,.967,.369,.237,.023,.023,0,0,s*.59)
    // Nested enamel feathers and a cap over each wing root.
    for(let i=0;i<4;i++){
      const x=s*(.44+i*.055),y=1.26+i*.124,a=s*(.2+i*.14)
      put('bud',gold,x,y,-.077,.286,.076,.055,0,0,a)
      put('ceramic',i%2?ivory:0xffb97b,x,y,-.077,.249,.051,.069,0,0,a)
    }
    put('giltPost',gold,s*.358,1.328,-.073,.111,.137,.111,Math.PI/2)
    put('ceramic',red,s*.358,1.328,.008,.086,.086,.042)
    put('gem',ivory,s*.358,1.328,.051,.038,.062,.017,0,0,0,true)
  }
  put('ceramic',red,0,.905,.385,.056,.056,.019)
  put('gem',gold,0,.905,.404,.025,.034,.007)
  for(let i=0;i<14;i++){
    const a=tau*i/14
    put('gem',gold,.339*Math.sin(a),1.536,.339*Math.cos(a),.041,.074,.014,0,a)
    put('bud',ivory,.345*Math.sin(a),1.54,.345*Math.cos(a),.017,.029,.014,0,a,0,true)
  }
  const flag=joint(root,.382,1.29,.035)
  mesh(flag,'pole',ink,0,.244,0,.023,.511,.023)
  mesh(flag,'cube',red,.118,.478,0,.226,.141,.055)
  mesh(flag,'bud',lit(ivory),.121,.472,.04,.05)
  const glint=halo(root,0,1.028,.472,1.15,0xffbb57,.38)
  // The little arm springs up when there is something to boast of, and stirs
  // in the night air like any other flag. The slot glows for a courier.
  const raise=spring(9,.3),glow=spring(3,1),phase=box.x*.7+box.z
  let shown=false
  return (t,s,dt,p)=>{
    const best=s.visits.best.size>0,near=s.visits.post?1-T.MathUtils.smoothstep(p.distanceTo(root.position),3,11):0
    raise(best?-.08:-1.62,dt,!shown);glow(near,dt,!shown);shown=true
    flag.rotation.z=raise.value+(best?.022*Math.sin(2.1*t+phase)+.012*Math.sin(5.3*t+phase):0)
    flag.rotation.y=best?.09*Math.sin(1.3*t+phase):0
    glint.material.opacity=.43+.14*Math.cos(3*t)+.3*glow.value
    glint.scale.setScalar(1.15*(1+.22*glow.value))
  }
}

// Survey the path under both sides of the torus on arrival. Keep that
// buffer fixed while the bells circle above it, even on a steep landing.
function deliveryRings(root){
  const rings=[ivory,sky].map((color,i)=>{
    const g=new T.TorusGeometry(1,.012,5,80).rotateX(Math.PI/2)
    const draw=mesh(root,g,lit(color)),p=g.attributes.position
    draw.name='Night Post · boundary'
    const flat=p.clone()
    return (center,radius)=>{
      const r=radius-(i?.032:.258)
      for(let j=0;j<p.count;j++){
        const x=flat.getX(j)*r,z=flat.getZ(j)*r
        const u=center.x+x,w=center.z+z
        const floor=Math.max(waterLevel(u,w),elevation(u,w))
        p.setXYZ(j,x,floor-center.y+.102+flat.getY(j),z)
      }
      p.needsUpdate=true;g.computeBoundingSphere()
    }
  })
  return (center,radius)=>{
    for(const fit of rings)fit(center,radius)
  }
}

function chime(root){
  const fit=deliveryRings(root),bells=[]
  const brass=0xc77e43
  const bell=turned([[-.163,.291,gold],[-.143,.324,brass],[-.112,.322,ink],
    [-.094,.304,gold],[-.078,.285,brass],[-.031,.214,gold],[.011,.204,red],
    [.124,.162,gold],[.15,.159,brass],[.208,.142,gold],[.248,.084,ink],
    [.248,.038,ink],[.153,.073,ink],[-.065,.169,brass],[-.163,.291]],16)
  const loop=turned([[-.014,.076,brass],[-.014,.109,gold],[.014,.109,brass],[.014,.076,ink],
    [-.014,.076]],14).rotateX(Math.PI/2).translate(0,.318,0)
  const tongue=turned([[-.325,0,ivory],[-.233,.097,sky],[-.162,.079,gold],[-.134,.018,brass],[.2,.018]],8)
  const casting=mergeGeometries([bell,loop,tongue])
  for(let i=0;i<3;i++){
    const body=mesh(root,casting,opal)
    body.name='Night Post · chime'
    staticHalo(body,0,-.22,0,1.68,0xffb755,.58)
    bells.push(body)
  }
  const threads=[]
  for(let i=0;i<3;i++){
    const points=[]
    for(let j=0;j<23;j++){
      const a=i*tau/3+j*.085
      points.push(v(Math.sin(a)*1.696,.22+.074*j,Math.cos(a)*1.696))
    }
    threads.push(new T.TubeGeometry(new T.CatmullRomCurve3(points),23,.009,4))
  }
  const ribbon=mesh(root,mergeGeometries(threads),lit(0xffc57f))
  let last,orbit
  return (t,p,radius)=>{
    if(p!==last){
      last=p
      fit(p,radius)
      // Pull the moving ornaments in beside pillars, trees and prism
      // housings. Leave the actual catch radius and its outline unchanged.
      orbit=1.59
      for(const o of obstacles){
        if(o.y>p.y+3.4||o.y+o.h<p.y+.2||o.koiOnly)continue
        const d=Math.hypot(p.x-o.x,p.z-o.z)
        if(d<.01)continue // The destination postbox sits inside the circle.
        orbit=Math.min(orbit,Math.max(.49,d-o.r-.6))
      }
      for(const b of bells)b.scale.setScalar(Math.min(1,orbit/.8))
      ribbon.scale.set(orbit/1.59,1,orbit/1.59)
    }
    bells.forEach((b,i)=>{
      const a=t*1.68+i*tau/3
      b.position.set(Math.sin(a)*orbit,2.68+.22*Math.sin(a*4),Math.cos(a)*orbit)
      // Each bell hangs back along its circle as it is carried round, and
      // swings a little wider at the top of every rise.
      b.rotation.set(.13+.09*Math.sin(t*4.2+i+1.1),a,(.316+.09*Math.sin(a*4))*Math.sin(t*4.2+i),'YXZ')
    })
    ribbon.rotation.y=t*1.47
    ribbon.position.y=.07*Math.sin(t*2.1)
  }
}
export function nightMail(context){
  const stands=joint(context.scene),fixtures=batcher(stands)
  const boxes=[box,...postRuns.map(r=>r.at(-1))].map(p=>postbox(context,p,fixtures))
  fixtures.flush()
  // Even a three-piece batch can span the whole archipelago.
  const showBoxes=prepareFixtures(stands,{minimum:1,roomy:true})
  const flock=joint(context.scene),target=joint(flock)
  // Made with the town, so that picking up a letter starts without a hitch.
  const guide=mailSwallow(flock),ring=chime(target)
  let previous=0,before=0
  return (t,camera,s,sun)=>{
    if(camera)showBoxes(camera,sun)
    const dt=Math.min(.1,Math.max(0,t-before));before=t
    for(const update of boxes)update(t,s,dt,s.p)
    showBranch(context.scene,flock,!!s.visits.post)
    if(!flock.visible)return
    const {p}=postalGoal(s.visits.post)
    target.position.copy(p)
    guide(t,Math.min(.1,t-previous),s,p)
    ring(t,p,postalRadius(s.visits.post))
    previous=t
  }
}
