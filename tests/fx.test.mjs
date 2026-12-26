import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createPlayer,natural,passage,v} from '../src/motion.js'
import {installVisits} from '../src/visits.js'
import {newJournal,ranks} from '../src/progress.js'
import {strideController} from '../src/stride.js'
import {elevation} from '../src/land.js'
import {chapter} from '../src/almanac.js'

// The sprites are painted once on a canvas. A brush that accepts anything
// stands in for it.
const old=Object.getOwnPropertyDescriptor(globalThis,'document')
const brush=new Proxy({},{get:(o,k)=>o[k]??(()=>brush)})
globalThis.document={createElement:()=>({getContext:()=>brush})}
const {magic}=await import('../src/magic.js')
const {leapGuide}=await import('../src/aim.js')
const {stream}=await import('../src/koi.js')
const {plume,puff}=await import('../src/plume.js')
const {sparkPool,recipes,drip}=await import('../src/fx.js')
const {ribbonSet,dye,trailOf,shed}=await import('../src/trails.js')
const {footing,rates}=await import('../src/footwork.js')
const {figures}=await import('../src/signatures.js')
test.after(()=>{old?Object.defineProperty(globalThis,'document',old):delete globalThis.document})

const width=32
const finite=(pool,why)=>{
  for(let i=0;i<pool.count*width;i++)assert.ok(Number.isFinite(pool.data[i]),why+': value '+i%width+' of spark '+Math.floor(i/width))
}
const white=new T.Color(1,1,1)
const begin=()=>{
  const scene=new T.Group(),fx=magic(scene),s=createPlayer()
  installVisits(s);s.journal=newJournal()
  return {scene,fx,s}
}
// Play the real simulation at its own 120 steps a second and draw at `rate`.
function play(rate,seconds,script){
  const {fx,s,scene}=begin(),stride=strideController(),frames=[]
  let steps=0
  const keys={move:v(),aim:v(0,0,-1)},born=[]
  for(let i=0;i<seconds*rate;i++){
    while(steps<(i+1)*120/rate){script(s,keys,steps/120);s.step(1/120,keys);keys.jump=false;steps++}
    s.stride=stride(1/rate,s)
    fx.update((i+1)/rate,1/rate,s)
    frames.push(fx.sparks.count);born.push(fx.sparks.born)
  }
  return {fx,s,scene,frames,born}
}

test('the guide uploads all marks since its last draw, including a change of path or head',()=>{
  const {scene,fx,s}=begin(),q=s.quest
  const strand=scene.children.find(o=>o.isPoints&&o.geometry.attributes.order)
  const {geometry}=strand,{position}=geometry.attributes
  const tick=()=>fx.update(0,1/60,s)
  q.stage='shoal'
  q.school.add(v(0,1,1));tick()
  position.onUploadCallback()
  q.school.add(v(1,2,3));tick()
  assert.deepEqual(position.updateRanges,[{start:3,count:3}])
  q.school.add(v(2,3,4));tick()
  assert.deepEqual(position.updateRanges,[{start:3,count:6}])
  position.onUploadCallback()
  q.stage='lead'
  for(let i=0;i<position.count;i++)q.road.add(v(i,1,2))
  tick()
  assert.deepEqual(position.updateRanges,[{start:0,count:position.array.length}])
  position.onUploadCallback()
  q.road.add(v(position.count,1,2));tick()
  assert.deepEqual(position.updateRanges,[{start:0,count:position.array.length}])
  assert.equal(position.getX(0),1)
  for(const travel of [0,1,19,19.1,1599,1600,1601]){
    q.travel=travel;tick()
    const start=Math.max(0,q.road.keys.findIndex(key=>key.s>=travel))
    assert.deepEqual(geometry.drawRange,{start,count:q.road.keys.length-start})
  }
})

