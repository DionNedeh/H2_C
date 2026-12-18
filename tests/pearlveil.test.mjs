import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {nacreCourt} from '../src/pearlveil.js'
import {shell,prisms,newVoyage,chapter,floats} from '../src/almanac.js'
import {pearl,cityRoutes,spot} from '../src/isles.js'
import {elevation} from '../src/land.js'
import {melody} from '../src/voyage.js'

// Pose the real nursery meshes with just the canvas painters stubbed out.
function court(t){
  const old=Object.getOwnPropertyDescriptor(globalThis,'document')
  const pen=new Proxy({},{get:(o,k)=>o[k]??(()=>pen)})
  globalThis.document={createElement:()=>({getContext:()=>pen})}
  t.after(()=>{
    if(old)Object.defineProperty(globalThis,'document',old)
    else delete globalThis.document
  })
  const main=new T.Scene(),close=new T.Group(),updates=[],stock=[],solids=[]
  const noop=()=>{},voyage=newVoyage()
  const station=new T.Group()
  station.name='Pearlveil · station gateway'
  station.position.copy(spot(pearl,...pearl.station));station.position.x+=2.27
  station.rotation.y=-Math.PI/2;station.updateMatrix()
  main.add(close,station)
  nacreCourt({main,close,city:pearl,updates,far:(...args)=>stock.push(args),
    solid:(...args)=>solids.push(args),lamps:{light:noop},put:noop,glow:noop,metal:0xba9674,roof:0x494491,
    street:()=>2,free:()=>true})
  const leaves=main.getObjectByName('Nacre Court · scallops')
  const tips=main.getObjectByName('Nacre Court · chimes')
  const jewel=leaves.parent.children.find(o=>o.isGroup)
  function step(time){
    for(const update of updates)update(time,null,{voyage})
    main.updateMatrixWorld(true)
  }
  return {main,voyage,step,leaves,tips,jewel,stock,solids,station}
}

test('the station shell is seated on its lintel and stays between both finials',t=>{
  const {stock,station}=court(t)
  const crest=stock.filter(part=>part.at(-1)===station.matrix)
  const [, , ,y, , ,h]=crest[0]
  assert.ok(y-h*.5<4.869+.079*.5&&y+h*.5>4.869)
  for(const [shape,,x,,,w,l,,,,a] of crest){
    const half=shape==='gilt'||shape==='casing'?.5:1
    assert.ok(Math.abs(x)+half*(Math.abs(w*Math.cos(a))+Math.abs(l*Math.sin(a)))<2.54-.299)
  }
})

test('the six canopy shoes leave the escort, streets and all three light paths clear',t=>{
  const {solids}=court(t)
  const feet=solids.filter(([, , , ,h])=>h===7.33)
  assert.equal(feet.length,6)
  const road=[chapter[8].p,...floats]
  for(const [x,,z,r] of feet){
    const p=new T.Vector3(x,0,z)
    const plan=q=>q.clone().setY(0)
    const gap=(a,b)=>new T.Line3(plan(a),plan(b)).closestPointToPoint(p,true,new T.Vector3()).distanceTo(p)-r
    for(const [i,route] of cityRoutes[1].entries()){
      for(const q of route)assert.ok(p.distanceTo(plan(q))>r+(i?1.43:2.04))
    }
    for(let j=1;j<road.length;j++)assert.ok(gap(road[j-1],road[j])>1.86)
    for(const prism of prisms)assert.ok(gap(prism.p,shell)>.3)
  }
})

test('all seven glazed ray pools follow the sloping paving and point downstream',t=>{
  const {main,step,voyage}=court(t)
  const pools=main.getObjectByName('Lacewater · lantern ray pools')
  const {pool,position,normal,uv}=pools.geometry.attributes
  const path=[chapter[8].p,...floats],noses=new Set()
  for(let j=0;j<pool.count;j++){
    const p=new T.Vector3().fromBufferAttribute(position,j)
    assert.ok(Math.abs(p.y-elevation(p.x,p.z)-.013)<.00002&&normal.getY(j)>.96)
    if(uv.getY(j)!==1)continue
    const id=pool.getX(j),origin=path[id],goal=path[id+1]||shell
    const direction=goal.clone().sub(origin).setY(0).normalize()
    assert.ok(p.sub(origin).dot(direction)>.999)
    noses.add(id)
  }
  assert.equal(noses.size,path.length)
  const shader={...T.ShaderLib.basic,uniforms:{}}
  pools.material.onBeforeCompile(shader)
  voyage.stage=8
  for(let i=0;i<floats.length;i++){
    voyage.run={kind:'nursery',index:i}
    step(i)
    assert.equal(shader.uniforms.nursery.value.y,i+1)
  }
  voyage.run=null;voyage.stage=9
  step(19)
  assert.equal(shader.uniforms.nursery.value.y,path.length)
})

