import {test,after} from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import * as T from 'three'
import {createPlayer,obstacles,tau,v} from '../src/motion.js'
import {brass,cities,postRuns,wards,cityRoutes,spot} from '../src/isles.js'
import {chase,keepers,doors,wildlife,clock} from '../src/almanac.js'
import {guestHouses,ramblers} from '../src/places.js'
import {elevation} from '../src/land.js'
import {installVisits} from '../src/visits.js'
import {newJournal} from '../src/progress.js'
import {prepareDraws,checkFixed} from '../src/rendering.js'
import {localLights} from '../src/lamplight.js'
import {train,cogOutline,cogWheel,castMetal,tempo,foundry,polished} from '../src/clockwork.js'
import {paradeAt,track} from '../src/parade.js'

// Brasswick as a clock: its gardens, its wheels, the parade below the dials
// and the basket line. The world is built once, as the game builds it.
const pictures=registerHooks({load(url,context,next){
  return url.endsWith('.png')?{format:'module',source:'export default ""',shortCircuit:true}:next(url,context)
}})
const old=Object.getOwnPropertyDescriptor(globalThis,'document')
const brush=new Proxy({measureText:text=>({width:text.length*8.75})},{get:(o,k)=>o[k]??(()=>brush)})
globalThis.document={createElement:()=>({getContext:()=>brush})}
T.TextureLoader.prototype.load=()=>new T.Texture()
after(()=>{
  if(old)Object.defineProperty(globalThis,'document',old)
  else delete globalThis.document
})
const {createGarden}=await import('../src/garden.js')
const {plots,makeRoom,inGarden,onCourse,courses}=await import('../src/brass-garden.js')
const {basketAt,baskets,cables}=await import('../src/brass-works.js')
pictures.deregister()
const town=new T.Group(),draw=createGarden(town),s=createPlayer(),eye=new T.PerspectiveCamera(56,16/9,.075,418)
installVisits(s);s.journal=newJournal();prepareDraws(town)
const main=town.getObjectByName(brass.name),close=town.userData.streets[0]
const named=name=>{let found;town.traverse(o=>{if(o.name===name)found=o});return found}
let time=0
function look(p,frames=1){
  s.p.copy(p);eye.position.set(p.x-4,p.y+3,p.z-5);eye.lookAt(p.x,p.y+1,p.z);eye.updateMatrixWorld()
  for(let i=0;i<frames;i++)draw(time+=1/60,eye,s,null)
}
const sites=plots.map(p=>({...p,x:brass.x+p.u,z:brass.z+p.w}))
const gap=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z)

test('the clock gardens leave every road, door, post and meeting place free',()=>{
  const places=[clock,...chase,...postRuns.flat(),...keepers.map(k=>k.p),...doors.map(d=>d.p),...wildlife.map(w=>w.p),
    ...wards.map(w=>w.p),...guestHouses.map(h=>h.door)].filter(p=>gap(p,brass)<brass.r)
  assert.ok(places.length>30)
  for(const plot of sites){
    const {kind,r}=plot
    assert.ok(Math.hypot(plot.u,plot.w)+r<33,kind+' stands on the isle')
    for(const p of places)assert.ok(gap(plot,p)>r+.75,`${kind} at ${plot.u}, ${plot.w} is ${gap(plot,p).toFixed(2)} from ${p.x-brass.x}, ${p.z-brass.z}`)
    for(const walk of ramblers.filter(k=>k.city===brass))for(let a=0;a<tau;a+=.2){
      const {center:c,dx,dz}=walk,x=c.x+dx*Math.sin(a)+.47*Math.cos(a),z=c.z+dz*Math.sin(a)-.53*Math.cos(a)
      assert.ok(gap(plot,{x,z})>r+.3,kind+' and the walk of '+walk.name)
    }
    // Half a road is 2.04 wide on the avenue and 1.43 on the others.
    for(const [i,road] of cityRoutes[0].entries())for(const p of road)
      assert.ok(gap(plot,p)>r+(i?1.43:2.04),`${kind} at ${plot.u}, ${plot.w} is ${(gap(plot,p)-r).toFixed(2)} from road ${i}`)
    for(const q of sites)if(q!==plot)assert.ok(gap(plot,q)>r+q.r,kind+' and '+q.kind)
  }
})