test('a plume keeps both sides of a wrap until upload and trims only spent puffs',()=>{
  const mist=plume(new T.Group(),8),g=mist.points.geometry,{birth,going}=g.attributes
  const emit=(n,kind)=>{for(let i=0;i<n;i++)mist.emit(kind,v(i,2,3),0,1,0)}
  mist.tick(5);emit(6,puff.spark)
  assert.deepEqual(g.drawRange,{start:0,count:6})
  for(const attr of [birth,going])attr.onUploadCallback()
  mist.tick(6);emit(2,puff.smoke)
  assert.deepEqual(g.drawRange,{start:6,count:2})
  mist.tick(6.1);emit(3,puff.steam)
  assert.deepEqual(g.drawRange,{start:0,count:8})
  for(const attr of [birth,going])assert.deepEqual(attr.updateRanges,[{start:24,count:8},{start:0,count:12}])
  mist.tick(9)
  assert.deepEqual(g.drawRange,{start:6,count:2})
  mist.tick(11)
  assert.equal(g.drawRange.count,0)
  mist.tick(6.2)
  assert.deepEqual(g.drawRange,{start:0,count:8})
  // Several turns of the entire ring without presenting a picture.
  emit(36,puff.splash)
  for(const attr of [birth,going]){
    const sent=new Float32Array(attr.array.length)
    assert.ok(attr.updateRanges.length<=2)
    for(const {start,count} of attr.updateRanges)sent.set(attr.array.subarray(start,start+count),start)
    assert.deepEqual(sent,attr.array)
  }
})

test('the pool never grows, keeps the newest sparks and forgets each one when its time is up',()=>{
  const pool=sparkPool(new T.Group(),64)
  for(const kind of Object.values(recipes))assert.ok(kind.life[0]>0&&kind.life[1]<=3&&kind.tile>=0,JSON.stringify(kind))
  pool.plain(white)
  for(let i=0;i<500;i++)pool.put(recipes.mote,i,1,2,.1,.2,.3)
  assert.equal(pool.count,64);assert.equal(pool.born,500)
  const kept=new Set(Array.from({length:64},(_,i)=>pool.data[i*width]))
  assert.equal(kept.size,64);assert.ok(Math.min(...kept)>=500-64,'an old spark was kept instead')
  // One that lasts far longer sits in the middle while its neighbours go.
  pool.brush.slow=8;pool.put(recipes.pearl,-7,0,0);pool.brush.slow=1
  let before=pool.count
  for(let i=0;i<200;i++){
    pool.step(1/60);pool.show()
    assert.ok(pool.count<=before);before=pool.count
    for(let k=0;k<pool.count;k++)assert.ok(pool.clock<pool.data[k*width+3]+pool.data[k*width+7]+1e-4,'a spark outlived its life')
  }
  assert.equal(pool.count,1);assert.equal(pool.data[0],-7)
  for(let i=0;i<900;i++)pool.step(1/60)
  pool.show()
  assert.equal(pool.count,0);assert.equal(pool.clock,0);assert.equal(pool.mesh.visible,false)
  assert.equal(pool.mesh.geometry.instanceCount,0)
})

test('a spark can wait for its moment, and a long evening leaves its clock exact',()=>{
  const pool=sparkPool(new T.Group(),16),slots=[]
  pool.plain(white).delay=.5;pool.put(recipes.pearl,1,2,3)
  assert.equal(pool.data[3],.5)
  for(let i=0;i<60;i++)pool.step(1/60)
  assert.equal(pool.count,1)
  // Something is always in the air, so the clock can never start again by itself.
  pool.plain(white).slow=2
  for(let i=0;i<60*950;i++){
    if(i%40===0)pool.put(recipes.pearl,i,0,0)
    pool.step(1/60)
    if(i>600&&i%600===0)slots.push(pool.count)
    assert.ok(pool.clock<=900.1)
    assert.ok(pool.count>0&&pool.count<=16)
  }
  assert.ok(Math.max(...slots)-Math.min(...slots)<=1,slots.join())
  finite(pool,'after sixteen minutes')
})

test('fractions of a spark carry over, so a second holds the same number at any refresh rate',()=>{
  for(const rate of [24,30,60,75,144,240])for(const amount of [9,44,64,160]){
    const feed=drip()
    let sum=0
    for(let i=0;i<10*rate;i++){
      const n=feed.take(amount,1/rate)
      for(let k=0;k<n;k++)assert.ok(feed.lag(k)>-1e-6&&feed.lag(k)<=1/rate+1/amount)
      sum+=n
    }
    assert.ok(Math.abs(sum-10*amount)<=1,rate+' Hz: '+sum+' of '+10*amount)
  }
})

