import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {OBB} from 'three/addons/math/OBB.js'
import {branches,switchDistance} from '../src/crossing.js'
import {cities,quaySurvey,terrace} from '../src/isles.js'
import {elevation,rail} from '../src/land.js'
import {seaLevel} from '../src/world.js'
import {courses} from '../src/structure.js'
import {deckRows,guideways,railwayStructure} from '../src/railway.js'

// Read the actual instance arguments in the batcher's YXZ frame. Use the
// inscribed box of round stock, so a near miss at a corner cannot pass.
function survey(){
  const scene=new T.Scene(),parts=[]
  function put(type,col,x,y,z,w,h,d,pitch=0,yaw=0,roll=0){
    const rotation=new T.Matrix4().makeRotationFromEuler(new T.Euler(pitch,yaw,roll,'YXZ'))
    const size=new T.Vector3(w,h,d)
    if(['copper','giltPost','limestone'].includes(type))size.multiply(new T.Vector3(Math.SQRT2,1,Math.SQRT2))
    const box=new OBB(new T.Vector3(x,y,z),size.multiplyScalar(.5),new T.Matrix3().setFromMatrix4(rotation))
    parts.push({type,w,h,d,box})
  }
  railwayStructure({scene,put,glow:put,solid(){}})
  return {scene,parts}
}

test('the full run of every Skytrain column reaches the girder, including both braces',()=>{
  const {parts}=survey()
  const shafts=parts.filter(p=>p.type==='limestone')
  const braces=parts.filter(p=>p.type==='gilt'&&p.d>1.9&&p.h<.2)
  assert.equal(shafts.length,guideways.reduce((n,line)=>n+line.piers.length,0))
  assert.equal(braces.length,2*shafts.length)
  const near=(part,p)=>Math.hypot(part.box.center.x-p.x,part.box.center.z-p.z)<1e-5
  for(const line of guideways){
    const rows=deckRows(line)
    for(const d of line.piers){
      const p=line.at(d),shaft=shafts.find(s=>near(s,p)).box
      const floor=Math.max(elevation(p.x,p.z),seaLevel(p.x,p.z))
      assert.ok(shaft.center.y-shaft.halfSize.y<floor)
      const centre=parts.filter(part=>near(part,p)).map(part=>part.box)
      const connected=new Set([shaft])
      for(const box of connected)for(const b of centre)if(box.intersectsOBB(b))connected.add(b)
      assert.ok([...connected].some(b=>b.containsPoint(p.clone().setY(p.y-.235))),'open capital at '+d)
      const arms=braces.filter(b=>b.box.intersectsOBB(shaft))
      assert.equal(arms.length,2)
      const seats=arms.map(arm=>{
        const seat=parts.find(b=>b.type==='gilt'&&b.w>.6&&b.w<1&&b.d<.6&&b.box.intersectsOBB(arm.box))
        assert.ok(seat,'brace has no mounting shoe')
        const row=rows.find(r=>near(seat,r))
        assert.ok(row&&seat.box.containsPoint(new T.Vector3(row.x,row.y-.267,row.z)),'shoe misses girder')
        return row
      })
      assert.notEqual(seats[0],seats[1])
    }
  }
})

function sealed(g){
  const {position,normal}=g.attributes
  assert.ok(position.array.every(Number.isFinite)&&normal.array.every(Number.isFinite))
  // Co-located vertices on sharp edges have different normals. Weld by
  // position and check that every triangle edge has an opposing edge.
  const key=Array.from({length:position.count},(_,i)=>[position.getX(i),position.getY(i),position.getZ(i)].join(','))
  const edges=new Map()
  for(let i=0;i<g.index.count;i+=3)for(let j=0;j<3;j++){
    const a=key[g.index.getX(i+j)],b=key[g.index.getX(i+(j+1)%3)]
    assert.notEqual(a,b)
    const id=a<b?a+'|'+b:b+'|'+a
    edges.set(id,(edges.get(id)??0)+(a<b?1:-1))
  }
  assert.ok([...edges.values()].every(n=>n===0),'open edge in '+g.uuid)
}
test('running lights, track, bridge ends and graded waterfront handrails close without cracks',()=>{
  const {scene}=survey()
  assert.equal(scene.children.length,guideways.length*2)
  for(const road of scene.children)sealed(road.geometry)
  for(const city of cities){
    const rim=quaySurvey(city)
    for(const p of rim)assert.equal(p.y,terrace(city,p.x,p.z))
    sealed(courses(rim,[[0xffffff,0,.083,.589,.664]],true))
  }
})

test('the train shares the boarding track, clears the flyover and stops short of the buffers',()=>{
  const loop=rail.getSpacedPoints(1250)
  for(const [i,line] of branches.entries()){
    for(const d of [-10.38,-6.92,-3.46,0,3.46,switchDistance]){
      assert.ok(line.at(d).distanceTo(guideways[0].at(d))<1e-6)
    }
    const p=line.at(line.length+3.46+1.89)
    const stop=guideways[i+1].at(guideways[i+1].length-.59)
    assert.ok(stop.distanceTo(p)>.35)
    assert.ok(guideways[i+1].length>line.length+3.46+1.89+.59)
    for(let d=switchDistance;d<line.length;d+=.2){
      const q=line.at(d)
      let closest=Infinity,dy
      for(const point of loop){
        const dist=(q.x-point.x)**2+(q.z-point.z)**2
        if(dist<closest){closest=dist;dy=q.y-point.y}
      }
      if(closest<1.7**2)assert.ok(d<12?Math.abs(dy)<.2:dy>4.8,'clearance at '+d)
    }
  }
})
