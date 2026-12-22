import test,{after} from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import * as T from 'three'
import {localLights,groundLights} from '../src/lamplight.js'
import {elevation} from '../src/land.js'
import {lanterns as pierLamps} from '../src/vesper.js'

// Vesper as the game builds it, without its pictures.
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
const {createGarden}=await import('../src/garden.js')
const {pavingRelief}=await import('../src/grove.js')
pictures.deregister()
const town=new T.Group()
createGarden(town)
const patches=[]
town.traverse(o=>{if(o.isMesh&&o.geometry.attributes.edge)patches.push(o)})
const {position,lamp}=patches[0].geometry.attributes
// The ground is a grid of even rows, read here as it was laid.
const x0=position.getX(0),z0=position.getZ(0),last=position.count-1
let row=1
while(position.getZ(row)===z0)row++
const dx=(position.getX(last)-x0)/(row-1),dz=(position.getZ(last)-z0)/(position.count/row-1)
const near=(x,z)=>Math.round((z-z0)/dz)*row+Math.round((x-x0)/dx)
const lightAt=(x,z)=>lamp.getX(near(x,z))
// The cities add their own lamps to the same list, each with its colour.
const lanterns=town.userData.lanterns.filter(l=>l.color===undefined)
const lights=()=>({fragmentShader:'void main(){\n#include <lights_fragment_begin>\n}',uniforms:{}})