test('ribbons stay in their own ring, break where they are lifted and fade away on their own',()=>{
  const set=ribbonSet(new T.Group(),3,48),p=v(),s={journal:{trail:0}}
  const tick=(on,i,dt)=>{
    set.step(dt)
    if(on){p.set(Math.sin(i*dt*4),1,i*dt*8);set.draw(1,p,dt,dye(trailOf(s),i*dt))}
    set.show()
  }
  for(const rate of [30,60,144]){
    set.clear()
    for(let i=0;i<rate*3;i++)tick(true,i,1/rate)
    assert.ok(set.mesh.visible)
    // Only the ribbon that was led has any points, and they are a sixtieth apart.
    const born=[]
    for(let k=0;k<set.total;k++){
      const time=set.data[k*16+3]
      assert.equal(time>-1e3,k>=51&&k<102,'slot '+k)
      if(k>=51&&k<99)born.push(time)
    }
    born.sort((a,b)=>a-b)
    for(let i=1;i<47;i++)assert.ok(Math.abs(born[i]-born[i-1]-1/60)<2e-3,rate+' Hz: '+(born[i]-born[i-1]))
    for(const x of set.data)assert.ok(Number.isFinite(x))
    set.rest(1)
    for(let i=0;i<rate;i++)tick(false,i,1/rate)
    assert.equal(set.mesh.visible,false,'the ribbon never let go')
  }
})

test('only joints rejected by the ribbon shader are left off the end of its draw',()=>{
  const set=ribbonSet(new T.Group()),{mesh,data,total}=set,look=dye(trailOf({}),0)
  function lead(id,frames){
    for(let frame=0;frame<frames;frame++){
      set.step(1/60);set.draw(id,v(frame,1,id),1/60,look);set.show()
      const {instanceCount}=mesh.geometry,now=mesh.material.uniforms.now.value
      assert.ok(instanceCount<=total-3)
      for(let i=instanceCount;i<total-3;i++){
        const a=(i+1)*16,b=(i+2)*16
        assert.ok(data[a+5]<=0||(now-data[b+3])/data[a+5]>=1,'live joint '+i)
      }
    }
    set.rest(id)
    return mesh.geometry.instanceCount
  }
  assert.equal(lead(5,60),total-3)
  set.clear()
  assert.equal(lead(0,60),51)
  assert.equal(lead(2,60),153)
  assert.equal(lead(0,2),153,'the earlier ribbon is still fading')
  set.step(2);set.show()
  assert.equal(lead(0,2),51)
})

test('a run, a stop, a somersault and a landing throw the same sparks on every screen',()=>{
  const script=(s,k,time)=>{
    k.move.set(0,0,time<1.6||time>2.4?-1:0);k.sprint=time<1.6
    k.jump=Math.abs(time-3)<.004||Math.abs(time-3.3)<.004
  }
  const born=[],most=[]
  for(const rate of [30,60,120]){
    const {fx,frames}=play(rate,4.6,script)
    finite(fx.sparks,rate+' Hz')
    born.push(fx.sparks.born);most.push(Math.max(...frames))
    assert.ok(Math.max(...frames)<fx.sparks.size*.5,'the pool is too small: '+Math.max(...frames))
  }
  assert.ok(born[1]>120,'only '+born[1])
  for(const n of born)assert.ok(Math.abs(n/born[1]-1)<.12,born.join(' / '))
})

test('a hard stop out of a sprint throws one slide, a stroll throws none',()=>{
  const slide=(rate,sprint)=>{
    const {fx,born}=play(rate,1.5,(s,k,time)=>{k.move.set(0,0,time<.9?-1:0);k.sprint=sprint&&time<.9})
    return fx.sparks.born-born[Math.floor(.9*rate)-1]
  }
  for(const rate of [30,60,144]){
    const n=slide(rate,true)
    assert.ok(n>=28&&n<=48,rate+' Hz: '+n)
    assert.ok(slide(rate,false)<8,rate+' Hz: '+slide(rate,false))
  }
})

test('standing still throws nothing, and a steady view keeps the wind out of the picture',()=>{
  const {fx,s}=begin()
  for(let i=0;i<300;i++)fx.update(i/60,1/60,s)
  assert.equal(fx.sparks.born,0);assert.equal(fx.sparks.mesh.visible,false);assert.equal(fx.ribbons.mesh.visible,false)
  const run=steady=>{
    const {fx,s}=begin();fx.steady=steady
    s.sprint=1;s.vel.set(0,0,-12.5)
    for(let i=0;i<120;i++){s.p.set(0,0,10-i*12.5/60);fx.update(i/60,1/60,s)}
    return fx.sparks.born
  }
  const free=run(false),calm=run(true)
  assert.ok(Math.abs(free-calm-2*rates.wind)<=2,free+' and '+calm)
  assert.ok(calm>=2*rates.sprint-2)
})

