import * as T from 'three'
import {rgb,radial} from './art.js'
import {elevation} from './land.js'

// The colour of shade lying on the ground.
export const dusk=0x110c29
// One batch of camera-facing light and one of pools on the ground. Keep
// moving or individually occluded lights (train, lighthouse, etc.) separate.
// The glows can sit in a parent of their own, to shine from farther away
// than the pools below them.
export function lanternField(scene,afar=scene){
  const time={value:0},blooms=[],pools=[]
  function light(x,y,z,size,col,opacity=.6){
    blooms.push({x,y,z,w:size,h:size,col,opacity})
  }
  function pool(x,y,z,w,h,opacity=.68,col=dusk){
    pools.push({x,y:y+.02,z,w,h,col,opacity})
  }
  function build(entries,sprite){
    const plane=new T.PlaneGeometry(1,1)
    const alpha=new T.InstancedBufferAttribute(Float32Array.from(entries,it=>it.opacity),1)
    plane.setAttribute('density',alpha)
    const m=new T.MeshBasicMaterial({map:radial(!sprite),transparent:true,depthWrite:false,
      blending:sprite?T.AdditiveBlending:T.NormalBlending})
    m.customProgramCacheKey=()=>sprite?'lantern':'pool'
    m.onBeforeCompile=shader=>{
      shader.uniforms.lamplight=time
      shader.vertexShader='uniform float lamplight; attribute float density; varying float strength;\n'+shader.vertexShader
        .replace('#include <project_vertex>',`
          strength=density;
          ${sprite?`
            vec4 mvPosition=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
            float t=lamplight*1.517+instanceMatrix[3].x+instanceMatrix[3].z;
            strength*=.951+.059*sin(t)+.032*cos(t*2.4);
            mvPosition.xy+=position.xy*instanceMatrix[0].x;
            gl_Position=projectionMatrix*mvPosition;
          `:`
            #include <project_vertex>
          `}
        `)
      shader.fragmentShader='varying float strength;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        diffuseColor.a*=strength;
      `)
    }
    const obj=new T.InstancedMesh(plane,m,entries.length)
    const dummy=new T.Object3D(),norm=new T.Vector3(),front=new T.Vector3(0,0,1)
    entries.forEach(({x,y,z,w,h,col},i)=>{
      dummy.position.set(x,y,z)
      dummy.scale.set(w,h,1)
      if(!sprite){
        const a=elevation(x-.3,z)-elevation(x+.3,z),b=elevation(x,z-.3)-elevation(x,z+.3)
        dummy.quaternion.setFromUnitVectors(front,norm.set(a,.6,b).normalize())
      }
      dummy.updateMatrix()
      obj.setMatrixAt(i,dummy.matrix)
      obj.setColorAt(i,rgb(col))
    })
    obj.renderOrder=sprite?2:-1
    ;(sprite?afar:scene).add(obj)
    return obj
  }
  // Whatever grows in a pool takes its tint, so each pool is handed out as
  // it is drawn. A pool leans with its slope: on the plan it has a middle,
  // two axes that measure a point to 1 at its rim, and a farthest reach,
  // kept squared.
  function survey(batch){
    const m=new T.Matrix4(),{density}=batch.geometry.attributes
    return Array.from({length:batch.count},(_,i)=>{
      const tint=new T.Color()
      batch.getMatrixAt(i,m);batch.getColorAt(i,tint)
      const [ax,,az,,bx,,bz,,,,,,x,,z]=m.elements,k=2/(ax*bz-bx*az)
      return {x,z,across:[bz*k,-bx*k],along:[-az*k,ax*k],reach:.25*(ax*ax+az*az+bx*bx+bz*bz)+1e-6,
        tint,strength:density.getX(i)}
    })
  }
  const field={light,pool,finish(){
    build(blooms,true)
    field.pools=survey(build(pools,false))
    return t=>time.value=t
  }}
  return field
}
