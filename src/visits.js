import {trackedGoal} from './progress.js'
import {newVoyage,voyageGoal} from './almanac.js'
import {stepVoyage} from './voyage.js'
import {startPost,tickPost,checkPost,postalGoal} from './post.js'
import {inn,allShops,furniture,stationKeys,residents} from './places.js'
import {angleDiff,clamp,damp,heading,flat,v,airJump} from './motion.js'

const sequence={
  inn:['left','back','right'],bakery:['left','right','back'],clockworks:['left','right','back'],
  apothecary:['left','right','back'],lanterns:['left','back','right'],
  library:['left','right','back'],teahouse:['left','right','back']
}
const recipe={
  inn:[['Brew until the first star rises'],['Clover','Thistle','Moonflower'],['Sun','Crescent','Heart']],
  bakery:[['Crescent','Round','Braid'],['Open the oven at the golden glow'],['Sugar stars','Citrus','Plum']],
  apothecary:[['Rose','Lavender','Lotus'],['Stir as the potion turns to gold'],['Pink','Violet','Blue']],
  clockworks:[['Brass','Silver','Copper'],['Set the hour'],['Catch the pendulum on its return']],
  lanterns:[['Amber','Lilac','Sea glass'],['Scales','Wings','Fins'],['Light the wick as sparks meet']],
  library:[['Woodland','River','Insects'],['Gold','Silver','Blue'],['Trace the stars']],
  teahouse:[['Rose','Mint','Jasmine'],['Pour at the whistle'],['One cube','Two cubes','Three cubes']]
}
export const patterns=[[0,1,2,1,0],[2,0,1,0,2],[1,0,2,0,1]]
const label=(room,key)=>key==='host'?room.host:key==='guest'?room.guest:key==='exit'?'Front door':room.stations[stationKeys.indexOf(key)]
export function activity(room,stage){
  const {trade,variant}=room
  const target=sequence[trade][stage],step=recipe[trade][stage]
  const d={title:label(room,target)+'  ·  '+room.item,target,kind:'pick',line:room.story}
  if(trade==='library'&&stage===2)
    return {...d,kind:'trace',pattern:patterns[variant],line:'Draw the constellation from left to right.',index:0}
  if(trade==='clockworks'&&stage===1)
    return {...d,kind:'dial',hour:3,answer:[6,12,9][variant]}
  if(step.length===1)
    return {...d,kind:'time',line:step[0]+'. Press [E] inside the gold band.',age:0,needle:0,center:[.55,.38,.69][variant],speed:1.82+.14*variant}
  const turn=(stage+variant*2+1)%3
  const choices=step.map((_,i)=>step[(i+turn)%3])
  let correct=variant
  if(trade==='inn'){
    correct=stage===1?2:1
    d.line=stage===1?'Bram loves honey from a flower that only opens after dark.':'Find the pastry shaped like a sliver of moon.'
  }
  return {...d,choices,answer:choices.indexOf(step[correct])}
}

export function outsidePrompt(s){
  const q=s.quest
  if(s.aim||s.ride||!s.ground||s.voyage?.run||s.voyage?.panel||q.trip||q.stage==='music'||q.stage==='choose')return null
  if(flat(q.inn,s.p)<4.65&&Math.abs(q.inn.y-s.p.y)<3)return {place:inn,action:'Enter the inn'}
  let near=2.21,place,local
  for(const shop of allShops){
    const d=flat(shop.door,s.p)
    if(d<near&&Math.abs(shop.door.y-s.p.y)<1.7){
      near=d;place=shop
    }
  }
  if(place)return {place,action:'Enter '+place.name+' · '+place.label}
  for(const person of s.visits.locals){
    const d=s.p.distanceTo(person.p)
    if(d<near){near=d;local=person}
  }
  return local?{local,action:'Talk to '+local.name}:null
}
export function visitGoal(s){
  const a=s.visits
  if(s.room)return {p:furniture[a.target],label:label(s.room,a.target)}
  if(a.post)return postalGoal(a.post)
  if(s.voyage?.run)return voyageGoal(s)
  return trackedGoal(s)
}
function nearStation(s){
  if(!s.ground)return null
  let key=null,best=Infinity,idle=null
  for(const [k,f] of Object.entries(furniture)){
    const d=flat(s.p,f)
    if(d>=(k==='host'?3.14:k==='exit'?2.15:2.43))continue
    // Keep the wrong-bench hint, but never let it take E away from
    // a keeper or guest standing in the same interaction area.
    if(k!==s.visits.target&&stationKeys.includes(k))idle=k
    else if(d<best){key=k;best=d}
  }
  return key||idle
}
export function roomTask(s){
  const a=s.visits,r=s.room,d=a.dialog
  if(d?.kind==='chat'&&d.target==='guest'&&a.done.has(r.id)&&!a.post)return '[E]  ·  Close    /    [P]  ·  Carry a letter to the '+(r.city?'city postbox':'garden')
  if(d)return {
    offer:'[E]  ·  Take the order     [X]  ·  Later',chat:'[E]  ·  Close',delivery:'[E]  ·  Deliver '+r.item+'     [X]  ·  Later',
    pick:'[A] / [S] / [D]  ·  Choose     [X]  ·  Step back',time:'[E]  ·  Time it     [X]  ·  Step back',
    dial:'[A] / [D]  ·  Turn the dial     [E]  ·  Set     [X]  ·  Step back',trace:'[A] / [S] / [D]  ·  Trace     [X]  ·  Step back'
  }[d.kind]
  const k=nearStation(s)
  if(a.target==='exit'){
    const best=a.best.get(r.id)
    if(k==='exit')return '[E]  ·  Step outside'
    if(k==='host')return '[E]  ·  Talk to '+r.host+'     [B]  ·  Leave'
    if(a.post)return '[B]  ·  Continue your route'
    return '[P]  ·  Fly the Night Post'+(best?'  ·  Best '+best.toFixed(1)+' s':'')+'    /    [B]  ·  Leave'
  }
  if(k&&(k===a.target||k==='guest'||k==='host'||k==='exit')){
    if(k==='exit')return '[E]  ·  Step outside'
    return '[E]  ·  '+(k===a.target&&k==='guest'?'Serve '+r.guest:k==='host'||k==='guest'?'Talk to '+label(r,k):'Use '+label(r,k))
  }
  if(a.target==='host')return 'Meet '+r.host+' at the counter  ·  [T] to face the marker'
  if(a.target==='guest')return 'Bring the '+r.item.toLowerCase()+' to '+r.guest
  return r.item+'   ·   '+(a.active.progress+1)+' / 3   ·   '+label(r,a.target)
}

