import {districts,allDistricts,shore} from './land.js'
import {cityOf,islandAt} from './isles.js'
import {entryById,chapter,prisms} from './almanac.js'
import {allAddresses as addresses,allShops,guestHouses} from './places.js'
import {shopContact} from './plots.js'
import {v,flat,natural,passage} from './motion.js'
import {berths} from './journey.js'
import {postalRun} from './post.js'
import {newJournal,observeProgress,awardKeys,destinations,rankAt} from './progress.js'

export const saveKey='nyx.borrowedSky.vesper.v1'
const phases=['intro','shoal','arrival','lead','docking','open']
const roomById=new Map(addresses.map(r=>[r.id,r]))
const integer=(x,limit)=>Number.isInteger(x)&&x>=0&&x<limit
const finite=x=>Number.isFinite(x)&&Math.abs(x)<1e7
const ground=(x,z)=>finite(x)&&finite(z)&&shore(x,z)<=1.02
const walkable=(x,z)=>ground(x,z)||!!islandAt(x,z)
const position=p=>Array.isArray(p)&&p.length===3&&p.every(finite)&&Math.abs(p[0])<100&&Math.abs(p[1])<60&&Math.abs(p[2])<110
const vector=p=>v().fromArray(p)
// Trail points are immutable once appended. Reset replaces the array
// and the newest point changes even after the 1,600-row window fills.
const trails=new WeakMap()
function track({keys}){
  const end=keys.at(-1),saved=trails.get(keys)
  if(saved&&saved.end===end)return saved.json
  const json=JSON.stringify(keys.map(k=>[k.p.x,k.p.y,k.p.z,k.s]))
  trails.set(keys,{end,json})
  return json
}
function pathData(rows){
  if(!Array.isArray(rows)||rows.length>1600)throw Error('Invalid trail')
  let prev=-1
  return rows.map(row=>{
    if(!Array.isArray(row)||row.length!==4||!position(row.slice(0,3))||!finite(row[3])||row[3]<=prev||row[3]<0)throw Error('Invalid trail point')
    prev=row[3]
    return {p:vector(row),s:prev}
  })
}
function savedLink(line){
  return {a:line.a,b:line.b,points:line.curve.points.map(p=>p.toArray()),hoop:line.hoop?.toArray()}
}
function readLink({a,b,points,hoop}){
  const city=cityOf(a)
  const valid=city?p=>Array.isArray(p)&&p.length===3&&p.every(finite)&&Math.abs(p[1])<60&&islandAt(p[0],p[2],9)===city:position
  if(!integer(a,allDistricts.length)||!integer(b,allDistricts.length)||city!==cityOf(b)||a===b||!Array.isArray(points)||points.length!==6||
     !points.every(valid)||hoop&&!valid(hoop))throw Error('Invalid shortcut')
  const line=passage(a,b,points.map(vector))
  if(!(line.curve.getLength()>.5))throw Error('Empty shortcut')
  line.bName=allDistricts[b].name
  if(hoop)line.hoop=vector(hoop)
  return line
}
// A later game may add to the record of a night. What this version does not
// know travels along as the text it will be stored as, so the night can go
// back there with nothing missing. The version number only has to change if
// the names below get another meaning.
const known=new Set(['version','checkpoint','earned','trail','auto','rings','memories','voyage','orders','best','pin','post',
  'stage','inn','berth','docked','finale','nursery','travel','links','school','road'])
