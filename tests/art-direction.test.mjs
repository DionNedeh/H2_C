import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {registerHooks} from 'node:module'
import {weather} from '../src/noise.js'
import {doors} from '../src/almanac.js'
import {cityRoutes,pearl,spot} from '../src/isles.js'
import {elevation} from '../src/land.js'
import {tau,createPlayer} from '../src/motion.js'
import {createDirector} from '../src/director.js'
import {installVisits} from '../src/visits.js'

// What a tour of the whole game turned up, as far as it can be measured
// without a picture.
const pictures=registerHooks({load(url,context,next){
  return url.endsWith('.png')?{format:'module',source:'export default ""',shortCircuit:true}:next(url,context)
}})
const [{tongues},{masonry},{harborAtlas,tile,columns,rows,awning,straps,fronts},{slope,knoll},{keepsakes},{tidepools},{geo},{reefCity},{terrain},{createGarden},{clearing,parted,aimThroughBranches},{hearthSmoke},{plume}]=await Promise.all(
  ['strand','harbor-mesh','harbor-atlas','burrows','keepsakes','tidepools','art','pearl-details','terrain','garden','canopy','breeze','plume'].map(name=>import('../src/'+name+'.js')))
pictures.deregister()
T.TextureLoader.prototype.load=()=>new T.Texture()
function canvas(t,context){
  const old=Object.getOwnPropertyDescriptor(globalThis,'document')
  t.after(()=>{if(old)Object.defineProperty(globalThis,'document',old);else delete globalThis.document})
  globalThis.document={createElement:()=>({getContext:()=>context})}
}
const idle=new Proxy({measureText:s=>({width:s.length*8})},{get:(o,k)=>o[k]??(()=>idle)})

test('a wave climbs a flat strand in tongues and not in teeth',()=>{
  const {data,width}=weather().image
  const blue=(x,y)=>{
    const at=(i,j)=>data[4*((j&(width-1))*width+(i&(width-1)))+2]/255
    const u=x*width-.5,v=y*width-.5,i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j
    return (at(i,j)*(1-a)+at(i+1,j)*a)*(1-b)+(at(i,j+1)*(1-a)+at(i+1,j+1)*a)*b
  }
  // The steepest flank of the hem along twelve metres of the flattest sand.
  const steepest=scale=>{
    let most=0
    const reach=m=>.92*(.82+.8*(blue(m*scale,7.3*scale)-.5))
    for(let m=0;m<12;m+=.05)most=Math.max(most,Math.abs(reach(m+.05)-reach(m))/.05)
    return most
  }
  assert.ok(steepest(tongues)<1,'A flank of '+steepest(tongues))
  assert.ok(steepest(.31)>2,'What the noise of the bubbles would cut')
})

test('the walls Nyx walks past carry their own size and bearing',()=>{
  const parent=new T.Group(),m=masonry(parent,new T.MeshBasicMaterial(),0,null,true)
  m.block(12,1,-40,4,7,3.19,.7,tile.rose,0xffffff,0xffffff,1,fronts.door)
  m.roof(12,8,-40,4.2,2.9,3.6,.7,0xffffff)
  const {position:p,lot}=m.flush('house').geometry.attributes
  assert.equal(lot.count,p.count)
  const corner=i=>new T.Vector3().fromBufferAttribute(p,i)
  for(let side=0;side<4;side++){
    const k=4*side,[a,b,,d]=[0,1,2,3].map(n=>corner(k+n))
    const width=b.clone().sub(a),up=d.clone().sub(a),out=width.clone().cross(up).normalize()
    for(let n=0;n<4;n++){
      assert.ok(Math.abs(lot.getX(k+n)-width.length())<1e-4&&Math.abs(lot.getY(k+n)-up.length())<1e-4)
      assert.ok(Math.abs(Math.sin(lot.getW(k+n))-out.x)<1e-4&&Math.abs(Math.cos(lot.getW(k+n))-out.z)<1e-4)
      assert.equal(Math.floor(lot.getZ(k+n)),side?side:4*fronts.door)
      assert.equal(lot.getZ(k+n)%1,lot.getZ(k)%1,'One number for the whole wall')
    }
  }
  for(let i=16;i<lot.count;i++)assert.equal(lot.getX(i),0,'Only walls are surveyed')
  const far=masonry(parent,new T.MeshBasicMaterial())
  far.block(0,0,0,1,1,1,0)
  assert.equal(far.flush('skyline').geometry.attributes.lot,undefined)
})

