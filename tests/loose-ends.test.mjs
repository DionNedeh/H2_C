import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {registerHooks} from 'node:module'
import {readFile} from 'node:fs/promises'
import {createPlayer} from '../src/motion.js'
import {installVisits} from '../src/visits.js'
import {createDirector} from '../src/director.js'
import {lookout} from '../src/sight.js'
import {cities,quaySurvey,terrace} from '../src/isles.js'
import {quayside,quaysidePlan} from '../src/quayside.js'
import {cutwater,fleet,horizonLife,sailing} from '../src/horizon-life.js'
import {lighting} from '../src/light.js'
import {stalls} from '../src/vesper.js'

// The build turns pictures into text. Here an empty one will do.
registerHooks({load:(url,context,next)=>url.endsWith('.png')?{format:'module',source:"export default ''",shortCircuit:true}:next(url,context)})
const {furnish}=await import('../src/furnishings.js')
const {batcher}=await import('../src/art.js')
const read=name=>readFile(new URL('../src/'+name,import.meta.url),'utf8')
const [brass,pearl]=cities
const canvas=new Proxy({measureText:s=>({width:s.length*9})},{get:(o,k)=>o[k]??(()=>canvas)})
globalThis.document??={createElement:()=>({getContext:()=>canvas})}

// How brightly a point light of Three shines on something at a distance.
const shine=(l,d)=>l.intensity/Math.max(d**l.decay,.01)*Math.min(1,Math.max(0,1-(d/l.distance)**4))**2
function stage(){
  const scene=new T.Scene(),lights=lighting(scene)
  const renderer={shadowMap:{render(){}},autoClear:true,setRenderTarget(){},render(){},getDrawingBufferSize:v=>v.set(960,540)}
  lights.resize(renderer,true,true)
  scene.userData.lanterns=[]
  const [,back]=scene.children.filter(o=>o.isPointLight&&o.layers.isEnabled(0))
  return {lights,renderer,back,eye:new T.PerspectiveCamera(56,16/9,.075,418)}
}

test('the light behind Nyx never burns the awning of the stall that he stands before',()=>{
  const {lights,renderer,back,eye}=stage(),[x,y,z]=stalls[3],cloth=new T.Vector3()
  let closest=9,brightest=0
  for(let ahead=1.9;ahead<4;ahead+=.05)for(const side of [-.5,0,.5]){
    const p=new T.Vector3(x+side,y,z+ahead),ears=p.clone().setY(y+1.6)
    eye.position.set(x+side*1.6,y+2.4,z+ahead+5);eye.lookAt(p);eye.updateMatrixWorld()
    lights.render(renderer,eye,{p},true)
    const own=shine(back,back.position.distanceTo(ears))
    assert.ok(own>2&&own<3.6,'His rim of light stays as it was')
    for(let i=-4;i<=4;i++){
      const d=back.position.distanceTo(cloth.set(x+i*.316,y+2.16,z+1.09))
      closest=Math.min(closest,d);brightest=Math.max(brightest,shine(back,d)/own)
    }
  }
  assert.ok(closest<.25,'The light does come within a hand of the cloth')
  assert.ok(brightest<3.5,'The cloth is '+brightest.toFixed(1)+' times as bright as Nyx')
  lights.dispose()
})

