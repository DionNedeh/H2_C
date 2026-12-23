import {test,after} from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import * as T from 'three'
import {createPlayer,v} from '../src/motion.js'
import {installVisits} from '../src/visits.js'
import {newJournal} from '../src/progress.js'
import {prepareDraws} from '../src/rendering.js'
import {allAddresses} from '../src/places.js'

// Haze, wind, lamps and a dozen other effects each write a few lines into the
// same shaders, and none of them knows the others. Two that pick one name for
// two things pass every other test, and then the ground fails to draw on the
// player's machine. So put the whole game together, write out every shader as
// Three would and read them all.
const pictures=registerHooks({load(url,context,next){
  return url.endsWith('.png')?{format:'module',source:'export default ""',shortCircuit:true}:next(url,context)
}})
const old=Object.getOwnPropertyDescriptor(globalThis,'document')
const brush=new Proxy({measureText:text=>({width:text.length*8.75})},{get:(o,k)=>o[k]??(()=>brush)})
globalThis.document={createElement:()=>({getContext:()=>brush})}
T.TextureLoader.prototype.load=()=>new T.Texture()
after(()=>{
  if(old)Object.defineProperty(globalThis,'document',old)
  else delete globalThis.document
})
const [{createGarden},{magic},{createNyx},{interiors},{moon},{whales}]=await Promise.all(
  ['garden','magic','nyx','interiors','creatures','skywhales'].map(name=>import('../src/'+name+'.js')))
pictures.deregister()

const library={MeshStandardMaterial:'standard',MeshPhysicalMaterial:'physical',MeshLambertMaterial:'lambert',MeshBasicMaterial:'basic',
  MeshPhongMaterial:'phong',MeshToonMaterial:'toon',MeshMatcapMaterial:'matcap',MeshNormalMaterial:'normal',MeshDepthMaterial:'depth',
  MeshDistanceMaterial:'distanceRGBA',PointsMaterial:'points',SpriteMaterial:'sprite',LineBasicMaterial:'basic',LineDashedMaterial:'dashed',ShadowMaterial:'shadow'}
const include=/^[ \t]*#include +<([\w\d./]+)>/gm
// Only glass reads the chunk that looks through it.
function resolve(text,glass=true){
  return text.replace(include,(_,name)=>{
    if(name==='transmission_fragment'&&!glass)return ''
    assert.ok(name in T.ShaderChunk,'no chunk called '+name)
    return resolve(T.ShaderChunk[name],glass)
  })
}
const types='void|float|int|uint|bool|[biu]?vec[234]|mat[234](?:x[234])?|(?:u|i)?sampler(?:2D|3D|Cube|2DShadow|2DArray)'
const token=new RegExp(`^[ \\t]*#[ \\t]*(if|ifdef|ifndef|elif|else|endif)\\b.*$|[{}]|\\b(?:${types})\\s+(?=[A-Za-z_])[^;{}]*?(?=[;{])`,'gm')
// Every name that a scope declares more than once. Two halves of one #if
// never meet in a program, so a name may stand in both.
function twice(text){
  const found=[],scopes=[new Map()],branches=[]
  let waiting=[],next=0
  const apart=(a,b)=>a.some(([id,half])=>b.some(([other,side])=>id===other&&half!==side))
  function declare(name){
    const scope=scopes.at(-1),here=branches.map(b=>[...b]),before=scope.get(name)??[]
    if(before.some(path=>!apart(path,here)))found.push(name)
    scope.set(name,[...before,here])
  }
  text=text.replace(/\/\*[^]*?\*\//g,'').replace(/\/\/.*$/gm,'').replace(/\bfor\s*\([^;]*;[^;]*;[^{;]*?\)(?=\s*[{\w])/g,'')
  for(const [part,directive] of text.matchAll(token)){
    if(directive){
      if(directive.startsWith('if'))branches.push([next++,0])
      else if(directive==='endif')branches.pop()
      else branches.at(-1)[1]++
      continue
    }
    if(part==='{'){scopes.push(new Map());waiting.forEach(declare);waiting=[];continue}
    if(part==='}'){if(scopes.length>1)scopes.pop();continue}
    const call=part.match(/^\w+\s+\w+\s*\(([^=]*)\)\s*$/)
    if(call){waiting=call[1].split(',').map(p=>p.trim().match(/(\w+)\s*(?:\[[^\]]*\])?$/)?.[1]).filter(Boolean);continue}
    let flat=part.replace(/^\w+\s+/,''),last
    do{last=flat;flat=flat.replace(/\([^()]*\)|\[[^[\]]*\]/g,'')}while(flat!==last)
    for(const piece of flat.split(',')){
      const name=piece.match(/^\s*(\w+)/)?.[1]
      if(name)declare(name)
    }
  }
  return found
}
// Every call that no function answers: nobody wrote it, or it takes another
// number of things. The window shader gained two once, while a new caller far
// away still handed it four. Three writes the last few names into every shader.
const builtin=new Set(`radians degrees sin cos tan asin acos atan sinh cosh tanh asinh acosh atanh pow exp log exp2 log2 sqrt inversesqrt abs sign floor
  trunc round roundEven ceil fract mod modf min max clamp mix step smoothstep isnan isinf floatBitsToInt floatBitsToUint intBitsToFloat uintBitsToFloat
  packSnorm2x16 unpackSnorm2x16 packUnorm2x16 unpackUnorm2x16 packHalf2x16 unpackHalf2x16 length distance dot cross normalize faceforward reflect refract
  matrixCompMult outerProduct transpose determinant inverse lessThan lessThanEqual greaterThan greaterThanEqual equal notEqual any all not dFdx dFdy fwidth
  textureSize texture textureProj textureLod textureOffset texelFetch texelFetchOffset textureGrad textureProjLod textureProjGrad textureLodOffset
  texture2D texture2DLodEXT texture2DGradEXT texture2DProj textureCube textureCubeLodEXT if for while switch return defined layout
  toneMapping linearToOutputTexel sRGBTransferEOTF luminance`.split(/\s+/))
