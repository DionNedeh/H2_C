import {writePrompt,showDevice,usingPad} from './prompts.js'
import * as T from 'three'
import {prepareDraws,checkFixed,releaseDraws} from './rendering.js'
import {paving} from './grove.js'
import {createPlayer, v, forward, angleDiff, heading, clamp, damp, obstacles} from './motion.js'
import {createPad} from './gamepad.js'
import {buttons} from './bindings.js'
import {focusable,padMenu} from './pad-menu.js'
import {buttonKey,takeInput,padActions,puzzleOpen} from './controls.js'
import {cameraBoom,lensHeight,roomRange,roomShoulder} from './sight.js'
import {createNyx} from './nyx.js'
import {createGarden} from './garden.js'
import {lighting} from './light.js'
import {magic} from './magic.js'
import {moon,whales} from './creatures.js'
import {lunaStep,nearMemory} from './luna.js'
import {lunaUI} from './luna-ui.js'
import {notes,phrases,berths,landing} from './journey.js'
import {seatPassenger} from './express.js'
import {sceneBlend} from './blend.js'
import {resolution} from './resolution.js'
import {watchKeycaps,releaseKey} from './keyboard.js'
import {guideways} from './railway.js'
import {elevation as terrainY} from './land.js'
import {atlas} from './atlas.js'
import {allAddresses as addresses,inn} from './places.js'
import {framePortrait} from './resident-framing.js'
import {installVisits,visitGoal,outsidePrompt,roomTask} from './visits.js'
import {interiors} from './interiors.js'
import {dressCast} from './citizens.js'
import {mapChoices,serviceUI} from './service-ui.js'
import {installSave} from './save.js'
import {journalUI} from './journal.js'
import {travelTo} from './progress.js'
import {fieldUI,routeTask} from './field-ui.js'
import {hudUI,markTag} from './hud-ui.js'
import {fieldPrompt} from './voyage.js'
import panorama from '../assets/vesper.png'
import {lookControls,createOrbit,orbitAngle} from './look.js'
import {soundscape,soundSettings} from './sound.js'
import {settingsUI,viewSettings,controllerSettings,controllerUI} from './settings.js'
import {blackouts} from './blackout.js'