const roundObjects=[['left',1.49],['right',1.49],['back',1.48],['guest',.86],['host',.88]]
function avoid(p,x,z,r){
  const dx=p.x-x,dz=p.z-z,d=Math.hypot(dx,dz)
  if(d>=r)return
  p.x=x+(d?dx/d:0)*r;p.z=z+(d?dz/d:1)*r
}
function moveInside(s,dt,k,signal){
  const {p,vel}=s
  const moving=k.move.lengthSq()>.01,turn=moving?angleDiff(s.yaw,heading(k.move)):0
  s.yaw+=turn*(1-Math.exp(-19*dt))
  s.bank=damp(s.bank,clamp(turn,-1,1),11,dt)
  s.sprint=damp(s.sprint,moving&&k.sprint&&!k.slow&&s.ground?1:0,7,dt)
  s.impact=damp(s.impact,0,11,dt)
  const speed=k.slow?2.2:4.6+2.65*s.sprint
  for(const dim of ['x','z'])vel[dim]=damp(vel[dim],speed*k.move[dim],moving?15:23,dt)
  if(k.jump){
    if(s.ground){s.ground=false;vel.y=7;signal('jump')}
    else airJump(s,signal)
  }
  if(!s.ground)vel.y-=dt*(k.up?26:34)
  p.addScaledVector(vel,dt)
  if(!s.ground&&p.y<=0){s.impact=.43;s.ground=true;s.airJumped=false;vel.y=0;p.y=0;signal('land')}
  for(const [key,r] of roundObjects)avoid(p,furniture[key].x,furniture[key].z,r)
  // The keeper's side of the counter is private, like the space behind the shelves.
  avoid(p,clamp(p.x,-2.26,2.26),clamp(p.z,-6.16,-2.6),.4)
  // A sofa fills the wall on either side of the door. Curve in front of it
  // over a few steps, so walking along the wall never skips sideways.
  const clear=clamp((3.3-Math.abs(p.x))/.7,0,1)
  p.x=clamp(p.x,-5.47,5.47);p.z=clamp(p.z,-5.7,5.12+.63*clear)
}

