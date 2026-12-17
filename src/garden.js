import * as T from 'three'
import {v,tau,obstacles,islands,petals} from './motion.js'
import {mesh,lit,geo,halo,shadow,taper,tube,texture,random,batcher,joint,sweep,rgb} from './art.js'
import skyURL from '../assets/vesper.png'
const warm=0xffce92,trim=0xcf8866
const choose=(r,items)=>items[Math.floor(r()*items.length)]
import {grove,paving} from './grove.js'
import {harbor} from './harbor.js'
function firmament(scene){
  const map=new T.TextureLoader().load(skyURL)
  map.colorSpace=T.SRGBColorSpace;map.wrapS=T.RepeatWrapping
  const geometry=new T.SphereGeometry(218,96,64)
  const {uv}=geometry.attributes
  for(let i=0;i<uv.count;i++){
    let u=uv.getX(i),h=uv.getY(i)
    uv.setXY(i,1.25-u,T.MathUtils.clamp(.554+(h-.5)*(h>.5?1.34:1.03),.006,.999))
  }
  const sky=mesh(scene,geometry,new T.MeshBasicMaterial({map,side:T.BackSide,fog:false,depthWrite:false}))
  sky.renderOrder=-20
  const rnd=random(639)
  const points=[]
  for(let i=0;i<2300;i++){
    const a=tau*rnd(),y=rnd()*114-12
    points.push(Math.sin(a)*120,y,Math.cos(a)*120)
  }
  const starGeo=new T.BufferGeometry()
  starGeo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  const stars=new T.Points(starGeo,new T.PointsMaterial({size:.19,transparent:true,fog:false,depthWrite:false,blending:T.AdditiveBlending}))
  sky.add(stars)
  scene.userData.sky=map
  return (t,camera)=>{sky.position.copy(camera.position);stars.material.opacity=.53+.21*Math.sin(t*1.8)}
}
function pool(scene,x,y,z,r){
  const mat=new T.ShaderMaterial({
    uniforms:{clock:{value:0},sky:{value:scene.userData.sky}},
    vertexShader:`varying vec2 coord;varying vec3 world;
    void main(){world=(modelMatrix*vec4(position,1.)).xyz;coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 coord;varying vec3 world;uniform float clock;uniform sampler2D sky;
      void main(){
        vec2 p=(coord-.5)*2.;float t=clock;
        float d=length(p);
        float w=sin(p.y*60.+cos(p.x*20.+t)+t)*.36+sin(p.y*125.+cos(p.x*14.-t*2.)*2.-t)*.18;
        float light=pow(max(0.,1.-abs(p.x+.3+w*.32)),6.)*(.64+w);
        vec3 n=normalize(vec3(w*.046,1.,.041*sin(p.y*74.+w+t)));
        vec3 view=normalize(world-cameraPosition);
        vec3 reflection=reflect(view,n);
        vec2 uv=vec2(.5+atan(reflection.x,-reflection.z)/6.283,.554+asin(reflection.y)*.426);
        vec3 col=texture2D(sky,uv).rgb*vec3(.43,.51,.87);
        col+=vec3(.015,.012,.042)+.074*light+vec3(.01,.06,.064)*pow(d,4.);
        col+=vec3(.29,.14,.37)*smoothstep(.956,1.,cos(d*64.-t*2.+w*.7))*.41;
        vec3 rim=normalize(vec3(.38,.19,-.59));
        col+=vec3(2.,.83,.29)*pow(max(0.,dot(reflection,rim)),210.);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  })
  mesh(scene,new T.CircleGeometry(r,80),mat,x,y+.029,z).rotation.x=-Math.PI/2
  return t=>mat.uniforms.clock.value=t
}
export function createGarden(scene){
  const rnd=random(738),pick=items=>choose(rnd,items)
  const {put,flush}=batcher(scene),updates=[firmament(scene)],map=paving(),foliage=grove(scene)
  scene.userData.lanterns=[]
  const glow=(type,col,x,y,z,a,b=a,c=a,rx=0,ry=0,rz=0)=>put(type,col,x,y,z,a,b,c,rx,ry,rz,true)
  const solid=(x,y,z,r,h)=>obstacles.push({x,y,z,r,h})
  const path=(pts,r,col)=>tube(scene,pts.map(p=>v(...p)),r,lit(col),46)
  function lamp(x,y,z,s=1){
    scene.userData.lanterns.push(v(x,y+.61*s,z))
    put('post',0x65425a,x,y+.17*s,z,.212*s,.33*s,.21*s)
    put('post',trim,x,y+.33*s,z,.249*s,.052*s,.249*s)
    glow('bud',0xffe8b9,x,y+.52*s,z,.196*s)
    halo(scene,x,y+.55*s,z,s*1.85,0xff923c,.84)
    shadow(scene,x,y,z,2.7*s,2.7*s,.29,0xff8c49)
  }
  function plants(x,y,z,s=1,n=10){
    foliage.bush(x,y,z,s)
    const base=pick([0x194d60,0x18444f,0x184049,0x223e58,0x393363])
    put('rock',base,x,y-.08*s,z,s*.617,.265*s,.62*s,.1,rnd()*3)
    for(let j=0;j<7;j++){
      const a=rnd()*tau,d=rnd()*.78*s
      put('spike',pick([0x19555c,0x34747b,0x487467,0x386076]),x+Math.sin(a)*d,y+.117*s,z+Math.cos(a)*d,.043*s,(.23+rnd()*.57)*s,.032*s,.24+rnd()*.67,a)
    }
    for(let j=0;j<n;j++){
      const a=rnd()*tau,l=s*(.22+.31*rnd()),h=s*(.23+.23*rnd())
      const dx=Math.cos(a)*l,dz=Math.sin(a)*l
      put('leaf',pick([0x305771,0x266563,0x51876f,0x356474,0x4a4980]),x+dx,y+h*.64,z+dz,.101*s,h*.85,.025*s,.86,-a+1.57,.3*rnd())
    }
    const petal=pick([0xffaaed,0xb376fa,0x938aff,0x65ceec,0xffc991])
    for(let j=0;j<5;j++){
      const a=rnd()*tau,l=rnd()*s*.57,b=x+Math.cos(a)*l,c=z+Math.sin(a)*l,h=y+s*(.21+rnd()*.19)
      glow('bud',warm,b,h+.023*s,c,.041*s)
      for(let k=0;k<5;k++){
        const ph=tau*k/5
        put('leaf',petal,b+.068*s*Math.cos(ph),h,c+.068*s*Math.sin(ph),.037*s,.024*s,.049*s,.36,1.57-ph,0)
      }
    }
  }
  function tree(x,y,z,s,sign=1){
    solid(x,y,z,.53*s,3.3*s)
    shadow(scene,x,y,z,4.6*s,4.2*s)
    const point=(dx,h,dz)=>v(x+sign*s*dx,y+s*h,z+s*dz)
    const trunk=[point(0,-.35,0),point(-.14,1.43,.08),point(.14,2.7,0),point(.88,3.55,-.05),point(2.18,4.09,0)]
    const bark=new T.MeshStandardMaterial({vertexColors:true,roughness:.83})
    bark.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec2 trunkUV;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntrunkUV=uv;')
      shader.fragmentShader='varying vec2 trunkUV;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        float v=trunkUV.y;
        float grain=trunkUV.x*6.283+0.056*sin(v*8.)+.02*sin(v*19.);
        float ridge=.45*sin(26.*grain)+.26*cos(87.*grain+sin(v*6.))+.19*sin(grain*169.);
        diffuseColor.rgb*=1.+ridge*.88;
      `)
    }
    const b=(pts,rs)=>{
      const m=mesh(scene,sweep(pts,rs.map(v=>v*s),1,16,18,(t,a)=>rgb(0x24142d).lerp(rgb(0x995757),.21+.187*Math.cos(a*6+t)+t*.165)),bark)
      m.castShadow=m.receiveShadow=true
    }
    b(trunk,[.55,.35,.24,.164,.04])
    for(let k=0;k<5;k++){
      const a=tau*k/5
      b([point(-.05,.85,0),point(.38*Math.cos(a),.25,.38*Math.sin(a)),point(1.25*Math.cos(a),-.03,1.22*Math.sin(a))],[.26,.222,.015])
    }
    for(let i=0;i<8;i++){
      const angle=i*2.4, dx=1+Math.sin(angle)*2.27,dz=Math.cos(angle)*1.76,h=3.64+rnd()*.98
      const tip=point(dx,h,dz)
      b([trunk[2],point(.64+dx*.21,3.18,dz*.35),point(.55+dx*.65,h-.4,dz*.7),tip],[.192,.149,.094,.016])
      for(let j=0;j<9;j++){
        const a=rnd()*tau,l=rnd()*1.16,xx=tip.x+s*Math.cos(a)*l,zz=tip.z+s*Math.sin(a)*l
        put('rock',pick([0x243452,0x542251,0x263151,0x633467,0x14363c]),xx,tip.y+s*rnd()*.45,zz,.51*s,.34*s,.51*s,rnd(),a,.14)
        const len=8+Math.floor(rnd()*10)
        foliage.bough(xx,tip.y-.079*s,zz,s,len*.114)
        if(rnd()<.28)glow('bud',0xffbfe1,xx,tip.y-s*len*.11,zz,.011*s)
      }
    }
    for(let i=0;i<6;i++)plants(x+Math.cos(i)*s,y,z+Math.sin(i)*s,s*.85)
  }
  function lotus(x,y,z,s){
    put('post',0x2e7a78,x,y+.04,z,.52*s,.05,.52*s)
    for(let i=0;i<16;i++){
      const a=i*tau/16
      put('bud',i%2?0xec94cf:0xffdcee,x+.14*s*Math.sin(a),y+.147*s,z+.14*s*Math.cos(a),.066*s,.24*s,.081*s,i%2?.62:1.03,a)
    }
    glow('bud',warm,x,y+.22*s,z,.102*s)
    halo(scene,x,y+.26*s,z,1.17*s,0xff9ad6,.8)
  }
  // Each accessible platform uses the same coordinates and top surface as the simulation.
  for(const {p:{x,y,z},id,r} of islands){
    const floorMap=map.clone();floorMap.repeat.set(r/3.39,r/3.39)
    floorMap.offset.set(.29,.17)
    const floor=mesh(scene,new T.CircleGeometry(r,96),new T.MeshStandardMaterial({map:floorMap,bumpMap:floorMap,bumpScale:.082,roughnessMap:floorMap,color:0xa6a3c9,roughness:.75,metalness:.14}),x,y,z)
    floor.rotation.x=-Math.PI/2;floor.receiveShadow=true
    taper(scene,0x57466a,x,y-.6,z,r,r*.966,1.17,92)
    taper(scene,0x302844,x,y-r*.32-1,z,r*.91,r*.18,r*.64,16)
    for(const [h,width,color] of [[-.17,.082,lit(warm)],[-.29,.13,trim],[-1,.15,0x85658c]]){
      const rad=r+(h+.165)*.024*r
      taper(scene,color,x,y+h,z,rad,rad,width,96)
    }
    for(let j=0;j<46;j++){
      const a=j*tau/46,h=r*(.24+rnd()*.42)
      put('rock',pick([0x332b50,0x42385e,0x63517a]),x+.67*r*Math.cos(a),y-1.61-h*.5,z+.67*r*Math.sin(a),r*.213,h*.7,r*.23,0,-a,.38)
    }
    for(let j=0;j<Math.floor(4*r);j++){
      const a=j*2.39996
      const d=r*(.88+rnd()*.1),xx=x+Math.sin(a)*d,zz=z+Math.cos(a)*d
      if(Math.cos(a*5+id)<-.4||Math.abs(Math.sin(a))<.18)continue
      plants(xx,y,zz,.65+rnd()*.62,7)
      foliage.vine(x+Math.sin(a)*r,y,z+Math.cos(a)*r,a,.66+rnd()*.83)
    }
    for(let j=0;j<2;j++){
      const rr=r*(.749+j*.018)
      const ring=new T.TorusGeometry(rr,j?.029:.013,5,100)
      mesh(scene,ring,j?trim:lit(warm),x,y+.008,z).rotation.x=Math.PI/2
    }
  }
  for(const {p:{x,y,z},r} of petals){
    taper(scene,0x217678,x,y-.149,z,r,r*.77,.299)
    mesh(scene,'ring',lit(0x73e0d9),x,y+.012,z,r).rotation.x=1.57
    for(let i=0;i<12;i++)put('bud',i%2?0x4da19c:0x386799,x+r*.47*Math.cos(i*.524),y-.02,z+r*.47*Math.sin(i*.524),.246,.052,r*.5,0,1.57-i*.524)
    halo(scene,x,y-.35,z,4,0x26cdff,.26)
  }
  tree(-4.33,0,9.05,1.39);tree(6.58,0,6.8,1.12,-1);tree(-8.7,0,.6,.98)
  tree(-1,2,-34,.85);tree(-23,3,-53,1.12);tree(8.8,6,-63,.75)
  tree(32,1,-14,1.05,-1);tree(24,1,-7,.84)
  function pond(x,y,z,r){
    updates.push(pool(scene,x,y,z,r))
    for(let i=0;i<43;i++){
      const a=tau*i/43,xx=x+Math.cos(a)*r,zz=z+Math.sin(a)*r
      put('rock',pick([0x393557,0x3a485a,0x4b5160]),xx,y+.056,zz,.23+rnd()*.18,rnd()*.26+.07,.41,.2,-a)
      if(i%4===0)plants(xx,y,zz,.59)
    }
    for(let i=0;i<9;i++){
      const a=i*2.4,d=r*.237*Math.sqrt(i)
      lotus(x+Math.cos(a)*d,y+.02,z+Math.sin(a)*d,.52+rnd()*.48)
    }
  }
  pond(-3.72,0,2.27,3.47);pond(26,1,-11,3.31)
  for(const s of [-1,1]){
    const points=[]
    for(let i=0;i<=42;i++){
      const f=i/42,z=14-19*f,x=s*(1.73+Math.cos(f*9)*.26)+1.89*Math.exp(-((z-2)**2)/14)
      points.push([x,.018,z])
      if(i%10===1)lamp(x+s*.3,0,z,.87)
      if((s===1||z>6||z< -1)&&i>2)plants(x+s*(.84+rnd()*1.38),0,z,.65+rnd()*.6)
    }
    path(points,.024,0xffc77e)
  }
  for(let i=0;i<175;i++){
    const x=rnd()*8-4,z=rnd()*14-3
    put('leaf',pick([0xff9ece,0x94589b,0xe78ad1]),x,.022,z,.022,.014,.058,0,rnd()*tau)
  }
  architecture({scene,put,glow,solid,lamp,plants,rnd,pick,updates,foliage})
  updates.push(highTide(scene),foliage.build())
  flush()
  return (t,camera)=>updates.forEach(update=>update(t,camera))
}
function architecture({scene,put,glow,solid,lamp,plants,rnd,pick,updates,foliage}){
  const stone=0xc19fa7,blue=0x345683
  const port=harbor({scene,put,glow,foliage,updates})
  port.details()
  function tower(x,y,z,r,h,near=false){
    if(near)solid(x,y,z,r,h+r*1.8)
    put('post',pick([0xae879b,0x696083,0x967f99]),x,y+h/2,z,r,h,r)
    if(near){
      port.balcony(x,y,z,r,h)
      for(let i=0;i<9;i++){
        const a=(i+.5)*tau/9,xx=x+Math.sin(a)*r,zz=z+Math.cos(a)*r
        put('pole',trim,xx,y+h*.51,zz,.06,h,.06)
        const len=4+Math.floor(rnd()*12)
        for(let k=0;k<len;k++){
          put('leaf',k%2?0x256668:0x407056,xx+Math.sin(a)*.113,y+h-.146*k,zz+Math.cos(a)*.113,.19-k*.007,.189,.055,.35,a,.75*Math.sin(k*3))
        }
      }
      for(let i=0;i<4;i++){
        const a=i*tau/4
        lamp(x+Math.sin(a)*(r+.24),y,z+Math.cos(a)*(r+.24))
      }
    }
    for(const k of [.04,.7,.91,1]){
      put('post',stone,x,y+h*k,z,r*1.1,.25,r*1.1)
      glow('post',0xffb678,x,y+h*k+.13,z,r*1.08,.056,r*1.08)
    }
    for(let j=0;j<9;j++){
      const a=j*tau/9,dx=Math.sin(a)*r,dz=Math.cos(a)*r
      for(let w=.15;w<.98;w+=.21){
        if(rnd()<.22)continue
        const pane=pick([0xffcc7c,0xffe9a1,0xf7a480])
        glow('cube',pane,x+dx,y+h*w,z+dz,r*.186,h*.103,.085,0,a)
        glow('bud',pane,x+dx,y+h*(w+.052),z+dz,r*.095,r*.108,.048,0,a)
      }
    }
    put('orb',blue,x,y+h,z,r*1.05,r*1.14,r*1.05)
    for(let j=0;j<6;j++)put('ring',trim,x,y+h,z,r*1.058,1.145*r,1.05*r,0,j*tau/12)
    put('spike',trim,x,y+h+r*1.57,z,.192*r,r*1.27,.192*r)
    glow('bud',warm,x,y+h+r*2.23,z,.137*r)
    if(near)halo(scene,x,y+h+r*2.23,z,3,0xffab54)
  }
  function gazebo(x,y,z,r){
    for(let j=0;j<10;j++){
      const a=j*tau/10,xx=x+Math.cos(a)*r,zz=z+Math.sin(a)*r
      solid(xx,y,zz,.16,4)
      foliage.vine(xx,y+4.13,zz,1.57-a,.87)
      put('post',stone,xx,y+2,zz,.152,4,.152)
      for(const h of [.23,3.75])put('post',trim,xx,y+h,zz,.22,.24,.22)
      glow('bud',warm,xx,y+3.3,zz,.21)
      halo(scene,xx,y+3.3,zz,1.6,0xff8744)
    }
    for(const h of [0,3.94,4.31]){
      mesh(scene,'hoop',trim,x,y+h,z,r*1.06).rotation.x=1.57
      mesh(scene,'ring',lit(warm),x,y+h+.066,z,r).rotation.x=1.57
    }
    mesh(scene,new T.RingGeometry(r*.71,r*1.18,80),new T.MeshStandardMaterial({color:0xe6bfb3,side:T.DoubleSide}),x,y+4.23,z).rotation.x=Math.PI/2
    for(const k of [.71,.73,1.16])mesh(scene,'ring',lit(0xffb366),x,y+4.18,z,r*k).rotation.x=Math.PI/2
    for(let i=0;i<5;i++)mesh(scene,new T.TorusGeometry(r,.031,8,42,Math.PI),trim,x,y+4.25,z,1,.45,1).rotation.y=i*Math.PI/5
    const globe=joint(scene,x,y+1.92,z)
    for(let j=0;j<3;j++)mesh(globe,'ring',j===0?lit(0xffc677):0xffc377,0,0,0,.84+j*.19).rotation.set(.5+j*1.43,.1+j*.38,j)
    mesh(globe,'orb',lit(0xc7acff),0,0,0,.34)
    halo(globe,0,0,.05,4.7,0x954bff,1)
    updates.push(t=>{globe.rotation.set(.51*t,.327*t,0);globe.position.y=y+2+Math.sin(t*1.25)*.18})
  }
  gazebo(7.6,0,-1.2,2.73)
  tower(9,2,-35,1.4,6,true);tower(-20,3,-48,1.78,5.51,true);tower(-12,3,-56,1.61,7,true)
  tower(15,6,-68,1.76,8.3,true);gazebo(17,6,-65,2.31)
  for(const [x,y,z] of [[-16,3,-48],[-23,3,-57],[-15,3,-60],[20,6,-59]]){
    for(let i=-4;i<=4;i++){
      put('cube',i%2?0xa22f62:0xffce98,x+i*.316,y+2.35,z,.327,.16,2.28,.13)
      put('bud',i%2?0x902452:0xffb477,x+i*.316,y+2.16,z+1.11,.158,.242,.104)
    }
    for(let i of [-1,1])put('pole',trim,x+i*1.25,y+1.18,z,.061,2.37,.061)
    put('cube',0x9b5b59,x,y+.38,z,2.45,.86,1.33)
    solid(x,y,z,1,1)
    for(let i=-1;i<=1;i++)plants(x+i*.67,y+.73,z,.64)
    lamp(x+1.88,y,z)
  }
  // A distant port following the inner arc of Vesper, with aqueducts across the void.
  for(let j=0;j<12;j++){
    const a=j*tau/12,x=92*Math.sin(a),z=-25+90*Math.cos(a),b=-11+rnd()*13
    for(let i=0;i<16;i++){
      const theta=i*tau/16
      put('rock',pick([0x4a4172,0x574968,0x453554]),x+8.7*Math.cos(theta),b-9,z+8.7*Math.sin(theta),5.48,6.2+rnd()*2.69,5.38,0,-theta,-.32)
    }
    put('rock',0x463254,x,b-11,z,9,12,9)
    put('post',stone,x,b,z,14.5,.82,14.5)
    glow('post',warm,x,b+.39,z,14.56,.125,14.56)
    port.district(x,b,z,12.29)
    if(j%3===1)port.lighthouse(x,b,z)
    for(let i=j%3===1?2:0;i<6;i++)tower(x+Math.cos(i*2.4)*i*1.65,b,z+Math.sin(i*2.4)*i*1.65,1.36+rnd()*1.37,3+rnd()*9+(i===0?6:0))
    for(let k=0;k<5;k++){
      const m=a+(k+.5)*tau/60,xx=92*Math.sin(m),zz=-25+90*Math.cos(m)
      put('cube',0x7c6c8e,xx,-3.6,zz,10.46,1.17,3,0,m)
      glow('cube',warm,xx,-3.23,zz,10.47,.084,3.2,0,m)
      put('post',0x887795,xx,-14,zz,1.26,21,1.26)
      put('hoop',0x8d789c,92*Math.sin(m+.052),-12,-25+90*Math.cos(m+.052),4.8,8.27,9,0,m+.052)
    }
  }
  // Receding cloud banks hide the bases of the hanging districts.
  const mist=texture(256,(ctx,n)=>{
    const grad=ctx.createRadialGradient(128,128,0,128,128,128)
    grad.addColorStop(0,'#ffe0fd')
    grad.addColorStop(.52,'#ffdfeda2');grad.addColorStop(1,'#ffe0f300')
    ctx.fillStyle=grad;ctx.fillRect(0,0,n,n)
  })
  const sprites=[0x7252a2,0xbc75bc,0x6756a8,0xe59abb].map(color=>new T.SpriteMaterial({map:mist,color,opacity:.68,fog:false,transparent:true,depthWrite:false}))
  for(let i=0;i<127;i++){
    const a=tau*i/127,d=40+rnd()*64
    const c=new T.Sprite(pick(sprites));c.position.set(d*Math.sin(a),-12-rnd()*13,d*Math.cos(a)-25)
    c.scale.set(33+rnd()*30,17+rnd()*21,1)
    scene.add(c)
  }
  port.lighthouse(-35,-6,-32)
  taper(scene,0x524359,-35,-13,-32,3.32,1.04,14,12)
  for(let j=0;j<8;j++){
    const a=tau*j/8
    foliage.vine(-35+Math.sin(a)*3.34,-6,-32+Math.cos(a)*3.34,a,1.98)
  }
}


