import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createPlayer} from '../src/motion.js'
import {installVisits} from '../src/visits.js'
import {createDirector} from '../src/director.js'
import {cameraBoom,cameraRange,sidestep,slender,stepAside} from '../src/sight.js'

// Whatever stands within reach of the lens at places where it used to press
// against Nyx, as the assembled game has it.
const post=(x,z,y,h,r=.0873)=>({x,z,y,h,r}),roof=(x,z,y)=>({x,z,y,r:1.34,h:.43,koiOnly:true,shade:1.35})
const places={
  // Beside the Pearlveil arch, between the great shell and its columns.
  nacre:[8,-144,2.2,[{x:5,z:-142,y:4.56,r:2.75,h:5.77},{x:10.43,z:-142.76,y:4.83,r:.62,h:7.33},{x:8.37,z:-146.32,y:4.8,r:.62,h:7.33},{x:9.65,z:-139.1,y:4.58,r:.62,h:7.33}]],
  // A tree of the market, right behind him.
  market:[24,-10,1.9,[{x:22,z:-9,y:.98,r:.48,h:3}]],
  // On top of the belfry stairs, with the flower stall at his back.
  belfry:[17,-61.2,-2.6,[post(18.75,-59,5.84,2.48),post(21.25,-59,5.84,2.48),roof(20,-59,8.15),...[19.33,20,20.67].map(x=>post(x,-59,5.84,1,.698))]],
  // The pole of a lantern above Lacewater.
  lace:[-9,-135,-2.3,[post(-7.35,-134.67,4.44,1.83,.15),post(-6,-134,4.52,1.1,.44)]],
  // A stall of the shop row. Its awning hung in front of the lens.
  row:[-21,-56,-.6,[post(-20.25,-57.5,2.84,2.48),post(-17.75,-57.5,2.84,2.48),roof(-19,-57.5,5.15),...[-19.67,-19,-18.33].map(x=>post(x,-57.5,2.84,1,.698))]],
  // The corner of a shop near the lighthouse.
  light:[-4,-40,-2.2,[{x:-2.5,z:-38,y:1.47,r:2,h:8.86,facade:{x:-2.5,y:1.89,z:-38,angle:.29,scale:.97,stretch:1.15}}]]
}
const eye=new T.Vector3()
function stand([x,z,yaw,solid],{hz=60,steady=false,quiet=false}={}){
  const player=createPlayer(),camera=new T.PerspectiveCamera(56,16/9,.075,418)
  let t=0
  installVisits(player,()=>{});player.restore(x,z,yaw)
  const shot=createDirector({camera,player,view:{steady},obstacles:solid,clock:()=>t,reduced:()=>quiet})
  shot.cut(yaw,.245);shot.settle(5.37);shot.skip()
  const w={player,camera,shot,
    frame(){t+=1/hz;shot.blend(1);shot.update(1/hz,player)},
    wait(seconds){for(const end=t+seconds;t<end-1e-6;)w.frame()},
    far:()=>Math.hypot(camera.position.x-player.p.x,camera.position.z-player.p.z),
    down:()=>-Math.asin(camera.getWorldDirection(eye).y)*180/Math.PI,
    // The way that the picture looks along the ground, against the start.
    way(){camera.getWorldDirection(eye);const a=Math.atan2(eye.x,eye.z)-yaw;return Math.atan2(Math.sin(a),Math.cos(a))},
    on:h=>player.p.clone().setY(player.p.y+h).project(camera)}
  return w
}

