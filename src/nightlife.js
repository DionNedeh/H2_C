import * as T from 'three'
import {queueRig} from './rig-batches.js'
import {showBranch,pointScale} from './rendering.js'
import {mesh,joint,lit,halo,sweep,tube,shadow,random,rgb} from './art.js'
import {latitudes,batchRig,comb} from './groom.js'
import {here,elevation} from './land.js'
import {wildlife,chapter} from './almanac.js'
import {brass,pearl,spot} from './isles.js'
import {v,tau,angleDiff} from './motion.js'
import {localLights} from './lamplight.js'

// Fireflies live in small pockets. Blinks propagate in waves out from the
// centre, and the insects rise out of Nyx's way as he brushes past.
export function fireflies(parent,sites,seed=423){
  const rnd=random(seed),points=[],colors=[],drift=[]
  for(const [p,col,r=2.26,n=16] of sites){
    for(let j=0;j<n;j++){
      const a=rnd()*tau,d=Math.sqrt(rnd())*r
      points.push(p.x+d*Math.sin(a),p.y+.33+rnd()*1.41,p.z+d*Math.cos(a))
      colors.push(...rgb(col).lerp(rgb(0xfff2af),rnd()*.42).toArray())
      drift.push(rnd()*tau,.65+.52*rnd(),d)
    }
  }
  const g=new T.BufferGeometry()
  for(const [name,data] of [['position',points],['color',colors],['seed',drift]])g.setAttribute(name,new T.Float32BufferAttribute(data,3))
  const clock={value:0},fox={value:v()}
  const swarm=new T.Points(g,new T.ShaderMaterial({
    uniforms:{clock,fox,pointScale},depthWrite:false,transparent:true,blending:T.AdditiveBlending,vertexColors:true,
    vertexShader:`attribute vec3 seed; uniform float clock,pointScale; uniform vec3 fox; varying vec3 glow;
      void main(){
        float t=seed.x+seed.y*clock;
        vec3 p=position+vec3(.37*cos(t)+.21*cos(.43*t),.28*sin(1.47*t)+.055*cos(5.*t),.44*sin(.72*t));
        float close=1.-smoothstep(.32,2.1,length(p-fox));
        p.y+=.87*close;
        p.xz+=.46*close*vec2(sin(seed.x),cos(seed.x));
        float beat=sin(clock*2.75-.73*seed.z+.88*sin(t)+seed.x*.45);
        float pulse=pow(.5+.5*beat,3.);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=pointScale*clamp((119.+pulse*143.)/max(.6,-mv.z),1.,58.);
        glow=color*(.055+1.34*pulse)*(1.-smoothstep(15.,34.,-mv.z));
      }`,
    fragmentShader:`varying vec3 glow;
      void main(){
        vec2 q=(gl_PointCoord-.5)*2.;
        float r=length(q);
        gl_FragColor=vec4(glow*(.46*exp(-4.8*r)+1.44*exp(-20.*r*r*8.)),1.-smoothstep(.66,1.,r));
        #include <colorspace_fragment>
      }`
  }))
  parent.add(swarm)
  return (time,p)=>{clock.value=time;fox.value.copy(p)}
}

