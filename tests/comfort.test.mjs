import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {registerHooks} from 'node:module'
import {Group,PerspectiveCamera,Scene,Vector3} from 'three'
import {breath,calm,follow,lessMotion} from '../src/comfort.js'
import {createPlayer} from '../src/motion.js'
import {installVisits} from '../src/visits.js'
import {newJournal} from '../src/progress.js'
import {buttons} from '../src/bindings.js'
import {holdTab,nearest,waiting} from '../src/pad-menu.js'
import {createTitle} from '../src/title.js'
import {adventureUI} from '../src/adventure.js'
import {saveKey} from '../src/save.js'
import {photoMode} from '../src/photo.js'
import {createWipe,rest} from '../src/wipe.js'
import {footOver,hudUI} from '../src/hud-ui.js'
import {footpath,gale} from '../src/wind.js'
import {createDirector} from '../src/director.js'
import {lighting} from '../src/light.js'
import {shops} from '../src/places.js'

// The sky and the effects as in the game, but without their pictures.
const paint=new Proxy({},{get:(o,k)=>o[k]??(()=>paint)})
globalThis.document={createElement:()=>({getContext:()=>paint})}
const pictures=registerHooks({load:(url,context,next)=>url.endsWith('.png')?{format:'module',source:'export default ""',shortCircuit:true}:next(url,context)})
const {shootingStar}=await import('../src/sky.js')
const {horizonLife,shows}=await import('../src/horizon-life.js')
const {sparkPool,recipes}=await import('../src/fx.js')
const {magic}=await import('../src/magic.js')
const {sightLine}=await import('../src/interiors.js')
pictures.deregister()
const read=path=>readFileSync(new URL('../src/'+path,import.meta.url),'utf8')

// The two settings, as the system and the game would answer.
const wish={matches:false},view={steady:false}
let asked=0
globalThis.matchMedia=query=>{asked++;assert.equal(query,'(prefers-reduced-motion: reduce)');return wish}
follow(view)
function mood(steady,less){view.steady=steady;wish.matches=less}
const moods=[[false,false],[true,false],[false,true]]

// Just enough of a page to follow the focus through it.
function page(){
  const at={now:null},events={}
  const node=(id='',tagName='DIV')=>{
    const classes=new Set(),n={id,tagName,style:{},dataset:{},hidden:false,disabled:false,tabIndex:0,value:'0',children:[],shown:[],
      classList:{add:c=>classes.add(c),remove:c=>classes.delete(c),toggle(c,on){on?classes.add(c):classes.delete(c)},contains:c=>classes.has(c)},
      setAttribute(k,x){n[k]=x},append(...all){n.children.push(...all);for(const c of all)if(c?.id)nodes.set(c.id,c)},replaceChildren(...all){n.children=all},insertBefore(){},remove(){},
      contains:x=>!!x&&(x===n||n.children.some(c=>c.contains?.(x))),querySelectorAll:()=>n.stops??[],querySelector:()=>node(),
      getClientRects:()=>n.hidden?[]:[1],getBoundingClientRect:()=>n.box??{left:0,top:0,right:0,bottom:0,width:0,height:0},
      focus(){at.now=n},blur(){if(at.now===n)at.now=null},click(){n.onclick?.()},addEventListener(){},
      animate(frames,options){const a={frames,options,playState:'running',cancel(){a.playState='idle'}};n.shown.push(a);return a},
      getContext:()=>paint,toBlob(){}}
    let words=''
    Object.defineProperty(n,'textContent',{configurable:true,get:()=>words,set(x){words=String(x)}})
    return n
  }
  const nodes=new Map(),el=id=>{if(!nodes.has(id))nodes.set(id,node(id));return nodes.get(id)}
  Object.assign(globalThis,{innerWidth:1280,innerHeight:720,devicePixelRatio:1,addEventListener:(k,f)=>{events[k]=f},
    document:{body:node('body'),documentElement:node('html'),createElement:tag=>node('',tag.toUpperCase()),createTextNode:x=>({textContent:x}),get activeElement(){return at.now}}})
  return {el,node,at,events}
}
const tab=(target,shiftKey=false)=>({code:'Tab',key:'Tab',target,shiftKey,held:false,preventDefault(){this.held=true}})

