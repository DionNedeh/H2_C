import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {batcher,random} from '../src/art.js'
import {prepareFixtures,prepareScenery,roomyView,spare} from '../src/distance.js'
import {lighting} from '../src/light.js'

function field(seed=5){
  const root=new T.Group(),batch=batcher(root),rnd=random(seed)
  for(let i=0;i<2600;i++){
    const x=110*rnd()-55,z=110*rnd()-55
    batch.put(i%2?'leaf':'walnut',0x336600+i,x,rnd()*7,z,.12,.12,.12)
  }
  batch.flush()
  return root
}
const spots=root=>{
  const seen=new Set(),cast=new Set(),read=(o,out,n)=>{
    for(let i=0;i<n;i++)out.add([12,13,14].map(k=>o.instanceMatrix.array[16*i+k].toFixed(4)).join())
  }
  for(const o of root.children)if(o.isInstancedMesh){
    if(!o.castShadow){if(o.visible)read(o,seen,o.count);continue}
    // Casters show their count only inside the shadow pass.
    if(o.onBeforeShadow){o.onBeforeShadow();read(o,cast,o.count);o.onAfterShadow()}
  }
  return {seen,cast}
}

test('a roomy selection holds everything in view and every shadow that falls into it',()=>{
  const root=field(),show=prepareScenery(root,{roomy:true}),lights=lighting(new T.Scene())
  const all=[]
  for(const o of field().children)for(let i=0;i<o.count;i++)
    all.push({p:new T.Vector3(...o.instanceMatrix.array.slice(16*i+12,16*i+15)),cast:o.castShadow})
  const eye=new T.PerspectiveCamera(56,16/9,.075,418),p=new T.Vector3(),rnd=random(31)
  const view=new T.Frustum(),clip=new T.Matrix4(),q=new T.Vector3(),along=new T.Vector3()
  let yaw=1,shown=0,shaded=0,packs=0,frames=0,zoom=5
  const versions=()=>root.children.reduce((n,o)=>n+(o.instanceMatrix?.version??0),0)
  for(let i=0;i<420;i++){
    // Walk and look around, with a few sprints, spins, zooms and jumps. Pass
    // the lake shore too, where the sun swings and its sweep is switched off.
    const run=i%90>70
    yaw+=(rnd()-.42)*(run?.16:.02);zoom=5+2*Math.sin(i*.03)
    if(i%140===139){p.set(80*rnd()-40,0,90*rnd()-45);yaw=rnd()*6}
    p.x+=Math.sin(yaw)*(run?.2:.07);p.z+=Math.cos(yaw)*(run?.2:.07)
    eye.fov=56+(run?8:0);eye.aspect=i>300?.6:16/9;eye.updateProjectionMatrix()
    eye.position.set(p.x-zoom*Math.sin(yaw),2.6,p.z-zoom*Math.cos(yaw));eye.lookAt(p.x,1.3,p.z);eye.updateMatrixWorld()
    const sun=lights.prepareSun(p,false,true,eye),before=versions()
    show(0,eye,null,sun)
    packs+=versions()!==before;frames++
    if(i%6)continue
    const {seen,cast}=spots(root),key=o=>[o.p.x,o.p.y,o.p.z].map(n=>n.toFixed(4)).join()
    view.setFromProjectionMatrix(clip.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse))
    // Step along the light, as a shadow ray would.
    along.subVectors(lights.sun.target.position,lights.sun.position).normalize()
    for(const o of all){
      if(view.containsPoint(o.p)&&o.p.distanceTo(eye.position)<80){assert.ok(seen.has(key(o)),'missing at frame '+i);shown++}
      if(!o.cast||!sun.planes.every(plane=>plane.distanceToPoint(o.p)>=0))continue
      let falls=!sun.enabled
      for(let t=0;t<60&&!falls;t+=1.5)falls=view.containsPoint(q.copy(o.p).addScaledVector(along,t))
      // Full detail alone casts, and only while its neighbourhood is near.
      if(falls){assert.ok(cast.has(key(o)),'no shadow at frame '+i);shaded++}
    }
  }
  assert.ok(shown>10000&&shaded>1000,shown+' '+shaded)
  assert.ok(packs<frames*.5,packs+' of '+frames)
})

