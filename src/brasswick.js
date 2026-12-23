import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {mergeFixed} from './rendering.js'
import {batcher,joint,mesh,lit} from './art.js'
import {medallion} from './inlay.js'
import {turned,opal} from './turnery.js'
import {castMetal,polished} from './clockwork.js'
import {tau,v} from './motion.js'
import {spot,wards,wardAt} from './isles.js'
import {beam} from './structure.js'
import {needle} from './voyage.js'

const gold=0xf7bd64,ivory=0xffe5ae,ink=0x331e39,half=Math.PI/2
const enamel=0x187678,copper=0xb76038
const brassSkin=new T.MeshStandardMaterial({vertexColors:true,metalness:.35,roughness:.38})
// Every face is turned brass, which shows the sky and the wear of its years.
brassSkin.onBeforeCompile=shader=>castMetal(shader,polished)

// Tooth pitch and phase are shared by the two shafts. The tips are
// narrower than the hollows, with room for the brass bevel at full mesh.
const arbors=[[0,.66],[.48,-.89]]
const separation=v(...arbors[1],0).sub(v(...arbors[0],0))
const pitch=separation.length()/30,engage=Math.atan2(separation.y,separation.x)

// The repaired clock picks up where it was rocking, even if the player
// stood in the square for a long time before winding it.
export function clockDrive(rate,amplitude){
  let offset
  return (time,stage)=>{
    if(stage<5){
      offset=undefined
      return Math.sin(time*rate)*amplitude
    }
    offset??=Math.sin(time*rate)*amplitude-time
    return time+offset
  }
}

// From the outer edge inwards, roll a lip over the enamel channel.
// The collet turns just outside the fixed axle. Seat each pin over a
// spoke so the movement stays visible through the pierced casting.
function wheelTrim(count,r){
  const ring=turned([[.064,r-.104,copper],[.079,r-.119,ivory],[.079,r-.133,enamel],
    [.077,r-.152,gold],[.064,r-.168]],count*2).rotateX(half)
  const hub=turned([[.064,.178,gold],[.087,.164,enamel],[.087,.146,ivory],[.07,.136]],16).rotateX(half)
  const inlay=turned([[.165,0,gold],[.226,.031,enamel],[r-.207,.023,gold],[r-.13,0]],4)
    .scale(1,1,.53).translate(0,0,.067)
  const pin=turned([[.072,.029,copper],[.092,.021,ivory],[.097,0]],6)
    .rotateX(half).translate(0,r-.135,0)
  const trim=[ring,hub]
  for(let i=0;i<count;i+=3){
    const a=i*tau/count-half
    trim.push(inlay.clone().rotateZ(a),pin.clone().rotateZ(a))
  }
  return trim
}

function gear(count,color){
  const r=count*pitch,step=tau/count
  const wheel=new T.Shape()
  for(let i=0;i<count;i++){
    for(const [f,d] of [[-.5,-.079],[-.235,-.079],[-.171,.057],[.171,.057],[.235,-.079]]){
      const a=(i+f)*step
      const x=(r+d)*Math.cos(a),y=(r+d)*Math.sin(a)
      if(!i&&f===-.5)wheel.moveTo(x,y)
      else wheel.lineTo(x,y)
    }
  }
  wheel.closePath()
  // A solid pierced wheel makes the spoke roots, rim and teeth one casting.
  for(let i=0;i<count;i+=3){
    const slot=new T.Path(),a=i*step,b=a+3*step
    slot.absarc(0,0,.184,a+.19,b-.19,false)
    slot.absarc(0,0,r-.183,b-.065,a+.065,true)
    slot.closePath()
    wheel.holes.push(slot)
  }
  const shape=new T.ExtrudeGeometry(wheel,{depth:.117,curveSegments:10,
    bevelThickness:.009,bevelSize:.007,bevelSegments:1}).translate(0,0,-.0585)
  // Darken the cutouts and polish the raised bevel. Bake the different
  // metal tones once, so the highlights turn with the actual wheel.
  const {position:p,normal}=shape.attributes,colors=new Float32Array(p.count*3)
  const metal=new T.Color(color),edge=new T.Color(ivory),tint=new T.Color()
  for(let i=0;i<p.count;i++){
    const radius=Math.hypot(p.getX(i),p.getY(i)),face=Math.abs(normal.getZ(i))
    const polish=Math.abs(p.getZ(i))>.059&&face<.99
    tint.copy(metal).multiplyScalar(.59+.43*face)
    if(radius<.188)tint.multiplyScalar(.64)
    if(polish||radius>r+.044)tint.lerp(edge,.41)
    tint.toArray(colors,i*3)
  }
  shape.setAttribute('color',new T.BufferAttribute(colors,3))
  shape.deleteAttribute('uv')
  const model=new T.Mesh(mergeGeometries([shape,...wheelTrim(count,r)]),brassSkin)
  model.name='Escapement · '+count
  return model
}