const knownVoyage=new Set(['marks','prisms','best','postcards'])
const unknown=(record,names)=>Object.entries(record).filter(([k])=>!names.has(k)).map(([k,x])=>','+JSON.stringify(k)+':'+JSON.stringify(x)).join('')
// A checkpoint is the last patch of solid ground. Inside a shop use the
// outside of the door. A reload never places Nyx mid-jump or inside a train.
function encode(s,checkpoint,later){
  const q=s.quest,a=s.visits,j=s.journal,v=s.voyage
  const stage=q.stage==='music'?'shoal':q.stage==='choose'?(q.finale?'open':'arrival'):q.stage
  const data=JSON.stringify({
    version:1,checkpoint,earned:[...j.earned],trail:j.trail,auto:j.auto,rings:s.rings,memories:[...s.luna.memories],
    orders:[...a.orders].map(([id,o])=>[id,o.progress]),best:[...a.best],
    pin:a.pin?.id,post:a.post&&[a.post.id,a.post.index,a.post.elapsed,a.post.origin],
    stage,inn:q.inn.toArray(),berth:stage==='open'?q.docked:q.berth,docked:q.docked,finale:q.finale,
    nursery:q.nursery,travel:q.travel,
    links:s.links.filter(l=>l!==natural).map(savedLink)
  })
  const voyage=JSON.stringify({marks:[...v.marks],prisms:v.prisms,best:v.best,postcards:[...s.luna.postcards]})
  return data.slice(0,-1)+',"voyage":'+voyage.slice(0,-1)+later.voyage+'},"school":'+track(q.school)+',"road":'+track(q.road)+later.night+'}'
}
// Validate the entire record before changing the running simulation. A
// damaged or newer save stays untouched, even if another session is opened.
function decode(raw){
  const d=JSON.parse(raw)
  if(d?.version!==1||!Array.isArray(d.checkpoint)||d.checkpoint.length!==3||!d.checkpoint.every(finite)||!walkable(d.checkpoint[0],d.checkpoint[1])||!phases.includes(d.stage)||
    !position(d.inn)||!ground(d.inn[0],d.inn[2])||!integer(d.berth,2)||!integer(d.finale,1e7)||
    (d.finale?!integer(d.docked,2):d.docked!==null)||typeof d.nursery!=='boolean'||!integer(d.rings,1e7)||
    !finite(d.travel)||d.travel<0||!Array.isArray(d.links)||d.links.length>27)throw Error('Unknown chapter')
  const pairs=rows=>Array.isArray(rows)&&rows.every(row=>Array.isArray(row)&&row.length===2)
  if(!pairs(d.earned)||!pairs(d.best)||!pairs(d.orders)||typeof d.auto!=='boolean'||
    d.pin!=null&&!destinations.some(p=>p.id===d.pin)||
    d.post!=null&&(!Array.isArray(d.post)||d.post.length!==4))throw Error('Incomplete journal')
  if(d.memories===undefined)d.memories=[]
  if(!Array.isArray(d.memories)||d.memories.some(id=>!integer(id,districts.length))||
    new Set(d.memories).size!==d.memories.length)throw Error('Invalid Luna memories')
  const earned=new Map(d.earned)
  if(earned.size!==d.earned.length||earned.get('district/0')!==0)throw Error('Missing discovery')
  for(const [key,region] of earned){
    if(!awardKeys.includes(key)||!integer(region,['weave','ring'].includes(key)?allDistricts.length:districts.length))throw Error('Invalid star')
  }
  if(!integer(d.trail,rankAt(earned.size)+1))throw Error('Invalid trail color')
  const extra=readVoyage(d,earned)
  const has=(r,prefix)=>(r.city?extra.marks:earned).has(prefix+r.id)
  const done=new Set(addresses.filter(r=>has(r,'order/')).map(r=>r.id))
  const best=new Map(d.best),orders=new Map()
  for(const [id,speed] of best){
    if(!done.has(id)||!finite(speed)||speed<=0||!has(roomById.get(id),'post/'))throw Error('Invalid delivery')
  }
  for(const [id,progress] of d.orders){
    if(!roomById.has(id)||done.has(id)||!integer(progress,4))throw Error('Invalid order')
    orders.set(id,{id,progress})
  }
  if(orders.size!==d.orders.length||best.size!==d.best.length||
     addresses.some(r=>has(r,'post/')!==best.has(r.id)))throw Error('Inconsistent ledger')
  const school=pathData(d.school),road=pathData(d.road)
  if(['lead','docking'].includes(d.stage)&&!road.length)throw Error('Missing route')
  // Once docking starts no more footsteps are added. An incomplete road
  // would strand Orla permanently outside the mooring circle.
  if(d.stage==='docking'&&flat(road.at(-1).p,berths[d.berth].p)>=.12)throw Error('Unreachable mooring')
  if(d.stage==='open'&&!d.finale)throw Error('Missing mooring')
  let post=null
  if(d.post){
    const [id,index,elapsed,origin]=d.post
    if(!done.has(id)||!finite(elapsed)||elapsed<0)throw Error('Invalid post')
    const room=roomById.get(id),city=room.city||null
    post=postalRun(room)
    if(!integer(index,post.route.length))throw Error('Missing chime')
    if(origin!=null&&(!integer(origin,allDistricts.length)||cityOf(origin)!==city))throw Error('Invalid origin')
    if(islandAt(d.checkpoint[0],d.checkpoint[1])!==city)throw Error('Delivery on wrong island')
    Object.assign(post,{index,elapsed,origin})
  }
  const later={night:unknown(d,known),voyage:unknown(d.voyage??{},knownVoyage)}
  return {...d,extra,later,school,road,earned,done,orders,best,post,links:d.links.map(readLink)}
}
function readVoyage(d,earned){
  const v=d.voyage===undefined?{marks:[],prisms:[0,0,0],best:0}:d.voyage
  if(!Array.isArray(v?.marks)||!v.marks.every(k=>entryById.has(k))||new Set(v.marks).size!==v.marks.length||
    !Array.isArray(v.prisms)||v.prisms.length!==3||!v.prisms.every(n=>integer(n,4))||
    !finite(v.best)||v.best<0)throw Error('Invalid moon chart')
  const marks=new Set(v.marks),stage=chapter.filter(e=>marks.has(e.id)).length
  const {postcards=[]}=v
  if(!Array.isArray(postcards)||postcards.some(id=>!integer(id,allDistricts.length)||id<districts.length||
    !marks.has('ward/'+id))||new Set(postcards).size!==postcards.length)throw Error('Invalid postcards')
  const city=islandAt(d.checkpoint[0],d.checkpoint[1])
  if(chapter.slice(0,stage).some(e=>!marks.has(e.id))||
    ((stage||city)&&!earned.has('rail'))||city&&d.stage!=='open'||city?.id===2&&stage<5||
    stage>=2&&!marks.has('order/'+guestHouses[0].id)||stage>=7&&!marks.has('order/'+guestHouses[6].id)||
    stage>=8&&prisms.some((p,i)=>p.target!==v.prisms[i]))throw Error('Incomplete voyage')
  return {marks,stage,prisms:v.prisms,best:v.best}
}
function restore(s,d){
  const j=s.journal,q=s.quest
  Object.assign(s.voyage,d.extra)
  Object.assign(j,{earned:d.earned,trail:d.trail,auto:d.auto!==false,restored:true})
  Object.assign(s.visits,{done:d.done,orders:d.orders,best:d.best,post:d.post,pin:destinations.find(r=>r.id===d.pin)||null})
  // A street saved in an older layout may now be a shop. Keep the
  // journal and delivery intact and set Nyx on the accessible doorstep.
  const [x,z,yaw]=d.checkpoint
  const shop=allShops.find(r=>shopContact(x,z,r,.32))
  if(shop)s.restore(shop.door.x,shop.door.z,yaw)
  else s.restore(x,z,yaw)
  s.luna.memories=new Set(d.memories)
  s.luna.postcards=new Set(d.voyage?.postcards)
  s.unlocked=d.earned.has('leap')
  s.finished=d.finale>0;s.rings=d.rings;s.links.push(...d.links)
  s.luna.seenRings=d.rings
  Object.assign(q,{stage:d.stage,berth:d.berth,docked:d.docked,finale:d.finale,nursery:d.nursery,
    travel:d.travel,train:s.finished,roundTrip:d.earned.has('rail')})
  q.inn.fromArray(d.inn)
  for(const key of ['school','road']){
    q[key].keys=d[key];q[key].length=d[key].at(-1)?.s??0
  }
}

