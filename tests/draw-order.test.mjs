import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {registerHooks} from 'node:module'
import {PNG} from 'pngjs'
import * as T from 'three'
import {coarsePatch,prepareScenery} from '../src/distance.js'
import {trades} from '../src/places.js'
import {random} from '../src/art.js'

const pictures=registerHooks({load(url,context,next){
  return url.endsWith('.png')?{format:'module',source:'export default ""',shortCircuit:true}:next(url,context)
}})
T.TextureLoader.prototype.load=()=>new T.Texture()
const {grove,bareCells}=await import('../src/grove.js')
pictures.deregister()

function sprays(first=()=>{}){
  const scene=new T.Group(),plants=grove(scene)
  first(plants)
  for(let i=0;i<60;i++){plants.bush(i%9*3,0,i,1);plants.bough(i%7*4,4,i,1,1);plants.vine(i%5*6,3,i,i,1)}
  plants.build()
  return scene
}

test('trimmed leaf cells hold nothing visible, even with a margin for blurred mipmaps',async()=>{
  const {data,width:w,height:h}=PNG.sync.read(await readFile(new URL('../assets/botanical.png',import.meta.url)))
  const margin=16,cards=sprays().children
  assert.equal(cards.length,4)
  cards.forEach(({geometry:g,material},id)=>{
    const full=new T.PlaneGeometry(1,1,5,6).index.array,kept=new Set()
    for(let i=0;i<g.index.count;i+=3)kept.add([...g.index.array.slice(i,i+3)].join())
    for(let cell=0;cell<30;cell++){
      const corners=[...full.slice(cell*6,cell*6+6)],bare=bareCells[id].includes(cell)
      for(const k of [0,3])assert.equal(kept.has(corners.slice(k,k+3).join()),!bare)
      if(!bare)continue
      const u=corners.map(i=>g.attributes.uv.getX(i)*w),v=corners.map(i=>(1-g.attributes.uv.getY(i))*h)
      let alpha=0
      for(let y=Math.max(0,Math.floor(Math.min(...v)-margin));y<=Math.min(h-1,Math.max(...v)+margin);y++)
        for(let x=Math.max(0,Math.floor(Math.min(...u)-margin));x<=Math.min(w-1,Math.max(...u)+margin);x++)
          alpha=Math.max(alpha,data[4*(y*w+x)+3]/255)
      assert.ok(alpha<material.alphaTest*.2,id+'/'+cell+': '+alpha)
    }
    assert.equal(kept.size,60-2*bareCells[id].length)
    // The distant version keeps its own simple grid across the whole picture.
    assert.equal(coarsePatch(g,5,6,2,2).index.count,24)
  })
})

test('foliage keeps its place in the draw order through both kinds of batch',()=>{
  const scene=sprays(),marker=new T.InstancedMesh(new T.PlaneGeometry(1,1,5,6),new T.MeshLambertMaterial(),80)
  // A tinted batch in one small area splits into plain near and far pairs.
  marker.geometry.setAttribute('bend',new T.Float32BufferAttribute(new Float32Array(42),1))
  for(let i=0;i<80;i++)marker.setMatrixAt(i,new T.Matrix4())
  marker.renderOrder=4;scene.add(marker)
  prepareScenery(scene)
  assert.ok(scene.children.length>8)
  for(const o of scene.children)assert.equal(o.renderOrder,4)
})