// A graduated scale, fixed to the corner posts, just outside the sweep
// of the bob. Its centre of curvature is the pendulum's own bearing.
function beatScale(put,x,y,z,sign,roof,metal){
  const at=a=>v(x+sign*3.424*Math.sin(a),y+5.61-3.424*Math.cos(a),z+sign*1.866)
  let last
  for(let i=-6;i<=6;i++){
    const angle=i*.31/6,p=at(angle)
    if(last)beam(put,'casing',roof,last,p,.133,.154)
    if(Math.abs(i)===6){
      const u=x+sign*Math.sign(i)*1.53
      beam(put,'gilt',metal,p,v(u,p.y,z+sign*1.53),.12)
      put('giltPost',metal,u,p.y,z+sign*1.53,.22,.154,.22)
    }
    put('gem',i%3?gold:ivory,p.x,p.y,p.z+.069*sign,.037,i%3 ? .069 : .123,.037,
      0,sign===1?0:Math.PI,angle,i%3===0)
    last=p
  }
}

export function clockworks(ctx,g){
  const {far,put,updates,metal,roof}=ctx,{x,y,z}=g.position
  const wheels=[gear(18,metal),gear(12,0xe8a249)],drive=clockDrive(2,.21)
  // The pointer projects beyond the bob towards the fixed beat scale.
  // Both pendulums share a single turned rod with brass ferrules.
  const rod=turned([[-3.342,0,ivory],[-3.239,.057,enamel],[-3.199,.057,gold],
    [-3.174,.089,copper],[-2.288,.089,gold],[-2.203,.116,enamel],[-2.124,.097,ivory],
    [-2.097,.099,gold],[-2.037,.044,gold],[-1.373,.041,copper],[-1.318,.077,enamel],
    [-1.045,.077,ivory],[-1.009,.052,gold],[-.314,.042,copper],[-.261,.097,gold],
    [-.194,.097,enamel],[-.155,.073,gold],[0,.073]],10)
  const trains=[],bobs=[],mounts=[]
  for(let k=0;k<4;k++){
    const a=k*half,dx=Math.sin(a),dz=Math.cos(a)
    const frame=joint(g,dx*1.962,3.66,dz*1.962)
    frame.rotation.y=a
    // The posts occupy just the corners. Both the broadest swing of a
    // pendulum and the entire working face of a gear now clear them.
    const u=x+1.53*(dx+dz),w=z+1.53*(dz-dx)
    far('copper',metal,u,y+3.71,w,.185,4.113,.185)
    for(const h of [1.802,5.58]){
      far('enamel',roof,u,y+h,w,.227,.203,.227)
      put('giltPost',gold,u,y+h,w,.247,.069,.247)
    }
    if(k%2===1){
      const [big,small]=wheels.map((model,i)=>{
        const [u,h]=arbors[i]
        const wheel=model.clone()
        wheel.position.set(u,h,0);frame.add(wheel)
        far('enamel',ink,x+dx*1.81+dz*u,y+3.66+h,z+dz*1.81-dx*u,.129,.667,.129,half,a)
        far('giltPost',gold,x+dx*2.088+dz*u,y+3.66+h,z+dz*2.088-dx*u,.093,.15,.093,half,a)
        put('gem',ivory,x+dx*2.165+dz*u,y+3.66+h,z+dz*2.165-dx*u,.051,.068,.032,0,a,0,true)
        return wheel
      })
      const turn=travel=>{
        big.rotation.z=engage+travel
        small.rotation.z=engage+Math.PI+Math.PI/12-1.5*travel
      }
      turn(0)
      trains.push(turn)
    }else{
      beatScale(put,x,y,z,dz,roof,metal)
      mesh(frame,'cube',metal,0,2.014,0,.361,.381,.289)
      mesh(frame,'post',ink,0,1.95,.058,.126,.494,.126).rotation.x=half
      mounts.push(...frame.children)
      const pendulum=joint(frame,0,1.95,.078)
      pendulum.name='Brasswick · Escapement pendulum'
      mesh(pendulum,rod,brassSkin).name='Brasswick · Beat pointer'
      mesh(pendulum,'orb',metal,0,-2.72,0,.489,.489,.19)
      mesh(pendulum,'post',gold,0,-2.72,.112,.431,.107,.431).rotation.x=half
      medallion(pendulum,1,0,-2.72,.167,.42).rotation.x=0
      mesh(pendulum,'gem',lit(ivory),0,-2.72,.2,.061,.196,.046)
      bobs.push(pendulum)
    }
  }
  mergeFixed(g,mounts)
  // The instrument restarts its sweep at each catch. Hand the bob over
  // gently from the last angle, before the first possible gold band.
  let beat=-1,from=0,changed=-1
  updates.push((t,cam,s)=>{
    const {panel,stage}=s.voyage,travel=.52*drive(t,stage)
    for(const turn of trains)turn(travel)
    const next=panel?.kind==='beats'?panel.index:-1
    if(next!==beat){beat=next;from=bobs[0].rotation.z;changed=t}
    const swing=beat<0?Math.sin(t*2.47):2*needle(panel)-1
    const angle=T.MathUtils.lerp(from,.31*swing,T.MathUtils.smoothstep(t-changed,0,.22))
    for(const bob of bobs)bob.rotation.z=angle
  })
}

