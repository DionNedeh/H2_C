import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {queueRig} from './rig-batches.js'
import {showBranch} from './rendering.js'
import {noticed} from './visibility.js'
import {v,tau,damp,angleDiff,up} from './motion.js'
import {mesh,joint,lit,halo,staticHalo,haloBatch,geo,mat,shadow,random,sweep,rgb,texture} from './art.js'
import {elevation} from './land.js'
import {residents} from './places.js'
import {wander} from './springs.js'
import {pip,chimes,nursery,conductor,berths} from './journey.js'
import {batchRig,comb,latitudes,profile} from './groom.js'
import {goggles,eyeglass} from './resident-optics.js'
import {wingLobes} from './resident-silk.js'
import {limber,hinge,pivot} from './resident-joints.js'
import {trinket,kitmaker} from './resident-kit.js'
import {outfit,jobOf,dyeing,marking,everyKit} from './resident-cast.js'
import {performer,footwork,straggler,clearance,stroll,speech,at} from './resident-motion.js'
import {localLights,pavingRelief} from './lamplight.js'
import {sane} from './sound-light.js'
import {turned,opal} from './turnery.js'
import {roomCast} from './resident-framing.js'
import {meltable,presence} from './presence.js'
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
const luminous=meltable(new T.MeshBasicMaterial({vertexColors:true}))
const skin=cloth.clone(),fibres=cloth.clone()
const weaving={weave:{value:0},thread:{value:rgb(0xffffff)}}
function clothing(shader,uniforms){
  localLights(shader)
  if(cloth.bumpMap)pavingRelief(shader)
  Object.assign(shader.uniforms,uniforms)
  shader.vertexShader='varying vec3 vRest;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvRest=position;')
  // Every tailor has a favourite motif. It lies on the brocade in its own
  // thread: bold on the waistcoat, tone on tone over the coat. Rows of small
  // stitches hold the hem and the seam down the back.
  shader.fragmentShader=`varying vec3 vRest;uniform float weave;uniform vec3 thread;
    float band(float d,float w,float soft){return 1.-smoothstep(w-soft,w+soft,abs(d));}
    float motif(vec2 p,float soft){
      if(weave<.5)return 0.;
      if(weave<1.5)return band(fract(p.x/.034)-.5,.075,soft/.034)+.4*band(fract(p.x/.034)-.27,.025,soft/.034);
      if(weave<2.5){
        vec2 q=vec2(p.x/.088,p.y/.118),c=abs(fract(q)-.5);float d=c.x+c.y;
        vec2 l=abs(fract(q+.5)-.5);float line=band(l.x-l.y,.035,soft/.09)*step(.42,fract((p.x+p.y)/.011));
        return .62*(1.-smoothstep(.42-soft/.09,.42+soft/.09,d))+.7*line;
      }
      if(weave<3.5){
        vec2 q=p/.058;q.x+=.5*mod(floor(q.y),2.);vec2 c=abs(fract(q)-.5);
        float s=sqrt(c.x)+sqrt(c.y);return 1.-smoothstep(.5-soft/.05,.5+soft/.05,s);
      }
      if(weave<4.5){vec2 c=step(.5,fract(p/.052));return .36*(c.x+c.y);}
      if(weave<5.5){
        vec2 q=vec2(p.x/.054,p.y/.038);float row=floor(q.y);q.x+=.5*mod(row,2.);
        vec2 c=vec2(fract(q.x)-.5,(fract(q.y)-1.)*.7);return band(length(c)-.44,.05,soft/.045)+.32*(1.-smoothstep(.1,.34,length(c)));
      }
      if(weave<6.5){
        vec2 q=vec2(p.x/.062,p.y/.044);float side=sign(fract(q.x)-.5);
        vec2 c=vec2(abs(fract(q.x)-.5)-.2,fract(q.y+.5*step(0.,side))-.5);
        c=mat2(.8,.6,-.6,.8)*c;return (1.-smoothstep(.85,1.1,length(c/vec2(.23,.12))))+.55*band(fract(q.x)-.5,.028,soft/.06);
      }
      vec2 q=p/.046;float odd=mod(floor(q.x)+floor(q.y),2.);vec2 c=fract(q)-.5;
      return odd>.5?band(c.x,.055,soft/.046)*step(abs(c.y),.27):band(c.y,.055,soft/.046)*step(abs(c.x),.27);
    }
  `+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    float worn=floor(vMapUv.x*.25+.001);
    if(worn>.5){
      vec2 across=vec2(mod(vMapUv.x,4.)*2.112,vRest.y);
      vec2 q=worn>1.5?vRest.xy:across;
      float soft=max(length(fwidth(vRest)),1e-5),plain=1.-smoothstep(.008,.03,soft);
      float ink=min(1.,motif(q,min(soft,.02)))*plain;
      diffuseColor.rgb=worn>1.5?mix(diffuseColor.rgb,thread*(.55+.45*diffuseColor.rgb),ink*.4):diffuseColor.rgb*(1.+.5*ink)+thread*ink*.03;
      if(worn<1.5){
        float seam=mod(vMapUv.x,1.);seam=min(seam,1.-seam)*2.112;
        float back=step(vRest.z,0.)*(band(seam-.013,.0026,soft*.7)*step(.36,fract(vRest.y/.019))-.45*band(seam,.0022,soft));
        float hem=band(vRest.y-.352,.0026,soft*.7)*step(.36,fract(across.x/.0198));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.93,.66,.38),max(0.,max(back,hem))*plain*.72)*(1.+min(0.,back)*plain);
      }
    }
  `).replace('#include <opaque_fragment>',`
    // Velvet catches the light where it turns away from the eye.
    float nap=1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.);
    outgoingLight+=nap*nap*nap*(vec3(.066,.044,.11)+diffuseColor.rgb*.48);
    ${sane}
    #include <opaque_fragment>`)
}
cloth.onBeforeCompile=shader=>clothing(shader,weaving)
cloth.customProgramCacheKey=()=>'resident-cloth'
const woven=cloth.customProgramCacheKey
meltable(cloth)
// Cloth in one person's own weave and thread.
const bolts=new Map()
function bolt({weave,thread}){
  const key=weave+'/'+thread
  if(!bolts.has(key)){
    const own=cloth.clone(),uniforms={weave:{value:weave},thread:{value:rgb(thread)}}
    own.onBeforeCompile=shader=>clothing(shader,uniforms)
    own.customProgramCacheKey=woven
    bolts.set(key,meltable(own))
  }
  return bolts.get(key)
}
enamel.onBeforeCompile=shader=>{
  localLights(shader)
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',sane+'\n#include <opaque_fragment>')
}
enamel.customProgramCacheKey=()=>'resident-enamel'
meltable(enamel)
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
      // Lamplight warms one cheek and the night cools the other.
      sheen=mix(sheen,vec3(.27,.42,1.02),.6*smoothstep(.12,.86,normal.x));
      sheen+=vec3(.36,.15,.01)*smoothstep(.12,.86,-normal.x);
      outgoingLight+=edge*sheen*${mat===fibres?'1.09':'.58'};
      ${sane}
      #include <opaque_fragment>`)
  }
  mat.customProgramCacheKey=()=>mat===fibres?'resident-fibres':'resident-skin'
  meltable(mat)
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
  // clone() would build a whole default sphere first and then overwrite it.
  const geometry=m.geometry=new T.BufferGeometry().copy(m.geometry)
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
  if(closed)geom.morphAttributes.position=closed.map(points=>
    sweep(points.map(p=>v(...p)),radii,aspect,sides,segments).attributes.position)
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
// Half the width and the height of an open eye.
const sockets={owl:[.127,.136],cat:[.119,.09],others:[.103,.109]}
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
    const hue=rgb(pelts[kind][4])
    iris.addColorStop(.6,'#'+hue.clone().lerp(rgb(0x3a2368),.42).getHexString())
    iris.addColorStop(.826,'#'+hue.getHexString());iris.addColorStop(1,'#ffe2cd')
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
    // A pale, broken ring around the pupil and a dark one around the rim.
    // The reflections are not in the paint. See eyeglass().
    for(let i=0;i<74;i++){
      const a=i*tau/74+.05*rnd(),r=.62+.1*rnd()
      c.strokeStyle='#'+hue.clone().lerp(rgb(0xffffff),i%2?.55:.2).getHexString()+(i%2?'4c':'66')
      c.lineWidth=1+1.3*rnd()
      c.beginPath();c.moveTo(128+88*.55*Math.cos(a),119+109*.6*Math.sin(a))
      c.lineTo(128+88*r*Math.cos(a+.03),119+109*r*Math.sin(a+.03));c.stroke()
    }
    c.strokeStyle='#160c26d0';c.lineWidth=7
    c.beginPath();c.ellipse(128,119,87,108,0,0,tau);c.stroke()
    c.strokeStyle='#160c2638';c.lineWidth=8
    c.beginPath();c.ellipse(128,119,81,101,0,0,tau);c.stroke()
    // Two fine veins of rose at the corner of the white.
    c.strokeStyle='#d98fae42';c.lineWidth=1.4
    for(const [y,k] of [[88,9],[143,-7]]){c.beginPath();c.moveTo(4,y);c.quadraticCurveTo(16,y+k,29,y+k*.4);c.stroke()}
  })
  const {material}=eyeglass(image,sockets[kind]??sockets.others)
  eyes.set(kind,material)
  return material
}
function eye(head,kind,s,front,detail){
  // Mount both corners in the same sculpted face as the eye, so the
  // lid arcs hug the temple even when seen from the side.
  const owl=kind==='owl',cat=kind==='cat'
  const x0=owl?.195:.184,y0=owl?.031:.026
  const [w,h]=sockets[kind]??sockets.others
  const g=part(head,'eye'+s,s*x0,y0,0)
  const surface=(u,f)=>{
    const x=s*w*u,y=h*Math.sqrt(Math.max(0,1-u*u))*f+(cat?.025:.009)*u
    const z=front(s*x0+x,y0+y)+.009+.041*(1-u*u)*(1-f*f)
    return [x,y,z]
  }
  // Project both arcs onto one seam. The lash cross sections retain
  // their thickness all the way through a blink, including at the corners.
  // A second seam arches upwards, for a smile that closes the eyes.
  const closing=(x,offset=0,depth=.012,arch=-.017)=>{
    const a=T.MathUtils.clamp(s*x/w,-1,1)
    const y=(cat?.025:.009)*a+arch*(1-a*a)+offset
    return [x,y,front(s*x0+x,y0+y)+depth]
  }
  const seams=[-.017,.052]
  const lash=(points,radii,color,steps,offset=0,curl=0)=>{
    const closed=seams.map(arch=>points.map(([x],i)=>closing(x,offset+curl*(i/(points.length-1))**2,.012,arch)))
    line(g,points,radii,color,1,skin,steps,closed)
  }
  const geom=new T.BufferGeometry(),pos=[],rest=[[],[]],uv=[],index=[]
  const cols=detail?22:13,rows=detail?8:5
  for(let i=0;i<=cols;i++){
    const u=2*i/cols-1
    for(let j=0;j<=rows;j++){
      const k=i*(rows+1)+j
      if(i&&j)index.push(k-rows-2,k-1,k,k-rows-2,k,k-rows-1)
      const p=surface(u,j*2/rows-1)
      pos.push(...p);seams.forEach((arch,n)=>rest[n].push(...closing(p[0],0,.006,arch)))
      uv.push(.5+s*(u*.49+.036),.5+p[1]/h*.49)
    }
  }
  geom.setIndex(index)
  geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geom.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geom.morphAttributes.position=rest.map(list=>new T.Float32BufferAttribute(list,3))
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
  const mouth=part(head,'smile',0,-.153,front(0,-.153)+.004),lips=owl?null:part(head,'lips')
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
      line(lips,path,[.005,.008,.007,.002],night)
    }
    pivot(lips,0,-.139,front(0,-.139))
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
      const arc=antenna(s)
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
    const plume=part(head,'plume')
    line(plume,[[-.205,.417,.151],[-.233,.523,.143],[-.311,.615,.092],[-.418,.652,.029]],
      [.018,.057,.034,.001],t=>rgb(tie).lerp(rgb(cream),t),.37)
    if(detail){
      line(plume,[[-.203,.393,.192],[-.227,.508,.174],[-.31,.613,.114],[-.418,.652,.03]],
        [.005,.005,.003,.001],ivory)
      for(let i=0;i<10;i++){
        const u=i/10
        const x=-.219-.139*u*u,y=.465+.233*u-.056*u*u,z=.182-.055*u-.035*u*u
        for(const s of [-1,1]){
          const w=.051*Math.sin(u*Math.PI+.15)
          line(plume,[[x,y,z],[x+s*w*.68-.009,y+s*w*.51+.02,z-.009],[x+s*w-.024,y+s*w+.041,z-.016]],
            [.006,.008,.001],i%2?cream:tie,.48,skin,5)
        }
      }
    }
    pivot(plume,-.205,.417,.151)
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
    wingLobes(wing,s,detail?'portrait':'street',part(wing,'hind'+s))
  }
}