test('the windows of a house stay in place as Nyx comes nearer, and no strap crosses them',t=>{
  // Read the small arched panes off the painted sheet as it is drawn.
  const panes=[];let at=[0,0],held=[],open=null
  const brush=new Proxy({
    save(){held.push([...at])},restore(){at=held.pop()??[0,0]},translate(x,y){at[0]+=x;at[1]+=y},
    arc(x,y,r,from){open=from===Math.PI?{cell:at[0]/256+at[1]/64,x,y,r}:null},
    lineTo(x,y){if(open&&open.foot===undefined){open.foot=y;panes.push(open)}},
    createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})
  },{get:(o,k)=>o[k]??(()=>{}),set:()=>true})
  canvas(t,brush);harborAtlas()
  const across=x=>(x-10.24)/235.52,high=y=>1-(y-10.24)/235.52
  for(const id of [tile.rose,tile.lilac,tile.ochre,tile.slate]){
    const mine=panes.filter(p=>p.cell===id)
    assert.equal(mine.length,24,'Six windows of four outlines')
    for(let c=0;c<3;c++)for(let r=0;r<2;r++){
      const [foot,height,width]=rows[r]
      const glass=mine.filter(p=>Math.abs(across(p.x)-columns[c])<.01&&(high(p.foot)>.5)===(r===1)).sort((a,b)=>a.r-b.r)[0]
      assert.ok(Math.abs(high(glass.foot)-foot)<.004&&Math.abs(2*glass.r/235.52-width)<.004)
      assert.ok(Math.abs(high(glass.y-glass.r)-foot-height)<.004)
    }
  }
  const crossed=(l,h)=>rows.some(([foot,height])=>l+.13>h*foot-.02&&l<h*(foot+height))
  for(let h=4.46;h<9.1;h+=.1)for(const shaded of [true,false]){
    for(const l of straps(h,shaded))assert.ok(!crossed(l,h)&&l+.13<h,'A strap at '+l+' of '+h)
    assert.ok(crossed(h*.33-.21,h),'Where the first one used to run')
  }
  assert.ok(straps(7,true)[0]>=7*awning[1]-1e-9)
})

test('every pocket door leads into a hill with a window at the back',t=>{
  canvas(t,idle)
  const scene=new T.Scene(),bushes=[]
  keepsakes({scene,updates:[],solid(){},foliage:{bush:(x,y,z)=>bushes.push([x,z])}})
  scene.updateMatrixWorld()
  const p=new T.Vector3(),m=new T.Matrix4(),box=new T.Box3(),[hill]=knoll(),q=hill.attributes.position
  // The turf leaves the leaf of the door, which stands at .2, and the glass of
  // the window free.
  for(let i=0;i<q.count;i++){
    p.fromBufferAttribute(q,i)
    if(Math.abs(p.x)<.36&&p.y>0&&p.y<1.05)assert.ok(p.z<.16,'Turf through the door at '+p.z)
    if(Math.hypot(p.x,p.y-.52)<.2&&p.z<0)assert.ok(p.z>-.84,'Turf in front of the glass at '+p.z)
  }
  // It ends in a crown and has no hole there.
  assert.ok(slope(1,1).distanceTo(slope(4,1))<1e-6)
  for(const [n,door] of doors.entries()){
    const root=scene.children.find(o=>o.position.equals(door.p))
    assert.ok(root.children.every(o=>o.geometry?.type!=='DodecahedronGeometry'),'A bare boulder')
    assert.equal(root.children.filter(o=>o.name==='Pocket door · hill').length,1)
    for(let a=0;a<tau;a+=.1){
      slope(a,0,p).applyMatrix4(root.matrixWorld)
      assert.ok(p.y<elevation(p.x,p.z),door.name+' hangs over the ground')
    }
    // Nothing that was left outside floats, and nothing lies underground.
    let lowest=Infinity
    for(const o of root.children.filter(o=>o.isInstancedMesh))for(let i=0;i<o.count;i++){
      o.getMatrixAt(i,m)
      if(m.elements[12]>-.86||m.elements[14]>-.4)continue
      o.geometry.computeBoundingBox()
      box.copy(o.geometry.boundingBox).applyMatrix4(m.premultiply(root.matrixWorld)).getCenter(p)
      lowest=Math.min(lowest,box.min.y-elevation(p.x,p.z))
    }
    assert.ok(lowest>-.08&&lowest<.06,door.name+' '+lowest)
    const [u,w]=bushes[n];p.set(u,0,w);root.worldToLocal(p)
    assert.ok(Math.hypot(p.x,p.z+.8)>.6,'A bush in front of the window')
  }
})

