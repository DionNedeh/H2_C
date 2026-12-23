import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createPlayer,v} from '../src/motion.js'
import {installVisits} from '../src/visits.js'
import {headRoom,idles,lunaFlight,scenes} from '../src/luna-flight.js'
import {crescentSkin} from '../src/luna-body.js'
import {lunaFace} from '../src/luna-face.js'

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

// Nyx stands on open ground and the camera looks at him from behind.
function evening({hz=60,seconds=90,gentle=false,walls=[],at=v(300,0,300),view=Math.PI},script,each){
  const s=createPlayer(),flight=lunaFlight({walls,gentle}),camera=new T.PerspectiveCamera(56,1.6,.075,400);installVisits(s)
  s.room=null;s.ground=true;s.p.copy(at)
  camera.position.set(at.x+Math.sin(view)*5.2,2.5,at.z+Math.cos(view)*5.2);camera.lookAt(at.x,1.4,at.z);camera.updateMatrixWorld()
  for(let i=0;i<=seconds*hz;i++){
    const t=i/hz+1e-6
    script?.(s,t);flight.step(1/hz,s,camera,null);each?.(flight,t,s)
  }
}
const played=(options,script)=>{
  const list=[]
  evening(options,script,(f,t)=>{if(f.act!==list.at(-1)?.act)list.push({act:f.act,t})})
  return list
}

test('Her little scenes come up in a different order each evening, with long pauses, and none is cut short',()=>{
  const orders=new Set()
  for(const strolls of [0,1,2,3]){
    // He has stopped a few times before, and now stays.
    const list=played({seconds:130},(s,t)=>{s.vel.set(0,0,t<4*strolls&&t%4<1?3:0)}),calm=list.filter(x=>x.t>4*strolls+1)
    for(const name of scenes)assert.ok(calm.some(x=>x.act===name),name+' after '+strolls)
    for(let i=0;i<calm.length-2;i++)if(scenes.includes(calm[i].act)){
      assert.ok(Math.abs(calm[i+1].t-calm[i].t-idles[calm[i].act])<.1,calm[i].act+' was cut short')
      assert.equal(calm[i+1].act,'home');assert.ok(calm[i+2].t-calm[i+1].t>2.9,'no time to breathe after '+calm[i].act)
    }
    orders.add(calm.filter(x=>x.act!=='home').slice(0,5).map(x=>x.act).join())
  }
  assert.ok(orders.size>=3,[...orders].join(' / '))
})

test('She makes no scene while there is something to read or to do',()=>{
  const none=(why,script,options={})=>{
    const list=played({seconds:60,...options},script)
    assert.ok(!list.some(x=>scenes.includes(x.act)),`${why}: ${list.map(x=>x.act)}`)
    return list
  }
  none('a rail to ride',s=>{s.near={}})
  none('somebody has a line',s=>{s.visits.speaking={p:v(301,0,301)}})
  none('a letter is open',s=>{s.visits.dialog={}})
  none('a prompt of the story',s=>{s.quest.prompt=()=>'Talk'})
  none('she is about to yawn',s=>{s.luna.idle=12})
  // A remark of hers is due at nine seconds. Nothing long may start before.
  none('a remark is due',s=>{s.luna.idle=6;s.luna.quiet=0})
  assert.ok(played({seconds:60},s=>{s.luna.idle=6;s.luna.quiet=5}).some(x=>scenes.includes(x.act)),'nothing to say for a while')
  // If she does speak in the middle of one, she drops it and says it to him.
  let from=null
  evening({seconds:90},(s,t)=>{if(from)s.luna.voice=3},(f,t)=>{
    if(!from&&scenes.includes(f.act)&&f.since>1)from=t
    else if(from&&t>from+.05)assert.ok(!scenes.includes(f.act))
  })
  assert.ok(from)
  // With less motion she may still look at herself, without the pirouette.
  const mild=played({seconds:200,gentle:true}).map(x=>x.act)
  assert.ok(mild.includes('preen')&&!mild.includes('whiff')&&!mild.includes('waltz')&&!mild.includes('chase'),mild.join())
})

