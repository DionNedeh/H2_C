import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createNyx} from '../src/nyx.js'
import {moon,whales} from '../src/creatures.js'
import {postcards} from '../src/luna.js'
import {createPlayer,v,forward,tau} from '../src/motion.js'
import {rail} from '../src/land.js'
import {strideController} from '../src/stride.js'
import {installVisits} from '../src/visits.js'
import {allShops} from '../src/places.js'

// Only the texture painters are stubbed. Measure the posed meshes without a
// renderer or a browser, so the checks can run alongside the movement tests.
function sceneFor(t){
  const paint=new Proxy({}, {get:(target,key)=>target[key]??(()=>paint)})
  const original=Object.getOwnPropertyDescriptor(globalThis,'document')
  t.after(()=>{
    if(original)Object.defineProperty(globalThis,'document',original)
    else delete globalThis.document
  })
  globalThis.document={createElement:()=>({getContext:()=>paint})}
  return new T.Scene()
}

function sampleSurface(root,visit,step){
  const point=v()
  root.traverseVisible(mesh=>{
    if(!mesh.isMesh||mesh.userData.fibres)return
    const pos=mesh.geometry.attributes.position
    for(let i=0;i<pos.count;i+=step)visit(point.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld))
  })
}

test('Luna has a continuous face with seated eyes, speaking poses and folding wings',t=>{
  const scene=sceneFor(t),s=createPlayer(),update=moon(scene)
  const camera=new T.PerspectiveCamera(56,1.6,.075,418)
  camera.position.set(0,2,15);camera.lookAt(0,1,10);camera.updateMatrixWorld()
  const body=scene.getObjectByName('Crescent face'),jaw=body.getObjectByName('Luna smile')
  const wings=scene.getObjectByName('Moonfall wings')
  const surface=body.children.find(o=>o.material?.isMeshStandardMaterial)
  const {position,normal}=surface.geometry.attributes
  for(let i=0;i<position.count;i++){
    if(position.getZ(i)>.004)assert.ok(normal.getZ(i)>0,'forward surface must never fold back')
  }
  const face=new T.Mesh(surface.geometry,surface.material)
  const ray=new T.Raycaster(v(),v(0,0,-1))
  function checkSeats(){
    for(const name of ['Luna left eye','Luna right eye','Luna left brow','Luna right brow','Luna smile']){
      const feature=body.getObjectByName(name)
      ray.ray.origin.copy(feature.position).setZ(1)
      const z=ray.intersectObject(face)[0].point.z
      const gap=feature.position.z-z
      assert.ok(gap>=0&&gap<.006,name+' anchored at '+z)
    }
  }
  checkSeats()
  update(0,.05,s,camera)
  const shut=jaw.scale.y
  assert.equal(wings.visible,false)
  Object.assign(s.luna,{age:.055,voice:2,gliding:true,memories:new Set([0,1,2,3,4,5,6])})
  update(.055,.055,s,camera)
  assert.ok(jaw.scale.y>shut)
  assert.equal(wings.visible,true)
  assert.equal(wings.material.uniforms.aurora.value,1)
  assert.ok(wings.position.distanceTo(s.p)<1.1)
  s.luna.gliding=false
  for(let i=0;i<12;i++)update(.055+i*.05,.05,s,camera)
  assert.equal(wings.visible,false)
  for(const pose of [{nap:true,voice:0},{nap:false,age:.055,voice:2,chat:{index:0},cheer:1}]){
    Object.assign(s.luna,pose)
    for(let i=0;i<24;i++)update(i*.05,.05,s,camera)
    checkSeats()
  }
})

