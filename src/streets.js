import * as T from 'three'
import {tau} from './motion.js'
import {here,elevation} from './land.js'
import {brass} from './isles.js'
import {random,mesh,joint,batcher,lit} from './art.js'

// Scatter in ribbons along the outside of a bend. The same signed distance
// used to stamp paving keeps the beds off crossings and shop thresholds.
export function borders({city,street,garden,foliage,routes,lamps,put,glow,flowers,accent,free}){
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
          const floor=elevation(u,w)
          const h=(.29+.28*rnd())*size
          put('leaf',orchard?0x596338:0x256066,u,floor+.46*h,w,.019,h*.63,.021)
          put('bud',c,u,floor+h,w,.064,.081,.064,.49,b)
          if(n===0)glow('bud',accent,u,floor+h+.064,w,.025)
          else put('leaf',0xffd6c3,u,floor+h+.044,w,.038,.059,.046,.93,b)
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
  const gold=0xf4b866,china=0xffead4,tea=0x873536
  base.position.copy(origin);base.rotation.y=angle;base.updateMatrix()
  const add=(shape,tint,X,Y,Z,w,h=w,d=w,rx=0,ry=0,rz=0,light=false)=>
    put(shape,tint,X,Y,Z,w,h,d,rx,ry,rz,light,base.matrix)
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
  add('post',gold,0,.754,0,.456,.055,.456)
  add('post',color,0,.779,0,.431,.034,.431)
  for(let j=-1;j<=1;j++){
    const u=j*.268,w=j===0?-.167:.106,h=.805
    add('post',china,u,h,w,.146,.022,.146)
    add('ring',gold,u,h+.014,w,.128,.128,.313,Math.PI/2)
    add('bud',j===0?color:china,u,h+.084,w,.099,.094,.099)
    add('hoop',gold,u+.089,h+.11,w,.055,.048,.202)
    if(j===0){
      add('bud',gold,u,h+.19,w,.035)
      add('spike',china,u-.091,h+.118,w,.037,.138,.037,.04,0,.904)
    }else{
      add('post',china,u,h+.135,w,.097,.076,.097)
      add('ring',gold,u,h+.172,w,.098,.098,.24,Math.PI/2)
      add('post',tea,u,h+.175,w,.081,.008,.081)
    }
  }
  lamps.pool(x,y,z,2.23,2.17,.72)
  glow('bud',0xffbd7b,x,y+1.14,z,.042)
  lamps.light(x,y+1.14,z,1.73,0xffb867,.58)
  // Steam draws a loop in the air above the pot.
  const steam=joint(ctx.close||ctx.scene,x,y+1.04,z),batch=batcher(steam)
  for(let i=0;i<22;i++){
    const a=i*tau/22
    batch.put(i%3?'bud':'gem',i%2?0xffdfb6:wonder,.268*Math.cos(a),.451*Math.sin(a),0,.013,i%3?.013:.041,.013,0,0,a,true)
  }
  batch.flush()
  steam.rotation.y=angle
  ctx.updates.push((t,cam,s)=>{
    steam.visible=s.p.distanceToSquared(origin)<20**2
    if(!steam.visible)return
    steam.position.y=y+1.31+.052*Math.sin(t*1.7)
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
  const amber=city===brass
  const paths=amber?[[4,8,7],[-16,-3,6],[14,-14,5]]:[[9,-7,8],[-7,11,6],[-12,-18,5]]
  const flocks=paths.map(([u,w,span],index)=>{
    const center=here(city.x+u,city.z+w),g=joint(close)
    const signs=[]
    for(const s of [-1,1]){
      const wing=joint(g)
      const triangle=new T.BufferGeometry()
      triangle.setAttribute('position',new T.Float32BufferAttribute([0,0,.38,s*.84,.101,-.45,0,0,-.26],3))
      triangle.computeVertexNormals()
      mesh(wing,triangle,new T.MeshLambertMaterial({color:amber?0xffdfac:0xbefdfb,side:T.DoubleSide}))
      mesh(wing,'gem',lit(amber?0xffba8a:0xc7e0ff),.28*s,.04,-.083,.076,.025,.097)
      signs.push(wing)
    }
    mesh(g,'gem',0xb57665,0,0,.01,.076,.093,.57)
    mesh(g,'bud',lit(0xffebcd),0,.009,.375,.064)
    const paper=batcher(g)
    for(let k=0;k<10;k++)paper.put('gem',k%2?0xffffcd:ctx.accent,.063*Math.sin(k),-.065*k,-.48-k*.145,.032-.002*k,.025,.088,0,0,0,true)
    paper.flush()
    return (t,cam,s)=>{
      g.visible=s.p.distanceToSquared(center)<32**2
      if(!g.visible)return
      const u=t*.38+index*2.516
      g.position.set(center.x+span*Math.sin(u),center.y+4.67+.56*Math.sin(u*3),center.z+.63*span*Math.cos(u))
      // A wing crossing the near plane can fill the view with one triangle.
      const clearance=g.position.distanceToSquared(cam.position)
      if(clearance<1.21){g.visible=false;return}
      g.scale.setScalar(T.MathUtils.smoothstep(clearance,1.21,4.84))
      g.rotation.set(.074*Math.sin(t),Math.atan2(Math.cos(u),-.63*Math.sin(u)),-.28+.17*Math.cos(u*2),'YXZ')
      signs.forEach((a,i)=>a.rotation.z=(i?1:-1)*(.29+.44*Math.sin(4.37*t+index)))
    }
  })
  updates.push((...args)=>flocks.forEach(f=>f(...args)))
}
