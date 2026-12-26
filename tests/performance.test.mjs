import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {batcher,geo} from '../src/art.js'
import {createBloom,pairedTaps} from '../src/bloom.js'
import {prepareScenery,prepareFixtures} from '../src/distance.js'
import {boundLights,localLights,lampPool,solidShadow,sunDepth} from '../src/lamplight.js'
import {checkFixed,fixed,prepareDraws,showBranch,enableShadowLayer,shadowLayer,pointScale,sceneScale} from '../src/rendering.js'
import {waters} from '../src/water.js'
import {lighting,viewSlide} from '../src/light.js'
import {SunView} from '../src/sun-view.js'
import {splitBuildings,tileSurface} from '../src/visibility.js'

// Run a few plain lines of a shader for one axis at a time, so that the tests
// check the formulas the game draws with and not a second copy of them.
const mix=(a,b,f)=>a+(b-a)*f
const shaderMaths={mix,min:Math.min,max:Math.max,abs:Math.abs,fract:x=>x-Math.floor(x),
  smoothstep:(a,b,x)=>T.MathUtils.smoothstep(x,a,b)}
function shaderLines(code,start,end,inputs,outputs){
  const from=code.indexOf(start),to=code.indexOf(end,from)
  assert.ok(from>=0&&to>from,start)
  const body=code.slice(from,to).replace(/\bvec2 (?=\w+=)/g,'let ').replace(/\bp\.xy\b/g,'p')
  const run=new Function(...Object.keys(shaderMaths),...inputs,body+';return {'+outputs+'}')
  return (...values)=>run(...Object.values(shaderMaths),...values)
}
// The material of the last pass, taken from a renderer that only looks on.
function onlooker(){
  const seen={},renderer={shadowMap:{render(){}},autoClear:true,getDrawingBufferSize:v=>v.set(...seen.size),
    setRenderTarget(){},render(o){if(o.material?.uniforms?.stretch)seen.grade=o.material}}
  return {seen,renderer}
}

function aim(camera,z){
  camera.lookAt(0,0,z)
  camera.updateMatrixWorld()
}

test('fixed shelving starts hidden when behind the lens and preserves stock order and surfaces across turns',()=>{
  const root=new T.Group(),batch=batcher(root)
  for(let i=0;i<72;i++)batch.put(i%2?'gilt':'walnut',0xbb4400+i,i%3-1,0,i%2?9:14,.21)
  batch.flush()
  const shelf=root.children[0]
  shelf.castShadow=false
  const show=prepareFixtures(root,{indoors:true})
  const eye=new T.PerspectiveCamera(60,1,.06,20)
  show(eye)
  assert.equal(shelf.visible,false)
  for(const z of [12,0,12,0]){
    eye.position.z=z;aim(eye,19);show(eye)
    assert.equal(shelf.visible,true)
    assert.equal(shelf.count,z?36:72)
    for(let i=0;i<shelf.count;i++){
      const id=z?2*i:i,c=new T.Color()
      shelf.getColorAt(i,c)
      assert.equal(c.getHex(),0xbb4400+id)
      assert.equal(shelf.geometry.attributes.finishId.getX(i),id%2?3:2)
      assert.equal(shelf.instanceMatrix.array[16*i+14],id%2?9:14)
    }
    const v=shelf.instanceMatrix.version
    show(eye)
    assert.equal(shelf.instanceMatrix.version,v)
  }
})

test('a shadow may enter the picture from outside it, including after the sun moves',()=>{
  const eye=new T.PerspectiveCamera(55,1,.05,45),sun=new T.DirectionalLight()
  const view=new SunView(sun.shadow)
  sun.shadow.getFrustum=()=>view
  Object.assign(sun.shadow.camera,{left:-18,right:18,top:18,bottom:-18})
  sun.shadow.camera.updateProjectionMatrix()
  for(const side of [1,-1]){
    sun.position.set(18*side,0,-8)
    sun.target.position.set(0,0,-8)
    sun.target.updateMatrixWorld();sun.updateMatrixWorld()
    sun.shadow.updateMatrices(sun)
    view.aim(eye,sun,true)
    for(const sign of [-1,1]){
      const ball=new T.Sphere(new T.Vector3(9*side*sign,0,-8),.4)
      const box=ball.getBoundingBox(new T.Box3())
      assert.equal(view.intersectsSphere(ball),sign===1)
      assert.equal(view.intersectsBox(box),sign===1)
    }
    view.aim(eye,sun,false)
    assert.ok(view.intersectsSphere(new T.Sphere(new T.Vector3(-9*side,0,-8),.4)))
  }
})

test('the light pool matches a full stable distance sort, including ties, handoff and fewer lamps',()=>{
  const pick=lampPool(6),sources=Array.from({length:95},(_,i)=>new T.Vector3(i%3,i%4,(i*3)%5))
  const original=sources.slice()
  for(const p of [new T.Vector3(),new T.Vector3(2,7,-4),new T.Vector3(5,3,9)]){
    const sorted=sources.slice().sort((a,b)=>a.distanceToSquared(p)-b.distanceToSquared(p))
    pick(sources,p).forEach((source,i)=>assert.equal(source,sorted[i]))
    assert.deepEqual(sources,original)
  }
  assert.deepEqual(pick(sources.slice(0,1),sources[0]),[sources[0],null,null,null,null,null,null])
})

test('Light leaves a room without keeping its lamps or searching the streets for replacements',()=>{
  const scene=new T.Scene(),lights=lighting(scene),eye=new T.PerspectiveCamera(),{renderer,seen}=onlooker()
  seen.size=[960,540];lights.resize(renderer,false)
  const p=new T.Vector3(),room={},lamps=scene.children.filter(o=>o.isPointLight&&o.layers.test(eye.layers)).slice(2)
  scene.userData.lanterns=[1,2,3].map(x=>new T.Vector3(x,1,0))
  lights.render(renderer,eye,{p,room},false)
  assert.equal(lamps.filter(l=>l.intensity>0).length,3)
  scene.userData.lanterns={[Symbol.iterator](){assert.fail('searched the streets')}}
  lights.render(renderer,eye,{p},false)
  assert.equal(lamps.length,6)
  assert.ok(lamps.every(l=>l.intensity===0))
  lights.dispose()
})

