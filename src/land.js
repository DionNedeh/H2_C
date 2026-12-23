import {MathUtils,Vector3,CatmullRomCurve3} from 'three'
import {islandAt,terrace,wards,wardAt} from './isles.js'
import {vesperLots,gradeShops} from './plots.js'
const {smoothstep:fade,lerp}=MathUtils
// The promenade climbs from the garden through the port. At the western
// shore it sinks gently below the shallows, with two dry berths for the inn.
export const tide=-.12
export const lotusPool={x:27,y:.934,z:-11,r:3.94}
export const waterLevel=(x,z)=>(x-lotusPool.x)**2+(z-lotusPool.z)**2<lotusPool.r**2?lotusPool.y:tide
// Everything that walks asks for the ground beneath it several times a picture.
// Math.hypot answers each time with a number of its own on the heap.
const far=(x,z)=>Math.sqrt(x*x+z*z)
export function shore(x,z){
  return far((x+2)/59,(z+29)/55)+.022*Math.sin(.27*x+.08*z)+.019*Math.cos(.3*z-.09*x)
}
function hillside(x,z){
  const west=-x+.99*Math.sin(.31*z)+.43*Math.sin(.65*z)
  const north=-z+.83*Math.sin(.3*x)
  let h=2*fade(north,8,26)+fade(north,37,46)+3*fade(north,39,56)*fade(x,-10,9)
  h=lerp(h,1,fade(x,12,23)*(1-fade(north,22,43)))
  const salt=fade(west,6,17)*(1-fade(north,40,50))
  const wade=-.241+.019*Math.sin(.27*x+.38*z)
  h=lerp(h,wade,salt)
  h=lerp(h,.21,1-fade(far(x+36,z+10),3,7.5))
  h=lerp(h,.13,1-fade(far(x+26,z+44),3,6))
  h=lerp(h,-.24,1-fade(far(x+4.5,z-2),3.16,3.68))
  h=lerp(h,.71,1-fade(far(x-27,z+11),3.3,4.1))
  const fringe=fade(shore(x,z),.82,1.055)
  const hills=fade(x,34,53)*(1-fade(z,1,16))+fade(-z,66,83)
  h+=hills*(2.84+.77*Math.sin(x*.46)+1.18*Math.cos(z*.31))
  return lerp(h,-.35,fringe)
}
const vesperHeight=gradeShops(vesperLots,hillside)
export function elevation(x,z){
  const city=islandAt(x,z,2)
  return city?terrace(city,x,z):vesperHeight(x,z)
}
export const here=(x,z)=>new Vector3(x,elevation(x,z),z)
export const districts=[
  ['Celestial Garden',0,3,13],
  ['Tideglass Pier',5,-32,8],
  ['Bellwater Market',-17,-53,10],
  ['The High Belfry',15,-62,9],
  ['Lotus Lagoon',28,-10,8],
  ['The Walking Quarter',-21,-30,11],
  ['Poppy Cove',-36,-10,7]
].map(([name,x,z,r],id)=>({name,id,p:here(x,z),r}))
export const allDistricts=[...districts,...wards]
export function districtAt(x,z){
  const city=islandAt(x,z)
  if(city)return wardAt(city,x,z)
  let region=0,d=Infinity
  for(const place of districts){
    const delta=(x-place.p.x)**2+(z-place.p.z)**2
    if(delta<d){d=delta;region=place.id}
  }
  return region
}
// The elevated track is shared by the rails, the carriages and the passenger.
export const rail=new CatmullRomCurve3([
  [13,10.8,-61],[27,12,-53],[39,12,-28],[38,11,-3],[20,10,9],[0,10,18],
  [-17,11,4],[-19,13,-21],[-29,12,-47],[-22,13,-69],[-3,12,-72]
].map(p=>new Vector3(...p)),true)
rail.arcLengthDivisions=480
export const carriageGap=3.46/rail.getLength()
// Paths are described by their bends, with a half-width for each road.
export const roads=[
  [1.95,[[0,20],[0,9],[.47,6],[1.58,2],[0,-4.7],[-1,-10],[.7,-17],[4,-23],[4,-31],[2,-35]]],
  [1.62,[[1.55,2],[7.6,-1.2],[15,-2],[21,-5],[28,-6],[34,-11],[31,-18],[22,-21],[15,-27],[5,-32]]],
  [2.08,[[5,-31],[-4,-32],[-10,-33],[-17,-36],[-23,-42],[-26,-44],[-24,-48],[-18,-53],[-12,-51],[-4,-50],[4,-54],[14,-61],[21,-65]]],
  [1.68,[[4,-31],[8,-39],[14,-45],[17,-54],[15,-62]]],
  [1.49,[[0,-6],[-6,-11],[-12,-14],[-24,-12],[-36,-10]]],
  [1.38,[[30,-18],[32,-27],[27,-37],[15,-44]]]
]
export const roadPaths=roads.map(([width,points])=>{
  const curve=new CatmullRomCurve3(points.map(([x,z])=>new Vector3(x,0,z)))
  return {width,route:curve.getSpacedPoints(Math.ceil(curve.getLength()*5))}
})
export const plazas=[[7.6,-1.2,4],[3,-32,6],[-17,-53,7],[15,-62,6],[28,-11,6],[0,11,1.7]]