const palettes={
  hare:[0xead4de,0xfff2d8,0xf69cba,0xffcb78],
  mouse:[0x985037,0xffdcad,0xbd434b,0xffb843],
  moth:[0x61315b,0xffbc86,0xf87537,0xffcf5b],
  bell:[0x716bd4,0xcdfff4,0xe590ff,0x8afffb],
  ray:[0x3659ae,0xffecfc,0x8858d4,0x62fee7]
}
const nylon=new T.MeshStandardMaterial({vertexColors:true,roughness:.62,side:T.DoubleSide})
const guard=new T.MeshStandardMaterial({vertexColors:true,roughness:.82,side:T.DoubleSide})
guard.onBeforeCompile=localLights
nylon.onBeforeCompile=shader=>{
  localLights(shader)
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    float velvet=1.-abs(dot(normalize(vViewPosition),normal));
    outgoingLight+=vec3(.22,.13,.39)*velvet*velvet*velvet;
    #include <opaque_fragment>`)
}
function down(g,x,y,z,w,h,d,base,high){
  const geom=latitudes(19,29,(f,a)=>{
    const b=Math.PI*(f-.5),u=Math.cos(b)
    const tint=rgb(base).lerp(rgb(high),T.MathUtils.smoothstep(Math.sin(b)+Math.cos(a)*.55,-.61,.93))
    return [v(w*u*Math.sin(a),h*Math.sin(b),d*u*Math.cos(a)),tint]
  })
  const face=mesh(g,geom,nylon,x,y,z)
  comb(face,2691,785,(dir,p)=>{dir.set(.52*p.x,-.71,-.17);return .024},guard)
}
function wings(body,kind,s,base,trim,accent){
  const wing=joint(body,s*.168,.02,-.051)
  const moth=kind==='moth'
  const smooth=T.MathUtils.smoothstep
  const membrane=latitudes(moth?38:24,moth?36:24,(f,a)=>{
    const t=Math.sin(Math.PI*f),w=Math.cos(a),k=Math.sin(a)
    const ridge=.54+.46*Math.cos(f*26+2.83*w)
    const shade=rgb(base).lerp(rgb(trim),.36+.4*ridge+.18*f).lerp(rgb(accent),Math.pow(Math.abs(w),12))
    const u=f*(moth?.66:.83)
    const p=moth?v(u*s,.33*f+.293*t*w,.059*k*t-.164*f-.052*f*w):
      v(u*s,.03*k*(1-f)+.151*f*f,.475*(1-f)**.69*w-.48*f*f)
    // Pigment follows both faces of each sweep, including at the curled
    // tips, so none of the eye markings detach as the wings beat.
    if(moth){
      const spot=Math.hypot((u-.437)/.113,(p.y-.264)/.11)
      shade.lerp(rgb(0x4a214d),1-smooth(spot,1,1.25))
        .lerp(rgb(accent),1-smooth(spot,.84,1))
        .lerp(rgb(0x371840),1-smooth(spot,.61,.79))
        .lerp(rgb(0xfff2b2),1-smooth(spot,.23,.43))
      shade.lerp(rgb(0xffedc7),.56*smooth(f,.88,.98))
    }else{
      const stripe=Math.cos(f*23+2.6*w)
      shade.lerp(rgb(0x372569),.54*smooth(stripe,.18,.94))
        .lerp(rgb(accent),.73*smooth(Math.abs(w),.76,.97))
    }
    return [p,shade]
  })
  mesh(wing,membrane,nylon)
  if(moth){
    mesh(wing,'orb',trim,s*.29,-.093,-.031,.288,.196,.044).rotation.z=-.51*s
    const u=.388*s
    mesh(wing,'bud',base,u,-.154,.005,.104,.102,.024)
    mesh(wing,'hoop',lit(accent),u,-.154,.008,.094,.092,.183)
    mesh(wing,'bud',lit(accent),u,-.154,.025,.055,.055,.013)
  }else{
    for(let i=0;i<7;i++){
      const u=i/8
      const h=.03*(1-u)*Math.sqrt(1-(.29/.475)**2)+.151*u*u
      mesh(wing,'bud',lit(accent),s*.83*u,h,.29*(1-u)**.69-.48*u*u,.026,.013,.037)
    }
  }
  return wing
}
// One continuous fur rim and recessed pink lining. The centre line starts
// vertical, opens out, then curls back a little without approaching the face.
function pollenEar(ear,side,base,trim,cream){
  const smooth=T.MathUtils.smoothstep
  const shell=latitudes(26,24,(f,a)=>{
    const t=.5-.5*Math.cos(Math.PI*f),r=Math.sin(Math.PI*f)
    const u=Math.sin(a),front=Math.cos(a)
    const curl=.128*smooth(t,.034,.78)-.039*smooth(t,.77,1)
    const fold=(1-smooth(Math.abs(u),.47,.763))*smooth(front,.1,.67)
      *smooth(t,.085,.24)*(1-smooth(t,.837,.965))
    const color=rgb(base).lerp(rgb(cream),.2+.53*t)
      .lerp(rgb(trim).lerp(rgb(0xb64b79),.65*(1-t)),fold)
    const x=side*curl+.121*r*(.83+.3*t)*u
    return [v(x,.702*t-.029,r*(.078*front-.043*fold)+.046*t*t-.021*r),color]
  })
  comb(mesh(ear,shell,nylon),430,side+654,(d,p)=>{
    d.set(side*.24,1,-.17)
    return p.z>.012?.007:.019
  },guard)
}

