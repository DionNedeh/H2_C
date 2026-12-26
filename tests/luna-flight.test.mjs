import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createPlayer,v} from '../src/motion.js'
import {installVisits} from '../src/visits.js'
import {behaviours,headRoom,idles,lunaFlight,turnOver,windUp} from '../src/luna-flight.js'
import {bendMoon,bendShader} from '../src/luna-body.js'
import {mouthAt} from '../src/luna-face.js'
import {moonlight,ribbons} from '../src/moonlight.js'
import {lightWings} from '../src/luna-wings.js'
import {moon} from '../src/creatures.js'

const {damp,clamp}=T.MathUtils
function stubDocument(t){
  const paint=new Proxy({}, {get:(target,key)=>target[key]??(()=>paint)})
  const original=Object.getOwnPropertyDescriptor(globalThis,'document')
  t.after(()=>{
    if(original)Object.defineProperty(globalThis,'document',original)
    else delete globalThis.document
  })
  globalThis.document={createElement:()=>({getContext:()=>paint})}
}

// A stand-in for the game around her: Nyx, the follow camera behind him, and
// a script that moves them. No scenery unless a test asks for some.
function stage(options={}){
  const s=createPlayer();installVisits(s)
  s.room=null;s.p.set(300,0,300);s.yaw=0;s.ground=true
  const camera=new T.PerspectiveCamera(56,1.6,.075,400)
  const flight=lunaFlight({walls:[],...options})
  const w={s,l:s.luna,camera,flight,t:0,dt:0,view:Math.PI,goal:null,tail:null}
  w.frame=(dt,script)=>{
    w.dt=dt;script?.(w)
    camera.position.set(s.p.x+Math.sin(w.view)*5.2,s.p.y+2.5,s.p.z+Math.cos(w.view)*5.2)
    camera.lookAt(s.p.x,s.p.y+1.4,s.p.z);camera.updateMatrixWorld()
    flight.step(dt,s,camera,w.goal,w.tail)
  }
  w.run=(seconds,script,each,hz=60)=>{
    const frames=Math.round(seconds*hz)
    for(let i=0;i<=frames;i++){
      // A hair late, so an event on a shared tick falls on it at any rate.
      w.t=i/hz+1e-6
      w.frame(1/hz,script);each?.(w,i)
    }
  }
  return w
}
const go=(w,x,z,rate=14)=>{
  const {s,dt}=w
  s.vel.x=damp(s.vel.x,x,rate,dt);s.vel.z=damp(s.vel.z,z,rate,dt)
  s.p.x+=s.vel.x*dt;s.p.z+=s.vel.z*dt
}
const leap=(at,twice=0)=>w=>{
  // The same numbers as the game's own jump, solved exactly so the arc does
  // not depend on the frame rate either.
  const {s,t}=w,g=30,first=10.6,second=9.6
  let y=0,speed=0
  if(t>=at){
    const a=twice&&t>=twice?twice-at:t-at
    y=first*a-.5*g*a*a;speed=first-g*a
    if(twice&&t>=twice){const b=t-twice;y+=second*b-.5*g*b*b;speed=second-g*b}
  }
  const up=y>0||t>=at&&t<at+.1
  s.impact=!s.ground&&!up?clamp(-s.vel.y/16,0,1):s.impact*Math.exp(-10*w.dt)
  s.ground=!up;s.airJumped=up&&!!twice&&t>=twice
  s.p.y=Math.max(0,y);s.vel.y=up?speed:0
}
const scenes={
  sprint:[5,w=>{const on=w.t>1&&w.t<3;w.s.sprint=damp(w.s.sprint,on?1:0,on?6.4:10.5,w.dt);go(w,0,on?12.5:0,on?14:19)}],
  jump:[3.4,leap(1)],
  flip:[3.4,leap(1,4/3)],
  glide:[4,w=>{
    const {s,t,dt}=w
    if(t<1e-5){s.p.y=40;s.ground=false;w.l.memories.add(0)}
    w.l.gliding=t>.5&&t<3;s.yaw=.9*Math.sin(2*t);s.bank=.8*Math.cos(2*t)
    s.vel.set(7*Math.sin(s.yaw),-3.4,7*Math.cos(s.yaw));s.p.addScaledVector(s.vel,dt)
  }],
  ride:[4,w=>{
    const {s,t,dt}=w,on=t>.5&&t<3
    s.ride=on?{u:t/4}:null;s.ground=!on;s.yaw=.7*Math.sin(1.7*t)
    go(w,on?14*Math.sin(s.yaw):0,on?14*Math.cos(s.yaw):0,9)
    s.p.y=damp(s.p.y,on?7:0,3,dt)
  }],
  guide:[6,w=>{w.goal=w.t>1&&w.t<5?v(270,0,340):null;w.l.guide=w.goal?6-w.t:0}],
  talk:[6,w=>{
    const l=w.l,on=w.t>1&&w.t<5
    l.chat=on?{index:0,lines:[1]}:null;l.speaker='Luna';l.line=on?'Did you see that? I waved back!':'';l.age=w.t-1;l.voice=on?2:0
  }],
  cheer:[4,w=>{w.l.cheer=w.t>1?Math.max(0,3.2-w.t):0}],
  nap:[6,w=>{w.l.nap=w.t>1;w.l.idle=w.t+17}],
  bells:[5,w=>{const q=w.s.quest;q.stage=w.t>1&&w.t<4?'music':'walk';q.beat=Math.floor(w.t*2)%4-1;q.progress=Math.floor(w.t/2)}],
  train:[4,w=>{w.s.quest.trip=w.t>.5&&w.t<3?{phase:'cruise'}:null;go(w,0,w.s.quest.trip?18:0,3)}],
  aim:[3,w=>{w.s.aim=w.t>.5&&w.t<2}],
  turnabout:[5,w=>{
    // The hardest thing he can do to her: full speed, then straight back.
    const on=w.t>.5&&w.t<10/3,a=Math.floor(w.t*1.5)%2*Math.PI*.9
    w.s.yaw+=Math.atan2(Math.sin(a-w.s.yaw),Math.cos(a-w.s.yaw))*(1-Math.exp(-20*w.dt))
    w.s.sprint=damp(w.s.sprint,on?1:0,8,w.dt);go(w,on?12.5*Math.sin(a):0,on?12.5*Math.cos(a):0)
  }],
  idle:[34,()=>{}]
}
const offset=w=>v().subVectors(w.flight.at,w.s.p)

