import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {rgb,random} from './art.js'
import {latitudes} from './groom.js'
import {elevation,waterLevel,here,tide,roadPaths,lotusPool} from './land.js'
import {cityRoutes} from './isles.js'
import {localLights} from './lamplight.js'
import {strays} from './strays.js'
import {v,tau,angleDiff,flat} from './motion.js'
import {wander} from './springs.js'
import {calm} from './comfort.js'
import {upload} from './upload.js'

// Small lives of the three towns. Each kind is a single instanced draw, sleeps
// when nobody is near, and keeps to its own random stream so that nothing
// else in the garden moves by a leaf.

const smooth=T.MathUtils.smoothstep,lerp=T.MathUtils.lerp,clamp=T.MathUtils.clamp

// Every creature is modelled twice, at rest and at full stretch, and slides
// between the two. Wings turn about the spine on top of that.
//   limb.x  reach of a wing from its hinge, signed by side
//   limb.y  how much of the creature's own tint a vertex takes
//   limb.z  light of its own
function shaped(parts){
  const list=parts.map(({g,far=null,limb=[0,1,0]})=>{
    const n=g.attributes.position.count,plain=new T.BufferGeometry()
    for(const name of ['position','normal','color'])plain.setAttribute(name,g.attributes[name])
    plain.setIndex(g.index)
    const pose=(far??g).attributes.position,kind=new Float32Array(n*3),p=v()
    for(let i=0;i<n;i++)kind.set(typeof limb==='function'?limb(p.fromBufferAttribute(g.attributes.position,i),i):limb,i*3)
    plain.setAttribute('reach',pose)
    plain.setAttribute('limb',new T.BufferAttribute(kind,3))
    return plain
  })
  return mergeGeometries(list)
}
let hide
function skin(){
  if(hide)return hide
  hide=new T.MeshStandardMaterial({vertexColors:true,roughness:.66,side:T.DoubleSide})
  hide.onBeforeCompile=shader=>{
    localLights(shader)
    // act: stretch, wing angle, light, length of a wing's outer half
    shader.vertexShader='attribute vec3 reach,limb,tint; attribute vec4 act; varying float ember;\n'+shader.vertexShader
      .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
        vec3 stirred=mix(position,reach,act.x);
        float span=abs(limb.x),side=sign(limb.x);
        if(span>0.){
          // The tip follows a little after the shoulder.
          float a=act.y,b=act.w*smoothstep(.35,1.,span/max(.001,abs(position.x)+.001)*.5+.5);
          vec2 turn=vec2(cos(a),sin(a));
          float x=abs(stirred.x),h=stirred.y;
          stirred.x=side*(x*turn.x-h*turn.y);
          stirred.y=x*turn.y+h*turn.x+b*span*span;
          objectNormal=normalize(vec3(-side*turn.y,turn.x,.12));
        }
        ember=limb.z*act.z;`)
      .replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed=stirred;')
      .replace('#include <color_vertex>','#include <color_vertex>\nvColor.rgb*=mix(vec3(1.),tint,limb.y);')
    shader.fragmentShader='varying float ember;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*(.1+ember);')
  }
  return hide
}
// The instances that are awake and in front of the camera are packed at the
// start of the buffers, and only those are drawn.
function swarm(scene,name,geometry,most){
  const mesh=new T.InstancedMesh(geometry,skin(),most),dummy=new T.Object3D()
  const act=new T.InstancedBufferAttribute(new Float32Array(most*4),4),tint=new T.InstancedBufferAttribute(new Float32Array(most*3),3)
  for(const a of [act,tint,mesh.instanceMatrix])a.setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('act',act);geometry.setAttribute('tint',tint)
  geometry.computeBoundingSphere()
  const {radius}=geometry.boundingSphere,box=new T.Box3()
  mesh.boundingSphere=new T.Sphere()
  mesh.name=name;mesh.visible=false;mesh.count=0
  dummy.rotation.order='YXZ'
  scene.add(mesh)
  let n=0,big=0,eye=null,dyed=false
  return {mesh,
    begin(camera){n=0;big=0;dyed=false;box.makeEmpty();eye=camera?.matrixWorld.elements},
    put(p,yaw,pitch,roll,size,color,stretch,angle=0,light=0,tip=0){
      if(n>=most||size<.001)return
      // Nobody sees what goes on behind the camera.
      if(eye&&(p.x-eye[12])*eye[8]+(p.y-eye[13])*eye[9]+(p.z-eye[14])*eye[10]>size)return
      dummy.position.copy(p);dummy.rotation.set(pitch,yaw,roll);dummy.scale.setScalar(size)
      dummy.updateMatrix();mesh.setMatrixAt(n,dummy.matrix)
      act.setXYZW(n,stretch,angle,light,tip)
      // A bird can turn and flap without changing its place in the palette.
      // Compare the packed floats, even if the same Color was repainted.
      if(!dyed){
        const i=3*n,a=tint.array
        dyed=n>=mesh.count||!Object.is(a[i],Math.fround(color.r))||
          !Object.is(a[i+1],Math.fround(color.g))||!Object.is(a[i+2],Math.fround(color.b))
      }
      if(dyed)tint.setXYZ(n,color.r,color.g,color.b)
      box.expandByPoint(p);big=Math.max(big,size);n++
    },
    end(){
      mesh.count=n;mesh.visible=n>0
      if(!n)return
      box.getBoundingSphere(mesh.boundingSphere).radius+=radius*big*1.6
      upload(mesh.instanceMatrix,n);upload(act,n)
      if(dyed)upload(tint,n)
    }}
}
function painted(g,color){
  const colors=[],p=v()
  for(let i=0;i<g.attributes.position.count;i++)colors.push(...(typeof color==='function'?color(p.fromBufferAttribute(g.attributes.position,i)):rgb(color)).toArray())
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  return g
}
const ball=(x,y,z,w,h,d,color,rows=4,sides=6)=>latitudes(rows,sides,(f,a)=>{
  const r=Math.sin(f*Math.PI)
  return [v(x+w*r*Math.sin(a),y-h*Math.cos(f*Math.PI),z+d*r*Math.cos(a)),rgb(color)]
})
// A flat paper-thin outline, fanned from its hinge.
function fan(points,color){
  const g=new T.BufferGeometry(),flat=points.flatMap(p=>p),ids=[]
  for(let i=1;i<points.length-1;i++)ids.push(0,i,i+1)
  g.setAttribute('position',new T.Float32BufferAttribute(flat,3))
  g.setIndex(ids);g.computeVertexNormals()
  const colors=[]
  points.forEach((p,i)=>colors.push(...rgb(color(i)).toArray()))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  return g
}
const mirror=points=>points.map(([x,y,z])=>[-x,y,z])

// ---- Moths and butterflies --------------------------------------------------
// Two rings of an outline: coloured paper out to the inner one, then a dark
// margin, with the little lights of the margin left to the spots.
function wing(points,inner,edge){
  const [hinge,...rim]=points,core=rim.map((p,i)=>i===0||i===rim.length-1?p:p.map((x,k)=>lerp(hinge[k],x,.76)))
  const n=rim.length,flat=[hinge,...core,...rim],ids=[]
  for(let i=1;i<n;i++)ids.push(0,i,i+1,i,i+n,i+n+1,i,i+n+1,i+1)
  const g=new T.BufferGeometry(),colors=[]
  g.setAttribute('position',new T.Float32BufferAttribute(flat.flat(),3))
  g.setIndex(ids);g.computeVertexNormals()
  flat.forEach((_,i)=>colors.push(...(i===0?rgb(0xffffff):i<=n?rgb(inner):rgb(edge)).toArray()))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  return g
}
function flutterer(){
  const fore=[[.02,0,.02],[.05,0,.17],[.17,0,.36],[.35,0,.5],[.52,0,.55],[.62,0,.49],[.6,0,.36],[.55,0,.22],[.44,0,.09],[.28,0,.01],[.03,0,-.03]]
  const hind=[[.02,.004,-.02],[.12,.004,0],[.3,.004,-.02],[.43,.004,-.1],[.47,.004,-.22],[.4,.004,-.35],[.31,.004,-.42],[.25,.004,-.54],[.19,.004,-.41],[.1,.004,-.27],[.03,.004,-.13]]
  const parts=[]
  for(const [outline,inner,edge] of [[fore,0xf3e4f2,0x5c3f66],[hind,0xffeef8,0x7a5578]])for(const s of [1,-1]){
    parts.push({g:wing(s>0?outline:mirror(outline),inner,edge),limb:p=>[Math.sign(p.x)*Math.max(.02,Math.abs(p.x)),1,.8]})
    // One pale spot on each wing, a hair above and below the paper.
    const [x,z,r]=outline===fore?[.37,.3,.062]:[.29,-.22,.052]
    for(const y of [.009,-.006])parts.push({g:painted(new T.CircleGeometry(r,8).rotateX(-Math.PI/2).translate(s*x,y,z),0xffdf9e),limb:[s*x,.35,.7]})
  }
  parts.push({g:ball(0,0,-.03,.035,.04,.2,0x4a3550,5,6),limb:[0,.2,0]},{g:ball(0,.012,.18,.036,.036,.04,0x4a3550,4,6),limb:[0,.2,0]})
  for(const s of [-1,1])parts.push({g:fan([[s*.012,.03,.2],[s*.07,.1,.36],[s*.09,.1,.36]],()=>0x6b4d63),limb:[0,.2,0]})
  return shaped(parts)
}
const wingTints=[0xff9fd6,0x9fe8ff,0xffc27d,0xc7a6ff,0xfff0b8,0x8ff0cf].map(c=>rgb(c)),mothTints=[0xffdca8,0xf1c6a4,0xe6d3ff].map(c=>rgb(c))

// Tall single blossoms stand among the beds, so that a butterfly always has
// a real flower beneath it when it comes to rest.
function perchFlower({put,glow},x,z,tint){
  const y=elevation(x,z),h=.52
  put('cube',0x3c775c,x,y+h/2-.05,z,.015,h,.015)
  for(const s of [-1,1])put('leaf',0x4f8d78,x+s*.06,y+.17,z,.035,.1,.014,0,0,-s*.7)
  for(let i=0;i<6;i++){
    const a=i*tau/6
    put('leaf',tint,x+.062*Math.cos(a),y+h+.006,z+.062*Math.sin(a),.034,.018,.062,.3,1.57-a)
  }
  glow('bud',0xffd98c,x,y+h+.014,z,.027)
  return v(x,y+h+.045,z)
}

// ---- Birds ------------------------------------------------------------------
function songbird(){
  const rows=[[-.42,.05,.02,.012],[-.3,.045,.05,.035],[-.14,.02,.115,.105],[.05,0,.14,.14],[.19,.03,.118,.122],
    [.27,.1,.1,.098],[.36,.125,.1,.095],[.44,.12,.064,.062],[.475,.115,.02,.02]]
  const body=latitudes(8,9,(f,a)=>{
    const [z,y,w,h]=rows[Math.round(f*8)],up=Math.cos(a)
    // Dark cap and back, warm breast, white cheek.
    const c=rgb(0xffffff).lerp(rgb(0xb9b2d0),smooth(up,-.1,.5))
    if(z>.25)c.lerp(rgb(0xffffff),.6*(1-smooth(up,0,.5)))
    return [v(w*Math.sin(a),y+h*up,z),c]
  })
  const parts=[{g:body,limb:p=>[0,p.y>.02?1:.35,0]},
    {g:painted(new T.ConeGeometry(.026,.11,5).rotateX(Math.PI/2).translate(0,.112,.52),0xffb44f),limb:[0,0,0]}]
  for(const s of [-1,1]){
    parts.push({g:ball(s*.082,.145,.38,.017,.02,.019,0x1a1428,4,5),limb:[0,0,0]},
      {g:ball(s*.093,.152,.387,.006,.006,.006,0xffffff,3,4),limb:[0,0,2]})
    // Open wing: a broad arm and a swept hand. Folded: laid along the flank.
    const open=[[.07,.07,.16],[.34,.075,.21],[.62,.07,.1],[.86,.06,-.14],[.66,.062,-.13],[.4,.06,-.16],[.07,.06,-.12]]
    const shut=[[.085,.075,.16],[.135,.05,.1],[.13,.03,-.05],[.05,.045,-.46],[.09,.0,-.3],[.128,-.03,-.14],[.1,-.035,.02]]
    const paint=i=>i===3?0x6e6488:i>3?0x9a90b6:0xffffff
    const at=l=>l.map(([x,y,z])=>[s*x,y,z])
    parts.push({g:fan(at(open),paint),far:fan(at(shut),paint),limb:p=>[Math.sign(p.x)*Math.max(.001,Math.abs(p.x)-.06),1,0]})
    parts.push({g:fan([[0,.055,-.36],[s*.02,.06,-.66],[s*.13,.06,-.64],[s*.05,.05,-.38]],()=>0x8d84ab),
      far:fan([[0,.055,-.36],[s*.004,.06,-.66],[s*.05,.06,-.65],[s*.03,.05,-.38]],()=>0x8d84ab),limb:[0,1,0]})
    parts.push({g:fan([[s*.05,-.1,.02],[s*.055,-.1,-.2],[s*.07,-.09,-.2]],()=>0xe39a53),
      far:fan([[s*.05,-.1,.02],[s*.052,-.215,.045],[s*.07,-.1,.03]],()=>0xe39a53),limb:[0,0,0]})
  }
  return shaped(parts)
}
const birdTints=[0x8f9cf0,0xf29ab4,0xf7b86a,0x7fd4cf].map(c=>rgb(c)),gull=rgb(0xe9eeff)
// Pairs of open places. A flock feeds at one of each until it is startled.
const greens=[[here(.5,-26),here(-9,-29.5)],[here(28.5,-27),here(18.5,-20.5)],
  [here(118,-16.5),here(103.5,-.5)],[here(8,-153.5),here(-10.5,-131)]]
const harbours=[[63,6.4,4],[-46,7.2,-10],[2,6.6,34],[99,6.2,32],[2,6.4,-98]]

// ---- Pond folk --------------------------------------------------------------
function frog(){
  const parts=[],belly=(c,y)=>c.lerp(rgb(0xfff5c8),1-smooth(y,-.02,.1))
  // A point of the hide, by height and bearing, crouched or at full stretch.
  const hide=(h,z)=>(f,a,out=1)=>{
    const r=Math.sin(f*Math.PI)**.8*out,y=-Math.cos(f*Math.PI)
    return v(.21*r*Math.sin(a),.16+h*y*out+.05*z*Math.cos(a)*r,.24*r*Math.cos(a)*(1+z))
  }
  const poses=[hide(.145,0),hide(.105,.3)]
  const [sat,leapt]=poses.map(at=>latitudes(8,12,(f,a)=>{
    const y=-Math.cos(f*Math.PI),c=belly(rgb(0xffffff),y*.15)
    // Darker freckles down the back.
    if(y>.2)c.multiplyScalar(1-.16*Math.max(0,Math.sin(a*4+f*9)))
    return [at(f,a),c]
  }))
  parts.push({g:sat,far:leapt,limb:p=>[0,p.y>.12?1:.4,0]})
  // A long contented mouth, drawn on the skin from cheek to cheek.
  const [closed,wide]=poses.map(at=>{
    const flat=[],ids=[],n=8
    for(let i=0;i<=n;i++){
      const a=(i/n-.5)*1.9,f=.53+.055*(a*a)
      for(const e of [-.013,.013*Math.cos(a*1.6)])flat.push(...at(f+e,a,1.018).toArray())
      if(i<n)ids.push(i*2,i*2+2,i*2+3,i*2,i*2+3,i*2+1)
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(flat,3));g.setIndex(ids);g.computeVertexNormals()
    return painted(g,0x345a48)
  })
  parts.push({g:closed,far:wide,limb:[0,.25,0]})
  for(const s of [-1,1]){
    // Lid and iris are one ball: golden in front, the frog's own green behind.
    const eye=(y,z)=>latitudes(6,10,(f,a)=>{
      const r=Math.sin(f*Math.PI),p=v(r*Math.sin(a),-Math.cos(f*Math.PI),r*Math.cos(a))
      const open=smooth(p.z*.9+p.x*s*.35-p.y*.12,.3,.42)
      return [v(s*.108+.062*p.x,y+.062*p.y,z+.062*p.z),rgb(0xffffff).lerp(rgb(0xffd257),open)]
    })
    const seen=eye(.29,.13),c=seen.attributes.color
    parts.push({g:seen,far:eye(.245,.23),limb:(p,i)=>[0,smooth(c.getZ(i),.2,.9),.5*(1-smooth(c.getZ(i),.2,.9))]})
    parts.push({g:ball(s*.125,.293,.183,.019,.034,.014,0x1c1526,5,7),far:ball(s*.125,.248,.283,.019,.034,.014,0x1c1526,5,7),limb:[0,0,0]})
    parts.push({g:ball(s*.118,.31,.197,.007,.008,.005,0xffffff,3,5),far:ball(s*.118,.265,.297,.007,.008,.005,0xffffff,3,5),limb:[0,0,1]})
    parts.push({g:ball(s*.156,.187,.149,.024,.014,.011,0xff9f94,3,6),far:ball(s*.156,.172,.2,.024,.014,.011,0xff9f94,3,6),limb:[0,0,0]})
    // Folded haunch and webbed foot, which kick out straight behind a leap.
    parts.push({g:ball(s*.185,.1,-.07,.075,.092,.13,0xffffff,5,7),far:ball(s*.13,.13,-.34,.05,.05,.2,0xffffff,5,7),limb:[0,1,0]})
    parts.push({g:ball(s*.235,.022,.03,.062,.02,.095,0xe2f2c0,3,7),far:ball(s*.12,.12,-.62,.06,.02,.12,0xe2f2c0,3,7),limb:[0,.8,0]})
    parts.push({g:ball(s*.135,.065,.155,.036,.075,.04,0xffffff,4,6),far:ball(s*.17,.11,.2,.03,.035,.11,0xffffff,4,6),limb:[0,1,0]})
    parts.push({g:ball(s*.145,.014,.187,.042,.013,.045,0xe2f2c0,3,6),far:ball(s*.185,.1,.31,.035,.014,.05,0xe2f2c0,3,6),limb:[0,.8,0]})
  }
  return shaped(parts)
}
const frogTints=[0x7fc48a,0x5fb7a8,0x9fc065].map(c=>rgb(c))
function snail(){
  const parts=[]
  const foot=(long,high)=>latitudes(5,8,(f,a)=>{
    const r=Math.sin(f*Math.PI),neck=smooth(-Math.cos(f*Math.PI),.3,.95)
    return [v(.095*r*Math.sin(a),.04+.036*r*Math.cos(a)+high*neck,.02-.36*long*Math.cos(f*Math.PI)),rgb(0xfff0da)]
  })
  parts.push({g:foot(1,.13),far:foot(.42,.01),limb:[0,.7,.06]})
  for(const s of [-1,1]){
    const stalk=(y,z)=>latitudes(3,5,(f,a)=>[v(s*(.03+.03*f)+.011*Math.sin(a),y+.13*f*(y>.1?1:.1),z+.05*f+.011*Math.cos(a)),rgb(0xffe6c9)])
    parts.push({g:stalk(.17,.34),far:stalk(.05,.12),limb:[0,.7,.06]},
      {g:ball(s*.062,.31,.395,.022,.022,.022,0x2a1b33,4,6),far:ball(s*.062,.06,.15,.01,.01,.01,0x2a1b33,4,6),limb:[0,0,0]})
  }
  // The shell is a paper lantern: warm panes between darker ribs, rolled up
  // into a spiral with a brass knob on the end of it.
  parts.push({g:latitudes(7,14,(f,a)=>{
    const r=Math.sin(f*Math.PI),rib=Math.abs(Math.cos(a*3.5))**14
    return [v(.075*Math.cos(f*Math.PI)*1.55,.2+.17*r*Math.cos(a),-.05+.17*r*Math.sin(a)),rgb(0xffca6e).lerp(rgb(0x7d3b2d),.85*rib)]
  }),limb:p=>[0,.75,2.3]})
  for(const s of [-1,1])parts.push({g:ball(s*.118,.2,-.05,.02,.03,.03,0xb8783e,3,5),limb:[0,0,0]})
  parts.push({g:painted(new T.TorusGeometry(.034,.007,3,7).translate(0,.4,-.05),0xb8783e),limb:[0,0,0]})
  return shaped(parts)
}
const shellTints=[0xffb566,0xff9fb8,0x9fe9ff,0xd3b0ff].map(c=>rgb(c))
// A little fish with a lamp on its brow and long trailing fins.
function lanternfish(){
  const parts=[{g:latitudes(9,10,(f,a)=>{
    const z=.42-.8*f,r=Math.sin(Math.PI*Math.min(1,f*1.04+.02))**.75*(1-.45*f),up=Math.cos(a)
    // Scales in soft bands, a pale belly and a dusky back.
    const c=rgb(0xffffff).lerp(rgb(0xffb26e),smooth(-up,-.2,.9)).lerp(rgb(0x9a5a86),.55*smooth(up,.45,1))
    return [v(.13*r*Math.sin(a),.17*r*up,z),c.multiplyScalar(1-.2*Math.max(0,Math.sin(f*25)))]
  }),limb:[0,.8,.35]}]
  const veil=i=>i?0xffc07a:0xe88a7a
  for(const s of [-1,1]){
    parts.push({g:fan([[0,0,-.34],[s*.03,.1,-.46],[s*.055,.23,-.68],[s*.05,.2,-.78],[s*.03,.07,-.62],[s*.02,0,-.55],[s*.03,-.07,-.62],[s*.05,-.18,-.8],[s*.055,-.21,-.7],[s*.03,-.1,-.46]],veil),limb:[0,1,.8]})
    parts.push({g:fan([[s*.1,-.02,.12],[s*.26,.03,.09],[s*.37,.02,0],[s*.36,-.03,-.12],[s*.24,-.045,-.09],[s*.11,-.03,0]],veil),limb:p=>[Math.sign(p.x)*Math.abs(p.x),1,.8]})
    parts.push({g:ball(s*.1,.04,.27,.022,.03,.03,0x1d1630,4,7),limb:[0,0,0]},{g:ball(s*.115,.054,.283,.008,.009,.009,0xffffff,3,5),limb:[0,0,1.4]})
    // Three small ports along the side, like the windows of a night boat.
    for(let i=0;i<3;i++)parts.push({g:ball(s*(.128-.02*i),-.012,.1-.13*i,.009,.017-.003*i,.017-.003*i,0xffd98c,3,5),limb:[0,0,2]})
  }
  parts.push({g:fan([[0,.12,.12],[0,.27,.07],[0,.34,-.05],[0,.31,-.17],[0,.21,-.2],[0,.1,-.15]],veil),limb:[0,1,.8]})
  parts.push({g:fan([[-.006,.15,.3],[-.006,.27,.35],[-.006,.36,.45],[.006,.36,.46],[.006,.27,.36],[.006,.15,.31]],()=>0x7a4b3d),limb:[0,0,0]})
  parts.push({g:ball(0,.35,.47,.042,.042,.042,0xffd27a,5,8),limb:[0,0,2.1]})
  return shaped(parts)
}
const fishTint=rgb(0xff9a72)

// Rings that open on the water wherever something goes in or comes out.
function ripples(scene){
  const most=8,mesh=new T.InstancedMesh(new T.RingGeometry(.93,1,40,1).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,forceSinglePass:true}),most)
  const rings=Array.from({length:most},()=>({p:v(),age:9,size:1})),m=new T.Matrix4(),tint=new T.Color()
  let next=0
  mesh.name='Water · rings';mesh.visible=false;mesh.renderOrder=11
  mesh.frustumCulled=false
  mesh.setColorAt(0,tint)
  scene.add(mesh)
  return {
    drop(p,size){for(let k=0;k<2;k++){const r=rings[next];r.p.copy(p);r.age=-.22*k;r.size=size*(1-.3*k);next=(next+1)%most}},
    step(dt){
      let seen=0
      rings.forEach(r=>{
        r.age+=dt
        const f=r.age/1.7,on=f>0&&f<1
        if(on){
          const w=r.size*(.12+1.1*(1-(1-f)**2.4))
          m.makeScale(w,1,w).setPosition(r.p)
          mesh.setColorAt(seen,tint.setRGB(.42,.5,.62).multiplyScalar((1-f)**1.6*Math.min(1,f*8)))
          mesh.setMatrixAt(seen++,m)
        }
      })
      mesh.visible=seen>0;mesh.count=seen
      if(seen){upload(mesh.instanceMatrix,seen);upload(mesh.instanceColor,seen)}
    }}
}

// Koi are only ever seen from above, as slow shadows beneath the surface with
// a glint of gold where the lamps find a scale.
function shadows(scene){
  const pools=[[-24,-12,4.2,4],[-19,-36,3.4,3],[-22,-21,4.1,3],[-4.5,2,2.4,3],[lotusPool.x,lotusPool.z,2.7,3],[0,25,4,3],[5,-97,4,3],[99,28,3.8,3]]
  const rnd=random(55411),place=[],seed=[]
  for(const [x,z,r,n] of pools)for(let i=0;i<n;i++){
    place.push(x,waterLevel(x,z)+.014,z,r*(.42+.55*rnd()));seed.push(rnd(),rnd(),rnd()<.5?-1:1,.8+.5*rnd())
  }
  const g=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(.3,1,1,9).rotateX(-Math.PI/2))
  g.instanceCount=seed.length/4
  g.setAttribute('place',new T.InstancedBufferAttribute(new Float32Array(place),4))
  g.setAttribute('lot',new T.InstancedBufferAttribute(new Float32Array(seed),4))
  const clock={value:0},fox={value:v()}
  const mesh=new T.Mesh(g,new T.ShaderMaterial({
    uniforms:{clock,fox},transparent:true,depthWrite:false,
    vertexShader:`uniform float clock; uniform vec3 fox; attribute vec4 place,lot; varying vec3 at; varying float fade;
      void main(){
        // An uneven oval, wound by a path that never quite closes.
        float turn=6.2832*lot.x+lot.z*clock*(.13+.1*lot.y)+.5*sin(clock*.17+9.*lot.y);
        float r=place.w*(.78+.22*sin(clock*.21+6.*lot.x));
        vec2 dir=vec2(cos(turn),-sin(turn))*lot.z;
        vec2 c=place.xz+r*vec2(sin(turn),cos(turn));
        // They slip away from a shadow on the bank.
        vec2 away=c-fox.xz;float near=length(away);
        c+=away/max(.2,near)*1.1*(1.-smoothstep(.6,3.2,near));
        float s=.86*lot.w,k=.5-position.z,wave=.085*k*k*sin(clock*5.*lot.w-5.*k+lot.x*40.);
        vec2 q=(dir*(-position.z)+vec2(-dir.y,dir.x)*(position.x+wave))*s;
        at=vec3(position.x/.15,k,lot.y);
        vec4 view=viewMatrix*vec4(c.x+q.x,place.y,c.y+q.y,1.);
        fade=(1.-smoothstep(16.,30.,-view.z));
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`varying vec3 at; varying float fade;
      void main(){
        float k=at.y,x=abs(at.x);
        float along=(k-.34)/.36,gill=(k-.36)*13.;
        float body=.52*sqrt(max(0.,1.-along*along))+.12*(1.-smoothstep(.5,1.,k))*step(.3,k);
        float tail=smoothstep(.68,1.,k)*.82-step(.86,k)*(1.-x)*.4;
        float fin=.95*exp(-gill*gill);
        float w=max(max(body,tail),fin);
        float a=(1.-smoothstep(w-.12,w+.07,x))*smoothstep(0.,.04,k)*(1.-smoothstep(.95,1.,k));
        float mottle=smoothstep(.25,.6,sin(k*17.+at.z*31.)+.6*sin(at.x*2.3+at.z*17.))*(1.-smoothstep(body-.3,body,x));
        // Cream or gold beneath the patches, darker towards the edge and to the
        // fins, and all of it dimmed by the water above.
        float back=1.-smoothstep(0.,body+.08,x),pale=step(.45,at.z);
        vec3 scales=mix(vec3(.62,.27,.12),vec3(.5,.46,.42),pale),patches=mix(vec3(.86,.72,.5),vec3(.74,.2,.1),pale);
        vec3 c=mix(vec3(.05,.09,.16),mix(scales,patches,mottle),.25+.6*back);
        gl_FragColor=vec4(c,a*fade*(.34+.44*back));
        #include <colorspace_fragment>
      }`
  }))
  mesh.name='Water · koi';mesh.frustumCulled=false;mesh.renderOrder=11
  scene.add(mesh)
  return (t,s)=>{
    let near=false
    for(const [x,z,r] of pools)near||=(s.p.x-x)**2+(s.p.z-z)**2<(30+r)**2
    mesh.visible=near
    if(near){clock.value=t;fox.value.copy(s.p)}
  }
}

