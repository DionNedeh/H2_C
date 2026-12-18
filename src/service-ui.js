import {notes} from './journey.js'
import {conversations,heard} from './luna.js'
import {allAddresses as addresses} from './places.js'
import {chapter,lockedPort,fieldPins} from './almanac.js'
import {cityOf} from './isles.js'
import {districtPins,nextGoal,stops,destinations} from './progress.js'
import {visitGoal} from './visits.js'

export function serviceUI(el,s){
  const a=s.visits,card=el('service'),items=el('items'),track=el('timing')
  let served=-1
  let last=null,lastValue='',lastRoom=null,lastStep=-1
  const token=(text,style='')=>{
    const b=document.createElement('span')
    b.textContent=text;b.className=style
    return b
  }
  return ()=>{
    const r=s.room,d=a.dialog,step=a.active?.progress??-1
    if(r!==lastRoom||step!==lastStep||served!==a.done.size){
      lastRoom=r;lastStep=step
      el('roomKeys').hidden=!r
      el('koiKeys').hidden=!!r
      el('order').hidden=!r
      if(r)el('order').textContent=a.done.has(r.id)?'✦   Order served':a.active?r.item+'    '+('✦ '.repeat(step)+'✧ '.repeat(3-step)):r.host+'   ·   '+r.label
      served=a.done.size
    }
    if(d!==last){
      card.hidden=!d
      last=d;lastValue=''
      if(!d)return
      card.classList.toggle('dialogue',['host','guest'].includes(d.target))
      el('serviceTitle').textContent=d.title
      el('speech').textContent=d.line
      track.hidden=d.kind!=='time'
      if(!track.hidden)el('band').style.left=100*(d.center-.15)+'%'
    }
    if(!d)return
    if(d.kind==='time')el('needle').style.left=(100*d.needle)+'%'
    const signature=[d.error,d.index,d.hour,d.wrong].join('|')
    if(signature===lastValue)return
    lastValue=signature
    el('feedback').textContent=d.error||''
    if(d.kind==='pick'){
      items.replaceChildren(...d.choices.map((name,i)=>token(notes[i]+'  '+name,i===d.wrong?'wrong':'')))
    }else if(d.kind==='trace'){
      items.replaceChildren(...d.pattern.map((n,i)=>token(notes[n],i<d.index?'done':i===d.index?'next':'')))
    }else if(d.kind==='dial'){
      items.replaceChildren(token('A  ‹'),token(d.hour+' o’clock','done'),token('›  D'))
    }else items.replaceChildren()
  }
}

export function mapChoices(el,s,draw){
  const menu=el('route'),a=s.visits
  const locations=addresses.slice().sort((a,b)=>a.label.localeCompare(b.label)||a.name.localeCompare(b.name))
  function refresh(yaw){
    const item=(label,value)=>new Option(label,value)
    const city=cityOf(s.last),voyage=s.voyage
    const active=chapter[voyage.stage]
    el('mapTitle').textContent=s.quest.trip?.line?'Skytrain · Intercity':(city?.name||'Vesper')+' · Next stop'
    el('shopKey').hidden=!!s.quest.trip?.line
    el('mapKey').textContent=s.quest.trip?.line?'Gold line · Current route     Violet arrow · Nyx':
      city?'✦ Discovered · ⊙ Postbox · Violet arrow · Nyx':'✦ Discovered · Red dot · Inn · Violet arrow · Nyx'
    if(s.quest.roundTrip){
      el('storyName').textContent=active?.name||'A moon of our own'
      el('storyBrief').textContent=active?active.hint+' Open Moon atlas in the journal for the full route.':'The night is yours. Trace the last lights, deliver letters or replay the ending at the garden orrery.'
    }
    const allowed=p=>!lockedPort(s,p.city)
    menu.replaceChildren(item('Journey  ·  '+nextGoal(s).label,''),...districtPins.map(p=>
      item((s.journal.earned.has(p.id)?'✦  ':'')+'District  ·  '+p.name,p.id)),...stops.map(p=>item(p.name,p.id)),
      ...fieldPins.filter(allowed).map(p=>item((voyage.marks.has(p.id)?'✦  ':'')+(p.city?.name||'Vesper')+' · '+p.name,p.id)),
      ...conversations.filter(m=>allowed(m)&&!heard(s.luna,m)).map(m=>item('Luna  ·  '+m.name,m.id)),...locations.filter(allowed).map(r=>
      item((a.best.has(r.id)?'✉  ':a.done.has(r.id)?'✦  ':a.orders.has(r.id)?'◐  ':'')+(r.city?.name||r.label)+'  ·  '+r.name,r.id)))
    menu.value=a.pin?.id||''
    menu.disabled=!!(a.post||voyage.run||voyage.panel||s.quest.trip)
    el('ledger').textContent=a.done.size+' / '+addresses.length+' orders served  ·  '+a.orders.size+' in progress  ·  '+a.best.size+' letters sent'
    draw(s,yaw)
    const trip=s.quest.trip
    el('destination').textContent=trip?.line?'Skytrain to '+(trip.returning?'Vesper':trip.line.city.name):trip?'Riding the midnight express':(s.room?s.room.name+'  ·  ':'')+visitGoal(s).label
  }
  return yaw=>{
    menu.onchange=()=>{
      a.pin=destinations.find(r=>r.id===menu.value)||null
      refresh(yaw)
    }
    refresh(yaw)
  }
}