// Three winders face every approach to Mainspring Square. Their hands
// echo the same left-to-right state as the instrument. The smaller station
// watches share their geometry, with one moving hand on each face.
function regulators({put,metal,close,updates,city,gateway},{x,y,z}){
  const pivots=[]
  function dial(u,h,w,yaw,index){
    const dx=Math.sin(yaw),dz=Math.cos(yaw)
    const place=(d,l=0)=>[u+dx*d+dz*l,h,w+dz*d-dx*l]
    put('enamel',ink,...place(.092),.269,.048,.269,half,yaw)
    put('giltPost',gold,...place(.144),.048,.081,.048,half,yaw)
    for(let j=0;j<4;j++){
      const a=j*half,l=.227*Math.sin(a)
      put('gem',j?gold:ivory,u+dx*.123+dz*l,h+.227*Math.cos(a),w+dz*.123-dx*l,
        .028,j ? .034 : .052,.017,0,yaw,-a,!j)
    }
    // Only the two station watches have twelve divisions. Leave the
    // quarter-turn winders with exactly the four playable positions.
    if(index>=3)for(let j=1;j<12;j++)if(j%3){
      const a=j*tau/12,l=.227*Math.sin(a)
      put('gem',gold,u+dx*.123+dz*l,h+.227*Math.cos(a),w+dz*.123-dx*l,
        .013,.023,.011,0,yaw,-a)
    }
    pivots.push({p:v(...place(.158)),yaw,index})
  }
  for(let k=0;k<4;k++)for(let j=0;j<3;j++){
    const a=k*half+(j-1)*tau/16,dx=Math.sin(a),dz=Math.cos(a)
    const u=x+dx*2.276,w=z+dz*2.276,h=y+1.011
    put('giltPost',metal,u,h,w,.317,.17,.317,half,a)
    for(const sign of [-1,1]){
      put('casing',ink,u,h+sign*.37,w,.144,.173,.131,0,a)
      put('gem',gold,u+.067*dx,h+sign*.37,w+.067*dz,.057,.084,.028,0,a)
    }
    dial(u,h,w,a,j)
  }
  // Hang the two pocket watches from the actual station lintel. Give
  // passengers coming and going a readable dial, clear of both braces.
  const station=spot(city,...city.station),center=gateway.getCenter(new T.Vector2())
  for(const side of [-1,1]){
    const u=center.x+side*1.17,h=station.y+3.008,w=center.y
    put('giltPost',metal,u,h,w,.313,.17,.313,half)
    put('copper',metal,u,h+.421,w,.047,.308,.047)
    for(const high of [.343,.515])put('enamel',ink,u,h+high,w,.099,.078,.099)
    put('gem',gold,u,h-.359,w,.069,.116,.071)
    for(const a of [0,Math.PI])dial(u,h,w,a,side<0?3:4)
  }
  // A short counterweight and an ivory lance on the same small spindle.
  // The ridge clears the applied hour marks and sits below the axle cap.
  const lance=turned([[-.108,0,copper],[-.079,.027,gold],[-.05,.014,ivory],
    [.088,.014,gold],[.109,.036,ivory],[.182,0]],4).scale(1,1,.34)
  const hands=new T.InstancedMesh(lance,opal,pivots.length)
  hands.name='Brasswick · Winding hands'
  hands.instanceMatrix.setUsage(T.DynamicDrawUsage)
  hands.boundingSphere=new T.Box3().setFromPoints(pivots.map(o=>o.p)).expandByScalar(.21).getBoundingSphere(new T.Sphere())
  close.add(hands)
  const model=new T.Object3D(),drive=clockDrive(.93,.6)
  const start=[1,2,3],solved=[0,0,0],angles=[],targets=[]
  let last=0
  updates.push((t,cam,{voyage:{stage,panel}})=>{
    const values=panel?.kind==='gears'?panel.hands:stage>=3?solved:start
    const blend=1-Math.exp(-23*(t-last))
    last=t
    for(let i=0;i<3;i++){
      // On a wrap from IX to XII, continue clockwise through midnight.
      const old=targets[i]??values[i]
      targets[i]=old+(values[i]-old%4+4)%4
      angles[i]=T.MathUtils.lerp(angles[i]??old,targets[i],blend)
    }
    const minute=.143*drive(t,stage)
    angles[3]=(minute-.19)/half
    angles[4]=(minute/12+.523)/half
    if(!close.visible)return
    for(let i=0;i<pivots.length;i++){
      const {p,yaw,index}=pivots[i]
      model.position.copy(p)
      model.rotation.set(0,yaw,-half*angles[index],'YXZ')
      model.updateMatrix()
      hands.setMatrixAt(i,model.matrix)
    }
    hands.instanceMatrix.needsUpdate=true
  })
}

