import * as T from 'three'
import {tau} from './motion.js'
import {here,elevation} from './land.js'
import {brass} from './isles.js'
import {random,joint,batcher} from './art.js'
import {paperKites} from './paper-kite.js'
import {cup,teapot} from './porcelain.js'

// Scatter in ribbons along the outside of a bend. The same signed distance
// used to stamp paving keeps the beds off crossings and shop thresholds.
export function borders({city,street,garden,foliage,routes,lamps,put,flowers,accent,free}){
  const rnd=random(83837+city.id),orchard=city===brass
  for(const [j,road] of routes.entries()){
    for(let i=3;i<road.length-3;i+=2){
      const p=road[i],dir=road[i+2].clone().sub(road[i-2]).normalize()
      for(const side of [-1,1]){
        const phase=side*i*.11+j*2.73+side*1.39
        const size=.54+.29*Math.sin(phase)+.25*Math.cos(phase*1.731)
        if(size<.19)continue
        const d=side*((j?1.43:2.04)+.17+rnd()*.46)
        const x=p.x+d*dir.z,z=p.z-d*dir.x
        if(street(x,z)<.075||!free(x,z,.05))continue
        const y=elevation(x,z)
        foliage.bush(x,y,z,size*1.09)
        if(i%4===1)garden.rosette(x,y,z,.287+.83*size)
        lamps.pool(x,y,z,1.1+size,1.3+size,.63)
        if(size<.4)continue
        const c=flowers[Math.floor(rnd()*flowers.length)]
        for(let n=0;n<3;n++){
          const b=rnd()*tau,u=x+Math.sin(b)*.234,w=z+Math.cos(b)*.234
          const h=(.263+.28*rnd())*size
          garden.blossom(put,u,w,h,.052+.063*size,.09+.105*size,b,
            orchard?0x596338:0x256066,c,n===0?accent:0xffd6c3)
        }
        if(i%10===1)lamps.light(x,y+size*.63,z,1.28,accent,.45)
      }
    }
  }
}

