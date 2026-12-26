import test from 'node:test'
import assert from 'node:assert/strict'
import {drawer,open} from './stage.mjs'
import {step} from './hands.mjs'
import {wildlife} from '../src/almanac.js'
import {saveKey} from '../src/save.js'
import {keepKey} from '../src/adventure.js'

// Small promises of the shell that broke where two parts of it meet.
async function street(how){
  const g=await open(how)
  g.tap('Space');g.run(1.5)
  return g
}
const settings=g=>{g.tap('Escape');g.click('settingsTab')}
const way=g=>{const {elements:e}=g.d.camera.matrixWorld;return [Math.atan2(e[8],e[10]),Math.asin(e[9])]}
const near=(a,b,slack,why)=>assert.ok(Math.abs(a-b)<slack,`${why}: ${a} and ${b}`)

test('the field keeps a still portrait but changes speakers, sketches and empty cards',async()=>{
  const g=await street(),face=g.el('fieldFace'),panel=g.el('encounter')
  function show(name,creature){
    g.player.voyage.panel={kind:'person',index:0,time:0,lines:[[name,'A line']],creature}
    g.frame()
    return face.firstElementChild
  }
  const pip=show('Pip')
  assert.ok(pip.classList.contains('cameo'))
  g.run(.3)
  assert.equal(face.firstElementChild,pip)
  const gradient=pip.querySelector('radialGradient').id,clip=pip.querySelector('clipPath').id
  assert.ok(pip.querySelectorAll('circle').some(c=>c.getAttribute('fill')==='url(#'+gradient+')'))
  assert.equal(pip.querySelector('[clip-path]').getAttribute('clip-path'),'url(#'+clip+')')
  for(const id of [gradient,clip])assert.equal(g.page.document.querySelectorAll('#'+id).length,1)
  assert.notEqual(show('Orla'),pip)
  assert.equal(show('Nobody'),null)
  assert.ok(face.hidden)
  const [a,b]=wildlife,first=show(a.name,a)
  assert.ok(!face.hidden&&first.classList.contains('sketch'))
  assert.notEqual(show(b.name,b),first)
  assert.ok(panel.classList.contains('sketched'))
  const luna=show('Luna',b)
  assert.ok(luna.querySelector('.moonface')&&!panel.classList.contains('sketched'))
  g.frame()
  assert.notEqual(face.firstElementChild,luna)
  assert.ok(show('Pip').classList.contains('cameo'))
  g.close()
})

test('the card of a sketched creature does not lend its paper to the inn',async()=>{
  const g=await street(),s=g.player,{p}=wildlife[0],box=g.el('encounter')
  s.restore(p.x,p.z,0);g.run(.7);g.tap('KeyE');g.run(.3)
  assert.ok(box.classList.contains('sketched'));g.tap('KeyX');g.run(.3)
  for(let i=0;i<60&&s.quest.stage!=='choose';i++)step(g)
  g.run(.3);assert.equal(box.dataset.kind,'berth');assert.ok(!box.hidden&&!box.classList.contains('sketched'))
})

test('sticks and mouse feel the same in photo mode as in play',async()=>{
  const pad=(...axes)=>[{id:'Xbox 360 Controller',index:0,connected:true,mapping:'standard',axes:[0,0,...axes],
    buttons:Array.from({length:17},()=>({pressed:false,value:0}))}]
  async function turned(sensitivity,invert){
    const g=await street()
    g.page.pads=pad(0,0);g.page.fire(g.win,'gamepadconnected');g.frame();g.tap('Escape')
    for(const [speed,flip] of [['padSpeed','padInvert'],['lookSpeed','invertLook']]){
      g.el(speed).value=sensitivity;for(const type of ['input','change'])g.page.send(g.el(speed),{type})
      if(invert)g.el(flip).click()
    }
    g.tap('Escape');g.run(.3);g.tap('KeyV');assert.ok(g.d.photo.open)
    const out=[]
    for(const push of [()=>{g.page.pads=pad(.5,.5);g.run(.3);g.page.pads=pad(0,0)},()=>{
      for(const [type,x] of [['pointerdown',400],['pointermove',440],['pointerup',440]])
        g.page.fire(g.canvas,type,{pointerId:1,button:0,clientX:x,clientY:x-100})
    }]){
      const [yaw,pitch]=way(g)
      push();g.run(1.5)
      const [a,b]=way(g);out.push(a-yaw,b-pitch)
    }
    return out
  }
  const plain=await turned(100,false),own=await turned(50,true)
  for(const n of plain)assert.ok(Math.abs(n)>.02)
  own.forEach((n,i)=>near(n,plain[i]*(i%2?-.5:.5),Math.abs(plain[i])*.12,['stick yaw','stick pitch','mouse yaw','mouse pitch'][i]))
})

test('a letter let go under Cmd or behind the browser menu does not walk the camera away',async()=>{
  const g=await street(),{page}=g,at=()=>g.d.camera.position.clone()
  g.tap('KeyV')
  for(const swallow of [()=>{g.down('MetaLeft',{key:'Meta',metaKey:true});page.fire(page.document.activeElement,'keyup',{code:'MetaLeft',key:'Meta'})},
    ()=>page.fire(g.el('photoBar'),'contextmenu')]){
    const from=at();g.down('KeyW');g.run(.3);assert.ok(at().distanceTo(from)>.2)
    swallow();g.run(1);const rest=at();g.run(1)
    assert.ok(at().distanceTo(rest)<1e-3)
    g.up('KeyW')
  }
})

