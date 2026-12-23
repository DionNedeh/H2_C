import test from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import * as T from 'three'
import {obstacles} from '../src/motion.js'
import {elevation,plazas,tide,waterLevel} from '../src/land.js'
import {shops} from '../src/places.js'
import {moorings,parkTrees} from '../src/vesper.js'
import {gale,treads,thump,stirred,glade,footpath,gustSource,stirSource,gustAt,lensFade} from '../src/wind.js'
import {flowerKinds,shapeOf,living,beds,leafBlades} from '../src/flora.js'
import {batcher,geo} from '../src/art.js'
import {prepareScenery} from '../src/distance.js'
import {patchFaces,tileGround,tileSurface,groundSteps} from '../src/visibility.js'
import {plot,tile,groundSurvey,fallen,clover} from '../src/turf.js'

// The living ground of Vesper: the wind, the wild plants, the lawn close to
// the eye and the ground they stand on.
const pictures=registerHooks({load(url,context,next){
  return url.endsWith('.png')?{format:'module',source:'export default ""',shortCircuit:true}:next(url,context)
}})
T.TextureLoader.prototype.load=()=>new T.Texture()
const {terrain,hollows}=await import('../src/terrain.js')
const {grove}=await import('../src/grove.js')
const {plantings}=await import('../src/plantings.js')
const {treefolk}=await import('../src/treefolk.js')
const {puff,sprigPicture}=await import('../src/canopy.js')
pictures.deregister()
obstacles.length=0
const scene=new T.Scene(),nothing=()=>{}
const roadAt=terrain({scene,put:nothing,glow:nothing,lamp:nothing,plants:nothing,tree:nothing,poppy:nothing,updates:[],foliage:grove(new T.Group())})
const trees=parkTrees.map(([x,z,s])=>[x,z,s])
// Every planting is written down on its way to the bed it is meant for.
function planted(){
  const sown=[],group=new T.Group(),real=beds(group)
  const log={add(kind,x,y,z,size,...rest){sown.push({kind,x,y,z,size});real.add(kind,x,y,z,size,...rest)}}
  const found=plantings({beds:log,roadAt,trees})
  return {sown,real,group,...found}
}
const garden=planted()

