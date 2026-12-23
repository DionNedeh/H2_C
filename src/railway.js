import {Mesh,MeshBasicMaterial,MeshLambertMaterial} from 'three'
import {rail,elevation,shore} from './land.js'
import {branches,switchDistance} from './crossing.js'
import {islandAt} from './isles.js'
import {seaLevel} from './world.js'
import {beam,courses} from './structure.js'

const gold=0xd29858,bronze=0x906048,ink=0x422e47
const circuit=rail.getLength(),bay=circuit*7/132
const reach=2.24
export const viaductStart=10*bay,viaductEnd=191
const overrun=6.4
const loop={
  length:circuit,closed:true,
  at:(d,out)=>rail.getPointAt((1+d/circuit)%1,out),
  // Leave the inn's two moorings and its path across the shallows open.
  piers:[...Array.from({length:10},(_,i)=>(i+1)*bay),viaductEnd,15*bay,16*bay,17*bay,18*bay,circuit-3.6],
  paint:0x52394a,light:0xffb96a
}
export const guideways=[loop,...branches.map(({at,length,city},i)=>({
  city,at,length:length+overrun,
  // Stations along each route in metres, clear of the lower loop, the
  // two seawalls, street entrances and the passenger transfer arcs.
  piers:[...(i?[14,27,41,54,67,80.6]:[12,21,40,54,68,80]),length+3.5],
  paint:i?0x2a4164:0x593447,light:i?0x94f9ff:0xffbd71
}))]

export function frame(line,d){
  const p=line.at(d),t=line.at(d+.055).sub(line.at(d-.055)).normalize()
  const yaw=Math.atan2(t.x,t.z)
  return {x:p.x,y:p.y,z:p.z,nx:Math.cos(yaw),nz:-Math.sin(yaw),yaw,pitch:-Math.asin(t.y)}
}
export function deckRows(line){
  const start=line.closed?0:switchDistance
  const n=Math.ceil((line.length-start)/.6)
  const distances=new Set()
  for(let i=0;i<n;i++)distances.add(start+i*(line.length-start)/n)
  if(!line.closed)distances.add(line.length)
  for(const d of line.piers)for(const k of [-reach,0,reach])distances.add(d+k)
  return [...distances].sort((a,b)=>a-b).map(d=>frame(line,d))
}

function roadway(scene,line){
  const rows=deckRows(line)
  // Treads at ±.69, height .391 minus the wheel radius of .262.
  const steel=[[line.paint,0,1.54,-.151,.005],[ink,0,.58,-.31,-.138]]
  const light=[]
  for(const side of [-1,1]){
    steel.push([gold,side*.69,.178,-.012,.129],[bronze,side*.735,.104,-.172,-.081])
    light.push([line.light,side*.782,.023,.014,.079])
  }
  for(const [profiles,Material] of [[steel,MeshLambertMaterial],[light,MeshBasicMaterial]]){
    const road=new Mesh(courses(rows,profiles,line.closed),new Material({vertexColors:true}))
    road.receiveShadow=road.castShadow=profiles===steel
    road.name=(line.city?.name??'Vesper')+(profiles===steel?' · Skytrain':' · running lights')
    scene.add(road)
  }
}

