import test from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import * as T from 'three'
import {ShaderChunk} from 'three'
import {steadyRelief} from '../src/lamplight.js'
import {createPlayer,v} from '../src/motion.js'
import {allAddresses,furniture,trades} from '../src/places.js'
import {activity,installVisits} from '../src/visits.js'
import {homeOf,paletteOf,souls} from '../src/households.js'
import {motifs,rugFor} from '../src/roomcloth.js'
import {outlines,rug,rugCenter,rugRadius} from '../src/rugs.js'
import {moonRay,moonfall} from '../src/roomlight.js'

// The browser build embeds the atlas. Only its slots matter here.
const atlas=registerHooks({load(url,context,next){
  if(url.endsWith('.png'))return {format:'module',source:"export default ''",shortCircuit:true}
  return next(url,context)
}})
const [{centrepieces},{mementoes,keepsakes},{stock},{craftwork,rhythm,shake,wares}]=await Promise.all([
  import('../src/centrepieces.js'),import('../src/mementoes.js'),import('../src/furnishings.js'),import('../src/craft.js')
]).finally(()=>atlas.deregister())
function canvas(t){
  const old=Object.getOwnPropertyDescriptor(globalThis,'document')
  const paint=new Proxy({},{get:(o,k)=>o[k]??(()=>paint)})
  globalThis.document={createElement:()=>({getContext:()=>paint})}
  t.after(()=>{
    if(old)Object.defineProperty(globalThis,'document',old)
    else delete globalThis.document
  })
}