test('Luna stays on a short thread beside Nyx and never touches his head',()=>{
  for(const [name,[seconds,script]] of Object.entries(scenes)){
    const w=stage(),gap=v(),brow=v()
    w.run(seconds,script,()=>{
      gap.subVectors(w.flight.at,w.s.p)
      const out=Math.hypot(gap.x,gap.z)
      assert.ok(out<2.75&&gap.y>.2&&gap.y<3.4,`${name}: ${gap.toArray().map(n=>n.toFixed(2))} at ${w.t.toFixed(2)}`)
      brow.copy(w.s.p).y+=1.66
      assert.ok(w.flight.at.distanceTo(brow)>headRoom-1e-6,name+' hit his head at '+w.t.toFixed(2))
    })
    // Whatever happened, she comes back to his side.
    if(name!=='idle'&&name!=='nap')assert.ok(gap.length()<2.4,name+' ended '+gap.length())
  }
})

test('Luna arrives with Nyx after a warp, a room change and a portrait',()=>{
  const w=stage(),{s,flight}=w
  w.run(1,scenes.sprint[1])
  s.p.set(-40,3,12);w.frame(1/60)
  assert.equal(flight.reset,true)
  assert.ok(offset(w).length()<2.4&&flight.velocity.length()===0)
  w.frame(1/60);assert.equal(flight.reset,false)
  s.p.set(0,0,3);s.room='bakery';w.frame(1/60)
  assert.equal(flight.reset,true);assert.ok(offset(w).length()<2.4)
  // A step to a doorstep carries her along instead of flinging her.
  for(let i=0;i<30;i++)w.frame(1/60)
  const before=offset(w)
  s.p.x+=1.6;w.frame(1/60)
  assert.equal(flight.carried,true)
  assert.ok(offset(w).distanceTo(before)<.1)
  s.portrait=true;w.frame(1/60);s.portrait=false;w.frame(1/60)
  assert.equal(flight.reset,true)
})