test('patches share buffers and keep triangles crossing a cell or screen edge',()=>{
  const scene=new T.Scene(),g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute([
    0,0,8, 1,0,8, 0,1,8,
    0,0,-8, 1,0,-8, 0,1,-8,
    12,0,-8, 0,0,-8, 12,1,-8
  ],3))
  g.setIndex([0,1,2,3,4,5,6,7,8])
  const mesh=new T.Mesh(g)
  mesh.receiveShadow=true
  scene.add(mesh)
  const cull=tileSurface(mesh,4)
  const camera=new T.PerspectiveCamera(50,1,.1,100)
  function seen(z){
    aim(camera,z)
    cull(0,camera)
    return scene.children.filter(draw=>draw.visible).flatMap(draw=>{
      assert.equal(draw.geometry.attributes.position,g.attributes.position)
      assert.equal(draw.geometry.index,g.index)
      assert.equal(draw.receiveShadow,true)
      const {start,count}=draw.geometry.drawRange
      return [...g.index.array.slice(start,start+count)]
    })
  }
  assert.deepEqual(seen(-1),[3,4,5,6,7,8])
  assert.deepEqual(seen(1),[0,1,2])
  camera.position.set(0,0,50)
  assert.deepEqual(seen(0),[3,4,5,0,1,2,6,7,8])
  assert.equal(scene.children.filter(o=>o.visible).length,1)
  assert.equal(g.index.version,0)
})

test('shadow patches keep independent caster bounds outside the camera view',()=>{
  const scene=new T.Scene(),g=new T.PlaneGeometry(40,2,4,1)
  const mesh=new T.Mesh(g)
  mesh.castShadow=true
  scene.add(mesh)
  tileSurface(mesh,10)
  assert.ok(scene.children.length>1)
  let count=0
  for(const part of scene.children){
    assert.ok(part.frustumCulled&&part.castShadow&&part.visible)
    const {start,count:n}=part.geometry.drawRange
    count+=n
    for(let i=start;i<start+n;i++){
      const p=new T.Vector3().fromBufferAttribute(g.attributes.position,g.index.getX(i))
      assert.ok(part.geometry.boundingSphere.distanceToPoint(p)<1e-6)
    }
  }
  assert.equal(count,g.index.count)
})

test('moving between architecture batches preserves each finish, colour and transform',()=>{
  const scene=new T.Scene(),batch=batcher(scene)
  for(let i=0;i<200;i++)batch.put(['lime','gilt','walnut'][i%3],0x282950+i,i%2?50:-50,i,0,.6,1,.5,0,i)
  batch.flush()
  const original=scene.children[0]
  splitBuildings(scene)
  assert.equal(scene.children.length,2)
  const ids=new Set()
  for(const part of scene.children){
    assert.ok(part.castShadow&&part.receiveShadow)
    assert.equal(part.material,original.material)
    assert.equal(part.geometry.index,original.geometry.index)
    for(let j=0;j<part.count;j++){
      const m=new T.Matrix4(),c=new T.Color()
      part.getMatrixAt(j,m)
      const id=m.elements[13]
      ids.add(id)
      part.getColorAt(j,c)
      const om=new T.Matrix4(),oc=new T.Color()
      original.getMatrixAt(id,om)
      original.getColorAt(id,oc)
      assert.ok(c.equals(oc)&&m.equals(om))
      assert.equal(part.geometry.attributes.finishId.getX(j),[0,3,2][id%3])
    }
  }
  assert.equal(ids.size,original.count)
})

test('camera turns refresh foliage without motion or repeated stationary uploads',()=>{
  const scene=new T.Scene(),batch=batcher(scene)
  for(let i=0;i<200;i++)batch.put('leaf',i%2?0xff0000:0x00ff00,0,0,i%2?21:-21,.2)
  batch.flush()
  const update=prepareScenery(scene),camera=new T.PerspectiveCamera(60,1,.05,150)
  function check(z){
    aim(camera,z)
    update(0,camera)
    const visible=scene.children.filter(o=>o.visible)
    assert.equal(visible.length,1)
    const [draw]=visible
    assert.equal(draw.count,100)
    assert.equal(draw.receiveShadow,true)
    for(let i=0;i<100;i++){
      assert.equal(draw.instanceMatrix.array[i*16+14],z)
      assert.equal(draw.instanceColor.array[i*3],z>0?1:0)
    }
    return draw
  }
  const near=check(-21),version=near.instanceMatrix.version
  assert.equal(near.geometry,geo.leaf)
  assert.equal(check(-21).instanceMatrix.version,version)
  assert.ok(check(21).instanceMatrix.version>version)
  scene.userData.reduced=true
  assert.notEqual(check(21).geometry,geo.leaf)
  camera.position.z=-130
  aim(camera,0)
  update(1,camera)
  assert.equal(scene.children.filter(o=>o.visible).length,0)
  camera.position.z=0
  scene.userData.reduced=false
  assert.equal(check(-21).geometry,geo.leaf)
})

test('only newly visible foliage needs uploading as the view widens',()=>{
  const scene=new T.Scene(),batch=batcher(scene)
  for(const x of [0,7,12])for(let i=0;i<80;i++)batch.put('leaf',0x359f77,x,0,-15,.1)
  batch.flush()
  const update=prepareScenery(scene),camera=new T.PerspectiveCamera(30,1,.05,150)
  update(0,camera)
  const draw=scene.children.find(o=>o.visible)
  assert.equal(draw.count,80)
  draw.instanceMatrix.clearUpdateRanges()
  draw.instanceColor.clearUpdateRanges()
  for(const fov of [60,90]){
    camera.fov=fov
    camera.updateProjectionMatrix()
    update(1,camera)
  }
  assert.equal(draw.count,240)
  assert.deepEqual(draw.instanceMatrix.updateRanges,[{start:80*16,count:160*16}])
  assert.deepEqual(draw.instanceColor.updateRanges,[{start:80*3,count:160*3}])
})