// A waistcoat seen exactly edge-on once turned a third of the room white.
// Run the body of the bump function on plain arrays, with the vector maths
// spelled out, for a face without any area on screen and for a common one.
test('a bumped face seen edge-on keeps its normal and never leaves the number line',()=>{
  const code=ShaderChunk.bumpmap_pars_fragment
  assert.equal(steadyRelief(code),code,'the repair applies once')
  const body=code.slice(code.indexOf('vec3 perturbNormalArb('))
  assert.ok(!/normalize\s*\(/.test(body),'no unguarded normalize is left')
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
  const [,tiny]=body.match(/max\(dot\(vSigmaX,vSigmaX\),([\de.-]+)\)/)
  const [,least]=body.match(/return size>([\de.-]+)\?bent\*inversesqrt\(size\):surf_norm;/)
  assert.ok(Number(tiny)>0&&Number(least)>0)
  function bend(dx,dy,n,slope){
    const unit=a=>a.map(x=>x/Math.sqrt(Math.max(dot(a,a),Number(tiny))))
    const sx=unit(dx),sy=unit(dy),r1=cross(sy,n),r2=cross(n,sx),det=dot(sx,r1)
    const bent=n.map((x,i)=>Math.abs(det)*x-Math.sign(det)*(slope[0]*r1[i]+slope[1]*r2[i]))
    const size=dot(bent,bent)
    return size>Number(least)?bent.map(x=>x/Math.sqrt(size)):n
  }
  const n=[0,0,1]
  for(const [dx,dy] of [[[0,0,0],[0,0,0]],[[.01,0,0],[0,0,0]],[[0,0,.02],[0,0,.01]],[[.01,0,.2],[.01,0,.2]]])
    assert.deepEqual(bend(dx,dy,n,[.4,-.2]),n)
  const usual=bend([.01,0,0],[0,.01,0],n,[.1,0])
  assert.ok(Math.abs(Math.hypot(...usual)-1)<1e-9&&usual[0]<0&&usual[2]>.9)
})

test('every address keeps things of its own, and every trade has a look of its own',()=>{
  const notes=new Set(),looks=new Set()
  for(const room of allAddresses){
    const home=homeOf(room),palette=paletteOf(room)
    assert.ok(home,room.id+' has nobody living in it')
    assert.equal(new Set(home.keep).size,3,room.id)
    for(const name of home.keep)assert.ok(keepsakes[name],name)
    assert.ok(motifs.includes(home.picture[0]),home.picture[0])
    assert.ok([0,1,2].includes(home.sky))
    assert.ok(home.note.length<=4&&home.note.every(line=>line.length<=22),home.note.join('/'))
    notes.add(home.note.join(' '))
    looks.add([palette.accent.getHex(),palette.wall.getHex(),palette.blossom.getHex(),home.coat].join('/'))
    for(const c of [palette.velvet,palette.wall,palette.wood,palette.dye])
      assert.ok(c.toArray().every(x=>Number.isFinite(x)&&x>=0))
  }
  assert.equal(notes.size,allAddresses.length)
  assert.equal(looks.size,allAddresses.length)
  assert.equal(new Set(Object.values(souls).map(soul=>soul.carpet+soul.velvet)).size,Object.keys(trades).length)
})

test('every rug keeps the footprint of the first one and lies flat between floor and moonlight',t=>{
  canvas(t)
  assert.equal(rugFor('inn'),null,'the inn keeps its own fox rug')
  for(const trade in trades)assert.ok(outlines[souls[trade].carpet])
  for(const shape in outlines){
    const {position,normal}=rug(shape).attributes
    for(let i=0;i<position.count;i++){
      assert.ok(Math.abs(position.getX(i))<rugRadius+.11&&Math.abs(position.getY(i))<rugRadius+.11)
      assert.ok(position.getZ(i)>0&&position.getZ(i)<.014&&normal.getZ(i)>0,shape)
    }
  }
  // The painted light on the floor is the window seen along the moonbeam.
  for(const [x,y] of [[0,0],[1.4,-1.2],[-2,.4]]){
    const [X,Z]=moonfall(x,y),down=v(X-x,-(y+3.5),Z+6.73).normalize()
    assert.ok(down.distanceTo(moonRay)<1e-9)
    assert.ok(Z<rugCenter+rugRadius&&Math.abs(X)<5)
  }
})

// Where Nyx can stand, up to over her ears. Nothing new may reach in there.
function reachable(p,margin=.12){
  if(p.y<.03||p.y>2.6)return false
  if(Math.abs(p.x)>5.47+margin||p.z< -5.7-margin||p.z>5.75+margin)return false
  if(Math.abs(p.x)>3.3&&p.z>5.12+margin)return false
  return !(Math.abs(p.x)<2.26+.4&&p.z<-2.2&&p.z>-6.56)
}
test('centrepieces and keepsakes leave the floor to Nyx, stay under the roof and inside the budget',t=>{
  canvas(t)
  const p=v(),check=(name,g,limit)=>{
    let triangles=0
    for(const m of g.children){
      triangles+=(m.geometry.index?.count??0)/3
      const a=m.geometry.attributes.position
      for(let i=0;i<a.count;i++){
        p.fromBufferAttribute(a,i)
        assert.ok(Number.isFinite(p.x+p.y+p.z)&&Math.abs(p.x)<7.05&&Math.abs(p.z)<7.05&&p.y>-.02&&p.y<6.42,name+' '+m.name+' '+p.toArray())
        if(!m.isPoints)assert.ok(!reachable(p),name+' '+m.name+' stands in the way at '+p.toArray().map(x=>x.toFixed(2)))
      }
    }
    assert.ok(triangles<limit,name+' '+triangles)
    assert.ok(g.children.length<=5,name+' '+g.children.length+' draws')
  }
  for(const trade in trades){
    const g=new T.Group();centrepieces(g,trade);check(trade,g,52000)
  }
  for(const room of allAddresses){
    const g=new T.Group();mementoes(g,room);check(room.id,g,12000)
  }
})

test('all the clocks on the shelves of a clockworks tell the same time',t=>{
  canvas(t)
  const bare=new T.Group(),full=new T.Group(),dials=stock(new T.Group(),'clockworks')
  assert.ok(dials.length>50)
  centrepieces(bare,'clockworks');centrepieces(full,'clockworks',dials)
  const hands=g=>{
    const found=new Map(),{drive,hinge}=g.children.find(m=>m.geometry.attributes.drive).geometry.attributes
    for(let i=0;i<drive.count;i++){
      const rate=Math.hypot(drive.getX(i),drive.getY(i),drive.getZ(i)),key=rate.toFixed(4)+'/'+hinge.getW(i).toFixed(3)
      found.set(key,(found.get(key)??0)+1)
    }
    return found
  }
  const before=hands(bare),after=hands(full),changed=[...after].filter(([k,n])=>n!==before.get(k))
  assert.deepEqual(changed.map(([k])=>k).sort(),['0.0270/1.000','0.3240/0.000'])
  for(const [k,n] of changed)assert.equal(n-before.get(k),dials.length*24)
})

function visit(){
  const s=createPlayer(()=>{}),visits=installVisits(s,()=>{})
  const step=(k={},n=1)=>{for(let i=0;i<n;i++)visits.step(1/60,{move:v(),aim:v(0,0,1),bend:0,...k})}
  return {s,visits,step}
}
test('everything that can be chosen in all 31 orders has a shape to choose',()=>{
  let picks=0
  for(const room of allAddresses)for(let stage=0;stage<3;stage++){
    const d=activity(room,stage)
    if(d.kind!=='pick')continue
    picks++
    for(const name of d.choices)assert.equal(typeof wares[name],'function',name)
  }
  assert.ok(picks>40)
})
test('the benches answer a right and a wrong choice once each, and the parcel waits for its guest',t=>{
  canvas(t)
  const {s,visits,step}=visit(),room=allAddresses[1],root=new T.Group(),camera=new T.PerspectiveCamera()
  camera.position.set(0,2,4);camera.updateMatrixWorld()
  const work=craftwork(root),{beat}=work
  visits.enter(room)
  const watch=(n=1)=>{for(let i=0;i<n;i++)work(i/60,1/60,s,camera)}
  watch()
  s.visits.orders.set(room.id,{id:room.id,progress:0});visits.exit();visits.enter(room);watch()
  assert.equal(beat.hit,Infinity)
  const at=key=>s.p.copy(furniture[key]).add(v(key==='left'?1.6:-1.6,0,0))
  at('left');step({catch:true});watch(40)
  const {dialog}=s.visits
  assert.equal(dialog.kind,'pick')
  const table=root.getObjectByName('Craft · table')
  const hung=v()
  root.updateMatrixWorld(true)
  table.traverseVisible(o=>{
    hung.setFromMatrixPosition(o.matrixWorld)
    assert.ok(o===table||hung.distanceTo(furniture.left)<2.9&&hung.y>1.8,o.name+' floats at '+hung.toArray())
  })
  assert.ok(table.visible&&table.children.filter(g=>g.visible&&g.children.length&&g.children[0].isGroup).length===3)
  step({note:(dialog.answer+1)%3});watch()
  assert.equal(beat.wrongAt,'left');assert.equal(beat.miss,0)
  watch(5);assert.ok(beat.miss>.05)
  step({note:dialog.answer});watch()
  assert.equal(beat.station,'left');assert.equal(beat.hit,0);assert.equal(beat.answer,dialog)
  watch();assert.ok(beat.hit>0&&beat.answer===null)
  watch(120);assert.ok(!table.visible)
  assert.ok(!root.getObjectByName('parcel'))
  s.visits.active.progress=3;visits.exit();visits.enter(room);watch(60)
  const parcel=root.getObjectByName('parcel')
  assert.ok(parcel.visible&&parcel.position.distanceTo(s.p)<2.2&&parcel.position.y>s.p.y+1.6)
  assert.ok(parcel.position.toArray().every(Number.isFinite))
  at('guest');step({catch:true});assert.equal(s.visits.dialog.kind,'delivery');watch(90)
  assert.ok(parcel.position.distanceTo(furniture.guest)<1.5)
  step({catch:true});assert.ok(s.visits.done.has(room.id));watch(60)
  assert.ok(!parcel.visible)
})
test('the rhythm of the benches forgets everything on the way out',()=>{
  const beat=rhythm(),place={returnPoint:{},target:'left',dialog:null},s={visits:place}
  beat.watch(s,.1);place.target='right';beat.watch(s,.1)
  assert.equal(beat.hit,0)
  place.returnPoint={};place.target='host';beat.watch(s,.1)
  assert.equal(beat.hit,Infinity)
})
test('whatever is on offer over a bench can be seen past Nyx, from every angle she works at',t=>{
  canvas(t)
  const root=new T.Group(),camera=new T.PerspectiveCamera(62,16/9,.075,400),{s,visits}=visit(),work=craftwork(root)
  visits.enter(allAddresses[4])
  const ears=v(),seen=v()
  const dialogs=[
    {kind:'pick',choices:['Brass','Silver','Copper'],answer:1},{kind:'time',needle:.2,center:.5,inBand:false},
    {kind:'dial',hour:5,answer:6},{kind:'trace',pattern:[0,2,1,2,0],index:2}
  ]
  for(const key of ['left','right','back'])for(const pitch of [.05,.2,.45])for(const dialog of dialogs){
    s.visits.target=key;s.visits.dialog={...dialog,target:key}
    // She stands an arm's length away and the lens hangs behind her.
    const out=v(0,0,1.2).sub(furniture[key]).setY(0).normalize()
    s.p.copy(furniture[key]).addScaledVector(out,1.75)
    camera.position.copy(s.p).addScaledVector(out,4*Math.cos(pitch));camera.position.y=1.14+4*Math.sin(pitch)
    camera.lookAt(s.p.x,1.14,s.p.z);camera.updateMatrixWorld()
    for(let i=0;i<90;i++)work(i/60,1/60,s,camera)
    root.updateMatrixWorld(true)
    ears.copy(s.p).setY(1.98).project(camera)
    let shown=0
    root.traverseVisible(o=>{
      if(!o.isMesh)return
      shown++
      seen.setFromMatrixPosition(o.matrixWorld).project(camera)
      assert.ok(seen.y>ears.y&&seen.y<.97&&Math.abs(seen.x)<.6,[key,pitch,dialog.kind,o.name,seen.toArray().map(x=>x.toFixed(2))].join(' '))
    })
    assert.ok(shown>1,dialog.kind)
  }
})
test('a mistake shakes for a moment, and never before there was one',()=>{
  assert.equal(shake(Infinity,3,20),0)
  assert.ok(Math.abs(shake(.06,3,20))>.5&&Math.abs(shake(2.9,3,20))<.001)
})
