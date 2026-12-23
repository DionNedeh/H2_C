import {writePrompt} from './prompts.js'
import {notes,berths} from './journey.js'
import {conversations,heard} from './luna.js'
import {allAddresses as addresses} from './places.js'
import {chapter,lockedPort,fieldPins,prisms} from './almanac.js'
import {cityOf} from './isles.js'
import {districtPins,nextGoal,stops,destinations} from './progress.js'
import {visitGoal} from './visits.js'

export function serviceUI(el,s){
  const a=s.visits,card=el('service'),items=el('items'),track=el('timing')
  let served=-1
  let last=null,lastValue='',lastRoom=null,lastStep=-1
  const token=(text,style='')=>{
    const b=document.createElement('span')
    writePrompt(b,text);b.className=style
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
      writePrompt(el('speech'),d.line)
      track.hidden=d.kind!=='time'
      if(!track.hidden)el('band').style.left=100*(d.center-.15)+'%'
    }
    if(!d)return
    if(d.kind==='time')el('needle').style.left=(100*d.needle)+'%'
    const signature=[d.error,d.index,d.hour,d.wrong].join('|')
    if(signature===lastValue)return
    lastValue=signature
    writePrompt(el('feedback'),d.error||'')
    if(d.kind==='pick'){
      items.replaceChildren(...d.choices.map((name,i)=>token(notes[i]+'  '+name,i===d.wrong?'wrong':'')))
    }else if(d.kind==='trace'){
      items.replaceChildren(...d.pattern.map((n,i)=>token(notes[n],i<d.index?'done':i===d.index?'next':'')))
    }else if(d.kind==='dial'){
      items.replaceChildren(token('[A]  ‹'),token(d.hour+' o’clock','done'),token('›  [D]'))
    }else items.replaceChildren()
  }
}

export function storyBrief(s){
  const q=s.quest,v=s.voyage,entry=chapter[v.stage]
  if(q.stage==='open'&&q.roundTrip){
    if(!entry)return ['Epilogue','A moon of our own','The night is yours. Trace the last lights, deliver letters or replay the ending at the garden orrery.']
    return ['The Borrowed Sky   ·   '+(v.stage+1)+' / '+chapter.length,entry.name,nextGoal(s).hint||entry.hint]
  }
  const steps={
    intro:'Luna missed the midnight train. Find Pip by the garden pond to learn why Orla’s inn is wandering the salt lake.',
    shoal:'Lead the fry to Tideglass Pier. Follow the road or ride the golden wake. Press [E] at the bells.',
    music:'Echo phrase '+(q.round+1)+' of 2 with [A], [S] and [D]. Press [L] for the next note or [E] to listen again.',
    arrival:'Follow the red inn as it wades ashore. Meet Orla beneath the front step and choose a berth.',
    choose:'Choose Bellwater with [A] or Poppy Cove with [D]. Press [E] to guide the inn.',
    lead:'Guide the inn through the western shallows to '+berths[q.berth].name+'. Press [E] in the mooring circle.',
    docking:'Orla is following your footsteps. Wait for the inn to reach '+berths[q.berth].name+'.',
    open:'Meet Cato at the High Belfry and ride a full circuit to open the east line.'
  }
  return ['Nyx & Luna   ·   The Borrowed Sky',q.finale?'The midnight express':'The Wandering Inn',steps[q.stage]]
}

