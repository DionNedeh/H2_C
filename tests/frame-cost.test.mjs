import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {flatScene} from '../src/flat-scene.js'
import {uniformFeed} from '../src/uniform-feed.js'
import {enableShadowLayer} from '../src/rendering.js'
import {random} from '../src/art.js'

// ---- One tree, built twice: one is walked by Three, the other from the lists ----
function grove(seed,count){
  const rnd=random(seed),scene=new T.Scene(),all=[scene]
  const geometry=new T.BoxGeometry(),material=new T.MeshBasicMaterial()
  for(let i=0;i<count;i++){
    const kind=rnd(),o=kind<.3?new T.Mesh(geometry,material):kind<.4?new T.PointLight():kind<.45?new T.Sprite():
      kind<.5?new T.SkinnedMesh(geometry,material):kind<.7?new T.Bone():new T.Group()
    o.position.set(rnd()*4-2,rnd()*4-2,rnd()*4-2)
    o.castShadow=rnd()<.5
    if(o.isSkinnedMesh){
      o.boundingSphere=new T.Sphere(new T.Vector3(0,.5,0),1)
      if(rnd()<.5)o.bindMode=T.DetachedBindMode
    }
    if(rnd()<.2){o.updateMatrix();o.matrixAutoUpdate=false}
    all[Math.floor(rnd()*all.length)].add(o);all.push(o)
  }
  return {scene,all}
}
// The same hands on both trees.
function stir({all},rnd){
  for(const o of all.slice(1)){
    const act=rnd()
    if(act<.08&&o.matrixAutoUpdate)o.position.x+=rnd()-.5
    else if(act<.14&&o.matrixAutoUpdate)o.rotation.set(rnd(),rnd(),rnd())
    else if(act<.17&&o.matrixAutoUpdate)o.scale.setScalar(.5+rnd())
    else if(act<.2)o.visible=!o.visible
    else if(act<.24)o.updateWorldMatrix(true,rnd()<.5)
    else if(act<.26){o.position.y+=.1;o.updateMatrix()}
    else if(act<.27){const p=o.parent;if(p){p.remove(o);if(rnd()<.7)all[0].add(o)}}
    else if(act<.28)o.castShadow=!o.castShadow
  }
}
const drawable=o=>o.isMesh||o.isSprite||o.isLight
function walk(o,list=[]){
  if(!o.visible)return list
  if(drawable(o))list.push(o.uuid)
  for(const c of o.children)walk(c,list)
  return list
}

test('everything stands where Three would put it, however it was moved, hidden or taken out',()=>{
  for(const seed of [3,17,91]){
    const a=grove(seed,160),b=grove(seed,160),flat=flatScene(b.scene),x=random(seed+1),y=random(seed+1)
    a.all.forEach((o,i)=>{b.all[i].uuid=o.uuid})
    for(let frame=0;frame<120;frame++){
      if(frame%5){stir(a,x);stir(b,y)}
      a.scene.updateMatrixWorld();b.scene.updateMatrixWorld()
      const inside=new Set;a.scene.traverse(o=>inside.add(o.uuid))
      a.all.forEach((o,i)=>{
        const twin=b.all[i]
        if(!inside.has(o.uuid))return
        assert.deepEqual(twin.matrixWorld.elements,o.matrixWorld.elements,`node ${i} in frame ${frame}`)
        if(o.isSkinnedMesh)assert.deepEqual(twin.bindMatrixInverse.elements,o.bindMatrixInverse.elements)
      })
      // What reaches the renderer: all that can be seen, and nothing twice.
      let shown,cast
      const map={render(lights,scene){cast=walk(scene)}},camera=new T.PerspectiveCamera()
      camera.position.z=600
      enableShadowLayer(map,flat)
      const {children}=b.scene
      flat.render({render(scene){shown=walk(scene);map.render([],scene,camera);assert.deepEqual(walk(scene),shown)}},camera)
      assert.equal(b.scene.children,children)
      assert.deepEqual(shown,walk(a.scene))
      const casts=new Set(cast)
      a.scene.traverseVisible(o=>{if(o.isMesh&&o.castShadow)assert.ok(casts.has(o.uuid),'a shadow went missing')})
    }
  }
})

