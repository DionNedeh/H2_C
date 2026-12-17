import * as T from 'three'
import {v,tau,damp,angleDiff} from './motion.js'
import {mesh,joint,lit,halo,shadow,taper,random,sweep,rgb,texture} from './art.js'
import {elevation} from './land.js'
import {pip,chimes,nursery,conductor,berths} from './journey.js'
import {batchRig,comb,latitudes,profile} from './groom.js'

const gold=0xe4a65a,silk=0xffddae,night=0x28192e,ivory=0xffecd1
const smooth=T.MathUtils.smoothstep
// Guard hair, undercoat, waistcoat, silk tie, eyes and cheek trim.
const pelts={
  owl:   [0x72403b,0xc77741,0x742743,0xf6b555,0xf7af46,0xffe1ac],
  cat:   [0x2b2549,0x6c6078,0x253975,0xc93e5c,0x44f6de,0xf6dacb],
  moth:  [0x724893,0xc196d9,0x473570,0x67c5d6,0x8ae8fd,0xffe1ea],
  otter: [0x743724,0xc77345,0x115666,0xc3394f,0x5cd9c6,0xffce97],
  rabbit:[0xc9806b,0xffc799,0x8b384b,0x40a79a,0x8a8eff,0xffe3ca],
  mouse: [0x735564,0xc29894,0x226364,0xd35772,0x7bcb7c,0xfed9b9]
}
const cloth=new T.MeshStandardMaterial({vertexColors:true,roughness:.88})
const enamel=new T.MeshStandardMaterial({vertexColors:true,roughness:.36,metalness:.27})
const luminous=new T.MeshBasicMaterial({vertexColors:true})
const skin=cloth.clone(),fibres=cloth.clone()
fibres.side=T.DoubleSide
for(const mat of [skin,fibres]){
  mat.onBeforeCompile=shader=>{
    if(mat===fibres)shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      normal*=gl_FrontFacing?1.:-1.;
    `)
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float edge=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.65);
      vec3 sheen=mix(vec3(.31,.079,.62),vec3(1.,.49,.71),smoothstep(-.06,.88,normal.y));
      outgoingLight+=edge*sheen*${mat===fibres?'1.09':'.58'};
      #include <opaque_fragment>`)
  }
  mat.customProgramCacheKey=()=>mat===fibres?'resident-fibres':'resident-skin'
}
function part(parent,name,...position){
  const g=joint(parent,...position)
  g.name=name
  return g
}
// All details on a joint share a small palette of materials. Batch by
// surface, keeping just the articulated joints and the eyes independent.
function piece(parent,shape,color,x,y,z,w,h=w,d=w,mat=skin){
  const m=mesh(parent,shape,mat,x,y,z,w,h,d)
  const geometry=m.geometry=m.geometry.clone()
  const c=rgb(color),n=geometry.attributes.position.count,colors=new Float32Array(n*3)
  // Polyhedral gems arrive unindexed, unlike the stitched surfaces.
  if(!geometry.index)geometry.setIndex(Array.from({length:n},(_,i)=>i))
  for(let i=0;i<n;i++)c.toArray(colors,3*i)
  geometry.setAttribute('color',new T.BufferAttribute(colors,3))
  return m
}
const bead=(parent,c,x,y,z,w,h=w,d=w,mat=skin)=>piece(parent,Math.max(w,h,d)<.022?'leaf':'bud',c,x,y,z,w,h,d,mat)
function line(parent,points,radii,color,aspect=1,mat=skin,steps=11){
  const tint=typeof color==='number'?rgb(color):null
  const geom=sweep(points.map(p=>v(...p)),radii,aspect,7,steps,tint?()=>tint:color)
  return mesh(parent,geom,mat)
}
function fluff(parent,points,radii,color,tip,count){
  const a=rgb(color),b=rgb(tip)
  const tuft=line(parent,points,radii,t=>a.clone().lerp(b,t*t),.82)
  if(count){
    const direction=v(...points.at(-1)).sub(v(...points[0]))
    comb(tuft,count,337,(d,p,t)=>{d.copy(direction);return .032-.014*t},fibres)
  }
  return tuft
}
function jewel(g,x,y,z,w,h,glow,mat=luminous){
  piece(g,'gem',gold,x,y,z,w*1.28,h*1.19,w*.5,enamel)
  piece(g,'gem',glow,x,y,z+w*.3,w,h,w*.32,mat)
}

