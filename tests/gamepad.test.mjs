import test from 'node:test'
import assert from 'node:assert/strict'
import {createPad,padFamily} from '../src/gamepad.js'
import {padActions} from '../src/controls.js'
import {padKey,label} from '../src/bindings.js'
import {adjust,nearest} from '../src/pad-menu.js'
import {controllerSettings} from '../src/settings.js'
import {notes} from '../src/journey.js'
import {roomTask} from '../src/visits.js'

function fake(id='Xbox',mapping='standard'){
  return {mapping,id,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({value:0,pressed:false}))}
}

test('radial movement clears the indoor threshold and look has a fine center',()=>{
  const p=fake(),pad=createPad(()=>[p]),s=pad.state
  p.axes=[.12,.16,.16,-.12]
  assert.equal(pad.poll(0),s)
  assert.deepEqual([s.moveX,s.moveY,s.lookX,s.lookY,s.used],[0,0,0,0,false])
  for(let i=1;i<=140;i++){
    const radius=i/100
    p.axes=[.6*radius,-.8*radius,radius,0]
    pad.poll(i)
    const speed=Math.hypot(s.moveX,s.moveY)
    assert.ok(speed===0||speed>=.16&&speed<=1+1e-12)
    if(i===21)assert.ok(speed>.16&&!s.used)
    if(i===50)assert.ok(Math.abs(s.lookX-.16)<1e-10)
    if(i===95)assert.ok(Math.abs(speed-1)<1e-10)
  }
  assert.equal(s.lookX,1)
})

test('live objects, replacement snapshots, single edges and trigger hysteresis',()=>{
  let p=fake()
  const pad=createPad(()=>[null,p]),s=pad.state
  p.buttons[0].pressed=true
  assert.equal(pad.poll(0).pressed,1)
  assert.equal(pad.poll(1).pressed,0)
  p=fake()
  for(const [value,down,press] of [[.55,0,0],[.56,64,64],[.42,64,0],[.35,64,0],[.34,0,0],[.5,0,0]]){
    p.buttons[6]={pressed:value>.5,value}
    pad.poll(2)
    assert.deepEqual([s.buttons,s.pressed],[down,press])
  }
  p.buttons[0].value=1
  assert.equal(pad.poll(3).pressed,1)
})

test('idle probe, unavailable API, wake, focus suppression and flush until neutral',()=>{
  let reads=0,list
  const p=fake(),pad=createPad(()=>{reads++;if(!list)throw Error('disabled');return list})
  pad.poll(1);pad.poll(990)
  assert.equal(reads,1)
  list=[p];pad.wake()
  p.buttons[9].pressed=true;p.axes[1]=1
  assert.equal(pad.poll(991).pressed,512)
  pad.flush()
  const s=pad.poll(992)
  assert.deepEqual([s.buttons,s.moveY,s.direction],[0,0,-1])
  p.buttons[1].pressed=true
  pad.poll(993,false);pad.poll(9999,false)
  assert.equal(reads,3)
  assert.equal(pad.poll(10000).buttons,0)
  p.buttons[1].pressed=p.buttons[9].pressed=false;p.axes[1]=0
  pad.poll(10001)
  p.buttons[1].pressed=true;p.axes[1]=1
  assert.equal(pad.poll(10002).pressed,2)
  assert.equal(s.moveY,1)
})

test('last active slot wins, only loss of an in-use pad signals a disconnect',()=>{
  const a=fake('054c'),b=fake('057e'),list=[null,a,null,b],pad=createPad(()=>list)
  assert.equal(pad.poll(0).index,1)
  list[1]=null
  assert.equal(pad.poll(1).disconnected,false)
  list[1]=a
  a.buttons[1].pressed=true
  assert.equal(pad.poll(2).family,'playstation')
  b.axes[0]=.88
  assert.equal(pad.poll(3).family,'switch')
  assert.equal(pad.poll(4).index,3)
  b.connected=false
  assert.equal(pad.poll(5).disconnected,true)
  assert.equal(pad.poll(6).disconnected,false)
  assert.equal(padFamily('Generic USB'),'xbox')
})

test('unmapped layouts expose two sticks and four face buttons only',()=>{
  const p=fake('Other',''),pad=createPad(()=>[p])
  // An axis that is off centre at first sight may be a trigger at rest.
  pad.poll(0)
  p.axes=[1,0,-1,0]
  for(const b of p.buttons)b.pressed=true
  const s=pad.poll(1)
  assert.deepEqual([s.standard,s.pressed,s.moveX,s.lookX],[false,15,1,-1])
})

test('menu navigation repeats after 380 ms, then 110 ms, and changes direction immediately',()=>{
  const p=fake(),pad=createPad(()=>[p])
  p.buttons[13].pressed=true
  for(const [now,expected] of [[0,13],[379,-1],[380,13],[489,-1],[490,13]])assert.equal(pad.poll(now).direction,expected)
  p.buttons[13].pressed=false;p.axes[0]=-.9
  assert.equal(pad.poll(491).direction,14)
  assert.equal(pad.poll(492).flick,-1)
})