// The mirror of the sun on level paving that lies toward it, as Three lights
// it: how much comes back to an eye at the height of the lens.
function gleam(d,rough,metal){
  const away=[d/Math.hypot(d,2.3),2.3/Math.hypot(d,2.3)],sun=[-.785,.62],half=[away[0]+sun[0],away[1]+sun[1]],l=Math.hypot(...half)
  const nh=half[1]/l,vh=(away[0]*half[0]+away[1]*half[1])/l,nl=sun[1],nv=away[1],a=rough**4,f=.04*(1-metal)+.38*metal
  const spread=a/(Math.PI*(nh*nh*(a-1)+1)**2),open=.5/(nl*Math.sqrt(nv*nv*(1-a)+a)+nv*Math.sqrt(nl*nl*(1-a)+a))
  return spread*open*(f+(1-f)*(1-vh)**5)*nl*2.6
}
test('a street of either city that runs toward the low sun is no longer one white sheet',async()=>{
  const quays=await read('quays.js')
  // The gleam close by is eased as on the paving of Vesper.
  assert.match(quays,/groundLights\(shader\)/)
  assert.doesNotMatch(quays,/localLights/)
  const [,from,to]=quays.match(/float afar=smoothstep\(([.\d]+),([.\d]+),range\);/).map(Number)
  const [,far]=quays.match(/roughnessFactor=mix\(roughnessFactor,max\(roughnessFactor,([.\d]+)\),afar\);/).map(Number)
  assert.match(quays,/metalnessFactor\*=[^;]*\(1\.-afar\);/)
  const stone=.57*.85
  for(const d of [8,10,14,20,30]){
    const k=T.MathUtils.smoothstep(d,from,to),before=gleam(d,stone,.14),after=gleam(d,stone+(far-stone)*k,.14*(1-k))
    assert.ok(before>.5&&after<before*.2,[d,before,after].join())
  }
  // Nyx still walks on wet stone.
  assert.ok(gleam(3,stone+(far-stone)*T.MathUtils.smoothstep(3,from,to),.14)>.35)
})

function framed(x,z,yaw,solid,seconds=4,steady=false){
  const s=createPlayer(),camera=new T.PerspectiveCamera(56,16/9,.075,418)
  let t=0
  installVisits(s,()=>{});s.restore(x,z,yaw)
  const shot=createDirector({camera,player:s,view:{steady},obstacles:solid,clock:()=>t})
  shot.cut(yaw,.2);shot.settle(6);shot.skip()
  for(;t<seconds;t+=1/60){shot.blend(1);shot.update(1/60,s)}
  const on=h=>s.p.clone().setY(s.p.y+h).project(camera)
  return {s,camera,on}
}

test('with a wall at his back the lens climbs until all of Nyx and the street before him are in view',()=>{
  // The Nacre Court: the great shell close behind him, a column on each hand.
  const court=[{x:5,z:-142,y:4.56,r:2.75,h:5.77},{x:10.43,z:-142.76,y:4.83,r:.62,h:7.33},{x:8.37,z:-146.32,y:4.8,r:.62,h:7.33}]
  // A steady camera never turns by itself, so here the court holds it in.
  const {s,camera,on}=framed(8,-144,2.2,court,4,true)
  assert.ok(Math.hypot(camera.position.x-s.p.x,camera.position.z-s.p.z)<1,'The wall still holds the lens in')
  const paws=on(0),ears=on(1.7)
  assert.ok(paws.y>-.95&&ears.y<-.5,'paws at '+paws.y.toFixed(2)+', ears at '+ears.y.toFixed(2))
  assert.ok(camera.position.distanceTo(s.p.clone().setY(s.p.y+1.6))>2.2,'He is not all crown')
  // Some paces ahead of him the street lies well inside the frame.
  const ahead=s.p.clone().add(new T.Vector3(Math.sin(2.2),0,Math.cos(2.2)).multiplyScalar(6)).project(camera)
  assert.ok(ahead.y<.9)
  // Whatever hangs over him keeps the lens below it.
  const bough={x:8,z:-144,y:s.p.y+3.5,r:1.6,h:.6,koiOnly:true},low=framed(8,-144,2.2,[...court,bough],4,true)
  assert.ok(low.camera.position.y<bough.y,'The lens is in the branches')
  // In the open the climb changes nothing at all.
  const climb=lookout(court)
  for(let i=0;i<60;i++)assert.equal(climb(1/60,{x:8,y:7,z:-144},3+i*.01,.4),0)
})

