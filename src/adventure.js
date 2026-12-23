import {saveKey} from './save.js'

// Starting over never throws a journey away. The old one moves under a key
// of its own, is read back, and only then does the game forget it. The two
// can trade places again at any time.
export const keepKey='nyx.borrowedSky.vesper.kept'

// A few numbers from a save, even one that this version cannot open.
export function savedNight(raw){
  try{
    const d=JSON.parse(raw)
    if(!Array.isArray(d.earned))return null
    return {stars:d.earned.length,lights:Array.isArray(d.voyage?.marks)?d.voyage.marks.length:0,stage:d.stage}
  }catch{return null}
}
const plural=(n,word)=>n+' '+word+(n===1?'':'s')
export function describeNight(raw){
  const night=savedNight(raw)
  if(!night)return 'a journal this version cannot read'
  return plural(night.stars,'star')+(night.lights?' and '+plural(night.lights,'light'):'')
}
// Nobody misses an evening that ended on the first path.
const barely=night=>!!night&&night.stars<=1&&!night.lights&&night.stage==='intro'

function move(file,key,raw){
  file.setItem(key,raw)
  if(file.getItem(key)!==raw)throw Error('The copy did not arrive')
}
// Returns what happened, so the page can say so. `kept` is false if there was
// nothing worth keeping and an earlier copy stayed where it was.
export function startOver(file){
  const current=file.getItem(saveKey),before=file.getItem(keepKey)
  if(current===null)return {kept:false}
  const kept=before===null||!barely(savedNight(current))
  if(kept)move(file,keepKey,current)
  file.removeItem(saveKey)
  return {kept}
}
export function bringBack(file){
  const current=file.getItem(saveKey),earlier=file.getItem(keepKey)
  if(earlier===null)return false
  move(file,saveKey,earlier)
  if(current===null||barely(savedNight(current)))file.removeItem(keepKey)
  else try{move(file,keepKey,current)}catch(error){
    // Keep the older journey where it was rather than lose either.
    move(file,saveKey,current);throw error
  }
  return true
}

const build=(tag,props,...children)=>{
  const node=Object.assign(document.createElement(tag),props)
  node.append(...children)
  return node
}
// Two steps: ask, explain, and only then begin. The reload starts from a
// clean page, and the running game cannot write its old journal back,
// because save.js stops once another hand has changed the stored one.
export function adventureUI(el,{storage,flush,reload}){
  const start=build('button',{id:'newAdventure',type:'button',textContent:'Start a new adventure'})
  const text=build('p',{id:'newAdventureText'})
  const stay=build('button',{id:'keepAdventure',type:'button',textContent:'Keep playing'})
  const yes=build('button',{id:'beginAdventure',type:'button',textContent:'Yes, begin again'})
  const back=build('button',{id:'earlierAdventure',type:'button',hidden:true})
  const reply=build('p',{id:'adventureReply'})
  const ask=build('div',{id:'askAdventure',hidden:true},text,stay,yes)
  reply.setAttribute('role','status')
  const box=build('div',{id:'adventure'},build('small',{textContent:'Your journey'}),start,ask,back,reply)
  el('settingsPage').append(box)
  const read=()=>{try{const file=storage();return {file,kept:file.getItem(keepKey)}}catch{return {file:null,kept:null}}}
  function refresh(){
    ask.hidden=true;start.hidden=false;reply.textContent=''
    const {kept}=read()
    back.hidden=kept===null
    if(kept!==null)back.textContent='Return to the earlier journey  ·  '+describeNight(kept)
  }
  start.onclick=()=>{
    flush()
    const {file,kept}=read(),current=file?.getItem(saveKey)??null
    const replaced=kept!==null&&!barely(savedNight(current))
    text.textContent='The night starts again at the garden pond. '+(
      current===null?'This browser has not kept a journal, so there is nothing to put away.':
      'Your journal ('+describeNight(current)+') stays in this browser as a backup, and you can return to it from here.'+
      (replaced?' It takes the place of the backup from before ('+describeNight(kept)+').':''))
    ask.hidden=false;start.hidden=true;reply.textContent=''
    stay.focus()
  }
  stay.onclick=()=>{refresh();start.focus()}
  function change(act){
    const {file}=read()
    try{if(file)act(file)}
    catch{
      refresh()
      reply.textContent='The browser had no room for a backup, so nothing was changed.'
      start.focus()
      return
    }
    reply.textContent='Your journal is put away safely. Opening the garden gate…'
    reload()
  }
  yes.onclick=()=>change(startOver)
  back.onclick=()=>{flush();change(bringBack)}
  refresh()
  // Escape answers an open question with no. True when there was one.
  function answer(){
    if(ask.hidden)return false
    const seen=!el('settingsPage').hidden&&!el('overlay').hidden
    refresh()
    if(seen)start.focus()
    return seen
  }
  return {refresh,back:answer}
}