test('paired bloom taps reconstruct every original Gaussian weight',()=>{
  for(const radius of [3,5,7,9,11]){
    const weights=Array.from({length:radius},(_,i)=>Math.exp(-.5*i*i/(radius*radius)))
    const norm=1+2*weights.slice(1).reduce((sum,x)=>sum+x,0)
    const recovered=new Float64Array(radius)
    for(const {weight,offset} of pairedTaps(weights)){
      const i=Math.floor(offset),fraction=offset-i
      recovered[i]+=weight*(1-fraction)
      recovered[i+1]+=weight*fraction
    }
    weights.forEach((w,i)=>assert.ok(Math.abs(recovered[i]-w/norm)<1e-12))
  }
})

test('bloom retains all five scales without intermediate depth or a full-size blend',()=>{
  const bloom=createBloom(),image=new T.Texture(),sizes=[]
  let target,spreads=0
  const renderer={
    autoClear:true,
    setRenderTarget(t){target=t},
    render(quad){
      assert.equal(this.autoClear,false)
      assert.equal(target.depthBuffer,false)
      assert.equal(quad.material.depthTest,false)
      assert.equal(quad.material.depthWrite,false)
      // Four samples, each a quarter of an output pixel from its centre.
      const {spread}=quad.material.uniforms
      if(spread)assert.deepEqual(spread.value.toArray(),[.25/target.width,.25/target.height])
      spreads+=!!spread
      sizes.push(target.width)
    }
  }
  bloom.setSize(512,256)
  bloom.render(renderer,image)
  assert.deepEqual(sizes,[256,256,256,128,128,64,64,32,32,16,16,256])
  assert.equal(bloom.texture,target.texture)
  assert.equal(spreads,1)
  assert.equal(renderer.autoClear,true)
})

