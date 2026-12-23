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
    c.fillStyle='#cdb5b0';c.fillRect(0,0,512,512)
    // Group the filaments into wide sweeps, with a warm sheen at the bends.
    for(let i=0;i<28;i++){
      const x=i*18-16
      c.beginPath();c.moveTo(x,0);c.bezierCurveTo(x-23,160,x+21,354,x+12,512)
      c.lineWidth=5+12*rnd();c.strokeStyle=i%3?'#5925392b':'#fed99c39';c.stroke()
    }
    for(let j=0;j<1420;j++){
      const x=rnd()*512,y=rnd()*720-240
      const light=rnd()
      c.lineWidth=light>.97?.82:1+2*rnd()
      c.strokeStyle=light>.97?'#fffacaee':light>.42?'#fff8d18a':'#1d071448'
      c.beginPath();c.moveTo(x,y)
      c.bezierCurveTo(x+7,y+63,x-8,y+110,x+5,y+218*rnd()+120);c.stroke()
    }
  })
  map.wrapS=T.RepeatWrapping;map.anisotropy=4
  return new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.0015,vertexColors:true,roughness:.57})
}
// Height, cheek half-width, back depth, brow depth, snout projection, muzzle width.
const shape=[
  [-.266,.013,.022,.034,.055,.147],[-.252,.129,.095,.137,.116,.157],
  [-.222,.223,.171,.206,.133,.171],[-.176,.312,.237,.261,.146,.177],
  [-.123,.381,.284,.29,.158,.157],[-.074,.408,.313,.308,.158,.138],
  [-.045,.406,.335,.317,.126,.118],[-.012,.395,.347,.33,.052,.095],
  [.029,.39,.356,.335,.016,.087],[.10,.377,.351,.33,.006,.094],
  [.18,.338,.306,.273,0,.12],[.267,.248,.213,.207,0,.12],
  [.325,.131,.129,.117,0,.12],[.346,.005,.011,.009,0,.12]
]
function surface(x,y){
  const [r,,z,s,w]=profile(shape,y)
  return Math.sqrt(Math.max(0,1-(x/r)**2))*(z+s*Math.exp(-((x/w)**2)))
}
const lipHeight=u=>-.118+u*u*(.033-.016*u)-.009*Math.sin(3*Math.abs(u))
// Keep the curled corners of the smile. The lower lip travels down and
// back around the muzzle, with a warm tongue just inside the bottom edge.
// Bake the two poses here so speaking adds no surface sampling per frame.
function makeVoice(head,smile){
  const closed=[],open=[],colors=[],indices=[]
  const rows=[0,.48,.62,.83,1],tones=[0x291326,0x42192d,0x994555,0xd9898e,0x321628].map(rgb)
  for(let i=0;i<=22;i++){
    const p=smile[i+6],drop=.037*(1-(i/11-1)**2)
    for(let j=0;j<rows.length;j++){
      const k=closed.length/3,y=p.y-drop*rows[j]
      closed.push(p.x,p.y,p.z+.001)
      open.push(p.x,y,surface(p.x,y)+.0042)
      colors.push(...tones[j].toArray())
      if(i&&j)indices.push(k-6,k,k-1,k-6,k-5,k)
    }
  }
  const g=new T.BufferGeometry()
  const points=new T.Float32BufferAttribute(closed,3).setUsage(T.DynamicDrawUsage)
  g.setAttribute('position',points);g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setIndex(indices)
  const lip=mesh(head,g,new T.MeshBasicMaterial({vertexColors:true}))
  lip.name='Nyx voice';lip.userData.dynamic=true;lip.visible=false
  return amount=>{
    lip.visible=amount>.02
    if(!lip.visible)return
    for(let i=0;i<open.length;i++)points.array[i]=closed[i]+amount*(open[i]-closed[i])
    points.needsUpdate=true
  }
}
function face(head){
  const g=latitudes(68,112,(t,a)=>{
    const y=-.266+t*.612,[r,back]=profile(shape,y)
    const x=r*Math.sin(a),u=Math.abs(x),front=Math.cos(a)
    const z=front<0?front*back:surface(x,y)
    const bridge=Math.exp(-((x/.13)**2))
    const line=-.097+.041*bridge+.041*(u/.4)**3+.004*Math.sin(u*55)
    const bib=(1-smooth(y-line,-.021,.029))*smooth(front,-.07,.42)
    const shade=smooth(y,.08,.28)*.56+(1-smooth(y,-.27,-.165))*.32
    const mask=Math.exp(-(((u-.18)/.15)**2+((y-.027)/.068)**2))*smooth(front,0,.5)
    const coat=rgb(0x2c293a).lerp(rgb(0x584f61),smooth(front,.04,.85)*.79)
      .lerp(rgb(0x221a2e),mask*.94).lerp(rgb(0x8d7780),bridge*smooth(front,.7,1)*(1-smooth(y,-.06,.016)))
    coat.lerp(rgb(0xc2a2a6).lerp(rgb(0xffdfc9),smooth(front,.21,1)),bib)
    const flush=Math.exp(-(((u-.235)/.078)**2+((y+.081)/.034)**2))
    coat.lerp(rgb(0xd38d95),flush*smooth(front,.31,.73)*.136)
    return [v(x,y,z),coat.multiplyScalar(1-shade)]
  })
  const skull=mesh(head,g,velvet)
  comb(skull,36700,421,(d,p)=>{
    const u=Math.abs(p.x)
    const tuft=.14*smooth(u,.18,.35)*Math.cos(64*p.y+9*u)
    d.set(Math.sign(p.x)*(.56+u),-.39+p.y*2.05+.19*Math.sin(u*4.83)+tuft,-.73)
    if(p.z<.09)return .042
    // Comb the nap short across the full travel of the lower lip. Long
    // guard hairs otherwise poke through the tongue as the mouth opens.
    if(u<.19&&p.y<-.045){
      const y=p.y-lipHeight(p.x/.156)
      const lip=(1-smooth(u,.11,.18))*smooth(y,-.063,-.039)*(1-smooth(y,.014,.031))
      return T.MathUtils.lerp(.009+u*.045,.002,lip)
    }
    if(p.y>-.055&&p.y<.106&&p.z>.165&&u>.04&&u<.348)return .005
    if(p.y<-.113)return .009+u*.045
    if(p.y<.112&&p.z>.2)return .009
    return .023
  })

  const leather=new T.MeshStandardMaterial({color:0x1b121f,roughness:.33})
  const nose=joint(head,0,-.041,.461)
  const noseShape=new T.SphereGeometry(1,32,18),pos=noseShape.attributes.position
  for(let i=0;i<pos.count;i++)pos.setX(i,pos.getX(i)*(1+pos.getY(i)*.36))
  noseShape.computeVertexNormals()
  mesh(nose,noseShape,leather,0,0,0,.048,.033,.035)
  for(const s of [-1,1]){
    mesh(nose,'bud',0x0c0712,s*.026,.001,.029,.012,.008,.006).rotation.z=s*.48
    for(let j=0;j<4;j++){
      const x=s*(.086+j*.019),y=-.088-.012*(j%2)+.004*j
      mesh(head,'bud',0x674851,x,y,surface(x,y)+.002,.0034,.0028,.0034)
    }
    for(let j=0;j<3;j++){
      const x=s*(.108+.016*j),y=-.09+.007*j
      // Restrained, tapered tactile hairs, catching light only at the tips.
      const z=surface(x,y)+.002
      mesh(head,sweep([v(x,y,z),v(x+.075*s,y+.001*j,z-.019),
        v(x+.13*s,y+.008*j-.006,z-.052),v(x+.198*s,y+.012*j-.021,z-.073)],
        [.00073,.0009,.00045,.00003],.74,4,11,t=>rgb(0x6b505a).lerp(rgb(0xd6b1ba),t)),velvet)
    }
  }
  mesh(nose,'bud',0x9b7486,-.013,.022,.027,.012,.003,.002)
  // A curved asymmetric smile which follows the same surface as the whiskers.
  const smile=[],widths=[]
  for(let i=0;i<=34;i++){
    const u=i/17-1,x=.156*u,y=lipHeight(u)
    smile.push(v(x,y,surface(x,y)+.0028))
    widths.push(.0005+.00388*Math.sin(i*Math.PI/34)**.43)
  }
  mesh(head,sweep(smile,widths,1,7,42,()=>rgb(0x291326)),velvet)
  // A tiny philtrum gives the muzzle volume below the nose.
  mesh(head,sweep([v(0,-.061,.467),v(0,-.079,surface(0,-.079)+.001),
    v(0,-.104,surface(0,-.104)+.001),smile[17]],[.0021,.00185,.0011,.0001],
    .76,6,12,t=>rgb(0x7e565c).lerp(rgb(0x9e7274),t)),velvet)
  return {nose,speak:makeVoice(head,smile)}
}
function eyePaint(){
  return texture(512,(c,n)=>{
    const rnd=random(177)
    const fill=(x,y,r,col)=>{c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,tau);c.fill()}
    const wash=c.createLinearGradient(0,131,0,363)
    ;['#573d6c','#b08bad','#f1d1e0','#fff1f8'].forEach((col,i)=>wash.addColorStop(i/3,col))
    c.fillStyle=wash;c.fillRect(0,0,n,n)
    const x=256,y=243
    const jewel=c.createLinearGradient(0,154,0,336)
    ;['#0d061d','#2b1258','#6f21bf','#be42ff','#ffbdff'].forEach((col,i)=>jewel.addColorStop(i/4,col))
    fill(x,y,106,'#170924');fill(x,y,98,jewel)
    for(let j=0;j<425;j++){
      const a=tau*rnd(),r=57+40*rnd()
      c.strokeStyle=rnd()>.41?'#efb3ff56':'#24045151';c.lineWidth=.5+1.4*rnd()
      c.beginPath();c.moveTo(x+r*Math.cos(a),y+r*Math.sin(a))
      c.lineTo(x+(r-24)*Math.cos(a),y+(r-24)*Math.sin(a));c.stroke()
    }
    for(let j=0;j<73;j++){
      const a=tau*rnd(),r=68+29*rnd()
      fill(x+Math.cos(a)*r,y+Math.sin(a)*r,.57+1.57*rnd(),'#fec6ff9a')
    }
    c.fillStyle='#0d0519';c.beginPath()
    c.moveTo(x,y-88);c.bezierCurveTo(x-52,y-59,x-49,y+23,x,y+67)
    c.bezierCurveTo(x+49,y+23,x+52,y-59,x,y-88);c.fill()
    // Cool reflected sky high on the cornea, warm secondary reflection below.
    const arc=c.createLinearGradient(0,166,0,223)
    arc.addColorStop(0,'#d1dbff12');arc.addColorStop(1,'#cfbdff5a')
    c.beginPath();c.ellipse(x-1,y-49,90,29,-.11,0,tau);c.fillStyle=arc;c.fill()
    fill(222,223,24,'#eadfff36');fill(222,223,13,'#fffaff')
    fill(241,210,5,'#fff');fill(303,284,7,'#ffecdb')
    fill(317,277,3,'#ffdec1')
    c.beginPath();c.arc(x,y,88,.31*Math.PI,.63*Math.PI)
    c.lineCap='round';c.lineWidth=3;c.strokeStyle='#ffe9f4b2';c.stroke()
  })
}
// The bridge curves sharply at the inside corner. Sample it once, then
// interpolate the lids and the outward flick of the lash independently.
function columnAt(x){
  const z=Float32Array.from({length:17},(_,i)=>surface(x,.01*i-.04))
  return y=>{
    const t=T.MathUtils.clamp(100*y+4,0,16),i=Math.min(15,Math.floor(t))
    return z[i]+(t-i)*(z[i+1]-z[i])+.0055
  }
}
function makeEye(head,s,paint){
  const eye=joint(head)
  const cols=30,rows=8,count=(cols+1)*(rows+1)
  const geom=new T.BufferGeometry(),edges=new T.BufferGeometry()
  const points=new T.BufferAttribute(new Float32Array(count*3),3)
  const uv=new T.BufferAttribute(new Float32Array(count*2),2)
  const tint=new T.BufferAttribute(new Float32Array(count*3),3)
  const border=new T.BufferAttribute(new Float32Array(6*(cols+1)*3),3)
  const shades=new T.BufferAttribute(new Float32Array(border.count*3),3)
  const inks=[0x14091b,0x25142b,0x251127,0x5b3954,0xe5adc3,0xb385a0].map(rgb)
  const faces=[],lines=[]
  for(let i=0;i<=cols;i++){
    for(let j=0;j<6;j++){
      const c=inks[j]
      shades.setXYZ(i*6+j,c.r,c.g,c.b)
    }
    if(i)for(let j=0;j<3;j++){
      const k=i*6+j*2
      lines.push(k-6,k-5,k,k-5,k,k+1)
    }
    for(let j=0;j<=rows;j++){
      const k=i*(rows+1)+j
      if(i&&j)faces.push(k-rows-2,k-1,k,k-rows-2,k,k-rows-1)
      const val=(.69+.31*smooth(1-j/rows,0,.37))*(.56+.44*Math.sin(Math.PI*i/cols)**.62)
      tint.setXYZ(k,val,val*.981,val)
    }
  }
  geom.setAttribute('position',points);geom.setAttribute('uv',uv);geom.setAttribute('color',tint);geom.setIndex(faces)
  edges.setAttribute('position',border);edges.setAttribute('color',shades);edges.setIndex(lines)
  const white=mesh(eye,geom,new T.MeshBasicMaterial({map:paint,side:T.DoubleSide,vertexColors:true}))
  const ink=mesh(eye,edges,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
  white.userData.dynamic=ink.userData.dynamic=true
  for(const a of [border,points,uv])a.setUsage(T.DynamicDrawUsage)
  // Fixed corneal projection. The lids move across the iris without squashing it.
  const arc=Array.from({length:cols+1},(_,i)=>{
    const u=2*i/cols-1,x=s*(.178+.121*u),h=Math.max(0,1-u*u)**.68
    const y=.005+.002*u-.003*u*u
    const wing=smooth(u,.65,1),tipX=x+s*(.008*h+.031*wing)
    return {u,x,h,y,depth:columnAt(x),tipX,tipY:.001+h*.014*(1+.18*u)+.022*wing,tipDepth:columnAt(tipX)}
  })
  let last=-1,dx=0,dy=0
  function pose(open,gaze,up){
    if(Math.abs(open-last)<.0009&&Math.abs(dx-gaze)<.00016&&Math.abs(dy-up)<.00016)return
    last=open;dx=gaze;dy=up
    for(let i=0;i<=cols;i++){
      const {x,h,y,depth,tipX,tipY,tipDepth}=arc[i]
      const low=y+h*(-.015-.016*open),high=low+h*.097*open
      const arch=h*(.002+.008*open)
      for(let j=0;j<=rows;j++){
        const k=i*(rows+1)+j,b=j/rows,py=low+(high-low)*b
        points.setXYZ(k,x,py,depth(py)+arch+h*.044*(b-b*b)*open)
        uv.setXY(k,.5+(x-s*.173-gaze)*3.47,.5+(py-.002-up)*3.31)
      }
      const upZ=depth(high-.001)+arch+.002,lowZ=depth(low+.001)+arch+.002
      const k=6*i
      border.setXYZ(k,x,high-.001,upZ)
      border.setXYZ(k+1,tipX,high+tipY,tipDepth(high+tipY)+.001)
      border.setXYZ(k+2,x,low+.001,lowZ)
      border.setXYZ(k+3,x,low-.005*h,depth(low-.005*h)+.002)
      border.setXYZ(k+4,x,low+.0027*h*open,lowZ+.0008)
      border.setXYZ(k+5,x,low,lowZ+.0008)
    }
    points.needsUpdate=border.needsUpdate=uv.needsUpdate=true
  }
  pose(1,0,0)
  return pose
}

// Tapered locks with combed, multi-tone streaks following their full length.
function lock(g,path,radii,aspect,root,mid,tip,seed,count,material=velvet){
  const points=path.map(p=>v(...p)),rnd=random(seed)
  const spine=new T.CatmullRomCurve3(points)
  const sides=material===velvet?12:count>400?21:17,steps=4*(path.length-1)+2
  const geometry=sweep(points,radii,aspect,sides,steps,(t,a)=>{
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
    // Duplicate only the first column of the curl at u=1. Its normals
    // stay continuous and the other 95% of the surface remains indexed.
    const n=sides*(steps+1)
    for(const [name,attribute] of Object.entries(geometry.attributes)){
      const size=attribute.itemSize
      const copy=new Float32Array((n+steps+1)*size)
      copy.set(attribute.array)
      for(let i=0;i<=steps;i++){
        const start=i*sides*size
        copy.set(attribute.array.subarray(start,start+size),(n+i)*size)
        if(name==='uv')copy[(n+i)*size]=1
      }
      geometry.setAttribute(name,new T.Float32BufferAttribute(copy,size))
    }
    const index=geometry.index.array
    for(let i=0;i<steps;i++){
      const k=6*((i+1)*sides-1)
      index[k+1]=index[k+3]=n+i
      index[k+4]=n+i+1
    }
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
  // Part the back at the same angle as the quiff. Vary each lock's sweep,
  // fall and length so the view behind Nyx reads as loose bunches of fur.
  const curls=[[-.221,-.113,.071,.048],[-.173,-.138,.131,.065],
    [-.124,-.123,.025,.09],[-.069,.144,.115,.095],[-.023,.207,.054,.085],
    [.087,.193,.137,.091],[.136,.177,.116,.062]]
  const depth=x=>-.355*Math.sqrt(Math.max(.08,1-(x/.431)**2))
  for(const [j,[x,b,y,r]] of curls.entries()){
    const end=x+b,tip=x+1.09*b
    lock(locks,[[x-.051,.32,-.101],[x-.37*b,.26,-.226],[x,.14+.36*y,depth(x)+.054],
      [x+.63*b,y,depth(x+.63*b)+.015],[end,y+.044,depth(end)],[tip,y+.083,depth(tip)-.006]],
      [.034,.076,r,r*.74,.027,.001],.74,0x26182a,0x643542,0x985343,93+j,261,silk)
  }
  for(let j=0;j<8;j++){
    const x=-.207+j*.057,b=(x<-.101?-1:1)*(.056+rnd()*.09)
    const h=.053*Math.sin(2.53*j)-.004
    lock(locks,[[x-.019,.139,depth(x)+.046],[x,.059,depth(x)-.009],
      [x+.51*b,h,depth(x+.51*b)-.016],[x+.83*b,h-.014+rnd()*.078,depth(x+.83*b)-.021],
      [x+b,h+.067,depth(x+b)-.018]],
    [.033,.055,.046,.015,.0004],.56,0x302037,0x553140,0x945551,443+j,114,silk)
  }
  // An off-centre part, a loose falling fringe, then the swept-up quiff.
  const waves=[
    [[-.294,.114,.132],[-.222,.267,.21],[-.06,.24,.276],[.11,.321,.204],[.275,.24,.153],[.369,.266,.077]],
    [[-.347,.127,.114],[-.265,.228,.224],[-.142,.201,.286],[.012,.309,.277],[.211,.31,.222],[.314,.376,.164]],
    [[-.412,.15,.09],[-.29,.164,.212],[-.207,.172,.267],[-.105,.269,.318],[.069,.281,.294],[.196,.425,.177]],
    [[-.363,.253,.074],[-.262,.271,.14],[-.11,.331,.245],[.065,.356,.231],[.228,.398,.128],[.314,.467,.029]],
    [[-.326,.233,-.034],[-.24,.32,.046],[-.085,.364,.089],[.082,.423,.046],[.212,.378,-.054],[.274,.451,-.117]],
    [[-.385,.308,-.072],[-.261,.28,-.064],[-.173,.348,-.078],[-.022,.414,-.111],[.143,.341,-.15],[.24,.394,-.238]],
    [[-.34,.24,-.167],[-.233,.255,-.198],[-.145,.31,-.203],[-.045,.35,-.211],[.118,.289,-.214],[.249,.32,-.277]]
  ]
  // A deep trough separates the central wave from the curl over the part.
  // The tips turn back on themselves, leaving little slivers of sky through
  // the crest when seen from the side.
  lock(locks,[[-.248,.221,.172],[-.145,.329,.252],[-.043,.297,.313],
    [.073,.375,.294],[.151,.423,.239],[.217,.398,.212],[.238,.337,.19],[.21,.314,.192]],
    [.016,.062,.057,.08,.071,.043,.019,.0004],.76,0x512c38,0x96504a,0xe49a66,254,493,silk)
  lock(locks,[[-.247,.267,.142],[-.146,.406,.154],[-.027,.383,.197],
    [.123,.48,.106],[.204,.464,.056],[.265,.513,-.007],[.241,.566,-.042]],
    [.013,.074,.085,.071,.051,.017,.0004],.77,0x351f32,0x78383b,0xe78e66,258,491,silk)
  lock(locks,[[-.211,.343,-.043],[-.073,.379,.024],[.015,.461,.013],
    [-.027,.531,.009],[-.083,.54,.047],[-.122,.497,.075]],
    [.016,.061,.054,.026,.009,.0004],.73,0x3d1f31,0x864840,0xf7a966,262,382,silk)
  lock(locks,[[-.051,.259,.288],[-.147,.29,.283],[-.253,.22,.234],
    [-.307,.137,.211],[-.363,.126,.169],[-.404,.163,.124]],
    [.018,.038,.048,.026,.013,.0004],.71,0x3e2233,0x78383b,0xc18064,279,269,silk)
  waves.forEach((path,i)=>{
    const r=i===2?.055:.087
    lock(locks,path,[.002,r*.73,r,r*.88,r*.62,.001],.75,0x442431,i%2?0x6c3b40:0x854b45,0xcb8159,32+i,520,silk)
    // Fine flyaways rise off the main wave and catch the rim light.
    for(let j=0;j<3;j++){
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
  comb(mesh(ear,shell,velvet),5100,483,(d,p)=>{
    d.set(s*(.17+.63*p.y),1,-.18);return .036
  })
  // A curl of longer copper-lilac fibres follows each pinna around the rim.
  for(const side of [-1,1]){
    const path=[]
    for(let i=0;i<8;i++){
      const t=.215+.094*i,[cx,w,depth]=profile(form,t)
      path.push(v(s*cx+side*.883*w,.515*t,.469*depth-.074*t*t))
    }
    mesh(ear,sweep(path,[.001,.008,.006,.003,.0001],.78,7,23,
      t=>rgb(0x693968).lerp(rgb(0xbc779a),t)),velvet)
  }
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
  head.name='Nyx head'
  const {nose,speak}=face(head),paint=eyePaint(),ears=[],eyes=[],brows=[]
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
      const y=[.091,.114,.127,.116,.088][i]
      return [s*x,y,surface(x,y)+.009]
    })
    lock(brow,path,[.009,.024,.023,.016,.001],.74,0x211527,0x1d1323,0x392533,300,299)
  }
  const locks=joint(head)
  hair(locks)
  let glance=0,flick=0
  function expression(dt,t,{focus,lean,fly,drift,turn,pose,attend=0,lookUp=0,working=0,syllable=0}){
    const time=t%7.8
    // Fast close, soft reopening. The second blink occasionally comes in a pair.
    const blink=[2.25,6.44,6.75].reduce((b,start)=>{
      const a=time-start
      return Math.max(b,smooth(a,0,.057)*(1-smooth(a,.067,.164)))
    },0)
    const look=time>3.6&&time<5.5
    const glanceAt=look?.012:-.008
    glance=damp(glance,T.MathUtils.clamp(-.022*pose+glanceAt*drift+.024*turn+.026*attend,-.037,.037),21,dt)
    flick=damp(flick,(look?.009*drift:0)+.037*lookUp-.011*working,17,dt)
    for(let i=0;i<2;i++){
      const s=i*2-1
      const open=.97-.126*drift-.17*focus-.115*lean+.105*fly+s*.045*drift+.28*lookUp-.053*working
      eyes[i](open*(1-blink),glance,flick)
      // Rotate up the forehead so the outer tip stays in the fur.
      const lift=-.006*s*drift+.008*Math.sin(t*2.1)+.016*fly-.023*focus-.009*blink+.011*pose*s+.026*lookUp+s*.008*attend
      brows[i].rotation.x=-lift/.29
      brows[i].rotation.z=s*(.114*focus-.049*pose+.026*working)
    }
    nose.position.y=-.041+.0026*Math.max(0,Math.cos(t*7))**8*drift
    speak(syllable)
  }
  return {head,ears,locks,expression}
}
