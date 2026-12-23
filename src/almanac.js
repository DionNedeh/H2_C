import {brass,pearl,spot,porters,wards,cityOf,islandAt} from './isles.js'
import {here,allDistricts,districtAt} from './land.js'
import {guestHouses} from './places.js'
import {conductor} from './journey.js'

// The second constellation belongs to Luna. Its 54 lights are independent
// of Nyx's ranks, so an old completed fox stays in the northern sky.
const point=(city,x,z)=>city?spot(city,x,z):here(x,z)
export const clock=spot(brass,1,-4),shell=spot(pearl,5,-3)
export const lens=here(7.6,-1.2)
export const keepers=[
  [brass,-17,5,'Roux','rabbit','I keep the station on time. The station keeps moving the hands when I look away.'],
  [pearl,1,16,'Mira','moth','The nursery is quiet when the rays are asleep. You can hear the tide breathing.'],
  [brass,11,9,'Cricket','cat','The tea here is brewed a day ahead. If it tastes familiar, you’re early.'],
  [brass,-10,-17,'Fenwick','otter','The little doors only take answers. I tried a key once. It sneezed.'],
  [brass,13,-15,'Peri','mouse','I saw a small clock with whiskers. I walked very slowly and it let me hear its heartbeat.'],
  [pearl,-20,10,'Coralie','rabbit','Don’t pop the bubbles. The smallest ones have whole thunderclouds inside.'],
  [pearl,15,-17,'Kelp','otter','I wanted to be a lighthouse. Then I found out about the standing still.'],
  [pearl,19,6,'Vellum','cat','If your reflection walks off, leave a saucer of starlight on the sill.']
].map(([city,x,z,name,kind,line],i)=>({id:'local/'+i,name,kind,line,city,p:spot(city,x,z)}))
export const prisms=[[-18,-15],[15,-10],[10,8]].map(([x,z],i)=>({
  id:'prism/'+i,name:['Reef prism','Crown prism','Foam prism'][i],city:pearl,p:spot(pearl,x,z),
  target:[3,1,2][i]
}))
export const chase=[[-7,-9],[-15,-13],[-10,-21],[3,-21],[16,-12],[21,-1],[16,14],[6,12],[-6,9],[0,1]].map(p=>spot(brass,...p))
export const floats=[[-17,2],[-12,8],[-5,11],[2,9],[6,4],[5,1]].map(p=>spot(pearl,...p))
// The last lantern stands in the opening between the two north columns,
// clear of the upholstered seats flanking the orrery.
export const vigil=[[2,-31.7],[8,-39],[16,-37],[23,-25],[28,-6],[15,-2],[7.6,-3.25]].map(p=>here(...p))

// Nyx writes in the past tense as each atlas light is earned. Until then
// the same page gives a direction without revealing the result.
const recollections=[
  'Roux showed us the clock. For everyone on the quay, it had been the same minute since Luna came down.',
  'Midge caught our minute. Fenn and I fitted a silver gear, set it to noon and very carefully let go.',
  'All three hands struck twelve. The minute sprouted gold wings and slipped between my ears.',
  'Ten arches later I caught the little thief. I could feel its heart ticking against my palm.',
  'Three beats and the windmills turned. A baker leaned out of a window to ask what day it was.',
  'Mira said her lantern rays used to swim home by Luna’s reflection. We promised to find them a light.',
  'At the Sunken Index we drew Dimple a river in silver. Three mirrors appeared along its banks.',
  'We sent a thread of moonlight through each prism. Where they crossed, the pearl began to glow.',
  'The smallest ray kept stopping to look back. So we stopped too, until the whole school was with us.',
  'We sang the shell’s tune backwards. My voice came back with Luna’s reflection riding on it.',
  'Pip had been saving a little light in every window. We carried them along the old road to the garden.',
  'There are two moons tonight. One is keeping watch over the islands. The other insists we take the long way home.'
]
export const chapter=[
  ['A ticket punched twice','Meet Roux by the clocks on Pendulum Quay.',keepers[0].p],
  ['The stolen minute','Help Fenn repair Midge’s minute at The Thirteenth Hour.',guestHouses[0].door],
  ['Three hands, one hour','Line up the three hands at the great clock.',clock],
  ['Catch a minute','Start at the clock. Chase the gold swallow through ten arches.',clock],
  ['An hour to spare','Catch three beats in the escapement under the clock.',clock],
  ['The sea above the sea','Take the northbound line from Vesper. Meet Mira on the Glass Landing.',keepers[1].p],
  ['A map of the deep','Make a tide atlas for Dimple at The Sunken Index.',guestHouses[6].door],
  ['A path through mirrors','Turn all three prisms so their beams meet at the pearl.',prisms[0].p],
  ['First swim','Guide the lost lantern rays home. Walk slowly through the pools.',spot(pearl,-21,-7)],
  ['The pearl opens','Play the shell’s answer at the Nacre Court.',shell],
  ['The last lamplighter','Return to Pip’s bells in Vesper and kindle the old lantern road.',vigil[0]],
  ['The Borrowed Sky','Meet Luna at the orrery in the garden pavilion.',lens]
].map(([name,hint,p],i)=>({id:'chapter/'+i,name,hint,p,city:islandAt(p.x,p.z),memory:recollections[i]}))