// Nyx can hold any of these. Walk her through every ordered pair of them.
const states={
  home(){},
  sprint(w){w.s.sprint=1},
  guide(w){w.goal=v(270,0,340);w.l.guide=4},
  talk(w){w.l.chat={index:0,lines:[1]};w.l.speaker='Luna';w.l.line='Look!';w.l.voice=2;w.l.age=w.held},
  bells(w){w.s.quest.stage='music';w.s.quest.beat=Math.floor(3*w.held)%3},
  cheer(w){w.l.cheer=Math.max(0,2-w.held)},
  glide(w){w.l.gliding=true;w.s.ground=false},
  ride(w){w.s.ride={u:.3};w.s.ground=false},
  train(w){w.s.quest.trip={phase:'cruise'}},
  aim(w){w.s.aim=true},
  nap(w){w.l.nap=true;w.l.idle=20}
}
function hold(w,name){
  const {s,l}=w
  Object.assign(s,{sprint:0,ride:null,aim:false,ground:true});Object.assign(l,{chat:null,voice:0,line:'',cheer:0,gliding:false,nap:false,idle:0,guide:0})
  Object.assign(s.quest,{stage:'walk',trip:null,beat:-1});w.goal=null
  states[name](w)
}
test('No change of behaviour ever cuts: her path, turn, size and bend stay continuous',()=>{
  const names=Object.keys(states),order=[]
  // Every ordered pair, end to end.
  for(let k=1;k<names.length;k++)for(let i=0;i<names.length;i++)order.push(names[i],names[(i+k)%names.length])
  const w=stage(),{flight:f,s}=w,dt=1/60
  const place=v(),step=v(),last=v(),turn=new T.Quaternion(),seen=new Set()
  let stretch=1,scale=1,curl=0,ready=0,worst=0
  s.vel.set(0,0,9)
  for(let i=0;i<40;i++){hold(w,'home');s.p.z+=9*dt;w.frame(dt)}
  for(const name of order){
    for(let i=0;i<14;i++){
      w.held=i*dt;hold(w,name);s.p.z+=9*dt;w.frame(dt)
      seen.add(f.act)
      const at=offset(w)
      if(ready++){
        step.subVectors(at,place).divideScalar(dt)
        const push=ready>2?step.distanceTo(last)/dt:0
        worst=Math.max(worst,push)
        assert.ok(step.length()<20,`${name}: ${step.length().toFixed(1)} m/s`)
        assert.ok(push<300,`${name}: ${push.toFixed(0)} m/s²`)
        assert.ok(turn.angleTo(f.quaternion)<.62,`${name}: turned ${turn.angleTo(f.quaternion).toFixed(2)} in a frame`)
        for(const [what,change,most] of [['stretch',f.stretch-stretch,.16],['scale',f.scale-scale,.08],['curl',f.curl-curl,.75]])
          assert.ok(Math.abs(change)<most,`${name}: ${what} popped by ${change.toFixed(2)}`)
      }
      last.copy(step);place.copy(at);turn.copy(f.quaternion);stretch=f.stretch;scale=f.scale;curl=f.curl
    }
  }
  assert.ok(worst>20,'the course must really throw her about')
  for(const name of names)assert.ok(seen.has(name),name)
})

test('Every behaviour is reachable, and idle play works through the whole list',()=>{
  const seen=new Set()
  for(const [name,[seconds,script]] of Object.entries(scenes))stage().run(name==='idle'?90:seconds,script,w=>seen.add(w.flight.act))
  assert.deepEqual(behaviours.filter(b=>!seen.has(b)),[])
  assert.deepEqual([...seen].filter(b=>!behaviours.includes(b)),[])
  const w=stage(),played=[]
  w.run(90,null,()=>{const a=w.flight.act;if(a in idles&&a!==played.at(-1))played.push(a)},30)
  assert.deepEqual([...new Set(played)].sort(),Object.keys(idles).sort())
  // As soon as he moves she drops it and comes along.
  while(!(w.flight.act in idles))w.frame(1/60)
  w.run(.3,q=>go(q,0,5));assert.equal(w.flight.act,'home')
})

