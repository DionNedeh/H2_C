import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {OBB} from 'three/addons/math/OBB.js'
import {guideways} from '../src/railway.js'
import {branches} from '../src/crossing.js'
import {consist,seatPassenger} from '../src/express.js'
import {seamarks} from '../src/seamarks.js'
import {shore} from '../src/land.js'
import {islandAt} from '../src/isles.js'
import {seaLevel} from '../src/world.js'

test('the passenger coach holds its mark while cornices clear on both sides of every bend',()=>{
  const scene=new T.Scene(),cars=Array.from({length:5},()=>new T.Group())
  const place=consist(scene,cars),position=scene.children[0].geometry.attributes.position
  const body=new OBB(new T.Vector3(0,1.32,0),new T.Vector3(.83,1.11,1.667))
  const boxes=cars.map(()=>body.clone()),prior=cars.map(()=>new T.Vector3())
  const point=new T.Vector3(),direction=new T.Vector3()
  const stance=new T.Vector3(),normal=new T.Vector3()
  for(const route of [guideways[0],...branches]){
    const steps=Math.ceil(route.length/.12)
    for(let j=0;j<=steps;j++){
      const d=route.length*(j/steps)
      place(route,d)
      assert.ok(cars[1].position.distanceTo(route.at(d))<1e-6)
      route.at(d,stance);stance.y+=2.396
      seatPassenger(stance,normal,route,d)
      assert.ok(stance.distanceTo(point.set(0,2.396,0).applyMatrix4(cars[1].matrix))<1e-6)
      assert.ok(normal.distanceTo(direction.setFromMatrixColumn(cars[1].matrix,1))<1e-6)
      for(const [i,car] of cars.entries()){
        boxes[i].center.copy(body.center).applyMatrix4(car.matrix)
        boxes[i].rotation.setFromMatrix4(car.matrix)
        if(i)assert.ok(!boxes[i].intersectsOBB(boxes[i-1]),'overlapping roofs at '+d)
        if(j){
          const delta=point.subVectors(car.position,prior[i])
          assert.ok(delta.dot(direction.setFromMatrixColumn(car.matrix,2))>0,'car reversed at '+d)
          assert.ok(delta.length()<.18,'jump at '+d)
        }
        prior[i].copy(car.position)
      }
      if(j%10===0){
        // Each pleated sleeve starts and ends inside its own end wall.
        const count=position.count/4
        for(let k=0;k<4;k++)for(let u=0;u<8;u++){
          point.fromBufferAttribute(position,k*count+u)
          assert.ok(boxes[k].containsPoint(point))
          point.fromBufferAttribute(position,(k+1)*count-8+u)
          assert.ok(boxes[k+1].containsPoint(point))
        }
      }
    }
    if(route.city){
      const stop=guideways[route.city.id].at(route.length+5.81)
      assert.ok(stop.distanceTo(cars[0].position)>2.2)
      const version=position.version
      place(route,route.length)
      assert.equal(position.version,version)
    }
  }
})

test('the five coaches hold their places as the turnout changes under the engine',()=>{
  const scene=new T.Scene(),cars=Array.from({length:5},()=>new T.Group()),place=consist(scene,cars)
  place(guideways[0],0)
  const lip=new T.Vector3(0,2.37,1.644)
  const start=cars.map(car=>lip.clone().applyMatrix4(car.matrix))
  for(const line of branches){
    place(line,0)
    cars.forEach((car,i)=>{
      const moved=start[i].distanceTo(lip.clone().applyMatrix4(car.matrix))
      assert.ok(moved<(i===0?.01:1e-7))
    })
  }
})

test('each leading light is bedded in the curved sea, away from the quays and rails',()=>{
  for(const {x,y,z} of seamarks.flat()){
    assert.equal(y,seaLevel(x,z))
    assert.equal(islandAt(x,z,4),null)
    for(let i=0;i<32;i++){
      const a=Math.PI*i/16
      assert.ok(shore(x+3.8*Math.cos(a),z+3.8*Math.sin(a))>1.02)
    }
    for(const line of guideways)for(let d=0;d<line.length;d+=.25){
      const p=line.at(d)
      assert.ok(Math.hypot(x-p.x,z-p.z)>8.5)
    }
  }
})