test('wherever he stops, the lens soon stands well behind Nyx and all of him is in the picture',()=>{
  for(const [name,place] of Object.entries(places)){
    const w=stand(place)
    w.wait(6)
    assert.ok(w.far()>3.4,name+': the lens is '+w.far().toFixed(2)+' m away')
    assert.ok(w.down()<16,name+': it looks down by '+w.down().toFixed()+' degrees')
    const paws=w.on(0),ears=w.on(1.85)
    for(const p of [paws,ears])assert.ok(Math.abs(p.x)<.6&&Math.abs(p.y)<.9,name+' '+[p.x,p.y].map(n=>n.toFixed(2)))
    assert.ok(ears.y-paws.y<1.1,name+': he fills the picture')
    assert.ok(Math.abs(w.way())<stepAside.turn+.06,name+': turned by '+w.way().toFixed(2))
  }
})

test('while the lens leans round a tree the picture keeps the direction it was given',()=>{
  const w=stand(places.market)
  let aside=0
  for(let i=0;i<360;i++){
    w.frame()
    assert.ok(Math.abs(w.way())<.004,'turned by '+w.way())
    const {x,z}=w.camera.position,yaw=places.market[2]
    aside=Math.abs((x-w.player.p.x)*Math.cos(yaw)-(z-w.player.p.z)*Math.sin(yaw))
  }
  assert.ok(aside>1&&aside<2.4,'The lens stands '+aside.toFixed(2)+' m aside')
  assert.ok(Math.abs(w.on(1).x)<.45,'Nyx is not far off the middle')
})

test('a hand on the camera always wins over a view that has turned along a wall',()=>{
  for(const turn of [-.3,.3]){
    const w=stand(places.nacre)
    w.wait(6)
    const shown=w.way()
    assert.ok(Math.abs(shown)>.3,'Left alone the view turns to the street')
    // The next key walks where the picture looks, and nothing jumps.
    const at=w.camera.position.clone()
    w.shot.touch();w.frame()
    assert.ok(Math.abs(w.shot.yaw-w.shot.shown)<1e-9)
    assert.ok(Math.abs(w.way()-shown)<.01&&at.distanceTo(w.camera.position)<.05)
    // A turn moves the picture by exactly that much, and there it stays.
    w.shot.turn(turn,0)
    let last=w.way()
    for(let i=0;i<30;i++){
      w.shot.orbit.advance(1/120,1);w.shot.orbit.advance(1/120,1);w.frame()
      const now=w.way(),by=Math.atan2(Math.sin(now-last),Math.cos(now-last))
      assert.ok(by*turn>-1e-6,'The picture turned against the hand')
      last=now
    }
    const end=Math.atan2(Math.sin(last-shown-turn),Math.cos(last-shown-turn))
    assert.ok(Math.abs(end)<.02,'off by '+end)
    w.wait(8)
    assert.ok(Math.abs(w.way()-last)<.02,'The view turned back by itself')
  }
})

test('a steady camera and a still picture never turn by themselves, however close the wall',()=>{
  for(const how of [{steady:true},{quiet:true}])for(const name of ['nacre','light','market']){
    const w=stand(places[name],how)
    for(let i=0;i<300;i++){w.frame();assert.ok(Math.abs(w.way())<.004,name)}
  }
})

test('the lens finds its place without a jolt, at the same pace at every frame rate',()=>{
  for(const name of ['nacre','market','row','light']){
    const ends=[60,120,144].map(hz=>{
      const w=stand(places[name],{hz}),last=new T.Vector3(),step=new T.Vector3(),was=new T.Vector3(),half=[]
      w.frame();last.copy(w.camera.position);was.set(0,0,0)
      for(let i=1;i<hz*6;i++){
        w.frame()
        step.subVectors(w.camera.position,last).multiplyScalar(hz)
        assert.ok(step.length()<12.5,name+' moves at '+step.length().toFixed(1)+' m/s')
        // No frame changes the pace by more than a slow walk.
        assert.ok(step.distanceTo(was)<2.6,name+' jolts by '+step.distanceTo(was).toFixed(1)+' m/s')
        was.copy(step);last.copy(w.camera.position)
        if(i%(hz/2)===0)half.push(last.clone())
      }
      return half
    })
    for(const path of ends.slice(1))for(const [i,p] of path.entries())
      assert.ok(p.distanceTo(ends[0][i])<.25,name+' differs by '+p.distanceTo(ends[0][i]).toFixed(2)+' after '+(i+1)/2+' s')
  }
})

