// Two pairs of hands for the stage of stage.mjs. The calm ones follow the
// marker and answer what they are asked, so they can finish any night that
// can be finished. The restless ones press, click and close whatever they
// find. Both only use what a player has: keys, buttons, a pad and a window.
import assert from 'node:assert/strict'
import {visitGoal} from '../src/visits.js'
import {nextGoal} from '../src/progress.js'
import {beatCenter,melody,needle} from '../src/voyage.js'
import {prisms} from '../src/almanac.js'
import {phrases} from '../src/journey.js'
import {inn} from '../src/places.js'
import {districts,shore} from '../src/land.js'
import {cityOf,islandAt} from '../src/isles.js'
import {conversations,heard} from '../src/luna.js'

const note=['KeyA','KeyS','KeyD'],flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const spots={host:[0,-1.9],guest:[2.4,1.6],left:[-3.3,0],right:[3.3,0],back:[-3.3,-3.2],exit:[0,4.6]}
export function dice(seed){
  return ()=>{seed=seed+0x6d2b79f5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}
}

// Everything that can lie over the game, closed in the way it says itself.
export function open(g){
  const s=g.player,{d}=g
  return !g.el('title').hidden?'title':d.photo.open?'photo':!g.el('journal').hidden?'journal':!g.el('overlay').hidden?'map':
    s.voyage.panel?'panel':s.visits.dialog?'dialog':['choose','music'].includes(s.quest.stage)?s.quest.stage:s.aim?'aim':''
}
const shut={title:'Space',photo:'Escape',journal:'KeyJ',map:'Escape',panel:'KeyX',dialog:'KeyX',choose:'KeyX',music:'KeyX',aim:'KeyX'}
export function clear(g){
  for(let i=0;;i++){
    if(!g.el('title').hidden)g.run(.8)
    const what=open(g)
    if(!what&&!g.d.wipe.busy)return
    // A key pressed under the star still counts when it opens.
    if(!what){assert.ok(g.until(()=>!g.d.wipe.busy||open(g),8),'a star that never opens');g.frame();continue}
    assert.ok(i<8,'nothing closes the '+what)
    g.tap(shut[what])
  }
}
// Let go of every key, and put the pad away.
export function release(g){
  for(const code of [...g.held])g.up(code)
  g.page.pads=[]
}
// Stand somewhere, as after a walk. Nobody can walk out of a shop, a train or
// a panel, or over the sea between the islands.
export function walk(g,p){
  const s=g.player
  if(s.room||s.quest.trip||open(g)||!(shore(p.x,p.z)<=1||islandAt(p.x,p.z))||islandAt(p.x,p.z)!==cityOf(s.last))return false
  if(s.ride)g.until(()=>!s.ride,20)
  const {post}=s.visits,{run}=s.voyage
  s.restore(p.x,p.z,s.yaw);g.frame()
  return s.visits.post===post||s.voyage.run===run
}