test('one small module answers for both settings, at once and everywhere',()=>{
  mood(false,false);assert.deepEqual([calm(),lessMotion(),breath()],[false,false,1])
  // The camera is a choice about the picture. The panels go on as they were.
  mood(true,false);assert.deepEqual([calm(),lessMotion()],[true,false]);assert.ok(breath()>.2&&breath()<.7)
  // The wish of the system covers both, whatever the camera is set to.
  mood(false,true);assert.deepEqual([calm(),lessMotion()],[true,true])
  for(let i=0;i<50;i++)calm()
  assert.equal(asked,1,'asks the browser once and reads its live answer')
  for(const file of readdirSync(new URL('../src/',import.meta.url)).filter(f=>f.endsWith('.js')&&f!=='comfort.js'))
    assert.doesNotMatch(read(file),/matchMedia\s*\??\.?\(|prefers-reduced-motion/,file)
})

test('a calm sky is slower and softer, and never empty',()=>{
  const night=[]
  for(const m of moods){
    mood(...m)
    let seen=0,brightest=0,fastest=0,last=null
    for(let t=0;t<400;t+=1/30){
      const star=shootingStar(t)
      if(!star||star.age<0||star.age>=1){last=null;continue}
      const gone=star.way*(1-(1-star.age)**2)
      if(last!==null)fastest=Math.max(fastest,(gone-last)*30)
      last=gone;seen++;brightest=Math.max(brightest,star.power)
    }
    night.push({seen,brightest,fastest})
  }
  const [lively,...still]=night
  for(const s of still){
    assert.ok(s.seen>lively.seen*2,'the star is still there, and for longer')
    assert.ok(s.fastest<lively.fastest*.2);assert.ok(s.brightest<lively.brightest*.7)
  }
  // Fireworks open at half the pace and just over half the light.
  const parent=new Group(),updates=[]
  horizonLife(parent,updates,[{x:200,y:20,z:0}])
  let sky;parent.traverse(o=>{if(o.name==='Horizon · fireworks')sky=o})
  const show=t=>{for(const f of updates)f(t,new PerspectiveCamera(),0);const {age,power}=sky.material.uniforms;return {on:sky.visible,age:age.value,power:power.value}}
  mood(false,false);const a=show(shows.every+4);mood(true,false);const b=show(shows.every+4)
  assert.ok(a.on&&b.on);assert.ok(Math.abs(b.age-a.age/2)<1e-6);assert.ok(b.power<a.power*.7&&b.power>.3)
  // The slower show is over before the next one begins.
  assert.equal(show(shows.every*2-.1).on,false)
})

test('calm air still breathes, sparks still rise, and both hold back',()=>{
  const player={p:new Vector3(1,0,2),vel:new Vector3(),ground:true}
  const step=footpath(),push=()=>{step(1,1/60,player);return gale.value.y}
  mood(false,false);const full=push();mood(true,false);const mild=push();mood(false,true)
  assert.equal(push(),mild);assert.ok(mild>.2*full&&mild<.7*full,'reads the setting at every step')
  // The same spark, thrown the same way: place, start, speed, life and light.
  const [lively,...soft]=moods.map(m=>{
    mood(...m)
    const {put,data}=sparkPool(new Group(),4);put(recipes.mote,0,1,0,3,4,0)
    return {speed:Math.hypot(data[4],data[5],data[6]),life:data[7],light:data[15]}
  })
  for(const x of soft){
    assert.ok(x.speed>.3*lively.speed&&x.speed<.7*lively.speed);assert.ok(x.life>lively.life);assert.ok(x.light>.4*lively.light&&x.light<.8*lively.light)
  }
})

test('nothing the player can hammer makes the whole picture flash',()=>{
  // A door key pressed ten times a second, against a clock of our own.
  for(const plain of [false,true]){
    const {node}=page(),veil=node();let time=0,dark=[]
    veil.ownerDocument={createElement:()=>node(),defaultView:{innerWidth:1280,innerHeight:720}}
    const wipe=createWipe(veil,{plain:()=>plain,now:()=>time})
    for(;time<4000;time+=10){
      if(!wipe.covering)wipe.reveal(()=>null)
      if(time%100===0&&!wipe.covering&&!wipe.fresh){wipe.cut('door',{x:1,y:1});dark.push(time)}
    }
    assert.ok(dark.length>5,'the door still answers')
    for(const from of dark)assert.ok(dark.filter(t=>t>=from&&t<from+1000).length<=3)
  }
  assert.ok(rest>=1000/3)
  // Every key that goes through a door waits for it.
  const guard=read('main.js').match(/if\(wipe\.fresh&&\[([^\]]+)\]/)[1]
  for(const key of ['KeyB','KeyR','KeyE','Enter'])assert.ok(guard.includes("'"+key+"'"),key)
  // Wide bursts of light. The fourth in one second is a handful of sparks.
  mood(false,false)
  const s=createPlayer();installVisits(s);s.journal=newJournal()
  const fx=magic(new Group()),{put}=fx.sparks,at=new Vector3(0,1,0),wide=[]
  let thrown=0
  fx.sparks.put=(...a)=>{thrown++;return put(...a)}
  for(let i=0;i<180;i++){
    fx.update(i/60,1/60,s);thrown=0
    if(i%8===0){fx.burst(at,150,0xffd76b,7);assert.ok(thrown>=20,'never nothing at all');if(thrown>40)wide.push(i)}
  }
  assert.ok(wide.length>=6)
  for(const from of wide)assert.ok(wide.filter(i=>i>=from&&i<from+60).length<=3,String(wide))
  // What belongs to one moment stays whole: an order, a goal and a level.
  for(let i=0;i<70;i++)fx.update(4+i/60,1/60,s)
  for(let i=0;i<5;i++){thrown=0;fx.burst(at,60);assert.equal(thrown,60)}
})

test('a row of quick pictures shares one glint, and a calm glint is a glow',()=>{
  const {el}=page(),camera=new PerspectiveCamera(),player=createPlayer()
  installVisits(player)
  const canvas={width:64,height:36,after(){},parentNode:null},free={target:new Vector3(),yaw:0,pitch:.2,distance:4}
  let plain=false
  const photo=photoMode({el,camera,player,canvas:()=>canvas,parts:()=>[],sound(){},redraw(){},plain:()=>plain,world:{subject:()=>({...free,focus:free.target})},changed(){}})
  photo.enter()
  const snap=()=>{photo.key({code:'KeyP',preventDefault(){},target:null});photo.step(1/60)},{shown}=el('photoGlint')
  for(let i=0;i<8;i++)snap()
  assert.equal(shown.length,1)
  shown[0].playState='finished';plain=true;snap()
  assert.equal(shown.length,2)
  const peak=a=>Math.max(...a.frames.map(f=>f.opacity))
  assert.ok(peak(shown[1])>0&&peak(shown[1])<peak(shown[0])*.5);assert.ok(shown[1].options.duration>shown[0].options.duration)
  // The panel holds the focus and Tab, also when it is put away.
  const root=el('photo'),{at}={at:document}
  root.stops=[el('photoLookBack'),el('photoClose')]
  assert.equal(at.activeElement,root)
  let e=tab(root);photo.key(e);assert.ok(e.held);assert.equal(at.activeElement,el('photoLookBack'))
  e=tab(el('photoClose'));photo.key(e);assert.equal(at.activeElement,el('photoLookBack'))
  photo.key({code:'KeyH',preventDefault(){},target:null})
  assert.ok(el('photoBar').hidden);assert.equal(at.activeElement,root)
  photo.key(tab(root));assert.equal(el('photoBar').hidden,false)
})

test('Tab goes round inside the open panel and comes in from anywhere',()=>{
  const {node,at}=page(),root=node('root'),stops=[node('a'),node('b'),node('c')]
  root.stops=[...stops,Object.assign(node('gone'),{hidden:true}),Object.assign(node('off'),{disabled:true}),Object.assign(node('script'),{tabIndex:-1})]
  const go=(from,back)=>{at.now=from;const e=tab(from,back);holdTab(root,e);return [e.held,at.now?.id]}
  assert.deepEqual(go(stops[0]),[false,'a'],'the browser itself moves on in the middle')
  assert.deepEqual(go(stops[2]),[true,'a']);assert.deepEqual(go(stops[0],true),[true,'c'])
  assert.deepEqual(go(document.body),[true,'a']);assert.deepEqual(go(document.body,true),[true,'c'])
  root.stops=[];assert.deepEqual(go(document.body),[false,'body'])
})

test('Left and Right keep to their row, and Down does not step over a list that has scrolled',()=>{
  const box=(left,top,width,height)=>({left,top,width,height})
  // A checkbox, the list of button names beside it and a wide button below.
  assert.equal(nearest([box(140,844,120,20),box(477,838,90,29),box(125,889,210,34)],0,15),1)
  // Nothing beside it: the closest thing on that side will do.
  assert.equal(nearest([box(125,159,85,34),box(648,577,400,40)],0,15),1)
  const list=box(400,250,700,380),row=waiting(box(1074,3600,80,34),list),before=waiting(box(1074,-721,80,34),list)
  const done=box(1098,166,50,26),foot=box(664,650,130,30)
  assert.equal(nearest([done,row,foot],0,13),1,'the list comes before the footer')
  assert.equal(nearest([box(1074,419,80,34),before,done],0,12),1,'and the rows above before the filter')
  // Rows out of sight keep their order, and one in sight stays where it is.
  assert.ok(waiting(box(0,4000,80,34),list).top>row.top);assert.ok(waiting(box(0,-900,80,34),list).top<before.top)
  const seen=box(1074,300,80,34);assert.equal(waiting(seen,list),seen)
})

test('a controller walks between the two buttons of the title and presses either',()=>{
  const make=()=>{
    const {el,at}=page(),player=createPlayer(),told=[]
    installVisits(player);player.journal=newJournal()
    const title=createTitle(el,{player,begin(){told.push('begin');title.close()},settings:()=>told.push('settings'),plain:()=>true})
    return {el,at,title,told}
  }
  const {el,at,title,told}=make()
  title.show(true);assert.equal(at.now,el('titleStart'))
  const pad=(pressed,direction=-1)=>title.pad({pressed,direction})
  assert.equal(pad(0),true);assert.equal(at.now,el('titleStart'),'a stick that is only touched does nothing')
  assert.equal(pad(buttons.down,13),true);assert.equal(at.now,el('titleSettings'));assert.deepEqual(told,[])
  assert.equal(pad(buttons.confirm),true);assert.deepEqual(told,['begin','settings'])
  // Any other button begins, and so does the first one of a new player.
  const again=make();again.title.show(true);assert.equal(again.title.pad({pressed:buttons.confirm,direction:-1}),false)
  const fresh=make();fresh.title.show(false);assert.equal(fresh.at.now,fresh.el('title'));assert.equal(fresh.title.pad({pressed:buttons.down,direction:13}),false)
})

test('Escape answers an open question before it closes the menu',()=>{
  const {el,at}=page(),file=new Map([[saveKey,'{}']]),storage={getItem:k=>file.get(k)??null,setItem:(k,x)=>file.set(k,x),removeItem:k=>file.delete(k)}
  const adventure=adventureUI(el,{storage:()=>storage,flush(){},reload(){}})
  assert.equal(adventure.back(),false)
  const [,start,ask]=el('adventure').children,[,stay]=ask.children
  start.onclick();assert.equal(ask.hidden,false);assert.equal(at.now,stay)
  assert.equal(adventure.back(),true);assert.equal(ask.hidden,true);assert.equal(at.now,start);assert.equal(adventure.back(),false)
  // Closing the menu another way leaves no question behind, and no focus.
  start.onclick();el('overlay').hidden=true;at.now=null
  assert.equal(adventure.back(),false);assert.equal(ask.hidden,true);assert.equal(at.now,null)
  assert.match(read('main.js'),/code==='Escape'&&pause&&!repeat&&adventure\.back\(\)/)
})

test('the objective is read out once when it changes, not at every step',t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  const {el}=page(),watch=new Map(),player=createPlayer();installVisits(player)
  globalThis.MutationObserver=class{constructor(f){this.f=f}observe(n){watch.set(n.id,this.f)}}
  const heard=[],said=el('said')
  let words='';Object.defineProperty(said,'textContent',{get:()=>words,set(x){words=x;heard.push(x)}})
  el('title').hidden=true
  hudUI(el,player)
  const say=text=>{el('task').textContent=text;watch.get('task')()}
  say('Find Pip');for(let i=0;i<30;i++){say('Find Pip');t.mock.timers.tick(100)}
  assert.deepEqual(heard,['Find Pip'])
  // Prompts that only flash past a door are left out, and a count is not news.
  say('[E] Enter');t.mock.timers.tick(300);say('Three to go · 3');t.mock.timers.tick(1000);say('Three to go · 2');t.mock.timers.tick(2000)
  assert.deepEqual(heard,['Find Pip','Three to go · 3'])
  // Nothing talks over the title.
  el('title').hidden=false;say('Later');t.mock.timers.tick(3000);assert.equal(heard.length,2)
  el('title').hidden=true;t.mock.timers.tick(1000);assert.equal(heard.at(-1),'Later')
})

