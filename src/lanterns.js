import * as T from 'three'
import {rgb,radial} from './art.js'
import {elevation} from './land.js'

// The colour of shade lying on the ground.
export const dusk=0x110c29
// Every lamp keeps its own flame: two slow breaths, and now and then a dip
// for as long as a moth takes to cross the glass. The glow, the pool under it
// and the light it throws all follow the same figure, here for the lights and
// below for the shaders. One clock serves all fields.
export const flame={value:0}
export function flicker(x,z,t){
  const own=x*1.73+z*2.31,rate=.8+.5*(own*.37-Math.floor(own*.37))
  return 1+.042*Math.sin(t*1.5*rate+own)+.028*Math.sin(t*3.7*rate+own*1.9)
    -.17*Math.pow(.5+.5*Math.sin(t*.31*rate+own*3.1),24)
}
const flickering=`
uniform float lamplight;
float flicker(vec2 at){
  float own=dot(at,vec2(1.73,2.31)),rate=.8+.5*fract(own*.37);
  return 1.+.042*sin(lamplight*1.5*rate+own)+.028*sin(lamplight*3.7*rate+own*1.9)
    -.17*pow(.5+.5*sin(lamplight*.31*rate+own*3.1),24.);
}
`
// One batch of camera-facing light and one of pools on the ground. Keep
// moving or individually occluded lights (train, lighthouse, etc.) separate.
// The glows can sit in a parent of their own, to shine from farther away
// than the pools below them.
export function lanternField(scene,afar=scene){
  const blooms=[],pools=[]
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
    // A glow draws its own falloff and thins with distance by itself, since
    // added light can only be dimmed by the air and never tinted by it.
    const m=new T.MeshBasicMaterial({map:sprite?null:radial(true),transparent:true,depthWrite:false,fog:!sprite,
      blending:sprite?T.AdditiveBlending:T.NormalBlending})
    m.customProgramCacheKey=()=>sprite?'lantern':'pool'
    m.onBeforeCompile=shader=>{
      shader.uniforms.lamplight=flame
      shader.vertexShader=flickering+'attribute float density; varying float strength; varying vec2 ray;\n'+shader.vertexShader
        .replace('#include <project_vertex>',`
          strength=density${sprite?'*flicker(instanceMatrix[3].xz)':''};
          ray=position.xy*2.;
          ${sprite?`
            vec4 mvPosition=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
            float away=-mvPosition.z;
            // A far lamp blurs wide in the haze. A near one opens up before
            // the lens can pass through it.
            strength*=exp(-.0075*away)*smoothstep(.3,2.1,away);
            mvPosition.xy+=position.xy*instanceMatrix[0].x*(1.36+min(.6,.007*away));
            gl_Position=projectionMatrix*mvPosition;
          `:`
            #include <project_vertex>
          `}
        `)
      shader.fragmentShader='varying float strength; varying vec2 ray;\n'+shader.fragmentShader.replace('#include <color_fragment>',sprite?`
        #include <color_fragment>
        float r=length(ray);
        if(r>=1.)discard;
        // Hot at the wick, then a long soft skirt that ends in nothing.
        float core=exp(-34.*r*r),skirt=(1.-r)*(1.-r)/(1.+9.*r*r);
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.5+vec3(.58,.5,.4),core*.8);
        diffuseColor.a*=strength*(.62*core+.66*skirt);
      `:`
        #include <color_fragment>
        // Lamplight deepens as it thins across the ground. Shade does not.
        float warm=smoothstep(.12,.4,diffuseColor.r+diffuseColor.g),heart=1.-smoothstep(0.,.8,length(ray));
        diffuseColor.rgb=mix(diffuseColor.rgb,mix(diffuseColor.rgb*diffuseColor.rgb,diffuseColor.rgb*1.1+.04,heart),warm);
        diffuseColor.a*=strength*mix(1.,.72+.5*heart*heart,warm);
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
    return t=>flame.value=t
  }}
  return field
}
