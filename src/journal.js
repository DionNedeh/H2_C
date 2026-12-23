import {writePrompt,promptText} from './prompts.js'
import {districtAt,allDistricts} from './land.js'
import {addresses,inn,allAddresses,guestHouses} from './places.js'
import {letters} from './letters.js'
import {chapter,wardPins,doors,wildlife,entryById,entryPlace,lockedPort,prisms,landmarks} from './almanac.js'
import {activity} from './visits.js'
import {berths} from './journey.js'
import {saveNotice} from './save.js'
import {feats,ranks,rankAt,totalStars,describeStar,districtPins,nextFestival,placeOf,sourceOf,chooseTrail,stops,travelStatus} from './progress.js'
import {engraving} from './fox-chart.js'
import {memories,postcards,conversations,heard,duet} from './luna.js'
import {printCard} from './postcards.js'
import {peoplePage,chapterCrops,crop} from './people-page.js'
import {peopleTotals,completion} from './whos-who.js'
import {flyHome} from './hud-ui.js'
import {lessMotion} from './comfort.js'

const paths={
  moon:'M16 3A9.5 9.5 0 1 0 21 17A8.5 8.5 0 0 1 16 3ZM18 6L19 9L22 10L19 11L18 14L17 11L14 10L17 9Z',
  book:'M12 6Q7 3 2 5V19Q7 17 12 20Q17 17 22 19V5Q17 3 12 6V20',
  star:'M12 1Q13 11 22 12Q13 13 12 23Q11 13 2 12Q11 11 12 1Z',
  compass:'M12 3A9 9 0 1 1 11.99 3M16 8L13 13L8 16L11 11Z',
  cup:'M3 8H17V12A7 7 0 0 1 3 12ZM17 9H19A3 3 0 0 1 19 15H17M4 21H17M8 5L7 2M12 5L13 2',
  mail:'M2 5H22V19H2ZM2 6L12 13L22 6M3 18L9 11M21 18L15 11',
  comet:'M16 8L2 14M18 12L4 21M12 4L4 6M17 2Q17 7 22 7Q17 8 17 13Q16 8 12 7Q16 7 17 2Z',
  log:'M4 8A9 9 0 1 1 4 16M4 3V8H9M12 7V12L16 14',
  pin:'M5 10A7 7 0 1 1 19 10Q19 15 12 22Q5 15 5 10ZM10 10A2 2 0 1 1 14 10A2 2 0 1 1 10 10',
  lock:'M6 10H18V21H6ZM8 10V7A4 4 0 1 1 16 7V10M12 14V17',
  check:'M4 12L9 17L20 6',
  people:'M8.5 4A3.5 3.5 0 1 1 8.49 4M2 20Q2 12 8.5 12T15 20ZM15 5A3.2 3.2 0 1 1 15 11.2M16.5 13Q22 13.5 22 20H18'
}
const glyph=id=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[id]}"/></svg>`
const tabs=[
  ['story','Story & feats','book'],['voyage','Moon atlas','star'],['luna','Luna','moon'],['people','Who’s who','people'],['areas','Districts','compass'],['orders','Orders','cup'],
  ['post','Night Post','mail'],['trails','Star trails','comet'],['log','History','log']
]
const placeName=id=>allDistricts[id].name
const color=n=>'#'+n.toString(16).padStart(6,'0')
const starCount=n=>n+' / '+totalStars
const stop=id=>stops.find(p=>p.id===id)
const storyPins={pip:stop('pip'),leap:stop('pier'),bells:stop('pier'),moor:inn,rail:stop('rail'),festival:inn,tide:stop('tide'),weave:stop('pier'),ring:stop('pier')}