test('The same flight at 30, 60 and 144 frames a second',()=>{
  const allowed={idle:.45,jump:.45,flip:.5,turnabout:.5}
  for(const [name,[seconds,script]] of Object.entries(scenes)){
    const length=name==='idle'?16:seconds,paths=[30,60,144].map(hz=>{
      const w=stage(),path=[]
      // Compare at moments that all three clocks share.
      w.run(length,script,(q,i)=>{if(i%(hz/6)===0)path.push(offset(q))},hz)
      return path
    })
    for(const path of [paths[0],paths[2]]){
      assert.equal(path.length,paths[1].length)
      let sum=0
      path.forEach((p,i)=>{
        const d=p.distanceTo(paths[1][i]);sum+=d
        assert.ok(d<(allowed[name]||.3),`${name}: ${d.toFixed(2)} m apart at ${(i/6).toFixed(2)}`)
      })
      assert.ok(sum/path.length<(name==='turnabout'?.14:.09),`${name}: ${(sum/path.length).toFixed(3)} m apart on average`)
    }
  }
})

test('At rest she is alive but never jitters, and her face is there to be read',()=>{
  const w=stage(),last=v(),before=v(),face=v(),eye=v()
  let still=0,readable=0,frames=0,kinks=0
  w.run(34,null,()=>{
    const f=w.flight,at=f.at
    if(w.t>1){
      const now=v().subVectors(at,last),change=now.distanceTo(before)*3600
      if(now.length()*60<.004)still++
      if(change>130)kinks++
      face.set(0,0,1).applyQuaternion(f.quaternion);eye.subVectors(w.camera.position,at).normalize()
      frames++;if(face.dot(eye)>.5)readable++
      before.copy(now)
    }
    last.copy(at)
  })
  assert.ok(still<frames*.04,'dead frames: '+still)
  assert.equal(kinks,0)
  assert.ok(readable>frames*.85,'readable '+(readable/frames).toFixed(2))
})

test('Nyx rarely hides her from the player, even when he leans into a turn',()=>{
  for(const name of ['sprint','ride','glide','guide','talk','aim','nap']){
    const head=new T.Object3D(),w=stage({head}),[seconds,script]=scenes[name],moonAt=v(),skull=v()
    let hidden=0,frames=0
    w.run(seconds,q=>{
      script(q)
      // His head swings as far as .45 m to the inside of a bank.
      const lean=-.45*(q.s.bank||0)
      head.position.copy(q.s.p).add(v(lean*Math.cos(q.s.yaw),1.6,-lean*Math.sin(q.s.yaw)));head.updateMatrixWorld()
      // The follow camera swings round behind him.
      q.view=q.s.yaw+Math.PI
    },()=>{
      moonAt.copy(w.flight.at).applyMatrix4(w.camera.matrixWorldInverse);skull.copy(head.position).applyMatrix4(w.camera.matrixWorldInverse)
      const same=skull.z/moonAt.z,dx=moonAt.x*same-skull.x,dy=moonAt.y*same-skull.y
      frames++;if(moonAt.z<skull.z&&Math.hypot(dx,dy)<.6)hidden++
    })
    assert.ok(hidden<frames*.06,`${name}: hidden for ${hidden} of ${frames} frames`)
  }
})

test('A wall, a shop front and a post are never in her way',()=>{
  // A room, walked along at arm's length from the wall.
  const inside=stage();inside.s.room='bakery';inside.s.p.set(0,0,0)
  for(let i=0;i<520;i++){
    const a=i*.02,s=inside.s
    s.p.set(5.4*Math.max(-1,Math.min(1,1.6*Math.cos(a))),0,5.4*Math.max(-1,Math.min(1,1.6*Math.sin(a))));s.yaw=-a
    inside.view=a*1.7;inside.frame(1/60)
    const at=inside.flight.at
    assert.ok(Math.max(Math.abs(at.x),Math.abs(at.z))<5.95,'through the wall at '+at.toArray())
  }
  // Round the outside of a shop, closer than she would like.
  const facade={x:300,y:0,z:300,angle:.5,scale:1},shop={x:300,z:300,y:-1,h:12,r:2.1,facade}
  const street=stage({walls:[shop]})
  for(let i=0;i<900;i++){
    const a=i*.007,c=Math.cos(facade.angle),n=Math.sin(facade.angle)
    // A rounded square just outside its walls, in the shop's own frame.
    const grow=1/Math.max(Math.abs(Math.cos(a)),Math.abs(Math.sin(a)),.78),x=2.7*Math.cos(a)*grow,z=2.6*Math.sin(a)*grow
    street.s.p.set(300+x*c+z*n,0,300-x*n+z*c);street.s.yaw=facade.angle-a;street.view=a*1.7;street.frame(1/60)
    const at=street.flight.at,dx=at.x-300,dz=at.z-300,lx=dx*c-dz*n,lz=dx*n+dz*c
    if(at.y<5)assert.ok(Math.abs(lx)>1.964||lz<-1.679||lz>1.779,`in the shop at ${lx.toFixed(2)},${lz.toFixed(2)}, step ${i}`)
  }
  const post={x:300,z:304,y:-1,h:9,r:.2},trunk={x:304,z:300,y:-1,h:9,r:1.1}
  const w=stage({walls:[post,trunk]})
  for(let i=0;i<900;i++){
    const a=i*.012
    w.s.p.set(302+2.6*Math.cos(a)*1.2,0,302+3.1*Math.sin(a));w.s.yaw=-a;w.view=a*1.3
    if(Math.hypot(w.s.p.x-trunk.x,w.s.p.z-trunk.z)<trunk.r+.4)continue
    w.frame(1/60)
    for(const o of [post,trunk])
      assert.ok(Math.hypot(w.flight.at.x-o.x,w.flight.at.z-o.z)>o.r+.2,'inside a '+(o===post?'post':'trunk')+' at '+i)
  }
})