test('only the ground eases a gleam, and every other surface keeps its light',()=>{
  const plain=lights(),again=lights(),soft=lights()
  localLights(plain)
  // Three hands the renderer to onBeforeCompile as a second argument.
  localLights(again,{})
  assert.equal(again.fragmentShader,plain.fragmentShader)
  assert.doesNotMatch(plain.fragmentShader,/glint/)
  groundLights(soft)
  const code=soft.fragmentShader
  groundLights(soft)
  assert.equal(soft.fragmentShader,code)
  assert.equal(soft.uniforms.localVolume,plain.uniforms.localVolume)
  assert.equal(soft.uniforms.sunDepth,plain.uniforms.sunDepth)
  // The knee follows the lanterns and the sun, outside every loop and test.
  const direct=code.slice(code.indexOf('#if ( NUM_DIR_LIGHTS'),code.indexOf('#if ( NUM_RECT_AREA_LIGHTS'))
  assert.match(direct,/RE_Direct\([\s\S]*#endif\s+float glint=reflectedLight\.directSpecular\.g;\s+if\(glint>[^\n]+\n\s*$/)
  // Without those two statements it is the same shader.
  const bare=code.split('\n').filter(line=>!line.includes('glint')).join('\n')
  assert.equal(bare.replace(/\s+/g,' '),plain.fragmentShader.replace(/\s+/g,' '))
})

test('a gleam keeps its hue as it is eased, and a faint one is left alone',()=>{
  const soft=lights()
  groundLights(soft)
  const [,knee,factor,dull,polished]=soft.fragmentShader.match(
    /if\(glint>([.\d]+)\)reflectedLight\.directSpecular\*=mix\(([^;]+),1\.,smoothstep\(([.\d]+),([.\d]+),metalnessFactor\)\);/)
  const scale=new Function('glint','return '+factor)
  // One factor for all three channels, found from the green alone.
  const eased=green=>green>+knee?green*scale(green):green
  assert.ok(Math.abs(eased(+knee+1e-9)-knee)<1e-6)
  let last=0
  for(let green=.02;green<40;green*=1.07){
    const left=eased(green)
    assert.ok(left>last&&left<=green,'at '+green)
    last=left
  }
  // The grade reaches white a little above one. Green stays below that,
  // so a lantern keeps its amber and the low sun its rose.
  assert.ok(last<.92,last)
  // Half of a strong gleam is still left, and nearly all of an ordinary one.
  assert.ok(eased(2.5)>.75&&eased(.5)>.48)
  // The slate is eased in full and the inlay's metal not at all.
  const {vertexShader,fragmentShader}=T.ShaderLib.standard
  const shader={vertexShader,fragmentShader,uniforms:{}}
  patches[0].material.onBeforeCompile(shader)
  const [,foil]=shader.fragmentShader.match(/metalnessFactor=mix\(metalnessFactor,([.\d]+),foil\)/)
  assert.ok(patches[0].material.metalness<=+dull&&+foil>=+polished)
})

test('the ground shader finds every seam it is stitched into',()=>{
  const {vertexShader,fragmentShader}=T.ShaderLib.standard
  const shader={vertexShader,fragmentShader,uniforms:{}}
  patches[0].material.onBeforeCompile(shader)
  const {vertexShader:vs,fragmentShader:fs}=shader
  // Both stages must agree on what passes between them, or nothing links.
  const passed=code=>code.match(/^.*$/m)[0].match(/varying \w+ [\w,]+;/g).sort().join('')
  assert.equal(passed(vs.slice(vs.indexOf('attribute float edge'))),passed(fs.slice(fs.indexOf('uniform sampler2D loam'))))
  assert.match(vs,/verge=vec3\(edge,[^;]+;site=position\.xz;lampGlow=lamp;/)
  for(const name of ['loam','waterline','localVolume','sunDepth'])assert.ok(shader.uniforms[name],name)
  // Turf, shoreline and inlay are declared before the chunks that read them,
  // and the grass flattens the inlay's bevel along with the slate's joints.
  // The painted ground is divided out of the lawn and multiplied back in by
  // one value held above zero, in place of Three's own multiply. A sample
  // off a triangle's edge that read it at zero would otherwise be no number.
  const order=['float turf=','float matte=',/vec3 paint=max\(vColor,vec3\([.\d]+\)\);\s+dirt\*=lawn\/paint;/,'vec2 lean=','vec2 cuts=',
    'float foil=','diffuseColor.rgb*=paint;',
    /roughnessFactor=mix\(roughnessFactor,[.\d]+,wet\*turf\)/,'metalnessFactor*=1.-matte;','slope+=vec2(dFdx(relief)','slope*=1.-turf;',
    'normal=perturbNormalArb(','normal=normalize(normal+mat3(viewMatrix)*','totalEmissiveRadiance+=diffuseColor.rgb*','float glint=']
  // A number tuned by eye is free to change, so its seam is a pattern.
  let at=fs.indexOf('void main()')
  for(const part of order){
    const [before,...after]=fs.slice(at).split(part)
    assert.ok(before&&after.length,String(part))
    at+=before.length
  }
  assert.equal(fs.match(/normal=perturbNormalArb\(/g).length,1)
  // One more read of the shared field than the two the ground always made.
  assert.equal(fs.match(/texture2D\(loam,/g).length,3)
  assert.doesNotMatch(fs,/#include <(color_fragment|roughnessmap_fragment|normal_fragment_maps|lights_fragment_begin)>/)
})

test('a ground tells the paving what to do with its relief, under the inlay or over it',()=>{
  const relief=given=>{
    const shader={fragmentShader:'#include <normal_fragment_maps>'}
    pavingRelief(shader,given)
    // One statement to a line, without the comments.
    return shader.fragmentShader.split('\n').map(line=>line.trim()).filter(line=>line&&!line.startsWith('//'))
  }
  const plain=relief({}),inlay=plain.findIndex(line=>line.startsWith('slope*='))
  assert.ok(plain[inlay-1].startsWith('vec2 slope=')&&plain.at(-1).startsWith('normal=perturbNormalArb('))
  assert.deepEqual(relief({under:'slope*=.5;'}),plain.toSpliced(inlay,0,'slope*=.5;'))
  assert.deepEqual(relief({over:'slope*=.5;'}),plain.toSpliced(-1,0,'slope*=.5;'))
})

test('the lawn keeps its own colour where a road has greyed the ground',()=>{
  const {vertexShader,fragmentShader}=T.ShaderLib.standard
  const shader={vertexShader,fragmentShader,uniforms:{}}
  patches[0].material.onBeforeCompile(shader)
  const vs=shader.vertexShader,tone='vec3\\(([-.\\de]+),([-.\\de]+),([-.\\de]+)\\)'
  const drift=new Function('position','sin','cos','return '+vs.match(/float drift=([^;]+);/)[1])
  const sod=vs.match(new RegExp(`vec3 sod=mix\\(mix\\(${tone},${tone},drift\\),${tone},([.\\d]+)\\*smoothstep\\(([.\\d]+),([.\\d]+),-position\\.x\\)\\);`)).slice(1).map(Number)
  const lawn=vs.match(new RegExp(`lawn=color\\*sod/mix\\(${tone},sod,smoothstep\\(([-.\\d]+),([-.\\d]+),edge\\)\\);`)).slice(1).map(Number)
  const {color,edge}=patches[0].geometry.attributes
  let odd=0,paved=0
  for(let i=0;i<position.count;i++){
    if(position.getY(i)<.1)continue
    // What the vertex shader works out, for each channel in turn.
    const at={x:position.getX(i),z:position.getZ(i)},n=drift(at,Math.sin,Math.cos)
    const rose=sod[9]*T.MathUtils.smoothstep(-at.x,sod[10],sod[11]),f=T.MathUtils.smoothstep(edge.getX(i),lawn[3],lawn[4])
    const kept=[0,1,2].map(k=>{
      const grass=T.MathUtils.lerp(T.MathUtils.lerp(sod[k],sod[3+k],n),sod[6+k],rose)
      return color.getComponent(i,k)/T.MathUtils.lerp(lawn[k],grass,f)
    })
    // The grass under every vertex is what the ground was painted from, so
    // all that is left is the one shade each vertex was given, on a road too.
    const even=Math.max(...kept)-Math.min(...kept)<1e-4&&kept[0]>.949&&kept[0]<1.071
    if(even&&f===0)paved++
    // The rest is in the shade of a wall, a planter, a loose stone or a
    // lantern's foot, which dims red and green alike and blue less.
    if(!even&&!(Math.abs(kept[0]-kept[1])<1e-4&&kept[2]>kept[0]))odd++
  }
  assert.equal(odd,0)
  assert.ok(paved>4000,paved)
})

test('every lantern on Vesper lights the ground at its foot',()=>{
  assert.ok(lamp.normalized&&lamp.itemSize===1&&lamp.count===position.count)
  for(const m of patches)assert.equal(m.geometry.attributes.lamp,lamp)
  assert.ok(lanterns.length>80,lanterns.length)
  for(const l of lanterns)assert.ok(lightAt(l.x,l.z)>.9,l.x+' '+l.z)
  // The tall pier lamps are not in that list, and cast a fainter pool.
  for(const [x,z] of pierLamps)assert.ok(lightAt(x,z)>.5,x+' '+z)
  const sites=[...lanterns.map(l=>[l.x,l.z,1.31]),...pierLamps.map(([x,z])=>[x,z,1.47])]
  let lit=0
  for(let i=0;i<lamp.count;i++){
    if(!lamp.getX(i))continue
    lit++
    // No light strays more than a lamp's reach from a lamp.
    const x=position.getX(i),z=position.getZ(i)
    assert.ok(sites.some(([u,w,s])=>Math.hypot(x-u,z-w)<2.6*s),x+' '+z)
  }
  assert.ok(lit>5000&&lit<lamp.count/6,lit)
  // The open hill above the lagoon and the lake bed stay dark.
  assert.equal(lightAt(46,-22),0)
  assert.equal(lightAt(-22,-27),0)
})

test('lamplight weakens down a wall as it does along the ground',()=>{
  const apart=(i,l)=>!lanterns.some(o=>o!==l&&Math.hypot(position.getX(i)-o.x,position.getZ(i)-o.z)<3.5)&&
    !pierLamps.some(([x,z])=>Math.hypot(position.getX(i)-x,position.getZ(i)-z)<3.9)
  let steep=0
  for(const l of lanterns){
    const foot=elevation(l.x,l.z)
    for(let a=0;a<6.28;a+=.3)for(const d of [.8,1.2,1.6,2]){
      const i=near(l.x+d*Math.sin(a),l.z+d*Math.cos(a))
      if(!apart(i,l))continue
      // The largest lantern reaches 3.41 m, measured from its foot.
      const reach=Math.hypot(position.getX(i)-l.x,position.getY(i)-foot,position.getZ(i)-l.z)/3.41
      assert.ok(lamp.getX(i)<=Math.max(0,1-reach*reach)**2+.004,l.x+' '+l.z)
      steep+=Math.abs(position.getY(i)-foot)>1.2
    }
  }
  assert.ok(steep>3,steep)
})