// What Three would draw of a scene for this camera, with the place of each.
const view=new T.Frustum(),clip=new T.Matrix4()
function picture(scene,camera,box){
  const list=[]
  view.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  const eye=box??view
  ;(function project(o){
    if(!o.visible)return
    const lit=o.layers.test(camera.layers)
    if(lit&&(box?o.isMesh&&o.castShadow:o.isMesh)&&(!o.frustumCulled||eye.intersectsObject(o))||lit&&o.isSprite&&!box&&eye.intersectsSprite(o)){
      list.push([o.uuid,o.matrixWorld.elements.join(),o.isSkinnedMesh?o.skeleton.bones.map(b=>b.matrixWorld.elements.join()).join('/'):''].join(' '))
    }
    for(const c of o.children)project(c)
  })(scene)
  return list
}
// Figures of a dozen joints that wander about, wave, hide, take things up and
// put them down, some of them packed into one skin.
function troupe(seed){
  const rnd=random(seed),scene=new T.Scene(),town=new T.Group(),geometry=new T.BoxGeometry(.4,.4,.4),cloth=new T.MeshBasicMaterial(),figures=[]
  town.matrixAutoUpdate=false;scene.add(town)
  const sun=new T.DirectionalLight();sun.position.set(-14,18,-18);scene.add(sun)
  for(let i=0;i<14;i++){
    const root=new T.Group(),joints=[root]
    root.position.set(rnd()*60-30,0,rnd()*60-30)
    for(let k=0;k<11;k++){
      const o=k<3?new T.Group():rnd()<.5?new T.Mesh(geometry,cloth):new T.Bone()
      o.position.set(rnd()*.6-.3,rnd()*.5,rnd()*.6-.3);o.castShadow=k%2===0
      joints[Math.floor(rnd()*Math.min(4,joints.length))].add(o);joints.push(o)
    }
    if(i%3===0){
      const skin=new T.SkinnedMesh(geometry,cloth),bones=joints.slice(1,4)
      skin.boundingSphere=new T.Sphere(new T.Vector3(0,.5,0),1.6);skin.castShadow=true
      skin.bind(new T.Skeleton(bones,bones.map(()=>new T.Matrix4())),new T.Matrix4())
      root.add(skin);joints.push(skin)
    }
    town.add(root);figures.push({root,joints,way:rnd()*6})
  }
  const all=[scene];scene.traverse(o=>all.push(o))
  return {scene,town,sun,figures,all}
}
function perform({figures,town},frame,rnd){
  town.visible=frame%90<82
  for(const {root,joints,way} of figures){
    // Walk a while and stand a while. Whoever moved unseen and stands when he
    // comes into sight has to be found where he is, not where he was.
    if((frame+way*9)%23<9){
      root.position.x+=.21*Math.sin(way+frame*.02);root.position.z+=.21*Math.cos(way+frame*.02);root.rotation.y=way+frame*.02
      joints.forEach((o,k)=>{if(k%4!==2&&k&&!o.isSkinnedMesh)o.rotation.z=.8*Math.sin(frame*.1+k)})
    }
    if(rnd()<.01)root.visible=!root.visible
    if(rnd()<.02)joints[2].visible=!joints[2].visible
    if(rnd()<.02)joints[5].getWorldPosition(new T.Vector3())
    if(rnd()<.004){const o=joints[7];if(o.parent)o.parent.remove(o);else root.add(o)}
  }
}