test('Stretch keeps her volume, and the wind-up and somersault close on themselves',t=>{
  stubDocument(t)
  const scene=new T.Scene(),update=moon(scene),w=stage()
  const body=scene.getObjectByName('Crescent face'),squash=scene.getObjectByName('Luna stretch')
  const m=new T.Matrix4()
  let least=9,most=0
  for(const name of ['sprint','flip','cheer','guide']){
    const [seconds,script]=scenes[name]
    w.run(seconds,script,()=>{
      update(w.t,w.dt,w.s,w.camera,w.goal);scene.updateMatrixWorld()
      const {x,y,z}=squash.scale
      assert.ok(Math.abs(x*y*z-1)<1e-9)
      const size=body.scale.x**3,volume=m.copy(body.matrixWorld).determinant()
      assert.ok(Math.abs(volume/size-1)<1e-6,'volume '+volume/size)
      least=Math.min(least,y);most=Math.max(most,y)
    })
  }
  assert.ok(least<.93&&most>1.14,`too stiff: ${least.toFixed(2)} to ${most.toFixed(2)}`)
  for(const turn of [turnOver,windUp]){
    assert.ok(Math.abs(turn(0))<1e-9&&Math.abs(turn(1)-1)<1e-9)
    assert.ok(Math.abs(turn(.001)-turn(0))<1e-3&&Math.abs(turn(1)-turn(.999))<1e-3)
  }
})

test('Her features stay seated on the bending crescent through every behaviour',t=>{
  stubDocument(t)
  const scene=new T.Scene(),update=moon(scene),w=stage()
  const body=scene.getObjectByName('Crescent face'),skin=body.children.find(o=>o.material?.isMeshStandardMaterial)
  // Only the front of the cheek matters. Casting at all of her takes seconds.
  const cheek=skin.geometry.clone(),{position}=cheek.attributes,ids=skin.geometry.index.array,front=[]
  for(let i=0;i<ids.length;i+=3){
    const near=[0,1,2].map(k=>ids[i+k])
    if(near.some(n=>position.getZ(n)>0&&position.getX(n)<-.05&&Math.abs(position.getY(n))<.13))front.push(...near)
  }
  cheek.setIndex(front)
  const face=new T.Mesh(cheek,skin.material),ray=new T.Raycaster(v(),v(0,0,-1))
  const names=['Luna left eye','Luna right eye','Luna left brow','Luna right brow','Luna smile','Luna lips']
  const parts=names.map(n=>body.getObjectByName(n)),here=v(),skinAt=v(),seen=new Set()
  function check(label){
    parts.forEach((part,i)=>{
      ray.ray.origin.copy(part.position).setZ(1)
      skinAt.copy(ray.intersectObject(face)[0].point)
      const gap=part.position.z-skinAt.z
      assert.ok(gap>=0&&gap<.0062,`${label}: ${names[i]} floats ${gap.toFixed(4)}`)
      // The same bend carries both, so they arrive together as well.
      const bent=bendMoon(here.copy(part.position)).distanceTo(bendMoon(skinAt))
      assert.ok(bent<gap*1.35+1e-6&&bent>gap*.65-1e-6,`${label}: ${names[i]} came away, ${bent.toFixed(4)}`)
      for(const n of [part.rotation.x,part.rotation.y,part.scale.x,part.scale.y])assert.ok(Number.isFinite(n))
    })
    // Nor may a bend ever turn a piece of her inside out.
    for(const [x,y] of [[.17,-.13],[.075,.2],[.02,-.1],[-.02,.1],[-.2,0],[-.1,-.2]])for(const z of [-.05,.05]){
      const e=1e-4,o=bendMoon(v(x,y,z)),a=bendMoon(v(x+e,y,z)).sub(o),b=bendMoon(v(x,y+e,z)).sub(o),c=bendMoon(v(x,y,z+e)).sub(o)
      const swell=a.cross(b).dot(c)/e**3
      assert.ok(swell>.15&&swell<2.6,`${label}: folded at ${x},${y}: ${swell.toFixed(2)}`)
    }
  }
  for(const [name,[seconds,script]] of Object.entries(scenes))w.run(name==='idle'?30:seconds,script,(q,i)=>{
    update(q.t,q.dt,q.s,q.camera,q.goal)
    if(i%6===0||!seen.has(q.flight.act))check(q.flight.act)
    seen.add(q.flight.act)
  },30)
  assert.ok(seen.size>12)
})