// Profile sampled by the fur, eye sockets, curved lids, smile and freckles.
// Each row describes height, width, skull depth and forehead depth.
const skull=[
  [-.341,.006,.014,.014],[-.313,.173,.174,.186],[-.267,.282,.257,.271],
  [-.186,.405,.324,.339],[-.084,.475,.373,.386],[.021,.471,.385,.384],
  [.144,.445,.367,.362],[.262,.381,.3,.31],[.337,.286,.236,.229],
  [.387,.147,.142,.13],[.401,.006,.01,.01]
]
const eyes=new Map()
function brocade(){
  if(cloth.map)return
  // One nearly monochrome jacquard tile lets the keepers dye their
  // waistcoats independently without allocating another set of textures.
  const fabric=texture(256,(c,n)=>{
    c.fillStyle='#e3dbe7';c.fillRect(0,0,n,n)
    c.lineWidth=1.7;c.lineJoin='round'
    for(let i=0;i<4;i++)for(let j=0;j<4;j++){
      c.save()
      c.translate(i*64+32,j*64+32)
      if((i+j)%2)c.rotate(Math.PI)
      c.fillStyle='#fffdfa';c.strokeStyle='#ac98aa'
      c.beginPath();c.moveTo(0,-32);c.bezierCurveTo(7,-9,9,-6,32,0)
      c.bezierCurveTo(10,4,6,9,0,32);c.bezierCurveTo(-6,9,-10,4,-32,0)
      c.bezierCurveTo(-9,-6,-7,-9,0,-32);c.closePath();c.stroke()
      for(const s of [-1,1]){
        c.save();c.scale(s,1)
        c.beginPath();c.moveTo(0,8);c.bezierCurveTo(6,-11,33,-3,24,-21)
        c.bezierCurveTo(21,-28,6,-20,15,-14);c.stroke()
        c.beginPath();c.moveTo(3,12);c.bezierCurveTo(3,4,12,0,21,4)
        c.bezierCurveTo(18,11,8,13,3,12);c.fill();c.restore()
      }
      c.beginPath();c.moveTo(0,-17);c.lineTo(4,-3);c.lineTo(0,9);c.lineTo(-4,-3);c.closePath();c.fill()
      c.restore()
    }
  })
  fabric.wrapS=fabric.wrapT=T.RepeatWrapping;fabric.anisotropy=4
  cloth.map=cloth.bumpMap=fabric;cloth.bumpScale=.00136
}
let pelt
function undercoat(){
  if(pelt)return pelt
  // Short fur lies nearly flat along the cheeks. A single brushed nap map
  // catches grazing lamplight between the taller individual guard hairs.
  const rnd=random(247)
  const map=texture(512,(c,n)=>{
    c.fillStyle='#f3eff4';c.fillRect(0,0,n,n)
    c.lineCap='round'
    for(let i=0;i<16400;i++){
      const x=n*rnd(),y=n*rnd()
      const u=x-n*.5,h=y-n*.471
      const angle=Math.atan2(.81*h+27,Math.min(88,Math.abs(u)*2)+.001)+(rnd()-.5)*.67
      const len=2+7*rnd(),dx=Math.cos(angle)*len*Math.sign(u),dy=Math.sin(angle)*len
      c.strokeStyle=rnd()<.48?'#5a384927':'#fffefbc9'
      c.lineWidth=.32+.78*rnd()
      c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+dx*.67,y+dy*.38,x+dx,y+dy);c.stroke()
    }
  })
  map.wrapS=T.RepeatWrapping;map.anisotropy=4
  pelt=skin.clone()
  pelt.map=pelt.bumpMap=map;pelt.bumpScale=.00172
  pelt.onBeforeCompile=skin.onBeforeCompile
  pelt.customProgramCacheKey=()=>'resident-undercoat'
  return pelt
}
function wrapFur(part){
  // Put the texture seam behind the ears, preserving shared normals.
  const fixed=part.geometry.toNonIndexed(),uv=fixed.attributes.uv
  for(let i=0;i<uv.count;i+=3){
    for(let j=i;j<i+3;j++)uv.setX(j,(uv.getX(j)+.5)%1)
    if(Math.max(uv.getX(i),uv.getX(i+1),uv.getX(i+2))>.91)
      for(let j=i;j<i+3;j++)if(uv.getX(j)<.12)uv.setX(j,uv.getX(j)+1)
  }
  part.geometry=fixed;part.material=undercoat()
}
function glass(kind){
  if(eyes.has(kind))return eyes.get(kind)
  const rnd=random(498)
  const image=texture(256,(c,n)=>{
    const circle=(x,y,a,b,col)=>{c.fillStyle=col;c.beginPath();c.ellipse(x,y,a,b,0,0,tau);c.fill()}
    const wash=c.createLinearGradient(0,12,0,n)
    wash.addColorStop(0,'#6e547b');wash.addColorStop(.49,'#f5dcf3');wash.addColorStop(1,'#fff5d9')
    c.fillStyle=wash;c.fillRect(0,0,n,n)
    circle(128,119,97,117,'#211329')
    const iris=c.createLinearGradient(0,30,0,239)
    iris.addColorStop(0,'#170c23');iris.addColorStop(.35,'#2f1d50')
    iris.addColorStop(.826,'#'+rgb(pelts[kind][4]).getHexString());iris.addColorStop(1,'#ffe2cd')
    circle(128,119,88,109,iris)
    for(let i=0;i<590;i++){
      const a=tau*rnd(),r=.7+.27*rnd()
      c.strokeStyle=rnd()<.44?'#ffeedc45':'#2214474d'
      c.lineWidth=1.24
      c.beginPath();c.moveTo(128+88*r*Math.cos(a),119+109*r*Math.sin(a))
      c.lineTo(128+52*Math.cos(a),119+63*Math.sin(a));c.stroke()
    }
    circle(128,110,kind==='cat'?36:54,78,'#110b1c')
    c.strokeStyle='#fff6ce85';c.lineWidth=1.9
    c.beginPath();c.ellipse(128,119,81,99,0,.83,1.92);c.stroke()
    for(let i=0;i<18;i++){
      const a=.54+rnd()*2,r=.68+.23*rnd(),w=.6+rnd()*1.4
      circle(128+r*89*Math.cos(a),119+r*112*Math.sin(a),w,w,'#fff2c7aa')
    }
    circle(103,58,51,27,'#bca3e72e')
    circle(93,86,20,22,'#fffafb');circle(124,63,9,8,'#ffe5da');circle(178,159,10,10,'#edffff')
  })
  const mat=new T.MeshBasicMaterial({map:image,side:T.DoubleSide})
  eyes.set(kind,mat)
  return mat
}
function eye(head,kind,s,front,detail){
  // Mount both corners in the same sculpted face as the eye, so the
  // lid arcs hug the temple even when seen from the side.
  const owl=kind==='owl',cat=kind==='cat'
  const x0=owl?.195:.184,y0=owl?.031:.026
  const w=owl?.127:cat?.119:.103,h=owl?.136:cat?.09:.109
  const g=part(head,'eye'+s,s*x0,y0,0)
  const surface=(u,f)=>{
    const x=s*w*u,y=h*Math.sqrt(Math.max(0,1-u*u))*f+(cat?.025:.009)*u
    const z=front(s*x0+x,y0+y)+.009+.041*(1-u*u)*(1-f*f)
    return [x,y,z]
  }
  const geom=new T.BufferGeometry(),pos=[],uv=[],index=[]
  const cols=detail?22:13,rows=detail?8:5
  for(let i=0;i<=cols;i++){
    const u=2*i/cols-1
    for(let j=0;j<=rows;j++){
      const k=i*(rows+1)+j
      if(i&&j)index.push(k-rows-2,k-1,k,k-rows-2,k,k-rows-1)
      const p=surface(u,j*2/rows-1)
      pos.push(...p);uv.push(.5+s*(u*.49+.036),.5+p[1]/h*.49)
    }
  }
  geom.setIndex(index)
  geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geom.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  const cornea=mesh(g,geom,glass(kind))
  cornea.name='cornea'+s;cornea.userData.dynamic=true
  for(const j of [-1,1]){
    const arc=[-1,-.77,-.42,0,.42,.77,1].map(u=>surface(u,j))
    const r=j===1?.014:.006
    line(g,arc,[.002,r*.62,r*.96,r,r,r*.77,.003],0x221326,1,skin,18)
    if(j===1&&detail){
      const [x,y,z]=arc[5]
      line(g,[[x,y,z],[x+s*.027,y+.004,z-.008],[x+s*.048,y+.031,z-.023]],[.011,.008,.0001],night)
    }
  }
}
function face(head,kind,detail){
  const [root,fur,,,,cream]=pelts[kind]
  const owl=kind==='owl',cat=kind==='cat',mouse=kind==='mouse',otter=kind==='otter'
  const projection=owl?.018:mouse?.142:otter?.099:.077
  function front(x,y){
    const [r,,forehead]=profile(skull,y)
    const nose=Math.exp(-((x/.132)**2+((y+.098)/.099)**2))
    return Math.sqrt(Math.max(0,1-(x/r)**2))*(forehead+projection*nose)
  }
  const geom=latitudes(detail?35:19,detail?53:30,(t,a)=>{
    const y=-.341+.742*t,[w,d]=profile(skull,y)
    const x=w*Math.sin(a),u=Math.abs(x),f=Math.cos(a)
    const z=f<0?f*d:front(x,y)
    const mask=Math.sqrt(((u-.189)/.235)**2+((y-.02)/.248)**2)
    const jaw=-.077+.062*Math.exp(-((u/.108)**2))-.057*u
    let bib=1-smooth(y-jaw,-.016,.018)
    if(owl)bib=Math.max(bib*.65,1-smooth(mask,.84,1.01))
    const color=rgb(root).lerp(rgb(fur),smooth(f,-.58,1)*.79)
    if(cat)color.lerp(rgb(root),Math.max(0,Math.cos(a*22))**3*smooth(y,.117,.218))
    color.lerp(rgb(cream),bib*smooth(f,.02,.49))
    color.lerp(rgb(night),.61*smooth(f,.28,.81)*(1-smooth(mask,.31,.774)))
    // Warm orbital fringe, a pale nose bridge and naturally darker roots
    // at the hairline keep the facial planes readable in warm interiors.
    const shine=Math.exp(-(((mask-.765)/.119)**2))
    color.lerp(rgb(cream),.294*shine*smooth(f,.45,.84))
    color.lerp(rgb(cream),.244*Math.exp(-((x/.073)**2))*smooth(f,.61,1)*(1-smooth(y,-.018,.208)))
    color.multiplyScalar(1-.25*smooth(y,.214,.369))
    const blush=Math.exp(-(((u-.309)/.068)**2+((y+.082)/.042)**2))
    color.lerp(rgb(0xff818e),blush*smooth(f,0,.71)*.61)
    return [v(x,y,z),color.multiplyScalar(.716+.284*smooth(y,-.34,-.114))]
  })
  const model=mesh(head,geom,skin)
  if(detail){
    comb(model,10700,455,(d,p)=>{
      d.set(Math.sign(p.x)*(.55+Math.abs(p.x)),p.y*1.5-.14,-.79)
      return p.z<.17?.05:p.y>-.16&&p.y<.13?.009:.026
    },fibres)
    wrapFur(model)
  }
  for(const s of [-1,1]){
    eye(head,kind,s,front,detail)
    const brow=detail?part(head,'brow'+s):head
    const arc=[.083,.144,.227,.292].map((x,i)=>{
      const y=[.162,.191,.187,.154][i]+(owl?.049:0)+(cat?s*(.028-.012*i):0)
      return [s*x,y,front(x,y)+.008]
    })
    if(detail)fluff(brow,arc,[.007,.021,.016,.001],root,root,129)
    else line(brow,arc,[.007,.021,.016,.001],root,.86)
    const tufts=detail?6:3
    for(let k=0;k<tufts;k++){
      const y=-.185+.207*k/tufts
      const hue=k<tufts*.48?cream:fur,tip=k<tufts*.48?ivory:cream
      fluff(head,[[s*.272,y+.031,.151],[s*.381,y,.146],[s*.437,y-.012,.086],
        [s*(.499+.028*Math.sin(k*5)),y+.039+.019*Math.sin(5*k),-.018]],[.066,.061,.043,.001],hue,tip,detail?79:0)
    }
    if(owl){
      bead(head,0x9e543d,.022*s,-.039,.52,.008,.013,.006).rotation.z=-s*.44
      continue
    }
    for(let i=0;i<(detail?3:2);i++){
      const x=.249+.011*i,y=-.111-i*.023
      const z=front(x,y)
      line(head,[[s*x,y,z],[s*.377,y+.015,z-.011],[s*.553,y+.057-i*.036,z-.071]],[.0036,.0026,.0001],silk,.87,skin,7)
      if(detail)for(let j=0;j<2;j++){
        const px=.119+i*.025,py=-.089-j*.02+.006*(i%2)
        bead(head,root,s*px,py,front(px,py),.0052)
      }
    }
  }
  const mouth=part(head,'smile',0,-.153,front(0,-.153)+.004)
  if(owl){
    // The lower mandible is separate from the hooked upper bill.
    line(head,[[0,.006,.387],[0,-.041,.466],[0,-.115,.478],[0,-.127,.461]],[.042,.063,.019,.001],gold)
    bead(mouth,0xd58041,0,.057,.05,.047,.039,.042)
  }else{
    piece(head,detail?'orb':'bud',mouse?0xb8546d:night,0,-.066,front(0,-.066),otter?.079:.056,.037,.037,enamel)
    if(detail)for(const s of [-1,1])bead(head,0x130c1f,s*.026,-.067,front(0,-.066)+.032,.009,.006,.005)
    bead(head,0xe9b0c6,-.017,-.046,front(0,-.066)+.027,.012,.005,.004)
    for(const s of [-1,1]){
      const path=[0,.029,.081,.122].map((a,i)=>{
        const y=[-.127,-.146,-.146,-.124][i]+(cat&&s===1?.004*i:0)
        return [s*a,y,front(a,y)+.004]
      })
      line(head,path,[.005,.008,.007,.002],night)
    }
    bead(mouth,0x451d33,0,-.004,0,.057,.041,.011)
    bead(mouth,0xee8795,0,-.025,.009,.036,.014,.007)
    if(mouse||kind==='rabbit')for(const s of [-1,1])
      bead(head,ivory,.013*s,-.151,front(0,-.151)+.012,.012,.021,.009)
  }
}