export function towerCase(ctx,{x,y,z}){
  const {far,put,metal,roof}=ctx
  // Bridge the round shaft to the square, four-sided gallery. The clocks
  // rest against its walls, with a separate plinth beneath each corner.
  far('casing',roof,x,y+8.96,z,4.39,5.802,4.39)
  for(const h of [6.14,11.772]){
    far('casing',ink,x,y+h,z,4.85,.206,4.85)
    far('gilt',metal,x,y+h+.104,z,4.889,.056,4.889)
  }
  for(const s of [-1,1])for(const t of [-1,1]){
    const u=x+2.19*s,w=z+2.19*t
    far('copper',metal,u,y+8.967,w,.117,5.61,.117)
    for(const sign of [-1,1]){
      const h=8.967+2.53*sign
      far('enamel',ink,u,y+h,w,.19,.43,.19)
      put('giltPost',gold,u,y+h,w,.228,.109,.228)
      put('gem',ivory,u,y+h-.242*sign,w,.169,.237,.169,0,0,0,true)
    }
    beam(far,'gilt',metal,v(x+1.46*s,y+5.13,z+1.46*t),v(u,y+6.12,w),.155)
  }
  for(let j=0;j<16;j++){
    const a=(j+.5)*tau/16,dx=Math.sin(a),dz=Math.cos(a)
    // Bright mullions and tiny capstones on the lantern gallery.
    put('copper',metal,x+dx*1.866,y+14.065,z+dz*1.866,.06,2.83,.06)
    put('gem',gold,x+dx*1.919,y+15.178,z+dz*1.919,.138,.255,.067,0,a)
    const b=j*tau/16
    for(const h of [13.18,14.935])
      put('gilt',metal,x+1.985*Math.sin(b),y+h,z+1.985*Math.cos(b),.524,.052,.044,0,b)
    put('gem',roof,x+1.997*Math.sin(b),y+14.935,z+1.997*Math.cos(b),.104,.219,.044,0,b)
    const u=x+2.258*dx,w=z+2.258*dz
    put('casing',ink,u,y+1.011,w,.199,.848,.079,0,a)
    put('gilt',metal,u+.042*dx,y+1.011,w+.042*dz,.138,.138,.04,0,a,.785)
    put('casing',roof,u+.068*dx,y+1.011,w+.068*dz,.104,.104,.036,0,a,.785)
    put('gem',j%2?0xfbb562:0xa6ece8,u+.091*dx,y+1.011,w+.091*dz,.044,.115,.046,0,a,0,true)
  }
  regulators(ctx,{x,y,z})
}

