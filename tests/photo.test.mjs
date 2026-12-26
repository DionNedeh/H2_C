import test from 'node:test'
import assert from 'node:assert/strict'
import {Euler,Object3D,PerspectiveCamera,Vector3} from 'three'
import {freeCamera,lensOf,millimetres,reach} from '../src/photo-camera.js'
import {fileName,frames,looks,paintFrame,paintLook,tint} from '../src/photo-paint.js'
import {borrow,photoMode,photoReady} from '../src/photo.js'
import {createPlayer} from '../src/motion.js'
import {installVisits} from '../src/visits.js'
import {buttons} from '../src/bindings.js'

function view(){
  const camera=new PerspectiveCamera(61.3,16/9,.075,418)
  camera.position.set(3.2,2.4,-7.1)
  camera.quaternion.setFromEuler(new Euler(-.21,2.3,.05,'YXZ'))
  camera.updateProjectionMatrix();camera.updateMatrixWorld()
  return camera
}
const subject=camera=>camera.getWorldDirection(new Vector3()).multiplyScalar(5).add(camera.position).add(new Vector3(.4,-.2,.1))
const pose=c=>[...c.position,...c.quaternion.toArray(),c.fov,c.aspect,...c.matrixWorld.elements,...c.projectionMatrix.elements]

test('opens on exactly the picture that was there',()=>{
  const camera=view(),free=freeCamera(),before=pose(camera)
  free.enter(camera,subject(camera))
  assert.equal(free.advance(1/60),false,'nothing to draw again')
  free.apply(camera)
  // A quaternion and its opposite are the same direction.
  const after=pose(camera),flip=Math.sign(before[3]*after[3])||1
  before.forEach((n,i)=>assert.ok(Math.abs(n-after[i]*(i>2&&i<7?flip:1))<1e-6,'number '+i))
})

test('moves within its reach and never under the ground',()=>{
  const camera=view(),free=freeCamera({floor:()=>1.2}),nyx=subject(camera)
  free.enter(camera,nyx)
  let seed=5
  const noise=()=>(seed=seed*16807%2147483647)/2147483647-.5
  for(let i=0;i<1500;i++){
    free.orbit(noise()*2,noise()*2);free.walk(noise()*3,noise()*3,noise()*3)
    free.dolly(noise()*2);free.zoom(noise()*50);free.tilt(noise())
    free.advance(.05);free.apply(camera)
    assert.ok(camera.position.y>=1.33)
    assert.ok(camera.fov>=reach.lens[0]&&camera.fov<=reach.lens[1])
    assert.ok(Math.hypot(camera.position.x-nyx.x,camera.position.z-nyx.z)<reach.walk+reach.distance[1]+1)
    assert.ok(camera.position.toArray().every(Number.isFinite))
  }
  free.reset()
  for(let i=0;i<300;i++)free.advance(1/60)
  assert.equal(free.advance(1/60),false,'comes to rest')
  free.apply(camera)
  assert.ok(camera.position.distanceTo(view().position)<1e-6)
})

test('stays inside a room',()=>{
  const camera=view(),free=freeCamera({room:()=>({wide:5.5,high:5.3}),floor:()=>0})
  camera.position.set(0,2,3);camera.lookAt(0,1,0);camera.updateMatrixWorld()
  free.enter(camera,new Vector3(0,1,0))
  for(let i=0;i<200;i++){free.walk(.5,.4,.3);free.advance(.05)}
  const {pivot}=free.goal
  assert.ok(Math.abs(pivot.x)<=5.5&&Math.abs(pivot.z)<=5.5&&pivot.y<=5.3)
})

