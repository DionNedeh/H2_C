import * as T from 'three'
import {random} from './art.js'
import {fixed} from './rendering.js'
import {masonry} from './harbor-mesh.js'
import {tile} from './harbor-atlas.js'
import {brass,terrace} from './isles.js'
import {wallFoot} from './quay-arcades.js'
import {seaLevel} from './world.js'
import {tau} from './motion.js'

// The working edge of a harbour. Weed and barnacles mark how high the tide
// climbs the wall, steps go down to small boats, and the promenade keeps its
// rope, pots and life rings close by the railing. One mesh to a city holds
// all of it. Whatever floats rocks about a mooring of its own.
export function quaysidePlan(city,rim){
  const rnd=random(5501+city.id),n=rim.length
  // The outward side of the wall at any point of the survey, whole or not.
  const at=(k,out=0,along=0)=>{
    const a=k*tau/n+along/34.54,r=34.54+out
    return {x:city.x+r*Math.sin(a),z:city.z+r*Math.cos(a),a}
  }
  // The sea curves away below the far side of each island. Steps go where
  // the ledge is within reach of the water, spread out along that shore.
  // The turned piers and the lamps above them fall on every eighth post.
  const near=rim.map((p,i)=>i).filter(i=>i%8===2&&wallFoot(rim[i],i).sill-wallFoot(rim[i],i).water<2.2)
  // Count on from the widest gap, so that one unbroken shore is divided.
  const gap=near.map((k,i)=>(k-near.at(i-1)+n)%n),first=gap.indexOf(Math.max(...gap))
  const shore=near.map((_,i)=>near[(first+i)%near.length])
  const flights=Array.from({length:4},(_,i)=>shore[Math.round((i+.5)/4*(shore.length-1))]).filter((k,i,all)=>all.indexOf(k)===i)
  const boats=flights.map((k,i)=>({...at(k+3+.8*rnd(),3.3+.35*rnd()),hue:i,phase:tau*rnd()}))
  const buoys=Array.from({length:6},(_,i)=>({...at(shore[0]+((shore.at(-1)-shore[0]+n)%n)*(i+.3+.4*rnd())/6,6.4+3.6*rnd()),phase:tau*rnd(),hue:i%2}))
  return {at,flights,boats,buoys}
}
export function quayside(ctx,rim){
  const {city,metal,roof,accent,lamps,updates,free}=ctx,warm=city===brass
  const rnd=random(9311*city.id),{at,flights,boats,buoys}=quaysidePlan(city,rim)
  const host={coords:[],colors:[],uv:[],indices:[]},moorings=[]
  const m=masonry(ctx.close,ctx.material,0,host)
  // Everything built since the last call rocks about the same mooring.
  const moor=(x=0,z=0,phase=0,heave=0)=>{while(moorings.length<host.coords.length/3*4)moorings.push(x,z,phase,heave)}
  const stone=warm?0xd9a08f:0x9fa3e2,weed=warm?0x2c5a4a:0x1f5f66,frond=warm?0x7f9a55:0x4fae9a,iron=warm?0x5c4358:0x3d4a78
  const wall=(p,i,d,h)=>{const o=wallFoot(p,i);return [p.x-p.nx*d,o.water+h,p.z-p.nz*d]}
  // How far out the rock stands at a height above the water.
  const face=(p,i,h)=>{
    const {out,water,shelf}=wallFoot(p,i)
    return T.MathUtils.mapLinear(h,.192,shelf-water,out,1.38)+.025
  }
  const lerp=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k)
  // The weed thins upward into the colour of the rock behind it. Its upper
  // edge wanders in long scallops, never twice the same.
  const rockface=warm?0x6b3f58:0x4d5688
  const climb=(i,k)=>{const u=i+k/4;return .3+.11*Math.sin(u*2.17)+.09*Math.sin(u*5.3+1)+.07*Math.sin(u*11.9)}
  for(const [i,p] of rim.entries()){
    const j=(i+1)%rim.length,q=rim[j],{sill,water}=wallFoot(p,i)
    const row=(f,h)=>lerp(wall(p,i,face(p,i,h),h),wall(q,j,face(q,j,h),h),f)
    for(let k=0;k<4;k++){
      const f=k/4,e=(k+1)/4,h0=climb(i,k),h1=climb(i+(k===3?1:0)-(k===3&&j===0?rim.length:0),(k+1)%4)
      const tone=new T.Color(weed).lerp(new T.Color(frond),.12+.3*Math.abs(Math.sin(i*3.1+k*1.7))).getHex()
      m.face(row(f,.02),row(e,.02),row(e,h1*.55),row(f,h0*.55),0,tone,.42,.7)
      m.face(row(f,h0*.55),row(e,h1*.55),row(e,h1),row(f,h0),0,new T.Color(tone).lerp(new T.Color(rockface),.72).getHex(),.72,.84)
    }
    // Barnacles crust the rock just above it, close together in small drifts.
    if(sill-water<3&&i%2){
      const f=.15+.7*rnd(),h=.3+.2*rnd()
      for(let k=0;k<4;k++){
        const s=.018+.026*rnd(),[x,y,z]=row(f+.07*(rnd()-.5),h+.13*(rnd()-.5)),ox=-p.nx,oz=-p.nz
        const tip=[x+ox*s*.8,y+.006,z+oz*s*.8]
        for(let e=0;e<4;e++){
          const c=e*tau/4+f,d=c+tau/4,edge=u=>[x+oz*s*Math.cos(u),y+s*Math.sin(u),z-ox*s*Math.cos(u)]
          m.face(edge(c),edge(d),tip,null,0,warm?0xc9a6a4:0xaeb8dc,.45+.12*(e%2),.95)
        }
      }
    }
    // Iron rings hang from the ledge, and rust has run down below them.
    if(i%8===6){
      const {sill,water}=wallFoot(p,i),h=sill-water-.42,o=at(i,face(p,i,h-.2)+.02),y=sill-.42,c=Math.cos(o.a),s=Math.sin(o.a)
      m.block(o.x,y+.1,o.z,.13,.16,.07,o.a,0,iron,metal,1.2)
      for(let e=0;e<8;e++){
        const bend=(k,r)=>{const u=k*tau/8;return [o.x+c*r*Math.cos(u)+.07*s,y+r*Math.sin(u),o.z-s*r*Math.cos(u)+.07*c]}
        m.face(bend(e,.13),bend(e+1,.13),bend(e+1,.175),bend(e,.175),0,metal,.8,1.5)
      }
    }
  }
  moor()
  // Stairs from the ledge down to a landing awash at high water. Each tread
  // has a pale worn nosing, and the lowest are dark and green.
  for(const k of flights){
    const p=rim[k],{sill,water}=wallFoot(p,k),rise=.18,count=Math.max(4,Math.ceil((sill-water-.09)/rise))
    for(let i=0;i<=count;i++){
      const last=i===count,y=last?water+.07:sill-.02-rise*i,span=last?1.7:.33
      const along=.33*i+(last?.68:0),o=at(k,1.74,along),wet=1-T.MathUtils.smoothstep(y-water,.12,.75)
      const tread=new T.Color(stone).lerp(new T.Color(weed),.82*wet).multiplyScalar(1-.3*wet).getHex()
      m.block(o.x,water-.6,o.z,span+.02,y-water+.6,1.5,o.a,tile.panel,tread,tread,1.15)
      const edge=at(k,2.5,along)
      m.block(edge.x,y-.035,edge.z,span+.02,.045,.045,edge.a,0,wet>.6?0x9fd9cf:0xffe9d0,undefined,.62+.6*(1-wet))
    }
    // Two posts to tie up to, and a ladder on from the ledge to the street.
    for(const u of [.1,1.35]){
      const o=at(k,2.24,.33*count+u)
      m.turn(o.x,water+.07,o.z,[[.085,0],[.07,.3],[.115,.34],[.12,.41],[0,.45]],7,0,iron,1.35)
    }
    const deck=terrace(city,p.x,p.z)
    for(const s of [-.19,.19]){
      const o=at(k,1.2,-.55+s)
      m.block(o.x,sill,o.z,.045,deck-.55-sill,.05,o.a,0,iron,metal,1.4)
    }
    for(let y=sill+.24;y<deck-.6;y+=.27){
      const o=at(k,1.21,-.55)
      m.block(o.x,y,o.z,.38,.035,.045,o.a,0,metal,undefined,1.1)
    }
  }
  moor()
  boats.forEach(rowingBoat)
  function rowingBoat({x,z,a,hue,phase},n){
    const water=seaLevel(x,z),yaw=a+.12*Math.sin(phase)+(n%2?Math.PI:0),c=Math.cos(yaw),s=Math.sin(yaw),long=1.32
    // Local axes: u runs from stern to bow along the wall, w across it.
    const put=(u,h,w)=>[x+c*u+s*w,water+h,z-s*u+c*w]
    const paint=(warm?[0xb8413f,0x2f6f73,0xe2a24a,0x6a4b8f]:[0x3f7fc0,0xe58f96,0x54b7a8,0x8a6fd0])[hue],trim=0xe6c79a
    const beam=t=>.47*Math.pow(1-Math.pow(Math.abs(t),t>0?2.1:3.4),.72)+(t<0?.17*Math.pow(-t,6):0)
    const rib=t=>{
      const b=beam(t),sheer=.31+.13*t*t+(t>0?.05*t:0),keel=-.15+.12*t**4
      return [[0,keel],[.6*b,keel+.07],[.93*b,.1],[1.03*b,sheer-.07],[1.06*b,sheer]].map(([w,h])=>[t*long,h,w])
    }
    const N=8,hues=[0x3c2f45,0x55404f,paint,trim]
    for(let i=0;i<N;i++){
      const p=rib(-1+2*i/N),q=rib(-1+2*(i+1)/N)
      for(const side of [-1,1])for(let k=0;k<4;k++){
        const at=([u,h,w])=>put(u,h,side*w),shade=side>0?1.12:.8
        m.face(at(p[k]),at(q[k]),at(q[k+1]),at(p[k+1]),k===2?tile.panel:0,hues[k],shade*(.75+.08*k),shade*(.9+.08*k),i/N,(i+1)/N)
      }
      // Bottom boards, and dark water-stained wood beneath them.
      const wide=t=>.62*beam(t)
      m.face(put(p[0][0],.02,-wide(-1+2*i/N)),put(q[0][0],.02,-wide(-1+2*(i+1)/N)),put(q[0][0],.02,wide(-1+2*(i+1)/N)),put(p[0][0],.02,wide(-1+2*i/N)),0,0x8a6a5e,.7,.86)
    }
    for(const t of [-.62,-.02,.52]){
      const o=put(t*long,.2,0)
      m.block(o[0],o[1],o[2],.2,.035,1.86*beam(t),yaw,0,0xc69474,undefined,1.05)
    }
    // Shipped oars lie along the thwarts, with their blades over the stern.
    for(const w of [-.14,.12]){
      const o=put(-.18,.245,w)
      m.block(o[0],o[1],o[2],2,.03,.035,yaw,0,0xe8c493,undefined,1.05)
      const blade=put(-1.3,.24,w)
      m.block(blade[0],blade[1],blade[2],.38,.025,.12,yaw,0,paint,undefined,1.2)
    }
    const coil=put(.98,.1,0)
    m.turn(coil[0],coil[1],coil[2],[[.13,0],[.15,.05],[.1,.1],[.04,.05]],8,0,0xdcb98a,1.05)
    moor(x,z,phase,.05)
    // The painter hangs in a curve from the bow to the wall. It rises and
    // falls with the boat at one end and stays with the stone at the other.
    const bow=put(long,.44,0),k=Math.round(((a+tau)%tau)/tau*rim.length)%rim.length,p=rim[k],{water:foot,sill}=wallFoot(p,k)
    const end=at(k,1.5,n%2?-1.7:1.7),ring=[end.x,Math.max(foot+.5,sill-.4),end.z]
    let last
    for(let i=0;i<=6;i++){
      const f=i/6,q=lerp(bow,ring,f)
      q[1]-=.34*Math.sin(f*Math.PI)
      const next=[[q[0],q[1]-.014,q[2]],[q[0],q[1]+.014,q[2]]]
      if(last)m.face(last[0],next[0],next[1],last[1],0,0xe7c99a,.8,1.1)
      last=next
      if(i)moor(x,z,phase,.05*(1-(i-.5)/6))
    }
    moor()
  }
  for(const {x,z,phase,hue} of buoys){
    const water=seaLevel(x,z),paint=warm?(hue?0x2f6f73:0xc4473f):(hue?0xf09aa0:0x3f7fc0),pale=0xfff1dc
    m.turn(x,water,z,[[.3,-.3],[.47,-.12],[.5,.04]],8,0,weed,.8)
    m.turn(x,water,z,[[.5,.04],[.46,.15],[.35,.22]],8,0,paint,1.15)
    m.turn(x,water,z,[[.27,.22],[.215,.45]],8,0,pale,1)
    m.turn(x,water,z,[[.215,.45],[.16,.7]],8,0,paint,1.15)
    m.turn(x,water,z,[[.16,.7],[.21,.75],[.12,.79]],8,0,metal,1.4)
    for(let i=0;i<4;i++){
      const a=i*tau/4+.4
      m.block(x+.115*Math.sin(a),water+.76,z+.115*Math.cos(a),.018,.27,.018,a,0,iron,undefined,1.4)
    }
    m.turn(x,water,z,[[.05,.8],[.09,.87],[.085,.95],[.03,1.02]],6,0,accent,2.1)
    m.turn(x,water,z,[[.17,1.02],[.05,1.11],[.02,1.2],[0,1.22]],8,0,metal,1.3)
    moor(x,z,phase,.055)
    lamps.light(x,water+.92,z,1.75,accent,.5)
  }
  // Along the promenade, in the strip under the railing where nobody walks.
  const stations=[city.station,city.roof,city.post].map(([u,w])=>[city.x+u,city.z+w])
  const kept=[]
  for(let k=1;k<rim.length;k+=2){
    const p=rim[k],o=at(k,-.5,.2*(rnd()-.5)),y=terrace(city,o.x,o.z)+.012,kind=Math.floor(rnd()*6),turn=o.a+.5*(rnd()-.5)
    if(k%4===0||!free(o.x,o.z,.2)||stations.some(([x,z])=>Math.hypot(x-o.x,z-o.z)<4.2))continue
    if(rnd()<.5)continue
    kept.push(k)
    if(kind===0||kind===3)rope(o.x,y,o.z,.2+.05*rnd())
    else if(kind===1)pot(o.x,y,o.z,turn)
    else if(kind===2)keg(o.x,y,o.z)
    else if(kind===4){pot(o.x,y,o.z,turn);const q=at(k,-.52,.62);rope(q.x,terrace(city,q.x,q.z)+.012,q.z,.17)}
    else bollard(o.x,y,o.z)
    if(kept.length%4===0)lifeRing(p,k)
  }
  moor()
  function rope(x,y,z,r){
    m.turn(x,y,z,[[r*1.1,0],[r*1.18,.035],[r*1.04,.066],[r*1.12,.098],[r*.94,.13],[r*.55,.11]],10,0,warm?0xd9b183:0xd6cdb8,1.02)
  }
  function bollard(x,y,z){
    m.turn(x,y,z,[[.16,0],[.15,.05],[.095,.09],[.085,.25],[.15,.3],[.155,.37],[.08,.42],[0,.43]],9,0,iron,1.5)
    m.turn(x,y,z,[[.1,.13],[.12,.16],[.1,.19]],9,0,0xdcb98a,1.1)
  }
  function keg(x,y,z){
    m.turn(x,y,z,[[.15,0],[.2,.14],[.205,.27],[.155,.44]],9,tile.panel,warm?0xa9674f:0x7c86b8,1.1,3)
    m.platform(x,y+.41,z,.15,.012,9,metal,warm?0xd08e63:0xa9b4dc)
    for(const h of [.09,.31])m.turn(x,y,z,[[.196,h],[.212,h+.02],[.2,h+.045]],9,0,metal,1.25)
  }
  // A crab pot: a slatted base, hooped ribs and tarred net between them.
  function pot(x,y,z,a){
    const c=Math.cos(a),s=Math.sin(a),put=(u,h,w)=>[x+c*u+s*w,y+h,z-s*u+c*w],arch=k=>[.17*Math.cos(Math.PI*k/6),.05+.25*Math.sin(Math.PI*k/6)]
    m.block(x,y,z,.58,.045,.38,a,0,0x9a6b52,0xc08f68)
    for(let k=0;k<6;k++){
      const [w0,h0]=arch(k),[w1,h1]=arch(k+1)
      m.face(put(-.26,h0*.96,w0*.94),put(.26,h0*.96,w0*.94),put(.26,h1*.96,w1*.94),put(-.26,h1*.96,w1*.94),tile.panel,warm?0x40606a:0x3f5f93,.7,.95)
      for(const u of [-.27,0,.27])m.face(put(u-.022,h0,w0),put(u+.022,h0,w0),put(u+.022,h1,w1),put(u-.022,h1,w1),0,0xd9a878,.8,1.15)
    }
    for(const u of [-.265,.265]){
      const fan=Array.from({length:7},(_,k)=>arch(k))
      for(let k=0;k<6;k++)m.face(put(u,.05,0),put(u,fan[k][1],fan[k][0]),put(u,fan[k+1][1],fan[k+1][0]),null,0,0x1b2036,.9,1.3)
    }
    // A painted cork float, tied to the lid.
    const o=put(.08,.31,.03)
    m.turn(...o,[[.02,0],[.055,.03],[.055,.07],[.015,.1]],7,0,warm?0xe8683f:0xff9fb0,1.2)
  }
  // Hung on the inner side of the railing, half red and half white.
  function lifeRing(p,k){
    const o=at(k,-.09),c=Math.cos(o.a),s=Math.sin(o.a),y=p.y+.33
    const point=(u,r,d)=>[o.x+c*r*Math.cos(u)-s*d,y+r*Math.sin(u),o.z-s*r*Math.cos(u)-c*d]
    for(let i=0;i<12;i++){
      const a=i*tau/12,b=(i+1)*tau/12,hue=(i/1.5|0)%2?0xfff4e2:warm?0xc8443f:0x3a7fc4
      for(const [r0,d0,r1,d1,l] of [[.115,.02,.145,.062,.8],[.145,.062,.18,.062,1.1],[.18,.062,.215,.02,.92]])
        m.face(point(a,r0,d0),point(b,r0,d0),point(b,r1,d1),point(a,r1,d1),0,hue,l,l)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(host.coords,3))
  g.setAttribute('color',new T.Float32BufferAttribute(host.colors,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(host.uv,2))
  g.setAttribute('mooring',new T.Float32BufferAttribute(moorings,4))
  g.setIndex(host.indices);g.computeBoundingSphere()
  const clock={value:0},material=ctx.material.clone()
  material.side=T.DoubleSide
  material.customProgramCacheKey=()=>'quayside'
  material.onBeforeCompile=shader=>{
    shader.uniforms.clock=clock
    shader.vertexShader='attribute vec4 mooring;uniform float clock;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      if(mooring.w>0.){
        // Lifted by one swell, and tipped along and across by two others.
        vec2 arm=position.xz-mooring.xy;
        float turn=clock*1.13+mooring.z;
        vec2 lean=vec2(sin(turn*.83),cos(1.21*turn+mooring.z));
        transformed.y+=mooring.w*(.8*sin(turn)+.9*dot(arm,lean));
        transformed.xz+=mooring.w*.5*vec2(sin(.61*turn),cos(.53*turn));
      }
    `)
  }
  const props=new T.Mesh(g,material)
  props.name=city.name+' · quayside'
  ctx.close.add(fixed(props))
  // Whatever comes down with the swell pushes a small wave out from its
  // sides, but only where somebody is near enough to see it: the lake keeps
  // no more than a handful of waves at a time.
  const afloat=[...boats.map(o=>({...o,push:.75})),...buoys.map(o=>({...o,push:.5}))].map(o=>({...o,falls:NaN}))
  updates.push((t,camera)=>{
    clock.value=t
    if(!camera||!ctx.ripple)return
    const eye=camera.position
    for(const o of afloat){
      const falls=Math.floor((t*1.13+o.phase)/tau+.25)
      if(falls>o.falls&&(eye.x-o.x)**2+(eye.z-o.z)**2<18**2)ctx.ripple(o.x,o.z,o.push)
      o.falls=falls
    }
  })
}
