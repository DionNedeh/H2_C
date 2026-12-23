import * as T from 'three'
import {tau} from './motion.js'
import {random} from './art.js'
import {elevation} from './land.js'

// What people and small creatures have done to the trees. Each tree hands in
// the spine of its trunk and of its boughs, so that a knot sits in the bark
// and a lantern hangs from the wood.
export function treefolk({beds,put,glow,roadAt,trunks}){
  const rnd=random(70201),pick=list=>list[Math.floor(rnd()*list.length)]
  const at=new T.Vector3(),paper=[0xffb35c,0xff8a6b,0xf6a7ff,0x9fd0ff,0xffe08a]
  // The side of a tree that people pass.
  function facing(x,z){
    let best=0,least=Infinity
    for(let i=0;i<16;i++){
      const a=i*tau/16,d=Math.min(roadAt.fine(x+2.6*Math.sin(a),z+2.6*Math.cos(a)),roadAt.fine(x+4.4*Math.sin(a),z+4.4*Math.cos(a)))
      if(d<least){least=d;best=a}
    }
    return best
  }
  trunks.forEach(({x,z,s,trunk,radii,boughs},k)=>{
    const spine=new T.CatmullRomCurve3(trunk),front=facing(x,z)
    // A place on the bark: how far up the spine, and which way it looks.
    const bark=(t,a,out=1)=>{
      const f=t*(radii.length-1),i=Math.floor(f),r=s*T.MathUtils.lerp(radii[i],radii[i+1],f-i)*out
      spine.getPoint(t,at)
      return [at.x+r*Math.sin(a),at.y,at.z+r*Math.cos(a),r]
    }
    const side=front+(k%2?.34:-.34)
    const [u,v,w]=bark(.285,side,.99)
    beds.add('knot',u,v,w,.125*s,side,0xffffff,-.06)
    for(let i=0;i<2;i++){
      const a=front+Math.PI*(.62+.55*i)+.3*(rnd()-.5),r=.44*s
      beds.add('ivy',x,elevation(x,z)-.05,z,r,a,pick([0xffffff,0xbfe8d0,0xe4cfa8]),0,0,(1.02+.3*rnd())*s*.92/r)
    }
    // More blossom hangs between the sprays on every bough, longer toward the
    // middle of it, and always clear of the heads below.
    for(const bough of boughs){
      const curve=new T.CatmullRomCurve3(bough)
      for(let i=0;i<3;i++){
        const f=.42+.2*i+.12*rnd(),size=s*(.72+.3*rnd()),room=()=>at.y-elevation(at.x,at.z)-2
        curve.getPoint(f,at);at.x+=(rnd()-.5)*.24*s;at.z+=(rnd()-.5)*.24*s
        const long=Math.min(size*(1.05+.6*rnd()),room())
        const turn=rnd()*tau,tint=pick([0xffffff,0xe9dcff,0xffe2ee,0xd6d8ff])
        if(long>.4)beds.add('tassel',at.x,at.y,at.z,size,turn,tint,0,0,long/size)
      }
    }
    // Two or three lanterns to a tree, each with a charm beside it, over the
    // walk where there is one.
    const order=boughs.map((b,i)=>[roadAt.fine(b[3].x,b[3].z),i]).sort((a,b)=>a[0]-b[0])
    for(let i=0;i<Math.min(3,order.length);i++){
      const bough=boughs[order[i][1]],curve=new T.CatmullRomCurve3(bough)
      curve.getPoint(.62+.2*rnd(),at)
      const drop=at.y-elevation(at.x,at.z),size=.9+.3*rnd(),way=bough[3].clone().sub(bough[2])
      // It must clear the head of anyone who walks below.
      if(drop-.95*size<2.15)continue
      beds.add('hanging',at.x,at.y-.02,at.z,size,Math.atan2(-way.z,way.x),pick(paper))
    }
    // A mouse has put a ladder up one tree in four, and hung out a lamp.
    if(k%4!==1)return
    const a=side+.62,rungs=9,c=Math.cos(a),q=Math.sin(a)
    const rail=j=>{const t=.09+.021*j,[bx,by,bz]=bark(t,a,1.07);return [bx,by,bz]}
    let last
    for(let j=0;j<rungs;j++){
      const [bx,by,bz]=rail(j)
      put('cube',0xb88a5a,bx,by,bz,.115*s,.014*s,.016*s,0,a)
      if(last)for(const e of [-1,1]){
        const len=Math.hypot(bx-last[0],by-last[1],bz-last[2])*1.12
        put('cube',0x8a5f41,(bx+last[0])/2+e*.056*s*c,(by+last[1])/2,(bz+last[2])/2-e*.056*s*q,.014*s,len,.014*s,Math.asin(Math.min(1,((bx-last[0])*q+(bz-last[2])*c)/len)),a)
      }
      last=[bx,by,bz]
    }
    // Her door is at the top: a round-headed plank, a brass knob, a step.
    const [dx,dy,dz]=bark(.09+.021*rungs+.012,a,1.02)
    put('cube',0x7d4c5f,dx,dy+.05*s,dz,.11*s,.13*s,.03*s,0,a)
    put('bud',0x7d4c5f,dx,dy+.115*s,dz,.055*s,.05*s,.015*s,0,a)
    put('bud',0xf0be6a,dx+.034*s*c+.018*s*q,dy+.05*s,dz-.034*s*q+.018*s*c,.009*s)
    glow('bud',0xffd58a,dx+.018*s*q,dy+.105*s,dz+.018*s*c,.016*s,.018*s,.006*s,0,a)
    put('cube',0x9b7455,dx+.05*s*q,dy-.025*s,dz+.05*s*c,.17*s,.014*s,.09*s,0,a)
    put('cube',0xc98d51,dx+.085*s*c+.05*s*q,dy+.1*s,dz-.085*s*q+.05*s*c,.008*s,.008*s,.09*s,0,a)
    glow('bud',0xffb45e,dx+.085*s*c+.09*s*q,dy+.07*s,dz-.085*s*q+.09*s*c,.02*s,.026*s,.02*s)
  })
}
