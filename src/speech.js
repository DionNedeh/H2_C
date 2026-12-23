import {degree} from './score.js'

// Nobody in this world speaks aloud. Each line becomes a little tune: one note
// per syllable on the five notes every chord of the score allows, shaped by
// its punctuation. The same words always sing the same melody.
const five=[7,9,11,2,4],low=Array.from({length:10},(_,o)=>five.map(n=>n+12*o)).flat().sort((a,b)=>a-b)
const near=n=>low.reduce((best,m)=>Math.abs(m-n)<Math.abs(best-n)?m:best)
const stepFrom=(n,k)=>low[Math.max(0,Math.min(low.length-1,low.indexOf(near(n))+Math.round(k)))]
// Where each voice sits, how fast it runs and how far it leaps.
const manner={
  luna:{home:79,pace:.104,reach:1.12,length:12,level:.05,gap:.045},
  nyx:{home:55,pace:.235,reach:.62,length:4,level:.062,gap:.09},
  owl:{home:54,pace:.172,reach:.7,length:8,level:.056,gap:.09,slide:-1},
  rabbit:{home:72,pace:.09,reach:1.1,length:11,level:.04,gap:.05},
  cat:{home:64,pace:.142,reach:.9,length:9,level:.042,gap:.07,slide:2},
  moth:{home:74,pace:.15,reach:.75,length:8,level:.05,gap:.09},
  otter:{home:67,pace:.108,reach:1,length:10,level:.042,gap:.05,slide:1},
  mouse:{home:81,pace:.078,reach:1.05,length:12,level:.034,gap:.04}
}
const tender=/\b(night|sleep|moon|home|goodbye|remember|quiet|dark|lonely|miss|seat|wish|borrow|tomorrow|star)/i
export function moodOf(text){
  if(/!/.test(text))return 'bright'
  if(/\?\s*$/.test(text))return 'curious'
  if(/…/.test(text)||tender.test(text))return 'tender'
  return 'plain'
}
const vowelOf=group=>{
  const c=group[0].toLowerCase()
  return c==='y'?'i':/^(oo|ou|ew|ue)/i.test(group)?'u':/^(ea|ee|ie)/i.test(group)?'i':c
}
export function sing(text,who='rabbit',name=''){
  const {home,pace,reach,length,level,gap,slide=0}=manner[who]||manner.rabbit
  const mood=moodOf(text),notes=[]
  // Everyone of a kind has a pitch of their own, drawn from the name.
  let own=0
  for(const c of name)own=(own*31+c.charCodeAt(0))%997
  const base=stepFrom(home,name&&who!=='luna'&&who!=='nyx'?own%4-1:0)
  const speed=pace*(mood==='bright'?.9:mood==='tender'?1.24:1)
  const lift=mood==='bright'?1:mood==='tender'?-1:0
  const phrases=text.split(/(?<=[.!?…,;:—])\s*/).filter(p=>/[a-z]/i.test(p))
  let at=0,count=0
  for(const phrase of phrases){
    if(count>=length)break
    const words=phrase.match(/[a-z’']+/gi)||[],syllables=[]
    for(const word of words)for(const [i,group] of (word.match(/[aeiouy]+/gi)||['e']).entries())
      if(i<3)syllables.push({vowel:vowelOf(group),first:i===0,long:word.length>5})
    // A long speech only gives away its opening and the tail of its first thought.
    const said=syllables.slice(0,Math.max(1,length-count)),last=said.length-1
    said.forEach(({vowel,first,long},i)=>{
      const u=last?i/last:1,end=i===last
      let k=lift+reach*(1.7*Math.sin(Math.PI*Math.min(1,u*1.25))-1.5*u)+(first&&long?reach:0)+(i%2?-.5:.3)
      if(end)k=/\?/.test(phrase)?2.6*reach:/!/.test(phrase)?2*reach:/[…,;:—]/.test(phrase)?.6:-1.4*reach
      const n=stepFrom(base,k),hold=speed*(end?1.9:first?1.1:.88)
      notes.push({at,n,vowel,hold,level:level*(end?1.06:first?1:.78)*(.92+.16*((i*7+count)%5)/4),
        bend:end&&/\?/.test(phrase)?degree(n,1):slide&&(end||i%3===0)?n+slide*.7:n})
      at+=speed*(end?1.9:first?1.08:.94)
      count++
    })
    at+=/[.!?…]/.test(phrase)?gap*2.6:gap
  }
  return {notes,mood,length:at}
}

// Speak one line at a time. A new line interrupts the last, as it does on screen.
export function chatter(note){
  const queue=[]
  let started=0,until=0,who='luna'
  return {
    say(text,voice,now,name=''){
      if(typeof text!=='string'||!text.trim())return
      const line=sing(text,voice,name)
      queue.length=0
      for(const n of line.notes)queue.push(n)
      who=manner[voice]?voice:'rabbit'
      started=now+.05;until=started+line.length
    },
    step(now){
      while(queue.length&&started+queue[0].at<now+.12){
        const {at,n,vowel,hold,level,bend}=queue.shift(),when=started+at
        if(when<now-.03)continue
        note(who+':'+(who==='nyx'?'m':vowel),n,Math.max(now,when),hold*.8,level,who==='nyx'?-.1:who==='luna'?.12:0,3,bend)
      }
    },
    hush(){queue.length=0;until=0},
    speaking:now=>now<until
  }
}