test('lamp posts never push the lens, but a trunk and a wall still do',()=>{
  const dir=new T.Vector3(0,Math.sin(.245),-Math.cos(.245)),at=new T.Vector3()
  for(const r of [.0873,.15,.17]){
    const row=Array.from({length:9},(_,i)=>({x:(i-4)*2.2,y:0,z:-2.4,r,h:4}))
    assert.ok(row.every(slender))
    const boom=cameraBoom({obstacles:row,slim:true})
    for(let i=0,zoom=5.37;i<240;i++){
      const next=boom.step(1/60,at.set(-8+i*.066,1.22,0),0,.245,5.37,zoom)
      assert.ok(Math.abs(next-zoom)<1e-9,'A post pushed the lens');zoom=next
    }
  }
  const trunk={x:0,y:0,z:-2.4,r:.42,h:4}
  assert.ok(!slender(trunk)&&!slender({...trunk,r:.1,facade:{}}))
  const boom=cameraBoom({obstacles:[trunk],slim:true})
  let zoom=5.37
  for(let i=0;i<90;i++){
    zoom=boom.step(1/60,at.set(0,1.22,0),0,.245,5.37,zoom)
    assert.ok(zoom<=cameraRange(at,dir,5.37,[trunk],[])+1e-8)
  }
})

test('the end of a wall does not fling the lens back, however long it had held it',()=>{
  const wall=[{x:0,y:0,z:-3.4,r:1.4,h:6}],at=new T.Vector3(0,1.22,0),ends=[]
  for(const hz of [60,120,144]){
    const boom=cameraBoom({obstacles:wall,slim:true})
    let zoom=2,pace=0
    for(let i=0;i<hz*2;i++)zoom=boom.step(1/hz,at,0,.245,5.37,zoom)
    assert.ok(zoom<2)
    wall.length=0
    for(let i=0;i<hz;i++){
      const next=boom.step(1/hz,at,0,.245,5.37,zoom),now=(next-zoom)*hz
      assert.ok(Math.abs(now-pace)*hz<90,'thrust of '+(Math.abs(now-pace)*hz).toFixed()+' m/s2 at '+hz+' Hz')
      pace=now;zoom=next
      if(i===hz/3-1)ends.push(zoom)
    }
    assert.ok(zoom>5.2);wall.push({x:0,y:0,z:-3.4,r:1.4,h:6})
    // The wheel does not wait for anything.
    boom.reset();for(let i=0;i<9;i++)boom.step(1/hz,at.setX(40),0,.245,4,4)
    assert.ok(boom.step(1/hz,at,0,.245,5,4)>4+5/hz);at.setX(0)
  }
  assert.ok(Math.max(...ends)-Math.min(...ends)<.05,ends.join())
})

test('a trunk that Nyx brushes past does not shut the view until it stands in it',()=>{
  // The bark is a hand and a half beside the line, so the lens far behind sees him well.
  const trunk={x:.5,y:0,z:-.55,r:.42,h:5},dir=new T.Vector3(0,Math.sin(.245),-Math.cos(.245)),at=new T.Vector3(-.1,1.22,0)
  assert.equal(cameraRange(at,dir,5.4,[trunk],[]),5.4)
  // Nor can the lens look through it once his head is close to the bark.
  assert.ok(cameraRange(at.set(.45,1.22,-.02),dir,5.4,[trunk],[])<.5)
})