// Interior motion and the story operate in separate coordinate spaces.
// Store a full return point, leaving the outside trail buffers untouched.
export function installVisits(s,signal=()=>{}){
  s.voyage=newVoyage()
  const a=s.visits={target:'host',pin:null,post:null,lastPosted:null,best:new Map(),locals:residents(),done:new Set(),orders:new Map(),speaking:null,voice:0,dialog:null,active:null}
  s.room=null
  const stop=()=>{
    s.vel.set(0,0,0);s.ground=true;s.sprint=s.bank=s.impact=0
    s.luna.voice=s.luna.guide=s.transfer=0;s.luna.chat=null;s.luna.gliding=false
    s.clearJump()
    s.aim=s.ride=s.near=null
  }
  const update=()=>{
    a.dialog=null
    a.active=a.orders.get(s.room.id)||null
    a.target=a.active?sequence[s.room.trade][a.active.progress]||'guest':a.done.has(s.room.id)?'exit':'host'
  }
  function enter(room){
    if(s.room||!s.ground||s.aim||s.quest.trip||s.ride||s.voyage.run||s.voyage.panel||
      s.quest.stage==='choose'||s.quest.stage==='music')return
    a.returnPoint={p:s.p.clone(),yaw:s.yaw}
    s.room=room;a.speaking=null
    if(a.pin===room)a.pin=null
    s.p.set(-.51,0,1.29);s.yaw=Math.PI;stop();update()
    signal('door',room)
  }
  function exit(){
    if(!s.room)return
    s.room=null;s.p.copy(a.returnPoint.p);s.yaw=a.returnPoint.yaw+Math.PI
    a.dialog=a.active=a.returnPoint=null
    stop();signal('door',null)
  }
  function completeStep(){
    a.active.progress++
    signal('crafted',a.active.progress)
    update()
  }
  function talk(k){
    const r=s.room
    if(k==='exit'){exit();return}
    if(k==='host'||k==='guest'){
      const offer=k==='host'&&a.target==='host',delivery=k==='guest'&&a.target==='guest'
      const kind=delivery?'delivery':offer?'offer':'chat'
      const line=delivery?'Is that my '+r.item.toLowerCase()+'? I can hardly wait.':
        a.done.has(r.id)?(k==='host'?'Your '+(r.city?'light':'star')+' is shining above our door. Come in for the view whenever you like.':r.thanks):
        k==='host'?r.story:'I put in an order for '+r.item.toLowerCase()+'. '+r.host+' has the recipe at the counter.'
      a.dialog={target:k,kind,title:label(r,k)+'  ·  '+r.item,line}
    }else if(k===a.target)a.dialog=activity(r,a.active.progress)
    else signal('hint',a.target!=='exit'?'Try '+label(r,a.target)+' first':
      'Order served · [B] to '+(a.post?'continue your route':'leave or [P] to carry a letter'))
    if(a.dialog){s.vel.set(0,0,0);s.bank=s.sprint=0;signal('greet')}
  }
  function respond(dt,k){
    const d=a.dialog,r=s.room,accept=k.catch&&!k.cast
    if(k.cancel){a.dialog=null;return}
    if(d.kind==='time'){
      // The input belongs to the displayed needle as well as the
      // position reached this tick, including on the return swing.
      const wasInBand=d.inBand
      d.age+=dt
      d.needle=.5-.5*Math.cos(d.age*d.speed)
      d.inBand=Math.abs(d.needle-d.center)<.15
      if(d.inBand&&!wasInBand)signal('note',1)
      if(accept){if(wasInBand||d.inBand)completeStep();else d.error='Let the needle swing back.'}
    }else if(d.kind==='pick'&&k.note!=null){
      if(k.note===d.answer)completeStep()
      else{d.error='Read the order again and try another.';d.wrong=k.note}
    }else if(d.kind==='trace'&&k.note!=null){
      if(k.note===d.pattern[d.index]){
        signal('note',k.note);d.error=''
        if(++d.index===d.pattern.length)completeStep()
      }else{d.index=0;d.error='Begin again at the first star.'}
    }else if(d.kind==='dial'){
      if(k.choice!=null){
        d.hour=(d.hour+(k.choice?1:11)-1)%12+1;d.error='';signal('tick')
      }
      if(accept){
        if(d.hour===d.answer)completeStep()
        else d.error='The hands are still out of time.'
      }
    }else if(accept){
      if(d.kind==='offer'){
        a.orders.set(r.id,{id:r.id,progress:0})
        update();signal('greet')
      }else if(d.kind==='delivery'){
        a.done.add(r.id);a.orders.delete(r.id);update()
        a.dialog={kind:'chat',target:'guest',title:r.guest+(r.city?'  ·  A new light':'  ·  A new star'),line:r.thanks}
        signal('served',r)
      }else if(d.kind==='chat')a.dialog=null
    }
  }
  function step(dt,k){
    if(!s.room){
      if(stepVoyage(s,dt,k,signal))return
      if(a.speaking&&((a.voice-=dt)<=0||s.p.distanceTo(a.speaking.p)>3.4))a.speaking=null
      if(k.door||(k.catch&&!k.cast&&!s.quest.prompt(s))){
        const next=outsidePrompt(s)
        if(next?.place){enter(next.place);return}
        if(next?.local){
          a.speaking=next.local;a.voice=5.7;s.vel.set(0,0,0)
          const local=next.local
          const known=local.after&&s.voyage.marks.has('sketch/'+local.sketch)
          signal('say',local.name+'  ·  '+(known?local.after:local.line));return
        }
      }
      const pending=tickPost(s,dt,k,signal)
      s.step(dt,k)
      if(pending)checkPost(s,signal)
    }else if(k.post&&a.done.has(s.room.id)&&!a.post){
      const origin=s.room
      exit()
      startPost(s,origin,signal)
    }else if(k.door||k.reset)exit()
    else if(a.dialog){
      // Finish the bend of a landing that led straight into the conversation.
      s.impact=damp(s.impact,0,11,dt)
      s.yaw+=angleDiff(s.yaw,heading(furniture[a.dialog.target].clone().sub(s.p)))*(1-Math.exp(-dt*9))
      respond(dt,k)
    }else{
      const station=k.catch&&!k.cast&&nearStation(s)
      if(station)talk(station)
      else moveInside(s,dt,k,signal)
    }
  }
  return {step,exit,enter}
}