test('the climb is as slow at every frame rate and a passing post hardly starts it',()=>{
  const heights=[30,60,144].map(hz=>{
    const climb=lookout([]);let h=0
    climb(1,{x:0,y:3,z:0},5,0)
    for(let i=0;i<hz;i++)h=climb(1/hz,{x:0,y:3,z:0},.5,1.6)
    return h
  })
  assert.ok(Math.max(...heights)-Math.min(...heights)<.002)
  const climb=lookout([]);let last=climb(1/60,{x:0,y:3,z:0},5,0),most=0
  for(let i=0;i<60;i++){
    const h=climb(1/60,{x:i*.12,y:3,z:0},i>20&&i<29?.6:5,.5)
    assert.ok(Math.abs(h-last)<.06);last=h;most=Math.max(most,h)
  }
  assert.ok(most<.4,'A post lifted the lens by '+most)
})

test('boats, buoys and passing skiffs lay waves on the lake where they float',()=>{
  for(const city of cities){
    const rim=quaySurvey(city),waves=[],updates=[]
    quayside({city,close:new T.Group(),material:new T.MeshBasicMaterial(),metal:0xe4a463,roof:0x39366f,accent:0xffbc63,updates,
      lamps:{light(){}},free:()=>true,ripple:(x,z,strength)=>waves.push([x,z,strength])},rim)
    const {boats,buoys}=quaysidePlan(city,rim),camera=new T.PerspectiveCamera(),{x,z}=boats[1]
    camera.position.set(x+4,3,z+4)
    for(let t=0;t<60;t+=1/30)for(const update of updates)update(t,camera)
    const own=waves.filter(w=>w[0]===x&&w[1]===z)
    assert.ok(own.length>=10&&own.length<=12,'One wave to a swell, not '+own.length)
    for(const [a,b,strength] of waves){
      assert.ok([...boats,...buoys].some(o=>o.x===a&&o.z===b)&&strength>0&&strength<1)
      assert.ok(Math.hypot(a-x-4,b-z-4)<18)
    }
    // Nobody is there to see them, and the lake is left to others.
    waves.length=0;camera.position.set(x,3,z+90)
    for(let t=60;t<90;t+=1/30)for(const update of updates)update(t,camera)
    assert.equal(waves.length,0)
  }
  const scene=new T.Scene(),group=new T.Group(),updates=[],waves=[]
  scene.add(group);scene.userData.ripple=(...w)=>waves.push(w)
  horizonLife(group,updates,[brass,pearl].map(c=>({x:c.x,y:0,z:c.z})))
  const skiff=fleet().find(o=>o.size<.6),p=new T.Vector3(),camera=new T.PerspectiveCamera()
  let away=0
  for(let t=0;t<30;t+=1/30){
    sailing(skiff,t,p)
    camera.position.set(p.x+12,3,p.z);camera.lookAt(p);camera.updateMatrixWorld()
    const before=waves.length
    for(const update of updates)update(t,camera)
    for(const [x,z] of waves.slice(before)){
      assert.ok(Math.hypot(x-camera.position.x,z-camera.position.z)<cutwater.range+3)
      if(Math.hypot(x-p.x,z-p.z)>1.4)away++
    }
  }
  assert.ok(waves.length-away>24&&waves.length-away<30,waves.length-away+' waves from one bow')
})

test('every glow over a round shop window lies flat on it, so that the glass cannot cut one in two',()=>{
  const root=new T.Group(),map=new T.Texture()
  furnish(root,batcher(root),{glass:map,sky:map},[],null)
  root.updateMatrixWorld(true)
  const at=new T.Vector3(),windows=[]
  for(const s of [-1,1])for(const z of [-4.94,4.94])windows.push([6.6*s,3.62,z])
  root.traverse(o=>{
    if(!o.isSprite)return
    o.getWorldPosition(at)
    for(const [x,y,z] of windows)if(Math.hypot(at.y-y,at.z-z)<1.1)
      assert.ok(Math.abs(at.x-x)>o.scale.x/2,'A glow that faces the lens stands half behind the glass')
  })
  // Four glows and four panes, each lot in one draw.
  const flat=root.children.filter(o=>o.isMesh&&o.material.blending===T.AdditiveBlending&&o.geometry.attributes.position.count===16)
  assert.equal(flat.length,1)
  const {position}=flat[0].geometry.attributes
  for(let i=0;i<position.count;i++)assert.ok(Math.abs(Math.abs(position.getX(i))-6.46)<1e-4)
})
