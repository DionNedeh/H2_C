import * as T from 'three'
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js'
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js'

// Pair adjacent taps of the same Gaussian. Linear filtering at the weighted
// offset returns their weighted average, so neither sample is discarded.
// Only valid for same-resolution passes, never across the downsample step.
export function pairedTaps(weights){
  const norm=2*weights.reduce((sum,w)=>sum+w,0)-weights[0]
  const taps=[{offset:0,weight:weights[0]/norm}]
  for(let i=1;i<weights.length;i+=2){
    const a=weights[i],b=weights[i+1]??0
    taps.push({offset:i+b/(a+b),weight:(a+b)/norm})
  }
  return taps
}

function pairedBlur(material){
  const {colorTexture,invSize,direction,gaussianCoefficients}=material.uniforms
  const [center,...pairs]=pairedTaps(gaussianCoefficients.value)
  return new T.ShaderMaterial({
    uniforms:{colorTexture,invSize,direction},
    vertexShader:material.vertexShader,
    fragmentShader:`
      varying vec2 vUv;
      uniform sampler2D colorTexture;
      uniform vec2 invSize,direction;
      void main(){
        vec2 stepUV=invSize*direction;
        vec3 sum=texture2D(colorTexture,vUv).rgb*${center.weight};
        ${pairs.map(({offset,weight})=>`
          sum+=(texture2D(colorTexture,vUv+stepUV*${offset}).rgb+
                texture2D(colorTexture,vUv-stepUV*${offset}).rgb)*${weight};
        `).join('')}
        gl_FragColor=vec4(sum,1.);
      }`
  })
}

// Keep Three's high pass, all five blur scales and the original colour
// weights. Sample the composite in the final colour grade instead of
// blending into a four-sample HDR target and resolving it a second time.
export function createBloom(){
  const pass=new UnrealBloomPass(new T.Vector2(2,2),.41,.39,.8)
  const {renderTargetBright:bright,renderTargetsHorizontal:x,renderTargetsVertical:y,
    materialHighPassFilter:extract,separableBlurMaterials:blur,compositeMaterial:combine}=pass
  const paired=blur.map(pairedBlur)
  // This step shrinks the picture about three times. Average four samples
  // across each output pixel, each with its own threshold, so a lamp one
  // pixel wide neither vanishes nor counts several times as the view moves.
  const spread=extract.uniforms.spread={value:new T.Vector2()}
  extract.fragmentShader=`
    uniform sampler2D tDiffuse;
    uniform float luminosityThreshold,smoothWidth;
    uniform vec2 spread;
    varying vec2 vUv;
    vec4 bright(vec2 uv){
      vec4 c=texture2D(tDiffuse,uv);
      return c*smoothstep(luminosityThreshold,luminosityThreshold+smoothWidth,luminance(c.rgb));
    }
    void main(){
      vec2 other=vec2(spread.x,-spread.y);
      gl_FragColor=.25*(bright(vUv+spread)+bright(vUv-spread)+bright(vUv+other)+bright(vUv-other));
    }`
  combine.uniforms.bloomRadius.value=pass.radius
  for(const target of [bright,...x,...y])target.depthBuffer=false
  for(const m of [extract,combine,...blur,...paired])m.depthTest=m.depthWrite=false
  const quad=new FullScreenQuad(null)
  function draw(renderer,material,target){
    quad.material=material
    renderer.setRenderTarget(target)
    quad.render(renderer)
  }
  function filter(renderer,image){
    extract.uniforms.tDiffuse.value=image
    draw(renderer,extract,bright)
    for(let i=0;i<blur.length;i++){
      const uniforms=blur[i].uniforms
      uniforms.colorTexture.value=i?y[i-1].texture:bright.texture
      uniforms.direction.value=UnrealBloomPass.BlurDirectionX
      draw(renderer,i?blur[i]:paired[i],x[i])
      uniforms.colorTexture.value=x[i].texture
      uniforms.direction.value=UnrealBloomPass.BlurDirectionY
      draw(renderer,paired[i],y[i])
    }
    draw(renderer,combine,x[0])
  }
  function render(renderer,image){
    const autoClear=renderer.autoClear
    renderer.autoClear=false
    try{filter(renderer,image)}
    finally{renderer.autoClear=autoClear}
  }
  function dispose(){
    pass.dispose()
    // The pass forgets its own high pass, which would keep a retired
    // renderer in memory after every change of detail.
    for(const material of [extract,...paired])material.dispose()
  }
  function setSize(w,h){
    pass.setSize(w,h)
    spread.value.set(.25/bright.width,.25/bright.height)
  }
  return {render,dispose,texture:x[0].texture,setSize}
}