// Set each mill between two lots on the outer crescent. The full sail
// disk faces the open sea, clear of both attics and the east avenue.
export const millSites=[15.5,-2.5].map(i=>{
  const bearing=tau*i/38
  return {bearing,u:31*Math.sin(bearing),w:31*Math.cos(bearing)}
})

function millHouse({put,far,lamps,metal,roof},h,bearing){
  const {x,y,z}=h
  far('limestone',0xc37656,x,y+3.9,z,1.42,8.91,1.42)
  far('enamel',ink,x,y-.168,z,1.548,.812,1.548)
  for(const high of [.2,5.2,7.67])far('giltPost',metal,x,y+high,z,1.571,.137,1.571)
  // The lower hoop terminates at the jambs, leaving the door clear.
  const jamb=.35
  let end
  for(let i=0;i<=14;i++){
    const a=bearing+Math.PI+jamb+i*(tau-2*jamb)/14
    const p=v(x+1.465*Math.sin(a),y+1.4,z+1.465*Math.cos(a))
    if(end)beam(put,'gilt',metal,end,p,.151,.137)
    end=p
  }
  far('giltPost',metal,x,y+8.042,z,1.791,.137,1.791)
  far('spike',roof,x,y+9.79,z,1.761,3.5,1.761)
  far('copper',metal,x,y+11.572,z,.059,1.043,.059)
  far('gem',ivory,x,y+12.112,z,.127,.284,.127,0,0,0,true)
  lamps.light(x,y+12.112,z,1.93,0xffc276,.74)
  for(let k=0;k<9;k++){
    const a=k*tau/9,dx=Math.sin(a),dz=Math.cos(a)
    beam(put,'gilt',metal,v(x+1.767*dx,y+8.062,z+1.767*dz),v(x,y+11.556,z),.065)
  }
  // Recessed brass lanterns. The lowest course leaves an arched hatch on
  // the city side. The sail shaft replaces one window at the front.
  for(let k=0;k<8;k++){
    const a=bearing+k*tau/8,dx=Math.sin(a),dz=Math.cos(a)
    const panel=(type,tint,t,r,wid,ht,d,light=false)=>
      put(type,tint,x+dx*r,y+t,z+dz*r,wid,ht,d,0,a,0,light)
    for(const t of k?[k===4?3.58:3.29,6.571]:[3.29]){
      panel('walnut',ink,t,1.373,.729,1.458,.157)
      panel('pane',ivory,t,1.449,.603,1.334,.037,true)
      panel('gilt',metal,t,1.485,.048,1.417,.058)
      panel('gilt',metal,t+.257,1.483,.71,.052,.057)
      panel('gilt',metal,t-.73,1.436,.857,.102,.22)
      panel('gem',gold,t+.718,1.466,.132,.21,.042)
      panel('gem',roof,t+.257,1.506,.098,.143,.048)
      for(const side of [-1,1]){
        const l=.329*side
        put('gilt',metal,x+1.452*dx+l*dz,y+t,z+1.452*dz-l*dx,.063,1.43,.078,0,a)
      }
    }
    if(k!==4)continue
    panel('walnut',ink,1.211,1.432,1.048,2.007,.176)
    panel('printed',0x447371,1.211,1.523,.932,1.944,.032)
    panel('gilt',gold,1.211,1.546,.028,1.934,.033)
    // The sill and apron bite into the plinth on the sloping orchard lot.
    panel('casing',ink,.038,1.531,1.142,.263,.262)
    panel('gilt',gold,.179,1.517,1.114,.059,.24)
    panel('walnut',ink,.225,1.521,1.042,.077,.18)
    for(const s of [-1,1]){
      const u=.508*s
      put('gilt',metal,x+dx*1.498+dz*u,y+1.209,z+dz*1.498-dx*u,.089,2.032,.126,0,a)
      put('gem',gold,x+dx*1.569+dz*u,y+1.403,z+dz*1.569-dx*u,.069,.138,.054,0,a)
    }
    for(const t of [.56,1.716,2.212])panel('gilt',metal,t,1.552,1.067,.067,.061)
    panel('gem',gold,1.121,1.574,.107,.158,.048)
    panel('bud',ink,2.169,1.421,.524,.501,.091)
    panel('bud',0xffc989,2.161,1.479,.438,.426,.051,true)
    for(let j=-2;j<=2;j++){
      const b=.609*j,r=1.538,l=.215*Math.sin(b)
      put('gilt',metal,x+r*dx+l*dz,y+2.21+.215*Math.cos(b),z+r*dz-l*dx,.042,.439,.043,0,a,-b)
    }
  }
}