// Where snails keep: along the very edge of a road, clear of every square.
function verges(count,rnd){
  const out=[],lines=[...roadPaths.map(r=>[r.route,r.width]),...cityRoutes.flat().map(r=>[r.points??r.route??r,1.62])]
  for(let tries=0;out.length<count&&tries<900;tries++){
    const [route,width]=lines[Math.floor(rnd()*lines.length)],i=1+Math.floor(rnd()*(route.length-2)),side=rnd()<.5?-1:1
    const a=route[i-1],b=route[i+1],dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz)
    if(l<.01)continue
    const w=width+.18+.2*rnd(),x=route[i].x+side*dz/l*w,z=route[i].z-side*dx/l*w
    if(!Number.isFinite(x+z)||elevation(x,z)<tide+.12||out.some(p=>Math.hypot(p.x-x,p.z-z)<9))continue
    if(lines.some(([r,w])=>r.some(p=>(p.x-x)**2+(p.z-z)**2<(w+.1)**2)))continue
    out.push(Object.assign(here(x,z),{yaw:Math.atan2(dx,dz)}))
  }
  return out
}

export const models={flutterer,songbird,frog,snail,lanternfish}
export {swarm}
export function critters(context){
  const {scene,updates,put}=context,rnd=random(660217)
  const lanterns=scene.userData.lanterns
  const rings=ripples(scene),koi=shadows(scene),cats=strays(context)
  const p=v(),q=v(),w=v()
  // A fish that breaks the surface leaves a ring of light and a real wave.
  const broken=(at,size)=>{rings.drop(at,size);scene.userData.ripple?.(at.x,at.z,1.5*size)}

  // Butterflies. Each has two blossoms and a mind of its own.
  const beds=[[-3.2,8.4],[2.9,9.1],[-2.6,4.2],[3.6,4.6],[9.8,-4.2],[12.6,-.2],[2.6,-14.2],[-3.4,-19.4],[6.9,-28.2],[-7.4,-36.6],[19.6,-23.4],[25.2,-2.6]]
  const petals=[0xffb3e2,0xbfa2ff,0xffcf9a,0x9fe3ff]
  const tops=beds.map(([x,z],i)=>perchFlower(context,x,z,petals[i%4]))
  const flies=tops.flatMap((top,i)=>[0,1].slice(0,i%3?1:2).map(k=>({
    at:top.clone(),home:top,next:tops[(i+1)%tops.length],speed:v(),rest:rnd()*6,landed:!k,yaw:rnd()*tau,beat:rnd()*9,open:0,seed:i*3.1+k,
    size:.2+.06*rnd(),tint:wingTints[(i+k*2)%wingTints.length]})))
  // Moths. They follow the lamps nearest to Nyx, and slip from one to another.
  const moths=Array.from({length:14},(_,i)=>({lamp:null,at:v(),grown:0,seed:i*1.7,rate:1.5+1.3*rnd(),wide:.3+.34*rnd(),size:.085+.05*rnd(),tint:mothTints[i%3]}))
  const wing=swarm(scene,'Wildlife · wings',flutterer(),flies.length+moths.length)
  const closest=Array.from({length:6},()=>({lamp:null,d:Infinity}))
  let survey=0,quiet=0
  function nearestLamps(s){
    for(const c of closest){c.lamp=null;c.d=26**2}
    for(const lamp of lanterns){
      const d=lamp.distanceToSquared(s.p)
      if(d>=closest[5].d)continue
      let k=5
      while(k&&closest[k-1].d>d){closest[k].lamp=closest[k-1].lamp;closest[k].d=closest[k-1].d;k--}
      closest[k].lamp=lamp;closest[k].d=d
    }
  }

  // Birds. Five to a flock on the ground, and a few gulls over every harbour.
  const flocks=greens.map((sites,f)=>({sites,here:0,birds:Array.from({length:5},(_,i)=>({
    from:v(),to:v(),at:v(),phase:1,delay:0,hop:rnd()*2,yaw:rnd()*tau,want:rnd()*tau,size:.4+.07*rnd(),tint:birdTints[(f+(i>3?1:0))%4],
    a:i*tau/5+rnd(),r:.5+1.2*rnd(),seed:f*11+i*2.3,peck:0,bend:0}))}))
  const land=(site,b,out)=>{
    const x=site.x+b.r*Math.sin(b.a),z=site.z+b.r*Math.cos(b.a)
    return out.set(x,elevation(x,z)+.205*b.size,z)
  }
  for(const {sites,birds} of flocks)for(const b of birds){land(sites[0],b,b.at);b.to.copy(b.at);b.from.copy(b.at)}
  const gulls=harbours.flatMap(([x,y,z],h)=>Array.from({length:h===4?4:2+h%2},(_,i)=>({x,y:y+1.4*rnd(),z,r:7+6*rnd(),a:rnd()*tau,way:i%2?1:-1,rate:.24+.12*rnd(),seed:h*7+i})))
  const bird=swarm(scene,'Wildlife · birds',songbird(),flocks.length*5+gulls.length)

  // Frogs on lily pads of their own, near the rim of either pond.
  const pads=[[-4.5,2,2.74,1.12],[-4.5,2,2.7,2.62],[-4.5,2,2.76,3.42],[-4.5,2,2.7,5.02],
    [lotusPool.x,lotusPool.z,3.05,1.1],[lotusPool.x,lotusPool.z,3.1,2.72],[lotusPool.x,lotusPool.z,3.05,5.05]]
  const frogs=pads.map(([x,z,r,a],i)=>{
    const u=x+r*Math.cos(a),n=z+r*Math.sin(a),y=waterLevel(u,n),yaw=Math.atan2(x-u,z-n)
    put('post',i%2?0x3f8a6f:0x4b9a72,u,y+.012,n,.3,.022,.28,0,a)
    // Paler toward the middle in two steps, like the big pads.
    put('post',i%2?0x4b9a7a:0x57a87d,u,y+.02,n,.25,.018,.232,0,a)
    put('post',0x6fbf8f,u,y+.028,n,.09,.012,.08,0,a)
    put('leaf',0xffb3e0,u+.2*Math.cos(a),y+.06,n+.2*Math.sin(a),.05,.026,.07,.5,-a)
    const dive=v(x+(r-1.25)*Math.cos(a+.36),y,n+0)
    dive.z=z+(r-1.25)*Math.sin(a+.36)
    return {pad:v(u,y+.03,n),dive,yaw,state:'sit',clock:rnd()*4,seed:i*2.7,tint:frogTints[i%3],size:.52+.12*rnd()}
  })
  const pond=swarm(scene,'Wildlife · frogs',frog(),frogs.length)
  const crawlers=verges(12,rnd).map((home,i)=>({home,shy:0,seed:i*3.3,size:.38+.12*rnd(),tint:shellTints[i%4],trail:rnd()*30}))
  const trail=swarm(scene,'Wildlife · snails',snail(),crawlers.length)
  const leapers=[[1,30],[-12,31],[-46,-13],[66,-5],[99,33],[5,-99],[-17,-99],[70,8]].map(([x,z],i)=>({x,z,seed:i*5.3,every:8+5*rnd(),last:0}))
  const shoal=swarm(scene,'Wildlife · lantern fish',lanternfish(),leapers.length)

  let last=0,awake=false
  const before=v()
  updates.push((t,camera,s)=>{
    const dt=Math.min(.1,Math.max(0,t-last)),jump=before.distanceToSquared(s.p)>9;last=t
    const pace=jump||!dt?0:Math.min(16,Math.hypot(s.p.x-before.x,s.p.z-before.z)/dt)
    before.copy(s.p)
    quiet=pace<.2?quiet+dt:0
    cats(t,dt,s,pace,quiet)
    koi(t,s)

    // --- wings ---
    survey-=dt
    if(survey<0||jump||!awake){survey=.7;nearestLamps(s)}
    awake=true
    wing.begin(camera)
    for(const b of flies){
      const d=b.at.distanceToSquared(s.p)
      if(d>25**2)continue
      const close=flat(b.at,s.p)
      if(b.landed){
        b.rest-=dt
        // It opens its wings to the light and closes them again, slowly.
        b.open=lerp(b.open,.5+.5*Math.sin(t*1.1+b.seed),1-Math.exp(-3*dt))
        if(b.rest<0||close<1.5&&pace>1.2||close<3&&pace>6){
          b.landed=false;b.rest=5+7*rnd();b.speed.set((b.at.x-s.p.x)*1.1,2.2,(b.at.z-s.p.z)*1.1)
          if(rnd()<.6){const n=b.home;b.home=b.next;b.next=n}
        }
      }else{
        b.rest-=dt
        const home=b.home,far=flat(home,b.at),settle=b.rest<0
        q.set(home.x+(settle?0:1.5*wander(t*.7,b.seed)),home.y+(settle?clamp(far*.5,0,1):.7+.55*wander(t*.9,b.seed+5)),home.z+(settle?0:1.5*wander(t*.7,b.seed+9)))
        // A butterfly never flies straight. Each beat lifts it, then it drops.
        const erratic=settle?Math.min(1,far):1
        b.speed.x+=((q.x-b.at.x)*2.6+erratic*5*wander(t*2.3,b.seed+2)-b.speed.x*2.4)*dt
        b.speed.z+=((q.z-b.at.z)*2.6+erratic*5*wander(t*2.3,b.seed+7)-b.speed.z*2.4)*dt
        b.speed.y+=((q.y-b.at.y)*5+erratic*4*Math.sin(b.beat)-b.speed.y*2.8)*dt
        const shove=1-smooth(close,.3,1.5)
        b.speed.x+=(b.at.x-s.p.x)*shove*14*dt;b.speed.z+=(b.at.z-s.p.z)*shove*14*dt;b.speed.y+=shove*7*dt
        const v2=b.speed.length();if(v2>3.4)b.speed.multiplyScalar(3.4/v2)
        b.at.addScaledVector(b.speed,dt)
        b.at.y=Math.max(b.at.y,elevation(b.at.x,b.at.z)+.2)
        b.beat+=dt*(17+5*Math.max(0,b.speed.y))
        b.yaw+=angleDiff(b.yaw,Math.atan2(b.speed.x,b.speed.z))*(1-Math.exp(-6*dt))
        if(settle&&b.at.distanceToSquared(home)<.012&&close>1.1){b.landed=true;b.at.copy(home);b.speed.set(0,0,0);b.rest=6+10*rnd()}
        else if(settle&&b.rest<-6)b.rest=3
      }
      const angle=b.landed?1.42-1.15*b.open:.35+1.05*Math.sin(b.beat),fade=1-smooth(d,20**2,25**2)
      wing.put(b.at,b.yaw,b.landed?-.12:-.35,0,b.size*fade,b.tint,0,angle,.55,b.landed?0:-.5*Math.cos(b.beat-.7))
    }
    moths.forEach((m,i)=>{
      // Two of them will leave the lamp to look over somebody who stands still.
      const visit=i<2&&quiet>5&&closest[0].d<9**2
      let lamp=closest[i%6].lamp??closest[i%3].lamp
      if(lamp!==m.lamp){
        m.grown=Math.max(0,m.grown-dt*2)
        if(m.grown>0)lamp=m.lamp;else m.lamp=lamp
      }else m.grown=Math.min(1,m.grown+dt*.8)
      if(!lamp||m.grown<=0)return
      const a=t*m.rate*(i%2?1:-1)+m.seed*2.4+.8*wander(t*1.3,m.seed),r=m.wide*(1+.55*wander(t*.8,m.seed+4))
      if(visit)p.set(s.p.x,s.p.y+1.75,s.p.z);else p.copy(lamp)
      p.x+=Math.sin(a)*r*(visit?1.6:1);p.z+=Math.cos(a)*r*(visit?1.6:1);p.y+=.1+.26*wander(t*1.1,m.seed+8)
      if(m.at.distanceToSquared(p)>9)m.at.copy(p)
      // Moving toward the mark rather than sitting on it keeps the path soft.
      m.at.lerp(p,1-Math.exp(-(visit?2.4:7)*dt))
      const gap=flat(m.at,s.p),push=(1-smooth(gap,.25,.8))*(visit?0:.7)
      w.copy(m.at);w.x+=(m.at.x-s.p.x)*push;w.z+=(m.at.z-s.p.z)*push
      const beat=t*(26+3*(i%3))+m.seed
      wing.put(w,a+(i%2?1.57:-1.57),-.3,.4*wander(t*2,m.seed+1),m.size*m.grown*1.4,m.tint,0,.2+.95*Math.sin(beat),.3,-.4*Math.cos(beat-.8))
    })
    wing.end()

    // --- birds ---
    bird.begin(camera)
    for(const flock of flocks){
      const site=flock.sites[flock.here],d=flat(site,s.p)
      const flying=flock.birds.some(b=>b.phase<1)
      if(d>46&&!flying)continue
      if(!flying&&(d<3.2||d<6.8&&pace>6)){
        const other=flock.sites[1-flock.here]
        flock.here=1-flock.here
        flock.birds.forEach(b=>{
          b.from.copy(b.at);land(other,b,b.to);b.phase=0
          b.delay=.05+.34*rnd()+.05*Math.hypot(b.at.x-s.p.x,b.at.z-s.p.z);b.bend=(rnd()-.5)*.7
        })
      }
      for(const b of flock.birds){
        if(b.phase>=1){
          // Hop, look about, peck twice, and hop again.
          b.hop-=dt
          if(b.hop<0){b.hop=.7+2.6*rnd();b.want=b.yaw+(rnd()-.5)*2.4;b.peck=rnd()<.6?1:0}
          b.yaw+=angleDiff(b.yaw,b.want)*(1-Math.exp(-9*dt))
          b.peck=Math.max(0,b.peck-dt*1.1)
          const bob=Math.max(0,Math.sin(b.peck*tau*2))*.9,watch=d<11?-.12:0
          p.copy(b.at)
          const jump=b.hop<.16?Math.sin(b.hop/.16*Math.PI)*.07:0
          p.y+=jump
          bird.put(p,b.yaw,bob+watch,0,b.size,b.tint,1,0)
          continue
        }
        b.delay-=dt
        if(b.delay>0){bird.put(b.at,b.yaw,-.25,0,b.size,b.tint,1-.5*(1-smooth(b.delay,0,.1)),0);continue}
        const span=b.from.distanceTo(b.to),time=1.4+span/7.5
        b.phase=Math.min(1,b.phase+dt/time)
        const f=b.phase,ease=f*f*(3-2*f)*.6+f*.4,high=3+span*.17
        w.copy(b.at)
        b.at.lerpVectors(b.from,b.to,ease)
        const up=Math.sin(Math.PI*Math.min(1,f*1.06))**.8*high
        b.at.y+=f<1?Math.max(0,up):0
        const side=Math.sin(Math.PI*ease)*span*b.bend,l=span||1
        b.at.x+=(b.to.z-b.from.z)/l*side;b.at.z-=(b.to.x-b.from.x)/l*side
        if(dt>0){
          const dx=b.at.x-w.x,dy=b.at.y-w.y,dz=b.at.z-w.z,level=Math.sqrt(dx*dx+dz*dz)
          if(level>1e-5){
            const turn=angleDiff(b.yaw,Math.atan2(dx,dz))
            b.roll=lerp(b.roll??0,clamp(-turn*3,-.8,.8),1-Math.exp(-8*dt))
            b.yaw+=turn*(1-Math.exp(-12*dt));b.climb=clamp(Math.atan2(dy,level),-.7,.9)
          }
        }
        if(f>=1){b.at.copy(b.to);b.hop=.5+rnd();b.want=b.yaw;b.roll=0}
        // Songbirds bound: a burst of beats, then a dart on closed wings.
        const burst=f<.2||f>.88?1:smooth(Math.sin(t*5.5+b.seed),-.45,.1),beat=t*46+b.seed
        const brake=smooth(f,.88,1)
        bird.put(b.at,b.yaw,-(b.climb??0)*.8-.5*brake,b.roll??0,b.size,b.tint,(1-burst)*.8,burst*(.15+1.05*Math.sin(beat)),0,-.35*burst*Math.cos(beat-.8))
      }
    }
    for(const g of gulls){
      // Wide lazy rounds: a few strokes, then a long lean on stiff wings.
      const a=g.a+g.way*t*g.rate,r=g.r*(1+.16*Math.sin(t*.13+g.seed)),work=smooth(Math.sin(t*.6+g.seed*1.9),.15,.7)
      p.set(g.x+r*Math.sin(a),g.y+.9*Math.sin(t*.31+g.seed)+.12*work*Math.sin(t*6+g.seed),g.z+r*Math.cos(a)*.8)
      if(p.distanceToSquared(camera.position)>95**2)continue
      const dx=g.way*Math.cos(a)*r,dz=-g.way*Math.sin(a)*r*.8,beat=t*6+g.seed
      bird.put(p,Math.atan2(dx,dz),-.05*Math.cos(t*.31+g.seed),g.way*-(.34-.2*work),1.1,gull,0,.13+.42*work*Math.sin(beat),0,-.16-.2*work*Math.cos(beat-.9))
    }
    bird.end()

    // --- pond ---
    pond.begin(camera)
    for(const f of frogs){
      const d=f.pad.distanceToSquared(s.p)
      if(d>24**2){f.state='sit';f.clock=2;continue}
      const close=Math.sqrt(d),scare=close<2.8||close<4.6&&pace>5.5
      f.clock-=dt
      let stretch=0,pitch=0,yaw=f.yaw,size=f.size
      p.copy(f.pad)
      if(f.state==='sit'){
        if(scare){f.state='leap';f.clock=.62}
        else{
          // Throat and flanks pulse, with a little shuffle now and then.
          const puff=Math.max(0,Math.sin(t*2.1+f.seed))**6
          size*=1+.05*puff+.014*Math.sin(t*9+f.seed);yaw+=.5*wander(t*.23,f.seed)
          if(close<8)yaw=lerp(yaw,yaw+clamp(angleDiff(yaw,Math.atan2(s.p.x-p.x,s.p.z-p.z)),-.7,.7),.6)
        }
      }
      if(f.state==='leap'||f.state==='back'){
        const k=clamp(1-f.clock/.62,0,1),from=f.state==='leap'?f.pad:f.dive,to=f.state==='leap'?f.dive:f.pad
        p.lerpVectors(from,to,k);p.y+=.62*4*k*(1-k)-(f.state==='leap'?.3*smooth(k,.86,1):.3*(1-smooth(k,0,.14)))
        yaw=Math.atan2(to.x-from.x,to.z-from.z);pitch=-.9*(1-2*k);stretch=Math.sin(Math.PI*k)**.6
        if(f.clock<=0){
          if(f.state==='leap'){rings.drop(q.copy(f.dive).setY(f.dive.y+.02),.85);f.state='under';f.clock=3+3*rnd()}
          else{f.state='sit';f.clock=3}
        }
      }else if(f.state==='under'){
        // Only its eyes show, and they go under again if anyone is near.
        const up=(1-smooth(f.clock,1.2,2.2))*(close>1.6?1:0)
        p.copy(f.dive);p.y-=.36-.17*up+.012*Math.sin(t*2);yaw=Math.atan2(s.p.x-p.x,s.p.z-p.z)
        if(f.clock<=0){
          if(close>4.4&&pace<5){f.state='back';f.clock=.62;rings.drop(q.copy(f.dive).setY(f.dive.y+.02),.5)}
          else f.clock=1
        }
      }
      pond.put(p,yaw,pitch,0,size,f.tint,stretch,0,.5)
    }
    pond.end()

    trail.begin(camera)
    for(const c of crawlers){
      const d=c.home.distanceToSquared(s.p)
      if(d>18**2)continue
      const close=Math.sqrt(d)
      // It draws in its horns when he comes near and puts them out again
      // once it has counted slowly to three.
      c.shy=clamp(c.shy+dt*(close<1.1&&pace>.4||close<2.6&&pace>6?4:-.33),0,1)
      const tucked=smooth(c.shy,.05,.55)
      c.trail+=dt*.05*(1-tucked)
      const pace2=c.trail+.012*Math.sin(t*2.4+c.seed),slide=Math.sin(pace2),away=c.home.yaw
      p.set(c.home.x+Math.sin(away)*.7*slide,0,c.home.z+Math.cos(away)*.7*slide)
      p.y=elevation(p.x,p.z)+.004
      // At either end of its beat it takes some seconds to come about.
      const yaw=away+Math.PI*(1-smooth(Math.cos(pace2),-.12,.12))+.2*wander(t*.1,c.seed)
      trail.put(p,yaw,0,.03*Math.sin(t*1.3+c.seed)*(1-tucked),c.size*(1-smooth(d,14**2,18**2)),c.tint,tucked,0,.62+.2*Math.sin(t*.9+c.seed)-.25*tucked)
    }
    trail.end()

    shoal.begin(camera)
    for(const f of leapers){
      const d=(f.x-s.p.x)**2+(f.z-s.p.z)**2
      if(d>44**2)continue
      const cycle=(t+f.seed)/f.every,n=Math.floor(cycle),k=(cycle-n)*f.every/1.5
      const a=wander(n*3+.5,f.seed)*Math.PI,x=f.x+2.6*wander(n,f.seed+1),z=f.z+2.6*wander(n,f.seed+2)
      if(k<1){
        const reach=1.5,high=1.5+.5*wander(n,f.seed+3)
        p.set(x+Math.sin(a)*reach*(k-.5)*2,tide-.2+high*4*k*(1-k),z+Math.cos(a)*reach*(k-.5)*2)
        // In a calm picture it only stirs the surface and leaves its rings.
        if(!calm())shoal.put(p,a,-Math.atan2(high*4*(1-2*k),reach*2),.5*Math.sin(k*tau),.8,fishTint,0,.3*Math.sin(t*24),.55)
        if(f.last<n){f.last=n;broken(q.set(x-Math.sin(a)*reach,tide+.03,z-Math.cos(a)*reach),.9)}
      }else if(f.last===n&&k<1.2){f.last=n+.5;broken(q.set(x+Math.sin(a)*1.5,tide+.03,z+Math.cos(a)*1.5),1.2)}
    }
    shoal.end()
    rings.step(dt)
  })
}