test('nobody who could be seen, or whose shadow could, is ever caught asleep',()=>{
  for(const seed of [2,29]){
    const a=troupe(seed),b=troupe(seed),flat=flatScene(b.scene),x=random(seed+1),y=random(seed+1)
    a.all.forEach((o,i)=>{b.all[i].uuid=o.uuid})
    const camera=new T.PerspectiveCamera(48,1.8,.1,60),box=new T.OrthographicCamera(-12,12,12,-12,.5,76)
    const light=new T.Frustum(),lamp={shadow:{updateMatrices(){},getFrustum:()=>light}}
    let drawn=0,given=0,cast
    const map={render(lights,scene,eye){cast=picture(scene,eye,light)}}
    enableShadowLayer(map,flat)
    for(let frame=0;frame<400;frame++){
      perform(a,frame,x);perform(b,frame,y)
      camera.position.set(20*Math.sin(frame*.013),2.2,20*Math.cos(frame*.017));camera.rotation.y=frame*.031;camera.updateMatrixWorld()
      for(const s of [a,b]){s.sun.position.set(-14,18,-18).add(camera.position);s.sun.target.position.copy(camera.position);s.sun.target.updateMatrixWorld()}
      box.position.copy(a.sun.position);box.lookAt(camera.position);box.updateMatrixWorld()
      light.setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(box.projectionMatrix,box.matrixWorldInverse))
      a.scene.updateMatrixWorld()
      const dark=frame%5===0
      flat.look(camera,dark?null:light,false)
      b.scene.updateMatrixWorld()
      const wanted=picture(a.scene,camera),shade=dark?[]:picture(a.scene,camera,light)
      flat.render({render(scene){
        assert.deepEqual(picture(scene,camera),wanted,'frame '+frame)
        drawn+=wanted.length;given+=scene.children.length
        if(!dark)map.render([lamp],scene,camera)
      }},camera)
      if(!dark)assert.deepEqual(cast,shade,'shadows of frame '+frame)
    }
    assert.ok(drawn>500&&given<drawn+400*3,`${given} things handed over to draw ${drawn}`)
  }
})

test('the short list is handed back even when a picture fails',()=>{
  const {scene}=grove(5,20),flat=flatScene(scene),{children}=scene
  assert.throws(()=>flat.render({render(){throw Error('lost')}},new T.PerspectiveCamera()),/lost/)
  assert.equal(scene.children,children)
})

