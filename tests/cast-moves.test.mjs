import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'

const paint=new Proxy({},{get:(o,k)=>o[k]??(()=>paint),set:(o,k,x)=>(o[k]=x,true)})
globalThis.document??={createElement:()=>({getContext:()=>paint})}
const {resident,orderParcel,walks}=await import('../src/citizens.js')
const {footwork,stroll}=await import('../src/resident-motion.js')
const {ramblers}=await import('../src/places.js')
const {corners}=await import('../src/vignettes.js')

const evening=(x,z,more={})=>({p:new T.Vector3(x,0,z),quest:{stage:'x',inn:new T.Vector3(90,0,0)},room:{},portrait:false,...more})
const between=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a))

test('a resident who turns right round never whips a paw the long way back',()=>{
  // Half a turn, eased as the residents do it, begun at every moment of a step.
  for(const pace of [0,.8,1.4])for(const turn of [-3.1,-2.6,2.6,3,3.1])for(let start=40;start<64;start++){
    const step=footwork(),last=[0,0]
    let yaw=0,x=0,z=0,worst=0
    for(let i=0;i<130;i++){
      yaw+=between(yaw,i>=start&&i<start+24?turn:0)*(1-Math.exp(-9/60))
      x+=pace/60*Math.sin(yaw);z+=pace/60*Math.cos(yaw)
      step(1/60,x,z,yaw,.85)
      step.gait.feet.forEach((f,k)=>{if(i)worst=Math.max(worst,Math.abs(between(last[k],f.wy)));last[k]=f.wy})
    }
    assert.ok(worst<.7,`a paw turned ${worst.toFixed(2)} in one frame`)
  }
})

test('an order grows between the paws of a guest instead of appearing there',()=>{
  const animate=resident(new T.Group(),'otter',0,0,0,1,{who:'Fig',variant:1}),gift=orderParcel(animate.root,0),p=evening(0,2)
  gift.visible=false
  const arm=animate.root.getObjectByName('arm1')
  for(let i=0;i<120;i++)animate(i/60,p,0,false)
  let size=0,most=0,x=arm.rotation.x,speed=0,jerk=0
  gift.visible=true
  for(let i=120;i<200;i++){
    animate(i/60,p,0,false,0,gift)
    most=Math.max(most,gift.scale.x-size);size=gift.scale.x
    const v=arm.rotation.x-x;x=arm.rotation.x
    if(i>120)jerk=Math.max(jerk,Math.abs(v-speed));speed=v
  }
  assert.ok(most<.12,`grew by ${most.toFixed(2)} in one frame`)
  assert.ok(jerk<.1,`an arm was thrown by ${jerk.toFixed(3)}`)
  assert.ok(size>.97,'and is whole in the end')
})

test('the wings of a keeper open for a portrait without a jump',()=>{
  const animate=resident(new T.Group(),'moth',0,0,0,1.18,{trade:'apothecary',who:'Mira'}),p=evening(0,2)
  const wing=animate.root.getObjectByName('wing1');let last=null,speed=0,worst=0
  for(let i=0;i<360;i++){
    p.portrait=i>120&&i<240
    animate(i/60,p,0,p.portrait)
    const v=last===null?0:wing.rotation.y-last;last=wing.rotation.y
    if(i>5)worst=Math.max(worst,Math.abs(v-speed));speed=v
  }
  assert.ok(worst<.1,`a wing was thrown by ${worst.toFixed(3)}`)
})

test('a stroller stops for Nyx, waits, turns back and never leaves its loop',()=>{
  for(const hz of [30,120])for(const [nx,nz] of [[3.6,0],[0,.64],[-2,-.5],[0,0]]){
    const loop={x:0,z:0,a:3.6,b:.64,seed:.37},walk=stroll(loop),s={p:{x:nx,y:0,z:nz},vel:{x:0,z:0}}
    let least=9,far=0,last=null,speed=0,jerk=0
    // It may start out anywhere, even right beside him.
    for(let i=0;i<hz*80;i++){
      const p=walk(1/hz,false,s,0),gap=Math.hypot(p.x-nx,p.z-nz)
      assert.ok(Math.abs((p.x/3.6)**2+(p.z/.64)**2-1)<1e-9)
      if(i>hz*2){
        least=Math.min(least,gap);far=Math.max(far,gap)
        const now=Math.hypot(p.x-last[0],p.z-last[1])*hz
        jerk=Math.max(jerk,Math.abs(now-speed)*hz)
      }
      if(last)speed=Math.hypot(p.x-last[0],p.z-last[1])*hz
      last=[p.x,p.z]
    }
    assert.ok(least>.62,`as close as ${least} at ${hz} Hz`);assert.ok(far>2.6,'and still goes for its walk')
    assert.ok(jerk<14,'stops hard: '+jerk)
  }
})

test('the people of the two cities start and stop like everybody else, on the same loops as before',()=>{
  for(const {center:p,dx,dz,sketch} of ramblers){
    const walk=stroll({x:p.x,z:p.z,along:[dx,dz],across:[.47,-.53],start:sketch,seed:sketch+.71})
    const place=walk.place
    assert.ok(Math.abs(place.x-(p.x+dx*Math.sin(sketch)+.47*Math.cos(sketch)))<1e-9)
    assert.ok(Math.abs(place.z-(p.z+dz*Math.sin(sketch)-.53*Math.cos(sketch)))<1e-9)
    let last=null,vx=0,vz=0,hard=0
    for(let i=0;i<60*20;i++){
      const q=walk(1/60,i>300&&i<700)
      if(last){
        const ux=(q.x-last[0])*60,uz=(q.z-last[1])*60
        if(i>5)hard=Math.max(hard,Math.hypot(ux-vx,uz-vz)*60)
        vx=ux;vz=uz
      }
      last=[q.x,q.z]
    }
    // Stopping within one frame would be some sixty times that.
    assert.ok(hard<13,'jolted at '+hard)
  }
})

test('no pinwheel stands in the way of an evening walk',()=>{
  for(const [x,z] of corners.spinners)for(const [cx,cz,a,b,kind] of walks){
    // The nearest point of the loop, by walking round it.
    let near=9
    for(let i=0;i<256;i++){const t=i/256*2*Math.PI;near=Math.min(near,Math.hypot(cx+a*Math.cos(t)-x,cz+b*Math.sin(t)-z))}
    assert.ok(near>.7,`${kind} at ${cx}, ${cz} brushes a pinwheel at ${near.toFixed(2)}`)
  }
})
