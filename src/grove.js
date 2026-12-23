import * as T from 'three'
import {canopyLight} from './canopy.js'
import {stirSource,intoLeaf,windy,lensFade} from './wind.js'
import {random,rgb} from './art.js'
import {tau} from './motion.js'
import {elevation} from './land.js'
import flora from '../assets/botanical.png'
import slate from '../assets/slate.png'

let pavement
export function paving(){
  if(pavement)return pavement
  const map=pavement=new T.TextureLoader().load(slate)
  map.colorSpace=T.SRGBColorSpace
  map.wrapT=map.wrapS=T.MirroredRepeatWrapping
  map.anisotropy=8
  return map
}

// Paving uses the same slate texture and UVs for colour and height.
// Reuse the filtered centre sample for Three's forward bump gradient. A
// ground that is part grass hands in what it does to that gradient: under
// the inlay, to the slate alone, or over the finished surface. It can also
// say where its slate shows at all, and spare itself both reads elsewhere.
export function pavingRelief(shader,{under='',over='',shown=''}){
  const slope=shown?`vec2 slope=vec2(0.);
    if(${shown})slope=bumpScale*vec2(textureGrad(map,vMapUv+dx,dx,dy).r,textureGrad(map,vMapUv+dy,dx,dy).r)-h;`:
    'vec2 slope=bumpScale*vec2(texture2D(map,vMapUv+dx).r,texture2D(map,vMapUv+dy).r)-h;'
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
    vec2 dx=dFdx(vMapUv),dy=dFdy(vMapUv);
    float h=bumpScale*sampledDiffuseColor.r;
    ${slope}
    ${under}
    // Keep the metal smooth over the slate and bevel the engraved edges.
    slope*=1.-.86*max(foil,seat);
    slope+=vec2(dFdx(relief),dFdy(relief))*(1.-smoothstep(.023,.087,feather));
    roughnessFactor=mix(roughnessFactor,.29,foil);
    metalnessFactor=mix(metalnessFactor,.56,foil);
    ${over}
    normal=perturbNormalArb(-vViewPosition,normal,slope,faceDirection);
  `)
}

// Each spray is a grid of five by six cells over its picture. These hold no
// visible leaf within sixteen texels, counting along the rows from the top.
export const bareCells=[[20,24,25,26,28,29],[29],[4],[]]
function trim(g,bare){
  g.setIndex(Array.from(g.index.array).filter((_,i)=>!bare.includes(Math.floor(i/6))))
}

// Bent, crossed sprays at fixed world orientations keep the canopy dimensional
// as the camera moves. Only the free end responds to the wind field.
export function grove(scene){
  const map=new T.TextureLoader().load(flora)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  const rnd=random(4588),queue=[[],[],[],[]]
  const dummy=new T.Object3D()
  function put(id,x,y,z,w,h,yaw,lean,roll,color,brightness){
    dummy.position.set(x,y,z)
    dummy.rotation.set(lean,yaw,roll,'YXZ');dummy.scale.set(w,h,w)
    dummy.updateMatrix()
    queue[id].push([dummy.matrix.clone(),rgb(color).multiplyScalar(brightness)])
  }
  // Every spray is dealt from one stream, in the order the world is planted.
  // A later planting brings its own, and the rest keep the hand they had.
  function bush(x,y,z,s,chance=rnd){
    const dir=chance()*tau,heads=chance()<.43?2:3
    const onGround=Math.abs(y-elevation(x,z))<.01
    for(let i=0;i<5;i++){
      const a=dir+i*2.4,h=s*(.49+chance()*.37),r=s*(i<3?.084:.159)
      // Keep the sprays together at their roots. Raised planters and pond
      // edges have their own support height, independent of the hillside.
      const u=x+Math.sin(a)*r,w=z+Math.cos(a)*r,floor=onGround?elevation(u,w):y
      put(i<3?heads:1,u,floor-.084*h-.016,w,h*(1.13+.31*chance()),h,a,(i<3?.09:.36)+.28*chance(),chance()*.31-.155,
        i%2?0xffcbea:0xe5ddff,.78+chance()*.81)
    }
  }
  // A shrub that finds no room is dealt its hand all the same and planted
  // nowhere, so that every spray after it stays as it was.
  function pass(){
    const kept=queue.map(q=>q.length)
    bush(0,0,0,1)
    queue.forEach((q,i)=>q.length=kept[i])
  }
  function bough(x,y,z,s,length){
    const dir=rnd()*tau
    for(let i=0;i<3;i++){
      const a=dir+i*2.29
      put(1,x,y,z,s*1.69,s*(.85+.55*rnd()),a,.61+rnd()*.69,.15,0xb2b3c9,.76+rnd()*.52)
    }
    if(rnd()<.68){
      for(let i=0;i<2;i++){
        const a=dir+i*1.61
        put(0,x,y+.15*s,z,s*(.58+.436*rnd()),s*length*(.78+rnd()*.33),a,.01+rnd()*.24,rnd()*.17-.085,
          i?0xffb5cd:0xd3beff,.89+rnd()*.83)
      }
    }
  }
  function vine(x,y,z,yaw,scale){
    for(let i=0;i<6;i++){
      const offset=(rnd()-.5)*1.05*scale
      put(i===1?0:1,x+Math.cos(yaw)*offset,y+.16,z-Math.sin(yaw)*offset,.56*scale,(.7+rnd()*1.55)*scale,
        yaw+rnd()-.5,.088,rnd()*.36-.18,i===1?0xeea9fa:0x7eaa8c,1)
      // The green sprays normally grow up. Turn this one over at the ledge.
      if(i!==1)queue[1].at(-1)[0].multiply(new T.Matrix4().makeRotationZ(Math.PI))
    }
  }
  // A window box stands three flower sprays along its sill: foxgloves for a
  // warm trade, hydrangeas for a cool one. Each faces the house and leans
  // out, so its curl brings it upright again and the flowers show from the
  // street and from above. Its own stream leaves the beds alone.
  const sillRnd=random(9127)
  function box(x,y,z,yaw,tint){
    const dx=Math.cos(yaw),dz=-Math.sin(yaw),back=yaw+Math.PI,warm=tint>>16>(tint&255)
    for(let i=-1;i<=1;i++){
      const h=(i?.4:.43)+sillRnd()*.16,u=i*.2,o=i?.2:.13
      put(warm?3:2,x+dx*u-dz*o,y-.084*h-.016,z+dz*u+dx*o,h*(1+.15*sillRnd()),h,back-i*.2+sillRnd()*.3-.15,
        (i?-.18:-.06)-.14*sillRnd(),sillRnd()*.3-.15,warm||i?0xffcbea:0xe5ddff,.8+sillRnd()*.6)
    }
    // Leaves stand behind the flowers, and one sprig trails over the lip.
    const k=sillRnd()*.1-.05,h=.4+.14*sillRnd()
    put(1,x+dx*k-dz*.06,y-.084*h-.016,z+dz*k+dx*.06,h*1.2,h,back+k*3,-.1-.1*sillRnd(),sillRnd()*.3-.15,0xe5ddff,.8+sillRnd()*.3)
    const t=sillRnd()-.5,w=.42+.12*sillRnd(),e=t*(.88-w)
    put(1,x+dx*e-dz*.22,y+.1,z+dz*e+dx*.22,w,.28+.05*sillRnd(),yaw+sillRnd()*.3-.15,-.55-.2*sillRnd(),sillRnd()*.2-.1,0x7eaa8c,1)
    queue[1].at(-1)[0].multiply(new T.Matrix4().makeRotationZ(Math.PI))
  }
  function build(){
    queue.forEach((entries,id)=>{
      const g=new T.PlaneGeometry(1,1,5,6)
      const {position:p,uv}=g.attributes
      const weights=[]
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),y=p.getY(i),f=id===0?.5-y:y+.5
        if(id>=2)p.setX(i,x*(.66+.34*Math.sin(f*2.46)))
        p.setY(i,id===0?-f:f)
        const cup=id<2?.53:.18+.69*f
        p.setZ(i,.23*f*f-cup*x*x+.031*f*Math.sin(x*12+f*4))
        uv.setXY(i,(id%2+uv.getX(i)*.978+.011)*.5,((id<2?1:0)+uv.getY(i)*.978+.011)*.5)
        weights.push(f)
      }
      g.setAttribute('bend',new T.Float32BufferAttribute(weights,1))
      g.computeVertexNormals()
      trim(g,bareCells[id])
      const mat=new T.MeshLambertMaterial({map,alphaTest:.58,alphaToCoverage:true,side:T.DoubleSide})
      mat.customProgramCacheKey=()=>id===0?'tassels':'sprays'
      mat.onBeforeCompile=shader=>{
        canopyLight(shader)
        windy(shader)
        lensFade(shader,.35,1.15)
        shader.vertexShader='attribute float bend; varying float lightFactor;varying vec2 tassel;\n'+stirSource+intoLeaf+shader.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          vec3 pivot=instanceMatrix[3].xyz;
          float reach=length(instanceMatrix[1].xyz);
          // The free end trails the rest of the spray, so a gust runs along it.
          vec2 blown=breeze(pivot.xz,bend*${id===0?'1.3+pivot.y*.2':'.5'});
          transformed+=intoLeaf(instanceMatrix,(vec3(blown.x,0.,blown.y)*${id===0?'.92':'1.05'}+stir(pivot,1.))*bend*bend*min(reach,1.6));
          lightFactor=.28+.91*smoothstep(.04,.86,bend);
          // Every tassel of a tree is dyed a little differently.
          tassel=vec2(bend,fract(dot(pivot.xz,vec2(.731,1.193))));
        `)
        shader.fragmentShader='varying float lightFactor;varying vec2 tassel;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
          #if NUM_DIR_LIGHTS > 0
            // Leaves and petals between the eye and the low sun are lit through.
            vec3 sunward=directionalLights[0].direction;
            float behind=max(0.,-dot(normalize(vViewPosition),sunward));
            outgoingLight+=diffuseColor.rgb*directionalLights[0].color*(.1*max(0.,-dot(normal,sunward))+.16*behind*behind);
          #endif
          ${id===0?`
            // The oldest flowers, at the top, have deepened to violet. The
            // young ones below them are still pink, with pale buds at the tip.
            float flower=smoothstep(.02,.16,diffuseColor.b-diffuseColor.g);
            vec3 dye=mix(mix(vec3(.62,.6,1.24),vec3(1.12,.84,1.1),smoothstep(.12,.62,tassel.x)),vec3(1.42,1.16,1.12),smoothstep(.62,1.,tassel.x));
            dye*=mix(vec3(.86,.93,1.13),vec3(1.16,.98,.93),tassel.y);
            outgoingLight*=mix(vec3(1.),dye,flower);
          `:''}
          outgoingLight=outgoingLight*.78+diffuseColor.rgb*lightFactor*vec3(.35,.29,.48);
          #include <opaque_fragment>`)
      }
      const m=new T.InstancedMesh(g,mat,entries.length)
      m.receiveShadow=true
      // Leaves are costly to light. Draw them after the solid things that
      // often stand in front, and ahead of the ground they cover.
      m.renderOrder=4
      entries.forEach(([matrix,col],i)=>{m.setMatrixAt(i,matrix);m.setColorAt(i,col)})
      scene.add(m)
    })
  }
  return {build,bush,pass,box,bough,vine,map}
}
