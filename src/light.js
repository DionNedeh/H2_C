import * as T from 'three'
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js'
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js'

export function lighting(renderer,scene){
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
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFSoftShadowMap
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
  const target=new T.WebGLRenderTarget(1,1,{samples:4,type:T.HalfFloatType})
  const bloom=new UnrealBloomPass(new T.Vector2(2,2),.41,.39,.8)
  const material=new T.ShaderMaterial({
    uniforms:{image:{value:target.texture}},
    vertexShader:'varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`varying vec2 coord;uniform sampler2D image;
    void main(){
      vec3 c=texture2D(image,coord).rgb;
      float v=length(coord-.5);
      c*=1.09-smoothstep(.24,.77,v)*.55;
      c=pow(max(c,vec3(0.)),vec3(1.13,1.08,1.06));
      c=c*(1.+.25*c)/(1.+.46*c+.17*c*c);
      c+=vec3(.001,.001,.003);
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`
  })
  const quad=new FullScreenQuad(material)
  for(const light of [sun,hemi,rim])light.layers.enable(2)
  const size=new T.Vector2()
  function resize(high){
    renderer.getDrawingBufferSize(size)
    target.samples=high?4:0
    target.setSize(size.x,size.y)
    bloom.setSize(Math.floor(size.x*.67),Math.floor(size.y*.67))
    sun.castShadow=high
  }
  function render(camera,player,high){
    const p=player.p
    const west=T.MathUtils.smoothstep(-p.x,5,29)
    hemi.intensity=.63+.244*west
    sun.intensity=2.46+.56*west
    rim.intensity=.76+.22*west
    const sources=scene.userData.lanterns
    sources.sort((a,b)=>a.distanceToSquared(p)-b.distanceToSquared(p))
    const far=sources[lamps.length]?.distanceTo(p)??13
    lamps.forEach((light,i)=>{
      light.position.copy(sources[i])
      const d=light.position.distanceTo(p)
      light.intensity=high?3.7*(1-T.MathUtils.smoothstep(d,6,12))*T.MathUtils.smoothstep(far-d,0,2):0
    })
    sun.target.position.copy(p).multiplyScalar(32).round().multiplyScalar(1/32)
    sun.position.copy(sun.target.position);sun.position.x-=14+13*west;sun.position.y+=18-9*west;sun.position.z-=18-12*west
    aura.position.lerpVectors(p,camera.position,.28);aura.position.y=p.y+1.96;aura.position.x-=.6
    back.position.copy(p);back.position.y+=2;back.position.z-=1.45
    if(!high){scene.userData.reflect?.(renderer,camera,p,high);renderer.render(scene,camera);return}
    scene.userData.reflect?.(renderer,camera,p,high)
    renderer.setRenderTarget(target)
    renderer.render(scene,camera)
    bloom.render(renderer,null,target,0,false)
    renderer.setRenderTarget(null)
    quad.render(renderer)
  }
  return {resize,render}
}
