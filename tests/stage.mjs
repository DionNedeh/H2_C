// The whole of main.js on a stage without a screen. The page, its clock, the
// storage and the player's hands are stand-ins, and the scenery is left out.
// Everything that decides, counts, says or saves is the real thing, reached
// through the same keys, clicks and events as in a browser. Several games can
// be open at once, like tabs that share one storage.
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'

const root=new URL('../',import.meta.url),here=fileURLToPath(root)

// ---- The scenery and the picture are replaced for main.js alone ----
const scenery={
  three:`export class WebGLRenderer{
    constructor({canvas}){this.domElement=canvas;this.capabilities={getMaxAnisotropy:()=>16}}
    setClearColor(){} initTexture(){} forceContextLoss(){this.retired=true} dispose(){this.retired=true}
    setSize(w,h){const c=this.domElement;c.width=w;c.height=h;c.picture=null}
  }`,
  './garden.js':`import {obstacles} from './src/motion.js'
    import {Group,Mesh} from 'three'
    export function createGarden(outside){
      const {userData}=outside,street=()=>{const s=new Group();for(let i=0;i<stage.far;i++)s.add(new Mesh());outside.add(s);return s}
      Object.assign(userData,{lanterns:[],movingFacades:[],streets:stage.far?[street(),street()]:[],firmament:{},releaseReflection(){}})
      obstacles.length=0;obstacles.push(...stage.obstacles)
      return Object.assign(()=>{},{roadAt:()=>0})
    }`,
  './nyx.js':`import {Group,Vector3} from 'three'
    export function createNyx(scene){const root=new Group();scene.add(root);return {root,tailTip:new Vector3(),animate:()=>({})}}`,
  './creatures.js':`import {Group} from 'three'
    export function moon(scene){const g=new Group();g.name='Crescent';scene.add(g);return ()=>{}}
    export const whales=()=>()=>{}`,
  './magic.js':`export const magic=()=>({burst(){},update(){},indoors(){}})`,
  './interiors.js':`export const interiors=()=>Object.assign(()=>[],{preload:()=>null})`,
  './citizens.js':`export const dressCast=()=>{}`,
  './grove.js':`export const paving=()=>({})`,
  './rendering.js':`export const prepareDraws=()=>{},checkFixed=()=>{},releaseDraws=()=>{}
    export {shaderDraws} from './src/rendering.js'`,
  './sound.js':`export const soundscape=levels=>(stage.levels=levels,{unlock(){},sound(){},cue(kind){stage.cues.push(kind)},pause(on,still=false){stage.quiet=on;stage.still=still},update(){stage.heard++},refresh(){}})`,
  // A picture needs a context that is alive. Setting its size wipes it.
  './light.js':`export const lighting=()=>({resize(){},prepareSun:()=>null,dispose(){},compile:renderer=>stage.compile(renderer),
    render({domElement:c},camera,s){if(!c.lost){c.picture={frame:++stage.pictures,aspect:camera.aspect,fov:camera.fov,room:s.room,shape:c.width+'x'+c.height}}}})`
}
const real=new Set(['three','./sound.js'])
const swap={name:'scenery',setup(plugin){
  plugin.onResolve({filter:/.*/},({path,importer,namespace})=>{
    if(namespace==='file'&&importer.endsWith('/src/main.js')&&scenery[path])return {path,namespace:'scenery'}
  })
  plugin.onLoad({filter:/.*/,namespace:'scenery'},({path})=>({resolveDir:here,loader:'js',
    contents:(real.has(path)?'export * from '+JSON.stringify(path==='three'?path:'./src/'+path.slice(2))+'\n':'')+scenery[path]}))
  plugin.onLoad({filter:/\.png$/},()=>({contents:'export default ""',loader:'js'}))
}}
const own=['Math','Object','Array','Map','Set','WeakMap','WeakSet','Promise','JSON','Number','String','Symbol','Proxy','Reflect','Error','RegExp','Date','Boolean',
  'Float32Array','Float64Array','Uint8Array','Uint16Array','Uint32Array','Int8Array','Int16Array','Int32Array','Uint8ClampedArray','ArrayBuffer','DataView','isNaN','isFinite','parseFloat','parseInt','Infinity','NaN','undefined','Function','TypeError','RangeError']
