import * as T from 'three'
import {enableShadowLayer,fixed,pointScale,sceneScale} from './rendering.js'
import {createBloom} from './bloom.js'
import {boundLights,lampPool,solidShadow,sunDepth} from './lamplight.js'
import {roomCast} from './resident-framing.js'
import {SunView} from './sun-view.js'
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js'

// How far the shadow map can slide along one level axis, across the light,
// without uncovering anything in view. The trailing edge of the span never
// passes the edge of the picture, so this only ever trades ground behind
// the camera for ground ahead of it.
const edge=new T.Vector3()
export function viewSlide(camera,p,axis,span,depth=60){
  const h=Math.tan(T.MathUtils.degToRad(camera.fov/2))/camera.zoom*depth,w=h*camera.aspect
  let lo=edge.setFromMatrixPosition(camera.matrixWorld).sub(p).dot(axis),hi=lo
  for(const sx of [-1,1])for(const sy of [-1,1]){
    const t=edge.set(sx*w,sy*h,-depth).applyMatrix4(camera.matrixWorld).sub(p).dot(axis)
    lo=Math.min(lo,t);hi=Math.max(hi,t)
  }
  if(lo>-span&&hi>span)return Math.min(lo+span,hi-span)
  if(hi<span&&lo<-span)return Math.max(hi-span,lo+span)
  return 0
}

