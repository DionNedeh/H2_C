import {Vector3,Vector4} from 'three'
import {localLights} from './lamplight.js'

// In a jump the camera can pass right through the flowers. Open a narrow,
// feathered sightline to the shoulders without moving the boom. Both the sun
// and the Koi Leap still see the complete tree, as does the view beyond Nyx.
const ray={value:new Vector4(0,0,1,0)},target=new Vector3()
export function aimThroughBranches(t,camera,player){
  target.copy(player.p)
  target.y+=1.15
  target.applyMatrix4(camera.matrixWorldInverse).negate()
  const range=target.length()
  target.normalize()
  ray.value.set(target.x,target.y,target.z,Math.max(0,range-.38))
}
export function canopyLight(shader){
  localLights(shader)
  shader.uniforms.branchView=ray
  shader.fragmentShader='uniform vec4 branchView;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
    #include <clipping_planes_fragment>
    float depthOnRay=dot(vViewPosition,branchView.xyz);
    if (depthOnRay < branchView.w) {
      vec3 offset=vViewPosition-depthOnRay*branchView.xyz;
      float width=0.82+0.33*min(1.0,depthOnRay*.4);
      float coverage=max(smoothstep(width*.68,width,length(offset)),
                         smoothstep(branchView.w-.5,branchView.w,depthOnRay));
      float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
      if (coverage<=grain) discard;
    }
  `)
}