test('actions are contextual and the two-stick safety chord consumes both clicks',()=>{
  const keys=ctx=>Array.from({length:16},(_,i)=>padKey(i,ctx))
  assert.deepEqual(keys({}),['Space','KeyX','KeyE','KeyL','KeyC','KeyB','KeyQ','ShiftLeft','KeyJ','KeyG','KeyT','KeyF','ZoomIn','ZoomOut','KeyH','KeyM'])
  assert.deepEqual(keys({puzzle:true}).slice(12),[null,'KeyS','KeyA','KeyD'])
  assert.deepEqual(keys({puzzle:true}).slice(0,2),['Enter','KeyX'])
  assert.deepEqual(keys({aiming:true}).slice(14),[null,null])
  assert.equal(padKey(1,{room:true}),'KeyB')
  assert.equal(padKey(1,{room:true,puzzle:true}),'KeyX')
  assert.equal(padKey(6,{room:true}),'KeyP')
  assert.deepEqual(keys({menu:true}).filter(Boolean),['Escape','KeyJ','KeyG','KeyT'])
  const p=fake(),pad=createPad(()=>[p]),log=[]
  for(const mask of [1,3,3,2,0,1,0,2,0]){
    p.buttons[10].pressed=!!(mask&1);p.buttons[11].pressed=!!(mask&2)
    pad.poll(0);padActions(pad,{},key=>log.push(key))
  }
  assert.deepEqual(log,['KeyR','KeyT','KeyF'])
})

test('menu focus follows direction, lists skip disabled options, sliders issue both events',()=>{
  const rects=[[0,0],[100,0],[0,60],[100,60]].map(([left,top])=>({left,top,width:80,height:40}))
  assert.equal(nearest(rects,0,15),1)
  assert.equal(nearest(rects,1,13),3)
  assert.equal(nearest(rects,3,14),2)
  assert.equal(nearest(rects,2,12),0)
  assert.equal(nearest(rects,0,12),-1)
  const seen=[],dispatchEvent=e=>seen.push(e.type)
  const list={tagName:'SELECT',options:[{},{disabled:true},{hidden:true},{}],selectedIndex:0,dispatchEvent}
  adjust(list,1);adjust(list,1)
  assert.equal(list.selectedIndex,3)
  adjust({type:'range',stepDown(){seen.push('down')},dispatchEvent},-1)
  assert.deepEqual(seen,['change','down','input','change'])
})

test('label families preserve prose and the original keyboard puzzle prompts',()=>{
  const task=kind=>roomTask({room:{},visits:{dialog:{kind}}})
  assert.equal(label(task('pick')),'A / S / D  ·  Choose     X  ·  Step back')
  assert.equal(label(task('dial')),'A / D  ·  Turn the dial     E  ·  Set     X  ·  Step back')
  assert.equal(label(notes.join(' ')),'A S D')
  assert.equal(label('A circuit of Vesper. [A] / [D]','pad'),'A circuit of Vesper. D-pad ← / →')
  for(const [family,expected] of [['xbox','A B X Y LT LT Menu'],['playstation','✕ ○ □ △ L2 L2 Options'],['switch','B A Y X ZL ZL +']]){
    assert.equal(label('[Space] [X] [E] [L] [P] [Q] [G]','pad',family),expected)
    for(const kind of ['time','pick','trace','dial']){
      const text=label(task(kind),'pad',family)
      assert.doesNotMatch(text.replaceAll('D-pad',''),/\[|\]|\b(?:S|D|E)\b/)
      if(kind!=='time')assert.match(text,/D-pad/)
    }
  }
})

test('controller preferences validate independently and are isolated from save and mouse settings',()=>{
  const file={getItem:()=>JSON.stringify({family:'switch',sensitivity:131,invert:'yes'}),setItem(key,value){this.saved=[key,JSON.parse(value)]}}
  const settings=controllerSettings(()=>file)
  assert.deepEqual(settings.options,{family:'switch',sensitivity:100,invert:false})
  settings.options.invert=true
  settings.save()
  assert.deepEqual(file.saved,['nyx.borrowedSky.pad.v1',settings.options])
  const blocked=controllerSettings(()=>{throw Error('private')})
  assert.equal(blocked.options.family,'auto')
  assert.doesNotThrow(blocked.save)
})

test('holding a puzzle direction cannot zoom on exit or toggle the HUD while aiming',()=>{
  const p=fake(),pad=createPad(()=>[p]),log=[]
  const frame=(button,context)=>{
    p.buttons.forEach((b,i)=>{b.pressed=i===button})
    pad.poll(0)
    padActions(pad,context,key=>log.push(key))
    return pad.state
  }
  frame(13,{puzzle:true})
  assert.equal(frame(13,{}).zoom,0)
  frame(-1,{})
  assert.equal(frame(13,{}).zoom,1)
  assert.equal(frame(14,{aiming:true}).bend,-1)
  assert.equal(frame(15,{aiming:true}).bend,1)
  assert.deepEqual(log,['KeyS'])
})