test('the ground knows its water, its paving and its lawns on all three islands',()=>{
  const at=(x,z)=>footing(x,elevation(x,z),z)
  assert.equal(at(0,10),'stone');assert.equal(at(-24,-24),'water');assert.equal(at(27,-11),'water');assert.equal(at(-4.5,2),'water')
  assert.equal(at(-6,12),'turf')
  assert.equal(at(106,-12),'stone');assert.equal(at(3,-120),'stone')
  let turf=0
  for(let a=0;a<60;a++)for(const [x,z] of [[106,-13],[0,-139]])
    if(at(x+28*Math.sin(a/9.55),z+28*Math.cos(a/9.55))==='turf')turf++
  assert.ok(turf>20,turf+' lawns around the two cities')
})

test('six trails differ in what they are made of, keep the colours of the journal and stay finite',()=>{
  const made=new Set(),ribbons=new Set()
  ranks.forEach((rank,trail)=>{
    const look=trailOf({journal:{trail}}),pool=sparkPool(new T.Group(),256)
    assert.deepEqual(look.colors.map(c=>c.getHex()),rank.colors)
    pool.plain(white)
    for(let i=0;i<200;i++)shed(pool,look,0,0,0,1,1,1)
    const tiles=Array.from({length:200},(_,i)=>pool.data[i*width+24])
    made.add([...new Set(tiles)].sort().join());ribbons.add(look.style)
    // More than one kind of thing, and every colour of the palette.
    assert.ok(new Set(tiles).size>=2)
    assert.equal(new Set(Array.from({length:200},(_,i)=>[0,1,2].map(k=>(pool.data[i*width+12+k]/pool.data[i*width+13]).toFixed(3)).join())).size>=rank.colors.length,true)
    finite(pool,rank.trail)
  })
  assert.equal(made.size,6);assert.equal(ribbons.size,6)
})

test('every reward has its own ceremony, noticed once, in the open air and in a shop',()=>{
  const settle=(fx,s,room)=>{for(let i=0;i<600;i++)room?fx.indoors(20+i/60,1/60,s):fx.update(20+i/60,1/60,s)}
  const seen={}
  const gifts={
    star:s=>s.journal.earned.set('leap',1),light:s=>s.voyage.marks.add(chapter[0].id),riddle:s=>s.voyage.marks.add('door/0'),
    memory:s=>s.luna.memories.add(0),postcard:s=>s.luna.postcards.add(7),letter:s=>{s.visits.lastPosted={id:'x'}},
    order:s=>s.visits.done.add('x'),ring:s=>{s.rings++},festival:s=>{s.quest.stage='open';s.quest.docked=1;s.quest.finale++},aurora:s=>{s.voyage.flare=9},
    weave:s=>s.links.push(passage(1,2,[v(0,1,0),v(2,3,-4),v(4,1,-9)])),
    level:s=>{for(let i=0;i<4;i++)s.journal.earned.set('order/'+i,0)}
  }
  for(const room of [null,{id:'x',trade:'bakery'}])for(const [name,give] of Object.entries(gifts)){
    const {fx,s}=begin(),tick=t=>room?fx.indoors(t,1/60,s):fx.update(t,1/60,s)
    s.room=room
    for(let i=0;i<20;i++)tick(i/60)
    assert.equal(fx.sparks.born,0)
    give(s);tick(.34)
    const first=fx.sparks.born
    assert.ok(first>8,name+' went unnoticed')
    finite(fx.sparks,name)
    assert.ok(fx.sparks.count<=360,name+' fills the air with '+fx.sparks.count)
    seen[name]=first
    for(let i=0;i<20;i++)tick(.4+i/60)
    assert.equal(fx.sparks.born,first,name+' was played twice')
    settle(fx,s,room)
    assert.equal(fx.sparks.count,0,name+' never ended');assert.equal(fx.sparks.mesh.visible,false)
  }
  assert.ok(new Set(Object.values(seen)).size>6)
  // Opening a saved game is not an achievement.
  const {fx,s}=begin();fx.update(0,1/60,s)
  for(let i=0;i<30;i++)s.journal.earned.set('star/'+i,0)
  for(let i=0;i<12;i++)s.voyage.marks.add('light/'+i)
  fx.update(.02,1/60,s);assert.equal(fx.sparks.born,0)
})

