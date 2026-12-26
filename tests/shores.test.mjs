import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {apparentDepth,chart,shoalMap,soundings} from '../src/shoals.js'
import {paintBed} from '../src/lakebed.js'
import {strandIndex,strandWidth} from '../src/strand.js'
import {lakePlaces} from '../src/lake-life.js'
import {tidepools} from '../src/tidepools.js'
import {drops,highTide} from '../src/high-tide.js'
import {quayside,quaysidePlan} from '../src/quayside.js'
import {wallFoot} from '../src/quay-arcades.js'
import {waveCount,waters} from '../src/water.js'
import {elevation,lotusPool,plazas,roadPaths,tide} from '../src/land.js'
import {cities,quaySurvey,terrace} from '../src/isles.js'
import {seaLevel} from '../src/world.js'
import {random} from '../src/art.js'

const {columns,rows,x:left,z:top,step}=chart
const heights=Float32Array.from({length:columns*rows},(_,k)=>elevation(left+step*(k%columns),top+step*Math.floor(k/columns)))
const lake=soundings(k=>heights[k])
const offshore=(x,z)=>lake.reach[Math.round((z-top)/step)*columns+Math.round((x-left)/step)]

test('the soundings measure the true distance to the nearest bank',()=>{
  // A round island in a round lake has a waterline that is known exactly.
  const grid={columns:90,rows:80,x:-60,z:-20,step:.4}
  const height=k=>{
    const d=Math.hypot(grid.x+k%90*.4+42,grid.z+Math.floor(k/90)*.4-4)
    return tide+.2*Math.max(-3,5-d,d-17)
  }
  const {reach,ashore,wet}=soundings(height,grid)
  for(let k=0;k<reach.length;k++){
    const x=grid.x+k%90*.4+42,z=grid.z+Math.floor(k/90)*.4-4,d=Math.hypot(x,z),truth=Math.min(d-5,17-d)
    // The far bank leaves the survey in its corners.
    const bank=(d<11?5:17)/d,u=x*bank-42,w=z*bank+4
    if(Math.abs(truth)>13||u<grid.x||w<grid.z||u>grid.x+35.6||w>grid.z+31.6)continue
    assert.ok(Math.abs(reach[k]-truth)<.04+.025*Math.abs(truth),k+': '+reach[k]+' for '+truth)
    assert.equal(reach[k]>0,wet[k]>0)
    if(Math.abs(truth)<.3||Math.abs(truth)>5||d<1.5||d>16)continue
    // The bank lies straight in from the water, whichever side one is on.
    const inward=(d<11?-1:1)*(ashore[2*k]*x+ashore[2*k+1]*z)/d
    assert.ok(inward>.95,'heading '+inward)
  }
})

test('the lake only deepens away from its banks and dry ground has no depth',()=>{
  let last=0
  for(let d=0;d<14;d+=.05){
    assert.ok(apparentDepth(d)>=last)
    last=apparentDepth(d)
  }
  assert.equal(apparentDepth(-3),0)
  assert.ok(apparentDepth(.5)<.15&&last>2)
  const ford=[-22,-24],{map}=shoalMap(k=>heights[k],[ford]),{map:bare}=shoalMap(k=>heights[k])
  const depth=(m,x,z)=>T.DataUtils.fromHalfFloat(m.image.data[4*(Math.round((z-top)/step)*columns+Math.round((x-left)/step))+1])
  assert.ok(depth(map,...ford)<.2&&depth(bare,...ford)>.7,'No bar rises under the stepping stone')
  assert.equal(depth(map,-36,-24),depth(bare,-36,-24))
})

test('painted pebble spans match a full nine-cell search through the wrapped edges',()=>{
  const rnd=random(90217),cells=26,size=110,pixels=paintBed(size)
  const pebbles=Array.from({length:cells*cells},()=>{
    const x=.5+.62*(rnd()-.5),y=.5+.62*(rnd()-.5),r=.16+.42*rnd()**1.6,a=2*Math.PI*rnd()
    return {x,y,c:Math.cos(a)/r,s:Math.sin(a)/r,flat:.62+.38*rnd(),shade:rnd(),there:rnd()>.12}
  })
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const x=i/size*cells,y=j/size*cells,a=Math.floor(x),b=Math.floor(y)
    let top=0,tone=.5
    for(let v=b-1;v<=b+1;v++)for(let u=a-1;u<=a+1;u++){
      const p=pebbles[(v+cells)%cells*cells+(u+cells)%cells]
      if(!p.there)continue
      const dx=u+p.x-x,dy=v+p.y-y,d=(dx*p.c+dy*p.s)**2+((dy*p.c-dx*p.s)/p.flat)**2
      if(d>=1)continue
      const h=Math.sqrt(1-d)*(.6+.4*p.shade)
      if(h>top){top=h;tone=p.shade}
    }
    const at=4*(j*size+i)
    assert.equal(pixels[at],Math.floor(255*tone))
    assert.equal(pixels[at+1],Math.floor(255*Math.min(1,top*1.12)))
  }
})

