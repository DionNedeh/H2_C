import {promptText,usingPad,inkWith,writePrompt} from './prompts.js'
import {cameo,hostCameo} from './emblems.js'
import {allAddresses} from './places.js'
import {people,strollers} from './whos-who.js'
import {lessMotion} from './comfort.js'

// How the page sets a line of text: keys become caps, a spoken line gets the
// name and face of whoever is talking, and words arrive one after another.
// Nothing waits for the last word. The whole line is on the page from the
// first frame, so a screen reader and an impatient paw both have it at once.
const run=/\[[A-Za-z]+\](?:(?: \/ |, | and )\[[A-Za-z]+\])*/g
const single=/\[[A-Za-z]+\]/g
export function parsePrompt(text){
  return text.split(/\s{4,}|\s{3,}·\s{3,}/).filter(Boolean).map(group=>{
    const parts=[]
    let at=0
    for(const m of group.matchAll(run)){
      const before=group.slice(at,m.index)
      if(before.trim())parts.push({text:before})
      parts.push({keys:m[0].match(single),run:m[0]})
      at=m.index+m[0].length
      // The dot between a key and its meaning was standing in for a cap.
      const dot=/^\s*·\s+/.exec(group.slice(at))
      if(dot)at+=dot[0].length
    }
    const rest=group.slice(at)
    if(rest.trim())parts.push({text:rest})
    // One space after a cap, however many the plain string used.
    parts.forEach((part,i)=>{if(i&&part.text&&!/^[,.;:]/.test(part.text))part.text=' '+part.text.trimStart()})
    return parts
  })
}
const make=(tag,name='',text='')=>{
  const node=document.createElement(tag)
  if(name)node.className=name
  if(text)node.textContent=text
  return node
}
function caps(part){
  // A pad has one cap for a whole direction pad, not three.
  if(usingPad()||part.keys.length===1)return [make('kbd','',promptText(part.run))]
  const between=part.run.split(single).slice(1,-1)
  return part.keys.flatMap((key,i)=>[make('kbd','',promptText(key)),...(i<between.length?[/\//.test(between[i])?' ':between[i]]:[])])
}
export function paintCaps(node,text){
  node.replaceChildren(...parsePrompt(text).flatMap((group,i)=>{
    const ask=make('span','ask')
    ask.append(...group.flatMap(part=>part.keys?caps(part):[part.text]))
    return i?[' ',ask]:[ask]
  }))
}
// About half a second for any length, so a long line never lags behind play.
export const wordPace=count=>Math.min(34,Math.round(520/Math.max(1,count)))
export function reveal(node,text){
  const words=[]
  for(const part of parsePrompt(text.replace(/\s{3,}/g,'  ')).flat()){
    if(part.keys)words.push(...caps(part))
    else for(const word of part.text.split(/(\n|\s+)/))if(word)words.push(/^\s+$/.test(word)?word:make('span','word',word))
  }
  let n=0
  for(const word of words)if(word.style)word.style.setProperty('--i',n++)
  node.style?.setProperty('--pace',wordPace(n)+'ms')
  node.replaceChildren(...words)
}

// One face per name, wherever that name speaks.
const faces=new Map()
for(const p of people)faces.set(p.name,p)
for(const p of strollers)faces.set(p.name,p)
for(const r of allAddresses)if(!faces.has(r.host))faces.set(r.host,hostCameo(r))
export const speaker=name=>faces.get(name)
export const spoken=text=>{
  const m=/^([^·[]{2,24}?)  ·  (.+)$/s.exec(text)
  return m&&faces.has(m[1])?{name:m[1],line:m[2]}:null
}
export function portrait(name){
  const face=faces.get(name)
  return face?cameo(face):''
}
function notice(node,text){
  const said=spoken(text)
  node.classList.toggle('spoken',!!said)
  if(!said){
    const line=make('div','line')
    reveal(line,text)
    node.replaceChildren(...text?[line]:[])
    return
  }
  const face=make('div','face'),body=make('div','said'),line=make('div','line')
  face.innerHTML=portrait(said.name)
  body.append(make('small','plate',said.name),line)
  reveal(line,said.line)
  node.replaceChildren(face,body)
}
// Rows of keys, cards and pearls. A token that only changes state keeps its
// node, so it can ease from one state to the next instead of blinking.
export function setTokens(host,list){
  while(host.children.length>list.length)host.lastElementChild.remove()
  list.forEach(({text='',state='',art=''},i)=>{
    let node=host.children[i]
    const key=text+'|'+art
    if(!node||node.dataset.key!==key){
      const next=make('span')
      next.dataset.key=key
      if(art)next.innerHTML=art
      const words=make('span','words')
      words.dataset.ink='caps'
      if(text){writePrompt(words,text);next.append(words)}
      if(node)node.replaceWith(next);else host.append(next)
      node=next
    }
    if(node.className!==state)node.className=state
  })
}
// A wrong answer shrugs once. It never flashes and never hides the text.
// Where nothing may move, the panel dims a little and comes back.
export function shrug(node){
  if(lessMotion()){node.animate([{opacity:1},{opacity:.72,offset:.3},{opacity:1}],{duration:700,easing:'ease-in-out'});return}
  node.animate([0,-5,4,-3,2,0].map(x=>({translate:x+'px 0'})),{duration:380,easing:'ease-out'})
}
const styles={caps:paintCaps,words:reveal,notice}
export function installInk(){
  inkWith((node,text)=>styles[node.dataset.ink](node,text))
}
