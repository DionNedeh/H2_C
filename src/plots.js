import {MathUtils} from 'three'

// Plots are in local island coordinates. The last value faces the front
// door toward the street. Keys match the address book, independent of order.
export const vesperLots={
  teahouse0:[-26.1,-54.8,1.59],
  lanterns0:[-22.4,-62,.2],
  bakery0:[-17,-64,-.13],
  clockworks0:[-7,-57,-.3],
  apothecary0:[-5.49,-45.45,3.08],
  library0:[1,-46,3.37],
  teahouse1:[10.96,-52.25,-2.52],
  lanterns1:[2.3,-60.6,.66],
  bakery1:[26,-62.6,-1.76],
  clockworks1:[21.9,-49.2,-1.7],
  apothecary1:[21.4,-35.9,-2.97],
  library1:[-2.5,-38,.29],
  bakery2:[11,-24,2.72],
  teahouse2:[14,-34,-.47],
  library2:[19.8,-29.95,-.6],
  lanterns2:[38,-9.6,-1.7],
  clockworks2:[36,-20,-1.18],
  apothecary2:[18,-8.9,.18]
}
export const brassLots={
  clockworks:[-22,0,.45],bakery:[-20,-18,1.04],library:[8.1,-26,-.28],
  lanterns:[25,-9,-1.4],teahouse:[14.7,22.5,3.48],apothecary:[-10,24,2.81]
}
export const pearlLots={
  library:[-9,17,1.29],lanterns:[-24.2,-5.35,.74],teahouse:[-12.35,-26.25,.76],
  apothecary:[8,-25,-.25],clockworks:[24,-2,-1.51],bakery:[14,18,-2.95]
}

// The circular walking obstacle leaves the corners of a rectangular shop
// exposed. Resolve those in the building's frame, including the bay windows.
export function shopContact(x,z,house,radius){
  const dx=x-house.x,dz=z-house.z
  if(Math.abs(dx)>3||Math.abs(dz)>3)return null
  const a=Math.sin(house.angle),b=Math.cos(house.angle)
  const scale=house.scale??(house.city?1:.97)
  const u=dx*b-dz*a,v=dx*a+dz*b
  const side=u-MathUtils.clamp(u,-1.93*scale,1.93*scale)
  const end=v-MathUtils.clamp(v,-1.67*scale,1.97*scale)
  const d=Math.hypot(side,end)
  if(d>=radius-1e-6)return null
  if(!d){
    // Inside the walls, after a fall onto the roof. Leave by the nearest one.
    const wide=1.93*scale-Math.abs(u),back=v+1.67*scale,front=1.97*scale-v
    const near=Math.min(wide,back,front)
    const s=near===wide?(u<0?-1:1)*(1.93*scale+radius):u
    const e=near===wide?v:near===back?-1.67*scale-radius:1.97*scale+radius
    return {x:house.x+s*b+e*a,z:house.z+e*b-s*a}
  }
  const k=radius/d-1
  return {x:x+(side*b+end*a)*k,z:z+(end*b-side*a)*k}
}

// Set the floor and front step level, then blend into the hillside. Both
// the walkable surface and the rendered stone use the same height function.
export function gradeShops(lots,base){
  const sites=Object.values(lots).map(([x,z,a])=>({x,z,c:Math.cos(a),s:Math.sin(a),y:base(x,z)}))
  // Only a few strips of each hillside contain shops. Keep the order
  // of the lots in each, including where two foundations overlap.
  const row=z=>Math.floor(z/4),empty=[]
  const first=Math.min(...sites.map(s=>row(s.z-6))),last=Math.max(...sites.map(s=>row(s.z+6)))
  const strips=Array.from({length:last-first+1},()=>[])
  for(const site of sites)for(let j=row(site.z-6);j<=row(site.z+6);j++)strips[j-first].push(site)
  return (x,z)=>{
    const h=base(x,z),j=row(z)
    const near=j>=first&&j<=last?strips[j-first]:empty
    let sum=0,weight=0
    for(let i=0;i<near.length;i++){
      const site=near[i]
      const dx=x-site.x,dz=z-site.z
      if(Math.abs(dx)>5.8||Math.abs(dz)>5.8)continue
      const u=Math.abs(dx*site.c-dz*site.s),v=dx*site.s+dz*site.c
      const house=Math.max(u-2.02,Math.abs(v)-1.74)
      const step=Math.max(u-.89,Math.abs(v-1.8)-.61)
      const edge=Math.min(house,step)
      if(edge<=0)return site.y
      if(edge>=1.86)continue
      const w=1-MathUtils.smoothstep(edge,0,1.86)
      sum+=(site.y-h)*w;weight+=w
    }
    return h+sum/Math.max(1,weight)
  }
}
