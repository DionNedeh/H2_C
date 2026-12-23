import * as T from 'three'
import {joint} from './art.js'
import {masonry} from './harbor-mesh.js'
import {harborMaterial,tile} from './harbor-atlas.js'
import {seaLevel} from './world.js'
import {branches} from './crossing.js'
import {beam} from './structure.js'
import {tau} from './motion.js'

// Staggered pairs of offshore leading lights. Keep the silhouettes off the
// centre line, with a broad view across the channel on the approach.
export const seamarks=branches.map((line,i)=>{
  const stations=i?[[54,-12,6.68],[67,9,4.91]]:[[68,11.5,6.96],[80,-13.4,5.04]]
  return stations.map(([d,side,h])=>{
    const p=line.at(d),v=line.at(d+.06).sub(line.at(d-.06)).setY(0).normalize()
    const x=p.x+v.z*side,z=p.z-v.x*side
    return {x,z,y:seaLevel(x,z),h,yaw:Math.atan2(p.x-x,p.z-z)}
  })
})
const gold=0xe4a463,bronze=0x9f5c49,teal=0x325e6f,rose=0xffb782

// A copper compass turns on a horizontal spindle. The star has solid
// bevelled rays, with the long needles pointing to the cardinal marks.
function compass(ctx,m,material,{x,y,z,h,yaw}){
  const top=y+h,axis=joint(ctx.scene,x,top+1.94,z)
  axis.rotation.y=yaw
  const dial=joint(axis,0,0,.35),wheel=masonry(dial,material)
  m.turn(x,top,z,[[.79,-.06],[.75,.23],[.19,.67],[.129,1.944]],12,0,gold)
  ctx.put('enamel',teal,x,top+1.94,z,.302,1.104,.302,Math.PI/2,yaw)
  for(const s of [-1,1]){
    const X=x+s*.139*Math.sin(yaw),Z=z+s*.139*Math.cos(yaw)
    ctx.put('hoop',bronze,X,top+1.94,Z,1.769,1.769,1.44,0,yaw)
    ctx.glow('ring',0xffce82,X,top+1.94,Z,1.857,1.857,.94,0,yaw)
    ctx.glow('bud',0xffdc8e,x+s*.544*Math.sin(yaw),top+1.94,z+s*.544*Math.cos(yaw),.214,.214,.214)
  }
  for(let i=0;i<16;i++){
    const a=i*tau/16,reach=i%2?.803:i%4?1.214:1.614
    const point=(r,delta,d)=>[r*Math.sin(a+delta),r*Math.cos(a+delta),d]
    const ring=[point(.189,0,0),point(.466,-.19,0),point(reach,0,0),point(.466,.19,0)]
    for(let k=0;k<4;k++){
      const p=ring[k],q=ring[(k+1)%4]
      wheel.face(p,q,point(.485,0,-.12),null,0,k%2?rose:gold,1,2.2)
      wheel.face(q,p,point(.485,0,.12),null,0,k%2?gold:rose,1,2.2)
    }
    const offset=1.768*Math.sin(a)
    ctx.put('gem',gold,x+offset*Math.cos(yaw),top+1.94+1.768*Math.cos(a),
      z-offset*Math.sin(yaw),.071,i%4?.107:.219,.189,0,yaw,-a)
    // A pierced inner dial travels with the needles. Tuck its joins
    // through the rays, well inside the stationary cardinal marks.
    for(const side of [-1,1]){
      const arc=(radius,k)=>point(radius,k*tau/16,side*.014)
      const j=side>0?1:0
      wheel.face(arc(.613,j),arc(.646,j),arc(.646,1-j),arc(.613,1-j),0,teal,1.34,1.09)
      wheel.face(arc(.646,j),arc(.658,j),arc(.658,1-j),arc(.646,1-j),0,rose,1.73,2.05)
    }
  }
  wheel.flush('Brasswick · sun compass')
  ctx.lamps.light(x,top+1.94,z,5.36,0xff965d,.63)
  ctx.updates.push(t=>dial.rotation.z=.139*t+.043*Math.sin(t*1.936))
}