test('a small step or turn keeps the selection, and leaving the margin renews it',()=>{
  const eye=new T.PerspectiveCamera(56,16/9,.075,418),pick=roomyView()
  const place=(x,z,turn)=>{eye.position.set(x,2,z);eye.rotation.set(0,turn,0);eye.updateMatrixWorld();return !!pick(eye)}
  const {metres,turn}=spare
  assert.ok(place(0,0,0))
  for(const [x,z] of [[metres*.9,0],[-metres*.9,0],[0,metres*.9],[0,-metres*.9]])assert.ok(!place(x,z,0))
  for(const a of [turn*.9,-turn*.9])assert.ok(!place(0,0,a))
  assert.ok(place(metres*4,0,0))
  assert.ok(!place(metres*4,0,0))
  assert.ok(place(metres*4,0,turn*2))
  eye.zoom=.8;eye.updateProjectionMatrix();assert.ok(place(metres*4,0,turn*2))
  eye.aspect=2.4;eye.updateProjectionMatrix();assert.ok(place(metres*4,0,turn*2))
})

test('a roomy selection follows the light, its switches and a change of detail',()=>{
  const eye=new T.PerspectiveCamera(56,1,.075,200),lights=lighting(new T.Scene()),pick=roomyView(),p=new T.Vector3(40,0,60)
  eye.position.set(40,2,65);eye.updateMatrixWorld()
  const at=(x,z)=>pick(eye,lights.prepareSun(p.set(x,0,z),false,true,eye))
  assert.ok(at(40,60).sun)
  assert.ok(!at(40.1,60))
  // The light moves on although the camera waits.
  assert.ok(at(44,60).sun.enabled)
  assert.equal(at(0,0).sun.enabled,false)
  assert.equal(pick(eye).sun,undefined)
  assert.ok(!pick(eye))
  assert.ok(at(0,0).sun)
})

test('foliage packs from near to far while buildings and stock keep their own order',()=>{
  const root=new T.Group(),batch=batcher(root)
  for(let i=0;i<200;i++)batch.put('leaf',0x557700+i,0,0,-3-((i*37)%50),.1)
  for(let i=0;i<200;i++)batch.put('walnut',0x553300+i,0,0,-3-((i*37)%50),.1)
  batch.flush()
  const panels=root.children.find(o=>o.castShadow)
  const eye=new T.PerspectiveCamera(60,1,.05,120)
  prepareScenery(root,{roomy:true})(0,eye)
  const depths=o=>Array.from({length:o.count},(_,i)=>-o.instanceMatrix.array[16*i+14])
  const drawn=root.children.filter(o=>o.visible&&o.count)
  const plants=drawn.filter(o=>o.geometry!==panels.geometry),walls=drawn.filter(o=>o.geometry===panels.geometry)
  assert.equal(plants.length,2);assert.equal(walls.length,1)
  // Groups are two metres deep, so neighbours may trade places within one.
  for(const o of plants)depths(o).reduce((a,b)=>{assert.ok(b>=a-2);return b})
  assert.ok(depths(walls[0]).some((d,i,list)=>i&&d<list[i-1]-2))
  const stock=field(9),order=new Map()
  for(const o of stock.children)for(let i=0;i<o.count;i++)order.set(o.instanceMatrix.array.slice(16*i+12,16*i+15).join(),i)
  prepareFixtures(stock,{roomy:true})(eye)
  for(const o of stock.children.filter(o=>o.visible))
    for(let i=1;i<o.count;i++){
      const at=j=>order.get(o.instanceMatrix.array.slice(16*j+12,16*j+15).join())
      assert.ok(at(i)>at(i-1))
    }
})

