import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createPad} from '../src/gamepad.js'
import {padActions,takeInput} from '../src/controls.js'
import {buttons,label,setKeycaps} from '../src/bindings.js'
import {keycapLearner,watchKeycaps,releaseKey} from '../src/keyboard.js'
import {writePrompt,showDevice} from '../src/prompts.js'
import {adjust,padMenu} from '../src/pad-menu.js'
import {viewSettings,settingsUI} from '../src/settings.js'
import {createOrbit} from '../src/look.js'
import {createPlayer} from '../src/motion.js'
import {installVisits} from '../src/visits.js'

const read=path=>readFileSync(new URL('../src/'+path,import.meta.url),'utf8')

// What one device does to the camera and to Nyx, as main.js wires them.
function rig(mapping,axes){
  const p={mapping,id:'Generic USB',axes,buttons:Array.from({length:12},()=>({value:0,pressed:false}))}
  const pad=createPad(()=>[p]),s=createPlayer(),visits=installVisits(s),orbit=createOrbit(Math.PI,.245)
  let now=0,used=0
  return {p,pad,s,orbit,get used(){return used},run(seconds){
    const yaw=orbit.yaw,from=s.p.clone()
    for(let i=0;i<seconds*60;i++){
      const state=pad.poll(now+=1000/60)
      if(state.used)used++
      padActions(pad,{},()=>{})
      for(let k=0;k<2;k++){
        if(state.lookX||state.lookY)orbit.turn(-state.lookX/120*3.2,state.lookY/120*1.7)
        orbit.advance(1/120,2-k)
        visits.step(1/120,takeInput(new Set(),new Set(),orbit.yaw,!!s.aim,state))
      }
    }
    return {turned:Math.abs(orbit.yaw-yaw),walked:s.p.distanceTo(from)}
  }}
}

test('an axis of an unknown device that rests at its end stop never steers by itself',()=>{
  for(const axes of [[0,0,-1,0],[0,1,0,0],[0,0,0,1]]){
    const device=rig('',axes),{turned,walked}=device.run(2)
    assert.equal(turned,0);assert.equal(walked,0);assert.equal(device.used,0)
  }
  // A trigger passes through the middle on its way to the other end.
  const trigger=rig('',[0,0,-1,0])
  trigger.run(.5)
  for(const u of [-.5,0,.6,1,.6,0,-.5,-1]){trigger.p.axes[2]=u;trigger.run(1/60)}
  assert.equal(trigger.run(2).turned,0)
  // The other stick and the buttons are free all along.
  trigger.p.axes[1]=-1
  assert.ok(trigger.run(1).walked>1)
})

test('a stick that was already pushed when an unknown device appeared works once it has been let go',()=>{
  const device=rig('',[1,0,0,0])
  assert.equal(device.run(.5).walked,0)
  device.p.axes[0]=0
  device.run(.4)
  device.p.axes[0]=1
  assert.ok(device.run(1).walked>1)
  // The standard layout names its axes, so there a push counts at once.
  assert.ok(rig('standard',[1,0,0,0]).run(1).walked>1)
})

test('a letter let go under Cmd, or behind the context menu, is not held for ever',()=>{
  const held=new Set(['KeyW','ShiftLeft'])
  assert.ok(!releaseKey(held,{key:'Shift',code:'ShiftLeft'}))
  assert.deepEqual([...held],['KeyW'])
  // macOS sends nothing for W while Cmd is down. Only Cmd reports back.
  assert.ok(releaseKey(held,{key:'Meta',code:'MetaLeft'}))
  const main=read('main.js')
  assert.match(main,/'keyup',e=>\{if\(releaseKey\(key,e\)\)clearKeys\(\)\}/)
  assert.match(main,/'contextmenu',\(\)=>\{if\(!document\.pointerLockElement\)clearKeys\(\)\}/)
})

