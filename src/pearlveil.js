import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {v,tau} from './motion.js'
import {here} from './land.js'
import {mesh,joint,halo,texture,rgb,sweep,random} from './art.js'
import {turned,opal} from './turnery.js'
import {latitudes} from './groom.js'
import {shell,prisms} from './almanac.js'
import {melody} from './voyage.js'
import {localLights} from './lamplight.js'
import {medallion} from './inlay.js'
import {rayPools} from './ray-pools.js'
import {current,film,loom,reefSkin} from './nacre.js'
import {glimmer,shine} from './tide-light.js'
import {frame,scallop as valve,fluted,rod,gilt} from './shells.js'

const rim=0x96ffef,gold=0xf7bd64,ivory=0xffe5ae,half=Math.PI/2
const tints=[0xffb986,0x72fff0,0xd3abff]
const smooth=T.MathUtils.smoothstep
const count=18,seat=1.58

// The station's shell is built directly on the two-sided sign frame.
// Its broadest flutes stop short of the two existing end finials.
function glassLanding({main,city,far,metal,roof}){
  const gateway=main.getObjectByName(city.name+' · station gateway')
  if(!gateway)return
  const add=(shape,color,x,y,z,w,h,d,angle=0,light=false)=>
    far(shape,color,x,y,z,w,h,d,0,0,angle,light,gateway.matrix)
  add('casing',roof,0,4.955,0,2.28,.143,.326)
  add('gilt',metal,0,5.025,0,2.38,.064,.36)
  for(let i=-7;i<=7;i++){
    const a=i*.195,s=Math.sin(a),c=Math.cos(a),r=1.81-.44*c
    const hue=Math.abs(i)%2?0x7cc6dc:0xb5a2ec
    add('gem',hue,.5*r*s,5.016+.5*r*c,0,.186,.55*r,.129,-a)
    // A gilt spine and a pearl at the end of each stained-glass flute.
    add('gilt',metal,.5*r*s,5.016+.5*r*c,0,.033,r,.263,-a)
    add('bud',i%2?ivory:rim,r*s,5.016+r*c,0,.07,.083,.071,-a,true)
  }
  add('ceramic',metal,0,5.192,0,.405,.394,.204)
  add('bud',rim,0,5.192,0,.294,.283,.24,0,true)
}

// Longitudinal ridges carry the same iridescent colour onto the curled
// edges and underside. Each leaf has its own length and hinge.
function scallop(){
  const g=latitudes(13,32,(t,a)=>{
    const u=Math.sin(a),front=Math.cos(a),spread=Math.pow(Math.sin(Math.PI*t),.48)
    const rib=.5+.5*Math.cos(4*Math.PI*u)
    const lip=smooth(t,.78,1)
    const width=(.81+.31*t)*spread
    const curl=spread*(.071*u*u+.029*front*Math.cos(4*Math.PI*u))-.05*lip
    // Deep water at the hinge, pearl in the middle and cream at the lip.
    const shell=rgb(0x35327f).lerp(rgb(0xe9d2ff),smooth(t,.04,.5)*(.72+.28*rib))
      .lerp(rgb(0xfff0dc),.86*lip+.34*smooth(Math.abs(u),.85,1)*(1-lip))
    shell.multiplyScalar(.6+.42*rib+.2*(1-Math.abs(u)))
    return [v(u*width,t-.043*lip*spread*(1-rib),.098*front*spread+curl),shell]
  })
  // Both sides meet along the same two curled edges. Map the engraving
  // across the width of the flutes instead of around the circumference.
  const {uv}=g.attributes
  for(let i=0;i<uv.count;i++)uv.setX(i,.5+.5*Math.sin(tau*uv.getX(i)))
  return g
}

