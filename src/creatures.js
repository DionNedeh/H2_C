import * as T from 'three'
import {v,tau} from './motion.js'
import {joint,mesh,halo,lit,sweep,rgb,random,tube} from './art.js'

// A tiny character that follows with inertia instead of inheriting the camera transform.
export function moon(scene,nyx){
  const g=joint(scene,1.17,1.64,9.97),body=joint(g)
  const pts=[v(.217,-.14,0),v(.016,-.19,0),v(-.137,-.075,0),v(-.144,.105,0),v(-.033,.218,0),v(.075,.245,0)]
  const ivory=new T.MeshStandardMaterial({color:0xffdf98,emissive:0xff9331,emissiveIntensity:.54})
  mesh(body,sweep(pts,[.002,.087,.125,.108,.056,.002],1.18,16,32),ivory)
  const eyes=joint(body,-.132,.003,.137)
  for(const side of [-1,1]){
    mesh(eyes,'bud',0x412437,.052*side,.01,.002,.013,.024,.011)
    mesh(eyes,'bud',lit(0xff948a),.07*side,-.023,-.009,.023,.013,.014)
  }
  tube(body,[v(-.153,-.028,.135),v(-.135,-.04,.136),v(-.116,-.03,.134)],.0045,0x692038,6)
  halo(g,0,0,0,1.66,0xffb750,.58)
  const gems=[]
  for(let i=0;i<3;i++)gems.push(mesh(g,'gem',lit(0xffdb70),0,0,0,.034,.068,.034))
  const d=v(),target=v(),free=v(),overPalm=v()
  let room,wasHidden=false
  return (t,dt,p,camera)=>{
    g.visible=!p.portrait
    d.copy(camera.position).sub(p.p).setY(0).normalize()
    const width=p.room?-1.03:1.13
    target.set(width*d.z,1.67+.092*Math.sin(t*2.81),-width*d.x).add(p.p).addScaledVector(d,-.47)
    if(p.ride)target.y+=.47
    // The opening crescent floats directly over the animated palm. Blend to
    // an independently smoothed shoulder orbit once control passes to Nyx.
    if(room!==p.room||wasHidden||free.distanceToSquared(target)>25)free.copy(target)
    room=p.room;wasHidden=!g.visible
    free.lerp(target,1-Math.exp(-dt*(p.ride||p.quest.trip?10.7:5.1+5*(p.sprint||0))))
    g.position.copy(free)
    if(nyx&&p.title>.001){
      overPalm.copy(nyx.hand)
      overPalm.y+=.296+.031*Math.sin(2.81*t)
      g.position.lerp(overPalm,T.MathUtils.smoothstep(p.title,.01,.98))
    }
    body.lookAt(camera.position)
    body.rotateZ(.13*Math.sin(t*1.71))
    eyes.scale.y=1-.95*Math.pow(Math.max(0,Math.sin(t*1.56)),127)
    gems.forEach((m,i)=>{
      m.visible=p.quest.stage==='music'&&p.quest.beat===i||p.finished
      m.position.set(Math.cos(3*t+i*tau/3)*.317,.28+.05*Math.sin(i+t*2),.18*Math.sin(3*t+i*tau/3))
    })
  }
}
function skywhale(scene,scale,offset){
  const body=joint(scene),tail=joint(body,0,.04,-1.9)
  body.scale.setScalar(scale)
  const skin=new T.MeshStandardMaterial({vertexColors:true,roughness:.46,emissive:0x082039})
  const hue=(t,a)=>rgb(0x125393).lerp(rgb(0x78dbf2),T.MathUtils.smoothstep(-Math.sin(a),-.17,.26))
  mesh(body,sweep([v(0,.04,-2),v(0,0,-1),v(0,0,0),v(0,.062,.8),v(0,.064,1.51),v(0,0,1.84)],[.127,.34,.62,.65,.44,.006],.94,28,42,hue),skin)
  mesh(tail,sweep([v(0,0,-1.34),v(0,.004,-.66),v(0,0,.18)],[.082,.113,.18],.86,16,15,hue),skin)
  const fins=[]
  for(const s of [-1,1]){
    mesh(tail,sweep([v(0,0,-1.23),v(s*.33,.02,-1.28),v(s*.71,.089,-1.58),v(s*.87,.177,-1.93)],[.122,.31,.161,.004],.19,12,20,hue),skin)
    const fin=joint(body,.49*s,-.14,.365)
    mesh(fin,sweep([v(0,0,0),v(s*.48,0,-.14),v(s*1.071,-.04,-.7),v(s*1.38,.126,-1.31)],[.123,.281,.159,.002],.245,12,20,hue),skin)
    fins.push(fin)
    mesh(body,'orb',lit(0x9cecff),s*.59,.036,1.081,.042)
    for(let i=0;i<6;i++){
      const h=.026*i
      tube(body,[v(.21*s,-.12+h,1.684),v(.49*s,-.17+h,1.22),v(.604*s,-.177+h,.75),v(.583*s,-.23+h,.24)],.008,0x2485b4,12,4)
    }
  }
  const rnd=random(83),pos=body.children[1].geometry.attributes.position,stars=[]
  for(let i=0;i<155;i++){
    const p=v().fromBufferAttribute(pos,Math.floor((.14+.75*rnd())*pos.count)).multiplyScalar(1.018)
    if(p.y>-.1)stars.push(...p.toArray())
  }
  const dust=new T.BufferGeometry()
  dust.setAttribute('position',new T.Float32BufferAttribute(stars,3))
  body.add(new T.Points(dust,new T.PointsMaterial({color:0x98ffff,size:.033})))
  return t=>{
    const a=t*.062+offset,phase=t*1.25+offset
    body.position.set(48*Math.sin(a),13+2.6*Math.sin(a*3),-29-34*Math.cos(a))
    body.rotation.set(-.146*Math.cos(a*3),Math.atan2(48*Math.cos(a),34*Math.sin(a)),.18*Math.sin(a*2),'YXZ')
    tail.rotation.x=.28*Math.sin(phase)
    fins.forEach((fin,i)=>fin.rotation.z=(i?1:-1)*(.136+.35*Math.sin(phase*.54)))
  }
}
export function whales(scene){
  const updates=[skywhale(scene,3.85,-.67),skywhale(scene,1.97,-1.095)]
  let phase=0,last=0
  return (t,s)=>{
    phase+=(t-last)*(s.quest.nursery?2.1:1);last=t
    updates.forEach(f=>f(phase))
  }
}
