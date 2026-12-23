import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createPlayer,v} from '../src/motion.js'
import {installVisits} from '../src/visits.js'
import {lunaStep} from '../src/luna.js'
import {lunaFlight} from '../src/luna-flight.js'

const idle={move:v(),aim:v(0,0,1)}
// Nyx stands somewhere, the lens is behind him and Luna does as she likes.
function company(at,{walls=[],hz=60,turn=0,behave=true}={}){
  const s=createPlayer(()=>{}),flight=lunaFlight({walls}),camera=new T.PerspectiveCamera(56,1.6,.075,400);installVisits(s,()=>{})
  s.p.copy(at);s.ground=true;s.luna.quiet=99
  return {s,flight,frame(){
    if(behave)lunaStep(s,1/hz,idle,()=>{})
    camera.position.set(s.p.x-5.2*Math.sin(turn),s.p.y+2.5,s.p.z-5.2*Math.cos(turn))
    camera.lookAt(s.p.x,s.p.y+1.4,s.p.z);camera.updateMatrixWorld();flight.step(1/hz,s,camera,null)
  }}
}

test('a jump beside a tree or a shop leaves Luna in his company',()=>{
  const trunk={x:0,z:0,y:-1,h:9,r:.6},shop={x:0,z:0,y:-1,h:12,r:2.1,facade:{x:0,y:0,z:0,angle:0,scale:1}}
  for(const [name,solid,near] of [['tree',trunk,1.1],['shop',shop,2.9]])for(const hz of [30,60,144])for(const gap of [0,.7])for(let k=0;k<8;k++){
    const a=k*Math.PI/4,at=v(300+(near+gap)*Math.sin(a),0,300+(near+gap)*Math.cos(a))
    const walls=[{...solid,x:300,z:300,...solid.facade&&{facade:{...solid.facade,x:300,z:300}}}]
    const {s,flight,frame}=company(at,{walls,hz,turn:a+Math.PI+1.6*(k%2)}),off=v(),last=v()
    for(let i=0;i<2*hz;i++)frame()
    s.ground=false;s.vel.y=10.6;last.subVectors(flight.at,s.p)
    for(let i=0;i<1.5*hz;i++){
      if(!s.ground){s.vel.y-=33/hz;s.p.y+=s.vel.y/hz;if(s.p.y<=0){s.p.y=s.vel.y=0;s.ground=true}}
      frame();off.subVectors(flight.at,s.p)
      const where=`${name} ${(near+gap).toFixed(1)} m away, side ${k}, ${hz} Hz`
      assert.ok(off.length()<3.8,`${where}: she is ${off.length().toFixed(1)} m from him`)
      assert.ok(off.distanceTo(last)*hz<26,`${where}: she flies at ${(off.distanceTo(last)*hz).toFixed()} m/s`)
      last.copy(off)
    }
  }
})