// The tide leaves growth lines across the ribs. Each chime is cradled by
// a fork of gold wire following the two high flutes on either side.
function shellGlaze(){
  const map=texture(256,(c,n)=>{
    c.fillStyle='#fffdfd';c.fillRect(0,0,n,512)
    for(let i=0;i<52;i++){
      const y=10*i+2*Math.sin(i*1.84)
      c.beginPath();c.moveTo(0,y+28)
      c.quadraticCurveTo(128,y-28,256,y+28)
      c.strokeStyle=i%5?'#8475bd2c':'#886eaf50'
      c.lineWidth=i%5?1.4:3;c.stroke()
    }
    c.translate(128,0)
    for(const side of [-1,1]){
      c.save();c.scale(side,1)
      c.beginPath();c.moveTo(0,10)
      c.bezierCurveTo(104,76,34,181,64,285)
      c.bezierCurveTo(83,232,74,141,106,84)
      c.lineWidth=11;c.strokeStyle='#63457e';c.stroke()
      c.lineWidth=5;c.strokeStyle='#ffdfa1';c.stroke()
      for(let j=0;j<5;j++){
        c.beginPath();c.arc(77+j*8,333-j*15,5-j*.46,0,tau)
        c.fillStyle='#9667ac';c.fill()
        c.lineWidth=2;c.stroke()
      }
      c.restore()
    }
    c.beginPath();c.moveTo(0,81);c.lineTo(22,136);c.lineTo(0,208);c.lineTo(-22,136)
    c.closePath();c.fillStyle='#644798';c.fill()
    c.strokeStyle='#ffeeb1';c.lineWidth=5;c.stroke()
    c.beginPath();c.arc(0,136,9,0,tau);c.fillStyle='#ffffff';c.fill()
  },512)
  map.anisotropy=4
  return map
}

function fan(root){
  const surface=new T.MeshStandardMaterial({map:shellGlaze(),vertexColors:true,roughness:.36,metalness:.06})
  surface.onBeforeCompile=shader=>{
    localLights(shader)
    shader.uniforms.tide=current.tide
    shader.vertexShader='varying vec3 leafAt; varying float hollow;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nleafAt=position;hollow=max(0.,-normal.z);')
    shader.fragmentShader='uniform float tide; varying vec3 leafAt; varying float hollow;\n'+film+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float facing=clamp(dot(normal,normalize(vViewPosition)),0.,1.),grazing=1.-facing;
      float swirl=sin(5.*leafAt.x+7.*leafAt.y)*.5+sin(3.*leafAt.y-4.*leafAt.x+1.)*.5;
      vec3 sheen=nacreFilm(facing,1.34+.16*swirl+.12*sin(40.*leafAt.y));
      outgoingLight=outgoingLight*(.6+.72*sheen)+diffuseColor.rgb*sheen*.24+sheen*(.025+.3*grazing*grazing);
      // The hollow of each leaf holds the light of the pearl. It rises to
      // the lip and sinks again as the shell breathes.
      float breath=.75+.25*sin(tide*1.1-3.*leafAt.y);
      outgoingLight+=diffuseColor.rgb*vec3(.62,1.,.92)*hollow*breath*(.34+.5*leafAt.y);
      #include <opaque_fragment>`)
  }
  const leaves=new T.InstancedMesh(scallop(),surface,count)
  const chime=turned([[-1,0,gold],[-.64,.71,0x483970],[-.51,.71,ivory],
    [-.4,.87,0xb6e7ff],[.086,1,0xffffff],[.68,.46,ivory],[1,0]],6)
  const tips=new T.InstancedMesh(chime,opal,count)
  leaves.name='Nacre Court · scallops'
  tips.name='Nacre Court · chimes'
  root.add(leaves,tips)
  const hinge=new T.Object3D(),crystal=new T.Object3D(),color=new T.Color()
  for(const m of [leaves,tips]){
    m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    m.boundingSphere=new T.Sphere(v(0,2.6,0),4.3)
  }
  const settings=[]
  for(let i=0;i<count;i++){
    const a=i*tau/count
    leaves.setColorAt(i,rgb(i%2?0xffbfe8:0x91fffe))
    tips.setColorAt(i,rgb(tints[i%3]))
    settings.push({a,base:v(seat*Math.sin(a),.864,seat*Math.cos(a)),length:3.02-1.06*Math.cos(a)})
  }
  tips.instanceColor.setUsage(T.DynamicDrawUsage)
  // Echo the score already being played, including the player's answers.
  // A resting court doesn't advertise the answer to the next note.
  let last=-1,note=-1,pulse=0
  return (time,open,song,dt)=>{
    const playing=song?.kind==='song'
    const stamp=playing?(song.listen?(song.beat??-1)+1:8+song.index)+16*song.round:-1
    const repaint=last!==stamp||pulse>0
    if(last!==stamp){
      last=stamp
      const tune=playing&&melody[song.round]
      note=tune?(song.listen?tune[song.beat]:tune[tune.length-song.index]):-1
      pulse=note>=0?1:0
    }
    pulse*=Math.exp(-dt*5)
    if(pulse<.002)pulse=0
    for(let i=0;i<count;i++){
      const {a,base,length}=settings[i]
      const shine=note===i%3?pulse:0
      // As the pearl ascends, the leaves retract into their sockets.
      // Keep the full arc inside the swimming lane of the returning rays.
      const rise=length*(.961-.756*open)
      const span=.4+.103*length+.087*open+.056*Math.sin(1.74*time+a*3)+.046*shine
      const pitch=Math.atan2(span,rise),reach=Math.hypot(rise,span)
      const width=.174*(seat+.45*span)
      hinge.position.copy(base)
      hinge.rotation.set(pitch,a,0,'YXZ')
      hinge.scale.set(width,reach,1)
      hinge.updateMatrix()
      leaves.setMatrixAt(i,hinge.matrix)
      crystal.position.set(0,.99,-.042).applyMatrix4(hinge.matrix)
      crystal.quaternion.copy(hinge.quaternion)
      crystal.scale.set(.072,.137,.072).multiplyScalar(1+.49*shine)
      crystal.updateMatrix()
      tips.setMatrixAt(i,crystal.matrix)
      if(repaint)tips.setColorAt(i,color.set(tints[i%3]).multiplyScalar(1+2.9*shine))
    }
    leaves.instanceMatrix.needsUpdate=tips.instanceMatrix.needsUpdate=true
    if(repaint)tips.instanceColor.needsUpdate=true
  }
}