test('light rejection keeps the soft sun shadow, Three’s other filters, spotlights and clearcoat path',()=>{
  const shader={fragmentShader:'#include <lights_fragment_begin>',uniforms:{}}
  localLights(shader)
  localLights(shader)
  const code=shader.fragmentShader
  assert.match(code,/pointLight\.distance <= 0\.0/)
  assert.match(code,/getPointLightInfo[\s\S]*getPointShadow[\s\S]*RE_Direct\(/)
  const original=T.ShaderChunk.lights_fragment_begin
  const spot=s=>s.slice(s.indexOf('#if ( NUM_SPOT_LIGHTS'),s.indexOf('#if ( NUM_DIR_LIGHTS'))
  assert.equal(spot(code),spot(original))
  const tail='#if ( NUM_RECT_AREA_LIGHTS'
  assert.equal(code.slice(code.indexOf(tail)),original.slice(original.indexOf(tail)))
  assert.equal(code.match(/uniform vec4 localVolume;/g).length,1)
  assert.match(code,/#ifdef USE_CLEARCOAT[\s\S]*getDirectionalLightInfo[\s\S]*sunShadow\([\s\S]*RE_Direct\(/)
  assert.equal(shader.uniforms.sunDepth,sunDepth)
  const lines=original.split('\n').filter(l=>l.includes('directLight.color *='))
  const sun=lines.filter(l=>l.includes('directionalShadowMap'))
  assert.equal(sun.length,1)
  for(const line of lines)assert.equal(code.includes(line),line!==sun[0])
  // Only the lookup changes. The visibility test around it stays.
  const [before,after]=sun[0].split(/getShadow\(.*vDirectionalShadowCoord\[ i \] \)/)
  assert.ok(code.split('\n').some(l=>l.startsWith(before+'sunShadow(')&&l.endsWith(after)))
})

// Both filters over the same depths. The first is written out as Three does it
// and the second is read from the shader.
test('four hardware comparisons return the same soft shadow as Three’s sixteen',()=>{
  const n=16,depth=Array.from({length:n*n},(_,i)=>(i*7919%97)/97)
  const lit=(x,y,z)=>Number(z<=depth[Math.min(n-1,Math.max(0,y))*n+Math.min(n-1,Math.max(0,x))])
  const shader={fragmentShader:'#include <lights_fragment_begin>',uniforms:{}}
  localLights(shader)
  const code=shader.fragmentShader.slice(shader.fragmentShader.indexOf('float sunShadow('))
  const taps=shaderLines(code,'vec2 texel=','float lit=',['p','size'],'wa,wb,a,b')
  const lit9=new Function('wa','wb','a','b','p','vec3','textureLod','sunDepth','return '+code.match(/float lit=([^;]+);/)[1])
  // Linear filtering blends the four comparisons around a sample point.
  function hardware(u,v,z){
    const x=u*n-.5,y=v*n-.5,i=Math.floor(x),j=Math.floor(y)
    return mix(mix(lit(i,j,z),lit(i+1,j,z),x-i),mix(lit(i,j+1,z),lit(i+1,j+1,z),x-i),y-j)
  }
  for(let k=0;k<4000;k++){
    const u=(k*.61803398875)%1,v=(k*.7548776662)%1,z=(k*.5698402910)%1
    const fx=(u*n+.5)%1,fy=(v*n+.5)%1,i=Math.round(u*n-fx-.5),j=Math.round(v*n-fy-.5)
    let expected=0
    ;[1-fy,1,1,fy].forEach((wy,b)=>[1-fx,1,1,fx].forEach((wx,a)=>{expected+=wx*wy*lit(i-1+a,j-1+b,z)}))
    const x=taps(u,n),y=taps(v,n),both=k=>({x:x[k],y:y[k]})
    const actual=lit9(both('wa'),both('wb'),both('a'),both('b'),{z},(...at)=>at,(_,at)=>hardware(...at))
    assert.ok(Math.abs(actual-expected)<1e-9,k+': '+actual+' '+expected)
  }
})

test('a sun shadow is solid through most of the map and eases out at the rim',()=>{
  const shader={fragmentShader:'#include <lights_fragment_begin>',uniforms:{}}
  localLights(shader)
  const code=shader.fragmentShader.slice(shader.fragmentShader.indexOf('float sunShadow('))
  const rim=shaderLines(code,'vec2 rim=','float open=',['p'],'rim')
  const result=new Function('mix','lit','open','strength','return '+code.match(/return (mix\([^;]+);/)[1])
  assert.match(code,/float open=max\(rim\.x,rim\.y\);/)
  // Zero comparisons lit is full shadow, and nine is none.
  const shade=t=>result(mix,0,rim(.5+t/2).rim,1)
  for(const side of [-1,1]){
    let last=0
    for(let t=0;t<=1;t+=1/64){
      const open=shade(side*t)
      assert.ok(open>=last&&(t>solidShadow||open===0),'at '+t)
      last=open
    }
    assert.ok(shade(side*.92)>.3&&shade(side*.92)<.7)
    assert.equal(shade(side),1)
  }
  assert.equal(result(mix,9,0,1),1)
  assert.equal(result(mix,0,0,.6),.4)
})

test('the shadow map compares depths as it filters, and the lake reads it with its own matrix',()=>{
  const scene=new T.Scene(),lights=lighting(scene),{sun}=lights,{seen,renderer}=onlooker()
  const eye=new T.PerspectiveCamera(56,16/9,.075,418),p=new T.Vector3(8,1.2,6),mirrored=[],drawn=[]
  seen.size=[960,540];scene.userData.lanterns=[]
  scene.userData.reflect=()=>mirrored.push(sun.shadow.matrix.clone())
  lights.resize(renderer,true,true)
  const {depthTexture}=sun.shadow.map
  assert.equal(depthTexture.compareFunction,T.LessEqualCompare)
  assert.equal(depthTexture.minFilter,T.LinearFilter);assert.equal(depthTexture.magFilter,T.LinearFilter)
  assert.equal(sunDepth.value,depthTexture)
  for(let i=0;i<5;i++){
    p.x+=1.7;eye.position.set(p.x-4,4,p.z-3);eye.lookAt(p);eye.updateMatrixWorld()
    lights.prepareSun(p,false,true,eye)
    drawn.push(sun.shadow.matrix.clone())
    lights.render(renderer,eye,{p},true)
    // The new matrix is back in place for the scene itself.
    assert.deepEqual(sun.shadow.matrix,drawn[i])
  }
  assert.deepEqual(mirrored[0],drawn[0],'a new map has no earlier matrix')
  for(let i=1;i<5;i++){
    assert.deepEqual(mirrored[i],drawn[i-1])
    assert.notDeepEqual(drawn[i],drawn[i-1])
  }
  // A map that was given back and made again starts over.
  lights.resize(renderer,false,true);lights.resize(renderer,true,true)
  mirrored.length=0;p.x+=3
  lights.prepareSun(p,false,true,eye);lights.render(renderer,eye,{p},true)
  assert.deepEqual(mirrored[0],sun.shadow.matrix)
  lights.dispose()
})

test('the sun looks ahead of the camera and keeps Nyx’s own shadow solid',()=>{
  const scene=new T.Scene(),lights=lighting(scene),{sun}=lights
  const eye=new T.PerspectiveCamera(56,16/9,.075,418),p=new T.Vector3(8,1.2,6)
  const m=new T.Vector3(),ax=new T.Vector3(),ahead=new T.Vector3()
  let along=0
  for(const zoom of [.35,1.4,5.4])for(let i=0;i<72;i++){
    const a=i*Math.PI/36
    eye.position.set(p.x-zoom*Math.sin(a),p.y+1.2,p.z-zoom*Math.cos(a));eye.lookAt(p.x,p.y+1.2,p.z);eye.updateMatrixWorld()
    lights.prepareSun(p,false,true,eye)
    m.copy(p).applyMatrix4(sun.shadow.matrix)
    assert.ok(Math.max(Math.abs(2*m.x-1),Math.abs(2*m.y-1))<=solidShadow,'faded at '+zoom+' m, turn '+i)
    ax.setFromMatrixColumn(sun.shadow.camera.matrixWorld,0)
    const facing=eye.getWorldDirection(ahead).dot(ax)
    if(Math.abs(facing)<.95)continue
    along++
    assert.ok((.5-m.x)*Math.sign(facing)>.1,'no ground gained at '+zoom+' m, turn '+i)
  }
  assert.ok(along>12)
})

test('the sun moves in whole shadow texels while Nyx walks and the camera turns',()=>{
  const scene=new T.Scene(),lights=lighting(scene),sun=scene.children.find(o=>o.castShadow)
  const eye=new T.PerspectiveCamera(56,16/9,.075,418),p=new T.Vector3(8,1.2,6),mark=new T.Vector3()
  const places=new Set()
  let first
  for(let i=0;i<720;i++){
    const a=i*Math.PI/360
    p.x+=.031;p.z-=.017;p.y=1.2+.4*Math.sin(i*.1)
    eye.position.set(p.x-5*Math.sin(a),p.y+2,p.z-5*Math.cos(a));eye.lookAt(p.x,p.y+1,p.z);eye.updateMatrixWorld()
    lights.prepareSun(p,false,true,eye)
    // One fixed point in the world always lands on the same part of a texel.
    mark.set(3,.5,-7).applyMatrix4(sun.shadow.matrix).multiplyScalar(2048)
    first??=mark.clone()
    for(const k of ['x','y'])assert.ok(Math.abs(mark[k]-first[k]-Math.round(mark[k]-first[k]))<1e-4,k+' '+i)
    places.add(Math.round(mark.x)+','+Math.round(mark.y))
  }
  assert.ok(places.size>100)
})

test('sliding the shadow map never fades or uncovers a shadow in view',()=>{
  const eye=new T.PerspectiveCamera(),p=new T.Vector3(),clip=new T.Matrix4(),view=new T.Frustum()
  const solid=19*solidShadow-.05
  let gained=0,before=0,after=0
  for(let i=0;i<900;i++){
    const spin=i*2.399963,axis=new T.Vector3(Math.cos(i*.37),0,Math.sin(i*.37))
    const zoom=[.35,1.4,2.9,5.4,9,16][i%6],tilt=-.3+1.25*((i*.618)%1)
    p.set(i%13-6,i%5,i%17-8)
    eye.fov=[50,56,72][i%3];eye.aspect=[.56,1.78,2.39][Math.floor(i/3)%3];eye.near=.075;eye.far=418
    eye.updateProjectionMatrix()
    eye.position.set(p.x-zoom*Math.sin(spin)*Math.cos(tilt),p.y+1.2+zoom*Math.sin(tilt),p.z-zoom*Math.cos(spin)*Math.cos(tilt))
    eye.lookAt(p.x,p.y+1.2,p.z);eye.updateMatrixWorld()
    view.setFromProjectionMatrix(clip.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse))
    const slide=viewSlide(eye,p,axis,solid),q=new T.Vector3()
    for(let j=0;j<240;j++){
      const r=60*Math.sqrt((j+.5)/240),a=j*2.399963
      q.set(p.x+r*Math.cos(a),p.y+[0,4,10,20][j%4],p.z+r*Math.sin(a))
      if(!view.containsPoint(q)||q.distanceTo(eye.position)>55)continue
      const t=q.sub(p).dot(axis),was=Math.abs(t)<=solid,is=Math.abs(t-slide)<=solid+1e-9
      assert.ok(!was||is,'lost at '+t.toFixed(2)+' after sliding '+slide.toFixed(2))
      before+=was;after+=is;gained+=is&&!was
    }
  }
  assert.ok(gained>.1*before,gained+' of '+before+' '+after)
})

test('finite local light volume includes every contributing point in camera space',()=>{
  const camera=new T.PerspectiveCamera(),p=new T.Vector3(-31,3,24)
  camera.position.set(73,11,59);camera.lookAt(p);camera.updateMatrixWorld()
  const lights=[new T.PointLight(0xffffff,1,4.2),new T.PointLight(0xddddff,2,6.8)]
  lights[0].position.copy(p).add(new T.Vector3(-.55,1.2,.61))
  lights[1].position.copy(p).add(new T.Vector3(5,2,-11))
  const sphere=boundLights(lights,p,camera.matrixWorldInverse)
  const center=new T.Vector3(sphere.x,sphere.y,sphere.z)
  for(const light of lights){
    const q=light.position.clone().applyMatrix4(camera.matrixWorldInverse)
    assert.ok(q.distanceTo(center)+light.distance<=sphere.w)
  }
  lights[1].intensity=0
  assert.ok(boundLights(lights,p,camera.matrixWorldInverse).w<6)
  lights[0].distance=0
  assert.ok(boundLights(lights,p,camera.matrixWorldInverse).w<0)
})

test('offscreen architecture still casts into the street and glass IDs follow each transform',()=>{
  const scene=new T.Scene(),batch=batcher(scene)
  for(let i=0;i<240;i++){
    const z=i%2?18:-18
    batch.put(['pane','gilt','walnut'][i%3],0xab0010+i,i*.001,0,z,.32,1,.55)
  }
  batch.flush()
  const update=prepareScenery(scene),eye=new T.PerspectiveCamera(50,1,.075,70)
  const sun=new T.OrthographicCamera(-9,9,9,-9,.1,40)
  const shadow=new T.Frustum()
  for(const side of [-1,1]){
    aim(eye,side);aim(sun,-side)
    shadow.setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(sun.projectionMatrix,sun.matrixWorldInverse))
    update(0,eye,null,shadow)
    const face=scene.children.find(m=>m.visible&&!m.castShadow)
    const depth=scene.children.find(m=>m.visible&&m.castShadow)
    assert.equal(face.count,120)
    assert.equal(depth.count,0)
    assert.ok(!depth.layers.test(eye.layers)&&depth.layers.isEnabled(shadowLayer))
    depth.onBeforeShadow()
    assert.equal(depth.count,120)
    for(let i=0;i<face.count;i++){
      const m=new T.Matrix4()
      face.getMatrixAt(i,m)
      assert.equal(m.elements[14],18*side)
      const id=Math.round(m.elements[12]*1000)
      assert.equal(face.geometry.attributes.finishId.getX(i),[6,3,2][id%3])
      const tint=new T.Color()
      face.getColorAt(i,tint)
      assert.equal(tint.getHex(),0xab0010+id)
      depth.getMatrixAt(i,m)
      assert.equal(m.elements[14],-18*side)
    }
    depth.onAfterShadow()
    const old=[face,depth].map(m=>m.instanceMatrix.version)
    update(1,eye,null,shadow)
    assert.deepEqual([face,depth].map(m=>m.instanceMatrix.version),old)
    scene.userData.reduced=true
    update(2,eye,null,shadow)
    assert.ok(!depth.visible)
    scene.userData.reduced=false
  }
})

test('covered triangles stay available below the sea and shoreline triangles remain visible',()=>{
  const scene=new T.Scene(),geometry=new T.PlaneGeometry(2,2,1,1)
  geometry.translate(0,0,-6)
  const land=new T.Mesh(geometry,new T.MeshBasicMaterial())
  scene.add(land)
  const cull=tileSurface(land,10,0,{mask:[1,1,1,0],height:.5})
  const eye=new T.PerspectiveCamera(60,1,.05,50)
  for(const [height,count] of [[2,3],[0,6],[1,3]]){
    eye.position.y=height;aim(eye,-6);cull(0,eye)
    const visible=scene.children.filter(s=>s.visible)
    assert.equal(visible.reduce((n,s)=>n+s.geometry.drawRange.count,0),count)
    const draw=visible[0].geometry
    const start=draw.drawRange.start
    assert.ok(draw.index.array.slice(start,start+3).includes(3))
  }
})

test('smaller full-detail groups keep their original vertex counts far from the camera',()=>{
  const scene=new T.Scene(),batch=batcher(scene)
  for(let i=0;i<79;i++)batch.put('orb',0x457a68,i*.02,0,-48,.125)
  batch.flush()
  const update=prepareScenery(scene)
  update(0,new T.PerspectiveCamera())
  assert.equal(scene.children.length,1)
  assert.equal(scene.children[0].geometry,geo.orb)
  assert.equal(scene.children[0].count,79)
})

test('full-resolution street ornaments are culled across town without changing their geometry or tint',()=>{
  const scene=new T.Group(),batch=batcher(scene)
  for(let i=0;i<48;i++)batch.put('ring',0x873123+i,i%6-3,0,i%2?16:-16,.14)
  batch.flush()
  const update=prepareScenery(scene),eye=new T.PerspectiveCamera(60,1,.05,120)
  for(const side of [-1,1,-1]){
    aim(eye,side)
    update(0,eye)
    const [draw]=scene.children
    assert.ok(draw.visible)
    assert.equal(draw.count,24)
    assert.equal(draw.geometry,geo.ring)
    for(let i=0;i<draw.count;i++){
      const tint=new T.Color()
      draw.getColorAt(i,tint)
      assert.equal((tint.getHex()-0x873123)%2,side===1?1:0)
      assert.equal(draw.instanceMatrix.array[16*i+14],16*side)
    }
    const version=draw.instanceMatrix.version
    update(1,eye)
    assert.equal(draw.instanceMatrix.version,version)
  }
})

test('switching to Light frees the High shadow target until the next shadow pass',async()=>{
  const {lighting}=await import('../src/light.js')
  const renderer={shadowMap:{},getDrawingBufferSize:v=>v.set(832,600)}
  const scene=new T.Scene(),lights=lighting(scene)
  const sun=scene.children.find(o=>o.castShadow)
  for(let i=0;i<3;i++){
    lights.resize(renderer,true)
    assert.ok(sun.castShadow)
    const target=new T.WebGLRenderTarget(2048,2048)
    let freed=0
    target.addEventListener('dispose',()=>freed++)
    sun.shadow.map=target
    lights.resize(renderer,true)
    assert.equal(freed,0)
    lights.resize(renderer,false)
    lights.resize(renderer,false)
    assert.equal(freed,1)
    assert.equal(sun.shadow.map,null)
    assert.equal(sun.castShadow,false)
  }
})

test('High draws a share of the canvas while points keep their size on screen',async()=>{
  const renderer={shadowMap:{},getRenderTarget:()=>null,setRenderTarget(t){this.target=t??this.target},compileAsync:async()=>{}}
  const lights=lighting(new T.Scene())
  async function drawn(w,h,high,scale){
    renderer.getDrawingBufferSize=v=>v.set(w,h)
    lights.resize(renderer,high,true,scale)
    renderer.target=null
    await lights.compile(renderer,new T.Group(),new T.PerspectiveCamera(),high)
    return renderer.target&&[renderer.target.width,renderer.target.height]
  }
  assert.deepEqual(await drawn(1920,1080,true,1),[1920,1080])
  assert.equal(pointScale.value,1);assert.equal(sceneScale.value,1)
  // Points follow the rows of the scene, not those of the canvas.
  assert.deepEqual(await drawn(3840,2160,true,.62),[2380,1339])
  assert.equal(pointScale.value,1339/1080);assert.equal(sceneScale.value,1339/2160)
  await drawn(1366,768,false)
  assert.equal(pointScale.value,768/1080);assert.equal(sceneScale.value,1)
  lights.dispose()
  pointScale.value=sceneScale.value=1
})

test('nine linear reads equal the sixteen of a Catmull-Rom enlargement',()=>{
  const scene=new T.Scene(),lights=lighting(scene),{seen,renderer}=onlooker(),eye=new T.PerspectiveCamera()
  scene.userData.lanterns=[];seen.size=[3840,2160]
  const stretch=scale=>{
    lights.resize(renderer,true,true,scale)
    lights.render(renderer,eye,{p:new T.Vector3()},true)
    return seen.grade.uniforms.stretch.value
  }
  assert.equal(stretch(1),false);assert.equal(stretch(.62),true)
  assert.deepEqual(seen.grade.uniforms.imageSize.value.toArray(),[2380,1339])
  const code=seen.grade.fragmentShader,size=100
  assert.match(code,/stretch\?sharp\(coord\):/)
  const weights=shaderLines(code,'vec2 w0=','vec2 a=(c-1.)',['f'],'w0,w1,w2,w3,w')
  const places=shaderLines(code,'vec2 a=(c-1.)','vec3 sum=',['c','w','w2','imageSize'],'a,b,d')
  lights.dispose();pointScale.value=sceneScale.value=1
  for(let i=0;i<=64;i++){
    const f=i/64,at=weights(f),w=[at.w0,at.w1,at.w2,at.w3],{a,b,d}=places(40.5,at.w,at.w2,size)
    assert.ok(Math.abs(at.w-w[1]-w[2])<1e-12)
    ;[[a,39.5],[b,40.5+w[2]/at.w],[d,42.5]].forEach(([x,y])=>assert.ok(Math.abs(x*size-y)<1e-9))
    const spline=[-.5*f+f*f-.5*f**3,1-2.5*f*f+1.5*f**3,.5*f+2*f*f-1.5*f**3,-.5*f*f+.5*f**3]
    // The two middle texels share one read, offset by their relative weight.
    const middle=w[1]+w[2],offset=w[2]/middle,read=[w[0],middle*(1-offset),middle*offset,w[3]]
    read.forEach((x,j)=>assert.ok(Math.abs(x-spline[j])<1e-12&&offset>=0&&offset<=1))
    assert.ok(Math.abs(read.reduce((a,b)=>a+b)-1)<1e-12)
  }
})

test('static scenery stays packed until a camera or sunlight change affects selection',()=>{
  const scene=new T.Group(),batch=batcher(scene)
  for(let i=0;i<128;i++)batch.put('cube',0xbb6688,0,0,i%2?-15:15,.4)
  batch.flush()
  const update=prepareScenery(scene),eye=new T.PerspectiveCamera(54,1,.1,60)
  const shadow=new T.Frustum(),sun=new T.OrthographicCamera(-3,3,3,-3,.1,35)
  const box=shadow.intersectsBox.bind(shadow)
  let checks=0
  shadow.intersectsBox=b=>{checks++;return box(b)}
  function light(z){
    aim(sun,z)
    shadow.setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(sun.projectionMatrix,sun.matrixWorldInverse))
  }
  function sample(){
    checks=0
    update(0,eye,null,shadow)
    const caster=scene.children.find(o=>o.castShadow)
    caster.onBeforeShadow()
    const z=caster.instanceMatrix.array[14]
    caster.onAfterShadow()
    assert.equal(caster.count,0)
    return z
  }
  light(1)
  assert.equal(sample(),15)
  assert.ok(checks>0)
  sample()
  assert.equal(checks,0)
  light(-1)
  assert.equal(sample(),-15)
  assert.ok(checks>0)
  eye.zoom=1.23;eye.updateProjectionMatrix()
  sample()
  assert.ok(checks>0)
  sample()
  assert.equal(checks,0)
  scene.userData.reduced=true
  sample()
  assert.ok(!scene.children.find(o=>o.castShadow).visible)
  scene.userData.reduced=false
  sample()
  assert.ok(checks>0)
})