// ---- A graphics card that only remembers what it was told ----
const enums={VERSION:7938,SHADING_LANGUAGE_VERSION:35724,SCISSOR_BOX:3088,VIEWPORT:2978,ACTIVE_UNIFORMS:35718,ACTIVE_ATTRIBUTES:35721}
const F=5126,V2=35664,V3=35665,M3=35675,M4=35676
const struct=(name,n,fields)=>Array.from({length:n},(_,i)=>Object.entries(fields).map(([k,type])=>({name:`${name}[${i}].${k}`,type,size:1}))).flat()
// Three writes the number of lamps into the source. A real card lists as many.
const lamps={
  pointLights:{position:V3,color:V3,distance:F,decay:F},directionalLights:{direction:V3,color:V3},
  directionalLightShadows:{shadowIntensity:F,shadowBias:F,shadowNormalBias:F,shadowRadius:F,shadowMapSize:V2},
  hemisphereLights:{direction:V3,skyColor:V3,groundColor:V3}
}
const listen=source=>[
  ...['modelMatrix','modelViewMatrix','projectionMatrix','viewMatrix'].map(name=>({name,type:M4,size:1})),
  {name:'normalMatrix',type:M3,size:1},{name:'diffuse',type:V3,size:1},{name:'opacity',type:F,size:1},{name:'ambientLightColor',type:V3,size:1},
  ...Object.entries(lamps).flatMap(([name,fields])=>struct(name,+(source.match(new RegExp('uniform \\w+ '+name+'\\[ *(\\d+)'))?.[1]??0),fields))
]
function card(tape){
  let next=1e5,program=null
  const own={
    canvas:{width:64,height:64,addEventListener(){},removeEventListener(){}},drawingBufferWidth:64,drawingBufferHeight:64,sent:0,once:0,
    getContextAttributes:()=>({}),isContextLost:()=>false,getExtension:()=>null,getSupportedExtensions:()=>[],
    getShaderPrecisionFormat:()=>({precision:23}),
    getParameter:p=>p===enums.VERSION?'WebGL 2.0':p===enums.SHADING_LANGUAGE_VERSION?'WebGL GLSL ES 3.00':p===enums.SCISSOR_BOX||p===enums.VIEWPORT?[0,0,64,64]:4096,
    getShaderParameter:()=>true,getShaderInfoLog:()=>'',getProgramInfoLog:()=>'',createProgram:()=>({held:new Map(),source:''}),
    shaderSource(shader,text){shader.text=text},attachShader(p,shader){p.source+=shader.text},
    getProgramParameter:(p,k)=>k===enums.ACTIVE_UNIFORMS?(o=>{gl.once+=o.length;return o})(p.told=listen(p.source)).length:k===enums.ACTIVE_ATTRIBUTES?0:true,
    getActiveUniform:(p,i)=>p.told[i],getUniformLocation:(p,name)=>name,getUniformBlockIndex:()=>0,
    checkFramebufferStatus:()=>36053,getError:()=>0,useProgram(p){program=p}
  }
  const draw=()=>tape.push([...program.held].sort(([a],[b])=>a<b?-1:1).map(([k,v])=>k+'='+v).join(' '))
  Object.assign(own,enums,{drawElements:draw,drawArrays:draw})
  const gl=new Proxy(own,{get(o,k){
    if(k in o||typeof k==='symbol')return o[k]
    if(/^[A-Z][A-Z0-9_]*$/.test(k))return o[k]=next++
    if(/^uniform/.test(k))return o[k]=(name,...v)=>{
      o.sent++;assert.ok(typeof name==='string')
      program.held.set(name,k.startsWith('uniformMatrix')?[...v[1]].join():typeof v[0]==='object'?[...v[0]].map(Math.fround).join():v.map(Math.fround).join())
    }
    return o[k]=k.startsWith('create')?()=>({}):()=>{}
  }})
  return gl
}
const later=globalThis.requestAnimationFrame
function film(tuned){
  const tape=[],gl=card(tape),renderer=new T.WebGLRenderer({canvas:gl.canvas,context:gl}),feed=uniformFeed(),rnd=random(8)
  const scene=new T.Scene(),near=new T.PerspectiveCamera(),mirror=new T.PerspectiveCamera(70)
  const bulbs=[0,1,2].map(()=>new T.PointLight(0xffaa77,3,5,2)),sky=new T.HemisphereLight(),suns=[new T.DirectionalLight(),new T.DirectionalLight()]
  scene.add(...bulbs,sky,...suns)
  const things=Array.from({length:9},(_,i)=>new T.Mesh(new T.BoxGeometry(),i%3?new T.MeshLambertMaterial({color:i*7000}):new T.MeshStandardMaterial({flatShading:i%2===0})))
  scene.add(...things)
  renderer.shadowMap.enabled=suns[0].castShadow=things[0].castShadow=true
  near.position.z=8;mirror.position.set(1,2,9)
  for(let frame=0;frame<60;frame++){
    if(frame%4===1)for(const o of [...things,...bulbs,near])if(rnd()<.4){o.position.x+=rnd()-.5;o.rotation.y+=rnd()-.5}
    if(frame%7===2)bulbs[frame%3].color.setHSL(rnd(),1,.5)
    if(frame%9===3)bulbs[frame%3].distance=rnd()*6
    if(frame%11===4){suns[0].intensity=rnd();sky.color.setHSL(rnd(),1,.5)}
    // A new kind of surface, and one fewer lamp, in the middle of the play.
    if(frame===20)scene.add(new T.Mesh(new T.SphereGeometry(),new T.MeshPhongMaterial()))
    if(frame===40)scene.remove(bulbs[2])
    if(tuned)feed(renderer)
    if(frame%3===0)renderer.render(scene,mirror)
    renderer.render(scene,near)
  }
  return {tape,sent:gl.sent,once:gl.once}
}

test('a shader hears the same of lamps and places as from Three alone',()=>{
  globalThis.requestAnimationFrame??=()=>0
  globalThis.self??=globalThis
  try{
    const plain=film(false),tuned=film(true)
    assert.ok(plain.tape.length>600)
    assert.deepEqual(tuned.tape,plain.tape)
    // A program tuned after its first picture is told everything once more.
    assert.ok(tuned.sent<=plain.sent+tuned.once,`${tuned.sent} calls against ${plain.sent}`)
  }finally{globalThis.requestAnimationFrame=later}
})