// Flexible ears share the same fur flow as the cheeks. Rounded ears have
// a hollow warm inner bowl, upright ears fold inward towards the tips.
function ears(head,kind,detail){
  const [root,fur,,,,cream]=pelts[kind]
  const owl=kind==='owl',moth=kind==='moth',cat=kind==='cat',rabbit=kind==='rabbit'
  for(const s of [-1,1]){
    const ear=part(head,'ear'+s,s*(moth?.161:.28),moth?.309:.184,-.04)
    if(moth){
      line(ear,[[0,0,0],[s*.066,.206,.03],[s*.151,.314,.092],[s*.218,.297,.141],[s*.204,.243,.158]],
        [.021,.017,.013,.012,.019],night,1,skin,18)
      bead(ear,gold,.204*s,.243,.158,.039)
      bead(ear,0xffceae,.204*s,.243,.189,.028,.026,.012,luminous)
      if(detail)for(let i=0;i<6;i++){
        const u=i/6
        bead(ear,cream,s*(.025+.073*u),.064+.21*u,.015+.051*u,.009,.048,.017).rotation.z=s*(.78-.59*u)
      }
    }else if(owl){
      for(let i=0;i<4;i++){
        const y=.048*i
        fluff(ear,[[s*-.189,y-.063,.082],[s*-.026,y,.103],[s*.077,y+.028,.049],[s*(.159+.019*i),y+.109+.01*i,-.041]],
          [.067,.074,.051,.001],i===3?root:fur,i===3?fur:cream,detail?92:0)
      }
    }else if(cat||rabbit){
      const height=rabbit?.648:.382
      const shape=rabbit?[[0,.08,.044],[.4,.114,.086],[.71,.105,.075],[.94,.055,.041],[1,.002,.001]]
        :[[0,.183,.119],[.29,.162,.111],[.75,.068,.056],[1,.002,.001]]
      const shell=latitudes(detail?20:12,detail?26:16,(t,a)=>{
        const [w,d]=profile(shape,t),u=Math.sin(a),f=Math.cos(a)
        const inside=(1-smooth(Math.abs(u),.56,.77))*smooth(f,0,.44)*smooth(t,.04,.29)*(1-smooth(t,.81,.959))
        const col=rgb(root).lerp(rgb(fur),smooth(f,-.09,.63)).lerp(rgb(0xed9197).lerp(rgb(0xb94b76),t),inside)
        const tip=rabbit?(s===1?-.19:.154)*t*t*t:-.061*t
        return [v(s*(.163*t+.03)+w*u,height*t,d*f-.045*inside+tip),col]
      })
      if(detail)comb(mesh(ear,shell,skin),676,390,(d,p)=>{d.set(s*.4,1,.26);return .026},fibres)
      else mesh(ear,shell,skin)
      for(let j=-1;j<=1;j++)fluff(ear,[[s*.03,0,.059],[s*(.069+j*.029),.117,.104],[s*(.107+j*.067),.2-.051*j*j,.092]],
        [.03,.041,.0001],fur,cream,detail?65:0)
    }else{
      const m=kind==='mouse',r=m?.216:.136
      const bowl=latitudes(detail?16:10,detail?24:14,(t,a)=>{
        const u=Math.sin(a),f=Math.cos(a),a0=Math.sin(Math.PI*t),x=u*a0,y=-Math.cos(Math.PI*t)
        const inner=smooth(f*a0,.39,.79)
        const col=rgb(root).lerp(rgb(fur),smooth(f,-.25,.48)).lerp(rgb(m?0xf4a1a4:0xd87572),inner)
        return [v(s*.105+x*r,y*r+.104,.034+f*a0*.106-inner*.065),col]
      })
      mesh(ear,bowl,skin)
    }
  }
}
function headwear(head,kind,trade,detail){
  const [root,fur,coat,tie,,cream]=pelts[kind]
  const band=(y,r,h,c,m=skin)=>piece(head,'post',c,0,y,0,r,h,r*.889,m)
  const stitch=(y,r,count)=>{
    // Two fine rows of running stitch set the scale of the hat band.
    for(let j=-count;j<=count;j++){
      const a=j*1.44/count
      const path=[-.037,0,.037].map((da,k)=>[r*Math.sin(a+da),y+(k===1?.003:0),r*.895*Math.cos(a+da)])
      line(head,path,[.002,.0038,.002],silk,1,skin,3)
    }
  }
  if(kind==='otter'){
    band(.253,.409,.081,0x542735)
    if(detail)stitch(.273,.413,9)
    line(head,[[-.161,.29,.307],[0,.32,.326],[.161,.29,.307]],[.011,.016,.011],gold,1,enamel)
    for(const s of [-1,1]){
      const x=s*.151
      bead(head,0x204861,x,.295,.262,.135,.129,.055,enamel).rotation.x=-.41
      piece(head,'hoop',gold,x,.294,.267,.138,.134,.357,enamel).rotation.x=-.41
      bead(head,0x99d2e9,x-.03,.314,.308,.052,.014,.009).rotation.set(-.41,0,.4)
      if(detail)for(let i=0;i<8;i++){
        const a=i*tau/8
        bead(head,silk,x+.135*Math.cos(a),.294+.123*Math.sin(a),.283-.054*Math.sin(a),.009)
      }
      if(detail){
        line(head,[[x-.099,.319,.291],[x-.067,.351,.283],[x-.019,.375,.276],[x+.026,.372,.272]],
          [.001,.005,.004,.001],0xc2effa,.91,luminous)
        bead(head,gold,s*.309,.297,.222,.036,.037,.061,enamel).rotation.y=s*.51
        bead(head,0x473b40,s*.322,.297,.264,.016,.015,.017)
        for(let j=0;j<3;j++){
          const u=.013*j
          bead(head,silk,x+.018+.023*j,.246+u,.327-u*.32,.004)
        }
      }
    }
  }else if(kind==='cat'){
    const clock=trade==='clockworks'
    band(.391,clock?.284:.368,clock?.212:.163,clock?0x392238:0x192644)
    band(.474,clock?.306:.387,.043,clock?0x512d3b:0x1e2c56)
    band(.354,clock?.292:.37,.053,gold,enamel)
    if(detail)stitch(.453,clock?.289:.371,9)
    piece(head,'orb',night,0,.313,.201,.335,.029,.23).rotation.x=.083
    line(head,[[-.292,.308,.297],[-.188,.295,.394],[0,.291,.43],[.188,.295,.394],[.292,.308,.297]],
      [.002,.008,.008,.008,.002],gold,1,enamel)
    const z=clock?.263:.337
    bead(head,0xa3673f,0,.402,z,.071,.076,.019,enamel)
    jewel(head,0,.408,z+.019,.033,.057,0x90ffff)
    for(const s of [-1,1])for(let j=0;j<3;j++){
      bead(head,gold,s*(.07+.024*j),.36+.013*j,z+.019-.017*j,.043,.009,.008,enamel).rotation.z=s*.33
    }
    if(clock){
      if(detail)for(let i=0;i<10;i++){
        const a=tau*i/10
        piece(head,'cube',gold,.075*Math.sin(a),.402+.075*Math.cos(a),z+.01,.018,.026,.014,enamel).rotation.z=-a
      }
      piece(head,'hoop',gold,.202,.021,.408,.141,.142,.195,enamel).rotation.y=.314
      line(head,[[.337,.055,.361],[.391,-.064,.329],[.465,-.139,.187],[.472,-.056,.012]],
        [.005,.006,.006,.004],gold,1,enamel)
    }
  }else if(kind==='owl'){
    // Fine reading spectacles and a tipped racing feather.
    for(const s of [-1,1]){
      piece(head,'hoop',gold,s*.201,.024,.401,.167,.178,.182,enamel).rotation.y=s*.324
      if(detail)for(let j=0;j<6;j++){
        const a=-.93+j*.291
        bead(head,silk,s*(.201+.16*Math.cos(a)),.024+.183*Math.sin(a),.409-.052*Math.cos(a),.0075)
      }
      if(detail){
        const arm=[[s*.358,.04,.349],[s*.414,.027,.292],[s*.465,.032,.171],[s*.473,.014,.067],[s*.467,-.013,.019]]
        line(head,arm,[.011,.009,.008,.007,.005],gold,1,enamel)
        jewel(head,s*.36,.051,.354,.014,.022,0xffddab)
        line(head,[[s*.096,.161,.449],[s*.166,.201,.423],[s*.247,.192,.393]],
          [.001,.003,.001],0xffffdb,1,luminous)
      }
    }
    line(head,[[-.043,.021,.456],[0,.043,.468],[.043,.021,.456]],[.009,.01,.009],gold,1,enamel)
    band(.363,.296,.083,coat)
    band(.344,.306,.024,gold,enamel)
    piece(head,'orb',coat,-.047,.421,-.048,.334,.113,.287).rotation.z=.169
    if(detail){
      stitch(.377,.301,9)
      for(let i=-3;i<=3;i++){
        const a=i*.246,px=-.021+.311*Math.sin(a),py=.428+.049*Math.sin(a),pz=-.041+.286*Math.cos(a)
        const w=i===0?.019:.011
        piece(head,'gem',gold,px,py,pz,w,w*1.67,w*.5,enamel)
        bead(head,silk,px+.019,py+.018,pz-.003,.0038)
      }
    }
    line(head,[[-.205,.417,.151],[-.233,.523,.143],[-.311,.615,.092],[-.418,.652,.029]],
      [.018,.057,.034,.001],t=>rgb(tie).lerp(rgb(cream),t),.37)
    if(detail){
      line(head,[[-.203,.393,.192],[-.227,.508,.174],[-.31,.613,.114],[-.418,.652,.03]],
        [.005,.005,.003,.001],ivory)
      for(let i=0;i<10;i++){
        const u=i/10
        const x=-.219-.139*u*u,y=.465+.233*u-.056*u*u,z=.182-.055*u-.035*u*u
        for(const s of [-1,1]){
          const w=.051*Math.sin(u*Math.PI+.15)
          line(head,[[x,y,z],[x+s*w*.68-.009,y+s*w*.51+.02,z-.009],[x+s*w-.024,y+s*w+.041,z-.016]],
            [.006,.008,.001],i%2?cream:tie,.48,skin,5)
        }
      }
    }
    jewel(head,-.201,.368,.214,.045,.061,0xc3faff)
  }else if(kind==='rabbit'){
    const hat=part(head,'toque',-.084,.324,.054)
    hat.rotation.z=.181
    piece(hat,'post',ivory,0,.067,0,.229,.137,.201)
    piece(hat,'post',tie,0,.044,0,.232,.023,.204)
    for(let i=0;i<7;i++){
      const a=i*tau/7
      const x=.151*Math.cos(a),z=.112*Math.sin(a)
      const puff=latitudes(detail?12:7,detail?16:9,(t,u)=>{
        const f=Math.sin(t*Math.PI),r=.129*f*(1+.032*Math.cos(6*u))
        const color=rgb(i%2?ivory:0xfff0df).multiplyScalar(.65+.31*t+.047*Math.cos(6*u+t))
        return [v(x+r*Math.sin(u),.18-.139*Math.cos(t*Math.PI),z+r*1.045*Math.cos(u)),color]
      })
      mesh(hat,puff,skin)
    }
    bead(hat,ivory,0,.225,0,.161,.137,.153)
    for(let j=0;j<4;j++)bead(hat,gold,.015+.036*j,.037+.021*j,.212-.015*j,.011,.027,.009,enamel).rotation.z=.45-.52*j
    if(detail){
      for(let i=0;i<13;i++){
        const a=i*.174-1.044
        bead(hat,silk,.234*Math.sin(a),.043,.206*Math.cos(a),.005,.004,.004)
      }
      for(const s of [-1,1]){
        line(hat,[[0,.023,.214],[s*.064,.067,.211],[s*.121,.122,.18]],
          [.004,.004,.001],gold)
        for(let i=0;i<3;i++)bead(hat,gold,s*(.044+i*.031),.059+.025*i,.217-.009*i,
          .008,.021,.006,enamel).rotation.z=s*(i%2?-.208:1.55)
      }
      // A little flour dust left on the cheek after kneading.
      for(let i=0;i<8;i++){
        const x=-.338-.026*Math.sin(i*1.56),y=-.087+.022*Math.cos(i*2.4)
        const z=.381*Math.sqrt(1-(x/.48)**2)
        bead(head,ivory,x,y,z+.009,.006+.003*Math.cos(i),.006,.007)
      }
    }
  }else{
    // Soft layered forelocks with a sprig of gold leaves at the temple.
    const wave=random(53)
    for(let i=-1;i<4;i++){
      const x=i*.047,y=.04*wave(),curl=.019*i
      const path=[[x-.192,.273,.085],[x-.096,.35+y,.16],[x+.047,.306+y,.23-curl*.21],
        [x+.107,.379+y,.19],[x+.064+curl,.453+y,.082]]
      fluff(head,path,[.033,.078,.068,.041,.001],root,cream,detail?204:0)
      if(detail)for(let j=0;j<5;j++){
        const f=.051*wave()
        const g=path.map(([x,y,z],k)=>[x+.018*wave(),y+f*(.57+wave()),z+.076*Math.sin(k*.794)])
        line(head,g,[.0002,.0016,.002,.0014,.0001],j===3?cream:fur,.75,skin,18)
      }
    }
    for(let i=0;i<6;i++){
      const a=tau*i/6
      bead(head,i%2?tie:cream,-.284+.06*Math.cos(a),.257+.056*Math.sin(a),.235,.028,.05,.024).rotation.z=a-Math.PI/2
    }
    bead(head,gold,-.284,.257,.256,.04,.038,.024,enamel)
    if(detail&&kind==='moth'){
      // A crescent of tiny opaline scales above the eyes.
      jewel(head,0,.167,.362,.019,.036,0xbaefff)
      for(const s of [-1,1])for(let i=0;i<4;i++){
        const x=.026+.023*i,y=.184+.015*i,z=.36-.015*i
        bead(head,i%2?gold:cream,s*x,y,z,.008,.009,.007)
      }
    }else if(detail){
      for(const s of [-1,1]){
        line(head,[[-.274,.212,.254],[-.333,.171,.217],[-.387,.155,.211],[-.4,.162,.201]],
          [.004,.005,.003,.002],gold)
        bead(head,s>0?0x4ba990:0x85cd9b,-.356+.021*s,.189+.016*s,.214,.018,.057,.011).rotation.z=s*.553
      }
      jewel(head,-.404,.148,.2,.016,.023,0xffddc7)
    }
  }
}