test('the opening shell stays clear of adjacent leaves, pearl orbits and the walking lane',t=>{
  const {step,leaves,tips,jewel,voyage}=court(t)
  const p=new T.Vector3(),matrix=new T.Matrix4()
  let minGap=Infinity,maxReach=0
  for(let n=0;n<=56;n++){
    voyage.stage=n<20?9:10
    voyage.panel={kind:'song',round:0,listen:true,beat:n%3}
    step(n*.099)
    for(const mesh of [leaves,tips]){
      const pos=mesh.geometry.attributes.position
      for(let k=0;k<mesh.count;k++){
        mesh.getMatrixAt(k,matrix)
        const a=2*Math.PI*k/mesh.count
        for(let j=0;j<pos.count;j++){
          p.fromBufferAttribute(pos,j).applyMatrix4(matrix)
          const r=Math.hypot(p.x,p.z),theta=Math.atan2(p.x,p.z)-a
          const extent=Math.abs(Math.atan2(Math.sin(theta),Math.cos(theta)))
          minGap=Math.min(minGap,Math.PI/mesh.count-extent,
            Math.hypot(r,p.y-jewel.position.y)-jewel.children.at(-1).scale.x)
          maxReach=Math.max(maxReach,r)
        }
      }
    }
  }
  assert.ok(minGap>0)
  assert.ok(maxReach<2.75)
  assert.ok(jewel.position.y>4.8)
})

test('the chimes follow the nursery melody without changing saved progress',t=>{
  const {step,tips,voyage}=court(t)
  voyage.stage=9
  let time=1
  step(time)
  const baseline=tips.instanceColor.array.slice()
  for(const [round,tune] of melody.entries()){
    for(const [beat,note] of tune.entries()){
      voyage.panel={kind:'song',round,beat,listen:true}
      step(time+=.04)
      for(let i=0;i<tips.count;i++)assert.equal(
        tips.instanceColor.getX(i)>baseline[3*i],i%3===note)
    }
  }
  voyage.panel=null
  step(time+.1)
  assert.deepEqual(tips.instanceColor.array,baseline)
  assert.equal(voyage.stage,9)
})

test('all three pivot seats touch the prism hoops and solved beams follow the rising pearl',t=>{
  const {main,step,jewel,stock,voyage}=court(t)
  voyage.prisms=prisms.map(p=>p.target)
  for(const stage of [7,10]){
    voyage.stage=stage
    step(stage)
    for(const {name,p} of prisms){
      const mount=main.getObjectByName('Pearlveil · '+name)
      const hoop=mount.children.find(m=>m.geometry.type==='TorusGeometry')
      const {radius,tube}=hoop.geometry.parameters
      const low=mount.position.y-(radius+tube)*hoop.scale.y
      const seats=stock.filter(([, ,x, ,z])=>x===p.x&&z===p.z)
      const seat=Math.max(...seats.map(([, , ,y, , ,h])=>y+h/2))
      assert.ok(seat>=low&&seat<low+2*tube*hoop.scale.y)
      const beam=mount.children.find(m=>m.material.transparent)
      const end=beam.localToWorld(new T.Vector3(0,.5,0))
      assert.ok(end.distanceTo(shell.clone().add(jewel.position))<1e-6)
    }
  }
})

test('a restored shell stays open and a turning prism only projects across the city once aligned',t=>{
  const {main,step,voyage,jewel}=court(t)
  voyage.stage=10
  voyage.prisms=prisms.map(p=>p.target)
  step(.001)
  assert.ok(jewel.position.y>4.8)
  const axis=main.getObjectByName('Pearlveil · '+prisms[0].name)
  const beam=axis.children.find(o=>o.material.transparent)
  assert.ok(beam.scale.y>20)
  voyage.prisms[0]--
  step(1)
  voyage.prisms[0]++
  step(1.03)
  assert.ok(beam.scale.y<3)
  step(2)
  assert.ok(beam.scale.y>20)
})
