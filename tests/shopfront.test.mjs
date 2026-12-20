import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {shops,guestHouses} from '../src/places.js'
import {cities} from '../src/isles.js'
import {highStreet} from '../src/shopfront.js'

test('shop inlays fit the stone treads and the reward stars clear the gilt cornices',t=>{
  const old=Object.getOwnPropertyDescriptor(globalThis,'document')
  const brush=new Proxy({},{get:(o,k)=>o[k]??(()=>brush)})
  globalThis.document={createElement:()=>({getContext:()=>brush})}
  t.after(()=>{
    if(old)Object.defineProperty(globalThis,'document',old)
    else delete globalThis.document
  })
  for(const street of [shops,...cities.map(city=>guestHouses.filter(r=>r.city===city))]){
    const root=new T.Group(),updates=[],signs=highStreet(root,updates,street),tops=[]
    for(const shop of street){
      const g=new T.Object3D(),parts=[]
      // The shortest Vesper storey gives the least overhead clearance.
      g.scale.y=shop.city?1+.089*shop.variant:.971
      g.position.set(shop.x,shop.door.y,shop.z)
      g.rotation.y=shop.angle;g.updateMatrix()
      signs.hang(shop,g,(kind,col,x,y,z,w,h,d)=>parts.push({kind,x,y,z,w,h,d}))
      const step=parts.find(p=>p.kind==='lime'&&p.z>2)
      const inlays=parts.filter(p=>p.kind==='enamel'&&p.z>2&&p.y<.3)
      assert.ok(inlays.length>0)
      for(const tile of inlays){
        // Enamel cylinders are specified by radius, stone blocks by width.
        assert.ok(Math.abs(tile.x-step.x)+tile.w<step.w/2,shop.name)
        assert.ok(Math.abs(tile.z-step.z)+tile.d<step.d/2,shop.name)
      }
      const base=inlays.find(p=>p.w>step.w/4)
      assert.ok(Math.abs(step.y+step.h/2-base.y)<base.h/2,shop.name)
      const trim=parts.filter(p=>p.z>2&&p.w>2)
      tops.push(g.position.y+g.scale.y*Math.max(...trim.map(p=>p.y+p.h/2)))
    }
    signs.finish()
    const stars=root.children.find(m=>m.isInstancedMesh),matrix=new T.Matrix4()
    const s={visits:{done:new Set(street.map(shop=>shop.id))}}
    stars.geometry.computeBoundingSphere()
    for(let i=0;i<48;i++){
      updates[0](i*.09,null,s)
      assert.equal(stars.count,street.length)
      for(let j=0;j<stars.count;j++){
        stars.getMatrixAt(j,matrix)
        const bound=stars.geometry.boundingSphere.clone().applyMatrix4(matrix)
        assert.ok(bound.center.y-bound.radius>tops[j],street[j].name)
      }
    }
  }
})