const irisScale=new T.SphereGeometry(1,18,4).rotateX(Math.PI/2)
function wingPair(body,detail){
  for(const s of [-1,1]){
    const wing=part(body,'wing'+s,s*.194,.665,-.204)
    for(let j=0;j<2;j++){
      const lobe=part(wing,'lobe'+s+j)
      lobe.rotation.z=j?-s*.686:s*.632
      const width=j?.674:.881,height=j?.221:.293
      // Folded gradients and lighter radial scales around the eye spots.
      const shape=latitudes(detail?21:12,detail?24:16,(t,a)=>{
        const u=Math.sin(a),f=Math.cos(a),r=Math.sin(t*Math.PI)**.69
        const y=u*height*r*(.72+.62*t)
        const edge=smooth(Math.abs(u),.69,.983)*.67+.21*Math.cos(t*44+u)
        const col=rgb(j?0x6a46b5:0xa454ba).lerp(rgb(j?0x5bbada:0xe096cf),t)
          .lerp(rgb(0xffd5be),smooth(t,.81,1)).lerp(rgb(0x382956),edge)
        return [v(s*width*t,y,f*r*.044),col]
      })
      // The profile runs along x, so orient its parametric rings consistently.
      shape.scale(1,-s,1)
      shape.computeVertexNormals()
      mesh(lobe,shape,skin)
      for(const sign of [-1,1]){
        const dot=(x,y,z,w,h,d,col,m)=>piece(lobe,detail&&w>.032?irisScale:'leaf',col,s*width*x,y,sign*z,w,h,d,m)
        dot(.716,0,.042,.113,.126,.009,0x37245c)
        dot(.716,0,.052,.078,.093,.007,0xfcb684,enamel)
        dot(.716,0,.059,.067,.081,.006,0x6d348a)
        dot(.716,0,.064,.038,.048,.005,j?0x9ae4ef:0xffd2fd,luminous)
        for(let k=-2;k<=2;k++){
          const shift=k*.323
          dot(.568-.031*k*k,height*shift,.044,.022,.017,.005,0xfcd7c3,luminous)
          if(detail){
            const path=[[.043,0,.018],[.193,.24*shift,.035],[.348,.663*shift,.047],[.485,.98*shift,.044]]
            line(lobe,path.map(([x,y,z])=>[s*x*width,height*y,z*sign]),[.004,.006,.005,.001],0xfec99b,.8)
          }
        }
        if(detail)for(let k=-3;k<=3;k++){
          const a=.737*k
          const x=.716+.134*Math.cos(a)
          dot(x,.146*Math.sin(a),.049,.006,.009,.005,0xffd399)
          if(k===0){
            dot(.716,0,.071,.016,.028,.006,ivory,luminous)
            dot(.716,0,.071,.028,.011,.006,ivory,luminous)
          }
        }
      }
    }
  }
}