export function mapChoices(el,s,draw){
  const menu=el('route'),a=s.visits,canvas=el('atlas'),help=el('mapHelp')
  const locations=addresses.slice().sort((a,b)=>a.label.localeCompare(b.label)||a.name.localeCompare(b.name))
  const prompt='Select a map marker or choose below'
  const options=new Map(destinations.map(p=>[p.id,p]))
  function hover(x,y){
    if(menu.disabled)return
    const id=draw.pick(x,y)
    const place=options.get(id)
    canvas.style.cursor=place?'pointer':'default'
    help.textContent=place?(a.pin===place?'Unpin  ·  ':'Track  ·  ')+place.name:prompt
    return place
  }
  canvas.onpointermove=e=>hover(e.clientX,e.clientY)
  function leave(){if(!menu.disabled)help.textContent=prompt}
  function refresh(yaw){
    const item=(label,value)=>new Option(label,value)
    const city=cityOf(s.last),voyage=s.voyage
    el('mapTitle').textContent=s.quest.trip?.line?'Skytrain · Intercity':(city?.name||'Vesper')+' · Next stop'
    el('shopKey').hidden=!!s.quest.trip?.line
    el('mapKey').textContent=s.quest.trip?.line?'Gold line · Current route     Violet arrow · Nyx':
      city?'✦ Discovered · ⊙ Postbox · Violet arrow · Nyx':'✦ Discovered · Red dot · Inn · Violet arrow · Nyx'
    const [step,title,brief]=storyBrief(s)
    el('storyStep').textContent=step;el('storyName').textContent=title;writePrompt(el('storyBrief'),brief)
    const memories=s.luna.memories.size
    writePrompt(el('abilityHelp'),s.room?'Serve a guest, then press [P] inside to carry their letter. [X] stops a delivery.':
      !memories?'Press [L] near a memory to talk. Finish the exchange to unlock Luna’s glide.':
      'Hold [Space] on the way down to glide. '+(memories>=3?'Tap [L] while aiming [Q] to line up a ring.':'Share three memories to unlock Ring tune.'))
    el('home').textContent=a.post?'Return letter & go home':'Back to garden'
    const allowed=p=>!lockedPort(s,p.city)&&(voyage.stage>=7||!prisms.includes(p))
    menu.replaceChildren(item('Journey  ·  '+nextGoal(s).label,''),...districtPins.map(p=>
      item((s.journal.earned.has(p.id)?'✦  ':'')+'District  ·  '+p.name,p.id)),...stops.map(p=>item(p.name,p.id)),
      ...fieldPins.filter(allowed).map(p=>item((voyage.marks.has(p.id)?'✦  ':'')+(p.city?.name||'Vesper')+' · '+p.name,p.id)),
      ...conversations.filter(m=>allowed(m)&&!heard(s.luna,m)).map(m=>item('Luna  ·  '+m.name,m.id)),...locations.filter(allowed).map(r=>
      item((a.best.has(r.id)?'✉  ':a.done.has(r.id)?'✦  ':a.orders.has(r.id)?'◐  ':'')+(r.city?.name||r.label)+'  ·  '+r.name,r.id)))
    menu.value=a.pin?.id||''
    menu.disabled=!!(a.post||voyage.run||voyage.panel||s.quest.trip||['music','choose'].includes(s.quest.stage))
    help.textContent=menu.disabled?'Finish the current activity to change route':prompt
    canvas.style.cursor='default'
    el('ledger').textContent=a.done.size+' / '+addresses.length+' orders served  ·  '+a.orders.size+' in progress  ·  '+a.best.size+' letters sent'
    draw(s,yaw)
    const trip=s.quest.trip
    el('destination').textContent=trip?.line?'Skytrain to '+(trip.returning?'Vesper':trip.line.city.name):trip?'Riding the midnight express':
      s.room&&a.pin&&!a.post?'Outside  ·  '+a.pin.name:(s.room?s.room.name+'  ·  ':'')+visitGoal(s).label
  }
  function pickAt(x,y,select=true){
    const place=hover(x,y)
    if(!select||!place)return
    menu.value=a.pin===place?'':place.id
    menu.onchange()
    hover(x,y)
  }
  canvas.onpointerleave=leave
  canvas.onclick=e=>pickAt(e.clientX,e.clientY)
  function show(yaw){
    menu.onchange=()=>{
      a.pin=options.get(menu.value)||null
      s.luna.guide=0;s.luna.chat=null;s.luna.voice=0
      refresh(yaw)
    }
    refresh(yaw)
  }
  return Object.assign(show,{pickAt,leave})
}
