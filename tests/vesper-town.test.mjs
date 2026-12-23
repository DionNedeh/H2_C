import test from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import * as T from 'three'

// The town's modules are loaded without their pictures.
const pictures=registerHooks({load(url,context,next){
  return url.endsWith('.png')?{format:'module',source:'export default ""',shortCircuit:true}:next(url,context)
}})
const {geo,variants}=await import('../src/art.js')
const {neighbourhood,lamplight,strings,facing}=await import('../src/dwellings.js')
const {breezeField,creatures,silhouette}=await import('../src/breeze.js')
const {plume,puff,valve}=await import('../src/plume.js')
const {gait,link}=await import('../src/gait.js')
const {shops}=await import('../src/places.js')
const {towers,stalls}=await import('../src/vesper.js')
const {shopContact}=await import('../src/plots.js')
const {elevation}=await import('../src/land.js')
const {prepareDraws}=await import('../src/rendering.js')
pictures.deregister()

const brush=new Proxy({measureText:s=>({width:s.length*8})},{get:(o,k)=>o[k]??(()=>brush)})
globalThis.document??={createElement:()=>({getContext:()=>brush})}

// Dress the whole street once and keep every part with its place in the world.
const parts=[],scene=new T.Group(),updates=[],dummy=new T.Object3D()
const block={inFrame:frame=>(type,col,x,y,z,a,b=a,c=a,rx=0,ry=0,rz=0,light=false)=>{
  dummy.position.set(x,y,z);dummy.scale.set(a,b,c);dummy.rotation.set(rx,ry,rz,'YXZ');dummy.updateMatrix()
  parts.push({type,light,house:parts.house,matrix:dummy.matrix.clone().premultiply(frame)})
}}
const homes=neighbourhood(scene,updates,block),houses=[]
for(const [i,shop] of shops.entries()){
  const g=new T.Object3D()
  g.position.set(shop.x,elevation(shop.x,shop.z)-.12,shop.z);g.rotation.y=shop.angle;g.scale.set(.97,1.1,.97);g.updateMatrix()
  parts.house=i
  homes.dress(shop,i,g,{color:0x88506b,roof:0x204c64,lamplit:lamplight(i)})
  houses.push(g)
}
homes.finish(houses)

test('every part a house is dressed with exists, is finite and stays cheap',()=>{
  let triangles=0
  for(const {type,matrix} of parts){
    const shape=geo[variants[type]?.[0]??type]
    assert.ok(shape,type)
    assert.ok(matrix.elements.every(Number.isFinite),type)
    triangles+=(shape.index?.count??shape.attributes.position.count)/3
  }
  assert.ok(triangles/shops.length<8000,'a house costs '+triangles/shops.length)
})

test('nothing left outside a house reaches past the strip where nobody can walk',()=>{
  // The dressing is not solid. So any part low enough to meet must lie where
  // the shop itself already stops a visitor of the usual width.
  const corner=new T.Vector3(),box=new T.Box3(),out=new Set()
  for(const {type,matrix,house} of parts){
    const shape=geo[variants[type]?.[0]??type],{x,z,angle}=shops[house],floor=elevation(x,z)
    shape.boundingBox??shape.computeBoundingBox()
    if(box.copy(shape.boundingBox).applyMatrix4(matrix).min.y>floor+1.5)continue
    const {position}=shape.attributes
    for(let i=0;i<position.count;i++){
      corner.fromBufferAttribute(position,i).applyMatrix4(matrix)
      if(corner.y>floor+1.5)continue
      const dx=corner.x-x,dz=corner.z-z
      const u=dx*Math.cos(angle)-dz*Math.sin(angle),w=dx*Math.sin(angle)+dz*Math.cos(angle)
      const side=Math.abs(u)-1.93*.97,end=w<0?-w-1.67*.97:w-1.97*.97
      if(Math.hypot(Math.max(0,side),Math.max(0,end))>=.36){out.add(type+' '+house+': '+[u.toFixed(2),(corner.y-floor).toFixed(2),w.toFixed(2)]);break}
    }
  }
  assert.deepEqual([...out],[])
  // The strip above is the one the game keeps.
  assert.ok(shopContact(2.2,0,{x:0,z:0,angle:0},.36))
  assert.equal(shopContact(2.24,0,{x:0,z:0,angle:0},.36),null)
})

