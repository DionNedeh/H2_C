import * as T from 'three'
import {joint,mesh,tube,texture,sweep,rgb,random} from './art.js'
import {v,tau} from './motion.js'

// Scatter tapered, directionally combed strands across a curved surface.
// Normals follow the base coat instead of flickering with each tiny triangle.
function fluff(part,density,len,width,tint,tip,flow,seed){
  const rnd=random(seed),pos=[],norm=[],cols=[]
  const {position,normal}=part.geometry.attributes
  const ids=part.geometry.index.array
  const a=v(),b=v(),n=v(),d=v(),q=v(),side=v()
  for(let j=0;j<density;j++){
    const i=Math.floor(rnd()*ids.length/3)*3
    let u=rnd(),w=rnd()
    if(u+w>1){u=1-u;w=1-w}
    function sample(attr,out){
      return out.fromBufferAttribute(attr,ids[i]).multiplyScalar(1-u-w)
        .addScaledVector(q.fromBufferAttribute(attr,ids[i+1]),u)
        .addScaledVector(q.fromBufferAttribute(attr,ids[i+2]),w)
    }
    sample(position,a);sample(normal,n).normalize()
    flow(d,a,n)
    d.addScaledVector(n,-d.dot(n)).normalize().addScaledVector(n,.25+rnd()*.34)
    side.crossVectors(n,d).normalize().multiplyScalar(width*(.35+.65*rnd()))
    b.copy(a).addScaledVector(d,len*(.24+rnd()*.76))
    a.addScaledVector(n,-.0017)
    pos.push(...a.toArray(),...a.add(side).toArray(),...b.toArray())
    norm.push(...n.toArray(),...n.toArray(),...n.toArray())
    const base=rgb(tint).lerp(rgb(tip),rnd()*.28).multiplyScalar(.54+.64*rnd())
    cols.push(...base.toArray(),...base.toArray(),...base.lerp(rgb(tip),.26).toArray())
  }
  const geometry=new T.BufferGeometry()
  for(const [name,data] of [['position',pos],['normal',norm],['color',cols]])geometry.setAttribute(name,new T.Float32BufferAttribute(data,3))
  const layer=mesh(part,geometry,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.94}))
  layer.userData.fibres=true
}
function eyePaint(){
  const rnd=random(96)
  return texture(512,c=>{
    const fill=(x,y,rx,ry,col)=>{c.fillStyle=col;c.beginPath();c.ellipse(x,y,rx,ry,0,0,tau);c.fill()}
    const sky=c.createLinearGradient(0,0,0,512)
    ;['#77618d','#e8d6ef','#fff3ff'].forEach((col,i)=>sky.addColorStop(i/2,col))
    c.fillStyle=sky;c.fillRect(0,0,512,512)
    const x=238,y=222
    const gradient=c.createLinearGradient(0,20,0,460)
    ;['#140820','#21103d','#6026ad','#c13cff','#ffbcff'].forEach((col,i)=>gradient.addColorStop(i/4,col))
    fill(x,y,147,252,'#170828');fill(x,y,134,236,gradient)
    for(let j=0;j<430;j++){
      const a=tau*rnd(),r=.46+.5*rnd()
      c.strokeStyle=rnd()>.45?'#ffabfe4a':'#05093941';c.lineWidth=.4+rnd()*2.3
      c.beginPath();c.moveTo(x+130*r*Math.cos(a),y+228*r*Math.sin(a))
      c.lineTo(x+130*(r-.16)*Math.cos(a),y+228*(r-.16)*Math.sin(a));c.stroke()
    }
    fill(x,198,59,185,'#100520')
    fill(174,146,32,48,'#fffdff');fill(197,127,21,31,'#fff')
    fill(306,328,13,21,'#ffcdfd')
    const lid=c.createLinearGradient(0,0,0,230)
    lid.addColorStop(0,'#18062fbf');lid.addColorStop(1,'#34135400')
    c.fillStyle=lid;c.fillRect(0,0,512,230)
  })
}
// The lids follow an almond-shaped cornea, including in a profile view.
function makeEye(head,s,paint){
  const eye=joint(head,.195*s,.014,.328)
  eye.rotation.y=s*.47
  const eyelid=(f,t)=> {
    const u=2*f-1,h=Math.pow(Math.max(0,1-u*u),.69)
    return v(s*.156*u,.008*u+h*(t*.164-.081),.058-.048*u*u-.011*(2*t-1)**2)
  }
  const verts=[],uv=[],faces=[]
  for(let j=0;j<=10;j++)for(let i=0;i<=32;i++){
    const k=verts.length/3
    verts.push(...eyelid(i/32,j/10).toArray());uv.push(i/32,j/10)
    if(j&&i)faces.push(k-34,k-33,k,k-34,k,k-1)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(verts,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(faces)
  mesh(eye,geo,new T.MeshBasicMaterial({map:paint,side:T.DoubleSide}))
  const high=[],low=[]
  for(let i=0;i<=16;i++){
    high.push(eyelid(i/16,1));low.push(eyelid(i/16,0))
  }
  high.push(v(s*.185,.047,-.035),v(s*.209,.076,-.062))
  mesh(eye,sweep(high,high.map((_,i)=>.002+.016*Math.sin(i*Math.PI/18)**.7),1.1,8,28),0x150f22)
  tube(eye,low,.0053,0x341930,22,6)
  return eye
}
export function portrait(g){
  const head=joint(g,0,1.438,.046),ears=[],eyes=[],brows=[]
  const fur=0x362d47,coal=0x191329,cream=0xffdecf
  const fleece=new T.MeshStandardMaterial({vertexColors:true,roughness:.93})
  function strand(g,pts,r,base,end,amount=0,aspect=1){
    const m=mesh(g,sweep(pts,r,aspect,16,22,(t,a)=>rgb(base).lerp(rgb(end),t*t).multiplyScalar(.91+.088*Math.cos(a*7))),fleece)
    if(amount){
      const dir=pts.at(-1).clone().sub(pts[0]).normalize()
      fluff(m,amount,.041,.005,base,end,d=>d.copy(dir),amount+Math.round(pts[0].x*97))
    }
    return m
  }
  const skull=mesh(head,new T.SphereGeometry(1,44,32),fur,0,.008,-.015,.46,.392,.405)
  fluff(skull,17100,.081,.017,0x2a233b,0x6f5c79,(d,a)=>d.set(a.x*.7,-.29,-1),598)
  mesh(head,'orb',cream,0,-.161,.198,.292,.155,.198)
  const paint=eyePaint()
  for(const s of [-1,1]){
    const ear=joint(head,s*.277,.225,-.067);ears.push(ear)
    strand(ear,[v(),v(s*.066,.177,-.001),v(s*.145,.381,-.019),v(s*.196,.604,-.092)],[.161,.194,.117,.009],coal,0x564067,3900,.71)
    strand(ear,[v(s*.01,.057,.068),v(s*.069,.19,.105),v(s*.131,.371,.031),v(s*.19,.555,-.06)],[.082,.142,.078,.002],0x75378b,0xc679cf,850,.41)
    for(let i=0;i<6;i++)strand(ear,[v(s*.064,.046,.117),v(s*(.023+i*.023),.142,.151),v(s*(.012+i*.029),.275+Math.sin(i*3)*.062,.13)],[.037,.037,.001],0x82498f,0xe297e7,171,.65)
    for(let j=0;j<5;j++){
      const y=-.064+j*.068,z=.062-j*.049
      strand(head,[v(.284*s,y,z),v(.421*s,y-.015,z-.028),v((.538-.021*j)*s,y+.076,z-.12)],[.112,.061,.001],fur,0x665473,530)
    }
    strand(head,[v(s*.135,-.134,.214),v(s*.297,-.129,.203),v(s*.438,-.103,.159),v(s*.586,-.026,.092)],[.115,.12,.077,.001],0xffe4d6,0xd5a9be,2500,1.13)
    for(let i=0;i<4;i++)strand(head,[v(s*.213,-.163,.151),v(s*(.336+i*.028),-.204+i*.022,.162),v(s*(.438+i*.043),-.194+i*.045,.116)],[.087,.055,.003],0xebbfb4,cream,470)
    eyes.push(makeEye(head,s,paint))
    const brow=joint(head,0,.012,0)
    brows.push(brow)
    strand(brow,[v(.073*s,.135,.36),v(.143*s,.163,.337),v(.219*s,.175,.294),v(.321*s,.157,.249)],[.012,.034,.027,.003],coal,0x38243e,180,.64)
    mesh(head,'orb',cream,.054*s,-.112,.365,.131,.097,.139)
    for(let i=0;i<3;i++)mesh(head,'bud',0x704453,s*(.101+.023*i),-.117+i%2*.027,.492-.014*i,.0056)
  }
  const nose=mesh(head,'orb',new T.MeshStandardMaterial({color:0x1c1421,roughness:.33}),0,-.054,.503,.078,.055,.053)
  for(const s of [-1,1])mesh(nose,'bud',0x0d0915,s*.46,.06,.77,.223,.194,.17)
  mesh(head,'bud',0xd099a8,-.016,-.028,.546,.019,.005,.004)
  tube(head,[v(-.14,-.153,.45),v(-.074,-.173,.477),v(0,-.176,.472),v(.077,-.17,.48),v(.151,-.14,.453),v(.165,-.116,.437)],.0084,0x321627,26)
  const locks=joint(head,0,.267,.02)
  const rnd=random(74)
  mesh(locks,'orb',0x422432,0,.079,-.018,.301,.132,.296)
  for(let j=0;j<18;j++){
    const z=.212-j*.028,x=-.247+rnd()*.072,b=.145+rnd()*.075
    const side=j%3?1:-1
    strand(locks,[v(x*side,-.081,z),v((x+.048)*side,.089,z+.014),v(.012*side,b,z),v(.16*side,b-.031,z-.016),v((.211+rnd()*.083)*side,b+.043+rnd()*.052,z-.084)],[.069,.095,.094,.067,.001],0x3a2332,j%3?0x894531:0x623347,610,.66)
  }
  for(let j=0;j<6;j++){
    const h=j*.017
    strand(locks,[v(-.235,.034,.112),v(-.157,.111+h,.216-h),v(.025,.051+h,.298-h*.5),v(.18,-.003+h,.277-h),v(.304,.085+h,.141-h)],[.026,.068,.057,.038,.002],0x532a31,j%2?0x9f5d42:0x693439,720,.73)
  }
  for(let j=0;j<7;j++){
    const k=j*.014
    strand(locks,[v(-.182,.048,.134),v(-.041,.19+k,.162-k),v(.115,.217+k,.124-k),v(.221,.151+k,.048),v(.327,.236+k,.032)],[.069,.069,.076,.032,.002],0x512633,j%2?0xb46a44:0x814735,590,.64)
  }
  return {head,ears,eyes,brows,locks,nose}
}
