import * as T from 'three'
import {random} from './art.js'
import {tau} from './motion.js'

// The bed of the shallows, painted once and tiled. Red is the shade of each
// pebble, green how far it stands out of the sand, blue a net of light
// focused by the waves above and alpha the ripples the tide leaves in sand.
// The water mixes two turned copies, so that the tile never shows.
export function paintBed(size=512){
  const rnd=random(90217),data=new Uint8Array(size*size*4),cells=26
  // At most one rounded pebble to a cell. It reaches no farther than the
  // cells around its own, so nine of them settle which lies uppermost.
  const stones=Array.from({length:cells*cells},()=>{
    const cx=.5+.62*(rnd()-.5),cy=.5+.62*(rnd()-.5),r=.16+.42*rnd()**1.6,turn=tau*rnd(),flat=.62+.38*rnd()
    return {cx,cy,shade:rnd(),c:Math.cos(turn)/r,s:Math.sin(turn)/r,flat,there:rnd()>.12}
  })
  for(let j=0;j<size;j++){
    const y=tau*j/size,w=j/size*cells,b=Math.floor(w)
    for(let i=0;i<size;i++){
      const u=i/size*cells,a=Math.floor(u)
      let top=0,tone=.5
      for(let q=-1;q<2;q++)for(let p=-1;p<2;p++){
        const o=stones[((b+q+cells)%cells)*cells+(a+p+cells)%cells]
        if(!o.there)continue
        const dx=a+p+o.cx-u,dy=b+q+o.cy-w,m=dx*o.c+dy*o.s,n=(dy*o.c-dx*o.s)/o.flat,d=m*m+n*n
        if(d>=1)continue
        const h=Math.sqrt(1-d)*(.6+.4*o.shade)
        if(h>top){top=h;tone=o.shade}
      }
      const at=4*(j*size+i),x=tau*i/size
      // The crests wander, and close up and part again as they go.
      const wander=.9*Math.sin(x+1.7*Math.sin(y))+.55*Math.sin(2*x-y+.8)+.4*Math.sin(3*x+2*y)
      const ripple=.5+.5*Math.sin(17*y+wander*1.5+.5*Math.sin(5*x+wander))
      data[at]=255*tone;data[at+1]=255*Math.min(1,top*1.12)
      data[at+3]=255*(.18+.82*ripple*Math.sqrt(ripple))
    }
  }
  // Light bent by the swells above gathers where two lit patches meet, in a
  // net of closed threads that brighten where three of them cross.
  const small=size/2,mesh=11,net=new Float32Array(small*small)
  const seats=Array.from({length:mesh*mesh},()=>[.5+.86*(rnd()-.5),.5+.86*(rnd()-.5)])
  for(let j=0;j<small;j++)for(let i=0;i<small;i++){
    const x=tau*i/small,y=tau*j/small
    const u=(i/small*mesh+.3*Math.sin(2*y+Math.sin(3*x))+.16*Math.sin(5*y+2*x)+mesh)%mesh
    const w=(j/small*mesh+.3*Math.sin(2*x+Math.cos(3*y))+.16*Math.sin(5*x-2*y)+mesh)%mesh
    const a=Math.floor(u),b=Math.floor(w)
    let one=9,two=9,three=9
    for(let q=-1;q<2;q++)for(let p=-1;p<2;p++){
      const seat=seats[((b+q+mesh)%mesh)*mesh+(a+p+mesh)%mesh],dx=a+p+seat[0]-u,dy=b+q+seat[1]-w
      const d=Math.sqrt(dx*dx+dy*dy)
      if(d<one){three=two;two=one;one=d}
      else if(d<two){three=two;two=d}
      else if(d<three)three=d
    }
    const thread=Math.exp(-13*(two-one)),knot=Math.exp(-7*(three-one))
    net[j*small+i]=Math.min(1,.74*thread+.2*Math.exp(-3.4*(two-one))+.5*knot-.06)
  }
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const a=i>>1,b=j>>1,c=(a+(i&1))%small,d=(b+(j&1))%small
    data[4*(j*size+i)+2]=255*Math.max(0,.25*(net[b*small+a]+net[b*small+c]+net[d*small+a]+net[d*small+c]))
  }
  return data
}
let bed
export function lakebed(){
  if(bed)return bed
  bed=new T.DataTexture(paintBed(),512,512,T.RGBAFormat)
  bed.magFilter=T.LinearFilter;bed.minFilter=T.LinearMipMapLinearFilter
  bed.wrapS=bed.wrapT=T.RepeatWrapping
  bed.anisotropy=4
  bed.generateMipmaps=bed.needsUpdate=true
  return bed
}
