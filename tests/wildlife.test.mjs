import test,{after} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {createPlayer,v,tau,obstacles} from '../src/motion.js'
import {rail,elevation,waterLevel,tide,roadPaths,lotusPool} from '../src/land.js'
import {cities,cityRoutes} from '../src/isles.js'
import {globe,seaLevel} from '../src/world.js'
import {wildlife,fieldPins} from '../src/almanac.js'
import {familiar,creatures} from '../src/nightlife.js'
import {fluff,plump,flag,strand} from '../src/familiar.js'
import {whales} from '../src/skywhales.js'
import {critters,models,swarm} from '../src/critters.js'
import {strays,seats} from '../src/strays.js'
import {fleet,sailing,lanes,shows,horizonMaterial} from '../src/horizon-life.js'
import {archipelago} from '../src/archipelago.js'

// The animals of the three towns and the traffic on the horizon, posed for
// real with only the painters stubbed.
const old=Object.getOwnPropertyDescriptor(globalThis,'document')
const paint=new Proxy({},{get:(o,k)=>o[k]??(()=>paint)})
globalThis.document={createElement:()=>({getContext:()=>paint})}
after(()=>{
  if(old)Object.defineProperty(globalThis,'document',old)
  else delete globalThis.document
})
const finite=o=>o.matrixWorld.elements.every(Number.isFinite)
// Whatever hands its pieces to the garden's shared batches hands them here.
function garden(){
  const scene=new T.Scene(),updates=[],pieces=[],solids=[]
  const put=(...a)=>pieces.push(a),glow=put
  const solid=(x,y,z,r,h)=>solids.push({x,y,z,r,h})
  scene.userData.lanterns=[[0,1,4],[1,1.2,-20],[30,1.8,-15],[-26,1,-44]].map(p=>v(...p))
  return {scene,updates,pieces,solids,put,glow,solid}
}
const player=()=>Object.assign(createPlayer(),{voyage:{marks:new Set(),panel:null,still:false,stage:0,run:null}})

test('a creature backs away from a charge, never far or through a wall, and comes home again',()=>{
  obstacles.length=0
  wildlife.forEach((entry,i)=>{
    // A wall stands close behind each of them, on the side away from Nyx.
    const {p}=entry,wall={x:p.x-1.1,y:p.y-.2,z:p.z,r:.4,h:3}
    obstacles.push(wall)
    const scene=new T.Scene(),updates=[],s=player(),camera=new T.PerspectiveCamera()
    creatures({scene,updates})
    const root=()=>scene.children.filter(o=>o.name.startsWith('Field guide'))
      .sort((a,b)=>Math.hypot(a.position.x-p.x,a.position.z-p.z)-Math.hypot(b.position.x-p.x,b.position.z-p.z))[0]
    const reach=()=>Math.hypot(root().position.x-p.x,root().position.z-p.z)
    let t=0,far=0,step=0
    const last=v()
    const run=(seconds,at,hz=60)=>{
      for(let n=0;n<seconds*hz;n++){
        t+=1/hz;s.p.copy(at(n/hz));updates.forEach(f=>f(t,camera,s))
        const {position}=root()
        far=Math.max(far,reach())
        if(n||step)step=Math.max(step,position.distanceTo(last)*hz)
        last.copy(position)
        assert.ok(Math.hypot(position.x-wall.x,position.z-wall.z)>wall.r+.1,entry.name+' in the wall')
        root().updateMatrixWorld(true);root().traverse(o=>assert.ok(finite(o)))
      }
    }
    const along=x=>v(p.x+x,p.y,p.z+.2)
    run(3,()=>along(7))
    const calm=far
    assert.ok(calm<1,entry.name+' strays '+calm)
    run(1,n=>along(7-6*n*1.05))
    run(1.2,()=>along(.7))
    assert.ok(far<1.9,entry.name+' fled '+far)
    // Nothing jumps from one place to another: even a dash has a speed.
    assert.ok(step<9,entry.name+' moved at '+step)
    s.voyage.still=true
    run(9,()=>along(2.2))
    assert.ok(reach()<1.05,entry.name+' stayed away at '+reach())
    obstacles.length=0
  })
})

