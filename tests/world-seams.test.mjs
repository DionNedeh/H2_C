import test,{after} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createPlayer,v} from '../src/motion.js'
import {familiar} from '../src/familiar.js'
import {lighting} from '../src/light.js'
import {roomState} from '../src/roomlight.js'
import {allAddresses} from '../src/places.js'

// Where two parts of the world meet: what one hands over and what the other
// makes of it. Everything is posed for real, with only the painters stubbed.
const old=Object.getOwnPropertyDescriptor(globalThis,'document')
const paint=new Proxy({},{get:(o,k)=>o[k]??(()=>paint)})
globalThis.document={createElement:()=>({getContext:()=>paint})}
after(()=>{
  if(old)Object.defineProperty(globalThis,'document',old)
  else delete globalThis.document
})

test('a creature stands at its full height from the first frame it is seen',()=>{
  for(const kind of ['hare','mouse','moth','bell','ray'])for(const first of [0,1/120,1/60,.1]){
    const pet=familiar(new T.Group(),kind,1),[body]=pet.root.children
    let t=0
    pet.startle(.6)
    for(const dt of [first,...Array(20).fill(1/60)]){
      t+=dt;pet.pose(t,0,false,{dt,look:{yaw:0,pitch:0},stretch:1})
      assert.ok(body.scale.y>.7&&body.scale.y<1.4&&body.scale.x<1.25,`${kind}: ${body.scale.x} wide and ${body.scale.y} tall`)
    }
  }
})

test('the lamps of a room hold still in a frozen picture, however long it is looked at',t=>{
  const scene=new T.Scene(),lights=lighting(scene),eye=new T.PerspectiveCamera(),player=createPlayer()
  const renderer={shadowMap:{render(){}},autoClear:true,getDrawingBufferSize:to=>to.set(960,540),setRenderTarget(){},render(){}}
  player.room=allAddresses[0];player.p.set(0,0,1);eye.position.set(0,1.5,4);eye.updateMatrixWorld()
  scene.userData.lanterns=[[1,2,1],[-1.5,2,0],[2,2,-2]].map(p=>v(...p))
  lights.resize(renderer,true,true)
  let real=1000
  t.mock.method(performance,'now',()=>real)
  const before=roomState.time.value
  t.after(()=>{roomState.time.value=before;lights.dispose()})
  const shine=()=>{lights.render(renderer,eye,player,true);return scene.children.filter(o=>o.isPointLight).map(o=>o.intensity)}
  roomState.time.value=40
  const picture=shine()
  assert.ok(picture.filter(Boolean).length>=3)
  for(let i=0;i<6;i++){real+=730;assert.deepEqual(shine(),picture)}
  // The room's own clock moves them.
  roomState.time.value=40.7
  assert.notDeepEqual(shine(),picture)
})