test('the constellations are whole drawings with every star joined up',()=>{
  assert.ok(figures.length>=6);assert.equal(new Set(figures.map(f=>f.name)).size,figures.length)
  for(const {name,stars,links} of figures){
    assert.ok(stars.flat().every(x=>Math.abs(x)<=1),name)
    const reached=new Set([links[0][0]])
    for(const [a,b] of links){assert.ok(reached.has(a)||reached.has(b),name+' lifts the pen');reached.add(a);reached.add(b)}
    assert.equal(reached.size,stars.length,name)
  }
})

test('doors and journeys leave the sparks behind, and nothing joins the two places',()=>{
  const {fx,s}=begin()
  s.sprint=1;s.vel.set(0,0,-12.5)
  for(let i=0;i<60;i++){s.p.set(0,0,10-i*12.5/60);fx.update(i/60,1/60,s)}
  assert.ok(fx.sparks.count>0&&fx.ribbons.mesh.visible)
  s.room={id:'x',trade:'bakery'};s.p.set(0,0,3);fx.indoors(1,1/60,s)
  assert.equal(fx.sparks.count,0);assert.equal(fx.ribbons.mesh.visible,false)
  s.room=null
  for(let i=0;i<30;i++){s.p.set(0,0,10-i*12.5/60);fx.update(2+i/60,1/60,s)}
  s.p.set(100,elevation(100,-12),-12);fx.update(2.6,1/60,s)
  s.p.z-=.2;fx.update(2.62,1/60,s)
  // No joint of a ribbon spans the gap between the islands.
  const {data,total}=fx.ribbons
  for(let k=0;k<total-1;k++){
    const a=k*16,b=a+16
    if(data[a+3]<-1e3||data[b+3]<data[a+3]||data[b+4]<0||data[a+7]!==data[b+7])continue
    assert.ok(Math.hypot(data[a]-data[b],data[a+2]-data[b+2])<3)
  }
})

test('the shaders and the draws they need stay few and share one program per kind',()=>{
  const {scene,fx,s}=begin()
  fx.update(0,1/60,s)
  const draws=[]
  scene.traverse(o=>{if((o.isMesh||o.isPoints)&&/^(Sparks|Ribbons|Contact shade|Leap line|Leap landing|Sky ring film)$/.test(o.name))draws.push(o)})
  assert.equal(draws.length,6)
  for(const o of draws){
    // Premultiplied, so that light adds, dust covers and the canvas behind
    // Light stays opaque.
    const m=o.material
    assert.equal(m.blendSrc,T.OneFactor);assert.equal(m.blendDst,T.OneMinusSrcAlphaFactor);assert.equal(m.depthWrite,false)
    const names=[...m.vertexShader.matchAll(/attribute \w+ ([\w,]+);/g)].flatMap(x=>x[1].split(','))
    assert.ok(names.length<15,'WebGL promises sixteen attributes')
    for(const name of names)assert.ok(o.geometry.attributes[name],o.name+' has no '+name)
  }
  // Two uploads of the same frame never reach past the buffer.
  fx.burst(v(0,1,0),150,0xffd76b,7);fx.sparks.show()
  const buffer=fx.sparks.mesh.geometry.attributes.s0.data
  assert.equal(buffer.updateRanges.length,1)
  assert.ok(buffer.updateRanges[0].start+buffer.updateRanges[0].count<=buffer.array.length)
})

test('a woven path keeps its triangle order and takes one distance lookup per frame and glint',()=>{
  const curve=natural.curve.clone(),lookup=curve.getUtoTmapping
  let calls=0
  curve.getUtoTmapping=function(u){calls++;return lookup.call(this,u)}
  const path=stream(new T.Group(),curve,true)
  const {geometry:g}=path.g.getObjectByName('Koi path'),{position,lace}=g.attributes
  const drops=path.g.children.find(o=>o.isPoints).geometry.attributes
  const slices=T.MathUtils.clamp(Math.ceil(path.length*3.4),60,170)
  assert.equal(calls,slices+1+drops.phase.count)
  const indices=[]
  for(let i=0;i<position.count;i+=2){
    const row=i/2%(slices+1),p=natural.curve.getPointAt(row/slices).toArray().map(Math.fround)
    for(const j of [i,i+1]){
      assert.deepEqual(v().fromBufferAttribute(position,j).toArray(),p)
      assert.equal(lace.getX(j),j===i?-1:1)
    }
    if(row)indices.push(i-2,i-1,i+1,i-2,i+1,i)
  }
  assert.deepEqual(g.index.array,new Uint16Array(indices))
})