test('a window that opens from nothing gets a fresh selection on its first real frame',()=>{
  const eye=new T.PerspectiveCamera(56,16/9,.075,418),lights=lighting(new T.Scene()),p=new T.Vector3()
  eye.position.set(0,2.6,-5);eye.lookAt(0,1.3,0);eye.updateMatrixWorld()
  const root=()=>{const g=field();for(const o of g.children)o.userData.fixture=true;return g}
  const tried=(empty,high)=>{
    const scenery=field(),stock=root(),show=prepareScenery(scenery,{roomy:true}),fit=prepareFixtures(stock,{roomy:true})
    for(const aspect of [empty,16/9]){
      eye.aspect=aspect;eye.updateProjectionMatrix()
      const sun=high?lights.prepareSun(p,false,true,eye):undefined
      show(0,eye,null,sun);fit(eye,sun)
    }
    return [scenery,stock].map(g=>g.children.reduce((n,o)=>n+(o.isInstancedMesh&&o.visible&&!o.castShadow?o.count:0),0))
  }
  for(const high of [false,true]){
    const normal=tried(16/9,high)
    assert.ok(normal.every(n=>n>0&&n<2000),String(normal))
    for(const empty of [0,NaN])assert.deepEqual(tried(empty,high),normal,'opened from '+empty)
  }
})

test('fixture bounds match all eight transformed corners under shear and reflection',()=>{
  const root=new T.Group(),g=new T.BoxGeometry(1,2,3).translate(1,-.25,.5)
  const row=new T.InstancedMesh(g,new T.MeshBasicMaterial(),4)
  root.add(row);row.userData.fixture=true;row.castShadow=true
  const expected=[],actual=[],m=new T.Matrix4()
  g.computeBoundingBox()
  for(let i=0;i<row.count;i++){
    m.makeRotationY(1.7*i).scale(new T.Vector3(i%2?-2:1,1,.45))
    m.elements[4]=-.3*i;m.elements[6]=.5*i;m.setPosition(9*i,.5,-7)
    row.setMatrixAt(i,m);row.setColorAt(i,new T.Color())
    row.getMatrixAt(i,m)
    expected.push(g.boundingBox.clone().applyMatrix4(m).expandByScalar(.002))
  }
  const show=prepareFixtures(root,{minimum:1})
  show(new T.PerspectiveCamera(),{intersectsBox(box){actual.push(box.clone());return true}})
  assert.deepEqual(actual,expected)
})

test('long rows of fixtures compact independently for colour and shadow, in original order',()=>{
  const root=new T.Group(),batch=batcher(root),sites=[]
  // Each row spans more than one group. Hide the first or last rows to
  // exercise both shifted entries and a shorter unchanged prefix.
  for(const z of [-10,-30,-50])for(let i=0;i<45;i++){
    const id=sites.length
    sites.push({x:i%2?2:-2,z})
    batch.put(id%2?'walnut':'gilt',0x72a000+id,sites[id].x,id*.001,z,.1)
  }
  batch.flush()
  const show=prepareFixtures(root),eye=new T.OrthographicCamera(-8,8,8,-8,.1,60)
  const [face,shade]=root.children,sun=eye.clone(),shadow=new T.Frustum(),clip=new T.Matrix4()
  const check=(o,near,far)=>{
    const ids=sites.map((_,i)=>i).filter(i=>-sites[i].z>near&&-sites[i].z<far)
    assert.equal(o.visible,ids.length>0)
    assert.equal(o.count,ids.length)
    ids.forEach((id,i)=>{
      const m=new T.Matrix4()
      o.getMatrixAt(i,m)
      assert.deepEqual(m.elements.slice(12,15),[sites[id].x,Math.fround(id*.001),sites[id].z])
      if(o===face){
        const col=new T.Color()
        o.getColorAt(i,col)
        assert.equal(col.getHex(),0x72a000+id)
        assert.equal(o.geometry.attributes.finishId.getX(i),id%2?2:3)
      }
    })
  }
  for(const [lo,hi] of [[1,60],[1,40],[22,40],[55,60],[1,20],[1,60]]){
    eye.near=lo;eye.far=hi;eye.updateProjectionMatrix()
    sun.near=61-hi;sun.far=61-lo;sun.updateProjectionMatrix()
    shadow.setFromProjectionMatrix(clip.multiplyMatrices(sun.projectionMatrix,sun.matrixWorldInverse))
    show(eye,shadow)
    check(face,lo,hi)
    shade.onBeforeShadow();check(shade,sun.near,sun.far);shade.onAfterShadow()
  }
})
