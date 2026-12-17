import * as T from 'three'
import {createPlayer, v, forward, angleDiff, heading, guidance, clamp, damp, obstacles} from './motion.js'
import {createNyx} from './nyx.js'
import {createGarden} from './garden.js'
import {lighting} from './light.js'
import {magic} from './magic.js'
import {moon,whales} from './creatures.js'
import {notes,phrases,berths,landing} from './journey.js'
import {elevation as terrainY} from './land.js'
import {atlas} from './atlas.js'

const el=id=>document.getElementById(id)
const key=new Set(),pressed=new Set()
let pause=false,high=true,steady=false,muted=false,audio,t=0,messageUntil=0,hidden=false
let yaw=Math.PI,pitch=.245,distance=5.37,drag,turnTime=-10,intro=1,framing=1
let renderer
try{
  renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'})
}catch(error){
  el('loading').textContent='Nyx needs WebGL 2. Enable hardware acceleration in your browser and reopen the game.'
  throw error
}
renderer.setClearColor(0x150f2a)
renderer.domElement.setAttribute('aria-label','Nyx and the Borrowed Sky — 3D game')
document.body.append(renderer.domElement)
const scene=new T.Scene(),camera=new T.PerspectiveCamera(56,1,.065,295)
scene.fog=new T.FogExp2(0x4f4383,.0103)
const lights=lighting(renderer,scene)
const garden=createGarden(scene),fx=magic(scene),nyx=createNyx(scene)
const companion=moon(scene),pod=whales(scene)
const player=createPlayer(event)
const drawMap=atlas(el('atlas'))
player.yaw=.477
function resize(){
  const w=innerWidth,h=innerHeight
  renderer.setPixelRatio(Math.min(devicePixelRatio,high?1.65:1,Math.sqrt((high?3200000:1050000)/(w*h))))
  renderer.setSize(w,h);lights.resize(high)
  camera.aspect=w/h;camera.updateProjectionMatrix()
}
resize()
window.addEventListener('resize',resize)
function sound(hz,dur=.32,delay=0,gain=.044){
  if(audio?.state!=='running'||muted)return
  const o=audio.createOscillator(),g=audio.createGain(),start=audio.currentTime+delay
  o.frequency.value=hz;o.connect(g);g.connect(audio.destination)
  g.gain.setValueAtTime(.0001,start);g.gain.exponentialRampToValueAtTime(gain,start+.014)
  g.gain.exponentialRampToValueAtTime(.0001,start+dur)
  o.start(start);o.stop(start+dur+.03)
}
function unlock(){
  if(!navigator.userActivation?.hasBeenActive)return
  if(!audio&&!muted&&window.AudioContext)audio=new AudioContext()
  if(audio?.state==='suspended')audio.resume()
}
function message(text,hold=2){
  messageUntil=t+hold;el('note').textContent=text
}
function event(kind,data){
  const at=player.p.clone()
  switch(kind){
    case 'place':el('region').textContent=data;break
    case 'hint':message(data);break
    case 'jump':sound(440,.25);sound(659,.22,.052);fx.burst(at,12,0xfab4ff,1.5);break
    case 'land':fx.burst(at,13,0xffc289,1.5);sound(145,.16,0,.022);break
    case 'dash':sound(246,.35);sound(369,.16,.04);break
    case 'ride':[330,494,659].forEach((n,i)=>sound(n,.72,.066*i));break
    case 'learn':message('Koi Leap learned',3);break
    case 'weave':message('A new shortcut shimmers',1.75);break
    case 'ring':
      message('Sky ring  ✦  '+player.rings,1.4)
      fx.burst(at,74,0x8efbff,5)
      ;[739,987,1479].forEach((n,i)=>sound(n,.56,.056*i))
      break
    case 'say':message(data,6);break
    case 'note':{
      const hz=[392,493.88,587.33][data]
      sound(hz,1);sound(hz*2,.75,.04,.029);sound(hz*3.01,.37,.024,.011)
      break
    }
    case 'summon':
      message('The inn heard you. Look west across the water.',4)
      yaw=heading(player.quest.inn.clone().sub(player.p));pitch=.13
      ;[196,246.94,293.66].forEach((hz,i)=>sound(hz,1.4,.145*i))
      break
    case 'rescue':yaw=Math.PI;pitch=.245;fx.burst(at,36,0xb784ff);break
    case 'complete':
      fx.burst(at.add(v(0,1,0)),150,0xffd76b,7)
      message(data,6)
      ;[330,440,554,659,880,1109,1318].forEach((n,i)=>sound(n,1.5,.13*i))
  }
}
function clearKeys(){
  key.clear();pressed.clear();drag=null;player.aim=null
}
function togglePause(value=!pause){
  pause=value;clearKeys()
  el('overlay').hidden=!pause
  if(pause){drawMap(player,viewYaw);el('resume').focus()}
  else document.activeElement.blur()
}
function toggleAudio(){
  muted=!muted
  el('waves').setAttribute('d',muted?'M16 9l6 6m0-6l-6 6':'M16 8q4 4 0 8M19 5q7 7 0 14')
  if(!muted){unlock();sound(660)}
}
el('pause').onclick=()=>togglePause()
el('resume').onclick=()=>togglePause(false)
el('home').onclick=()=>{player.rescue(true);togglePause(false)}
el('sound').onclick=()=>{toggleAudio();el('sound').blur()}
el('quality').onclick=()=>{high=!high;resize();el('quality').textContent='Detail · '+(high?'High':'Light')}
el('steady').onclick=()=>{steady=!steady;el('steady').textContent='Camera · '+(steady?'Steady':'Flow')}
window.addEventListener('keydown',e=>{
  if((e.code==='Escape'||e.code==='KeyG')&&!e.repeat){togglePause();return}
  if(pause||e.metaKey||e.altKey)return
  if(e.code.startsWith('Arrow')||e.code==='Space')e.preventDefault()
  if(e.repeat)return
  intro=0
  unlock()
  if(e.code==='KeyH'){hidden=!hidden;el('hud').classList.toggle('hide',hidden)}
  if(e.code==='KeyT'){
    const goal=guidance(player)
    yaw=heading((goal.aim||goal.p).clone().sub(player.p))
    pitch=.253;turnTime=t
  }
  if(e.code==='KeyF'){yaw=player.yaw;pitch=.245}
  if(e.code==='KeyM')toggleAudio()
  key.add(e.code);pressed.add(e.code)
})
window.addEventListener('keyup',e=>key.delete(e.code))
window.addEventListener('blur',()=>{clearKeys();if(t>1)togglePause(true)})
const canvas=renderer.domElement
canvas.onpointerdown=e=>{
  if(pause)return
  intro=0;unlock();drag={x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId)
}
canvas.onpointermove=e=>{
  if(!drag)return
  yaw-=(e.clientX-drag.x)*.0055
  pitch=clamp(pitch+(e.clientY-drag.y)*.004,-.16,1.005)
  drag={x:e.clientX,y:e.clientY};turnTime=t
}
canvas.onpointercancel=canvas.onlostpointercapture=canvas.onpointerup=()=>drag=null
canvas.onwheel=e=>{intro=0;distance=clamp(distance+e.deltaY*.004,2.94,9.4)}
function keys(dt){
  const axis=(a,b)=>Number(key.has(a))-Number(key.has(b))
  const x=axis('KeyD','KeyA'),z=axis('KeyW','KeyS')
  const turn=axis('ArrowLeft','ArrowRight'),tilt=axis('ArrowDown','ArrowUp')
  if(turn||tilt){yaw+=turn*dt*2.58;pitch=clamp(pitch+tilt*dt*1.39,-.16,1.005);turnTime=t}
  const ahead=forward(yaw),move=ahead.clone().multiplyScalar(z).addScaledVector(forward(yaw-Math.PI/2),x).normalize()
  const note=['KeyA','KeyS','KeyD'].findIndex(code=>pressed.has(code))
  const choice=pressed.has('KeyA')?0:pressed.has('KeyD')?1:null
  const out={move,aim:ahead,bend:x,choice,note:note===-1?null:note,catch:pressed.has('KeyE')||pressed.has('KeyQ'),cast:pressed.has('KeyQ'),hold:key.has('KeyE')||key.has('KeyQ'),cancel:pressed.has('KeyX'),
    jump:pressed.has('Space'),up:key.has('Space'),dash:pressed.has('ShiftLeft')||pressed.has('ShiftRight'),slow:key.has('KeyC'),reset:pressed.has('KeyR')}
  pressed.clear()
  return out
}
let vista=0
let viewYaw=yaw,viewPitch=pitch,focusY=1.25,zoom=distance,boost=0,track=0,previewLift=0
function follow(dt,player){
  framing=damp(framing,steady?0:intro,3.32,dt)
  if(player.quest.trip?.time>0&&!drag&&t-turnTime>1.2&&!steady){
    yaw+=angleDiff(yaw,player.yaw)*(1-Math.exp(-3.4*dt))
    pitch=damp(pitch,.296,3,dt)
  }
  if(player.ride&&!drag&&t-turnTime>1.2&&!steady){
    yaw+=angleDiff(yaw,player.yaw)*(1-Math.exp(-3*dt))
    pitch=damp(pitch,.31,3,dt)
  }
  viewYaw+=angleDiff(viewYaw,yaw)*(1-Math.exp(-17*dt));viewPitch=damp(viewPitch,pitch,17,dt)
  const speed=steady?0:player.dash?1:player.ride ? .71:Math.min(.35,player.vel.length()/23)
  boost=damp(boost,speed,5.2,dt)
  const p=player.p
  focusY=damp(focusY,p.y+1.22,player.ride||player.ground?18:8.7,dt)
  // Bank out to a tracking shot mid-flight, then look into the landing.
  const cinematic=player.ride&&!steady&&!drag&&t-turnTime>.3
  track=damp(track,cinematic?Math.sin(Math.PI*player.ride.u)**2:0,10,dt)
  previewLift=damp(previewLift,player.aim?.hoop ? .165 : 0,9,dt)
  const f=forward(viewYaw+.105*framing+(1.53+clamp(angleDiff(viewYaw,player.yaw),-.56,.56))*track)
  const q=player.quest
  const dx=q.inn.x-p.x,dz=q.inn.z-p.z
  const range=Math.hypot(dx,dz)
  const viewing=T.MathUtils.smoothstep((dx*f.x+dz*f.z)/Math.max(1,range),.31,.83)
  const shoreView=(1-T.MathUtils.smoothstep(range,11,34))*viewing
  vista=damp(vista,steady||player.ride||q.trip||drag?0:shoreView,3.7,dt)
  const target=v(p.x,focusY-.094*framing+vista*1.73,p.z)
  const elevation=viewPitch-.186*track-previewLift-.165*framing-.272*vista
  const offset=f.clone().multiplyScalar(-Math.cos(elevation)).setY(Math.sin(elevation))
  let limit=distance+boost*1.12+(player.aim ? .78:0)-1.55*framing+.49*track+3.24*vista
  for(const o of obstacles){
    const along=(o.x-p.x)*offset.x+(o.z-p.z)*offset.z
    const y=focusY+along*offset.y
    if(along<.5||along>limit+o.r||y>o.y+o.h+.35||y<o.y)continue
    const cross=Math.abs((o.x-p.x)*f.z-(o.z-p.z)*f.x)
    if(cross<o.r+.32)limit=Math.min(limit,Math.max(1.69,along-o.r-.25))
  }
  zoom=damp(zoom,limit,zoom>limit?24:6,dt)
  camera.position.copy(target).addScaledVector(offset,zoom)
  if(player.ground)camera.position.y=Math.max(p.y+.49,camera.position.y,terrainY(camera.position.x,camera.position.z)+.51)
  camera.lookAt(target.clone().addScaledVector(forward(viewYaw),1.61-.97*framing+.11*track))
  camera.fov=56+boost*8+previewLift*18-5*framing+9.5*vista;camera.updateProjectionMatrix();camera.updateMatrixWorld()

}
function ui(){
  const s=player,tag=el('tag'),q=s.quest
  el('note').style.opacity=t<messageUntil?1:0
  const next=guidance(s),goal=next.p,label=next.label
  const nearby=q.prompt(s)
  const choosing=q.stage==='choose',playing=q.stage==='music'
  const guide={
    intro:'The moon missed its train. Find Pip by the pond.',
    shoal:'Lead the fry to the pier bells · Walk or ride the golden trail',
    arrival:q.inn.distanceTo(landing)>.26?'Watch the inn wade ashore · T to face it':'Meet Orla beneath the red inn',
    lead:'Guide the inn to '+berths[q.berth].name+' · Your footsteps draw its road',
    docking:'The inn is following your road to '+berths[q.berth].name,
    open:'Ride the sky train at the belfry · Or visit the inn to move the festival'
  }
  let task=nearby||guide[q.stage]||''
  if(s.near&&!nearby&&!playing&&!choosing&&!s.aim&&(q.stage==='open'||q.stage==='shoal'&&!s.unlocked))task='E to ride the wake'+(s.unlocked?'   ·   Hold Q to draw a shortcut':'')
  if(q.stage==='lead'&&!nearby&&(s.p.x>-9||s.p.z< -46||s.p.z> -4||s.p.x< -45))task='Return to the western shallows to continue your road'
  if(q.trip)task=q.trip.time<0?'Cato is calling the train to the belfry…':'Midnight express  ·  Space to leap off  ·  Stay aboard to return'
  if(s.ride)task=s.unlocked?'Space to leap off early':'Ride to the pier to learn Koi Leap'
  if(s.aim){
    const bend=s.aim.aligned?'Ring aligned  ✦  Release Q':s.aim.hoop?'A / D bend through ring':'A / D bend'
    task=(s.aim.b>=0?'To '+s.aim.bName:'Free leap')+'   ·   '+bend+'   ·   Arrows aim   ·   X cancel'
  }
  const modal=el('encounter')
  modal.hidden=!choosing&&!playing
  if(playing||choosing){
    const title=playing?'The inn’s call  ·  '+(q.round+1)+' / 2':'Orla  ·  Where shall we open tonight?'
    const detail=playing?(q.playing?'Listen for the three bells':'Echo the notes with A, S and D'):
      (q.berth===0?'Bellwater  ·  A lantern market by the quay':'Poppy Cove  ·  A dance of luminous moths')
    const tune=playing?phrases[q.round]:[0,1]
    const shown=tune.map((n,i)=>playing?(q.playing&&i>Math.floor(q.callTime/.61)?'·':notes[n]):['A  Bellwater','D  Poppy Cove'][i])
    const signature=[title,detail,shown.join(''),q.progress,q.berth,q.beat,q.playing?Math.floor(q.callTime/.61):0].join('|')
    if(modal.dataset.active!==signature){
      modal.dataset.active=signature
      el('speaker').textContent=title;el('phrase').textContent=detail
      el('phraseKeys').replaceChildren(...shown.map((txt,i)=>{
        const span=document.createElement('span');span.textContent=txt
        span.className=(playing?(q.playing?i===Math.floor(q.callTime/.61):i<q.progress):i===q.berth)?'lit':''
        return span
      }))
    }
    task=playing?'E to hear it again  ·  X to leave':'A or D to choose  ·  E to lead  ·  X to leave'
  }
  if(el('task').textContent!==task)el('task').textContent=task
  const dest=goal.clone().add(v(0,q.stage==='arrival'?2.05:2.51,0)).project(camera)
  tag.hidden=!!(framing>.23||q.trip||playing||choosing||s.ride||s.aim||nearby||q.stage==='docking')
  if(!tag.hidden){
    const back=dest.z>1
    const x=clamp(back?(dest.x>0?-1:1):dest.x,-.81,.81)
    const text=(x<=-.81?'‹  ':'')+label+'  ·  '+Math.round(goal.distanceTo(s.p))+' m'+(x>=.81?'  ›':'')
    if(tag.textContent!==text)tag.textContent=text
    tag.style.left=50+x*50+'%'
    tag.style.top=back?'45%':clamp(50-dest.y*50,19,69)+'%'
  }
}
let last=performance.now(),debt=0
const previous=player.p.clone(),renderPose=Object.create(player)
renderPose.p=v()
let priorYaw=player.yaw
function frame(now){
  const dt=Math.max(.001,Math.min((now-last)*.001,.085));last=now
  if(!pause){
    debt+=dt
    while(debt>=1/120){
      const step=1/120
      previous.copy(player.p);priorYaw=player.yaw
      player.step(step,keys(step));t+=step;debt-=step
    }
    // Blend the two simulation poses for displays above or below 120 Hz.
    const f=previous.distanceToSquared(player.p)>4?1:debt*120
    renderPose.p.lerpVectors(previous,player.p,f)
    renderPose.yaw=priorYaw+angleDiff(priorYaw,player.yaw)*f
    const time=t+debt
    follow(dt,renderPose);nyx.animate(dt,time,renderPose);garden(time,camera,renderPose);fx.update(time,dt,renderPose)
    companion(time,dt,renderPose,camera);pod(time,renderPose)
    ui();lights.render(camera,renderPose,high)
    el('loading').hidden=true
  }
  requestAnimationFrame(frame)
}
if(__QA__)window.debugNyx={player,camera,scene,renderer,keys:key,press:pressed,warp:(x,y,z,a)=>{player.p.set(x,y,z);player.vel.set(0,0,0);yaw=viewYaw=a;focusY=y+1.22},time:()=>t}
T.DefaultLoadingManager.onLoad=()=>requestAnimationFrame(frame)
