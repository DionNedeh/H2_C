import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {flatScene} from '../src/flat-scene.js'

// Something like a paper bird of the cities: a short body with a long tail,
// which shrinks to nothing far away and grows again as Nyx comes near.
function bird(){
  const scene=new T.Scene(),root=new T.Group(),shape=new T.BoxGeometry(.2,.2,.2),paper=new T.MeshBasicMaterial()
  for(let i=0;i<6;i++){
    const bead=new T.Mesh(shape,paper)
    bead.position.x=-.5*i;bead.castShadow=true
    root.add(bead)
  }
  root.position.z=-20
  scene.add(root)
  const camera=new T.PerspectiveCamera(50,1,.1,100)
  const flat=flatScene(scene)
  const look=yaw=>{
    camera.rotation.y=yaw;camera.updateMatrixWorld()
    flat.look(camera,null,false);scene.updateMatrixWorld()
    let drawn=0
    flat.render({render(s){for(const o of s.children)if(o.isMesh)drawn++}},camera)
    return drawn
  }
  // What Three would draw of it, from places worked out afresh.
  const frustum=new T.Frustum(),clip=new T.Matrix4(),ball=new T.Sphere(),at=new T.Matrix4()
  shape.computeBoundingSphere()
  const due=()=>{
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    root.updateMatrix()
    return root.children.filter(o=>{
      o.updateMatrix()
      return frustum.intersectsSphere(ball.copy(shape.boundingSphere).applyMatrix4(at.multiplyMatrices(root.matrix,o.matrix)))
    }).length
  }
  return {root,look,due}
}

test('a branch that grew while nobody looked comes into view with all its parts',()=>{
  for(const small of [0,1e-9,.02,.3]){
    const {root,look,due}=bird()
    // Seen once while it is small, then behind the camera as it grows.
    root.scale.setScalar(small);look(0);look(Math.PI)
    for(let k=1;k<=10;k++){root.scale.setScalar(small+(1-small)*k/10);look(Math.PI)}
    let partly=0
    for(let k=0;k<=400;k++){
      const drawn=look(Math.PI*(1-k/400)),right=due()
      assert.ok(drawn>=right,`${right-drawn} parts missing from ${small}`)
      partly+=right>0&&right<6
    }
    assert.ok(partly>5,'it came in from the edge')
    assert.equal(look(0),6)
  }
})

test('a branch pulled out along one side is seen as far as it was pulled',()=>{
  // Thinner in one direction and longer in another, with the long side as the
  // smaller number at first.
  for(const [from,to] of [[[.1,1,1],[1,1,1]],[[1,1.6,1.6],[1,.03,.03]]]){
    const {root,look,due}=bird()
    root.scale.set(...from);look(0);look(Math.PI)
    root.scale.set(...to)
    for(let k=0;k<=400;k++){
      const drawn=look(Math.PI*(1-k/400)),right=due()
      assert.ok(drawn>=right,`${right-drawn} parts missing at ${to}`)
    }
    assert.equal(look(0),6)
  }
})

test('a branch that swells and shrinks all the while still goes to sleep',()=>{
  const {root,look}=bird(),bead=root.children[5],stood=()=>bead.matrixWorld.elements.join()
  look(0)
  for(let k=0;k<2000;k++){root.scale.setScalar(1+.2*Math.sin(k));look(Math.PI)}
  // Asleep, its parts are left where they were until somebody looks.
  const before=stood()
  bead.position.x-=1;look(Math.PI)
  assert.equal(stood(),before)
  look(0)
  assert.notEqual(stood(),before)
})
