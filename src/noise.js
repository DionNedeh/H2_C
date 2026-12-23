import * as T from 'three'
import {random} from './art.js'

// One periodic field for the sea, the atmosphere and small-scale weathering.
// Red holds six octaves, green and blue are smooth independent eddies. Alpha
// supplies fine grain. Mipmaps keep distant waves from turning into glitter.
let field
export function weather(){
  if(field)return field
  const rnd=random(1137209),size=256,data=new Uint8Array(size*size*4)
  const layers=[]
  for(const grid of [5,10,20,40,80,160,17,23]){
    const dots=Float32Array.from({length:grid*grid},rnd)
    const w=grid/size
    layers.push((i,j)=>{
      const x=i*w,y=j*w
      const x0=Math.floor(x),y0=Math.floor(y)
      const x1=(x0+1)%grid,y1=(y0+1)%grid
      const a=x-x0,b=y-y0
      const u=a*a*(3-2*a),v=b*b*(3-2*b)
      return ((1-u)*dots[y0*grid+x0]+u*dots[y0*grid+x1])*(1-v)
        +((1-u)*dots[y1*grid+x0]+u*dots[y1*grid+x1])*v
    })
  }
  let at=0
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    let f=0,g=.455
    for(let k=0;k<6;k++){f+=layers[k](i,j)*g;g*=.56}
    data[at++]=255*f
    data[at++]=255*layers[6](i,j)
    data[at++]=255*layers[7](i,j)
    data[at++]=255*rnd()
  }
  field=new T.DataTexture(data,size,size,T.RGBAFormat)
  field.magFilter=T.LinearFilter;field.minFilter=T.LinearMipMapLinearFilter
  field.wrapS=field.wrapT=T.RepeatWrapping
  field.generateMipmaps=field.needsUpdate=true
  return field
}

// Reads for the inside of a branch, where no slope may be measured. The caller
// hands over how far its place on the page moves from one pixel to the next.
// `readAt` gives what textureGrad would for a sheet without anisotropy, only
// quicker. `readLong` is for a page lying on the ground: two reads along the
// longer slope keep its shapes from smearing, for a fraction of the four and
// more that anisotropy takes.
export const reads=`
#ifndef READS
#define READS
vec4 readAt(sampler2D page,vec2 at,vec2 a,vec2 b){
  vec2 size=vec2(textureSize(page,0));
  a*=size;b*=size;
  return textureLod(page,at,.5*log2(max(max(dot(a,a),dot(b,b)),1e-9)));
}
vec4 readLong(sampler2D page,vec2 at,vec2 a,vec2 b){
  vec2 size=vec2(textureSize(page,0)),u=a*size,w=b*size;
  float p=dot(u,u),q=dot(w,w),level=.5*log2(max(max(min(p,q),.25*max(p,q)),1e-9));
  vec2 step=.25*(p>q?a:b);
  return .5*(textureLod(page,at+step,level)+textureLod(page,at-step,level));
}
#endif
`

// Lichen grows in round coins, a little ragged and brightest at the rim. The
// place is counted in cells, and about every other cell holds one.
export const lichen=`
float lichen(vec2 p,float ragged){
  vec2 cell=floor(p);
  vec3 lot=fract(sin(vec3(dot(cell,vec2(127.1,311.7)),dot(cell,vec2(269.5,183.3)),dot(cell,vec2(419.2,371.9))))*43758.5453);
  float r=.12+.3*lot.z*lot.z,d=length(fract(p)-.5-(lot.xy-.5)*(1.-2.*r)*.9)/r+ragged;
  return (1.-smoothstep(.82,1.,d))*(.5+.5*smoothstep(.4,.8,d))*step(.52,fract(lot.z*7.31+lot.x));
}
`
