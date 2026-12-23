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
// Nobody misses an evening that ended on the first path. A story of Luna's,
// an order or a road of light is an evening all the same, and so is anything
// that this version does not know.
const blank={version:x=>x===1,earned:x=>x.length<2,stage:x=>x==='intro',voyage:x=>Object.values(x).every(y=>!y||Array.isArray(y)&&!y.some(Boolean)),
  memories:x=>!x.length,orders:x=>!x.length,best:x=>!x.length,links:x=>!x.length,rings:x=>!x,finale:x=>!x,post:x=>!x,nursery:x=>!x,
  travel:x=>!x}
const plain=new Set(['checkpoint','trail','auto','pin','inn','berth','docked','school','road'])
function barely(raw){
  try{
    const night=JSON.parse(raw)
    return Array.isArray(night.earned)&&Object.entries(night).every(([k,x])=>plain.has(k)||blank[k]?.(x))
  }catch{return false}
}

function put(file,key,raw){
  file.setItem(key,raw)
  if(file.getItem(key)!==raw)throw Error('The copy did not arrive')
}
function drop(file,key){
  file.removeItem(key)
  if(file.getItem(key)!==null)throw Error('The old copy is still there')
}
// While two nights change places, the open one also lies here. The page can
// be closed between any two of these steps, so each of them leaves both
// nights somewhere, and the next start of the game finishes the exchange.
export const asideKey='nyx.borrowedSky.vesper.aside'
export function settle(file){
  const aside=file.getItem(asideKey)
  if(aside===null)return
  if(aside!==file.getItem(saveKey)&&aside!==file.getItem(keepKey))put(file,keepKey,aside)
  file.removeItem(asideKey)
}
function exchange(file,current,next){
  const before=file.getItem(keepKey)
  const lay=(key,raw)=>raw===null?drop(file,key):put(file,key,raw)
  try{
    put(file,asideKey,current)
    lay(saveKey,next)
    put(file,keepKey,current)
  }catch(error){
    // Put everything back. If even that is refused, the copy stays aside.
    try{
      if(file.getItem(saveKey)!==current)put(file,saveKey,current)
      if(file.getItem(keepKey)!==before)lay(keepKey,before)
      file.removeItem(asideKey)
    }catch{}
    throw error
  }
  try{file.removeItem(asideKey)}catch{}
}
// `kept` is false if there was nothing worth keeping and an earlier copy
// stayed where it was.
export function startOver(file){
  settle(file)
  const current=file.getItem(saveKey)
  if(current===null)return {kept:false}
  const kept=file.getItem(keepKey)===null||!barely(current)
  if(kept)exchange(file,current,null)
  else drop(file,saveKey)
  return {kept}
}
export function bringBack(file){
  settle(file)
  const current=file.getItem(saveKey),earlier=file.getItem(keepKey)
  if(earlier===null)return false
  if(current!==null&&!barely(current))exchange(file,current,earlier)
  else{
    put(file,saveKey,earlier)
    // The night is open again. A second copy of it does no harm.
    try{file.removeItem(keepKey)}catch{}
  }
  return true
}

const build=(tag,props,...children)=>{
  const node=Object.assign(document.createElement(tag),props)
  node.append(...children)
  return node
}
const unkept='The latest part of tonight could not be saved and would be lost.'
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
  let warned=false
  function refresh(){
    ask.hidden=true;start.hidden=false;reply.textContent='';warned=false
    const {kept}=read()
    back.hidden=kept===null
    if(kept!==null)back.textContent='Return to the earlier journey  ·  '+describeNight(kept)
  }
  start.onclick=()=>{
    const stored=flush()
    const {file,kept}=read(),current=file?.getItem(saveKey)??null
    const replaced=kept!==null&&!barely(current)
    text.textContent='The night starts again at the garden pond. '+(
      current===null?'This browser has not kept a journal, so there is nothing to put away.':
      kept!==null&&!replaced?'Your backup from before ('+describeNight(kept)+') stays in this browser, and you can return to it from here.':
      'Your journal ('+describeNight(current)+') stays in this browser as a backup, and you can return to it from here.'+
      (replaced?' It takes the place of the backup from before ('+describeNight(kept)+').':''))+(stored?'':' '+unkept)
    ask.hidden=false;start.hidden=true;reply.textContent=''
    stay.focus()
  }
  stay.onclick=()=>{refresh();start.focus()}
  function change(act){
    const {file}=read()
    let safe=false
    try{
      if(file){
        const open=file.getItem(saveKey)
        act(file)
        safe=open!==null&&file.getItem(keepKey)===open
      }
    }catch{
      refresh()
      reply.textContent='The browser had no room for a backup, so nothing was changed.'
      start.focus()
      return
    }
    reply.textContent=(safe?'Your journal is put away safely. ':'')+'Opening the garden gate…'
    reload()
  }
  yes.onclick=()=>change(startOver)
  // Going back asks no question, as the open night waits in its place. If
  // the browser does not hold that one, say so and wait for a second press.
  back.onclick=()=>{
    if(!flush()&&!warned){warned=true;reply.textContent=unkept+' Press again to return anyway.';return}
    change(bringBack)
  }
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
