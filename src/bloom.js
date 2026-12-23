import * as T from 'three'
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js'
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js'
import {brightest,unsound} from './sound-light.js'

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
        vec4 sum=texture2D(colorTexture,vUv)*${center.weight};
        ${pairs.map(({offset,weight})=>`
          sum+=(texture2D(colorTexture,vUv+stepUV*${offset})+
                texture2D(colorTexture,vUv-stepUV*${offset}))*${weight};
        `).join('')}
        gl_FragColor=sum;
      }`
  })
}

// Bright light in a film passes through the emulsion, bounces off its back and
// returns around itself, redder the farther it strays. Each wider scale of
// the blur takes that tint. The widest one is the soft breath of a lens.
const halation=[[1,.99,.97],[1.02,.93,.9],[1.08,.84,.86],[1.16,.75,.86],[1.22,.7,.92]]

// Keep Three's high pass and all five blur scales. Sample the composite in
// the final colour grade instead of blending into a four-sample HDR target
// and resolving it a second time. The alpha of the same buffers, unused by
// Three, carries the brightness of the whole picture for the grade.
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
    ${unsound}
    vec4 bright(vec2 uv){
      vec3 c=texture2D(tDiffuse,uv).rgb;
      // One endless pixel, or one that is no number, would spread through
      // every blur and black out half the picture. A light below nothing
      // could divide by zero further down.
      c=unsound(c)?vec3(0.):clamp(c,0.,${brightest}.);
      float light=luminance(c);
      return vec4(c*smoothstep(luminosityThreshold,luminosityThreshold+smoothWidth,light),light/(1.+light));
    }
    void main(){
      vec2 other=vec2(spread.x,-spread.y);
      gl_FragColor=.25*(bright(vUv+spread)+bright(vUv-spread)+bright(vUv+other)+bright(vUv-other));
    }`
  // Ease into the glow over a wide knee. A hard edge would shimmer.
  extract.uniforms.luminosityThreshold.value=.66
  extract.uniforms.smoothWidth.value=.5
  // The wider steps shrink the picture as they blur, so they keep every tap.
  // They must pass the alpha on as well.
  for(const m of blur.slice(1))m.fragmentShader=m.fragmentShader
    .replace('vec3 diffuseSum','vec4 diffuseSum').replaceAll('.rgb','').replaceAll('vec3 sample','vec4 sample')
    .replace('vec4(diffuseSum/weightSum, 1.0)','diffuseSum/weightSum')
  const share=[1,.8,.6,.4,.2].map(f=>pass.strength*1.23*(f+(1.2-2*f)*pass.radius))
  combine.fragmentShader=`
    varying vec2 vUv;
    uniform sampler2D blurTexture1,blurTexture2,blurTexture3,blurTexture4,blurTexture5;
    void main(){
      vec4 near=texture2D(blurTexture3,vUv),mid=texture2D(blurTexture4,vUv),wide=texture2D(blurTexture5,vUv);
      gl_FragColor=vec4(
        texture2D(blurTexture1,vUv).rgb*${tint(0)}+texture2D(blurTexture2,vUv).rgb*${tint(1)}+
        near.rgb*${tint(2)}+mid.rgb*${tint(3)}+wide.rgb*${tint(4)},
        .3*near.a+.4*mid.a+.3*wide.a);
    }`
  function tint(i){return 'vec3('+halation[i].map(x=>(x*share[i]).toFixed(4)).join(',')+')'}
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