test('Luna’s diadem clears both her crescent and her echo notes through a conversation',t=>{
  const scene=sceneFor(t),s=createPlayer(),update=moon(scene)
  const camera=new T.PerspectiveCamera()
  camera.position.set(-3,2,13)
  s.finished=true
  Object.assign(s.luna,{postcards:new Set(postcards),chat:{index:0},cheer:1})
  const body=scene.getObjectByName('Crescent face'),crown=body.getObjectByName('Luna diadem')
  const skin=body.children.find(o=>o.material?.isMeshStandardMaterial).geometry
  skin.computeBoundingBox()
  const shape=new T.Matrix4(),pose=new T.Matrix4(),point=v()
  for(let i=0;i<40;i++){
    update(i*.31,.05,s,camera)
    assert.ok(crown.visible)
    crown.updateMatrix()
    let low=Infinity,high=-Infinity
    // Work in Luna's tilted, stretching frame. Include every instance.
    for(const piece of crown.children){
      const p=piece.geometry.attributes.position
      piece.updateMatrix()
      for(let j=0;j<piece.count;j++){
        piece.getMatrixAt(j,shape)
        pose.multiplyMatrices(crown.matrix,piece.matrix).multiply(shape)
        for(let k=0;k<p.count;k++){
          point.fromBufferAttribute(p,k).applyMatrix4(pose)
          low=Math.min(low,point.y);high=Math.max(high,point.y)
        }
      }
    }
    assert.ok(low>skin.boundingBox.max.y&&high>low)
    for(let j=1;j<=3;j++){
      const note=body.getObjectByName('Luna echo '+j)
      assert.ok(note.visible&&note.position.y-note.scale.y>high)
    }
  }
})

test('Nyx articulates his own lines and the Moonfall fan follows the animated clasp',t=>{
  const scene=sceneFor(t),s=createPlayer(),nyx=createNyx(scene),update=moon(scene,nyx)
  const camera=new T.PerspectiveCamera()
  camera.position.set(0,2,15);camera.updateMatrixWorld()
  const head=nyx.root.getObjectByName('Nyx head'),lip=head.getObjectByName('Nyx voice')
  const wings=scene.getObjectByName('Moonfall wings')
  const panel={index:0,time:.065,lines:[['Luna','Here.'],['Nyx','Thanks.']]}
  s.voyage={stage:6,panel}
  nyx.animate(.05,0,s)
  assert.equal(lip.visible,false)
  panel.index=1
  nyx.animate(.05,.05,s)
  assert.equal(lip.visible,true)
  const mouth=new T.Mesh(lip.geometry,lip.material)
  const ray=new T.Raycaster(v(.002,-.13,1),v(0,0,-1))
  assert.ok(ray.intersectObject(mouth)[0]?.face.normal.z>0,'Open lip should face forward')
  const nap=head.children.find(o=>o.userData.fibres).geometry.attributes.position
  lip.geometry.computeBoundingBox()
  const {min,max}=lip.geometry.boundingBox
  let samples=0
  // Each guard hair is a single triangle with its tip at the last vertex.
  for(let i=2;i<nap.count;i+=3){
    const x=nap.getX(i),y=nap.getY(i),z=nap.getZ(i)
    if(z<min.z||x<min.x||x>max.x||y<min.y||y>max.y)continue
    ray.ray.origin.set(x,y,1)
    const hit=ray.intersectObject(mouth)[0]
    if(!hit)continue
    samples++
    assert.ok(z<hit.point.z,'A guard hair pierced the speaking pose')
  }
  assert.ok(samples>0)
  s.voyage.panel=null
  Object.assign(s,{ground:false,bank:.82})
  s.luna.gliding=true
  for(let i=0;i<14;i++){
    s.yaw+=.14
    nyx.animate(.05,i*.05,s);update(i*.05,.05,s,camera)
    assert.ok(wings.visible)
    const clasp=nyx.chest.localToWorld(v(0,.259,-.239))
    assert.ok(wings.getWorldPosition(v()).distanceTo(clasp)<1e-5)
  }
  assert.equal(lip.visible,false)
})

