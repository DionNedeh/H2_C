import * as T from 'three'
import {joint,mesh,sweep,rgb,random,texture} from './art.js'
import {batchRig,latitudes,profile} from './groom.js'
import {v,tau} from './motion.js'

const smooth=T.MathUtils.smoothstep
// Station along the backbone, half-width, half-height and height of the keel.
// The pleats, mouth, irises and luminous constellations share this surface.
const form=[
  [-2.166,.002,.002,.04],[-2.053,.122,.119,.04],[-1.673,.167,.181,.059],[-1.223,.286,.309,.07],
  [-.672,.471,.435,.052],[-.279,.593,.559,.028],[.351,.668,.619,.023],
  [.792,.643,.551,.054],[1.256,.565,.465,.07],[1.601,.43,.327,.038],
  [1.788,.259,.178,-.008],[1.868,.085,.065,-.052],[1.881,.003,.004,-.068]
]
function flank(z,angle,side=1,rise=0){
  const [width,height,center]=profile(form,z)
  return v(side*(width+rise)*Math.sin(angle),center-(height+rise)*Math.cos(angle),z)
}
const midnight=0x113477,azure=0x37c2e8,snow=0xc2f3ff
const ink=0x0c143c,teal=0x2786b6
const skin=new T.MeshStandardMaterial({vertexColors:true,roughness:.49,emissive:0x061830})
const light=new T.MeshBasicMaterial({vertexColors:true})
const smile=z=>1.397-.176*smooth(z,.79,1.65)+.084*smooth(z,1.62,1.874)
let coat
function whaleBody(body,adult){
  const shape=latitudes(adult?48:35,adult?34:28,(t,a)=>{
    const z=-2.166+t*4.047,c=Math.cos(a)
    const high=smooth(-c,-.06,.76)
    const cheek=smooth(z,-1.21,.759)
    const wave=.055*Math.sin(5*z+.7*Math.cos(8*a))+.033*Math.sin(10*z)
    const line=(1-smooth(z,.691,1.612))*(.076+wave)+Math.cos(smile(z))
    const color=rgb(adult?midnight:0x4b3d97).lerp(rgb(0x17386e),high)
    color.lerp(rgb(0x3976bd),.42*(1+Math.sin(z*3.09+2.95*c))*(1-high))
    color.lerp(rgb(azure),.45*Math.exp(-((c-line+.12)**2)*27))
    color.lerp(rgb(0x96e6f8),smooth(c,line-.007,line+.16)*(.5+.5*cheek))
    color.lerp(rgb(snow),smooth(c,.42,1)*cheek)
    color.multiplyScalar(1+.079*Math.sin(a*8+z*4)*Math.sin(z*7.12))
    return [flank(z,a),color]
  })
  // One arc per side, one set of maps for the pod. Fold the saddle at the
  // spine and keel so neither the markings nor the normals need a seam.
  const uv=shape.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getY(i),1-Math.abs(uv.getX(i)*2-1))
  if(!coat){
    const map=texture(512,pleats),emissiveMap=texture(1024,chart)
    map.anisotropy=emissiveMap.anisotropy=4
    coat=new T.MeshStandardMaterial({
      vertexColors:true,roughness:.42,map,emissive:0xffffff,emissiveIntensity:1.31,emissiveMap
    })
  }
  mesh(body,shape,coat)
}
function ribbon(g,path,radius,tint,mat=skin,steps=14){
  const radii=typeof radius==='number'?[radius*.18,radius,radius,radius*.19]:radius
  const c=typeof tint==='number'?()=>rgb(tint):tint
  return mesh(g,sweep(path,radii,1,5,steps,c),mat)
}
function bead(g,center,w,h,d,tint,mat=light){
  const shape=latitudes(5,8,(t,a)=>{
    const r=Math.sin(t*Math.PI)
    return [v(w*Math.sin(a)*r,-h*Math.cos(t*Math.PI),d*Math.cos(a)*r),rgb(tint)]
  })
  return mesh(g,shape,mat,...center.toArray())
}
function face(body,s){
  // The iris sits just above the smile, looking slightly forward along the orbit.
  const pupil=flank(1.107,1.616,s,.008)
  bead(body,pupil,.041,.094,.108,ink,skin)
  const offset=(x,y,z)=>pupil.clone().add(v(x*s,y,z))
  bead(body,offset(.025,-.004,.004),.027,.065,.071,0x69f8ff)
  bead(body,offset(.041,.007,.006),.018,.047,.047,ink)
  bead(body,offset(.062,.026,.017),.009,.017,.018,0xfff4df)
  const mouth=Array.from({length:15},(_,i)=>{
    const z=.68+1.198*(1-(1-i/14)**1.62)
    return flank(z,smile(z),s,.009)
  })
  ribbon(body,mouth,[.001,.009,.013,.012,.006],ink,skin,19)
  for(const [z,a,r] of [[1.39,1.541,.017],[1.499,1.566,.01],[1.472,1.682,.019],[.84,1.58,.014]]){
    bead(body,flank(z,a,s,.005),r,r,r*.97,0xe5fff4)
  }
}
// Filter the painted pleats and star charts with the skin. Free-standing
// threads here shimmered and sometimes disappeared into the moving flanks.
function pleats(c,n){
  c.fillStyle='#fff';c.fillRect(0,0,n,n)
  for(let i=0;i<8;i++){
    const y=504-22*i,x=94+i*27
    const wash=c.createLinearGradient(x,y,506,y)
    wash.addColorStop(0,'#fff');wash.addColorStop(.52,'#88b0dd');wash.addColorStop(1,'#cdebff')
    c.lineCap='round';c.strokeStyle=wash;c.lineWidth=5
    c.beginPath();c.moveTo(x,y+6)
    c.bezierCurveTo(x+85,y-7,399,y-6,506,y+14+i*1.5);c.stroke()
  }
}
function chart(c,n){
  const glow=c.createLinearGradient(0,573,0,1010)
  glow.addColorStop(0,'#061830');glow.addColorStop(1,'#214773')
  c.fillStyle=glow;c.fillRect(0,0,n,n)
  function stroke(points,color,width){
    c.strokeStyle=color;c.lineWidth=width;c.beginPath()
    points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke()
  }
  function star(x,y,r,tint){
    const aura=c.createRadialGradient(x,y,0,x,y,r*2)
    aura.addColorStop(0,tint);aura.addColorStop(.27,tint+'85');aura.addColorStop(1,tint+'00')
    c.fillStyle=aura;c.fillRect(x-r*2,y-r*2,r*4,r*4)
    c.fillStyle=tint;c.beginPath()
    for(let i=0;i<=8;i++){
      const a=tau*i/8,k=i%2?r*.32:r
      c.lineTo(x+Math.cos(a)*k,y+Math.sin(a)*k*1.68)
    }
    c.fill()
  }
  const rnd=random(225)
  for(let i=0;i<231;i++)star(50+rnd()*820,9+rnd()*493,1.2+4.1*rnd(),rnd()<.17?'#ffd8a3':'#329fc0')
  for(const [y,tilt,tint] of [[366,.36,'#9d794d'],[366,-.53,'#3aaed9']]){
    c.strokeStyle=tint;c.lineWidth=6.8
    c.beginPath();c.ellipse(527,y,92,38,tilt,0,tau);c.stroke()
  }
  const spine=[[64,517],[213,391],[287,465],[386,397],[453,275],[527,366],[649,279],[697,390],[759,340]]
  const branch=[[213,391],[289,216],[453,275],[481,146],[629,202],[649,279]]
  stroke(branch,'#34acdb',7.5);stroke(spine,'#6bd3f5',9)
  for(const [x,y] of branch)star(x,y,10,'#9ff4ff')
  for(const [i,[x,y]] of spine.entries()){
    const gold=i===5||i===1||i===7
    star(x,y,i===5?34:gold?22:16,gold?'#ffce80':'#c4fbff')
  }
}
// Each cross-section describes reach, lift, sweep, half-chord and thickness.
// Keep the roots embedded in the shoulder and tail through the full stroke.
const fluke=[
  [0,.003,-.052,.157,.08],[.29,.054,-.15,.286,.071],
  [.67,.167,-.359,.249,.048],[.961,.184,-.564,.115,.027],
  [1.087,.157,-.713,.002,.001]
]
const flipper=[
  [0,0,0,.154,.087],[.292,.044,-.031,.231,.091],
  [.69,-.033,-.283,.293,.061],[.963,-.057,-.652,.279,.046],
  [1.16,.03,-1.041,.163,.026],[1.235,.115,-1.307,.001,.001]
]
function foil(g,rows,s){
  const wing=latitudes(28,14,(t,a)=>{
    const x=rows.at(-1)[0]*t
    const [h,z,w,d]=profile(rows,x)
    const under=s*Math.sin(a),edge=Math.cos(a)
    const point=v(s*x,h-d*under+.035*t*edge,z+w*edge)
    const stripe=Math.exp(-(((t-.731+.057*edge)/.036)**2))
    const paint=rgb(midnight).lerp(rgb(teal),.45*t)
      .lerp(rgb(azure),smooth(t,.66,.99))
      .lerp(rgb(0xafe6ff),.68*smooth(under,-.07,.67))
      .lerp(rgb(0xf9cb8f),stripe*.85)
      .lerp(rgb(snow),.76*smooth(Math.abs(edge),.93,1)*smooth(t,.15,.8))
    return [point,paint]
  })
  mesh(g,wing,skin)
}
function skywhale(scene,scale,offset,adult){
  const body=joint(scene),tail=joint(body,0,.04,-1.917),flukes=joint(tail,0,0,-1.188)
  body.name=adult?'Vesper whale':'Vesper calf'
  body.scale.setScalar(scale)
  whaleBody(body,adult)
  const hue=(t,a)=>rgb(midnight).lerp(rgb(azure),smooth(-Math.sin(a),.12,1)*.76)
  mesh(tail,sweep([v(0,0,-1.32),v(0,.014,-1.192),v(0,.008,-.66),v(0,0,-.078),v(0,0,.134)],
    [.003,.095,.111,.133,.004],.89,16,19,hue),skin)
  // Dorsal fin sweeps back toward the flexible peduncle.
  mesh(body,sweep([v(0,.409,-.735),v(0,.569,-.835),v(0,.688,-1.015),v(0,.701,-1.163)],
    [.137,.086,.031,.001],1.487,12,14,t=>rgb(midnight).lerp(rgb(0x7ae7fa),t*t)),skin)
  const fins=[]
  for(const s of [-1,1]){
    face(body,s)
    foil(flukes,fluke,s)
    const fin=joint(body,.503*s,-.14,.375)
    foil(fin,flipper,s)
    fins.push(fin)
  }
  batchRig(body)
  const point=v(),tangent=v()
  return t=>{
    const a=t*.062+offset,phase=t*1.25+offset
    skyOrbit(point,a,adult)
    skyOrbit(tangent,a+.001,adult).sub(point)
    body.position.copy(point)
    body.rotation.set(-Math.atan2(tangent.y,Math.hypot(tangent.x,tangent.z)),
      Math.atan2(tangent.x,tangent.z),.117*Math.sin(a*2.17)+.044*Math.cos(phase*.5),'YXZ')
    tail.rotation.x=.227*Math.sin(phase)
    tail.rotation.y=.079*Math.cos(.69*phase)
    flukes.rotation.x=.327*Math.sin(phase-.87)
    fins.forEach((fin,i)=>{
      fin.rotation.z=(i?1:-1)*(.063+.306*Math.sin(phase*.54+.13*i))
      fin.rotation.x=.106*Math.cos(phase*.54)
    })
  }
}
// The wider route keeps the fins clear of the railway. The pod passes under
// the floating sea at Lotus Lagoon and rises over the western shallows.
function skyOrbit(point,a,adult){
  const x=58.7*Math.sin(a),z=-29-57.8*Math.cos(a)
  const east=smooth(x,-19,11)
  const y=20.51-3.22*east+(1.75-1.07*east)*Math.sin(3*a)
  return point.set(x,y-(adult?0:1.42),z)
}
export function whales(scene){
  const pod=[skywhale(scene,3.85,-.67,true),skywhale(scene,1.97,-1.095,false)]
  let phase=0,last=0
  return (t,s)=>{
    phase+=(t-last)*(s.quest.nursery?2.1:1);last=t
    pod.forEach(update=>update(phase))
  }
}