// One sensible deed. Returns what it was.
export function step(g){
  const s=g.player,q=s.quest,a=s.visits,tap=(...x)=>g.tap(...x),E=()=>tap('KeyE')
  if(['title','photo','journal','map','aim'].includes(open(g))){clear(g);return 'closed'}
  if(g.d.wipe.busy){g.run(1);return 'wipe'}
  if(q.trip){g.until(()=>!q.trip,60);assert.equal(q.trip,null,'a train that never arrives');return 'ride'}
  if(s.ride||!s.ground){assert.ok(g.until(()=>s.ground&&!s.ride,20),'never lands');return 'land'}
  if(s.voyage.panel){panel(g);return 'panel'}
  if(a.dialog){bench(g);return 'dialog'}
  if(q.stage==='choose'){
    E();return 'berth'
  }
  if(q.stage==='music'){
    g.until(()=>!q.playing,20)
    if(q.stage==='music')tap(note[phrases[q.round][q.progress]])
    return 'music'
  }
  if(s.room){
    const {id}=s.room
    if(a.done.has(id)){
      const goal=nextGoal(s)
      tap(!a.post&&goal.label===s.room.name&&/letter/.test(goal.hint)?'KeyP':'KeyB')
      return 'leave'
    }
    s.p.set(spots[a.target][0],0,spots[a.target][1]);g.frame();E();return 'station'
  }
  if(a.post){const p=a.post.route[a.post.index];walk(g,p);return 'post'}
  if(s.voyage.run){
    const r=s.voyage.run,i=r.index
    s.p.copy(r.path[i]);g.until(()=>s.voyage.run!==r||r.index>i,12);return 'run'
  }
  a.pin=null
  const {p,label,hint=''}=nextGoal(s)
  if(q.stage==='lead'){walk(g,visitGoal(s).p);E();return 'moor'}
  if(q.stage==='docking'||q.stage==='arrival'&&flat(q.inn,p)>.1){g.run(1);return 'inn'}
  const here=conversations.find(m=>m.p.distanceTo(p)<.01&&!heard(s.luna,m))
  if(q.stage==='open'&&/shortcut|sky ring/.test(hint)){leap(g,/ring/.test(hint));return 'leap'}
  if(p===q.inn||label===inn.name){
    walk(g,{x:q.inn.x+2.9,z:q.inn.z})
    if(q.stage==='open'&&!/festival/.test(hint))tap('KeyB')
    else E()
    return 'inn'
  }
  walk(g,p)
  if(here){tap('KeyL');for(let i=0;i<8&&s.luna.chat;i++)tap('KeyL')}
  else{g.run(.7);E()}
  return label
}
function bench(g){
  const s=g.player,d=s.visits.dialog
  if(d.kind==='pick')g.tap(note[d.answer])
  else if(d.kind==='trace')g.tap(note[d.pattern[d.index]])
  else if(d.kind==='dial')g.tap(d.hour===d.answer?'KeyE':'KeyD')
  else{
    if(d.kind==='time')assert.ok(g.until(()=>Math.abs(d.needle-d.center)<.08,30,1000/60),'the needle never swings back')
    g.tap('KeyE')
  }
}
function panel(g){
  const s=g.player,d=s.voyage.panel,{kind}=d
  // A key from before may only count now and close it.
  const gone=()=>s.voyage.panel!==d
  // Cato already points to the line that the marker needs.
  if(d.lines||kind==='return'||kind==='rail')g.tap('KeyE')
  else if(kind==='door')g.tap(note[d.door.answer])
  else if(kind==='gears')g.tap(note[d.hands.findIndex(h=>h)])
  else if(kind==='beats'){
    const {index}=d
    assert.ok(g.until(()=>gone()||Math.abs(needle(d)-beatCenter(index))<.05,30,1000/60))
    if(!gone())g.tap('KeyE')
  }else if(kind==='prism')g.tap(s.voyage.prisms[d.i]===prisms[d.i].target?'KeyE':'KeyD')
  else if(kind==='song'){
    assert.ok(g.until(()=>gone()||!d.listen,20))
    if(!gone())g.tap(note[melody[d.round].at(-1-d.index)])
  }else throw Error('No hand for '+kind)
}
function leap(g,ring){
  const s=g.player,from=districts[1].p,to=districts[5].p
  walk(g,from)
  g.d.shot.cut(Math.atan2(to.x-s.p.x,to.z-s.p.z),.2)
  g.down('KeyQ');g.frame()
  if(ring)for(const k of ['KeyA','KeyD']){
    g.down(k);for(let i=0;i<120&&!s.aim?.aligned;i++)g.frame(1000/60)
    g.up(k);if(s.aim?.aligned)break
  }
  g.up('KeyQ');g.frame();g.until(()=>!s.ride,20)
}

// ---- The restless pair ----
const codes=['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','KeyX','KeyC','KeyB','KeyP','KeyL','KeyR','KeyT','KeyF','KeyG','KeyJ','KeyM','KeyH','KeyV','Space',
  'ShiftLeft','Escape','Enter','NumpadEnter','Tab','Digit1','Digit2','Digit3','Numpad2','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Backspace','KeyK','F5']
