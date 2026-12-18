import {MeshBasicMaterial} from 'three'
import {joint} from './art.js'
import {masonry} from './harbor-mesh.js'
import {harborAtlas,tile} from './harbor-atlas.js'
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

export function leadingLights(ctx){
  // Reuse the waterfront texture atlas. One static draw per crossing and
  // a single moving part for each marker, with no additional point lights.
  const material=new MeshBasicMaterial({map:harborAtlas(),vertexColors:true})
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
      if(i)tideglass(ctx,m,material,site)
      else compass(ctx,m,material,site)
    }
    m.flush(i?'Pearlveil · reef lights':'Brasswick · compass shoals')
  }
}