test('the painted bed is the same every time and meets itself at every edge',()=>{
  const n=256,data=paintBed(n),again=paintBed(n)
  assert.deepEqual(data,again)
  const at=(i,j,c)=>data[4*((j%n)*n+i%n)+c]
  for(const c of [2,3]){
    // The step across the seam is no greater than the steps inside.
    let inside=0,seam=0
    for(let j=0;j<n;j++){
      inside=Math.max(inside,Math.abs(at(99,j,c)-at(100,j,c)),Math.abs(at(j,99,c)-at(j,100,c)))
      seam=Math.max(seam,Math.abs(at(n-1,j,c)-at(n,j,c)),Math.abs(at(j,n-1,c)-at(j,n,c)))
    }
    assert.ok(seam<=inside*1.5+12,c+': '+seam+' against '+inside)
  }
})

function pond(){
  const scene=new T.Scene(),clock={value:10}
  scene.userData.harbors=[]
  return {scene,clock,update:waters(scene,{clock}),uniforms:scene.children[0].material.uniforms}
}
const ashore=new T.Vector3(0,2,10),rest=()=>({grounded:true,feet:[{},{}]})
test('whatever touches the lake sends out a wave that is forgotten in time',()=>{
  const {scene,clock,update,uniforms:{drops:{value:drops},stir:{value:stir}}}=pond()
  const {ripple}=scene.userData
  assert.equal(drops.length,waveCount)
  update(ashore,rest());assert.equal(stir.w,0)
  ripple(-20,-20,1);clock.value+=.2;ripple(-17,-20,.5)
  update(ashore,rest())
  assert.equal(stir.w,2)
  assert.deepEqual([drops[0].x,drops[1].x],[-17,-20],'The latest wave comes first')
  // The circle the shader trusts holds the leading edge of both.
  for(const o of drops.slice(0,2)){
    const reach=.1+1.02*(clock.value-o.z)+.3
    assert.ok(Math.hypot(o.x-stir.x,o.y-stir.y)+reach<=Math.sqrt(stir.z)+.001)
  }
  // Nothing senseless gets in, and one touch makes one wave.
  ripple(NaN,0);ripple(0,0,0);ripple(0,0,-1)
  clock.value+=.1;ripple(-17,-20,.5);clock.value+=.001;ripple(-17.05,-20,.9)
  update(ashore,rest());assert.equal(stir.w,3)
  assert.ok(Math.abs(drops[0].w-.9)<1e-9)
  const kept=new Set(drops)
  for(let i=0;i<40;i++){clock.value+=.06;ripple(-20-i,-20,9)}
  update(ashore,rest())
  assert.equal(stir.w,waveCount)
  assert.ok(drops.every(o=>kept.has(o)&&o.w<=2.5),'The buffer keeps its own vectors')
  clock.value+=5;update(ashore,rest());assert.equal(stir.w,0)
  // Loading a save can set the clock back.
  ripple(-20,-20);clock.value-=3;update(ashore,rest());assert.equal(stir.w,0)
})

test('Nyx and the inn leave waves only where they meet the water',()=>{
  const {scene,clock,update,uniforms:{stir:{value:stir},wader:{value:wader}}}=pond()
  const p=new T.Vector3(-20,elevation(-20,-24),-24),stand=at=>[{planted:true,x:at.x,z:at.z},{planted:false,x:at.x,z:at.z}]
  const inn=scene.userData.steps[0]
  update(p,{grounded:false,feet:[{},{}]});clock.value+=.02
  update(p,{grounded:true,feet:stand(p)})
  assert.equal(stir.w,1,'A landing')
  for(let i=0;i<60;i++){clock.value+=.02;p.x+=.05;update(p,{grounded:true,feet:stand(p)})}
  assert.ok(wader.z>.9&&wader.w>.4,'He wades, and at some speed')
  clock.value+=4;update(ashore,rest());update(ashore,{grounded:true,feet:stand(ashore)})
  assert.equal(stir.w,0,'Paws on the lawn')
  for(let i=0;i<200;i++){clock.value+=.02;update(ashore,rest())}
  assert.ok(wader.z<.02&&wader.w<.02)
  // One heavy wave to a stride, however long the foot stands there.
  const stride=y=>{inn.set(-30,y,-24);clock.value+=.016;update(ashore,rest())}
  for(const y of [tide,tide+.6,tide+1.2,tide+.5,tide+.1,tide,tide,tide])stride(y)
  assert.equal(stir.w,1)
  for(const y of [tide+.3,tide+.05])stride(y)
  assert.equal(stir.w,2)
})

