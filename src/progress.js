import {districts,districtAt,allDistricts} from './land.js'
import {cityOf,cities} from './isles.js'
import {fieldPins,observeVoyage,voyageGoal,passageGoal,wardPins,chapter,wildlife,doors,entryById} from './almanac.js'
import {addresses,allAddresses,guestHouses,inn} from './places.js'
import {conversations,heard} from './luna.js'
import {berths,nursery,conductor,chimes,pip} from './journey.js'

// The same identifiers drive the star chart, milestones, history and save.
// Each achievement occupies exactly one point, even on a faster repeat run.
export const feats=[
  ['pip','The lost moon','Meet Pip by the garden pond and offer to guide the fry.',0],
  ['leap','Koi Leap','Follow the golden wake to Tideglass or walk to the pier.',1],
  ['bells','The inn’s call','Lead Pip’s fry to the bells. Echo both phrases with A, S and D.',1],
  ['moor','A home for the inn','Meet Orla at the shore and guide the inn to its first festival.',5],
  ['rail','The midnight express','Board with Cato and stay aboard until Nyx steps off at the belfry.',3],
  ['festival','Two nights out','Take the inn to the other festival.',5],
  ['tide','An upside-down sea','Ask Nell beside the lotus pool to raise the tide.',4],
  ['weave','A road of light','Hold Q on the ground. Aim at another district and ride the whole arc.',1],
  ['ring','Through the sky ring','Aim a long Koi Leap. Bend with A or D until the ring lights up and fly through it.',1]
].map(([id,title,hint,region])=>({id,title,hint,region}))
export const totalStars=feats.length+districts.length+addresses.length*2
export const ranks=[
  {at:0,name:'Stargazer',trail:'Lilac dusk',colors:[0xe393ff,0xffcb62]},
  {at:4,name:'Lamplighter',trail:'Lantern gold',colors:[0xffb348,0xffee9e]},
  {at:10,name:'Wayfinder',trail:'Tideglass',colors:[0x48e4f4,0xb7fff9]},
  {at:20,name:'Starweaver',trail:'Rose comet',colors:[0xff70ae,0xffc3a4]},
  {at:34,name:'Moonkeeper',trail:'Winter moon',colors:[0x779aff,0xe8f9ff]},
  {at:totalStars,name:'Guardian of Vesper',trail:'Aurora',colors:[0x68ffe7,0xff94f2,0xffdd85,0xa39aff]}
]
export const rankAt=count=>ranks.reduce((level,r,i)=>count>=r.at?i:level,0)
const areaKey=i=>'district/'+i