// Four petals spring from a low bowl. A tide lantern inside breathes with
// the current, its opal skirt carrying alternating silver and turquoise ribs.
function tideglass(ctx,m,material,{x,y,z,h}){
  const top=y+h,rim=0x87fff1
  m.turn(x,top,z,[[.72,-.135],[1.452,.244],[1.46,.34],[1.163,.386],[0,.273]],24,tile.dome,0xd3aeff,1.45,4)
  for(let k=0;k<4;k++){
    const a=k*tau/4,dx=Math.sin(a),dz=Math.cos(a)
    const path=[[1.147,.25],[1.688,1.45],[1.578,2.456],[.824,3.39],[0,3.78]]
    let prev
    for(const [r,u] of path){
      const p={x:x+r*dx,y:top+u,z:z+r*dz}
      if(prev)beam(ctx.put,'casing',0x9d95d3,prev,p,.129,.139,.04)
      if(r)ctx.put('bud',gold,p.x,p.y,p.z,.129,.148,.129)
      prev=p
    }
    for(let j=0;j<3;j++){
      const b=a+j*tau/12,u=Math.sin(b),w=Math.cos(b)
      ctx.put('leaf',j%2?0x478fd2:0xbb92dd,x+1.407*u,top+.715,z+1.407*w,.148,.832,.193,.528,b)
      ctx.glow('gem',rim,x+1.754*u,top+1.318,z+1.754*w,.061,.191,.077,.528,b)
    }
  }
  const vessel=joint(ctx.scene,x,top+2.03,z),opal=masonry(vessel,material)
  opal.turn(0,0,0,[[.058,-.65],[.567,-.471],[.83,-.107],[.889,.13],[.724,.494],[.293,.832],[0,.887]],24,tile.dome,0x81e3ff,2.08,4)
  opal.turn(0,0,0,[[.08,-.652],[0,-.674]],12,0,rim,1.41)
  opal.turn(0,0,0,[[.848,-.136],[.906,-.063],[.897,-.014]],24,0,rim,1.73)
  for(let j=0;j<12;j++){
    const a=j*tau/12,u=.776*Math.sin(a),w=.776*Math.cos(a),length=j%2?.528:.833
    opal.drum(u,-length,w,.017,length-.093,5,0,0xede6ff,1.37)
    opal.turn(u,-length,w,[[.017,-.209],[.084,0],[0,.123]],6,0,rim,2)
  }
  opal.flush('Pearlveil · tide lantern')
  ctx.put('giltPost',gold,x,top+3.766,z,.307,.163,.307)
  ctx.glow('gem',rim,x,top+3.953,z,.213,.457,.213)
  ctx.lamps.light(x,top+2,z,5.91,rim,.62)
  ctx.updates.push(t=>{
    vessel.position.y=top+2.03+.232*Math.sin(1.78*t+x)
    vessel.rotation.y=.287*t
  })
}

// What years at sea add to a light: a skirt of weed and barnacles, a keeper's
// ladder from the water to the gallery, lit portholes and a fog bell.
function weathered(ctx,m,{x,y,z,h,yaw},pearly){
  const weed=pearly?0x1f5f66:0x2c5a4a,pale=pearly?0xb3f5ff:0xffd79a
  const place=(a,r,u)=>[x+r*Math.sin(a),u,z+r*Math.cos(a)]
  const climb=k=>.3+.1*Math.sin(k*1.9)+.08*Math.sin(k*4.3+x)
  const n=24,foot=u=>2.246-.0683*(u+.74)+.02
  for(let k=0;k<n;k++){
    const a=yaw+k*tau/n,b=a+tau/n,p=climb(k),q=climb((k+1)%n)
    m.face(place(a,foot(-.05),y-.05),place(b,foot(-.05),y-.05),place(b,foot(q),y+q),place(a,foot(p),y+p),0,weed,.45,k%3?.85:1.15)
    if(k%3===1)for(let e=0;e<3;e++){
      const [u,v,w]=place(a+.05*e,foot(p)+.01,y+p+.05+.05*((k*7+e*3)%5)/5),s=.03+.01*(e%3)
      m.turn(u,v,w,[[s,-s],[s*1.2,0],[0,s]],4,0,0xc9b3b6,.8)
    }
  }
  // The ladder stands on the side away from the channel.
  const back=yaw+Math.PI,c=Math.cos(back),s=Math.sin(back),r=u=>u<1.4?2.33:T.MathUtils.mapLinear(u,1.4,h-1.4,1.8,1.62)
  for(const side of [-.17,.17]){
    let last
    for(const u of [-.2,1.4,1.42,h-1.12]){
      const p={x:x+r(u)*s+side*c,y:y+u,z:z+r(u)*c-side*s}
      if(last)beam(ctx.put,'casing',bronze,last,p,.034,.04,.012)
      last=p
    }
  }
  for(let u=.06;u<h-1.2;u+=.3)m.block(x+r(u)*s,y+u,z+r(u)*c,.34,.03,.045,back,0,gold,undefined,1.1)
  // Portholes climb the tower in a half turn, each with a warm pane.
  for(let k=0;k<4;k++){
    const u=2.15+k*(h-4.1)/3,a=yaw+.55+k*.72,wall=T.MathUtils.mapLinear(u,1.46,h-1.49,1.28,1.142)*Math.cos(Math.PI/16)
    const ring=(rr,d)=>Array.from({length:10},(_,e)=>{
      const v=e*tau/10,w=rr*Math.cos(v)
      return [x+(wall+d)*Math.sin(a)+w*Math.cos(a),y+u+rr*Math.sin(v),z+(wall+d)*Math.cos(a)-w*Math.sin(a)]
    })
    const inner=ring(.155,.07),outer=ring(.215,.055),seat=ring(.225,-.03)
    for(let e=0;e<10;e++){
      const f=(e+1)%10
      m.face(inner[e],inner[f],outer[f],outer[e],0,gold,1.3,.9)
      m.face(outer[e],outer[f],seat[f],seat[e],0,bronze,1,.7)
      m.face(inner[e],inner[f],[x+(wall+.07)*Math.sin(a),y+u,z+(wall+.07)*Math.cos(a)],null,0,pale,1.05,1.7)
    }
  }
  // A bell hangs from the gallery on an iron arm, facing the channel.
  const a=yaw-.5,arm=place(a,2.02,y+h-.62),bell=place(a,2.02,y+h-1.06)
  beam(ctx.put,'casing',bronze,{x:x+1.5*Math.sin(a),y:y+h-.4,z:z+1.5*Math.cos(a)},{x:arm[0],y:arm[1]+.1,z:arm[2]},.05,.06,.015)
  m.turn(...bell,[[.235,0],[.2,.05],[.15,.2],[.115,.33],[.05,.4],[.03,.5]],12,0,gold,1.45)
  m.turn(bell[0],bell[1]-.09,bell[2],[[0,0],[.05,.04],[.045,.1],[.015,.2]],6,0,bronze,1.2)
}

