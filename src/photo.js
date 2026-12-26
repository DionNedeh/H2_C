import {freeCamera,lensOf,millimetres,reach} from './photo-camera.js'
import {develop,fileName,frames,looks,paintFrame,tint} from './photo-paint.js'
import {buttons as bit} from './bindings.js'
import {usingPad,writePrompt} from './prompts.js'
import {puzzleOpen} from './controls.js'
import {holdTab} from './pad-menu.js'
import {releaseKey} from './keyboard.js'

// Photo mode opens on anything that a pause can stop: a stroll, a leap, a
// ride on a koi or the roof of the train. An open puzzle, a talk or a drawn
// wake belong to keys that are being held or counted.
export function photoReady(s){
  return !(puzzleOpen(s)||s.aim||s.voyage?.panel)
}

// Nyx and Luna, each with what the scene draws for them outside their bodies:
// the shade on the ground, the trail in the air. All of it leaves the picture
// with them. The shade in a room belongs to the room, see interiors.js.
export function figures(scene,nyx){
  const all=names=>names.map(name=>scene.getObjectByName(name))
  return [[nyx,...all(['Contact shade','Sparks','Ribbons'])],all(['Crescent','Luna ribbon','Luna stardust'])]
}

// The parts of the game that a photograph borrows, and their return. A part is
// one object or a list that starts with the figure.
export function borrow(camera,parts,free){
  let seen=null
  return {
    take(subject){
      seen=parts().map(part=>[part].flat().filter(Boolean).map(o=>[o,o.visible]))
      free.enter(camera,subject)
    },
    // Is part `i` in the picture? Undefined if there is no such figure.
    shows:i=>seen?.[i]?.[0]?.[0].visible,
    // What goes with a figure only returns if it was there before.
    show(i,on){seen?.[i]?.forEach(([o,was],n)=>{o.visible=on&&(was||!n)})},
    giveBack(){
      if(!seen)return
      for(const [o,was] of seen.flat())o.visible=was
      free.leave(camera);seen=null
    },
    get taken(){return !!seen}
  }
}

const held={KeyW:['z',1],KeyS:['z',-1],KeyD:['x',1],KeyA:['x',-1],KeyR:['y',1],KeyC:['y',-1],
  ArrowLeft:['yaw',1],ArrowRight:['yaw',-1],ArrowUp:['pitch',1],ArrowDown:['pitch',-1],
  KeyQ:['roll',1],KeyE:['roll',-1],Equal:['dolly',-1],NumpadAdd:['dolly',-1],Minus:['dolly',1],NumpadSubtract:['dolly',1]}