// Sheltered tea parties that only reveal their scale at paw height.
// Cups and saucers share the city's existing batches.
function teatime(ctx,origin,angle,color,wonder){
  const {put,glow,lamps}=ctx
  const {x,y,z}=origin,base=new T.Object3D()
  const gold=0xf4b866,china=0xffead4
  base.position.copy(origin);base.rotation.y=angle;base.updateMatrix()
  const inFrame=frame=>(shape,tint,X,Y,Z,w,h=w,d=w,rx,ry,rz,light)=>
    put(shape,tint,X,Y,Z,w,h,d,rx,ry,rz,light,frame)
  const add=inFrame(base.matrix)
  for(let i=0;i<6;i++){
    const a=i*2.39,r=i===0?0:.6+.13*i,u=r*Math.cos(a),w=r*Math.sin(a)
    const h=i===0?.63:.13+i*.049,R=h*(i===0?.77:.58)
    const soil=elevation(x+u*Math.cos(angle)+w*Math.sin(angle),z-u*Math.sin(angle)+w*Math.cos(angle))-y
    const top=Math.max(.96*h,soil+.03)
    add('bud',0xf4cdac,u,(soil+top)/2-.028,w,.128*h,(top-soil)/2+.028,.151*h)
    add('bud',china,u,h*.84,w,R*.82,h*.084,R*.82)
    add('bud',i%3===1?0xaa73c9:color,u,h,w,R,h*.269,R)
    for(let k=0;k<8;k++){
      const b=k*tau/8+i
      add('bud',0xffe5b3,u+.69*R*Math.sin(b),1.193*h,w+.69*R*Math.cos(b),R*.077,h*.024,.084*R)
    }
  }
  // Seat the tray above the domed mushroom cap. Two tiny cups face
  // out across the rim, with the spout just behind them.
  add('giltPost',gold,0,.782,0,.456,.055,.456)
  add('enamel',color,0,.804,0,.431,.034,.431)
  const top=.821
  for(const side of [-1,1]){
    const stand=new T.Matrix4().makeRotationY(side===1?0:Math.PI)
    stand.setPosition(side*.226,top,.119).premultiply(base.matrix)
    cup(inFrame(stand),0,0,0,.103,china)
  }
  const pot=new T.Matrix4().makeScale(.277,.277,.277)
  pot.setPosition(0,top,-.146).premultiply(base.matrix)
  teapot(inFrame(pot),color)
  lamps.pool(x,y,z,2.23,2.17,.72)
  const spout=new T.Vector3(-.746,.751,0).applyMatrix4(pot)
  glow('bud',0xffbd7b,spout.x,spout.y+.053,spout.z,.032)
  lamps.light(spout.x,spout.y+.053,spout.z,1.73,0xffb867,.58)
  // Steam draws a loop in the air above the pot.
  const steam=joint(ctx.close||ctx.scene,spout.x,spout.y,spout.z),batch=batcher(steam)
  for(let i=0;i<22;i++){
    const a=i*tau/22
    batch.put(i%3?'bud':'gem',i%2?0xffdfb6:wonder,.268*Math.cos(a),.451*Math.sin(a),0,.013,i%3?.013:.041,.013,0,0,a,true)
  }
  batch.flush()
  steam.rotation.y=angle
  ctx.updates.push((t,cam,s)=>{
    steam.visible=s.p.distanceToSquared(origin)<20**2
    if(!steam.visible)return
    steam.position.y=spout.y+.51+.052*Math.sin(t*1.7)
    steam.rotation.z=.35*Math.sin(t*2.3)
    steam.rotation.y=angle+t*.97
  })
}
export function teaTables(ctx){
  const c=ctx.city
  const spots=c?c===brass?[[-8,-12,1.21],[6,18,2.73]]:[[-14,2,.49],[19,11,-.8]]:
    [[-5.32,7.37,1.7],[9.63,-38.44,2.7],[32.26,-9.73,-1.4],[-12.2,-53.3,1.4]]
  for(const [u,w,a] of spots){
    const p=here((c?.x||0)+u,(c?.z||0)+w)
    if(ctx.free&&!ctx.free(p.x,p.z,.49))continue
    teatime(ctx,p,a,c&&c!==brass?0x7650bf:0xe65b5a,ctx.accent||0xb3e6ff)
    ctx.solid(p.x,p.y-.2,p.z,.419,1.25)
  }
}

// Folded letters skim the canopy, trailing little sparks of sealing wax.
export function paperFlights(ctx){
  const {city,close,updates}=ctx
  const amber=city===brass,kite=paperKites(amber,ctx.accent)
  // Leave room for the wingtips around the high shop roofs, fruit trees
  // and the shell even when its pearl is fully raised.
  const paths=amber?[[-2,9,5],[-14,-4,5],[15,-14,4]]:[[13,-12,5.5],[-7,9,6],[-6.5,-22,3.5]]
  const flocks=paths.map(([u,w,span],index)=>{
    const center=here(city.x+u,city.z+w),g=joint(close)
    const pose=kite(g)
    g.name=city.name+' · Flying letter'
    return (t,cam,s)=>{
      g.visible=s.p.distanceToSquared(center)<32**2
      if(!g.visible)return
      const u=t*.38+index*2.516
      g.position.set(center.x+span*Math.sin(u),center.y+4.67+.56*Math.sin(u*3),center.z+.63*span*Math.cos(u))
      // Keep the full wingspan clear of the near plane.
      const clearance=g.position.distanceToSquared(cam.position)
      if(clearance<1.21){g.visible=false;return}
      g.scale.setScalar(T.MathUtils.smoothstep(clearance,1.21,4.84))
      g.rotation.set(.074*Math.sin(t),Math.atan2(Math.cos(u),-.63*Math.sin(u)),-.28+.17*Math.cos(u*2),'YXZ')
      pose(4.37*t+index)
    }
  })
  updates.push((...args)=>flocks.forEach(f=>f(...args)))
}
