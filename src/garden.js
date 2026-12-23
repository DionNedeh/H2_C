import {mergeFixed,fixed,pointScale} from './rendering.js'
import * as T from 'three'
import {dressCanopy,canopyLight,aimThroughBranches} from './canopy.js'
import {barkDetail} from './bark.js'
import {v,tau,obstacles,natural} from './motion.js'
import {mesh,lit,staticHalo,haloBatch,random,batcher,joint,sweep,rgb} from './art.js'
import {elevation,tide,lotusPool} from './land.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {botany,weatherStone} from './herbarium.js'
import {weather,lichen} from './noise.js'
import {lanternField} from './lanterns.js'
import {prepareScenery} from './distance.js'
import {terrain} from './terrain.js'
import {beam} from './structure.js'
import {meadow} from './meadow.js'
import {skyAndWater} from './sky.js'
import {citizens} from './citizens.js'
import {outerLands} from './outerlands.js'
import {nightMail} from './postbird.js'
import {town} from './town.js'
import {ports} from './ports.js'
import {keepsakes} from './keepsakes.js'
import {teaTables} from './streets.js'
import {creatures} from './nightlife.js'
import {grove} from './grove.js'
import {harbor} from './harbor.js'
import {installFinishes} from './finishes.js'
import {medallion} from './inlay.js'
import {orrery} from './orrery.js'
import {pathLamps} from './path-lamps.js'
import {wisteria} from './wisteria.js'
import {footpath} from './breeze.js'
import {beds,leafBlades} from './flora.js'
import {plantings} from './plantings.js'
import {treefolk} from './treefolk.js'
import {vignettes,spread} from './vignettes.js'
import {towers,stalls,pathLights,parkTrees,ribs,pavilionCrown,display} from './vesper.js'
const warm=0xffce92,trim=0xcf8866
const choose=(r,items)=>items[Math.floor(r()*items.length)]
export function createGarden(scene){
  installFinishes()
  const lamps=lanternField(scene),flowers=wisteria(scene),wood=barkDetail()
  const rnd=random(738),pick=items=>choose(rnd,items)
  const {put,flush}=batcher(scene),updates=[footpath(),skyAndWater(scene)],foliage=grove(scene),garden=botany(scene)
  const flora=beds(scene),trunks=[],dyes=random(70100)
  obstacles.length=0
  scene.userData.lanterns=[]
  scene.userData.movingFacades=[]
  const glow=(type,col,x,y,z,a,b=a,c=a,rx=0,ry=0,rz=0)=>put(type,col,x,y,z,a,b,c,rx,ry,rz,true)
  const solid=(x,y,z,r,h,facade,koiOnly=false)=>obstacles.push({x,y,z,r,h,facade,koiOnly})
  const lanterns=[]
  function lamp(x,y,z,s=1){
    scene.userData.lanterns.push(v(x,y+.61*s,z))
    const r=.263*s
    const base=Math.min(y-.179*s,elevation(x-r,z)-.06,elevation(x+r,z)-.06,
      elevation(x,z-r)-.06,elevation(x,z+r)-.06)
    const top=y+.027*s
    put('limestone',0x574860,x,(base+top)/2,z,r,top-base,r)
    put('enamel',0x65425a,x,y+.17*s,z,.212*s,.33*s,.21*s)
    put('giltPost',trim,x,y+.33*s,z,.249*s,.052*s,.249*s)
    for(let j=0;j<9;j++){
      const a=j*tau/9
      put('gem',j%3?0xc17c48:0xffc066,x+.214*s*Math.sin(a),y+.183*s,z+.214*s*Math.cos(a),.04*s,.093*s,.016*s,0,a)
    }
    put('giltPost',0xe2a360,x,y+.038*s,z,.24*s,.069*s,.24*s)
    lanterns.push([x,y,z,s])
    lamps.light(x,y+.55*s,z,s*1.85,0xff923c,.84)
    lamps.pool(x,y,z,2.7*s,2.7*s,.29,0xff8c49)
  }
  function plants(x,y,z,s=1,n=10,tray=false){
    foliage.bush(x,y,z,s)
    if(y>-.08)garden.rosette(x,y,z,s*1.03)
    const base=pick([0x3f6657,0x3a5c50,0x44625a,0x435a72,0x574f7e])
    put('rock',base,x,y-(tray?.08:.1)*s,z,s*(tray?.617:.68),(tray?.265:.2)*s,(tray?.62:.68)*s,.1,rnd()*3)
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
      const bottom=tray?y-.07*s:Math.min(y-.042*s,elevation(b,c))
      // One little plant with its stem and all its petals, a shade apart from
      // its sisters. The stem is stretched to reach the soil below it.
      const size=s*(.94+.24*dyes())
      flora.add('bloom',b,h,c,size,dyes()*tau,rgb(petal).multiplyScalar(.82+.36*dyes()),.24*dyes()-.12,.24*dyes()-.12,Math.max(1,(h-bottom)/(.38*size)))
    }
  }
  const goldWake=natural.curve.getSpacedPoints(98)
  const bark=new T.MeshStandardMaterial({vertexColors:true,roughness:.83})
  bark.onBeforeCompile=shader=>{
    canopyLight(shader)
    shader.uniforms.barkField={value:weather()}
    // Moss keeps to the side that never sees the sun. The timber is built in
    // place, so its normals already look the way they do in the garden.
    shader.vertexShader='varying vec2 trunkUV;varying vec3 trunkAt,trunkOut;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntrunkUV=uv;trunkAt=position;trunkOut=normal;')
    shader.fragmentShader='uniform sampler2D barkField; varying vec2 trunkUV;varying vec3 trunkAt,trunkOut;\n'+lichen+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float v=trunkUV.y;
      vec3 swirl=texture2D(barkField,trunkUV*vec2(.96,.316)).rgb-.5;
      float grain=trunkUV.x*6.283+0.062*sin(v*8.)+.041*sin(v*19.)+.077*swirl.x;
      float ridge=.45*sin(26.*grain)+.26*cos(87.*grain+sin(v*6.))+.19*sin(grain*169.);
      float fade=1.-smoothstep(6.,22.,length(vViewPosition));
      diffuseColor.rgb*=1.+ridge*.58*fade+swirl.g*.32;
      diffuseColor.rgb+=vec3(.044,.02,.017)*pow(.5+.5*cos(grain*17.),9.)*fade;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.033,.071,.055),
        .73*(1.-smoothstep(.04,.17,v+.19*swirl.z)));
      // It lies thickest in the furrows, and frays out along the ridges.
      vec3 pile=texture2D(barkField,trunkAt.xy*.61+trunkAt.zy*.47).rgb;
      vec3 tufts=texture2D(barkField,trunkAt.xy*2.3+trunkAt.zy*1.9).rgb;
      float north=dot(trunkOut,vec3(.64,.3,.7));
      float moss=smoothstep(.36,.74,north+1.1*(pile.r-.5)+.7*(pile.g-.5)-.34*ridge)*(1.-smoothstep(.3,.62,v+.36*swirl.z));
      vec3 velvet=mix(vec3(.022,.058,.044),vec3(.13,.21,.075),clamp(1.5*tufts.r-.35+.3*pile.b,0.,1.));
      diffuseColor.rgb=mix(diffuseColor.rgb,velvet*(1.+.22*ridge*fade),moss*.84);
      // Lichen makes pale coins on the other sides, seen from close by.
      vec3 side=abs(trunkOut);
      vec2 flank=side.y>max(side.x,side.z)?trunkAt.xz:side.x>side.z?trunkAt.zy:trunkAt.xy;
      float coin=lichen(flank*5.6,.5*(tufts.g-.5)+.4*(pile.r-.5))*(1.-moss)*(1.-smoothstep(5.,14.,length(vViewPosition)));
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.17,.25,.23),vec3(.34,.33,.22),tufts.b),.5*coin);
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      if(fade>.01){
        // The furrows are cut, not painted. Moss fills them in again.
        // Only the broad ones, and only while each spans several pixels. The
        // slope is read from blocks of four, which would show as a weave.
        float near=(1.-smoothstep(2.5,11.,length(vViewPosition)))*(1.-smoothstep(.12,.42,fwidth(26.*grain)));
        float depth=(.009*sin(26.*grain)*(1.-.75*moss)+.012*moss*tufts.r)*near;
        vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition),r1=cross(py,normal),r2=cross(normal,px);
        float det=dot(px,r1);
        normal=normalize(max(abs(det),1e-9)*normal-sign(det)*(dFdx(depth)*r1+dFdy(depth)*r2));
      }
    `).replace('#include <opaque_fragment>',`
      // The evening catches the edge of a bough before it catches its face.
      float hem=pow(1.-min(1.,abs(dot(normal,normalize(vViewPosition)))),3.);
      outgoingLight+=vec3(.12,.075,.13)*hem*smoothstep(-.4,.5,-north)+vec3(.05,.045,.1)*hem;
      #include <opaque_fragment>
    `)
  }
  function tree(x,y,z,s,sign=1){
    solid(x,y,z,.53*s,3.3*s)
    lamps.pool(x,y,z,4.6*s,4.2*s)
    const point=(dx,h,dz)=>v(x+sign*s*dx,y+s*h,z+s*dz)
    const trunk=[point(0,-.35,0),point(-.14,1.43,.08),point(.14,2.7,0),point(.88,3.55,-.05),point(2.18,4.09,0)]
    const limbs=[]
    const b=(pts,rs)=>{
      limbs.push(sweep(pts,rs.map(v=>v*s),1,wood.sides,wood.steps,(t,a)=>rgb(0x24142d).lerp(rgb(0x995757),.21+.187*Math.cos(a*6+t)+t*.165)))
    }
    const radii=[.55,.35,.24,.164,.04],boughs=[]
    b(trunk,radii)
    trunks.push({x,z,s,trunk,radii,boughs})
    for(let k=0;k<5;k++){
      // A root leaves the trunk as a buttress, winds over the turf half sunk
      // in it and goes under. It stops short of any paving.
      const a=tau*k/5,own=Math.sin(x*3.1+z*1.7+k*2.9),hug=(d,turn,lift)=>{
        const p=point(d*Math.cos(a+turn),0,d*Math.sin(a+turn))
        p.y=elevation(p.x,p.z)+lift*s
        return p
      }
      let l=1.56+.24*own
      while(l>1.25&&[l,.8*l].some(d=>{const p=hug(d,.3*own,0);return context.roadAt(p.x,p.z)<.12}))l-=.1
      b([point(-.05,.85,0),point(.38*Math.cos(a),.25,.38*Math.sin(a)),hug(.5*l,-.14*own,.045),hug(.77*l,.2*own,.008),hug(l,.3*own,-.075)],
        [.26,.215,.135,.085,.015])
    }
    for(let i=0;i<8;i++){
      const angle=i*2.4, dx=1+Math.sin(angle)*2.27,dz=Math.cos(angle)*1.76,h=3.64+rnd()*.98
      const tip=point(dx,h,dz)
      // Shape the crown around the beginner's route before placing the
      // hanging flowers and the solid bough. The collision matches the art.
      for(const p of goldWake){
        if(Math.abs(tip.y-p.y)>2.7)continue
        const width=(.82*s+.62)**2-(tip.z-p.z)**2
        if(width<=0)continue
        const limit=Math.sqrt(width)
        if(x<p.x)tip.x=Math.min(tip.x,p.x-limit)
        else tip.x=Math.max(tip.x,p.x+limit)
      }
      obstacles.push({x:tip.x,y:tip.y-.41*s,z:tip.z,r:.82*s,h:1.05*s,koiOnly:true})
      const branch=[trunk[2],point(.64+dx*.21,3.18,dz*.35),point(.55+dx*.65,h-.4,dz*.7),tip]
      b(branch,[.192,.149,.094,.016])
      boughs.push(branch)
      if(i%2===0&&z> -3&&Math.abs(x)<10)flowers.drape(branch,s,i)
      for(let j=0;j<9;j++){
        const a=rnd()*tau,l=rnd()*1.16,xx=tip.x+s*Math.cos(a)*l,zz=tip.z+s*Math.sin(a)*l
        const shade=pick([0x243452,0x542251,0x263151,0x633467,0x14363c])
        const cy=tip.y+s*rnd()*.45
        if((l*s)**2+(cy-tip.y)**2>(.334*s)**2)beam(put,'twig',0x593345,tip,v(xx,cy,zz),s*.046)
        put('crown',shade,xx,cy,zz,.51*s,.34*s,.51*s,rnd(),a,.14)
        const len=8+Math.floor(rnd()*10)
        // Anchor the hanging spray inside even the highest crown clumps.
        // Add the rise to the stem so the flowers end at the same height.
        const root=Math.max(tip.y-.079*s,cy-.19*s)
        foliage.bough(xx,root,zz,s,len*.114+(root-tip.y)/s+.079)
        if(rnd()<.28)glow('bud',0xffbfe1,xx,tip.y-s*len*.11,zz,.011*s)
      }
    }
    const timber=fixed(mesh(scene,mergeGeometries(limbs),bark))
    timber.castShadow=timber.receiveShadow=true
    wood.add(timber)
    for(let i=0;i<6;i++){
      const u=x+Math.cos(i)*s,w=z+Math.sin(i)*s
      plants(u,elevation(u,w),w,s*.85)
    }
  }
  function lotus(x,y,z,s){
    garden.lotus(x,y,z,s,put)
    glow('bud',warm,x,y+.22*s,z,.102*s)
    lamps.light(x,y+.26*s,z,1.17*s,0xff9ad6,.8)
  }
  const poppies=random(70110)
  const poppy=(x,y,z,size,turn)=>flora.add('poppy',x,y,z,size,turn,choose(poppies,[0xffffff,0xffe2c8,0xffd0d6,0xffb98a]),.2*poppies()-.1,.2*poppies()-.1)
  const context={scene,put,glow,solid,lamp,plants,rnd,pick,updates,foliage,tree,poppy,garden,lamps}
  const roadAt=terrain(context)
  updates.push(meadow(scene,roadAt,lamps))
  for(const [x,z,s,sign] of parkTrees)tree(x,elevation(x,z),z,s,sign)
  function pond(x,y,z,r){
    for(let i=0;i<43;i++){
      const a=tau*i/43,xx=x+Math.cos(a)*r,zz=z+Math.sin(a)*r
      const tone=pick([0x4d4875,0x4e617a,0x656d82]),sx=.23+rnd()*.18,sy=rnd()*.26+.07
      put('rock',tone,xx,y+.056,zz,sx,sy,.41,.2,-a)
      // A stone that stands high is narrower at the waterline than at its
      // girth. The foam laps just clear of it and below the lily pads.
      const girth=Math.sqrt(Math.max(.25,1-(.056/sy)**2))
      roadAt.foam.ring(xx,zz,1.04*sx*girth+.03,.426*girth+.03,-a,y-.01)
      if(i%4===0)plants(xx,y,zz,.59)
    }
    for(let i=0;i<9;i++){
      const a=i*2.4,d=r*.237*Math.sqrt(i)
      lotus(x+Math.cos(a)*d,y+.02,z+Math.sin(a)*d,.52+rnd()*.48)
    }
  }
  pond(-4.5,tide,2,3.37);pond(lotusPool.x,lotusPool.y,lotusPool.z,3.81)
  // The foot of the tide plume stands a metre west of the lotus pool's centre.
  roadAt.foam.ring(lotusPool.x-1,lotusPool.z,.83,.83,0,lotusPool.y-.01)
  updates.push(roadAt.foam.build())
  for(const [x,z] of pathLights)lamp(x,elevation(x,z),z,.99)
  for(let i=0;i<46;i++){
    const a=i*tau/46,x=-4.5+3.82*Math.cos(a),z=2+3.82*Math.sin(a)
    if(x>-.88)continue
    // Low moss at the Pollen bun's sketch spot instead of a tall hedge.
    const size=.72+.49*rnd()
    plants(x,elevation(x,z),z,size*T.MathUtils.lerp(.18,1,T.MathUtils.smoothstep(Math.hypot(x+8,z-4),.64,1.36)),4)
  }
  for(let i=0;i<175;i++){
    const x=rnd()*8-4,z=rnd()*14-3
    const floor=elevation(x,z)
    put('leaf',pick([0xff9ece,0x94589b,0xe78ad1]),x,Math.max(tide+.006,floor+.022),z,.022,.014,.058,0,rnd()*tau)
  }
  architecture(context)
  town(context)
  pathLamps(scene,lanterns)
  updates.push(nightMail(context))
  citizens(context)
  ports(context)
  creatures(context)
  keepsakes(context)
  teaTables(context)
  // Everything that has a door, a bed or a berth is in its place. What grows
  // wild and what was left lying about fills the ground between.
  const woods=trunks.map(({x,z,s})=>[x,z,s]),{clocks}=plantings({beds:flora,roadAt,trees:woods})
  treefolk({beds:flora,put,glow,roadAt,trunks})
  vignettes({scene,put,glow,updates,clocks,trees:woods})
  updates.push(highTide(scene),wood.update,flowers.bloom(),garden.build(roadAt))
  foliage.build();flora.build()
  flush()
  dressCanopy(scene.children,0x5f9c8c)
  updates.push(aimThroughBranches)
  weatherStone(scene);leafBlades(scene)
  roadAt.groundContacts()
  roadAt.lamplight(lanterns)
  const grass=roadAt.turf(woods,spread)
  updates.push((t,camera)=>grass(t,camera,scene.userData.reduced))
  updates.push(lamps.finish(),prepareScenery(scene,{roomy:true}))
  const update=(t,camera,s,sun)=>updates.forEach(draw=>draw(t,camera,s,sun))
  return Object.assign(update,{roadAt})
}
function architecture(context){
  const {scene,put,glow,solid,lamp,plants,rnd,pick,updates,foliage}=context
  const stone=0xc19fa7,blue=0x345683
  const port=harbor({scene,put,glow,foliage,updates})
  port.details()
  function tower(x,y,z,r,h,angle){
    put('limestone',pick([0xae879b,0x696083,0x967f99]),x,y+h/2,z,r,h,r)
    let foot=y-.34
    for(let i=0;i<24;i++){
      const a=tau*i/24
      foot=Math.min(foot,elevation(x+Math.sin(a)*(r+.29),z+Math.cos(a)*(r+.29))-.14)
    }
    solid(x,foot,z,r+.23,y-foot+h+r*1.8)
    put('limestone',0x80617a,x,(y+foot+.12)/2,z,r+.26,y-foot+.12,r+.26)
    put('giltPost',trim,x,y+.088,z,r+.289,.093,r+.289)
    port.balcony(x,y,z,r,h)
    for(let i=0;i<9;i++){
      const a=(i+.5)*tau/9,xx=x+Math.sin(a)*r,zz=z+Math.cos(a)*r
      put('copper',trim,xx,y+h*.51,zz,.06,h,.06)
      const len=4+Math.floor(rnd()*12)
      for(let k=0;k<len;k++){
        put('leaf',k%2?0x256668:0x407056,xx+Math.sin(a)*.113,y+h-.146*k,zz+Math.cos(a)*.113,.19-k*.007,.189,.055,.35,a,.75*Math.sin(k*3))
      }
    }
    for(let i=0;i<4;i++){
      const a=i*tau/4+angle
      const u=x+Math.sin(a)*(r+.52),w=z+Math.cos(a)*(r+.52)
      lamp(u,elevation(u,w),w,.86)
    }
    for(const k of [.04,.7,.91,1]){
      put('limestone',stone,x,y+h*k,z,r*1.1,.25,r*1.1)
      glow('post',0xffb678,x,y+h*k+.13,z,r*1.08,.056,r*1.08)
    }
    for(let j=0;j<9;j++){
      const a=j*tau/9,dx=Math.sin(a)*r,dz=Math.cos(a)*r
      for(let w=.15;w<.98;w+=.21){
        const shaded=rnd()<.22
        if(shaded){
          put('casing',blue,x+dx,y+h*w,z+dz,r*.186,h*.103,.085,0,a)
          put('bud',blue,x+dx,y+h*(w+.052),z+dz,r*.095,r*.108,.048,0,a)
          continue
        }
        const pane=pick([0xffcc7c,0xffe9a1,0xf7a480])
        glow('pane',pane,x+dx,y+h*w,z+dz,r*.186,h*.103,.085,0,a)
        glow('bud',pane,x+dx,y+h*(w+.052),z+dz,r*.095,r*.108,.048,0,a)
      }
    }
    put('lustre',blue,x,y+h,z,r*1.05,r*1.14,r*1.05)
    ribs(put,x,y+h,z,r*1.058,1.145*r,6)
    put('spike',trim,x,y+h+r*1.57,z,.192*r,r*1.27,.192*r)
    put('giltPost',trim,x,y+h+r*1.13,z,.213*r,.154*r,.213*r)
    glow('bud',warm,x,y+h+r*2.23,z,.137*r)
    staticHalo(scene,x,y+h+r*2.23,z,3,0xffab54)
  }
  const canopy=new T.MeshStandardMaterial({color:0xe6bfb3,side:T.DoubleSide})
  function gazebo(x,y,z,r){
    const gleam=haloBatch(scene,10,1.6,0xff8744),place=new T.Matrix4()
    for(let i=0;i<18;i++){
      const angle=tau*i/18
      obstacles.push({x:x+.96*r*Math.cos(angle),y:y+3.86,z:z+.96*r*Math.sin(angle),r:r*.241,h:.63,koiOnly:true})
    }
    for(let j=0;j<10;j++){
      const a=j*tau/10,xx=x+Math.cos(a)*r,zz=z+Math.sin(a)*r
      const foot=Math.min(elevation(xx,zz),y)-.18
      solid(xx,foot,zz,.168,y+4.11-foot)
      foliage.vine(xx,y+4.13,zz,1.57-a,.87)
      put('limestone',stone,xx,(foot+y+4.23)/2,zz,.152,y+4.23-foot,.152)
      put('limestone',stone,xx,y+.031,zz,.258,.211,.258)
      put('giltPost',trim,xx,y+4.081,zz,.244,.363,.244)
      put('limestone',stone,xx,y+4.192,zz,.283,.129,.283)
      beam(put,'gilt',trim,v(x+.703*r*Math.cos(a),y+4.163,z+.703*r*Math.sin(a)),
        v(x+1.17*r*Math.cos(a),y+4.163,z+1.17*r*Math.sin(a)),.092,.147)
      for(const h of [.23,3.75])put('giltPost',trim,xx,y+h,zz,.22,.24,.22)
      // The diagonal brackets land in the soffit, on the chord between
      // adjacent columns. Leave the centre of every opening clear.
      for(const side of [-1,1]){
        const u=a+side*tau/10
        const socket=v(xx,y+3.53,zz)
        const seat=v(x+r*Math.cos(u),y+4.1,z+r*Math.sin(u)).lerp(v(xx,y+4.1,zz),.68)
        beam(put,'gilt',trim,socket,seat,.068,.105)
        put('giltPost',trim,seat.x,y+4.046,seat.z,.117,.131,.117)
      }
      for(const h of [.405,2.99,3.58])put('giltPost',trim,xx,y+h,zz,.18,.051,.18)
      for(const h of [3.103,3.497])put('giltPost',trim,xx,y+h,zz,.211,.075,.211)
      glow('post',warm,xx,y+3.3,zz,.186,.364,.186)
      gleam.setMatrixAt(j,place.makeTranslation(xx,y+3.3,zz))
    }
    const rim=joint(scene)
    for(const h of [0,3.94,4.31]){
      mesh(rim,'hoop',trim,x,y+h,z,r*1.06).rotation.x=1.57
      mesh(rim,'ring',lit(warm),x,y+h+(h>4?-.058:.066),z,r).rotation.x=1.57
    }
    mesh(rim,new T.RingGeometry(r*.71,r*1.18,80),canopy,x,y+4.23,z).rotation.x=Math.PI/2
    for(const k of [.71,1.18])mesh(rim,new T.CylinderGeometry(r*k,r*k,.152,80,1,true),canopy,x,y+4.157,z)
    mesh(rim,new T.RingGeometry(r*.71,r*1.18,80),canopy,x,y+4.081,z).rotation.x=Math.PI/2
    for(const h of [4.074,4.237])medallion(scene,0,x,y+h,z,r*1.167)
    mesh(rim,new T.CylinderGeometry(r*1.06,r*1.06,.198,80,1,true),canopy,x,y+4.031,z)
    for(const k of [.71,.73,1.16])mesh(rim,'ring',lit(0xffb366),x,y+4.18,z,r*k).rotation.x=Math.PI/2
    mergeFixed(rim,rim.children)
    pavilionCrown(context,x,y,z,r)
    orrery(context,x,y,z)
  }
  gazebo(7.6,0,-1.2,2.73)
  for(const site of towers)tower(...site)
  gazebo(17,6,-65,2.31)
  for(const [index,[x,y,z,color]] of stalls.entries()){
    for(let i=-4;i<=4;i++){
      put('printed',i%2?color:0xffce98,x+i*.316,y+2.35,z,.316,.16,2.28,.13)
      put('bud',i%2?color:0xffb477,x+i*.316,y+2.16,z+1.11,.158,.242,.104)
    }
    let floor=y-.16
    for(const u of [-1.25,0,1.25])for(const w of [-.67,.67]){
      floor=Math.min(floor,elevation(x+u,z+w)-.12)
    }
    for(const s of [-1,1]){
      const u=x+1.25*s
      solid(u,floor,z,.087,y+2.32-floor)
      put('copper',trim,u,(floor+y+2.32)*.5,z,.061,y+2.32-floor,.061)
      put('giltPost',trim,u,y+.092,z,.117,.279,.117)
      put('walnut',0x673444,u,y+2.241,z,.109,.124,2.203,.13)
      put('gilt',trim,x+s*1.437,y+2.35,z,.03,.18,2.31,.13)
      put('gilt',trim,x,y+2.244-s*.132,z+s*1.016,2.76,.089,.094,.13)
      for(const side of [-1,1])beam(put,'gilt',trim,v(u,y+1.641,z),v(u,y+2.241-side*.083,z+side*.64),.064)
    }
    put('walnut',0x9b5b59,x,(floor+y+.81)/2,z,2.45,y+.81-floor,1.33)
    put('walnut',0x563549,x,y+.784,z,2.63,.098,1.49)
    for(const s of [-1,1]){
      const front=z+s*.672
      put('gilt',trim,x,y+.705,front,2.48,.044,.046)
      for(let i=-1;i<=1;i++){
        const u=x+i*.776
        put('casing',i?0x693456:0x21444f,u,y+.416,front,.719,.458,.039)
        put('gilt',trim,u,y+.416,front+s*.027,.223,.223,.036,0,0,.785)
        put('gem',warm,u,y+.416,front+s*.049,.063,.112,.036)
      }
      const u=x+s*1.044
      put('copper',trim,u,y+1.926,z+.993,.018,.358,.018)
      put('giltPost',trim,u,y+1.766,z+.993,.103,.082,.103)
      glow('bud',warm,u,y+1.609,z+.993,.11,.167,.11)
      put('gem',trim,u,y+1.439,z+.993,.057,.088,.057)
    }
    // Fit the counter along the frontage without blocking the aisle.
    for(const i of [-1,0,1])solid(x+.672*i,floor,z,.698,y+.84-floor)
    obstacles.push({x,y:y+2.15,z,r:1.34,h:.43,koiOnly:true})
    display(context,x,y,z,color,index)
    for(let i=-1;i<=1;i++)plants(x+i*.677,y+.951,z-.221,.5,10,true)
    const lanternX=x+(index===0?-1:1)*1.88
    lamp(lanternX,elevation(lanternX,z),z)
  }
  scene.userData.harbors=port.archipelago()
  updates.push(outerLands(scene))
  port.lighthouse(-10,elevation(-10,-44),-44)
  solid(-10,elevation(-10,-44),-44,1.87,12)
}


// Above Lotus Lagoon the tide runs away from the ground.
function highTide(scene){
  const clock={value:0},crest={value:0}
  const sheet=new T.ShaderMaterial({
    uniforms:{time:clock,rise:crest,currents:{value:weather()}},side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
    vertexShader:`uniform float time;varying vec2 coord;
      void main(){
        vec3 p=position;
        coord=p.xz;
        p.y+=.46*sin(p.x*.45+time)+.32*sin(p.z*.61+time*.76+p.x*.38);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`varying vec2 coord;uniform float time;uniform float rise;uniform sampler2D currents;
      void main(){
        float d=length(coord);
        vec3 eddy=texture2D(currents,coord*.026+vec2(.014,-.009)*time).rgb-.5;
        vec3 wave=texture2D(currents,coord*.135+.114*eddy.rg-vec2(.029,.011)*time).rgb-.5;
        float f=sin(coord.x*.73+cos(coord.y*.43-time*.38)*3.+.28*time);
        float g=cos(coord.y*.75+cos(coord.x*.216+time*.59)*5.);
        // A third of the sheet has dissolved. Stop there before the rest.
        float dissolve=1.-smoothstep(17.,34.,d+f+g+4.*eddy.r+2.*wave.g);
        if(dissolve<=0.)discard;
        float r=sin(d*2.-time*2.+.7*f+.55*g+1.3*eddy.r);
        float crest=pow(.5+.5*r,7.);
        vec3 color=mix(vec3(.018,.057,.215),vec3(.026,.54,.7),.5+.26*f+.24*g);
        color+=vec3(.06,.42,.58)*crest;
        float foam=sin(coord.x*3.72+g*2.+f*3.+time)+cos(coord.y*6.68+f*5.+time);
        color+=vec3(.26,.62,.81)*pow(max(0.,foam*.5),5.)*(.25+.7*rise);
        color+=rise*vec3(.04,.28,.26)*smoothstep(.21,1.,crest);
        color+=vec3(.27,.79,.83)*pow(max(0.,1.-d/8.),3.);
        float sheets=abs(wave.r*.94+sin(f+g*.43+eddy.b)*.4);
        float lace=1.-smoothstep(.006,.084,sheets);
        float pores=pow(smoothstep(.12,.51,wave.g+eddy.g*.44),4.);
        color*=.864+.482*eddy.g+.31*wave.r;
        color+=vec3(.064,.29,.33)*(lace+pores)*(.366+.38*rise+.52*crest);
        color=mix(color,vec3(.251,.167,.55),smoothstep(9.,36.,d)*(.48+.25*eddy.r));
        gl_FragColor=vec4(color,(.761+.136*eddy.b)*dissolve);
        #include <colorspace_fragment>
      }`
  })
  const geometry=new T.PlaneGeometry(72,72,88,88)
  geometry.rotateX(Math.PI/2)
  const ocean=mesh(scene,geometry,sheet,37,24,-14)
  const spray=new T.ShaderMaterial({
    uniforms:{time:clock,rise:crest,currents:{value:weather()}},transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,forceSinglePass:true,
    vertexShader:`varying vec2 coord;varying float facing;uniform float time;
      void main(){
        coord=uv;
        vec3 p=position;
        float h=uv.y;
        float width=.525+2.2*pow(h,6.)+.137*pow(1.-h,12.);
        width+=.209*sin(uv.x*18.84956+time+h*7.)+.071*cos(uv.x*50.26548+h*19.-time*3.);
        p.x+=.121*sin(h*14.-time*1.42);
        p.z+=.165*cos(h*11.-time*1.16);
        // The flutes turn the wall away from the radius.
        float turn=.627*cos(uv.x*18.84956+time+h*7.)-.568*sin(uv.x*50.26548+h*19.-time*3.);
        vec2 wall=normalize(width*position.xz-turn*vec2(p.z,-p.x));
        p.xz*=width;
        p.x-=11.*pow(1.-h,2.);
        p.z+=3.*pow(1.-h,2.);
        // Seat the open foot just under the surface of the pool.
        p.y-=.1*pow(1.-h,60.);
        // The column leans along its curved centre line. Seen from close
        // by, its walls thin out to nothing where they turn edge-on.
        float lean=(1.-h)/23.;
        vec3 n=normalize(vec3(wall.x,-lean*(22.*wall.x-6.*wall.y),wall.y));
        vec4 mv=modelViewMatrix*vec4(p,1.);
        facing=dot(normalize(normalMatrix*n),normalize(mv.xyz));
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`varying vec2 coord;varying float facing;uniform float time,rise;uniform sampler2D currents;
      void main(){
        vec2 uv=vec2(coord.x+sin(13.*coord.y-time)*.014,coord.y*1.19-.273*time);
        vec3 stream=texture2D(currents,uv).rgb;
        float trace=texture2D(currents,uv*vec2(3.,2.)+.049*stream.gb).r;
        float s=sin(75.4*coord.x+1.56*cos(coord.y*10.-time))+cos(coord.x*169.65+sin(coord.y*15.-time*2.));
        float v=cos(148.*coord.y-14.*time+sin(coord.x*18.85)*5.);
        float stripe=pow(max(0.,trace*.766+stream.g*.58),3.);
        float thread=.047+.062*s+.036*v+.147*stripe+.106*stream.r;
        // Churned foam where the column leaves the pool. It hugs the waterline:
        // both walls add their light to a pool that is already bright.
        thread+=.16*(1.-smoothstep(0.,.016,coord.y))*(.6+.8*stream.g);
        float opacity=(1.-smoothstep(.923,1.,coord.y))*(.68+.32*rise);
        // From across the island the column keeps its bright fluted outline.
        float close=1.-smoothstep(16.,44.,1./gl_FragCoord.w);
        float body=mix(1.,1.2*smoothstep(.02,.6,abs(facing)),close);
        vec3 shade=mix(vec3(.282,.34,.913),vec3(.153,.813,1.),stream.g);
        gl_FragColor=vec4(shade,max(.0,thread)*opacity*body);
        #include <colorspace_fragment>
      }`
  })
  const plume=mesh(scene,new T.CylinderGeometry(1,1,23,40,60,true),spray,37,12.5,-14)
  // Its foot and spray drift outside the undeformed cylinder's bounds.
  plume.geometry.boundingSphere=new T.Sphere(v(-4.5,0,1.5),17.2)
  const spraySeed=random(8727),foam=new T.BufferGeometry()
  const seeds=Float32Array.from({length:294*3},spraySeed)
  foam.setAttribute('position',new T.BufferAttribute(seeds,3))
  foam.boundingSphere=new T.Sphere(v(31,12.5,-12.5),17.5)
  const dew=new T.Points(foam,new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{time:clock,rise:crest,pointScale},vertexShader:`
      uniform float time,rise,pointScale;
      varying float opacity;
      void main(){
        float h=fract(position.y+time*(.13+.11*position.x));
        float angle=6.283*position.z+7.*h-time*.63;
        float r=(.439+position.x*1.061)*(1.+1.45*pow(h,6.)+.53*pow(1.-h,9.));
        vec3 drop=vec3(37.,1.,-14.)+vec3(-11.,0.,3.)*(1.-h)*(1.-h);
        drop+=vec3(r*sin(angle),23.*h,r*cos(angle));
        vec4 view=modelViewMatrix*vec4(drop,1.);
        gl_Position=projectionMatrix*view;
        gl_PointSize=pointScale*clamp(72.*(.36+position.x)/-view.z,1.,21.);
        opacity=(.443+.331*rise)*(.727+.26*sin(7.*time+angle))*smoothstep(.0,.061,h)*(1.-smoothstep(.91,1.,h));
      }`,
    fragmentShader:`
      varying float opacity;
      void main(){
        vec2 d=(gl_PointCoord-.5)*vec2(1.369,.956);
        gl_FragColor=vec4(.452,1.,1.,opacity*(1.-smoothstep(.039,.45,length(d))));
        #include <colorspace_fragment>
      }`
  }))
  scene.add(dew)
  staticHalo(scene,37,23,-14,16,0x6deafa,.74)
  let last=0
  return (t,camera,s)=>{
    const dt=t-last;last=t
    crest.value=T.MathUtils.damp(crest.value,s.quest.nursery?1:0,2,dt)
    clock.value+=dt*(1+.89*crest.value)
    ocean.scale.set(1+.3*crest.value,1+.2*crest.value,1+.32*crest.value)
  }
}
