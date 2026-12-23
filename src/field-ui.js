import {writePrompt} from './prompts.js'
import {notes} from './journey.js'
import {beatCenter,needle,melody} from './voyage.js'
import {prisms} from './almanac.js'
import {cityOf} from './isles.js'

// One space for conversations, tickets and instruments. Rebuild the keys
// only on a changed input. Only the moving needle needs per-frame styling.
export function fieldUI(el,s){
  const panel=el('encounter'),tokens=el('phraseKeys')
  const detail=el('phrase'),title=el('speaker'),meter=el('beatTrack')
  const feedback=el('fieldReply')
  let active=true
  return ()=>{
    const a=s.voyage,d=a.panel
    if(!active&&!d)return
    active=!!d
    panel.classList.toggle('field',!!d)
    panel.classList.toggle('ending',d?.kind==='finale')
    feedback.hidden=!d?.error;meter.hidden=d?.kind!=='beats'
    if(!d)return
    const {kind,index}=d
    let heading='',text='',labels=[],state=()=>'',help=''
    if(d.lines){
      ;[heading,text]=d.lines[index]
      help='[E]  ·  '+(index<d.lines.length-1?'Continue':kind==='finale'?'Keep exploring':
        ['race','nursery','vigil'].includes(kind)?'Start':'Close')
      if(kind==='finale'&&index===d.lines.length-1)heading='✦   '+heading+'   ✦'
    }else if(kind==='rail'){
      heading='Cato     /     Midnight departures'
      labels=['[A]   Vesper loop','[S]   Brasswick',a.stage<5?'[D]   Locked':'[D]   Pearlveil']
      state=i=>i===d.choice?'lit':i===2&&a.stage<5?'locked':''
      text=['A circuit of Vesper. Jump off or stay for the full ride.',
        'East, to Pendulum Quay and the clock that lost a minute.',
        'North, to the Glass Landing and the lantern ray nursery.'][d.choice]
      help='[A] / [S] / [D]  ·  Choose     [E]  ·  Board'
    }else if(kind==='return'){
      heading=cityOf(s.last).name+'     /     Departures'
      text='Return to the High Belfry in Vesper?'
      help='[E]  ·  Board the Skytrain'
    }else if(kind==='door'){
      heading=d.door.name
      text=d.door.riddle
      labels=d.door.choices.map((txt,i)=>notes[i]+'   '+txt)
      help='[A] / [S] / [D]  ·  Answer'
    }else if(kind==='gears'){
      heading='Brasswick     /     Three hands, one hour'
      text='Set all hands to XII. Each key also winds the hand immediately to its right.'
      labels=d.hands.map((n,i)=>notes[i]+'   '+['↑ XII','→ III','↓ VI','← IX'][n])
      state=i=>d.hands[i]===0?'lit':''
      help='[A] / [S] / [D]  ·  Wind     [L]  ·  Hint'
    }else if(kind==='prism'){
      const node=prisms[d.i],n=a.prisms[d.i]
      heading=node.name+'     /     '+prisms.filter((p,i)=>a.prisms[i]===p.target).length+' of 3 aligned'
      text='Turn the mirror until the ray meets the pearl.'
      labels=['[A]  ‹',['↑','→','↓','←'][(n-node.target+4)%4]+'    '+(n===node.target?'Aligned':'Reflecting'),'›  [D]']
      state=i=>i===1&&n===node.target?'lit':''
      help='[A] / [D]  ·  Turn'+(n===node.target?'     [E]  ·  Leave prism':'')
    }else if(kind==='beats'){
      heading='Escapement     /     Beat '+(1+index)+' of 3'
      text='Catch the hand in the gold band.'
      help='[E]  ·  Catch'
      el('beatBand').style.left=(beatCenter(index)-.139)*100+'%'
      el('beatNeedle').style.left=needle(d)*100+'%'
    }else if(kind==='song'){
      const tune=melody[d.round]
      heading='Song of the shell     /     '+(d.round+1)+' of 3'
      labels=tune.map((n,i)=>d.listen&&i>d.beat?'·':notes[n])
      text=d.listen?'Listen to the pearl.':'Answer in reverse, starting on the right.'
      state=i=>d.listen?i===d.beat?'lit':'':i>=tune.length-d.index?'lit':i===tune.length-1-d.index?'echo':''
      help=d.listen?'Listen':'[A] / [S] / [D]  ·  Play     [L]  ·  Hint     [E]  ·  Replay'
    }
    const key=[heading,text,d.error,labels.join(),...labels.map((_,i)=>state(i))].join('|')
    if(panel.dataset.active!==key){
      title.textContent=heading;writePrompt(detail,text);writePrompt(feedback,d.error||'')
      tokens.replaceChildren(...labels.map((label,i)=>{
        const span=document.createElement('span')
        writePrompt(span,label);span.className=state(i);return span
      }))
      panel.dataset.active=key
    }
    return help+(kind==='finale'&&index===d.lines.length-1?'':'     [X]  ·  Leave')
  }
}
export function routeTask(run){
  let help='Follow the gold arches  ·  '+run.time.toFixed(1)+' s'
  if(run.kind==='nursery')help=run.rest>.1?'Wait for the rays to catch up':'Hold [C] to walk with the rays'
  if(run.kind==='vigil')help='Carry the light to the orrery'
  return help+'    ·    '+run.index+' / '+run.path.length+'    ·    [X] to stop'
}