export function storyRows(s){
  const q=s.quest,j=s.journal,has=id=>j.earned.has(id)
  return feats.map(f=>{
    const done=has(f.id),region=j.earned.get(f.id)??f.region
    let hint=f.hint,unlock='',pin=storyPins[f.id],current=false
    switch(f.id){
      case 'pip':current=!done;break
      case 'leap':current=has('pip')&&!done;break
      case 'bells':
        if(!has('pip'))unlock='Meet Pip first'
        if(q.stage==='music')hint='Echo the inn’s call · Phrase '+(q.round+1)+' of 2'
        current=has('pip')&&has('leap')&&!done
        break
      case 'moor':case 'festival':{
        const second=f.id==='festival'
        if(second&&!has('moor'))unlock='Open the first festival'
        if(!second&&!has('bells'))unlock='Echo both phrases'
        current=!second&&has('bells')&&!done
        if(second&&has('moor'))hint='Ask Orla to open in '+berths[nextFestival(s)].name+'.'
        if(['lead','docking'].includes(q.stage)&&!done&&!unlock){
          hint=(q.stage==='lead'?'Guide Orla to ':'Wait for the inn at ')+berths[q.berth].name+'.'
          pin=null
        }
        break
      }
      case 'rail':
        if(!has('moor'))unlock='Moor the inn first'
        current=!done&&!unlock
        if(q.trip)hint='Stay aboard until the train returns and Nyx steps off.'
        break
      case 'weave':case 'ring':if(!s.unlocked)unlock='Learn Koi Leap';break
    }
    const where=done?placeName(region):f.id==='festival'&&has('moor')?berths[nextFestival(s)].name:
      f.id==='moor'&&['lead','docking'].includes(q.stage)?berths[q.berth].name:placeName(region)
    // The live story marker follows Orla as she moves. After the story it
    // selects a new suggestion, so track optional errands independently.
    return {...f,done,where,unlock:done?'':unlock,hint,current,pin:current?null:pin}
  })
}
export function shopRows(s,post,rooms=addresses){
  const a=s.visits
  return rooms.map(r=>{
    const order=a.orders.get(r.id),served=a.done.has(r.id),best=a.best.get(r.id)
    const active=a.post?.id===r.id
    const where=sourceOf(s,r,post)
    let detail
    if(post){
      if(active)detail='On the way · '+a.post.index+' / 5 chimes · '+a.post.elapsed.toFixed(1)+' s'
      else if(best)detail='Delivered · Best '+best.toFixed(1)+' s'
      else detail=served?'Press [P] inside to take the letter.':'Serve '+r.guest+' to unlock this letter.'
    }else if(order){
      const next=order.progress===3?'Bring it to '+r.guest:activity(r,order.progress).title.split('  ·  ')[0]
      detail=order.progress+' / 3 steps · '+next
    }else detail=served?'Served to '+r.guest:'Meet '+r.host+' at the counter.'
    const location=r===inn&&placeOf(s,r)!==where?' · Now in '+placeName(placeOf(s,r)):''
    return {id:r.id,done:post?!!best:served,current:post?active:!!order,pin:r,letter:post&&best?letters[r.id]:null,region:where,where:(r.city?r.city.name+' · ':'')+placeName(where)+location,
      title:r.name,hint:(post?r.guest+'’s letter':r.item)+' · '+detail,unlock:lockedPort(s,r.city)}
  }).sort((a,b)=>Number(b.current)-Number(a.current)||a.region-b.region||a.title.localeCompare(b.title))
}

export function journeyTotals(s){
  const stars=s.journal.earned.size,lights=s.voyage.marks.size
  const shared=s.luna.memories.size+s.luna.postcards.size
  const complete=stars===totalStars&&lights===entryById.size&&shared===conversations.length
  return {stars,lights,shared,complete}
}

export function atlasGroups(s){
  const lit=s.voyage.marks
  return [
    ['areas','Wards',wardPins.filter(w=>!lit.has(w.id)).length],
    ['orders','City orders',guestHouses.filter(r=>!s.visits.done.has(r.id)).length],
    ['post','City letters',guestHouses.filter(r=>!s.visits.best.has(r.id)).length]
  ].filter(([, ,left])=>left)
}

