import {NoColorSpace} from 'three'
import {texture,random} from './art.js'
import {tau} from './motion.js'

// One page holds everything in Pearlveil that is cut to a lacy outline. Red
// is the tone of the tissue, green the glow of its polyps and blue the shape.
// Each region is given as the corners of its texture coordinates, root first.
const size=1024,cut=(x,y,w,h)=>[(x+2)/size,1-(y+h-2)/size,(x+w-2)/size,1-(y+2)/size]
export const leaves={
  fan:cut(0,0,512,512),staghorn:cut(512,0,512,512),plate:cut(0,512,512,512),
  kelp:cut(512,512,176,512),pearls:cut(692,512,48,512),net:cut(752,512,272,256),feather:cut(752,772,272,252)
}

let page
export function reefPage(){
  if(page)return page
  const rnd=random(77123)
  page=texture(size,c=>{
    const tone=(t,g)=>'rgb('+Math.round(255*Math.min(1,t))+','+Math.round(255*Math.min(1,g))+',255)'
    c.fillStyle='#000000';c.fillRect(0,0,size,size)
    c.lineCap=c.lineJoin='round'
    const region=(x,y,w,h,draw)=>{
      c.save();c.translate(x,y);c.beginPath();c.rect(3,3,w-6,h-6);c.clip();draw();c.restore()
    }
    const dot=(x,y,r,t,g)=>{c.fillStyle=tone(t,g);c.beginPath();c.arc(x,y,r,0,tau);c.fill()}
    function stroke(points,w0,w1,t0,t1,g=0){
      for(let i=1;i<points.length;i++){
        const f=(i-.5)/(points.length-1)
        c.beginPath();c.moveTo(...points[i-1]);c.lineTo(...points[i])
        c.lineWidth=w0+(w1-w0)*f;c.strokeStyle=tone(t0+(t1-t0)*f,g*f);c.stroke()
      }
    }
    // A sea fan: ribs that wander out from one foot, tied to their
    // neighbours by short bridges, with a polyp at every joint.
    region(0,0,512,512,()=>{
      const n=25,ribs=[]
      for(let i=0;i<n;i++){
        const f=i/(n-1)*2-1,a=f*1.2,length=(455-95*f*f)*(.86+.14*rnd()),bend=.1*Math.sin(i*2.4),rib=[]
        for(let k=0;k<=17;k++){
          const s=k/17,r=length*s,b=a*(.38+.62*Math.min(1,s*1.8))+bend*Math.sin(s*5+i)*s
          rib.push([256+r*Math.sin(b),503-r*Math.cos(b)])
        }
        ribs.push(rib)
      }
      // Between the ribs hangs a skin so thin that it only shows from afar,
      // where the lace is too fine to see.
      for(let i=1;i<n;i++)for(let k=1;k<17;k++){
        c.beginPath()
        for(const p of [ribs[i-1][k],ribs[i-1][k+1],ribs[i][k+1],ribs[i][k]])c.lineTo(...p)
        c.closePath();c.fillStyle='rgb('+Math.round(40+4.2*k)+','+(k>14?26:4)+',92)';c.fill()
      }
      ribs.forEach((rib,i)=>{
        for(let k=3;k<17;k++){
          const next=ribs[i+1]
          if(next&&rnd()<.88)stroke([rib[k],next[Math.min(17,k+(rnd()<.5?0:1))]],6,5.4,.36+.022*k,.4+.022*k,.1)
        }
      })
      ribs.forEach((rib,i)=>{
        stroke(rib,i%4===0?16:11,6.4,.3,.92,.28)
        for(let k=4;k<=17;k++)dot(...rib[k],2.2+k*.16,.9,.75*(k/17)**2.2)
      })
      stroke([[256,510],[256,452]],30,22,.22,.36)
    })
    // Staghorn: blunt fingers that fork, brightest at the growing tips.
    region(512,0,512,512,()=>{
      const branch=(x,y,a,length,w,depth)=>{
        const points=[[x,y]]
        for(let i=1;i<=5;i++){
          a+=(rnd()-.5)*.13-.03*a
          points.push([x+=length/5*Math.sin(a),y-=length/5*Math.cos(a)])
        }
        const t=.3+.13*(4-depth)
        stroke(points,w,w*.8,t,t+.13,.1)
        for(const [px,py] of points)for(let k=0;k<2;k++)dot(px+(rnd()-.5)*w*.8,py+(rnd()-.5)*w*.8,1.9,t+.3,.5)
        if(!depth){dot(x,y,w*.46,.94,.62);dot(x,y,w*.24,1,1);return}
        const forks=depth>2?3:2
        for(let k=0;k<forks;k++)
          branch(x,y,a+(k-(forks-1)/2)*(.66+.2*rnd())+(rnd()-.5)*.2,length*(.72+.16*rnd()),w*.74,depth-1)
      }
      branch(256,506,0,122,44,4)
    })
    // Table coral from above: plates of growth, ribs and a scalloped lip.
    region(0,512,512,512,()=>{
      const lobes=17,edge=a=>226+13*Math.abs(Math.sin(a*lobes/2))+6*Math.sin(3*a)
      const outline=k=>{
        c.beginPath()
        for(let i=0;i<=180;i++){
          const a=i*tau/180,r=edge(a)*k
          c.lineTo(256+r*Math.cos(a),256+r*Math.sin(a))
        }
        c.closePath()
      }
      for(let i=0;i<13;i++){
        const f=i/12
        outline(1-.86*f);c.fillStyle=tone((i%2?.62:.79)-.38*f,i===0?.55:.05);c.fill()
      }
      for(let i=0;i<lobes*4;i++){
        const a=i*tau/(lobes*4),e=edge(a)
        c.beginPath();c.moveTo(256+44*Math.cos(a),256+44*Math.sin(a));c.lineTo(256+e*.93*Math.cos(a),256+e*.93*Math.sin(a))
        c.lineWidth=i%2?1.6:3;c.strokeStyle=tone(.36,.03);c.stroke()
      }
      for(let i=0;i<520;i++){
        const a=rnd()*tau,r=edge(a)*(.2+.75*Math.sqrt(rnd()))
        dot(256+r*Math.cos(a),256+r*Math.sin(a),1.8+1.7*rnd(),.9,.35+.6*r/240)
      }
    })
    // A kelp blade ruffles along both margins and carries a pale midrib.
    region(512,512,176,512,()=>{
      // Its edges are frilled and never match.
      const half=(y,s=1)=>(9+48*Math.sin(Math.PI*Math.min(1,.1+.9*y))**1.1)*(1+.24*Math.sin(y*47+s*1.7)+.13*Math.sin(y*89+s))
      for(const [k,t,g] of [[1,.95,.5],[.84,.42,.03],[.5,.58,.02]]){
        c.beginPath()
        for(let i=0;i<=80;i++)c.lineTo(88-half(i/80,-1)*k,506-496*i/80)
        for(let i=80;i>=0;i--)c.lineTo(88+half(i/80)*k,506-496*i/80)
        c.closePath();c.fillStyle=tone(t,g);c.fill()
      }
      for(let i=2;i<30;i++)for(const s of [-1,1]){
        const y=506-496*i/31
        c.beginPath();c.moveTo(88,y);c.quadraticCurveTo(88+s*22,y-8,88+s*half(i/31,s)*.84,y-30)
        c.lineWidth=3.4;c.strokeStyle=tone(.22,0);c.stroke()
      }
      stroke([[88,508],[88,30]],9,3,.92,1,.4)
      for(let i=0;i<34;i++)dot(88+(rnd()-.5)*70,60+rnd()*420,2+rnd()*2,1,.8)
    })
    // Pearls on a thread, largest in the middle, each lit from one side.
    region(692,512,48,512,()=>{
      c.fillStyle=tone(.55,.1);c.fillRect(22,0,4,512)
      let y=10
      for(let i=0;y<492;i++){
        const r=[9,13,18,13,9,15][i%6]
        y+=r
        dot(24,y,r,.42,.06);dot(23,y-r*.08,r*.88,.68,.12);dot(21.5,y-r*.2,r*.62,.88,.26);dot(19.5,y-r*.34,r*.27,1,.8)
        y+=r+3
      }
    })
    // Fishing net, knotted on the diagonal under a corded edge.
    region(752,512,272,256,()=>{
      // It hangs in a deep curve from a cord with floats.
      c.translate(0,256);c.scale(1,-1)
      c.beginPath();c.moveTo(4,4);c.lineTo(268,4);c.quadraticCurveTo(250,120,190,190)
      c.quadraticCurveTo(136,276,82,190);c.quadraticCurveTo(22,120,4,4);c.closePath()
      c.save();c.clip()
      for(let i=-6;i<12;i++)for(const s of [-1,1]){
        c.beginPath();c.moveTo(i*45,0);c.lineTo(i*45+s*256,256)
        c.lineWidth=6;c.strokeStyle=tone(.62,.02);c.stroke()
      }
      c.restore()
      c.lineWidth=12;c.strokeStyle=tone(.95,.1);c.stroke()
      for(let k=0;k<=8;k++)dot(12+k*31,13,9,1,.5)
    })
    // A sea pen, feathered on both sides of its quill.
    region(752,772,272,252,()=>{
      for(let i=0;i<17;i++)for(const s of [-1,1]){
        const f=i/16,y=236-200*f,l=(30+88*Math.sin(Math.PI*Math.min(1,.16+.8*f)))
        stroke([[136,y],[136+s*l*.55,y-16],[136+s*l,y-42]],7,4.6,.45,.9,.5)
        dot(136+s*l,y-42,4.4,1,.95)
      }
      stroke([[136,250],[136,24]],13,6,.35,.85,.3)
    })
  })
  // The page holds measurements, so it is read as it was painted.
  page.colorSpace=NoColorSpace
  page.anisotropy=4
  return page
}