function pier(ctx,line,d){
  const {put,glow,solid}=ctx,{x,y,z,nx,nz,yaw,pitch}=frame(line,d)
  const wet=!islandAt(x,z)&&shore(x,z)>.98
  const floor=wet?seaLevel(x,z):elevation(x,z)
  const base=floor-.64,top=y-.61
  put('limestone',0x806487,x,(top+base)/2,z,.31,top-base,.31)
  put('giltPost',bronze,x,floor-.055,z,.524,1.012,.524)
  put('giltPost',gold,x,floor+.462,z,.427,.13,.427)
  if(!wet)solid(x,base,z,.436,y-base)
  // A level capital carries a narrow, pitched saddle. Its upper face
  // beds inside the central girder, including on the steep approaches.
  put('giltPost',bronze,x,y-.819,z,.427,.374,.427)
  put('giltPost',gold,x,y-.648,z,.594,.175,.594)
  put('casing',line.paint,x,y-.48,z,.53,.441,.38,0,yaw)
  put('gilt',gold,x,y-.298,z,1.66,.334,.888,pitch,yaw)
  put('giltPost',gold,x,y-2.29,z,.388,.38,.388)
  // An inset enamel stave connects each side lamp to its footing. Even on
  // the approaches the inlay stays inside the column's collision radius.
  const foot=floor+.475,head=y-2.373
  for(const s of [-1,1]){
    const b=frame(line,d+s*reach)
    const seat={x:b.x,y:b.y-.303,z:b.z}
    put('gilt',bronze,seat.x,seat.y,seat.z,.729,.185,.428,b.pitch,b.yaw)
    beam(put,'gilt',gold,{x,y:y-2.29,z},seat,.161,.176,.058)
    put('giltPost',bronze,x+.345*s*nx,y-2.29,z+.345*s*nz,.175,.159,.175,Math.PI/2,yaw+Math.PI/2)
    glow('bud',line.light,x+.415*s*nx,y-2.29,z+.415*s*nz,.101)
    const u=x+.305*s*nx,w=z+.305*s*nz
    put('casing',line.paint,u,(head+foot)/2,w,.051,head-foot,.124,0,yaw)
    put('gem',gold,u+.027*s*nx,foot+.358,w+.027*s*nz,.056,.376,.164,0,yaw)
    // A pair of swept brass leaves opens into the lamp collar. The
    // coloured boss at the base sits on the point of the raised setting.
    for(const k of [-1,1]){
      put('gem',gold,x+s*.289*nx-k*.097*nz,head-.299,z+s*.289*nz+k*.097*nx,.049,.279,.073,k*.342,yaw)
    }
    const boss=[line.light,u+.069*s*nx,foot+.358,w+.069*s*nz,.032,.203,.085,0,yaw]
    if(wet)glow('gem',...boss)
    else put('gem',...boss)
  }
}

// A shallow lattice carries the span above the Walking Quarter without
// putting columns on the route the player draws for the inn.
function viaduct({put,glow}){
  const start=viaductStart,end=viaductEnd,n=Math.ceil((end-start)/1.45)
  for(const s of [-1,1]){
    let last
    for(let i=0;i<=n;i++){
      const p=frame(loop,start+i*(end-start)/n)
      const foot={x:p.x+s*.604*p.nx,y:p.y-.647,z:p.z+s*.604*p.nz}
      const head={...foot,y:p.y-.107}
      if(last){
        beam(put,'casing',loop.paint,last.foot,foot,.111,.134)
        beam(put,'gilt',gold,i%2?last.head:last.foot,i%2?foot:head,.074)
      }
      beam(put,'gilt',bronze,head,foot,.082)
      // The diagonals share a riveted plate at their alternating upper
      // and lower joints. Tie both trusses together at each lit bay.
      const {nx,nz,yaw}=p
      const y=i%2?foot.y+.044:head.y-.077
      put('casing',ink,foot.x+.05*s*nx,y,foot.z+.05*s*nz,.049,.184,.184,Math.PI/4,yaw)
      put('gem',gold,foot.x+.078*s*nx,y,foot.z+.078*s*nz,.029,.089,.089,0,yaw)
      if(i%3===0){
        if(s===1)put('casing',loop.paint,p.x,foot.y,p.z,1.21,.092,.153,0,yaw)
        glow('gem',loop.light,foot.x+.099*s*nx,y,foot.z+.099*s*nz,.022,.057,.038,0,yaw)
      }
      last={foot,head}
    }
  }
}

