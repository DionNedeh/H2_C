import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {cameraFeel,dreamAfter,limits,seek,twoShot} from '../src/camera-feel.js'
import {createDirector} from '../src/director.js'
import {createPlayer} from '../src/motion.js'
import {installVisits} from '../src/visits.js'
import {stepRoom} from '../src/sight.js'
import {inn} from '../src/places.js'

const offsets=['x','z','dip','lift','tip','roll','lens','pull','yaw','pitch']
const still=()=>({p:new Vector3(),yaw:0,ground:true,sprint:0,ride:null,quest:{},luna:{},airJumped:false})
// A run with a turn, two jumps, a glide and a hard landing, as plain maths.
function outing(time,s){
  const run=Math.min(1,Math.max(0,(time-.3)/.18)),v=7.4*run
  s.p.x=time<.3?0:v*(time-.39)*Math.sin(.5)+1.2*Math.sin(time)
  s.p.z=time<.3?0:v*(time-.39)*Math.cos(.5)
  s.yaw=.5+.9*Math.sin(time*1.3)
  s.sprint=time>1?.8:0
  const air=time>2&&time<3.4,u=time-2
  s.p.y=air?Math.max(0,9.7*u-6.93*u*u):0
  s.ground=!air;s.airJumped=air&&u>.35;s.luna={gliding:air&&u>.9&&u<1.2}
  return s
}
function record(hz,seconds=5){
  const feel=cameraFeel(),s=still(),path=[]
  for(let i=1;i<=seconds*hz;i++){
    const time=i/hz,out=feel.step(1/hz,outing(time,s),.4)
    if(i%(hz/6)===0)path.push(offsets.map(k=>out[k]))
  }
  return path
}

test('gives the lens the same weight at every frame rate',()=>{
  const fine=record(240)
  for(const [hz,near] of [[120,.02],[60,.045],[30,.1]]){
    const path=record(hz)
    assert.equal(path.length,fine.length)
    path.forEach((row,i)=>row.forEach((value,k)=>{
      const span=limits[offsets[k]]??limits.lead
      assert.ok(Math.abs(value-fine[i][k])<near*span,hz+' Hz: '+offsets[k]+' at '+((i+1)/6).toFixed(2)+' s is '+value+' instead of '+fine[i][k])
    }))
  }
})

test('leads a run, sinks with a landing and never leaves its bounds',()=>{
  const feel=cameraFeel(),s=still(),most={}
  for(let i=1;i<=600;i++){
    const out=feel.step(1/120,outing(i/120,s),.4)
    for(const k of offsets)most[k]=Math.max(most[k]??0,Math.abs(out[k]))
    assert.ok(Math.hypot(out.x,out.z)<=limits.lead+1e-9)
  }
  for(const k of ['x','dip','lift','tip','roll','lens','pull'])assert.ok(most[k]>.01,k+' never moved')
  // Nonsense must not throw the lens about either.
  let seed=7
  const noise=()=>(seed=seed*16807%2147483647)/2147483647-.5
  for(let i=0;i<4000;i++){
    s.p.x+=noise()*.9;s.p.y+=noise()*.9;s.p.z+=noise()*.9;s.yaw+=noise()*2
    s.ground=noise()>0;s.airJumped=noise()>0;s.sprint=noise()+.5
    s.ride=noise()>.3?{}:null;s.luna={gliding:noise()>.2}
    const out=feel.step(.004+.08*(noise()+.5),s,i*.01,{idle:noise()>.4?99:0})
    assert.ok(Math.hypot(out.x,out.z)<=limits.lead+1e-9)
    for(const k of offsets.slice(2))assert.ok(Math.abs(out[k])<=limits[k]+1e-9&&Number.isFinite(out[k]),k+' '+out[k])
  }
})

test('stays exactly at rest with a steady camera, even when left alone',()=>{
  const feel=cameraFeel(),s=still()
  for(let i=1;i<=600;i++){
    const out=feel.step(1/60,outing(i/120,s),.4,{calm:true,idle:i})
    for(const k of [...offsets,'dream'])assert.equal(Math.abs(out[k]),0,k)
  }
})

test('takes a door or a rescue as a cut and not as a sprint',()=>{
  const feel=cameraFeel(),s=still()
  for(let i=0;i<60;i++)feel.step(1/60,s,0)
  s.p.set(80,3,-40);s.yaw=2
  for(let i=0;i<60;i++)for(const k of offsets)assert.ok(Math.abs(feel.step(1/60,s,0)[k])<1e-9,k)
})

