import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {flatScene} from '../src/flat-scene.js'
import {uniformFeed} from '../src/uniform-feed.js'
import {enableShadowLayer} from '../src/rendering.js'
import {random} from '../src/art.js'
import {SunView,flatten,layPlanes,meets} from '../src/sun-view.js'
import {lookOut} from '../src/visibility.js'
import {resident} from '../src/citizens.js'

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

test('matching skins reuse only a live sibling transform and keep independent bind matrices',()=>{
  const scene=new T.Scene(),parent=new T.Group(),a=new T.SkinnedMesh(),b=new T.SkinnedMesh(),c=new T.SkinnedMesh()
  scene.add(parent);parent.add(a,b,c)
  flatScene(scene)
  c.bindMode=T.DetachedBindMode
  c.bindMatrix.makeTranslation(7,1,2)
  let products=0,inverses=0
  for(const part of [a,b,c]){
    part.matrixWorld.multiplyMatrices=function(...args){products++;return T.Matrix4.prototype.multiplyMatrices.apply(this,args)}
    part.bindMatrixInverse.invert=function(){inverses++;return T.Matrix4.prototype.invert.call(this)}
  }
  function check(){
    parent.rotation.y+=.3
    scene.updateMatrixWorld()
    for(const part of [a,b,c]){
      const world=parent.matrixWorld.clone().multiply(part.matrix)
      assert.deepEqual(part.matrixWorld.elements,world.elements)
      assert.deepEqual(part.bindMatrixInverse.elements,(part===c?c.bindMatrix.clone():world).invert().elements)
    }
  }
  check()
  assert.equal(products,1)
  assert.equal(inverses,2)
  assert.notEqual(a.matrixWorld,b.matrixWorld)
  assert.notEqual(a.bindMatrixInverse,b.bindMatrixInverse)
  b.position.x=1;check()
  a.position.x=1;check()
  a.position.x=b.position.x=0;check()
})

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

test('the lake sees the same lights and moving houses in order without walking the town',()=>{
  const scene=new T.Scene(),flat=flatScene(scene),{children}=scene,camera=new T.PerspectiveCamera()
  camera.layers.set(2)
  const road=new T.Group(),house=new T.Group(),door=new T.Mesh(),lamp=new T.PointLight(),sun=new T.DirectionalLight()
  for(const o of [lamp,house,door,sun])o.layers.enable(2)
  scene.add(lamp,road,sun);road.add(house);house.add(door)
  const town=new T.Group()
  scene.add(town)
  for(let i=0;i<100;i++)town.add(new T.Mesh())
  const reflected=root=>{
    const ids=[]
    root.traverseVisible(o=>{if(o.layers.test(camera.layers)&&(o.isLight||o.isMesh))ids.push(o.id)})
    return ids
  }
  function check(){
    scene.updateMatrixWorld()
    const wanted=reflected(scene)
    flat.mirror({render(root,eye){
      assert.equal(eye,camera)
      assert.deepEqual(reflected(root),wanted)
      assert.ok(!root.children.includes(town))
    }},camera)
    assert.equal(scene.children,children)
  }
  check()
  road.visible=false;check()
  road.visible=true;door.layers.set(3);check()
  door.layers.enable(2);check()
  const cellar=new T.Group(),window=new T.Mesh()
  window.layers.enable(2);cellar.add(window);road.add(cellar);check()
  house.removeFromParent();check()
  assert.throws(()=>flat.mirror({render(){throw Error('lost')}},camera),/lost/)
  assert.equal(scene.children,children)
})

test('a shadow-only batch skips the colour list and Light builds no shadow list',()=>{
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(),flat=flatScene(scene)
  const face=new T.Mesh(),depth=new T.Mesh()
  face.frustumCulled=depth.frustumCulled=false
  depth.layers.set(3);depth.castShadow=true
  scene.add(face,depth);scene.updateMatrixWorld()
  for(const high of [true,false,true]){
    flat.render({render(root){
      assert.deepEqual(root.children,[face])
      flat.shorten([])
      assert.deepEqual(root.children,high?[depth]:[])
    }},camera,high)
  }
})

