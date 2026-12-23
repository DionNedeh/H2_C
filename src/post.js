import {deliveryRoute} from './isles.js'
import {here,districtAt} from './land.js'

export const box=here(5.07,2.18)
const regions={
  lake:[[-20,-27],[-14,-21],[-11.8,-13.7],[-5.6,-10.9],[0,-6.2]],
  quay:[[-12,-51],[-8,-39.3],[-5.71,-32.4],[4.15,-24],[-.31,-11]],
  belfry:[[15.11,-56.1],[13.8,-45.6],[7.46,-38.26],[4.93,-27.3],[.64,-14]],
  pier:[[18.32,-24.2],[26.4,-20.56],[32.32,-12.47],[21.15,-5.24],[13.83,-2.19]],
  lagoon:[[31.84,-12.74],[27.9,-6.05],[21.22,-5.27],[14.65,-2.21],[7.11,3.54]]
}
for(const id in regions)regions[id]=[...regions[id].map(p=>here(...p)),box]
export function postalRun(place){
  if(place.city)return {id:place.id,from:place.guest,route:deliveryRoute(place),port:place.city.name,index:0,elapsed:0}
  const {x,z}=place
  const region=place.trade==='inn'?'lake':z<=-45?(x<2?'quay':'belfry'):z< -22?'pier':'lagoon'
  return {id:place.id,from:place.guest,route:regions[region],index:0,elapsed:0,region}
}
// The postbox has a wider drop zone than the intermediate wind chimes.
export const postalRadius=post=>post.index===post.route.length-1?2.23:1.95
export function postalGoal(post){
  const p=post.route[post.index]
  return {p,label:post.index===post.route.length-1?(post.port||'Garden')+' postbox':'Wind chime '+(post.index+1)+' / '+(post.route.length-1)}
}
// The letter takes over the marker while it is out. A tracked place waits
// behind it and leads the way again after the delivery.
export function startPost(s,origin,signal){
  const a=s.visits
  a.post=postalRun(origin)
  const door=origin.trade==='inn'?s.quest.inn:origin.door
  a.post.origin=districtAt(door.x,door.z)
  signal('say',origin.guest+'  ·  Follow the chimes to the '+(origin.city?.name||'garden')+' postbox. My letter knows the way!')
}
export function tickPost(s,dt,keys,signal){
  const a=s.visits,post=a.post
  if(!post||s.room||s.quest.trip||['music','choose'].includes(s.quest.stage))return
  if(keys.cancel&&!s.aim){
    a.post=null;signal('hint','Letter returned. Press [P] in the shop to try again.');return
  }
  post.elapsed+=dt
  return checkPost(s,signal)
}
// Check both ends of a movement tick, counting time only once. A
// pending target needs another check after movement, a hit never does.
export function checkPost(s,signal){
  const a=s.visits,post=a.post
  if(!post)return
  const point=post.route[post.index]
  const last=post.index===post.route.length-1
  const close=Math.hypot(s.p.x-point.x,s.p.z-point.z)<postalRadius(post)
  if(!close||Math.abs(s.p.y-point.y)>(last?2.7:5.6))return post
  post.index++
  if(post.index<post.route.length){signal('chime',post.index);return}
  const best=a.best.get(post.id)??Infinity
  a.best.set(post.id,Math.min(best,post.elapsed))
  a.lastPosted=post
  a.post=null
  signal('posted',{post,best})
}