test('drifts slowly when left alone and comes back at the first touch',()=>{
  const feel=cameraFeel(),s=still()
  let last=0,fastest=0,widest=0
  for(let i=0;i<60*70;i++){
    const {yaw}=feel.step(1/60,s,0,{idle:dreamAfter+i/60})
    fastest=Math.max(fastest,Math.abs(yaw-last)*60);widest=Math.max(widest,Math.abs(yaw));last=yaw
  }
  assert.ok(widest>.3&&fastest<.06,widest+' rad at '+fastest+' rad/s')
  const shown=feel.out.yaw
  assert.equal(feel.release(),shown)
  const before={...feel.out}
  let out=feel.step(1/60,s,0,{idle:0})
  assert.equal(out.yaw,0)
  assert.ok(Math.abs(out.pull-before.pull)<.05,'the return starts softly')
  for(let i=0;i<150;i++)out=feel.step(1/60,s,0,{idle:0})
  for(const k of offsets)assert.ok(Math.abs(out[k])<.004,k+' still drifts: '+out[k])
  for(let i=0;i<600;i++)out=feel.step(1/60,s,0,{idle:i/60})
  for(const k of offsets)assert.ok(Math.abs(out[k])<1e-6,k)
})

test('changes the pace of a pull without a jump',()=>{
  const a=seek()
  let last=0,speed=0
  for(let i=0;i<240;i++){
    const x=a.step(i<120?1:0,1/120,i<120?1.2:6),v=(x-last)*120
    assert.ok(Math.abs(v-speed)<.35,'speed breaks at '+i)
    last=x;speed=v
  }
})

test('puts Nyx and the other one on the two thirds',()=>{
  const camera=new PerspectiveCamera(48,16/9,.1,100)
  for(const yaw of [0,.4,-.7,2,3.1])for(const apart of [1.7,2.4,3]){
    const nyx=new Vector3(4,1,2),other=new Vector3(4+apart*Math.sin(.9),1,2+apart*Math.cos(.9))
    const shot=twoShot(nyx,other,yaw),a=yaw+shot.turn
    const x=nyx.x+shot.x,z=nyx.z+shot.z
    camera.position.set(x-Math.sin(a)*shot.range,1.2,z-Math.cos(a)*shot.range)
    camera.lookAt(x,1.2,z);camera.updateMatrixWorld()
    const sides=[nyx,other].map(p=>p.clone().project(camera).x)
    assert.ok(sides[0]*sides[1]<0,'they stand on the same side')
    for(const s of sides)assert.ok(Math.abs(s)>.19&&Math.abs(s)<.42,'at '+s.toFixed(2)+' for '+yaw+', '+apart)
    assert.ok(Math.abs(sides[0]+sides[1])<.01,'one is further out than the other')
    // A talk is no reason to whirl around. A view from the side stays.
    assert.ok(Math.abs(shot.turn)<=.81,'turns '+shot.turn)
  }
  const boxed=twoShot(new Vector3(),new Vector3(0,0,2),0,{free:()=>1})
  assert.equal(boxed.turn,0)
})

test('leads only as far as the street is open',()=>{
  const wall=[{x:0,y:0,z:2.6,r:.6,h:5}]
  const from=new Vector3(0,1.2,0),ahead=new Vector3(0,0,1)
  assert.ok(stepRoom(from,ahead,.9,[],[])>.89)
  from.z=1.4
  const near=stepRoom(from,ahead,.9,wall,[])
  assert.ok(near>=0&&near<.4,String(near))
})