test('a sketch is answered with joy once, and an old likeness is not greeted as a new one',()=>{
  const entry=wildlife[0],watch=known=>{
    const scene=new T.Scene(),updates=[],s=player(),camera=new T.PerspectiveCamera()
    creatures({scene,updates})
    if(known)s.voyage.marks.add(entry.id)
    s.p.copy(entry.p).x+=2
    let t=0,high=0
    const root=()=>scene.children.find(o=>o.name==='Field guide · hare')
    const run=seconds=>{high=0;for(let n=0;n<seconds*60;n++){t+=1/60;updates.forEach(f=>f(t,camera,s));high=Math.max(high,root().children[0].position.y)}return high}
    const before=run(2)
    s.voyage.marks.add(entry.id)
    return {before,after:run(3),later:(run(3),run(3)),motes:()=>scene.children.filter(o=>o.isPoints&&o.visible).length}
  }
  const fresh=watch(false),old=watch(true)
  assert.ok(fresh.after>fresh.before+.2,'it leaps for joy')
  assert.ok(old.after<old.before+.2,'it has been drawn before')
  assert.ok(fresh.later<fresh.after-.1,'and settles again')
})

test('a portrait pose depends on the time alone, and a livelier one stays on its feet',()=>{
  for(const kind of ['hare','mouse','moth','bell','ray']){
    const a=familiar(new T.Scene(),kind,1),b=familiar(new T.Scene(),kind,1)
    for(const t of [.2,3.7,8])a.pose(t,.4,false)
    a.pose(5.5,.7,true);b.pose(5.5,.7,true)
    const at=o=>{const all=[];o.root.updateMatrixWorld(true);o.root.traverse(m=>all.push(...m.matrixWorld.elements));return all}
    const p=at(a),q=at(b)
    assert.equal(p.length,q.length)
    assert.ok(p.every((x,i)=>Math.abs(x-q[i])<1e-9),kind)
  }
})

test('the whale and her calf bend from nose to fluke without ever touching',()=>{
  const scene=new T.Scene(),update=whales(scene),s=player(),p=v(),line=rail.getSpacedPoints(200)
  const pod=scene.children.filter(o=>/whale|calf/.test(o.name))
  assert.equal(pod.length,2)
  let apart=Infinity,track=Infinity,low=Infinity,bent=0,top=-Infinity
  const year=tau/.062
  for(let i=0;i<460;i++){
    update(year*i/460*5,s);scene.updateMatrixWorld(true)
    const skins=pod.map(body=>{
      const points=[]
      body.traverse(m=>{
        if(!m.isSkinnedMesh)return
        m.skeleton.update()
        const {count}=m.geometry.attributes.position
        for(let k=0;k<count;k+=17)points.push(m.getVertexPosition(k,v()).applyMatrix4(m.matrixWorld))
      })
      return points
    })
    for(const a of skins[0])for(const b of skins[1])apart=Math.min(apart,a.distanceToSquared(b))
    for(const list of skins)for(const q of list){
      assert.ok(Number.isFinite(q.x+q.y+q.z))
      low=Math.min(low,q.y);top=Math.max(top,q.y)
      // Near the line, how close does any part of them come?
      if(q.y<20)for(const n of line)track=Math.min(track,(q.x-n.x)**2+(q.y-n.y)**2+(q.z-n.z)**2)
    }
    const spine=pod[0].getObjectsByProperty('isBone',true)
    bent=Math.max(bent,...spine.map(b=>Math.abs(b.rotation.x)))
  }
  assert.ok(Math.sqrt(apart)>1.2,'apart '+Math.sqrt(apart))
  assert.ok(Math.sqrt(track)>2.5,'rail '+Math.sqrt(track))
  assert.ok(low>9&&top<55,[low,top].join(' '))
  assert.ok(bent>.2)
})

test('bare patches trim every down buffer without moving the accepted hairs',()=>{
  const skin=new T.Mesh(flag(plump(8,12,.2,.3,.2,0x612f20,0xfff1bf),strand,.75))
  const coat=new T.MeshStandardMaterial()
  function grow(limit){
    let n=0
    return fluff(skin,50,365,d=>{d.set(.2,-1,.1);return n++<limit?.035:0},coat).geometry.attributes
  }
  const all=grow(50),patch=grow(15),bare=grow(0)
  for(const key of ['position','normal','color','uv']){
    const attr=patch[key]
    assert.equal(bare[key].count,0)
    assert.equal(attr.count,45)
    assert.deepEqual(attr.array,all[key].array.slice(0,45*attr.itemSize))
  }
  assert.equal(patch.uv.getX(0),strand+.75)
})