test('The bend is the same in the shader and on the processor, and still at rest',()=>{
  const p=v(.12,.2,.03)
  assert.ok(bendMoon(p.clone(),new T.Vector4(0,0,0,0)).distanceTo(p)<1e-9)
  // The numbers of the frame are written into the shader from one source.
  assert.match(bendShader,/uniform vec4 moonBend/)
  const low=bendMoon(v(.207,-.14,0),new T.Vector4(1.5,0,0,0)),high=bendMoon(v(.082,.239,0),new T.Vector4(1.5,0,0,0))
  const rest=v(.207,-.14,0).distanceTo(v(.082,.239,0))
  assert.ok(low.distanceTo(high)<rest-.01,'curling brings the horns together')
})

test('Speech gives her different mouths, not one that flaps',()=>{
  const line='Oh! We found a map, you see?',shapes=new Set()
  for(let i=0;i<line.length;i++)shapes.add(mouthAt(line,(i+.5)/14.5)?.join())
  assert.ok(shapes.size>=7)
  const o=mouthAt('o',0),e=mouthAt('e',0),m=mouthAt('m',0)
  assert.ok(o[2]>.8&&e[0]>o[0]&&m[1]===0)
  assert.equal(mouthAt('Hi',2),null)
  assert.ok(mouthAt('',2))
})

test('Stardust uploads exactly the drawn positions and sizes as the guide opens and closes',()=>{
  const scene=new T.Scene(),update=moonlight(scene,null,new T.Group()),body=new T.Group(),w=stage()
  const {geometry}=scene.getObjectByName('Luna stardust')
  w.s.room='bakery';w.l.guide=3
  for(const goal of [null,v(305,0,300),null]){
    update(0,1/60,w.s,goal,w.flight,body,w.camera)
    const {count}=geometry.drawRange
    assert.equal(count,goal?72:18)
    for(const attribute of Object.values(geometry.attributes))
      assert.deepEqual(attribute.updateRanges,[{start:0,count:count*attribute.itemSize}])
  }
})

test('The wing ribbons keep even faint light until it fades, then only the other strands draw',()=>{
  const update=ribbons(new T.Scene()),{geometry}=update.mesh
  const points=Array.from({length:5},()=>v()),eye=v(0,2,9)
  const power=[1,1,1,0,0],hue=[0,0,0,0,0]
  function tick(tip,reset=false){
    power[4]=tip
    for(const p of points)p.x+=.01
    update(0,1/60,points,power,hue,eye,reset)
    assert.ok(update.mesh.visible)
    const {count}=geometry.drawRange
    for(let i=count;i<geometry.index.count;i++)
      assert.equal(geometry.attributes.tint.getY(geometry.index.getX(i)),0)
    return count
  }
  const full=geometry.index.count
  assert.equal(tick(0,true),full*3/5)
  // All strands contribute to the first sort, even the dormant tips.
  assert.equal(geometry.attributes.position.getX(geometry.attributes.position.count-1),Math.fround(.01))
  geometry.computeBoundingSphere()
  assert.equal(tick(1e-9),full)
  assert.deepEqual(geometry.attributes.position.updateRanges,[])
  assert.equal(tick(0),full)
  for(let i=0;i<30;i++)tick(0)
  assert.equal(tick(0),full*3/5)
  for(const attribute of Object.values(geometry.attributes))
    assert.deepEqual(attribute.updateRanges,[{start:0,count:attribute.array.length*3/5}])
  power.fill(0)
  update(0,1/60,points,power,hue,eye,true)
  assert.equal(update.mesh.visible,false)
  points[4].set(2,1,0)
  update(0,1/60,points,power,hue,eye,false)
  assert.equal(tick(1),full)
  const {position}=geometry.attributes,previous=position.count*4/5+4
  assert.equal((position.getX(previous)+position.getX(previous+1))/2,2)
})