// The jacket wraps a pear-shaped body, with a fold under the high collar
// and extra fullness where the little tail emerges.
const pattern=[
  [.148,.188,.151],[.187,.34,.29],[.266,.374,.311],[.4,.341,.298],
  [.55,.348,.296],[.644,.331,.277],[.736,.312,.246],[.821,.286,.215],[.888,.196,.171]
]
// Whole turns of the woven tile look the same. Use them to tell the coat and
// the waistcoat from sleeves and hats.
function mark(geometry,layer){
  const {uv}=geometry.attributes
  for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)+4*layer)
}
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
  rearSeam(mesh(body,jacket,cloth));mark(jacket,1)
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
  rearSeam(mesh(body,bib,cloth));mark(bib,2)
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
    // The lantern balances on the tip of the crook and nods after it.
    const lamp=part(pole,'lamp')
    // Ribbed honey glass, amber at the seams and white at the flame.
    const frame=[[-.147,.094],[-.077,.114],[0,.128],[.094,.115],[.146,.094]]
    const pane=latitudes(detail?14:7,detail?36:12,(t,a)=>{
      const h=t*.293-.147,[r]=profile(frame,h)
      const hot=Math.sin(Math.PI*t)**.78*(.76-.24*Math.cos(a*6))
      const c=rgb(0xe9764f).lerp(rgb(0xffcf78),smooth(hot,0,.56)).lerp(rgb(0xfff8c7),smooth(hot,.46,1))
      return [v(x+r*Math.sin(a),y+h,z+r*Math.cos(a)),c]
    })
    mesh(lamp,pane,luminous)
    if(detail){
      piece(lamp,'hoop',gold,x,y+.299,z,.049,.066,.132,enamel)
      const cord=new T.CatmullRomCurve3(hook.map(p=>v(...p)))
      for(let j=0;j<3;j++){
        const p=cord.getPoint(.651+.061*j)
        bead(pole,0x79e5ea,p.x,p.y,p.z,.019,.022,.02,luminous)
      }
    }
    for(let i=0;i<6;i++){
      const a=i*tau/6
      const rib=frame.map(([h,r])=>[x+r*Math.sin(a),y+h,z+r*Math.cos(a)])
      line(lamp,rib,[.007,.006,.0048,.006,.007],gold,1,enamel,8)
      if(detail){
        piece(lamp,'gem',gold,x+.13*Math.sin(a),y,z+.13*Math.cos(a),.022,.046,.014,enamel).rotation.y=a
        bead(lamp,0xffedcb,x+.142*Math.sin(a),y,z+.142*Math.cos(a),.005,.009,.005,luminous)
      }
    }
    for(const k of [-1,1]){
      const mount=[[-.023,.109,0x744130],[-.018,.13,gold],[-.011,.133,0xffde92],
        [-.008,.122,0x905235],[.006,.119,0x673341],[.009,.127,gold],[.016,.125,gold],[.021,.087,0x6c3942]]
      if(k<0)mount.reverse()
      turn(lamp,x,y+.157*k,z,mount.map(([h,r,c])=>[h*k,r,c]),enamel,detail?24:12)
    }
    turn(lamp,x,y,z,[[.146,.001,0x492439],[.163,.095,0x854438],[.169,.145,gold],
      [.179,.139,0xffdb94],[.202,.098,0xc67543],[.242,.049,0xa05b42],[.262,.021,gold]],enamel,detail?24:12)
    turn(lamp,x,y,z,[[-.205,.014,0x773b2c],[-.191,.05,gold],[-.17,.095,0xa65a3d]],enamel,16)
    bead(lamp,0xffce7b,x,y+.263,z,.029,.036,.029,enamel)
    piece(lamp,'hoop',0xd9904a,x-.054,y-.235,z-.016,.042,.071,.187,enamel).rotation.z=-.43
    halo(lamp,x,y+.019,z,1.04,0xff9244,.69).name='lamp-light'
    pivot(lamp,x,y-.19,z)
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
function limbs(body,torso,kind,detail){
  const [root,fur,dye,,,cream]=pelts[kind]
  for(const s of [-1,1]){
    const arm=part(body,'arm'+s,s*.312,.668,.019)
    const fore=part(arm,'fore'+s)
    const foot=part(body,'shoe'+s,s*.18,.095,.074)
    piece(arm,detail?'orb':'bud',dye,0,-.111,.016,.126,.193,.121,cloth).rotation.x=-.13
    piece(fore,'post',dye,0,-.227,.057,.123,.102,.117,cloth).rotation.x=-.341
    for(const y of [-.202,-.272]){
      piece(fore,'post',gold,0,y,.059-(y+.22)*.34,.126,.017,.121,enamel).rotation.x=-.341
    }
    // A raised arm shows the end of the cuff. Line it with shadow.
    piece(fore,'post',rgb(dye).multiplyScalar(.42).getHex(),0,-.2745,.0775,.112,.017,.107).rotation.x=-.341
    if(detail){
      jewel(fore,0,-.202,.177,.021,.024,0xffce91)
      for(let i=-2;i<=2;i++){
        const a=i*.317
        bead(fore,silk,.125*Math.sin(a),-.205,.06+.119*Math.cos(a),.006,.007,.006)
      }
    }
    if(kind==='owl'){
      for(let j=-1;j<=1;j++){
        const points=[[0,-.241,.068],[j*.038,-.32,.112],[j*.073,-.434+.043*j*j,.113]]
        fluff(fore,points,[.04,.058,.003],root,cream,detail?55:0)
      }
    }else{
      bead(fore,fur,0,-.311,.101,.095,.096,.091)
      for(let j=-1;j<=1;j++)bead(fore,cream,j*.043,-.351+.009*j*j,.157-.014*j*j,.039,.049,.048)
      bead(fore,fur,-s*.083,-.291,.15,.043,.064,.047)
    }
    bead(torso,night,s*.157,.18,.011,.131,.092,.137)
    bead(foot,root,0,.085,-.048,.098,.112,.089)
    paw(foot,kind,detail)
    accessories(fore,kind,s,detail)
    // The elbow is hidden in the sleeve. The cuff rolls around inside it.
    pivot(fore,0,-.19,.045)
  }
}
const tails={
  mouse:[[0,0,0],[.062,-.169,-.24],[.202,-.226,-.488],[.407,-.181,-.624],[.558,.021,-.74],[.518,.167,-.781],[.42,.15,-.759]],
  cat:[[0,0,0],[.143,-.139,-.211],[.348,-.107,-.386],[.483,.109,-.518],[.471,.365,-.533],[.36,.488,-.433],[.256,.38,-.401]],
  otter:[[0,0,0],[.012,-.092,-.18],[.05,-.142,-.36],[.112,-.128,-.53],[.176,-.052,-.665]],
  owl:[[0,.061,0],[0,-.043,-.17],[0,-.071,-.293],[0,-.027,-.43]]
}
// What bends, along which line, and where its joints are.
function limp(kind,trade){
  const parts=[]
  if(tails[kind])parts.push(['tail',tails[kind],kind==='owl'?[.45]:[.3,.62]])
  for(const s of [-1,1]){
    if(kind==='rabbit')parts.push(['ear'+s,[[0,0,0],[s*.12,.33,0],[s*.17,.648,0]],[.3,.62]])
    if(kind==='cat')parts.push(['ear'+s,[[0,0,0],[s*.16,.382,0]],[.52]])
    if(kind==='moth'){
      parts.push(['ear'+s,antenna(s),[.3,.62]])
      for(const [name,y] of [['wing',.533],['hind',-.437]])parts.push([name+s,[[0,0,0],[s*(y>0?.73:.534),y,0]],[.5]])
    }
  }
  if(kind==='owl')parts.push(['plume',[[0,0,0],[-.028,.106,-.008],[-.106,.198,-.059],[-.213,.235,-.122]],[.4]])
  return parts
}
const antenna=s=>[[0,0,0],[s*.108,.193,.048],[s*.198,.288,.116],[s*.276,.277,.155],[s*.298,.224,.172],[s*.271,.182,.183]]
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
    line(g,tails.mouse,[.042,.032,.024,.022,.019,.015,.004],0xd87e90,1,skin,27)
  }else if(kind==='owl'){
    for(let i=-2;i<=2;i++)fluff(g,[[0,.061,0],[i*.087,-.043,-.17],[i*.111,-.071,-.293],[i*.097,-.027,-.43+.043*i*i]],
      [.068,.08,.043,.001],root,fur,detail?81:0)
  }else if(kind==='cat'){
    const strand=line(g,tails.cat,[.066,.079,.087,.082,.077,.064,.009],t=>rgb(root).lerp(rgb(fur),(.5+.5*Math.cos(t*29))*.87)
      .lerp(rgb(cream),smooth(t,.79,.88)),1,skin,32)
    if(detail)comb(strand,988,178,(d,p,t)=>{d.set(1-2*t,.78,-.16);return .033},fibres)
  }else{
    // A rudder: broad at the root, flattened by the water and rounded off,
    // darker along the top than underneath.
    const curve=new T.CatmullRomCurve3(tails.otter.map(p=>v(...p)))
    const a=rgb(root),b=rgb(fur),c=rgb(cream)
    const shape=latitudes(detail?17:9,detail?14:8,(t,u)=>{
      const p=curve.getPoint(Math.min(1,t*1.0)),r=(.142-.052*t*t)*Math.sqrt(1-smooth(t,.62,1)**2*.999)
      const color=a.clone().lerp(b,.35+.5*Math.sin(t*9)**2*(1-t)).lerp(c,.5*smooth(-Math.cos(u),.2,.95)).multiplyScalar(.72+.36*smooth(t,0,.5))
      return [v(p.x+r*Math.sin(u)*1.12,p.y+r*Math.cos(u)*.66,p.z-.02*t),color]
    })
    const rudder=mesh(g,shape,skin)
    if(detail)comb(rudder,759,337,(d,p,t)=>{d.copy(curve.getTangent(t));return .034-.012*t},fibres)
  }
}