test('the stone can tell a boulder from a stepping stone',t=>{
  canvas(t,idle)
  tidepools({scene:new T.Scene(),put(){},glow(){}})
  const heft=g=>{
    const p=g.attributes.position,n=g.attributes.normal
    return Array.from({length:p.count},(_,i)=>p.getX(i)*n.getX(i)+p.getY(i)*n.getY(i)+p.getZ(i)*n.getZ(i))
  }
  assert.ok(heft(geo.rock).every(k=>Math.abs(k-.79465)<.001))
  assert.ok(heft(geo.ford).every(k=>Math.abs(k-.79465)>.003))
})

test('shells and tide marks leave the front doors of the pearl houses open',t=>{
  canvas(t,idle)
  const main=new T.Group(),close=new T.Group(),road=cityRoutes[1][0],{x,z}=road[40]
  main.add(close)
  const dwellings=[8,9,12].map((j,i)=>{
    const a=j*tau/38,p=spot(pearl,31.3*Math.sin(a),31.3*Math.cos(a))
    return {x:p.x,y:p.y,z:p.z,w:4,h:[4.5,6.4,8.6][i],angle:a+Math.PI,j}
  })
  reefCity({city:pearl,main,close,updates:[],lamps:{light(){}},street:()=>9,free:()=>false,dwellings,
    canopies:[{x,y:elevation(x,z)+4.9,z,hue:0xffffff,tree:0}]})
  const {position}=close.children.find(o=>o.name==='Pearlveil · shells').geometry.attributes,p=new T.Vector3(),up=new T.Vector3(0,1,0)
  for(const {x,y,z,w,h,angle} of dwellings){
    const strap=.34+straps(h,false)[0],floor=.21+h*rows[1][0]
    let marks=0,glass=0
    for(let i=0;i<position.count;i++){
      p.fromBufferAttribute(position,i);p.x-=x;p.y-=y;p.z-=z;p.applyAxisAngle(up,-angle)
      if(Math.abs(p.x)>w/2+.1||p.z<1.55||p.z>1.95)continue
      if(p.y<1.5){marks++;assert.ok(Math.abs(p.x)>.7||p.y<.05,'Weed on the door at '+p.toArray())}
      else if(p.y>strap-.4&&p.y<floor-.18){glass++;assert.ok(p.y>strap-.04,'Glass over the strap at '+p.y)}
    }
    assert.ok(marks>8&&glass>40,marks+' and '+glass)
  }
})

test('no boulder reaches from the bank over the kerb of a path',()=>{
  const roadAt=terrain({scene:new T.Scene(),put(){},poppy(){},glow(){},lamp(){},plants(){},tree(){},updates:[],foliage:{bush(){},pass(){}}})
  assert.equal(roadAt.stones.length,311)
  let over=0
  for(const {x,z,w,d,turn} of roadAt.stones){
    const c=Math.cos(turn),s=Math.sin(turn);let room=9
    for(let a=0;a<tau;a+=tau/24){
      const u=.86*w*Math.cos(a),q=.86*d*Math.sin(a)
      room=Math.min(room,roadAt(x+u*c+q*s,z-u*s+q*c))
    }
    // There were 29 of them, and one lay across 68 centimetres of the path.
    if(room<0)over++
    assert.ok(room>-.15,'A stone at '+[x,z]+' by '+room)
  }
  assert.ok(over<=2,over)
})