test('a flock only sends active instances and refreshes colours after a hidden change or regrowth',()=>{
  const birds=swarm(new T.Scene(),'test',models.songbird(),4),{mesh}=birds
  const {tint,act}=mesh.geometry.attributes
  const colour=new T.Color(.1,.2,.3),p=v()
  function frame(n){
    birds.begin()
    for(let i=0;i<n;i++)birds.put(p.set(i,0,0),0,0,0,1,colour,1)
    birds.end()
    for(const a of [mesh.instanceMatrix,act])if(n){
      assert.deepEqual(a.updateRanges,n===4?[]:[{start:0,count:n*a.itemSize}])
    }
  }
  frame(3)
  const initial=tint.version
  frame(3)
  assert.equal(tint.version,initial)
  colour.g=.8
  frame(2)
  assert.deepEqual(tint.updateRanges,[{start:0,count:6}])
  assert.equal(tint.getY(1),Math.fround(.8))
  frame(0)
  frame(3)
  assert.deepEqual(tint.updateRanges,[{start:0,count:9}])
  assert.equal(tint.getY(2),Math.fround(.8))
  frame(4)
  assert.deepEqual(tint.updateRanges,[])
  assert.equal(tint.getY(3),Math.fround(.8))
})

test('small creatures sleep when nobody is near, wake in one draw a kind and stay finite',()=>{
  obstacles.length=0
  const context=garden(),{scene,updates}=context,s=player(),camera=new T.PerspectiveCamera()
  critters(context)
  const kinds=()=>scene.children.filter(o=>o.isInstancedMesh&&o.name.startsWith('Wildlife'))
  assert.deepEqual(kinds().map(o=>o.name),['Wildlife · wings','Wildlife · birds','Wildlife · frogs','Wildlife · snails','Wildlife · lantern fish'])
  let t=0
  const run=(seconds,x,z,vx=0)=>{
    for(let n=0;n<seconds*60;n++){
      t+=1/60
      s.p.set(x+vx*n/60,0,z);s.p.y=elevation(s.p.x,s.p.z)
      camera.position.set(s.p.x,s.p.y+30,s.p.z+.1);camera.lookAt(s.p);camera.updateMatrixWorld();updates.forEach(f=>f(t,camera,s))
      for(const m of kinds())if(m.visible){
        assert.ok(m.count>0&&m.count<=m.instanceMatrix.count)
        const a=m.instanceMatrix.array
        for(let i=0;i<m.count*16;i++)assert.ok(Number.isFinite(a[i]),m.name)
      }
    }
  }
  run(1,300,300)
  assert.ok(kinds().every(m=>!m.visible),'nobody is near the open sea')
  run(6,-2,6);const seen=kinds().filter(m=>m.visible).map(m=>m.name)
  for(const name of ['wings','birds','frogs'])assert.ok(seen.includes('Wildlife · '+name),name)
  // A dash across the green where the first flock feeds puts it to flight.
  const birds=kinds()[1],p=v(),m=new T.Matrix4(),highest=()=>{
    let y=-Infinity
    for(let i=0;i<5;i++){birds.getMatrixAt(i,m);p.setFromMatrixPosition(m);y=Math.max(y,p.y-elevation(p.x,p.z))}
    return y
  }
  run(2,.5,-16);assert.ok(highest()<.4,'they feed on the ground')
  run(1.2,.5-5,-24,8);assert.ok(highest()>1,'they are up')
  run(12,.5,-16);assert.ok(highest()<.4,'they came down again')
})

test('a frog leaves its pad with a splash and climbs back when the bank is quiet',()=>{
  const context=garden(),{scene,updates}=context,s=player(),camera=new T.PerspectiveCamera()
  critters(context)
  const frogs=scene.getObjectByName('Wildlife · frogs'),rings=scene.getObjectByName('Water · rings')
  const m=new T.Matrix4(),p=v();let t=0
  const heights=()=>Array.from({length:frogs.count},(_,i)=>{frogs.getMatrixAt(i,m);return p.setFromMatrixPosition(m).y})
  const run=(seconds,x,z)=>{for(let n=0;n<seconds*60;n++){t+=1/60;s.p.set(x,elevation(x,z),z);camera.position.set(-4.5,4,14);camera.lookAt(-4.5,0,2);camera.updateMatrixWorld();updates.forEach(f=>f(t,camera,s))}}
  run(1,-4.5,10)
  assert.equal(frogs.count,4);assert.ok(Math.min(...heights())>tide)
  run(.8,-4.5,2)
  assert.ok(rings.visible);run(.4,-4.5,2);assert.ok(Math.max(...heights())<tide,'all four are under')
  run(16,-4.5,12);assert.ok(Math.min(...heights())>tide,'and out again')
})