test('short rows of elaborate shelf stock can cull the far wall without losing detail',()=>{
  const shelf=new T.Group(),batch=batcher(shelf)
  for(let i=0;i<20;i++)batch.put('orb',0xffaa33,0,i/20,i%2?5:-5,.13)
  batch.flush()
  const update=prepareFixtures(shelf,{indoors:true}),eye=new T.PerspectiveCamera(55,1,.05,30)
  for(const d of [1,-1,1]){
    aim(eye,d)
    update(eye)
    const [stock]=shelf.children
    assert.equal(stock.geometry,geo.orb)
    assert.equal(stock.count,10)
    for(let j=0;j<10;j++)assert.equal(stock.instanceMatrix.array[16*j+14],d*5)
  }
})

test('leaving both views clears a district before its packed offsets are reused',()=>{
  const root=new T.Group(),batch=batcher(root)
  for(const z of [-38,0,38])for(let i=0;i<30;i++){
    batch.put('walnut',0x703010+z+38,i%10-4.5,0,z+Math.floor(i/10)-1,.18)
  }
  batch.flush()
  const update=prepareScenery(root),eye=new T.OrthographicCamera(-8,8,8,-8,.1,21)
  const sun=eye.clone(),shadow=new T.Frustum(),clip=new T.Matrix4()
  const face=root.children.find(o=>!o.castShadow),depth=root.children.find(o=>o.castShadow)
  function verify(o,z){
    if(z===80){assert.ok(!o.visible);return}
    assert.ok(o.visible)
    assert.equal(o.count,30)
    for(let j=0;j<o.count;j++){
      assert.ok(Math.abs(o.instanceMatrix.array[16*j+14]-z)<=1)
      if(o===face){
        const color=new T.Color()
        o.getColorAt(j,color)
        assert.equal(color.getHex(),0x703010+z+38)
      }
    }
  }
  for(const [cameraZ,sunZ] of [[-38,0],[38,38],[80,80],[80,0],[-38,0],[0,38],[38,-38],[-38,-38]]){
    eye.position.z=cameraZ+10;eye.updateMatrixWorld()
    sun.position.z=sunZ+10;sun.updateMatrixWorld()
    shadow.setFromProjectionMatrix(clip.multiplyMatrices(sun.projectionMatrix,sun.matrixWorldInverse))
    update(0,eye,null,shadow)
    verify(face,cameraZ)
    depth.onBeforeShadow()
    verify(depth,sunZ)
    depth.onAfterShadow()
  }
})

