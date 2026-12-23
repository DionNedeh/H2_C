import test from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import * as T from 'three'
import {obstacles} from '../src/motion.js'
import {elevation} from '../src/land.js'

// The terrain alone. Its planting is recorded instead of being drawn.
const pictures=registerHooks({load(url,context,next){
  return url.endsWith('.png')?{format:'module',source:'export default ""',shortCircuit:true}:next(url,context)
}})
T.TextureLoader.prototype.load=()=>new T.Texture()
const {terrain}=await import('../src/terrain.js')
const {grove}=await import('../src/grove.js')
const {shapeOf}=await import('../src/flora.js')
pictures.deregister()
const scene=new T.Scene(),puts=[],bushes=[],poppies=[],wild=new T.Group(),sprays=grove(wild)
const put=(type,col,x,y,z,a,b=a,c=a,rx=0,ry=0,rz=0)=>puts.push({type,col,x,y,z,a,b,c,rx,ry,rz})
// Each shrub notes how much had been planted before it, and takes its sprays.
// One left out takes them too, and leaves no note.
const poppy=(x,y,z,size,turn)=>poppies.push({x,y,z,size,turn})
const roadAt=terrain({scene,put,poppy,glow(){},lamp(){},plants(){},tree(){},updates:[],foliage:{
  bush(...at){bushes.push([...at,puts.length]);sprays.bush(...at)},
  pass(){sprays.pass()}
}})
const near=(a,b)=>Math.abs(a-b)<1e-6
// The terrain tells its plantings apart by look alone, so each kind is found
// here by a literal src/terrain.js gives it: the roll of a boulder or of a verge slab, the width of a blade of grass.
// A look that finds nothing says so, before a count or a loop passes empty.
const looks={
  boulder:p=>p.type==='rock'&&p.rz===.157,
  slab:p=>p.type==='rock'&&p.rz===.11,
  blade:p=>p.type==='leaf'&&p.a===.058
}
function all(kind){
  const found=puts.filter(looks[kind])
  assert.ok(found.length,'no '+kind+' has the look src/terrain.js gives it')
  return found
}

test('the scatter draws from the terrain stream in the same order as before',()=>{
  // Everything placed after the boulders moves if one draw is added or lost.
  assert.equal(bushes.length,398)
  assert.ok(near(bushes.at(-1)[3],.984833))
  assert.equal(poppies.length,331)
  assert.ok(near(poppies[0].x,-38.23014)&&near(poppies[0].z,-5.833703))
  assert.ok(near(poppies.at(-1).x,-13.768736)&&near(poppies.at(-1).z,-4.574906))
  const stones=puts.filter(p=>p.type==='ford')
  assert.ok(near(stones[0].ry,5.801373)&&near(stones[1].ry,5.138639))
})

// How far a point lies from the middle of a stone, in the stone's own
// turned and stretched frame. Its foot meets the turf at .86.
function within(rock,x,z){
  const dx=x-rock.x,dz=z-rock.z,c=Math.cos(rock.ry),s=Math.sin(rock.ry)
  return Math.hypot((dx*c-dz*s)/rock.a,(dx*s+dz*c)/rock.c)
}

test('grass, poppies and shrubs stand at the foot of a stone, never inside it',()=>{
  const boulders=all('boulder'),stones=[...boulders,...all('slab')],tufts=all('blade')
  assert.equal(boulders.length,157)
  assert.equal(stones.length,311)
  // A few blades find no room between crowded stones and are left out.
  assert.ok(tufts.length>4130&&tufts.length<=4175,tufts.length)
  let seated=0
  for(const leaf of tufts){
    const d=Math.min(...stones.map(rock=>within(rock,leaf.x,leaf.z)))
    assert.ok(d>.859)
    if(d<1.05)seated++
  }
  // Every boulder keeps its own five blades, and gathers its neighbours'.
  assert.ok(seated>785,seated)
  // The few blades that touch a verge are ones the open lawn put there.
  assert.ok(tufts.filter(leaf=>roadAt(leaf.x,leaf.z)<.1).length<16)
  for(const {x,z} of poppies)assert.ok(stones.every(rock=>within(rock,x,z)>.859))
  // Verge shrubs keep their slabs. Those of the open lawn come after its boulders.
  const shrubs=bushes.filter(b=>b[4]>puts.indexOf(boulders.at(-1)))
  assert.ok(shrubs.length>100)
  for(const [x,,z] of shrubs){
    assert.ok(stones.every(rock=>within(rock,x,z)>.859)&&roadAt(x,z)>=.1)
  }
})