test('gives the camera and the cast back to the last digit',()=>{
  const camera=view(),nyx=new Object3D(),luna=new Object3D(),before=pose(camera)
  luna.visible=false
  const free=freeCamera(),loan=borrow(camera,()=>[nyx,luna],free)
  loan.take(subject(camera))
  nyx.visible=false;luna.visible=true
  free.orbit(1,.4);free.zoom(20);free.tilt(.3)
  for(let i=0;i<20;i++){free.advance(1/60);free.apply(camera)}
  loan.giveBack()
  assert.deepEqual(pose(camera),before)
  assert.equal(nyx.visible,true);assert.equal(luna.visible,false)
  // A second return has nothing left to undo.
  camera.fov=30;loan.giveBack();assert.equal(camera.fov,30)
})

test('waits while an activity needs the keys',()=>{
  const s=createPlayer(()=>{})
  installVisits(s,()=>{})
  assert.ok(photoReady(s))
  for(const change of [()=>{s.aim={}},()=>{s.quest.stage='music'},()=>{s.quest.stage='choose'},()=>{s.visits.dialog={}},()=>{s.voyage.panel={kind:'finale'}}]){
    const {aim}=s,{stage}=s.quest,{dialog}=s.visits,{panel}=s.voyage
    change();assert.ok(!photoReady(s))
    s.aim=aim;s.quest.stage=stage;s.visits.dialog=dialog;s.voyage.panel=panel
    assert.ok(photoReady(s))
  }
})

