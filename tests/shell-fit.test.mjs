import test from 'node:test'
import assert from 'node:assert/strict'
import {drawer,open} from './stage.mjs'
import {saveKey} from '../src/save.js'
import {keepKey} from '../src/adventure.js'

// Title, menus, photo mode, star wipes, the pad, the graphics context and the
// saves meet in main.js. These are the moments in which one takes over from
// another before that one was done.
const up=(g,...ids)=>assert.deepEqual(['title','overlay','journal','photo','pictureLost','padLost'].filter(id=>!g.el(id).hidden),ids)
const focus=g=>g.page.document.activeElement.id
async function street(how){
  const g=await open(how)
  g.tap('Space');g.run(1.5);up(g)
  return g
}
const pad=(button=-1)=>({id:'Xbox 360 Controller',index:0,connected:true,mapping:'standard',axes:[0,0,0,0],
  buttons:Array.from({length:17},(_,i)=>({pressed:i===button,value:Number(i===button)}))})
const walks=g=>{const from=g.player.p.clone();g.down('KeyS');g.run(.6);g.up('KeyS');return g.player.p.distanceTo(from)>.5}

test('a picture that is lost closes photo mode and never saves an empty photograph',async()=>{
  for(const menu of [false,true]){
    const g=await street()
    if(menu){g.tap('Escape');g.click('photoButton')}
    else g.tap('KeyV')
    g.run(.2);up(g,'photo')
    g.down('Enter');g.lose();g.run(.3);g.up('Enter')
    up(g,'overlay','pictureLost');assert.equal(g.page.saved.length,0)
    assert.ok(g.el('photoButton').disabled);assert.equal(focus(g),'resume')
    g.recover();await g.breathe(3)
    up(g,'overlay');assert.ok(g.canvas.picture,'the town is back behind the menu')
    // The camera can come out again from the same menu, and puts the focus back.
    assert.ok(!g.el('photoButton').disabled)
    g.click('photoButton');g.run(.2);up(g,'photo')
    g.tap('Enter');assert.equal(g.page.saved.length,1)
    g.tap('Escape');up(g,'overlay');assert.equal(focus(g),'photoButton')
    g.tap('Escape');up(g);assert.ok(walks(g))
  }
})

test('the photo button is only offered while a photograph can be taken',async()=>{
  const g=await street({compileTime:700}),offered=()=>!g.el('photoButton').disabled
  g.tap('KeyR');assert.ok(g.d.wipe.busy)
  g.tap('Escape');g.run(1);assert.ok(!offered(),'under a star')
  g.tap('Escape');g.run(1);assert.ok(!g.d.wipe.busy)
  g.tap('Escape');assert.ok(offered())
  g.click('settingsTab');g.click('quality');g.frame();assert.ok(!offered(),'while shaders compile')
  for(let i=0;i<40&&!offered();i++)await g.breathe()
  assert.ok(offered());g.click('photoButton');g.frame();up(g,'photo')
  assert.deepEqual(g.warnings,[])
})

test('a photograph follows the window that it is taken in',async()=>{
  const g=await street()
  g.tap('KeyV')
  for(const [w,h] of [[800,600],[390,844],[1600,900]]){
    g.resize(w,h);assert.equal(g.canvas.picture,null);g.frame()
    assert.deepEqual([g.canvas.picture.shape,g.canvas.picture.aspect],[w+'x'+h,w/h])
    g.tap('Enter');const sheet=g.page.saved.at(-1);assert.deepEqual([sheet.width,sheet.height],[w,h])
  }
  g.tap('Escape');g.frame();up(g);assert.equal(g.d.camera.aspect,1600/900)
})

test('a pad that is pulled out on the title opens a menu, and the title waits behind it',async()=>{
  const g=await open(),{page}=g
  // The pad is known before the first key, but its first button is not the start.
  page.pads=[pad(16)];page.fire(g.win,'gamepadconnected');g.run(.2);up(g,'title')
  page.pads=[pad()];g.d.start();g.run(.8);up(g)
  page.pads=[pad(0)];g.frame();page.pads=[];page.fire(g.win,'gamepaddisconnected');g.frame()
  up(g,'overlay','padLost')
  g.tap('Escape');up(g);assert.ok(walks(g))
  const h=await open()
  h.lose();h.run(.2);up(h,'title','overlay','pictureLost')
  h.recover();await h.breathe(2);up(h,'title','overlay')
  assert.ok(h.el('photoButton').disabled);h.tap('Escape');up(h,'title')
  h.tap('Space');h.run(.8);up(h);assert.ok(walks(h))
})