test('The ribbon lies along her real path at any refresh rate',()=>{
  const shape=hz=>{
    const scene=new T.Scene(),ribbon=ribbons(scene),points=Array.from({length:5},()=>v()),eye=v(0,2,9)
    for(let i=0;i<=hz/2;i++){
      const t=i/hz
      for(const p of points)p.set(2*Math.sin(3*t),1+Math.cos(3*t),0)
      ribbon(t,1/hz,points,[1,1,1,1,1],[0,0,0,0,0],eye,!i)
    }
    return ribbon.mesh
  }
  const [slow,fast]=[30,144].map(shape),a=v(),b=v()
  for(const mesh of [slow,fast]){
    assert.equal(mesh.visible,true)
    for(let i=0;i<62;i++){
      a.fromBufferAttribute(mesh.geometry.attributes.position,i)
      assert.ok(Math.abs(Math.hypot(a.x/2,a.y-1)-1)<.13)
    }
  }
  // The middle of the band, half way down, is in the same place.
  for(const row of [6,12,18]){
    const middle=mesh=>v().fromBufferAttribute(mesh.geometry.attributes.position,row*2).add(b.fromBufferAttribute(mesh.geometry.attributes.position,row*2+1)).multiplyScalar(.5)
    assert.ok(middle(slow).distanceTo(middle(fast))<.12)
  }
})

test('Someone who asks for less motion gets a calm companion',()=>{
  const w=stage({gentle:true}),seen=new Set()
  for(const name of ['flip','cheer','guide'])w.run(...scenes[name],()=>{
    seen.add(w.flight.act)
    assert.equal(w.flight.spinning,0)
    assert.ok(w.flight.dust<40)
  })
  w.run(40,null,()=>seen.add(w.flight.act),30)
  assert.ok(!seen.has('coin')&&!seen.has('chase')&&seen.has('shoulder'))
})

test('The Moonfall wings open one feather after another, past the mark and back, and flick shut',()=>{
  for(const hz of [30,60,144]){
    const s=createPlayer(),wings=lightWings(new T.Scene()),{spread,aurora}=wings.wings.material.uniforms
    s.room=null;s.vel.set(0,-3,7);s.ground=false
    const opened=[],peak=new Array(spread.value.length).fill(0)
    let last=[...spread.value]
    for(let i=1;i<=hz*1.6;i++){
      wings(i/hz,1/hz,s,true)
      spread.value.forEach((o,k)=>{
        if(o>.5)opened[k]??=i/hz
        peak[k]=Math.max(peak[k],o)
        assert.ok(Math.abs(o-last[k])<17/hz,'feather '+k+' jumped')
      })
      last=[...spread.value]
    }
    opened.reduce((a,b)=>{assert.ok(b>=a);return b})
    assert.ok(opened.at(-1)-opened[0]>.12,'the fan opened all at once')
    assert.ok(peak.every(n=>n>1.04&&n<1.35),'overshoot '+peak.map(n=>n.toFixed(2)))
    assert.ok(last.every(n=>Math.abs(n-1)<.03)&&wings.shine()>.95)
    // The light on the tips starts at the feathers, a wing's length away.
    for(const [i,tip] of wings.tips.entries()){
      const reach=tip.distanceTo(wings.wings.position)
      assert.ok(reach>1.1&&reach<1.95,'tip '+i+' at '+reach.toFixed(2))
    }
    assert.ok(wings.tips[0].x*wings.tips[1].x<0)
    assert.equal(aurora.value,0)
    for(let i=1;i<=hz*.6;i++)wings(2+i/hz,1/hz,s,false)
    assert.equal(wings.wings.visible,false);assert.equal(wings.shine(),0)
  }
})