export function journalUI(el,s,{track,travel,save,celebrate,panorama,warn}){
  const j=s.journal,a=s.visits,body=el('records'),count=()=>j.earned.size
  let tab='story',filter='all',region='',noticeTime=0
  const tabButtons=tabs.map(([id,name,icon])=>{
    const b=document.createElement('button')
    b.innerHTML=glyph(icon)+'<span>'+name+'</span><i></i><em></em>'
    b.onclick=()=>show(id)
    el('chapters').append(b)
    return b
  })
  el('chapters').onkeydown=e=>{
    const i=tabButtons.indexOf(e.target)
    if(i<0)return
    const to={ArrowDown:i+1,ArrowRight:i+1,ArrowUp:i-1,ArrowLeft:i-1,Home:0,End:tabs.length-1}[e.key]
    if(to==null)return
    e.preventDefault()
    const next=tabButtons[(to+tabs.length)%tabs.length]
    next.focus();next.click()
  }
  el('byDistrict').append(...allDistricts.map(r=>new Option(r.name,r.id)))
  el('byDistrict').onchange=()=>{region=el('byDistrict').value;renderList()}
  for(const b of el('stateFilter').children)b.onclick=()=>{filter=b.dataset.mode;renderList()}
  // The ring round the crest and the thread under the book share one number.
  function fill(){
    const i=rankAt(count()),rank=ranks[i],next=ranks[i+1]
    el('hud').style.setProperty('--rank',next?((count()-rank.at)/(next.at-rank.at)*100).toFixed(1):100)
  }
  function hud(){
    const i=rankAt(count()),rank=ranks[i]
    el('level').textContent='Lv. '+(i+1)
    const button=el('openBook')
    button.dataset.tip='Journal ([J]) · '+rank.name+' · '+starCount(count())+' stars'
    button.title=promptText(button.dataset.tip)
  }
  function head(){
    hud();fill()
    const i=rankAt(count()),rank=ranks[i],next=ranks[i+1]
    const lunar=tab==='voyage'
    el('foxSky').classList.toggle('lunar',lunar)
    el('foxSky').innerHTML=engraving(lunar?s.voyage.marks.size:count(),lunar)
    el('viewStars').hidden=!!(s.room||s.visits.post||s.ride||s.quest.trip||s.voyage.panel||s.voyage.run||!s.ground||['choose','music'].includes(s.quest.stage))
    el('rankName').textContent=rank.name
    el('rankNumber').textContent='Level '+(i+1)
    el('rankFill').style.width=el('hud').style.getPropertyValue('--rank')+'%'
    el('rankNext').textContent=next?(next.at-count())+' more to '+next.name:'The Astral Fox shines over Vesper'
    el('totalStars').textContent=lunar?s.voyage.marks.size+' / '+entryById.size+' lights':starCount(count())+' stars'
    el('saveState').textContent=j.status
    el('saveState').classList.toggle('temporary',j.status.startsWith('Session'))
    const met=peopleTotals(s)
    const scores=[feats.filter(f=>j.earned.has(f.id)).length+' / '+feats.length,
      s.voyage.marks.size+' / '+entryById.size,
      s.luna.memories.size+s.luna.postcards.size+' / '+conversations.length,
      met.met+' / '+met.all,
      (districtPins.filter(d=>j.earned.has(d.id)).length+wardPins.filter(w=>s.voyage.marks.has(w.id)).length)+' / '+allDistricts.length,
      a.done.size+' / '+allAddresses.length,a.best.size+' / '+allAddresses.length,(i+1)+' / '+ranks.length,'']
    tabButtons.forEach((b,k)=>{
      b.setAttribute('aria-pressed',String(tab===tabs[k][0]))
      b.lastElementChild.textContent=scores[k]
      b.style.setProperty('--part',share(scores[k])*100+'%')
    })
    const score=scores[tabs.findIndex(x=>x[0]===tab)]
    el('tally').hidden=!score
    el('tallyCount').textContent=score
    el('tallyFill').style.setProperty('--part',share(score))
    const whole=completion(journeyTotals(s),{totalStars,totalLights:entryById.size,totalShared:conversations.length})
    el('wholeCount').textContent=whole+'%'
    el('wholeRing').style.setProperty('--whole',whole)
  }
  const share=score=>{
    const [n,all]=score.split(' / ').map(Number)
    return all?n/all:0
  }
  // Turning to another chapter lifts a blank leaf across the page. The new
  // text is already underneath, so a quick reader never waits for the paper.
  function turnLeaf(){
    // The page only clears where nothing may turn.
    body.animate([{opacity:.25},{opacity:1}],{duration:360,easing:'ease-out'})
    if(lessMotion())return
    el('leaf').animate([
      {visibility:'visible',transform:'rotateY(0deg)',opacity:1},
      {visibility:'visible',transform:'rotateY(-74deg)',opacity:1,offset:.6},
      {visibility:'visible',transform:'rotateY(-112deg)',opacity:0}
    ],{duration:460,easing:'cubic-bezier(.4,.1,.3,1)'})
  }
  function meters(li,rows){
    const box=document.createElement('div')
    box.className='meters'
    for(const [name,n,all] of rows){
      const line=document.createElement('div'),label=document.createElement('span'),bar=document.createElement('i'),total=document.createElement('span')
      label.textContent=name;total.textContent=n+' / '+all
      bar.style.setProperty('--part',n/all*100+'%')
      line.append(label,bar,total);box.append(line)
    }
    li.querySelector('.entry').append(box)
  }
  function row(info,icon){
    const li=document.createElement('li')
    li.className=info.done?'lit':info.current?'ongoing':info.unlock?'later':''
    const stamp=info.done?'star':info.unlock?'lock':icon
    li.innerHTML='<div class="stamp">'+glyph(stamp)+'</div><div class="entry"><div class="where"></div><h4></h4><div class="detail"></div></div>'
    li.querySelector('h4').textContent=info.title
    li.querySelector('.where').textContent=(info.done&&tab!=='areas'?'Complete · ':info.current?'Active · ':'')+info.where
    li.querySelector('.detail').dataset.ink='caps'
    writePrompt(li.querySelector('.detail'),(info.unlock?info.unlock+'. ':'')+info.hint)
    if(info.letter){
      const [to,line]=info.letter
      const note=document.createElement('details')
      const title=document.createElement('summary'),text=document.createElement('p')
      title.textContent='Letter to '+to
      text.textContent=line+'   — '+info.pin.guest
      note.append(title,text)
      li.querySelector('.entry').append(note)
    }
    body.append(li)
    return li
  }
  function action(li,txt,fn,icon,disabled=false){
    const b=document.createElement('button')
    b.innerHTML=(icon?glyph(icon):'')+'<span>'+txt+'</span>'
    b.onclick=fn;b.disabled=disabled
    b.setAttribute('aria-label',txt+' · '+li.querySelector('h4').textContent)
    li.append(b)
  }
  function pinRow(info,icon){
    const li=row(info,icon)
    if(info.unlock||info.done&&tab==='story')return
    if(s.room&&s.room===info.pin){
      action(li,'Here',null,'pin',true);return
    }
    if(a.post||s.voyage.run||s.voyage.panel||s.quest.trip||['music','choose'].includes(s.quest.stage))return
    if(tab==='areas'&&a.pin!==info.pin&&(!info.pin.city||s.voyage.stage===chapter.length)&&info.done&&!travelStatus(s)){
      action(li,'Travel',()=>travel(info.pin.area),'comet')
      return
    }
    const pinned=!!info.pin&&a.pin===info.pin
    const label=pinned?'Unpin':info.pin===null?'Story':info.done?'Revisit':'Track'
    action(li,label,()=>track(pinned?null:info.pin),'pin')
    if(pinned)li.lastElementChild.classList.add('pinned')
  }
  function rewards(){
    ranks.forEach((rank,i)=>{
      const selected=j.trail===i,locked=count()<rank.at
      let hint=locked?'Earn '+(rank.at-count())+' more stars.':selected?'Equipped for sprinting and Koi rides.':'Unlocked at '+rank.at+' stars.'
      if(i===2)hint+=j.earned.has('rail')&&!locked?' Fast travel unlocked in Districts.':' Finish the Skytrain circuit for fast travel at Level 3.'
      const li=row({title:rank.trail,where:'Level '+(i+1)+' · '+rank.name,hint},'comet')
      const badge=li.firstElementChild
      badge.classList.add('swatch')
      badge.style.background='linear-gradient(145deg,'+rank.colors.map(color).join(',')+')'
      action(li,locked?rank.at+' ✦':selected?'Equipped':'Equip',()=>{
        if(!chooseTrail(j,i))return
        save();head();renderList(true)
        body.children[i].querySelector('button').focus()
      },locked?'lock':selected?'check':null,locked)
      if(selected)li.lastElementChild.classList.add('pinned')
    })
  }
  function moonPage(){
    const m=s.voyage,lit=m.marks
    const tally=list=>list.filter(o=>lit.has(o.id)).length+' / '+list.length
    if(filter==='all'){
      const info=row({title:m.stage===chapter.length?'A moon of our own':'Two tickets for midnight',
        where:'The Borrowed Sky · '+m.stage+' / '+chapter.length+' chapters',
        hint:'Wards '+tally(wardPins)+'   ·   Creatures '+tally(wildlife)+'   ·   Doors '+tally(doors)+
        '   ·   City orders and letters '+[...lit].filter(k=>/^(order|post)\//.test(k)).length+' / 24'},'moon')
      info.classList.add('moonChart')
      if(m.stage>=5)info.querySelector('.detail').append(document.createElement('br'),
        'Nyx’s clasp   ·   '+(m.stage===chapter.length?'Pendant of the second moon':m.stage>=10?'Pearls of the Nacre Court':'Gilt wings of Brasswick'))
      if(m.stage===chapter.length){
        info.querySelector('.detail').append(document.createElement('br'),
          'Return to the garden orrery to replay the ending. At Level 3, the Districts page can now take you to any discovered ward.')
        if(!a.post&&!m.run&&!m.panel&&!s.quest.trip&&s.quest.stage==='open'){
          const pinned=a.pin===landmarks[0]
          action(info,pinned?'Unpin':'Find orrery',()=>track(pinned?null:landmarks[0]),'pin')
        }
      }
    }
    const entries=chapter.map((e,i)=>{
      const done=lit.has(e.id),current=i===m.stage&&s.quest.roundTrip
      const unlock=done?'':!s.quest.roundTrip?'Complete Cato’s circuit':current||i===0?'':'Finish chapter '+i
      let hint=done?e.memory:e.hint
      if(i===3&&m.best)hint+=' Best time '+m.best.toFixed(1)+' s · Race again at the great clock.'
      if(i===7&&current)hint+=' '+prisms.filter((p,j)=>m.prisms[j]===p.target).length+' / 3 aligned.'
      if(current&&m.run)hint=m.run.name+' · '+m.run.index+' / '+m.run.path.length
      return {where:entryPlace(e),title:(i+1)+'. '+e.name,done,current,hint,unlock,pin:null}
    })
    const optional=[...wildlife,...doors].map(e=>{
      const done=lit.has(e.id)
      return {where:entryPlace(e),title:e.name,done,pin:e,unlock:lockedPort(s,e.city),
        hint:done?e.story:e.hint+(e.kind?' Stand still, then press [E] to watch.':' Press [E] to answer the riddle.')}
    })
    for(const info of [...entries,...optional]){
      if(filter==='done'&&!info.done||filter==='open'&&info.done)continue
      if(info.done)row(info,'moon')
      else pinRow(info,'moon')
    }
    if(filter!=='done')for(const [id,title,left] of atlasGroups(s)){
      const li=row({title,where:'Brasswick   /   Pearlveil',hint:left+(left===1?' light left':' lights left')},'compass')
      action(li,'View',()=>show(id,'','open',true),'compass')
    }
  }
  function companionPage(){
    const n=s.luna.memories.size
    if(filter==='all'){
      const card=row({title:n===memories.length?'A night of our own':'Borrowed hours',
        where:'Luna  ·  '+n+' / '+memories.length+' memories',
        hint:n===memories.length?'Nyx   “'+duet[0]+'”\nLuna   “'+duet[1]+'”':'Call Luna with [L] for a trail of light or a bell hint. Visit the places below and press [L] to talk.'},'moon')
      if(n===memories.length)card.classList.add('memory')
      const portrait=card.firstElementChild
      portrait.replaceChildren();portrait.classList.add('lunaIcon')
      const gifts=[
        [1,'Moonfall','Hold [Space] on the way down to glide.'],
        [3,'Ring tune','Tap [L] while aiming a long Koi Leap with [Q]. Luna lines up the ring.'],
        [7,'Aurora wings','Glide with all the colors of the northern sky.']
      ]
      for(const [at,name,desc] of gifts){
        const gift=document.createElement('div')
        gift.className='gift'+(n>=at?' ready':'');gift.dataset.ink='caps'
        writePrompt(gift,(n>=at?'✦  ':at+(at===1?' memory · ':' memories · '))+name+'  ·  '+desc)
        card.querySelector('.entry').append(gift)
      }
    }
    for(const m of conversations){
      if(m===postcards[0]&&filter==='all'){
        const full=s.luna.postcards.size===postcards.length
        row({title:full?'Luna’s pearl crown':'Postcards for Luna',where:s.luna.postcards.size+' / '+postcards.length+' postcards',
          hint:full?'A pearl for every stop, strung together by Mira.':'Press [L] at each of the six ward markers to make Luna a pearl crown.'},'moon')
      }
      const done=heard(s.luna,m)
      if(filter==='open'&&done||filter==='done'&&!done)continue
      const info={title:m.name,where:(m.city?m.city.name+' · ':'')+placeName(m.region),pin:m,done,unlock:lockedPort(s,m.city),
        hint:done?m.lines.map((line,i)=>(i===1?'Nyx':'Luna')+'   “'+line+'”').join('\n'):m.hint}
      if(!done){pinRow(info,'moon');continue}
      const li=row(info,'moon')
      li.classList.add('memory')
      if(m.city){
        const card=li.firstElementChild
        card.className='postcard'
        card.innerHTML=printCard(postcards.indexOf(m))
      }
    }
  }
  let citiesOnly=false
  // The pressed button goes away with the old list. Its row takes the focus
  // over when it is still there, or else the new list itself.
  function keepPlace(rebuild){
    const held=document.activeElement,entry=held&&held!==body&&body.contains(held)?held.closest('li'):null
    if(!entry&&held!==el('allShores')){rebuild();return}
    const name=entry?.querySelector('h4,h3')?.textContent
    rebuild()
    const again=name&&[...body.children].find(li=>li.querySelector('h4,h3')?.textContent===name)?.querySelector('button:not(:disabled)')
    if(entry||held.hidden)(again||body).focus({preventScroll:true})
  }
  const renderList=preserve=>keepPlace(()=>list(preserve))
  function list(preserve=false){
    const scroll=body.scrollTop
    body.replaceChildren()
    body.classList.toggle('people',tab==='people')
    const shops=tab==='orders'||tab==='post'
    el('byDistrict').hidden=!shops
    el('byDistrict').value=region
    el('stateFilter').hidden=tab==='log'||tab==='trails'
    el('allShores').hidden=!citiesOnly
    for(const b of el('stateFilter').children)b.setAttribute('aria-pressed',String(b.dataset.mode===filter))
    el('chapterTitle').textContent=tabs.find(x=>x[0]===tab)[1]
    const captions={
      story:'Complete each goal once to light a star in the northern sky.',
      voyage:!s.quest.roundTrip?'Finish Cato’s circuit in Vesper to open the east line.':
        s.voyage.stage<5?'Restore the great clock in Brasswick to open the north line.':'Explore all three shores to light Luna’s crescent.',
      luna:'Track a place to share a memory. Read past conversations under Done.',
      people:'Everybody we’ve met, and one or two we haven’t. The pages fill in as the night goes on.',
      areas:travelStatus(s)||(s.voyage.stage<chapter.length?'Travel within Vesper. Finish the story to travel between shores.':'Travel to any discovered district.'),
      orders:'Earn a star in Vesper or a light in the cities. Unfinished orders keep their place.',
      post:'Follow five chimes to the postbox. Open delivered letters under Done.',
      trails:'Stars unlock new colors for your sprint and Koi trails. Choose one to keep it.',
      log:'Moon atlas and Vesper discoveries, most recent first in each list.'
    }
    writePrompt(el('chapterHint'),a.post&&!s.room&&tab!=='trails'&&tab!=='log'?'Deliver your letter or press [X] outside to change the marker.':captions[tab])
    if(tab==='trails')rewards()
    else if(tab==='voyage')moonPage()
    else if(tab==='luna')companionPage()
    else if(tab==='people')peoplePage(body,s,filter)
    else if(tab==='log'){
      let light=s.voyage.marks.size
      for(const key of [...s.voyage.marks].reverse()){
        const entry=entryById.get(key)
        row({title:entry.name,where:'Moon atlas · Light '+light--,hint:entryPlace(entry)},'moon')
      }
      let n=count()
      for(const [key,region] of [...j.earned].reverse()){
        const event=describeStar(key,region)
        row({title:event.title,where:'Star '+n--,hint:event.place},'star')
      }
    }else{
      if(tab==='story'&&filter==='all'){
        const {stars,lights,shared,complete}=journeyTotals(s)
        const li=row({title:complete?'Every window is lit':'The night so far',where:complete?'Complete · Nyx & Luna':'Nyx & Luna',
          hint:complete?'All the stars, all the lights and every story.':'Stars belong to Vesper, lights to the moon atlas and stories to Luna.'},'moon')
        li.classList.add('moonChart')
        meters(li,[['Stars',stars,totalStars],['Lights',lights,entryById.size],['Luna’s stories',shared,conversations.length]])
        if(complete)li.querySelector('.detail').append(document.createElement('br'),'Luna   “I think I can see our whole journey from here.”')
      }
      if(tab==='story'&&s.quest.roundTrip&&filter==='all'){
        const entry=chapter[s.voyage.stage]
        const li=row({title:entry?.name||'The Borrowed Sky',where:'Moon atlas · '+s.voyage.stage+' / '+chapter.length,hint:entry?.hint||'The story is complete. Keep exploring all three shores.'},'moon')
        li.classList.add('moonChart')
        action(li,'Open',()=>show('voyage'),'book')
      }
      const records=tab==='story'?storyRows(s):shops?shopRows(s,tab==='post',allAddresses):[...districtPins,...wardPins].map(pin=>{
        const rooms=allAddresses.filter(r=>sourceOf(s,r)===pin.area)
        const mail=allAddresses.filter(r=>sourceOf(s,r,true)===pin.area)
        const done=pin.city?s.voyage.marks.has(pin.id):j.earned.has(pin.id),summary=[]
        if(rooms.length)summary.push(rooms.filter(r=>a.done.has(r.id)).length+' / '+rooms.length+' orders')
        if(mail.length)summary.push(mail.filter(r=>a.best.has(r.id)).length+' / '+mail.length+' letters')
        const sites=[...wildlife,...doors].filter(site=>districtAt(site.p.x,site.p.z)===pin.area)
        if(sites.length)summary.push(sites.filter(site=>s.voyage.marks.has(site.id)).length+' / '+sites.length+' secrets')
        summary.push((heard(s.luna,conversations[pin.area])?'✦ ':'✧ ')+(pin.city?'Postcard':'Memory'))
        return {title:pin.name,where:(pin.city?.name||'Vesper')+' · '+(done?'Discovered':'Unexplored'),done,pin,rooms,mail,unlock:lockedPort(s,pin.city),
          hint:summary.join(' · ')}
      })
      for(const info of records){
        if(citiesOnly&&!info.pin?.city)continue
        if(filter==='done'&&!info.done||filter==='open'&&info.done||shops&&region!==''&&info.region!==Number(region))continue
        pinRow(info,tabs.find(x=>x[0]===tab)[2])
        if(tab==='areas'&&(info.rooms.length||info.mail.length)){
          const orders=info.rooms.length>0
          action(body.lastElementChild,orders?'Orders':'Post',()=>show(orders?'orders':'post',String(info.pin.area)))
        }
      }
    }
    if(!body.childElementCount){
      const empty=document.createElement('li')
      empty.className='empty'
      empty.textContent=filter==='done'?'No completed entries here yet.':filter==='open'?'No unfinished entries in this selection.':'No shops in this district.'
      body.append(empty)
    }
    body.scrollTop=preserve?scroll:0
  }
  el('allShores').onclick=()=>show(tab,'',filter)
  function show(id,area='',mode='all',onlyCities=false){
    if(!el('foxSky').style.backgroundImage)el('foxSky').style.backgroundImage='linear-gradient(0deg,#171331 0%,#19133844 70%),url("'+panorama+'")'
    if(!id){
      if(!el('chapterArt').style.length)el('chapterArt').style.cssText=crop(...chapterCrops[tab],.15)
      head();renderList(true);return
    }
    const turning=tab!==id||!el('chapterArt').style.length
    tab=id;filter=mode;region=area;citiesOnly=onlyCities
    for(const option of el('byDistrict').options){
      option.hidden=onlyCities&&option.value!==''&&!allDistricts[option.value].city
    }
    el('byDistrict').options[0].textContent=onlyCities?'Both cities':'All districts'
    head();renderList()
    if(turning){
      el('chapterArt').style.cssText=crop(...chapterCrops[tab],.15)
      turnLeaf()
    }
  }
  const pending=[],lights=[],tellSaving=saveNotice(j,el('openBook'),warn)
  s.voyage.onMark=entry=>lights.push(entry)
  j.onAward=(key,where,i,levelUp)=>{
    hud()
    pending.push({key,where,i,levelUp})
  }
  function present(lunar){
    const card=el('award')
    card.classList.toggle('moonlit',lunar)
    card.hidden=false
    if(lessMotion()){card.animate([{opacity:0},{opacity:1}],{duration:460,easing:'ease-out'});return}
    card.animate([{opacity:0,transform:'translateX(28px) scale(.97)'},{opacity:1,transform:'none'}],{duration:460,easing:'cubic-bezier(.22,.8,.26,1)'})
    el('awardStar').animate([{transform:'rotate(-140deg) scale(.2)'},{transform:'none'}],{duration:760,easing:'cubic-bezier(.22,.8,.26,1)'})
  }
  // The card folds away while its star goes home to the book.
  function dismiss(){
    const card=el('award')
    flyHome(el,el('awardStar'),fill)
    card.animate([{opacity:1},lessMotion()?{opacity:0}:{opacity:0,transform:'translateX(18px)'}],{duration:260,easing:'ease-in',fill:'forwards'}).onfinish=e=>{
      e.target.cancel()
      if(noticeTime<=0)card.hidden=true
    }
  }
  // Reaching the pier can award a discovery, Koi Leap and a level in
  // the same frame. Show one legible announcement and play one chime.
  function announce(){
    const {i}=pending.at(-1)
    const levelUp=pending.some(star=>star.levelUp)
    const stars=pending.map(({key,where})=>describeStar(key,where))
    const title=stars.map(star=>star.title).join('  ·  ')
    const travelUnlocked=(pending.some(star=>star.key==='rail')||levelUp&&i===2)&&i>=2&&j.earned.has('rail')
    el('awardLabel').textContent=levelUp?'Level '+(i+1)+' · '+ranks[i].name:(pending.length>1?pending.length+' stars':'Star earned')+' · '+starCount(count())
    el('awardTitle').textContent=levelUp?ranks[i].trail+' trail unlocked':title
    writePrompt(el('awardWhere'),travelUnlocked?'Fast travel unlocked · [J] → Districts':levelUp?title:stars.at(-1).place)
    noticeTime=levelUp?5:3.7
    present(false)
    pending.length=0
    celebrate(levelUp)
  }
  hud();fill()
  return {show,step(dt,busy){
    if(busy){
      if(noticeTime>0)el('award').hidden=true
      return
    }
    if(noticeTime>0&&el('award').hidden)el('award').hidden=false
    tellSaving()
    if(pending.length)announce()
    else if(lights.length&&noticeTime<=0){
      const next=lights.at(-1),n=s.voyage.marks.size
      el('awardLabel').textContent='Moon atlas   ·   '+n+' / '+entryById.size
      el('awardTitle').textContent=n===entryById.size?'The Borrowed Moon shines':next.name
      writePrompt(el('awardWhere'),n===entryById.size?'All lights found · Look north in the journal':
        (lights.length>1?lights.length+' lights   ·   ':'')+entryPlace(next))
      noticeTime=3.67;lights.length=0;present(true)
      celebrate(false)
    }
    if(noticeTime>0&&(noticeTime-=dt)<=0)dismiss()
  }}
}
