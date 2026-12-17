import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {joint,mesh} from '../src/art.js'
import {v} from '../src/motion.js'
import {footSolver,bindHem,bindSpine} from '../src/nyx.js'
import {legRig} from '../src/tailoring.js'

test('both paws stay planted through idle sway and landing compression',()=>{
  const body=new T.Group(),plant=footSolver(body)
  for(const s of [-1,1]){
    const rig=legRig(body,s),{paw}=rig
    for(const drop of [-.006,0,.01,.04,.08]){
      body.rotation.set(Math.max(drop,0),.12,-.039)
      body.position.y=.006-drop
      body.scale.y=1-Math.max(drop,0)*.5
      plant(rig,-.063*s,0,.094,0,0,0,0,1,0)
      const ankle=paw.getWorldPosition(v())
      assert.ok(ankle.distanceTo(v(.245*s,.078,-.063*s))<1e-6)
      const up=v(0,1,0).applyQuaternion(paw.getWorldQuaternion(new T.Quaternion()))
      assert.ok(up.y>.999)
    }
  }
})
test('the vest blends between the anchored belt and turning shoulders',()=>{
  const body=new T.Group(),head=joint(body,0,1.66,0),arm=joint(body,.25,1.24,0)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute([.22,.86,0, .22,1,0, .22,1.24,0],3))
  mesh(body,g,0x312645)
  const chest=bindSpine(body,head,[{arm}])
  const vest=body.children.find(m=>m.isSkinnedMesh)
  assert.equal(arm.parent,chest)
  body.position.set(17,4,1);body.rotation.set(.43,-.73,.13)
  chest.rotation.y=.5
  body.updateMatrixWorld(true)
  const at=i=>vest.getVertexPosition(i,v())
  assert.ok(at(0).distanceTo(v(.22,.86,0))<1e-6)
  assert.ok(at(1).z<-.03&&at(1).z>at(2).z+.02)
  assert.ok(at(2).distanceTo(v(.22*Math.cos(.5),1.24,-.22*Math.sin(.5)))<1e-6)
})
test('waist stays attached and hem bends in a moving parent frame',()=>{
  const body=new T.Group(),panel=joint(body,.134,.876,0)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute([0,0,.19, .2,-.6,.1, .12,-.18,.11],3))
  mesh(panel,g,0x332233)
  const {swing,hem}=bindHem(panel)
  const skirt=panel.children.find(m=>m.isSkinnedMesh)
  body.position.set(2,11,-4)
  body.rotation.set(.1,.32,-.1)
  swing.rotation.x=.28;hem.rotation.x=.11
  body.updateMatrixWorld(true)
  const at=i=>skirt.getVertexPosition(i,v())
  assert.ok(at(0).distanceTo(v(0,0,.19))<1e-6)
  assert.ok(at(1).z<-.08)
  for(let i=0;i<3;i++){
    const weight=new T.Vector4().fromBufferAttribute(g.attributes.skinWeight,i)
    assert.ok(Math.abs(weight.x+weight.y+weight.z-1)<1e-6)
  }
})