test('prompts name the letter that is printed where the game listens',()=>{
  const bells='Echo the notes with [A], [S] and [D]'
  let learn=keycapLearner()
  const press=(code,key,more)=>learn({code,key,...more})
  try{
    // Nothing changes on the keyboards the prompts were written for.
    for(const [code,key] of [['KeyA','a'],['KeyW','W'],['KeyE','у'],['KeyQ','Dead'],['Digit1','&'],['Semicolon','m'],['KeyM','?']])
      assert.equal(press(code,key,{shiftKey:key==='?'}),false,key)
    assert.equal(label(bells),'Echo the notes with A, S and D')
    // One key gives a French keyboard away. All the others follow.
    assert.equal(press('KeyW','z'),true)
    assert.equal(label(bells),'Echo the notes with Q, S and D')
    assert.equal(label('[WASD] · Hold [Q] · Sound ([M]) · [Space] · [Esc] · [E]'),'ZQSD · Hold A · Sound (,) · Space · Esc · E')
    assert.equal(label(bells,'pad'),'Echo the notes with D-pad ←, ↓ and →')
    assert.equal(press('KeyQ','A',{shiftKey:true}),false)
    // Another layout in the middle of a game.
    assert.equal(press('KeyW','w'),true)
    assert.equal(label('[WASD] [Q] [M]'),'WASD Q M')
    for(const [code,key,text] of [['KeyE','.',",AOE ' ."],['KeyE','f','WARS Q F']]){
      setKeycaps();learn=keycapLearner()
      assert.equal(press(code,key),true)
      assert.equal(label('[WASD] [Q] [E]'),text)
    }
    // A cousin of a listed layout keeps what each key has said and settles.
    assert.equal(press('KeyG','g'),true)
    for(let i=0;i<3;i++)for(const [code,key] of [['KeyG','g'],['KeyS','r'],['KeyE','f']])assert.equal(press(code,key),false)
    assert.equal(label('[WASD] [G] [T]'),'WARS G G')
    assert.equal(press('KeyD','x',{ctrlKey:true}),false)
  }finally{setKeycaps()}
})

test('a new layout reaches every prompt that is already on the page, with its original text kept',()=>{
  const nodes=[]
  globalThis.document={body:{classList:{toggle(){}}},querySelectorAll:q=>q==='[data-prompt]'?nodes.filter(n=>n.dataset.prompt):[]}
  try{
    const node={dataset:{},textContent:''}
    nodes.push(node)
    writePrompt(node,'[A] / [D]  ·  Turn')
    setKeycaps({A:'Q',Q:'A'});showDevice('keys','',true)
    assert.equal(node.textContent,'Q / D  ·  Turn')
    assert.equal(node.dataset.prompt,'[A] / [D]  ·  Turn')
    // The same device again rewrites nothing.
    node.textContent='kept'
    assert.equal(showDevice('keys'),false)
    assert.equal(node.textContent,'kept')
  }finally{setKeycaps();delete globalThis.document}
})

test('a browser that knows the layout is asked once, and one that refuses changes nothing',async()=>{
  const windowWith=keyboard=>Object.assign(new EventTarget(),{navigator:{keyboard}})
  let changes=0
  try{
    for(const keyboard of [undefined,{},{getLayoutMap:()=>Promise.reject(Error('policy'))}]){
      watchKeycaps(windowWith(keyboard),()=>changes++)
      await new Promise(setImmediate)
    }
    assert.equal(changes,0);assert.equal(label('[WASD]'),'WASD')
    const win=windowWith({getLayoutMap:async()=>new Map([['KeyA','q'],['KeyQ','a'],['KeyW','z'],['KeyM',','],['KeyS','s'],['KeyD','ß']])})
    watchKeycaps(win,()=>changes++)
    await new Promise(setImmediate)
    assert.equal(changes,1);assert.equal(label('[WASD] [Q] [M]'),'ZQSD A ,')
    win.dispatchEvent(Object.assign(new Event('keydown'),{code:'KeyQ',key:'q'}))
    assert.equal(changes,2);assert.equal(label('[WASD] [Q]'),'WASD Q')
  }finally{setKeycaps()}
})