test('window boxes roll for themselves, suit the trade and keep their sprays off the shop glass',()=>{
  // Sixty boxes, as on the three islands. Each faces down the z axis.
  const tints=['bakery','clockworks','lanterns','apothecary','teahouse','library'].map(trade=>trades[trade].tint)
  const plant=boxes=>{
    const scene=new T.Group(),plants=grove(scene)
    for(let i=0;i<boxes;i++)plants.box(i*10,.62,1.706,0,tints[i%6])
    for(let i=0;i<60;i++)plants.bush(i%9*3,0,i,1)
    plants.build()
    return scene.children
  }
  const beds=plant(0),planted=plant(60)
  assert.equal(planted.length,4)
  // Three flower sprays, a leaf spray and a trailing sprig in every box.
  assert.deepEqual(planted.map((cards,id)=>cards.count-beds[id].count),[0,120,90,90])
  const m=new T.Matrix4(),p=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3()
  // Eye level, and the steepest the camera looks down.
  const pitches=[.25,1.005],seen=[0,0]
  planted.forEach((cards,id)=>{
    // The beds planted afterwards are the ones a street without boxes has.
    const own=cards.count-beds[id].count
    assert.deepEqual([...cards.instanceMatrix.array.slice(own*16)],[...beds[id].instanceMatrix.array])
    const {position}=cards.geometry.attributes,index=cards.geometry.index.array,drawn=new Set(index)
    for(let k=0;k<own;k++){
      cards.getMatrixAt(k,m)
      const centre=Math.round(m.elements[12]/10)*10
      // Warm trades grow foxgloves and cool ones hydrangeas.
      if(id>1)assert.equal(id,centre/10%2?2:3)
      for(const i of drawn){
        p.fromBufferAttribute(position,i).applyMatrix4(m)
        // They spread a little past the ends of the box at most, under the lamp.
        assert.ok(Math.abs(p.x-centre)<.56&&p.y<1.2,id+'/'+k+': '+p.toArray())
        // The mullions stand 1.61 from the middle of the shop.
        if(p.y>.62)assert.ok(p.z>1.61,id+'/'+k+': '+p.toArray())
      }
      if(id>1)for(let i=0;i<index.length;i+=3){
        p.fromBufferAttribute(position,index[i]).applyMatrix4(m)
        a.fromBufferAttribute(position,index[i+1]).applyMatrix4(m).sub(p)
        b.fromBufferAttribute(position,index[i+2]).applyMatrix4(m).sub(p)
        a.cross(b)
        pitches.forEach((pitch,j)=>seen[j]+=Math.abs(a.y*Math.sin(pitch)+a.z*Math.cos(pitch)))
      }
    }
  })
  // Looking down from the street still shows about half the flowers.
  assert.ok(seen[1]>.45*seen[0],seen.join())
})

test('a planting with its own stream leaves every other spray as it was',()=>{
  const own=random(6152)
  const wild=sprays().children,dressed=sprays(plants=>{for(let i=0;i<4;i++)plants.bush(i,0,-i,.8,own)}).children
  assert.equal(dressed.reduce((n,o)=>n+o.count,0),wild.reduce((n,o)=>n+o.count,0)+20)
  // The new cards lead each batch. Compare the rest value by value.
  const kept=(after,before)=>before.every((value,i)=>value===after[after.length-before.length+i])
  wild.forEach((o,id)=>{
    for(const key of ['instanceMatrix','instanceColor'])assert.ok(kept(dressed[id][key].array,o[key].array),id+' '+key)
  })
  // One bush from the shared stream deals a new hand to all that follow.
  const moved=sprays(plants=>plants.bush(0,0,0,.8)).children
  assert.ok(wild.some((o,id)=>!kept(moved[id].instanceMatrix.array,o.instanceMatrix.array)))
})

test('a shrub passed over takes its hand of sprays and plants none of them',()=>{
  // Three shrubs. The second is planted, passed over or was never there.
  // Each card is told by its sheet, its place and its tint.
  const deal=second=>{
    const scene=new T.Group(),plants=grove(scene)
    plants.bush(1,0,1,.8);second(plants);plants.bush(2,0,2,.8)
    plants.build()
    return scene.children.flatMap((o,id)=>Array.from({length:o.count},(_,i)=>
      [id,...o.instanceMatrix.array.slice(16*i,16*i+16),...o.instanceColor.array.slice(3*i,3*i+3)].join()))
  }
  const planted=deal(plants=>plants.bush(0,0,0,1)),passed=deal(plants=>plants.pass())
  assert.equal(planted.length,15)
  // Passed over, it leaves no card of its own, and the other two shrubs are
  // card for card what they are beside a planted one.
  assert.equal(passed.length,10)
  assert.deepEqual(passed,planted.filter(card=>passed.includes(card)))
  // Had it never been there, the shrub after it would hold its hand instead.
  const without=deal(()=>{})
  assert.equal(passed.filter(card=>without.includes(card)).length,5)
})