export function leadingLights(ctx){
  // Reuse the waterfront texture atlas. One static draw per crossing and
  // a single moving part for each marker, with no additional point lights.
  const material=harborMaterial()
  for(const [i,sites] of seamarks.entries()){
    const m=masonry(ctx.scene,material),stone=i?0x8782b6:0xd4826d
    for(const site of sites){
      const {x,y,z,h}=site
      m.turn(x,y,z,[[2.246,-.74],[2.14,.814],[1.763,1.227],[1.488,1.32]],20,tile.quay,stone,1.14,5)
      m.turn(x,y,z,[[1.74,1.248],[1.674,1.476],[1.223,1.627]],20,tile.panel,gold,1.38,5)
      m.turn(x,y,z,[[1.28,1.46],[1.142,h-1.49]],16,i?tile.lilac:tile.ochre,0xfff1e9,1.19,4)
      m.turn(x,y,z,[[1.136,h-1.56],[1.514,h-1.36],[1.55,h-1.25],[1.268,h-1.25]],20,0,gold)
      m.drum(x,y+h-1.303,z,1.331,1.16,16,tile.gallery,i?0xa8ecff:0xffdaa7,1.55,4)
      m.turn(x,y,z,[[1.283,h-.455],[1.536,h-.317],[1.578,h-.223]],20,0,teal)
      m.platform(x,y+h-.223,z,1.578,.223,20,gold,teal)
      // Band the flared base above the spray. The gallery and the arcade
      // below it now share the same brass-and-enamel moulding.
      m.turn(x,y,z,[[2.139,.642],[2.224,.676],[2.22,.772],[2.085,.792]],20,0,teal)
      m.turn(x,y,z,[[2.216,.749],[2.233,.763],[2.22,.798],[2.125,.821]],20,0,gold,1.25)
      for(let j=0;j<12;j++){
        const a=j*tau/12,dx=Math.sin(a),dz=Math.cos(a)
        const r=2.196+.455*Math.cos(j*2.4),u=x+r*dx,w=z+r*dz
        ctx.put('rock',j%2?0x474866:0x6a5d7c,u,seaLevel(u,w)-.194,w,.971,.57+.278*Math.cos(4.71*j),.848,.19,a,.093)
        ctx.put('copper',bronze,x+1.355*dx,y+h-.743,z+1.355*dz,.043,1.138,.043)
        if(j%2===0)ctx.glow('bud',i?0x8cf2f7:0xffbe78,x+1.557*dx,y+h-.113,z+1.557*dz,.082,.076,.086)
      }
      weathered(ctx,m,site,i)
      if(i)tideglass(ctx,m,material,site)
      else compass(ctx,m,material,site)
    }
    m.flush(i?'Pearlveil · reef lights':'Brasswick · compass shoals')
  }
}
