import {rankAt,ranks,totalStars,nextGoal} from './progress.js'
import {entryById} from './almanac.js'
import {allDistricts} from './land.js'
import {cityOf} from './isles.js'
import {storyBrief} from './service-ui.js'
import {writePrompt} from './prompts.js'
import {buttons} from './bindings.js'

// Where a returning player left off and how far the two of them have come.
export function whereabouts(s){
  const {earned}=s.journal,{marks}=s.voyage,city=cityOf(s.last),level=rankAt(earned.size)
  const [step,chapter]=storyBrief(s)
  return {
    place:allDistricts[s.last].name,city:city?.name||'Vesper',
    chapter,// The lettering above says the name already. Keep only the count.
    step:step.replace(/^(Nyx & Luna\s*·\s*)?The Borrowed Sky(\s*·\s*)?/,'').replace(/^(\d+) \/ (\d+)$/,'Chapter $1 of $2'),
    rank:'Level '+(level+1)+'  ·  '+ranks[level].name,
    stars:[earned.size,totalStars],lights:[marks.size,entryById.size],
    next:nextGoal(s).label
  }
}

// Part of the painting behind the loading text carries the lettering. While
// that painting fades, the same letters stay and glide to their own place.
const art={width:1672,height:941,x:300,y:36,w:780,h:262}
export function letterFrom(width,height,box){
  const wide=width/height,whole=wide<=4/3||wide>=21/9
  const k=(whole?Math.min:Math.max)(width/art.width,height/art.height)
  const x=(width-art.width*k)*(whole?.5:.48)+art.x*k,y=(height-art.height*k)*(whole?.5:.4)+art.y*k
  return {scale:art.w*k/box.width,x:x-box.left,y:y-box.top}
}

// The first key, click or button starts the night. These keys only answer
// the title. A movement key goes on to move Nyx.
const answers=['Enter','NumpadEnter','Space','KeyE']
export function createTitle(el,{player,plain=()=>false,begin,settings}){
  const root=el('title'),lettering=el('titleArt')
  let open=false,leaving=0
  function fill(returning){
    el('titleStory').hidden=!returning
    writePrompt(el('titlePrompt'),returning?'or press any key':'Press any key to begin')
    el('titlePrompt').classList.toggle('alone',!returning)
    el('titleButtons').hidden=!returning
    if(!returning)return
    const at=whereabouts(player)
    el('titlePlace').textContent=at.place
    el('titleCity').textContent=at.city
    el('titleChapter').textContent=(at.step&&at.step+'   ·   ')+at.chapter
    el('titleRank').textContent=at.rank
    for(const [name,[n,total]] of [['Stars',at.stars],['Lights',at.lights]]){
      el('title'+name).textContent=n+' / '+total
      el('title'+name+'Bar').style.width=100*n/total+'%'
    }
  }
  function show(returning){
    open=true
    clearTimeout(leaving)
    fill(returning)
    root.hidden=false;root.classList.remove('leaving')
    document.body.classList.add('titled')
    // A new player has no button here. The dialog itself then says its name
    // and that any key will do.
    ;(returning?el('titleStart'):root).focus({preventScroll:true})
    if(plain()||!lettering.animate)return
    const {scale,x,y}=letterFrom(innerWidth,innerHeight,lettering.getBoundingClientRect())
    const at='translate('+x+'px,'+y+'px) scale('+scale+')'
    lettering.animate([{transform:at},{transform:at,offset:.34,easing:'cubic-bezier(.45,0,.12,1)'},{transform:'none'}],{duration:1750,fill:'backwards'})
  }
  // `now` leaves without the fade, for a tool that moves Nyx away.
  function close(now=false){
    if(!open)return false
    open=false
    document.body.classList.remove('titled')
    if(root.contains(document.activeElement))document.activeElement.blur()
    if(now){root.hidden=true;return true}
    root.classList.add('leaving')
    leaving=setTimeout(()=>{root.hidden=true},620)
    return true
  }
  // True when the key has done its work here.
  function key(code){
    if(!open||/^(Control|Alt|Meta|Shift|Tab|Caps|F\d)/.test(code))return true
    begin()
    return answers.includes(code)
  }
  // A controller walks between the two buttons and presses one of them. Any
  // other button begins. True when there is nothing left for the game to do.
  function pad({pressed,direction}){
    if(!open||el('titleButtons').hidden)return false
    const settings=document.activeElement===el('titleSettings')
    if(direction>=0)el(settings?'titleStart':'titleSettings').focus({preventScroll:true})
    else if(!pressed)return true
    else if(settings&&pressed&buttons.confirm)el('titleSettings').click()
    else return false
    return true
  }
  el('titleStart').onclick=begin
  el('titleSettings').onclick=()=>{begin();settings()}
  return {show,close,key,pad,get open(){return open}}
}