test('fixed children still follow moving parents and detached groups resume without drift',()=>{
  const scene=new T.Group(),parent=new T.Group(),child=new T.Mesh()
  scene.add(parent);parent.add(child)
  child.position.x=3;fixed(child)
  parent.position.z=6;scene.updateMatrixWorld()
  assert.deepEqual(child.getWorldPosition(new T.Vector3()).toArray(),[3,0,6])
  showBranch(scene,parent,false)
  assert.equal(parent.parent,null)
  parent.position.z=9
  showBranch(scene,parent,true);showBranch(scene,parent,true)
  scene.updateMatrixWorld()
  assert.equal(scene.children.length,1)
  assert.equal(child.matrixWorld.elements[14],9)
  checkFixed(scene)
  child.scale.y=2
  assert.throws(()=>checkFixed(scene),/Changed fixed transform/)
})

test('different vertex inputs keep shader hooks and independent material and depth state',()=>{
  const scene=new T.Group(),g=new T.BoxGeometry(),m=new T.MeshStandardMaterial()
  m.onBeforeCompile=shader=>{shader.patched=true}
  m.customProgramCacheKey=()=>'custom'
  const rigid=new T.Mesh(g,m),same=new T.Mesh(g,m),tinted=new T.InstancedMesh(g,m,1)
  tinted.setColorAt(0,new T.Color())
  const instances=new T.InstancedMesh(g,m,1),skin=new T.SkinnedMesh(g,m)
  const shape=g.clone()
  shape.morphAttributes.position=[shape.attributes.position.clone()]
  const morph=new T.Mesh(shape,m)
  const cut=new T.Mesh(g,new T.MeshLambertMaterial({alphaToCoverage:true}))
  const leaf=new T.Mesh(g,new T.MeshLambertMaterial({alphaTest:.5}))
  const tail=new T.Mesh(g,m),custom=tail.customDepthMaterial=new T.MeshDepthMaterial()
  const kinds=[rigid,instances,tinted,skin,morph]
  scene.add(...kinds,same,cut,leaf,tail)
  scene.children.forEach(o=>o.castShadow=true)
  prepareDraws(scene)
  const materials=kinds.map(o=>o.material)
  assert.equal(new Set(materials).size,kinds.length)
  assert.equal(new Set(kinds.map(o=>o.customDepthMaterial)).size,kinds.length)
  assert.equal(rigid.material,same.material)
  assert.equal(rigid.customDepthMaterial,same.customDepthMaterial)
  assert.equal(tail.customDepthMaterial,custom)
  assert.equal(cut.customDepthMaterial,undefined)
  assert.equal(leaf.customDepthMaterial,undefined)
  prepareDraws(scene)
  kinds.forEach((o,i)=>{
    assert.equal(o.material,materials[i])
    assert.equal(o.material.customProgramCacheKey(),'custom')
    const shader={}
    o.material.onBeforeCompile(shader)
    assert.equal(shader.patched,true)
    assert.equal(o.customDepthMaterial.depthPacking,T.RGBADepthPacking)
  })
})

