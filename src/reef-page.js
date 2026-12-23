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
  const rnd=random(77123),grow=random(60211)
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
    // A sea fan. Its twigs grow outward from one foot, wander, and fork as
    // soon as there is room for another, so the mesh is as fine at the rim as
    // in the middle. Here and there two neighbours have grown together.
    region(0,0,512,512,()=>{
      const rows=30,twigs=[],links=[],skin=[]
      const rim=f=>(442-88*f*f+13*Math.sin(f*7+1)+7*Math.sin(f*17))
      const place=({f,k})=>{
        const s=k/rows,r=rim(f)*s,a=f*1.23*(.34+.66*Math.min(1,s*1.7))
        return [256+r*Math.sin(a),500-r*Math.cos(a)]
      }
      let tips=[-.78,-.42,-.12,.17,.47,.8].map(f=>({f,k:1,drift:0,path:[{f:f*.2,k:0},{f,k:1}]}))
      twigs.push(...tips)
      for(let k=2;k<=rows;k++){
        const next=[]
        tips.forEach((tip,i)=>{
          const room=((tips[i+1]?.f??1)-(tips[i-1]?.f??-1))*.5*1.23*rim(tip.f)*k/rows
          // Keep clear of both neighbours, and never run straight for long.
          const lean=((tips[i+1]?.f??1.04)+(tips[i-1]?.f??-1.04))*.5-tip.f
          tip.drift=.62*tip.drift+.006*(grow()-.5)*Math.min(2.4,rows/k)
          tip.f=Math.max(-1,Math.min(1,tip.f+tip.drift+.17*lean));tip.k=k;tip.path.push({f:tip.f,k})
          next.push(tip)
          if(room>17&&k<rows-1&&grow()<.62){
            const gap=.0068*rows/k,twin={f:tip.f+gap,k,drift:.006,path:[...tip.path.slice(-2)]}
            tip.drift-=.006;twigs.push(twin);next.push(twin)
          }
        })
        tips=next
        for(let i=1;i<tips.length;i++)if(k>5&&grow()<.2)links.push([tips[i-1],tips[i]].map(t=>({f:t.f,k})))
        skin.push(tips.map(t=>place(t)))
      }
      // Between the twigs hangs a skin so thin that it only shows from afar,
      // where the lace is too fine to see.
      skin.forEach((row,k)=>{
        const outer=skin[k+1]
        if(!outer)return
        c.beginPath();for(const p of row)c.lineTo(...p)
        for(const p of [...outer].reverse())c.lineTo(...p)
        c.closePath();c.fillStyle='rgb('+Math.round(40+2.4*k)+','+(k>24?26:4)+',92)';c.fill()
      })
      for(const [a,b] of links){
        const p=place(a),q=place(b),low=place({f:(a.f+b.f)/2,k:a.k-.7-.5*grow()})
        c.beginPath();c.moveTo(...p);c.quadraticCurveTo(...low,...q)
        c.lineWidth=4.6;c.strokeStyle=tone(.34+.4*a.k/rows,.08);c.stroke()
      }
      for(const {path} of twigs){
        const points=path.map(place),wide=k=>4.4+11*(1-k/rows)**1.7
        for(let i=1;i<points.length;i++){
          // Round each bend through the middle of its two pieces.
          const from=i>1?points[i-2].map((n,j)=>(n+points[i-1][j])/2):points[0],to=points[i-1].map((n,j)=>(n+points[i][j])/2)
          const {k}=path[i],t=k/rows
          c.beginPath();c.moveTo(...from);c.quadraticCurveTo(...points[i-1],...to)
          if(i===points.length-1)c.lineTo(...points[i])
          c.lineWidth=wide(k);c.strokeStyle=tone(.28+.6*t,.3*t*t);c.stroke()
        }
        // Polyps open along both edges, and one sits on every tip.
        path.forEach(({f,k},i)=>{
          if(k<6)return
          const [x,y]=points[i],s=i%2?1:-1
          dot(x+s*wide(k)*.42,y,2.1,.96,.7*(k/rows)**1.6)
        })
        dot(...points.at(-1),4.6,1,.8)
      }
      stroke([[256,510],[256,468]],34,20,.2,.32)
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
