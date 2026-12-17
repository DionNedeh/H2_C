import * as T from 'three'
import {joint,mesh,texture,sweep,rgb,random} from './art.js'
import {v,tau,damp} from './motion.js'
import {latitudes,profile,comb,velvet} from './groom.js'

const smooth=T.MathUtils.smoothstep
// A directional highlight breaks into long fine filaments on the swept hair.
// The coordinates run down each lock, so the sheen follows the curl as it moves.
function brushed(){
  const rnd=random(522)
  const map=texture(512,c=>{
    c.fillStyle='#c0a6a5';c.fillRect(0,0,512,512)
    for(let j=0;j<1500;j++){
      const x=rnd()*512,y=rnd()*720-240
      const light=rnd()
      c.lineWidth=light>.97?.82:1+2*rnd()
      c.strokeStyle=light>.97?'#fffacaee':light>.42?'#fff8d18a':'#1d071448'
      c.beginPath();c.moveTo(x,y)
      c.bezierCurveTo(x+7,y+63,x-8,y+110,x+5,y+218*rnd()+120);c.stroke()
    }
  })
  map.wrapS=T.RepeatWrapping;map.anisotropy=4
  return new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.0012,vertexColors:true,roughness:.62})
}
// Height, cheek half-width, back depth, brow depth, snout projection, muzzle width.
const shape=[
  [-.266,.013,.022,.034,.055,.147],[-.252,.129,.095,.137,.116,.157],
  [-.222,.232,.171,.206,.135,.171],[-.176,.317,.237,.261,.133,.169],
  [-.123,.386,.284,.29,.149,.155],[-.074,.412,.313,.308,.15,.134],
  [-.045,.406,.335,.317,.126,.118],[-.012,.395,.347,.33,.052,.095],
  [.029,.39,.356,.335,.016,.087],[.10,.377,.351,.33,.006,.094],
  [.18,.338,.306,.273,0,.12],[.267,.248,.213,.207,0,.12],
  [.325,.131,.129,.117,0,.12],[.346,.005,.011,.009,0,.12]
]
function surface(x,y){
  const [r,,z,s,w]=profile(shape,y)
  return Math.sqrt(Math.max(0,1-(x/r)**2))*(z+s*Math.exp(-((x/w)**2)))
}
function face(head){
  const g=latitudes(68,112,(t,a)=>{
    const y=-.266+t*.612,[r,back]=profile(shape,y)
    const x=r*Math.sin(a),u=Math.abs(x),front=Math.cos(a)
    const z=front<0?front*back:surface(x,y)
    const bridge=Math.exp(-((x/.13)**2))
    const line=-.101+.041*bridge+.041*(u/.4)**3
    const bib=(1-smooth(y-line,-.032,.028))*smooth(front,-.07,.42)
    const shade=smooth(y,.08,.28)*.56+(1-smooth(y,-.27,-.165))*.32
    const mask=Math.exp(-(((u-.18)/.15)**2+((y-.027)/.068)**2))*smooth(front,0,.5)
    const coat=rgb(0x332d41).lerp(rgb(0x5c5163),smooth(front,.04,.85)*.79)
      .lerp(rgb(0x251930),mask*.93).lerp(rgb(0x897480),bridge*smooth(front,.7,1)*(1-smooth(y,-.06,.016)))
    coat.lerp(rgb(0xb89eab).lerp(rgb(0xffdfc9),smooth(front,.21,1)),bib)
    return [v(x,y,z),coat.multiplyScalar(1-shade)]
  })
  const skull=mesh(head,g,velvet)
  comb(skull,36700,421,(d,p)=>{
    const u=Math.abs(p.x)
    d.set(Math.sign(p.x)*(.66+u),-.33+p.y*2,-.78)
    if(p.z<.09)return .042
    if(p.y<-.113)return .009+u*.045
    if(p.y<.112&&p.z>.2)return .009
    return .023
  })

  const leather=new T.MeshStandardMaterial({color:0x201525,roughness:.38})
  const nose=joint(head,0,-.041,.453)
  const noseShape=new T.SphereGeometry(1,32,18),pos=noseShape.attributes.position
  for(let i=0;i<pos.count;i++)pos.setX(i,pos.getX(i)*(1+pos.getY(i)*.36))
  noseShape.computeVertexNormals()
  mesh(nose,noseShape,leather,0,0,0,.048,.033,.035)
  for(const s of [-1,1]){
    mesh(nose,'orb',0x0c0712,s*.026,.001,.029,.012,.008,.006).rotation.z=s*.48
    for(let j=0;j<4;j++){
      const x=s*(.081+j*.019),y=-.088-.012*(j%2)+.005*j
      mesh(head,'bud',0x6c4951,x,y,surface(x,y)+.001,.0038,.003,.0035)
    }
  }
  mesh(nose,'bud',0x9b7486,-.013,.022,.027,.012,.003,.002)
  // A curved asymmetric smile which follows the same surface as the whiskers.
  const smile=[],widths=[]
  for(let i=0;i<=34;i++){
    const u=i/17-1,x=.149*u,y=-.121+u*u*(.034-.018*u)-.009*Math.sin(3*Math.abs(u))
    smile.push(v(x,y,surface(x,y)+.002))
    widths.push(.0005+.0041*Math.sin(i*Math.PI/34)**.43)
  }
  mesh(head,sweep(smile,widths,1,7,42),0x2a1324)
  return nose
}
function eyePaint(){
  return texture(512,(c,n)=>{
    const rnd=random(177)
    const fill=(x,y,r,col)=>{c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,tau);c.fill()}
    const wash=c.createLinearGradient(0,115,0,404)
    ;['#634673','#c3a3ca','#ffeaff','#fff2fd'].forEach((col,i)=>wash.addColorStop(i/3,col))
    c.fillStyle=wash;c.fillRect(0,0,n,n)
    const x=256,y=243
    const jewel=c.createLinearGradient(0,151,0,356)
    ;['#0e061e','#251148','#5820ad','#b638ff','#fa9fff'].forEach((col,i)=>jewel.addColorStop(i/4,col))
    fill(x,y,108,'#18072d');fill(x,y,99,jewel)
    for(let j=0;j<425;j++){
      const a=tau*rnd(),r=57+40*rnd()
      c.strokeStyle=rnd()>.41?'#efb3ff56':'#24045151';c.lineWidth=.5+1.4*rnd()
      c.beginPath();c.moveTo(x+r*Math.cos(a),y+r*Math.sin(a))
      c.lineTo(x+(r-24)*Math.cos(a),y+(r-24)*Math.sin(a));c.stroke()
    }
    c.fillStyle='#0d0519';c.beginPath();c.ellipse(x,y-7,39,77,0,0,tau);c.fill()
    fill(222,223,15,'#fdfbff');fill(240,210,6,'#fff');fill(299,284,7,'#ffcffd')
  })
}
function makeEye(head,s,paint){
  const eye=joint(head)
  const cols=30,rows=8,count=(cols+1)*(rows+1)
  const geom=new T.BufferGeometry(),edges=new T.BufferGeometry()
  const points=new T.BufferAttribute(new Float32Array(count*3),3)
  const uv=new T.BufferAttribute(new Float32Array(count*2),2)
  const tint=new T.BufferAttribute(new Float32Array(count*3),3)
  const border=new T.BufferAttribute(new Float32Array(4*(cols+1)*3),3)
  const faces=[],lines=[]
  for(let i=0;i<=cols;i++){
    if(i)for(let j=0;j<2;j++){
      const k=i*4+j*2
      lines.push(k-4,k-3,k,k-3,k,k+1)
    }
    for(let j=0;j<=rows;j++){
      const k=i*(rows+1)+j
      if(i&&j)faces.push(k-rows-2,k-1,k,k-rows-2,k,k-rows-1)
      const val=.67+.33*smooth(1-j/rows,0,.34)
      tint.setXYZ(k,val,val,val)
    }
  }
  geom.setAttribute('position',points);geom.setAttribute('uv',uv);geom.setAttribute('color',tint);geom.setIndex(faces)
  edges.setAttribute('position',border);edges.setIndex(lines)
  const white=mesh(eye,geom,new T.MeshBasicMaterial({map:paint,side:T.DoubleSide,vertexColors:true}))
  const ink=mesh(eye,edges,new T.MeshBasicMaterial({color:0x170b22,side:T.DoubleSide}))
  white.userData.dynamic=ink.userData.dynamic=true
  // Fixed corneal projection. The lids move across the iris without squashing it.
  const arc=Array.from({length:cols+1},(_,i)=>{
    const u=2*i/cols-1,x=s*(.178+.123*u),h=Math.max(0,1-u*u)**.71
    const y=.006-.005*u
    const z=surface(x,y)+.005
    return {u,x,h,y,z}
  })
  let last=-1,dx=0,dy=0
  function pose(open,gaze,up){
    if(Math.abs(open-last)<.0009&&Math.abs(dx-gaze)<.00016&&Math.abs(dy-up)<.00016)return
    last=open;dx=gaze;dy=up
    for(let i=0;i<=cols;i++){
      const {u,x,h,y,z}=arc[i]
      const low=y+h*(-.022-.011*open),high=low+h*.091*open
      const size=.001+h*.013
      for(let j=0;j<=rows;j++){
        const k=i*(rows+1)+j,b=j/rows,py=low+(high-low)*b
        points.setXYZ(k,x,py,z+h*(.011+.042*(b-b*b)*open))
        uv.setXY(k,.5+(x-s*.173-gaze)*3.47,.5+(py-.001-up)*3.31)
      }
      border.setXYZ(4*i,x,high-.001,z+h*.012+.001)
      border.setXYZ(4*i+1,x+s*.009*h,high+size,z+.002)
      border.setXYZ(4*i+2,x,low+.001,z+h*.012+.001)
      border.setXYZ(4*i+3,x,low-.005*h,z+.002)
    }
    points.needsUpdate=border.needsUpdate=uv.needsUpdate=true
  }
  pose(1,0,0)
  mesh(head,sweep([v(s*.263,.043,.259),v(s*.295,.021,.226),v(s*.338,.05,.169)],[.001,.008,.001],1,6,14),0x1c1024)
  return pose
}