test('nothing that stood on the lawns before is inside a clock garden',()=>{
  const first=obstacles.filter(o=>!o.ornament&&gap(o,brass)<brass.r)
  // The 65 trees, beds and houses, and the seat of the stray cat.
  assert.equal(first.length,66)
  for(const {kind,x,z,r} of sites)for(const o of first)
    assert.ok(gap(o,{x,z})>(o.facade?1.6:o.r)+r-.12,`${kind} at ${(x-brass.x).toFixed(1)}, ${(z-brass.z).toFixed(1)} meets ${(o.x-brass.x).toFixed(1)}, ${(o.z-brass.z).toFixed(1)}`)
})

test('every new solid belongs to a garden or stands clear in the lawn',()=>{
  const added=obstacles.filter(o=>o.ornament)
  assert.ok(added.length>30&&added.length<70,added.length+' solids')
  for(const o of added){
    assert.ok(gap(o,brass)<33)
    for(const [i,road] of cityRoutes[0].entries())for(const p of road)
      assert.ok(gap(o,p)>o.r+(i?1.43:2.04)+.1,'a solid by road '+i)
    for(const p of [...chase,...postRuns.flat(),...keepers.map(k=>k.p),...doors.map(d=>d.p),...wildlife.map(w=>w.p)])
      assert.ok(gap(o,p)>o.r+.9)
    // A runner takes the straight line from one arch or post to the next.
    const local=`${(o.x-brass.x).toFixed(1)}, ${(o.z-brass.z).toFixed(1)}`
    // The post has always had to step round a tree on its longest leg.
    assert.ok(onCourse(o.x,o.z,courses[0])>o.r+.6,'on the chase at '+local)
    assert.ok(onCourse(o.x,o.z,courses[1])>o.r+.2,'on the post run at '+local)
    // Low enough to jump, or rooted in the ground it stands on.
    assert.ok(o.y<elevation(o.x,o.z)+.3&&(o.h<4||o.r<.15))
  }
})

test('a bed dealt into a garden moves to its rim and every other stays',()=>{
  assert.deepEqual(makeRoom(3,4,()=>true),[3,4])
  for(const {x,z,r} of sites){
    const [u,w]=makeRoom(x+.4,z-.3,()=>true)
    assert.ok(Math.abs(Math.hypot(u-x,w-z)-r-.42)<1e-9)
    // With no room at all it stays where it was dealt.
    assert.deepEqual(makeRoom(x+.4,z-.3,()=>false),[x+.4,z-.3])
  }
  assert.ok(inGarden(sites[0].x,sites[0].z)&&!inGarden(brass.x+30,brass.z+30))
})

test('wheels in a train mesh: their teeth fall in the gaps of the next',()=>{
  const rows=[[24,0,6],[13,.75,5],[11,2.6,4]],wheels=train(rows,.058,.16,.3)
  for(let i=1;i<wheels.length;i++){
    const a=wheels[i-1],b=wheels[i],bearing=Math.atan2(b.y-a.y,b.x-a.x)
    assert.ok(Math.abs(Math.hypot(b.x-a.x,b.y-a.y)-a.r-b.r)<1e-9)
    assert.ok(Math.abs(a.rate*a.teeth+b.rate*b.teeth)<1e-9,'equal speed at the rim')
    for(const t of [0,1.7,40]){
      // The card turns its drawing by minus the angle of the wheel.
      const phase=(w,q)=>{const f=(q-w.phase-w.rate*t)*w.teeth/tau;return f-Math.floor(f)}
      const here=phase(a,bearing),there=phase(b,bearing+Math.PI)
      assert.ok(Math.abs(((here+there+.5)%1)-0)<1e-6||Math.abs(((here+there+.5)%1)-1)<1e-6,`${here} ${there}`)
    }
  }
})

test('a cast wheel is pierced, closed and lies within its own teeth',()=>{
  assert.equal(cogOutline(12,1,.2).getPoints().length,49)
  const g=cogWheel(12,1,.1,5);g.computeBoundingBox()
  const {min,max}=g.boundingBox
  assert.ok(max.x<1.16&&min.x>-1.16&&Math.abs(max.z-.05)<1e-6)
  assert.ok(Array.from(g.attributes.position.array).every(Number.isFinite))
})

