import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {latitudes} from './groom.js'
import {rgb,sweep,random} from './art.js'
import {v} from './motion.js'
import {canopyLight} from './canopy.js'

// Folded, hooded florets spiral down each raceme. Roots are sampled from
// the actual branch curve, including branches bent away from the koi path.
function raceme(){
  const rnd=random(3749)
  const stem=t=>v(.047*Math.sin(t*4),-t,.078*t*t)
  const geometry=[sweep([stem(0),stem(.32),stem(.7),stem(1)],[.013,.01,.006,.003],1,5,12,()=>rgb(0x638361))]
  for(let k=0;k<22;k++){
    const a=k*2.4,t=.058+.905*k/21,base=stem(t)
    const scale=(1.04-.63*t*t)*(.89+.29*rnd())
    const tint=rgb(0x8f4ac4).lerp(rgb(0xff9ac1),.52*t+.23*rnd())
    geometry.push(latitudes(4,7,(row,b)=>{
      const f=1-row
      const r=Math.sin(Math.PI*f),fold=.95+.15*Math.cos(3*b)
      const u=.078*r*Math.sin(b)*fold,w=.113*f+.072*r*Math.cos(b)*fold
      const delta=v(u*Math.cos(a)+w*Math.sin(a),-.142*f+.037*r*Math.cos(b),w*Math.cos(a)-u*Math.sin(a))
      const color=tint.clone().lerp(rgb(0xffedd5),.74*f*f).multiplyScalar(.76+.25*r)
      return [delta.multiplyScalar(scale).add(base),color]
    }))
  }
  return mergeGeometries(geometry)
}

export function wisteria(scene){
  const roots=[]
  function drape(points,scale,index){
    const branch=new T.CatmullRomCurve3(points)
    for(const f of [.46,.68,.88]){
      const p=branch.getPoint(f)
      const size=scale*(.82+.35*Math.cos(f*18+index))
      roots.push(new T.Matrix4().makeRotationY(index+f*7).scale(v(scale,size,scale)).setPosition(p))
    }
  }
  function bloom(){
    const clock={value:0}
    const silk=new T.MeshLambertMaterial({vertexColors:true,emissive:0x261023})
    silk.onBeforeCompile=shader=>{
      canopyLight(shader)
      shader.uniforms.gardenWind=clock
      shader.vertexShader='uniform float gardenWind;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float gust=1.61*gardenWind+instanceMatrix[3].x*.8+instanceMatrix[3].z*.74;
        transformed.xz+=position.y*position.y*vec2(.061*sin(gust),.038*cos(.75*gust));
      `)
    }
    const bunches=new T.InstancedMesh(raceme(),silk,roots.length)
    bunches.name='Wisteria · pearl drops'
    roots.forEach((m,i)=>bunches.setMatrixAt(i,m))
    bunches.receiveShadow=true
    bunches.computeBoundingSphere()
    bunches.boundingSphere.radius+=.27
    bunches.instanceMatrix.setUsage(T.DynamicDrawUsage)
    bunches.geometry.computeBoundingBox()
    const bounds=roots.map(m=>bunches.geometry.boundingBox.clone().applyMatrix4(m).expandByScalar(.27))
    const view=new T.Frustum(),clip=new T.Matrix4(),slots=roots.slice()
    scene.add(bunches)
    return (t,camera)=>{
      clock.value=t
      bunches.visible=bunches.boundingSphere.distanceToPoint(camera.position)<42
      if(!bunches.visible)return
      view.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
      let n=0,changed=false
      for(let i=0;i<roots.length;i++){
        if(!view.intersectsBox(bounds[i]))continue
        if(slots[n]!==roots[i]){
          slots[n]=roots[i];bunches.setMatrixAt(n,roots[i]);changed=true
        }
        n++
      }
      bunches.count=n
      if(changed)bunches.instanceMatrix.needsUpdate=true
    }
  }
  return {drape,bloom}
}
