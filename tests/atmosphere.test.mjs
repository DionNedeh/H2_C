import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {air,airAlong,breathe,createAirlight,steps} from '../src/atmosphere.js'
import {gradeMaterial,toneFor} from '../src/grade.js'
import {createBloom} from '../src/bloom.js'
import {flicker} from '../src/lanterns.js'
import {lighting} from '../src/light.js'
import {elevation,tide} from '../src/land.js'

// The shaders' own lines, run as plain numbers.
const maths={exp:Math.exp,abs:Math.abs,min:Math.min,max:Math.max,pow:Math.pow,sin:Math.sin,
  fract:x=>x-Math.floor(x),smoothstep:(a,b,x)=>T.MathUtils.smoothstep(x,a,b)}
const lines=(code,inputs,output)=>{
  const body=code.replace(/\b(float|int) (?=\w+=)/g,'let ').replace(/air\[(\d)\]\.([xyzwrgb]+)/g,(_,i,k)=>'air['+(4*i+'xyzw'.indexOf(k))+']')
  const run=new Function(...Object.keys(maths),...inputs,body+';return '+output)
  return (...values)=>run(...Object.values(maths),...values)
}
const between=(code,start,end)=>{
  const from=code.indexOf(start),to=code.indexOf(end,from)
  assert.ok(from>=0&&to>from,start)
  return code.slice(from,to)
}

test('one block of numbers fogs every material, however often Three copies its uniforms',()=>{
  for(const name of ['basic','lambert','standard','physical','points','sprite','dashed']){
    const {uniforms}=T.ShaderLib[name]
    assert.equal(uniforms.air.value,air,name)
    assert.equal(T.UniformsUtils.clone(uniforms).air.value,air,name)
  }
  breathe({reef:1})
  const reef=[...air]
  breathe({copper:1})
  assert.notDeepEqual([...air],reef)
  assert.equal(T.ShaderLib.standard.uniforms.air.value[0],air[0])
  assert.ok(air.every(Number.isFinite))
  breathe()
})

test('haze leaves Nyx clear, deepens steadily with distance and thins with height',()=>{
  const code=between(airAlong,'float a=','float sunward=').replaceAll('ray.y','climb')
  const haze=lines(code,['air','eye','climb','reach'],'air[17]*(1-exp(-depth))')
  for(const place of [{},{copper:1},{reef:1},{west:1}]){
    breathe(place)
    for(const eye of [.4,2.6,12]){
      let last=0
      for(let d=1;d<420;d*=1.1){
        const now=haze(air,eye,-.02*d,d)
        assert.ok(now>=last&&now<=air[17],[eye,d,now].join(' '))
        last=now
      }
      // She stands a few metres from the lens.
      assert.ok(haze(air,eye,-1.2,5.5)<.045)
      assert.ok(haze(air,eye,-1,26)>.06&&haze(air,eye,-1,130)>.33,[haze(air,eye,-1,26),haze(air,eye,-1,130),last].join(' '))
      assert.ok(last>.7)
      // Looking up a tower the air is clearer than along the street.
      assert.ok(haze(air,eye,24,30)<haze(air,eye,0,30))
      // A level sightline is no special case.
      assert.ok(Math.abs(haze(air,eye,1e-7,40)-haze(air,eye,.4,40))<.02)
    }
  }
  breathe({inside:true})
  assert.ok(haze(air,1.6,0,9)<.01,'a room keeps its colours')
  breathe()
})

