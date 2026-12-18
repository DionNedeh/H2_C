import test from 'node:test'
import assert from 'node:assert/strict'
import {roadPaths,elevation} from '../src/land.js'
import {cityRoutes} from '../src/isles.js'
import {allShops,shops,shopWalks} from '../src/places.js'
import {shopContact} from '../src/plots.js'
import {createPlayer,obstacles,v} from '../src/motion.js'

const roads=[roadPaths,...cityRoutes.map(paths=>paths.map((route,i)=>({width:i?1.43:2.04,route})))]
function local(s,x,z){
  const a=Math.sin(s.angle),b=Math.cos(s.angle)
  return {x:s.x+x*b+z*a,z:s.z-x*a+z*b}
}

test('Shop walls leave the full width of every curved street clear on all three islands',()=>{
  for(const s of allShops){
    const a=Math.sin(s.angle),b=Math.cos(s.angle)
    for(const {width,route} of roads[s.city?.id??0])for(const p of route){
      const x=p.x-s.x,z=p.z-s.z
      const side=Math.abs(x*b-z*a)-1.89,end=Math.abs(x*a+z*b)-1.58
      const distance=Math.hypot(Math.max(0,side),Math.max(0,end))
      assert.ok(distance>width+.22,s.name+' reaches the road')
    }
  }
})

test('Neighbouring shops have separate eaves, flat foundations and an accessible doorstep',()=>{
  const r=Math.hypot(2.22,1.82)
  for(const [i,s] of allShops.entries()){
    for(const q of allShops.slice(0,i)){
      assert.ok(Math.hypot(q.x-s.x,q.z-s.z)>2*r,s.name+' crowds '+q.name)
    }
    const y=elevation(s.x,s.z)
    for(const x of [-1.89,1.89])for(const z of [-1.58,1.58]){
      const p=local(s,x,z)
      assert.ok(Math.abs(elevation(p.x,p.z)-y)<.01,s.name)
    }
    assert.ok(Math.abs(y-s.door.y)<.05,s.name)
    assert.ok(!allShops.some(q=>shopContact(s.door.x,s.door.z,q,.32)),s.name)
    if(!s.city)for(const p of shopWalks[shops.indexOf(s)].slice(5)){
      assert.ok(!allShops.some(q=>q!==s&&shopContact(p.x,p.z,q,.32)),s.name)
    }
  }
})

test('Walking into the outer bay of Peppermint Hall stops Nyx outside the window',t=>{
  const shop=shops.find(s=>s.name==='Peppermint Hall')
  const s=createPlayer(),start=local(shop,3,2.8)
  s.restore(start.x,start.z,0)
  const move=v(shop.x-s.p.x,0,shop.z-s.p.z).normalize()
  obstacles.push({x:shop.x,y:s.p.y-2,z:shop.z,r:2,h:9,facade:{...shop,scale:.97}})
  t.after(()=>obstacles.pop())
  for(let i=0;i<110;i++){
    s.step(1/120,{move,aim:move})
    assert.equal(shopContact(s.p.x,s.p.z,shop,.32),null)
  }
  assert.ok(Math.hypot(shop.x-s.p.x,shop.z-s.p.z)<3)
})
