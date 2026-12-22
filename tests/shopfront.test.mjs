import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {shops,guestHouses} from '../src/places.js'
import {cities} from '../src/isles.js'
import {highStreet} from '../src/shopfront.js'

// A shop's frame, where its street stands it. The shortest Vesper storey
// gives the least overhead clearance.
function stand(shop){
  const g=new T.Object3D()
  g.scale.y=shop.city?1+.089*shop.variant:.971
  g.position.set(shop.x,shop.door.y,shop.z)
  g.rotation.y=shop.angle;g.updateMatrix()
  return g
}

test('shop inlays fit the stone treads and the reward stars clear the gilt cornices',t=>{
  const old=Object.getOwnPropertyDescriptor(globalThis,'document')
  const brush=new Proxy({},{get:(o,k)=>o[k]??(()=>brush)})
  let sheets=[]
  // Follow the scale and place of each painted board.
  function painter(boards){
    let at={k:1,x:0,y:0}
    const kept=[],own={save(){kept.push(at)},restore(){at=kept.pop()},scale(k){at={...at,k:at.k*k}},
      translate(x,y){at={...at,x:at.x+x*at.k,y:at.y+y*at.k}},
      fillRect(x,y,w,h){if(w===512&&h===112)boards.push([at.x+x*at.k,at.y+y*at.k,w*at.k,h*at.k])}}
    return new Proxy({},{get:(o,k)=>own[k]??o[k]??(()=>brush)})
  }
  globalThis.document={createElement:()=>{
    const boards=[],c={boards,getContext:()=>painter(boards)}
    sheets.push(c);return c
  }}
  t.after(()=>{
    if(old)Object.defineProperty(globalThis,'document',old)
    else delete globalThis.document
  })
  for(const street of [shops,...cities.map(city=>guestHouses.filter(r=>r.city===city))]){
    sheets=[]
    const root=new T.Group(),updates=[],signs=highStreet(root,updates,street),tops=[]
    for(const shop of street){
      const g=stand(shop),parts=[]
      signs.hang(shop,g,(kind,col,x,y,z,w,h,d)=>parts.push({kind,x,y,z,w,h,d}),{box(){}})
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
    // Each sign shows its own half row of the sheet, which has no spare rows.
    const board=root.children.find(m=>m.isMesh&&!m.isInstancedMesh&&m.geometry.attributes.uv?.count===4*street.length)
    const {uv}=board.geometry.attributes,sheet=sheets.find(c=>c.width===2048)
    assert.equal(board.material.map.image,sheet)
    assert.equal(sheet.height,Math.ceil(street.length/2)*224)
    assert.deepEqual(sheet.boards,street.map((_,i)=>[i%2*1024,Math.floor(i/2)*224,1024,224]))
    street.forEach((shop,i)=>{
      const at=[0,1,2,3].map(k=>[uv.getX(4*i+k)*1024-i%2*512,(1-uv.getY(4*i+k))*sheet.height/2-Math.floor(i/2)*112])
      for(const [k,[x,y]] of [[2.048,108.544],[509.952,108.544],[509.952,2.048],[2.048,2.048]].entries()){
        assert.ok(Math.abs(at[k][0]-x)<.01&&Math.abs(at[k][1]-y)<.01,shop.name+' '+at[k])
      }
    })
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

test('a shop front plants a box of flowers on the sill at each side of its door',t=>{
  const old=Object.getOwnPropertyDescriptor(globalThis,'document')
  const brush=new Proxy({},{get:(o,k)=>o[k]??(()=>brush)})
  globalThis.document={createElement:()=>({getContext:()=>brush})}
  t.after(()=>{
    if(old)Object.defineProperty(globalThis,'document',old)
    else delete globalThis.document
  })
  for(const street of [shops,...cities.map(city=>guestHouses.filter(r=>r.city===city))]){
    const signs=highStreet(new T.Group(),[],street)
    for(const shop of street){
      const g=stand(shop),gilt=[],boxes=[]
      signs.hang(shop,g,(kind,col,x,y,z,w,h,d)=>{if(kind==='gilt')gilt.push({x,y,z,w,h,d})},{box:(...at)=>boxes.push(at)})
      assert.equal(boxes.length,2,shop.name)
      const frame=g.matrix.clone().invert()
      const sides=boxes.map(([x,y,z,yaw,tint])=>{
        // The grove plants in the world. Back in the shop's own frame the
        // box stands on the middle of a gilt sill, turned and tinted as the shop.
        const at=new T.Vector3(x,y,z).applyMatrix4(frame)
        const sill=gilt.find(p=>Math.abs(p.x-at.x)<.001&&Math.abs(p.z-at.z)<.001)
        assert.ok(sill&&at.y>sill.y+sill.h/2&&at.y<sill.y+sill.h/2+.02,shop.name+' '+at.toArray())
        assert.ok(yaw===g.rotation.y&&tint===shop.tint,shop.name)
        return Math.sign(at.x)
      })
      assert.deepEqual(sides,[-1,1],shop.name)
    }
  }
})
