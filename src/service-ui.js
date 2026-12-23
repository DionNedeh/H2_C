import {writePrompt,promptText} from './prompts.js'
import {notes,berths} from './journey.js'
import {conversations,heard} from './luna.js'
import {allAddresses as addresses} from './places.js'
import {chapter,lockedPort,fieldPins,prisms} from './almanac.js'
import {cityOf} from './isles.js'
import {districtPins,nextGoal,stops,destinations} from './progress.js'
import {visitGoal} from './visits.js'
import {setTokens,shrug} from './dialogue.js'
import {cameo,hostCameo,guestCameo} from './emblems.js'
import {gauge,dial,chart} from './puzzle-art.js'
import {ware} from './wares.js'
import {liveAtlas} from './atlas.js'

const stationCore={inn:'inn',teahouse:'teahouse',bakery:'bakery',apothecary:'apothecary',clockworks:'clockworks',lanterns:'lanterns'}
export function serviceUI(el,s){
  const a=s.visits,card=el('service'),items=el('items'),art=el('serviceArt'),face=el('serviceFace')
  const star=el('workDone')
  let served=-1
  let last=null,lastValue='',lastRoom=null,lastStep=-1,move=null,said=''
  // A finished step leaves its gold star behind for a moment. The bench is
  // already free again, so this never holds anybody up.
  function finished(step){
    star.dataset.step=step
    star.replaceChildren(...[1,2,3].map(n=>{const i=document.createElement('i');i.className=n<=step?'done':'';return i}))
    star.hidden=false
    clearTimeout(star.timer)
    star.timer=setTimeout(()=>{star.hidden=true},1500)
  }
  function open(d,r){
    const host=d.target==='host',guest=d.target==='guest'
    card.classList.toggle('dialogue',host||guest)
    card.dataset.kind=d.kind
    face.hidden=!(host||guest)
    face.innerHTML=host?cameo(hostCameo(r)):guest?cameo(guestCameo(r)):''
    const [name,...rest]=d.title.split('  ·  ')
    const lead=document.createElement('b'),item=document.createElement('span')
    lead.textContent=name;item.textContent=rest.length?'  ·  '+rest.join('  ·  '):''
    el('serviceTitle').replaceChildren(lead,item)
    writePrompt(el('speech'),d.line)
    art.hidden=!['time','dial','trace'].includes(d.kind)
    art.replaceChildren()
    // The drawing says in words what it asks for.
    art.setAttribute('aria-label',d.kind==='trace'?'Stars from left to right: '+d.pattern.map(n=>promptText(notes[n])).join(', '):
      d.kind==='time'?'A needle swings to and fro. A note sounds when it enters the gold band.':'A clock face')
    move=d.kind==='time'?gauge(art,{center:d.center,half:.15,core:stationCore[r.trade]}):
      d.kind==='dial'?dial(art):d.kind==='trace'?chart(art,d.pattern,notes.map(promptText),notes):null
  }
  return ()=>{
    const r=s.room,d=a.dialog,step=a.active?.progress??-1
    if(r!==lastRoom||step!==lastStep||served!==a.done.size){
      if(r&&r===lastRoom&&step>lastStep&&lastStep>=0)finished(step)
      lastRoom=r;lastStep=step
      el('roomKeys').hidden=!r
      el('koiKeys').hidden=!!r
      el('order').hidden=!r
      if(r)el('order').textContent=a.done.has(r.id)?'✦   Order served':a.active?r.item+'    '+('✦ '.repeat(step)+'✧ '.repeat(3-step)):r.host+'   ·   '+r.label
      served=a.done.size
    }
    if(d!==last){
      card.hidden=!d
      last=d;lastValue=said=''
      if(!d)return
      open(d,r)
    }
    if(!d)return
    if(d.kind==='time')move(d.needle)
    const signature=[d.error,d.index,d.hour,d.wrong].join('|')
    if(signature===lastValue)return
    lastValue=signature
    writePrompt(el('feedback'),d.error||'')
    if(d.error&&d.error!==said)shrug(card)
    said=d.error||''
    if(d.kind==='pick'){
      setTokens(items,d.choices.map((name,i)=>({text:notes[i]+'  '+name,state:i===d.wrong?'wrong':'',art:ware(r.trade,name)})))
    }else if(d.kind==='trace'){
      move(d.index)
      setTokens(items,[])
    }else if(d.kind==='dial'){
      move(d.hour)
      setTokens(items,[{text:'[A]  ‹'},{text:d.hour+' o’clock',state:'done'},{text:'›  [D]'}])
    }else setTokens(items,[])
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

const mark=(d,fill)=>`<svg viewBox="-13 -13 26 26" aria-hidden="true"><path d="${d}" fill="${fill}" stroke="#3b2145" stroke-width="1.6"/></svg>`
const legend={
  found:'✦ Discovered',
  inn:mark('M-9 2V-5L0 -12L9 -5V2ZM-5 2L-8 11H-3L-2 2ZM5 2L8 11H3L2 2Z','#d8493f')+'Inn',
  post:mark('M-6 11V-4Q-6 -10 0 -10Q6 -10 6 -4V11ZM-3 -3H3','#c4485f')+'Postbox',
  nyx:mark('M0 -11L8 9L0 5L-8 9Z','#7a2fae')+'Nyx, facing',
  way:'<svg viewBox="0 0 26 26" aria-hidden="true"><path d="M3 21Q9 8 23 5" fill="none" stroke="#a3324f" stroke-width="3.4" stroke-dasharray=".1 6"/></svg>Your way',
  rail:'<svg viewBox="0 0 26 26" aria-hidden="true"><path d="M1 13H25" stroke="#7a4a35" stroke-width="7"/><path d="M1 13H25" stroke="#f0bf66" stroke-width="3.6"/></svg>Current line'
}
export function mapChoices(el,s,draw){
  const menu=el('route'),a=s.visits,canvas=el('atlas'),help=el('mapHelp')
  const locations=addresses.slice().sort((a,b)=>a.label.localeCompare(b.label)||a.name.localeCompare(b.name))
  const prompt='Select a map marker or choose below'
  const live=liveAtlas(el('atlasLive'),el('overlay'))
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
    el('mapKey').innerHTML=(s.quest.trip?.line?['rail','nyx']:city?['found','post','way','nyx']:['found','inn','way','nyx'])
      .map(key=>'<span>'+legend[key]+'</span>').join('')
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
    draw(s,yaw);live(draw.live)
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