test('every cat has a seat of its own, clear of roads, doors, squares and the way of the post',()=>{
  const context=garden(),{scene,solids,pieces}=context
  const update=strays(context),s=player()
  assert.equal(solids.length,seats.length)
  const lines=[...roadPaths.map(r=>[r.route,r.width]),...cityRoutes.flat().map(r=>[r.points??r.route??r,1.6])]
  for(const {x,z,r} of solids){
    for(const [route,width] of lines)for(const p of route)assert.ok(Math.hypot(p.x-x,p.z-z)>width+r+.2,[x,z].join())
    for(const pin of fieldPins)if(pin.p)assert.ok(Math.hypot(pin.p.x-x,pin.p.z-z)>2.8,pin.name+' '+[x,z])
    assert.ok(elevation(x,z)>waterLevel(x,z)+.2)
  }
  assert.ok(pieces.length&&pieces.every(a=>a.slice(2,8).every(Number.isFinite)))
  // It follows him with its eyes and head, and never turns its neck round.
  s.p.set(0,0,300);update(0,1/60,s,0,0)
  assert.ok(!scene.children.some(o=>o.name==='Stray cat'),'all asleep and out of the scene until he is near')
  let t=0
  const at=seats[1],yaws=[]
  for(let i=0;i<900;i++){
    const a=at.yaw+1.4*Math.sin(i*.01);t+=1/60
    s.p.set(at.x+4*Math.sin(a),elevation(at.x,at.z),at.z+4*Math.cos(a))
    update(t,1/60,s,2,0)
    const cat=scene.children.find(o=>o.name==='Stray cat')
    cat.updateMatrixWorld(true);cat.traverse(o=>assert.ok(finite(o)))
    let head=0
    cat.traverse(o=>{if(o.isGroup&&Math.abs(o.rotation.y)>Math.abs(head)&&o.children.length>5)head=o.rotation.y})
    yaws.push(head)
  }
  assert.ok(Math.max(...yaws)>.6&&Math.min(...yaws)<-.6&&yaws.every(y=>Math.abs(y)<1.35))
})

test('ships keep to open water: clear of all three islands, every harbour and one another',()=>{
  const towns=archipelago(new T.Scene(),[],null),ships=fleet(),spots=ships.map(()=>v())
  assert.equal(ships.length,lanes.reduce((sum,l)=>sum+l[4],0))
  for(let i=0;i<900;i++){
    ships.forEach((ship,k)=>{
      const p=sailing(ship,i*1.9,spots[k])
      const out=Math.hypot(p.x-globe.x,p.z-globe.z)
      assert.ok(Math.abs(p.y-seaLevel(p.x,p.z))<1e-9)
      assert.ok(out>globe.coast+3&&out<globe.reach,'out '+out)
      for(const c of cities)assert.ok(Math.hypot(p.x-c.x,p.z-c.z)>c.r+3,c.name)
      for(const c of towns)assert.ok(Math.hypot(p.x-c.x,p.z-c.z)>c.r+2,'harbour '+c.landmark)
    })
    for(let a=0;a<ships.length;a++)for(let b=0;b<a;b++)assert.ok(spots[a].distanceTo(spots[b])>2.6*(ships[a].size+ships[b].size),a+' met '+b)
  }
})

test('fireworks are rare, and nothing new blinks faster than twice a second',()=>{
  const scene=new T.Scene(),updates=[]
  archipelago(scene,updates,null)
  const sky=scene.getObjectByName('Horizon · fireworks')
  let lit=0
  for(let t=0;t<940;t+=.5){updates.forEach(f=>f(t));lit+=sky.visible}
  assert.ok(lit/1880<.3&&lit>0&&shows.every>30)
  updates.forEach(f=>f(5));assert.ok(!sky.visible,'none as the game opens')
})