test('the fox goes round once an hour, starts and stops softly and never meets the moon',()=>{
  const at=m=>({...paradeAt(m,true,{})}),step=.01
  assert.equal(at(0).march,0)
  assert.ok(Math.abs(at(tau*.5).march-tau)<1e-9)
  let last=at(0)
  for(let m=step;m<tau;m+=step){
    const now=at(m)
    assert.ok(now.march>=last.march-1e-9,'they only run forwards')
    // One lap takes more than eleven seconds. No figure jumps.
    assert.ok(now.march-last.march<.02*tau,'no jump at '+m)
    assert.ok(now.lead>.38&&now.lead<.8,'the moon keeps its lead')
    assert.ok(Math.abs(now.lead-last.lead)<.02)
    last=now
  }
  // Midnight of one hour joins the start of the next.
  const end=at(tau-1e-6),next=at(tau+1e-6)
  assert.ok(Math.abs((end.march-next.march+tau/2)%tau-tau/2)<1e-3&&Math.abs(end.lead-next.lead)<1e-3)
  // All twelve chimes are struck, and before the repair not one is.
  assert.ok(at(tau*.27).ring>12)
  assert.equal(paradeAt(5,false,{}).ring,-1)
  assert.equal(paradeAt(5,false,{}).march,0)
})

test('the parade follows the repaired clock and rests while the minute is lost',()=>{
  const mesh=named('Brasswick · Fox and moon'),shader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader}
  mesh.material.onBeforeCompile(shader)
  look(spot(brass,-8,4),3)
  const still=shader.uniforms.paces.value.clone()
  look(spot(brass,-8,4),20)
  assert.ok(Math.abs(shader.uniforms.paces.value.x-still.x)<.11,'they only tug at the spot')
  assert.equal(shader.uniforms.ringing.value,-1)
  const stage=s.voyage.stage
  s.voyage.stage=5
  look(spot(brass,-8,4),60*8)
  assert.ok(shader.uniforms.paces.value.x>1&&shader.uniforms.ringing.value>0,'off they go')
  s.voyage.stage=stage
  // The rims of the dials stand 2.85 m out. The figures pass in front of
  // them, and the ears of the fox come no higher than the lowest numerals.
  assert.ok(track.r-.25>2.95&&track.y+1.25<8.984-1.6)
})

test('the hands of the flower clock go by the great clock, and go clockwise',()=>{
  const shader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader}
  named('Brasswick · Hands and vanes').material.onBeforeCompile(shader)
  const hands=shader.uniforms.hands.value,stage=s.voyage.stage
  s.voyage.stage=0
  look(spot(brass,-8,4),3)
  const lost=hands.y
  look(spot(brass,-8,4),30)
  assert.ok(Math.abs(hands.y-lost)<.11,'the minute is still lost')
  s.voyage.stage=5
  look(spot(brass,-8,4),3)
  const before=hands.clone()
  look(spot(brass,-8,4),60)
  // A falling angle about the upward axis is clockwise from above.
  assert.ok(hands.y<before.y&&hands.x<before.x)
  assert.ok(Math.abs(hands.x-hands.y/12)<1e-9)
  s.voyage.stage=stage
})

test('the baskets keep an even pace, clear of the clock, the roofs and the ground',()=>{
  const out={p:v(0,0,0),heading:0},last=v(0,0,0)
  for(let i=0;i<baskets;i++){
    basketAt(0,i,out);last.copy(out.p)
    let heading=out.heading
    for(let t=1/30;t<130;t+=1/30){
      basketAt(t,i,out)
      const moved=out.p.distanceTo(last)
      assert.ok(moved<.09,`basket ${i} jumps ${moved.toFixed(2)} at ${t.toFixed(1)}`)
      const turn=Math.atan2(Math.sin(out.heading-heading),Math.cos(out.heading-heading))
      assert.ok(Math.abs(turn)<.3,'it swings round and does not flip')
      heading=out.heading;last.copy(out.p)
      // The body hangs 1.7 below the cable and is .55 wide.
      assert.ok(gap(out.p,clock)>3.1+.55,'past the corner of the case')
      if(gap(out.p,brass)<30)assert.ok(out.p.y-1.75>elevation(out.p.x,out.p.z)+3.4,'over the heads of the kites and trees')
    }
  }
  for(let i=0;i<4;i++)assert.ok(cables[i].sag>0&&cables[i].length>20)
})

test('the letters, the wheels and the steam are drawn in a handful of batches',()=>{
  look(spot(brass,-8,4),2)
  for(const name of ['Brasswick · Letter tube','Brasswick · Minute rails','Brasswick · Orrery fountain','Brasswick · Wheelhouses under glass',
    'Brasswick · Falling leaves','Brasswick · Hands and vanes','Brasswick · Gauges and grafts','Brasswick · Wheels on the walls','Brasswick · Steam',
    'Brasswick · Filament lamps','Brasswick · Basket line','Brasswick · Fox and moon']){
    const o=named(name)
    assert.ok(o,name)
    const {position}=o.geometry.attributes
    assert.ok(Array.from(position.array).every(Number.isFinite),name)
    if(o.isInstancedMesh)assert.ok(Array.from(o.instanceMatrix.array).every(Number.isFinite),name)
    assert.ok(o.boundingSphere?.radius>0||o.geometry.boundingSphere?.radius>0,name+' can be culled')
  }
  let extra=0
  close.traverse(o=>{if(o.isMesh&&/^Brasswick · (Clock gardens|Clipped box)/.test(o.name))extra++})
  assert.ok(extra>2&&extra<=8,extra+' garden draws')
  checkFixed(town)
})

