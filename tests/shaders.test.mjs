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
const count=list=>list.reduce((map,name)=>map.set(name,(map.get(name)??0)+1),new Map())
const plain=new Map()
function stock(lib,stage){
  const key=lib+stage
  if(!plain.has(key))plain.set(key,count(twice(resolve(T.ShaderLib[lib][stage]))))
  return plain.get(key)
}

test('the reader of shaders sees a name used twice, and only then',()=>{
  assert.deepEqual(twice('uniform vec4 air[5];\nuniform vec4 air;'),['air'])
  assert.deepEqual(twice('void main(){float a=1.;vec2 b=vec2(a,2.),a=b;}'),['a'])
  assert.deepEqual(twice('float f(float a){float a=2.;return a;}'),['a'])
  assert.deepEqual(twice('#ifdef X\nfloat a;\n#else\nvec2 a;\n#endif\nvoid main(){float a=1.;{float a=2.;}for(int i=0;i<2;i++){int i=1;}for(int i=0;i<3;i++)f();}'),[])
})

test('no two effects give one name to two things in any shader of the game',()=>{
  const scene=new T.Scene(),outside=new T.Group();scene.add(outside)
  scene.fog=new T.FogExp2(0x67558d,.0073)
  const garden=createGarden(outside),fx=magic(outside),nyx=createNyx(scene),companion=moon(scene,nyx),pod=whales(outside)
  const rooms=interiors(scene,outside.userData.firmament),player=createPlayer(),visits=installVisits(player)
  player.journal=newJournal();player.luna.look=v(1,1.7,0)
  prepareDraws(outside)
  const eye=new T.PerspectiveCamera(56,16/9,.075,418);eye.position.set(0,1.5,4);eye.updateMatrixWorld()
  assert.ok(garden&&fx&&companion&&pod&&visits)
  const seen=new Set(),faults=[]
  let read=0
  function check(material,name,rigged){
    if(!material||seen.has(material))return
    seen.add(material)
    const lib=library[material.type],stages=['vertexShader','fragmentShader']
    if(!lib&&!material.isShaderMaterial)return assert.fail(name+' '+material.type)
    const source=lib?T.ShaderLib[lib]:material,shader={uniforms:{...source.uniforms},defines:material.defines}
    for(const stage of stages)shader[stage]=source[stage]
    material.onBeforeCompile(shader,{capabilities:{isWebGL2:true}})
    read++
    for(const stage of stages){
      const known=lib?stock(lib,stage):new Map()
      for(const [id,n] of count(twice(resolve(shader[stage],material.transmission>0))))if(n>(known.get(id)??0))faults.push(`${name} ${rigged} ${stage}: ${id}`)
    }
  }
  const walk=(root,label)=>root.traverse(o=>{
    for(const m of [o.material,o.customDepthMaterial,o.customDistanceMaterial].flat())check(m,label+(o.name||o.type),o.isInstancedMesh?'instanced':o.isSkinnedMesh?'skinned':'')
  })
  walk(scene,'')
  // One room of each trade, dressed as it is when Nyx comes in.
  for(const trade of new Set(allAddresses.map(a=>a.trade))){
    player.room=allAddresses.find(a=>a.trade===trade)
    player.p.copy(v(0,0,1));rooms(0,1/60,player,eye)
    walk(scene,trade+' · ')
  }
  assert.deepEqual(faults,[])
  assert.ok(read>150,read+' shaders')
})
