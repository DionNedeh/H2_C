import * as T from 'three'
import {luminousMap} from './lamplight.js'
import {prepareDraws,showBranch,pointScale,sceneScale} from './rendering.js'
import {ranks} from './progress.js'
import {batchRig} from './groom.js'
import {v,up,tau,natural,surface,clamp} from './motion.js'
import {mesh,lit,halo,joint,random,shadow,rgb,sweep,texture} from './art.js'

const scales=texture(512,(ctx,n)=>{
  const rand=random(627)
  ctx.scale(2,2);n/=2
  const grad=ctx.createLinearGradient(0,0,0,n)
  ;['#ffe5ad','#ff810c','#ff5810','#ff9635','#ffedbf'].forEach((col,i)=>grad.addColorStop(i/4,col))
  ctx.fillStyle=grad;ctx.fillRect(0,0,n,n)
  for(let k=0;k<420;k++){
    ctx.beginPath();ctx.arc(rand()*n,rand()*n,rand()*1.7+.38,0,tau)
    ctx.fillStyle=k%2?'#eb3d1d4f':'#ffe4a040';ctx.fill()
  }
  ctx.fillStyle='#ffedca'
  for(const [x,y] of [[60,58],[194,69],[131,156],[39,180]]){
    ctx.beginPath();ctx.ellipse(x,y,23,28,.3,0,tau);ctx.fill()
  }
  ctx.lineWidth=1.5;ctx.strokeStyle='#fff5ac9f'
  for(let j=-1;j<20;j++)for(let k=0;k<11;k++){
    const x=25*k+(j%2)*12,y=14*j
    ctx.beginPath();ctx.arc(x,y,13,.08,3.07);ctx.stroke()
    ctx.strokeStyle='#fff4ba62';ctx.lineWidth=.7
    ctx.beginPath();ctx.arc(x-.5,y+1,9,.54,2.58);ctx.stroke()
    ctx.strokeStyle='#ffcb81be';ctx.lineWidth=1.19
    ctx.fillStyle='#fffac8aa';ctx.beginPath();ctx.arc(x+5,y+8,1,0,tau);ctx.fill()
  }
})
// Every koi has the same shape. Sculpt it once and give each fish its own
// joints, glow and beat.
let koi
function sculpt(){
  const root=new T.Group()
  const silk=new T.MeshStandardMaterial({map:scales,emissiveMap:scales,emissive:0xffb952,emissiveIntensity:.79,roughness:.29})
  // Flex the spine behind the gills. Synchronized fin joints carry the
  // same traveling wave a little farther into the two-lobed veil tail.
  const gradient=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
  const axis=joint(root)
  const body=mesh(axis,sweep([v(0,0,-.76),v(0,.036,-.23),v(0,0,.26),v(0,0,.54)],[.05,.18,.202,.037],1.2,28,28),silk)
  body.geometry.computeBoundingSphere()
  const swimming=beat=>shader=>{
    luminousMap(shader)
    shader.uniforms.beat=beat
    shader.vertexShader='uniform float beat;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float wave=1.-smoothstep(-.676,.114,position.z);
      transformed.x+=.091*wave*sin(beat+position.z*2.24);
    `)
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float gleam=pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),2.);
      outgoingLight+=vec3(.59,.34,.131)*gleam;
      #include <opaque_fragment>
    `)
  }
  const tail=joint(root,0,0,-.673)
  tail.name='Koi tail'
  const fin=(g,path,widths,aspect)=>mesh(g,sweep(path,widths,aspect,12,14,(t,a)=>rgb(0xff851a).lerp(rgb(0xffefb9),Math.min(1,t+.2+.11*Math.cos(a*7)))),gradient)
  for(const s of [-1,1]){
    const flipper=joint(root,s*.16,-.061,.186)
    flipper.name='Koi fin'+s
    mesh(root,'orb',lit(0xf9d798),s*.128,.035,.383,.066)
    mesh(root,'orb',0x260d38,s*.135,.036,.389,.056)
    mesh(root,'bud',lit(0xffffea),s*.169,.061,.412,.017)
    fin(flipper,[v(),v(s*.13,-.063,-.156),v(s*.24,-.109,-.426),v(s*.22,-.056,-.556)],[.022,.109,.047,.002],.184)
    for(let k=0;k<3;k++){
      const h=.036*k
      fin(flipper,[v(),v(s*(.14-h),-.06,-.156),v(s*(.214-h),-.088,-.39-.032*k)],[.006,.006,.001],.57)
    }
    for(let i=0;i<4;i++){
      fin(tail,[v(),v(.024*i,s*(.127-i*.024),-.21),v(.066,s*(.304-i*.056),-.513),v(.04,s*(.463-i*.081),-.91+i*.104)],[.011,.072,.062,.001],.33)
    }
    fin(root,[v(.065*s,-.084,.479),v(.129*s,-.116,.394),v(.185*s,-.13,.262)],[.009,.006,.001],1)
  }
  fin(root,[v(0,.137,.21),v(0,.25,-.055),v(0,.264,-.421),v(0,.179,-.641)],[.012,.072,.057,.002],.31)
  batchRig(root)
  root.traverse(m=>{if(m.isMesh)m.userData.shared=true})
  return {root,silk,swimming}
}
function fish(scene,scale){
  koi??=sculpt()
  const root=koi.root.clone(),beat={value:0},silk=koi.silk.clone()
  silk.onBeforeCompile=koi.swimming(beat)
  root.traverse(m=>{if(m.material===koi.silk)m.material=silk})
  scene.add(root);root.scale.setScalar(scale)
  const tail=root.getObjectByName('Koi tail')
  const flippers=[-1,1].map(s=>({s,flipper:root.getObjectByName('Koi fin'+s)}))
  halo(root,0,0,-.18,2.16,0xff862e,.42)
  const face=new T.Object3D()
  let last=null
  return (point,dir,t)=>{
    const dt=last===null?1:Math.min(.125,Math.max(0,t-last));last=t
    root.position.copy(point)
    face.lookAt(dir);face.rotateZ(.119*Math.sin(t*4))
    root.quaternion.slerp(face.quaternion,1-Math.exp(-15*dt))
    beat.value=t*7.3+.263*Math.sin(3.2*t)
    tail.position.x=.091*Math.sin(beat.value-1.51)
    tail.rotation.y=-.6*Math.sin(beat.value-2.17)
    tail.rotation.x=.079*Math.cos(beat.value*.68)
    for(const {s,flipper} of flippers){
      flipper.rotation.z=s*.243*Math.sin(beat.value*.7+s*.142)
      flipper.rotation.x=.241*Math.cos(beat.value*.7)
    }
  }
}
function ribbon(scene,curve,first){
  const g=joint(scene),clock={value:0}
  // Multiple filaments oscillate around a single continuous luminous core.
  for(const [size,color,opacity] of [[.042,0xffe5a3,1],[.115,0xffa92e,.33],[.29,0xff711e,.13]]){
    const m=new T.MeshBasicMaterial({color:first?color:0x82eaff,opacity,depthWrite:opacity===1,transparent:opacity!==1,blending:opacity===1?T.NormalBlending:T.AdditiveBlending})
    mesh(g,new T.TubeGeometry(curve,96,size,8),m)
  }
  const strands=[],attrs=[],rnd=random(916)
  for(let j=0;j<1500;j++){
    const u=rnd(),p=curve.getPointAt(u)
    strands.push(p.x,p.y,p.z)
    attrs.push(u,rnd()*tau,.082+rnd()**4*.351)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(strands,3))
  geo.setAttribute('phase',new T.Float32BufferAttribute(attrs,3))
  g.add(new T.Points(geo,new T.ShaderMaterial({
    uniforms:{t:clock,pointScale,fire:{value:rgb(first?0xffaa36:0x77dcff)}},depthWrite:false,blending:T.AdditiveBlending,transparent:true,
    vertexShader:`attribute vec3 phase; uniform float t,pointScale; varying float bloom;
      void main(){
        float a=t*2.+phase.x*41.+phase.y;
        vec3 p=position+vec3(sin(a),cos(a),cos(a*2.))*phase.z;
        vec4 q=modelViewMatrix*vec4(p,1.);
        bloom=.57+.43*cos(phase.x*32.-t*8.+phase.y);
        gl_Position=projectionMatrix*q;gl_PointSize=pointScale*clamp(49.*bloom/-q.z,1.,18.);
      }`,
    fragmentShader:`varying float bloom; uniform vec3 fire;
      void main(){
        float d=length(gl_PointCoord-.5);
        gl_FragColor=vec4(fire*2.,bloom*(1.-smoothstep(.06,.5,d)));
        #include <colorspace_fragment>
      }`
  })))
  const swim=fish(g,first?1.26:1.08)
  let trail=.035,dirSign=1
  return {g,update(t,dt,rider){
    clock.value=t
    let u=.49+.45*Math.sin(t*.755-1.34)
    if(rider){
      dirSign=rider.reverse?-1:1
      u=T.MathUtils.clamp(rider.u+dirSign*4.16/rider.length,.018,.982)
    }else dirSign=Math.cos(t*.755-1.34)<0?-1:1
    trail=T.MathUtils.damp(trail,u,rider?22:3,dt)
    const dir=curve.getTangentAt(trail).multiplyScalar(dirSign)
    swim(curve.getPointAt(trail).addScaledVector(up,(rider?1.12:.61)+.152*Math.sin(t*3)),dir,t)
  }}
}
function echoes(scene){
  const group=joint(scene),fry=Array.from({length:4},(_,i)=>fish(group,.41+.039*i))
  const points=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array(1600*3),3)
  points.setAttribute('position',pos)
  const strand=new T.Points(points,new T.PointsMaterial({color:0xffcb84,size:.101,transparent:true,opacity:.92,
    blending:T.AdditiveBlending,depthWrite:false}))
  strand.frustumCulled=false;scene.add(strand)
  const a=v(),b=v()
  let previous=null,head=null,count=0,swim=0
  return (t,dt,q)=>{
    const guiding=['lead','docking'].includes(q.stage)
    const path=guiding?q.road:q.school
    if(previous!==path||head!==path.keys[0]){
      count=0;previous=path;head=path.keys[0];swim=0
    }
    const waiting=q.stage==='intro'
    showBranch(scene,group,!waiting&&path.length>=.01)
    const here=guiding?q.travel:0
    const start=guiding?Math.max(0,path.keys.findIndex(key=>key.s>=here)):0
    if(count!==path.keys.length){
      for(;count<path.keys.length;count++){
        const p=path.keys[count].p
        pos.setXYZ(count,p.x,Math.max(p.y,-.12)+.112,p.z)
      }
      pos.needsUpdate=true
    }
    points.setDrawRange(start,count-start)
    strand.visible=guiding||q.stage==='shoal'
    strand.material.size=.101*sceneScale.value
    if(!group.visible)return
    const follow=guiding||q.stage==='shoal'
    if(!follow)swim+=dt*5.3
    for(let i=0;i<fry.length;i++){
      const u=follow?path.length-1.24-i*.79:(swim+i*.89)%(2*path.length)
      const reverse=!follow&&u>path.length
      const d=reverse?2*path.length-u:u
      path.at(d,a);path.at(d+(reverse?-.29:.29),b)
      b.sub(a)
      if(b.lengthSq()<.001)b.set(.3,0,-1)
      a.y=Math.max(a.y,-.1)+.84+Math.sin(t*3+i)*.196
      a.x+=.42*Math.sin(i*2.41+t*1.59);a.z+=.25*Math.cos(i*2.34+t*1.96)
      fry[i](a,b.normalize(),t+i)
    }
  }
}
function motes(scene){
  const rnd=random(89),n=1350,points=new T.BufferGeometry(),data=new Float32Array(n*3),colors=new Float32Array(n*3)
  for(let i=0;i<n;i++){
    data.set([rnd()*64-28,rnd()*15-1,18-rnd()*91],3*i)
    colors.set(rgb([0xffd06b,0xff90eb,0x67cdff,0xffefff][i%4]).toArray(),3*i)
  }
  points.setAttribute('position',new T.BufferAttribute(data,3))
  points.setAttribute('color',new T.BufferAttribute(colors,3))
  const clock={value:0},fox={value:new T.Vector2()},lift={value:0}
  const m=new T.ShaderMaterial({
    uniforms:{clock,fox,lift,pointScale},vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`uniform float clock,lift,pointScale;uniform vec2 fox;varying vec3 tint;
    void main(){
      vec2 d=mod(position.xz-fox+vec2(32.,45.5),vec2(64.,91.))-vec2(32.,45.5);
      vec2 edge=1.-smoothstep(vec2(24.,36.),vec2(32.,45.5),abs(d));
      tint=color*edge.x*edge.y;vec3 p=vec3(fox.x+d.x,position.y+lift,fox.y+d.y);
      p.x+=sin(position.y*4.+clock*.72);p.y+=.63*cos(clock+position.x);
      vec4 mv=modelViewMatrix*vec4(p,1.);
      gl_PointSize=pointScale*clamp(98./-mv.z,2.,28.)*(.69+.31*sin(position.z*4.+clock*2.));
      tint*=.15+.85*smoothstep(1.,4.,gl_PointSize);
      gl_Position=projectionMatrix*mv;
    }`,
    fragmentShader:`varying vec3 tint;void main(){
      vec2 d=abs(gl_PointCoord-.5);float a=max(0.,1.-length(d)*2.);
      gl_FragColor=vec4(tint*1.5,pow(a,3.)+a*(1.-smoothstep(0.,.05,min(d.x,d.y))));
      #include <colorspace_fragment>
    }`
  })
  // The field repeats around Nyx and rises to the terraces of the two
  // cities. Each mote keeps its place in the world, and dims to nothing
  // before it steps across to the far side. One drawn too small to show
  // its rays would be a lone bright pixel over open water, so it dims too.
  const air=new T.Points(points,m)
  air.frustumCulled=false
  scene.add(air)
  return (t,p)=>{
    clock.value=t;fox.value.set(p.x,p.z)
    lift.value=3.2*Math.max(T.MathUtils.smoothstep(p.x,58,87),T.MathUtils.smoothstep(-p.z,92,117))
  }
}
export function magic(scene){
  const lines=new Map(),school=echoes(scene),dust=motes(scene)
  const shade=shadow(scene,0,0,0,1.52,1.01,.68)
  const preview=new T.InstancedMesh(new T.OctahedronGeometry(.09),lit(0xccfdff),42)
  const guide=mesh(scene,'ring',lit(0x9ffaff),0,0,0,.77)
  const warning=joint(scene)
  mesh(warning,'hoop',lit(0xff645b),0,0,0,.55)
  for(const side of [-1,1])mesh(warning,'cube',lit(0xffc3a1),0,0,.013,.064,.683,.04).rotation.z=side*Math.PI/4
  halo(warning,0,0,.022,2.28,0xff3c46,.71)
  const stepLight=halo(scene,0,0,0,1.62,0xffc168,.0)
  const hoop=joint(scene)
  mesh(hoop,'hoop',lit(0xffbc51),0,0,0,1.21)
  const aligned=mesh(hoop,'ring',lit(0xbaffff),0,0,0,1.42)
  for(let i=0;i<8;i++){
    const a=i*tau/8
    mesh(hoop,'gem',lit(0xffdf88),Math.sin(a)*1.22,Math.cos(a)*1.22,0,.084,.216,.068).rotation.z=-a
  }
  guide.rotation.x=Math.PI/2
  preview.frustumCulled=false;scene.add(preview)
  const dummy=new T.Object3D()
  const specks=new T.InstancedMesh(new T.OctahedronGeometry(1),lit(0xffffff),160)
  specks.frustumCulled=false;scene.add(specks)
  specks.setColorAt(0,rgb(0xffffff))
  specks.count=0;specks.visible=false
  const sparks=Array.from({length:160},()=>({p:v(),v:v(),color:rgb(0)}))
  // Sparks still owed from fractions of earlier frames, so every screen
  // shows the same number a second.
  let flecks=0,owed=0,leap=0,count=0
  function burst(p,n=30,color=0xffd66f,force=3){
    // Keep the newest sparks in emission order, reusing expired slots.
    const drop=Math.max(0,count+n-sparks.length)
    if(drop){
      const keep=Math.max(0,count-drop)
      for(let i=0;i<keep;i++){
        const slot=sparks[i];sparks[i]=sparks[i+drop];sparks[i+drop]=slot
      }
      count=keep
    }
    for(let i=0;i<Math.min(n,sparks.length);i++){
      const b=sparks[count++]
      b.p.copy(p);b.color.set(color)
      b.v.set((Math.random()-.5)*force,Math.random()*force,(Math.random()-.5)*force)
      b.age=0;b.max=.32+.45*Math.random();b.r=.009+Math.random()*.025
    }
  }
  function update(t,dt,s){
    dust(t,s.p)
    const active=s.ride?.cast?[...s.links,s.ride.line]:s.links
    const arc=s.aim||s.ride?.line
    hoop.visible=!!arc?.hoop&&!arc.blocked&&!s.ride?.bonus
    if(hoop.visible){
      hoop.position.copy(arc.hoop).addScaledVector(up,.89)
      hoop.lookAt(hoop.position.clone().add(arc.curve.getTangent(.5)))
      hoop.rotateZ(t*.54)
      aligned.visible=arc.aligned
    }
    for(const line of active){
      if(!lines.has(line)){
        const wake=ribbon(scene,line.curve,line===natural)
        prepareDraws(wake.g)
        lines.set(line,wake)
      }
      lines.get(line).update(t,dt,s.ride?.line===line?s.ride:null)
    }
    for(const [line,obj] of lines)if(!active.includes(line)){
      scene.remove(obj.g)
      obj.g.traverse(m=>{
        // The other koi still wear this shape. Only the silk is its own.
        if(m.userData.shared){if(m.material.map===scales)m.material.dispose();return}
        if(m.geometry?.type==='TubeGeometry'){m.geometry.dispose();m.material.dispose()}
        if(m.geometry&&m.geometry.type!=='TubeGeometry'&&!m.isSprite)m.geometry.dispose()
        if(m.isSprite||m.isPoints||m.material?.map===scales||m.material?.vertexColors)m.material.dispose()
      })
      lines.delete(line)
    }
    school(t,dt,s.quest)
    const floor=surface(s.p)
    shade.visible=!!floor
    if(s.quest.trip&&s.ground&&s.p.y>10){
      shade.position.set(s.p.x,s.p.y-.016,s.p.z)
      shade.material.opacity=.65
    }else if(floor){
      shade.position.set(s.p.x,Math.max(floor.p.y,-.12)+.067,s.p.z)
      shade.material.opacity=.74*clamp(1-(s.p.y-floor.p.y)*.29,0,1)
    }
    preview.visible=!!s.aim
    guide.visible=!!s.aim&&!s.aim.blocked
    warning.visible=!!s.aim?.blocked
    if(s.aim){
      const {curve,blocked}=s.aim
      const stop=blocked?.t??1
      preview.count=Math.ceil(42*stop)
      preview.material=lit(blocked?0xff775d:0xccfdff)
      for(let i=0;i<preview.count;i++){
        curve.getPoint((i+t*10%1)*stop/preview.count,dummy.position)
        dummy.scale.setScalar(i%3===0?1.39:.65)
        dummy.updateMatrix();preview.setMatrixAt(i,dummy.matrix)
      }
      preview.instanceMatrix.needsUpdate=true
      if(blocked){
        warning.position.copy(blocked.point).addScaledVector(up,.68)
        warning.lookAt(s.p.x,warning.position.y,s.p.z)
        warning.scale.setScalar(.94+.063*Math.cos(t*6))
      }else curve.getPoint(1,guide.position)
    }
    // A pair of little gold and lilac currents trace the sideways train leap.
    stepLight.visible=!!s.transfer
    if(stepLight.visible){
      const lift=Math.abs(s.transfer)
      stepLight.position.copy(s.p).y+=.14
      stepLight.material.opacity=.81*lift
      leap+=74*dt*lift
      const n=Math.floor(leap)
      leap-=n
      if(n)for(const side of [-1,1]){
        const angle=t*8,d=side*(.19+.28*lift)
        const point=s.p.clone().add(v(Math.cos(angle)*d,.18,Math.sin(angle)*d))
        burst(point,n,side===1?0xffd688:0xefabff,1.13)
      }
    }
    const palette=ranks[s.journal?.trail??0].colors
    const trailTint=palette.length>2?palette[Math.floor(t*8)%palette.length]:palette[s.ride?1:0]
    if(s.ride){
      owed+=160*dt
      if(owed>=1){
        burst(s.p.clone().addScaledVector(up,.09),Math.floor(owed),trailTint,2.35)
        owed%=1
      }
    }else if(s.ground&&s.sprint>.13&&s.vel.lengthSq()>48){
      flecks+=dt*44*s.sprint
      if(flecks>=1){
        const point=s.p.clone().addScaledVector(s.vel,-.024).addScaledVector(up,.057)
        burst(point,Math.floor(flecks),trailTint,1.42)
        flecks%=1
      }
    }
    let alive=0
    for(let i=0;i<count;i++){
      const b=sparks[i];b.age+=dt
      if(b.age>=b.max)continue
      sparks[i]=sparks[alive];sparks[alive]=b
      b.p.addScaledVector(b.v,dt);b.v.y-=dt*4.5
      dummy.position.copy(b.p);dummy.scale.setScalar(b.r*(1-b.age/b.max));dummy.scale.y*=2;dummy.updateMatrix()
      specks.setMatrixAt(alive,dummy.matrix);specks.setColorAt(alive++,b.color)
    }
    count=specks.count=alive
    specks.visible=alive>0
    if(alive)specks.instanceMatrix.needsUpdate=specks.instanceColor.needsUpdate=true
  }
  return {update,burst}
}
