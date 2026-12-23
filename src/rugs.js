import * as T from 'three'
import {tau} from './motion.js'

// Seven rugs of one size. Each is a single piece of cloth with a rounded
// bound edge, and is finished the way its shape asks for: knots, tufts all
// the way round, or a tassel on every corner.
export const rugRadius=3.09,rugCenter=1.07
const pi=Math.PI,R=rugRadius
const circle=(n,r)=>Array.from({length:n},(_,i)=>{const a=i*tau/n;return [r(a)*Math.sin(a),r(a)*Math.cos(a)]})
const cut=k=>{const u=(2*k-1)*R;return [[-u,-R],[u,-R],[R,-u],[R,u],[u,R],[-u,R],[-R,u],[-R,-u]]}
export const outlines={
  square:()=>[[-R,-R],[R,-R],[R,R],[-R,R]],
  round:()=>circle(96,()=>R).reverse(),
  // Sixteen petals, drawn by the same circles as the painted ones.
  scalloped:()=>circle(192,a=>{
    const lobe=((a*16/tau+.5)%1-.5)*tau/16,c=.825*R,d=.175*R
    return c*Math.cos(lobe)+Math.sqrt(d*d-(c*Math.sin(lobe))**2)
  }).reverse(),
  octagon:()=>cut(Math.SQRT1_2),cut:()=>cut(.86),
  cushion:()=>circle(112,a=>R*.985/(Math.abs(Math.sin(a))**7+Math.abs(Math.cos(a))**7)**(1/7)).reverse()
}
// How round the shadow under it is, and how far its corners are cut.
export const rugShadow={square:[0,0],round:[1,0],scalloped:[1,0],octagon:[0,1],cut:[0,.822],cushion:[0,.79]}

function inset(line,d){
  const n=line.length
  return line.map(([x,y],i)=>{
    const [a,b]=line[(i+n-1)%n],[c,e]=line[(i+1)%n]
    const u=Math.hypot(x-a,y-b),w=Math.hypot(c-x,e-y)
    // Both walls run anticlockwise, so their inner normals lie to the left.
    const p=[-(y-b)/u,(x-a)/u],q=[-(e-y)/w,(c-x)/w]
    const k=d/Math.max(.35,1+p[0]*q[0]+p[1]*q[1])
    return [x+(p[0]+q[0])*k,y+(p[1]+q[1])*k]
  })
}
export function rug(shape='square'){
  const p=[],uv=[],color=[],index=[]
  function stitch(x,y,h,shade){
    p.push(x,y,h)
    uv.push(.5+T.MathUtils.clamp(x/R,-1,1)*.5,.5+T.MathUtils.clamp(y/R,-1,1)*.5)
    color.push(shade,shade,shade)
  }
  const edge=outlines[shape](),n=edge.length
  for(const [margin,h,shade] of [[0,.002,.42],[.016,.011,1.31],[.038,.01,1],[.054,.008,.78],[.08,.009,1]]){
    const base=p.length/3
    for(const [x,y] of inset(edge,margin))stitch(x,y,h,shade)
    if(base)for(let i=0;i<n;i++){
      const k=base+i,j=base+(i+1)%n
      index.push(k-n,j-n,k,k,j-n,j)
    }
  }
  const last=p.length/3-n
  stitch(0,0,.009,1)
  for(let i=0;i<n;i++)index.push(last+i,last+(i+1)%n,last+n)
  // A tuft: bound at the rug, thick at the knot, splayed at the tip.
  function tuft(x,y,a,length=.078){
    const u=Math.sin(a),w=Math.cos(a),base=p.length/3
    for(const [out,half,h,c] of [[-.012,.013,.003,.69],[.019,.01,.007,1.64],[length,.026,.002,1.11]]){
      stitch(x+u*out-w*half,y+w*out+u*half,h,c);stitch(x+u*out+w*half,y+w*out-u*half,h,.79*c)
      const j=p.length/3-2
      if(j>base)index.push(j-2,j-1,j,j,j-1,j+1)
    }
  }
  const across=shape==='square'?46:shape==='octagon'?18:shape==='cut'?31:0
  for(const side of [-1,1])for(let i=-across;i<=across&&across;i++)
    tuft(i*.066,side*R,side>0?0:pi,.078+.017*Math.cos(i*2.7))
  if(shape==='round')for(let i=0;i<180;i++){
    const a=i*tau/180
    tuft(R*Math.sin(a),R*Math.cos(a),a,.07+.017*Math.cos(i*2.7))
  }
  if(shape==='cushion')for(let i=0;i<4;i++)for(let j=-3;j<=3;j++){
    const a=pi/4+i*pi/2,r=R*.985/(2*Math.SQRT1_2**7)**(1/7)
    tuft(r*Math.sin(a),r*Math.cos(a),a+j*.11,.17-.012*j*j)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('color',new T.Float32BufferAttribute(color,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(index);g.computeVertexNormals()
  return g
}