test('the shop and one room over it are always lit, some rooms are dark and each keeps its lamp',()=>{
  let dark=0,all=0
  const tones=new Set()
  for(let i=0;i<shops.length;i++){
    const lamp=lamplight(i),again=lamplight(i),bright=c=>new T.Color(c).getHSL({}).l>.4
    for(const s of [-1,1])assert.ok(bright(lamp(.924*s,1.09,1.459)))
    assert.ok([-1,1].some(s=>bright(lamp(.924*s,3.526,1.459))))
    for(const s of [-1,1])for(const [x,y,z] of [[.924*s,1.09,-1.459],[.924*s,3.526,-1.459],[1.74*s,1.09,.017],[1.74*s,3.526,.017]]){
      const c=lamp(x,y,z);tones.add(c);all++
      assert.equal(lamp(x,y,z),c)
      if(!bright(c))dark++
    }
    for(const s of [-1,1])again(.924*s,1.09,1.459)
  }
  assert.ok(dark>all*.12&&dark<all*.42,dark+' of '+all)
  assert.ok(tones.size>=5)
})

test('strings run between the eaves they name and meet neither a wall nor a tower',()=>{
  const p=new T.Vector3()
  for(const {a,b} of strings){
    const eave=([i,x,z])=>new T.Vector3(x*1.86,4.72,z*1.5).applyMatrix4(houses[i].matrix)
    const from=eave(a),to=eave(b),length=from.distanceTo(to)
    assert.ok(length>2&&length<12.5,a+' to '+b+' is '+length)
    for(let k=1;k<60;k++){
      p.lerpVectors(from,to,k/60)
      const near=Math.min(k,60-k)/60*length
      if(near>.4)for(const [i,s] of shops.entries()){
        const dx=p.x-s.x,dz=p.z-s.z,u=dx*Math.cos(s.angle)-dz*Math.sin(s.angle),w=dx*Math.sin(s.angle)+dz*Math.cos(s.angle)
        assert.ok(Math.abs(u)>1.8||Math.abs(w)>1.46,'string '+a+' to '+b+' enters house '+i)
      }
      for(const [x,,z,r] of towers)assert.ok(Math.hypot(p.x-x,p.z-z)>r+.35,'string '+a+' to '+b+' meets the tower at '+x)
    }
    assert.ok(Math.min(from.y,to.y)-1.4>2.6)
  }
})

test('the air moves things in the shader alone, about where they hang',()=>{
  const root=new T.Group(),field=breezeField(root)
  field.add(geo.cube,0xffffff,field.place(3,4,5,.1,1,.1),field.hanging(4.5,.7,.3,1.1,2))
  field.add(silhouette('fox'),0xffffff,field.place(-3,9,2),field.vane(-3,2,1))
  field.add(geo.cube,0xffffff,field.place(1,2,3),field.clockwork(new T.Vector3(1,2,3),.4,.42))
  const [m,...rest]=field.build()
  assert.equal(rest.length+1,root.children.length)
  assert.equal(m.matrixAutoUpdate,false)
  for(const mesh of root.children){
    const {position,sway,beat}=mesh.geometry.attributes,sphere=mesh.geometry.boundingSphere,p=new T.Vector3()
    for(let i=0;i<position.count;i++){
      p.fromBufferAttribute(position,i)
      assert.ok(sphere.containsPoint(p))
      const pace=beat.getX(i)
      if(pace>0){
        // The top does not move, and the foot swings along one heading.
        const reach=Math.hypot(sway.getX(i),sway.getZ(i))
        assert.ok(Math.abs(reach-Math.max(0,4.5-p.y)*.3)<1e-5)
        assert.ok(reach<sphere.radius)
      }else if(pace>-2)assert.deepEqual([sway.getX(i),sway.getZ(i)],[-3,2])
      else assert.ok(Math.abs(-(pace+3)-.42)<1e-6)
    }
  }
  const before=root.children.map(o=>o.geometry.attributes.position.version)
  field.update(9)
  assert.deepEqual(root.children.map(o=>o.geometry.attributes.position.version),before)
  assert.ok(creatures.length>=6&&creatures.every(kind=>silhouette(kind).attributes.position.count>30))
})