// Just enough of a page for the whole mode to run in.
function page(){
  const node=tagName=>{
    const classes=new Set(),listeners={}
    return {tagName,style:{},dataset:{},hidden:false,value:0,textContent:'',width:1920,height:1080,
      classList:{add:c=>classes.add(c),remove:c=>classes.delete(c),toggle(c,on){on?classes.add(c):classes.delete(c)},contains:c=>classes.has(c)},
      setAttribute(){},contains:()=>false,blur(){},focus(){},click(){},remove(){},append(){},insertBefore(){},animate(){},
      addEventListener:(k,f)=>{listeners[k]=f},listeners,
      getContext:()=>ink([])}
  }
  const nodes=new Map(),events={}
  const el=id=>{if(!nodes.has(id))nodes.set(id,node('DIV'));return nodes.get(id)}
  Object.assign(globalThis,{innerWidth:1600,innerHeight:900,devicePixelRatio:1,addEventListener:(k,f)=>(events[k]??=[]).push(f),
    document:{createElement:tag=>node(tag.toUpperCase()),body:node('BODY'),activeElement:null}})
  return {el,events}
}
function ink(log){
  let depth=0
  return new Proxy({},{get:(_,k)=>k==='depth'?depth:k==='log'?log:(...args)=>{
    if(k==='save')depth++
    if(k==='restore')depth--
    log.push([k,...args])
    return {addColorStop(at,c){assert.ok(at>=0&&at<=1);assert.match(c,/^#[0-9a-f]{6}$/)}}
  },set:(_,k,value)=>{log.push([k,value]);return true}})
}
test('leaves the game exactly as it was',()=>{
  const {el}=page(),camera=view(),canvas={}
  const player=createPlayer(()=>{}),visits=installVisits(player,()=>{})
  for(let i=0;i<90;i++)visits.step(1/120,{move:new Vector3(1,0,.3),aim:new Vector3(0,0,1),jump:i===60})
  const nyx=new Object3D(),luna=new Object3D()
  const plain=o=>JSON.stringify(o,(k,x)=>x instanceof Set||x instanceof Map?[...x]:typeof x==='function'?undefined:x)
  const parts=['p','vel','yaw','ground','sprint','rings','quest','visits','voyage','luna','journal'].map(k=>k)
  const state=()=>parts.map(k=>plain(player[k]))
  const before=state(),lens=pose(camera),told=[]
  let drawn=0
  const photo=photoMode({el,camera,player,canvas:()=>canvas,parts:()=>[nyx,luna],sound(){},redraw(){drawn++},plain:()=>true,
    world:{subject:()=>subject(camera)},changed:on=>told.push(on)})
  photo.enter()
  const tap=code=>photo.key({code,preventDefault(){},target:null})
  for(let i=0;i<4;i++)photo.step(1/60)
  assert.equal(drawn,1,'a still picture is drawn once')
  for(const code of ['KeyN','KeyT','KeyF','KeyH','KeyL','KeyH'])tap(code)
  tap('KeyW');tap('KeyQ');tap('ArrowLeft')
  const s={moveX:.5,moveY:-.4,lookX:.7,lookY:.2,buttons:buttons.down,pressed:0}
  for(let i=0;i<30;i++){photo.pad(s,1/60);photo.step(1/60)}
  assert.ok(drawn>25&&!nyx.visible&&!luna.visible)
  assert.notDeepEqual(pose(camera),lens)
  tap('KeyV')
  assert.ok(!photo.open)
  assert.deepEqual(state(),before);assert.deepEqual(pose(camera),lens)
  assert.ok(nyx.visible&&luna.visible)
  assert.deepEqual(told,[true,false])
  // No held key or tint survives until the next picture.
  photo.enter();const at=drawn
  for(let i=0;i<5;i++)photo.step(1/60)
  assert.equal(drawn,at+1)
  photo.pad({moveX:0,moveY:0,lookX:0,lookY:0,buttons:0,pressed:buttons.back},1/60)
  assert.ok(!photo.open)
})

test('only a new edge or size repaints the preview frame, and leaving frees it',()=>{
  const {el,events}=page(),camera=view(),overlay=el('photoFrame'),log=[]
  overlay.getContext=()=>ink(log)
  const photo=photoMode({el,camera,player:{floor:{name:'Pier'}},parts:()=>[],world:{subject:()=>subject(camera)},changed(){}})
  const tap=code=>photo.key({code,preventDefault(){},target:null})
  photo.enter()
  assert.equal(overlay.width,0)
  tap('KeyF')
  assert.deepEqual([overlay.width,overlay.height],[1600,900])
  assert.ok(log.length>0)
  log.length=0
  tap('KeyT');tap('KeyN');events.resize[0]()
  assert.equal(log.length,0)
  globalThis.devicePixelRatio=1.5;events.resize[0]()
  assert.deepEqual([overlay.width,overlay.height],[2400,1350])
  assert.ok(log.length>0)
  tap('Backspace')
  assert.equal(overlay.width,0)
  tap('KeyF')
  assert.equal(overlay.width,2400)
  photo.leave()
  assert.deepEqual([overlay.width,overlay.height],[0,0])
})

test('paints every look and frame with the strokes of the preview',()=>{
  const blends=new Set(['multiply','screen','soft-light','saturation','color','overlay'])
  assert.equal(looks[0].layers.length,0)
  assert.ok(looks.length>=5&&frames.length>=4)
  for(const look of looks){
    assert.ok(look.layers.length<=3,'the page has three tints')
    for(const layer of look.layers){
      assert.ok(blends.has(layer.blend)&&layer.alpha>0&&layer.alpha<=1)
      for(const colour of layer.fill)assert.ok(tint(layer).includes(colour))
    }
    const ctx=ink([]);paintLook(ctx,1920,1080,look)
    assert.equal(ctx.depth,0)
    assert.equal(ctx.log.filter(([k])=>k==='fillRect').length,look.layers.length)
  }
  for(const {id} of frames)for(const [w,h] of [[3840,2160],[960,540],[500,900],[320,240]]){
    const ctx=ink([]);paintFrame(ctx,w,h,id,'Belfry Square')
    assert.equal(ctx.depth,0)
    for(const row of ctx.log)for(const n of row)if(typeof n==='number')assert.ok(Number.isFinite(n),id+' '+row)
  }
})

test('names lenses and files plainly',()=>{
  assert.equal(millimetres(lensOf(50)),50)
  assert.ok(Math.abs(lensOf(millimetres(56))-56)<2.5)
  assert.equal(fileName('Orla’s Wandering Inn',3),'nyx-and-luna-orlas-wandering-inn-03.png')
  assert.equal(fileName('Café · Étoile',12),'nyx-and-luna-cafe-etoile-12.png')
  assert.equal(fileName('✦',1),'nyx-and-luna-night-01.png')
})