test('the crescent clears the cheek on the palm, then rises over the swishing tail',t=>{
  const scene=sceneFor(t),p=createPlayer(),nyx=createNyx(scene),update=moon(scene,nyx)
  const face=nyx.root.getObjectByName('Nyx head'),crescent=scene.getObjectByName('Crescent')
  // Opening shot at default zoom.
  p.title=1;p.yaw=.477
  const camera=new T.PerspectiveCamera(51,1.6,.03,240),center=p.p.clone().add(v(0,1.126,0))
  camera.position.copy(center).addScaledVector(forward(.105).multiplyScalar(Math.cos(.08)).setY(Math.sin(.08)),3.82)
  camera.lookAt(center.clone().addScaledVector(forward(Math.PI),.64))
  camera.updateMatrixWorld()
  for(let i=0;i<24;i++){
    const time=i*.31
    nyx.animate(.05,time,p);update(time,.05,p,camera);scene.updateMatrixWorld()
    const gap=crescent.position.clone().sub(nyx.hand)
    assert.ok(Math.hypot(gap.x,gap.z)<1e-5&&gap.y>.22&&gap.y<.34)
    let cheek=-Infinity,edge=Infinity
    sampleSurface(face,point=>{cheek=Math.max(cheek,point.project(camera).x)},9)
    sampleSurface(crescent,point=>{edge=Math.min(edge,point.project(camera).x)},3)
    assert.ok(cheek<edge,'The crescent crossed Nyx’s silhouette at '+time)
  }
  p.portrait=true;p.title=0
  update(8,.05,p,camera)
  assert.equal(crescent.visible,false)
  // Default follow camera after returning to the garden.
  p.portrait=false;p.yaw=Math.PI
  center.y=p.p.y+1.22
  camera.position.copy(center).addScaledVector(v(0,Math.sin(.245),Math.cos(.245)),5.37)
  camera.lookAt(center.clone().add(v(0,0,-1.61)))
  camera.fov=56;camera.updateProjectionMatrix();camera.updateMatrixWorld()
  const spirit=crescent.getObjectByName('Crescent face'),pixels=v(480,300,0)
  for(let i=0;i<120;i++){
    const time=8+i*.05
    nyx.animate(.05,time,p);update(time,.05,p,camera)
    const glow=nyx.moonLight.clone().applyMatrix4(camera.matrixWorld)
    assert.ok(glow.distanceTo(crescent.position)<1e-5)
    if(i<20)continue
    const eyes=spirit.localToWorld(v(-.132,0,.106)).project(camera).multiply(pixels)
    const tip=nyx.tailTip.clone().project(camera).multiply(pixels)
    assert.ok(eyes.distanceTo(tip)>36,'The tail eclipsed the moon at '+time)
  }
})

test('Nyx rests both palms against his sides through the idle sway',t=>{
  const scene=sceneFor(t),nyx=createNyx(scene),s=createPlayer()
  const hip=nyx.root.getObjectByName('Nyx pelvis')
  const wrists=['right','left'].map(side=>nyx.root.getObjectByName('Nyx '+side+' wrist'))
  s.yaw=1.1
  for(let i=0;i<64;i++){
    nyx.animate(.05,i*.2,s)
    scene.updateMatrixWorld()
    for(const [j,wrist] of wrists.entries()){
      const side=j===0?-1:1
      // The pads are on the wrist's local +Z face.
      const inward=v(-side,0,0).transformDirection(hip.matrixWorld)
      assert.ok(wrist.getWorldDirection(v()).dot(inward)>.93)
      const p=hip.worldToLocal(wrist.getWorldPosition(v()))
      assert.ok(side*p.x>.37&&side*p.x<.42&&p.y<.8)
    }
  }
})