test('a plume writes each puff once, reuses the oldest and flows evenly at any frame rate',()=>{
  const mist=plume(new T.Group(),8),{birth,going}=mist.points.geometry.attributes,p=new T.Vector3(1,2,3)
  mist.tick(5)
  mist.emit(puff.steam,p,0,1,0)
  assert.deepEqual([...birth.array.slice(0,4)],[1,2,3,5])
  assert.equal(going.getW(0),puff.steam)
  const still=birth.version
  mist.tick(5.1)
  assert.equal(birth.version,still)
  for(let i=0;i<8;i++)mist.emit(puff.spark,p,0,1,0)
  assert.equal(going.getW(0),puff.spark)
  for(const rate of [30,60,144]){
    const flow=valve();let n=0
    for(let i=0;i<rate*4;i++)n+=flow(12.5,1/rate)
    assert.ok(Math.abs(n-50)<=1,n+' at '+rate)
  }
})

test('the links of a walking house keep their length while the struts take up the slack',()=>{
  const group=new T.Group(),house=new T.Group();group.add(house)
  const machine=gait(group,house,{tint:0x204c64,main:true})
  prepareDraws(group)
  let draws=0
  group.traverse(o=>{if(o.isMesh){draws++;assert.ok(o.isSkinnedMesh)}})
  assert.ok(draws<=2,'two legs, four lamps, a boiler and a vane in '+draws+' draws')
  const hip=new T.Vector3(),knee=new T.Vector3(),foot=new T.Vector3()
  for(const height of [1.67,3.6,3.78])for(const dz of [-1.45,-.4,0,.8,1.45])for(const leg of machine.legs){
    house.position.y=height
    hip.set(leg.s*.927,height-.39,0);foot.set(leg.s*.99,0,dz)
    const d=hip.clone().sub(foot),bend=Math.sqrt(Math.max(0,link**2-d.lengthSq()*.25))
    knee.lerpVectors(hip,foot,.5).addScaledVector(new T.Vector3(0,d.z,-d.y).normalize(),bend)
    machine.pose(leg,hip,knee,foot,0,1)
    assert.ok(Math.abs(leg.thigh.scale.y-1)<1e-6&&Math.abs(leg.shin.scale.y-1)<1e-6)
    group.updateMatrixWorld(true)
    const end=new T.Vector3(0,-link/2,0).applyMatrix4(leg.thigh.matrixWorld)
    assert.ok(end.distanceTo(hip)<1e-5)
    assert.ok(new T.Vector3(0,link/2,0).applyMatrix4(leg.shin.matrixWorld).distanceTo(foot)<1e-5)
  }
  // Lamps settle again after a stop, at any frame rate.
  for(const rate of [30,144]){
    machine.knock(1.2)
    for(let i=0;i<rate*12;i++)machine.hang(i/rate,1/rate,0)
    group.traverse(o=>assert.ok(Math.abs(o.rotation.x)<Math.PI+1e-6))
  }
})

test('wall frames face outward on all four sides',()=>{
  for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2]){
    const at=facing(()=>{},yaw).at(0,1,2)
    assert.ok(Math.abs(at.x-2*Math.sin(yaw))<1e-9&&Math.abs(at.z-2*Math.cos(yaw))<1e-9)
  }
  assert.equal(stalls.length,4)
})

test('leaves, petals and awning scallops show their faces to the street and stay cheap',()=>{
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),most={frond:6,bloom:10,fan:12,flap:42}
  for(const [name,limit] of Object.entries(most)){
    const g=geo[name].index?geo[name].toNonIndexed():geo[name],{position}=g.attributes
    assert.ok(position.count/3<=limit,name)
    assert.ok([...geo[name].attributes.normal.array].every(Number.isFinite),name)
    let front=0,back=0
    for(let i=0;i<position.count;i+=3){
      a.fromBufferAttribute(position,i);b.fromBufferAttribute(position,i+1).sub(a);c.fromBufferAttribute(position,i+2).sub(a)
      const facing=b.cross(c).z
      assert.ok(Math.abs(facing)>1e-6,name);facing>0?front++:back++
    }
    // Only an awning is ever seen from behind.
    assert.ok(front>=position.count/4&&(name==='flap'?back===9:!back),name+' '+front+' '+back)
  }
  // A leaf on a tower has to last to the far shore. The same leaf in a crowd
  // on a wall may go.
  assert.ok(!geo.frond.userData.detailPlan&&!geo.bloom.userData.detailPlan&&geo.ivy.userData.detailPlan)
})
