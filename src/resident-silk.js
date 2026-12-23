import * as T from 'three'
import {luminousMap} from './lamplight.js'
import {mesh,texture,random,rgb} from './art.js'
import {latitudes} from './groom.js'
import {tau,v} from './motion.js'
import {meltable} from './presence.js'

// The outline and all the markings share this profile. A wing vein
// can't float free of the underlying silk when the wing beats.
function width(t){
  return Math.max(0,Math.sin(Math.PI*t))**.69*(.72+.62*t)*(1+.021*Math.cos(36*t))
}

let silk
function scales(){
  if(silk)return silk
  const rnd=random(735)
  const map=texture(512,(c,n)=>{
    const point=(t,s)=>[n*t,n*(.5+s*width(t)/2.32)]
    const wash=c.createLinearGradient(0,0,n,n*.15)
    const ink='#331f4b'
    for(const [stop,color] of [[0,ink],[.24,'#824683'],[.53,'#de88ab'],[.73,'#f3b1c8'],[1,'#8865b2']]){
      wash.addColorStop(stop,color)
    }
    c.fillStyle=wash;c.fillRect(0,0,n,n)
    // Iridescent rows laid down from the shoulder toward the tip.
    for(let i=0;i<127;i++){
      for(let j=-43;j<=43;j++){
        const t=(i+rnd()*.55)/127,s=(j+rnd()*.42)/42
        const [x,y]=point(t,s)
        c.strokeStyle=rnd()<.4?'#ffeda53c':'#78427c3b'
        c.lineWidth=.59+rnd()*1.87
        c.beginPath();c.moveTo(x,y)
        c.quadraticCurveTo(x+7,y+2*s,x+13,y+7*s);c.stroke()
      }
    }
    c.lineCap='round'
    const trace=(start,end,offset,color,pen)=>{
      c.strokeStyle=color;c.lineWidth=pen;c.beginPath()
      for(let j=0;j<=130;j++){
        const t=start+(end-start)*j/130
        c.lineTo(...point(t,offset(t)))
      }
      c.stroke()
    }
    const dot=(t,s,w,h,color,angle=0)=>{
      c.beginPath();c.ellipse(...point(t,s),w,h,angle,0,tau);c.fillStyle=color;c.fill()
    }
    for(const sign of [-1,1]){
      const border=t=>sign*(.82+.038*Math.cos(22*t))
      trace(.01,.99,t=>sign*.979,ink,31)
      trace(.03,.985,t=>sign*.931,'#996d96',3)
      trace(.058,.975,border,'#633f69',13)
      trace(.058,.975,border,'#ffe8ae',3)
      for(let i=0;i<11;i++){
        const t=.281+i*.06
        const y=border(t)+sign*.071
        dot(t,y,2.1,2.6,i%3?'#fcc891':'#fff3df')
      }
      for(let i=0;i<5;i++){
        const end=.366+i*.121
        const offset=t=>sign*(t/end)**(1.04+i*.71)*.819
        trace(.008,end,offset,ink+'63',9)
        trace(.01,end,offset,'#ffd99e',1.61)
        if(i>0){
          const t=end*.946
          dot(t,offset(t),5,10,'#ffefd6',-sign*.343)
        }
      }
      trace(.224,.498,t=>sign*(.12+.17*Math.sin((t-.224)*11)),'#673c72',2)
      for(let j=0;j<6;j++)dot(.247+.044*j,sign*(.048+.034*j),2+j*.48,3.1,'#ffeac1')
    }
    // Peacock-like markings and a little star visible on both sides.
    const center=.706
    dot(center,0,95,129,ink)
    dot(center,0,88,122,'#fbd2a3')
    dot(center,0,82,117,'#71396d')
    dot(center,0,69,98,ink)
    dot(center,0,64,91,'#d99cc6')
    dot(center,0,53,81,'#60406e')
    dot(center,0,48,74,'#291f50')
    for(let i=0;i<54;i++){
      const a=tau*i/54,r=.799+.229*rnd(),l=1+rnd()*1.8
      dot(center+.089*r*Math.cos(a),.294*r*Math.sin(a),l,l,'#fffbd6')
    }
    for(let i=0;i<2;i++){
      const x=center*n,y=n*.5,w=i?21:31,h=i?37:54
      c.fillStyle=i?'#fff8cc':'#8dc4ec'
      c.beginPath();c.moveTo(x,y-h);c.bezierCurveTo(x+2,y-12,x+6,y-3,x+w,y)
      c.bezierCurveTo(x+6,y+3,x+2,y+12,x,y+h);c.bezierCurveTo(x-2,y+12,x-6,y+3,x-w,y)
      c.bezierCurveTo(x-6,y-3,x-2,y-12,x,y-h);c.fill()
    }
  })
  map.anisotropy=4
  silk=new T.MeshStandardMaterial({map,emissiveMap:map,emissive:0x603654,roughness:.69,vertexColors:true})
  silk.onBeforeCompile=luminousMap
  meltable(silk)
  silk.name='Moth silk'
  return silk
}
const tessellation={portrait:[32,24],street:[19,16],far:[10,8]}
// The lower pair may hang from a joint of its own and beat a little later.
export function wingLobes(wing,sign,detail,hind=wing){
  const [rows,sides]=tessellation[detail]
  for(let i=0;i<2;i++){
    const span=i?.69:.903,height=i?.224:.308
    const shape=latitudes(rows,sides,(row,a)=>{
      // Both ends turn sharply, so more of the rows go there and the outline
      // stays round.
      const t=.62*row+.38*(.5-.5*Math.cos(Math.PI*row))
      // Reverse ring orientation on the left so that normals face out.
      const s=-sign*Math.sin(a),y=height*s*width(t),r=Math.sin(t*Math.PI)
      const depth=Math.cos(a)*r*.046+.058*t*t
      const tint=rgb(i?0x91ccff:0xffedec).multiplyScalar(.61+.52*r+.062*Math.cos(5*a+t*18))
      return [v(sign*span*t,y,depth),tint]
    })
    const {position,uv}=shape.attributes
    for(let j=0;j<position.count;j++)uv.setXY(j,Math.abs(position.getX(j))/span,.5+position.getY(j)/(2.32*height))
    // Both lobes share their material and collapse into the wing hinge.
    shape.rotateZ(i?-sign*.686:sign*.632)
    mesh(i?hind:wing,shape,scales())
  }
}