test('the tree by the pavilion gives way to the last scene of the story',t=>{
  canvas(t,idle)
  const garden=new T.Group(),draw=createGarden(garden),s=createPlayer(),eye=new T.PerspectiveCamera(56,16/9,.075,418)
  installVisits(s)
  const director=createDirector({camera:eye,player:s,view:{steady:false},obstacles:[]})
  s.p.set(7.6,.9,-3.9)
  const opens=new Map(),wears=material=>{
    if(!opens.has(material)){
      const stage=T.ShaderLib[material.isMeshStandardMaterial?'standard':'lambert'],shader={uniforms:{},vertexShader:stage.vertexShader,fragmentShader:stage.fragmentShader}
      material.onBeforeCompile(shader)
      opens.set(material,shader.uniforms.parted===parted)
    }
    return opens.get(material)
  }
  const p=new T.Vector3(),m=new T.Matrix4(),own=new T.Matrix4()
  for(const flare of [9,6,3]){
    s.voyage.panel={kind:'finale',index:3};s.voyage.flare=flare
    director.update(1/60,s)
    eye.updateProjectionMatrix();eye.updateMatrixWorld()
    draw(4,eye,s);garden.updateMatrixWorld(true)
    assert.equal(parted.value,1)
    // Whatever stands in the frame, by how far it is and whether it gives way.
    let leaves=0,fringe=0,solid=0
    garden.traverseVisible(o=>{
      if(!o.isMesh||!(o.material.isMeshLambertMaterial||o.material.isMeshStandardMaterial))return
      const {position}=o.geometry.attributes,gives=wears(o.material)
      for(let k=0;k<(o.isInstancedMesh?o.count:1);k++){
        m.copy(o.matrixWorld)
        if(o.isInstancedMesh){
          o.getMatrixAt(k,own);m.multiply(own)
          if(p.setFromMatrixPosition(m).distanceTo(eye.position)>12)continue
        }
        for(let i=0;i<position.count;i++){
          const far=p.fromBufferAttribute(position,i).applyMatrix4(m).distanceTo(eye.position)
          if(far>clearing.far)continue
          p.project(eye)
          if(Math.abs(p.x)>1||Math.abs(p.y)>1||p.z>1)continue
          if(!gives)solid+=far<3
          else if(far<clearing.near)leaves++
          else fringe++
        }
      }
    })
    assert.ok(leaves>1000,'The crown the lens stands in: '+leaves)
    assert.ok(fringe<leaves*.12,fringe+' half cleared beside '+leaves)
    assert.equal(solid,0,'Nothing else is in the way')
  }
  // Every other view keeps its trees.
  for(const panel of [null,{kind:'finale',index:2},{kind:'story',index:3}]){
    s.voyage.panel=panel;aimThroughBranches(5,eye,s)
    assert.equal(parted.value,0)
  }
})

test('thin smoke and steam keep their colour where Light encodes them',()=>{
  const {points}=plume(new T.Group(),8),smoke=hearthSmoke(new T.Group(),[{x:0,y:3,z:0}],[{x:0,y:2,z:0}])
  for(const {material} of [points,smoke]){
    assert.ok(material.premultipliedAlpha&&material.blendSrc===T.OneFactor)
    const parts=material.fragmentShader.split('#include <colorspace_fragment>')
    assert.ok(parts.length>1)
    parts.forEach((part,i)=>{
      // The bare colour is encoded, and only then weighed by its cover.
      if(i<parts.length-1)assert.match(part,/gl_FragColor=vec4\(tone\.rgb,1\.\);\s*$/)
      if(i)assert.match(part,/^\s*gl_FragColor=vec4\(gl_FragColor\.rgb\*/)
    })
  }
})
