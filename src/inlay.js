import * as T from 'three'
import {mesh,texture,random} from './art.js'
import {tau} from './motion.js'

// Repeated enamel motifs on the three shores. All sizes read the same
// annulus of the atlas so the hairlines stay registered with the metal lip.
const designs=[
  ['#392651','#ad60b3','#593e91','#ffd2aa',10],
  ['#402642','#d25b33','#166474','#ffdc8b',12],
  ['#172e60','#55babd','#7653af','#afffed',18]
]
const jewels=[]
function gilding(region){
  if(jewels[region])return jewels[region]
  const [ink,light,shade,rim,count]=designs[region],rnd=random(870+region)
  const map=texture(768,(c,n)=>{
    c.translate(n/2,n/2)
    const grad=c.createRadialGradient(0,0,228,0,0,384)
    for(const [at,hue] of [[0,ink],[.33,shade],[.5,light],[.7,shade],[1,ink]])grad.addColorStop(at,hue)
    c.fillStyle=grad;c.fillRect(-384,-384,n,n)
    const ring=(x,y,r,tint,w)=>{
      c.beginPath();c.arc(x,y,r,0,tau);c.strokeStyle=tint;c.lineWidth=w;c.stroke()
    }
    for(let i=0;i<count;i++){
      c.save();c.rotate(i*tau/count)
      const w=378/count
      for(const side of [-1,1]){
        c.save();c.scale(side,1)
        // A three-lobed iris, a clockwork sun or the ribs of a scallop.
        for(let k=0;k<3;k++){
          c.beginPath();c.moveTo(0,-252)
          c.bezierCurveTo(w*(.4+k),-274,w*(.6+k),-313,w*(.34+k*.83),-356+k*9)
          c.bezierCurveTo(w*(.11+k*.38),-328,0,-302,0,-252)
          c.fillStyle=k%2?shade:light;c.fill()
          c.strokeStyle=ink;c.lineWidth=5;c.stroke()
          c.strokeStyle=rim;c.lineWidth=1.7;c.stroke()
        }
        c.restore()
      }
      if(region===1)for(let k=0;k<12;k++){
        c.save();c.translate(0,-302);c.rotate(k*tau/12)
        c.fillStyle=rim;c.fillRect(-3,-27,6,10);c.restore()
      }
      ring(0,-302,19,ink,10);ring(0,-302,19,rim,3)
      c.beginPath()
      for(let j=0;j<8;j++){
        const a=j*tau/8,r=j%2?4:15
        c.lineTo(r*Math.cos(a),-302+r*Math.sin(a))
      }
      c.fillStyle='#ffe8bf';c.closePath();c.fill()
      for(let j=0;j<6;j++){
        c.rotate(tau/count/6)
        c.fillStyle=j===5?rim:'#e69a63'
        c.fillRect(-1.6,-377,3.2,j===5?15:7)
      }
      c.restore()
    }
    for(const r of [237,245,361,365,379])ring(0,0,r,rim,r===361?4:2)
    for(let i=0;i<6400;i++){
      c.fillStyle=i%2?'#fff2bf23':'#200c3923'
      c.fillRect(n*(rnd()-.5),n*(rnd()-.5),.7+rnd()*2,1.3)
    }
  })
  map.anisotropy=4
  return jewels[region]=new T.MeshBasicMaterial({map,side:T.DoubleSide})
}

export function medallion(parent,region,x,y,z,r){
  const ring=mesh(parent,new T.RingGeometry(.61*r,r,96),gilding(region),x,y,z)
  ring.rotation.x=-Math.PI/2
  return ring
}