test('photo mode sounds the same from the street and from the menu',async()=>{
  const g=await street(),{stage}=g
  for(const menu of [false,true]){
    if(menu)g.tap('Escape')
    assert.equal(stage.quiet,menu);g.tap('KeyV');assert.ok(g.d.photo.open)
    assert.deepEqual([stage.quiet,stage.still],[false,true])
    // The music orders its next notes from frame to frame.
    const heard=stage.heard;g.run(.5);assert.equal(stage.heard,heard+10)
    g.blur();assert.ok(stage.quiet);g.focus();assert.ok(!stage.quiet)
    const {muted}=stage.levels;g.tap('KeyM');assert.equal(stage.levels.muted,!muted);assert.ok(g.d.photo.open)
    g.tap('KeyV');assert.deepEqual([stage.quiet,stage.still],[menu,false])
    if(menu)g.tap('Escape')
  }
})

test('the lights on the map go on after a photograph',async()=>{
  const g=await street(),{win}=g,ask=win.requestAnimationFrame
  let ticks=0
  win.requestAnimationFrame=f=>{if(f.name==='tick')ticks++;return ask(f)}
  const alive=()=>{ticks=0;g.run(.5);return ticks>5}
  g.tap('Escape');assert.ok(alive())
  g.tap('KeyV');assert.ok(!alive());g.tap('KeyV');assert.ok(!g.el('overlay').hidden&&alive())
})

test('a fresh canvas after a lost one waits for its shaders like any other',async()=>{
  const g=await street({compileTime:0})
  g.stage.compileTime=3000
  const old=g.canvas
  g.lose();for(let i=0;i<200&&g.canvas===old;i++)await g.breathe()
  assert.notEqual(g.canvas,old)
  for(let i=0;i<40;i++)await g.breathe()
  assert.ok(!g.canvas.picture,'nothing is drawn while they compile')
  for(let i=0;i<30;i++)await g.breathe()
  assert.ok(g.canvas.picture)
})

test('a change of detail that is refused late shows what is really drawn',async()=>{
  const g=await street({compileTime:0}),saved=()=>JSON.parse(g.storage.getItem('nyx.borrowedSky.view.v1')).high
  settings(g);g.stage.compileTime=1500
  g.click('quality');await g.breathe(2);assert.match(g.text('quality'),/Light/)
  g.page.webgl=false;g.click('quality');await g.breathe(2)
  for(let i=0;i<50&&g.el('detailLost').hidden;i++)await g.breathe()
  assert.ok(!g.el('detailLost').hidden);assert.match(g.text('quality'),/Light/);assert.equal(saved(),false)
  g.page.webgl=true;g.click('quality');for(let i=0;i<50;i++)await g.breathe()
  assert.match(g.text('quality'),/High/);assert.equal(saved(),true)
})

test('starting over only says that a journal is safe when it is',async()=>{
  const begin=g=>{settings(g);g.click('newAdventure');g.click('beginAdventure');assert.ok(g.reloaded);return g.text('adventureReply')}
  const storage=drawer();storage.broken='all'
  assert.doesNotMatch(begin(await street({storage})),/safe/)
  // A first path is not worth a backup when there is one already.
  const kept=drawer(),g=await street({storage:kept});g.player.rings=3
  assert.match(begin(g),/put away safely/);g.close()
  assert.doesNotMatch(begin(await street({storage:kept})),/safe/)
  assert.equal(JSON.parse(kept.map.get(keepKey)).rings,3);assert.ok(!kept.map.has(saveKey))
})

test('shaders of far streets hold up neither the camera nor the window',async()=>{
  const g=await street({compileTime:600,far:120}),{camera,photo}=g.d
  const job=async()=>{for(let i=0;i<40&&!g.stage.busy;i++)await g.breathe();assert.ok(g.stage.busy)}
  // Ten jobs are left behind the title, and this is in the middle of one.
  await job()
  g.tap('Escape');assert.ok(!g.el('photoButton').disabled)
  g.el('photoButton').focus();await g.breathe(30)
  assert.equal(g.page.document.activeElement.id,'photoButton','the focus stays where it was put')
  g.tap('Escape');await job()
  g.tap('KeyV');assert.ok(photo.open)
  const at=camera.position.clone()
  g.down('KeyW')
  for(let i=0;i<20;i++){at.copy(camera.position);await g.breathe();assert.ok(camera.position.distanceTo(at)>1e-4,'the lens stands still')}
  g.up('KeyW')
  await job()
  g.resize(800,600);g.frame();assert.equal(g.canvas.picture.shape,'800x600')
  g.tap('Enter');assert.equal(g.page.saved.length,1);g.tap('KeyV')
  // A new canvas still waits for the job that belongs to the old one, and no
  // photograph is begun in between.
  await job()
  const old=g.canvas;settings(g);g.click('quality');g.frame()
  assert.ok(g.canvas===old&&g.el('photoButton').disabled)
  for(let i=0;i<60;i++)await g.breathe()
  assert.ok(g.canvas!==old&&g.canvas.picture);assert.ok(!g.el('photoButton').disabled)
  await g.breathe(140);assert.equal(g.stage.compiles,12)
  assert.equal(g.stage.most,1,'two jobs at once');assert.deepEqual(g.warnings,[])
})
