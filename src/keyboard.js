import {keycap,setKeycaps} from './bindings.js'

// What other common layouts print on the letter keys of a QWERTY keyboard.
// QWERTZ is left out because the game never asks for the two keys it swaps.
const places=[...'QWERTYUIOPASDFGHJKLZXCVBNM']
const layouts=[places,'AZERTYUIOPQSDFGHJKLWXCVBN,','QWFPGJLUY;ARSTDHNEIZXCVBKM',"',.PYFGCRLAOEUIDHTN;QJKXBM"]
  .map(row=>Object.fromEntries(places.map((place,i)=>[place,row[i]])))
const plain=text=>text?.length===1&&text>' '&&text<='~'

// Every key a player presses says what is printed on it. As a rule one that
// differs from the prompts gives the whole layout away. Returns true when the
// prompts have to change. Keys in another script teach nothing, because those
// keyboards carry the Latin letters as well.
export function keycapLearner(){
  let seen={}
  return event=>{
    const place=/^Key([A-Z])$/.exec(event.code)?.[1],{key}=event
    if(!place||!plain(key)||event.ctrlKey||event.altKey||event.metaKey)return false
    const letter=key.toUpperCase()
    // Shift and Caps Lock turn a sign into one that no prompt would name.
    if(!/[A-Z]/.test(letter)&&(event.shiftKey||event.getModifierState?.('CapsLock')))return false
    // The same key with a new letter means that the player changed layouts.
    if(seen[place]!==letter)seen=seen[place]?{[place]:letter}:{...seen,[place]:letter}
    if(letter===keycap(place))return false
    const known=layouts.find(row=>Object.entries(seen).every(([p,l])=>row[p]===l))
    setKeycaps(known??{...Object.fromEntries(places.map(p=>[p,keycap(p)])),...seen})
    return true
  }
}

export function watchKeycaps(win,changed){
  const learn=keycapLearner()
  win.addEventListener('keydown',e=>{if(!e.repeat&&learn(e))changed()})
  // Chromium can tell before the first key. An embedding page may refuse it.
  win.navigator.keyboard?.getLayoutMap?.().then(map=>{
    const letters={}
    for(const place of places){
      const text=map.get('Key'+place)
      if(plain(text))letters[place]=text.toUpperCase()
    }
    setKeycaps(letters);changed()
  }).catch(()=>{})
}

// Returns true if the whole held set can no longer be trusted. macOS sends no
// keyup for a letter that is let go while Cmd is down, only for Cmd itself.
export function releaseKey(held,event){
  if(event.key==='Meta')return true
  held.delete(event.code)
  return false
}