// One pair on every shore. A field sketch and a pocket door are small
// optional discoveries. Both retain their stories after the train leaves.
export const wildlife=[
  [null,-8,4,'Pollen bun','hare','The wisteria to the west of Pip’s pond.',
    'Its ears fold like petals at dawn. Luna insists this is how flowers hear us coming.'],
  [null,-32,-18,'Sailfin','ray','The quiet shallows north of Poppy Cove.',
    'A sailfin skims the salt before a storm. The inn follows its ripples to dry land.'],
  [brass,-5,26,'Tickmouse','mouse','The orchard south of the square.',
    'It winds up its tail before a nap. Six turns for a short sleep, a dozen for winter.'],
  [brass,25,7,'Cinder moth','moth','The east sea wall under the turning sails.',
    'Its wings are made of last autumn’s leaves. The warm flecks on them are Sunday afternoons.'],
  [pearl,-25,-12,'Veil bell','bell','The high reef on the western rim.',
    'Tiny silver fish shelter in its skirts. Each time it sneezes the school changes direction.'],
  [pearl,20,16,'Ribbon ray','ray','South of the east pearl beds.',
    'The young ones carry their own night-lights. The adults pretend they need one too.']
].map(([city,x,z,name,kind,hint,story],i)=>({city,p:point(city,x,z),reach:2.8,name,kind,hint,story,id:'sketch/'+i}))
export const doors=[
  [null,9,6,'Under the flowers','The small door east of the pond.','I have a face and two hands, yet never clap.',['A moon','A clock','A glove'],1,'A pocket watch bows, takes a very small bowler hat and hurries away.'],
  [null,-13,-48,'The unmarked volume','South of the Bellwater stalls.','My leaves never fall. My spine never bends unless you open me.',['A book','A tree','A fox'],0,'A ladder climbs down into a book. On the first page is a picture of you reading it.'],
  [brass,-26,-10,'The late guest','The western orchard.','Which guest must always arrive tomorrow?',['Yesterday','Today','Tomorrow'],2,'A tiny table is laid for two. One cup is still waiting for its tea.'],
  [brass,6,26,'An upside-down sign','The south parapet.','Through the glass the sign reads EMIT. What did the painter write?',['MITE','TIME','ITEM'],1,'A paintbrush shakes itself dry. Three drops float back into the pot.'],
  [pearl,-17,20,'The bottomless cup','The southwest shore.','You empty a cup under the sea. What fills it before you can blink?',['Water','Sand','Air'],0,'A polite crab offers a teaspoon. The handle is long enough to stir the ocean.'],
  [pearl,19,-20,'A door without a room','The northeast lookout.','The more light I borrow, the darker I look. I follow your heels.',['Foam','A star','A shadow'],2,'Your shadow goes in first. When it returns it has a little hat.']
].map(([city,x,z,name,hint,riddle,choices,answer,story],i)=>({city,p:point(city,x,z),reach:2.1,name,hint,riddle,choices,answer,story,id:'door/'+i}))
export const wardPins=wards.map(w=>({id:'ward/'+w.id,name:w.name,p:w.p,city:w.city,area:w.id}))
export const landmarks=[
  {id:'orrery',name:'Garden orrery',p:lens,reach:3.68},
  {id:'clock',name:'Great clock',city:brass,p:clock,reach:4.4},
  {id:'shell',name:'Singing shell',city:pearl,p:shell,reach:4.35}
]
export const fieldPins=[...wardPins,...porters,...keepers,...wildlife,...doors,...landmarks,...prisms]
export const entryById=new Map([...chapter,...wardPins,...wildlife,...doors,...guestHouses.flatMap(r=>[
  {id:'order/'+r.id,name:r.item+' for '+r.guest,p:r.door,city:r.city},
  {id:'post/'+r.id,name:r.guest+'’s letter',p:r.door,city:r.city}
])].map(entry=>[entry.id,entry]))
export function newVoyage(){
  return {marks:new Set(),stage:0,prisms:[0,0,0],best:0,panel:null,run:null,flare:0,firstLight:0}
}
export function mark(s,id){
  const a=s.voyage
  if(a.marks.has(id))return
  a.marks.add(id)
  if(s.journal)s.journal.dirty=true
  a.onMark?.(entryById.get(id),a.marks.size)
}
export function finishStep(s){
  const a=s.voyage,entry=chapter[a.stage]
  if(!entry)return
  a.stage++
  mark(s,entry.id)
  if(a.stage===chapter.length)a.firstLight=12
}
export function observeVoyage(s){
  const a=s.voyage
  if(!a)return
  const v=s.visits
  if(!s.ride&&!s.quest.trip&&s.ground){
    // A shop entrance can straddle a ward line. Credit the doorstep even
    // when the player stepped inside from the neighbouring street.
    const area=s.room?.city?districtAt(s.room.door.x,s.room.door.z):s.last
    const city=cityOf(area),p=v.returnPoint?.p||s.p,pin=v.pin
    if(pin?.p&&pin.area==null&&pin.region==null){
      const reachSq=pin.reach?pin.reach**2:city||s.room?5:6.25
      if(pin.p.distanceToSquared(p)<reachSq)v.pin=null
    }
    if(city){
      const w=allDistricts[area]
      if(s.room||p.distanceToSquared(w.p)<w.r*w.r){
        mark(s,'ward/'+area)
        if(v.pin?.area===area)v.pin=null
      }
    }
  }
  if(v.done.size!==a.orders||v.best.size!==a.letters){
    for(const r of guestHouses){
      if(v.done.has(r.id))mark(s,'order/'+r.id)
      if(v.best.has(r.id))mark(s,'post/'+r.id)
    }
    a.orders=v.done.size;a.letters=v.best.size
  }
  if(a.stage===1&&v.done.has(guestHouses[0].id)||a.stage===6&&v.done.has(guestHouses[6].id))finishStep(s)
}
export function entryPlace(entry){
  const {x,z}=entry.p
  return (entry.city?.name||'Vesper')+' · '+allDistricts[districtAt(x,z)].name
}
export function lockedPort(s,city){
  if(!city)return ''
  if(!s.quest.roundTrip)return 'Ride the Vesper circuit first'
  if(city===pearl&&s.voyage.stage<5)return 'Restore the clock in Brasswick'
  return ''
}
export function passageGoal(s,goal){
  const current=cityOf(s.last),to=islandAt(goal.p.x,goal.p.z)
  if(current===to)return goal
  if(current){
    const {p}=porters[current.id-1]
    return {p,label:'Skytrain · Vesper',hint:'Return to Vesper'+(to?' for the '+to.name+' line':'')}
  }
  // Cato only sells tickets across the sea while the inn is moored. Name
  // the city as well, so that his window opens on the line to the marker.
  return {p:conductor,label:'Cato · '+to.name,city:to,hint:s.quest.stage==='open'?'Board the Skytrain to '+to.name+' at the High Belfry':
    'Moor the inn to reopen the Skytrain to '+to.name}
}
export function voyageGoal(s){
  const a=s.voyage
  if(!a||!s.quest.roundTrip||s.quest.stage!=='open')return null
  if(a.run){
    const {name,path,index}=a.run
    return {p:path[index],label:name+' · '+(index+1)+' / '+path.length}
  }
  const entry=chapter[a.stage]
  if(!entry)return null
  if(a.stage===7){
    const next=prisms.find((p,i)=>p.target!==a.prisms[i])||prisms[0]
    return passageGoal(s,{p:next.p,label:next.name,hint:entry.hint})
  }
  const label=a.stage===1||a.stage===6?guestHouses[a.stage===1?0:6].name:entry.name
  return passageGoal(s,{p:entry.p,label,hint:entry.hint})
}