// Starting over is a question of its own, see save-robust.test.mjs.
const never=new Set(['beginAdventure','earlierAdventure'])
const rest=()=>({id:'Xbox 360 Controller',index:0,connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))})
export function mischief(g,r){
  const pick=list=>list[Math.floor(r()*list.length)],{page}=g
  const does={
    tap(){g.tap(pick(codes))},
    // Two or three keys inside one tick.
    chord(){const some=[pick(codes),pick(codes),pick(codes)];for(const c of some)g.down(c);g.frame(pick([1,8,17,50]));for(const c of some)g.up(c)},
    hold(){const c=pick(codes);g.down(c);g.run(r()*1.5,pick([8,17,50]));if(r()<.7)g.up(c)},
    act(){g.tap('KeyE')},leave(){g.tap(pick(['KeyX','KeyB','Escape']))},
    wait(){g.run(r()*3)},stall(){g.frame(pick([0,.5,250,4000]))},
    click(){
      const all=page.document.body.querySelectorAll('button,summary').filter(b=>b.shown&&!b.disabled&&!never.has(b.id))
      if(all.length)g.click(pick(all));g.frame()
    },
    choose(){
      const all=page.document.body.querySelectorAll('select,input').filter(b=>b.shown&&!b.disabled)
      if(!all.length)return
      const c=pick(all)
      if(c.tag==='select')c.selectedIndex=Math.floor(r()*c.options.length)
      else if(c.type==='checkbox'){c.click();return}
      else c.value=r()*200
      page.send(c,{type:'input'});page.send(c,{type:'change'});g.frame()
    },
    look(){g.d.shot.turn(r()*4-2,r()-.5);g.frame()},
    wheel(){g.canvas.onwheel({deltaY:r()*800-400,preventDefault(){}});g.frame()},
    // Another window opens in the middle of a stride.
    blur(){if(r()<.6){g.down(pick(['KeyW','KeyA','KeyS','KeyD','ShiftLeft']));g.run(.2)}g.blur();if(r()<.5)g.run(r());g.focus()},
    hide(){g.hide();if(r()<.5)g.frame(5000);g.hide(false);g.frame()},
    resize(){g.resize(pick([320,390,1280,1920,3840]),pick([240,568,844,720,2160]));g.frame()},
    pad(){
      if(!page.pads.length){page.pads=[rest()];page.fire(g.win,'gamepadconnected');g.frame();return}
      if(r()<.12){page.pads=[];page.fire(g.win,'gamepaddisconnected');g.frame();return}
      const p=rest(),b=Math.floor(r()*16)
      p.buttons[b]={pressed:true,value:1}
      if(r()<.3)p.buttons[Math.floor(r()*16)]={pressed:true,value:1}
      p.axes=[r()<.4?r()*2-1:0,r()<.4?r()*2-1:0,r()<.2?r()*2-1:0,r()<.2?r()*2-1:0]
      page.pads=[p];g.run(r()*.5);page.pads=[rest()];g.frame()
    },
    dark(){g.lose();g.run(r());if(r()<.3)g.tap(pick(codes));g.recover();g.frame()},
    close(){page.fire(g.win,'pagehide');g.frame()},
    clearly(){clear(g)},
    // A few that chance alone would seldom find.
    camera(){g.tap('KeyV');if(r()<.5)g.tap(pick(['KeyL','KeyN','KeyT','KeyF','KeyH']));g.tap('Enter');if(r()<.5)g.tap('Escape')},
    wake(){g.down('KeyQ');g.frame();if(r()<.5)does.look();if(r()<.3)does[pick(['act','blur','leave','tap','resize'])]();g.run(r());g.up('KeyQ');g.frame()},
    home(){if(g.el('overlay').hidden)g.tap('Escape');if(g.el('home').shown)g.click('home');g.frame()},
    travel(){
      g.tap('KeyJ')
      if(!g.el('journal').hidden)g.click(g.el('chapters').children[4])
      const all=g.el('records').querySelectorAll('button').filter(b=>b.shown&&!b.disabled)
      if(all.length)g.click(pick(all));g.frame()
    }
  }
  const often=['tap','tap','tap','act','act','leave','chord','chord','hold','click','click','choose','look','wait','blur','pad','pad','camera','wake','travel',...Object.keys(does)]
  const name=pick(often)
  does[name]()
  return name
}

const has=(a,b)=>[...a].every(x=>b.has(x))
// Looks over the player's shoulder: nothing earned may go, nothing may be
// said or drawn that is not a number, and the picture has to stay in place.
export function witness(g){
  const seen={}
  const take=()=>{
    const s=g.player
    return {earned:new Set(s.journal.earned.keys()),marks:new Set(s.voyage.marks),memories:new Set(s.luna.memories),postcards:new Set(s.luna.postcards),
      done:new Set(s.visits.done),sent:new Set(s.visits.best.keys()),rings:s.rings,finale:s.quest.finale,stage:s.voyage.stage,unlocked:s.unlocked,trip:s.quest.roundTrip,
      orders:new Map([...s.visits.orders].map(([id,o])=>[id,o.progress])),links:s.links.length,best:s.voyage.best,times:new Map(s.visits.best)}
  }
  Object.assign(seen,take())
  return where=>{
    const s=g.player,now=take(),{camera}=g.d
    for(const k of ['earned','marks','memories','postcards','done','sent'])assert.ok(has(seen[k],now[k]),where+' lost something of '+k)
    for(const k of ['rings','finale','stage','unlocked','trip','links'])assert.ok(now[k]>=seen[k],where+' lost '+k+' '+seen[k]+' '+now[k])
    for(const [id,n] of seen.orders)assert.ok(now.done.has(id)||now.orders.get(id)>=n,where+' lost an order')
    for(const [id,t] of seen.times)assert.ok(now.times.get(id)<=t,where+' lost a best time')
    if(seen.best)assert.ok(now.best<=seen.best,where)
    Object.assign(seen,now)
    const numbers={p:s.p.toArray(),vel:s.vel.toArray(),pose:[s.yaw,s.bank,s.sprint,s.impact],eye:camera.position.toArray(),turn:camera.quaternion.toArray(),
      lens:[camera.fov,camera.aspect],inn:s.quest.inn.toArray(),clock:[s.quest.travel,s.visits.post?.elapsed??0,s.voyage.run?.time??0],shot:[g.d.shot.shown,g.d.shot.pitch]}
    for(const [k,list] of Object.entries(numbers))assert.ok(list.every(Number.isFinite),where+' '+k+' '+list)
    assert.ok(s.room||s.p.y>-3&&s.p.y<80,where+' height '+s.p.y)
    assert.deepEqual(g.warnings,[],where)
    const text=g.page.document.body.textContent
    assert.doesNotMatch(text,/NaN|undefined|Infinity|\[object|\bnull\b/,where)
  }
}