let program=null
async function compile(){
  const {outputFiles:[bundle]}=await build({absWorkingDir:here,stdin:{resolveDir:here,contents:`import './src/main.js'
    import {DefaultLoadingManager} from 'three'
    stage.loaded=()=>DefaultLoadingManager.onLoad()`},target:['es2022'],format:'iife',define:{__QA__:'true'},
    bundle:true,write:false,legalComments:'none',plugins:[swap]})
  // Names of the page are looked up in the window, so that each game has its
  // own. The language itself is not, or every sine would take that detour.
  return new Function('win',...own,'with(win){(function('+own.join()+'){'+bundle.text+'})('+own.join()+')}')
}

// ---- A page ----
const inkless=new Proxy({measureText:text=>({width:text.length*7})},{get:(o,k)=>o[k]??(()=>inkless),set:()=>true})
const single=new Set(['br','img','input','meta','link','hr'])
const kebab=k=>'data-'+k.replace(/[A-Z]/g,c=>'-'+c.toLowerCase())
function decodeText(s){
  return s.includes('&')?s.replace(/&(amp|nbsp|lt|gt|quot);/g,(_,k)=>({amp:'&',nbsp:'\u00a0',lt:'<',gt:'>',quot:'"'})[k]):s
}
class Text{
  constructor(data){this.data=data;this.parentNode=null}
  get nodeType(){return 3}
  get textContent(){return this.data}
  set textContent(x){this.data=String(x)}
  remove(){this.parentNode?.drop(this)}
}
class Element{
  constructor(page,tag){
    this.page=page;this.tag=tag;this.tagName=tag.toUpperCase();this.childNodes=[];this.parentNode=null
    this.attributes=new Map();this.listeners={};this.scrollTop=0;this.style=styles()
    if(tag==='canvas'){this.width=300;this.height=150}
    if(tag==='input'){this.checked=false;this.typed=undefined}
    if(tag==='select')this.selectedIndex=0
  }
  get nodeType(){return 1}
  get ownerDocument(){return this.page.document}
  // Attributes with a property of their own.
  get id(){return this.attributes.get('id')??''} set id(x){this.setAttribute('id',x)}
  get className(){return this.attributes.get('class')??''} set className(x){this.setAttribute('class',x)}
  get hidden(){return this.attributes.has('hidden')} set hidden(on){this.toggleAttribute('hidden',!!on)}
  get disabled(){return this.attributes.has('disabled')} set disabled(on){this.toggleAttribute('disabled',!!on)}
  get inert(){return this.attributes.has('inert')} set inert(on){this.toggleAttribute('inert',!!on)}
  get title(){return this.attributes.get('title')??''} set title(x){this.setAttribute('title',x)}
  get type(){return this.attributes.get('type')??(this.tag==='button'?'submit':'')} set type(x){this.setAttribute('type',x)}
  get tabIndex(){
    const n=this.attributes.get('tabindex')
    return n!==undefined?Number(n):['button','input','select','summary'].includes(this.tag)?0:-1
  }
  setAttribute(k,x){this.attributes.set(k,String(x))}
  getAttribute(k){return this.attributes.get(k)??null}
  removeAttribute(k){this.attributes.delete(k)}
  toggleAttribute(k,on){on?this.attributes.set(k,''):this.attributes.delete(k)}
  get dataset(){
    return this.data??=new Proxy({},{get:(_,k)=>this.attributes.get(kebab(k)),set:(_,k,x)=>(this.setAttribute(kebab(k),x),true),
      deleteProperty:(_,k)=>(this.attributes.delete(kebab(k)),true),has:(_,k)=>this.attributes.has(kebab(k))})
  }
  get classList(){
    const names=()=>this.className.split(/\s+/).filter(Boolean),put=list=>{this.className=list.join(' ')}
    return this.classes??={contains:c=>names().includes(c),add:(...list)=>put([...new Set([...names(),...list])]),
      remove:(...list)=>put(names().filter(c=>!list.includes(c))),
      toggle(c,on=!this.contains(c)){on?this.add(c):this.remove(c);return on}}
  }
  // The tree.
  get children(){return this.childNodes.filter(n=>n.nodeType===1)}
  get childElementCount(){return this.children.length}
  get firstChild(){return this.childNodes[0]??null} get lastChild(){return this.childNodes.at(-1)??null}
  get firstElementChild(){return this.children[0]??null} get lastElementChild(){return this.children.at(-1)??null}
  get nextElementSibling(){const all=this.parentNode?.children??[];return all[all.indexOf(this)+1]??null}
  drop(n){const i=this.childNodes.indexOf(n);if(i>=0)this.childNodes.splice(i,1);n.parentNode=null}
  adopt(n){const node=typeof n==='object'?n:new Text(String(n));node.parentNode?.drop(node);node.parentNode=this;return node}
  append(...list){for(const n of list){const node=this.adopt(n);this.childNodes.push(node)}}
  prepend(...list){const first=this.firstChild;for(const n of list)this.insertBefore(n,first)}
  insertBefore(n,before){const node=this.adopt(n);this.childNodes.splice(before?this.childNodes.indexOf(before):this.childNodes.length,0,node);return node}
  replaceChildren(...list){for(const n of this.childNodes)n.parentNode=null;this.childNodes=[];this.append(...list)}
  replaceWith(n){const p=this.parentNode;p.insertBefore(n,this);p.drop(this)}
  remove(){this.parentNode?.drop(this)}
  contains(n){for(;n;n=n.parentNode)if(n===this)return true;return false}
  get textContent(){let s='';for(const n of this.childNodes)s+=n.textContent;return s}
  set textContent(x){this.replaceChildren(...(x===''||x==null?[]:[new Text(String(x))]))}
  set innerHTML(html){this.replaceChildren();parse(this.page,this,String(html))}
  // Selectors of the kinds that the game uses.
  matches(q){return selector(q).some(chain=>fits(this,chain,chain.length-1))}
  closest(q){for(let n=this;n?.matches;n=n.parentNode)if(n.matches(q))return n;return null}
  querySelectorAll(q,out=[]){const chains=selector(q);walk(this,n=>{if(chains.some(chain=>fits(n,chain,chain.length-1)))out.push(n)});return out}
  querySelector(q){return this.querySelectorAll(q)[0]??null}
  // Layout. What can be seen has a place, one below the other.
  get shown(){for(let n=this;n;n=n.parentNode){if(n.attributes?.has('hidden'))return false;if(n===this.page.document.body)return true}return false}
  getClientRects(){return this.shown?[this.getBoundingClientRect()]:[]}
  getBoundingClientRect(){
    if(!this.shown)return {left:0,top:0,width:0,height:0}
    let top=0;walk(this.page.document.body,n=>{if(n===this)return true;top+=4})
    return {left:20,top,width:120,height:22}
  }
  get offsetWidth(){return this.shown?120:0} get offsetHeight(){return this.shown?24:0}
  scrollIntoView(){}
  // Forms.
  get options(){return this.children}
  get value(){return this.tag==='select'?this.children[this.selectedIndex]?.value??'':this.tag==='option'?this.attributes.get('value')??this.textContent:this.typed??this.attributes.get('value')??''}
  set value(x){
    if(this.tag==='select')this.selectedIndex=this.children.findIndex(o=>o.value===String(x))
    else if(this.tag==='option')this.setAttribute('value',x)
    else this.typed=this.type==='range'?String(Math.min(Number(this.max||100),Math.max(Number(this.min||0),Number(x)))):String(x)
  }
  get valueAsNumber(){return Number(this.value)}
  stepUp(n=1){this.value=this.valueAsNumber+n*Number(this.step||1)} stepDown(n=1){this.stepUp(-n)}
  get isContentEditable(){return false}
  // Hands.
  addEventListener(type,f){(this.listeners[type]??=[]).push(f)}
  removeEventListener(type,f){this.listeners[type]=(this.listeners[type]??[]).filter(x=>x!==f)}
  dispatchEvent(e){this.page.send(this,e);return true}
  focus(){if(this.shown&&!this.disabled)this.page.focused=this}
  blur(){if(this.page.focused===this)this.page.focused=null}
  click(){
    if(this.disabled)return
    if(this.tag==='input'&&this.type==='checkbox')this.checked=!this.checked
    this.page.send(this,{type:'click',button:0,isTrusted:true})
    if(this.tag==='input'&&this.type==='checkbox')this.page.send(this,{type:'change'})
  }
  animate(frames,how){
    const {page}=this,play={onfinish:null,oncancel:null,done:false}
    const end=name=>{if(play.done)return;play.done=true;page.clearTimeout(timer);play[name]?.({target:play})}
    const timer=page.setTimeout(()=>end('onfinish'),how?.duration??how??0)
    play.cancel=()=>end('oncancel')
    return play
  }
  // A canvas.
  getContext(kind){return kind==='2d'?inkless:kind==='webgl2'&&this.page.webgl!==false?{canvas:this}:null}
  toBlob(done){this.page.saved.push(this);done({})}
  requestPointerLock(){
    const {page}=this
    if(!page.pointer)return Promise.reject(Error('denied'))
    page.document.pointerLockElement=this;page.queue.push(()=>page.fire(page.document,'pointerlockchange'))
    return Promise.resolve()
  }
}
for(const k of ['min','max','step','htmlFor','colSpan'])Object.defineProperty(Element.prototype,k,{get(){return this.attributes.get(k)??''},set(x){this.setAttribute(k,x)}})
function styles(){
  const own={}
  return new Proxy(own,{get:(_,k)=>k==='setProperty'?(name,x)=>{own[name]=String(x)}:k==='getPropertyValue'?name=>own[name]??'':
    k==='length'?Object.keys(own).length:own[k]??'',set:(_,k,x)=>(own[k]=typeof x==='number'?String(x):x,true)})
}
function walk(node,visit){for(const n of node.childNodes)if(n.nodeType===1&&(visit(n)||walk(n,visit)))return true;return false}
const known=new Map()
function selector(q){
  if(!known.has(q))known.set(q,q.split(',').map(chain=>chain.trim().split(/\s+/).map(part=>({
    tag:/^[a-z]\w*/i.exec(part)?.[0].toLowerCase(),id:/#([\w-]+)/.exec(part)?.[1],classes:[...part.matchAll(/\.([\w-]+)/g)].map(m=>m[1]),
    attributes:[...part.matchAll(/\[([\w-]+)(?:="?([^\]"]*)"?)?\]/g)].map(m=>[m[1],m[2]])}))))
  return known.get(q)
}
function fits(n,chain,i){
  const {tag,id,classes,attributes}=chain[i]
  if(tag&&n.tag!==tag||id&&n.id!==id||!classes.every(c=>n.classList.contains(c))||
    !attributes.every(([k,x])=>k==='type'&&x?n.type===x:x===undefined?n.attributes.has(k):n.attributes.get(k)===x))return false
  if(!i)return true
  for(let up=n.parentNode;up?.tag;up=up.parentNode)if(fits(up,chain,i-1))return true
  return false
}
// The same few icons are drawn again and again, so their markup is read once.
const read=new Map()
function tokens(html){
  if(!read.has(html))read.set(html,[...html.replace(/<!--[^]*?-->/g,'').matchAll(/([^<]+)|<(\/?)([a-zA-Z][\w-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g)].map(([,text,shut,tag,rest])=>({
    text:text&&decodeText(text),shut,tag:tag?.toLowerCase(),closed:rest?.endsWith('/'),
    attributes:rest&&!shut?[...rest.replace(/\/$/,'').matchAll(/([\w:-]+)(?:=(?:"([^"]*)"|'([^']*)'|(\S+)))?/g)].map(([,k,a,b,c])=>[k,decodeText(a??b??c??'')]):[]})))
  return read.get(html)
}
function parse(page,into,html){
  let at=into
  for(const {text,shut,tag,closed,attributes} of tokens(html)){
    if(text!==undefined){if(text.trim()||at!==into)at.append(new Text(text));continue}
    if(shut){if(at!==into)at=at.parentNode;continue}
    const node=new Element(page,tag)
    for(const [k,x] of attributes)node.attributes.set(k,x)
    if(node.attributes.has('checked'))node.checked=true
    at.append(node)
    if(!single.has(tag)&&!closed)at=node
  }
}
const markup=/<body>([^]*)<\/body>/.exec(readFileSync(new URL('src/page.html',root),'utf8'))[1]

export function drawer(entries={}){
  const map=new Map(Object.entries(entries))
  return {map,broken:null,writes:0,
    getItem(k){if(this.broken==='getItem'||this.broken==='all')throw Error('SecurityError');return map.get(k)??null},
    setItem(k,x){if(this.broken)throw Error('QuotaExceededError');map.set(k,String(x));this.writes++},
    removeItem(k){if(this.broken==='all')throw Error('SecurityError');map.delete(k)}}
}
const printed={Space:' ',Escape:'Escape',Enter:'Enter',NumpadEnter:'Enter',ShiftLeft:'Shift',ShiftRight:'Shift',Tab:'Tab',Backspace:'Backspace'}
const letter=code=>printed[code]??(/^Key(.)$/.exec(code)?.[1].toLowerCase()??/^(?:Digit|Numpad)(\d)$/.exec(code)?.[1]??code)

// Open the game. `obstacles` are the solid things of the real garden, for the
// long runs that want them, and `far` is the number of things to draw in each
// city out of range. Everything else starts as a browser would.
export async function open({storage=drawer(),obstacles=[],reduced=false,width=1280,height=720,pads=[],compileTime=0,far=0,start=true}={}){
  program??=compile()
  const run=await program
  const timers=[],frames=[],observers=[],resizers=[]
  let now=1000,serial=0
  const page={focused:null,queue:[],saved:[],pointer:true,webgl:true}
  const win=Object.create(null),listeners={},byId=new Map()
  page.setTimeout=(f,ms=0)=>{timers.push({id:++serial,at:now+ms,f});return serial}
  page.clearTimeout=id=>{const i=timers.findIndex(t=>t.id===id);if(i>=0)timers.splice(i,1)}
  const doc=page.document={nodeType:9,listeners:{},hidden:false,pointerLockElement:null,defaultView:win,body:null,
    createElement:tag=>new Element(page,tag),createTextNode:text=>new Text(text),
    getElementById(id){
      const found=byId.get(id)
      if(found?.id===id&&doc.body.contains(found))return found
      let node=null
      walk(doc.body,n=>n.attributes.get('id')===id&&!!(node=n))
      byId.set(id,node);return node
    },querySelector:q=>doc.body.querySelector(q),querySelectorAll:q=>doc.body.querySelectorAll(q),
    hasFocus:()=>!page.away,exitPointerLock(){doc.pointerLockElement=null;page.queue.push(()=>page.fire(doc,'pointerlockchange'))},
    addEventListener:Element.prototype.addEventListener,removeEventListener:Element.prototype.removeEventListener,
    // An element that is hidden or gone lets go of the focus.
    get activeElement(){return page.focused?.shown?page.focused:doc.body}}
  doc.documentElement=new Element(page,'html')
  doc.body=new Element(page,'body');doc.body.parentNode=doc.documentElement
  parse(page,doc.body,markup)
  // An event visits its target, everything around it, the document and the window.
  page.send=(target,e)=>{
    e.target??=target;e.preventDefault??=()=>{e.defaultPrevented=true};e.getModifierState??=()=>false
    e.timeStamp??=now
    const path=[]
    for(let n=target;n;n=n.parentNode)path.push(n)
    if(!path.includes(doc)&&target!==win)path.push(doc)
    if(target!==win)path.push(win)
    for(const n of path){
      const list=n===win?listeners:n.listeners
      n['on'+e.type]?.(e)
      for(const f of [...list[e.type]??[]])f.call(n,e)
    }
    return e
  }
  page.fire=(target,type,more)=>page.send(target,{type,isTrusted:true,...more})
  const stage={obstacles,cues:[],pictures:0,quiet:false,still:false,heard:0,compiles:0,busy:0,most:0,far,
    compile:renderer=>{
      stage.compiles++
      const {domElement:c}=renderer
      // Shaders of a canvas that has lost its context are never reported.
      if(!stage.compileTime)return Promise.resolve()
      stage.most=Math.max(stage.most,++stage.busy)
      return new Promise(done=>{page.setTimeout(()=>{stage.busy--;if(!c.lost)done()},stage.compileTime)})
    },compileTime}
  Object.assign(win,{stage,document:doc,innerWidth:width,innerHeight:height,devicePixelRatio:1,localStorage:storage,console:{...console,warn:text=>game.warnings.push(text),error:text=>game.warnings.push(text)},
    performance:{now:()=>now},setTimeout:page.setTimeout,clearTimeout:page.clearTimeout,
    requestAnimationFrame:f=>{frames.push(f);return frames.length},matchMedia:()=>({matches:win.stage.reduced}),
    addEventListener:(type,f)=>{(listeners[type]??=[]).push(f)},removeEventListener:(type,f)=>{listeners[type]=(listeners[type]??[]).filter(x=>x!==f)},
    navigator:{getGamepads:()=>page.pads},location:{reload(){game.reloaded=true;page.fire(win,'pagehide')}},
    URL:{createObjectURL:()=>'blob:',revokeObjectURL(){}},Event:class{constructor(type){this.type=type}},Image:class{},
    Option:function(text,value){const o=new Element(page,'option');o.textContent=text;o.setAttribute('value',value);return o},
    MutationObserver:class{constructor(f){this.f=f}observe(node){observers.push([node,this.f,node.textContent])}},
    ResizeObserver:class{constructor(f){this.f=f}observe(node){this.node=node;resizers.push(this)}disconnect(){const i=resizers.indexOf(this);if(i>=0)resizers.splice(i,1)}}})
  win.window=win.globalThis=win.self=win
  stage.reduced=reduced;page.pads=pads
  const settleQueue=()=>{while(page.queue.length)page.queue.shift()()}
  const game={win,page,stage,storage,warnings:[],reloaded:false,held:new Set(),
    get now(){return now},get d(){return win.debugNyx},get player(){return win.debugNyx.player},
    el:id=>doc.getElementById(id),text:id=>doc.getElementById(id).textContent,
    // One picture on the screen, `ms` after the last one.
    frame(ms=50){
      const until=now+ms
      for(;;){
        let next=null
        for(const t of timers)if(t.at<=until&&(!next||t.at<next.at))next=t
        if(!next)break
        timers.splice(timers.indexOf(next),1);now=Math.max(now,next.at);next.f()
      }
      now=until
      settleQueue()
      for(const f of frames.splice(0))f(now)
      settleQueue()
      for(const o of observers){const text=o[0].textContent;if(text!==o[2]){o[2]=text;o[1]()}}
    },
    run(seconds,ms=50){for(let t=0;t<seconds*1000-1e-6;t+=ms)game.frame(ms)},
    until(done,seconds=60,ms=50){for(let t=0;t<seconds*1000&&!done();t+=ms)game.frame(ms);return done()},
    down(code,more){
      game.held.add(code)
      const e=page.fire(doc.activeElement,'keydown',{code,key:letter(code),repeat:false,...more})
      if(e.target.tagName==='BUTTON'&&!e.defaultPrevented&&['Enter','NumpadEnter','Space'].includes(code))e.target.click()
      settleQueue();return e
    },
    up(code){game.held.delete(code);page.fire(doc.activeElement,'keyup',{code,key:letter(code)});settleQueue()},
    // A tap, and the frame that hears it.
    tap(...codes){for(const c of codes)game.down(c);for(const c of codes)game.up(c);game.frame()},
    click(id){const node=typeof id==='string'?doc.getElementById(id):id;node.click();settleQueue()},
    // Promises only get their turn between two frames.
    async breathe(n=1){for(let i=0;i<n;i++){await new Promise(setImmediate);game.frame()}},
    // What is let go in another window is never heard of here.
    blur(){game.held.clear();page.away=true;page.fire(win,'blur');settleQueue()},focus(){page.away=false;page.fire(win,'focus')},
    hide(on=true){doc.hidden=on;page.fire(doc,'visibilitychange')},
    resize(w,h){win.innerWidth=w;win.innerHeight=h;page.fire(win,'resize')},
    count(w,h){for(const r of resizers)r.f([{devicePixelContentBoxSize:[{inlineSize:w,blockSize:h}]}])},
    get canvas(){return doc.body.children.find(n=>n.tag==='canvas'&&!n.id)},
    lose(){const c=game.canvas;c.lost=true;c.picture=null;page.fire(c,'webglcontextlost')},
    recover(c=game.canvas){c.lost=false;page.fire(c,'webglcontextrestored')},
    close(){page.fire(win,'pagehide');frames.length=timers.length=0}
  }
  run(win,...own.map(k=>k==='undefined'?undefined:globalThis[k]))
  // The first shaders take their time on the clock of the stage.
  let ready=false
  stage.loaded().then(()=>{ready=true})
  while(!ready){await new Promise(setImmediate);if(!ready)game.frame(16)}
  if(start){game.frame();game.run(.7)}
  return game
}