// The ribs of the vault are whelk stems, fluted and wound once around on
// their way up. A thread of light and a gilt wire lie in two of the flutes,
// at the distance from the middle that the stem really has there.
function canopy({main,far,put,solid,roof,metal,lamps,glim}){
  const {x,y,z}=shell,vault=loom(),sockets=[],stems=[]
  const plum=rgb(0x33286f),pale=rgb(0xe9cfe9)
  // Leave a wide southern mouth for the last two pools. A regular
  // hexagon plants a column directly in the path of the swimming school.
  const bearings=[58,98,142,218,262,302]
  for(let k=0;k<6;k++){
    const a=bearings[k]*tau/360,dx=Math.sin(a),dz=Math.cos(a)
    const outside=(r,h)=>v(x+dx*r,y+h,z+dz*r)
    const foot=here(x+5.48*dx,z+5.48*dz)
    const path=[foot,outside(5.52,3.7),outside(5.23,6.41),outside(3.28,8.81),outside(.48,9.65)]
    const stem=fluted(vault,path,[.37,.19,.245,.137,.095],{flutes:6,steps:20,twist:1.15,nacre:.86,glow:.03,
      paint:(t,rib,ink)=>ink.copy(plum).lerp(pale,.04+.62*rib+.2*t).lerp(rgb(k%2?0xff9fae:0x7fe6dc),.42*Math.sin(Math.PI*t)*(.4+.6*rib))})
    stems.push(stem)
    // Three collars of gilt, where one length of shell sits in the next.
    for(const i of [2,6,10])vault.patch(12,2,(u,t,p)=>{
      const at=stem[i](u*tau,t===.5?1.34:1.02);p.copy(at).addScaledVector(stem[i+1](0,0).sub(stem[i](0,0)).normalize(),.12*(t-.5))
    },{color:gilt,nacre:-1,closed:true})
    rod(vault,stem.map((at,i)=>i%2===0&&at(Math.PI/3,1.02)).filter(Boolean),.024,rim,{sides:3,steps:18,nacre:0,glow:1.15})
    rod(vault,stem.map((at,i)=>i%2===0&&at(Math.PI*4/3,1.02)).filter(Boolean),.02,gilt,{sides:3,steps:18})
    const {x:u,y:floor,z:w}=foot
    solid(u,floor-.5,w,.618,7.33)
    far('enamel',roof,u,floor+.36,w,.58,.94,.58)
    far('giltPost',metal,u,floor+.86,w,.618,.083,.618)
    put('giltPost',metal,u,floor+.091,w,.596,.101,.596)
    for(let i=0;i<8;i++){
      const b=i*tau/8
      put('gem',i%2?0x76d8d0:0xd3a9d7,u+.571*Math.sin(b),floor+.489,w+.571*Math.cos(b),.094,.351,.057,0,b)
      if(i%2===0)put('bud',ivory,u+.616*Math.sin(b),floor+.489,w+.616*Math.cos(b),.039,.059,.039,0,b)
    }
    const anchor=path[3]
    sockets.push(anchor)
    const h=anchor.y-2.68
    far('bud',metal,anchor.x,anchor.y,anchor.z,.174,.186,.174)
    far('copper',metal,anchor.x,h+1.34,anchor.z,.028,2.77,.028)
    far('giltPost',metal,anchor.x,h,anchor.z,.158,.118,.158)
    far('gem',rim,anchor.x,h-.31,anchor.z,.192,.467,.192,0,0,0,true)
    for(const j of [0,1]){
      put('bud',j?ivory:metal,anchor.x,h+.32+j*.175,anchor.z,j?.057:.086)
      const b=a+Math.PI*j
      put('leaf',metal,anchor.x+.117*Math.cos(b),h-.148,anchor.z-.117*Math.sin(b),.055,.236,.055,0,b,.373)
    }
    lamps.light(anchor.x,h-.31,anchor.z,1.93,rim,.33)
  }
  // A canopy of six swags, suspended from the lantern shackles.
  for(let k=0;k<6;k++){
    const left=sockets[k],right=sockets[(k+1)%6]
    const path=new T.QuadraticBezierCurve3(left,left.clone().lerp(right,.5).add(v(0,-1.235,0)),right)
    rod(vault,path.getPoints(6),.014,rim,{sides:3,steps:10,nacre:0,glow:1})
    for(let i=1;i<10;i++){
      const p=path.getPoint(i/10),r=i===5?.097:i%2?.049:.036
      put(i%2?'bud':'gem',i%2?0xffdeb1:rim,p.x,p.y,p.z,r,i%2?r:1.87*r,r,0,0,0,true)
    }
    // Each bay closes with a scallop of gilt wire and panes of sea glass.
    // Its foot is a pointed arch, its ribs meet under the crown.
    const [near,far]=[stems[k],stems[(k+1)%6]],wide=k===2||k===5?1.5:1
    const web=(u,t)=>{
      const i=11+9*t,a=Math.floor(i),f=Math.min(1,i-a),at=stem=>stem[a](0,0).lerp(stem[Math.min(20,a+1)](0,0),f)
      const p=at(near).lerp(at(far),u),d=p.clone().sub(shell).setY(0),bow=Math.sin(Math.PI*u)
      // Push the middle of the bay out, so that the vault stays round.
      return p.addScaledVector(d,bow*(1-t)*.17*wide).add(v(0,bow*(.62*(1-t)**2+.1),0))
    }
    for(const t of [0,.09,.52])rod(vault,Array.from({length:7},(_,i)=>web(i/6,t)),t?.016:.032,gilt,{sides:3,steps:8})
    for(let j=1;j<6;j++)rod(vault,[web(j/6,0),web(.5+(j/6-.5)*.96,.34),web(.5+(j/6-.5)*.8,.7),web(.5+(j/6-.5)*.5,1)],.017,gilt,{sides:3,steps:5})
    glim.sheet(shine.glass,6,5,(u,t,p)=>p.copy(web(u,.09+.91*t)),{color:k%2?0x9af5ea:0xffb6c9,strength:.62,phase:6})
    for(let j=1;j<6;j++){
      const p=web(j/6,0)
      put('bud',j===3?rim:ivory,p.x,p.y-.05,p.z,j===3?.085:.05,j===3?.12:.055,j===3?.085:.05,0,0,0,true)
    }
  }
  mesh(main,vault.build(),reefSkin()).name='Nacre Court · vault'
  far('lustre',0x6d5ab3,x,y+9.95,z,1.27,.71,1.27)
  far('giltPost',metal,x,y+10.55,z,.824,.163,.824)
  far('gem',rim,x,y+11.83,z,.65,1.87,.65,0,0,0,true)
  for(let i=0;i<6;i++){
    const a=i*tau/6
    far('spike',metal,x+.564*Math.sin(a),y+10.923,z+.564*Math.cos(a),.16,.87,.16,-.236,a)
  }
  lamps.light(x,y+11.7,z,5.66,rim,.59)
}