// Fixed landing points clear of shopfronts, the two berths and the rail
// supports. The district centres themselves can be in a pool or under Cato.
const landings=[[0,10],[4,-29],[-17,-53],[14,-58],[28,-6],[-21,-30],[-31,-10]]
export function travelStatus(s){
  const stars=s.journal.earned
  if(rankAt(stars.size)<2||!stars.has('rail'))return 'Level 3 and a full Skytrain ride unlock fast travel to known districts.'
  if(s.visits.post)return 'Finish your delivery before travelling.'
  if(s.voyage?.run||s.voyage?.panel)return 'Finish the activity before travelling.'
  if(cityOf(s.last)&&s.voyage.stage<chapter.length)return 'Take the Skytrain to travel between cities.'
  if(s.room)return 'Step outside to travel.'
  if(s.quest.trip||s.ride||s.aim||!s.ground)return 'Touch down to travel.'
  if(s.quest.stage!=='open')return 'Finish guiding the inn to travel.'
  return ''
}
export function travelTo(s,id){
  if(!Number.isInteger(id)||travelStatus(s))return false
  const ward=wardPins.find(w=>w.area===id)
  if(ward){
    if(s.voyage.stage<chapter.length||!s.voyage.marks.has(ward.id))return false
  }else if(!landings[id]||!s.journal.earned.has(areaKey(id)))return false
  const [x,z]=ward?[ward.p.x,ward.p.z]:landings[id],inn=s.quest.inn
  if(Math.hypot(inn.x-x,inn.z-z)<4.25)return false
  s.restore(x,z,Math.PI)
  if(s.visits.pin===(ward||districtPins[id]))s.visits.pin=null
  s.visits.speaking=null
  s.journal.dirty=true
  return true
}
export const districtPins=districts.map(d=>({id:areaKey(d.id),name:d.name,p:d.p,area:d.id}))
export const stops=[
  {id:'pip',name:'Pip · Garden',p:pip},{id:'pier',name:'Tideglass bells',p:chimes},
  {id:'tide',name:'Nell · Lagoon',p:nursery},{id:'rail',name:'Cato · Skytrain',p:conductor}
]
export const destinations=[...allAddresses,...districtPins,...stops,...conversations,...fieldPins]
export const placeOf=(s,r)=>{
  const p=r===inn?s.quest.inn:r.door
  return districtAt(p.x,p.z)
}
export function sourceOf(s,r,post=false){
  const key=(post?'post/':'order/')+r.id
  const carrying=post&&s.visits.post?.id===r.id
  return s.journal.earned.get(key)??(carrying?s.visits.post.origin:null)??placeOf(s,r)
}
export const awardKeys=[
  ...feats.map(f=>f.id),...districtPins.map(p=>p.id),
  ...addresses.flatMap(r=>['order/'+r.id,'post/'+r.id])
]
export function describeStar(key,where){
  const [type,id]=key.split('/')
  const r=addresses.find(r=>r.id===id)
  const place=allDistricts[where].name
  switch(type){
    case 'order':return {title:r.item+' for '+r.guest,place:r.name+' · '+place}
    case 'post':return {title:r.guest+'’s letter delivered',place:r.name+' · '+place+' → Garden postbox'}
    case 'district':return {title:'Discovered '+place,place:'District discovery'}
    default:return {title:feats.find(f=>f.id===key).title,place}
  }
}
export function nextFestival(s){
  const first=s.journal.earned.get('moor')
  return first===2?1:0
}
// After the story offer a nearby objective before routing back to Vesper.
function unfinished(s,city){
  const m=s.voyage.marks,v=s.visits
  const match=r=>r.city===city
  const visit=wardPins.find(w=>match(w)&&!m.has(w.id))
  if(visit)return {p:visit.p,label:visit.name,hint:'Discover '+visit.name+' in '+city.name}
  const nature=wildlife.find(e=>match(e)&&!m.has(e.id))
  if(nature)return {p:nature.p,label:nature.name,hint:'Stand still by the '+nature.name.toLowerCase()+' and press E to watch'}
  const riddle=doors.find(e=>match(e)&&!m.has(e.id))
  if(riddle)return {p:riddle.p,label:riddle.name,hint:'Solve the riddle behind the little door'}
  const rooms=guestHouses.filter(match)
  const house=rooms.find(r=>v.orders.has(r.id))||rooms.find(r=>!v.done.has(r.id))||rooms.find(r=>!v.best.has(r.id))
  if(house)return {p:house.door,label:house.name,hint:(v.done.has(house.id)?'Carry a letter from ':'Finish the order at ')+house.name}
}
export function nextGoal(s){
  const j=s.journal,q=s.quest
  if(!j||q.stage!=='open')return q.goal()
  const has=k=>j.earned.has(k)
  if(!has('rail'))return {...q.goal(),hint:'Ride the midnight express all the way back to Cato'}
  const onward=voyageGoal(s)
  if(onward)return j.earned.size===totalStars&&onward.hint?{...onward,hint:'All stars lit in Vesper · '+onward.hint}:onward
  if(j.earned.size===totalStars&&s.voyage.marks.size===entryById.size){
    const remaining=conversations.filter(m=>!heard(s.luna,m))
    const stop=remaining.find(m=>!m.city&&!cityOf(s.last)||m.city===cityOf(s.last))||remaining[0]
    if(stop){
      const route=passageGoal(s,{p:stop.p,label:stop.name,hint:'Press L at the marker to talk to Luna'})
      return {...route,hint:'Both constellations complete · '+route.hint}
    }
    return passageGoal(s,{p:pip,label:'Pip · Garden',hint:'Both constellations complete · All of Luna’s stories found · J to look north'})
  }
  if(cityOf(s.last))return unfinished(s,cityOf(s.last))||passageGoal(s,{p:conductor})
  if(!has('festival'))return {p:q.inn,label:'Orla · Walking inn',hint:'Bring Orla to '+berths[nextFestival(s)].name+' for the second festival'}
  if(!has('tide'))return {p:nursery,label:'Nell · Lagoon',hint:'Ask Nell to lift the tide at Lotus Lagoon'}
  const missing=districtPins.find(r=>!has(r.id))
  if(missing)return {p:missing.p,label:missing.name,hint:'Discover '+missing.name+' · T to face the marker'}
  const orders=s.visits.orders
  const shop=addresses.find(r=>orders.has(r.id))||addresses.find(r=>!s.visits.done.has(r.id))||addresses.find(r=>!s.visits.best.has(r.id))
  if(shop){
    const action=s.visits.done.has(shop.id)?'Carry a letter from ':orders.has(shop.id)?'Finish the order at ':'Meet '+shop.host+' at '
    return {p:shop===inn?q.inn:shop.door,label:shop.name,hint:action+shop.name}
  }
  if(!has('weave')||!has('ring'))return {p:chimes,label:'Koi Leap · Tideglass',hint:has('weave')?'Bend a long Koi Leap through a sky ring':'Draw a shortcut between two districts with Q'}
  if(s.voyage.marks.size<entryById.size){
    for(const city of [null,...cities]){
      const goal=unfinished(s,city)
      if(goal)return passageGoal(s,goal)
    }
  }
  return {p:pip,label:'Pip · Garden',hint:'Both constellations complete · J to see the sky'}
}
export function trackedGoal(s){
  const pin=s.visits.pin
  return pin?passageGoal(s,{p:pin===inn?s.quest.inn:pin.door||pin.p,label:pin.name}):nextGoal(s)
}

