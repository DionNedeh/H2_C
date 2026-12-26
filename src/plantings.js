import {tau,obstacles} from './motion.js'
import {random} from './art.js'
import {elevation,tide,lotusPool,plazas} from './land.js'
import {shops} from './places.js'
import {moorings} from './vesper.js'

// Who grows where on Vesper. Each kind keeps to the ground it likes: ferns
// and mushrooms under the trees, spires at the backs of beds, reeds with
// their feet wet, seed heads out on the open lawn. Every planting has a
// stream of its own, so that none can move another or anything older.
const clearOf=(x,z,list,r)=>list.every(([a,b])=>Math.hypot(a-x,b-z)>r)
// Things that Nyx walks up to, and the wild places that others live in.
const calls=[[9,6],[-13,-48],[-8,4],[1.23,3.6],[-36,-10],[-26,-44],[0,9]]

export function plantings({beds,roadAt,trees}){
  const landing=moorings.map(([x,z])=>[x,z]),squares=plazas.map(([x,z,r])=>[x,z,r])
  function open(x,z,edge=.3,low=.09){
    if(roadAt.fine(x,z)<edge||elevation(x,z)<tide+low)return false
    if(!clearOf(x,z,landing,3.1)||!clearOf(x,z,calls,1.5)||squares.some(([a,b,r])=>Math.hypot(a-x,b-z)<r+edge))return false
    if(shops.some(s=>Math.hypot(s.x-x,s.z-z)<2.4||Math.hypot(s.door.x-x,s.door.z-z)<2))return false
    for(const o of obstacles){
      if(o.koiOnly||o.h<=.2)continue
      const span=o.r+.12,dx=o.x-x,dz=o.z-z
      if(Math.abs(dx)<span&&Math.abs(dz)<span&&Math.hypot(dx,dz)<span)return false
    }
    return true
  }
  // Stand a plant in its place, at the foot of any stone that has it already.
  function sow(kind,x,z,size,rnd,tint,{edge=.3,lean=.12,low,stretch}={}){
    const [u,w,,moved]=roadAt.clear(x,z,rnd()*tau),turn=rnd()*tau,a=(rnd()-.5)*lean,b=(rnd()-.5)*lean,tall=.88+.26*rnd()
    if(moved<0||!open(u,w,edge,low))return false
    beds.add(kind,u,elevation(u,w),w,size,turn,tint,a,b,stretch??tall)
    return true
  }
  const pick=(rnd,list)=>list[Math.floor(rnd()*list.length)]
  const around=(rnd,x,z,near,far)=>{
    const a=rnd()*tau,d=near+(far-near)*Math.sqrt(rnd())
    return [x+d*Math.sin(a),z+d*Math.cos(a)]
  }

  // Ferns ring the boles, and stand in threes along shaded walks.
  const f=random(70101),green=[0xffffff,0xc9f2dd,0xb4d8ff,0xe6ffc9]
  for(const [x,z,s] of trees)for(let i=0;i<6;i++)sow('fern',...around(f,x,z,.85*s,2.5*s),.62+.5*f(),f,pick(f,green))
  for(let i=0;i<420;i++){
    const x=f()*96-50,z=f()*88-70,d=roadAt.fine(x,z),many=1+Math.floor(f()*3)
    for(let j=0;j<many;j++){
      const [u,w]=around(f,x,z,.1,.8),size=.45+.5*f()
      if(d>.5&&d<2.8)sow('fern',u,w,size,f,pick(f,green))
    }
  }

  // Mushrooms come up in families by the roots, and in rings on the lawn.
  // Nobody has seen who dances there.
  const m=random(70102),caps=[0xff8f6e,0xf27fae,0x9d86ff,0x74d6d4,0xffc274]
  for(const [x,z,s] of trees){
    const tint=pick(m,caps)
    for(let k=0;k<3;k++){
      const [a,b]=around(m,x,z,.62*s,1.5*s)
      for(let i=0;i<5;i++)sow('mushroom',...around(m,a,b,0,.3),(.1+.24*m()**1.5),m,tint,{lean:.5})
    }
  }
  const rings=[]
  for(let i=0;i<900&&rings.length<11;i++){
    const x=m()*92-48,z=m()*84-68,r=.62+.6*m(),tint=pick(m,caps)
    if(!clearOf(x,z,rings,9)||!open(x,z,r+.35,.3)||trees.some(([a,b,s])=>Math.hypot(a-x,b-z)<1.6*s+r))continue
    rings.push([x,z,r])
    const n=Math.round(9+r*6)
    for(let j=0;j<n;j++){
      const a=j*tau/n+.2*m(),d=r*(.95+.1*m())
      sow('mushroom',x+d*Math.sin(a),z+d*Math.cos(a),.13+.13*m(),m,tint,{lean:.4})
    }
  }

  // Foxgloves and their tall cousins, in drifts of one colour.
  const g=random(70103),spires=[0xc46bff,0xff7fc4,0x7f8cff,0xffb6a0,0x8fe0ff]
  for(let i=0;i<400;i++){
    const x=g()*98-52,z=g()*90-72,tint=pick(g,spires),many=2+Math.floor(g()*4),d=roadAt.fine(x,z)
    for(let j=0;j<many;j++){
      const [u,w]=around(g,x,z,.05,.75),size=.62+.6*g()
      if(d>.55&&d<4)sow('spire',u,w,size,g,tint,{edge:.42})
    }
  }

  // Harebells lean over the kerb where every step sets them nodding.
  const h=random(70104),bells=[0x8f9bff,0xb58cff,0x7fd0ff,0xff9fd8]
  for(let i=0;i<1100;i++){
    const x=h()*98-52,z=h()*90-72,d=roadAt.fine(x,z),tint=pick(h,bells),size=.5+.45*h(),many=1+Math.floor(h()*2.4)
    for(let j=0;j<many;j++){
      const [u,w]=around(h,x,z,0,.45)
      if(d>.18&&d<1.6)sow('harebell',u,w,size,h,tint,{edge:.22})
    }
  }

  // Moonflowers stay shut until somebody they know comes by.
  const n=random(70105),moons=[0xf3f0ff,0xcfe2ff,0xffe3f4,0xd6fff2]
  for(let i=0;i<620;i++){
    const x=n()*92-48,z=n()*88-70,d=roadAt.fine(x,z),size=.72+.5*n(),tint=pick(n,moons)
    if(d>.35&&d<2.4)sow('moonflower',x,z,size,n,tint,{edge:.36})
  }
  // A few are certain, beside the first steps of the journey.
  for(const [x,z,size] of [[3.35,6.9,.98],[-3.3,9.2,1.05],[3.5,11.1,.9],[-3.25,12.8,1],[4.3,3.7,.86],[-1.9,-4.6,.95],[4.5,-6.2,1]])sow('moonflower',x,z,size,n,pick(n,moons),{edge:.1})

  // Reeds stand in the margins of the ponds and along the quiet shore.
  const r=random(70106)
  const wade=(x,z,size,still)=>{
    const y=elevation(x,z),turn=r()*tau,lean=(r()-.5)*.16
    if(y>still+.07||y<still-.34||roadAt.fine(x,z)<.5||!clearOf(x,z,landing,3.4)||!clearOf(x,z,calls,1.6))return
    beds.add('reed',x,Math.max(y,still-.16),z,size,turn,pick(r,[0xffffff,0xd8f0c0,0xb8e6d8]),lean,0,1+.3*r())
  }
  for(const [x,z,rim,still] of [[-4.5,2,3.37,tide],[lotusPool.x,lotusPool.z,3.81,lotusPool.y]])for(let i=0;i<7;i++){
    const a=i*2.4+r(),many=2+Math.floor(r()*3)
    for(let j=0;j<many;j++){
      const b=a+.24*(j-1),d=rim-.34-.3*r()
      wade(x+d*Math.cos(b),z+d*Math.sin(b),.72+.4*r(),still)
    }
  }
  for(let i=0;i<1500;i++){
    const x=r()*110-58,z=r()*102-80,clump=Math.sin(x*.31+1.3*Math.sin(z*.23))+Math.cos(z*.37)
    if(clump>.55)wade(x,z,.8+.55*r(),tide)
  }

  // Seed heads have the open lawn, where the wind can reach them.
  const c=random(70107)
  const clocks=[]
  for(let i=0;i<760;i++){
    const x=c()*98-52,z=c()*88-71,d=roadAt.fine(x,z),size=.52+.5*c()
    if(d>.5&&(d<5||c()<.4)&&sow('seedhead',x,z,size,c,pick(c,[0xffffff,0xffe8c2,0xd9e4ff]),{lean:.3,low:.2}))clocks.push([x,z,elevation(x,z)+.54*size])
  }
  return {rings,clocks}
}
