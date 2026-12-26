import {writePrompt} from './prompts.js'
import {notes,phrases} from './journey.js'
import {beatCenter,needle,melody} from './voyage.js'
import {prisms} from './almanac.js'
import {cityOf} from './isles.js'
import {portrait,speaker,setTokens,shrug} from './dialogue.js'
import {sketch} from './wares.js'
import {bells,gauge,hands,prism,shellArt,isle,berth,padlock,doorArt} from './puzzle-art.js'

const hourNames=['↑ XII','→ III','↓ VI','← IX'],arrows=['↑','→','↓','←']
// One space for conversations, tickets and instruments. Rebuild the keys
// only on a changed input. Only the moving needle needs per-frame styling.
export function fieldUI(el,s){
  const panel=el('encounter'),tokens=el('phraseKeys'),face=el('fieldFace')
  const detail=el('phrase'),title=el('speaker'),art=el('fieldArt'),dots=el('fieldDots')
  const feedback=el('fieldReply')
  let active=true,drawn='',move=null,shown='',said=''
  // Each instrument is drawn when its panel opens and then only turned.
  function stage(key,build){
    if(drawn===key)return
    drawn=key;move=null
    art.replaceChildren();art.hidden=!build
    if(build)move=build()||null
  }
  function look(markup){
    if(shown===markup)return
    shown=markup;face.innerHTML=markup;face.hidden=!markup
  }
  // Each portrait gets fresh SVG ids. Keep the last still one just for
  // this panel so it needn't replace the whole drawing every frame.
  // Luna's animated eyelids keep their existing timing.
  let sitter,image
  function faceOf(name){
    const person=speaker(name)
    if(!person)return ''
    if(person!==sitter||person.kind==='moon'){
      sitter=person;image=portrait(name)
    }
    return image
  }
  function steps(done,all){
    const want=all>1?all:0
    if(dots.children.length!==want)dots.replaceChildren(...Array.from({length:want},()=>document.createElement('i')))
    ;[...dots.children].forEach((dot,i)=>{const name=i<done?'done':i===done?'next':'';if(dot.className!==name)dot.className=name})
  }
  // Choices and turned hands are read out once. Notes that light up one after
  // another are meant to be heard and would only be talked over.
  function dress(kind){
    if(panel.dataset.kind===kind)return
    panel.dataset.kind=kind
    tokens.ariaLive=['bells','berth','song'].includes(kind)?'off':'polite'
  }
  // The inn's call and the choice of a berth keep their text in main.js.
  // Their bells and pictures live here, beside the other instruments.
  let heard=-2,progress=0,echo=-1,round=-1
  function innsCall(q){
    if(q.stage==='choose'){
      dress('berth');look(faceOf('Orla'));steps(0,0)
      stage('berth',()=>{art.innerHTML=[0,1].map(i=>'<span>'+berth(i)+'</span>').join('')})
      ;[...art.children].forEach((node,i)=>node.classList.toggle('lit',i===q.berth))
      return
    }
    dress('bells');look('');stage('bells',()=>bells(art))
    steps(q.round,phrases.length)
    const tune=phrases[q.round],note=q.playing?Math.floor(q.callTime/.61):-1
    if(round!==q.round){round=q.round;progress=0}
    if(note!==heard){heard=note;if(note>=0&&note<tune.length)move(tune[note])}
    if(!q.playing&&q.progress>progress)move(tune[q.progress-1])
    if(q.playing&&progress>0&&q.progress===0)shrug(panel)
    progress=q.progress
    if(s.luna.echo!==echo){echo=s.luna.echo;if(echo>=0)move(echo)}
  }
  return ()=>{
    const a=s.voyage,d=a.panel,q=s.quest
    const calling=q.stage==='music'||q.stage==='choose'
    if(!active&&!d&&!calling)return
    active=!!d||calling
    panel.classList.toggle('ending',d?.kind==='finale')
    // The inn's call and the choice of a berth open in the same box.
    if(!d?.lines)panel.classList.remove('sketched')
    feedback.hidden=!d?.error
    if(!d){
      said=''
      if(calling)innsCall(q)
      else{stage('',null);heard=-2;progress=0;round=-1}
      return
    }
    const {kind,index}=d
    let heading='',text='',labels=[],state=()=>'',pictures=[],help=''
    if(d.lines){
      ;[heading,text]=d.lines[index]
      help='[E]  ·  '+(index<d.lines.length-1?'Continue':kind==='finale'?'Keep exploring':
        ['race','nursery','vigil'].includes(kind)?'Start':'Close')
      const end=kind==='finale'&&index===d.lines.length-1
      dress('talk');stage('',null);steps(index,d.lines.length)
      const picture=faceOf(heading)
      look(end?isle(0):picture||(d.creature?sketch(d.creature.kind):d.door?doorArt:''))
      panel.classList.toggle('sketched',!!d.creature&&!picture)
      if(end)heading='✦   '+heading+'   ✦'
    }else if(kind==='rail'){
      heading='Cato     /     Midnight departures'
      labels=['[A]   Vesper loop','[S]   Brasswick',a.stage<5?'[D]   Locked':'[D]   Pearlveil']
      pictures=[isle(0),isle(1),a.stage<5?padlock:isle(2)]
      state=i=>i===d.choice?'lit':i===2&&a.stage<5?'locked':''
      text=['A circuit of Vesper. Jump off or stay for the full ride.',
        'East, to Pendulum Quay and the clock that lost a minute.',
        'North, to the Glass Landing and the lantern ray nursery.'][d.choice]
      help='[A] / [S] / [D]  ·  Choose     [E]  ·  Board'
      dress('tickets');stage('',null);steps(0,0);look(faceOf('Cato'))
    }else if(kind==='return'){
      heading=cityOf(s.last).name+'     /     Departures'
      text='Return to the High Belfry in Vesper?'
      help='[E]  ·  Board the Skytrain'
      dress('talk');stage('',null);steps(0,0);look(isle(0))
    }else if(kind==='door'){
      heading=d.door.name
      text=d.door.riddle
      labels=d.door.choices.map((txt,i)=>notes[i]+'   '+txt)
      help='[A] / [S] / [D]  ·  Answer'
      dress('riddle');stage('',null);steps(0,0);look(doorArt)
    }else if(kind==='gears'){
      heading='Brasswick     /     Three hands, one hour'
      text='Set all hands to XII. Each key also winds the hand immediately to its right.'
      labels=d.hands.map((n,i)=>notes[i]+'   '+hourNames[n])
      state=i=>d.hands[i]===0?'lit':''
      help='[A] / [S] / [D]  ·  Wind     [L]  ·  Hint'
      dress('gears');stage('gears',()=>hands(art));steps(0,0);look('')
      move(d.hands)
    }else if(kind==='prism'){
      const node=prisms[d.i],n=a.prisms[d.i],quarter=(n-node.target+4)%4
      const aligned=prisms.filter((p,i)=>a.prisms[i]===p.target).length
      heading=node.name+'     /     '+aligned+' of 3 aligned'
      text='Turn the mirror until the ray meets the pearl.'
      labels=['[A]  ‹',arrows[quarter]+'    '+(quarter?'Reflecting':'Aligned'),'›  [D]']
      state=i=>i===1&&!quarter?'lit':''
      help='[A] / [D]  ·  Turn'+(n===node.target?'     [E]  ·  Leave prism':'')
      dress('prism');stage('prism'+d.i,()=>prism(art));steps(aligned,3);look('')
      move(quarter)
    }else if(kind==='beats'){
      heading='Escapement     /     Beat '+(1+index)+' of 3'
      text='Catch the hand in the gold band.'
      help='[E]  ·  Catch'
      dress('gauge');stage('beats'+index,()=>gauge(art,{center:beatCenter(index),half:.139,core:'beats'}))
      steps(index,3);look('')
      move(needle(d))
    }else if(kind==='song'){
      const tune=melody[d.round]
      heading='Song of the shell     /     '+(d.round+1)+' of 3'
      labels=tune.map((n,i)=>d.listen&&i>d.beat?'·':notes[n])
      text=d.listen?'Listen to the pearl.':'Answer in reverse, starting on the right.'
      state=i=>d.listen?i===d.beat?'lit':'':i>=tune.length-d.index?'lit':i===tune.length-1-d.index?'echo':''
      help=d.listen?'Listen':'[A] / [S] / [D]  ·  Play     [L]  ·  Hint     [E]  ·  Replay'
      dress('song');stage('song',()=>{art.innerHTML=shellArt()});steps(d.round,3);look('')
    }
    const key=[heading,text,d.error,labels.join(),...labels.map((_,i)=>state(i))].join('|')
    if(panel.dataset.active!==key){
      if(title.textContent!==heading)title.textContent=heading
      writePrompt(detail,text);writePrompt(feedback,d.error||'')
      const hint=!!d.error?.startsWith('Luna')
      feedback.classList.toggle('hint',hint)
      if(d.error&&d.error!==said&&!hint)shrug(panel)
      said=d.error||''
      setTokens(tokens,labels.map((label,i)=>({text:label,state:state(i),art:pictures[i]})))
      panel.dataset.active=key
    }
    return help+(kind==='finale'&&index===d.lines.length-1?'':'     [X]  ·  Leave')
  }
}
// The errand clock beside this line already shows the time and the stops.
export function routeTask(run){
  const help={race:'Follow the gold arches',nursery:run.rest>.1?'Wait for the rays to catch up':'Hold [C] to walk with the rays',
    vigil:'Carry the light to the orrery'}[run.kind]
  return help+'     [X]  ·  Stop'
}