test('the parts of the city that move ask for one number a frame',()=>{
  look(spot(brass,-8,4));const before=tempo.value
  look(spot(brass,-8,4),6)
  assert.ok(Math.abs(tempo.value-before-.1)<1e-9)
  // Nothing here uploads a buffer except the baskets, six matrices.
  const versions=()=>['Brasswick · Hands and vanes','Brasswick · Fox and moon','Brasswick · Falling leaves','Brasswick · Steam']
    .map(n=>Object.values(named(n).geometry.attributes).reduce((sum,a)=>sum+a.version,0))
  const first=versions()
  look(spot(brass,-8,4),30)
  assert.deepEqual(versions(),first)
})

test('the letter tube is held up all the way and hangs over every head',()=>{
  const {position}=named('Brasswick · Letter tube').geometry.attributes,p=v(0,0,0)
  const posts=obstacles.filter(o=>o.ornament&&o.r===.13)
  assert.ok(posts.length>=2,posts.length+' posts')
  for(let i=0;i<position.count;i++){
    p.fromBufferAttribute(position,i)
    assert.ok(p.y>elevation(p.x,p.z)+2.6,'overhead')
    assert.ok(gap(p,brass)<32&&gap(p,clock)>12)
  }
})

test('from another isle the small moving things rest',()=>{
  look(v(0,elevation(0,0),0),2)
  for(const name of ['Brasswick · Steam','Brasswick · Basket line','Brasswick · Wheels on the walls'])assert.equal(named(name).visible,false,name)
  look(spot(brass,-8,4),2)
  for(const name of ['Brasswick · Steam','Brasswick · Basket line','Brasswick · Wheels on the walls'])assert.equal(named(name).visible,true,name)
})

test('every new surface finds its places in the shaders it extends',()=>{
  // A missed hook would only show in a browser. Each shader must change and
  // lit ones must keep the lamplight of the city.
  const libs={MeshStandardMaterial:'standard',MeshLambertMaterial:'lambert',MeshBasicMaterial:'basic'}
  const plain={}
  let seen=0
  const visit=o=>{
    if(!o.isMesh||!/^Brasswick · (Clock gardens|Clipped box|Sprays|Falling|Hands|Gauges|Wheels|Wheelhouses|Letter|Minute rails|Orrery|Steam|Filament|Basket|Fox|Line)/.test(o.name))return
    const lib=T.ShaderLib[libs[o.material.type]]
    const shader={uniforms:{},vertexShader:lib.vertexShader,fragmentShader:lib.fragmentShader}
    o.material.onBeforeCompile(shader);seen++
    assert.notEqual(shader.fragmentShader,lib.fragmentShader,o.name)
    assert.doesNotMatch(shader.fragmentShader+shader.vertexShader,/undefined|NaN|\[object/,o.name)
    if(o.material.type!=='MeshBasicMaterial'){
      const key=o.material.type
      if(!plain[key]){plain[key]={uniforms:{},vertexShader:lib.vertexShader,fragmentShader:lib.fragmentShader};localLights(plain[key])}
      for(const u of Object.keys(plain[key].uniforms))assert.ok(u in shader.uniforms,o.name+' lacks '+u)
    }
    assert.match(shader.fragmentShader,/#include <colorspace_fragment>/)
  }
  main.traverse(visit)
  assert.ok(seen>=14,seen+' surfaces')
  // A casting without grades of its own can be all of one kind.
  const shader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader}
  castMetal(shader,polished)
  assert.match(shader.fragmentShader,/const float vGrade=1\.0;/)
  assert.doesNotMatch(shader.vertexShader,/attribute float grade/)
  const cast=foundry();cast.add(new T.BoxGeometry(),0xffffff,polished);cast.limb(cast.add(new T.BoxGeometry(),0xffffff),3)
  const g=cast.shape()
  assert.deepEqual([...new Set(g.attributes.limb.array)],[0,3])
  assert.ok(cast.empty)
})