// The journal footer names the reason. These tell a player who never opens
// it what the reason means for the night so far.
const notices={
  'storage unavailable':'This browser is not keeping saves. Progress lasts until you close this page.',
  'unreadable save protected':'Your saved adventure could not be read and was left untouched. New progress lasts until you close this page.',
  'save changed in another tab':'Another tab has saved this adventure, so saving stopped here. Reload this page to continue from that save.',
  'save failed':'Your progress could not be saved just now. Keep this page open while the journal tries again.'
}
const removed='The saved adventure was removed from this browser. Progress lasts until you close this page.'
// Say once that saving has stopped, or works again, and leave a mark on the
// journal button for as long as it lasts.
export function saveNotice(j,book,say){
  let told=''
  return ()=>{
    if(told===j.notice)return
    told=j.notice
    book.classList.toggle('unsaved',!!told)
    say(told||'The journal is saving again. Your progress is safe.')
  }
}

export function installSave(s,storage){
  const j=s.journal=newJournal(),a=s.visits,q=s.quest
  const unsaved=(reason,notice=notices[reason])=>{j.status='Session only · '+reason;j.notice=notice}
  let last=null,delay=0,file,checkpoint=[s.p.x,s.p.z,s.yaw],later={night:'',voyage:''}
  try{
    file=storage??globalThis.localStorage
    last=file.getItem(saveKey)
    if(last!==null){
      const data=decode(last)
      restore(s,data)
      checkpoint=data.checkpoint;later=data.later
    }
  }catch{
    unsaved(last===null?'storage unavailable':'unreadable save protected')
    file=null
  }
  observeProgress(s)
  function groundPoint(){
    if(a.returnPoint){
      const {p,yaw}=a.returnPoint
      checkpoint[0]=p.x;checkpoint[1]=p.z;checkpoint[2]=yaw+Math.PI
    }else if(!s.room&&s.ground&&!q.trip&&!s.ride&&walkable(s.p.x,s.p.z)){
      checkpoint[0]=s.p.x;checkpoint[1]=s.p.z;checkpoint[2]=s.yaw
    }
  }
  // Returns whether the browser now holds the night as it is.
  function flush(){
    groundPoint();delay=0;j.dirty=false
    if(!file)return false
    try{
      const next=encode(s,checkpoint,later)
      // An idle tab can still open the journal after another tab has saved.
      const found=file.getItem(saveKey)
      if(found!==last){
        file=null
        unsaved('save changed in another tab',found===null?removed:undefined)
        return false
      }
      if(last!==next){
        file.setItem(saveKey,next);last=next
      }
      j.status='Saved in this browser';j.notice=''
      return true
    }catch{
      // Other pages share this storage and can fill it for a moment. Keep the
      // file, so that the next save tries again.
      unsaved('save failed')
      return false
    }
  }
  let previousStage=q.stage,previousPost=a.post,previousIndex=a.post?.index,previousOrders=a.orders.size,previousStep=a.active?.progress
  let previousLinks=s.links
  let crossing=!!q.trip?.line
  let memories=s.luna.memories.size+s.luna.postcards.size
  function step(dt){
    groundPoint()
    observeProgress(s)
    const total=s.luna.memories.size+s.luna.postcards.size
    if(memories!==total){memories=total;j.dirty=true}
    delay+=dt
    // Returning to a known station does not award another discovery.
    if(crossing&&!q.trip)j.dirty=true
    crossing=!!q.trip?.line
    // A successful weave replaces the links array even for the same route.
    if(s.links!==previousLinks){previousLinks=s.links;j.dirty=true}
    if(q.stage!==previousStage||a.post!==previousPost||a.post?.index!==previousIndex||
      a.orders.size!==previousOrders||a.active?.progress!==previousStep)j.dirty=true
    previousStage=q.stage;previousPost=a.post;previousIndex=a.post?.index
    previousOrders=a.orders.size;previousStep=a.active?.progress
    if(delay>=6||j.dirty)flush()
  }
  flush()
  return {step,flush}
}
