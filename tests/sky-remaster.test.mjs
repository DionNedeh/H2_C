import test,{after} from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import * as T from 'three'
import {globe,seaLevel} from '../src/world.js'
import {elevation,tide,waterLevel} from '../src/land.js'
import {lighting} from '../src/light.js'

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

test('a bank of mist thins out below the top of its card, whatever the eddies hold',()=>{
  const scene=new T.Scene()
  outerLands(scene)
  const {material}=scene.children.find(o=>o.name==='Mist banks'),{data}=material.uniforms.eddies.value.image
  const lines=material.fragmentShader.match(/float (?:brow|crest)=[^;]+;/g).join('').replaceAll('float ','let ')
  let turned=0
  const smoothstep=(a,b,x)=>{
    if(a>=b)turned++
    const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)
  }
  const crest=new Function('at','slow','smoothstep','max',lines+'return crest')
  let most=0
  for(let i=0;i<data.length;i+=4)most=Math.max(most,crest({y:1},{r:data[i]/255,g:data[i+1]/255},smoothstep,Math.max))
  assert.equal(turned,0,turned+' places where the step runs backwards')
  assert.ok(most<1e-6,'mist cut off at the top: '+most)
})

test('sunbeams stand on the ground and lean the way the shadows of the low sun fall',()=>{
  const scene=new T.Scene()
  outerLands(scene)
  const beams=scene.children.filter(o=>o.name==='Sunbeams')
  assert.equal(beams.length,1)
  const {position:p,lean}=beams[0].geometry.attributes
  assert.ok(p.count/4>=24&&p.count/4<=48)
  for(let i=0;i<p.count;i+=4){
    const x=p.getX(i),z=p.getZ(i),above=p.getY(i)-Math.max(elevation(x,z),waterLevel(x,z)??-9)
    assert.ok(above>0&&above<.1,[x,z,above].join(' '))
    assert.ok(lean.getX(i)>7&&lean.getX(i)<14&&lean.getZ(i)<=1.3)
  }
  // The two ends of the walk that turns the sun, in the shader as in the light.
  const [near,far]=[...beams[0].material.vertexShader.match(/mix\(vec3\(([^)]+)\),vec3\(([^)]+)\)/)].slice(1)
    .map(v=>new T.Vector3(...v.split(',').map(Number)).normalize())
  const lights=lighting(new T.Scene()),camera=new T.PerspectiveCamera(),way=new T.Vector3()
  for(const [x,aim] of [[0,near],[-40,far]]){
    const at=new T.Vector3(x,1,-20)
    camera.position.set(x,3,-15);camera.lookAt(at);camera.updateMatrixWorld()
    lights.prepareSun(at,false,false,camera)
    way.subVectors(lights.sun.position,lights.sun.target.position).normalize()
    assert.ok(way.distanceTo(aim)<1e-6)
  }
  lights.dispose()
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
