import {writePrompt} from './prompts.js'
import {lunaAction,memories,postcards} from './luna.js'
import {v} from './motion.js'

// Her face follows what she is doing, never a random timer. One look at the
// corner says whether she is talking, delighted, surprised or fast asleep.
export function moodOf(l,speaking){
  if(l.cheer>0||l.gliding)return 'cheer'
  if(speaking&&l.speaker==='Luna')return /^(Oh\b|Shh|What|I can hear)/.test(l.line)?'wow':'talk'
  if(l.nap)return 'nap'
  return l.echo>=0?'wow':'smile'
}

export function lunaUI(el,s,fx,sound,message){
  const l=s.luna,card=el('companion')
  function signal(kind,data){
    switch(kind){
      case 'lunaVoice':{
        const f=data==='Luna'?784:392
        sound(f,.13,0,.018);sound(f*1.25,.21,.07,.016)
        break
      }
      case 'lunaEcho':sound([392,493.88,587.33][data],1);break
      case 'mooncall':sound(1046,.68,.17,.022);sound(1568,.86,.31,.015);break
      case 'memory':{
        const count=l.memories.size
        const unlock=count===1?'Moonfall · Hold [Space] while falling to glide':
          count===3?'Ring tune · Tap [L] while aiming [Q] at a ring':
          count===memories.length?'All seven memories · Aurora wings unlocked':data.name
        const n=l.postcards.size
        const stamp=n===postcards.length?'All six postcards · Luna’s pearl crown':data.name+' · Postcard '+n+' / '+postcards.length
        message(data.city?stamp:unlock,5.4)
        fx.burst(s.p.clone().add(v(0,1.35,0)),55,0xffdd81,3.6)
        ;[659,784,988,1318].forEach((f,i)=>sound(f,.72,.18+i*.115,.028))
        break
      }
    }
  }
  let last=null,mood=''
  function update(hidden,notice){
    const action=lunaAction(s)
    const speaking=l.voice>0&&!s.visits.dialog&&!s.visits.speaking
    const line=speaking?l.line:'',name=speaking?l.speaker:''
    const next=moodOf(l,speaking)
    if(next!==mood){
      mood=next
      el('lunaFace').querySelector?.('.moonface')?.setAttribute('data-mood',mood)
    }
    // Rewards arrive with the third line, and a boarding notice can
    // outlast a whole reply. CSS moves the notice below active dialogue.
    const key=hidden||notice&&!speaking?'':name+line+action
    if(last===key)return
    last=key
    card.hidden=!key
    card.classList.toggle('talk',action==='Talk to Luna')
    card.classList.toggle('chatting',speaking)
    card.classList.toggle('nyx',speaking&&l.speaker==='Nyx')
    el('lunaName').textContent=name
    writePrompt(el('lunaLine'),line)
    el('lunaKey').hidden=!action
    writePrompt(el('lunaAction'),action||'')
  }
  return {signal,update}
}
