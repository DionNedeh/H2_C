// Reading comfort lives apart from the camera and rendering choices. Both
// options are a single class on the page's root, so every panel follows them
// and nothing in the running game has to know.
const key='nyx.borrowedSky.reading.v1'
export const comfortDefaults={large:false,contrast:false}
export function readComfort(raw){
  try{
    const saved=JSON.parse(raw)
    return {large:saved?.large===true,contrast:saved?.contrast===true}
  }catch{return {...comfortDefaults}}
}
export function applyComfort(root,{large,contrast}){
  root.classList.toggle('largeText',large)
  root.classList.toggle('highContrast',contrast)
}
export function comfortUI(el,root=document.documentElement){
  let stored=null
  try{stored=localStorage.getItem(key)}catch{}
  const state=readComfort(stored)
  const show=()=>{
    applyComfort(root,state)
    el('textSize').textContent='Text · '+(state.large?'Large':'Normal')
    el('textSize').setAttribute('aria-pressed',String(state.large))
    el('contrast').checked=state.contrast
  }
  const save=()=>{
    show()
    try{localStorage.setItem(key,JSON.stringify(state))}catch{}
  }
  el('textSize').addEventListener('click',()=>{state.large=!state.large;save()})
  el('contrast').addEventListener('change',()=>{state.contrast=el('contrast').checked;save()})
  // The existing button restores the view, pad and sound. It should not
  // leave the page itself looking different from a fresh start.
  el('resetSettings').addEventListener('click',()=>{Object.assign(state,comfortDefaults);save()})
  // Settings and controls already swap places in settings.js. The credits
  // are a third leaf that steps aside as soon as either of them is chosen.
  const pages=['controls','settings','credits']
  const leaf=name=>{
    for(const page of pages){
      el(page+'Tab').setAttribute('aria-pressed',String(page===name))
      el(page+'Page').hidden=page!==name
    }
  }
  for(const page of pages)el(page+'Tab').addEventListener('click',()=>leaf(page))
  show()
  return state
}