function lost(text){
  text=text.replace(/\/\*[^]*?\*\//g,'').replace(/\/\/.*$/gm,'')
  const known=new Map(),macros=new Set([...text.matchAll(/^[ \t]*#[ \t]*define[ \t]+(\w+)/gm)].map(m=>m[1])),found=new Set()
  for(const m of text.matchAll(/\bstruct\s+(\w+)/g))macros.add(m[1])
  const code=text.replace(/^[ \t]*#[ \t]*(?:define|extension|version|pragma|if|elif).*$/gm,'')
  const inside=at=>{
    let depth=0,things=0,blank=true
    for(let i=at;i<code.length;i++){
      const c=code[i]
      if(c==='('||c==='[')depth++
      else if(c===')'||c===']'){if(!--depth)return {things:blank?0:things+1,end:i,text:code.slice(at+1,i)}}
      else if(c===','&&depth===1)things++
      if(i>at&&!/\s/.test(c))blank=false
    }
    return {things:0,end:code.length,text:''}
  }
  const calls=[]
  for(const m of code.matchAll(/\b([A-Za-z_]\w*)\s*\(/g)){
    const all=inside(m.index+m[0].length-1),before=code.slice(Math.max(0,m.index-60),m.index).match(/([A-Za-z_]\w*)\s+$/)?.[1]
    // A name after the name of a type is where a function is written down.
    if(before&&!['return','else','in','out','inout'].includes(before)&&/^\s*[{;]/.test(code.slice(all.end+1,all.end+40))){
      const n=all.text.trim()==='void'?0:all.things
      known.set(m[1],(known.get(m[1])??new Set()).add(n))
    }else calls.push([m[1],all.things])
  }
  const type=new RegExp(`^(?:${types})$`)
  for(const [name,n] of calls){
    if(known.has(name)?!known.get(name).has(n):!builtin.has(name)&&!macros.has(name)&&!type.test(name))found.add(`${name}(${n})`)
  }
  return [...found]
}
// A step whose first edge lies past its second. Most machines turn the curve
// round as one would hope, but the language leaves it open.
const backwards=text=>[...text.matchAll(/\bsmoothstep\(\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*,/g)].filter(m=>+m[1]>=+m[2]).map(m=>m[0]+'..)')
// A power of a number that can fall below zero. The language leaves that open
// too, even for a square, and it may come out as no number at all. A name is
// taken at its word, and so are what is left of one and a wave lifted off zero.
const sunken=text=>[...text.replace(/\/\/.*$/gm,'').matchAll(/\bpow\(((?:[^(),]|\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\))*),/g)].map(m=>m[1].trim())
  .filter(base=>!/^(?:[\w.]+(?:\s*[*+]\s*[\w.]+)*$|1\.\d*-|\.5\+\.5\*|(?:abs|max|min|clamp|length|dot|sin)\()/.test(base))
// Where each thing that runs from corner to corner is taken.
const handed=text=>new Map([...text.replace(/\/\/.*$/gm,'').matchAll(/(centroid\s+)?\bvarying\s+(?:highp\s+|mediump\s+)?\w+\s+([^;]+);/g)]
  .flatMap(m=>m[2].split(',').map(id=>[id.trim(),m[1]?'centroid':'middle'])))
const count=list=>list.reduce((map,name)=>map.set(name,(map.get(name)??0)+1),new Map())
const plain=new Map(),lacking=new Map()
function stock(lib,stage){
  const key=lib+stage
  if(!plain.has(key))plain.set(key,count(twice(resolve(T.ShaderLib[lib][stage]))))
  return plain.get(key)
}
// Three names some functions only where a feature is on that asks for them.
function absent(lib,stage){
  const key=lib+stage
  if(!lacking.has(key))lacking.set(key,new Set(lost(resolve(T.ShaderLib[lib][stage]))))
  return lacking.get(key)
}

test('the reader of shaders sees a name used twice, and only then',()=>{
  assert.deepEqual(twice('uniform vec4 air[5];\nuniform vec4 air;'),['air'])
  assert.deepEqual(twice('void main(){float a=1.;vec2 b=vec2(a,2.),a=b;}'),['a'])
  assert.deepEqual(twice('float f(float a){float a=2.;return a;}'),['a'])
  assert.deepEqual(twice('#ifdef X\nfloat a;\n#else\nvec2 a;\n#endif\nvoid main(){float a=1.;{float a=2.;}for(int i=0;i<2;i++){int i=1;}for(int i=0;i<3;i++)f();}'),[])
})

test('the reader of shaders sees a call that nothing answers',()=>{
  assert.deepEqual(lost('float f(float a,vec2 b){return a+b.x;}\nvoid main(){float x=f(1.,vec2(2.,min(1.,3.)));}'),[])
  assert.deepEqual(lost('float f(float a,vec2 b){return a+b.x;}\nvoid main(){float x=f(1.);if(x>0.)x=g(x);}'),['f(1)','g(1)'])
  assert.deepEqual(lost('#define PI2 6.\n#define twice(a) (a+a)\nfloat h(){return 1.;}\nvoid main(){float x=twice(h())+mat2(1.,0.,0.,1.)[0].x;}'),[])
})

test('the reader of shaders sees a step that runs backwards',()=>{
  assert.deepEqual(backwards('float a=smoothstep(0.,1.,x)+smoothstep(-.2,.0,x)+smoothstep(edge,.1,x)+smoothstep(.3, .22, x);'),['smoothstep(.3, .22,..)'])
})

test('the reader of shaders sees a power of something below zero',()=>{
  assert.deepEqual(sunken('float a=pow(x-.5,2.)+pow(max(0.,x-.5),2.)+pow(1.-x,3.)+pow((x+.7)*(far?2.:4.),2.)+pow(abs(dot(l/(length(l)+.1),e)),7.)+pow(2.*fract(x)-1., 2.);'),
    ['x-.5','(x+.7)*(far?2.:4.)','2.*fract(x)-1.'])
})

test('no two effects give one name to two things, or call what is not there, in any shader of the game',()=>{
  const scene=new T.Scene(),outside=new T.Group();scene.add(outside)
  scene.fog=new T.FogExp2(0x67558d,.0073)
  const garden=createGarden(outside),fx=magic(outside),nyx=createNyx(scene),companion=moon(scene,nyx),pod=whales(outside)
  const rooms=interiors(scene,outside.userData.firmament),player=createPlayer(),visits=installVisits(player)
  player.journal=newJournal();player.luna.look=v(1,1.7,0)
  prepareDraws(outside)
  const eye=new T.PerspectiveCamera(56,16/9,.075,418);eye.position.set(0,1.5,4);eye.updateMatrixWorld()
  assert.ok(garden&&fx&&companion&&pod&&visits)
  const seen=new Set(),faults=[],programs=new Map(),shared=new Set()
  let read=0
  // Three makes one program for all materials that agree on this key. The
  // written text of onBeforeCompile is part of it, but not what that closes
  // over, so two that differ only there are both drawn with the first.
  function alike(material,shader,name){
    const traits=['map','alphaMap','bumpMap','normalMap','emissiveMap','roughnessMap','metalnessMap','side','vertexColors','flatShading','fog','dithering',
      'transparent','premultipliedAlpha','alphaTest','clearcoat','sheen','iridescence','transmission'].map(k=>k==='side'?material[k]:!!material[k])
    const key=[material.type,material.customProgramCacheKey(),JSON.stringify(material.defines??{}),...traits].join()
    const text=shader.vertexShader+shader.fragmentShader,first=programs.get(key)
    if(!first)programs.set(key,{text,name})
    else if(first.text!==text)shared.add(first.name+' and '+name)
  }
  function check(material,name,rigged){
    if(!material||seen.has(material))return
    seen.add(material)
    const lib=library[material.type],stages=['vertexShader','fragmentShader']
    if(!lib&&!material.isShaderMaterial)return assert.fail(name+' '+material.type)
    const source=lib?T.ShaderLib[lib]:material,shader={uniforms:{...source.uniforms},defines:material.defines}
    for(const stage of stages)shader[stage]=source[stage]
    material.onBeforeCompile(shader,{capabilities:{isWebGL2:true}})
    read++
    // Shaders written whole are told apart by their text.
    if(lib)alike(material,shader,name)
    for(const stage of stages){
      const known=lib?stock(lib,stage):new Map(),whole=resolve(shader[stage],material.transmission>0)
      for(const [id,n] of count(twice(whole)))if(n>(known.get(id)??0))faults.push(`${name} ${rigged} ${stage}: ${id}`)
      for(const step of backwards(whole))faults.push(`${name} ${rigged} ${stage}: ${step} runs backwards`)
      for(const base of sunken(whole))faults.push(`${name} ${rigged} ${stage}: a power of ${base}`)
      for(const call of lost(whole))if(!lib||!absent(lib,stage).has(call))faults.push(`${name} ${rigged} ${stage}: nothing answers ${call}`)
    }
    // Both ends of what is handed from corner to pixel must agree on where it
    // is taken, or the two will not link. Paint is taken within the shape.
    const [given,taken]=stages.map(stage=>handed(resolve(shader[stage],material.transmission>0)))
    for(const [id,place] of taken){
      if(given.has(id)&&given.get(id)!==place)faults.push(`${name} ${rigged}: ${id} is taken in two places`)
      if(id==='vColor'&&place!=='centroid')faults.push(`${name} ${rigged}: paint is carried on past the edge`)
    }
    if(lib&&!/gl_FragColor\s*=\s*vec4\(clamp\(outgoingLight,0\.,\d+\.\)/.test(resolve(shader.fragmentShader,false))&&!/Depth|Shadow|Points|Sprite|Line/.test(material.type))faults.push(`${name} ${rigged}: light without bounds`)
  }
  const walk=(root,label)=>root.traverse(o=>{
    for(const m of [o.material,o.customDepthMaterial,o.customDistanceMaterial].flat())check(m,label+(o.name||o.parent?.name||o.type),o.isInstancedMesh?'instanced':o.isSkinnedMesh?'skinned':'')
  })
  walk(scene,'')
  // One room of each trade, dressed as it is when Nyx comes in.
  for(const trade of new Set(allAddresses.map(a=>a.trade))){
    player.room=allAddresses.find(a=>a.trade===trade)
    player.p.copy(v(0,0,1));rooms(0,1/60,player,eye)
    walk(scene,trade+' · ')
  }
  assert.deepEqual(faults,[])
  assert.deepEqual([...shared],[],'two shaders under one key')
  assert.ok(read>150,read+' shaders')
})