test('the wet strand is a narrow strip of the ground itself along the waterline',()=>{
  const index=[]
  for(let j=0;j<rows-1;j++)for(let i=0;i<columns-1;i++){
    const a=j*columns+i
    index.push(a,a+columns,a+1,a+1,a+columns,a+columns+1)
  }
  const kept=strandIndex(index,lake.reach,lake.wet)
  assert.ok(kept.length>6000&&kept.length/3<10000,kept.length/3+' triangles')
  for(const k of kept)assert.ok(Math.abs(lake.reach[k])<strandWidth+2*step)
  const g=new T.BufferGeometry(),scene=new T.Scene()
  const p=Float32Array.from({length:3*columns*rows},(_,n)=>{
    const k=Math.floor(n/3)
    return n%3===0?left+step*(k%columns):n%3===1?heights[k]:top+step*Math.floor(k/columns)
  })
  g.setAttribute('position',new T.BufferAttribute(p,3))
  g.setAttribute('normal',new T.BufferAttribute(Float32Array.from(p,(_,n)=>+(n%3===1)),3))
  g.setAttribute('edge',new T.BufferAttribute(new Float32Array(columns*rows),1))
  g.setIndex(index)
  scene.add(new T.Mesh(g))
  const pools=tidepools({scene,put(){},glow(){}})
  pools.ford(-23.2,-12.2,.4,0)
  const update=pools.build()
  assert.ok(scene.userData.shoals.map.isDataTexture)
  const film=scene.children.find(o=>o.name==='Vesper · strand'),q=film.geometry.attributes.position
  for(let i=0;i<q.count;i++){
    const x=q.getX(i),z=q.getZ(i)
    assert.equal(q.getY(i),Math.fround(heights[Math.round((z-top)/step)*columns+Math.round((x-left)/step)]))
    assert.ok(Math.hypot(x+4.5,z-2)>4&&Math.hypot(x-lotusPool.x,z-lotusPool.z)>4,'The ponds have stones of their own')
  }
  // Seen from the far side of town the lake is asleep.
  const camera=new T.PerspectiveCamera(),life=()=>scene.children.filter(o=>/on the lake$/.test(o.name)&&o.visible).length
  const s={p:new T.Vector3(-20,0,-20)}
  camera.position.set(-20,2,-20);camera.updateMatrixWorld();update(1,camera,s)
  assert.equal(life(),2)
  // In two minutes by the lake a few fish leap, out over open water, and
  // each leaves one ring where it rises and one where it falls.
  const fish=scene.children.find(o=>o.name==='Vesper · leaping fish'),rings=[]
  scene.userData.ripple=(x,z,strength)=>rings.push([x,z,strength])
  let leaps=0,up=false
  for(let t=1;t<121;t+=1/60){
    update(t,camera,s)
    if(fish.visible&&!up)leaps++
    up=fish.visible
    if(!up)continue
    assert.ok(offshore(fish.position.x,fish.position.z)>1.4&&fish.position.y<tide+1.5)
    assert.ok(Math.hypot(fish.position.x-s.p.x,fish.position.z-s.p.z)>6,'A fish leapt at Nyx')
  }
  assert.ok(leaps>4&&leaps<24&&rings.length>=2*leaps-1,leaps+' leaps, '+rings.length+' rings')
  camera.position.set(60,2,-20);camera.updateMatrixWorld();update(122,camera,s)
  assert.equal(life(),0)
})