const elements=new Map()
function el(id){
  if(!elements.has(id))elements.set(id,document.getElementById(id))
  return elements.get(id)
}
const key=new Set(),pressed=new Set()
let pause=false,t=0,messageUntil=0,hidden=false
const settings=viewSettings(()=>window.localStorage),{view}=settings
let viewYaw=Math.PI,viewPitch=.245,distance=5.37,turnTime=-10,intro=1,framing=1
let renderer,stargazing=false,skyTilt=0
// A context that was lost comes back empty. Three has forgotten the clear
// colour as well, so set it again and prepare everything as after a switch.
const night=0x150f2a
let renewed=false
const blackout=blackouts({
  current:()=>renderer.domElement,notice:el('pictureLost'),
  restore(){renderer.setClearColor(night);renewed=true;resize()}
})
// Context attributes cannot be changed after creation. High only blits
// the graded quad here. Light still draws and blends directly on canvas.
function createRenderer({high,opaque}){
  const canvas=document.createElement('canvas')
  const context=canvas.getContext('webgl2',{
    antialias:!high,depth:!high,alpha:!high&&!opaque,powerPreference:'high-performance'
  })
  if(!context)throw Error('WebGL 2 unavailable')
  const next=new T.WebGLRenderer({canvas,context})
  next.setClearColor(night)
  blackout.watch(canvas)
  canvas.setAttribute('aria-label','Nyx & Luna: The Borrowed Sky — 3D game')
  return next
}
let detail=view.high,opaqueEdges=view.opaque,compiling=false,resizePending=false
try{
  renderer=createRenderer(view)
}catch(error){
  el('loading').firstElementChild.textContent='This game needs WebGL 2. Enable hardware acceleration in your browser and reopen the game.'
  throw error
}
document.body.append(renderer.domElement)
const scene=new T.Scene(),camera=new T.PerspectiveCamera(56,1,.075,418)
scene.fog=new T.FogExp2(0x67558d,.0073)
const lights=lighting(scene)
const outside=new T.Group()
scene.add(outside)
// Neither ever moves. Rebuilding their transforms would make every object
// below recompute its place in the world on each frame.
scene.matrixAutoUpdate=outside.matrixAutoUpdate=false
const garden=createGarden(outside),fx=magic(outside),nyx=createNyx(scene)
fx.tail=nyx.tailTip;fx.eye=camera
const preferences=soundSettings(()=>window.localStorage),{levels}=preferences
const audio=soundscape(levels,garden.roadAt),{unlock,sound}=audio
const boom=cameraBoom({obstacles,walkers:outside.userData.movingFacades})
const roomBoom=cameraBoom({range:roomRange})
const companion=moon(scene,nyx),pod=whales(outside),rooms=interiors(scene,outside.userData.firmament)
const player=createPlayer(event),visits=installVisits(player,event)
const saves=installSave(player)
const luna=lunaUI(el,player,fx,sound,message)
const book=journalUI(el,player,{
  save:saves.flush,panorama,
  // Progress is at stake, so this shows even to a player who hid the HUD.
  warn(text){hidden=false;message(text,9)},
  travel(area){
    if(!travelTo(player,area))return
    player.yaw=heading(visitGoal(player).p.clone().sub(player.p))
    cutView(player.yaw,.245)
    intro=framing=vista=track=boost=station=previewLift=0
    zoom=distance;turnTime=t;previous.copy(player.p);priorYaw=player.yaw
    boom.reset()
    el('region').textContent=player.floor.name
    togglePause(false)
    el('veil').animate([{opacity:1},{opacity:0}],{duration:540,easing:'ease-in'})
    fx.burst(player.p.clone().add(v(0,1,0)),42,0x82fff1,3)
    sound(523,.5);sound(784,.44,.09);sound(1047,.39,.18)
    message(player.floor.name,2.2)
  },
  track(pin){
    player.visits.pin=pin
    player.luna.guide=0;player.luna.chat=null;player.luna.voice=0
    intro=0
    togglePause(false)
    if(!player.room&&!player.quest.trip){
      face(heading(visitGoal(player).p.clone().sub(player.p)),.24)
    }
    message(pin?'Tracking '+pin.name+(player.room?' outside':''):'Following the story',2.2)
  },
  celebrate(level){
    player.luna.cheer=level?1.25:.82
    audio.cue(level?'rank':'award',player)
    if(level&&!player.room)fx.burst(player.p.clone().add(v(0,1,0)),60,0xffdc85,4)
    ;(level?[523,659,784,1047]:[740,988]).forEach((f,i)=>sound(f,.46,i*.103,.026))
  }
})
const service=serviceUI(el,player)
const instrument=fieldUI(el,player)
const dressHud=hudUI(el,player)
let savedView
const showMap=mapChoices(el,player,atlas(el('atlas')))
const pad=createPad(),menu=padMenu(el,showMap)
const context={menu:false,room:false,puzzle:false,aiming:false}
let sticks,checkedAudio=false
window.addEventListener('gamepadconnected',pad.wake)
window.addEventListener('gamepaddisconnected',pad.wake)
const refreshMap=()=>showMap(viewYaw)
if(player.journal.restored&&(player.journal.earned.size>1||player.p.distanceToSquared(v(0,0,10))>.01)){
  intro=framing=0;viewYaw=player.yaw
  el('region').textContent=player.floor.name
}else player.yaw=.477
let tagWidth=0,tagHeight=0,tagX,tagY,measured=false
function measureTag(){
  const tag=el('tag')
  tagWidth=tag.offsetWidth;tagHeight=tag.offsetHeight
  // It has no size while a scene hides it. Measure again once it shows.
  measured=tagWidth>0
}
// Moving the marker with left and top would lay out the page again on every
// turn of the camera. Whole screen pixels keep its lettering sharp, so round
// the corner of the box instead of its centre.
function placeTag(){
  if(!measured)measureTag()
  const px=n=>Math.round(n*devicePixelRatio)/devicePixelRatio+'px'
  el('tag').style.translate=px(tagX*innerWidth-tagWidth/2)+' '+px(tagY*innerHeight/100-tagHeight/2)
}
// Setting the size of a canvas clears it. Nothing draws while paused, so
// remember that the picture behind the menu needs one more frame.
let stale=false
// The browser's own count of the pixels under the canvas. At 125% or 150%
// display scaling it can differ by one from the rounded product, and a
// picture stretched by a single row is soft halfway down the screen.
// It arrives between drawing a frame and showing it. Setting the size there
// would show an empty canvas, so leave that to the start of the next frame.
let exact=null,dense=false,recount=false
const pixels=window.ResizeObserver&&new ResizeObserver(([entry])=>{
  const size=entry.devicePixelContentBoxSize?.[0],{width,height,style}=renderer.domElement
  // Emulated screens report plain CSS pixels here. Believe only a near miss.
  const near=(count,length)=>Math.abs(count-parseFloat(length)*devicePixelRatio)<=1
  exact=size&&near(size.inlineSize,style.width)&&near(size.blockSize,style.height)?
    // The canvas keeps its old size while shaders compile, so note its own.
    {shape:style.width+style.height+devicePixelRatio,width:size.inlineSize,height:size.blockSize}:null
  recount=dense&&!!exact&&(width!==exact.width||height!==exact.height)
})
function watchPixels(){
  pixels?.disconnect()
  try{pixels?.observe(renderer.domElement,{box:'device-pixel-content-box'})}
  catch{} // Safari has no such count. The rounded product has to do.
}
watchPixels()
function resize(){
  recount=measured=false
  if(tagX!==undefined)placeTag()
  const w=innerWidth,h=innerHeight
  if(compiling){resizePending=true;return}
  resizePending=false
  let swapped=renewed
  if(detail!==view.high||!detail&&opaqueEdges!==view.opaque){
    let next
    try{next=createRenderer(view)}
    catch{
      view.high=detail;view.opaque=opaqueEdges
      message('Could not switch graphics mode',4)
      return
    }
    const old=renderer
    renderer=next
    detail=view.high;opaqueEdges=view.opaque
    look.replaceCanvas(next.domElement)
    next.domElement.onwheel=old.domElement.onwheel
    old.domElement.replaceWith(next.domElement)
    blackout.clear()
    releaseDraws()
    lights.dispose()
    outside.userData.releaseReflection()
    old.dispose();old.forceContextLoss()
    watchPixels()
    swapped=true
  }
  renewed=false
  const {high}=view
  const map=paving(),filter=view.sharp?renderer.capabilities.getMaxAnisotropy():8
  if(map.anisotropy!==filter){map.anisotropy=filter;map.needsUpdate=true}
  const picture=resolution(w,h,devicePixelRatio,high)
  dense=picture.dense
  // Use the exact count only if it belongs to this window.
  const style={width:w+'px',height:h+'px'}
  const known=dense&&exact?.shape===style.width+style.height+devicePixelRatio
  const {width,height}=known?exact:picture
  renderer.setSize(width,height,false)
  Object.assign(renderer.domElement.style,style)
  // Zooming the page can leave the count as it was, and then nobody reports it.
  if(dense&&!known)watchPixels()
  lights.resize(renderer,high,view.dither,picture.scale)
  camera.aspect=Math.max(1,w)/Math.max(1,h);camera.updateProjectionMatrix()
  stale=true
  // A new context has no shaders or textures. Prepare them behind the menu.
  // Indoors the town is detached and needs its own pass, and so do the
  // streets of a city that is out of range.
  if(swapped)warm(scene,...[outside,...outside.userData.streets].filter(o=>!o.parent))
}
resize()
window.addEventListener('resize',resize)
function message(text,hold=2){
  messageUntil=t+hold;writePrompt(el('note'),text)
}
function event(kind,data){
  audio.cue(kind,player,data)
  const at=player.p.clone()
  switch(kind){
    case 'crossing':
      message('Next stop   ·   '+data,2.9)
      sound(392,.85);sound(523,.87,.25)
      break
    case 'arrive':
      if(!manualRide&&!view.steady)face(player.yaw,.19)
      message(data,3.8)
      ;[392,493,659,784].forEach((n,i)=>sound(n,.8,i*.13))
      break
    case 'aurora':
      fx.burst(at.add(v(0,2,0)),118,0x9bfff8,7.4)
      ;[262,392,523,659,784,988,1047,1319,1568].forEach((n,i)=>sound(n,2.26,i*.21,.031))
      player.luna.cheer=2.2
      break
    case 'place':el('region').textContent=data;break
    case 'hint':message(data);break
    case 'jump':sound(440,.25);sound(659,.22,.052);if(!player.room)fx.burst(at,12,0xfab4ff,1.5);break
    case 'airJump':
      sound(659,.19);sound(988,.26,.048)
      if(!player.room)fx.burst(at,18,0xb7f4ff,2.7)
      break
    case 'land':if(!player.room)fx.burst(at,13,0xffc289,1.5);break
    case 'door':{
      if(data)savedView={yaw:viewYaw,pitch:viewPitch,region:el('region').textContent}
      el('region').textContent=data?data.name:savedView?.region||player.floor.name
      cutView(data?Math.PI:savedView?savedView.yaw+Math.PI:player.yaw,data ? .19 : savedView?.pitch??.245)
      previous.copy(player.p);priorYaw=player.yaw
      intro=framing=vista=track=boost=previewLift=0
      zoom=data?4.66:3.16
      boom.reset();roomBoom.reset()
      messageUntil=0;turnTime=t
      el('veil').animate([{opacity:1},{opacity:0}],{duration:510,easing:'ease-in'})
      ;(data?[330,494,659]:[659,494,330]).forEach((n,i)=>sound(n,.66,.055+.085*i,.03))
      break
    }
    case 'tick':sound(830,.1,0,.03);break
    case 'greet':sound(445,.35);sound(560,.34,.085);break
    case 'crafted':sound(330*2**(data/6),.54);sound(660*2**(data/6),.53,.079);break
    case 'chime':
      fx.burst(at.add(v(0,1,0)),58,0x9afeff,4.2)
      sound(392*2**(data/6),.76);sound(587*2**(data/6),.72,.11)
      break
    case 'posted':{
      const {post,best}=data
      const score=post.elapsed.toFixed(1)+' s'
      const result=best===Infinity?'First delivery':best>post.elapsed?'New best!':'Best '+best.toFixed(1)+' s'
      message(post.from+'’s letter arrived in '+score+'  ·  '+result+(best===Infinity?'  ·  [J] to read it':''),5)
      fx.burst(at.add(v(0,1,0)),135,0xffd477,6.6)
      ;[294,440,587,740,880].forEach((n,i)=>sound(n,.8,.085*i))
      break
    }
    case 'served':
      messageUntil=0
      ;[392,494,587,784,987].forEach((n,i)=>sound(n,.82,i*.093))
      break
    case 'ride':[330,494,659].forEach((n,i)=>sound(n,.72,.066*i));break
    case 'learn':message('Koi Leap learned',3);break
    case 'weave':message('A new shortcut shimmers',1.75);break
    case 'ring':
      message('Sky ring  ✦  '+player.rings,1.4)
      fx.burst(at,74,0x8efbff,5)
      ;[739,987,1479].forEach((n,i)=>sound(n,.56,.056*i))
      break
    case 'say':message(data,6);player.heard={text:data};break
    case 'note':{
      const hz=[392,493.88,587.33][data]
      sound(hz,1);sound(hz*2,.75,.04,.029);sound(hz*3.01,.37,.024,.011)
      break
    }
    case 'summon':
      message('The inn heard you. Look west across the water.',4)
      face(heading(player.quest.inn.clone().sub(player.p)),.13)
      ;[196,246.94,293.66].forEach((hz,i)=>sound(hz,1.4,.145*i))
      break
    case 'rescue':
      // Keep the displayed heading, but leave the train's height and
      // camera lead behind. A short rescue also needs a clean pose cut.
      cutView(viewYaw+rideAngle,viewPitch)
      previous.copy(player.p);priorYaw=player.yaw
      station=vista=track=boost=previewLift=0
      zoom=distance;boom.reset();turnTime=t
      fx.burst(at,36,0xb784ff);break
    case 'complete':
      fx.burst(at.add(v(0,1,0)),150,0xffd76b,7)
      message(data,6)
      ;[330,440,554,659,880,1109,1318].forEach((n,i)=>sound(n,1.5,.13*i))
  }
}
function clearKeys(){
  key.clear();pressed.clear();player.aim=null
  pad.flush();menu.reset()
}
function togglePause(value=!pause,journal=false){
  pause=value;clearKeys();stargazing=false
  audio.pause(pause||document.hidden)
  el('overlay').hidden=!pause||journal
  el('journal').hidden=!pause||!journal
  el('hud').inert=pause
  if(pause){
    look.release()
    saves.flush()
    el('faceMarker').hidden=!canFaceMarker()
    if(journal){book.show();focusBook()}
    else{refreshMap();el('resume').focus()}
  }else{
    el('padLost').hidden=true
    unlock()
    document.activeElement?.blur()
    saves.flush()
  }
}
function showAudio(){
  const {muted}=levels
  if(muted)el('soundHint').hidden=true
  el('waves').setAttribute('d',muted?'M16 9l6 6m0-6l-6 6':'M16 8q4 4 0 8M19 5q7 7 0 14')
  el('sound').setAttribute('aria-label',muted?'Unmute sound':'Mute sound')
  el('mixMute').textContent=muted?'Unmute':'Mute'
}
function toggleAudio(){
  levels.muted=!levels.muted
  audio.refresh();preferences.save();showAudio()
  if(!levels.muted&&!pause){unlock();sound(660)}
}
for(const key of ['music','effects']){
  const slider=el(key+'Level')
  slider.value=levels[key]
  slider.oninput=()=>{levels[key]=slider.valueAsNumber;audio.refresh()}
  slider.onchange=preferences.save
}
el('mixMute').onclick=toggleAudio
showAudio()
el('pause').onclick=()=>togglePause()
el('mapJournal').onclick=el('openBook').onclick=()=>togglePause(true,true)
el('closeJournal').onclick=()=>togglePause(false)
el('journalMap').onclick=()=>togglePause(true)
el('resume').onclick=()=>togglePause(false)
el('viewStars').onclick=()=>{
  togglePause(false)
  intro=0;face(Math.PI,.245)
  stargazing=true
  message(player.voyage.marks.size?'Nyx & Luna   ✦   Move to return':'The Astral Fox   ✦   Move to return',3)
}
el('home').onclick=()=>{
  visits.exit();player.rescue(true);previous.copy(player.p);priorYaw=player.yaw
  cutView(player.yaw,.245)
  el('region').textContent=player.floor.name
  togglePause(false)
}
el('sound').onclick=()=>{toggleAudio();el('sound').blur()}
settingsUI(el,settings,preferences,resize,()=>{audio.refresh();showAudio()})
function canFaceMarker(){
  return !(player.visits.dialog||player.voyage.panel||player.quest.trip||['music','choose'].includes(player.quest.stage))
}
function faceMarker(){
  if(!canFaceMarker())return
  if(pause)togglePause(false)
  intro=0
  const goal=visitGoal(player)
  face(heading((goal.aim||goal.p).clone().sub(player.p)),.253)
}
el('faceMarker').onclick=faceMarker
function focusBook(){
  const target=usingPad()?el('chapters').querySelector('[aria-pressed=true]'):el('closeJournal')
  target.focus()
}
function useKeys(e){
  if(!e.isTrusted||e.type==='mousemove'&&!e.movementX&&!e.movementY)return
  if(usingPad()){showDevice('keys');menu.reset()}
  if(!el('soundHint').hidden&&e.type!=='mousemove'){
    el('soundHint').hidden=true
    unlock()
  }
}
window.addEventListener('mousemove',useKeys)
window.addEventListener('pointerdown',useKeys)
window.addEventListener('wheel',useKeys,{passive:true})
window.addEventListener('keydown',e=>{
  useKeys(e)
  if(e.metaKey||e.altKey||e.ctrlKey||buttonKey(e))return
  if(pause&&e.code==='Tab'){
    const page=el('journal').hidden?el('overlay'):el('journal')
    const stops=focusable(page)
    const end=e.shiftKey?0:stops.length-1
    if(stops.length&&(!stops.includes(e.target)||e.target===stops[end])){
      e.preventDefault()
      stops[e.shiftKey?stops.length-1:0].focus()
    }
    return
  }
  // A focused native list uses letters to find districts and routes.
  if(pause&&e.target.tagName==='SELECT'&&e.code!=='Escape')return
  if(keyDown(e.code,e.repeat))e.preventDefault()
})
function keyDown(code,repeat,fromPad=false){
  if(pause&&code==='KeyT'&&!repeat){faceMarker();return}
  if(code==='KeyM'){if(!repeat)toggleAudio();return}
  if(code==='Escape'&&!pause&&look.escape())return true
  if(!repeat&&['Escape','KeyG','KeyJ'].includes(code)){
    if(code==='KeyJ')togglePause(el('journal').hidden,true)
    else if(code==='KeyG')togglePause(el('overlay').hidden)
    else togglePause()
    return true
  }
  if(pause)return
  stargazing=false
  const prevent=code.startsWith('Arrow')||code==='Space'
  if(repeat)return prevent
  intro=0
  unlock()
  if(code==='KeyH')hidden=!hidden
  if(code==='KeyT')faceMarker()
  if(code==='KeyF'&&!player.visits.dialog)face(player.yaw,.245)
  // Discrete alternatives never enter the held movement set. Choosing
  // a note as a puzzle closes cannot start Nyx walking into the counter.
  if(code==='Enter'||code==='NumpadEnter'){pressed.add('KeyE');return true}
  if(puzzleOpen(player)){
    const choice={Digit1:'KeyA',Digit2:'KeyS',Digit3:'KeyD',Numpad1:'KeyA',Numpad2:'KeyS',Numpad3:'KeyD'}[code]
    if(choice||['KeyA','KeyS','KeyD'].includes(code)){pressed.add(choice||code);return}
  }
  if(!fromPad)key.add(code)
  pressed.add(code)
  return prevent
}
const sendPad=code=>keyDown(code,false,true)
function relabel(){
  if(usingPad())showDevice('pad',sticks.family==='auto'?pad.state.family:sticks.family)
}
function pollPad(now,dt){
  const s=pad.poll(now,!document.hidden&&document.hasFocus())
  if(s.disconnected){
    if(!pause)togglePause(true)
    else clearKeys()
    el('padLost').hidden=false
    showDevice('keys')
    return
  }
  if(!s.connected)return
  if(!sticks){
    const controller=controllerSettings(()=>window.localStorage)
    sticks=controller.options
    controllerUI(el,controller,relabel)
  }
  if(el('padNotice').hidden!==s.standard)el('padNotice').hidden=s.standard
  if(s.used){
    el('padLost').hidden=true
    if(showDevice('pad',sticks.family==='auto'?s.family:sticks.family)){
      look.release()
      if(!el('journal').hidden&&document.activeElement===el('closeJournal'))focusBook()
    }
    if(!checkedAudio&&!levels.muted){
      checkedAudio=true
      unlock()
      setTimeout(()=>{el('soundHint').hidden=!audio.suspended||levels.muted},700)
    }
  }
  if(s.used||s.moveX||s.moveY||s.lookX||s.lookY){
    intro=0;stargazing=false
  }
  context.menu=pause
  context.room=!!player.room
  context.puzzle=puzzleOpen(player)
  context.aiming=!!player.aim||!context.room&&!!(s.buttons&buttons.aim)
  padActions(pad,context,sendPad)
  if(pause&&context.menu&&usingPad())menu.update(s,dt)
}
watchKeycaps(window,()=>{if(!usingPad())showDevice('keys','',true)})
window.addEventListener('keyup',e=>{if(releaseKey(key,e))clearKeys()})
// The browser's own menu swallows the keyup of anything let go while it is open.
window.addEventListener('contextmenu',()=>{if(!document.pointerLockElement)clearKeys()})
// A tab can be hidden without a blur or the matching keyup. Drop the
// entire input queue and require an explicit resume once play has begun.
function suspend(){
  // There may be no animation frame between losing and regaining focus.
  pad.poll(0,false)
  if(!pause&&(!intro||t>1))togglePause(true)
  else{clearKeys();saves.flush()}
}
window.addEventListener('blur',suspend)
window.addEventListener('pagehide',suspend)
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)suspend()
  else last=performance.now()
  audio.pause(pause||document.hidden)
})
const orbit=createOrbit(viewYaw,viewPitch)
let rideAngle=0,manualRide=null
function cutView(angle,tilt){
  viewYaw=angle;viewPitch=tilt;focusY=player.p.y+1.22
  orbit.reset(angle,tilt)
  rideAngle=0;manualRide=null
}
function takeControl(){
  // Take over from the last displayed frame, including the Koi arc. The
  // simulation can already be up to a tick ahead of this pose.
  if(orbit.automatic||rideAngle){
    viewYaw+=rideAngle;rideAngle=0
    orbit.reset(viewYaw,viewPitch)
  }
  manualRide=player.ride||player.quest.trip
  turnTime=t
}
function face(angle,tilt){
  takeControl()
  orbit.face(angle,tilt)
}
const look=lookControls(renderer.domElement,()=>pause,()=>{intro=0;unlock()},(dx,dy)=>{
  if(player.visits.dialog)return
  stargazing=false
  takeControl()
  const scale=view.sensitivity/100
  orbit.turn(-dx*.00345*scale,dy*.0031*scale*(view.invert?-1:1))
},()=>orbit.reset(viewYaw,viewPitch))
renderer.domElement.onwheel=e=>{intro=0;distance=clamp(distance+e.deltaY*.004,2.94,9.4)}
const axis=(a,b)=>Number(key.has(a))-Number(key.has(b))
const input={move:v(),aim:v()},right=v()
function keys(dt,remaining){
  const turn=axis('ArrowLeft','ArrowRight'),tilt=axis('ArrowDown','ArrowUp')
  const s=pad.state
  if(!player.visits.dialog&&(turn||tilt||s.lookX||s.lookY)){
    takeControl()
    const speed=sticks?sticks.sensitivity/100:1
    orbit.turn(turn*dt*2.58-s.lookX*dt*3.2*speed,tilt*dt*1.39+s.lookY*dt*1.7*speed*(sticks?.invert?-1:1))
  }
  if(s.zoom)distance=clamp(distance+s.zoom*dt*4,2.94,9.4)
  orbit.advance(dt,remaining)
  return takeInput(key,pressed,orbit.yaw,!!player.aim,s.connected?s:null,input,right)
}
const facing=v(),focus=v(),boomOffset=v(),lateral=v(),marker=v()
// Indoor cameras orbit between the trim and the ceiling. At a wall the
// view rises a little, preserving the line of sight down to Nyx's feet.
function indoorCamera(dt,s){
  if(s.portrait)return framePortrait(camera,s)
  const p=s.p
  focusY=damp(focusY,p.y+1.14,s.ground?17:8.7,dt)
  const f=forward(viewYaw,facing),center=focus.set(p.x,focusY,p.z)
  const extent=clamp(distance*.94,2.75,5.76)
  // Offset the shoulder line so Nyx never masks a keeper directly ahead.
  const across=forward(viewYaw-Math.PI/2,lateral)
  center.addScaledVector(across,roomShoulder(p))
  const incline=clamp(viewPitch,-.079,1.004)
  const offset=boomOffset.copy(f).multiplyScalar(-Math.cos(incline)).setY(Math.sin(incline))
  zoom=roomBoom.step(dt,center,viewYaw,incline,extent,zoom)
  camera.position.copy(center).addScaledVector(offset,zoom)
  camera.position.y=clamp(camera.position.y+Math.max(0,2.97-zoom)*1.05,.85,5.44)
  camera.lookAt(center.addScaledVector(f,clamp(zoom*.235,.25,1.15)))
  camera.fov=62+Math.max(0,2.54-zoom)*5
  camera.updateProjectionMatrix();camera.updateMatrixWorld()
}
const raise=lensHeight(obstacles,terrainY)
let vista=0,station=0
let focusY=player.p.y+1.25,zoom=distance,boost=0,track=0,previewLift=0
let finalShot=false
function follow(dt,player){
  const {steady}=view
  const panel=player.voyage.panel
  const reveal=panel?.kind==='finale'&&panel.index>=3
  if(reveal!==finalShot){
    finalShot=reveal
    boom.reset()
    el('veil').animate([{opacity:.94},{opacity:0}],{duration:520,easing:'ease-out'})
  }
  if(reveal){
    const rise=steady?1:T.MathUtils.smootherstep(9-player.voyage.flare,0,6)
    camera.position.set(9.5,6.11+rise*1.3,4.76+rise*1.8)
    camera.lookAt(6.9,7.51+rise*2.64,-8.4)
    camera.fov=58;camera.updateProjectionMatrix();camera.updateMatrixWorld()
    return
  }
  skyTilt=damp(skyTilt,stargazing?1:0,stargazing?4:9,dt)
  framing=damp(framing,steady?0:intro,3.32,dt)
  if(player.room){indoorCamera(dt,player);return}
  const trip=player.quest.trip
  // Once the player pans on a ride, leave them in control through the exit.
  const vehicle=player.ride||trip
  if(!vehicle)manualRide=null
  const tracking=vehicle&&vehicle!==manualRide&&!steady
  const direct=trip&&tracking&&t-turnTime>1.2
  const crossing=direct&&trip.phase!=='cruise'
  station=damp(station,crossing?1:0,4,dt)
  if(direct){
    const remote=trip.line&&(trip.returning?trip.phase!=='exit':trip.phase==='exit')
    const shot=crossing?(remote?(trip.line.city.id===1?1.97:2.78):1.02):player.yaw
    orbit.follow(dt,shot,crossing?.18:.296)
  }else if(player.ride&&tracking&&t-turnTime>1.2){
    orbit.follow(dt,player.yaw,.31)
  }else orbit.endFollow()
  const speed=steady?0:player.ride ? .71:Math.min(.35,player.vel.length()/23)+.26*player.sprint
  boost=damp(boost,speed,5.2,dt)
  const p=player.p
  focusY=damp(focusY,p.y+1.22,player.ride||player.ground?18:8.7,dt)
  // Bank out to a tracking shot mid-flight, then look into the landing.
  const cinematic=player.ride&&tracking&&t-turnTime>.3
  track=damp(track,cinematic?Math.sin(Math.PI*player.ride.u)**2:0,10,dt)
  previewLift=damp(previewLift,player.aim?.hoop ? .165 : 0,9,dt)
  const side=cinematic?(1.53+clamp(Math.sin(player.yaw-viewYaw),-.56,.56))*track:0
  rideAngle=orbitAngle(rideAngle,side,dt,14,3.6)
  if(rideAngle<.0001)rideAngle=0
  const angle=viewYaw+.105*framing+rideAngle
  const f=forward(angle,facing)
  const q=player.quest
  const dx=q.inn.x-p.x,dz=q.inn.z-p.z
  const range=Math.hypot(dx,dz)
  const viewing=T.MathUtils.smoothstep((dx*f.x+dz*f.z)/Math.max(1,range),.31,.83)
  const shoreView=(1-T.MathUtils.smoothstep(range,11,34))*viewing
  const idle=T.MathUtils.smoothstep(t-turnTime,.75,1.65)*(1-T.MathUtils.smoothstep(player.vel.lengthSq(),.04,2.25))
  vista=damp(vista,steady||stargazing||player.ride||q.trip?0:shoreView*idle,3.7,dt)
  const target=focus.set(p.x,focusY-.094*framing+vista*1.73,p.z)
  const elevation=viewPitch-.186*track-previewLift-.165*framing-.272*vista
  const offset=boomOffset.copy(f).multiplyScalar(-Math.cos(elevation)).setY(Math.sin(elevation))
  const desired=distance+boost*1.12+station*1.58+(player.aim ? .78 : 0)-1.55*framing+.49*track+3.24*vista
  zoom=boom.step(dt,target,angle,elevation,desired,zoom)
  // Start rising earlier so the last metre against a wall isn't a pitch kick.
  const close=1.5*(1-T.MathUtils.smoothstep(zoom,.35,3.3))
  camera.position.copy(target).addScaledVector(offset,zoom)
  camera.position.y=raise(dt,camera.position,close*1.13,p,player.ground)
  // When a wall pins the lens above the ears, keep a strip of the street
  // ahead in frame. Ease out of the wider lens before normal orbit resumes.
  const tight=1-T.MathUtils.smoothstep(zoom,.51,2.52)
  const sight=target.addScaledVector(forward(viewYaw+rideAngle,lateral),(1.61-.97*framing+.11*track)*(1-.56*close)+.88*tight)
  // Tilt from the collision-checked camera, keeping the lens above ground.
  if(skyTilt>.001){
    const rise=Math.hypot(camera.position.x-sight.x,camera.position.z-sight.z)*.53
    sight.y=T.MathUtils.lerp(sight.y,camera.position.y+rise,skyTilt)
  }
  camera.lookAt(sight)
  camera.fov=56+boost*8+previewLift*18-5*framing+9.5*vista+11*tight;camera.updateProjectionMatrix();camera.updateMatrixWorld()

}
let hintsUntil=0,lastRoom
const hud=el('hud'),hudFlags={}
function hudClass(name,on){
  if(hudFlags[name]===on)return
  hudFlags[name]=on
  hud.classList.toggle(name,on)
}
function ui(){
  const s=player,tag=el('tag'),q=s.quest
  const {panel,run}=s.voyage
  const action=fieldPrompt(s)
  if(framing>.15||s.room!==lastRoom){hintsUntil=t+(s.room?5:7);lastRoom=s.room}
  const busy=!!(panel||s.visits.dialog||q.stage==='choose'||q.stage==='music')
  const notice=!busy&&t<messageUntil
  // H hides ordinary guidance, never the controls of an open puzzle.
  hudClass('hide',hidden&&!busy&&!s.luna.chat)
  hudClass('reading',busy)
  hudClass('quiet',busy||stargazing||!!q.trip||!!run||t>hintsUntil)
  hudClass('cinema',stargazing||panel?.kind==='finale')
  hudClass('announcing',notice)
  hudClass('speaking',s.luna.voice>0)
  luna.update(stargazing||busy||!!run,notice)
  const opacity=notice?'1':'0'
  if(el('note').style.opacity!==opacity)el('note').style.opacity=opacity
  const next=visitGoal(s),goal=next.p,label=next.label
  const option=s.room?null:outsidePrompt(s)
  const nearby=s.room?'':q.prompt(s)
  const choosing=q.stage==='choose',playing=q.stage==='music'
  let task=nearby||''
  if(!nearby)switch(q.stage){
    case 'intro':task='Luna missed the midnight train. Find Pip by the pond.';break
    case 'shoal':task='Lead the fry to the pier bells · Walk or ride the golden trail';break
    case 'arrival':task=q.inn.distanceTo(landing)>.26?'Watch the inn wade ashore · [T] to face it':'Meet Orla beneath the red inn';break
    case 'lead':task='Guide the inn to '+berths[q.berth].name+' · Your footsteps draw its road';break
    case 'docking':task='The inn is following your road to '+berths[q.berth].name;break
    case 'open':task=next.hint||'Ride the sky train at the belfry · Or visit the inn to move the festival';break
  }
  if(s.near&&!nearby&&!playing&&!choosing&&!s.aim&&(q.stage==='open'||q.stage==='shoal'&&!s.unlocked))task='[E] to ride the wake'+(s.unlocked?'   ·   Hold [Q] to draw a shortcut':'')
  if(q.stage==='lead'&&!nearby&&(s.p.x>-9||s.p.z< -46||s.p.z> -4||s.p.x< -45))task='Return to the western shallows to continue your road'
  if(s.visits.pin&&!nearby)task=next.hint||'Follow the marker to '+s.visits.pin.name+'   ·   [G] to change destination'
  if(nearMemory(s)&&s.visits.pin?.region!=null)task='[L]  ·  Talk to Luna here'
  if(option)task=nearby?nearby+'   ·   [B]  '+option.action:(option.place===inn?'[B]':'[E]')+'  ·  '+option.action
  if(s.visits.post&&!s.room)task=(s.visits.post.index===s.visits.post.route.length-1?'Reach the postbox':'Run through the chimes')+'     [X]  ·  Stop'
  if(q.trip)task={approach:'Cato is calling the train to the belfry…',board:'All aboard the midnight express',cruise:'Midnight express  ·  [Space] to leap off  ·  Stay aboard to return',exit:'Arriving at the High Belfry'}[q.trip.phase]
  if(q.trip?.line){
    const dest=q.trip.returning?'Vesper':q.trip.line.city.name
    task=(q.trip.phase==='cruise'?'Skytrain   ✦   ':q.trip.phase==='exit'?'Arriving in ':'Boarding for ')+dest
  }
  if(action)task='[E]  ·  '+action.action
  if(s.visits.post&&nearby.includes('Board'))task='[E]  ·  Ride the loop     [X]  ·  Return letter'
  if(run)task=routeTask(run)
  if(s.ride)task=s.unlocked?'[Space] to leap off early':'Ride to the pier to learn Koi Leap'
  if(s.aim){
    const bend=s.aim.aligned?'Ring aligned  ✦  Release [Q]':s.aim.hoop?'[A] / [D] bend through ring':'[A] / [D] bend'
    task=(s.aim.b>=0?'To '+s.aim.bName:'Free leap')+'   ·   '+bend+'   ·   Turn to aim   ·   [X] cancel'
  }
  if(s.aim?.blocked)task=s.aim.blocked.offshore?'Beyond the shore   ·   Turn to aim inland   ·   [X] to cancel':'Path blocked   ·   [A] / [D] to bend   ·   Turn to aim   ·   [X] to cancel'
  const chat=s.luna.chat
  if(chat)task=chat.spot.name+'   ·   [L] to '+(chat.index===chat.lines.length-1?'close':'continue')+'   ·   [X] to leave'
  if(s.room)task=roomTask(s)
  service()
  const modal=el('encounter')
  const hideEncounter=!choosing&&!playing&&!panel
  if(modal.hidden!==hideEncounter)modal.hidden=hideEncounter
  const controls=instrument()
  if(panel)task=controls
  if(playing||choosing){
    const title=playing?'The inn’s call  ·  '+(q.round+1)+' / 2':'Orla  ·  Where shall we open tonight?'
    const detail=playing?(q.playing?'Listen for the three bells':'Echo the notes with [A], [S] and [D]'):
      (q.berth===0?'Bellwater  ·  A lantern market by the quay':'Poppy Cove  ·  A dance of luminous moths')
    const tune=playing?phrases[q.round]:[0,1]
    const shown=tune.map((n,i)=>playing?(q.playing&&i>Math.floor(q.callTime/.61)?'·':notes[n]):['[A]  Bellwater','[D]  Poppy Cove'][i])
    const signature=[title,detail,shown.join(''),q.progress,q.berth,q.beat,q.playing?Math.floor(q.callTime/.61):0,s.luna.echo].join('|')
    if(modal.dataset.active!==signature){
      modal.dataset.active=signature
      el('speaker').textContent=title;writePrompt(el('phrase'),detail)
      el('phraseKeys').replaceChildren(...shown.map((txt,i)=>{
        const span=document.createElement('span');span.dataset.ink='caps';writePrompt(span,txt)
        span.className=(playing?(q.playing?i===Math.floor(q.callTime/.61):i<q.progress):i===q.berth)?'lit':''
        if(playing&&s.luna.echo>=0&&i===q.progress)span.classList.add('echo')
        return span
      }))
    }
    task=playing?'[A] / [S] / [D] to play  ·  [L] for a hint  ·  [E] to listen again  ·  [X] to leave':'[A] or [D] to choose  ·  [E] to lead  ·  [X] to leave'
  }
  writePrompt(el('task'),task)
  dressHud()
  const hideMarker=!!(stargazing||action||panel||s.luna.chat||framing>.23||q.trip||playing||choosing||s.ride||s.aim||(!s.room&&!s.visits.post&&!run&&(nearby||option||q.stage==='docking'))||s.visits.dialog||s.room&&task.startsWith('[E]  ·'))
  if(tag.hidden!==hideMarker)tag.hidden=hideMarker
  if(!hideMarker&&!hidden){
    const dest=marker.copy(goal)
    dest.y+=s.room?(s.visits.target==='host'?2.47:1.93):q.stage==='arrival'?2.05:2.51
    dest.project(camera)
    const back=dest.z>1
    const x=clamp(back?(dest.x>0?-1:1):dest.x,-.81,.81)
    const text=(x<=-.81?'‹  ':'')+label+'  ·  '+Math.round(goal.distanceTo(s.p))+' m'+(x>=.81?'  ›':'')
    const changed=!measured||tag.textContent!==text
    if(changed){markTag(tag,text);measureTag()}
    // Keep long place names on screen. When looking along the route,
    // lift the marker above Nyx's ears and clear both corner panels.
    const pad=Math.min(.41,(tagWidth*.5+14)/innerWidth)
    const across=clamp(.5+x*.5,pad,1-pad)
    const edge=T.MathUtils.smoothstep(Math.abs(across-.5),.115,.25)
    const y=back?46:50-dest.y*50
    const top=clamp(y,17+edge*(s.luna.voice||!el('award').hidden?19:8),28+40*edge)
    if(changed||across!==tagX||top!==tagY){
      tagX=across;tagY=top
      placeTag()
    }
  }
}
let last=performance.now(),debt=0
const previous=player.p.clone(),renderPose=Object.create(player)
renderPose.p=v()
renderPose.deckUp=v(0,1,0)
// For the scenery alone. The camera compares the ride itself to notice that
// the player has taken over, so it keeps the plain pose, as do Nyx and Luna.
const between=sceneBlend(player,renderPose),scenePose=between.view
let priorYaw=player.yaw
// Fit the scenery to this view. A redraw behind the menu needs it as well,
// because a change of detail leaves the old selection in the batches.
function dress(time){
  outside.userData.reduced=!detail
  const sun=lights.prepareSun(renderPose.p,!!player.room,detail,camera)
  if(outside.visible)garden(time,camera,scenePose,sun)
}
function frame(now){
  const dt=Math.max(.001,Math.min((now-last)*.001,.085));last=now
  pollPad(now,dt)
  if(recount)resize()
  // Never play on unseen. While loading there is only the cover to look at.
  if(blackout.dark&&!pause&&t>0)togglePause(true)
  if(!pause){
    stale=false
    debt+=dt
    while(debt>=1/120){
      const step=1/120
      previous.copy(player.p);priorYaw=player.yaw
      between.hold()
      const input=keys(step,Math.max(1,Math.floor(debt*120+1e-8)))
      visits.step(step,input)
      if(!intro)lunaStep(player,step,input,luna.signal)
      saves.step(step);t+=step;debt-=step
    }
    book.step(dt,t<messageUntil||player.visits.dialog||player.voyage.panel||player.voyage.run||
      player.quest.trip||player.luna.voice>0||stargazing)
    // Blend the two simulation poses for displays above or below 120 Hz.
    const f=previous.distanceToSquared(player.p)>4?1:debt*120
    viewYaw=T.MathUtils.lerp(orbit.previousYaw,orbit.yaw,f)
    viewPitch=T.MathUtils.lerp(orbit.previousPitch,orbit.pitch,f)
    renderPose.p.lerpVectors(previous,player.p,f)
    renderPose.yaw=priorYaw+angleDiff(priorYaw,player.yaw)*f
    between.blend(f)
    const {trip,engine}=scenePose.quest
    if(trip?.phase==='cruise'){
      const track=trip.line??guideways[0]
      const d=trip.line?trip.metres:engine*track.length-3.46
      seatPassenger(renderPose.p,renderPose.deckUp,track,d)
    }else renderPose.deckUp.set(0,1,0)
    const time=t+debt
    const high=detail
    outside.visible=!player.room
    if(player.room&&outside.parent)scene.remove(outside)
    if(!player.room&&!outside.parent)scene.add(outside)
    renderPose.portrait=['host','guest'].includes(player.visits.dialog?.target)
    nyx.root.visible=!renderPose.portrait
    follow(dt,renderPose)
    renderPose.title=framing<.001?0:framing
    const stride=nyx.animate(dt,time,renderPose)
    renderPose.stride=stride
    audio.update(renderPose,stride,viewYaw+rideAngle)
    const lamps=rooms(time,dt,renderPose,camera)
    scene.userData.lanterns=player.room?lamps:outside.userData.lanterns
    scene.userData.reflect=player.room?null:outside.userData.reflect
    dress(time)
    fx.steady=view.steady
    if(outside.visible){fx.update(time,dt,scenePose);pod(time,renderPose)}
    if(player.room)fx.indoors(time,dt,renderPose)
    companion(time,dt,renderPose,camera,player.luna.guide?visitGoal(player).p:null)
    if(__QA__)checkFixed(scene)
    ui();lights.render(renderer,camera,renderPose,high)
    const cover=el('loading')
    if(!cover.hidden&&!cover.dataset.ready){
      cover.dataset.ready='1'
      if(matchMedia('(prefers-reduced-motion: reduce)').matches)cover.hidden=true
      else cover.animate([{opacity:1},{opacity:0}],{duration:640,easing:'ease-in-out'}).onfinish=()=>{cover.hidden=true}
    }
  }else if(stale&&!compiling&&t>0){
    stale=false
    // A wider window shows shelves that the old view had left out.
    if(player.room)rooms(t+debt,0,renderPose,camera)
    dress(t+debt)
    lights.render(renderer,camera,renderPose,detail)
  }
  requestAnimationFrame(frame)
}
if(__QA__)window.debugNyx={
  player,visits,addresses,obstacles,look,camera,scene,get renderer(){return renderer},keys:key,press:pressed,time:()=>t,
  warp:(x,y,z,a)=>{player.p.set(x,y,z);player.vel.set(0,0,0);cutView(a,viewPitch)},
  orbit:(a,b,d)=>{cutView(a,b);distance=zoom=d;intro=framing=0;turnTime=t}
}
// Three uploads a texture when it is first drawn. Do that ahead of time too.
function uploadTextures(root){
  const images=new Set()
  root.traverse(o=>{
    for(const m of [o.material??[]].flat()){
      const values=[...Object.values(m),...Object.values(m.uniforms??{}).map(u=>u.value)]
      for(const value of values)if(value?.isTexture&&!value.isRenderTargetTexture)images.add(value)
    }
  })
  for(const image of images)renderer.initTexture(image)
}
// Take the roots in turn as one job. Two jobs would clear each other's flag
// and let a resize replace the renderer halfway through.
async function warm(...roots){
  compiling=true
  try{
    for(const root of roots){
      await lights.compile(renderer,root,camera,detail)
      uploadTextures(root)
    }
  }catch(error){
    // A driver without working precompilation can still compile on draw.
    if(__QA__)throw error
    console.warn('Could not warm shaders',error)
  }finally{
    compiling=false
    if(resizePending)resize()
  }
}
T.DefaultLoadingManager.onLoad=async()=>{
  T.DefaultLoadingManager.onLoad=undefined
  dressCast()
  prepareDraws(scene)
  // Have one nearby shop ready too. Other addresses keep their lazy
  // construction. All of this takes a moment, so do it under the cover.
  const distance=r=>(r.door??player.quest.inn).distanceToSquared(player.p)
  const shop=rooms.preload(addresses.reduce((a,b)=>distance(a)<=distance(b)?a:b))
  await warm(scene,...(shop?[shop]:[]))
  last=performance.now()
  requestAnimationFrame(frame)
}
