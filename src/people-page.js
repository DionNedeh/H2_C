import {writePrompt} from './prompts.js'
import {allAddresses,inn} from './places.js'
import {cameo,hostCameo} from './emblems.js'
import {isle} from './puzzle-art.js'
import {people,strollers,strollersKnown,lore,pageNotes,roleOf,counterKnown} from './whos-who.js'

// A crop of the title painting, 1672 by 941. The build puts the picture on
// every .lunaIcon, so a page only has to say which part of it to look at.
export function crop(x,y,w,aspect){
  const h=w*aspect
  return `--zoom:${(167200/w).toFixed(1)}%;--x:${(x/(1672-w)*100).toFixed(2)}%;--y:${(y/(941-h)*100).toFixed(2)}%`
}
export const chapterCrops={story:[262,262,1250],voyage:[700,18,972],luna:[560,318,760],people:[1180,626,470],areas:[790,545,882],
  orders:[1290,560,382],post:[500,742,620],trails:[90,628,760],log:[1000,402,520]}
const leadCrops={nyx:[452,262,296],luna:[712,286,182]}
const pictures={lake:[60,560,620],light:[1540,362,150]}

const node=(tag,name='',text='')=>{
  const n=document.createElement(tag)
  if(name)n.className=name
  if(text)n.textContent=text
  return n
}
const painted=(name,box,aspect)=>{
  const n=node('div','lunaIcon '+name)
  n.style.cssText=crop(...box,aspect)
  n.setAttribute('aria-hidden','true')
  return n
}
function drawn(name,markup){
  const n=node('div',name)
  n.innerHTML=markup;return n
}
function heading(body,title,line){
  const li=node('li','band')
  li.append(node('h5','',title))
  if(line)li.append(node('p','',line))
  body.append(li)
}
function person(body,s,p){
  const known=p.known(s)
  const li=node('li',(p.lead?'lead page':'page')+(known?' lit':' later'))
  li.append(p.lead?painted('plateArt',leadCrops[p.id],1.22):drawn('cameoFrame',cameo(p,{known})))
  const entry=node('div','entry')
  entry.append(node('h4','',known?p.name:'Somebody you haven’t met'))
  if(!known){
    const hint=node('div','detail')
    hint.dataset.ink='caps';writePrompt(hint,p.hint)
    entry.append(hint)
  }else{
    entry.append(node('div','role',roleOf(s,p)),node('div','where',p.at))
    if(p.quote)entry.append(node('p','quote','“'+p.quote+'”'))
    for(const line of p.about)entry.append(node('p','',line))
    const notes=pageNotes(s,p)
    if(notes.length){
      const list=node('ul')
      list.append(...notes.map(line=>node('li','',line)))
      entry.append(list)
    }
    if(p.by)entry.append(node('p','signed','— '+p.by))
  }
  li.append(entry);body.append(li)
}
function place(body,s,l){
  const known=l.known(s)
  const li=node('li','page place'+(known?' lit':' later'))
  li.append(pictures[l.art]?painted('stamp',pictures[l.art],1):
    l.art==='inn'?drawn('cameoFrame',cameo({kind:'owl',trade:'inn'},{known})):drawn('cameoFrame'+(known?'':' unknown'),isle(l.art)))
  const entry=node('div','entry')
  entry.append(node('h4','',known?l.name:'A shore not yet seen'))
  if(known)for(const line of [l.text,...pageNotes(s,l)])entry.append(node('p','',line))
  else entry.append(node('div','detail',l.hint))
  li.append(entry);body.append(li)
}
export function peoplePage(body,s,filter){
  const wanted=known=>filter==='all'||known===(filter==='done')
  const met=people.filter(p=>wanted(p.known(s)))
  for(const p of met.filter(p=>p.lead))person(body,s,p)
  const others=met.filter(p=>!p.lead)
  if(others.length){
    heading(body,'People along the way')
    // Faces first. The pages still blank wait at the end of the chapter.
    for(const p of [...others.filter(p=>p.known(s)),...others.filter(p=>!p.known(s))])person(body,s,p)
  }
  if(filter!=='open'&&strollersKnown(s)){
    heading(body,'Out for the evening','Six regulars who are always walking somewhere in Vesper.')
    const li=node('li','gallery wide')
    for(const p of strollers){
      const k=drawn('keeper',cameo(p))
      k.append(node('b','',p.name));li.append(k)
    }
    body.append(li)
  }
  const shops=allAddresses.filter(r=>r!==inn),open=shops.filter(r=>counterKnown(s,r))
  if(filter!=='open'){
    heading(body,'Behind the counters',open.length+' of '+shops.length+' keepers have taken your name down. Accept an order to add theirs.')
    if(open.length){
      const li=node('li','gallery wide')
      for(const r of open){
        const k=drawn('keeper',cameo(hostCameo(r)))
        k.append(node('b','',r.host),node('span','',r.name));li.append(k)
      }
      body.append(li)
    }
  }
  const places=lore.filter(l=>wanted(l.known(s)))
  if(places.length){
    heading(body,'The world we know')
    for(const l of places)place(body,s,l)
  }
}
