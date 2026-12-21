// A repeatable CPU census of the outdoor meshes selected for the main
// camera. It excludes the player, sprites, points and extra render passes.
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import * as T from 'three'
import {createPlayer,v} from '../src/motion.js'
import {installVisits} from '../src/visits.js'
import {newJournal} from '../src/progress.js'
import {prepareDraws,checkFixed} from '../src/rendering.js'
import {lighting} from '../src/light.js'

// Build the actual gardens without a browser. Atlas painting and image
// decoding cannot affect the positions, indices or bounding volumes.
registerHooks({
  load(url,context,next){
    if(url.endsWith('.png'))return {format:'module',source:'export default ""',shortCircuit:true}
    return next(url,context)
  }
})
const brush=new Proxy({measureText:s=>({width:s.length*8.75})},{get:(o,k)=>o[k]??(()=>brush)})
globalThis.document={createElement:()=>({getContext:()=>brush})}
T.TextureLoader.prototype.load=()=>new T.Texture()
const {createGarden}=await import('../src/garden.js')
const garden=new T.Group(),draw=createGarden(garden),s=createPlayer()
installVisits(s)
s.journal=newJournal()
prepareDraws(garden)
const lights=lighting(new T.Scene())
const eye=new T.PerspectiveCamera(56,670/440,.075,418)
const view=new T.Frustum(),clip=new T.Matrix4(),matrix=new T.Matrix4()
const stops=[
  ['Quay',107,-10,Math.PI,.81],['Pond',-1.7,6,-2.6,.65],
  ['Court',5,-135,Math.PI,.91],['Lake',-20,-27,1.7,.2],
  ['Orrery',6,-2,.62,.46],['Belfry',17,-64,-1,.38],
  ['Wisteria',1,6,-1.1,.26],['Market',-14,-46,1.3,.22],
  ['Wharf',34,-9,-.4,.22],['Brasswick station',81,-5,.9,.35],
  ['Glass Landing',3,-114,-2,.3],['Reef',-14,-142,-2.2,.19],
  ['Orchard',121,-26,1.7,.52],['Lagoon',27,-11,.3,.68],
  ['Inn',-13,-32,2.1,.33],['Garden',0,10,Math.PI,.33]
]

function census(){
  let meshes=0,triangles=0
  garden.traverseVisible(o=>{
    if(!o.isMesh||!o.layers.test(eye.layers)||o.frustumCulled&&!view.intersectsObject(o))return
    const g=o.geometry,{start,count}=g.drawRange
    const length=g.index?.count??g.attributes.position.count
    const n=Math.min(length-start,count)
    assert.ok(n>=0&&n%3===0&&o.matrixWorld.elements.every(Number.isFinite),o.name)
    if(o.isInstancedMesh){
      assert.ok(o.count>=0&&o.count<=o.instanceMatrix.count,o.name)
      for(let i=0;i<o.count;i++){
        o.getMatrixAt(i,matrix)
        assert.ok(matrix.elements.every(Number.isFinite),o.name)
      }
      if(!o.count)return
    }
    if(!n)return
    meshes++
    triangles+=n/3*(o.count??1)
  })
  assert.ok(meshes>0&&triangles>0)
  return {meshes,triangles}
}

const rows=stops.map(([location])=>({location}))
for(const high of [false,true]){
  garden.userData.reduced=!high
  for(const [i,[,x,z,yaw,pitch]] of stops.entries()){
    s.restore(x,z,yaw)
    const dir=v(Math.sin(yaw),0,Math.cos(yaw))
    const center=s.p.clone().add(v(0,1.2,0))
    eye.position.copy(center).addScaledVector(dir,-6*Math.cos(pitch))
    eye.position.y+=6*Math.sin(pitch)
    eye.lookAt(center.addScaledVector(dir,1.2))
    eye.updateMatrixWorld()
    view.setFromProjectionMatrix(clip.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse))
    const sun=lights.prepareSun(s.p,false,high,eye)
    for(let k=0;k<8;k++){
      draw((high?stops.length:0)+i+k/60,eye,s,sun)
      garden.updateMatrixWorld()
    }
    checkFixed(garden)
    const {meshes,triangles}=census(),mode=high?'High':'Light'
    rows[i][mode+' meshes']=meshes
    rows[i][mode+' triangles']=triangles
  }
}
const mean={location:'Mean'}
for(const key of Object.keys(rows[0]).slice(1)){
  mean[key]=Math.round(rows.reduce((n,r)=>n+r[key],0)/rows.length)
}
console.table([...rows,mean])