test('Nyx drives opposite arms and legs while his planted paw stays put',t=>{
  const scene=sceneFor(t),s=createPlayer(),nyx=createNyx(scene)
  const bone=name=>nyx.root.getObjectByName('Nyx '+name)
  const chest=bone('chest'),hips=bone('pelvis'),head=bone('head')
  assert.equal(head.parent,chest)
  const paws=[bone('right paw'),bone('left paw')],wrists=[bone('right wrist'),bone('left wrist')]
  const sample=strideController(),dt=1/120
  s.room={};s.yaw=0;s.sprint=1
  const last=[null,null],contacts=[0,0]
  let swings=0
  for(let i=0;i<166;i++){
    s.p.z+=12.5*dt
    const m=sample(dt,s)
    nyx.animate(dt,i*dt,s)
    if(i<90)continue
    const ankle=paws.map(o=>o.getWorldPosition(v()))
    for(const [j,f] of m.feet.entries()){
      if(!f.planted){last[j]=null;continue}
      if(last[j]){
        assert.ok(last[j].distanceTo(ankle[j])<.002)
        contacts[j]++
      }
      last[j]=ankle[j]
    }
    if(Math.abs(Math.sin(m.phase))<.89)continue
    const twist=hips.rotation.y+chest.rotation.y
    assert.ok(twist*hips.rotation.y<0)
    assert.ok(Math.abs(twist+head.rotation.y)<Math.abs(twist)*.4)
    const swing=wrists[0].getWorldPosition(v()).z-wrists[1].getWorldPosition(v()).z
    assert.ok(swing*(ankle[0].z-ankle[1].z)<-.17)
    swings++
  }
  assert.ok(contacts.every(n=>n>=4)&&swings>10)
})

test('a late indoor flip clears the floor in a tight turn and finishes feet first',t=>{
  const scene=sceneFor(t),nyx=createNyx(scene),s=createPlayer(),visits=installVisits(s)
  const roll=nyx.root.getObjectByName('Nyx somersault')
  const head=nyx.root.getObjectByName('Nyx head'),paw=nyx.root.getObjectByName('Nyx right paw')
  visits.enter(allShops[0])
  const dt=1/120
  let forwardTurn=false,inverted=false,recovered=false
  // Press again just before touchdown, turning against the tail swing.
  for(let i=0;i<96;i++){
    visits.step(dt,{move:forward((46-i)*.105),aim:v(0,0,1),bend:0,jump:i===0||i===48})
    if(i%2)continue
    nyx.animate(2*dt,7.74+i*dt,s)
    scene.updateMatrixWorld()
    assert.ok(nyx.root.position.equals(s.p)&&nyx.root.rotation.x===0)
    if(i<48){assert.equal(roll.rotation.x,0);continue}
    const up=v(0,1,0).applyQuaternion(roll.quaternion)
    if(up.z>.9)forwardTurn=true
    if(up.y<-.95&&forwardTurn)inverted=paw.getWorldPosition(v()).y>head.getWorldPosition(v()).y
    if(inverted&&roll.rotation.x===0&&!s.ground)recovered=true
    sampleSurface(head,p=>assert.ok(p.y>.2),47)
    assert.ok(nyx.tailTip.y>.5)
  }
  assert.ok(recovered&&s.ground)
  assert.equal(roll.position.length(),0)
  assert.ok(paw.getWorldPosition(v()).y<.1)
})

test('sky whales have clearance from the train, belfry and floating lagoon',t=>{
  const scene=sceneFor(t),update=whales(scene),player=createPlayer()
  const track=rail.getSpacedPoints(260)
  let gap=Infinity,bell=Infinity,highest=-Infinity
  for(let i=0;i<84;i++){
    update(tau/.062*i/84,player);scene.updateMatrixWorld()
    for(const body of scene.children){
      const near=track.filter(node=>node.distanceToSquared(body.position)<26**2)
      sampleSurface(body,q=>{
        if((q.x-37)**2+(q.z+14)**2<36**2)highest=Math.max(highest,q.y)
        bell=Math.min(bell,(q.x-12)**2+(q.z+68)**2,(q.x-17)**2+(q.z+65)**2)
        for(const node of near)gap=Math.min(gap,(q.x-node.x)**2+(q.z-node.z)**2)
      },2)
    }
  }
  assert.ok(Number.isFinite(gap)&&gap>2.5**2,'An appendage crossed the railway')
  assert.ok(bell>5**2,'A whale flew into the belfry')
  assert.ok(Number.isFinite(highest)&&highest<22.5,'A whale brushed the floating water')
})