test('the extra instance layer is visible only during shadow submission, including on error',()=>{
  const camera=new T.PerspectiveCamera()
  camera.layers.enable(5)
  const mask=camera.layers.mask
  const map={render(lights,scene,eye){
    assert.equal(eye,camera)
    assert.equal(this,map)
    assert.ok(eye.layers.isEnabled(shadowLayer))
    throw Error('interrupted')
  }}
  enableShadowLayer(map)
  const render=map.render
  enableShadowLayer(map)
  assert.equal(map.render,render)
  assert.throws(()=>map.render([],null,camera),/interrupted/)
  assert.equal(camera.layers.mask,mask)
})

test('serpentine surface order joins columns along a visible edge',()=>{
  const scene=new T.Group(),g=new T.BufferGeometry(),positions=[],indices=[]
  for(let x=0;x<4;x++)for(const z of [-10,10]){
    const i=positions.length/3
    positions.push(x,0,z,x+.2,0,z,x,.2,z)
    indices.push(i,i+1,i+2)
  }
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(indices)
  const mesh=new T.Mesh(g)
  scene.add(mesh)
  const cull=tileSurface(mesh,1)
  cull(0,new T.PerspectiveCamera(70,1,.1,30))
  const visible=scene.children.filter(o=>o.visible)
  assert.equal(visible.length,3)
  assert.equal(visible.reduce((n,o)=>n+o.geometry.drawRange.count,0),12)
})

