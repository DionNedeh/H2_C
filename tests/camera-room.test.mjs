import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {cameraBoom,cameraRange,slender} from '../src/sight.js'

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
