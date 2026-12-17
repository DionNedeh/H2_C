import * as T from 'three'
import {v,tau,obstacles,islands,petals} from './motion.js'
import {mesh,lit,geo,halo,shadow,taper,tube,texture,random,batcher,joint,sweep,rgb} from './art.js'
import skyURL from '../assets/vesper.png'
const warm=0xffce92,trim=0xcf8866
const choose=(r,items)=>items[Math.floor(r()*items.length)]
function pavestone(){
  const rnd=random(8090)
  const map=texture(1024,(c,n)=>{
    c.fillStyle='#332f54';c.fillRect(0,0,n,n)
    for(let y=0;y<n;y+=128)for(let x=(y%256?0:-128);x<n;x+=256){
      const grad=c.createLinearGradient(x,y,x+256,y+128)
      const l=39+rnd()*9
      grad.addColorStop(0,'hsl(251 19% '+l+'%)')
      grad.addColorStop(1,'hsl(268 23% '+(l-9)+'%)')
      c.fillStyle=grad;c.beginPath();c.roundRect(x+1,y+1,253,125,4+rnd()*6);c.fill()
      c.strokeStyle='#aba1c975';c.lineWidth=1.2;c.stroke()
      for(let i=0;i<20;i++){
        c.fillStyle=rnd()>.5?'#19144a0c':'#ffd8f910'
        c.beginPath();c.ellipse(x+rnd()*256,y+rnd()*128,rnd()*24+1,rnd()*6+1,rnd()-.5,0,tau);c.fill()
      }
    }
    const data=c.getImageData(0,0,n,n)
    for(let i=0;i<data.data.length;i+=4){
      const grain=(rnd()-.5)*19
      for(let j=0;j<3;j++)data.data[i+j]+=grain
    }
    c.putImageData(data,0,0)
  })
  map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=8
  return map
}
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
  return (t,camera)=>{sky.position.copy(camera.position);stars.material.opacity=.53+.21*Math.sin(t*1.8)}
}
function pool(scene,x,y,z,r){
  const mat=new T.ShaderMaterial({
    uniforms:{clock:{value:0}},
    vertexShader:`varying vec2 coord;
    void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 coord;uniform float clock;
      void main(){
        vec2 p=(coord-.5)*2.;float t=clock;
        float d=length(p);
        float w=sin(p.y*60.+cos(p.x*20.+t)+t)*.36+sin(p.y*125.+cos(p.x*14.-t*2.)*2.-t)*.18;
        float light=pow(max(0.,1.-abs(p.x+.3+w*.32)),6.)*(.64+w);
        vec3 col=mix(vec3(.035,.041,.16),vec3(.12,.04,.28),.5+.5*sin(p.x*6.+w));
        col+=vec3(.72,.34,.8)*light+vec3(.04,.16,.19)*pow(d,4.);
        col+=vec3(.23,.11,.28)*smoothstep(.97,1.,cos(d*65.-t*2.+w*.7))*.42;
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  })
  mesh(scene,new T.CircleGeometry(r,80),mat,x,y+.029,z).rotation.x=-Math.PI/2
  return t=>mat.uniforms.clock.value=t
}
export function createGarden(scene){
  const rnd=random(738),pick=items=>choose(rnd,items)
  const {put,flush}=batcher(scene),updates=[firmament(scene)],map=pavestone()
  const glow=(type,col,x,y,z,a,b=a,c=a,rx=0,ry=0,rz=0)=>put(type,col,x,y,z,a,b,c,rx,ry,rz,true)
  const solid=(x,y,z,r,h)=>obstacles.push({x,y,z,r,h})
  const path=(pts,r,col)=>tube(scene,pts.map(p=>v(...p)),r,lit(col),46)
  function lamp(x,y,z,s=1){
    put('post',0x65425a,x,y+.17*s,z,.212*s,.33*s,.21*s)
    put('post',trim,x,y+.33*s,z,.249*s,.052*s,.249*s)
    glow('bud',0xffe8b9,x,y+.52*s,z,.196*s)
    halo(scene,x,y+.55*s,z,s*1.85,0xff923c,.84)
    shadow(scene,x,y,z,2.7*s,2.7*s,.29,0xff8c49)
  }
  function plants(x,y,z,s=1,n=10){
    const base=pick([0x194d60,0x18444f,0x184049,0x223e58,0x393363])
    put('rock',base,x,y-.08*s,z,s*.617,.265*s,.62*s,.1,rnd()*3)
    for(let j=0;j<17;j++){
      const a=rnd()*tau,d=rnd()*.78*s
      put('spike',pick([0x19555c,0x34747b,0x487467,0x386076]),x+Math.sin(a)*d,y+.117*s,z+Math.cos(a)*d,.043*s,(.23+rnd()*.57)*s,.032*s,.24+rnd()*.67,a)
    }
    for(let j=0;j<n;j++){
      const a=rnd()*tau,l=s*(.22+.31*rnd()),h=s*(.23+.23*rnd())
      const dx=Math.cos(a)*l,dz=Math.sin(a)*l
      put('leaf',pick([0x305771,0x266563,0x51876f,0x356474,0x4a4980]),x+dx,y+h*.64,z+dz,.136*s,h*1.3,.041*s,.86,-a+1.57,.3*rnd())
    }
    const petal=pick([0xffaaed,0xb376fa,0x938aff,0x65ceec,0xffc991])
    for(let j=0;j<5;j++){
      const a=rnd()*tau,l=rnd()*s*.57,b=x+Math.cos(a)*l,c=z+Math.sin(a)*l,h=y+s*(.36+rnd()*.22)
      glow('bud',warm,b,h+.023*s,c,.041*s)
      for(let k=0;k<5;k++){
        const ph=tau*k/5
        put('leaf',petal,b+.068*s*Math.cos(ph),h,c+.068*s*Math.sin(ph),.048*s,.031*s,.088*s,.36,1.57-ph,0)
      }
    }
  }
  function tree(x,y,z,s,sign=1){
    solid(x,y,z,.53*s,3.3*s)
    shadow(scene,x,y,z,4.6*s,4.2*s)
    const point=(dx,h,dz)=>v(x+sign*s*dx,y+s*h,z+s*dz)
    const trunk=[point(0,-.35,0),point(-.14,1.43,.08),point(.14,2.7,0),point(.88,3.55,-.05),point(2.18,4.09,0)]
    const bark=new T.MeshLambertMaterial({vertexColors:true})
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
        for(let k=0;k<10;k++){
          const q=k*2.399,dist=(.18+rnd()*.61)*s
          put('leaf',pick([0x164357,0x516641,0x333150,0x36514b,0x9d544c]),xx+Math.cos(q)*dist,tip.y+s*(rnd()*.87-.22),zz+Math.sin(q)*dist,.11*s,.048*s,.265*s,rnd()-.5,-q+1.57,.67)
        }
        const len=6+Math.floor(rnd()*10)
        const shade=pick([0xd77cdd,0xb274df,0x8f67d3,0xf29bc9,0xb456bb])
        for(let m=0;m<len;m++){
          const size=s*(1-m/len*.75)
          put('leaf',rgb(shade).multiplyScalar(.49+.9*m/len),xx+s*.07*Math.sin(m*2),tip.y-s*(.01+m*.115),zz+s*.07*Math.cos(m*2),size*.112,size*.145,size*.125,.34,m,.5)
          if(m%2===0)put('leaf',shade,xx+s*.12*Math.cos(m),tip.y-s*m*.114,zz+s*.14*Math.sin(m),size*.093,size*.158,size*.095,.36,-m,.87)
        }
        if(rnd()<.2)glow('bud',0xffbfe1,xx,tip.y-s*len*.122,zz,.027*s)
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
    const floorMap=map.clone();floorMap.repeat.set(r/5,r/5)
    const floor=mesh(scene,new T.CircleGeometry(r,96),new T.MeshStandardMaterial({map:floorMap,roughness:.42,metalness:.16}),x,y,z)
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
      for(let i=0;i<7;i++)put('leaf',i%2?0x356071:0x306557,x+Math.sin(a)*(r+.01),y-.21-i*.186, z+Math.cos(a)*(r+.01),.135,.24,.146,.26,a,i)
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
  tree(-4.33,0,9.05,1.39);tree(5.9,0,5.8,1.26,-1);tree(-8.7,0,.6,.98)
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
  architecture({scene,put,glow,solid,lamp,plants,rnd,pick,updates})
  updates.push(highTide(scene))
  flush()
  return (t,camera)=>updates.forEach(update=>update(t,camera))
}
function architecture({scene,put,glow,solid,lamp,plants,rnd,pick,updates}){
  const stone=0xc19fa7,blue=0x345683
  function tower(x,y,z,r,h,near=false){
    if(near)solid(x,y,z,r,h+r*1.8)
    put('post',pick([0xae879b,0x696083,0x967f99]),x,y+h/2,z,r,h,r)
    if(near){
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
        glow('cube',pick([0xffcc7c,0xffe9a1,0xf7a4a7]),x+dx,y+h*w,z+dz,r*.186,h*.103,.085,0,a)
        glow('bud',warm,x+dx,y+h*(w+.052),z+dz,r*.095,r*.128,.048,0,a)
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
      put('post',stone,xx,y+2,zz,.152,4,.152)
      for(const h of [.23,3.75])put('post',trim,xx,y+h,zz,.22,.24,.22)
      glow('bud',warm,xx,y+3.3,zz,.21)
      halo(scene,xx,y+3.3,zz,1.6,0xff8744)
    }
    for(const h of [0,3.94,4.31]){
      mesh(scene,'hoop',trim,x,y+h,z,r*1.06).rotation.x=1.57
      mesh(scene,'ring',lit(warm),x,y+h+.066,z,r).rotation.x=1.57
    }
    for(let i=0;i<5;i++)mesh(scene,new T.TorusGeometry(r,.049,8,42,Math.PI),trim,x,y+4.25,z,1,.75,1).rotation.y=i*Math.PI/5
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
      put('rock',pick([0x4a4172,0x574968,0x453554]),x+8.7*Math.cos(theta),b-6.5,z+8.7*Math.sin(theta),5.48,7.2+rnd()*5,5.38,0,-theta,-.32)
    }
    put('rock',0x463254,x,b-11,z,9,12,9)
    put('post',stone,x,b,z,14.5,.82,14.5)
    glow('post',warm,x,b+.39,z,14.56,.125,14.56)
    for(let i=0;i<7;i++)tower(x+Math.cos(i*2.4)*i*1.65,b,z+Math.sin(i*2.4)*i*1.65,1.61+rnd()*1.75,3+rnd()*13+(i===0?8:0))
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
  const arch=new T.TorusGeometry(160,.35,8,180)
  for(const z of [-1,1]){
    const ring=mesh(scene,arch,lit(0xffdfa8),0,-44,-30,1,.61,1)
    ring.rotation.set(.09,z*.69,z*.31)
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