// ---- A graphics card that only remembers what it was told ----
const enums={VERSION:7938,SHADING_LANGUAGE_VERSION:35724,SCISSOR_BOX:3088,VIEWPORT:2978,ACTIVE_UNIFORMS:35718,ACTIVE_ATTRIBUTES:35721}
const F=5126,V2=35664,V3=35665,V4=35666,M3=35675,M4=35676
const struct=(name,n,fields)=>Array.from({length:n},(_,i)=>Object.entries(fields).map(([k,type])=>({name:`${name}[${i}].${k}`,type,size:1}))).flat()
// Three writes the number of lamps into the source. A real card lists as many.
const lamps={
  pointLights:{position:V3,color:V3,distance:F,decay:F},directionalLights:{direction:V3,color:V3},
  directionalLightShadows:{shadowIntensity:F,shadowBias:F,shadowNormalBias:F,shadowRadius:F,shadowMapSize:V2},
  hemisphereLights:{direction:V3,skyColor:V3,groundColor:V3}
}
const long=(source,name,type)=>[...source.matchAll(new RegExp('uniform \\w+ '+name+'\\[ *(\\d+)','g'))].slice(0,1).map(([,n])=>({name:name+'[0]',type,size:+n}))
const listen=source=>[
  ...long(source,'air',V4),...long(source,'spots',V3),...long(source,'steps',F),...long(source,'turns',M4),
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
  // Nobody asks where a lamp of no colour stands or how far it would reach.
  const dark=k=>/^pointLights/.test(k)&&!k.endsWith('color')&&program.held.get(k.replace(/\w+$/,'color'))==='0,0,0'
  const draw=()=>tape.push([...program.held].sort(([a],[b])=>a<b?-1:1).map(([k,v])=>k+'='+(dark(k)?'dark':v)).join(' '))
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
  // Lists of every make. Three sends each of them with every material.
  const own={air:{value:new Float32Array(20)},spots:{value:[new T.Vector3(),new T.Vector3(1,2,3)]},steps:{value:[0,.5,1]},turns:{value:[new T.Matrix4(),new T.Matrix4()]}}
  const lists=[0,1,2].map(i=>new T.Mesh(new T.BoxGeometry(),new T.ShaderMaterial({uniforms:own,vertexShader:'uniform mat4 turns[2]; void main(){gl_Position=turns[1]*vec4(position,1.);}',
    fragmentShader:'uniform vec4 air[5]; uniform vec3 spots[2]; uniform float steps[3]; void main(){gl_FragColor=air[4]+steps[2]*spots[1].xyzz;}',side:i?T.DoubleSide:T.FrontSide})))
  scene.add(...lists)
  renderer.shadowMap.enabled=suns[0].castShadow=things[0].castShadow=true
  near.position.z=8;mirror.position.set(1,2,9)
  for(let frame=0;frame<60;frame++){
    if(frame%4===1)for(const o of [...things,...bulbs,near])if(rnd()<.4){o.position.x+=rnd()-.5;o.rotation.y+=rnd()-.5}
    if(frame%7===2)bulbs[frame%3].color.setHSL(rnd(),1,.5)
    if(frame%9===3)bulbs[frame%3].distance=rnd()*6
    if(frame%13===5)bulbs[1].intensity=bulbs[1].intensity?0:3
    if(frame%5===1)own.air.value[frame%20]=rnd()
    if(frame%6===1)own.spots.value[frame%2].x=rnd()
    if(frame%8===1)own.steps.value[frame%3]=rnd()
    if(frame%9===1)own.turns.value[1].makeRotationX(rnd())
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

test('a box in a plain list meets a view, or the light that falls into it, as a box of Three does',()=>{
  const rnd=random(52),boxes=Array.from({length:400},()=>{
    const at=new T.Vector3(rnd()*90-45,rnd()*30-10,rnd()*90-45)
    return new T.Box3(at,at.clone().add(new T.Vector3(rnd()*9,rnd()*6,rnd()*9)))
  })
  const list=flatten(boxes),camera=new T.PerspectiveCamera(56,1.7,.1,60),sun=new T.DirectionalLight(),planes=new Float64Array(24),matrix=new T.Matrix4()
  const shade=sun.shadow.camera
  Object.assign(shade,{left:-20,right:20,top:20,bottom:-20,near:.5,far:70});shade.updateProjectionMatrix()
  const seen=new Set()
  for(let round=0;round<30;round++){
    camera.position.set(rnd()*40-20,3,rnd()*40-20);camera.rotation.set(rnd()*.6-.3,rnd()*6.3,0);camera.updateMatrixWorld()
    sun.position.copy(camera.position).add(new T.Vector3(-14,18+rnd(),-18));sun.target.position.copy(camera.position)
    sun.updateMatrixWorld();sun.target.updateMatrixWorld();sun.shadow.updateMatrices(sun)
    const view=new T.Frustum().setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)),light=new SunView(sun.shadow)
    layPlanes(view,planes);light.aim(camera,sun,round%4!==0);light.lay()
    boxes.forEach((box,i)=>{
      const a=view.intersectsBox(box),b=light.intersectsBox(box)
      assert.equal(meets(planes,list,i),a);assert.equal(light.takes(list,i),b)
      seen.add(a+'/'+b)
    })
  }
  assert.equal(seen.size,4)
})

test('a resident who was out of sight comes back exactly as one who never was',t=>{
  const old=Object.getOwnPropertyDescriptor(globalThis,'document'),brush=new Proxy({},{get:(o,k)=>o[k]??(()=>brush)})
  globalThis.document={createElement:()=>({getContext:()=>brush})}
  t.after(()=>{if(old)Object.defineProperty(globalThis,'document',old);else delete globalThis.document})
  const near=new T.PerspectiveCamera(56,1.7,.1,90),away=new T.PerspectiveCamera(56,1.7,.1,90),p=new T.Vector3(1,0,5)
  near.position.set(0,2,9);near.updateMatrixWorld()
  away.position.set(0,2,9);away.rotation.y=Math.PI;away.updateMatrixWorld()
  let spared=0
  for(const [kind,trade] of [['cat',''],['rabbit','bakery'],['moth',''],['otter',''],['mouse','clockworks']]){
    const play=blink=>{
      const scene=new T.Group(),animate=resident(scene,kind,0,0,0,1,{trade,variant:2}),root=animate(0,true),poses=[],fore=root.getObjectByName('fore1')
      for(let i=1;i<260;i++){
        const hidden=blink&&(i>40&&i<90||i>120&&i<230)
        lookOut(hidden?away:near,null)
        root.position.x=i>150?.012*(i-150):0
        // Behind the back of the lens he also goes too far away for a face.
        p.z=i>200?48:5
        const before=JSON.stringify(fore.rotation)
        animate(i/60,{p},.3*Math.sin(i*.02),false,i>150?.7:0)
        if(hidden){spared+=before===JSON.stringify(fore.rotation);continue}
        const pose=[]
        root.traverseVisible(o=>pose.push(...o.position,...o.quaternion,...o.scale,+o.visible,...o.morphTargetInfluences??[]))
        poses[i]=pose
      }
      return poses
    }
    const always=play(false),sometimes=play(true)
    sometimes.forEach((pose,i)=>assert.deepEqual(pose,always[i],`${kind} in frame ${i}`))
  }
  assert.ok(spared>500,'nobody was spared')
})