// Sea fans grow from the planted verge. Use the stamped road and activity
// clearances and an independent seed to preserve the street layout.
function reef({city,stone,street,free,glow,put}){
  const rnd=random(443015)
  for(let k=0;k<23;k++){
    for(let j=0;j<10;j++){
      const a=(k+rnd()*.56)*tau/23,d=9+rnd()*18
      const foot=here(city.x+Math.sin(a)*d,city.z+Math.cos(a)*d)
      const {x,z}=foot
      if(street(x,z)<1.28||!free(x,z,1.06))continue
      const scale=.55+.52*rnd(),angle=a+.95*(rnd()-.5),dx=Math.cos(angle),dz=-Math.sin(angle)
      const point=(w,h,b)=>foot.clone().add(v(w*dx-b*dz,h,w*dz+b*dx).multiplyScalar(scale))
      const color=rgb([0xe378aa,0x56ccdc,0xbc81dc,0xff8494][k%4])
      const strand=(origin,end,r)=>{
        const knee=origin.clone().lerp(end,.5)
        knee.y+=.083*scale
        stone.adopt(sweep([origin,knee,end],[r,.79*r,.024*scale],.86,6,4,
          f=>color.clone().lerp(rgb(0xffeab9),.62*f*f)),{nacre:.3,glow:.1,tier:1})
        glow('gem',k%2?0xffe3ba:rim,end.x,end.y,end.z,.036,.057,.036)
        return knee
      }
      const stem=point(0,.26,0)
      strand(point(0,-.11,0),stem,.16*scale)
      // Small oyster nests share the branch roots, tucked under the
      // coral instead of scattered across the paving and post route.
      if(k%2===0){
        for(const side of [-1,1]){
          const p=point(.33*side,0,.12),h=here(p.x,p.z).y
          put('rock',0x533668,p.x,h+.051*scale,p.z,.249*scale,.17*scale,.224*scale,0,angle)
          for(let i=0;i<6;i++){
            const a=i*tau/6+angle
            put('leaf',i%2?0x6bdcde:0xe1aada,p.x+.128*scale*Math.sin(a),h+.172*scale,
              p.z+.128*scale*Math.cos(a),.094*scale,.178*scale,.042*scale,.87,a)
          }
          glow('bud',side>0?rim:0xffd1bb,p.x,h+.22*scale,p.z,.104*scale)
        }
      }
      for(const side of [-1,1]){
        const knee=strand(stem,point(.61*side,.714+.32*rnd(),.13),.081*scale)
        strand(knee,point(.23*side,1.01+.19*rnd(),-.11),.061*scale)
        strand(knee,point(.66*side,.61,.25),.057*scale)
      }
      break
    }
  }
}

