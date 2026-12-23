import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {blackouts} from '../src/blackout.js'
import {lighting} from '../src/light.js'
import {createBloom} from '../src/bloom.js'

const lose=canvas=>canvas.dispatchEvent(new Event('webglcontextlost'))
const regain=canvas=>canvas.dispatchEvent(new Event('webglcontextrestored'))

test('a lost picture is announced until the browser hands the context back',()=>{
  const canvas=new EventTarget(),notice={hidden:true},order=[]
  const blackout=blackouts({current:()=>canvas,notice,restore:()=>order.push('scene '+blackout.dark)})
  // Three adds its own listener when it is made, and has to go first.
  canvas.addEventListener('webglcontextrestored',()=>order.push('three'))
  blackout.watch(canvas)
  assert.equal(blackout.dark,false)
  for(let i=0;i<2;i++){
    lose(canvas)
    assert.equal(blackout.dark,true);assert.equal(notice.hidden,false)
    assert.deepEqual(order,[])
    regain(canvas)
    assert.equal(blackout.dark,false);assert.equal(notice.hidden,true)
    assert.deepEqual(order.splice(0),['three','scene false'])
  }
})

test('the canvas a change of detail gives up is not a lost picture',()=>{
  const old=new EventTarget(),next=new EventTarget(),notice={hidden:true}
  let canvas=old,restored=0
  const blackout=blackouts({current:()=>canvas,notice,restore:()=>restored++})
  blackout.watch(old);blackout.watch(next)
  canvas=next
  lose(old);regain(old)
  assert.equal(blackout.dark,false);assert.equal(notice.hidden,true);assert.equal(restored,0)
  // A switch made while the picture is gone brings a working one.
  lose(next);blackout.clear()
  assert.equal(blackout.dark,false);assert.equal(notice.hidden,true)
})

test('the game holds while the picture is gone and prepares the scene again when it returns',()=>{
  const read=f=>readFileSync(new URL('../src/'+f,import.meta.url),'utf8'),main=read('main.js')
  assert.match(read('page.html'),/<div id="padStatus" role="status">.*<span id="pictureLost" hidden>[^<]*reload/)
  // The hold comes before the frame takes its steps, so not one is lost.
  const frame=main.slice(main.indexOf('function frame(now){'),main.indexOf('visits.step(step,input)'))
  assert.match(frame,/if\(blackout\.dark&&!pause&&t>0\)togglePause\(true\)[\s\S]*if\(!pause\)\{[\s\S]*while\(debt/)
  const create=main.slice(main.indexOf('function createRenderer('),main.indexOf('document.body.append(renderer.domElement)'))
  assert.match(create,/new T\.WebGLRenderer\([\s\S]*blackout\.watch\(canvas\)/)
  // Three forgets the clear colour, and Light would show the page through it.
  assert.match(main,/restore\(\)\{renderer\.setClearColor\(night\);renewed=true;resize\(\)\}/)
  assert.match(main,/let swapped=renewed\b[\s\S]*if\(swapped\)warm\(scene,/)
})

test('losing the context while shaders compile never leaves the game waiting for them',async()=>{
  const lights=lighting(new T.Scene()),domElement=new EventTarget()
  const renderer={domElement,getRenderTarget:()=>null,setRenderTarget(){},compileAsync:()=>new Promise(()=>{})}
  let done=false
  const wait=lights.compile(renderer,new T.Group(),new T.PerspectiveCamera(),true).then(()=>done=true)
  await new Promise(setImmediate)
  assert.equal(done,false)
  lose(domElement);regain(domElement)
  const late=new Promise(r=>setTimeout(r,200,'still waiting'))
  assert.equal(await Promise.race([wait,late]),true)
  // An ordinary compile still ends by itself, and a failure is still heard.
  await lights.compile({...renderer,compileAsync:async()=>{}},new T.Group(),new T.PerspectiveCamera(),true)
  await assert.rejects(lights.compile({...renderer,compileAsync:async()=>{throw Error('no driver')}},new T.Group(),new T.PerspectiveCamera(),true),/no driver/)
  lights.dispose()
})

test('the shadow map is made on every context that the lake may read it from',()=>{
  const made=[],scene=new T.Scene(),lights=lighting(scene)
  const renderer={shadowMap:{},getDrawingBufferSize:v=>v.set(832,600),initRenderTarget:t=>made.push(t)}
  lights.resize(renderer,true)
  const {map}=lights.sun.shadow
  // The size is set again after a context returns. The map itself stays.
  lights.resize(renderer,true)
  assert.equal(lights.sun.shadow.map,map)
  assert.deepEqual(made,[map,map])
  lights.resize(renderer,false)
  assert.equal(made.length,2)
  lights.dispose()
})

test('bloom lets go of every material it draws with, so a retired renderer can be freed',()=>{
  const bloom=createBloom(),used=new Set(),freed=new Set()
  bloom.setSize(512,256)
  bloom.render({autoClear:true,setRenderTarget(){},render(quad){used.add(quad.material)}},new T.Texture())
  assert.equal(used.size,11)
  for(const m of used)m.addEventListener('dispose',()=>freed.add(m))
  bloom.dispose()
  assert.deepEqual([...used].filter(m=>!freed.has(m)),[])
})