// The whole camera with the real controller in the real town.
function town({steady=false,hz=60}={}){
  let t=0
  const player=createPlayer(()=>{}),visits=installVisits(player,()=>{})
  const camera=new PerspectiveCamera(56,16/9,.075,418)
  const view={steady},input={move:new Vector3(),aim:new Vector3()}
  const shot=createDirector({camera,player,view,obstacles:[],clock:()=>t})
  shot.skip()
  const pose=Object.create(player)
  pose.p=new Vector3()
  return {player,visits,camera,shot,view,input,pose,step(frames=1){
    for(let i=0;i<frames;i++){
      for(let k=0;k<120/hz;k++){
        visits.step(1/120,{move:input.move,aim:input.aim,held:new Set(),pressed:new Set()})
        shot.orbit.advance(1/120,1);t+=1/120
      }
      shot.blend(1);pose.p.copy(player.p)
      shot.update(1/hz,pose)
    }
  }}
}
test('hands the direction on the screen to the player after a rest',()=>{
  const w=town()
  w.step(60*(dreamAfter+38))
  assert.ok(w.shot.drifting)
  const shown=w.shot.shown,position=w.camera.position.clone(),direction=w.camera.getWorldDirection(new Vector3())
  assert.ok(Math.abs(shown-w.shot.orbit.yaw)>.05,'the drift is visible')
  w.shot.touch()
  assert.ok(Math.abs(w.shot.orbit.yaw-shown)<1e-9)
  w.step()
  assert.ok(w.camera.position.distanceTo(position)<.05,'the picture stays where it was')
  assert.ok(w.camera.getWorldDirection(new Vector3()).angleTo(direction)<.01)
  w.step(150)
  assert.ok(!w.shot.drifting&&Math.abs(w.shot.shown-shown)<1e-9)
})

test('leans in for a discovery and lets go again',()=>{
  const w=town()
  w.step(120)
  const {fov}=w.camera,far=w.camera.position.distanceTo(w.player.p)
  w.shot.marvel()
  let last=fov,least=fov
  for(let i=0;i<240;i++){
    w.step();least=Math.min(least,w.camera.fov)
    assert.ok(Math.abs(w.camera.fov-last)<.2,'the lens jumps');last=w.camera.fov
  }
  assert.ok(least<fov-2)
  assert.ok(Math.abs(w.camera.fov-fov)<.01&&Math.abs(w.camera.position.distanceTo(w.player.p)-far)<.01)
})

test('waits without a drift when the camera is steady',()=>{
  const w=town({steady:true})
  w.step(60*3)
  const at=w.camera.position.clone()
  w.shot.marvel();w.shot.rush()
  w.step(60*(dreamAfter+6))
  assert.ok(w.camera.position.distanceTo(at)<1e-6)
})

test('moves from the counter to a portrait and back without a cut',()=>{
  for(const steady of [false,true]){
    const w=town({steady}),{player,visits,camera,shot,pose}=w
    visits.enter(inn)
    shot.cut(Math.PI,.19);shot.settle(4.66)
    w.step(90)
    const last=camera.position.clone()
    let most=0,flips=0,before=pose.portrait
    const watch=frames=>{
      for(let i=0;i<frames;i++){
        w.step()
        most=Math.max(most,camera.position.distanceTo(last));last.copy(camera.position)
        if(pose.portrait!==before){flips++;before=pose.portrait}
      }
    }
    watch(1);most=0
    player.visits.dialog={target:'host'};watch(1)
    // The steady camera cuts, as it always did. The other one travels.
    assert.equal(pose.portrait,steady)
    watch(90)
    assert.ok(pose.portrait);assert.equal(flips,1)
    player.visits.dialog=null;watch(90)
    assert.ok(!pose.portrait);assert.equal(flips,2)
    if(steady)assert.ok(most>1)
    else assert.ok(most<.34,most+' m in one frame')
  }
})

test('frames a talk and gives the view back with the direction it had',()=>{
  const w=town(),{player,camera,shot,pose}=w
  const friend=new Vector3(player.p.x+1.3,player.p.y,player.p.z+1.6)
  w.step(60)
  const steps=[],last=camera.position.clone(),watch=frames=>{
    for(let i=0;i<frames;i++){
      w.step();steps.push(camera.position.distanceTo(last));last.copy(camera.position)
    }
  }
  player.visits.speaking={p:friend}
  // The town clears the line of a passer-by on its own, so hold it here.
  Object.defineProperty(player.visits,'speaking',{get:()=>talk,set(){},configurable:true})
  let talk={p:friend}
  watch(300)
  const sides=[player.p,friend].map(p=>p.clone().setY(p.y+1).project(camera).x)
  assert.ok(sides[0]*sides[1]<0&&sides.every(x=>Math.abs(x)>.15&&Math.abs(x)<.62),sides.join())
  const shown=shot.shown
  talk=null;w.step()
  assert.ok(Math.abs(shot.orbit.yaw-shown)<.02,'the orbit keeps the angle of the talk')
  last.copy(camera.position)
  watch(200)
  assert.ok(Math.max(...steps)<.16,Math.max(...steps)+' m in one frame')
  assert.ok(Math.abs(shot.shown-shown)<.02)
  assert.ok(!pose.portrait)
})