// Two slender ribs run down the outside of the existing diagonal braces.
// Each shoe straddles its pier, and each spandrel meets the underside of
// the rail slab. Following the survey keeps the arch on the curved grade.
function seaArches({put,glow},line){
  const warm=line.city.id===1
  const berths=line.piers.slice(warm?3:2,-1)
  const tint=warm?0xd18a50:0x7eb3bb
  function depth(d){
    const {x,y,z}=line.at(d)
    return Math.min(3.62,y-2.17-Math.max(seaLevel(x,z),elevation(x,z)))
  }
  for(const d of berths){
    const {x,y,z,yaw}=frame(line,d),h=y-depth(d)
    put('enamel',line.paint,x,h,z,.532,.334,.532)
    for(const s of [-1,1])put('giltPost',tint,x,h+s*.151,z,.542,.071,.542)
    put('casing',tint,x,h,z,1.245,.251,.371,0,yaw)
  }
  for(let i=1;i<berths.length;i++){
    const start=berths[i-1],end=berths[i],lo=depth(start),hi=depth(end)
    const segments=16
    // Tie the crowns together. A hanging faceted light marks the centre
    // of each sea arch, clear of both the cross-bracing and the tide.
    const crown=frame(line,(start+end)/2)
    const {x,y,z,yaw}=crown
    put('casing',tint,x,y-.761,z,1.12,.139,.158,0,yaw)
    put('copper',bronze,x,y-.915,z,.061,.35,.061)
    put('enamel',line.paint,x,y-1.104,z,.25,.109,.25)
    put('giltPost',tint,x,y-1.171,z,.286,.055,.286)
    glow('gem',line.light,x,y-1.365,z,.186,.313,.186)
    put('copper',tint,x,y-1.57,z,.096,.067,.096)
    for(const s of [-1,1]){
      let previous
      for(let k=0;k<=segments;k++){
        const f=k/segments,p=frame(line,start+f*(end-start))
        const fall=.761+((1-f)*lo+f*hi-.761)*(2*f-1)**2
        const x=p.x+s*.492*p.nx,z=p.z+s*.492*p.nz
        const shoe={x,y:p.y-fall,z}
        if(previous)beam(put,'casing',line.paint,previous,shoe,.119,.168,.029)
        if(k%2===0&&k!==0&&k!==segments){
          put('copper',tint,x,p.y-(fall+.103)/2,z,.043,fall-.071,.043)
          if(k===segments/2){
            put('casing',tint,x,shoe.y,z,.201,.236,.327,0,p.yaw)
            glow('gem',line.light,x+s*.104*p.nx,shoe.y,z+s*.104*p.nz,.051,.11,.082,0,p.yaw)
          }else glow('gem',line.light,x+s*.043*p.nx,shoe.y,z+s*.043*p.nz,.067,.152,.082,0,p.yaw)
        }
        previous=shoe
      }
    }
  }
}

function buffer({put,glow,solid},line){
  const {x,y,z,nx,nz,yaw}=frame(line,line.length-.339)
  put('casing',ink,x,y+.396,z,1.802,.389,.223,0,yaw)
  for(const s of [-1,1]){
    const u=x+s*.64*nx,w=z+s*.64*nz
    put('gilt',gold,u,y+.266,w,.214,.763,.496,0,yaw)
    // Inboard faces of the sprung buffers meet the engine's .542 m offset.
    const vx=x+s*.542*nx,vz=z+s*.542*nz
    put('giltPost',bronze,vx+.146*nz,y+.504,vz-.146*nx,.173,.155,.173,Math.PI/2,yaw)
    put('enamel',ink,vx+.219*nz,y+.504,vz-.219*nx,.139,.056,.139,Math.PI/2,yaw)
    put('enamel',line.paint,u,y+.602,w,.154,.088,.154)
    glow('bud',0xff8876,u,y+.678,w,.099)
    for(const k of [-1,1]){
      put('gilt',gold,x+s*.128*nx-k*.113*nz,y+.396,z+s*.128*nz+k*.113*nx,.332,.041,.043,0,yaw,-.67*s)
    }
  }
  solid(x,y-.21,z,.864,.998,undefined,true)
}
export function railwayStructure(ctx){
  for(const line of guideways){
    roadway(ctx.scene,line)
    const n=Math.ceil(line.length/1.49)
    for(let i=0;i<n;i++){
      const d=(i+.5)*line.length/n
      if(!line.closed&&d<switchDistance+.6)continue
      const {x,y,z,nx,nz,pitch,yaw}=frame(line,d)
      ctx.put('walnut',0x82484a,x,y+.019,z,1.323,.055,.19,pitch,yaw)
      ctx.put('gilt',bronze,x,y-.18,z,1.729,.121,.157,pitch,yaw)
      // Brass dogs on the inside edges of the sleepers. Tip each with
      // the grade so the ends grip the rail below the running surface.
      const rise=.032*Math.cos(pitch),run=.032*Math.sin(pitch)
      for(const s of [-1,1]){
        ctx.put('gem',gold,x+s*.56*nx-run*nz,y+.019+rise,z+s*.56*nz+run*nx,.094,.048,.071,pitch,yaw)
      }
      if(line.closed)continue
      if(i%2&&d>10&&line.piers.every(p=>Math.abs(p-d)>reach+.32)){
        ctx.put('copper',gold,x,y-.356,z,.042,.212,.042)
        ctx.put('giltPost',gold,x,y-.439,z,.112,.08,.112)
        ctx.glow('gem',line.light,x,y-.604,z,.099,.215,.099)
      }
    }
    for(const d of line.piers)pier(ctx,line,d)
    if(!line.closed){
      seaArches(ctx,line)
      buffer(ctx,line)
    }
  }
  viaduct(ctx)
}
