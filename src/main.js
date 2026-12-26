import {promptText,writePrompt,showDevice,usingPad} from './prompts.js'
import * as T from 'three'
import {prepareDraws,checkFixed,releaseDraws,shaderDraws} from './rendering.js'
import {paving} from './grove.js'
import {createPlayer, v, angleDiff, heading, clamp, obstacles} from './motion.js'
import {createPad} from './gamepad.js'
import {buttons} from './bindings.js'
import {holdTab,padMenu} from './pad-menu.js'
import {buttonKey,takeInput,padActions,puzzleOpen} from './controls.js'
import {cameraRange,roomRange,stepRoom} from './sight.js'
import {createDirector} from './director.js'
import {createWipe} from './wipe.js'
import {createTitle} from './title.js'
import {adventureUI,settle} from './adventure.js'
import {figures,photoMode,photoReady} from './photo.js'
import {createNyx} from './nyx.js'
import {createGarden} from './garden.js'
import {lighting} from './light.js'
import {magic} from './magic.js'
import {moon,whales} from './creatures.js'
import {lunaStep,nearMemory} from './luna.js'
import {lunaUI} from './luna-ui.js'
import {notes,phrases,berths,landing,pip} from './journey.js'
import {seatPassenger} from './express.js'
import {sceneBlend} from './blend.js'
import {resolution} from './resolution.js'
import {createShare} from './pixel-share.js'
import {watchKeycaps,releaseKey} from './keyboard.js'
import {guideways} from './railway.js'
import {elevation as terrainY} from './land.js'
import {atlas} from './atlas.js'
import {allAddresses as addresses,inn} from './places.js'
import {installVisits,visitGoal,outsidePrompt,roomTask} from './visits.js'
import {interiors} from './interiors.js'
import {dressCast} from './citizens.js'
import {chores,later,meanwhile,spareTime} from './chores.js'
import {cities} from './isles.js'
import {mapChoices,serviceUI} from './service-ui.js'
import {installSave} from './save.js'
import {journalUI} from './journal.js'
import {travelTo} from './progress.js'
import {fieldUI,routeTask} from './field-ui.js'
import {footOver,hudUI,markTag} from './hud-ui.js'
import {fieldPrompt} from './voyage.js'
import panorama from '../assets/vesper.png'
import {lookControls} from './look.js'
import {soundscape,soundSettings} from './sound.js'
import {settingsUI,viewSettings,controllerSettings,controllerUI} from './settings.js'
import {blackouts} from './blackout.js'
import {calm,follow,lessMotion} from './comfort.js'

