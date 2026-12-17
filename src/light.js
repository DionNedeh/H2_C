import * as T from 'three'
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js'
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js'

export function lighting(renderer,scene){
  const hemi=new T.HemisphereLight(0xffdeff,0x946dbd,.84)
  scene.add(hemi)
  const sun=new T.DirectionalLight(0xffbb91,3.31)
  sun.position.set(-14,18,-18)
  scene.add(sun,sun.target)
  sun.castShadow=true
  Object.assign(sun.shadow.camera,{near:.5,far:76,left:-19,right:19,bottom:-19,top:19})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(2048,2048)
  sun.shadow.bias=-.00027;sun.shadow.normalBias=.028
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFSoftShadowMap
  const rim=new T.DirectionalLight(0x758aff,.83)
  rim.position.set(6,5,9);scene.add(rim)
  const aura=new T.PointLight(0xffb793,5.8,4.4),back=new T.PointLight(0xb048ff,8,4.6)
  scene.add(aura,back)
  const target=new T.WebGLRenderTarget(1,1,{samples:4,type:T.HalfFloatType})
  const bloom=new UnrealBloomPass(new T.Vector2(2,2),.59,.52,.65)
  const material=new T.ShaderMaterial({
    uniforms:{image:{value:target.texture}},
    vertexShader:'varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`varying vec2 coord;uniform sampler2D image;
    void main(){
      vec3 c=texture2D(image,coord).rgb;
      float v=length(coord-.5);
      c*=1.13-smoothstep(.21,.81,v)*.41;
      c=pow(max(c,vec3(0.)),vec3(1.08,1.06,1.04));
      c=c*(1.+.25*c)/(1.+.46*c+.17*c*c);
      c+=vec3(.004,.002,.009);
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`
  })
  const quad=new FullScreenQuad(material)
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
    sun.target.position.copy(p).round()
    sun.position.copy(sun.target.position);sun.position.x-=14;sun.position.y+=18;sun.position.z-=18
    aura.position.lerpVectors(p,camera.position,.28);aura.position.y=p.y+1.96;aura.position.x-=.6
    back.position.copy(p);back.position.y+=2;back.position.z-=1.45
    if(!high){renderer.render(scene,camera);return}
    renderer.setRenderTarget(target)
    renderer.render(scene,camera)
    bloom.render(renderer,null,target,0,false)
    renderer.setRenderTarget(null)
    quad.render(renderer)
  }
  return {resize,render}
}
