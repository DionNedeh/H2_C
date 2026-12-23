import * as T from 'three'
import {rgb} from './art.js'
import {localLights} from './lamplight.js'

// Small notes that come loose from the paper birds. Each is one sheet with a
// crease and a wax seal, and it bends as it falls. All share a single draw.
function sheet(){
  const g=new T.PlaneGeometry(.2,.14,6,4).rotateX(-Math.PI/2),p=g.attributes.position,colors=[]
  for(let i=0;i<p.count;i++){
    const x=p.getX(i)/.1,z=p.getZ(i)/.07,edge=Math.max(Math.abs(x),Math.abs(z))>.99
    colors.push(...rgb(edge?0xf2ab5c:Math.hypot(x,z)<.2?0xc23a4c:0xfff0cd).toArray())
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  return g
}
export function loosePages(count){
  const clock={value:0}
  const paper=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.68,emissive:0x4a3220})
  paper.onBeforeCompile=shader=>{
    localLights(shader)
    shader.uniforms.clock=clock
    // Two bends at right angles, never in step, so the sheet cups the air.
    shader.vertexShader='uniform float clock;\n'+shader.vertexShader
      .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
        float lot=dot(instanceMatrix[3].xyz,vec3(1.7,.6,2.3))+float(gl_InstanceID)*2.4;
        float cup=3.1*sin(clock*3.3+lot),wave=.012*sin(clock*7.1+lot-24.*position.x);
        objectNormal=normalize(vec3(-2.*cup*position.x+.29*cos(clock*7.1+lot-24.*position.x),1.,-1.4*cup*position.z));`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        transformed.y+=cup*(position.x*position.x+.7*position.z*position.z)+wave;`)
  }
  const pages=new T.InstancedMesh(sheet(),paper,count),dummy=new T.Object3D()
  pages.name='Loose pages'
  pages.frustumCulled=false
  dummy.rotation.order='YXZ'
  for(let i=0;i<count;i++)pages.setMatrixAt(i,dummy.matrix.makeScale(0,0,0))
  const hide=new T.Matrix4().makeScale(0,0,0)
  return {pages,
    // Rock from side to side like a leaf: a page tips toward the way it is
    // sliding, stalls, and slides back. `f` runs from 0 to 1 over its life.
    fall(i,from,age,f,seed){
      if(f<=0||f>=1){pages.setMatrixAt(i,hide);return}
      const swing=age*2.6+seed,wide=.34*Math.min(1,age*1.4),a=seed*2.4
      const slide=wide*Math.sin(swing),tip=Math.cos(swing)
      dummy.position.set(from.x+slide*Math.cos(a),from.y-.36*age-.1*age*Math.abs(tip)-.05*Math.min(1,age),from.z-slide*Math.sin(a))
      dummy.rotation.set(.34*Math.sin(swing*.7+1),a+.5*age,-.85*tip*Math.min(1,age*1.4))
      dummy.scale.setScalar(Math.min(1,f*9)*Math.min(1,(1-f)*4))
      dummy.updateMatrix();pages.setMatrixAt(i,dummy.matrix)
    },
    show(t){clock.value=t%600;pages.instanceMatrix.needsUpdate=true}
  }
}