test('leaving the window at any moment of a star wipe comes back to the new place',async()=>{
  const g=await street(),s=g.player
  for(const [name,away] of [['blur',()=>{g.blur();g.focus()}],['hidden',()=>{g.hide();g.frame(9000);g.hide(false)}],['menu',()=>g.tap('Escape')]])
    for(const after of [0,1,3,6,12]){
      s.restore(8,-20,0);g.run(.2);g.down('KeyR');g.up('KeyR')
      for(let i=0;i<after;i++)g.frame(50)
      away();const p=s.p.clone(),t=g.d.time()
      g.run(2);up(g,'overlay');assert.ok(s.p.equals(p)&&g.d.time()===t,name+' runs on behind the menu')
      g.tap('Escape');assert.ok(g.until(()=>!g.d.wipe.busy,2),name+' '+after)
      g.run(1);up(g);assert.ok(!g.el('veil').classList.contains('wiping'));assert.ok(walks(g))
    }
})

test('a context that is lost while shaders compile holds nothing up',async()=>{
  const g=await street({compileTime:900})
  g.tap('Escape');g.click('settingsTab');g.click('quality');g.frame()
  g.lose();for(let i=0;i<4;i++)await g.breathe()
  g.resize(900,500);g.recover()
  for(let i=0;i<60;i++)await g.breathe()
  assert.equal(g.canvas.picture.shape,'900x500');up(g,'overlay')
  // One that is never given back is replaced after a while.
  const old=g.canvas
  g.lose();for(let i=0;i<220&&g.canvas===old;i++)await g.breathe()
  assert.notEqual(g.canvas,old);for(let i=0;i<60;i++)await g.breathe()
  assert.ok(g.canvas.picture);up(g,'overlay')
  g.tap('Escape');g.run(.4);assert.ok(walks(g));assert.deepEqual(g.warnings,[])
})

test('starting over and coming back keep both nights, also between two tabs',async()=>{
  const settings=g=>{g.tap('Escape');g.click('settingsTab')},storage=drawer()
  let a=await street({storage})
  a.player.rings=4;settings(a);a.click('newAdventure')
  assert.match(a.text('newAdventureText'),/stays in this browser as a backup/);assert.doesNotMatch(a.text('newAdventureText'),/lost/)
  a.click('beginAdventure');assert.ok(a.reloaded);a.run(9);a.close()
  assert.deepEqual([...storage.map.keys()],[keepKey],'the closing page does not write its night back')
  a=await open({storage});assert.equal(a.player.rings,0);assert.ok(a.el('titleStory').hidden);a.close()
  const b=await street({storage})
  a=await street({storage});a.player.rings=1;settings(a)
  b.run(7);b.player.rings=2;assert.match(b.player.journal.status,/another tab/)
  // This tab has something that the browser does not, so it asks once more.
  settings(b);b.click('earlierAdventure');assert.ok(!b.reloaded);assert.match(b.text('adventureReply'),/lost/)
  assert.deepEqual([saveKey,keepKey].map(k=>JSON.parse(storage.map.get(k)).rings),[1,4])
  b.click('earlierAdventure');assert.ok(b.reloaded)
  assert.deepEqual([saveKey,keepKey].map(k=>JSON.parse(storage.map.get(k)).rings),[4,1])
  assert.equal((await open({storage})).player.rings,4)
  // A drawer without room changes nothing and says so.
  const c=await street({storage}),before=[...storage.map]
  settings(c);storage.broken='setItem';c.click('newAdventure');c.click('beginAdventure')
  assert.ok(!c.reloaded);assert.match(c.text('adventureReply'),/nothing was changed/);assert.deepEqual([...storage.map],before)
})