test('the marker makes way for a card only when it would touch it',()=>{
  const card={getBoundingClientRect:()=>({left:400,right:800,top:20,bottom:130})}
  assert.equal(footOver(card,600,90),130);assert.equal(footOver(card,330,90),130);assert.equal(footOver(card,200,90),0);assert.equal(footOver(card,1000,90),0)
})

test('every panel is a dialog with a name, and nothing that runs by itself is read out',()=>{
  const html=read('page.html'),tag=id=>html.match(new RegExp('<\\w+[^>]* ?id="'+id+'"[^>]*>'))?.[0]??assert.fail(id)
  for(const id of ['title','overlay','journal','photo']){
    assert.match(tag(id),/role="dialog"/,id);assert.match(tag(id),/aria-modal="true"/,id);assert.match(tag(id),/aria-label(ledby)?="/,id)
  }
  for(const m of html.matchAll(/aria-(?:labelledby|describedby)="([^"]+)"/g))for(const id of m[1].split(' '))tag(id)
  // A slider says its own value. Its written number and the clock keep quiet.
  for(const id of ['lookPercent','padPercent','photoMm','photoDegrees'])assert.match(tag(id),/aria-live="off"/,id)
  for(const id of ['errandTime','task','tag','region'])assert.doesNotMatch(tag(id),/aria-live="(polite|assertive)"|role="(status|alert)"/,id)
  assert.match(tag('said'),/role="status"/)
  // Every control has words of its own, a label around it or one that points to it.
  const labels=new Set([...html.matchAll(/<label for="(\w+)"/g)].map(m=>m[1])),body=html.slice(html.indexOf('<body'))
  for(const m of body.matchAll(/<button([^>]*)>([\s\S]*?)<\/button>/g))
    assert.ok(/aria-label="[^"]+"/.test(m[1])||m[2].replace(/<svg[\s\S]*?<\/svg>|<[^>]+>|[‹›×]/g,'').trim().length>1||/data-aria="/.test(m[1]),m[0].slice(0,120))
  for(const m of body.matchAll(/<(input|select)([^>]*)>/g)){
    const id=m[2].match(/id="(\w+)"/)?.[1],before=body.slice(0,m.index)
    assert.ok(/aria-label/.test(m[2])||labels.has(id)||before.lastIndexOf('<label')>before.lastIndexOf('</label>'),m[0])
  }
  assert.match(read('main.js'),/domElement\.tabIndex=-1|tabIndex:-1|tabIndex=-1/)
  // The picture comes first on the page, so Tab goes from it to the buttons.
  assert.match(read('main.js'),/document\.body\.prepend\(renderer\.domElement\)/)
})

