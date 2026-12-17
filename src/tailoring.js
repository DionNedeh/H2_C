import * as T from 'three'
import {mesh,texture,joint,tube,random,rgb,lit} from './art.js'
import {v,tau} from './motion.js'
import {profile,latitudes,comb,velvet} from './groom.js'

const seam=0x795568,braid=0x493044,lining=0x24192c
const silver=new T.MeshStandardMaterial({color:0xdcc2c1,metalness:.42,roughness:.29})
const etching=new T.MeshStandardMaterial({color:0x584454,metalness:.24,roughness:.46})
function brocade(){
  const map=texture(512,(c,n)=>{
    const rnd=random(97)
    c.fillStyle='#302436';c.fillRect(0,0,n,n)
    for(let i=0;i<4;i++)for(let j=0;j<4;j++){
      c.save();c.translate(64+i*128,64+j*128);c.rotate((j+i)%2*Math.PI)
      c.lineCap='round'
      for(const s of [-1,1]){
        c.save();c.scale(s,1)
        c.fillStyle='#4a3649';c.strokeStyle='#624a60';c.lineWidth=2
        c.beginPath();c.moveTo(0,66);c.bezierCurveTo(-6,12,70,10,44,-29)
        c.bezierCurveTo(26,-57,-8,-12,21,-11);c.bezierCurveTo(36,-11,32,-32,21,-24);c.stroke()
        c.beginPath();c.moveTo(0,34);c.bezierCurveTo(46,-11,-10,-9,18,-39)
        c.bezierCurveTo(-1,-34,2,1,0,34);c.fill()
        for(let k=0;k<3;k++){
          c.save();c.translate(16+k*12,43-k*9);c.rotate(-k*.31)
          c.beginPath();c.moveTo(0,0);c.bezierCurveTo(8,-9,22,-8,32,-4)
          c.bezierCurveTo(26,-2,14,9,0,0);c.fill();c.restore()
        }
        c.beginPath();c.moveTo(0,-62);c.quadraticCurveTo(31,-45,61,-60);c.stroke()
        c.restore()
      }
      c.beginPath();c.moveTo(0,-44);c.lineTo(6,-27);c.lineTo(0,-12);c.lineTo(-6,-27);c.closePath();c.fill()
      c.restore()
    }
    for(let i=0;i<55000;i++){
      c.fillStyle=rnd()<.5?'#f3bfc616':'#08061140'
      c.fillRect(rnd()*n,rnd()*n,1,2)
    }
  })
  map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4
  function panel(x,y){
    const m=map.clone();m.repeat.set(x,y)
    return new T.MeshStandardMaterial({map:m,roughness:.81,side:T.DoubleSide,bumpMap:m,bumpScale:.002})
  }
  return {upper:panel(1.11,1.16),skirt:panel(1.81,1.23),sleeve:panel(.97,.57),collar:panel(2.26,.42)}
}
function surface(g,point,cloth,cols=28,rows=12){
  const coords=[],uv=[],indices=[]
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const k=coords.length/3
    coords.push(...point(i/cols,j/rows).toArray());uv.push(i/cols,1-j/rows)
    if(i*j)indices.push(k-cols-2,k-1,k,k-cols-2,k,k-cols-1)
  }
  const geo=new T.BufferGeometry()
  geo.setIndex(indices)
  geo.setAttribute('position',new T.Float32BufferAttribute(coords,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals()
  return mesh(g,geo,cloth)
}
function trim(g,curve,radius,thread=seam){
  tube(g,Array.from({length:17},(_,i)=>curve(i/16)),radius,thread,25,6)
}
function button(g,at,angle=0,size=.024){
  const pin=mesh(g,'orb',silver,...at.toArray(),size,size,size*.46)
  pin.rotation.y=angle
  mesh(pin,'orb',etching,0,0,.67,.77,.77,.42)
  mesh(pin,'hoop',silver,0,0,.96,.737)
  for(let i=0;i<4;i++)
    mesh(pin,'bud',silver,0,0,1.07,.112,.579,.148).rotation.z=i*Math.PI/4
  mesh(pin,'bud',silver,-.33,.48,1.1,.167)
}
function sleeve(g,cloth,s,length,width,cuff){
  const fabric=(u,t)=>{
    const a=u*tau
    const crease=Math.sin(29*t+Math.sin(a*2)+3*Math.cos(a))*.005*Math.sin(Math.PI*t)
    const r=width*(1+.15*Math.cos(t*5.7)+.021*Math.sin(6*a+t))+crease
    return v(r*Math.sin(a),.017-t*(length+.037),r*Math.cos(a))
  }
  surface(g,fabric,cloth,28,20)
  if(!cuff){
    mesh(g,'orb',cloth,0,-.017,0,.116,.103,.12)
    return
  }
  const band=(u,f)=>{
    const a=u*tau,r=.105+.009*f+.004*Math.sin(f*Math.PI)
    return v(r*Math.sin(a),-length+.121-.129*f+s*.014*Math.sin(a),r*Math.cos(a))
  }
  surface(g,band,cloth)
  for(const h of [0,.07,.94,1])trim(g,u=>band(u,h),.004,h===0||h===1?braid:seam)
  button(g,band(.17*s,.47),s*1.07,.025)
}
function limb(g,y,xr,yr,zr,col,tip,count){
  const fur=latitudes(17,24,(t,a)=>{
    const f=Math.sin(t*Math.PI)
    return [v(xr*f*Math.sin(a),y-yr*Math.cos(t*Math.PI),zr*f*Math.cos(a)),rgb(tip).lerp(rgb(col),t)]
  })
  comb(mesh(g,fur,velvet),count,658,(d,p)=>{d.set(.3*p.x,-1,-.27);return .023})
}
export function legRig(body,s){
  const leg=joint(body,s*.142,.597,0),shin=joint(leg,0,-.279,0)
  leg.rotation.order='ZXY'
  return {s,leg,shin,paw:joint(shin,0,-.279,0)}
}
export function limbs(body,cloth,s){
  const {leg,shin,paw}=legRig(body,s)
  limb(leg,-.143,.126,.225,.136,0x35283c,0x21192b,1311)
  limb(shin,-.139,.104,.19,.107,0x211729,0x362739,1503)
  mesh(paw,'orb',0x2d2235,0,.009,.036,.117,.088,.156)
  for(let j=-1;j<=1;j++)mesh(paw,'orb',0x36283a,j*.059,-.013,.137-.026*j*j,.056,.06,.077)
  const arm=joint(body,s*.246,1.241,0),elbow=joint(arm,0,-.278,0)
  sleeve(arm,cloth.sleeve,s,.278,.099,false)
  mesh(elbow,'orb',cloth.sleeve,0,-.016,0,.106,.109,.105)
  sleeve(elbow,cloth.sleeve,s,.246,.091,true)
  const wrist=joint(elbow,0,-.255,0)
  limb(wrist,-.057,.078,.11,.062,0x1c1526,0x34243a,514)
  mesh(wrist,'orb',0x77516a,0,-.083,.052,.042,.033,.013)
  const fingers=[]
  for(let i=-1;i<=1;i++){
    const finger=joint(wrist,i*.044,-.115+.014*i*i,.015)
    mesh(finger,'orb',0x342439,0,-.035,0,.029,.061,.033)
    mesh(finger,'bud',0x8d587a,0,-.061,.026,.016,.019,.007)
    fingers.push(finger)
  }
  mesh(wrist,'orb',0x3a2b40,-s*.063,-.076,.037,.035,.064,.038).rotation.z=-s*.61
  return {s,leg,shin,paw,arm,elbow,wrist,fingers}
}
export function tailoring(body){
  const cloth=brocade(),tails=[]
  const measure=[[.58,.245,.195],[.70,.241,.183],[.865,.225,.178],[1.04,.245,.196],[1.22,.277,.205],[1.302,.231,.17],[1.361,.159,.14]]
  mesh(body,'orb',lining,0,.74,0,.241,.233,.182)
  mesh(body,'orb',lining,0,1.34,0,.178,.165,.144)
  mesh(body,'post',lining,0,1.344,0,.206,.084,.17)
  for(const s of [-1,1]){
    mesh(body,'orb',0x1e1929,s*.062,1.326,.185,.074,.043,.037).rotation.z=s*.41
    trim(body,t=>v(s*(.024+.055*t),1.329-.093*t,.163+.015*t),.012,lining)
  }
  mesh(body,'orb',braid,0,1.33,.206,.033,.037,.019)
  button(body,v(0,1.33,.223),0,.013)
  const vest=(u,t)=>{
    const a=(u-.5)*tau,y=1.336-(.736+.048*Math.sin(4*a)**2)*t
    const [w,r]=profile(measure,y)
    return v(w*Math.sin(a),y,r*Math.cos(a))
  }
  surface(body,vest,new T.MeshStandardMaterial({color:0x291d2d,side:T.DoubleSide,roughness:.86}),40,24)
  trim(body,u=>vest(u,1),.005)
  trim(body,t=>vest(.5,t),.004,braid)
  for(const s of [-1,1]){
    for(let i=0;i<5;i++){
      const y=.68+i*.135,[w,r]=profile(measure,y),x=.053*s
      button(body,v(x,y,r*Math.sqrt(1-(x/w)**2)+.006))
    }
    // A high folded collar stands clear of the chin.
    const collar=(u,t)=>{
      const a=.48+u*2.661,r=.202+.148*(1-t)**1.58
      return v(s*r*Math.sin(a),1.478-.266*t+.021*Math.cos(a),r*.86*Math.cos(a)-.023)
    }
    surface(body,collar,cloth.collar)
    for(const h of [0,.048])trim(body,u=>collar(u,h),.004)
    trim(body,t=>collar(0,t),.006)
    const front=(u,t)=>{
      const y=1.35-.49*t,[w,r]=profile(measure,y)
      const a=.355+.082*(1-t)+u*(Math.PI-.355-.082*(1-t))
      const lapel=.079*(1-t)**3*(1-u)
      return v(s*(w+.015+lapel)*Math.sin(a),y,(r+.012+lapel)*Math.cos(a))
    }
    surface(body,front,cloth.upper,32,20)
    trim(body,t=>front(0,t),.007)
    trim(body,t=>front(.025,t),.003,braid)
    trim(body,t=>front(.825-.055*Math.sin(t*Math.PI),t),.005,braid)
    for(let i=0;i<5;i++){
      const f=.242+.159*i
      for(const sign of [-1,1])trim(body,u=>front(.022+.241*u,f+.02*sign*Math.sin(u*Math.PI)-.025*u),.0058,braid)
      button(body,front(.037,f),s*.42,.012)
    }
    const side=joint(body,s*.134,.876,0)
    const hem=(u,f)=>{
      const a=.355+u*2.78+f*f*(.185-.32*u)
      const drop=.606+.081*Math.cos(a)**2-.092*Math.max(0,Math.cos(a))**3
      const fold=f*f*(.018*Math.sin(19*u+1.4*f)+.012*Math.cos(34*u))
      const w=.239+.333*f**1.58+fold,r=.19+.295*f**1.67+fold
      return v(s*(w*Math.sin(a)-.134),-drop*f,r*Math.cos(a)-.097*f*f)
    }
    surface(side,hem,cloth.skirt,48,18)
    for(const f of [.966,1])trim(side,u=>hem(u,f),.0049)
    for(const u of [0,.015,.992])trim(side,f=>hem(u,f),.005)
    // A piped pocket flap and a matching vent at the rear.
    const pocket=(u,f)=>{
      const p=hem(.075+u*.283,.24+f*(.128+.038*Math.sin(u*Math.PI))-.055*u)
      p.x+=s*(.014+.009*f);p.z+=.019
      return p
    }
    surface(side,pocket,cloth.sleeve,16,6)
    for(const f of [0,1])trim(side,u=>pocket(u,f),.004)
    button(side,pocket(.42,.65),s*.96,.021)
    tails.push(side)
  }
  mesh(body,'hoop',silver,0,1.119,-.211,.073)
  mesh(body,'gem',lit(0xffd49f),0,1.119,-.211,.038,.075,.024)
  mesh(body,'gem',lit(0xffd49f),0,1.119,-.211,.07,.026,.024)
  return {tails,cloth}
}