test('a held aim reuses its knots while the beads keep moving and a new aim resamples',()=>{
  const scene=new T.Group(),guide=leapGuide(scene),curve=natural.curve.clone(),get=curve.getPoint
  const beads=scene.children.find(o=>o.isInstancedMesh),line=scene.getObjectByName('Leap line')
  const s={p:v(),aim:{curve,b:-1}}
  let calls=0
  curve.getPoint=function(t,out){calls++;return get.call(this,t,out)}
  guide(0,1/60,s)
  const {way}=line.material.uniforms
  assert.equal(calls,way.value.length+beads.count)
  calls=0;s.aim.blocked={t:.35,point:v()}
  guide(.1,1/60,s)
  assert.equal(calls,beads.count)
  assert.deepEqual(beads.instanceMatrix.updateRanges,[{start:0,count:16*beads.count}])
  s.aim={curve:new T.CatmullRomCurve3([v(),v(3,5,1),v(7,1,3)]),b:1}
  guide(.2,1/60,s)
  assert.deepEqual(beads.instanceMatrix.updateRanges,[])
  assert.deepEqual(way.value,s.aim.curve.getPoints(way.value.length-1))
  assert.deepEqual(scene.getObjectByName('Leap landing').position,way.value.at(-1))
})

test('a leap that was never woven comes undone, and one that was stays',()=>{
  const {scene,fx,s}=begin()
  const line=passage(0,4,[v(0,.2,9),v(3,4,4),v(8,5,0),v(12,1,-6)]),paths=()=>{let n=0;scene.traverse(o=>{if(o.name==='Koi path')n++});return n}
  let t=0
  const run=n=>{for(let i=0;i<n;i++)fx.update(t+=1/60,1/60,s)}
  run(5);assert.equal(paths(),1)
  s.ride={line,cast:true,u:.2,length:20};run(20);assert.equal(paths(),2)
  s.ride=null;run(5);assert.equal(paths(),2,'cut off at once')
  run(90);assert.equal(paths(),1)
  s.ride={line,cast:true,u:.9,length:20};run(5)
  s.ride=null;s.links.push(line);run(120);assert.equal(paths(),2)
})

test('the preview of a leap tells free, caught and blocked apart by colour and by shape',()=>{
  const {scene,fx,s}=begin(),find=name=>{let found;scene.traverse(o=>{if(o.name===name)found=o});return found}
  const line=find('Leap line'),rose=find('Leap landing')
  s.restore(0,14,Math.PI);s.unlocked=true;s.step(1/120,{move:v(),aim:v(0,0,-1),bend:0,cast:true,catch:true,hold:true})
  const arc=s.aim,shown={};s.aim=null;fx.update(0,1/60,s)
  assert.ok(arc.curve)
  assert.equal(line.visible||rose.visible,false)
  // Between the press and the next step an aim has no curve yet.
  s.aim={};fx.update(0,1/60,s);assert.equal(line.visible,false)
  for(const [state,change] of [['free',{b:-1,hoop:null}],['caught',{b:1,hoop:null}],['blocked',{b:1,hoop:null,blocked:{point:v(0,2,4),t:.4}}]]){
    s.aim={...arc,aligned:false,blocked:null,...change}
    for(let i=0;i<120;i++)fx.update(i/60,1/60,s)
    const {hue,stop}=line.material.uniforms
    shown[state]=hue.value.clone()
    assert.equal(line.visible,true);assert.equal(rose.visible,state!=='blocked')
    assert.equal(stop.value,state==='blocked'?.4:1)
  }
  assert.ok(shown.free.b>shown.free.r&&shown.caught.r>shown.caught.b&&shown.blocked.r>2*shown.blocked.g)
  s.aim=null;fx.update(3,1/60,s);assert.equal(line.visible||rose.visible,false)
})