// A clone keeps its own joints but shares the groom, eyes and tailoring
// buffers with other residents of the same profession. Only the dye changes.
const wardrobe=new Map()
function model(kind,trade,detail){
  const key=[kind,trade==='clockworks'||trade==='inn'||trade==='bakery'?trade:'',detail].join(':')
  if(!wardrobe.has(key)){
    // The torso breathes, squashes and stretches. Everything that has to stay
    // rigid, such as a staff or a cup, hangs from the body beside it.
    const root=new T.Group(),body=part(root,'body'),torso=part(body,'torso'),head=part(body,'head',0,1.116,.024)
    dress(torso,kind,trade,detail)
    limbs(body,torso,kind,detail)
    tail(body,kind,detail)
    face(head,kind,detail)
    ears(head,kind,detail)
    headwear(head,kind,trade,detail)
    batchRig(root,{unmappedFur:true})
    for(const [name,path,cuts] of limp(kind,trade)){
      const group=root.getObjectByName(name)
      if(group)limber(group,path,cuts)
    }
    root.traverse(m=>{
      if(!m.isMesh)return
      m.castShadow=detail&&!m.userData.fibres&&!m.material.isMeshBasicMaterial
      m.receiveShadow=detail&&m.material===cloth
    })
    wardrobe.set(key,root)
  }
  const copy=wardrobe.get(key).clone()
  hinge(copy)
  return copy
}
// Sculpting a character takes a quarter of a second, and copying one next to
// nothing. The town holds most of them from the start. The last few wait
// indoors or in the cities. Hand them to whoever has time for them.
const atOnce=job=>job()
export function dressCast(soon=atOnce,later=soon){
  for(const [kind,trade] of [['owl','inn'],['rabbit','bakery'],['cat','clockworks'],['mouse',''],['rabbit','']])
    soon(()=>{model(kind,trade,true)})
  // The kit of the whole town is a few hundred small shapes. Everyone who
  // carries a watch carries the same watch.
  const kit=[...everyKit]
  for(const kind of Object.keys(pelts))for(const style of Object.keys(pins))kit.push('pin/'+style+'/'+kind)
  for(let i=0;i<kit.length;i+=8)later(()=>kit.slice(i,i+8).forEach(kitted))
}
const dyes=new WeakMap()
// A dye must leave the shape attributes in common. The rig packer can
// then share their buffers, indices and joint weights across outfits too.
function recolour(base){
  const own=new T.BufferGeometry()
  for(const [name,attr] of Object.entries(base.attributes))own.setAttribute(name,name==='color'?attr.clone():attr)
  own.setIndex(base.index);own.morphAttributes=base.morphAttributes
  return own
}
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
      const tint=recolour(base),c=tint.attributes.color,color=rgb(0xffffff)
      for(const {start,count,materialIndex} of base.groups)tint.addGroup(start,count,materialIndex)
      tint.setDrawRange(base.drawRange.start,base.drawRange.count)
      for(let i=0;i<c.count;i++){
        // A waistcoat stays close to linen. It would turn lime green beside a
        // coat that only went from blue to violet.
        const linen=base.attributes.uv?.getX(i)>=8
        color.fromBufferAttribute(c,i).offsetHSL(offsets[variant]*(linen?.16:1),.013,.015)
        c.setXYZ(i,color.r,color.g,color.b)
      }
      options.set(variant,tint)
    }
    m.geometry=options.get(variant)
  })
}
const furs=new WeakMap()
// Colour the coat of one person. The hair and the undercoat it grows from are
// shapes shared by the whole species, so only the colours are new.
function dyeFur(root,kind,{coat,marks}){
  const [guard,under,,,,cream]=pelts[kind],dye=dyeing(kind,coat,[guard,under,cream]),mark=marking[marks]
  if(!dye&&!mark)return
  const pale=rgb(cream).lerp(rgb(0xffffff),.25),deep=rgb(guard).multiplyScalar(.55),color=rgb(0xffffff)
  if(dye){dye(deep)}
  const key=coat+'/'+marks
  root.traverse(m=>{
    if(!m.isMesh||m.material!==skin&&m.material!==pelt&&m.material!==fibres)return
    const joint=m.parent.name
    if(!/^(head|ear|tail|fore|shoe|brow|far)/.test(joint))return
    const base=m.geometry
    if(!furs.has(base))furs.set(base,new Map())
    const options=furs.get(base)
    if(!options.has(key)){
      const own=recolour(base),{position:p,color:out}=own.attributes
      for(let i=0;i<out.count;i++){
        color.fromBufferAttribute(out,i)
        const shade=Math.min(1.25,(.3*color.r+.59*color.g+.11*color.b)*1.9+.28)
        dye?.(color)
        const f=mark?mark(joint,p.getX(i),p.getY(i),p.getZ(i)):0
        // Blend towards the marking by how light the fur already was, or the
        // shadows under the brow and jaw would be painted over.
        if(f)color.lerp(target.copy(f>0?pale:deep).multiplyScalar(shade),Math.min(1,Math.abs(f)))
        out.setXYZ(i,color.r,color.g,color.b)
      }
      options.set(key,own)
    }
    m.geometry=options.get(key)
  })
}
const target=new T.Color()
const pins={
  gear(pin){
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
  },
  shell(pin){
    for(let i=-3;i<=3;i++){
      const a=.336*i
      bead(pin,i%2?0x6ab9d0:0xe2c4ee,.037*Math.sin(a),.035*Math.cos(a),-.004,.013,.046,.01).rotation.z=-a
      bead(pin,gold,.079*Math.sin(a),.079*Math.cos(a),0,.006)
    }
    bead(pin,0xffefdf,0,0,.012,.026)
    bead(pin,0xfffcf7,-.009,.01,.035,.006)
    jewel(pin,0,-.036,.019,.012,.019,0x95ffe9)
  },
  blossom(pin){
    for(let i=0;i<6;i++){
      const a=i*tau/6
      bead(pin,i%2?0xffb3ab:0xfa8aa6,.041*Math.cos(a),.041*Math.sin(a),0,.017,.039,.016).rotation.z=a-Math.PI/2
    }
    bead(pin,gold,0,0,.013,.021)
  },
  feather(pin,kind){
    for(let i=0;i<3;i++){
      const a=i*.55
      bead(pin,gold,-.012-.023*i,.042*Math.cos(a),0,.012,.043,.009).rotation.z=a+.087
    }
    jewel(pin,0,0,.013,.026,.044,pelts[kind][4])
  }
}
const kitted=kitmaker({part,piece,bead,line,jewel,skin,enamel,luminous,pin(at,style,kind){
  // Keep the second adornment clear of the flower worn on the left.
  const flower=kind==='mouse'||kind==='moth'
  const pin=at('pin',flower?.345:-.338,flower?.149:.156,.248)
  // A short stem goes into the hair. Seat the separate petals on a
  // backing disk so the fastening still reads from the side.
  piece(pin,'post',0x653e4b,0,0,-.069,.017,.127,.017,enamel).rotation.x=Math.PI/2
  bead(pin,gold,0,0,-.016,.046,.043,.014,enamel)
  pins[style](pin,kind)
}})
function wear(root,item){
  for(const {joint,on,spot,geometry} of kitted(item)){
    let g=root.getObjectByName(joint)
    if(!g){
      g=part(root.getObjectByName(on),joint,...spot)
      g.scale.setScalar(/^(tool|puff)/.test(joint)?.001:1)
    }
    const m=mesh(g,geometry,trinket)
    m.userData.rigid=true;m.receiveShadow=true
  }
}
// The few lit gems of a costume can go in the same draw as the kit.
const glows=new WeakMap()
function shareGlow(o){
  if(o.name==='lantern'||o.name==='tea')return
  if(o.material===luminous&&o.userData.rigid){
    if(!glows.has(o.geometry)){
      const g=new T.BufferGeometry(),{attributes}=o.geometry
      for(const [name,attr] of Object.entries(attributes))g.setAttribute(name,attr)
      g.setIndex(o.geometry.index)
      g.setAttribute('uv',new T.BufferAttribute(new Float32Array(attributes.position.count*2).map((_,i)=>i%2),2))
      glows.set(o.geometry,g)
    }
    o.geometry=glows.get(o.geometry);o.material=trinket;o.receiveShadow=true
  }
  o.children.forEach(shareGlow)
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
  wear(root,'pin/'+(city===1?'gear':city===2?'shell':variant===1?'blossom':'feather')+'/'+kind)
  root.getObjectByName('pin').rotation.y=kind==='mouse'||kind==='moth'?.56:-.52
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
const {max,min,abs,sin,cos,sqrt}=Math
// How far each of them reaches to the sides and how tall it stands, for the
// lens. A moth takes its wings along and hovers.
const reach={owl:[.6,1.7],otter:[.66,1.62],cat:[.6,1.64],moth:[.95,2.02,.3],rabbit:[.6,2],mouse:[.6,1.62]}
// What a resident is saying, wherever the words come from.
function wordsOf(p,own){
  const d=p.voyage?.panel,person=p.visits?.speaking
  return p.portrait&&p.visits?.dialog?.line||d?.lines?.[d.index]?.[1]||person?.line||own
}
// A line in the corner of the screen starts with the name of whoever says it.
const quoted=(text,name)=>name&&text?.startsWith(name+'  ·  ')?text.slice(name.length+5):null
export function resident(parent,kind,x,y,z,size=1,{trade='',variant=0,detail=true,city=0,role=trade,who=''}={}){
  const moth=kind==='moth',owl=kind==='owl',otter=kind==='otter',rabbit=kind==='rabbit',mouse=kind==='mouse'
  const root=model(kind,trade,detail),job=jobOf(who,role),own=outfit(who,kind,job,variant+3*city)
  tailor(root,variant,kind,city)
  dyeFur(root,kind,own)
  root.traverse(m=>{if(m.material===cloth)m.material=bolt(own)})
  own.kit.forEach(item=>wear(root,item))
  shareGlow(root.getObjectByName('body'))
  root.position.set(x,y,z);root.scale.setScalar(size);parent.add(root)
  // At the rail she looks about from where the inn stood in the last picture.
  if(owl&&!trade)root.userData.awake=true
  const shade=(!owl||trade)&&shadow(root,0,.022,0,1.44,1.13,.57,undefined,true)
  const pavement=shade&&!trade&&streetPlane(root,size,shade)
  const part=name=>root.getObjectByName(name)
  const body=part('body'),torso=part('torso'),head=part('head'),mouth=part('smile'),lips=part('lips'),prop=part('lantern')||part('tea')
  const tail=['tail','tail.1','tail.2'].map(part).filter(Boolean)
  const sides=[-1,1].map(s=>({
    s,eye:part('eye'+s),brow:part('brow'+s),arm:part('arm'+s),fore:part('fore'+s),shoe:part('shoe'+s),
    ear:part('ear'+s),tips:['ear'+s+'.1','ear'+s+'.2'].map(part).filter(Boolean),
    wing:part('wing'+s),flex:part('wing'+s+'.1'),hind:part('hind'+s),trail:part('hind'+s+'.1')
  }))
  const plume=['plume','plume.1'].map(part).filter(Boolean),toque=part('toque')
  // A texture transform lets the eyelids close over a fixed iris. Share the
  // painted source but keep each pair's gaze independent of its neighbours.
  const {material:glass,seen}=eyeglass(part('cornea1').material.map.clone(),sockets[kind]??sockets.others)
  const gaze=glass.map
  for(const {s} of sides)part('cornea'+s).material=glass
  const far=!trade&&!rabbit&&!mouse?distanceRig(kind):null
  if(far){
    tailorDye(far,variant+3*city)
    dyeFur(far,kind,{coat:own.coat,marks:''})
    root.add(far)
    far.visible=false
    if(moth)for(const side of sides)side.fold=far.getObjectByName('wing'+side.s)
  }
  const shaft=part('shaft'),lamp=part('lamp'),hand=v(),sole=v(),tip=v(),spot=v()
  const round=v(.53,.43,.45),upright=new T.Quaternion(),grip=new T.Quaternion(),pose=new T.Euler(0,0,0,'YXZ')
  const hung=['sash','trail','satchel','keys','loupe'].map(part),[sash,trail,satchel,keys,loupe]=hung
  const toolA=part('toolA'),toolB=part('toolB'),puff=part('puff'),page=part('page')
  const tools=[[0,toolA],[1,toolB]].filter(([,tool])=>tool)
  const steam=part('steam'),light=part('lamp-light')
  if(light)light.material=light.material.clone()
  const phase=x*.317+z+variant*2.755+city*1.65
  const hairs=[]
  root.traverse(m=>{if(m.userData.fibres)hairs.push(m)})
  queueRig(body,{prop,hairs,height:1,radius:1.8})
  if(prop)queueRig(prop,{height:.12,radius:1.45})
  body.rotation.order=head.rotation.order='YXZ'
  for(const {arm,fore} of sides)arm.rotation.order=fore.rotation.order='YXZ'

  const act=performer({kind,role:job,seed:phase}),feet=footwork()
  const [wide,high,low=0]=reach[kind],there=presence(root,{radius:wide*size,core:.48*size,low:low*size,high:high*size})
  // Its shadows stay. They tell that somebody is still standing there.
  if(shade)shade.userData.stays=true
  // Ears, feathers and hats answer quickly, tips and tails take their time.
  const crisp=straggler(17,.4,.2*size),loose=straggler(9.5,.3,.3*size),behind=straggler(8,.36,.3*size),swinging=straggler(10,.16,.3*size)
  const see={distance:99,yaw:0,pitch:0,talking:false,line:null,carry:false,pace:0,portrait:false,arrived:false,served:false,dance:false,quiet:false,clock:0}
  let last=null,hover=1,carry=0,holding=0,voice=0,spin=0,flap=phase*8.07,tall=1,flutter=0,orders=null,heard=null,said=null,until=0
  // From the frame of the model out to the world, by the root alone.
  let cs=1,sn=0
  function outside(q){
    const sx=q.x,sz=q.z
    q.x=root.position.x+size*(cs*sx+sn*sz)
    q.z=root.position.z+size*(cs*sz-sn*sx)
    q.y=root.position.y+size*q.y
    return q
  }
  function late(lag,out){
    return out.set(cs*lag.x-sn*lag.z,lag.y,sn*lag.x+cs*lag.z).divideScalar(size)
  }
  // Short arms, large heads. A paw that would end up inside the cheek slides
  // out along the fur until it only touches, and takes its sleeve along.
  function rest(arm,fore,share){
    hand.set(0,-.121,.056).applyQuaternion(fore.quaternion).add(fore.position).applyQuaternion(arm.quaternion).add(arm.position)
      .sub(head.position).applyQuaternion(grip.copy(head.quaternion).invert())
    hand.y-=.03
    spot.copy(hand).divide(round)
    const near=spot.length()
    if(near>1||near<.01)return
    spot.divide(round).divideScalar(near)
    spot.multiplyScalar(share*min(.24,(1-near)/spot.length())/spot.length())
    arm.position.add(spot.applyQuaternion(head.quaternion))
  }
  // Callers that move the root need not say how fast. The gait is read from
  // the ground it covers, so a paw is never out of step with the road.
  function animate(t,p,angle=0,talking=false,pace=0,gift=null){
    const gap=last===null?0:t-last,dt=min(.099,max(0,gap)),arrived=last===null||gap>.7
    if(p){
      const off=-angleDiff(root.rotation.y,angle)
      if(last===null||talking&&p.portrait&&!voice){root.rotation.y-=off;spin=0}
      else{
        // Ease into a turn and out of it again.
        const rate=talking?10.5:8.5,push=spin+rate*off,fall=Math.exp(-rate*dt),to=fall*(off+push*dt)
        spin=fall*(spin-rate*push*dt);root.rotation.y+=to-off
      }
    }
    last=t
    const aboard=owl&&!trade&&!p?.room&&p?.quest
    if(p?.heard!==heard){
      heard=p?.heard
      said=arrived?null:quoted(heard?.text,who||root.name||(aboard?'Orla':''))
      until=said?t+Math.min(5.8,speech(said).time+1.2):0
    }
    if(t>until)said=null
    talking=talking||!!said
    voice=talking?voice+dt:0
    const place=aboard?p.quest.inn:root.position
    const d2=p?.p?place.distanceToSquared(p.p):0
    const time=t+phase,breath=sin(time*2.05)
    if(arrived)feet.reset()
    const gait=feet(dt,root.position.x,root.position.z,root.rotation.y,size)
    if(moth)flap+=dt*(7.6+2.4*min(1.5,gait.pace)+5*max(0,flutter))
    const beat=sin(flap)
    if(far){
      const distant=!talking&&!p?.room&&d2>(far.visible?800:900)
      // A setup pose has no player yet. Leave the hidden model attached
      // until its surface variants have been prepared with the near rig.
      if(p||far.visible)showBranch(root,far,distant)
      showBranch(root,body,!distant)
      if(far.visible){
        far.position.y=moth?.34+.11*sin(time*2.53)-.02*beat:.007*breath+.05*gait.bob
        far.rotation.set(.05*gait.ahead,far.rotation.y,.07*gait.roll)
        if(moth)for(const side of sides)side.fold.rotation.y=side.s*(.55+.42*beat)
        return root
      }
    }
    const ground=pavement&&!p?.room&&p?.quest?pavement():up
    for(const layer of hairs)layer.visible=d2<190

    // --- what there is to see and say
    const quest=p?.quest
    see.distance=p?.p?sqrt(d2):99
    if(p?.portrait){see.yaw=0;see.pitch=.08}
    else if(p?.p){
      let facing=root.rotation.y,tx=p.p.x-root.position.x,ty=p.p.y+1.22-root.position.y-size*(1.14+(moth?.34:0)),tz=p.p.z-root.position.z
      if(aboard){
        const e=root.matrixWorld.elements
        facing=Math.atan2(e[8],e[10]);tx=p.p.x-e[12];ty=p.p.y+1.2-e[13]-1.4;tz=p.p.z-e[14]
      }
      see.yaw=angleDiff(facing,Math.atan2(tx,tz));see.pitch=Math.atan2(ty,max(.6,Math.hypot(tx,tz)))
    }
    see.talking=talking;see.line=talking?said||wordsOf(p,animate.line):null
    see.carry=!!gift;see.pace=gait.pace;see.portrait=!!p?.portrait;see.arrived=arrived;see.clock=t
    see.served=orders!==null&&!arrived&&!gift&&!!trade&&p?.visits?.done?.size>orders
    orders=p?.visits?.done?.size??null
    see.quiet=quest?.stage==='music'
    // The night of the festival belongs to the quarter that hosts it, and the
    // rest of Vesper joins in for a few bars at a time.
    see.dance=!city&&!p?.room&&quest?.stage==='open'&&(hosts(quest,root.position)||(t/13+phase)%3<1)
    const now=act(dt,time,see),X=now.x
    flutter=X[at.wings]
    hover=damp(hover,p?.portrait?.32:1,6,dt)
    const posed=(1-hover)/.68
    // Both arms close round a parcel. They start gently, like everything else.
    holding=T.MathUtils.clamp(holding+(gift?dt:-dt)/.36,0,1);carry=smooth(holding,0,1)

    // --- the body
    const lively=gait.lively,sway=X[at.sway],rise=X[at.rise],bank=T.MathUtils.clamp(-gait.turn*gait.ahead*.035,-.16,.16)
    const hopping=max(0,rise-.075)
    const lift=moth?.34+.11*hover*sin(time*2.53)-.022*beat*(1-.6*posed):0
    tall=T.MathUtils.clamp(1+X[at.squash]+(moth?.012*beat:.062*(gait.bob-.42)*lively),.82,1.2)
    body.position.set(-sway-.022*gait.roll,lift+rise+.052*gait.bob,X[at.push])
    body.rotation.set(X[at.lean]+(moth?.2:.085)*gait.ahead+.012*gait.push,X[at.twist]+.2*gait.stride,X[at.tilt]+.055*gait.roll+bank)
    torso.scale.set(1/sqrt(tall),tall,1/sqrt(tall))
    // A completed order travels with both paws. Ease the parcel into a
    // cradled pose and put the keeper's usual accessory away.
    if(gift){
      if(gift.parent!==body)body.add(gift)
      gift.position.set(0,.524+.012*breath-.091*(1-carry)+.668*(tall-1),.534)
      gift.rotation.z=.042*sin(time*2.41)
      gift.scale.setScalar(max(.01,smooth(holding,0,.7)))
    }
    // The head rides level through a stride and counters most of the twist.
    head.position.set(0,1.116+X[at.neck]+.78*(tall-1)-.016*lively*gait.bob,.024)
    head.rotation.set(X[at.nod]-(moth?.15:.05)*gait.ahead,X[at.look]-.17*gait.stride,X[at.cock]-.045*gait.roll-.7*bank)

    // --- whatever is loose is late
    cs=cos(root.rotation.y);sn=sin(root.rotation.y)
    outside(tip.set(0,.34,0).applyQuaternion(head.quaternion).add(head.position).applyQuaternion(body.quaternion).add(body.position))
    late(crisp(dt,tip,arrived),spot)
    const cx=spot.x,cy=spot.y,cz=spot.z
    late(loose(dt,tip,arrived),spot)
    const lx=spot.x,ly=spot.y,lz=spot.z
    outside(tip.set(0,.34,-.3).applyQuaternion(body.quaternion).add(body.position))
    late(behind(dt,tip,arrived),spot)
    const tx=spot.x,ty=spot.y,tz=spot.z
    // Its shadow stays as it is while the distant figure stands in.
    if(shade)shade.scale.setScalar(T.MathUtils.clamp(1-1.5*hopping-(moth?.35*(lift-.34):0),.6,1.1))
    // What follows only shows on the outside and starts afresh each time, so it
    // can wait until somebody looks. But a lamp on a staff swings on.
    if(!shaft&&!owl&&!arrived&&p?.p&&!p.room&&!p.portrait&&!noticed(root.position,size,.5+2.8*size)){
      fade(dt,p,talking,arrived)
      return root
    }

    // --- the face
    const joy=T.MathUtils.clamp(X[at.joy],0,1)
    const shut=(1-joy)*(1-(1-now.blink)*(1-T.MathUtils.clamp(X[at.lids]+max(0,-now.gazeY-.13)*.8,0,.97)))
    const aperture=1-joy-shut
    gaze.repeat.set(1,aperture)
    gaze.offset.set(T.MathUtils.clamp(-now.gazeX*.34,-.112,.112),.43*(1-aperture)+T.MathUtils.clamp(-now.gazeY*.32,-.08,.08))
    seen.open.value=aperture;seen.pupil.value=T.MathUtils.clamp(1+.3*X[at.pupil],.82,1.24)
    const open=max(now.open,min(1.2,X[at.gape])),purse=T.MathUtils.clamp(X[at.purse]+now.round*now.open,-.5,1.1),smile=X[at.smile]
    if(owl){
      mouth.position.y=-.153-.052*open;mouth.rotation.x=.34*open
    }else{
      mouth.scale.set(1.02-.36*purse+.1*smile,.075+1.06*open,1)
      mouth.position.y=-.153-.007*open
      lips.scale.set(1.01-.2*purse+.055*smile,1+.42*smile-.3*purse,1)
    }
    for(const {s,eye,brow,arm,fore,shoe,ear,tips,wing,flex,hind,trail} of sides){
      const A=s<0,raise=X[A?at.raiseA:at.raiseB],out=X[A?at.outA:at.outB],turn=X[A?at.turnA:at.turnB]
      for(const lid of eye.children){lid.morphTargetInfluences[0]=shut;lid.morphTargetInfluences[1]=joy}
      if(brow){
        const frown=X[at.frown]
        brow.position.y=X[A?at.browA:at.browB]-.01*frown-.008*shut+.006*joy
        brow.rotation.z=s*(.014-.055*frown+.5*(X[A?at.browA:at.browB]))
      }
      // Positive folds an ear back and lets it droop. The rabbit's never cross.
      const fold=X[A?at.earA:at.earB]
      let droop=(rabbit?.06:0)+.42*fold-1.5*ly+s*2.1*cx
      if(rabbit)droop=max(0,droop)
      ear.rotation.set(2.3*cz-.62*fold+.4*cy,s*.5*X[at.earTurn],-s*droop)
      for(let k=0;k<tips.length;k++){
        // The upper joints keep going after the root has stopped.
        const soft=(rabbit?1:moth?.8:.5)*(1+.5*k),{rotation}=tips[k]
        rotation.set(soft*(2.6*lz+.9*ly-.55*fold)-(rabbit?.06:0),rotation.y,soft*(-2.4*lx-s*.32*fold+s*.9*ly))
      }

      // --- arms. A paw that crosses the chest brings its shoulder with it.
      const free=A||!prop,easy=lively*(free?.52:.1)
      const swing=raise-s*easy*gait.stride+.18*lively*free
      const cross=smooth(swing,.6,1.8)*smooth(turn,.3,.95)
      // Each write to a rotation works out its quaternion, so write it once.
      let armX=-(free?.232:.173)-swing,armY=-s*turn,armZ=s*(.245+out*(free?1:.8)+(!free&&otter?.16:0)+.06*lively+1.2*max(0,-ly))
      let foreX=-X[A?at.bendA:at.bendB]-.25*easy*max(0,-s*gait.stride)-.2*lively*free+1.1*cz,foreZ=s*X[A?at.wagA:at.wagB]-.8*cx
      arm.position.set(s*(.312-.05*cross),.668*tall+.03*cross,.019+.17*cross+X[A?at.reachA:at.reachB])
      if(carry>.001){
        armZ=T.MathUtils.lerp(armZ,s*.145,carry)
        armX=T.MathUtils.lerp(armX,-.762-.034*breath,carry)
        armY*=1-carry
        arm.position.x=T.MathUtils.lerp(arm.position.x,s*.312,carry)
        arm.position.z=T.MathUtils.lerp(arm.position.z,.117,carry)
        foreX*=1-carry;foreZ*=1-carry
      }
      arm.rotation.set(armX,armY,armZ);fore.rotation.set(foreX,0,foreZ)
      if(raise>.9)rest(arm,fore,1-carry)

      // --- paws and wings
      if(moth){
        shoe.position.set(s*.17,.1+.014*sin(time*2.5+s)+.35*ty,-.012+.5*tz)
        shoe.rotation.set(.58+1.9*tz+.08*sin(time*1.9+s),0,s*.05-1.4*tx)
        // In a portrait the wings frame the face: held wider, on a softer beat.
        const spread=X[at.spread]+.26*posed,reach=(.42-.15*posed)*(1+.2*X[at.wings])
        wing.rotation.set(.12*cos(flap),s*(.55-spread+reach*beat),s*(.05*cos(flap)+.6*ty)-.1*gait.roll)
        // Air holds the edge back, so every stroke ends with a flick.
        flex.rotation.y=-s*.42*reach*2.1*cos(flap-.35)
        hind.rotation.y=s*.62*reach*(sin(flap-.75)-beat)
        trail.rotation.y=-s*.36*reach*2*cos(flap-1.2)
      }else{
        const f=gait.feet[A?0:1],tap=X[A?at.tapA:at.tapB],up=f.lift+hopping*1.35
        // Work in the frame of the pavement, then take out whatever the body
        // does, so that no nod or sway can lift a planted sole.
        const pitch=f.pitch-.55*tap+.5*min(.3,hopping*3)
        const level=clearance(pitch)+up
        spot.set(f.x,(level-ground.x*f.x-ground.z*f.z)/ground.y,f.z)
        upright.copy(body.quaternion).invert()
        shoe.position.copy(spot).sub(body.position).applyQuaternion(upright)
        shoe.quaternion.setFromUnitVectors(sole.set(0,1,0),ground).premultiply(upright)
        shoe.quaternion.multiply(grip.setFromEuler(pose.set(pitch,f.yaw,0)))
      }
    }
    for(let k=0;k<tail.length;k++){
      const late=1+.55*k,wave=X[at.tail]*(k?.62:.8)
      tail[k].rotation.set((k?.5:.7)*X[at.curl]+2.1*late*ty+.045*sin(time*1.77-k*.9)+(k?0:.2*lively),
        wave*(k?cos(k*1.1):1)+.11*sin(time*2.21-k*1.05)-2.2*late*tx+(k?0:-.24*gait.stride),.07*cos(time*1.77-k))
    }
    if(plume.length){
      plume[0].rotation.set(1.7*cz,0,-1.7*cx);plume[1].rotation.set(3.4*lz+.05*sin(time*2.3),0,-3.4*lx+1.6*ly)
    }
    // Scarf ends, straps and keys have weight. They swing against the hips.
    if(sash)sash.rotation.set(-1.9*tz+.06*sin(time*1.9)-.5*X[at.lean],0,2.2*tx-.05*sin(time*1.3))
    if(trail)trail.rotation.set(-2.1*tz+.16*lively+.05*sin(time*1.6),0,2.2*tx)
    if(satchel)satchel.rotation.set(-1.3*tz,0,1.1*tx+.1*gait.roll)
    if(keys)keys.rotation.set(-2.6*tz,0,2.8*tx+.16*gait.roll)
    if(loupe)loupe.rotation.set(-2.2*tz-X[at.lean],0,2.6*tx)
    // Things for a moment come out of a pocket as the paw goes by.
    if(toolA)toolA.scale.setScalar(max(.001,(1-carry)*min(1.12,X[at.tool])))
    if(toolB)toolB.scale.setScalar(max(.001,(1-carry)*min(1.12,X[at.gadget])))
    for(const [i,tool] of tools)if(tool.scale.x>.01){
      // Level for whoever is reading it, whatever the arm is up to.
      const {arm,fore}=sides[i]
      tool.quaternion.copy(body.quaternion).multiply(arm.quaternion).multiply(fore.quaternion).invert()
      if(i)tool.quaternion.multiply(grip.setFromEuler(pose.set(-.42,0,0)))
    }
    if(page)page.rotation.z=T.MathUtils.clamp(X[at.page],0,1)*2.82+.16
    if(puff){
      const f=max(0,X[at.puff])
      puff.scale.set(max(.001,.5*f+.5*f*f),max(.001,.3+f)*min(1,f*3)+.001,max(.001,.5*f+.4*f*f));puff.position.y=.52+.07*f;puff.rotation.y=time*.7
    }
    if(toque)toque.rotation.set(1.5*lz,0,.181-1.7*lx),toque.scale.y=T.MathUtils.clamp(1+2.2*ly,.86,1.16)

    if(prop){
      prop.visible=!gift
      if(steam){
        steam.rotation.y=time*1.7
        steam.scale.y=1+.14*sin(time*2.93)
      }
      if(light)light.material.opacity=.68+.062*sin(4.3*time)+.027*sin(13.7*time)
      // Counter the shoulder, elbow and torso to keep tea level and the
      // street lantern upright even through the walking cycle.
      const {arm,fore}=sides[1]
      grip.copy(arm.quaternion).multiply(fore.quaternion)
      hand.copy(prop.position).applyQuaternion(fore.quaternion).add(fore.position).applyQuaternion(arm.quaternion).add(arm.position)
        .applyQuaternion(body.quaternion).add(body.position)
      prop.quaternion.copy(upright.copy(body.quaternion).multiply(grip)).invert()
      if(shaft){
        // Leaning on it, he plants the ferrule. To carry the light higher he
        // takes the whole staff along, and on a walk it swings with each step.
        const carried=T.MathUtils.clamp(X[at.staff],0,1),high=hand.dot(ground)/ground.y
        shaft.scale.y=max(.05,high-carried*max(.03,high-.45)-.05*gait.bob)
        prop.quaternion.multiply(grip.setFromEuler(pose.set(.16*carried,0,0)))
        outside(tip.copy(hand).addScaledVector(up,.7))
        late(swinging(dt,tip,arrived),spot)
        lamp.rotation.set(1.5*spot.z,0,-1.5*spot.x)
      }else{
        const drink=smooth(X[at.raiseB],1.05,1.55)
        prop.quaternion.multiply(grip.setFromEuler(pose.set(-.62*drink,0,0)))
      }
    }
    if(!aboard)fade(dt,p,talking,arrived)
    return root
  }
  function fade(dt,p,talking,arrived){
    if(!p?.lens)return
    // In a portrait the lens is on whoever is speaking instead of Nyx.
    // The lens lingers there a moment after the last word, and
    // whoever spoke it stays whole for as long.
    const portrait=p.portrait&&roomCast[p.sitter]
    const sitting=portrait&&Math.hypot(portrait.x-root.position.x,portrait.z-root.position.z)<.5
    there(dt,p,root.position,sitting||talking&&p.framed===animate.stand,arrived,portrait||p.p)
  }
  // `stand` is the very vector that the camera frames when this one talks.
  return Object.assign(animate,{root,presence:there.out,stand:root.position,perform:act.cue,line:'Good evening! Mind the lamps, and do look up now and then.'})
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
    hang.push({g,light,swing:.04})
  }
  let last=null
  return (t,camera,s)=>{
    // On the first frame, or on a clock set back, they hang as they should.
    const afresh=last===null||t<last,dt=afresh?0:Math.min(.1,t-last);last=t
    hang.forEach((bell,i)=>{
      const {g,light}=bell,playing=s.quest.stage==='music'&&s.quest.beat===i,arc=playing?.322:.04
      // A struck bell swings out from where it hangs and dies away slowly.
      bell.swing=afresh?arc:T.MathUtils.damp(bell.swing,arc,playing?12:2.6,dt)
      g.rotation.z=bell.swing*Math.sin(6.8*t+i)
      light.material.opacity=playing?1:.154
    })
  }
}
const passers=residents().slice(0,6).map(r=>r.name)
// Port residents stroll between shop fronts, independent of the quest.
// Keep these in the same order as residents() in places.js. Each has
// enough clearance for wings, a tail or Skiff's lantern, even if a
// neighbour stops to talk in the middle of a walk.
export const walks=[
  [-18,-51.54,3.6,.64,'cat'],[-17.8,-54.49,2.8,.68,'otter'],
  [16,-60.89,1.68,.91,'moth'],[10.2,-29.47,1.76,.74,'cat'],
  [7.2,4.3,2.36,.84,'moth'],[-5.4,-13.4,3,1,'moth']
]
// Whether a place lies in the quarter where tonight's festival is held.
const hosts=(quest,place)=>place.distanceToSquared(berths[quest.berth].p)<400
export function citizens(context){
  const {scene,updates}=context
  updates.push(carillon(context))
  // Each has a job and a view to go with it: Pip minds the pond, Cato keeps an
  // eye on the plaza from beneath the rails and Nell watches the lagoon. They
  // turn round for Nyx.
  for(const [who,point,kind,role,view] of [
    ['Pip',pip,'otter','lamplighter',[-4.5,2]],['Cato',conductor,'cat','conductor',[9,-52]],['Nell',nursery,'moth','nursery',[28,-10]]
  ]){
    const update=resident(scene,kind,...point.toArray(),1.11,{who,role}),delta=v()
    update.stand=point
    const post=Math.atan2(view[0]-point.x,view[1]-point.z)
    let met=false
    updates.push((t,camera,s)=>{
      const near=delta.subVectors(s.p,point).lengthSq()
      met=near<(met?81:64)
      const talking=kind==='cat'?s.quest.trip?.phase==='approach':kind==='otter'&&s.quest.stage==='intro'
      update(t,s,met?Math.atan2(delta.x,delta.z):post+.2*wander(t*.13,point.x),talking&&near<14)
    })
  }
  walks.forEach(([x,z,a,b,kind],i)=>{
    const animate=resident(scene,kind,x,elevation(x,z),z,.83,{detail:false,variant:1+i%2,who:passers[i]})
    const root=animate(0,null),walk=stroll({x,z,a,b,seed:i+.37})
    let last=0
    updates.push((t,camera,s)=>{
      const local=s.visits?.locals?.[i]
      animate.stand=local?.p
      const speaking=!!local&&s.visits.speaking===local
      const dt=Math.min(.1,t-last)
      last=t
      // Near the festival a walk is mostly an excuse to stop and dance.
      const dancing=s.quest.stage==='open'&&hosts(s.quest,root.position)&&(t/11+i*.41)%1<.64
      const at=walk(dt,speaking||dancing,s,root.position.y),dx=s.p.x-at.x,dz=s.p.z-at.z
      root.position.set(at.x,elevation(at.x,at.z),at.z)
      // Somebody who has stopped to look about turns to whoever comes by.
      const facing=speaking||at.met||at.resting&&dx*dx+dz*dz<30?Math.atan2(dx,dz):at.heading
      animate(t,s,facing,speaking)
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
