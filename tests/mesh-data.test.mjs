import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {masonry} from '../src/harbor-mesh.js'
import {loom} from '../src/nacre.js'
import {plantRows} from '../src/mesh-data.js'
import {gradeShops,vesperLots,brassLots,pearlLots} from '../src/plots.js'

test('fine reef faces keep their normals before positions are rounded and share a mesh with adopted shapes',()=>{
  const l=loom(),tile=new T.PlaneGeometry(2,1),n=20
  // At this distance neighbouring columns round to the same float.
  // Their triangles still have area in the original survey.
  const frame=new T.Matrix4().makeTranslation(160,1,140)
  l.patch(n,n,(u,v,p,ink)=>{
    p.set(u/8192,v,v*.75)
    ink.setRGB(u,.25,v)
  },{frame,tier:2,glow:(u,v)=>u+v,phase:.75,at:[0,1,0],sway:.25,page:[.25,.5,.75,1]})
  const start=(n+1)**2
  l.adopt(tile,{tier:1,at:[10,11,12],glow:.4})
  const mesh=l.build(),{position,normal,color,uv,craft,root}=mesh.attributes
  const ids=[]
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const k=j*(n+1)+i
    ids.push(k,k+1,k+n+1,k+1,k+n+2,k+n+1)
  }
  for(const k of tile.index.array)ids.push(start+k)
  assert.deepEqual(mesh.index.array,new Uint32Array(ids))
  assert.deepEqual(mesh.userData.tiers,new Uint8Array(2*n*n+2).fill(2).fill(1,2*n*n))
  assert.equal(position.getX(0),position.getX(1))
  assert.deepEqual(normal.array.slice(0,3),new Float32Array([0,-.6,.8]))
  const k=5*(n+1)+15
  assert.deepEqual(color.array.slice(k*3,k*3+3),new Float32Array([.75,.25,.25]))
  assert.deepEqual(uv.array.slice(k*2,k*2+2),new Float32Array([.625,.625]))
  assert.deepEqual(craft.array.slice(k*4,k*4+4),new Float32Array([0,1,0,.75]))
  assert.deepEqual(root.array.slice(k*4,k*4+4),new Float32Array([160,2,140,.25]))
  assert.deepEqual(position.array.slice(start*3),tile.attributes.position.array)
  assert.deepEqual(root.array.slice(start*4,start*4+4),new Float32Array([10,11,12,0]))
  assert.equal(l.build().index.count,0)
  l.adopt(tile)
  assert.deepEqual(l.build().index.array,new Uint32Array(tile.index.array))
  assert.deepEqual(mesh.index.array,new Uint32Array(ids))
})

test('static harbor walls and transformed branches follow the same order as ordinary placement lists',()=>{
  const parent=new T.Group(),mat=new T.MeshBasicMaterial(),branch=new T.Group()
  branch.position.set(12,.4,-5);branch.rotation.set(.3,.7,.2)
  const host={coords:[],colors:[],uv:[],indices:[]}
  const sector=masonry(parent,mat),plain=masonry(parent,mat,0,host)
  for(const count of [46,16384,1]){
    for(const batch of [sector,plain]){
      const span=batch.branch(branch,.4)
      for(let i=0;i<count;i++){
        const m=i%2?span:batch
        m.face([i,.5,0],[i+1,.5,0],[i+1,.9,2],[i,.9,2],4,0x845ee7,.42,1.1)
      }
    }
    const actual=sector.flush('wall').geometry,expected=plain.flush('wall').geometry
    for(const key of ['position','color','uv'])assert.deepEqual(actual.attributes[key].array,expected.attributes[key].array)
    assert.deepEqual(actual.index.array,expected.index.array)
    assert.deepEqual(actual.boundingSphere,expected.boundingSphere)
    assert.equal(host.coords.length,0)
    assert.equal(sector.flush('empty'),undefined)
  }
})

test('shop foundations agree with a full survey on every island and along strip boundaries',()=>{
  const base=(x,z)=>x*.31-z*.176
  for(const lots of [vesperLots,brassLots,pearlLots,{a:[1,2,.5],b:[2,3,.3],c:[0,5,.4]}]){
    const height=gradeShops(lots,base)
    function survey(x,z){
      const h=base(x,z)
      let sum=0,weight=0
      for(const [a,b,angle] of Object.values(lots)){
        const dx=x-a,dz=z-b,c=Math.cos(angle),s=Math.sin(angle)
        const u=Math.abs(dx*c-dz*s),v=dx*s+dz*c
        const edge=Math.min(Math.max(u-2.02,Math.abs(v)-1.74),Math.max(u-.89,Math.abs(v-1.8)-.61))
        if(edge<=0)return base(a,b)
        if(edge>=1.86)continue
        const w=1-T.MathUtils.smoothstep(edge,0,1.86)
        sum+=(base(a,b)-h)*w;weight+=w
      }
      return h+sum/Math.max(1,weight)
    }
    for(const [x,z] of Object.values(lots))for(let j=-8;j<=8;j++){
      for(const d of [-.00001,0,.00001]){
        const u=x+.35*j,v=Math.round(z/4)*4+4*(j%3)+d
        assert.equal(height(u,v),survey(u,v))
      }
    }
  }
})

test('plant rows preserve reused transforms, tints and the order after a discarded bush',()=>{
  const g=new T.PlaneGeometry(),m=new T.MeshBasicMaterial(),plain=new T.InstancedMesh(g,m,257)
  const plants=plantRows(),matrix=new T.Matrix4(),color=new T.Color()
  for(let i=0;i<plain.count;i++){
    if(i===127){
      for(let j=0;j<5;j++)plants.add(matrix,color)
      plants.length=i
    }
    matrix.makeRotationY(i*.19).setPosition(1,i/11,-i)
    color.setRGB(i*.001,1.2,.33)
    plants.add(matrix,color)
    plain.setMatrixAt(i,matrix);plain.setColorAt(i,color)
  }
  const drawn=plants.draw(g,m)
  assert.equal(plants.length,0)
  assert.equal(plants.draw(g,m).instanceColor,null)
  plants.add(matrix.identity(),color.setScalar(0))
  for(const key of ['instanceMatrix','instanceColor'])assert.deepEqual(drawn[key].array,plain[key].array)
})
