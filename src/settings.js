import {defaultLevels} from './sound.js'
import {lessMotion} from './comfort.js'

const defaults={high:true,steady:false,sensitivity:100,invert:false,opaque:false,dither:true,sharp:false}
const key='nyx.borrowedSky.view.v1'
// Someone who asked the system for less motion starts with the Steady camera.
export function viewSettings(storage,steady=lessMotion()){
  const initial={...defaults,steady},view={...initial}
  try{
    const data=JSON.parse(storage().getItem(key))
    for(const field of ['high','steady','invert','opaque','dither','sharp'])if(typeof data?.[field]==='boolean')view[field]=data[field]
    const n=data?.sensitivity
    if(Number.isInteger(n)&&n>=35&&n<=200&&n%5===0)view.sensitivity=n
  }catch{}
  return {view,initial,save(){try{storage().setItem(key,JSON.stringify(view))}catch{}}}
}

const padDefaults={sensitivity:100,invert:false,family:'auto'}
const padKey='nyx.borrowedSky.pad.v1'
export function controllerSettings(storage){
  const options={...padDefaults}
  try{
    const data=JSON.parse(storage().getItem(padKey))
    const n=data?.sensitivity
    if(Number.isInteger(n)&&n>=35&&n<=200&&n%5===0)options.sensitivity=n
    if(typeof data?.invert==='boolean')options.invert=data.invert
    if(['auto','xbox','playstation','switch'].includes(data?.family))options.family=data.family
  }catch{}
  return {options,save(){try{storage().setItem(padKey,JSON.stringify(options))}catch{}}}
}

// Attach only after a controller has been seen.
export function controllerUI(el,{options,save},relabel){
  const speed=el('padSpeed'),invert=el('padInvert'),family=el('padLabels')
  function paint(){
    speed.value=options.sensitivity
    el('padPercent').textContent=options.sensitivity+'%'
    invert.checked=options.invert
    family.value=options.family
  }
  speed.oninput=()=>{
    options.sensitivity=speed.valueAsNumber
    el('padPercent').textContent=options.sensitivity+'%'
  }
  speed.onchange=save
  invert.onchange=()=>{options.invert=invert.checked;save()}
  family.onchange=()=>{options.family=family.value;save();relabel()}
  el('resetSettings').addEventListener('click',()=>{
    Object.assign(options,padDefaults)
    paint();save();relabel()
  })
  el('padSettings').hidden=false
  paint()
}

export function settingsUI(el,settings,sound,resize,refreshSound){
  const {view,initial,save}=settings
  const speed=el('lookSpeed'),invert=el('invertLook')
  const detail=el('quality'),camera=el('steady')
  const visuals=['opaque','dither','sharp']
  for(const name of visuals)el(name).onchange=()=>{
    view[name]=el(name).checked
    resize();paint();save()
  }
  function show(tab){
    for(const name of ['controls','settings']){
      el(name+'Tab').setAttribute('aria-pressed',String(name===tab))
      el(name+'Page').hidden=name!==tab
    }
  }
  el('controlsTab').onclick=()=>show('controls')
  el('settingsTab').onclick=()=>show('settings')
  function paint(){
    speed.value=view.sensitivity
    el('lookPercent').textContent=view.sensitivity+'%'
    invert.checked=view.invert
    for(const name of visuals)el(name).checked=view[name]
    el('opaque').disabled=view.high
    el('dither').disabled=!view.high
    camera.textContent='Camera · '+(view.steady?'Steady':'Flow')
    detail.textContent='Detail · '+(view.high?'High':'Light')
    for(const name of ['music','effects'])el(name+'Level').value=sound.levels[name]
  }
  speed.oninput=()=>{
    view.sensitivity=speed.valueAsNumber
    el('lookPercent').textContent=view.sensitivity+'%'
  }
  speed.onchange=save
  invert.onchange=()=>{view.invert=invert.checked;save()}
  detail.onclick=()=>{view.high=!view.high;resize();paint();save()}
  camera.onclick=()=>{view.steady=!view.steady;paint();save()}
  el('resetSettings').onclick=()=>{
    Object.assign(view,initial)
    Object.assign(sound.levels,defaultLevels)
    resize();paint();save();sound.save();refreshSound()
  }
  paint()
  // For a change that is taken back later than the click that asked for it.
  return ()=>{paint();save()}
}