export function lighting(scene){
  const hemi=new T.HemisphereLight(0xbad3ff,0x825097,.63)
  scene.add(hemi)
  const sun=new T.DirectionalLight(0xffc6ae,2.46)
  sun.position.set(-14,18,-18)
  scene.add(sun,sun.target)
  sun.castShadow=true
  Object.assign(sun.shadow.camera,{near:.5,far:76,left:-19,right:19,bottom:-19,top:19})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(2048,2048)
  sun.shadow.bias=-.00027;sun.shadow.normalBias=.028
  const receivers=new SunView(sun.shadow)
  sun.shadow.getFrustum=()=>receivers
  const rim=new T.DirectionalLight(0x758aff,.76)
  rim.position.set(6,5,9);scene.add(rim)
  const aura=new T.PointLight(0xffdbbd,4.1,4.2),back=new T.PointLight(0xc865ff,6.7,4.2)
  scene.add(aura,back)
  // Limit local lights to a small pool. Fade at the edge of their coverage.
  const lamps=Array.from({length:6},()=>{
    const l=new T.PointLight(0xff9948,0,4.8)
    scene.add(l)
    return l
  })
  const locals=[aura,back,...lamps]
  // The mirror has the same light layout, but no local illumination.
  // This keeps the lighting program stable across alternating cameras.
  for(const _ of locals){
    const dark=new T.PointLight(0,0)
    dark.layers.set(2);dark.position.set(0,-1000,0);scene.add(fixed(dark))
  }
  const nearby=lampPool(lamps.length)
  const target=new T.WebGLRenderTarget(1,1,{samples:4,type:T.HalfFloatType,resolveDepthBuffer:false})
  const bloom=createBloom()
  const material=new T.ShaderMaterial({
    depthTest:false,depthWrite:false,
    uniforms:{dither:{value:false},image:{value:target.texture},bloom:{value:bloom.texture},
      stretch:{value:false},imageSize:{value:new T.Vector2(1,1)}},
    vertexShader:'varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`varying vec2 coord;uniform sampler2D image,bloom;uniform bool dither,stretch;uniform vec2 imageSize;
    // A Catmull-Rom enlargement. Linear filtering folds its sixteen reads
    // into nine. It keeps more of the fine detail than the browser would.
    vec3 sharp(vec2 uv){
      vec2 p=uv*imageSize,c=floor(p-.5)+.5,f=p-c;
      vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f);
      vec2 w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2;
      vec2 a=(c-1.)/imageSize,b=(c+w2/w)/imageSize,d=(c+2.)/imageSize;
      vec3 sum=
        (texture2D(image,a).rgb*w0.x+texture2D(image,vec2(b.x,a.y)).rgb*w.x+texture2D(image,vec2(d.x,a.y)).rgb*w3.x)*w0.y+
        (texture2D(image,vec2(a.x,b.y)).rgb*w0.x+texture2D(image,b).rgb*w.x+texture2D(image,vec2(d.x,b.y)).rgb*w3.x)*w.y+
        (texture2D(image,vec2(a.x,d.y)).rgb*w0.x+texture2D(image,vec2(b.x,d.y)).rgb*w.x+texture2D(image,d).rgb*w3.x)*w3.y;
      // Stay within the four nearest pixels, so bright lamps gain no dark rings.
      ivec2 last=ivec2(imageSize)-1,q=clamp(ivec2(c-.5),ivec2(0),last),r=min(q+1,last);
      vec3 s=texelFetch(image,q,0).rgb,t=texelFetch(image,ivec2(r.x,q.y),0).rgb;
      vec3 u=texelFetch(image,ivec2(q.x,r.y),0).rgb,v=texelFetch(image,r,0).rgb;
      return clamp(sum,min(min(s,t),min(u,v)),max(max(s,t),max(u,v)));
    }
    void main(){
      vec4 glow=texture2D(bloom,coord);
      vec3 c=(stretch?sharp(coord):texture2D(image,coord).rgb)+glow.rgb*glow.a;
      float v=length(coord-.5);
      c*=1.09-smoothstep(.24,.77,v)*.55;
      c=pow(max(c,vec3(0.)),vec3(1.13,1.08,1.06));
      c=c*(1.+.25*c)/(1.+.46*c+.17*c*c);
      c+=vec3(.001,.001,.003);
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
      if(dither){
        float grain=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        gl_FragColor.rgb+=(grain-.5)/255.;
      }
    }`
  })
  const quad=new FullScreenQuad(material)
  for(const light of [sun,hemi,rim])light.layers.enable(2)
  const size=new T.Vector2()
  // A depth texture that compares while it filters. The colour output stays
  // for any material that keeps Three's own shadow lookup.
  function shadowTarget(){
    const {x,y}=sun.shadow.mapSize,depth=new T.DepthTexture(x,y,T.UnsignedIntType)
    depth.compareFunction=T.LessEqualCompare
    depth.minFilter=depth.magFilter=T.LinearFilter
    sunDepth.value=depth
    return new T.WebGLRenderTarget(x,y,{minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthTexture:depth})
  }
  function freeShadow(){
    sun.shadow.map?.dispose()
    sun.shadow.map=sunDepth.value=null
  }
  // High draws the scene at a share of the canvas and enlarges it in the
  // grade. Light draws straight to the canvas.
  function resize(renderer,high,dither,scale=1){
    const {uniforms}=material
    uniforms.dither.value=dither
    renderer.shadowMap.enabled=high
    renderer.shadowMap.type=T.PCFSoftShadowMap
    renderer.getDrawingBufferSize(size)
    // Only High uses the HDR buffers. Release their storage on Light.
    target.setSize(high?Math.max(1,Math.floor(size.x*scale)):1,high?Math.max(1,Math.floor(size.y*scale)):1)
    uniforms.imageSize.value.set(target.width,target.height)
    uniforms.stretch.value=high&&(target.width!==size.x||target.height!==size.y)
    pointScale.value=(high?target.height:size.y)/1080
    sceneScale.value=high?target.height/size.y:1
    bloom.setSize(Math.max(1,Math.floor(target.width*.67)),Math.max(1,Math.floor(target.height*.67)))
    sun.castShadow=high
    // Disabling shadows alone keeps the 2048² colour and depth targets.
    if(!high)freeShadow()
    else{
      if(!sun.shadow.map){
        sun.shadow.map=shadowTarget()
        drawn=false
      }
      // The lake can read the map before the first shadow pass draws it.
      // A context that was lost and came back needs it made once more.
      renderer.initRenderTarget?.(sun.shadow.map)
    }
  }
  const amber=new T.Color(0xffac71),lagoon=new T.Color(0x83ecff),peach=new T.Color(0xffb4af)
  const away=new T.Vector3(),ax=new T.Vector3(),ay=new T.Vector3(),az=new T.Vector3()
  let lastRoom=false
  // Pass the actual directional-light frustum to the scenery before
  // packing the depth instances. The mirror pass never casts shadows.
  function prepareSun(p,inside,high,camera){
    const span=inside?9.3:19
    if(lastRoom!==inside){
      Object.assign(sun.shadow.camera,{left:-span,right:span,top:span,bottom:-span})
      sun.shadow.camera.updateProjectionMatrix()
      lastRoom=inside
    }
    const west=inside?0:T.MathUtils.smoothstep(-p.x,5,29)
    away.set(-14-13*west+(inside?9:0),18-9*west-(inside?4:0),-18+12*west)
    // Move in whole texels along the map's own axes, so shadow edges hold
    // still however Nyx walks. That also makes it safe to slide the map
    // toward the view as the camera turns. A room already fits inside it.
    az.copy(away).normalize();ax.crossVectors(T.Object3D.DEFAULT_UP,az).normalize();ay.crossVectors(az,ax)
    const texel=2*span/sun.shadow.mapSize.x
    // Slide within the solid part alone, or the fade at the rim could reach
    // Nyx's own shadow when a wall pushes the camera in close.
    const slide=inside||!camera?0:viewSlide(camera,p,ax,span*solidShadow-.05)
    const snap=(axis,extra=0)=>Math.round((p.dot(axis)+extra)/texel)*texel
    sun.target.position.set(0,0,0).addScaledVector(ax,snap(ax,slide)).addScaledVector(ay,snap(ay)).addScaledVector(az,snap(az))
    sun.position.copy(sun.target.position).add(away)
    // The western shallows have a second, reflected view which can see
    // past the main camera. Keep its full shadow map on both approaches.
    const mirror=!inside&&p.x<4&&p.z<5&&p.z> -59
    receivers.aim(camera,sun,high&&!mirror)
    if(!inside&&high){
      sun.target.updateMatrixWorld()
      sun.updateMatrixWorld()
      sun.shadow.updateMatrices(sun)
      return sun.shadow.getFrustum()
    }
  }
  function compile(renderer,root,camera,high){
    const previous=renderer.getRenderTarget()
    try{
      renderer.setRenderTarget(high?target:null)
      // Three polls its shaders until all are ready. If the context is lost
      // and comes back in between, they are gone and it never answers.
      return Promise.race([renderer.compileAsync(root,camera,scene),new Promise(done=>
        renderer.domElement?.addEventListener('webglcontextrestored',done,{once:true}))])
    }finally{renderer.setRenderTarget(previous)}
  }
  // The lake is drawn before this frame's shadow pass and reads the last map.
  // Give it the matrix that map was drawn with, or the reflected houses
  // would slip against their own shadows whenever the light box moves.
  const held=new T.Matrix4(),latest=new T.Matrix4()
  let drawn=false
  function reflect(renderer,camera,p,high){
    const {matrix}=sun.shadow
    latest.copy(matrix)
    if(drawn)matrix.copy(held)
    try{scene.userData.reflect?.(renderer,camera,p,high)}
    finally{matrix.copy(latest)}
  }
  const subject=new T.Vector3(),side=new T.Vector3()
  function render(renderer,camera,player,high){
    const p=player.p
    const inside=!!player.room
    const west=inside?0:T.MathUtils.smoothstep(-p.x,5,29)
    // Carry the quality of the late sun / reef light into each shop.
    // At sea the two grades fade into the original Vesper moonlight.
    const town=player.room?.city?.id
    const copper=inside?Number(town===1)*.62:T.MathUtils.smoothstep(p.x,58,87)
    const reef=inside?Number(town===2)*.63:T.MathUtils.smoothstep(-p.z,92,117)
    hemi.color.set(inside?0xffdbbe:0xbad3ff).lerp(amber,.32*copper).lerp(lagoon,.38*reef)
    hemi.groundColor.set(inside?0xb58ca5:0x825097).lerp(peach,.21*copper)
    sun.color.set(inside?0xc0c9ff:0xffc6ae).lerp(amber,.5*copper).lerp(lagoon,.58*reef)
    rim.color.set(inside?0xffc083:0x758aff).lerp(lagoon,.71*copper).lerp(peach,.88*reef)
    hemi.intensity=inside?.66:.63+.244*west+.11*reef
    sun.intensity=inside?1.63:2.46+.56*west
    rim.intensity=inside?.5:.76+.22*west
    const sources=nearby(scene.userData.lanterns,p)
    const far=sources[lamps.length]?.distanceTo(p)??13
    lamps.forEach((light,i)=>{
      const src=sources[i]
      if(!src){light.intensity=0;return}
      light.position.copy(src)
      light.color.set(src.color??0xff9948)
      light.distance=inside?6.8:4.8
      const d=light.position.distanceTo(p)
      const strength=(src.power??3.7)*(1-T.MathUtils.smoothstep(d,6,12))
      light.intensity=high||inside&&i<3?strength*T.MathUtils.smoothstep(far-d,0,inside?1.25:2):0
    })
    aura.intensity=player.portrait?2.06:inside?3.27:4.1
    aura.position.lerpVectors(p,camera.position,.28);aura.position.y=p.y+1.96;aura.position.x-=.6
    // A wall can shorten the camera boom to less than a meter. Keep the
    // fill outside Nyx's head so the moving highlight cannot burn out the fur.
    const fillX=aura.position.x-p.x,fillZ=aura.position.z-p.z
    const radius=Math.hypot(fillX,fillZ)
    if(!player.portrait&&radius<1.24){
      const length=1.24/Math.max(.001,radius)
      aura.position.x=p.x+fillX*length
      aura.position.z=p.z+fillZ*length
      aura.intensity*=T.MathUtils.smoothstep(radius,0,.41)
    }
    back.position.copy(p);back.position.y+=2;back.position.z-=1.45
    if(player.portrait){
      const role=player.visits.dialog.target
      subject.copy(roomCast[role]).setY(role==='guest'?1.19:1.34)
      camera.getWorldDirection(side).cross(camera.up)
      aura.position.lerpVectors(camera.position,subject,.41).addScaledVector(side,-1.05);aura.position.y+=.68
      back.position.lerpVectors(camera.position,subject,1.43).addScaledVector(side,.64)
      back.position.y+=.76
    }
    if(high)enableShadowLayer(renderer.shadowMap)
    const automatic=scene.matrixWorldAutoUpdate
    scene.updateMatrixWorld()
    scene.matrixWorldAutoUpdate=false
    try{
      reflect(renderer,camera,p,high)
      boundLights(locals,p,camera.matrixWorldInverse)
      if(high)renderer.setRenderTarget(target)
      renderer.render(scene,camera)
      held.copy(sun.shadow.matrix);drawn=high
    }finally{scene.matrixWorldAutoUpdate=automatic}
    if(!high)return
    bloom.render(renderer,target.texture)
    renderer.setRenderTarget(null)
    quad.render(renderer)
  }
  function dispose(){
    target.dispose();bloom.dispose();material.dispose();quad.dispose()
    freeShadow();sun.shadow.dispose()
  }
  return {resize,prepareSun,render,compile,dispose,sun}
}