// Each species has its own joints, eye close, ear or bell shape and gait.
// The same articulated little rays lead the nursery walk in Pearlveil.
export function familiar(scene,kind,size=1){
  const root=joint(scene),body=joint(root)
  root.name='Field guide · '+kind
  const [base,cream,trim,accent]=palettes[kind]
  const mammal=kind==='hare'||kind==='mouse',ray=kind==='ray',bell=kind==='bell'
  const eyes=[],ears=[],sails=[],tails=[]
  root.scale.setScalar(size)
  if(mammal){
    down(body,0,0,-.062,.276,.281,.32,base,cream)
    down(body,0,.197,.095,.313,.284,.257,base,cream)
    mesh(body,'orb',cream,0,-.1,.17,.168,.161,.104)
    for(const sign of [-1,1]){
      mesh(body,'orb',cream,sign*.132,-.232,.103,.113,.091,.145)
      mesh(body,'orb',base,sign*.22,-.052,.125,.076,.126,.061).rotation.z=sign*-.56
      mesh(body,'orb',cream,sign*.047,.093,.327,.079,.062,.062)
      const ear=kind==='hare'?joint(body,sign*.149,.37,.051):joint(body,sign*.204,.35,-.046)
      ear.name='ear'+sign
      if(kind==='hare')pollenEar(ear,sign,base,trim,cream)
      else{
        mesh(ear,'orb',base,0,.154,0,.166,.182,.079)
        mesh(ear,'orb',trim,0,.154,.043,.1145,.122,.046)
      }
      ears.push(ear)
    }
    mesh(body,'bud',0x47223c,0,.136,.385,.036,.027,.031)
    if(kind==='hare'){
      down(body,0,-.056,-.352,.132,.126,.134,cream,cream)
      for(let j=0;j<5;j++){
        const a=tau*j/5
        mesh(body,'bud',0xf793b0,.176+.078*Math.cos(a),.448+.072*Math.sin(a),.136,.043,.069,.026).rotation.z=a+1.57
      }
      mesh(body,'bud',lit(accent),.176,.448,.168,.041)
    }else{
      mesh(body,'post',0x312035,0,.449,.109,.114,.166,.111)
      mesh(body,'post',0x3b2539,0,.417,.109,.152,.022,.15)
      mesh(body,'post',accent,0,.456,.109,.117,.031,.112)
      mesh(body,'gem',lit(0xffe19a),0,.458,.224,.031,.043,.018)
      mesh(body,'ring',accent,0,.532,.109,.114,.114,.283).rotation.x=Math.PI/2
      tube(body,[v(0,-.14,-.28),v(.08,-.18,-.5),v(.21,.117,-.57),v(.398,.123,-.37)],.015,accent,24)
      mesh(body,'hoop',accent,.394,.117,-.37,.087)
      mesh(body,'post',0x4f2742,.394,.117,-.37,.083,.022,.083).rotation.x=Math.PI/2
      mesh(body,'cube',cream,.394,.144,-.355,.008,.054,.011)
      mesh(body,'cube',accent,.414,.11,-.355,.046,.008,.011).rotation.z=-.336
      mesh(body,'bud',lit(cream),.394,.117,-.346,.011)
      for(let i=0;i<12;i++){
        const a=i*tau/12
        mesh(body,'gem',lit(accent),.394+.09*Math.cos(a),.117+.09*Math.sin(a),-.37,.018,.034,.023).rotation.z=a+1.57
      }
    }
  }else{
    mesh(body,'orb',base,0,0,0,.308,ray?.157:.272,ray?.459:.266)
    mesh(body,'orb',cream,0,-.061,.119,.274,.128,ray?.35:.18)
    if(bell){
      const cap=latitudes(19,60,(t,a)=>{
        const b=t*Math.PI*.5,r=(.43+.027*Math.cos(12*a))*Math.cos(b)
        const seam=(.5+.5*Math.cos(a*12))**5
        return [v(r*Math.sin(a),.08+.39*Math.sin(b)+.041*Math.sin(6*a)*(1-t)**7,r*Math.cos(a)),
          rgb(trim).lerp(rgb(accent),.19+.14*Math.sin(12*a)+.61*(1-t)**5)
            .lerp(rgb(cream),.49*seam+.36*t*t)]
      })
      mesh(body,cap,nylon)
      for(let i=0;i<8;i++){
        const a=tau*i/8,tail=joint(body,.231*Math.sin(a),-.095,.231*Math.cos(a))
        const h=.38+.14*Math.cos(i*2)
        mesh(tail,sweep([v(),v(.045,-h*.42,0),v(-.063,-h*.74,.021),v(0,-h,.069)],[.042,.026,.031,.009]),trim)
        mesh(tail,'bud',lit(accent),0,-h,.071,.037)
        if(i%2===0){
          mesh(tail,'bud',lit(cream),.045,-h*.42,0,.027)
          mesh(tail,'bud',lit(cream),-.063,-h*.74,.021,.027)
        }
        tails.push(tail)
      }
    }else{
      for(const sign of [-1,1]){
        sails.push(wings(body,kind,sign,base,trim,accent))
        const tip=v(sign*.197,ray?.135:.48,ray?.362:.22)
        tube(body,[v(sign*.128,.109,.105),v(.139*sign,ray?.116:.333,.266),tip],.014,accent,11,6)
        mesh(body,'bud',lit(accent),...tip.toArray(),.033)
      }
      if(ray){
        const tail=joint(body,0,0,-.295)
        mesh(tail,sweep([v(),v(0,.057,-.3),v(.087,.041,-.677),v(.04,.193,-.94)],[.104,.04,.026,.011]),base)
        mesh(tail,'gem',lit(accent),.04,.193,-.94,.056,.095,.055)
        tails.push(tail)
      }
    }
  }
  const h=mammal?.197:bell?-.028:.016,z=mammal?.328:ray?.419:.273
  for(const sign of [-1,1]){
    const eye=joint(body,sign*.12,h,z)
    eye.rotation.y=sign*.29
    mesh(eye,'orb',0x1b112e,0,0,0,.052,.066,.033)
    mesh(eye,'bud',lit(0xfffbeb),-.012,.022,.031,.016)
    mesh(eye,'bud',lit(accent),.011,-.025,.031,.009)
    eyes.push(eye)
    mesh(body,'bud',0xff998a,.181*sign,h-.052,z-.041,.032,.017,.026)
  }
  if(!mammal)tube(body,[v(-.043,h-.024,z+.044),v(0,h-.047,z+.054),v(.043,h-.024,z+.044)],.008,0x302238,10,5)
  batchRig(root)
  queueRig(body,{height:.2,radius:1.6})
  const aura=halo(root,0,0,-.23,1.76,accent,.31)
  const crest=mesh(root,'gem',lit(0xffedac),0,mammal?1.28:.86,0,.049,.109,.038)
  return {root,pose(t,attention,known){
    const idle=.055*Math.sin(t*2.91)
    const hop=Math.max(0,Math.sin(t*5.31))**2
    body.position.y=mammal?.326+.173*hop*(1-attention):.178*Math.sin(t*2.62)
    body.rotation.z=idle+.13*attention*Math.cos(t*3.09)
    body.rotation.x=mammal?-.14*attention+.05*hop:.144*Math.sin(2.73*t+.6)
    body.scale.y=1+idle*(bell?1.94:.55)
    for(let i=0;i<2;i++){
      eyes[i].scale.y=1-.957*Math.max(0,Math.sin(t*1.98))**97
      if(ears[i]){
        const hare=kind==='hare',side=i?1:-1
        // Positive rotation tips an upright ear towards negative X.
        const spread=hare?.095-.064*attention+.024*Math.sin(4*t+i):.394-.127*attention+.093*Math.sin(4*t+i)
        ears[i].rotation.z=-side*spread
        ears[i].rotation.x=hare?-.105*hop*(1-attention)+.064*Math.cos(3*t+side):0
      }
      if(sails[i])sails[i].rotation.z=(i?1:-1)*(ray?.45*Math.sin(t*4.42):.18+.87*Math.cos(t*10.42))
    }
    tails.forEach((tail,i)=>tail.rotation[ray?'y':'z']=.47*Math.sin(3.17*t+i*1.122))
    aura.position.y=body.position.y;aura.material.opacity=.19+.23*attention+.074*Math.cos(t*4.11)
    crest.visible=known&&attention>.35;crest.rotation.y=t*2.13
  }}
}