export function windmills(ctx){
  const {city,main,solid,metal,updates}=ctx
  const posts=[]
  for(const {u,w,bearing} of millSites){
    const h=spot(city,u,w)
    solid(h.x,h.y-.591,h.z,1.565,13.067)
    millHouse(ctx,h,bearing)
    const frame=joint(main,h.x,h.y+7,h.z)
    frame.name='Brasswick · Mill';frame.rotation.y=bearing
    mesh(frame,'post',ink,0,0,1.651,.185,1.248,.185).rotation.x=half
    mesh(frame,'post',metal,0,0,1.419,.363,.244,.363).rotation.x=half
    mesh(frame,'post',gold,0,0,2.127,.267,.172,.267).rotation.x=half
    posts.push(...frame.children)
    const hub=joint(frame,0,0,2.24),b=batcher(hub)
    hub.name='Striped sails'
    for(let i=0;i<4;i++){
      const sail=b.inFrame(new T.Matrix4().makeRotationZ(i*half))
      sail('walnut',ink,0,2.3,0,.103,4.66,.113)
      sail('gilt',gold,0,2.306,.057,.034,4.635,.017)
      sail('gilt',gold,0,2.306,-.057,.034,4.635,.017)
      for(let j=0;j<9;j++)sail('printed',j%4?ivory:0xe35043,.436,1.57+j*.357,-.157,.958,.357,.084,0,.34)
      sail('gilt',gold,.879,3,-.311,.061,3.243,.069)
      for(const level of [1.409,3,4.585])sail('walnut',ink,.44,level,-.155,1,.071,.139,0,.34)
      for(const level of [1.996,3.949]){
        sail('gilt',metal,.436,level,-.157,.35,.35,.112,0,.34,.785)
        sail('casing',0x286078,.436,level,-.157,.266,.266,.136,0,.34,.785)
        // The city looks at the reverse of the sails. Seat a pale
        // enamel pin on each face along the pitched canvas normal.
        for(const s of [-1,1])sail('gem',ivory,.436+.025*s,level,-.157+.071*s,.056,.129,.052,0,.34,0,true)
      }
      sail('gilt',gold,0,.648,0,.172,.196,.188)
      sail('gem',ivory,0,.648,.093,.073,.128,.059,0,0,0,true)
      sail('gem',ivory,0,.648,-.093,.073,.128,.059,0,0,0,true)
      sail('gilt',gold,0,4.604,0,.148,.14,.142)
    }
    b.put('gilt',metal,0,0,.053,.683,.683,.157,0,0,.785)
    b.put('casing',ink,0,0,.123,.568,.568,.079,0,0,.785)
    b.put('lustre',gold,0,0,.18,.236)
    b.flush()
    updates.push(t=>hub.rotation.z=t*.34)
  }
  mergeFixed(main,posts)
}

