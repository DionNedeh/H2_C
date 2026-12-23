import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createPlayer,v} from '../src/motion.js'
import {installVisits} from '../src/visits.js'
import {lunaFlight} from '../src/luna-flight.js'

const {damp}=T.MathUtils

test('Luna leaves a talk beside a shop and a tree without a jolt, and without touching anybody or anything',()=>{
  // Somebody stands near a shop with a tree beside it. Nyx talks to them from
  // every side, then walks or runs off, sliding along whatever is in his way.
  const facade={x:300,y:0,z:300,angle:.5,scale:1},shop={x:300,z:300,y:-1,h:12,r:2.1,facade}
  const c=Math.cos(facade.angle),n=Math.sin(facade.angle),at=(x,z)=>v(300+x*c+z*n,0,300-x*n+z*c)
  const root=at(3.9,3.1),trunk={x:root.x,z:root.z,y:-1,h:9,r:.8},dt=1/60
  const camera=new T.PerspectiveCamera(56,1.6,.075,400),step=v(),next=v(),now=v(),before=v(),last=v(),face=v()
  const jolts=[]
  let brushed=0
  for(const host of [at(1.2,3.4),at(2.9,1.2),at(-2.9,.4),at(-2.6,2.6),at(2.6,-2.6),at(-1,-3)])
    for(let k=0;k<12;k++)for(const turn of [-1.1,2,3])for(const speed of [7.8,12.5]){
      const a=k*Math.PI/6,way=a+turn,s=createPlayer(),flight=lunaFlight({walls:[shop,trunk]});installVisits(s)
      const local=p=>{const x=p.x-300,z=p.z-300;return [x*c-z*n,x*n+z*c]}
      const blocked=p=>{
        const [x,z]=local(p)
        return Math.abs(x)<2.3&&z>-2&&z<2.1||Math.hypot(p.x-trunk.x,p.z-trunk.z)<trunk.r+.32||Math.hypot(p.x-host.x,p.z-host.z)<.9
      }
      const frame=()=>{
        camera.position.set(s.p.x+Math.sin(a+.7)*4.6,2.2,s.p.z+Math.cos(a+.7)*4.6)
        camera.lookAt(s.p.x,1.4,s.p.z);camera.updateMatrixWorld();flight.step(dt,s,camera,null)
      }
      s.room=null;s.ground=true;s.yaw=a+Math.PI;s.p.set(host.x+1.5*Math.sin(a),0,host.z+1.5*Math.cos(a))
      if(blocked(s.p))continue
      s.visits.locals=[{p:host}];s.partner=host;for(let i=0;i<120;i++)frame()
      s.partner=null
      let worst=0
      for(let i=0;i<84;i++){
        s.vel.x=damp(s.vel.x,speed*Math.sin(way),14,dt);s.vel.z=damp(s.vel.z,speed*Math.cos(way),14,dt)
        s.yaw=Math.atan2(s.vel.x,s.vel.z);step.copy(s.vel).setY(0).multiplyScalar(dt)
        if(!blocked(next.copy(s.p).add(step)))s.p.copy(next)
        else if(!blocked(next.copy(s.p).setX(s.p.x+step.x))){s.p.copy(next);s.vel.z=0}
        else if(!blocked(next.copy(s.p).setZ(s.p.z+step.z))){s.p.copy(next);s.vel.x=0}
        else s.vel.set(0,0,0)
        frame()
        const p=flight.at,[x,z]=local(p)
        now.subVectors(p,last).multiplyScalar(60);if(i>1)worst=Math.max(worst,now.distanceTo(before)*60)
        before.copy(now);last.copy(p)
        // Hurrying round a corner a wing may brush the plaster, no more.
        const deep=p.y>5?0:Math.min(1.95-Math.abs(x),z+1.65,1.75-z)
        if(deep>0)brushed++
        assert.ok(deep<.3,`in the shop at ${x.toFixed(2)},${z.toFixed(2)}`)
        assert.ok(Math.hypot(p.x-trunk.x,p.z-trunk.z)>trunk.r+.04,'in the tree')
        assert.ok(p.y>2||Math.hypot(p.x-host.x,p.z-host.z)>.52,'in the face of whoever he talked to')
        assert.ok(p.distanceTo(face.copy(s.p).setY(1.66))>.55,'in his face')
      }
      jolts.push(worst)
    }
  jolts.sort((x,y)=>y-x)
  assert.ok(jolts.length>250);assert.ok(brushed<6,brushed+' frames against the plaster')
  assert.ok(jolts[0]<620,`a jolt of ${jolts[0].toFixed(0)} m/s²`)
  assert.ok(jolts.filter(x=>x>300).length<jolts.length*.03,'too many: '+jolts.slice(0,9).map(x=>x.toFixed(0)))
})