// Above Lotus Lagoon the tide runs away from the ground.
function highTide(scene){
  const clock={value:0}
  const sheet=new T.ShaderMaterial({
    uniforms:{time:clock},side:T.DoubleSide,transparent:true,depthWrite:false,
    vertexShader:`uniform float time;varying vec2 coord;
      void main(){
        vec3 p=position;
        coord=p.xz;
        p.y+=.46*sin(p.x*.45+time)+.32*sin(p.z*.61+time*.76+p.x*.38);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`varying vec2 coord;uniform float time;
      void main(){
        float d=length(coord);
        float f=sin(coord.x*.73+cos(coord.y*.43-time*.38)*3.+.28*time);
        float g=cos(coord.y*.75+cos(coord.x*.216+time*.59)*5.);
        float r=sin(d*2.-time*2.+.7*f+.55*g);
        float crest=pow(.5+.5*r,7.);
        vec3 color=mix(vec3(.018,.057,.215),vec3(.026,.54,.7),.5+.26*f+.24*g);
        color+=vec3(.06,.42,.58)*crest;
        color+=vec3(.27,.79,.83)*pow(max(0.,1.-d/8.),3.);
        gl_FragColor=vec4(color,.83*(1.-smoothstep(22.,34.,d+f+g)));
        #include <colorspace_fragment>
      }`
  })
  const geometry=new T.PlaneGeometry(72,72,88,88)
  geometry.rotateX(Math.PI/2)
  mesh(scene,geometry,sheet,37,24,-14)
  const spray=new T.ShaderMaterial({
    uniforms:{time:clock},transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 coord;uniform float time;
      void main(){
        coord=uv;
        vec3 p=position;
        float h=uv.y;
        float width=.54+2.*pow(h,6.)+.31*sin(uv.x*18.85+time+h*7.);
        p.xz*=width;
        p.x-=11.*pow(1.-h,2.);
        p.z+=3.*pow(1.-h,2.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`varying vec2 coord;uniform float time;
      void main(){
        float s=sin(75.4*coord.x+1.56*cos(coord.y*10.-time))+cos(coord.x*169.65+sin(coord.y*15.-time*2.));
        float v=cos(148.*coord.y-14.*time+sin(coord.x*18.85)*5.);
        gl_FragColor=vec4(.18,.71,1.,(.195+.106*s+.068*v)*(1.-smoothstep(.94,1.,coord.y)));
        #include <colorspace_fragment>
      }`
  })
  mesh(scene,new T.CylinderGeometry(1,1,23,40,60,true),spray,37,12.5,-14)
  halo(scene,37,23,-14,16,0x6deafa,.74)
  return t=>clock.value=t
}