const elements=new Map()
function el(id){
  if(!elements.has(id))elements.set(id,document.getElementById(id))
  return elements.get(id)
}
const key=new Set(),pressed=new Set()
let pause=false,t=0,messageUntil=0,hidden=false
const settings=viewSettings(()=>window.localStorage),{view}=settings
follow(view)
let renderer,photo=null
// A context that was lost comes back empty. Three has forgotten the clear
// colour as well, so set it again and prepare everything as after a switch.
const night=0x150f2a
let renewed=false,spent=false,giveUp=null
const blackout=blackouts({
  current:()=>renderer.domElement,notice:el('pictureLost'),
  restore(){renderer.setClearColor(night);renewed=true;resize()},
  // Shaders that are still compiling belong to the canvas that is gone. The
  // new one starts on its own, so stop the old job first.
  replace(){spent=true;giveUp?.();resize()}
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
  // The keys belong to the game while the picture has the focus, so a screen
  // reader passes them on. The name says what is here and how to begin.
  canvas.tabIndex=-1;canvas.setAttribute('role','application')
  canvas.dataset.aria='Nyx & Luna: The Borrowed Sky. A town at night in 3D. [WASD] to move, [E] to talk and use, [L] for Luna, [J] for the journal, [G] for the map and the menu.'
  canvas.setAttribute('aria-label',promptText(canvas.dataset.aria))
  return next
}
let detail=view.high,opaqueEdges=view.opaque,compiling=false,ahead=false,resizePending=false,keepSettings
try{
  renderer=createRenderer(view)
}catch(error){
  el('loading').firstElementChild.textContent='This game needs WebGL 2. Enable hardware acceleration in your browser and reopen the game.'
  throw error
}
// First on the page, so that Tab goes from the picture to the corner buttons.
document.body.prepend(renderer.domElement)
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
const companion=moon(scene,nyx),pod=whales(outside),rooms=interiors(scene,outside.userData.firmament)
const player=createPlayer(event),visits=installVisits(player,event)
// Finish an exchange of two nights that the page was closed in.
try{settle(window.localStorage)}catch{}
const saves=installSave(player)
const wipe=createWipe(el('veil'),{plain:calm}),walkers=outside.userData.movingFacades
const shot=createDirector({camera,player,view,obstacles,walkers,reduced:lessMotion,clock:()=>t,fade:()=>wipe.fade(520,.94,'ease-out')})
const luna=lunaUI(el,player,fx,sound,message)
const book=journalUI(el,player,{
  save:saves.flush,panorama,
  // Progress is at stake, so this shows even to a player who hid the HUD.
  warn(text){hidden=false;message(text,9)},
  travel(area){
    const from=onScreen()
    if(!travelTo(player,area))return
    player.yaw=heading(visitGoal(player).p.clone().sub(player.p))
    shot.cut(player.yaw,.245);shot.skip();shot.settle()
    previous.copy(player.p);priorYaw=player.yaw
    el('region').textContent=player.floor.name
    togglePause(false)
    wipe.cut('travel',from)
    fx.burst(player.p.clone().add(v(0,1,0)),42,0x82fff1,3)
    sound(523,.5);sound(784,.44,.09);sound(1047,.39,.18)
    message(player.floor.name,2.2)
  },
  track(pin){
    player.visits.pin=pin
    player.luna.guide=0;player.luna.chat=null;player.luna.voice=0
    shot.intro=0
    togglePause(false)
    if(!player.room&&!player.quest.trip){
      shot.face(heading(visitGoal(player).p.clone().sub(player.p)),.24)
    }
    message(pin?'Tracking '+pin.name+(player.room?' outside':''):'Following the story',2.2)
  },
  celebrate(level){
    player.luna.cheer=level?1.25:.82
    audio.cue(level?'rank':'award',player)
    shot.marvel()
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
const refreshMap=()=>showMap(shot.shown)
const returning=player.journal.restored&&(player.journal.earned.size>1||player.p.distanceToSquared(v(0,0,10))>.01)
if(returning){
  shot.skip();shot.cut(player.yaw,.245)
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
// The share of its pixels that this machine manages in time, and the one that
// the picture is drawn with now. A photograph always gets them all.
const pixelShare=createShare(),wanted=()=>photo?.open?1:pixelShare.share
let drawnShare=1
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
// Notes above every menu, for what the browser takes away.
function tell(id,hold=6000){
  el(id).hidden=false
  if(hold)setTimeout(()=>{el(id).hidden=true},hold)
}
function resize(){
  recount=measured=false
  if(tagX!==undefined)placeTag()
  const w=innerWidth,h=innerHeight
  const change=detail!==view.high||!detail&&opaqueEdges!==view.opaque
  // Work ahead only has to end before the canvas that it is for is exchanged.
  if(compiling||ahead&&(change||spent||renewed)){resizePending=true;return}
  resizePending=false
  let swapped=renewed
  if(change||spent){
    spent=false
    let next
    try{next=createRenderer(view)}
    catch{
      view.high=detail;view.opaque=opaqueEdges
      // Asked for while shaders compiled, this comes long after the click.
      if(change){tell('detailLost');keepSettings()}
      return
    }
    const old=renderer
    renderer=next
    if(change&&detail!==view.high)pixelShare.forget()
    detail=view.high;opaqueEdges=view.opaque
    look.replaceCanvas(next.domElement)
    next.domElement.onwheel=old.domElement.onwheel
    old.domElement.replaceWith(next.domElement)
    blackout.clear()
    releaseDraws(old)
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
  const picture=resolution(w,h,devicePixelRatio,high,drawnShare=wanted())
  dense=picture.dense
  // Use the exact count only if it belongs to this window.
  const style={width:w+'px',height:h+'px'}
  const known=dense&&exact?.shape===style.width+style.height+devicePixelRatio
  const {width,height}=known?exact:picture
  // High changes its share of pixels behind a canvas that stays as it is.
  const canvas=renderer.domElement
  if(swapped||canvas.width!==width||canvas.height!==height)renderer.setSize(width,height,false)
  Object.assign(renderer.domElement.style,style)
  // Zooming the page can leave the count as it was, and then nobody reports it.
  if(dense&&!known)watchPixels()
  lights.resize(renderer,high,view.dither,picture.scale)
  camera.aspect=Math.max(1,w)/Math.max(1,h);camera.updateProjectionMatrix()
  stale=true
  photo?.refresh()
  // A new context has no shaders or textures. Prepare them behind the menu.
  // Indoors the town is detached and needs its own pass, and so do the
  // streets of a city that is out of range.
  if(swapped)warm(scene,...[outside,...outside.userData.streets].filter(o=>!o.parent))
}
resize()
window.addEventListener('resize',resize)
shot.present(returning)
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
      if(!shot.steered&&!view.steady)shot.face(player.yaw,.19)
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
      if(data)savedView={yaw:shot.shown,pitch:shot.pitch,region:el('region').textContent}
      el('region').textContent=data?data.name:savedView?.region||player.floor.name
      shot.cut(data?Math.PI:savedView?savedView.yaw+Math.PI:player.yaw,data ? .19 : savedView?.pitch??.245)
      shot.skip();shot.settle(data?4.66:3.16)
      previous.copy(player.p);priorYaw=player.yaw
      messageUntil=0
      wipe.cut('door',onScreen())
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
      shot.rush()
      fx.burst(at,74,0x8efbff,5)
      ;[739,987,1479].forEach((n,i)=>sound(n,.56,.056*i))
      break
    case 'say':message(data,6);player.heard={text:data};shot.heard(data);break
    case 'note':{
      const hz=[392,493.88,587.33][data]
      sound(hz,1);sound(hz*2,.75,.04,.029);sound(hz*3.01,.37,.024,.011)
      break
    }
    case 'summon':
      message('The inn heard you. Look west across the water.',4)
      shot.face(heading(player.quest.inn.clone().sub(player.p)),.13)
      ;[196,246.94,293.66].forEach((hz,i)=>sound(hz,1.4,.145*i))
      break
    case 'rescue':
      // Keep the displayed heading, but leave the train's height and
      // camera lead behind. A short rescue also needs a clean pose cut.
      wipe.cut('rescue',onScreen())
      shot.cut(shot.shown,shot.pitch);shot.settle()
      previous.copy(player.p);priorYaw=player.yaw
      fx.burst(at,36,0xb784ff);break
    case 'complete':
      fx.burst(at.add(v(0,1,0)),150,0xffd76b,7)
      message(data,6);shot.marvel()
      ;[330,440,554,659,880,1109,1318].forEach((n,i)=>sound(n,1.5,.13*i))
  }
}
function clearKeys(){
  key.clear();pressed.clear();player.aim=null
  pad.flush();menu.reset()
}
// Photo mode sounds the same from the street and from the menu: the music
// plays on, the shutter clicks and the frozen town is quiet.
function hush(){audio.pause(document.hidden||pause&&!photo.open,photo.open)}
function togglePause(value=!pause,journal=false){
  pause=value;clearKeys();shot.stargazing=false
  hush()
  el('overlay').hidden=!pause||journal
  el('journal').hidden=!pause||!journal
  el('hud').inert=pause
  if(pause){
    look.release()
    saves.flush()
    el('faceMarker').hidden=!canFaceMarker()
    offerPhoto()
    if(journal){book.show();focusBook()}
    else{refreshMap();adventure.back();el('resume').focus()}
  }else{
    el('padLost').hidden=true
    unlock()
    renderer.domElement.focus({preventScroll:true})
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
  if(!levels.muted&&(!pause||photo.open)){unlock();sound(660)}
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
  shot.intro=0;shot.face(Math.PI,.245)
  shot.stargazing=true
  message(player.voyage.marks.size?'Nyx & Luna   ✦   Move to return':'The Astral Fox   ✦   Move to return',3)
}
el('home').onclick=()=>{
  visits.exit();player.rescue(true);previous.copy(player.p);priorYaw=player.yaw
  shot.cut(player.yaw,.245)
  el('region').textContent=player.floor.name
  togglePause(false)
}
el('sound').onclick=()=>{toggleAudio();el('sound').blur()}
keepSettings=settingsUI(el,settings,preferences,resize,()=>{audio.refresh();showAudio()})
const adventure=adventureUI(el,{storage:()=>window.localStorage,flush:saves.flush,reload:()=>location.reload()})
el('settingsTab').addEventListener('click',adventure.refresh)

// The night waits for a first key, click or button. `greeting` lasts until
// the title is up, so a key pressed over the painting is not lost on it.
let greeting=true
const title=createTitle(el,{player,plain:lessMotion,begin:start,settings(){
  togglePause(true);el('settingsTab').click();el('settingsTab').focus()
}})
function start(){
  if(!title.close())return
  shot.begin();unlock()
  if(!pause)renderer.domElement.focus({preventScroll:true})
  hintsUntil=t+7
  ;[587,880,1175].forEach((n,i)=>sound(n,.9,i*.085,.024))
}

// A photograph borrows the frozen picture. It opens from the street or from
// the pause menu and returns to where it was opened.
let menuBehind=false
const eye=v()
photo=photoMode({el,camera,player,sound,plain:calm,mouse:view,canvas:()=>renderer.domElement,
  parts:()=>figures(scene,nyx.root),
  world:{
    floor:(x,z)=>player.room?0:terrainY(x,z),
    room:()=>player.room?{wide:5.55,high:5.3}:null,
    clear:(p,way,length)=>player.room?length:stepRoom(p,way,length,obstacles,walkers),
    range:(p,way,length)=>player.room?roomRange(p,way,length):cameraRange(p,way,length,obstacles,walkers),
    subject:()=>eye.copy(renderPose.p).setY(renderPose.p.y+1.05)
  },
  redraw,changed(on){
    look.release();clearKeys();hush()
    el('hud').inert=on||pause
    if(on){
      menuBehind=pause
      el('overlay').hidden=true
      return
    }
    // The town goes on from the very frame that it stopped in.
    last=performance.now();stale=true
    if(menuBehind&&pause){
      el('overlay').hidden=false
      // The lights on the map stopped with the menu. Start them again.
      refreshMap();el('photoButton').focus()
    }
  }})
const canPhotograph=()=>!photo.open&&!title.open&&!greeting&&!wipe.busy&&!compiling&&!resizePending&&!blackout.dark&&photoReady(player)
// The menu can stay open while the picture comes and goes, so its button
// follows from frame to frame. It never takes the focus away with it.
function offerPhoto(){
  const button=el('photoButton'),off=!canPhotograph()
  if(photo.open||button.disabled===off)return
  if(off&&document.activeElement===button)el('resume').focus()
  button.disabled=off
}
function photograph(){
  if(canPhotograph()){unlock();photo.enter()}
  else if(!pause&&!title.open&&!greeting)message('The camera has to wait a moment',1.6)
}
el('photoButton').onclick=photograph
function canFaceMarker(){
  return !(player.visits.dialog||player.voyage.panel||player.quest.trip||['music','choose'].includes(player.quest.stage))
}
function faceMarker(){
  if(!canFaceMarker())return
  if(pause)togglePause(false)
  shot.intro=0
  const goal=visitGoal(player)
  shot.face(heading((goal.aim||goal.p).clone().sub(player.p)),.253)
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
  if(e.metaKey||e.altKey||e.ctrlKey)return
  if(photo.open){
    if(e.code!=='KeyM')photo.key(e)
    else if(!e.repeat)toggleAudio()
    return
  }
  if(buttonKey(e))return
  if(title.open&&!pause&&e.code==='Tab'){holdTab(el('title'),e);return}
  if(pause&&e.code==='Tab'){
    holdTab(el('journal').hidden?el('overlay'):el('journal'),e)
    return
  }
  // A focused native list uses letters to find districts and routes.
  if(pause&&e.target.tagName==='SELECT'&&e.code!=='Escape')return
  if(keyDown(e.code,e.repeat))e.preventDefault()
})
function keyDown(code,repeat,fromPad=false){
  if(greeting)return code==='Space'||code.startsWith('Arrow')
  if(title.open&&!pause&&title.key(code))return code==='Space'
  // A question inside the settings is answered before the menu closes.
  if(code==='Escape'&&pause&&!repeat&&adventure.back())return true
  if(pause&&code==='KeyT'&&!repeat){faceMarker();return}
  if(pause&&code==='KeyV'&&!repeat&&!el('overlay').hidden){photograph();return true}
  if(code==='KeyM'){if(!repeat)toggleAudio();return}
  if(code==='Escape'&&!pause&&look.escape())return true
  if(!repeat&&['Escape','KeyG','KeyJ'].includes(code)){
    if(code==='KeyJ')togglePause(el('journal').hidden,true)
    else if(code==='KeyG')togglePause(el('overlay').hidden)
    else togglePause()
    return true
  }
  if(pause)return
  // These keys go through doors or back to safety. See `rest` in wipe.js.
  if(wipe.fresh&&['KeyB','KeyR','KeyE','Enter','NumpadEnter'].includes(code))return
  shot.stargazing=false
  const prevent=code.startsWith('Arrow')||code==='Space'
  if(repeat)return prevent
  shot.intro=0;shot.touch()
  unlock()
  if(code==='KeyH')hidden=!hidden
  if(code==='KeyT')faceMarker()
  if(code==='KeyF'&&!player.visits.dialog)shot.face(player.yaw,.245)
  if(code==='KeyV'){photograph();return true}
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
    if(photo.open)photo.leave()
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
  if(greeting||title.open){
    if(s.used&&!pause&&!title.pad(s)){start();clearKeys()}
    if(!pause)return
  }
  if(photo.open){photo.pad(s,dt,sticks);return}
  if(s.used||s.moveX||s.moveY||s.lookX||s.lookY){
    shot.intro=0;shot.stargazing=false;shot.touch()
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
  if(photo.open){photo.clear();clearKeys();saves.flush();audio.pause(true)}
  else if(!pause&&!title.open&&!greeting&&(!shot.intro||t>1))togglePause(true)
  else{clearKeys();saves.flush()}
}
window.addEventListener('blur',suspend)
window.addEventListener('focus',()=>{if(photo.open)hush()})
window.addEventListener('pagehide',suspend)
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)suspend()
  else last=performance.now()
  hush()
})
const look=lookControls(renderer.domElement,()=>pause||photo.open,()=>{start();shot.intro=0;unlock()},(dx,dy)=>{
  if(player.visits.dialog)return
  shot.stargazing=false
  const scale=view.sensitivity/100
  shot.turn(-dx*.00345*scale,dy*.0031*scale*(view.invert?-1:1))
},()=>shot.orbit.reset(shot.yaw,shot.pitch))
renderer.domElement.onwheel=e=>{
  if(photo.open){photo.wheel(e);return}
  start();shot.intro=0
  shot.zoomBy(e.deltaY*.004)
}
const axis=(a,b)=>Number(key.has(a))-Number(key.has(b))
const input={move:v(),aim:v()},right=v()
function keys(dt,remaining){
  const turn=axis('ArrowLeft','ArrowRight'),tilt=axis('ArrowDown','ArrowUp')
  const s=pad.state
  if(!player.visits.dialog&&(turn||tilt||s.lookX||s.lookY)){
    const speed=sticks?sticks.sensitivity/100:1
    shot.turn(turn*dt*2.58-s.lookX*dt*3.2*speed,tilt*dt*1.39+s.lookY*dt*1.7*speed*(sticks?.invert?-1:1))
  }
  if(s.zoom)shot.zoomBy(s.zoom*dt*4)
  shot.orbit.advance(dt,remaining)
  return takeInput(key,pressed,shot.orbit.yaw,!!player.aim,s.connected?s:null,input,right)
}
const marker=v()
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
  const {framing,stargazing}=shot
  if(framing>.15||title.open||s.room!==lastRoom){hintsUntil=t+(s.room?5:7);lastRoom=s.room}
  const busy=!!(panel||s.visits.dialog||q.stage==='choose'||q.stage==='music')
  const notice=!busy&&t<messageUntil
  // H hides ordinary guidance, never the controls of an open puzzle.
  hudClass('hide',hidden&&!busy&&!s.luna.chat)
  hudClass('reading',busy)
  hudClass('quiet',busy||stargazing||!!q.trip||!!run||t>hintsUntil)
  hudClass('cinema',stargazing||panel?.kind==='finale')
  hudClass('announcing',notice)
  hudClass('speaking',s.luna.voice>0)
  hudClass('dreaming',shot.drifting&&!busy&&!notice)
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
    // In a small window or with large text a notice or a won star reaches
    // farther down than its usual place.
    const starred=!el('award').hidden,at=across*innerWidth,half=tagWidth/2
    const foot=Math.max(notice?footOver(el('note'),at,half):0,starred?footOver(el('award'),at,half):0)
    const least=foot?(foot+7+tagHeight/2)/innerHeight*100:0
    const top=Math.max(least,clamp(y,17+edge*(s.luna.voice||starred?19:8),28+40*edge))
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
// A photographer may walk right up to people. See presence.js. Nyx can also
// be taken out of the picture.
Object.defineProperties(renderPose,{photo:{get:()=>photo.open},absent:{get:()=>photo.open&&!nyx.root.visible}})
// For the scenery alone. The camera compares the ride itself to notice that
// the player has taken over, so it keeps the plain pose, as do Nyx and Luna.
const between=sceneBlend(player,renderPose),scenePose=between.view
let priorYaw=player.yaw
// Where Nyx stands on the screen in the last picture that was drawn.
const spot=v()
function onScreen(){
  spot.copy(renderPose.p).setY(renderPose.p.y+.8).project(camera)
  if(!(Math.abs(spot.z)<1))return null
  return {x:(spot.x*.5+.5)*innerWidth,y:(.5-spot.y*.5)*innerHeight}
}
// Fit the scenery to this view. A redraw behind the menu needs it as well,
// because a change of detail leaves the old selection in the batches.
function dress(time){
  outside.userData.reduced=!detail
  const sun=lights.prepareSun(renderPose.p,!!player.room,detail,camera)
  if(outside.visible)garden(time,camera,scenePose,sun)
}
// Change the share of pixels only where the new picture follows at once, or an
// emptied canvas could reach the screen.
function refit(){
  if(drawnShare!==wanted())resize()
}
// Draw the frozen town again, for a menu over another window or a photograph.
function redraw(){
  // A wider window shows shelves that the old view had left out.
  if(player.room)rooms(t+debt,0,renderPose,camera)
  dress(t+debt)
  refit()
  lights.render(renderer,camera,renderPose,detail)
}
// One bad frame must not end the night. Ask for the next one first, drop the
// steps that this one still owed and carry on. If they keep failing, say so.
let faults=0
function frame(now){
  requestAnimationFrame(frame)
  try{draw(now);faults=0}
  catch(error){
    debt=0
    if(++faults<4)console.error(error)
    if(faults===90){saves.flush();tell('stuck',0)}
    if(__QA__)throw error
  }
}
function draw(now){
  const dt=Math.max(.001,Math.min((now-last)*.001,.085));last=now
  // Menus, wipes and what a door brings with it say nothing about the card.
  pixelShare.frame(now,pause||photo.open||title.open||greeting||compiling||ahead||wipe.busy||wipe.fresh||blackout.dark||document.hidden)
  pollPad(now,dt)
  if(recount)resize()
  // Never play on unseen. While loading there is only the cover to look at.
  if(blackout.dark&&!pause&&t>0){photo.leave();togglePause(true)}
  // The camera may have come out of the menu. A photograph of a lost picture
  // would be an empty sheet.
  if(blackout.dark)photo.leave()
  if(pause)offerPhoto()
  // Nothing moves while the star closes. The old picture stays behind it.
  if(photo.open){
    if(!compiling)photo.step(dt)
    audio.update(renderPose,renderPose.stride,shot.shown)
  }
  else if(!pause&&!wipe.covering){
    stale=false
    debt+=dt
    while(debt>=1/120&&!wipe.covering){
      const step=1/120
      previous.copy(player.p);priorYaw=player.yaw
      between.hold()
      const input=keys(step,Math.max(1,Math.floor(debt*120+1e-8)))
      visits.step(step,input)
      if(!shot.intro&&!title.open)lunaStep(player,step,input,luna.signal)
      saves.step(step);t+=step;debt-=step
    }
    book.step(dt,t<messageUntil||player.visits.dialog||player.voyage.panel||player.voyage.run||
      player.quest.trip||player.luna.voice>0||shot.stargazing||title.open)
    if(wipe.covering)return
    // Blend the two simulation poses for displays above or below 120 Hz.
    const f=previous.distanceToSquared(player.p)>4?1:debt*120
    shot.blend(f)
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
    shot.update(dt,renderPose)
    nyx.root.visible=!renderPose.portrait
    renderPose.title=shot.framing<.001?0:shot.framing
    const stride=nyx.animate(dt,time,renderPose)
    renderPose.stride=stride
    audio.update(renderPose,stride,shot.shown)
    const lamps=rooms(time,dt,renderPose,camera)
    scene.userData.lanterns=player.room?lamps:outside.userData.lanterns
    scene.userData.reflect=player.room?null:outside.userData.reflect
    dress(time)
    if(outside.visible){fx.update(time,dt,scenePose);pod(time,renderPose)}
    if(player.room)fx.indoors(time,dt,renderPose)
    companion(time,dt,renderPose,camera,player.luna.guide?visitGoal(player).p:null)
    if(__QA__)checkFixed(scene)
    ui();refit();lights.render(renderer,camera,renderPose,high)
    wipe.reveal(onScreen)
    const cover=el('loading')
    if(!cover.hidden&&!cover.dataset.ready){
      cover.dataset.ready='1'
      if(greeting){greeting=false;title.show(returning)}
      if(lessMotion())cover.hidden=true
      else cover.animate([{opacity:1},{opacity:0}],{duration:640,easing:'ease-in-out'}).onfinish=()=>{cover.hidden=true}
    }
  }else if(stale&&!compiling&&t>0&&!wipe.busy){
    stale=false
    redraw()
  }
}
// Tools that move Nyx have no use for the title.
function arrive(){greeting=false;title.close(true);shot.title=false}
if(__QA__)window.debugNyx={
  player,visits,addresses,obstacles,look,camera,scene,get renderer(){return renderer},keys:key,press:pressed,time:()=>t,
  shot,photo,title,wipe,photograph,start,pip,event,message,pixelShare,
  warp:(x,y,z,a)=>{arrive();player.p.set(x,y,z);player.vel.set(0,0,0);shot.cut(a,shot.pitch)},
  orbit:(a,b,d)=>{arrive();shot.cut(a,b);shot.skip();shot.zoomTo(d)}
}
// Three uploads a texture when it is first drawn. Do that ahead of time too.
function uploadTextures(root){
  const images=new Set(),seen=new Set()
  function scan(m){
    if(seen.has(m))return
    seen.add(m)
    for(const value of Object.values(m))if(value?.isTexture&&!value.isRenderTargetTexture)images.add(value)
    for(const {value} of Object.values(m.uniforms??{}))if(value?.isTexture&&!value.isRenderTargetTexture)images.add(value)
  }
  root.traverse(o=>{
    if(Array.isArray(o.material))o.material.forEach(scan)
    else if(o.material)scan(o.material)
  })
  for(const image of images)renderer.initTexture(image)
}
// Take the roots in turn as one job. Two jobs would clear each other's flag
// and let a resize replace the renderer halfway through.
function warm(...roots){return prepare(roots)}
// What is prepared `early` is nowhere in sight, so neither the picture nor
// photo mode waits for it.
async function prepare(roots,early=false){
  if(early)ahead=true
  else compiling=true
  try{
    for(const root of roots){
      await Promise.race([lights.compile(renderer,root,camera,detail),new Promise(done=>{giveUp=done})])
      if(spent)break
      uploadTextures(root)
    }
  }catch(error){
    // A driver without working precompilation can still compile on draw.
    if(__QA__)throw error
    console.warn('Could not warm shaders',error)
  }finally{
    if(early)ahead=false
    else compiling=false
    giveUp=null
    if(resizePending)resize()
  }
}
// The streets of a city sleep until Nyx is less than ninety metres away. Unless
// he starts close to that, their own shaders can wait for the title.
function besidesStreets(){
  const far=outside.userData.streets.filter((_,i)=>Math.hypot(player.p.x-cities[i].x,player.p.z-cities[i].z)>100)
  const near=[],others=[]
  function walk(o,list){
    if(far.includes(o))list=others
    if(o.material)list.push(o)
    for(const child of o.children)walk(child,list)
  }
  walk(scene,near)
  // Three only asks what there is to draw. It takes the lamps from the scene.
  const only=draws=>({traverse:visit=>draws.forEach(visit),traverseVisible(){}})
  const streets=shaderDraws(others)
  for(let i=0;i<streets.length;i+=24)later(()=>prepare([only(streets.slice(i,i+24))],true))
  return only(shaderDraws(near))
}
T.DefaultLoadingManager.onLoad=async()=>{
  T.DefaultLoadingManager.onLoad=undefined
  dressCast(meanwhile,later)
  prepareDraws(scene)
  // All of this takes a moment, so do it under the cover. The driver compiles
  // on threads of its own, which leaves time for the rest.
  const shaders=warm(besidesStreets())
  await chores()
  await shaders
  last=performance.now()
  requestAnimationFrame(frame)
  // Have one nearby shop ready too. Other addresses keep their lazy
  // construction. Nobody can reach a door before the title has opened, so
  // the first picture does not wait for it.
  requestAnimationFrame(()=>setTimeout(async()=>{
    const distance=r=>(r.door??player.quest.inn).distanceToSquared(player.p)
    const shop=rooms.preload(addresses.reduce((a,b)=>distance(a)<=distance(b)?a:b))
    if(shop)await prepare([shop],true)
    spareTime(()=>compiling)
  }))
}