test('four soft reads of the airlight cover all sixteen starting depths, at half the size of the scene',()=>{
  const airlight=createAirlight()
  airlight.setSize(1920,1080)
  assert.deepEqual([airlight.target.width,airlight.target.height],[960,540])
  airlight.setSize(1,1)
  assert.deepEqual([airlight.target.width,airlight.target.height],[1,1])
  let shader
  airlight.render({setRenderTarget(){},render(o){shader=o.material.fragmentShader}},new T.PerspectiveCamera(),
    {depthTexture:null},new T.DirectionalLight(),{lights:[],level:0,clock:0,shafts:1,mist:0,haze:0})
  const pattern=shader.match(/float start=\(float\((.+)\)\+\.5\)\/16\.;/)[1]
  const start=new Function('cell','let turn=cell.x^cell.y;return (('+pattern+')+.5)/16')
  const starts=new Set()
  for(let x=0;x<4;x++)for(let y=0;y<4;y++)starts.add(start({x,y}))
  assert.equal(starts.size,16)
  assert.ok(Math.min(...starts)>0&&Math.max(...starts)<1)
  // One look at the shadow map a step, and few steps.
  assert.ok(steps<=10)
  assert.equal(shader.match(/textureLod\(sunDepth/g).length,1)
  airlight.dispose()
})

test('the picture keeps every step of light apart and never clips a lamp to white',()=>{
  const {fragmentShader,uniforms}=gradeMaterial({})
  const powers=fragmentShader.match(/c=pow\(c,vec3\(([^)]+)\)\)/)[1].split(',').map(Number)
  const [,top,rate]=fragmentShader.match(/return ([.\d]+)\*\(1\.-exp\(-([.\d]+)\*c\)\)/).map(Number)
  for(const power of powers){
    let last=-1
    for(let x=0;x<8;x+=.01){
      const y=top*(1-Math.exp(-rate*x**power))
      assert.ok(y>last&&y<1)
      last=y
    }
  }
  for(const place of [{},{copper:1},{reef:1},{copper:.4,reef:.2},{inside:true}]){
    toneFor(uniforms,place)
    const {shade,gleam,depths}=uniforms
    // Split toning tints. It neither brightens nor darkens by much.
    for(const tone of [shade,gleam]){
      const {x,y,z}=tone.value,light=.2126*x+.7152*y+.0722*z
      assert.ok(light>.93&&light<1.04,light)
    }
    assert.ok(shade.value.z>shade.value.y&&gleam.value.z<gleam.value.x)
    assert.ok(Math.max(...depths.value.toArray())<.005)
  }
  // The brightest cream there is still has a warmth to it.
  toneFor(uniforms,{copper:1})
  const cream=fragmentShader.match(/mix\(vec3\(1\.\),vec3\(([^)]+)\)/)[1].split(',').map(Number)
  assert.ok(top*cream[2]*uniforms.gleam.value.z<.9)
})

test('every step of the blur hands on the brightness of the picture beside its glow',()=>{
  const bloom=createBloom(),seen=new Set()
  bloom.setSize(512,256)
  bloom.render({setRenderTarget(){},render(quad){seen.add(quad.material.fragmentShader)}},new T.Texture())
  // Five sharp steps, four that shrink the picture, and the two ends.
  assert.ok(seen.size>=8)
  for(const code of seen){
    assert.doesNotMatch(code,/gl_FragColor\s*=\s*vec4\([^;]*,\s*1\.0?\)\s*;/)
    if(code.includes('colorTexture'))assert.doesNotMatch(code,/colorTexture[^;]*\)\.rgb/)
  }
})

test('each lamp wavers slowly by itself, and its glow by the same figure as its light',async()=>{
  let low=2,high=0
  for(const [x,z] of [[3,4],[-26,-44],[106,-13],[0,-139]]){
    let last=flicker(x,z,0)
    for(let t=.02;t<180;t+=.02){
      const now=flicker(x,z,t)
      low=Math.min(low,now);high=Math.max(high,now)
      // Nothing may flash: under a third of its light in any second.
      assert.ok(Math.abs(now-last)/.02<.33)
      last=now
    }
  }
  assert.ok(low>.72&&low<.88&&high<1.08)
  assert.notEqual(flicker(3,4,9),flicker(4,3,9))
  const {readFile}=await import('node:fs/promises')
  const source=await readFile(new URL('../src/lanterns.js',import.meta.url),'utf8')
  const code=between(source,'float own=dot(at,vec2(1.73,2.31))','}\n').replace('dot(at,vec2(1.73,2.31))','x*1.73+z*2.31').replace('return ','let light=').replaceAll('1.+.','1+.')
  const shaded=lines(code.replace('let own=','let own=').replace(',rate=',',rate='),['x','z','lamplight'],'light')
  for(let t=0;t<90;t+=1.7)assert.ok(Math.abs(shaded(-26,-44,t)-flicker(-26,-44,t))<1e-9)
})