test('the wind is one field for the graphics card and for the processor',()=>{
  // Read the shader's own arithmetic as script and compare the two.
  const body=gustSource.match(/float gustThen\(vec2 p,float t\)\{([\s\S]*?)\n\}/)[1]
    .replace(/float /g,'let ').replace(/dot\(p,vec2\(([-.\d]+),([-.\d]+)\)\)/g,'(p[0]*$1+p[1]*$2)').replace(/sin\(/g,'Math.sin(')
  const drawn=new Function('p','t',body)
  let calm=0,strong=0
  for(let i=0;i<900;i++){
    const x=(i%30)*3.7-50,z=Math.floor(i/30)*4.1-70,t=i*.37,blow=gustAt(x,z,t)
    assert.ok(Math.abs(blow-drawn([x,z],t))<1e-9)
    assert.ok(blow>=0&&blow<=1)
    if(blow<.1)calm++
    if(blow>.5)strong++
  }
  // There are lulls as well as gusts, and more of the first.
  assert.ok(calm>250&&strong>60&&strong<calm,[calm,strong].join())
  // No number reaches a shader without its point.
  for(const m of stirSource.matchAll(/vec2\(([^()]*)\)/g))for(const n of m[1].split(','))if(/^-?\d+$/.test(n.trim()))assert.fail(m[0])
})

// Walk a figure through the garden and look at what it leaves behind.
function walk(rate,steps){
  const s={p:new T.Vector3(0,.4,9),vel:new T.Vector3(),ground:true,sprint:0,ride:null},step=footpath()
  let t=0
  step(t,null,s)
  for(const [seconds,change] of steps){
    change?.(s)
    for(let i=0;i<Math.round(seconds*rate);i++){
      t+=1/rate
      s.p.addScaledVector(s.vel,1/rate);step(t,null,s)
    }
  }
  return {s,marks:treads.value.map(v=>v.clone())}
}
test('grass bends where Nyx treads, swings back and comes to rest',()=>{
  const {marks,s}=walk(60,[[1,s=>s.vel.set(0,0,-4)]])
  assert.ok(marks[0].w>.3&&marks[0].z===s.p.z)
  const pressed=marks.slice(1).filter(m=>Math.abs(m.w)>.02)
  assert.ok(pressed.length>=3)
  for(const m of pressed)assert.ok(m.z>=s.p.z-1e-6&&m.z<9&&Math.abs(m.x)<1e-6)
  assert.deepEqual(gale.value.toArray().slice(2),[s.p.x,s.p.z])
  // A stem swings past upright before it stands still.
  let below=0
  const still={p:s.p.clone(),vel:new T.Vector3(),ground:true,sprint:0,ride:null},step=footpath()
  step(0,null,still);still.vel.set(4,0,0)
  for(let i=1;i<=20;i++){still.p.x+=4/60;step(i/60,null,still)}
  still.vel.set(0,0,0)
  for(let i=21;i<400;i++){step(i/60,null,still);below=Math.min(below,...treads.value.slice(1).map(v=>v.w))}
  assert.ok(below<-.03&&below>-.4,below)
  for(const m of treads.value.slice(1))assert.ok(Math.abs(m.w)<.01,m.w)
})
test('the marks he leaves do not depend on the frame rate',()=>{
  const seen=[30,60,144].map(rate=>walk(rate,[[.8,s=>s.vel.set(2.4,0,-2.4)],[.3,s=>s.vel.set(0,0,0)]]).marks)
  for(const marks of seen.slice(1))for(const [i,m] of marks.entries()){
    assert.ok(Math.hypot(m.x-seen[0][i].x,m.z-seen[0][i].z)<.01,'place '+i)
    assert.ok(Math.abs(m.w-seen[0][i].w)<.07,'depth '+i+' '+m.w+' '+seen[0][i].w)
  }
})
test('a landing sends one ring through the grass and a jump between places leaves none',()=>{
  walk(60,[[.5]])
  const s={p:new T.Vector3(0,.4,9),vel:new T.Vector3(0,-9,0),ground:false,sprint:0,ride:null},step=footpath()
  step(0,null,s);step(1/60,null,s)
  s.ground=true;s.vel.set(0,0,0);step(2/60,null,s)
  assert.ok(stirred.value.x>.3&&stirred.value.x<=.62&&thump.value.w<.05)
  const x=stirred.value.x
  for(let i=3;i<90;i++)step(i/60,null,s)
  assert.equal(stirred.value.x,x)
  assert.ok(thump.value.w>1.3)
  // A soft step down is not a landing, and a warp leaves no trail.
  thump.value.w=9
  s.ground=false;s.vel.y=-1;step(91/60,null,s);s.ground=true;step(92/60,null,s)
  assert.ok(thump.value.w>=9)
  s.p.set(40,0,-40);step(93/60,null,s)
  assert.ok(treads.value.slice(1).every(m=>m.w===0))
  assert.deepEqual(glade.value.toArray(),[40,0,-40])
})

test('every wild plant is whole, rooted and light',()=>{
  for(const kind of flowerKinds)for(const near of [true,false]){
    const g=shapeOf(kind,near),{position,normal,color,sway,shut}=g.attributes,n=position.count,name=kind+' '+near
    for(const [key,a] of Object.entries(g.attributes))assert.ok(a.count===n&&a.array.every(Number.isFinite),name+' '+key)
    assert.ok(g.index.count%3===0&&g.index.array.every(i=>i<n),name)
    assert.ok(g.index.count/3<=(near?400:80)||!near&&g.index.count===shapeOf(kind).index.count,name+' '+g.index.count/3)
    for(let i=0;i<g.index.count;i+=3)assert.equal(new Set([0,1,2].map(k=>g.index.getX(i+k))).size,3,name)
    let hold=0
    for(let i=0;i<n;i++){
      // Colours stay within what the grade can show.
      for(let k=0;k<3;k++)assert.ok(color.getComponent(i,k)>=0&&color.getComponent(i,k)<=1,name)
      assert.ok(sway.getX(i)>=0&&sway.getY(i)>=0&&sway.getZ(i)>=0&&sway.getZ(i)<=1,name)
      if(sway.getX(i)<.02)hold++
      assert.ok(Math.hypot(normal.getX(i),normal.getY(i),normal.getZ(i))>.9,name+' normal '+i)
    }
    assert.ok(hold>0,name+' is not held anywhere')
    // It names no attribute that the packers of older scenery look for.
    assert.ok(!g.attributes.bend,name)
    assert.equal(!!shut,['fern','moonflower','knot'].includes(kind),name)
  }
})
test('a plant that opens is smaller while it is shut, and shares its foot',()=>{
  for(const kind of ['fern','moonflower']){
    const {position,shut}=shapeOf(kind).attributes
    const index=shapeOf(kind).index,face=new T.Triangle()
    let feet=0,moved=0,open=0,closed=0
    // Compare the area of whatever folds.
    for(let i=0;i<index.count;i+=3){
      const ids=[0,1,2].map(k=>index.getX(i+k)),before=face.setFromAttributeAndIndices(position,...ids).getArea()
      const after=face.setFromAttributeAndIndices(shut,...ids).getArea()
      if(Math.abs(before-after)<1e-9)continue
      moved++;open+=before;closed+=after
    }
    assert.ok(moved>40&&closed<open*.7,kind+' '+closed/open)
    for(let i=0;i<position.count;i++)if(position.getY(i)<.01&&Math.hypot(position.getX(i),position.getZ(i))<.03){
      feet++
      assert.ok(Math.hypot(position.getX(i)-shut.getX(i),position.getY(i)-shut.getY(i),position.getZ(i)-shut.getZ(i))<.04,kind)
    }
    assert.ok(feet>3,kind)
  }
})
test('the living shaders find every seam and keep the local lights',()=>{
  for(const folds of [false,true]){
    const {vertexShader,fragmentShader}=T.ShaderLib.lambert,shader={vertexShader,fragmentShader,uniforms:{}}
    living(folds).onBeforeCompile(shader)
    for(const name of ['gale','treads','thump','stirred','localVolume'])assert.ok(shader.uniforms[name],name)
    assert.equal(!!shader.uniforms.glade,folds)
    assert.match(shader.vertexShader,/gleam=sway\.y;/)
    assert.match(shader.vertexShader,/transformed\+=intoLeaf\(/)
    assert.match(shader.fragmentShader,/if\(melt<=/)
    assert.doesNotMatch(shader.fragmentShader,/#include <lights_fragment_begin>/)
    // Never a word that the shading language keeps for itself.
    for(const code of [shader.vertexShader,shader.fragmentShader])assert.doesNotMatch(code,/\b(float|vec[234]) (patch|sample|half|active|filter|input|output|common|flat|smooth|cast)\b/)
  }
  assert.notEqual(living(false).customProgramCacheKey(),living(true).customProgramCacheKey())
  // A shader without the view position would not compile with the fade.
  const plain={fragmentShader:'#include <clipping_planes_fragment>'}
  lensFade(plain,1,2)
  assert.match(plain.fragmentShader,/vViewPosition/)
})

test('wild plants keep off the paths, the squares, the doors and the berths',()=>{
  const counts={}
  for(const {kind,x,y,z,size} of garden.sown){
    counts[kind]=(counts[kind]??0)+1
    const at=kind+' '+[x.toFixed(2),z.toFixed(2)]
    assert.ok(roadAt.fine(x,z)>.09,at)
    assert.ok(size>.05&&size<2,at)
    for(const [u,w,r] of plazas)assert.ok(Math.hypot(u-x,w-z)>r,at)
    for(const s of shops)assert.ok(Math.hypot(s.door.x-x,s.door.z-z)>1.9,at)
    for(const [u,w] of moorings)assert.ok(Math.hypot(u-x,w-z)>3,at)
    if(kind==='reed'){
      assert.ok(elevation(x,z)<waterLevel(x,z)+.08&&y>waterLevel(x,z)-.35,at)
      continue
    }
    assert.ok(Math.abs(y-elevation(x,z))<1e-9&&y>tide+.05,at)
  }
  for(const [kind,least] of Object.entries({fern:120,mushroom:180,spire:100,harebell:80,moonflower:50,reed:100,seedhead:120}))
    assert.ok(counts[kind]>least,kind+' '+counts[kind])
  assert.ok(garden.rings.length>=6&&garden.clocks.length===counts.seedhead)
})
test('the same garden grows every time, and nothing in it draws on a shared stream',()=>{
  const again=planted()
  assert.deepEqual(again.sown,garden.sown)
  assert.deepEqual(again.rings,garden.rings)
})
test('each kind is one batch with a plan for the distance',()=>{
  const sown=garden.sown.length,batches=garden.real.build()
  assert.equal(batches.reduce((n,m)=>n+m.count,0),sown)
  for(const m of batches){
    const [simple,close,far]=m.userData.detailPlan
    assert.ok(m.renderOrder===5&&m.userData.scattered&&m.instanceColor,m.name)
    assert.ok(close>=14&&close<=80&&far>=close&&far<=110,m.name)
    if(simple)assert.ok(simple().index.count<m.geometry.index.count,m.name)
  }
})
test('what hangs in a tree clears the heads below it',()=>{
  const hung=[],up=(x,y,z)=>new T.Vector3(x,y,z)
  const trunks=trees.map(([x,z,s])=>{
    const y=elevation(x,z),at=(a,h,b)=>up(x+a*s,y+h*s,z+b*s)
    return {x,z,s,radii:[.55,.35,.24,.164,.04],trunk:[at(0,-.35,0),at(-.14,1.43,.08),at(.14,2.7,0),at(.88,3.55,0),at(2.2,4.1,0)],
      boughs:Array.from({length:8},(_,i)=>[at(.14,2.7,0),at(.64,3.18,0),at(1.2*Math.sin(i),3.4,1.2*Math.cos(i)),at(2*Math.sin(i),3.9,2*Math.cos(i))])}
  })
  treefolk({beds:{add:(kind,x,y,z,size)=>hung.push({kind,x,y,z,size})},put:nothing,glow:nothing,roadAt,trunks})
  const lights=hung.filter(h=>h.kind==='hanging')
  assert.ok(lights.length>trees.length)
  const low=new T.Box3().setFromBufferAttribute(shapeOf('hanging').attributes.position).min.y
  for(const {x,y,z,size} of lights)assert.ok(y+low*size-elevation(x,z)>1.95,[x,z,y+low*size-elevation(x,z)].join())
  // One hollow to a tree, sunk in its bark.
  assert.equal(hung.filter(h=>h.kind==='knot').length,trees.length)
})

test('a patch of ground covers itself at every step and keeps its whole rim',()=>{
  const columns=41,span=20
  for(const step of [1,2,4]){
    const sides=new Map()
    let area=0,faces=0
    patchFaces(columns,20,0,span,span,step,(...ids)=>{
      const [a,b,c]=ids.map(i=>[i%columns,Math.floor(i/columns)]),twice=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
      assert.ok(twice<0)
      area-=twice/2;faces++
      for(let k=0;k<3;k++){
        const key=[ids[k],ids[(k+1)%3]].sort((p,q)=>p-q).join()
        sides.set(key,(sides.get(key)??0)+1)
      }
    })
    assert.equal(area,span*span)
    assert.equal(faces,{1:800,2:240,4:110}[step])
    // Every side is shared by two, but for the eighty along the rim.
    assert.equal([...sides.values()].filter(n=>n===1).length,4*span)
    assert.ok([...sides.values()].every(n=>n<3))
  }
  assert.equal(groundSteps[0][0],1)
})
test('the ground is drawn whole near the eye, coarser beyond, and never twice',()=>{
  const g=new T.PlaneGeometry(80,80,200,200).rotateX(-Math.PI/2),parent=new T.Group(),mask=new Uint8Array(201*201)
  for(let i=0;i<mask.length;i++)if(g.attributes.position.getX(i)>33)mask[i]=1
  const mesh=new T.Mesh(g,new T.MeshBasicMaterial());parent.add(mesh)
  const cull=tileGround(mesh,201,{mask,height:2}),eye=new T.PerspectiveCamera(75,1.8,.1,300)
  function look(x,y,z,yaw){
    eye.position.set(x,y,z);eye.rotation.set(-.2,yaw,0,'YXZ');eye.updateMatrixWorld()
    cull(0,eye)
    return parent.children.filter(m=>m.visible).map(m=>[m.geometry.drawRange.start,m.geometry.drawRange.count]).sort((a,b)=>a[0]-b[0])
  }
  let fewest=Infinity
  for(let k=0;k<24;k++){
    const runs=look(20*Math.sin(k),3+k%3,20*Math.cos(k*1.7),k*.7)
    assert.ok(runs.length)
    for(let i=1;i<runs.length;i++)assert.ok(runs[i][0]>=runs[i-1][0]+runs[i-1][1],'runs overlap')
    fewest=Math.min(fewest,runs.reduce((n,r)=>n+r[1],0)/3)
    // The ground under the eye itself is never thinned.
    const index=g.index.array,p=g.attributes.position,full=200*200*6
    let near=0
    for(const [start,count] of runs)for(let i=start;i<Math.min(full,start+count);i+=3){
      if(Math.hypot(p.getX(index[i])-eye.position.x,p.getZ(index[i])-eye.position.z)<3)near++
    }
    if(k===0)assert.ok(near>20,near)
    // No square metre is laid at both levels, or the two would show through
    // each other.
    const laid=[new Set(),new Set()]
    for(const [start,count] of runs)for(let i=start;i<start+count;i+=3){
      const x=(p.getX(index[i])+p.getX(index[i+1])+p.getX(index[i+2]))/3+40,z=(p.getZ(index[i])+p.getZ(index[i+1])+p.getZ(index[i+2]))/3+40
      laid[+(start>=full)].add(Math.floor(x/8)*100+Math.floor(z/8))
    }
    for(const patch of laid[0])assert.ok(!laid[1].has(patch),'patch '+patch+' is laid twice')
  }
  assert.ok(fewest<30000)
  // Above the water the bed is left out, below it nothing is.
  const above=look(20,3,0,-Math.PI/2),below=look(20,1.5,0,-Math.PI/2),faces=list=>list.reduce((n,r)=>n+r[1],0)
  assert.ok(faces(below)>faces(above))
})

test('the survey keeps grass off the road, the stones and the water, and petals on the kerb',()=>{
  const puddles=hollows(roadAt),survey=groundSurvey({height:elevation,still:waterLevel,paths:roadAt.fine,stones:roadAt.stones,trees,solids:[{x:3.8,z:9.6,r:.6}],puddles})
  const {data,width}=survey.image
  const at=(x,z)=>4*(Math.floor((z-plot.z)/plot.step)*width+Math.floor((x-plot.x)/plot.step))
  assert.equal(data[at(3.8,9.6)],0)
  let lawn=0,kerb=0,kerbs=0
  for(let x=-40;x<45;x+=.63)for(let z=-70;z<16;z+=.71){
    const k=at(x,z),d=roadAt.fine(x,z)
    if(d<-.3)assert.ok(data[k]<12,[x,z,data[k]].join())
    if(elevation(x,z)<waterLevel(x,z)-.1)assert.equal(data[k],0)
    if(d>1&&data[k]>60)lawn++
    for(const [u,w,s] of trees)if(Math.abs(d)<.12&&Math.hypot(u-x,w-z)<3*s&&elevation(x,z)>tide+.1){kerb+=data[k+1]/255;kerbs++}
  }
  assert.ok(lawn>2500,lawn)
  assert.ok(kerbs>10&&kerb/kerbs>.3,[kerbs,kerb/kerbs].join())
  // Puddles lie on level paving, away from each other and from the lawns.
  assert.ok(puddles.length>=14,puddles.length)
  for(const [i,[x,z,r]] of puddles.entries()){
    assert.ok(roadAt.fine(x,z)<=-.42&&r<.9&&data[at(x,z)+3]>150,[x,z].join())
    for(const [u,w,q] of puddles.slice(i+1))assert.ok(Math.hypot(u-x,w-z)>q+r+1)
  }
  assert.equal(plot.w%1,0)
  assert.ok(tile/plot.step===Math.round(tile/plot.step))
})
test('the pages of fallen and of growing things tile, and thin out evenly',()=>{
  for(const [page,order] of [[fallen(),1],[fallen(),3],[clover(),1],[clover(),3]]){
    const {data,width}=page.image,shown=depth=>{
      let n=0
      for(let i=order;i<data.length;i+=4)if(data[i]<255*depth)n++
      return n/width/width
    }
    const [some,half,all]=[.2,.5,.97].map(shown)
    assert.ok(some>.005&&half>some*1.6&&all>half*1.15&&all<.75,[some,half,all].join())
    assert.equal(page.wrapS,T.RepeatWrapping)
  }
})
test('a crown is hung with sprigs that face outward',()=>{
  for(const near of [true,false]){
    const {position,normal,uv}=puff(near).attributes
    for(let i=0;i<position.count;i++){
      const [x,y,z]=[position.getX(i),position.getY(i),position.getZ(i)],r=Math.hypot(x,y,z)
      assert.ok(r>.35&&r<2.3,r)
      assert.ok(uv.getX(i)>-.25&&uv.getX(i)<1.25)
      assert.ok(Math.abs(Math.hypot(normal.getX(i),normal.getY(i),normal.getZ(i))-1)<1e-6)
      assert.ok((x*normal.getX(i)+y*normal.getY(i)+z*normal.getZ(i))/r>.3)
    }
  }
  const {data}=sprigPicture().image
  let cover=0
  for(let i=3;i<data.length;i+=4)cover+=data[i]/255
  assert.ok(cover/(data.length/4)>.25&&cover/(data.length/4)<.7,cover/(data.length/4))
})

test('a sward thins out with distance, keeps whole blades and never loses a patch',()=>{
  const side=24,g=new T.BufferGeometry(),pos=[],ids=[]
  // One blade of three faces to a square metre, five corners each.
  for(let i=0;i<side*side;i++){
    const x=i%side+.5,z=Math.floor(i/side)+.5,k=pos.length/3
    pos.push(x-.1,0,z,x+.1,0,z,x-.05,.5,z,x+.05,.5,z,x,1,z)
    ids.push(k,k+1,k+2,k+2,k+1,k+3,k+2,k+3,k+4)
  }
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(ids)
  const parent=new T.Group(),mesh=new T.Mesh(g,new T.MeshBasicMaterial())
  parent.add(mesh)
  const cull=tileSurface(mesh,4,.1,null,null,{from:9,keep:v=>Math.floor(v/5)%2===0})
  const camera=new T.PerspectiveCamera(120,1,.1,200)
  const drawn=()=>{
    const count=new Map()
    for(const o of parent.children)if(o.visible){
      const {start,count:n}=o.geometry.drawRange,index=o.geometry.index.array
      assert.ok(start+n<=index.length)
      for(let i=start;i<start+n;i++)count.set(Math.floor(index[i]/5),(count.get(Math.floor(index[i]/5))??0)+1)
    }
    return count
  }
  camera.position.set(12,40,12);camera.lookAt(12,0,12.01);camera.updateMatrixWorld()
  cull(0,camera)
  const high=drawn()
  assert.equal(high.size,side*side/2)
  for(const [blade,corners] of high){assert.equal(blade%2,0);assert.equal(corners,9)}
  camera.position.set(12,3,-1);camera.lookAt(12,0,12);camera.updateMatrixWorld()
  cull(0,camera)
  const low=drawn()
  // Every blade before the eye is whole, and at least every other beyond.
  for(let i=0;i<side*side;i++){
    const x=i%side+.5,z=Math.floor(i/side)+.5
    if(Math.abs(x-12)<3&&(z<7||i%2===0))assert.ok(low.get(i)>=9,x+' '+z)
  }
})

test('the broad blades of a bed get veins, wind and a soft end at the lens, and nothing else does',()=>{
  const yard=new T.Group(),{put,flush}=batcher(yard)
  for(let i=0;i<90;i++){
    put('leaf',0x305771,i%10,.3,-Math.floor(i/10),.1,.4,.025);put('leaf',0xffffff,i%10,.3,-i,.1,.4,.025,0,0,0,true)
    put('shard',0x305771,i%10,.3,-i,.1,.4,.025);put('rock',0x305771,i%10,.3,-i,.4)
  }
  flush()
  const before=new Map(yard.children.map(o=>[o,o.material]))
  leafBlades(yard)
  for(const [o,material] of before)assert.equal(o.material!==material,o.geometry===geo.leaf&&!!material.isMeshLambertMaterial)
  const blades=yard.children.find(o=>o.material!==before.get(o)),{vertexShader,fragmentShader}=T.ShaderLib.lambert
  const shader={vertexShader,fragmentShader,uniforms:{}}
  blades.material.onBeforeCompile(shader)
  // Leaves on the ground never part for the view of Nyx, only for the lens.
  assert.ok(shader.uniforms.gale&&shader.uniforms.localVolume&&!shader.uniforms.branchView)
  for(const seam of [/blade=vec3\(/,/transformed\+=intoLeaf\(/])assert.match(shader.vertexShader,seam)
  for(const seam of [/if\(melt<=/,/float rib=/,/outgoingLight\+=diffuseColor\.rgb\*vec3/])assert.match(shader.fragmentShader,seam)
  // They swing, so a bed is kept until the whole of its sway has left view.
  const camera=new T.PerspectiveCamera(20,1,.1,60),count=()=>yard.children.filter(o=>o.visible&&o.material===blades.material).reduce((n,o)=>n+o.count,0)
  const update=prepareScenery(yard)
  camera.position.set(4.5,.5,9);camera.lookAt(4.5,.3,-4);camera.updateMatrixWorld()
  update(0,camera)
  assert.ok(count()>0&&count()<=90)
})