test('the awning of a stall never hangs before the lens, and he may leap through it without a jump',()=>{
  const [,,,solid]=places.row,roof=solid.find(o=>o.koiOnly),dir=new T.Vector3(0,Math.sin(.245),Math.cos(.245))
  const at=new T.Vector3(roof.x,roof.y-1.1,roof.z-2.6)
  assert.equal(cameraRange(at,dir,5.4,[roof],[]),5.4,'Nyx himself walks under it')
  assert.ok(cameraRange(at,dir,5.4,[roof],[],true)<1.4)
  const boom=cameraBoom({obstacles:[roof],slim:true})
  let zoom=5.4
  // Down past the edge of the cloth from a leap, with the lens behind it.
  for(let i=0;i<90;i++){
    at.y=roof.y+1.2-Math.min(2.3,i*.06)
    const next=boom.step(1/60,at,Math.PI,.245,5.4,zoom)
    assert.ok(zoom-next<.8,'jumped by '+(zoom-next).toFixed(2));zoom=next
  }
  assert.ok(zoom<1.6)
})

test('from below the awning of a shop the lens looks in from the street, even at the top of a leap',()=>{
  const facade={x:0,y:0,z:0,angle:0,scale:1,stretch:1},shop={x:0,y:-.4,z:0,r:2,h:8,facade}
  const street=new T.Vector3(0,Math.sin(.245),Math.cos(.245)),at=new T.Vector3()
  for(let y=.9;y<3;y+=.05){
    assert.equal(cameraRange(at.set(.4,y,2.2),street,5.4,[shop],[]),5.4,'at '+y.toFixed(2)+' m')
    // The other way there is only wall.
    assert.ok(cameraRange(at,new T.Vector3(0,street.y,-street.z),5.4,[shop],[])<.7)
  }
})

test('the way round is short, never into another wall, and none at all in the open',()=>{
  const at=new T.Vector3(0,1.22,0),trunk={x:.3,y:0,z:-2,r:.42,h:4}
  assert.equal(sidestep({obstacles:[],walkers:[]})(at,0,.245,5.4,.5),0)
  const past=sidestep({obstacles:[trunk],walkers:[]})(at,0,.245,5.4,.5)
  // The view looks along +z, so a trunk at +x is passed on the side of -x.
  assert.ok(past>.1&&past<.5)
  const ray=a=>new T.Vector3(-Math.sin(a)*Math.cos(.245),Math.sin(.245),-Math.cos(a)*Math.cos(.245))
  assert.equal(cameraRange(at,ray(past),5.4,[trunk],[]),5.4)
  const beside={x:-1.4,y:0,z:-1.8,r:.7,h:4},other=sidestep({obstacles:[trunk,beside],walkers:[]})(at,0,.245,5.4,.5)
  assert.ok(other<=0,'It went into the wall')
})

test('a clear centre needs only five rays, but both edges can send the lens round a post',()=>{
  const at=new T.Vector3(0,1.22,0)
  let casts=0
  const walkers={*[Symbol.iterator](){casts++}}
  for(const sign of [-1,1]){
    // The centre ray and its neighbours miss the post. Only the edge of the
    // straight view touches it, on the second ray to one side.
    const pole=post(sign*3*Math.sin(.16),-3*Math.cos(.16),0,4,.004)
    const around=sidestep({obstacles:[pole],walkers})
    casts=0
    assert.equal(around(at,Math.PI,.245,5.4,1.28),0)
    assert.equal(casts,5)
    assert.equal(around(at,0,.245,5.4,1.28),sign*.08)
  }
})

test('a resting boom still anticipates the second ray and can skip every wider turn',()=>{
  let casts=0
  const boom=cameraBoom({range:(p,ray,span)=>{
    casts++
    return ray.x<-.2?.4:ray.x<-.1?4.5:span
  }})
  const dt=.05,zoom=boom.step(dt,new T.Vector3(),0,0,5,5)
  const u=2/11,goal=4.5*(5/4.5)**(u*u*(3-2*u))
  assert.equal(zoom,goal*(5/goal)**Math.exp(-dt*7))
  assert.equal(casts,5)
})
