import {luna,cameo} from './emblems.js'
import {courier,isle} from './puzzle-art.js'
import {installInk} from './dialogue.js'
import {comfortUI} from './ui-settings.js'
import {cityOf} from './isles.js'
import {lessMotion} from './comfort.js'

// Everything in the corner of the eye: the crest, the marker, the small
// clocks of an errand and the star that flies home to the journal. The
// simulation never reads any of it.
const ease='cubic-bezier(.22,.8,.26,1)'

// The marker keeps one plain string for its comparison in main.js. Give the
// place and the distance their own nodes and touch only what has changed.
export function readTag(text){
  const m=/^(‹  )?(.*?)(?:  ·  (\d+) m)?(  ›)?$/.exec(text)
  return {left:!!m[1],label:m[2],metres:m[3]??'',right:!!m[4]}
}
// The foot of a card that the marker would touch from below, in pixels, or
// nought when it stands clear to one side. `half` is half of its own width.
export function footOver(card,x,half){
  const {left,right,bottom}=card.getBoundingClientRect()
  return left-8<x+half&&right+8>x-half?bottom:0
}
const tags=new WeakMap()
export function markTag(node,text){
  let t=tags.get(node)
  if(!t){
    const part=name=>{const n=document.createElement(name==='label'?'b':name==='metres'?'em':'i');n.className=name;return n}
    t={left:part('left'),label:part('label'),gap:document.createTextNode(''),metres:part('metres'),right:part('right')}
    node.replaceChildren(t.left,t.label,t.gap,t.metres,t.right)
    tags.set(node,t)
  }
  const next=readTag(text)
  const put=(n,value)=>{if(n.textContent!==value)n.textContent=value}
  put(t.left,next.left?'‹  ':'');put(t.right,next.right?'  ›':'')
  put(t.label,next.label)
  put(t.gap,next.metres?'  ·  ':'')
  put(t.metres,next.metres?next.metres+' m':'')
  node.classList.toggle('near',next.metres!==''&&+next.metres<9)
}

// What the timer above the objective should show. One row for every errand.
export function errand(s){
  const post=s.visits.post,run=s.voyage?.run
  if(post&&!s.room){
    const best=s.visits.best.get(post.id)
    return {kind:'post',name:'Night Post',done:post.index,all:post.route.length,time:post.elapsed,best:best||0}
  }
  if(!run)return null
  return {kind:run.kind,name:run.name,done:run.index,all:run.path.length,time:run.kind==='race'?run.time:null,
    best:run.kind==='race'?s.voyage.best:0,waiting:run.rest>.1}
}

