import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {tau} from './motion.js'
import {joint,mesh,halo,texture,random} from './art.js'
import {luminousMap} from './lamplight.js'
import {turned,opal} from './turnery.js'

const brass=0xd08644,gold=0xffd788,ink=0x582951,cream=0xfff7c9
const colors=[0xff826a,0x72e9f1,0xffc54d]
const orbits=colors.map((color,i)=>({
  radius:.8+.169*i,color,
  tilt:new T.Quaternion().setFromEuler(new T.Euler(.5+i*1.43,.1+i*.38,i))
}))

// An enamel sky globe. The meridians close at the texture seam. One
// constellation for each quarter of the equator, repeated in the south.
function chart(){
  const shapes=[
    [[-58,12],[-38,-14],[-10,6],[11,-6],[43,9],[57,-24],[24,-10],[11,-6]],
    [[0,-31],[32,3],[0,32],[-32,3],[0,-31],[0,32],[19,43],[41,39]],
    [[-39,-20],[39,-20],[-34,23],[34,23],[-39,-20]],
    [[-53,-19],[-33,8],[-18,-14],[3,6],[22,-23],[38,11],[54,-13],[38,24],[-32,24],[-53,-19]]
  ]
  const map=texture(768,(c,w)=>{
    const h=w/2,rnd=random(463)
    const dusk=c.createLinearGradient(0,0,0,h)
    for(const [k,tint] of [[0,'#221640'],[.28,'#674bbb'],[.46,'#4c97c2'],[.54,'#669fce'],[.72,'#a566bb'],[1,'#381b56']])
      dusk.addColorStop(k,tint)
    c.fillStyle=dusk;c.fillRect(0,0,w,h)
    c.fillStyle='#fff5e6'
    for(let i=0;i<540;i++){
      const x=w*rnd(),y=h*(.5+Math.asin(2*rnd()-1)/Math.PI)
      const r=1.2*rnd()+.41
      c.fillRect(x,y,1.38*r,r)
    }
    c.fillStyle='#ffe9ac6b'
    for(let i=0;i<24;i++)c.fillRect(i*w/24,0,1.42,h)
    for(let i=1;i<12;i++)c.fillRect(0,i*h/12,w,1.42)
    for(const side of [-1,1]){
      c.fillStyle='#ffc96e'
      c.fillRect(0,h/2+side*19-2,w,4)
      c.fillRect(0,h/2+side*139-2,w,4)
      for(let i=0;i<4;i++){
        const figure=shapes[(i+(side>0?2:0))%4]
        c.save();c.translate((i+.5)*w/4,h/2+side*76)
        c.beginPath()
        for(const [x,y] of figure)c.lineTo(x,y)
        c.lineWidth=3;c.strokeStyle='#ffda95';c.stroke()
        for(const [x,y] of figure){
          c.beginPath();c.arc(x,y,5.7,0,tau)
          c.fillStyle='#402355';c.fill()
          c.beginPath();c.arc(x,y,3.96,0,tau)
          c.fillStyle='#fffacb';c.fill()
        }
        c.restore()
      }
    }
  },384)
  map.wrapS=T.RepeatWrapping
  const glaze=new T.MeshStandardMaterial({map,emissiveMap:map,emissive:0xe9deff,emissiveIntensity:.74,
    roughness:.32,metalness:.11})
  glaze.onBeforeCompile=luminousMap
  return glaze
}

function armillary(){
  const pin=turned([[-.563,0,gold],[-.491,.043,brass],[-.45,.017,gold],[-.4,.021,ink],
    [-.387,.061,gold],[-.362,.061,ink],[-.357,.118,gold],[-.335,.126,brass],[-.302,.13,gold],[-.302,0]],12)
  const cage=[pin,pin.clone().rotateZ(Math.PI),
    turned([[-.033,.33,gold],[-.027,.346,brass],[-.019,.351,ink],[.019,.351,gold],[.027,.346,brass],[.033,.33]],40)]
  for(let i=0;i<24;i++){
    const mark=turned([[-.018,0,cream],[0,i%3?.009:.018,gold],[.018,0]],4)
    cage.push(mark.translate(0,0,.351).rotateY(i*tau/24))
  }
  // Static parts of all three tracks share one draw. The moons run
  // along the centre line of the coloured edge, in the same local frame.
  for(const {radius:r,color,tilt} of orbits){
    const rim=turned([[-.009,r-.018,brass],[-.013,r-.011,gold],[-.013,r+.011,brass],
      [-.008,r+.018,color],[.008,r+.018,brass],[.013,r+.011,gold],[.013,r-.011,brass],
      [.009,r-.018,ink],[-.009,r-.018]],60)
    cage.push(rim.rotateX(Math.PI/2).applyQuaternion(tilt))
    for(let i=0;i<12;i++){
      const tick=turned([[-.013,0,brass],[0,i%3?.022:.031,gold],[.013,0]],4)
      cage.push(tick.translate(0,0,r).rotateY(i*tau/12).rotateX(Math.PI/2).applyQuaternion(tilt))
    }
  }
  return mergeGeometries(cage)
}