test('a shrub with no room is left out, and every spray after it stays as it was',()=>{
  const boulders=all('boulder'),stones=[...boulders,...all('slab')],lawn=puts.indexOf(boulders.at(-1))
  // A shrub that left a stone stands a twentieth of a metre past its foot.
  const stepped=bushes.findIndex(([x,,z,,at],i)=>at>lawn&&bushes[i-1][4]>lawn&&
    stones.some(rock=>near(Math.hypot(x-rock.x,z-rock.z)*(1-.86/within(rock,x,z)),.05)))
  assert.ok(stepped>0)
  // Plant the island again. This time the ground round that stone is paved
  // for the one turn, so the shrub has nowhere to step to.
  const again=new T.Scene(),tame=new T.Group(),hand=grove(tame),planted=[],lifted=[]
  const ground=()=>again.children.find(o=>o.geometry?.attributes.edge).geometry.attributes
  let left=0
  terrain({scene:again,put(){},poppy(){},glow(){},lamp(){},plants(){},tree(){},updates:[],foliage:{
    bush(...at){
      hand.bush(...at)
      if(planted.push(at)!==stepped)return
      const {position,edge}=ground()
      for(let i=0;i<edge.count;i++){
        if(Math.hypot(position.getX(i)-bushes[stepped][0],position.getZ(i)-bushes[stepped][2])>5)continue
        lifted.push([i,edge.getX(i)])
        edge.setX(i,-1)
      }
    },
    pass(){
      hand.pass()
      left++
      for(const [i,d] of lifted)ground().edge.setX(i,d)
    }
  }})
  assert.equal(left,1)
  assert.deepEqual(planted,bushes.filter((_,i)=>i!==stepped).map(b=>b.slice(0,4)))
  sprays.build();hand.build()
  let gone=0
  wild.children.forEach((full,id)=>{
    const cut=full.count-tame.children[id].count
    gone+=cut
    // The island alone has no trees to hang the first kind of spray from.
    for(const [key,size] of full.count?[['instanceMatrix',16],['instanceColor',3]]:[]){
      const before=full[key].array,after=tame.children[id][key].array
      let at=0
      while(at<after.length&&after[at]===before[at])at++
      // Past the gap, each spray is the one that came that much later.
      for(let i=at-at%size;i<after.length;i++)assert.equal(after[i],before[i+cut*size],id+' '+key)
    }
  })
  assert.equal(gone,5)
})

test('each poppy has its leaves at its foot',()=>{
  for(const {x,y,z,size} of poppies){
    assert.ok(Math.abs(y-elevation(x,z))<1e-9)
    assert.ok(size>.4&&size<1.2)
  }
  // All of them are one shape. Take it apart into the pieces that hold
  // together: a stem, the leaves, the petals and the heart.
  const {attributes:{position:p},index}=shapeOf('poppy'),owner=Array.from({length:p.count},(_,i)=>i)
  const find=i=>owner[i]===i?i:owner[i]=find(owner[i])
  for(let i=0;i<index.count;i+=3)for(const k of [1,2])owner[find(index.getX(i+k))]=find(index.getX(i))
  const parts=new Map()
  for(let i=0;i<p.count;i++){
    if(!parts.has(find(i)))parts.set(find(i),[])
    parts.get(find(i)).push([p.getX(i),p.getY(i),p.getZ(i)])
  }
  const heights=[...parts.values()].map(part=>[Math.min(...part.map(q=>q[1])),Math.max(...part.map(q=>q[1])),part])
  const stem=heights.filter(([low,high])=>low<0&&high>.45),leaves=heights.filter(([low,high])=>low<.05&&high<.3)
  assert.equal(stem.length,1)
  // One more leaf than the two there were, and none without a foot.
  assert.equal(leaves.length,3)
  for(const [,high,part] of leaves){
    // It springs from the foot of the stem and stays under the flower.
    assert.ok(part.some(([x,y,z])=>Math.hypot(x,z)<.04&&y<.03))
    assert.ok(high<stem[0][1]*.4,high)
  }
})

test('stepping stones lie apart, with open water between neighbours',()=>{
  const stones=puts.filter(p=>p.type==='ford')
  assert.equal(stones.length,16)
  for(const [i,a] of stones.entries())for(const b of stones.slice(i+1)){
    // The dry top of a slab stays within .96 of its longer radius.
    assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>.96*(a.a+b.a)+.1)
  }
  // Brass marks every fourth stone of a crossing.
  assert.equal(puts.filter(p=>p.type==='enamel').length,4)
})

test('a loose stone shades its turf and leaves the paving alone',t=>{
  // One foundation stands in for the town, on a boulder far from any paving.
  const kept=obstacles.splice(0)
  t.after(()=>obstacles.splice(0,obstacles.length,...kept))
  const post=all('boulder').find(p=>roadAt(p.x,p.z)>3)
  obstacles.push({x:post.x,y:post.y,z:post.z,r:.5,h:1})
  const {color,edge,position}=scene.children.find(o=>o.geometry?.attributes.edge).geometry.attributes
  const before=color.array.slice()
  roadAt.groundContacts()
  let shaded=0,deepest=1
  for(let i=0;i<edge.count;i++){
    const k=color.getX(i)/before[3*i]
    // Shades never stack. Crowded stones share the deepest of theirs, and
    // the foundation's own darker shade is all its turf gets.
    if(Math.hypot(position.getX(i)-post.x,position.getZ(i)-post.z)<1.2)deepest=Math.min(deepest,k)
    else assert.ok(k<=1&&k>.659)
    if(edge.getX(i)<0)assert.equal(k,1)
    else if(k<1)shaded++
  }
  assert.ok(deepest>.411&&deepest<.413,deepest)
  assert.ok(shaded>4000&&shaded<12000,shaded)
})