test('the lake skips an empty mirror, tracks moving reflectors and restores renderer state',()=>{
  const scene=new T.Scene(),world=new T.Group(),walker=new T.Group()
  scene.add(world);world.add(walker)
  waters(world,{})
  world.userData.reflectors.push(walker)
  const cabin=new T.Mesh(new T.BoxGeometry(),new T.MeshStandardMaterial())
  cabin.layers.enable(2);walker.add(cabin)
  const eye=new T.PerspectiveCamera(65,1,.1,80)
  eye.position.set(-18,2,-20);eye.updateMatrixWorld()
  const mirror=world.userData.reflect
  const target={},color=new T.Color(0x123456)
  let selected=target,alpha=.3,passes=0
  const renderer={
    shadowMap:{autoUpdate:true},getClearColor(out){return out.copy(color)},getClearAlpha:()=>alpha,
    getRenderTarget:()=>selected,getActiveCubeFace:()=>0,getActiveMipmapLevel:()=>0,setRenderTarget(t){selected=t},
    setClearColor(c,a){color.set(c);alpha=a},
    render(root,camera){
      assert.equal(root,scene)
      assert.ok(cabin.layers.test(camera.layers))
      assert.equal(this.shadowMap.autoUpdate,false)
      assert.equal(alpha,0)
      passes++
    }
  }
  const check=(x,z,n,high=true)=>{
    walker.position.set(x,1,z);scene.updateMatrixWorld()
    mirror(renderer,eye,eye.position,high)
    assert.equal(passes,n)
    assert.equal(renderer.shadowMap.autoUpdate,true)
    assert.equal(selected,target)
    assert.equal(alpha,.3)
    assert.equal(color.getHex(),0x123456)
  }
  check(-18,-10,0)
  check(-18,-34,1)
  check(7,-34,1)
  check(-18,-34,1,false)
  walker.visible=false;check(-18,-34,1)
  walker.visible=true;check(-18,-34,2)
})

test('the lit and reflected scene share one matrix update, equal light counts and the correct compile target',async()=>{
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(),light=lighting(scene)
  const layout=layer=>scene.children.filter(o=>o.isPointLight&&o.layers.isEnabled(layer))
  assert.equal(layout(0).length,8)
  assert.equal(layout(2).length,layout(0).length)
  assert.ok(layout(2).every(o=>!o.intensity&&o.color.getHex()===0))
  let walks=0,target=null
  const update=scene.updateMatrixWorld.bind(scene)
  scene.updateMatrixWorld=()=>{walks++;update()}
  scene.userData.lanterns=[]
  scene.userData.reflect=renderer=>renderer.render(scene,camera)
  const renderer={
    shadowMap:{},getRenderTarget:()=>target,setRenderTarget(t){target=t},
    render(root){if(root===scene)assert.equal(root.matrixWorldAutoUpdate,false)},
    async compileAsync(root,eye,environment){
      assert.equal(environment,scene)
      assert.equal(eye,camera)
      assert.equal(target.texture.type,T.HalfFloatType)
      assert.equal(target.samples,4)
    }
  }
  await light.compile(renderer,new T.Group(),camera,true)
  assert.equal(target,null)
  light.render(renderer,camera,{p:new T.Vector3()},true)
  assert.equal(walks,1)
  assert.equal(scene.matrixWorldAutoUpdate,true)
  assert.equal(target,null)
  light.dispose()
})

test('packed cutouts keep their shadow side, alpha texture and built-in depth variant',()=>{
  const root=new T.Group(),batch=batcher(root)
  batch.put('cube',0xffffff,0,0,-8,1,1,1)
  batch.flush()
  const alphaMap=new T.Texture()
  root.children[0].material=new T.MeshStandardMaterial({alphaMap,alphaTest:.4,shadowSide:T.DoubleSide})
  prepareFixtures(root,{minimum:1})
  prepareDraws(root)
  const depth=root.children.find(o=>o.castShadow)
  assert.equal(depth.material.alphaMap,alphaMap)
  assert.equal(depth.material.alphaTest,.4)
  assert.equal(depth.material.shadowSide,T.DoubleSide)
  assert.equal(depth.customDepthMaterial,undefined)
})