export function newJournal(){
  return {earned:new Map(),trail:0,auto:true,dirty:false,restored:false,status:'',onAward:null}
}
export function chooseTrail(j,index){
  if(!ranks[index]||ranks[index].at>j.earned.size)return false
  j.trail=index;j.auto=false;j.dirty=true
  return true
}
function award(s,key,area){
  const j=s.journal
  if(j.earned.has(key))return
  const from=rankAt(j.earned.size)
  j.earned.set(key,area)
  const level=rankAt(j.earned.size)
  j.dirty=true
  if(level>from&&j.auto)j.trail=level
  j.onAward?.(key,area,level,level>from)
}

// A district is discovered on landing or by visiting one of its doors.
// A passing train, indoor coordinates and Koi previews never count.
export function observeProgress(s){
  const j=s.journal,q=s.quest,a=s.visits
  observeVoyage(s)
  if(cityOf(s.last)||s.room?.city){
    if(s.links.length>1)award(s,'weave',s.links[1].b)
    if(s.rings>0)award(s,'ring',s.last)
    return
  }
  if(q.stage==='choose'&&a.pin===inn)a.pin=null
  if(s.room){
    const area=placeOf(s,s.room)
    award(s,areaKey(area),area)
    if(a.pin===districtPins[area])a.pin=null
  }else if(s.ground&&!s.ride&&!q.trip){
    const d=districts[s.last]
    if((s.p.x-d.p.x)**2+(s.p.z-d.p.z)**2<=d.r*d.r){
      award(s,districtPins[d.id].id,d.id)
      if(a.pin===districtPins[d.id])a.pin=null
    }
    if(a.pin?.p&&a.pin.area==null&&a.pin.region==null&&a.pin.p.distanceToSquared(s.p)<6.25)a.pin=null
  }
  if(q.stage!=='intro')award(s,'pip',0)
  if(s.unlocked)award(s,'leap',1)
  if(q.stage!=='intro'&&q.stage!=='shoal'&&q.stage!=='music')award(s,'bells',1)
  if(q.stage==='open'&&q.docked!==null){
    const place=q.docked===0?2:6
    award(s,'moor',place)
    if(j.earned.get('moor')!==place)award(s,'festival',place)
  }
  if(q.roundTrip)award(s,'rail',3)
  if(q.nursery)award(s,'tide',4)
  if(s.links.length>1)award(s,'weave',s.links[1].b)
  if(s.rings>0&&!j.earned.has('ring'))award(s,'ring',districtAt(s.p.x,s.p.z))
  if(j.orders!==a.done.size||j.posted!==a.best.size){
    for(const room of addresses){
      if(a.done.has(room.id))award(s,'order/'+room.id,placeOf(s,room))
      if(a.best.has(room.id)){
        const origin=a.lastPosted?.id===room.id?a.lastPosted.origin:null
        award(s,'post/'+room.id,origin??placeOf(s,room))
      }
    }
    j.orders=a.done.size;j.posted=a.best.size
  }
}