let brasswork,sky
export function orrery({scene,updates},x,y,z){
  const globe=joint(scene,x,y+2,z)
  globe.name=y?'Belfry · suspended sphere':'Celestial Garden · orrery'
  // The belfry is a walk-through pavilion. Suspend a smaller instrument
  // in the space between Nyx's ears and the lowest sweep of the clapper.
  if(y)globe.scale.setScalar(.67)
  mesh(globe,brasswork??=armillary(),opal)
  const center=mesh(globe,'orb',sky??=chart(),0,0,0,.34)
  halo(globe,0,0,.05,3.35,0x954bff,.56)
  const moons=orbits.map(({color,tilt})=>{
    const planet=turned([[-.068,0,color],[-.055,.037,color],[-.024,.061,color],
      [-.012,.064,gold],[-.008,.069,ink],[.008,.069,gold],[.012,.064,color],
      [.024,.061,color],[.055,.037,cream],[.068,0]],12)
    const m=mesh(globe,planet,opal)
    m.quaternion.copy(tilt)
    m.rotateX(Math.PI/2)
    return m
  })
  updates.push(t=>{
    globe.rotation.set(.51*t,.327*t,0)
    globe.position.y=y?y+2.68+Math.sin(t*1.25)*.058:2.52+Math.sin(t*1.25)*.074
    center.rotation.y=-.29*t
    moons.forEach((moon,i)=>{
      const a=i*2.4+t*(.98-i*.221),{radius,tilt}=orbits[i]
      moon.position.set(radius*Math.cos(a),radius*Math.sin(a),0).applyQuaternion(tilt)
    })
  })
}

const bronze=0xb26742,patina=0x225260
// Viewed from below, a hanging bell needs a throat behind the clapper.
// Return the bronze through the lip and back up to the suspension pin.
// The pier carillon recasts this pattern with a band and studs in each note.
export function bellCasting(band=patina,stud=gold,sides=32){
  const shell=turned([[-1.028,.459,gold],[-1.028,.508,brass],[-.986,.552,gold],
    [-.958,.555,bronze],[-.929,.544,ink],[-.915,.538,gold],[-.9,.535,bronze],
    [-.863,.479,brass],[-.812,.397,gold],[-.784,.391,bronze],[-.702,.349,brass],
    [-.423,.285,gold],[-.398,.283,band],[-.337,.272,gold],[-.317,.279,bronze],
    [-.254,.248,brass],[-.183,.174,gold],[-.163,.13,bronze],[-.163,0,ink],
    [-.257,0,ink],[-.257,.145,0x542e32],[-.378,.209,0x663c33],[-.709,.281,0x8e4838],
    [-.836,.332,brass],[-.957,.434,bronze],[-1.028,.459]],sides)
  const loop=turned([[-.027,.127,bronze],[-.033,.163,gold],[.033,.163,bronze],
    [.027,.127,ink],[-.027,.127]],20).rotateX(Math.PI/2).translate(0,-.036,0)
  const crown=turned([[-.196,0,ink],[-.191,.111,brass],[-.138,.132,gold],
    [-.109,.107,bronze],[-.109,0]],14)
  const parts=[shell,loop,crown]
  for(let j=0;j<12;j++){
    const jewel=turned([[-.119,0,bronze],[-.013,.049,stud],[.004,.043,brass],[.099,0]],4)
    parts.push(jewel.rotateX(-.223).translate(0,-.555,.311).rotateY(j*tau/12))
  }
  return mergeGeometries(parts)
}
export function bellClapper(sides=16){
  return turned([[-.995,0,brass],[-.958,.099,bronze],[-.898,.15,brass],
    [-.833,.164,gold],[-.809,.163,bronze],[-.746,.14,brass],[-.689,.074,ink],
    [-.632,.046,brass],[-.607,.062,ink],[-.115,.042,gold],[-.079,.075,brass],[.038,.05,ink],[.038,0]],sides)
}
export function belfryBell({scene,updates}){
  const bell=mesh(scene,bellCasting(),opal,17,10.919,-65)
  bell.name='Belfry · bronze bell'
  const clapper=mesh(bell,bellClapper(),opal,0,-.273,0)
  updates.push(t=>{
    bell.rotation.z=.26*Math.sin(t*2.34)
    clapper.rotation.z=-.241*Math.sin(t*2.34-.8)
  })
}