export function hudUI(el,s){
  installInk()
  comfortUI(el)
  const hud=el('hud'),header=hud.querySelector('header'),region=el('region')
  const face=el('lunaFace')
  face.innerHTML='<svg viewBox="0 0 100 100" aria-hidden="true">'+luna()+'</svg>'+cameo({kind:'fox'})

  // A new district unrolls its name, then the crest folds back to the
  // quiet corner size. The place names arrive from several paths in main.js,
  // so watch the heading itself instead of asking each of them to call here.
  let settled=0,shown=''
  function arrive(){
    const name=region.textContent
    if(name===shown)return
    shown=name
    const city=s.room?.city||cityOf(s.last),room=s.room
    el('realm').textContent=room?room.label+' · '+(room.city?.name||'Vesper'):(city?.name||'Vesper')
    el('sigil').innerHTML=isle(city?.id||0)
    header.classList.add('arriving')
    clearTimeout(settled)
    settled=setTimeout(()=>header.classList.remove('arriving'),4200)
    if(lessMotion()){header.animate([{opacity:.2},{opacity:1}],{duration:760,easing:ease});return}
    region.animate([{clipPath:'inset(-20% 100% -20% 0)',transform:'translateX(-7px)'},{clipPath:'inset(-20% -4% -20% 0)',transform:'none'}],{duration:760,easing:ease})
    el('realm').animate([{opacity:0,letterSpacing:'.5em'},{opacity:1,letterSpacing:'.25em'}],{duration:820,easing:ease})
    el('ribbon').animate([{transform:'scaleX(0)'},{transform:'scaleX(1)'}],{duration:900,easing:ease})
  }
  new MutationObserver(arrive).observe(region,{childList:true,characterData:true,subtree:true})
  arrive()

  // ---- Errand clock ----
  const timer=el('errand'),pips=el('errandPips')
  let kind='',total=0,done=-1,clock='',waiting=null,late=null
  function tick(){
    const e=errand(s)
    if((e?.kind||'')!==kind||e&&e.all!==total){
      kind=e?.kind||'';total=e?.all||0;done=-1;clock='';waiting=late=null
      timer.hidden=!e
      if(!e)return
      timer.dataset.kind=kind
      el('errandFace').innerHTML=courier(kind)
      el('errandName').textContent=e.name
      el('errandBest').textContent=e.best?'Best '+e.best.toFixed(1)+' s':''
      el('errandTime').hidden=e.time===null
      pips.replaceChildren(...Array.from({length:e.all},()=>document.createElement('i')))
    }
    if(!e)return
    if(e.time!==null){
      const text=e.time.toFixed(1)
      if(text!==clock)el('errandTime').textContent=clock=text
      const behind=!!e.best&&e.time>e.best
      if(behind!==late){late=behind;timer.classList.toggle('late',behind)}
    }
    if(e.waiting!==waiting){waiting=e.waiting;timer.classList.toggle('waiting',!!waiting)}
    if(e.done!==done){
      const step=done>=0&&e.done>done
      done=e.done
      ;[...pips.children].forEach((pip,i)=>{pip.className=i<done?'done':i===done?'next':''})
      timer.style.setProperty('--along',done/total)
      if(step&&!lessMotion())timer.animate([{transform:'scale(1.045)'},{transform:'none'}],{duration:420,easing:ease})
    }
  }

  // ---- The objective changes its text in place. Let the new one breathe in. ----
  // A reader hears it once, when it has stood for a moment. The line itself
  // follows Nyx past every door and counts, which nobody could listen to.
  const task=el('task'),said=el('said')
  let words='',telling=0
  function tell(){
    if(!el('title').hidden)telling=setTimeout(tell,900)
    else if(said.textContent!==task.textContent)said.textContent=task.textContent
  }
  new MutationObserver(()=>{
    const next=task.textContent.replace(/[\d.]+/g,'')
    if(next===words)return
    words=next
    task.animate([{opacity:.2,transform:lessMotion()?'none':'translateY(5px)'},{opacity:1,transform:'none'}],{duration:260,easing:ease})
    clearTimeout(telling)
    telling=setTimeout(tell,900)
  }).observe(task,{childList:true,characterData:true,subtree:true})
  return tick
}

// A won star leaves its card and lands on the journal. The level ring only
// fills when it arrives. With less motion the journal lights up at once.
export function flyHome(el,from,arrive){
  const star=el('mote'),target=el('openBook')
  const a=from.getBoundingClientRect(),b=target.getBoundingClientRect()
  const glow=(from,duration)=>target.animate([{boxShadow:'0 0 0 '+from+'px #ffdf9ecc'},{boxShadow:'0 0 0 '+(from||13)+'px #ffdf9e00'}],{duration,easing:'ease-out'})
  if(!a.width||!b.width){arrive();return}
  if(lessMotion()){arrive();glow(4,1200);return}
  const x=a.left+a.width/2,y=a.top+a.height/2,dx=b.left+18-x,dy=b.top+b.height/2-y
  star.hidden=false
  star.style.left=x+'px';star.style.top=y+'px'
  const flight=star.animate([
    {transform:'translate(-50%,-50%) scale(1)',opacity:1},
    {transform:`translate(-50%,-50%) translate(${-46}px,${dy*.35}px) rotate(70deg) scale(1.25)`,opacity:1,offset:.42},
    {transform:`translate(-50%,-50%) translate(${dx}px,${dy}px) rotate(200deg) scale(.45)`,opacity:.9}
  ],{duration:880,easing:'cubic-bezier(.45,.05,.3,1)'})
  const land=()=>{
    star.hidden=true;arrive();glow(0,720)
  }
  flight.onfinish=land;flight.oncancel=land
}