// Little sunflowers keep slightly different time along the five avenues.
// Plant them in pairs on the verge, facing the nearest stretch of road.
function verges(city,routes,street,free){
  const sites=[],planted=[]
  for(const [j,road] of routes.entries()){
    for(let i=14;i<road.length-1;i+=9)for(const side of [-1,1]){
      const p=road[i],dir=road[i+1].clone().sub(p).setY(0).normalize()
      const offset=side*((j?1.43:2.04)+.86)
      const x=p.x+offset*dir.z,z=p.z-offset*dir.x
      if(Math.hypot(x-city.x,z-city.z)>26||street(x,z)<.68||!free(x,z,.68))continue
      if(street(x+.26*dir.x,z+.26*dir.z)<.45||street(x-.26*dir.x,z-.26*dir.z)<.45)continue
      sites.push({x,z,dir,side,j,id:wardAt(city,x,z)})
    }
  }
  // The first avenues all begin at the quay. Distribute the pairs by
  // district instead, so the high orchard gets its own clock garden.
  for(const {id,p,city:ward} of wards){
    if(ward!==city)continue
    const distance=q=>(q.x-p.x)**2+(q.z-p.z)**2
    const local=sites.filter(q=>q.id===id).sort((a,b)=>distance(a)-distance(b))
    let pairs=0
    for(const site of local){
      if(planted.some(q=>(q.x-site.x)**2+(q.z-site.z)**2<8**2))continue
      planted.push(site)
      if(++pairs===3)break
    }
  }
  return planted
}

export function clockflowers({city,routes,street,free,fine,put}){
  for(const {x,z,dir,side,j} of verges(city,routes,street,free)){
    for(const s of [-1,1]){
      const root=spot(city,x-city.x+s*.253*dir.x,z-city.z+s*.253*dir.z)
      const height=s<0 ? .69 : .956,yaw=Math.atan2(-dir.z*side,dir.x*side)+.18*s
      put('copper',0x537049,root.x,root.y+height*.5-.043,root.z,.021,height+.086,.021)
      put('copper',gold,root.x,root.y+height-.156,root.z,.037,.068,.037)
      for(const k of [-1,1]){
        const r=k*.087
        put('leaf',k<0?0x778d47:0x40653a,root.x+r*Math.cos(yaw),root.y+.287+k*.093,
          root.z-r*Math.sin(yaw),.106,.239,.046,.128,yaw,-.91*k)
      }
      const matrix=new T.Matrix4().makeRotationFromEuler(new T.Euler(-.36,yaw,0,'YXZ'))
      matrix.setPosition(root.x,root.y+height,root.z)
      const add=fine.inFrame(matrix)
      for(let k=0;k<12;k++){
        const a=k*tau/12
        add('gem',k%3?gold:0xff9761,.173*Math.sin(a),.173*Math.cos(a),0,.047,.079,.038,0,0,-a)
      }
      add('giltPost',gold,0,0,0,.134,.091,.134,half)
      add('enamel',ink,0,0,.039,.118,.047,.118,half)
      for(const h of [0,(j+2*s+6)*tau/12]){
        add('gem',ivory,.05*Math.sin(h),.05*Math.cos(h),.067,.014,.058,.015,0,0,-h,true)
      }
      add('gem',0xff9660,0,0,.073,.025,.025,.027)
    }
  }
}