function stage(){
  const scene=new T.Scene(),lights=lighting(scene)
  const renderer={shadowMap:{render(){}},autoClear:true,setRenderTarget(){},render(){},getDrawingBufferSize:v=>v.set(960,540)}
  lights.resize(renderer,true,true)
  const points=scene.children.filter(o=>o.isPointLight&&o.layers.isEnabled(0))
  return {scene,lights,renderer,points,eye:new T.PerspectiveCamera(56,16/9,.075,418)}
}

test('the six local lights change hands in the dark while Nyx runs along a lamplit road',()=>{
  const {scene,lights,renderer,points,eye}=stage()
  // Lamps in uneven pairs down both sides of a road, denser than any in town.
  scene.userData.lanterns=Array.from({length:40},(_,i)=>new T.Vector3(i%2?2.1:-2.4,.6,i*1.9+(i%3)*.4))
  const p=new T.Vector3(0,0,8),before=new Map()
  let brightest=0
  for(let i=0;i<500;i++){
    p.z+=.08
    eye.position.set(0,2,p.z-5);eye.updateMatrixWorld()
    lights.render(renderer,eye,{p},true)
    const now=new Map()
    for(const light of points.slice(2))if(light.intensity>0)now.set(light.position.z,light.intensity)
    for(const z of new Set([...now.keys(),...before.keys()])){
      const step=Math.abs((now.get(z)??0)-(before.get(z)??0))
      if(i)assert.ok(step<.42,'a jump of '+step+' at '+z)
    }
    brightest=Math.max(brightest,...now.values())
    before.clear();now.forEach((v,k)=>before.set(k,v))
  }
  assert.ok(brightest>2.5)
  lights.dispose()
})

test('the light behind Nyx stays on the far side of her from every camera',()=>{
  const {scene,lights,renderer,points,eye}=stage()
  scene.userData.lanterns=[]
  const p=new T.Vector3(8,1.2,6),back=points[1],to=new T.Vector3()
  for(const tilt of [-.1,.3,.95])for(let i=0;i<24;i++){
    const a=i*Math.PI/12
    eye.position.set(p.x-5*Math.sin(a)*Math.cos(tilt),p.y+1.2+5*Math.sin(tilt),p.z-5*Math.cos(a)*Math.cos(tilt))
    eye.lookAt(p.x,p.y+1.2,p.z);eye.updateMatrixWorld()
    lights.render(renderer,eye,{p},true)
    to.subVectors(back.position,p)
    assert.ok(to.y>1.6&&to.x*Math.sin(a)+to.z*Math.cos(a)>1.2,'turn '+i)
  }
  // Straight down there is no far side, but there is still a light.
  eye.position.set(p.x,p.y+6,p.z);eye.lookAt(p);eye.updateMatrixWorld()
  lights.render(renderer,eye,{p},true)
  assert.ok(back.position.toArray().every(Number.isFinite))
  lights.dispose()
})

test('Light draws one picture straight to the canvas, without a pass for the air',()=>{
  const {scene,lights,renderer,eye}=stage()
  scene.userData.lanterns=[]
  let passes=0
  renderer.render=()=>passes++
  lights.render(renderer,eye,{p:new T.Vector3()},true)
  // The scene, the air, twelve steps of the bloom and the grade.
  assert.equal(passes,15)
  lights.resize(renderer,false,true)
  passes=0
  lights.render(renderer,eye,{p:new T.Vector3()},false)
  assert.equal(passes,1)
  lights.dispose()
})