export function photoMode({el,camera,player,canvas,parts,world,redraw,sound,plain=()=>false,mouse={sensitivity:100,invert:false},changed}){
  const root=el('photo'),bar=el('photoBar'),overlay=el('photoFrame'),reply=el('photoReply')
  const free=freeCamera(world),loan=borrow(camera,parts,free)
  const down=new Set(),speed={}
  let open=false,look=0,frame=0,dirty=true,saving=false,count=0,drag=null,timer=0,url=null,glint=null
  // Tints must sit next to the game's canvas. Inside the panel they would
  // blend with nothing.
  const tints=[0,1,2].map(()=>{
    const layer=document.createElement('i')
    layer.className='photoTint';layer.hidden=true
    document.body.insertBefore(layer,root)
    return layer
  })
  const place=()=>player.room?.name||player.floor.name

  // The edge is independent of the figures and tints. Release its full
  // canvas when the camera closes or the picture has no frame.
  let edge=null
  function drawFrame(){
    const id=frames[frame].id
    if(!open||id==='none'){
      if(overlay.width||overlay.height)overlay.width=overlay.height=0
      edge=null
      return
    }
    const scale=Math.min(2,devicePixelRatio),w=Math.round(innerWidth*scale),h=Math.round(innerHeight*scale)
    const name=place()
    if(edge?.id===id&&edge.name===name&&overlay.width===w&&overlay.height===h)return
    overlay.width=w;overlay.height=h
    paintFrame(overlay.getContext('2d'),w,h,id,name)
    edge={id,name}
  }
  function paint(){
    tints.forEach((layer,i)=>{
      const part=open?looks[look].layers[i]:null
      layer.hidden=!part
      if(part)Object.assign(layer.style,{background:tint(part),mixBlendMode:part.blend,opacity:part.alpha})
    })
    drawFrame()
    for(const [name,list,index] of [['photoLook',looks,look],['photoEdge',frames,frame]])el(name).textContent=list[index].name
    ;['photoNyx','photoLuna'].forEach((id,i)=>{
      const shown=loan.shows(i)
      el(id).setAttribute('aria-pressed',String(!!shown));el(id).hidden=shown===undefined
    })
  }
  function gauges(){
    const mm=millimetres(free.goal.lens),degrees=Math.round(free.goal.roll*180/Math.PI)
    if(document.activeElement!==el('photoLens'))el('photoLens').value=mm
    if(document.activeElement!==el('photoRoll'))el('photoRoll').value=-degrees
    writePrompt(el('photoMm'),mm+' mm');writePrompt(el('photoDegrees'),(degrees?-degrees:0)+'°')
  }
  function say(text){
    clearTimeout(timer)
    writePrompt(reply,text);reply.classList.add('shown')
    timer=setTimeout(()=>reply.classList.remove('shown'),2600)
  }
  const cycle=(list,index,by)=>(index+by+list.length)%list.length
  function choose(kind,by){
    if(kind==='look')look=cycle(looks,look,by)
    else frame=cycle(frames,frame,by)
    paint()
    // With the panel away, the name still tells what has changed.
    if(bar.hidden)say((kind==='look'?looks[look]:frames[frame]).name)
  }
  function cast(nyx,luna){
    loan.show(0,nyx);loan.show(1,luna)
    dirty=true;paint()
  }
  const toggle=i=>cast(...[0,1].map(n=>n===i?!loan.shows(n):loan.shows(n)))
  function panel(show=bar.hidden){
    bar.hidden=!show
    if(show)gauges()
    else{root.focus({preventScroll:true});say((usingPad()?'[B]':'[H]')+'  ·  Show the panel')}
  }
  function clear(){down.clear();drag=null;for(const key in speed)speed[key]=0}

  function enter(){
    if(open)return
    open=true;clear();saving=false;dirty=true
    look=frame=0
    loan.take(world.subject())
    root.hidden=false;bar.hidden=false
    document.body.classList.add('photographing')
    reply.classList.remove('shown')
    paint();gauges()
    // The letters work at once, and Tab goes on to the first button.
    root.focus({preventScroll:true})
    changed(true)
  }
  function leave(){
    if(!open)return
    open=false;clear()
    loan.giveBack()
    root.hidden=true
    document.body.classList.remove('photographing')
    if(root.contains(document.activeElement))document.activeElement.blur()
    paint()
    changed(false)
  }
  function reset(){
    free.reset();look=frame=0
    cast(true,true);gauges()
  }
  const act={KeyV:leave,Escape:leave,KeyX:leave,KeyH:()=>panel(),KeyN:()=>toggle(0),KeyL:()=>toggle(1),
    KeyT:()=>choose('look',1),KeyF:()=>choose('frame',1),Backspace:reset,
    KeyP:()=>shoot(),Enter:()=>shoot(),NumpadEnter:()=>shoot(),Space:()=>shoot()}
  // Every key belongs to the camera while it is open. A slider or a button
  // of the panel keeps the few that it needs.
  function key(e){
    const {code,target}=e
    // Tab looks for the buttons, so it brings the panel back as well.
    if(code==='Tab'){if(bar.hidden)panel(true);holdTab(root,e);return}
    if(target?.type==='range'&&/^(Arrow|Home|End|Page)/.test(code))return
    if(target?.tagName==='BUTTON'&&['Enter','NumpadEnter','Space'].includes(code)){if(e.repeat)e.preventDefault();return}
    if(held[code])down.add(code)
    else if(act[code]){if(!e.repeat)act[code]()}
    else return
    e.preventDefault()
  }
  const onKeyUp=e=>{if(releaseKey(down,e))down.clear()}

  function pointer(e){
    if(!open)return
    if(e.type==='pointerdown'){
      if(e.target!==canvas())return
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,slide:e.button!==0||e.shiftKey}
      root.focus({preventScroll:true})
      e.preventDefault()
    }else if(!drag||e.pointerId!==drag.id)return
    else if(e.type==='pointermove'){
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y
      drag.x=e.clientX;drag.y=e.clientY
      if(drag.slide){
        // The picture follows the hand at the distance of the subject.
        const metres=2*free.now.distance*Math.tan(free.now.lens*Math.PI/360)/innerHeight
        free.walk(-dx*metres,dy*metres,0)
      }else{
        const fine=.000042*mouse.sensitivity*Math.min(1,free.now.lens/50)
        free.orbit(-dx*fine,dy*fine*(mouse.invert?-1:1))
      }
    }else drag=null
  }
  for(const type of ['pointerdown','pointermove','pointerup','pointercancel'])addEventListener(type,pointer)
  // Over the panel the browser's own menu opens, which swallows every keyup.
  addEventListener('contextmenu',e=>{if(open&&e.target===canvas())e.preventDefault();else down.clear()})
  addEventListener('keyup',onKeyUp)
  addEventListener('blur',clear)
  function wheel(e){
    if(e.shiftKey||e.altKey)free.zoom((e.deltaY||e.deltaX)*.02)
    else free.dolly(e.deltaY*.0011)
    gauges()
  }
  addEventListener('resize',()=>{if(open)drawFrame()})

  // Sticks turn and walk, triggers step nearer and back, the pad's arrows
  // hold the lens and the look. Speed and direction are the player's own.
  function pad(s,dt,sticks){
    const shift=!!(s.buttons&bit.leftShoulder)
    if(shift&&s.lookX){free.tilt(-s.lookX*dt*.6);gauges()}
    else if(s.lookX||s.lookY){
      const turn=dt*(sticks?sticks.sensitivity/100:1)
      free.orbit(-s.lookX*turn*2.1*Math.min(1,free.now.lens/50),s.lookY*turn*1.5*(sticks?.invert?-1:1))
    }
    if(s.moveX||s.moveY){
      const pace=dt*(.8+free.now.distance*.55)
      if(shift)free.walk(s.moveX*pace,-s.moveY*pace,0)
      else free.walk(s.moveX*pace,0,-s.moveY*pace)
    }
    free.dolly(dt*1.4*(Number(!!(s.buttons&bit.aim))-Number(!!(s.buttons&bit.sprint))))
    const lens=Number(!!(s.buttons&bit.down))-Number(!!(s.buttons&bit.up))
    if(lens){free.zoom(lens*dt*26);gauges()}
    const {pressed}=s
    if(pressed&bit.confirm)shoot()
    if(pressed&bit.left)choose('look',-1)
    if(pressed&bit.right)choose('look',1)
    if(pressed&bit.use)choose('frame',1)
    if(pressed&bit.photo){
      // One button goes round: both, Nyx alone, Luna alone, nobody.
      const next=((loan.shows(0)?2:0)+(loan.shows(1)?1:0)+3)%4
      cast(!!(next&2),!!(next&1))
      if(bar.hidden)say(['Nobody','Luna','Nyx','Nyx & Luna'][next])
    }
    if(pressed&bit.rightShoulder)panel()
    if(pressed&bit.rightClick)reset()
    if(pressed&(bit.back|bit.map))leave()
  }

  function shoot(){if(!saving){saving=true;dirty=true}}
  function keep(){
    saving=false
    const shot=canvas(),sheet=document.createElement('canvas')
    sheet.width=shot.width;sheet.height=shot.height
    const name=fileName(place(),++count)
    try{
      develop(sheet,shot,looks[look],frames[frame].id,place())
      sheet.toBlob(blob=>{
        if(!blob){say('This picture could not be saved');return}
        if(url)URL.revokeObjectURL(url)
        url=URL.createObjectURL(blob)
        const link=document.createElement('a')
        link.href=url;link.download=name
        document.body.append(link);link.click();link.remove()
        say('Saved  ·  '+name)
      },'image/png')
    }catch{say('This picture could not be saved');return}
    sound(1319,.09,0,.03);sound(1760,.22,.05,.02)
    // One soft glint, or in a calm picture a slow glow of a third of its light.
    // A row of quick pictures shares it, so that it never flickers.
    if(glint?.playState!=='running')glint=el('photoGlint').animate([{opacity:0},{opacity:plain()?.07:.2,offset:.35},{opacity:0}],{duration:plain()?1400:700,easing:'ease-out'})
  }
  // One frame. The town stands still, so draw it again only if the view did.
  function step(dt){
    if(!open)return
    for(const key of ['x','y','z','yaw','pitch','roll','dolly'])speed[key]=0
    for(const code of down){const [key,way]=held[code];speed[key]+=way}
    const pace=dt*(.7+free.now.distance*.5)
    free.walk(speed.x*pace,speed.y*pace*.7,speed.z*pace)
    if(speed.yaw||speed.pitch)free.orbit(speed.yaw*dt*1.3,speed.pitch*dt*.9)
    if(speed.roll){free.tilt(speed.roll*dt*.5);gauges()}
    free.dolly(speed.dolly*dt*1.1)
    if(!free.advance(dt)&&!dirty)return
    dirty=false
    free.apply(camera)
    redraw()
    if(saving)keep()
  }

  el('photoLens').oninput=()=>{free.set('lens',lensOf(el('photoLens').valueAsNumber));gauges()}
  el('photoRoll').oninput=()=>{free.set('roll',-el('photoRoll').valueAsNumber*Math.PI/180);gauges()}
  for(const [id,kind] of [['Look','look'],['Edge','frame']]){
    el('photo'+id+'Back').onclick=()=>choose(kind,-1)
    el('photo'+id+'Next').onclick=()=>choose(kind,1)
  }
  el('photoNyx').onclick=()=>toggle(0);el('photoLuna').onclick=()=>toggle(1)
  el('photoSave').onclick=shoot;el('photoReset').onclick=reset
  el('photoHide').onclick=()=>panel(false);el('photoClose').onclick=leave
  Object.assign(el('photoLens'),{min:millimetres(reach.lens[1]),max:millimetres(reach.lens[0])})
  return {enter,leave,key,wheel,pad,step,clear,refresh(){dirty=true},get open(){return open}}
}