// Tapered locks with combed, multi-tone streaks following their full length.
function lock(g,path,radii,aspect,root,mid,tip,seed,count,material=velvet){
  const points=path.map(p=>v(...p)),rnd=random(seed)
  const spine=new T.CatmullRomCurve3(points)
  const geometry=sweep(points,radii,aspect,24,24,(t,a)=>{
    const sheen=.78+.14*Math.sin(a*7+4*t+seed)+.17*Math.cos(4*a-t)+.075*Math.sin(11*a+t)
    return rgb(root).lerp(rgb(mid),smooth(t,0,.57)).lerp(rgb(tip),smooth(t,.62,1)).multiplyScalar(sheen)
  })
  const part=mesh(g,geometry,material)
  const tangents=Array.from({length:32},(_,j)=>spine.getTangent(j/31))
  comb(part,count,seed,(d,p,t)=>{
    d.copy(tangents[Math.round(t*31)])
    return (.022+.042*rnd())*(1-.61*t)
  })
  if(material!==velvet){
    // Split the texture seam, retaining the smooth shared normals.
    const fixed=geometry.toNonIndexed()
    const coords=fixed.attributes.uv
    for(let k=0;k<coords.count;k+=3){
      const split=Math.max(coords.getX(k),coords.getX(k+1),coords.getX(k+2))>.91
      for(let j=k;j<k+3;j++)if(split&&coords.getX(j)===0)coords.setX(j,1)
    }
    part.geometry=fixed
  }
}
function hair(locks){
  // Back and sides curve around the skull, then kick up past the ears.
  const rnd=random(448),silk=brushed()
  for(const s of [-1,1]){
    for(let j=0;j<7;j++){
      const h=.036*j,x=.292-.011*j,r=.076+.032*rnd()
      lock(locks,[[s*.031,.31-h*.47,-.114],[s*x*.49,.303-h,-.247],
        [s*x,.227-h,-.251],[s*(x+.086),.182-h+rnd()*.051,-.175],[s*(x+.115+.033*rnd()),.245-h+.034*rnd(),-.131]],
        [.043,r,.073,.048,.001],.69,0x281b2e,0x603847,0x9e6356,48+j,240,silk)
    }
    for(let i=0;i<4;i++){
      const y=.118+i*.041
      lock(locks,[[s*.165,y+.06,.164],[s*.282,y-.014,.179],
        [s*.355,y-.077,.111],[s*(.388+.044*rnd()),y-.093,.051],[s*(.411+.045*rnd()),y-.049+.04*rnd(),-.062]],
        [.08,.066,.05,.027,.001],.67,0x26172a,0x663948,0x935340,66+i,333,silk)
    }
  }
  for(let j=-3;j<=3;j++){
    const x=.057*j
    lock(locks,[[x-.078,.32,-.101],[x-.072,.26,-.233],[x,.149,-.304],
      [x+.08,.111,-.315],[x+.161,.135,-.333]],
      [.029,.082,.068,.036,.001],.79,0x26182a,0x673f4b,0x8f5152,93+j,261,silk)
  }
  // An off-centre part, a loose falling fringe, then the swept-up quiff.
  const waves=[
    [[-.294,.114,.132],[-.222,.267,.21],[-.06,.24,.276],[.11,.321,.204],[.275,.24,.153],[.369,.266,.077]],
    [[-.347,.127,.114],[-.265,.201,.224],[-.143,.206,.296],[.043,.29,.277],[.22,.293,.229],[.306,.403,.164]],
    [[-.412,.15,.09],[-.29,.173,.212],[-.19,.171,.283],[-.068,.243,.318],[.094,.298,.294],[.209,.399,.177]],
    [[-.352,.217,.074],[-.255,.303,.167],[-.077,.304,.236],[.108,.405,.196],[.227,.377,.122],[.335,.433,.029]],
    [[-.326,.233,-.034],[-.24,.32,.046],[-.085,.364,.089],[.082,.423,.046],[.212,.378,-.054],[.274,.451,-.117]],
    [[-.385,.308,-.072],[-.261,.28,-.064],[-.173,.348,-.078],[-.022,.414,-.111],[.143,.341,-.15],[.24,.394,-.238]],
    [[-.34,.24,-.167],[-.233,.255,-.198],[-.145,.31,-.203],[-.045,.35,-.211],[.118,.289,-.214],[.249,.32,-.277]]
  ]
  // Two lifted tips subtly break the silhouette above the forehead.
  lock(locks,[[-.273,.22,.134],[-.138,.322,.214],[.022,.301,.259],[.14,.367,.204],[.163,.487,.128],[.199,.52,.098]],
    [.016,.061,.049,.051,.017,.0004],.71,0x512c37,0x754141,0xe69966,254,409,silk)
  lock(locks,[[-.214,.313,.064],[-.041,.376,.084],[.069,.433,.032],[.054,.505,.008],[.093,.55,-.096]],
    [.012,.069,.043,.018,.0004],.68,0x4e2931,0x6f3e3d,0xde835c,258,454,silk)
  waves.forEach((path,i)=>{
    const r=i===2?.055:.087
    lock(locks,path,[.002,r*.73,r,r*.88,r*.62,.001],.67,0x442431,i%2?0x643947:0x79443e,0xbb6c50,32+i,520,silk)
    // Fine flyaways rise off the main wave and catch the rim light.
    for(let j=0;j<5;j++){
      const offset=path.map(([x,y,z],k)=>v(x+.024*rnd(),y+r*(.36+.52*rnd())*Math.sin(k*.62)+.007,z+.036*rnd()))
      const w=.0009+.0017*rnd()
      mesh(locks,sweep(offset,[.0003,w,w*.7,w*.6,w*.46,.0001],.64,5,24,
        t=>rgb(0x512934).lerp(rgb(0xb97451),t)),velvet)
    }
  })
}
function makeEar(head,s){
  const ear=joint(head,s*.238,.167,-.054)
  ear.rotation.y=s*.19
  const form=[[0,.026,.093,.058],[.16,.031,.161,.091],[.37,.052,.177,.086],[.72,.117,.096,.053],[.92,.17,.034,.019],[1,.193,.002,.002]]
  const shell=latitudes(38,48,(t,a)=>{
    const [cx,w,depth]=profile(form,t),u=Math.sin(a),front=Math.cos(a)
    const hollow=front>0?(1-smooth(Math.abs(u),.44,.79))*smooth(t,.03,.32)*(1-smooth(t,.71,.94)):0
    const col=rgb(0x20182e).lerp(rgb(0x544059),smooth(Math.abs(u),.7,1)*.64)
      .lerp(rgb(0x733975).lerp(rgb(0x342039),t),hollow)
    return [v(s*cx+u*w,.515*t,depth*front-.061*hollow-.074*t*t),col]
  })
  comb(mesh(ear,shell,velvet),4700,483,(d,p)=>{
    d.set(s*(.17+.63*p.y),1,-.18);return .035
  })
  const rnd=random(922)
  for(let j=0;j<10;j++){
    const x=(j/9-.5)*.184,y=.229+.074*rnd()-.094*Math.abs(x/.1)
    lock(ear,[[s*.023,.015,.044],[s*(.029+x*.52),.104,.079],
      [s*(.058+x*.84),.157,.081],[s*(.079+x),y,.062]],
      [.018,.044,.026,.001],.49,0x58305c,0x834c87,0xbf88bc,314+j,280)
  }
  return ear
}
export function portrait(body){
  const head=joint(body,0,1.661,.045)
  const nose=face(head),paint=eyePaint(),ears=[],eyes=[],brows=[]
  for(const s of [-1,1]){
    ears.push(makeEar(head,s))
    // Blend short charcoal whisker tufts into the pale cheek fringe.
    const rnd=random(781)
    for(let i=0;i<15;i++){
      const h=i*.011,c=i<8,x=.397+.026*rnd()+.051*Math.sin(i*.34)
      lock(head,[[s*.21,-.169+h,.1],[s*.326,-.142+h,.105],
        [s*.377,-.125+h,.077],[s*x,-.134+h+.044*rnd()+.057*Math.sin(i*.29),-.028]],
        [.042,.041,.029,.0003],.74,c?0xb79896:0x4a3a51,c?0xc7a7a6:0x53475e,c?0xffd9c9:0x87738f,630+i,210)
    }
    eyes.push(makeEye(head,s,paint))
    const brow=joint(head);brows.push(brow)
    const path=[.071,.131,.196,.245,.3].map((x,i)=>{
      const y=[.092,.116,.123,.116,.086][i]
      return [s*x,y,surface(x,y)+.009]
    })
    lock(brow,path,[.008,.023,.021,.015,.001],.67,0x211527,0x1d1323,0x392533,300,230)
  }
  const locks=joint(head)
  hair(locks)
  let glance=0,flick=0
  function expression(dt,t,focus,lean,fly,drift,turn,pose){
    const time=t%7.8
    // Fast close, soft reopening. The second blink occasionally comes in a pair.
    const blink=[2.25,6.44,6.75].reduce((b,start)=>{
      const a=time-start
      return Math.max(b,smooth(a,0,.057)*(1-smooth(a,.067,.164)))
    },0)
    const look=time>3.6&&time<5.5
    glance=damp(glance,-.025*pose+(look?.012:-.009)*drift+.027*turn,21,dt)
    flick=damp(flick,look?.009*drift:0,17,dt)
    for(let i=0;i<2;i++){
      const s=i*2-1
      const open=.98-.124*drift-.17*focus-.115*lean+.105*fly+s*.045*drift
      eyes[i](open*(1-blink),glance,flick)
      brows[i].position.y=-.006*s*drift+.008*Math.sin(t*2.1)+.016*fly-.023*focus-.009*blink+.011*pose*s
      brows[i].rotation.z=s*(.114*focus-.049*pose)
    }
    nose.position.y=-.041+.0026*Math.max(0,Math.cos(t*7))**8*drift
  }
  return {head,ears,locks,expression}
}