test('ink on paper and light on lacquer keep 4.5 to 1, and every size follows the text setting',()=>{
  const lin=c=>(c/=255)<=.04045?c/12.92:((c+.055)/1.055)**2.4
  const lum=hex=>{const [r,g,b]=[1,3,5].map(i=>parseInt((hex.length===4?'#'+[...hex.slice(1)].map(c=>c+c).join(''):hex).slice(i,i+2),16));return .2126*lin(r)+.7152*lin(g)+.0722*lin(b)}
  const ratio=(a,b)=>{const [x,y]=[lum(a),lum(b)].sort((p,q)=>q-p);return (x+.05)/(y+.05)}
  const css=read('journal.css'),colour=start=>{const at=css.indexOf(start);assert.ok(at>=0,start);return css.slice(at,css.indexOf('}',at)).match(/[;{]color:(#[0-9a-f]{3,6})/)[1]}
  // The grain and the lamplight at the edge take a tenth off the plain paper.
  for(const rule of ['#records .where{','#records .page .role{','#records .page .where{','#records .later h4{','#records .lit .where{','#records .ongoing .where{','#tallyCount{','#records summary{','#records .gift.ready{'])
    assert.ok(ratio(colour(rule),'#f3e1bd')*.9>=4.5,rule+' '+ratio(colour(rule),'#f3e1bd').toFixed(2))
  // Small print grows with the setting too. Only the loading words come before it is read.
  for(const file of ['photo.css','wayfinding.css','journal.css','luna.css'])for(const line of read(file).split('\n')){
    if(/^#loading|:before|:after|\.colophon>i|#folio #/.test(line)&&!/unsaved/.test(line))continue
    const fixed=[...line.matchAll(/([^{}]*)\{[^}]*(?:font-size:|font:)[^;}]*?(?<!\*)(?<![\d.])(\d+(?:\.\d+)?)px/g)].filter(m=>Number(m[2])<18&&!/var\(--k\)/.test(m[0]))
    assert.deepEqual(fixed.map(m=>m[1].trim()),[],file)
  }
})

test('with less motion things fade where they stand and none of them freezes',t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  const css=read('wayfinding.css'),at=css.lastIndexOf('@media(prefers-reduced-motion:reduce){'),block=css.slice(at)
  assert.ok(at>0)
  assert.doesNotMatch(block,/transition:none/)
  const allowed=block.match(/transition-property:([^!;]+)/)[1].split(',')
  assert.ok(allowed.includes('opacity'));for(const p of ['transform','translate','scale','rotate','all','width','top'])assert.ok(!allowed.includes(p),p)
  // The last key hint of a closing panel must not stay behind its panel.
  assert.ok(!allowed.includes('visibility'))
  const {el}=page(),shown=[]
  mood(false,true)
  globalThis.MutationObserver=class{constructor(f){this.f=f}observe(n){shown.push([n,this.f])}}
  const player=createPlayer();installVisits(player);hudUI(el,player)
  const task=shown.find(([n])=>n.id==='task');el('task').textContent='New';task[1]()
  for(const id of ['task','region'])for(const a of el(id).shown)for(const f of a.frames)assert.ok(!f.transform||f.transform==='none',id)
  assert.ok(el('task').shown.length)
  mood(false,false)
})

test('the picture goes on while the camera travels back from a finished talk',()=>{
  // The rest of the way lies behind Nyx, and nobody is talking any more.
  mood(false,false)
  const player=createPlayer(()=>{}),visits=installVisits(player,()=>{}),camera=new PerspectiveCamera(56,16/9,.075,418)
  let t=0,behind=0
  const shot=createDirector({camera,player,view,obstacles:[],clock:()=>t}),pose=Object.create(player),look=sightLine()
  const scene=new Scene(),lights=lighting(scene);scene.userData.lanterns=[]
  const renderer={domElement:{width:64,height:36},shadowMap:{},getRenderTarget:()=>null,setRenderTarget(){},render(){},getDrawingBufferSize:x=>x.set(64,36)}
  const run=frames=>{
    for(let i=0;i<frames;i++){
      t+=1/60;shot.blend(1);shot.update(1/60,pose)
      look(camera,pose);lights.render(renderer,camera,pose,false)
      behind+=pose.portrait&&!player.visits.dialog
    }
  }
  visits.enter(shops[0]);shot.cut(Math.PI,.19);shot.settle(4.66);run(60)
  player.visits.dialog={target:'host'};run(90);assert.ok(pose.portrait)
  player.visits.dialog=null;run(90)
  assert.ok(behind>5,String(behind));assert.ok(!pose.portrait)
})