export function creatures({scene,updates}){
  const fire=fireflies(scene,[
    [here(-4.8,5.67),0xffcb6f],[here(3,2.25),0xf9b4cf,1.65,9],[here(5,10.87),0xdbff7c,2.41,13],
    [here(-7.86,-9),0xbcfb71],[here(4,-33),0x89f9f2],[here(-11,-53),0xffac63],
    [here(29,-11),0x69ffed],[here(-37,-12),0xf698ff],[here(-21,-27),0x60f6de],[here(11,-59),0xffcb73],
    [spot(brass,-21,3),0xffcc78],[spot(brass,-14,-15),0xffca57],[spot(brass,13,-9),0xffad53],[spot(brass,5,19),0xffa875],
    [spot(pearl,-16,-7),0x8affed],[spot(pearl,5,-3),0x8ce4ff,4,28],[spot(pearl,18,12),0x91dae9],[spot(pearl,-8,15),0xe6a9ff]
  ])
  const sites=wildlife.map(({kind,p,id},i)=>{
    const pet=familiar(scene,kind,kind==='ray'?1.12:1.25)
    const ground=shadow(scene,p.x,p.y+.014,p.z,1.49,1.08,.51)
    const hover=kind==='hare'||kind==='mouse'?0:1.23
    let attention=0
    return (t,cam,s,dt)=>{
      const d=s.p.distanceTo(p),near=d<(pet.root.parent?51:48)
      showBranch(scene,pet.root,near)
      ground.visible=near
      if(!near)return
      attention=T.MathUtils.damp(attention,1-T.MathUtils.smoothstep(d,2.4,5.3),5,dt)
      const time=t+i*4.11,l=1-attention
      const x=p.x+l*Math.sin(.91*time)*.56,z=p.z+l*.37*Math.cos(.81*time)
      const y=elevation(x,z)
      pet.root.position.set(x,y+hover,z)
      const angle=Math.atan2(s.p.x-x,s.p.z-z)
      pet.root.rotation.y+=angleDiff(pet.root.rotation.y,d<4.4?angle:time*.68)*(1-Math.exp(-6*dt))
      pet.pose(time,attention,s.voyage.marks.has(id))
      ground.position.set(x,y+.026,z)
      ground.material.opacity=hover?.26:.57
    }
  })
  const school=Array.from({length:3},(_,i)=>familiar(scene,'ray',.53+.097*i))
  let previous=0
  updates.push((t,cam,s)=>{
    const dt=Math.min(.1,t-previous);previous=t
    fire(t,s.p)
    for(const update of sites)update(t,cam,s,dt)
    const a=s.voyage,r=a.run?.kind==='nursery'?a.run:null
    const den=a.stage>=9?spot(pearl,5,-3):chapter[8].p
    const p=r?r.fish:den
    school.forEach((pet,i)=>{
      showBranch(scene,pet.root,p.distanceToSquared(s.p)<32**2)
      if(!pet.root.visible)return
      const w=i*tau/3+t*.73,scale=r?1.41:a.stage>=9?3.54:1.06
      pet.root.position.set(p.x+Math.sin(w)*scale,p.y+(a.stage>=9?3.28:1.11)+.31*Math.sin(w*2),p.z+Math.cos(w)*scale)
      pet.root.rotation.y=w+1.57
      pet.pose(t+i,0,false)
    })
  })
}