// Both pivots, the collet and the light pointer turn as a single casting.
// The pointer makes the front of a mirror legible even when seen edge-on.
function casting(){
  const parts=[new T.TorusGeometry(.47,.025,5,32)]
  for(const side of [-1,1]){
    parts.push(new T.CylinderGeometry(.059,.059,.194,10).translate(0,.703*side,0))
    parts.push(new T.CylinderGeometry(.067,.067,.323,8).rotateZ(half).translate(.61*side,0,0))
    parts.push(new T.CylinderGeometry(.038,.058,.159,8).rotateZ(half*side).translate(.391*side,0,0))
  }
  parts.push(new T.BoxGeometry(.06,.044,.337).translate(0,-.762,.157))
  parts.push(new T.ConeGeometry(.097,.208,4).rotateX(half).translate(0,-.762,.397))
  return mergeGeometries(parts)
}

function lens({main,far,put,solid,metal,roof,stone,glim},{p,target},i,index){
  const {x,y,z}=p
  const dir=v(shell.x-x,0,shell.z-z),angle=Math.atan2(dir.x,dir.z)
  solid(x,y-.22,z,.62,2.46)
  // Seat the turntable just below the lowest point on the rotating hoop.
  far('limestone',0x69589e,x,y+.445,z,.538,1.41,.538)
  for(const h of [.13,.37,1.11])far('giltPost',metal,x,y+h,z,.609,.074,.609)
  far('enamel',roof,x,y+1.17,z,.443,.136,.443)
  far('giltPost',metal,x,y+1.26,z,.266,.087,.266)
  far('giltPost',gold,x,y+1.303,z,.124,.1,.124)
  for(let j=0;j<12;j++){
    const a=tau*j/12,dx=Math.sin(a),dz=Math.cos(a)
    put('gem',j%3?metal:tints[i],x+.521*dx,y+.739,z+.521*dz,.075,.345,.071,0,a,0,!(j%3))
    const b=a+angle
    put('gem',j===0?tints[i]:ivory,x+.526*Math.sin(b),y+1.154,z+.526*Math.cos(b),
      j%3?.018:.043,.024,j%3?.036:.078,0,b,0,j===0)
  }
  // A calyx of small valves carries the turntable, and what the crystal
  // gathers from the evening dances on the ground around it.
  for(let j=0;j<8;j++){
    const a=j*tau/8+angle
    valve(stone,frame(x+.5*Math.sin(a),y+.42,z+.5*Math.cos(a),a,1,.26),{w:.25,h:.62,flutes:4,rows:3,dish:.1,hue:j%2?tints[i]:0xe2d0ff,tier:1})
  }
  glim.sheet(shine.web,5,5,(u,t,q)=>{
    const X=x+(u-.5)*4.2,Z=z+(t-.5)*4.2;q.set(X,here(X,Z).y+.036,Z)
  },{color:tints[i],strength:.44})
  const axis=joint(main,x,y+2.11,z)
  axis.name='Pearlveil · '+prisms[i].name
  mesh(axis,'hoop',gold,0,0,0,.778,.778,.879)
  mesh(axis,index,metal).name='Prism · brass index'
  const crystal=latitudes(6,8,(t,a)=>{
    const r=.37*Math.sin(Math.PI*t)
    return [v(r*Math.sin(a),1.376*(t-.5),r*Math.cos(a)),
      rgb(tints[i]).lerp(rgb(ivory),.19+.19*Math.cos(3*a)+.33*t)]
  })
  const glass=new T.MeshStandardMaterial({vertexColors:true,flatShading:true,
    roughness:.17,metalness:.24,emissive:tints[i],emissiveIntensity:.4})
  // Every facet splits the light a little differently as Nyx walks around.
  glass.onBeforeCompile=shader=>{
    localLights(shader)
    shader.fragmentShader=film+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float facing=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
      vec3 split=nacreFilm(facing,2.1);
      outgoingLight=outgoingLight*(.72+.5*split)+split*(.05+.5*pow(1.-facing,2.));
      #include <opaque_fragment>`)
  }
  mesh(axis,crystal,glass).name='Prism · cut glass'
  const ray=mesh(axis,'post',new T.MeshBasicMaterial({color:tints[i],transparent:true,
    blending:T.AdditiveBlending,depthWrite:false}),0,0,0,.042,1,.042)
  ray.visible=false
  return {axis,ray,glass,i,target,angle,range:dir.length()}
}

