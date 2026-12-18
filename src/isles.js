import {CatmullRomCurve3,Vector3,MathUtils} from 'three'
import {brassLots,pearlLots,gradeShops} from './plots.js'

// World coordinates shared by navigation, the skyline, street meshes and
// rail. Each island rises out of the existing sea, within its mountain rim.
export const brass={id:1,name:'Brasswick',x:106,z:-13,y:3.1,r:35,station:[-25,8],roof:[-26,11],post:[-19,8]}
export const pearl={id:2,name:'Pearlveil',x:0,z:-139,y:3.5,r:35,station:[3,25],roof:[0,26],post:[6,20]}
export const cities=[brass,pearl]
export const cityOf=id=>id>=10?pearl:id>=7?brass:null
export function islandAt(x,z,pad=0){
  if(x<66&&z> -99)return null
  for(const c of cities)if((x-c.x)**2+(z-c.z)**2<=(c.r+pad)**2)return c
  return null
}
const rise=MathUtils.smoothstep
const orchard=gradeShops(brassLots,(u,w)=>brass.y+2*rise(u,-14,12)+1.35*rise(-w,2,16))
const reef=gradeShops(pearlLots,(u,w)=>pearl.y+1.8*rise(-w,-17,5)+1.24*rise(Math.abs(u),9,22))
export function terrace(c,x,z){
  return (c===brass?orchard:reef)(x-c.x,z-c.z)
}
export function spot(c,u,w){
  const x=c.x+u,z=c.z+w
  return new Vector3(x,terrace(c,x,z),z)
}
export function quaySurvey(c){
  return Array.from({length:124},(_,i)=>{
    const a=i*Math.PI*2/124,nx=-Math.sin(a),nz=-Math.cos(a)
    const {x,y,z}=spot(c,-34.54*nx,-34.54*nz)
    return {x,y,z,nx,nz}
  })
}
export const wards=[
  [brass,'Pendulum Quay',-20,7],[brass,'Mainspring Square',0,1],[brass,'Apricot Heights',17,-12],
  [pearl,'The Glass Landing',2,19],[pearl,'Lacewater',-16,-4],[pearl,'The Nacre Court',13,-10]
].map(([city,name,x,z],i)=>({city,id:7+i,name,p:spot(city,x,z),r:9}))
export function wardAt(c,x,z){
  let d=Infinity,region
  for(const w of wards){
    if(w.city!==c)continue
    const q=(w.p.x-x)**2+(w.p.z-z)**2
    if(q<d){region=w.id;d=q}
  }
  return region
}
export const porters=cities.map(city=>({
  id:'station/'+city.id,name:city.name+' · Skytrain',city,p:spot(city,...city.station)
}))
// A pair of interlaced avenues gives each city a different silhouette.
// Postal routes, lamps, tree beds and the atlas follow these same surveys.
export const avenues=[
  [
    [[-30,8],[-20,7],[-10,3],[0,1],[10,-5],[17,-12],[22,-22]],
    [[-19,19],[-16,10],[-14,0],[-17,-13],[-10,-21],[3,-23],[17,-12],[23,0],[17,14],[4,21],[-9,19],[-19,19]],
    [[-5,29],[-4,18],[-6,9],[0,1],[3,-8],[3,-23]],
    [[-17,-13],[-8,-10],[3,-8],[13,-9]],
    [[-6,9],[6,12],[17,14],[27,14]]
  ],
  [
    [[3,30],[3,25],[2,19],[-4,11],[-11,4],[-16,-4],[-18,-16],[-6,-22],[8,-18],[13,-10],[18,1],[13,12],[2,19]],
    [[-27,4],[-16,-4],[-5,-8],[3,-10],[13,-10],[26,-12]],
    [[-21,19],[-15,11],[-11,4],[-2,2],[8,5],[13,12],[23,18]],
    [[-6,-22],[-5,-8],[-2,2],[-4,11]],
    [[8,-18],[14,-25]]
  ]
]
// The map, stone inlay and planted borders all use the same centre lines.
export const cityRoutes=cities.map((city,i)=>avenues[i].map(line=>{
  const path=new CatmullRomCurve3(line.map(p=>spot(city,...p)))
  return path.getSpacedPoints(Math.ceil(path.getLength()*3.5))
}))
export function nearestStreet(city,door){
  let nearest
  for(const road of cityRoutes[city.id-1])for(const p of road){
    if(!nearest||p.distanceToSquared(door)<=nearest.distanceToSquared(door))nearest=p
  }
  return nearest
}
export const postRuns=[
  [[-10,3],[3,-8],[17,-12],[17,14],[-6,9]],
  [[-4,11],[-16,-4],[-6,-22],[13,-10],[13,12]]
].map((rows,i)=>[...rows,cities[i].post].map(p=>spot(cities[i],...p)))
// The post starts in each sender's neighbourhood, always finishing at
// the station box. The shops on each side share a route for time trials.
export function deliveryRoute(room){
  const loop=postRuns[room.city.id-1]
  const turns=loop.slice(0,-1)
  const first=turns.reduce((closest,p,i)=>p.distanceToSquared(room.door)<turns[closest].distanceToSquared(room.door)?i:closest,0)
  return [...turns.slice(first),...turns.slice(0,first),loop.at(-1)]
}
