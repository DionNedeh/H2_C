import test,{after} from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import * as T from 'three'
import {globe,seaLevel} from '../src/world.js'
import {elevation,tide} from '../src/land.js'

// The horizon and the air, built as in the game but without their pictures.
const pictures=registerHooks({load(url,context,next){
  return url.endsWith('.png')?{format:'module',source:'export default ""',shortCircuit:true}:next(url,context)
}})
const old=Object.getOwnPropertyDescriptor(globalThis,'document')
const brush=new Proxy({},{get:(o,k)=>o[k]??(()=>brush)})
globalThis.document={createElement:()=>({getContext:()=>brush})}
const load=T.TextureLoader.prototype.load
T.TextureLoader.prototype.load=()=>new T.Texture()
after(()=>{
  T.TextureLoader.prototype.load=load
  if(old)Object.defineProperty(globalThis,'document',old)
  else delete globalThis.document
})
const {outerLands}=await import('../src/outerlands.js')
const {skyAndWater,shootingStar}=await import('../src/sky.js')
pictures.deregister()

test('a star falls once in every three quarters of a minute, for a second or two, and never into the horizon',()=>{
  const step=1/30,falls=[],at=new T.Vector3()
  let now=null
  for(let t=0;t<84*43;t+=step){
    const star=shootingStar(t)
    if(!star){now=null;continue}
    if(!now)falls.push(now={from:t,to:t,first:star.from.clone(),age:-1})
    now.to=t
    assert.ok(star.age>=now.age&&star.age<=1)
    now.age=star.age
    assert.ok(Math.abs(star.from.length()-1)<1e-6)
    at.copy(star.from).addScaledVector(star.course,star.reach*star.age).normalize()
    assert.ok(at.y>.08,'fell to '+at.y)
  }
  assert.ok(falls.length===84,falls.length+' in an hour')
  falls.forEach((f,i)=>{
    assert.ok(f.to-f.from>.9&&f.to-f.from<1.9,'lasted '+(f.to-f.from)+' at '+f.from)
    if(i)assert.ok(f.from-falls[i-1].to>8)
  })
  // Not twice over the same roof.
  const sides=new Set(falls.map(f=>Math.sign(f.first.x)+','+Math.sign(f.first.z)))
  assert.equal(sides.size,4)
  // The clock alone decides, whatever was asked before.
  const {age,reach}=shootingStar(falls[3].from+.2),kept=shootingStar.length
  shootingStar(9999);const again=shootingStar(falls[3].from+.2)
  assert.deepEqual([again.age,again.reach,kept],[age,reach,1])
})

test('the falling star costs nothing between two falls',()=>{
  const scene=new T.Scene(),update=skyAndWater(scene),camera=new T.PerspectiveCamera()
  let streak
  scene.traverse(o=>{if(o.name==='Falling star')streak=o})
  assert.ok(streak.isMesh&&!streak.visible)
  let shown=0
  for(let t=0;t<430;t+=.1){
    update(t,camera,{p:new T.Vector3(),stride:0})
    assert.equal(streak.visible,!!shootingStar(t))
    shown+=streak.visible
  }
  assert.ok(shown>70&&shown<200,shown+' of 4300 frames')
})

test('mist lies on open water and lawns, clear of the lens, and is one draw',()=>{
  const scene=new T.Scene()
  outerLands(scene)
  const banks=scene.children.filter(o=>o.name==='Mist banks')
  assert.equal(banks.length,1)
  const {position:p,bank}=banks[0].geometry.attributes
  assert.ok(p.count/4>=24&&p.count/4<=48)
  for(let i=0;i<p.count;i+=4){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),ground=elevation(x,z)
    assert.ok(y>=Math.min(tide,ground)-.01&&Math.abs(y-Math.max(ground,tide))<1.2,[x,y,z,ground].join(' '))
    // Low enough to look over. Nyx stands two metres tall.
    assert.ok(bank.getY(i)<3&&bank.getX(i)>bank.getY(i)*3)
    assert.ok(bank.getW(i)<=1)
  }
  assert.equal(banks[0].material.depthWrite,false)
})

test('a few windows burn on the lower slopes of the far mountains, none in front of the sunset',()=>{
  const scene=new T.Scene()
  outerLands(scene)
  const lights=scene.children.find(o=>o.name==='Mountain hearths'),p=lights.geometry.attributes.position
  assert.ok(p.count>=18&&p.count<=34,p.count+' lights')
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),above=y-seaLevel(x,z)
    assert.ok(above>2&&above<24)
    assert.ok(-(x-globe.x)/Math.hypot(x-globe.x,z-globe.z)<=.36)
  }
})
