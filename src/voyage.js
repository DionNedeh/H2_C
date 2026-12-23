import {chapter,keepers,doors,wildlife,clock,shell,lens,prisms,chase,floats,vigil,mark,finishStep} from './almanac.js'
import {cities,cityOf,porters} from './isles.js'
import {conductor} from './journey.js'
import {depart} from './crossing.js'
import {trackedGoal} from './progress.js'
import {damp} from './motion.js'

const near=(p,o,r=2.45)=>p.distanceToSquared(o)<r*r
const canRail=s=>s.quest.stage==='open'&&s.quest.roundTrip
const names=['Reef','Crown','Foam']
const events=[
  ['Roux','Your crescent punched a hole in midnight. We’ve been living the same minute ever since.'],
  ['Luna','I only wanted one night in the garden. I didn’t mean to borrow everyone else’s.'],
  ['Roux','Good news, then. The minute ran into Fenn’s shop. Bring it back to the great clock.']
]
const seaTalk=[
  ['Mira','The clock is ticking! But the nursery is dark. My little rays used to follow your reflection home.'],
  ['Nyx','Could we give them a moon of their own?'],
  ['Mira','If you can find the way to their shell. Tern has the tide charts at the Sunken Index.']
]
const finale=[
  ['Luna','There’s my seat. One whole sky, and every night I have to sit in exactly the same place.'],
  ['Nyx','You lent the tide your reflection. Roux gave us a minute. What if we asked the garden for a light?'],
  ['Pip','Just one? We’ve been saving them in the windows since you left.'],
  ['Luna','Oh, Nyx. Look how many.'],
  ['Nyx','Enough for a moon up there and a moon down here.'],
  ['Luna','Then tomorrow, can we take the long way home?'],
  ['The Borrowed Sky','The end   ✦   A second moon keeps watch. The night is yours to explore.']
]
export const melody=[[0,2,1],[2,1,0,2],[1,0,2,0,1]]
export function fieldPrompt(s){
  const q=s.quest,a=s.voyage
  if(!a||s.room||s.ride||s.aim||!s.ground||s.visits.post||q.trip||a.panel||a.run||q.stage==='choose'||q.stage==='music')return null
  const {p}=s,city=cityOf(s.last)
  if(canRail(s)){
    if(!city&&near(p,conductor,3))return {kind:'rail',action:'Skytrain destinations'}
    if(city&&near(p,porters[city.id-1].p,3))return {kind:'return',action:'Skytrain to Vesper'}
    if(a.stage===0&&near(p,keepers[0].p))return {kind:'roux',action:'Meet Roux',person:keepers[0]}
    if(a.stage===5&&near(p,keepers[1].p))return {kind:'mira',action:'Meet Mira',person:keepers[1]}
    if(near(p,clock,4.4)&&a.stage>=2){
      const kind=['gears','race','beats'][a.stage-2]||'race'
      return {kind,action:kind==='gears'?'Set the clock':kind==='beats'?'Wind the escapement':'Chase the minute'}
    }
    if(a.stage===7){
      const i=prisms.findIndex(node=>near(p,node.p))
      if(i>=0)return {kind:'prism',i,action:'Turn the '+names[i].toLowerCase()+' prism'}
    }
    if(a.stage===8&&near(p,chapter[8].p,3))return {kind:'nursery',action:'Call the lantern rays'}
    if(a.stage>=9&&near(p,shell,4.35))return {kind:'song',action:'Sing with the shell'}
    if(a.stage===10&&near(p,vigil[0],3))return {kind:'vigil',action:'Light the lantern road'}
    if(a.stage>=11&&near(p,lens,3.68))return {kind:'finale',action:a.stage===11?'Give back the sky':'Remember the last night'}
  }
  for(const door of doors)if(near(p,door.p,door.reach))return {kind:'door',door,action:door.name}
  for(const creature of wildlife)if(near(p,creature.p,creature.reach))return {kind:'sketch',creature,action:'Watch the '+creature.name.toLowerCase()}
  const person=keepers.find(person=>near(p,person.p,2.23))
  if(person)return {kind:'person',person,action:'Talk to '+person.name}
  return null
}
const runs={
  race:{name:'Runaway minute',path:chase,stage:3},
  nursery:{name:'Lantern rays',path:floats,stage:8},
  vigil:{name:'Window lights',path:vigil.slice(1),stage:10}
}
function startRun(s,kind){
  const a=s.voyage
  a.run={...runs[kind],kind,index:0,time:0,rest:0,fish:s.p.clone()}
  // The story moves on, so follow it. A route run again for fun leaves the
  // player's own marker alone, and it shows once more at the end.
  if(a.stage===a.run.stage)s.visits.pin=null
}
function begin(s,next){
  const a=s.voyage
  s.vel.set(0,0,0);s.bank=s.sprint=0
  s.luna.voice=s.luna.guide=0;s.luna.chat=null
  s.visits.speaking=next.person||null;s.visits.voice=6
  const {kind,door,creature}=next
  const d=a.panel={...next,index:0,time:0,error:''}
  if(kind==='rail'){
    const {city}=trackedGoal(s)
    d.choice=city&&(city.id===1||a.stage>=5)?city.id:a.stage<5?1:a.stage<10?2:0
  }
  if(kind==='person')d.lines=[[next.person.name,next.person.line]]
  if(kind==='roux')d.lines=events
  if(kind==='mira')d.lines=seaTalk
  if(kind==='gears')d.hands=[1,2,3]
  if(kind==='race')d.lines=[['Roux','A minute escaped! Follow the ten gold arches in order. It’s your own time you’re racing.']]
  if(kind==='nursery')d.lines=[['Mira','Hold [C] to walk. Keep the little rays close. If they fall behind, stop for a moment at the next pool.']]
  if(kind==='vigil')d.lines=[['Pip','Every window on the road has lent us a little light. Carry it through the lanterns to the garden.']]
  if(kind==='song'){d.round=0;d.listen=true;d.beat=-1}
  if(kind==='finale'){d.lines=finale;a.flare=0}
  if(door&&a.marks.has(door.id))d.lines=[[door.name,door.story]]
  if(creature){
    if(!a.marks.has(creature.id)&&!a.still){
      d.lines=[['Luna','Shh. Give it a moment. Stand still beside it until it feels safe, then try again.']]
    }else{
      mark(s,creature.id)
      d.lines=[[creature.name,creature.story]]
    }
  }
}
function close(s){
  s.voyage.panel=null;s.visits.speaking=null
}
function chime(s,signal){
  finishStep(s);signal('chime',s.voyage.stage%6)
}
export const beatCenter=i=>[.37,.69,.47][i]
export const needle=d=>.5-.5*Math.cos(d.time*(2.2+.33*d.index))
function answer(s,dt,k,signal){
  const a=s.voyage,d=a.panel,e=k.catch&&!k.cast
  const {kind}=d
  d.time+=dt
  // Finish the bend of a landing that led straight into the panel.
  s.impact=damp(s.impact,0,10,dt)
  if(k.cancel||k.reset){
    // Leaving after the end card should count just like "Keep exploring".
    if(kind==='finale'&&a.stage===11&&d.index===d.lines.length-1)chime(s,signal)
    close(s)
    if(k.reset)s.rescue()
    return
  }
  if(d.lines){
    if(!e)return
    if(++d.index<d.lines.length){
      d.time=0
      if(kind==='finale'&&d.index===3){a.flare=9;signal('aurora')}
      // The story is over once the end card is on screen. Save its light now,
      // because the player may close the tab or go home from the map here.
      if(kind==='finale'&&d.index===d.lines.length-1)mark(s,chapter[11].id)
      signal('note',d.index%3);return
    }
    close(s)
    if(kind in runs)startRun(s,kind)
    else if(kind==='roux'||kind==='mira'||kind==='finale'&&a.stage===11)chime(s,signal)
    return
  }
  if(kind==='rail'||kind==='return'){
    if(kind==='rail'&&k.note!=null){
      if(k.note===2&&a.stage<5){d.error='Restore Brasswick’s clock to open the north line.';return}
      d.choice=k.note;d.error='';signal('tick')
    }
    if(!e)return
    close(s)
    if(kind==='return'){
      depart(s,cityOf(s.last),true)
    }else{
      if(!s.quest.interact(s,d.choice))return
      if(d.choice)depart(s,cities[d.choice-1],false)
    }
    if(s.quest.trip?.line)signal('crossing',kind==='return'?'Vesper':cities[d.choice-1].name)
    return
  }
  if(kind==='door'&&k.note!=null){
    if(k.note!==d.door.answer){d.error='A small voice behind the door says, “Try again.”';return}
    mark(s,d.door.id);signal('chime',1);d.error=''
    d.lines=[[d.door.name,d.door.story]]
  }else if(kind==='gears'){
    if(k.call)d.error='Luna  ·  Set the left hand first, then the middle, then the right.'
    if(k.note==null)return
    // Each hand advances a quarter-turn and pulls its right-hand neighbour.
    for(let j=k.note;j<Math.min(3,k.note+2);j++)d.hands[j]=(d.hands[j]+1)%4
    signal('tick')
    if(d.hands.every(n=>n===0)){
      close(s);chime(s,signal)
    }
  }else if(kind==='beats'&&e){
    if(Math.abs(needle(d)-beatCenter(d.index))>.139){d.error='Keep your last beat. Wait for the next swing.';return}
    d.error='';d.time=0;signal('note',d.index)
    if(++d.index===3){
      close(s);chime(s,signal)
      signal('say','Roux  ·  We have tomorrow back! Take the train to Vesper and change for Pearlveil.')
    }
  }else if(kind==='prism'){
    const n=prisms[d.i]
    if(k.choice!=null){
      a.prisms[d.i]=(a.prisms[d.i]+(k.choice?1:3))%4
      s.journal.dirty=true;signal('tick');d.error=''
      if(prisms.every((p,i)=>a.prisms[i]===p.target)){
        chime(s,signal);close(s)
        signal('say','Mira  ·  I see the little ones! Follow the lights to the west reef.')
      }
    }
    if(e){
      if(a.prisms[d.i]!==n.target)d.error='Point the beam at the pearl.'
      else close(s)
    }
  }else if(kind==='song'){
    const tune=melody[d.round]
    if(d.listen){
      const next=Math.floor(d.time/.56)
      if(next>=tune.length){d.index=0;d.listen=false;d.error='';return}
      if(next!==d.beat){signal('note',tune[next]);d.beat=next}
    }else if(e){
      d.index=0;d.time=0;d.listen=true;d.beat=-1;d.error=''
    }else if(k.call){
      signal('note',tune.at(-1-d.index))
      d.error='Luna  ·  Play '+['[A]','[S]','[D]'][tune.at(-1-d.index)]+' next.'
    }else if(k.note!=null){
      if(k.note!==tune.at(-1-d.index)){d.error='Read the shell from right to left.';return}
      d.error='';signal('note',k.note)
      if(++d.index===tune.length){
        if(++d.round===melody.length){
          close(s)
          if(a.stage===9){
            chime(s,signal);signal('say','Luna  ·  My reflection is home. Let’s take the train to Vesper. I want to see Pip.')
          }
        }else{d.listen=true;d.beat=-1;d.time=0;d.index=0}
      }
    }
  }
}
function runStep(s,dt,k,signal){
  const a=s.voyage,r=a.run
  if(k.cancel||k.reset){
    a.run=null;signal('hint','Route paused · Return to the start to try again.');return
  }
  r.time+=dt
  const p=r.path[r.index]
  if(r.kind==='nursery'){
    const gap=s.p.distanceTo(r.fish)
    if(gap>0)r.fish.lerp(s.p,Math.min(1,dt*3.95/gap))
    r.rest=gap>3?r.rest+dt:0
    if(gap>2.4)return
  }
  // The gold arches and the lanterns stand above the road, so a jump through
  // them counts at any height up to the top of the ring. The pools lie flat.
  const reached=r.kind==='nursery'?near(s.p,p,2.34):Math.hypot(s.p.x-p.x,s.p.z-p.z)<2.34&&Math.abs(s.p.y-p.y)<4.3
  if(!reached)return
  signal('chime',++r.index)
  if(r.index<r.path.length)return
  a.run=null
  if(a.stage===r.stage)finishStep(s)
  if(r.kind==='race'){
    a.best=a.best?Math.min(a.best,r.time):r.time
    s.journal.dirty=true
    signal('say','Minute caught in '+r.time.toFixed(1)+' s  ·  Best '+a.best.toFixed(1)+' s')
  }else if(r.kind==='vigil')signal('say','Pip  ·  The whole garden is awake! Take the lights to the orrery.')
  else signal('say','Mira  ·  The school made it home. Listen! The pearl is singing.')
}
// Consume interaction keys once. Menus freeze movement and a running course
// owns its next checkpoint until completion or cancellation.
export function stepVoyage(s,dt,k,signal){
  const a=s.voyage
  a.flare=Math.max(0,a.flare-dt);a.firstLight=Math.max(0,a.firstLight-dt)
  a.wait=s.vel.lengthSq()<.2&&s.ground?(a.wait||0)+dt:0
  a.still=a.wait>.44
  if(a.panel){answer(s,dt,k,signal);return true}
  // Going home from the map closes the end card without a key press.
  if(a.stage===11&&a.marks.has(chapter[11].id))finishStep(s)
  if(a.run){
    runStep(s,dt,k,signal)
    s.step(dt,{...k,catch:false,cast:false})
    return true
  }
  if(k.catch&&!k.cast){
    const next=fieldPrompt(s)
    if(next){begin(s,next);signal('greet');return true}
  }
  return false
}