// The jacket wraps a pear-shaped body, with a fold under the high collar
// and extra fullness where the little tail emerges.
const pattern=[
  [.148,.188,.151],[.187,.34,.29],[.266,.374,.311],[.4,.341,.298],
  [.55,.348,.296],[.644,.331,.277],[.736,.312,.246],[.821,.286,.215],[.888,.196,.171]
]
function dress(body,kind,trade,detail){
  const [,,dye,ribbon]=pelts[kind]
  brocade()
  const apron=kind==='rabbit'||kind==='mouse'||trade==='inn'
  function fit(y,a,lift=0){
    const [width,depth]=profile(pattern,y)
    const edge=smooth(.42-y,.01,.26)
    const fold=.012*edge*Math.sin(a*12+5*y)
    return [(width+lift+fold)*Math.sin(a),y,(depth+lift+fold)*Math.cos(a)]
  }
  const jacket=latitudes(detail?24:16,detail?48:24,(t,a)=>{
    const y=.148+.74*t
    const col=rgb(dye).multiplyScalar(.57+.51*Math.sin(t*Math.PI)+.063*Math.cos(a*18+3*t))
    return [v(...fit(y,a)),col]
  })
  mesh(body,jacket,cloth)
  const bib=latitudes(detail?18:10,detail?24:16,(t,a)=>{
    const y=(apron?.201:.264)+(apron?.622:.559)*t
    const r=Math.sin(t*Math.PI)
    const wide=apron?.273:.21
    const x=wide*Math.sin(a)*Math.min(1,r**.37*1.3)
    const [width,depth]=profile(pattern,y)
    const z=(depth+.014)*Math.sqrt(Math.max(0,1-(x/width)**2))
    const color=rgb(apron?ivory:silk).lerp(rgb(0x9e5966),.088*(1-Math.cos(14*Math.sin(a)+t)))
    return [v(x,y,z+.022*Math.cos(a)),color]
  })
  mesh(body,bib,skin)
  const low=apron?.214:.256
  // Hand-sewn hem that follows the scalloped silhouette on the back.
  for(const y of [low,low+.041]){
    const seam=[]
    for(let i=0;i<=30;i++)seam.push(fit(y+.011*Math.cos(i*tau*6/30),i*tau/30,.006))
    line(body,seam,seam.map(()=>.006),gold,.93,enamel,40)
  }
  for(const s of [-1,1]){
    const lapel=[[s*.093,.493,.299],[s*.169,.631,.276],[s*.227,.742,.191],[s*.151,.84,.104]]
    line(body,lapel,[.003,.064,.071,.026],t=>rgb(dye).lerp(rgb(0xffced2),.085*t),.569,cloth,16)
    line(body,[[s*.093,.493,.299],[s*.126,.634,.308],[s*.165,.749,.242],[s*.138,.818,.163]],
      [.002,.007,.007,.004],gold,.89,enamel)
    if(detail){
      for(let i=0;i<4;i++){
        const a=s*(1.13+.491*i),y=.324+.031*Math.sin(i*2)
        const flower=fit(y,a,.011)
        const point=(dx,dy)=>fit(y+dy,a+dx,.011)
        for(const f of [-1,1]){
          line(body,[flower,point(.06*f,.031),point(.011*f,.055),point(0,.068)],
            [.003,.009,.006,.001],0xc58766)
          line(body,[point(0,.014),point(.09*f,.047),point(.148*f,.031),point(.14*f,.008)],
            [.001,.004,.003,.001],0xe6b56d)
        }
      }
      for(let i=0;i<3;i++){
        const a=.54+i*.214
        const y=.555+.053*i
        bead(body,gold,...fit(y,s*a,.014),.015,.014,.011,enamel)
      }
      line(body,[[s*.111,.522,.317],[s*.201,.626,.291],[s*.266,.743,.217],[s*.17,.835,.16]],
        [.002,.006,.006,.002],0xe1a658,.93,enamel)
      for(let i=0;i<5;i++){
        const f=i/4
        bead(body,0xffdb9b,s*(.143+f*.079),.582+.113*f,.316-.054*f,.006)
      }
      // Tiny overlapping loops along the shirt placket.
      for(let i=0;i<3;i++){
        const y=.356+i*.092
        line(body,[[s*.015,y,.339],[s*.061,y+.021,.334],[s*.081,y+.011,.334],[s*.054,y-.008,.337],[s*.015,y,.339]],
          [.002,.004,.004,.004,.002],0xbc8153,.8,skin,12)
      }
    }
    // Silk bow, split ribbon and centre brooch.
    bead(body,ribbon,s*.073,.736,.323,.093,.063,.039).rotation.z=s*.293
    line(body,[[s*.023,.727,.312],[s*.041,.668,.327],[s*.081,.609,.336]],
      [.012,.027,.018],ribbon,.51)
    if(detail)line(body,[[s*.036,.729,.353],[s*.081,.743,.363],[s*.137,.751,.35]],
      [.003,.007,.001],0xffc4a5)
  }
  for(let j=0;j<3;j++){
    const y=.353+.098*j
    bead(body,0x774754,0,y,.331,.023,.023,.014,enamel)
    bead(body,gold,0,y,.338,.018,.018,.012,enamel)
    if(detail)bead(body,ivory,-.006,y+.007,.349,.004)
  }
  jewel(body,0,.738,.359,.034,.041,0xffd67a)
  if(kind==='cat'||kind==='owl'){
    // Fob chain, watch face and a single hand pointing to midnight.
    line(body,[[.014,.453,.337],[.079,.404,.349],[.158,.383,.331],[.211,.444,.283]],
      [.005,.005,.005,.004],gold,1,enamel)
    bead(body,gold,.214,.422,.261,.068,.071,.016,enamel).rotation.y=.467
    bead(body,ivory,.223,.422,.274,.055,.053,.009).rotation.y=.467
    line(body,[[.228,.462,.282],[.228,.422,.282],[.248,.417,.274]],[.003,.005,.003],night)
  }
}
function accessories(arm,kind,s){
  if(kind==='otter'&&s===1){
    const pole=part(arm,'lantern',0,-.316,.133)
    piece(pole,'pole',gold,0,.294,.004,.017,1.375,.017,enamel)
    piece(pole,'post',0xffb566,0,.901,0,.122,.328,.122,luminous)
    for(let i=0;i<5;i++){
      const a=i*tau/5
      piece(pole,'pole',gold,.122*Math.cos(a),.905,.122*Math.sin(a),.01,.321,.01,enamel)
    }
    for(const h of [.748,1.063])piece(pole,'post',gold,0,h,0,.153,.039,.153,enamel)
    piece(pole,'spike',gold,0,1.166,0,.185,.188,.185,enamel)
    bead(pole,gold,0,1.256,0,.035,.041,.035,enamel)
    halo(pole,0,.9,0,1.19,0xff9244,.69)
  }
  if(kind==='mouse'&&s===1){
    // Porcelain, a bent gold handle and a meniscus of tea.
    const cup=part(arm,'tea',0,-.282,.218)
    bead(cup,silk,0,0,0,.146,.017,.13)
    piece(cup,'post',ivory,0,.051,0,.085,.096,.086)
    piece(cup,'post',gold,0,.1,0,.088,.014,.089,enamel)
    piece(cup,'post',0x793932,0,.108,0,.079,.007,.08)
    piece(cup,'hoop',gold,.079,.056,0,.059,.042,.111,enamel)
  }
}
function limbs(body,kind,detail){
  const [root,fur,dye,,,cream]=pelts[kind]
  for(const s of [-1,1]){
    const arm=part(body,'arm'+s,s*.312,.668,.019)
    const foot=part(body,'shoe'+s,s*.18,.095,.074)
    piece(arm,detail?'orb':'bud',dye,0,-.111,.016,.126,.193,.121,cloth).rotation.x=-.13
    piece(arm,'post',dye,0,-.227,.057,.123,.102,.117,cloth).rotation.x=-.341
    for(const y of [-.202,-.272]){
      piece(arm,'post',gold,0,y,.059-(y+.22)*.34,.126,.017,.121,enamel).rotation.x=-.341
    }
    if(detail){
      jewel(arm,0,-.202,.177,.021,.024,0xffce91)
      for(let i=-2;i<=2;i++){
        const a=i*.317
        bead(arm,silk,.125*Math.sin(a),-.205,.06+.119*Math.cos(a),.006,.007,.006)
      }
    }
    if(kind==='owl'){
      for(let j=-1;j<=1;j++){
        const points=[[0,-.241,.068],[j*.038,-.32,.112],[j*.073,-.434+.043*j*j,.113]]
        fluff(arm,points,[.04,.058,.003],root,cream,detail?55:0)
      }
    }else{
      bead(arm,fur,0,-.311,.101,.095,.096,.091)
      for(let j=-1;j<=1;j++)bead(arm,cream,j*.043,-.351+.009*j*j,.157-.014*j*j,.039,.049,.048)
      bead(arm,fur,-s*.083,-.291,.15,.043,.064,.047)
    }
    bead(foot,night,0,.013,-.014,.126,.117,.15)
    bead(foot,kind==='owl'?gold:root,0,.004,.047,.134,.094,.17)
    for(let j=-1;j<=1;j++)bead(foot,kind==='owl'?silk:fur,.062*j,-.013,.143-.029*j*j,.063,.068,.078)
    accessories(arm,kind,s)
  }
}
function tail(body,kind,detail){
  const [root,fur,,,,cream]=pelts[kind]
  if(kind==='moth')return wingPair(body,detail)
  const g=part(body,'tail',0,.344,-.208)
  if(kind==='rabbit'){
    const shape=latitudes(12,16,(t,a)=>{
      const r=.157*Math.sin(Math.PI*t)
      return [v(r*Math.sin(a),-.156*Math.cos(Math.PI*t),-.154+r*Math.cos(a)),rgb(cream).lerp(rgb(ivory),t)]
    })
    const tuft=mesh(g,shape,skin)
    if(detail)comb(tuft,958,331,(d,p)=>{d.set(p.x,-1,-.24);return .059},fibres)
  }else if(kind==='mouse'){
    line(g,[[0,0,0],[.062,-.169,-.24],[.202,-.226,-.488],[.407,-.181,-.624],
      [.558,.021,-.74],[.518,.167,-.781],[.42,.15,-.759]],[.042,.032,.024,.022,.019,.015,.004],0xd87e90,1,skin,27)
  }else if(kind==='owl'){
    for(let i=-2;i<=2;i++)fluff(g,[[0,.061,0],[i*.087,-.043,-.17],[i*.111,-.071,-.293],[i*.097,-.027,-.43+.043*i*i]],
      [.068,.08,.043,.001],root,fur,detail?81:0)
  }else if(kind==='cat'){
    const path=[[0,0,0],[.143,-.139,-.211],[.348,-.107,-.386],[.483,.109,-.518],
      [.471,.365,-.533],[.36,.488,-.433],[.256,.38,-.401]]
    const strand=line(g,path,[.066,.079,.087,.082,.077,.064,.009],t=>rgb(root).lerp(rgb(fur),(.5+.5*Math.cos(t*29))*.87)
      .lerp(rgb(cream),smooth(t,.79,.88)),1,skin,32)
    if(detail)comb(strand,988,178,(d,p,t)=>{d.set(1-2*t,.78,-.16);return .033},fibres)
  }else{
    fluff(g,[[0,0,0],[0,-.085,-.261],[.072,-.144,-.498],[.091,-.177,-.682]],
      [.113,.145,.089,.009],fur,root,detail?759:0)
  }
}