// Six enamel clasps ride each wire. Keep their widest part close to the
// centreline so the two orbits can pass one another at the low tide.
function pearlOrbit(color){
  const wire=turned([[-.022,1,color],[0,1.015,color],[.022,1,color],
    [0,.985,ivory],[-.022,1]],48).rotateX(half)
  const clasp=turned([[-.086,0,gold],[-.036,.026,0x514689],[-.019,.026,color],
    [.019,.026,0x514689],[.036,.026,gold],[.086,0]],6)
    .scale(1,1,2.25).translate(1,0,0)
  const parts=[wire]
  for(let i=0;i<6;i++)parts.push(clasp.clone().rotateZ(i*tau/6))
  return mergeGeometries(parts)
}

// What the tide leaves in the court: rings that run from Nyx's feet through
// the inlaid compass, threads of water from the crown, dust in the light.
function tideCourt({stone,glim}){
  const {x,y,z}=shell
  glim.sheet(shine.ripple,40,4,(u,t,p)=>{
    const a=u*tau,r=2.9+3.12*t,X=x+r*Math.sin(a),Z=z+r*Math.cos(a)
    p.set(X,here(X,Z).y+.024,Z)
  })
  const crown=[]
  for(let k=0;k<=24;k++)crown.push(v(x+2.62*Math.sin(k*tau/24),y+8.06,z+2.62*Math.cos(k*tau/24)))
  rod(stone,crown,.045,gilt,{sides:5,steps:24})
  for(let k=0;k<18;k++){
    const a=(k+.5)*tau/18,s=Math.sin(a),c=Math.cos(a)
    for(const turn of k%3?[0]:[0,half])glim.sheet(shine.thread,1,6,(u,t,p)=>{
      const w=(u-.5)*(.045+.05*t);p.set(x+2.62*s+w*Math.cos(a+turn),y+8.04-7.1*t,z+2.62*c-w*Math.sin(a+turn))
    },{color:k%3===1?0xffc4cf:0xa9fff2,strength:.62,phase:k*.37})
    // A frieze of valves around the plinth, each with its pearl.
    valve(stone,frame(x+2.79*s,y+.06,z+2.79*c,a,1,-.04),{w:.4,h:.44,flutes:5,rows:3,dish:.09,hue:k%2?0xffc3cd:0x9feae0,tier:1})
  }
  // Moonlight leans in between the ribs on three sides.
  for(const [a,r,w,hue,strength] of [[.35,4.3,1.5,0xbdfff2,.34],[2.7,4.1,1.7,0xffd9c0,.32],[4.4,4.5,1.4,0xdcc6ff,.36],[5.6,1.4,2.2,0xc9fff4,.24]])
    glim.shaft(v(x+.5*Math.sin(a),y+9.2,z+.5*Math.cos(a)),v(x+r*Math.sin(a),y+(r<2?1:.05),z+r*Math.cos(a)),.5,w,{color:hue,strength})
}