// The first name that a block of GLSL declares twice, arguments included.
function declaredTwice(text){
  const scopes=[new Set()]
  let waiting=[]
  for(const [part] of text.matchAll(/[{}]|\b(?:float|int|vec[234]|mat[234])\s+[^;{}]*?(?=[;{])/g)){
    if(part==='{'){scopes.push(new Set(waiting));waiting=[];continue}
    if(part==='}'){scopes.pop();continue}
    // Drop what stands in brackets, so that only the names between commas stay.
    const call=part.match(/^\w+\s+\w+\s*\(([^)]*)\)\s*$/)
    if(call){waiting=[...call[1].matchAll(/\w+\s+(\w+)\s*(?:,|$)/g)].map(m=>m[1]);continue}
    let flat=part.replace(/^\w+\s+/,''),last
    do{last=flat;flat=flat.replace(/\([^()]*\)|\[[^[\]]*\]/g,'')}while(flat!==last)
    for(const piece of flat.split(',')){
      const name=piece.match(/^\s*(\w+)/)?.[1]
      if(!name)continue
      if(scopes.at(-1).has(name))return name
      scopes.at(-1).add(name)
    }
  }
  return null
}

test('new shaders finish in the same colour space, and models keep two matching poses',()=>{
  const context=garden();critters(context);whales(context.scene);archipelago(context.scene,[],null)
  let shaders=0
  context.scene.traverse(o=>{
    if(!o.material?.isShaderMaterial)return
    shaders++
    assert.match(o.material.fragmentShader,/^\s*#include <colorspace_fragment>\s*$/m,o.name)
  })
  // Node never compiles these. A name that GLSL ES 3 keeps for itself would
  // only fail on the player's machine, and take the whole mesh with it.
  const kept=/\b(?:float|int|bool|vec[234]|mat[234])\s+(?:[a-z]\w*(?:=[^,;]*)?,)*(patch|sample|flat|smooth|filter|input|output|common|partition|active|half|fixed|resource|texture|this|cast|using|union|template|goto|inline|noinline|volatile|public|static|extern|external|interface|long|short|double|unsigned|superp|class|enum|typedef|packed|subroutine|coherent|restrict|readonly|writeonly|centroid|precise|shared|buffer|layout|invariant|lowp|mediump|highp)\b/
  assert.match('float body=1.;float patch=2.;',kept)
  assert.equal(declaredTwice('float f(float a){float b=1.;float a=max(b,2.);}'),'a')
  assert.equal(declaredTwice('float f(float a){float b=vec2(a,a).x,c=b;}void main(){float a=1.;}'),null)
  let read=0
  context.scene.traverse(o=>{
    if(!o.isMesh&&!o.isPoints)return
    const shader={uniforms:{},vertexShader:'',fragmentShader:''}
    for(const [stage,lib] of [['vertexShader',T.ShaderLib.standard],['fragmentShader',T.ShaderLib.standard]])shader[stage]=o.material[stage]??lib[stage]
    if(!o.material.isShaderMaterial)o.material.onBeforeCompile?.(shader)
    for(const text of [shader.vertexShader,shader.fragmentShader]){
      const plain=text.replace(/\/\/.*$/gm,'')
      assert.doesNotMatch(plain,kept,o.name);read++
      if(o.material.isShaderMaterial)assert.equal(declaredTwice(plain),null,o.name)
    }
  })
  assert.ok(read>20)
  // A colour that lands in the wrong argument comes out black.
  let painted=0
  context.scene.traverse(o=>{
    if(!/^Horizon · (sails|balloons)|Brass propeller/.test(o.name))return
    const c=o.geometry.attributes.color
    for(let i=0;i<c.count;i++)assert.ok(c.getX(i)+c.getY(i)+c.getZ(i)>.01,o.name+' is black at '+i)
    painted++
  })
  assert.equal(painted,4)
  assert.ok(shaders>5)
  for(const [name,make] of Object.entries(models)){
    const {position,reach,limb}=make().attributes
    assert.equal(position.count,reach.count,name)
    for(const a of [position,reach,limb])assert.ok(a.array.every(Number.isFinite),name)
  }
  // Marks that the shader patches look for still exist in this Three.
  const shader={uniforms:{},vertexShader:T.ShaderLib.basic.vertexShader,fragmentShader:T.ShaderLib.basic.fragmentShader}
  horizonMaterial().onBeforeCompile(shader)
  assert.ok(shader.fragmentShader.includes('float pane')&&shader.vertexShader.includes('spot='))
})

test('no shader here raises a number to a power that may dip below zero',()=>{
  // The result is undefined, and one such pixel fills the bloom with white.
  for(const name of ['nightlife','familiar','critters','strays','skywhales','horizon-life','mail-swallow','paper-kite','loose-pages']){
    const source=readFileSync(new URL('../src/'+name+'.js',import.meta.url),'utf8')
    assert.doesNotMatch(source,/(?<!Math\.)\bpow\((?!max\(0\.|abs\(|length\()/,name)
  }
})