// A clone keeps its own joints but shares the groom, eyes and tailoring
// buffers with other residents of the same profession. Only the dye changes.
const wardrobe=new Map()
function model(kind,trade,detail){
  const key=[kind,trade==='clockworks'||trade==='inn'?trade:'',detail].join(':')
  if(!wardrobe.has(key)){
    const root=new T.Group(),body=part(root,'body'),head=part(body,'head',0,1.116,.024)
    dress(body,kind,trade,detail)
    limbs(body,kind,detail)
    tail(body,kind,detail)
    face(head,kind,detail)
    ears(head,kind,detail)
    headwear(head,kind,trade,detail)
    batchRig(root)
    root.traverse(m=>{
      if(!m.isMesh)return
      m.castShadow=detail&&!m.userData.fibres&&!m.material.isMeshBasicMaterial
      m.receiveShadow=detail&&m.material===cloth
    })
    wardrobe.set(key,root)
  }
  return wardrobe.get(key).clone()
}
const dyes=new WeakMap()
function tailorDye(root,variant){
  if(!variant)return
  root.traverse(m=>{
    if(m.material!==cloth)return
    const base=m.geometry
    if(!dyes.has(base))dyes.set(base,new Map())
    const options=dyes.get(base)
    if(!options.has(variant)){
      const tint=base.clone(),c=tint.attributes.color,color=rgb(0xffffff)
      for(let i=0;i<c.count;i++){
        color.fromBufferAttribute(c,i).offsetHSL(variant===1?.121:-.17,.013,.015)
        c.setXYZ(i,color.r,color.g,color.b)
      }
      options.set(variant,tint)
    }
    m.geometry=options.get(variant)
  })
}
function tailor(root,variant,kind){
  if(!variant)return
  tailorDye(root,variant)
  const left=root.getObjectByName('ear-1'),right=root.getObjectByName('ear1')
  if(variant===1){
    left.scale.set(.92,1.043,.94);right.scale.set(.94,.88,.93)
  }else{
    left.scale.set(1.03,.89,1);right.scale.set(1,1.059,1)
  }
  const pin=part(root.getObjectByName('head'),'pin',-.342,.139,.249)
  pin.rotation.y=-.52
  if(variant===1){
    for(let i=0;i<6;i++){
      const a=i*tau/6
      bead(pin,i%2?0xffb3ab:0xfa8aa6,.041*Math.cos(a),.041*Math.sin(a),0,.017,.039,.016).rotation.z=a-Math.PI/2
    }
    bead(pin,gold,0,0,.013,.021)
  }else{
    for(let i=0;i<3;i++){
      const a=i*.55
      bead(pin,gold,-.012-.023*i,.042*Math.cos(a),0,.012,.043,.009).rotation.z=a+.087
    }
    jewel(pin,0,0,.013,.026,.044,pelts[kind][4])
  }
  batchRig(pin)
}