test('everything on the lake keeps to the water and leaves the crossings open',()=>{
  const stones=[[-23.2,-12.2],[-20,-36.6]],places=lakePlaces(lake,stones)
  assert.deepEqual(places,lakePlaces(lake,stones),'The same lake every evening')
  assert.ok(places.lilies.length>50&&places.reeds.length>20&&places.lanterns.length>10&&places.petals.length>150&&places.fish.length>24)
  for(const o of places.lilies)assert.ok(offshore(o.x,o.z)>.6)
  for(const o of places.reeds){
    assert.ok(offshore(o.x,o.z)>0&&offshore(o.x,o.z)<.7)
    for(const {width,route} of roadPaths)for(const p of route)assert.ok(Math.hypot(p.x-o.x,p.z-o.z)>width+.6)
    for(const [x,z,r] of plazas)assert.ok(Math.hypot(x-o.x,z-o.z)>r+.7)
  }
  // Follow the current for an hour, as the shader does.
  for(const list of ['lanterns','petals'])for(const o of places[list])for(let t=0;t<3600;t+=7){
    const x=o.x+o.drift*(Math.sin(.061*t+o.phase)+.25*Math.sin(.17*t+2.3*o.phase))
    const z=o.z+o.drift*(.85*Math.cos(.047*t+1.7*o.phase)+.25*Math.sin(.13*t+o.phase))
    assert.ok(offshore(x,z)>.05,list+' aground at '+x+', '+z)
  }
  for(const list of ['lilies','lanterns','petals','reeds'])for(const o of places[list])
    for(const [x,z] of stones)assert.ok(Math.hypot(o.x-x,o.z-z)>1.1,list+' over a stepping stone')
})

test('the sky tide clears the whales and its first drops keep their places',t=>{
  // Only the painting of the halo is stubbed.
  const ctx=new Proxy({},{get:(target,key)=>target[key]??(()=>ctx)}),original=Object.getOwnPropertyDescriptor(globalThis,'document')
  t.after(()=>{
    if(original)Object.defineProperty(globalThis,'document',original)
    else delete globalThis.document
  })
  Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement:()=>({getContext:()=>ctx})}})
  const scene=new T.Scene()
  highTide(scene)
  const [ocean]=scene.children,shader=ocean.material.vertexShader
  assert.match(shader,/throat=exp\(-d\/11\.\)/)
  assert.match(shader,/p\.y\+=swell\*\(1\.-\.72\*throat\)-1\.\*throat/)
  for(let d=0;d<36;d+=.1){
    const throat=Math.exp(-d*d/11)
    assert.ok(ocean.position.y-.78*(1-.72*throat)-throat>22.6,'The sheet sags too low')
  }
  const dew=scene.children.find(o=>o.isPoints),seeds=dew.geometry.attributes.position,rnd=random(8727)
  assert.equal(seeds.count,drops.column+drops.pool+drops.rim)
  for(let i=0;i<294*3;i++)assert.equal(seeds.array[i],Math.fround(rnd()))
})

test('harbour gear stands by the railing, and boats ride clear of the wall and each other',()=>{
  for(const city of cities){
    const rim=quaySurvey(city),close=new T.Group(),lights=[],asked=[]
    const ctx={city,close,material:new T.MeshBasicMaterial(),metal:0xe4a463,roof:0x39366f,accent:0xffbc63,updates:[],
      lamps:{light:(...a)=>lights.push(a)},free:(x,z)=>{asked.push([x,z]);return true}}
    quayside(ctx,rim)
    const {flights,boats,buoys}=quaysidePlan(city,rim)
    assert.equal(flights.length,4);assert.equal(lights.length,buoys.length)
    for(const k of flights){
      const {sill,water}=wallFoot(rim[k],k)
      assert.ok(sill-water<2.2&&k%8,'A stair with nowhere to go')
    }
    const afloat=[...boats.map(o=>[o,1.4]),...buoys.map(o=>[o,.5])]
    for(const [i,[a,r]] of afloat.entries()){
      const out=Math.hypot(a.x-city.x,a.z-city.z)-34.54
      assert.ok(out-(r>1?.55:r)>2.45,'Aground on the rocks')
      for(const [b,q] of afloat.slice(i+1))assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>r+q,'Two hulls in one berth')
    }
    // The gear asks for its ground first, in the strip below the railing.
    assert.ok(asked.length>20)
    for(const [x,z] of asked){
      const d=Math.hypot(x-city.x,z-city.z)
      assert.ok(d>33.9&&d<34.2)
    }
    const g=close.children[0].geometry,{position:p,mooring}=g.attributes
    assert.equal(p.count,mooring.count)
    assert.ok(g.index.count/3<12500)
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i),d=Math.hypot(x-city.x,z-city.z)
      assert.ok(Number.isFinite(x+y+z))
      if(mooring.getW(i)){
        assert.ok(mooring.getW(i)<.06&&d>35.5)
        if(mooring.getW(i)===Math.fround(.05))assert.ok(Math.hypot(x-mooring.getX(i),z-mooring.getY(i))<1.6)
      }else if(d<34.5)assert.ok(d>33.5&&y>terrace(city,x,z)-.2&&y<terrace(city,x,z)+1.1,'Something stands out in the promenade')
    }
    for(const {x,z} of boats)assert.ok(Math.abs(seaLevel(x,z))<1.6)
  }
})
