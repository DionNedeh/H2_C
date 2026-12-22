import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {queueRig} from './rig-batches.js'
import {showBranch} from './rendering.js'
import {v,tau,damp,angleDiff,up} from './motion.js'
import {mesh,joint,lit,halo,staticHalo,haloBatch,geo,mat,shadow,random,sweep,rgb,texture} from './art.js'
import {elevation} from './land.js'
import {pip,chimes,nursery,conductor,berths} from './journey.js'
import {batchRig,comb,latitudes,profile} from './groom.js'
import {goggles} from './resident-optics.js'
import {wingLobes} from './resident-silk.js'
import {localLights,pavingRelief} from './lamplight.js'
import {turned,opal} from './turnery.js'
import {bellCasting,bellClapper} from './orrery.js'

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
const enamel=new T.MeshStandardMaterial({vertexColors:true,roughness:.32,metalness:.31})
const luminous=new T.MeshBasicMaterial({vertexColors:true})
const skin=cloth.clone(),fibres=cloth.clone()
enamel.onBeforeCompile=localLights
cloth.onBeforeCompile=shader=>{
  localLights(shader)
  if(cloth.bumpMap)pavingRelief(shader)
  // A low satin sheen across the turned edges of the embroidered fabric.
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    float nap=1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.);
    outgoingLight+=nap*nap*nap*(vec3(.043,.031,.063)+diffuseColor.rgb*.19);
    #include <opaque_fragment>`)
}
fibres.side=T.DoubleSide
for(const mat of [skin,fibres]){
  mat.onBeforeCompile=shader=>{
    localLights(shader)
    if(mat===fibres)shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      normal*=gl_FrontFacing?1.:-1.;
    `)
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float edge=pow(max(0.,1.-abs(dot(normal,normalize(vViewPosition)))),2.65);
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
const pearl=new T.SphereGeometry(1,5,3),button=new T.SphereGeometry(1,7,5)
const smallRims={hoop:new T.TorusGeometry(1,.05,5,23),ring:new T.TorusGeometry(1,.018,5,23)}
function piece(parent,shape,color,x,y,z,w,h=w,d=w,mat=skin){
  if((shape==='hoop'||shape==='ring')&&Math.max(w,h)<.117)shape=smallRims[shape]
  const m=mesh(parent,shape,mat,x,y,z,w,h,d)
  const geometry=m.geometry=m.geometry.clone()
  const c=rgb(color),n=geometry.attributes.position.count,colors=new Float32Array(n*3)
  // Polyhedral gems arrive unindexed, unlike the stitched surfaces.
  if(!geometry.index)geometry.setIndex(Array.from({length:n},(_,i)=>i))
  for(let i=0;i<n;i++)c.toArray(colors,3*i)
  geometry.setAttribute('color',new T.BufferAttribute(colors,3))
  return m
}
function bead(parent,c,x,y,z,w,h=w,d=w,mat=skin){
  const size=Math.max(w,h,d)
  return piece(parent,size<.015?pearl:size<.063?button:'bud',c,x,y,z,w,h,d,mat)
}
function line(parent,points,radii,color,aspect=1,mat=skin,steps=11,closed=null){
  const tint=typeof color==='number'?rgb(color):null
  const width=Math.max(...radii)
  const sides=width<=.004?4:width<=.012?5:7
  const segments=width<=.009?Math.min(steps,points.length*3):steps
  const geom=sweep(points.map(p=>v(...p)),radii,aspect,sides,segments,tint?()=>tint:color)
  if(closed){
    const target=sweep(closed.map(p=>v(...p)),radii,aspect,sides,segments)
    geom.morphAttributes.position=[target.attributes.position]
  }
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
  const fabric=texture(512,(c,n)=>{
    const rnd=random(143)
    c.fillStyle='#e3dbe7';c.fillRect(0,0,n,n)
    for(let i=0;i<n;i+=2){
      c.strokeStyle=i%4?'#fff4df30':'#44324b1b';c.lineWidth=.68
      c.beginPath();c.moveTo(i,0);c.lineTo(i,n);c.stroke()
      c.beginPath();c.moveTo(0,i);c.lineTo(n,i);c.stroke()
    }
    c.scale(2,2)
    c.lineWidth=1.7;c.lineJoin='round'
    for(let i=0;i<4;i++)for(let j=0;j<4;j++){
      c.save()
      c.translate(i*64+32,j*64+32)
      if((i+j)%2)c.rotate(Math.PI)
      c.fillStyle='#fffdfa';c.strokeStyle='#a58aa5'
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
      c.lineWidth=.65;c.strokeStyle='#faefe0'
      c.beginPath();c.arc(0,0,9.45,0,tau);c.stroke()
      for(let k=0;k<26;k++){
        const a=k*tau/26,r=24.21+1.06*rnd()
        c.fillStyle=k%2?'#a68a9c':'#fffdfa'
        c.beginPath();c.arc(Math.sin(a)*r,Math.cos(a)*r,.53+rnd()*.5,0,tau);c.fill()
      }
      c.restore()
    }
  })
  fabric.wrapS=fabric.wrapT=T.RepeatWrapping;fabric.anisotropy=4
  cloth.map=cloth.bumpMap=fabric;cloth.bumpScale=.00146
  cloth.roughness=.78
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
  pelt.onBeforeCompile=shader=>{skin.onBeforeCompile(shader);pavingRelief(shader)}
  pelt.customProgramCacheKey=()=>'resident-undercoat'
  return pelt
}
function rearSeam(part){
  // Keep shared normals and vertices. Only the one UV seam behind the
  // ears needs two copies. A whole unindexed head costs ~6x as much.
  const g=part.geometry,attrs=g.attributes,uv=attrs.uv,ids=g.index.array
  const seam=new Map()
  for(let i=0;i<uv.count;i++)uv.setX(i,(uv.getX(i)+.5)%1)
  for(let i=0;i<ids.length;i+=3){
    if(Math.max(uv.getX(ids[i]),uv.getX(ids[i+1]),uv.getX(ids[i+2]))<.91)continue
    for(let j=i;j<i+3;j++){
      const id=ids[j]
      if(uv.getX(id)>=.12)continue
      if(!seam.has(id))seam.set(id,uv.count+seam.size)
      ids[j]=seam.get(id)
    }
  }
  for(const [name,attr] of Object.entries(attrs)){
    const n=attr.itemSize,data=new Float32Array((attr.count+seam.size)*n)
    data.set(attr.array)
    for(const [from,to] of seam){
      data.set(attr.array.subarray(from*n,from*n+n),to*n)
      if(name==='uv')data[to*n]++
    }
    g.setAttribute(name,new T.BufferAttribute(data,n))
  }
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
    iris.addColorStop(0,'#100c1b');iris.addColorStop(.33,'#2f1d50')
    iris.addColorStop(.826,'#'+rgb(pelts[kind][4]).getHexString());iris.addColorStop(1,'#ffe2cd')
    circle(128,119,88,109,iris)
    for(let i=0;i<590;i++){
      const a=tau*rnd(),r=.7+.27*rnd()
      c.strokeStyle=rnd()<.44?'#ffeedc45':'#2214474d'
      c.lineWidth=1.24
      c.beginPath();c.moveTo(128+88*r*Math.cos(a),119+109*r*Math.sin(a))
      c.lineTo(128+52*Math.cos(a),119+63*Math.sin(a));c.stroke()
    }
    // Fine, irregular pigment bands around the pupil keep paired irises
    // rich in the close dialogue shots without separate specular shells.
    for(let i=0;i<52;i++){
      const a=rnd()*tau,r=.65+rnd()*.26
      c.strokeStyle=i%3?'#e2ccfb44':'#110c2448'
      c.lineWidth=.5+rnd()*.95
      c.beginPath();c.ellipse(128,119,r*88,r*109,0,a,a+.146*rnd());c.stroke()
    }
    const pupil=c.createLinearGradient(0,46,0,190)
    pupil.addColorStop(0,'#1d142d');pupil.addColorStop(.54,'#0b0611');pupil.addColorStop(1,'#190d2b')
    circle(128,110,kind==='cat'?35:54,78,pupil)
    c.strokeStyle='#fff6ce85';c.lineWidth=1.9
    c.beginPath();c.ellipse(128,119,81,99,0,.83,1.92);c.stroke()
    for(let i=0;i<18;i++){
      const a=.54+rnd()*2,r=.68+.23*rnd(),w=.6+rnd()*1.4
      circle(128+r*89*Math.cos(a),119+r*112*Math.sin(a),w,w,'#fff2c7aa')
    }
    circle(103,58,51,27,'#bca3e72e')
    const shine=c.createRadialGradient(93,86,8,93,86,42)
    shine.addColorStop(0,'#fffde8ac');shine.addColorStop(1,'#dca5eb00')
    circle(93,86,42,42,shine)
    c.strokeStyle='#fffbe067';c.lineWidth=1.6
    c.beginPath();c.moveTo(102,66);c.bezierCurveTo(122,41,168,41,179,66);c.stroke()
    circle(93,86,20,22,'#fffafb');circle(124,63,9,8,'#ffe5da')
    // A reflected garden star, painted inside the same moving iris.
    circle(178,159,15,15,'#92efff33')
    c.fillStyle='#f4ffff'
    c.beginPath();c.moveTo(178,142)
    for(const s of [1,-1]){
      c.bezierCurveTo(178+3*s,159-5*s,178+4*s,159-3*s,178+14*s,159)
      c.bezierCurveTo(178+4*s,159+3*s,178+3*s,159+5*s,178,159+17*s)
    }
    c.fill()
    circle(162,175,3,3,'#ffe8ceb8')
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
  // Project both arcs onto one seam. The lash cross sections retain
  // their thickness all the way through a blink, including at the corners.
  const closing=(x,offset=0,depth=.012)=>{
    const a=T.MathUtils.clamp(s*x/w,-1,1)
    const y=(cat?.025:.009)*a-.017*(1-a*a)+offset
    return [x,y,front(s*x0+x,y0+y)+depth]
  }
  const lash=(points,radii,color,steps,offset=0,curl=0)=>{
    const closed=points.map(([x],i)=>closing(x,offset+curl*(i/(points.length-1))**2))
    line(g,points,radii,color,1,skin,steps,closed)
  }
  const geom=new T.BufferGeometry(),pos=[],rest=[],uv=[],index=[]
  const cols=detail?22:13,rows=detail?8:5
  for(let i=0;i<=cols;i++){
    const u=2*i/cols-1
    for(let j=0;j<=rows;j++){
      const k=i*(rows+1)+j
      if(i&&j)index.push(k-rows-2,k-1,k,k-rows-2,k,k-rows-1)
      const p=surface(u,j*2/rows-1)
      pos.push(...p);rest.push(...closing(p[0],0,.006))
      uv.push(.5+s*(u*.49+.036),.5+p[1]/h*.49)
    }
  }
  geom.setIndex(index)
  geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geom.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geom.morphAttributes.position=[new T.Float32BufferAttribute(rest,3)]
  const cornea=mesh(g,geom,glass(kind))
  cornea.name='cornea'+s;cornea.userData.dynamic=true
  for(const j of [-1,1]){
    const arc=[-1,-.77,-.42,0,.42,.77,1].map(u=>surface(u,j))
    const r=j===1?.014:.006
    lash(arc,[.002,r*.62,r*.96,r,r,r*.77,.003],0x221326,18,j*.001)
    if(j===1&&detail){
      const [x,y,z]=arc[5]
      lash([[x,y,z],[x+s*.027,y+.004,z-.008],[x+s*.048,y+.031,z-.023]],[.011,.008,.0001],night,11,0,.024)
      const [u,h,d]=arc[4]
      lash([[u,h,d],[u+s*.016,h+.007,d-.004],[u+s*.03,h+.026,d-.013]],[.006,.005,.0001],night,11,0,.015)
      const edge=arc.map(([px,py,pz])=>[px,py+.009,pz+.001])
      lash(edge,[0,.002,.003,.003,.002,.001,0],0x57334f,17,.01)
    }
  }
}
function face(head,kind,detail){
  const [root,fur,,,,cream]=pelts[kind]
  const owl=kind==='owl',cat=kind==='cat',mouse=kind==='mouse',otter=kind==='otter'
  const rabbit=kind==='rabbit',moth=kind==='moth'
  const projection=owl?.018:mouse?.142:otter?.099:rabbit?.088:moth?.051:.077
  // Slightly different silhouettes below the cheekbone. Keep the upper
  // cranium unchanged so crowns and sunglass straps share one stable form.
  const jawScale=owl?.023:cat?-.112:otter?.039:mouse?-.108:rabbit?-.048:-.035
  const width=(w,y)=>w*(1+jawScale*(1-smooth(y,-.267,-.039)))
  function front(x,y){
    const [r,,forehead]=profile(skull,y)
    const nose=Math.exp(-((x/.132)**2+((y+.098)/.099)**2))
    const pads=owl?0:Math.exp(-(((Math.abs(x)-.085)/.06)**2+((y+.119)/.057)**2))
    return Math.sqrt(Math.max(0,1-(x/width(r,y))**2))*(forehead+projection*nose+pads*(rabbit?.038:otter?.021:.016))
  }
  const geom=latitudes(detail?39:21,detail?58:32,(t,a)=>{
    const y=-.341+.742*t,[w,d]=profile(skull,y)
    const x=width(w,y)*Math.sin(a),u=Math.abs(x),f=Math.cos(a)
    const z=f<0?f*d:front(x,y)
    const mask=Math.sqrt(((u-.189)/.235)**2+((y-.02)/.248)**2)
    const jaw=-.077+.062*Math.exp(-((u/.108)**2))-.057*u
    let bib=1-smooth(y-jaw,-.016,.018)
    if(owl)bib=Math.max(bib*.65,1-smooth(mask+.022*Math.cos(28*a+5*y),.84,1.01))
    if(rabbit||mouse)bib=Math.max(bib,.61*Math.exp(-((x/(rabbit?.067:.045))**2))*smooth(y,-.136,.013)*(1-smooth(y,.07,.207)))
    if(otter)bib=Math.max(bib,.39*Math.exp(-(((u-.074)/.123)**2+((y+.111)/.083)**2)))
    const color=rgb(root).lerp(rgb(fur),smooth(f,-.58,1)*.79)
    if(cat)color.lerp(rgb(root),Math.max(0,Math.cos(a*22))**3*smooth(y,.117,.218))
    color.lerp(rgb(cream),bib*smooth(f,.02,.49))
    // A brushed face disc, tabby side stripes, or the iridescent mask
    // of a moth all follow the same surface as the groom.
    if(owl)color.multiplyScalar(1-.127*Math.abs(Math.cos(28*a+8*y))**3*smooth(mask,.69,1))
    if(cat){
      const stripe=Math.cos(y*83+a*2.48+5.5)
      color.lerp(rgb(root),.76*smooth(stripe,.46,.9)*smooth(u,.292,.392)*(1-smooth(y,.079,.202)))
    }
    if(moth)color.lerp(rgb(0xec8fd2),.38*(1-smooth(mask,.67,1.07))*smooth(f,.11,.63))
    color.lerp(rgb(night),.61*smooth(f,.28,.81)*(1-smooth(mask,.31,.774)))
    // Warm orbital fringe, a pale nose bridge and naturally darker roots
    // at the hairline keep the facial planes readable in warm interiors.
    const shine=Math.exp(-(((mask-.765)/.119)**2))
    color.lerp(rgb(cream),.294*shine*smooth(f,.45,.84))
    color.lerp(rgb(cream),.244*Math.exp(-((x/.073)**2))*smooth(f,.61,1)*(1-smooth(y,-.018,.208)))
    color.multiplyScalar(1-.32*smooth(y,.214,.369))
    const browShade=Math.exp(-(((u-.176)/.143)**2+((y-.154-(owl?.047:0))/.036)**2))
    const noseShade=Math.exp(-((x/.087)**2+((y+.087)/.049)**2))
    color.multiplyScalar(1-(.226*browShade+.194*noseShade)*smooth(f,.5,.87))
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
    rearSeam(model)
    model.material=undercoat()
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
      const frac=k/tufts,y=-.185+.207*frac
      const hue=frac<.48?cream:fur,tip=frac<.48?ivory:cream
      const length=cat?.549:owl?.526:mouse?.473:otter?.507:.482
      const curl=.034*Math.sin(k*3.87+s*.72)
      fluff(head,[[s*.255,y+.027,.167],[s*.361,y,.179-.042*frac],[s*.433,y-.025,.109],
        [s*(length+curl),y-.014+frac*.086+curl,.032+curl]],[.064,.058,.034,.001],hue,tip,detail?105:0)
    }
    if(owl){
      bead(head,0x844128,.024*s,-.036,.524,.008,.012,.006).rotation.z=-s*.44
      if(detail)for(let i=0;i<7;i++){
        const a=i/6,x=.052+a*.21,y=.249+.033*Math.sin(a*4)
        const z=front(x,y)
        line(head,[[s*x,y+.04,z-.023],[s*(x-.01),y,z+.005],[s*(x-.012),y-.021,z+.011]],
          [.002,.008,.0002],i%2?fur:cream,.58,skin,7)
      }
      continue
    }
    for(let i=0;i<(detail?3:2);i++){
      const x=.249+.011*i,y=-.111-i*.023
      const z=front(x,y)
      const span=cat?.672:mouse?.613:moth?.481:.576
      line(head,[[s*x,y,z],[s*.377,y+.014,z-.011],[s*.461,y+.02-i*.017,z-.026],
        [s*(span-.019*i),y+.066-i*.046,z-.071]],[.0031,.0023,.0018,.0001],silk,.87,skin,9)
      if(detail)for(let j=0;j<2;j++){
        const px=.119+i*.025,py=-.089-j*.02+.006*(i%2)
        bead(head,root,s*px,py,front(px,py),.0052)
      }
    }
  }
  const mouth=part(head,'smile',0,-.153,front(0,-.153)+.004)
  if(owl){
    // The lower mandible is separate from the hooked upper bill.
    line(head,[[0,.006,.387],[0,-.041,.466],[0,-.115,.478],[0,-.127,.461]],
      [.042,.063,.019,.001],t=>rgb(0xffba5c).lerp(rgb(0xa45242),t*t),1,enamel,18)
    bead(mouth,0xd58041,0,.057,.05,.047,.039,.042)
  }else{
    // Rounded upper nose and a narrow, attached lower tip.
    const noseY=-.066,noseZ=front(0,noseY)+.007
    const noseTone=mouse?0xbd5565:rabbit?0x8d4454:cat?0x492439:night
    const shape=latitudes(detail?13:8,detail?25:13,(t,a)=>{
      const y=-Math.cos(Math.PI*t),r=Math.sin(Math.PI*t)
      const w=otter?.08:moth?.044:.056
      const taper=otter?.12:rabbit?.37:.257
      const x=Math.sin(a)*r*w*(1+taper*y),z=Math.cos(a)*r*.036
      const tone=rgb(noseTone).lerp(rgb(0x160e26),.54*(1-t))
      return [v(x,noseY+.036*y,noseZ+z),tone]
    })
    mesh(head,shape,enamel)
    if(detail)for(const s of [-1,1]){
      const x=otter?.037:moth?.018:.023
      bead(head,0x160f1e,x*s,noseY-.003,noseZ+.031,.009,.005,.004).rotation.z=.34*s
    }
    bead(head,0xe9b0c6,-.012,noseY+.018,noseZ+.031,.011,.004,.003)
    line(head,[[0,-.086,noseZ+.007],[0,-.108,front(0,-.108)+.002],[0,-.127,front(0,-.127)+.004]],
      [.003,.002,.003],0x6d3346)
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
      // The downy comb, stalk and glowing seed grow from the same
      // arched antenna. Leave a gap above the swirls of the forelock.
      const arc=[[0,0,0],[s*.108,.193,.048],[s*.198,.288,.116],[s*.276,.277,.155],
        [s*.298,.224,.172],[s*.271,.182,.183]]
      line(ear,arc,[.023,.018,.014,.012,.011,.016],
        t=>rgb(night).lerp(rgb(0xb65b98),t).lerp(rgb(gold),smooth(t,.69,1)),1,skin,22)
      bead(ear,0x6a386a,s*.271,.182,.183,.039,.052,.039)
      bead(ear,gold,s*.271,.182,.194,.032,.043,.034)
      bead(ear,0xa0eeff,s*.271,.182,.209,.027,.035,.023,luminous)
      if(detail){
        const path=new T.CatmullRomCurve3(arc.map(p=>v(...p)))
        for(let i=0;i<10;i++){
          const u=i/10,b=path.getPoint(.103+.358*u)
          const w=.052*Math.sin((u+.097)*2.785)
          const to=b.clone().add(v(-s*(.011+.78*w),w,.006))
          const mid=b.clone().lerp(to,.5).add(v(-s*.004,.009,0))
          line(ear,[b.toArray(),mid.toArray(),to.toArray()],[.005,.01,.0001],
            i%3===1?0xe08aba:cream,.65,skin,5)
        }
        bead(ear,0xfff9f2,s*.265,.191,.23,.009,.011,.008,luminous)
        for(let i=0;i<6;i++){
          const p=path.getPoint(.43+.082*i)
          bead(ear,i===4?0xbef6ff:gold,p.x,p.y,p.z+.011,.005,.007,.005,luminous)
        }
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
        const tip=rabbit?(s===1?-.121:.093)*t*t*t:-.061*t
        const spread=rabbit?.174*smooth(t,0,.79)-.029*smooth(t,.76,1):.163*t
        return [v(s*(spread+.03)+w*u,height*t,d*f-.045*inside+tip),col]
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
      const outer=mesh(ear,bowl,skin)
      if(detail){
        comb(outer,m?536:364,824,(d,p)=>{
          d.set(s*.36,1,-.33)
          return p.z>.073?.004:.021
        },fibres)
        for(let j=0;j<4;j++){
          const q=j*.093
          const x=s*(.114+.27*r*(1-j*.43)),y=.106-r*.56
          fluff(ear,[[x,y,.083],[x+s*q*r,y+r*.39,.092],[x+s*.026,y+r*(.41+q),.093]],
            [.015,.018,.0005],fur,cream,38)
        }
      }
    }
  }
}
// Center the monocle and spectacles over the sculpted sockets. Every
// glint, hinge and bridge is a projection onto the same tilted frame.
function readingFrames(head,owl,detail){
  const bridge=[]
  for(const s of owl?[-1,1]:[1]){
    const rotation=s*(owl?.321:.34)
    const x=s*(owl?.195:.183),y=owl?.031:.026,z=owl?.421:.414
    const w=owl?.169:.161,h=owl?.18:.151
    const around=(a,depth=0,r=1)=>{
      const u=s*w*r*Math.cos(a)
      return [x+u*Math.cos(rotation)+depth*Math.sin(rotation),y+h*r*Math.sin(a),
        z-u*Math.sin(rotation)+depth*Math.cos(rotation)]
    }
    piece(head,'hoop',gold,x,y,z,w,h,.198,enamel).rotation.y=rotation
    const stud=around(.088,.007)
    bridge.push(around(Math.PI,.004))
    bead(head,gold,...stud,.013,.018,.015,enamel)
    if(detail){
      piece(head,'ring',0xffdb95,...around(0,.002,0),w*.938,h*.938,.283,enamel).rotation.y=rotation
      // A narrow pale reflection along the rim, outside the dark iris.
      const reflection=[.764,1,1.27,1.56,1.83,2.15].map(a=>around(a,.004,.871))
      line(head,reflection,[.0001,.0019,.0027,.003,.002,.0001],0xffedce,1,luminous,16)
      const lower=[-1.179,-.953,-.688,-.535].map(a=>around(a,.002,.878))
      line(head,lower,[.0001,.002,.0014,.0001],0xa9d4ed,1,luminous,8)
      for(let j=0;j<8;j++){
        const a=-1.05+j*.271
        bead(head,j%2?silk:0xe4b976,...around(a,.008),.005)
      }
    }
    if(owl){
      line(head,[stud,[s*.414,.027,.292],[s*.465,.032,.171],[s*.473,.014,.067],[s*.467,-.013,.019]],
        [.011,.009,.008,.007,.005],gold,1,enamel)
      jewel(head,stud[0]+s*.005,stud[1],stud[2]+.008,.014,.022,0xffddab)
    }else{
      const chain=[stud,[.39,-.04,.351],[.426,-.137,.298],[.459,-.163,.216],[.484,-.056,.062],[.461,.051,.023]]
      line(head,chain,[.005,.003,.003,.003,.004,.003],gold,1,enamel,23)
      jewel(head,.464,-.16,.215,.015,.035,0x90edff)
      if(detail){
        const curve=new T.CatmullRomCurve3(chain.map(p=>v(...p)))
        for(let i=1;i<21;i++)bead(head,i%2?gold:silk,...curve.getPointAt(i/21).toArray(),.0053)
      }
    }
  }
  if(owl)line(head,[bridge[0],[0,.054,.49],bridge[1]],[.009,.01,.009],gold,1,enamel)
}

function forelock(head,kind,detail){
  const [root,fur,,,,cream]=pelts[kind]
  const moth=kind==='moth',rnd=random(moth?85:56)
  // Sweep full tapered curls and comb each along its own spine. The
  // mouse wears a side part, the moth has two little antenna-shaped swirls.
  const hair=(control,radii,warm)=>{
    const spine=new T.CatmullRomCurve3(control.map(p=>v(...p)))
    const brush=(t,a)=>{
      const stripe=.097*Math.cos(7*a-3*t)+.066*Math.sin(a*4+4*t)
      return rgb(root).lerp(rgb(fur),(.5+.33*t)*warm)
        .lerp(rgb(cream),smooth(t,.53,1)*.37)
        .multiplyScalar(.74+.24*Math.sin(t*Math.PI)+stripe)
    }
    const tuft=mesh(head,sweep(spine.points,radii,.789,detail?13:9,detail?24:14,brush),skin)
    if(!detail)return
    const tangents=Array.from({length:32},(_,i)=>spine.getTangent(i/31))
    comb(tuft,298,Math.floor(1559*rnd()),(d,p,t)=>{
      d.copy(tangents[Math.round(t*31)])
      return .026+.023*t
    },fibres)
  }
  const sign=moth?-1:1
  hair([[-.251*sign,.281,.157],[-.192*sign,.37,.11],[-.071*sign,.389,.182],
    [.066*sign,.338,.248],[.22*sign,.312,.228],[.275*sign,.352,.104]],
    [.022,.071,.083,.076,.046,.001],.73)
  hair([[-.264*sign,.29,.123],[-.169*sign,.342,.212],[-.108*sign,.299,.295],
    [.017*sign,.287,.329],[.126*sign,.375,.233],[.084*sign,.477,.085]],
    [.019,.059,.051,.052,.033,.001],1)
  hair([[.083*sign,.386,.048],[.199*sign,.331,.127],[.214*sign,.264,.266],
    [.181*sign,.27,.281],[.119*sign,.314,.318]],
    [.039,.062,.032,.021,.001],.97)
  hair([[-.11*sign,.352,.179],[-.048*sign,.417,.144],[.052*sign,.408,.209],
    [.167*sign,.438,.108],[.157*sign,.504,.01]],
    [.023,.063,.047,.027,.0001],.81)
  if(moth)hair([[-.152,.35,.15],[-.068,.398,.142],[.066,.435,.177],[.087,.508,.113],[.042,.531,.068]],
    [.018,.039,.036,.024,.0001],1.05)
  if(detail)for(let j=0;j<5;j++){
    const a=.009*j
    line(head,[[-.177*sign,.349+a,.254],[-.118*sign,.287+a,.338],[-.033*sign,.25+a,.35],
      [.064*sign,.283+a,.345],[.127*sign,.376+a,.262],[.108*sign,.453+a,.139]],
      [.0001,.0015,.002,.0018,.001,.0001],j%2?fur:cream,.67,skin,24)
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
    goggles(head,skull,detail,{line,bead,skin,enamel,luminous})
  }else if(kind==='cat'){
    const clock=trade==='clockworks'
    const leather=clock?0x4a2537:0x202445
    const crown=latitudes(detail?12:7,detail?42:24,(t,a)=>{
      const r=(clock?.282:.366)+.013*t*t
      const fold=.003*Math.sin(18*a+2*t)
      const y=.294+t*.195+.017*t*Math.cos(a+.085)
      const c=rgb(leather).multiplyScalar(.61+.47*t+fold*42)
      return [v(Math.sin(a)*(r+fold),y,.889*Math.cos(a)*(r+fold)),c]
    })
    rearSeam(mesh(head,crown,cloth))
    piece(head,'orb',clock?0x643747:0x27305a,0,.48,-.003,clock?.318:.395,.041,clock?.289:.357,cloth)
    band(.474,clock?.306:.387,.023,clock?0x512d3b:0x1e2c56)
    band(.354,clock?.292:.37,.053,gold,enamel)
    if(detail){
      stitch(.45,clock?.298:.381,10)
      for(const y of [.331,.381]){
        const r=clock?.294:.373
        piece(head,'ring',silk,0,y,0,r,r*.891,.157,enamel).rotation.x=Math.PI/2
      }
    }
    piece(head,'orb',night,0,.313,.201,.335,.029,.23).rotation.x=.083
    line(head,[[-.292,.308,.297],[-.188,.295,.394],[0,.291,.43],[.188,.295,.394],[.292,.308,.297]],
      [.002,.008,.008,.008,.002],gold,1,enamel)
    const z=clock?.263:.337
    bead(head,0xa3673f,0,.402,z,.071,.076,.019,enamel)
    jewel(head,0,.408,z+.019,.033,.057,0x90ffff)
    if(detail&&!clock){
      for(const s of [-1,1]){
        for(let j=0;j<4;j++){
          const base=.052+j*.008
          line(head,[[s*base,.416-j*.008,z],[s*.095,.411-j*.009,z+.005],
            [s*(.184-j*.027),.455-j*.016,z-.029+j*.008]],
          [.009,.009,.001],j%2?gold:silk,.52,enamel,10)
        }
        bead(head,gold,.274*s,.317,.306,.021,.013,.019,enamel)
      }
    }
    for(const s of [-1,1])for(let j=0;j<3;j++){
      bead(head,gold,s*(.07+.024*j),.36+.013*j,z+.019-.017*j,.043,.009,.008,enamel).rotation.z=s*.33
    }
    if(clock){
      if(detail)for(let i=0;i<10;i++){
        const a=tau*i/10
        piece(head,'cube',gold,.075*Math.sin(a),.402+.075*Math.cos(a),z+.01,.018,.026,.014,enamel).rotation.z=-a
      }
      if(detail){
        piece(head,'hoop',0xedba61,0,.402,z+.023,.069,.069,.175,enamel)
        for(let i=0;i<12;i++){
          const a=tau*i/12
          bead(head,i%3===0?ivory:gold,.052*Math.sin(a),.402+.052*Math.cos(a),z+.024,.004,.004,.005)
        }
      }
      readingFrames(head,false,detail)
    }
  }else if(kind==='owl'){
    readingFrames(head,true,detail)
    band(.363,.296,.083,coat)
    band(.344,.306,.024,gold,enamel)
    piece(head,'orb',coat,-.047,.421,-.048,.334,.113,.287,cloth).rotation.z=.169
    if(detail){
      for(let i=-3;i<=3;i++){
        const a=.341*i
        const seam=[]
        for(let k=0;k<6;k++){
          const u=.19+.247*k
          const x=.334*Math.sin(u)*Math.sin(a),y=.114*Math.cos(u)
          seam.push([-.047+x-.168*y,.421+y+.168*x,-.048+.29*Math.sin(u)*Math.cos(a)])
        }
        line(head,seam,[.001,.003,.003,.003,.002,.0001],0xae6264,.8,skin,9)
      }
      bead(head,gold,-.072,.538,-.053,.027,.015,.024,enamel)
    }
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
  }else if(kind==='rabbit'&&trade!=='bakery'){
    // Roux, Coralie and the two travelling rabbits wear a soft cap.
    // Keep its crown under the ear roots and its visor above the brows.
    const form=[[0,.263],[.15,.276],[.44,.292],[.72,.254],[.92,.154],[1,.004]]
    const crown=latitudes(detail?15:9,detail?36:20,(t,a)=>{
      const fold=Math.cos(a*8)*Math.sin(Math.PI*t)
      const r=profile(form,t)[0]+.009*fold
      const x=Math.sin(a)*r-.045*t
      return [v(x,.318+.187*t+x*.091,.9*r*Math.cos(a)),
        rgb(coat).multiplyScalar(.56+.52*t+.091*fold)]
    })
    rearSeam(mesh(head,crown,cloth))
    piece(head,'orb',0x3d2841,0,.325,.195,.239,.022,.156).rotation.x=.119
    band(.352,.282,.046,tie)
    for(const y of [.331,.373])piece(head,'ring',gold,0,y,0,.286,.255,.216,enamel).rotation.x=Math.PI/2
    bead(head,gold,-.045,.505,0,.024,.015,.023,enamel)
    if(detail){
      stitch(.351,.287,8)
      line(head,[[-.213,.32,.264],[-.121,.311,.328],[0,.307,.349],[.121,.311,.328],[.213,.32,.264]],
        [.001,.004,.005,.004,.001],gold,1,enamel,17)
      for(const s of [-1,1]){
        for(let j=0;j<3;j++){
          const w=.038+j*.033
          bead(head,j%2?gold:silk,w*s,.358+.007*j,.259-.015*j,.012,.028,.009,enamel).rotation.z=-s*.811
        }
      }
    }
    jewel(head,0,.368,.264,.026,.043,0x9cdfff)
  }else if(kind==='rabbit'){
    const hat=part(head,'toque',-.084,.324,.054)
    hat.rotation.z=.181
    piece(hat,'post',ivory,0,.067,0,.229,.137,.201,cloth)
    piece(hat,'post',tie,0,.044,0,.232,.023,.204)
    for(let i=0;i<7;i++){
      const a=i*tau/7
      const x=.151*Math.cos(a),z=.112*Math.sin(a)
      const puff=latitudes(detail?12:7,detail?16:9,(t,u)=>{
        const f=Math.sin(t*Math.PI),r=.129*f*(1+.067*Math.cos(6*u+t))
        const color=rgb(i%2?ivory:0xfff0df).multiplyScalar(.49+.48*t+.092*Math.cos(6*u+t))
        return [v(x+r*Math.sin(u),.18-.139*Math.cos(t*Math.PI),z+r*1.045*Math.cos(u)),color]
      })
      mesh(hat,puff,skin)
    }
    piece(hat,detail?'orb':'bud',ivory,0,.225,0,.161,.137,.153,cloth)
    if(detail)for(let i=-6;i<=6;i++){
      const a=i*.227
      line(hat,[[.23*Math.sin(a),.05,.204*Math.cos(a)],[.235*Math.sin(a),.128,.209*Math.cos(a)],
        [.256*Math.sin(a),.191,.223*Math.cos(a)]],[.002,.004,.0001],0xb98372,1,skin,5)
    }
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
    forelock(head,kind,detail)
    for(let i=0;i<6;i++){
      const a=tau*i/6
      bead(head,i%2?tie:cream,-.284+.06*Math.cos(a),.257+.056*Math.sin(a),.235,.028,.05,.024).rotation.z=a-Math.PI/2
    }
    bead(head,gold,-.284,.257,.256,.04,.038,.024,enamel)
    if(detail)for(let i=0;i<6;i++){
      const a=tau*(i+.5)/6
      const x=-.284+.035*Math.cos(a),y=.257+.035*Math.sin(a)
      bead(head,0xfbd297,x,y,.269,.009,.01,.008)
      bead(head,i%2?cream:0xffb477,x,y,.258,.016,.04,.011).rotation.z=a-Math.PI/2
    }
    jewel(head,-.284,.257,.28,.016,.023,kind==='moth'?0x8bfbfa:0xfbc472)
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

function wingPair(body,detail){
  for(const s of [-1,1]){
    const wing=part(body,'wing'+s,s*.194,.665,-.204)
    wingLobes(wing,s,detail?'portrait':'street')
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
  const apron=trade==='bakery'||kind==='mouse'||trade==='inn'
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
  rearSeam(mesh(body,jacket,cloth))
  const bib=latitudes(detail?18:10,detail?24:16,(t,a)=>{
    const y=(apron?.201:.264)+(apron?.622:.559)*t
    const r=Math.sin(t*Math.PI)
    const wide=apron?.273:.21
    const x=wide*Math.sin(a)*Math.min(1,r**.37*1.3)
    const [width,depth]=profile(pattern,y)
    const z=(depth+.014)*Math.sqrt(Math.max(0,1-(x/width)**2))
    const fold=1-Math.cos(14*Math.sin(a)+t)
    const color=rgb(apron?ivory:silk).lerp(rgb(0x9e5966),.082*fold)
      .multiplyScalar(.8+.22*Math.sin(t*Math.PI)-.15*smooth(t,.773,1))
    return [v(x,y,z+.022*Math.cos(a)),color]
  })
  rearSeam(mesh(body,bib,cloth))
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
    // Gathered silk. Each loop narrows by the brooch, expands into
    // three folds, then turns in on itself at the piped outer seam.
    const bow=latitudes(detail?16:8,detail?20:12,(t,a)=>{
      const q=Math.sin(a)
      const fullness=Math.sin(t*Math.PI)**.49*(.61+.63*t)
      const fold=Math.cos(q*7.97-.46)*.35*(1-t)
      const y=.723+.036*t-s*.067*q*fullness
      const z=.32+Math.cos(a)*.041*fullness*(1+fold)
      const shade=.62+.45*Math.sin(t*Math.PI)+fold-.23*smooth(t,.79,1)
      return [v(s*(.013+.155*t),y,z),rgb(ribbon).multiplyScalar(shade)]
    })
    mesh(body,bow,skin)
    line(body,[[s*.023,.727,.312],[s*.041,.668,.327],[s*.081,.609,.336]],
      [.012,.027,.018],ribbon,.51)
    if(detail){
      line(body,[[s*.019,.726,.343],[s*.079,.739,.367],[s*.143,.751,.356],[s*.163,.756,.337]],
        [.002,.003,.002,.0001],0xffcd9c)
      for(const j of [-1,1]){
        const rim=[]
        for(let k=0;k<=9;k++){
          const t=k/9
          const f=Math.sin(t*Math.PI)**.49*(.61+.63*t)
          rim.push([s*(.013+.155*t),.723+.036*t+.061*j*f,.32+.02*f])
        }
        line(body,rim,rim.map(()=>.0026),gold,.87,enamel,14)
      }
      if(apron){
        // Small stitched scallops along the edge of the bib.
        for(let k=0;k<9;k++){
          const y=.281+k*.043
          const [w,d]=profile(pattern,y)
          const x=.238*Math.min(1,Math.sin((y-.201)/.622*Math.PI)**.37*1.3)
          const z=(d+.014)*Math.sqrt(1-(x/w)**2)+.016
          line(body,[[x*s,y-.018,z],[(x-.008)*s,y,z+.007],[x*s,y+.018,z]],
            [.001,.0036,.001],ribbon,.84,skin,4)
        }
      }
    }
  }
  for(let j=0;j<3;j++){
    const y=.353+.098*j
    bead(body,0x774754,0,y,.331,.023,.023,.014,enamel)
    bead(body,gold,0,y,.338,.018,.018,.012,enamel)
    if(detail)bead(body,ivory,-.006,y+.007,.349,.004)
  }
  if(detail){
    // Tie the loops together with a dark enamel bezel. The deep seat
    // connects the diamond and the ribbon in three-quarter portraits.
    bead(body,night,0,.733,.337,.052,.057,.022,enamel)
    piece(body,'hoop',gold,0,.735,.35,.046,.051,.105,enamel)
    for(const s of [-1,1]){
      bead(body,silk,s*.046,.735,.353,.008,.008,.006,enamel)
      line(body,[[s*.007,.685,.347],[s*.027,.654,.351],[s*.067,.624,.355]],
        [.001,.004,.001],gold,.72,enamel,6)
    }
    piece(body,'gem',gold,0,.671,.348,.013,.024,.007,enamel)
  }
  jewel(body,0,.738,.359,.034,.041,0xffd67a)
  if(kind==='cat'||kind==='owl'){
    // Fob chain, watch face and a single hand pointing to midnight.
    line(body,[[.014,.453,.337],[.079,.404,.349],[.158,.383,.331],[.211,.444,.283]],
      [.005,.005,.005,.004],gold,1,enamel)
    bead(body,gold,.214,.422,.261,.068,.071,.016,enamel).rotation.y=.467
    bead(body,ivory,.223,.422,.274,.055,.053,.009).rotation.y=.467
    line(body,[[.228,.462,.286],[.228,.422,.286],[.248,.417,.278]],[.003,.005,.003],night)
    if(detail){
      piece(body,'hoop',gold,.225,.422,.278,.055,.054,.077,enamel).rotation.y=.467
      for(let i=0;i<12;i++){
        const a=tau*i/12
        const x=.037*Math.sin(a),y=.043*Math.cos(a)
        bead(body,0x743a38,.228+x,.422+y,.284-.47*x,i%3?.0026:.004)
      }
      bead(body,0x85404b,.226,.423,.289,.006,.006,.003,enamel)
      const chain=new T.CatmullRomCurve3([[.014,.453,.337],[.079,.404,.349],[.158,.383,.331],[.211,.444,.283]].map(p=>v(...p)))
      for(let i=1;i<13;i++)bead(body,i%2?ivory:gold,...chain.getPointAt(i/13).toArray(),.006)
    }
  }
}
const vapour=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.254,depthWrite:false})
// Spin the actual cross section around the handle axis so ceramics and
// polished trim have a lip, thickness and a base when seen from above.
function turn(parent,x,y,z,rows,material,segments=24){
  const surface=latitudes(rows.length-1,segments,(t,a)=>{
    const [h,r,col]=rows[Math.round(t*(rows.length-1))]
    const tint=rgb(col).multiplyScalar(.946+.054*Math.cos(a*9))
    return [v(x+r*Math.sin(a),y+h,z+r*Math.cos(a)),tint]
  })
  return mesh(parent,surface,material)
}
// Ribbon, lid and wax seal travel as one parcel. Cache its two material
// batches by island while each guest gets their own hand transform.
const packages=new Map()
export function orderParcel(parent,city=0){
  if(!packages.has(city)){
    const [paper,lid,wax]=[
      [0x2e827c,0x4a998e,0xb32d58],
      [0x804450,0xb95747,0x226875],
      [0x66539a,0x8477c9,0x207e9a]
    ][city]
    const g=new T.Group()
    piece(g,'cube',paper,0,0,0,.513,.316,.368,cloth)
    piece(g,'cube',lid,0,.13,0,.537,.091,.394,cloth)
    piece(g,'cube',gold,0,0,0,.054,.364,.404,enamel)
    piece(g,'cube',gold,0,0,0,.545,.359,.047,enamel)
    for(const s of [-1,1]){
      piece(g,'hoop',gold,.065*s,.218,0,.074,.032,.176,enamel).rotation.z=.414*s
      piece(g,'cube',silk,s*.019,0,.203,.004,.35,.004,enamel)
      line(g,[[0,.211,.019],[s*.044,.201,.067],[s*.098,.185,.114],[s*.136,.183,.096]],
        [.012,.018,.013,.001],gold,.38,enamel,8)
    }
    bead(g,silk,0,.207,.017,.034,.029,.033,enamel)
    bead(g,wax,0,-.014,.203,.074,.074,.018,enamel)
    piece(g,'hoop',gold,0,-.014,.217,.054,.054,.045,enamel)
    piece(g,'gem',silk,0,-.014,.224,.017,.041,.009,enamel)
    piece(g,'gem',gold,0,-.014,.223,.038,.009,.006,enamel)
    batchRig(g)
    packages.set(city,g)
  }
  const gift=packages.get(city).clone()
  gift.name='parcel'
  parent.add(gift)
  return gift
}
function accessories(arm,kind,s,detail){
  if(kind==='otter'&&s===1){
    const pole=part(arm,'lantern',0,-.316,.133)
    // A shepherd's crook carries the light beside the ears. Its lower
    // shaft slides through the grip, keeping the gold ferrule on the floor.
    const shaft=part(pole,'shaft')
    piece(shaft,'pole',0x733a43,0,-.494,0,.019,.988,.019,enamel)
    piece(shaft,'post',gold,0,-.93,0,.027,.115,.027,enamel)
    piece(shaft,'post',night,0,-.988,0,.029,.024,.029,enamel)
    const hook=[[0,-.021,0],[0,.217,0],[.058,.346,-.017],[.245,.485,-.05],
      [.306,.616,-.057],[.343,.802,-.064]]
    line(pole,hook,[.017,.019,.019,.017,.014,.021],gold,1,enamel,23)
    piece(pole,'post',0x552d3c,0,.001,0,.025,.168,.025)
    for(const y of [-.094,.086,.119,.207])piece(pole,'post',gold,0,y,0,.029,.017,.029,enamel)
    const x=.343,y=.897,z=-.064
    // Ribbed honey glass, amber at the seams and white at the flame.
    const frame=[[-.147,.094],[-.077,.114],[0,.128],[.094,.115],[.146,.094]]
    const pane=latitudes(detail?14:7,detail?36:12,(t,a)=>{
      const h=t*.293-.147,[r]=profile(frame,h)
      const hot=Math.sin(Math.PI*t)**.78*(.76-.24*Math.cos(a*6))
      const c=rgb(0xe9764f).lerp(rgb(0xffcf78),smooth(hot,0,.56)).lerp(rgb(0xfff8c7),smooth(hot,.46,1))
      return [v(x+r*Math.sin(a),y+h,z+r*Math.cos(a)),c]
    })
    mesh(pole,pane,luminous)
    if(detail){
      piece(pole,'hoop',gold,x,y+.299,z,.049,.066,.132,enamel)
      const cord=new T.CatmullRomCurve3(hook.map(p=>v(...p)))
      for(let j=0;j<3;j++){
        const p=cord.getPoint(.651+.061*j)
        bead(pole,0x79e5ea,p.x,p.y,p.z,.019,.022,.02,luminous)
      }
    }
    for(let i=0;i<6;i++){
      const a=i*tau/6
      const rib=frame.map(([h,r])=>[x+r*Math.sin(a),y+h,z+r*Math.cos(a)])
      line(pole,rib,[.007,.006,.0048,.006,.007],gold,1,enamel,8)
      if(detail){
        piece(pole,'gem',gold,x+.13*Math.sin(a),y,z+.13*Math.cos(a),.022,.046,.014,enamel).rotation.y=a
        bead(pole,0xffedcb,x+.142*Math.sin(a),y,z+.142*Math.cos(a),.005,.009,.005,luminous)
      }
    }
    for(const k of [-1,1]){
      const mount=[[-.023,.109,0x744130],[-.018,.13,gold],[-.011,.133,0xffde92],
        [-.008,.122,0x905235],[.006,.119,0x673341],[.009,.127,gold],[.016,.125,gold],[.021,.087,0x6c3942]]
      if(k<0)mount.reverse()
      turn(pole,x,y+.157*k,z,mount.map(([h,r,c])=>[h*k,r,c]),enamel,detail?24:12)
    }
    turn(pole,x,y,z,[[.146,.001,0x492439],[.163,.095,0x854438],[.169,.145,gold],
      [.179,.139,0xffdb94],[.202,.098,0xc67543],[.242,.049,0xa05b42],[.262,.021,gold]],enamel,detail?24:12)
    turn(pole,x,y,z,[[-.205,.014,0x773b2c],[-.191,.05,gold],[-.17,.095,0xa65a3d]],enamel,16)
    bead(pole,0xffce7b,x,y+.263,z,.029,.036,.029,enamel)
    piece(pole,'hoop',0xd9904a,x-.054,y-.235,z-.016,.042,.071,.187,enamel).rotation.z=-.43
    halo(pole,x,y+.019,z,1.04,0xff9244,.69).name='lamp-light'
  }
  if(kind==='mouse'&&s===1){
    // Porcelain, a bent gold handle and a meniscus of tea.
    const cup=part(arm,'tea',0,-.282,.218)
    turn(cup,0,0,0,[[-.015,.001,0x91524c],[-.012,.074,0xca896a],[-.006,.11,0xffd7aa],
      [.011,.14,silk],[.016,.14,gold],[.019,.137,gold],[.019,.132,ivory],
      [.004,.085,0xf8d2b0],[.005,.001,0xd38968]],enamel)
    turn(cup,0,0,0,[[.004,.001,0x7c3337],[.006,.052,gold],[.015,.054,gold],
      [.017,.046,0xae6859],[.025,.061,0xe9aa8f],[.046,.079,silk],
      [.069,.087,ivory],[.089,.085,ivory],[.1,.089,gold],[.106,.091,gold],
      [.11,.089,0xffe9a9],[.11,.084,gold],[.103,.082,ivory],[.099,.08,ivory],
      [.101,.079,0x953a36],[.1,.071,0xc3683c],[.1,.025,0x733337],[.1,.001,0x542239]],enamel,detail?36:18)
    piece(cup,'hoop',gold,.087,.063,0,.046,.032,.126,enamel)
    if(detail){
      for(let i=0;i<9;i++){
        const a=tau*i/9
        piece(cup,'gem',0x257569,.087*Math.sin(a),.071,.087*Math.cos(a),.013,.021,.005).rotation.y=a
        bead(cup,gold,.087*Math.sin(a),.038,.087*Math.cos(a),.006)
      }
      // Two leaves float just at the brim.
      for(const j of [-1,1])bead(cup,0x498958,.022*j,.102,.019,.026,.004,.013).rotation.y=j*.359
      const steam=part(cup,'steam',0,.103,0)
      for(const k of [-1,1]){
        const curl=Array.from({length:8},(_,i)=>{
          const a=i*1.25+.9*k
          return [k*.018+.019*Math.cos(a),.024*i,.014*Math.sin(a)]
        })
        line(steam,curl,[.001,.003,.004,.005,.006,.004,.002,.0001],0xffe8db,1,vapour,20)
      }
    }
  }
}
// A single sculpted paw has three soft knuckles and a flattened pad. The
// little valleys are part of the surface, so there are no intersecting toes.
function paw(foot,kind,detail){
  const [root,fur]=pelts[kind]
  const owl=kind==='owl',heel=owl?0xb16a37:root,tip=owl?gold:fur
  const sections=[
    [-.168,.003,.003,.009],[-.131,.089,.078,.012],[-.067,.12,.106,.009],
    [.016,.131,.108,.005],[.104,.131,.091,-.003],[.174,.108,.068,-.009],
    [.207,.071,.042,-.011],[.222,.002,.002,-.012]
  ]
  const shape=latitudes(detail?15:11,detail?32:20,(t,a)=>{
    const z=-.168+.39*t,[w,h,y]=profile(sections,z)
    const u=Math.sin(a),f=-Math.cos(a)
    const toes=smooth(z,.055,.193)
    const valley=(.5-.5*Math.cos(3*Math.PI*u))**2*toes
    const pad=Math.max(-.104,y+h*f*(1-.183*valley))
    const c=rgb(night).lerp(rgb(heel),smooth(z,-.141,-.014))
      .lerp(rgb(tip),(.24+.73*toes)*smooth(f,-1,-.24))
      .multiplyScalar(.61+.39*smooth(f,-.93,.37)-.267*valley)
    return [v(u*w,pad,z-.019*valley),c]
  })
  mesh(foot,shape,skin)
  if(owl)for(let j=-1;j<=1;j++){
    line(foot,[[j*.057,0,.161],[j*.059,-.016,.196],[j*.051,-.062,.244-.02*j*j]],
      [.021,.022,.001],silk,1,skin,6)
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
    bead(body,night,s*.157,.18,.011,.131,.092,.137)
    bead(foot,root,0,.085,-.048,.098,.112,.089)
    paw(foot,kind,detail)
    accessories(arm,kind,s,detail)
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
  const key=[kind,trade==='clockworks'||trade==='inn'||trade==='bakery'?trade:'',detail].join(':')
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
// Sculpting a character takes a quarter of a second, and copying one next to
// nothing. The town holds most of them from the start. Make the last few,
// who wait indoors or in the cities, while the cover is still up.
export function dressCast(){
  for(const [kind,trade] of [['owl','inn'],['rabbit','bakery'],['cat','clockworks'],['mouse',''],['rabbit','']])
    model(kind,trade,true)
}
const dyes=new WeakMap()
// Dye only the woven layer. Metallic thread, fur and glasses keep their
// original values, including on the simplified street silhouettes.
const offsets=[0,.121,-.17,.045,-.069,.252,-.245,.381,-.427]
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
        color.fromBufferAttribute(c,i).offsetHSL(offsets[variant],.013,.015)
        c.setXYZ(i,color.r,color.g,color.b)
      }
      options.set(variant,tint)
    }
    m.geometry=options.get(variant)
  })
}
function tailor(root,variant,kind,city){
  if(!variant&&!city)return
  tailorDye(root,variant+3*city)
  const left=root.getObjectByName('ear-1'),right=root.getObjectByName('ear1')
  if(variant===1){
    left.scale.set(.92,1.043,.94);right.scale.set(.94,.88,.93)
  }else{
    left.scale.set(1.03,.89,1);right.scale.set(1,1.059,1)
  }
  // Keep the second adornment clear of the flower worn on the left.
  const flower=kind==='mouse'||kind==='moth'
  const pin=part(root.getObjectByName('head'),'pin',flower?.345:-.338,flower?.149:.156,.248)
  pin.rotation.y=flower?.56:-.52
  // A short stem goes into the hair. Seat the separate petals on a
  // backing disk so the fastening still reads from the side.
  piece(pin,'post',0x653e4b,0,0,-.069,.017,.127,.017,enamel).rotation.x=Math.PI/2
  bead(pin,gold,0,0,-.016,.046,.043,.014,enamel)
  if(city===1){
    // A tiny escapement rosette with an enamel face.
    for(let i=0;i<10;i++){
      const a=i*tau/10
      bead(pin,gold,.043*Math.sin(a),.043*Math.cos(a),0,.011,.018,.014).rotation.z=-a
    }
    bead(pin,gold,0,0,.001,.043,.043,.018)
    bead(pin,0x195460,0,0,.011,.035,.035,.013)
    piece(pin,'hoop',gold,0,0,.017,.035,.035,.076,enamel)
    for(const s of [-1,1])bead(pin,ivory,.025*s,0,.024,.004)
    jewel(pin,0,0,.025,.013,.026,0xffc26c)
  }else if(city===2){
    for(let i=-3;i<=3;i++){
      const a=.336*i
      bead(pin,i%2?0x6ab9d0:0xe2c4ee,.037*Math.sin(a),.035*Math.cos(a),-.004,.013,.046,.01).rotation.z=-a
      bead(pin,gold,.079*Math.sin(a),.079*Math.cos(a),0,.006)
    }
    bead(pin,0xffefdf,0,0,.012,.026)
    bead(pin,0xfffcf7,-.009,.01,.035,.006)
    jewel(pin,0,-.036,.019,.012,.019,0x95ffe9)
  }else if(variant===1){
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
        wingLobes(wing,s,'far')
        line(g,[[.168*s,1.437,0],[.351*s,1.694,.055],[.439*s,1.699,.124],[.434*s,1.608,.156]],
          [.021,.016,.014,.018],night,1,skin,8)
        bead(g,0xa0eeff,s*.434,1.608,.156,.038,.044,.038,luminous)
      }else if(cat||owl){
        piece(g,'spike',fur,s*.375,1.487,-.045,.161,.443,.119).rotation.z=-s*.504
      }else{
        bead(g,root,s*.382,1.39,0,.136,.14,.087)
        bead(g,gold,s*.161,1.472,.276,.139,.139,.044).rotation.set(-.612,.263*s,0,'YXZ')
        bead(g,0x376181,s*.167,1.491,.299,.119,.119,.041).rotation.set(-.612,.263*s,0,'YXZ')
        bead(g,ivory,s*.156-.041,1.54,.301,.019)
      }
    }
    if(otter){
      bead(g,gold,0,1.491,.348,.044,.011,.011)
      bead(g,root,0,.241,-.443,.151,.132,.381)
      piece(g,'pole',gold,.45,.289,.214,.019,.574,.019)
      line(g,[[.45,.572,.214],[.68,.868,.16],[.783,1.101,.157]],[.017,.019,.014],gold,1,skin,6)
      piece(g,'pole',0xffb566,.783,1.341,.157,.119,.317,.119,luminous)
      piece(g,'spike',gold,.783,1.551,.157,.143,.118,.143)
      staticHalo(g,.783,1.34,.157,1.19,0xff9244,.69)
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
// A single tangent plane serves both paws, the contact shadow and a
// staff tip. Sample again only after a walker has moved a short distance.
function streetPlane(root,size,shade){
  const normal=up.clone(),local=up.clone()
  let lastX=Infinity,lastZ=Infinity
  return ()=>{
    const {x,z}=root.position
    if((lastX-x)**2+(lastZ-z)**2>.1**2){
      const r=size*.286
      normal.set(elevation(x-r,z)-elevation(x+r,z),2*r,elevation(x,z-r)-elevation(x,z+r)).normalize()
      lastX=x;lastZ=z
    }
    local.copy(normal).applyAxisAngle(up,-root.rotation.y)
    shade.quaternion.setFromUnitVectors(up,local)
    shade.rotateX(-Math.PI/2)
    return local
  }
}
export function resident(parent,kind,x,y,z,size=1,{trade='',variant=0,detail=true,city=0}={}){
  const moth=kind==='moth',owl=kind==='owl',otter=kind==='otter'
  const root=model(kind,trade,detail)
  tailor(root,variant,kind,city)
  root.position.set(x,y,z);root.scale.setScalar(size);parent.add(root)
  const shade=(!owl||trade)&&shadow(root,0,.022,0,1.44,1.13,.57,undefined,true)
  const pavement=shade&&!trade&&streetPlane(root,size,shade)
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
    tailorDye(far,variant+3*city)
    root.add(far)
    far.visible=false
    if(moth)for(const side of sides)side.fold=far.getObjectByName('wing'+side.s)
  }
  const shaft=part('shaft'),hand=v(),sole=v(),upright=new T.Quaternion()
  const steam=part('steam'),light=part('lamp-light')
  if(light)light.material=light.material.clone()
  const phase=x*.317+z+variant*2.755+city*1.65
  const hairs=[]
  root.traverse(m=>{if(m.userData.fibres)hairs.push(m)})
  queueRig(body,{prop,hairs,height:1,radius:1.8})
  let last=null,talk=0,attention=0,walk=0,hover=1,carry=0
  let lookX=0,lookY=0,voice=0,swing=0
  function animate(t,p,angle=0,talking=false,pace=0,gift=null,step=0){
    const dt=last===null?0:Math.min(.099,Math.max(0,t-last))
    if(p)root.rotation.y+=angleDiff(root.rotation.y,angle)*(last===null||talking&&p.portrait&&!voice?1:1-Math.exp(-dt*8.6))
    last=t
    voice=talking?voice+dt:0
    const at=owl&&!trade&&!p?.room&&p?.quest?p.quest.inn:root.position
    const d2=p?.p?at.distanceToSquared(p.p):0
    const time=t+phase,breath=Math.sin(time*3.4)
    if(far){
      const distant=!talking&&!p?.room&&d2>(far.visible?800:900)
      // A setup pose has no player yet. Leave the hidden model attached
      // until its surface variants have been prepared with the near rig.
      if(p||far.visible)showBranch(root,far,distant)
      showBranch(root,body,!distant)
      if(far.visible){
        far.position.y=moth?.34+.11*Math.sin(time*2.53):.007*breath+.023*step*step
        far.rotation.z=.055*pace
        if(moth)for(const side of sides)side.fold.rotation.y=side.s*(.55+.391*Math.sin(time*8.07))
        return root
      }
    }
    const ground=pavement&&!p?.room&&p?.quest?pavement():up
    for(const layer of hairs)layer.visible=d2<190
    const pause=voice%2.77
    const phrase=smooth(pause,0,.248)*(1-smooth(pause,2.08,2.41))*(1-smooth(voice,4.18,5.15))
    talk=damp(talk,talking?phrase:0,13,dt)
    attention=damp(attention,talking||p?.p&&d2<17?1:0,5,dt)
    walk=damp(walk,pace,24,dt)
    swing=damp(swing,step,24,dt)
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
    body.position.y=lift+.013*breath+.012*talk*Math.sin(time*6.57)+(moth?0:.023*swing*swing)
    const emphasis=talk*Math.sin(time*4.19)
    body.rotation.y=.037*Math.sin(time*1.9)-.092*walk+.041*emphasis
    body.rotation.z=.045*swing+.025*talk*Math.sin(time*4.16)
    upright.copy(body.quaternion).invert()
    if(!moth)sole.copy(ground).applyQuaternion(upright)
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
    lookX=damp(lookX,.039*glance*(1-.52*attention)+head.rotation.y*.32-.011*emphasis,21,dt)
    lookY=damp(lookY,.018*glance-.035*attention,15,dt)
    gaze.repeat.set(1,aperture)
    gaze.offset.set(lookX,.43*(1-aperture)+lookY)
    mouth.scale.y=owl?1:.075+.93*talk*syllable
    mouth.position.y=-.153-(owl?.036:.006)*talk*syllable
    for(const {s,eye,brow,arm,shoe,ear,wing} of sides){
      for(const lid of eye.children)lid.morphTargetInfluences[0]=1-aperture
      if(brow){
        brow.position.y=.006*breath+.011*attention+.014*talk*Math.sin(time*6.4+s)-.008*(1-blink)
        brow.rotation.z=s*(.014+.031*talk*Math.sin(time*4.18))+.034*glance
      }
      const twitch=Math.max(0,Math.cos(time*2.17+s*1.26))**33
      ear.rotation.z=-s*((kind==='rabbit'?.041:0)+.033*breath+.181*twitch+.062*attention)
      ear.rotation.x=.071*Math.cos(time*2.5+s)+.19*talk*twitch+.057*s*swing
      const free=s<0||!(otter||kind==='mouse')
      const gesture=s<0?1:.19
      const beckon=(.41+.15*Math.sin(time*4.82))*talk+.078*attention
      arm.rotation.z=s*(.245+.03*breath+(free?beckon*gesture:.069))
      arm.rotation.x=free?-.232+.454*s*walk-.033*breath-gesture*(.78*beckon+.156*talk*Math.sin(time*6.1)):-.173
      if(otter&&s===1)arm.rotation.z+=.159
      arm.rotation.z=T.MathUtils.lerp(arm.rotation.z,s*.145,carry)
      arm.rotation.x=T.MathUtils.lerp(arm.rotation.x,-.762-.059*breath,carry)
      arm.position.z=.019+.098*carry
      if(moth){
        shoe.position.z=-.017+.026*s*walk
        shoe.position.y=.095+.023*Math.sin(time*2.5+s)
        shoe.rotation.x=.61+.154*Math.sin(time*2+s)
        wing.rotation.y=s*(.55+.391*Math.sin(time*8.07))
        wing.rotation.z=s*(.04*Math.cos(time*8.07)+.066*talk)
      }else{
        // A foot swings up as it passes the planted foot. The sole clears
        // the floor even when the shoulders rock or the character nods.
        const forward=s*walk,passing=Math.max(0,s*swing)
        const pitch=-.237*forward
        shoe.position.z=.063+.166*forward
        shoe.quaternion.setFromUnitVectors(up,sole)
        shoe.rotateX(pitch)
        const level=.104+.084*passing+.051*Math.max(0,pitch)-.011*pitch
        shoe.position.y=(level-body.position.y*ground.y-shoe.position.x*sole.x-shoe.position.z*sole.z)/sole.y
      }
    }
    if(tail)tail.rotation.set(.065*breath,.261*Math.sin(time*2.21)+.33*walk,.095*Math.cos(time*1.77))
    if(prop){
      prop.visible=!gift
      if(steam){
        steam.rotation.y=time*1.7
        steam.scale.y=1+.14*Math.sin(time*2.93)
      }
      if(light)light.material.opacity=.68+.062*Math.sin(4.3*time)+.027*Math.sin(13.7*time)
      // Counter the shoulder and torso rotations to keep tea level and
      // the street lantern upright even through the walking cycle.
      const arm=sides[1].arm
      prop.quaternion.copy(arm.quaternion).invert().multiply(upright)
      if(shaft){
        hand.copy(prop.position).applyQuaternion(arm.quaternion).add(arm.position)
          .applyQuaternion(body.quaternion).add(body.position)
        shaft.scale.y=Math.max(.05,hand.dot(ground)/ground.y)
      }
    }
    return root
  }
  return Object.assign(animate,{root})
}
export function carillon({scene,put,glow}){
  const {x,y,z}=chimes,hang=[]
  for(const s of [-1,1]){
    put('post',0x774354,x+s*2.29,y+1.95,z,.144,3.9,.148)
    for(const h of [.22,3.74,3.94])put('giltPost',gold,x+s*2.29,y+h,z,.208,.149,.212)
    glow('orb',silk,x+s*2.29,y+4.24,z,.235)
  }
  put('walnut',0x733b43,x,y+3.77,z,4.75,.253,.286)
  // Each bell is the belfry casting on a collared rod. Its enamel band
  // and lip studs take the note colour, so it can be told apart at rest.
  // Amber is deepened, or it would be lost among the gold fillets.
  const rod=turned([[-.44,0,0xd08644],[-.44,.03,0xd08644],[-.41,.052,0xffd788],[-.37,.026,0xb26742],[0,.026]],8)
  const clapper=bellClapper(12).translate(0,-.83,0)
  for(let i=0;i<3;i++){
    const g=joint(scene,x+(i-1)*1.34,y+3.72,z),note=[0x80eeff,0xffac5d,0xef91ff][i],enamel=i===1?0xff8128:note
    const cast=mergeGeometries([rod,bellCasting(enamel,enamel,24).translate(0,-.557,0),clapper])
    // Opal lights its own colours. Three bells at eye level beside the
    // harbour lanterns need a little less of that than one high in the belfry.
    cast.attributes.color.array.forEach((c,j,tint)=>tint[j]=.8*c)
    mesh(g,cast,opal)
    const light=halo(g,0,-1.261,.27,2.55,note,.41)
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
    const update=resident(scene,kind,...point.toArray(),1.11),delta=v()
    updates.push((t,camera,s)=>{
      delta.subVectors(s.p,point)
      const talking=kind==='cat'?s.quest.trip?.phase==='approach':kind==='otter'&&s.quest.stage==='intro'
      update(t,s,Math.atan2(delta.x,delta.z),talking&&delta.lengthSq()<14)
    })
  }
  // Port residents stroll between shop fronts, independent of the quest.
  // Keep these in the same order as residents() in places.js. Each has
  // enough clearance for wings, a tail or Skiff's lantern, even if a
  // neighbour stops to talk in the middle of a walk.
  const walks=[
    [-18,-51.54,3.6,.64,'cat'],[-17.8,-54.49,2.8,.68,'otter'],
    [16,-60.89,1.68,.91,'moth'],[10.2,-29.47,1.76,.74,'cat'],
    [7.2,4.3,2.36,.84,'moth'],[-5.4,-13.4,3,1,'moth']
  ]
  walks.forEach(([x,z,a,b,kind],i)=>{
    const animate=resident(scene,kind,x,elevation(x,z),z,.83,{detail:false,variant:1+i%2})
    const root=animate(0,null)
    let phase=x,last=0,gait=0
    updates.push((t,camera,s)=>{
      const local=s.visits?.locals?.[i]
      const speaking=local&&s.visits.speaking===local
      const dt=Math.min(.1,t-last)
      last=t
      if(!speaking)phase+=dt*.56
      const u=Math.sin(phase),v=Math.cos(phase)
      const xx=x+a*u,zz=z+b*v
      const facing=speaking?Math.atan2(s.p.x-xx,s.p.z-zz):Math.atan2(a*v,-b*u)
      if(!speaking)gait+=dt*.56*6.83*Math.hypot(a*v,b*u)
      root.position.set(xx,elevation(xx,zz),zz)
      animate(t,s,facing,!!speaking,speaking?0:Math.sin(gait),null,speaking?0:Math.cos(gait))
      local?.p.copy(root.position)
    })
  })
  // Alternate arrivals change the district that hosts the festival.
  const rnd=random(143)
  berths.forEach(({p},id)=>{
    const festival=joint(scene,...p.toArray()),lantern=id===0
    const drift=Array.from({length:32},(_,j)=>{
      const a=j*2.4,d=2.55+3.58*rnd()
      rnd() // Keep the original spacing sequence for both berths.
      return v(Math.cos(a)*d,0,Math.sin(a)*d)
    })
    const glow=lantern?haloBatch(festival,32,1.4,0xff8233,.69):haloBatch(festival,32,1.18,0xcb67ff,.58)
    const pieces=[]
    function add(shape,material,x,y,w,h,d,roll=0){
      const draw=new T.InstancedMesh(shape,material,32),part=new T.Object3D()
      part.position.set(x,y,0);part.scale.set(w,h,d);part.rotation.z=roll;part.updateMatrix()
      if(!lantern)for(let j=0;j<32;j++)draw.setColorAt(j,rgb(j%2?0x9efaff:0xffb9fd))
      pieces.push({draw,local:part.matrix})
      festival.add(draw)
    }
    if(lantern){
      add(geo.post,lit(0xff994d),0,0,.141,.351,.141)
      for(const h of [-.173,.174])add(geo.post,mat(gold),0,h,.145,.039,.145)
    }else for(const s of [-1,1])add(geo.leaf,lit(0xffffff),s*.1,0,.111,.171,.026,-s*.8)
    for(const draw of festival.children){
      draw.boundingSphere=new T.Sphere(v(0,2.3,0),7.5)
      draw.instanceMatrix.setUsage(T.DynamicDrawUsage)
    }
    const basis=new T.Matrix4(),transform=new T.Matrix4()
    updates.push((t,camera,s)=>{
      showBranch(scene,festival,s.quest.stage==='open'&&s.quest.berth===id)
      if(!festival.visible)return
      festival.rotation.y=t*.14
      for(let j=0;j<drift.length;j++){
        const p=drift[j]
        p.y=2.3+1.73*Math.sin(t*.84+j)
        basis.makeRotationY(t*2+j).setPosition(p)
        glow.setMatrixAt(j,basis)
        for(const {draw,local} of pieces)draw.setMatrixAt(j,transform.multiplyMatrices(basis,local))
      }
      for(const draw of festival.children)draw.instanceMatrix.needsUpdate=true
    })
  })
}