test('Her scenes are smooth, the same at any refresh rate, and keep out of walls, faces and his way',()=>{
  const paths={}
  for(const hz of [60,144]){
    const last=v(),speed=v(),was=v(),turn=new T.Quaternion()
    evening({hz,seconds:75},null,(f,t,s)=>{
      const mine=scenes.includes(f.act)
      speed.subVectors(f.at,last).multiplyScalar(hz)
      if(mine&&t>.5){
        assert.ok(speed.distanceTo(was)*hz<60,`${f.act} ${f.since.toFixed(2)} at ${hz}: ${(speed.distanceTo(was)*hz).toFixed(0)} m/s²`)
        assert.ok(turn.angleTo(f.quaternion)*hz<13,`${f.act} spins`)
        assert.ok(f.at.distanceTo(s.p.clone().setY(1.66))>headRoom+.3)
        const k=Math.round(t*12);if(Math.abs(t*12-k)<.002)((paths[f.act]??={})[k]??=[]).push(f.at.clone())
      }
      was.copy(speed);last.copy(f.at);turn.copy(f.quaternion)
    })
  }
  for(const name of scenes){
    const pairs=Object.values(paths[name]).filter(p=>p.length===2)
    assert.ok(pairs.length>40);for(const [a,b] of pairs)assert.ok(a.distanceTo(b)<.12,`${name}: ${a.distanceTo(b).toFixed(2)} m apart`)
  }
  // A tree and a wall stand just where the smell of cake would lead her.
  const shop={x:302.9,z:298.4,y:-1,h:12,r:2.1,facade:{x:302.9,y:0,z:298.4,angle:0,scale:.8}},trunk={x:298.3,z:300.6,y:-1,h:9,r:.6}
  for(let k=0;k<6;k++)evening({walls:[shop,trunk],view:k*Math.PI/3,seconds:75},null,(f,t)=>{
    if(!scenes.includes(f.act))return
    const p=f.at
    assert.ok(Math.hypot(p.x-trunk.x,p.z-trunk.z)>trunk.r+.2,f.act+' in the tree')
    assert.ok(p.x<302.9-1.95*.8||p.z>298.4+1.75*.8||p.z<298.4-1.65*.8,f.act+' in the shop')
  })
})

test('Her eyes really shut: asleep, blissful or winking, the lid is what the camera sees',()=>{
  const body=new T.Object3D(),{skin,gold}=crescentSkin(body),ink=new T.MeshBasicMaterial({side:T.DoubleSide})
  const express=lunaFace(body,skin,gold,ink),eyes=['left','right'].map(k=>body.getObjectByName(`Luna ${k} eye`)),ray=new T.Raycaster()
  const mood={joy:0,sleep:0,shy:0,think:0,awe:0,effort:0,sing:0,sly:0,drowsy:0}
  const seen=change=>{
    const flight={mood:{...mood,...change.mood},gaze:v(0,0,1),opening:0,glide:0,flight:0,wiggle:0,act:'home',bliss:change.bliss||0,wink:0}
    // Long enough for the lids to settle. The wink is caught half way.
    for(let i=0;i<60;i++){flight.wink=change.wink&&i>42?1:0;express(1/60,flight,{cheer:0,idle:0},{speaking:false,age:0,text:''})}
    body.updateMatrixWorld(true)
    return eyes.map(eye=>{
      const at=eye.getWorldPosition(v());let lid=0
      // Several points on each iris.
      for(const [x,y] of [[0,0],[-.012,0],[.012,0],[0,.014],[0,-.014]]){
        ray.set(v(at.x+x,at.y+y,2),v(0,0,-1));if(ray.intersectObject(body,true)[0].object.material===gold)lid++
      }
      return lid
    })
  }
  assert.deepEqual(seen({}),[0,0],'open')
  assert.deepEqual(seen({mood:{sleep:1}}),[5,5],'asleep')
  assert.deepEqual(seen({}),[0,0],'awake again')
  const [a,b]=seen({bliss:1});assert.ok(a>=4&&b>=4,'blissful: '+[a,b])
  seen({})
  const [other,winked]=seen({wink:true});assert.equal(other,0);assert.ok(winked>=4,'the wink: '+winked)
})