// Past the dialogue distance only the silhouette, gait, lantern and wing
// beats remain visible. Keep those in a small shared rig with no hair passes.
const distantModels=new Map()
function distanceRig(kind){
  if(!distantModels.has(kind)){
    const g=new T.Group(),[root,fur,dye,ribbon,,cream]=pelts[kind]
    const cat=kind==='cat',owl=kind==='owl',moth=kind==='moth',otter=kind==='otter'
    const shape=latitudes(10,15,(t,a)=>{
      const y=-.341+.742*t,[width,rear,fore]=profile(skull,y),f=Math.cos(a)
      return [v(width*Math.sin(a),1.116+y,.024+f*(f>0?fore:rear)),
        rgb(root).lerp(rgb(fur),smooth(f,-.72,1)).lerp(rgb(cream),f>.14&&y<-.052?.89:0)]
    })
    mesh(g,shape,skin)
    bead(g,dye,0,.533,0,.373,.438,.31,cloth)
    bead(g,silk,0,.523,.249,.201,.292,.089)
    bead(g,ribbon,0,.719,.32,.155,.058,.048)
    bead(g,owl?gold:night,0,1.063,.455,.057,.052,.057)
    for(const s of [-1,1]){
      bead(g,root,s*.184,.096,.091,.144,.104,.189)
      bead(g,dye,s*.355,.577,.084,.118,.206,.127,cloth).rotation.z=s*.297
      bead(g,fur,s*.401,.366,.18,.091,.098,.116)
      if(owl)bead(g,cream,s*.188,1.143,.351,.213,.24,.075)
      bead(g,night,s*.188,1.141,.41,owl?.114:.091,owl?.132:.109,.041)
      bead(g,ivory,s*.188-.027,1.168,.444,.021)
      if(moth){
        const wing=part(g,'wing'+s,s*.194,.665,-.204)
        for(let j=0;j<2;j++){
          bead(wing,j?0x7f60c7:0xd67bd1,s*.317,j?-.241:.265,0,j?.342:.448,j?.209:.268,.04).rotation.z=j?-s*.686:s*.632
          bead(wing,j?0xa3e9ff:0xffcdee,s*(j?.375:.519),j?-.319:.366,.042,.071,.095,.013)
        }
        piece(g,'pole',night,s*.23,1.559,0,.022,.346,.02).rotation.z=-s*.51
        bead(g,silk,s*.32,1.713,.065,.048)
      }else if(cat||owl){
        piece(g,'spike',fur,s*.375,1.487,-.045,.161,.443,.119).rotation.z=-s*.504
      }else{
        bead(g,root,s*.382,1.39,0,.136,.14,.087)
        bead(g,0x7fa6b4,s*.151,1.419,.285,.12,.121,.038)
      }
    }
    if(otter){
      bead(g,root,0,.241,-.443,.151,.132,.381)
      piece(g,'pole',gold,.476,.837,.216,.019,1.366,.019)
      piece(g,'pole',0xffb566,.476,1.298,.216,.119,.317,.119,luminous)
      piece(g,'spike',gold,.476,1.554,.216,.197,.19,.188)
      halo(g,.476,1.3,.216,1.19,0xff9244,.69)
    }
    if(cat||owl){
      piece(g,'post',dye,0,1.496,0,.35,.164,.321,cloth)
      piece(g,'post',gold,0,1.472,0,.354,.043,.328)
      if(cat)bead(g,night,0,1.428,.216,.335,.037,.23)
    }
    if(cat)line(g,[[0,.351,-.207],[.331,.21,-.442],[.456,.489,-.64],[.382,.78,-.724],[.259,.718,-.63]],
      [.065,.073,.079,.079,.039],fur)
    batchRig(g)
    distantModels.set(kind,g)
  }
  return distantModels.get(kind).clone()
}
export function resident(parent,kind,x,y,z,size=1,{trade='',variant=0,detail=true}={}){
  const moth=kind==='moth',owl=kind==='owl',otter=kind==='otter'
  const root=model(kind,trade,detail)
  tailor(root,variant,kind)
  root.position.set(x,y,z);root.scale.setScalar(size);parent.add(root)
  if(!owl||trade)shadow(root,0,.022,0,1.44,1.13,.57)
  const part=name=>root.getObjectByName(name)
  const body=part('body'),head=part('head'),mouth=part('smile'),tail=part('tail'),prop=part('lantern')||part('tea')
  const sides=[-1,1].map(s=>({
    s,eye:part('eye'+s),brow:part('brow'+s),arm:part('arm'+s),shoe:part('shoe'+s),ear:part('ear'+s),wing:part('wing'+s)
  }))
  // A texture transform lets the eyelids close over a fixed iris. Share the
  // painted source but keep each pair's gaze independent of its neighbours.
  const glass=part('cornea1').material.clone()
  const gaze=glass.map=glass.map.clone()
  for(const {s} of sides)part('cornea'+s).material=glass
  const far=!trade&&kind!=='rabbit'&&kind!=='mouse'?distanceRig(kind):null
  if(far){
    tailorDye(far,variant)
    root.add(far)
    far.visible=false
    if(moth)for(const side of sides)side.fold=far.getObjectByName('wing'+side.s)
  }
  const phase=x*.317+z+variant*2.755
  const hairs=[]
  root.traverse(m=>{if(m.userData.fibres)hairs.push(m)})
  let last=null,talk=0,attention=0,walk=0,hover=1,carry=0
  let lookX=0,lookY=0,voice=0
  return (t,p,angle=0,talking=false,pace=0,gift=null)=>{
    const dt=last===null?0:Math.min(.099,Math.max(0,t-last))
    if(p)root.rotation.y+=angleDiff(root.rotation.y,angle)*(last===null||talking&&p.portrait&&!voice?1:1-Math.exp(-dt*8.6))
    last=t
    voice=talking?voice+dt:0
    const at=owl&&!trade&&!p?.room&&p?.quest?p.quest.inn:root.position
    const d2=p?.p?at.distanceToSquared(p.p):0
    const time=t+phase,breath=Math.sin(time*3.4)
    if(far){
      far.visible=!talking&&!p?.room&&d2>(far.visible?300:365)
      body.visible=!far.visible
      if(far.visible){
        far.position.y=.013*breath+(moth?.34+.11*Math.sin(time*2.53):.04*Math.abs(pace))
        far.rotation.z=.055*pace
        if(moth)for(const side of sides)side.fold.rotation.y=side.s*(.55+.391*Math.sin(time*8.07))
        return root
      }
    }
    for(const layer of hairs)layer.visible=d2<190
    const pause=voice%2.77
    const phrase=smooth(pause,0,.248)*(1-smooth(pause,2.08,2.41))*(1-smooth(voice,4.18,5.15))
    talk=damp(talk,talking?phrase:0,13,dt)
    attention=damp(attention,talking||p?.p&&d2<17?1:0,5,dt)
    walk=damp(walk,pace,16,dt)
    hover=damp(hover,p?.portrait?.32:1,6,dt)
    const syllable=.51+.31*Math.sin(time*17.7)+.179*Math.sin(time*27.31)
    const lift=moth?.34+.11*hover*Math.sin(time*2.53):0
    carry=damp(carry,gift?1:0,14,dt)
    // A completed order travels with both paws. Ease the parcel into a
    // cradled pose and put the keeper's usual accessory away.
    if(gift){
      if(gift.parent!==body)body.add(gift)
      gift.position.set(0,.524+.021*breath-.091*(1-carry),.534)
      gift.rotation.z=.042*Math.sin(time*2.41)
      gift.scale.setScalar(.25+.75*carry)
    }
    body.position.y=lift+.013*breath+.012*talk*Math.sin(time*6.57)
    body.rotation.y=.037*Math.sin(time*1.9)-.092*walk
    body.rotation.z=.038*walk+.025*talk*Math.sin(time*4.16)
    head.rotation.set(.057*Math.cos(time*1.86)-.093*attention+.093*talk*Math.sin(time*6.33),
      .185*Math.sin(time)*(1-.79*attention)+.082*talk*Math.sin(time*4.19),
      .066*Math.cos(time*1.52)+.071*attention*Math.sin(time*1.9))
    // A short paired blink, an ear flick and a slower emphasis with the
    // brows keep the character present through pauses in the dialogue.
    const pulse=(time%8.1+8.1)%8.1
    const eyelid=a=>smooth(a,0,.058)*(1-smooth(a,.076,.183))
    const blink=1-.989*Math.max(eyelid(pulse-.193),eyelid(pulse-3.971),eyelid(pulse-4.243))
    const aperture=blink*(1-.033*talk*Math.sin(time*6.21)-.022*attention)
    const glance=pulse>2.27&&pulse<3.52?1:pulse>5.92&&pulse<6.81?-1:0
    lookX=damp(lookX,.039*glance*(1-.52*attention)+head.rotation.y*.32,21,dt)
    lookY=damp(lookY,.018*glance-.035*attention,15,dt)
    gaze.repeat.set(1,aperture)
    gaze.offset.set(lookX,.5*(1-aperture)+lookY)
    mouth.scale.y=owl?1:.075+.93*talk*syllable
    mouth.position.y=-.153-(owl?.036:.006)*talk*syllable
    for(const {s,eye,brow,arm,shoe,ear,wing} of sides){
      eye.scale.y=aperture
      if(brow){
        brow.position.y=.006*breath+.011*attention+.014*talk*Math.sin(time*6.4+s)-.008*(1-blink)
        brow.rotation.z=s*(.014+.031*talk*Math.sin(time*4.18))+.034*glance
      }
      const twitch=Math.max(0,Math.cos(time*2.17+s*1.26))**33
      ear.rotation.z=-s*(.033*breath+.181*twitch+.062*attention)
      ear.rotation.x=.071*Math.cos(time*2.5+s)+.19*talk*twitch
      const free=s<0||!(otter||kind==='mouse')
      const gesture=s<0?1:.19
      const beckon=(.41+.15*Math.sin(time*4.82))*talk+.078*attention
      arm.rotation.z=s*(.245+.03*breath+(free?beckon*gesture:.069))
      arm.rotation.x=free?-.232+.454*s*walk-.033*breath-gesture*(.78*beckon+.156*talk*Math.sin(time*6.1)):-.173
      arm.rotation.z=T.MathUtils.lerp(arm.rotation.z,s*.057,carry)
      arm.rotation.x=T.MathUtils.lerp(arm.rotation.x,-.762-.059*breath,carry)
      arm.position.z=.019+.098*carry
      shoe.position.z=.072+(moth?-.089:.102*s*walk)
      shoe.position.y=.095+.076*Math.max(0,s*walk)
      shoe.rotation.x=moth?.61+.154*Math.sin(time*2+s):.27*s*walk
      if(wing)wing.rotation.y=s*(.55+.391*Math.sin(time*8.07))
    }
    if(tail)tail.rotation.set(.065*breath,.261*Math.sin(time*2.21)+.33*walk,.095*Math.cos(time*1.77))
    if(prop){
      prop.visible=!gift
      prop.quaternion.copy(sides[1].arm.quaternion).invert()
    }
    return root
  }
}
function carillon({scene,put,glow}){
  const {x,y,z}=chimes,hang=[]
  for(const s of [-1,1]){
    put('post',0x774354,x+s*2.29,y+1.95,z,.144,3.9,.148)
    for(const h of [.22,3.74,3.94])put('post',gold,x+s*2.29,y+h,z,.208,.149,.212)
    glow('orb',silk,x+s*2.29,y+4.24,z,.235)
  }
  put('cube',0x733b43,x,y+3.77,z,4.75,.253,.286)
  for(let i=0;i<3;i++){
    const g=joint(scene,x+(i-1)*1.34,y+3.72,z)
    mesh(g,'post',gold,0,-.43,0,.046,.86,.046)
    mesh(g,'orb',gold,0,-.92,0,.336,.281,.336)
    taper(g,0xb87337,0,-1.21,0,.338,.482,.604)
    taper(g,gold,0,-1.526,0,.497,.547,.118)
    mesh(g,'orb',night,0,-1.63,0,.133)
    const light=halo(g,0,-1.261,.341,2.55,[0x80eeff,0xffac5d,0xef91ff][i],.41)
    hang.push({g,light})
  }
  return (t,camera,s)=>{
    hang.forEach(({g,light},i)=>{
      const playing=s.quest.stage==='music'&&s.quest.beat===i
      g.rotation.z=(playing?.322:.04)*Math.sin(6.8*t+i)
      light.material.opacity=playing?1:.154
    })
  }
}
export function citizens(context){
  const {scene,updates}=context
  updates.push(carillon(context))
  for(const [point,kind] of [[pip,'otter'],[conductor,'cat'],[nursery,'moth']]){
    const update=resident(scene,kind,...point.toArray(),1.11)
    updates.push((t,camera,s)=>{
      const delta=s.p.clone().sub(point)
      const talking=kind==='cat'?s.quest.trip?.phase==='approach':kind==='otter'&&s.quest.stage==='intro'
      update(t,s,Math.atan2(delta.x,delta.z),talking&&delta.lengthSq()<14)
    })
  }
  // Port residents stroll between shop fronts, independent of the quest.
  const walks=[[-18,-52,4,'cat'],[-16,-53,3.15,'otter'],[19,-61,2.9,'moth'],[12,-31,1.83,'cat'],[6,3,2.64,'moth'],[-5,-13,3,'moth']]
  walks.forEach(([x,z,a,kind],i)=>{
    const animate=resident(scene,kind,x,0,z,.83,{detail:false,variant:1+i%2})
    let phase=x,last=0,gait=0
    updates.push((t,camera,s)=>{
      const local=s.visits?.locals?.[i]
      const speaking=local&&s.visits.speaking===local
      const dt=Math.min(.1,t-last)
      last=t
      if(!speaking){
        phase+=dt*.56
        gait+=dt*.56*5.14*Math.hypot(a*Math.cos(phase),Math.sin(phase))
      }
      const xx=x+a*Math.sin(phase),zz=z+Math.cos(phase)
      const facing=speaking?Math.atan2(s.p.x-xx,s.p.z-zz):Math.atan2(a*Math.cos(phase),-Math.sin(phase))
      const root=animate(t,s,facing,!!speaking,speaking?0:Math.sin(gait))
      root.position.set(xx,elevation(xx,zz),zz)
      local?.p.copy(root.position)
    })
  })
  // Alternate arrivals change the district that hosts the festival.
  const rnd=random(143)
  berths.forEach(({p},id)=>{
    const festival=joint(scene,...p.toArray()),drift=[]
    for(let j=0;j<32;j++){
      const a=j*2.4,d=2.55+3.58*rnd()
      const b=joint(festival,Math.cos(a)*d,.4+3*rnd(),Math.sin(a)*d)
      if(id===0){
        mesh(b,'post',lit(0xff994d),0,0,0,.141,.351,.141)
        for(const h of [-.173,.174])mesh(b,'post',gold,0,h,0,.145,.039,.145)
        halo(b,0,0,0,1.4,0xff8233,.69)
      }else{
        for(const s of [-1,1])mesh(b,'leaf',lit(j%2?0x9efaff:0xffb9fd),s*.1,0,0,.111,.171,.026).rotation.z=-s*.8
        halo(b,0,0,0,1.18,0xcb67ff,.58)
      }
      drift.push(b)
    }
    updates.push((t,camera,s)=>{
      festival.visible=s.quest.stage==='open'&&s.quest.berth===id
      if(!festival.visible)return
      festival.rotation.y=t*.14
      drift.forEach((b,j)=>{b.position.y=2.3+1.73*Math.sin(t*.84+j);b.rotation.y=t*2+j})
    })
  })
}