test('the list of controls follows the keyboard and starts with the words it always had',()=>{
  const page=read('page.html'),list=page.slice(page.indexOf('<dl class="keysOnly">'),page.indexOf('<dl class="padOnly">'))
  const rows=[...list.matchAll(/<dd(?: data-prompt="([^"]*)")?>([^<]*)<\/dd>/g)]
  assert.ok(rows.length>=13)
  for(const [,prompt,text] of rows){
    if(prompt)assert.equal(label(prompt),text)
    else assert.doesNotMatch(text,/\b[A-Z]\b|WASD/,text+' would name the wrong key on another keyboard')
  }
})

test('the system wish for less motion picks the Steady camera until the player chooses',()=>{
  let saved=null
  const file={getItem:()=>saved,setItem:(key,text)=>{saved=text}}
  assert.equal(viewSettings(()=>file,false).view.steady,false)
  const settings=viewSettings(()=>file,true)
  assert.equal(settings.view.steady,true)
  // An older or partial save without the choice follows the system as well.
  saved='{"high":false}'
  assert.deepEqual([viewSettings(()=>file,true).view.steady,viewSettings(()=>file,true).view.high],[true,false])
  for(const steady of [true,false]){
    saved=JSON.stringify({steady})
    for(const less of [true,false])assert.equal(viewSettings(()=>file,less).view.steady,steady)
  }
  // Restoring the defaults must not bring the motion back.
  const nodes={},el=id=>nodes[id]??={setAttribute(){}}
  settingsUI(el,settings,{levels:{},save(){}},()=>{},()=>{})
  nodes.steady.onclick()
  assert.equal(settings.view.steady,false)
  nodes.resetSettings.onclick()
  assert.equal(settings.view.steady,true)
  assert.equal(nodes.steady.textContent,'Camera · Steady')
  assert.equal(viewSettings(()=>{throw Error('blocked')},true).view.steady,true)
})

test('a held direction takes a volume slider from end to end in about two seconds',()=>{
  const p={mapping:'standard',id:'',axes:[0,0,0,0],buttons:Array.from({length:16},()=>({value:0,pressed:false}))}
  const slider=(value,step,min)=>({type:'range',step:String(step),value,dispatchEvent(){},
    stepDown(n=1){this.value=Math.max(min,this.value-n*step)},stepUp(n=1){this.value=Math.min(100,this.value+n*step)}})
  for(const [control,limit] of [[slider(90,1,0),2700],[slider(100,5,35),1900]]){
    const pad=createPad(()=>[p]);let now=0
    p.buttons[14].pressed=false;pad.poll(now);p.buttons[14].pressed=true
    const end=control.step==='5'?35:0
    while(control.value>end&&now<20000)if(pad.poll(now+=1000/60).direction===14)adjust(control,-1)
    assert.ok(now<limit,control.step+' took '+now)
    assert.equal(control.value,end)
  }
  const fine=slider(63,1,0)
  adjust(fine,1);assert.equal(fine.value,68)
  const coarse=slider(60,5,35)
  adjust(coarse,-1);assert.equal(coarse.value,55)
})

test('story lines and answers are read out like the lines in a shop',()=>{
  const page=read('page.html'),tag=id=>page.match(new RegExp('<\\w+ id="'+id+'"[^>]*>'))[0]
  for(const id of ['phrase','service','note','lunaLine'])assert.match(tag(id),/aria-live="polite"/,id)
  assert.match(tag('fieldReply'),/aria-live="polite"|role="status"/)
  // The panel around them holds the beat needle, which moves every frame.
  assert.doesNotMatch(tag('encounter'),/aria-live|role="(status|alert)"/)
})

test('a window that is narrow and low, as at 200% zoom, spends its height on the journal entries',()=>{
  const css=read('journal.css'),at=css.indexOf('@media(max-width:720px) and (max-height:480px){')
  assert.ok(at>0)
  const block=css.slice(at,css.indexOf('\n}',at))
  const rule=selector=>block.split('\n').find(line=>line.trim().startsWith(selector+'{'))??''
  assert.match(rule('#folio #foxSky'),/display:none/)
  assert.match(rule('#folio #chapters'),/flex-wrap:nowrap.*overflow-x:auto/)
  // Only the picture and one key hint give way. Everything else stays.
  assert.equal(block.match(/display:none/g).length,2)
  assert.match(block,/#hud footer>span:has\(\[data-prompt="\[T\]"\]\)\{display:none\}/)
  // The hint it drops can still be found in the list of controls.
  assert.match(read('page.html'),/<dt>Face marker · map<\/dt>/)
})

test('the shoulder buttons reach every page of the pause menu',()=>{
  const shown=[],nodes={},names=['controlsTab','settingsTab','creditsTab']
  const el=id=>nodes[id]??={id,hidden:id!=='overlay'}
  let at=0
  el('mapCursor').hidden=true
  el('optionsTabs').children=names.map((id,i)=>Object.assign(el(id),{getAttribute:()=>String(i===at),click(){at=i;shown.push(id)},focus(){}}))
  el('journal').hidden=true
  const menu=padMenu(el,{leave(){},pickAt(){}})
  const press=pressed=>menu.update({pressed,direction:-1,lookX:0,lookY:0},.016)
  for(let i=0;i<3;i++)press(buttons.rightShoulder)
  press(buttons.leftShoulder)
  assert.deepEqual(shown,['settingsTab','creditsTab','controlsTab','creditsTab'])
})
