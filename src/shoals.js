import * as T from 'three'
import {lotusPool,tide} from './land.js'

// What the water needs to know about the ground beneath it, on the same grid
// as Vesper's terrain: how far each spot is from the waterline, how deep it
// should look and which way the nearest bank lies.
export const chart={columns:341,rows:326,x:-70,z:-94,step:.4}
const far=14

// Nyx wades ankle-deep across the whole lake. Its water is painted as though
// the bed fell away from the banks, so there is a pale shelf along each shore,
// a teal slope and a violet middle. Never shallower farther out.
export const apparentDepth=d=>d<=0?0:.045+.05*Math.min(d,1.6)+2.5*(1-Math.exp(-((d/6.4)**1.55)))

// Signed distance to the waterline in metres, above zero over water, with the
// nearest point of that line for each cell. The line is found between the
// grid points where the ground crosses its water level, so it follows the
// drawn waterline to a few centimetres. Sweeps carry it to the rest.
export function soundings(height,{columns,rows,x,z,step}=chart){
  const n=columns*rows,near=new Float32Array(2*n).fill(1e4),wet=new Float32Array(n)
  for(let j=0;j<rows;j++)for(let i=0;i<columns;i++){
    const u=x+i*step,w=z+j*step
    const level=(u-lotusPool.x)**2+(w-lotusPool.z)**2<4.15**2?lotusPool.y:tide
    wet[j*columns+i]=level-height(j*columns+i)
  }
  const gap=(k,i,j)=>(near[2*k]-i)**2+(near[2*k+1]-j)**2
  const offer=(k,i,j,u,w)=>{
    if((u-i)**2+(w-j)**2<gap(k,i,j)){near[2*k]=u;near[2*k+1]=w}
  }
  // In each square of the grid the line runs between two crossings. Every
  // corner close by takes the nearest point along it, not just its ends.
  const cross=(k,i,j,l,m,n)=>{
    const a=wet[k],b=wet[l]
    if(a>0===b>0)return
    const f=a/(a-b);line.push(i+(m-i)*f,j+(n-j)*f)
  }
  let line=[]
  for(let j=0;j<rows-1;j++)for(let i=0;i<columns-1;i++){
    const k=j*columns+i
    line=[]
    cross(k,i,j,k+1,i+1,j);cross(k+columns,i,j+1,k+columns+1,i+1,j+1)
    cross(k,i,j,k+columns,i,j+1);cross(k+1,i+1,j,k+columns+1,i+1,j+1)
    for(let q=0;q+3<line.length;q+=4){
      const [u,w,U,W]=line.slice(q,q+4),du=U-u,dw=W-w,span=du*du+dw*dw||1
      for(let b=Math.max(0,j-2);b<=Math.min(rows-1,j+3);b++)for(let a=Math.max(0,i-2);a<=Math.min(columns-1,i+3);a++){
        const f=Math.max(0,Math.min(1,((a-u)*du+(b-w)*dw)/span))
        offer(b*columns+a,a,b,u+du*f,w+dw*f)
      }
    }
  }
  const pass=(order,sides)=>{
    for(let n=0;n<rows*columns;n++){
      const k=order>0?n:rows*columns-1-n,i=k%columns,j=(k-i)/columns
      for(const [di,dj] of sides){
        const a=i+di,b=j+dj
        if(a<0||b<0||a>=columns||b>=rows)continue
        const l=2*(b*columns+a)
        offer(k,i,j,near[l],near[l+1])
      }
    }
  }
  const around=[[-1,0],[-1,-1],[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1]]
  for(const order of [1,-1,1,-1])pass(order,around)
  const reach=new Float32Array(n),ashore=new Float32Array(2*n)
  for(let j=0;j<rows;j++)for(let i=0;i<columns;i++){
    const k=j*columns+i,du=near[2*k]-i,dw=near[2*k+1]-j,d=Math.hypot(du,dw),sign=wet[k]>0?1:-1
    reach[k]=sign*Math.min(far,d*step)
    if(d>1e-4){ashore[2*k]=sign*du/d;ashore[2*k+1]=sign*dw/d}
  }
  return {reach,ashore,wet}
}

// The stepping stones stand on a sand bar of their own, which shows as a pale
// road winding through the darker lake.
export function shoalMap(height,fords=[],grid=chart){
  const {columns,rows,x,z,step}=grid,{reach,ashore,wet}=soundings(height,grid)
  const data=new Uint16Array(4*columns*rows),half=T.DataUtils.toHalfFloat
  const bar=new Float32Array(columns*rows).fill(far)
  const span=6.4
  for(const [u,w] of fords){
    const a=(u-x)/step,b=(w-z)/step,r=span/step
    for(let j=Math.max(0,Math.ceil(b-r));j<=Math.min(rows-1,b+r);j++)
      for(let i=Math.max(0,Math.ceil(a-r));i<=Math.min(columns-1,a+r);i++){
        const k=j*columns+i,d=Math.hypot(i-a,j-b)*step
        bar[k]=Math.min(bar[k],.75+Math.max(0,d-.5)*1.15)
      }
  }
  for(let k=0;k<columns*rows;k++){
    const d=reach[k]
    data[4*k]=half(d)
    data[4*k+1]=half(apparentDepth(Math.min(d,bar[k])))
    data[4*k+2]=half(ashore[2*k]);data[4*k+3]=half(ashore[2*k+1])
  }
  const map=new T.DataTexture(data,columns,rows,T.RGBAFormat,T.HalfFloatType)
  map.magFilter=map.minFilter=T.LinearFilter
  map.needsUpdate=true
  return {map,reach,ashore,wet}
}

// Open water far from any bank, for a scene that has no ground of its own.
let open
export function openWater(){
  if(open)return open
  const half=T.DataUtils.toHalfFloat
  open=new T.DataTexture(new Uint16Array([far,apparentDepth(far),0,1].map(half)),1,1,T.RGBAFormat,T.HalfFloatType)
  open.needsUpdate=true
  return open
}

// Shared by the water, the strand and whatever floats: where a place falls on
// the chart, and the slow breathing of the tide along each stretch of shore.
// A wave reaches the waterline each time this phase passes a whole turn.
export const shoreWaves=`
vec2 survey(vec2 q){
  return ((q-vec2(${chart.x.toFixed(1)},${chart.z.toFixed(1)}))*${(1/chart.step).toFixed(2)}+.5)/vec2(${chart.columns}.,${chart.rows}.);
}
float surge(vec2 q,float t){
  return .83*t+1.9*sin(q.x*.27+1.3*sin(q.y*.19))+1.6*sin(q.y*.23+.9);
}
`
