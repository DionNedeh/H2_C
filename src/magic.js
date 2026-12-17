import * as T from 'three'
import {v,up,home,stars,tau,natural,surface,clamp} from './motion.js'
import {mesh,lit,halo,joint,random,shadow,rgb,sweep} from './art.js'

function fish(scene,scale){
  const root=joint(scene)
  root.scale.setScalar(scale)
  const silk=new T.MeshStandardMaterial({color:0xffba70,emissive:0xd2520b,emissiveIntensity:1.3,roughness:.29})
  const cream=lit(0xffe3b0)
  const body=mesh(root,sweep([v(0,0,-.73),v(0,.036,-.23),v(0,0,.26),v(0,0,.54)],[.053,.184,.209,.036],1.19,16,18),silk)
  const tail=joint(root,0,0,-.7)
  for(const s of [-1,1]){
    mesh(root,'bud',0x260d38,s*.143,.036,.373,.061)
    mesh(root,'bud',lit(0xffffea),s*.168,.06,.413,.021)
    mesh(root,'orb',cream,s*.196,-.045,.061,.115,.041,.296).rotation.y=-s*.57
    mesh(tail,sweep([v(),v(0,s*.151,-.215),v(.03,s*.357,-.503)],[.022,.124,.001],.318),cream)
  }
  mesh(root,'orb',cream,0,.203,-.123,.028,.101,.296)
  for(let i=0;i<3;i++)mesh(root,'bud',cream,.07*Math.cos(i*3),.178,i*.167-.245,.118,.079,.097)
  halo(root,0,0,.03,2.4,0xff7d22,.74)
  return (point,dir,t)=>{
    root.position.copy(point);root.lookAt(point.clone().add(dir));root.rotateZ(.18*Math.sin(t*4))
    tail.rotation.y=.7*Math.sin(t*8);body.rotation.y=.09*Math.sin(t*8)
  }
}
function ribbon(scene,curve,first){
  const g=joint(scene)
  for(const [size,color,opacity] of [[.049,0xfff4a7,1],[.134,0xffa72c,.38],[.28,0xff6e17,.13]]){
    const m=new T.MeshBasicMaterial({color:first?color:0x82eaff,opacity,depthWrite:opacity===1,transparent:opacity!==1,blending:opacity===1?T.NormalBlending:T.AdditiveBlending})
    mesh(g,new T.TubeGeometry(curve,84,size,6),m)
  }
  const pts=curve.getSpacedPoints(46)
  for(let i=1;i<pts.length;i+=3){
    const p=pts[i]
    mesh(g,'gem',lit(first?0xffefba:0xcdffff),p.x,p.y+.027,p.z,.09,.177,.09)
  }
  const swim=fish(g,first?1.44:.94)
  return {g,update(t){
    const u=.47+.455*Math.sin(t*.755-1.34),dir=curve.getTangentAt(u)
    if(Math.cos(t*.755-1.34)<0)dir.negate()
    swim(curve.getPointAt(u).addScaledVector(up,.516+.12*Math.sin(t*3)),dir,t)
  }}
}
function star(scene,pt){
  const g=joint(scene,...pt.toArray())
  const core=joint(g,0,1.49,0)
  for(let i=0;i<5;i++){
    const tip=joint(core);tip.rotation.z=i*tau/5
    mesh(tip,'gem',lit(0xffdb88),0,.21,0,.142,.254,.107)
  }
  mesh(core,'orb',lit(0xfff4bc),0,0,0,.201)
  mesh(core,'ring',lit(0xffd981),0,0,0,.61)
  mesh(core,'ring',lit(0xffd981),0,0,0,.754).rotation.y=.87
  halo(g,0,1.5,0,3.94,0xff8a25,.8)
  const beam=mesh(g,'post',new T.MeshBasicMaterial({color:0xffbf63,transparent:true,depthWrite:false,opacity:.16,blending:T.AdditiveBlending}),0,4.3,0,.121,8.6,.121)
  for(let i=0;i<3;i++)mesh(g,'ring',lit(0xffdb8f),0,.06+i*.046,0,1-.12*i).rotation.x=Math.PI/2
  return (t,taken)=>{g.visible=!taken;core.rotation.y=t*1.3;core.position.y=1.5+.23*Math.sin(t*2);beam.scale.x=beam.scale.z=.104+.052*Math.sin(t*2)}
}
function motes(scene){
  const rnd=random(89),n=1350,points=new T.BufferGeometry(),data=new Float32Array(n*3),colors=new Float32Array(n*3)
  for(let i=0;i<n;i++){
    data.set([rnd()*64-28,rnd()*15-1,18-rnd()*91],3*i)
    colors.set(rgb([0xffd06b,0xff90eb,0x67cdff,0xffefff][i%4]).toArray(),3*i)
  }
  points.setAttribute('position',new T.BufferAttribute(data,3))
  points.setAttribute('color',new T.BufferAttribute(colors,3))
  const clock={value:0}
  const m=new T.ShaderMaterial({
    uniforms:{clock},vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`uniform float clock;varying vec3 tint;
    void main(){
      tint=color;vec3 p=position;
      p.x+=sin(position.y*4.+clock*.72);p.y+=.63*cos(clock+position.x);
      vec4 mv=modelViewMatrix*vec4(p,1.);
      gl_PointSize=clamp(98./-mv.z,2.,28.)*(.69+.31*sin(position.z*4.+clock*2.));
      gl_Position=projectionMatrix*mv;
    }`,
    fragmentShader:`varying vec3 tint;void main(){
      vec2 d=abs(gl_PointCoord-.5);float a=max(0.,1.-length(d)*2.);
      gl_FragColor=vec4(tint*1.5,pow(a,3.)+a*(1.-smoothstep(0.,.05,min(d.x,d.y))));
    }`
  })
  scene.add(new T.Points(points,m))
  return t=>clock.value=t
}
export function magic(scene){
  const lines=new Map(),lights=stars.map(s=>star(scene,s)),returnStar=star(scene,home),dust=motes(scene)
  const shade=shadow(scene,0,0,0,1.52,1.01,.68)
  const preview=new T.InstancedMesh(new T.OctahedronGeometry(.09),lit(0xccfdff),42)
  const guide=mesh(scene,'ring',lit(0x9ffaff),0,0,0,.77)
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
  const sparks=[]
  function burst(p,n=30,color=0xffd66f,force=3){
    for(let i=0;i<n;i++)sparks.push({
      p:p.clone(),v:v((Math.random()-.5)*force,Math.random()*force,(Math.random()-.5)*force),
      color:rgb(color),age:0,max:.32+.45*Math.random(),r:.022+Math.random()*.042
    })
    if(sparks.length>160)sparks.splice(0,sparks.length-160)
  }
  function update(t,dt,s){
    dust(t)
    const active=s.ride?.cast?[...s.links,s.ride.line]:s.links
    const arc=s.aim||s.ride?.line
    hoop.visible=!!arc?.hoop&&!s.ride?.bonus
    if(hoop.visible){
      hoop.position.copy(arc.hoop).addScaledVector(up,.89)
      hoop.lookAt(hoop.position.clone().add(arc.curve.getTangent(.5)))
      hoop.rotateZ(t*.54)
      aligned.visible=arc.aligned
    }
    for(const line of active){
      if(!lines.has(line))lines.set(line,ribbon(scene,line.curve,line===natural))
      lines.get(line).update(t)
    }
    for(const [line,obj] of lines)if(!active.includes(line)){
      scene.remove(obj.g)
      obj.g.traverse(m=>{
        if(m.geometry?.type==='TubeGeometry'){m.geometry.dispose();m.material.dispose()}
        if(m.geometry?.type==='BufferGeometry')m.geometry.dispose()
        if(m.isSprite||m.material?.isMeshStandardMaterial)m.material.dispose()
      })
      lines.delete(line)
    }
    lights.forEach((l,i)=>l(t,s.taken[i]||!s.unlocked))
    returnStar(t,s.finished||!s.taken.every(Boolean))
    const floor=surface(s.p)
    shade.visible=!!floor
    if(floor){
      shade.position.set(s.p.x,floor.p.y+.036,s.p.z)
      shade.material.opacity=.74*clamp(1-(s.p.y-floor.p.y)*.29,0,1)
    }
    preview.visible=guide.visible=!!s.aim
    if(s.aim){
      const curve=s.aim.curve
      for(let i=0;i<42;i++){
        dummy.position.copy(curve.getPoint((i+t*10%1)/42))
        dummy.scale.setScalar(i%3===0?1.39:.65)
        dummy.updateMatrix();preview.setMatrixAt(i,dummy.matrix)
      }
      preview.instanceMatrix.needsUpdate=true
      guide.position.copy(curve.getPoint(1))
    }
    if(s.dash||s.ride)burst(s.p.clone().addScaledVector(up,.12),3,s.dash?0xe393ff:0xffcb62,1.6)
    for(let i=sparks.length-1;i>=0;i--){
      const b=sparks[i];b.age+=dt
      if(b.age>=b.max){sparks.splice(i,1);continue}
      b.p.addScaledVector(b.v,dt);b.v.y-=dt*4.5
    }
    sparks.forEach((b,i)=>{
      dummy.position.copy(b.p);dummy.scale.setScalar(b.r*(1-b.age/b.max));dummy.scale.y*=2;dummy.updateMatrix()
      specks.setMatrixAt(i,dummy.matrix);specks.setColorAt(i,b.color)
    })
    specks.count=sparks.length;specks.instanceMatrix.needsUpdate=true
    if(specks.instanceColor)specks.instanceColor.needsUpdate=true
  }
  return {update,burst}
}