export function nacreCourt(ctx){
  const {main,far,metal,roof,solid,updates}=ctx
  const {x,y,z}=shell,root=joint(main,x,y,z)
  root.name='Pearlveil · The nursery'
  ctx.dwellings=[]
  ctx.stone??=loom();ctx.glim??=glimmer()
  solid(x,y-.7,z,2.75,5.77)
  far('limestone',0x626aa6,x,y-.28,z,2.79,1.38,2.79)
  far('enamel',roof,x,y+.514,z,2.453,.408,2.453)
  for(const r of [2.82,2.48,2.14])far('giltPost',metal,x,y+1.82-r*.5,z,r,.14,r)
  far('enamel',0x36bcbe,x,y+.77,z,2.43,.14,2.43)
  medallion(root,2,0,.848,0,2.37)
  for(let k=0;k<count;k++){
    const a=tau*k/count
    far('bud',metal,x+seat*Math.sin(a),y+.859,z+seat*Math.cos(a),.158,.103,.158)
  }
  const pearl=joint(root,0,3.23,0)
  const pearlSkin=new T.MeshStandardMaterial({color:0xe6e2ee,roughness:.24,metalness:.04,emissive:0x2c2552})
  pearlSkin.onBeforeCompile=shader=>{
    localLights(shader)
    shader.uniforms.tide=current.tide
    shader.vertexShader='varying vec3 shellNormal;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nshellNormal=normal;')
    shader.fragmentShader='uniform float tide; varying vec3 shellNormal;\n'+film+shader.fragmentShader.replace('#include <opaque_fragment>',`
      // The plates of a great pearl are never even. Their edges wander over
      // it like the lines on a map, and each terrace has its own colour.
      vec3 q=shellNormal;
      float drift=sin(3.1*q.x+1.7*q.z+.11*tide)+sin(2.6*q.y-2.2*q.x+.09*tide)+.6*sin(5.3*q.z+3.7*q.y);
      float facing=clamp(dot(normal,normalize(vViewPosition)),0.,1.),rim=1.-facing;
      float lines=sin(26.*q.y+5.*drift);
      vec3 orient=nacreFilm(facing,1.42+.13*drift+.018*lines);
      vec3 body=mix(vec3(.46,.93,.88),vec3(1.,.72,.78),.5+.5*sin(1.3*drift+2.4*q.y));
      outgoingLight=outgoingLight*(.5+.75*orient)*mix(vec3(1.),body,.45);
      // A light sleeps in the middle. It shows through where the shell faces
      // the eye, and grazing light runs around the edge.
      float asleep=.82+.18*sin(tide*.9);
      outgoingLight+=body*(.2+.3*facing*facing)*asleep;
      outgoingLight+=orient*(.06+.52*pow(rim,2.2))+vec3(.24,.8,.72)*.42*pow(rim,4.);
      #include <opaque_fragment>`)
  }
  mesh(pearl,new T.SphereGeometry(1.44,40,26),pearlSkin)
  const glow=halo(pearl,0,0,0,8,0x53ffea,.33)
  const halos=[ivory,rim].map((col,i)=>{
    const orbit=mesh(pearl,pearlOrbit(col),opal)
    orbit.name='Nacre Court · pearl orbit'
    orbit.rotation.set(1.03,i*1.5,.4)
    return orbit
  })
  const animate=fan(root)
  animate(0,0,null,0)
  canopy(ctx)
  reef(ctx)
  glassLanding(ctx)
  rayPools(ctx)
  tideCourt(ctx)
  const index=casting()
  const nodes=prisms.map((prism,i)=>lens(ctx,prism,i,index))
  let last,opening=0
  updates.push((t,cam,s)=>{
    const first=last===undefined,dt=first?0:t-last
    last=t
    const {stage,panel,prisms}=s.voyage
    const targetHeight=stage>=10?1:0
    opening=first?targetHeight:T.MathUtils.damp(opening,targetHeight,2.7,dt)
    pearl.position.y=3.23+1.82*opening+.18*Math.sin(1.737*t)
    pearl.rotation.y=t*.42
    glow.material.opacity=.28+.08*Math.sin(t*2.3)+.27*opening
    for(let i=0;i<2;i++){
      const r=T.MathUtils.lerp(1.586+.106*i,2.01+.28*i,opening)
      halos[i].scale.set(r,r,.55)
      halos[i].rotation.z=.4+(i?-.26:.31)*t
    }
    animate(t,opening,panel,dt)
    for(const {axis,ray,glass,i,target,angle,range} of nodes){
      const shift=prisms[i]-target
      const aim=angle+shift*half,a=aim-axis.rotation.y
      axis.rotation.y=first?aim:axis.rotation.y+Math.atan2(Math.sin(a),Math.cos(a))*(1-Math.exp(-11*dt))
      ray.visible=stage>=7
      // Extend only as the beam lines up. A quarter turn must not sweep a
      // full-length shaft of light across the streets and through houses.
      const focus=smooth(Math.cos(axis.rotation.y-angle),.988,.9998)
      glass.emissiveIntensity=ray.visible ? .54+.38*focus+.072*Math.sin(t*2.4+i) : .28
      const dy=pearl.position.y+y-axis.position.y,span=T.MathUtils.lerp(2.42,range,focus)
      ray.scale.y=Math.hypot(dy*span/range,span)
      ray.rotation.x=Math.atan2(range,dy)
      ray.position.set(0,dy*span/(2*range),span*.5)
      ray.material.opacity=(.33+.46*focus)*(.882+.11*Math.sin(t*3+i))
    }
  })
}
