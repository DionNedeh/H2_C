import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createBloom} from '../src/bloom.js'
import {brightest} from '../src/sound-light.js'

// The glow is the one place where a single bad pixel can black out half the
// picture. Run its first step as it is written, on one grey value at a time.
function firstStep(){
  const bloom=createBloom(),written=[]
  bloom.setSize(512,256)
  bloom.render({autoClear:true,setRenderTarget(){},render(quad){written.push(quad.material.fragmentShader)}},new T.Texture())
  bloom.dispose()
  const text=written[0].replace(/\/\/.*$/gm,'')
  const body=name=>{
    const at=text.search(new RegExp('\\w+\\s+'+name+'\\(')),open=text.indexOf('{',at)
    let depth=0,i=open
    do{depth+=text[i]==='{';depth-=text[i]==='}';i++}while(depth)
    return text.slice(open+1,i-1).replace(/\bconst uint\b/g,'const').replace(/\b(?:vec[34]|float)\s+(\w+)\s*=/g,'let $1=')
      // The same bits for all three channels.
      .replace(/uvec3 (\w+)=floatBitsToUint\((\w+)\)&(\w+);/,'const one=raw($2)&$3,$1={x:one,y:one,z:one};').replace(/0x[\da-f]+u/g,n=>n.slice(0,-1))
  }
  const float=new Float32Array(1),whole=new Uint32Array(float.buffer)
  const tools={
    raw:x=>{float[0]=x;return whole[0]},
    vec3:x=>x,vec4:(rgb,a)=>({rgb,a}),luminance:c=>c,luminosityThreshold:.66,smoothWidth:.5,tDiffuse:0,uv:0,
    // A card may answer either way about something that is no number.
    clamp:(x,a,b)=>x<a?a:x>b?b:x,
    smoothstep:(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
  }
  const unsound=text.includes('bool unsound')?new Function(...Object.keys(tools),'c',body('unsound')).bind(null,...Object.values(tools)):undefined
  return value=>new Function(...Object.keys(tools),'unsound','texture2D',body('bright'))(...Object.values(tools),unsound,()=>({rgb:value}))
}

test('no single pixel can black out the picture through the glow',()=>{
  const bright=firstStep()
  // Minus infinity is what a gilt rail thinner than a pixel once came to.
  for(const value of [-Infinity,Infinity,NaN,-65504,65504,-1,-1.0001,-40,0]){
    const {rgb,a}=bright(value)
    assert.ok(rgb>=0&&rgb<=brightest,value+' glows '+rgb)
    assert.ok(a>=0&&a<1,value+' weighs '+a)
  }
})

test('real light passes the glow as before',()=>{
  const bright=firstStep()
  assert.deepEqual(bright(.5),{rgb:0,a:.5/1.5})
  assert.deepEqual(bright(3),{rgb:3,a:.75})
  // A copper lantern right beside its flame.
  assert.equal(bright(53).rgb,53)
})
