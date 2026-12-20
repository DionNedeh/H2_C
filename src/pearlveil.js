import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {v,tau} from './motion.js'
import {here} from './land.js'
import {mesh,joint,halo,lit,texture,rgb,sweep,random} from './art.js'
import {turned,opal} from './turnery.js'
import {latitudes} from './groom.js'
import {shell,prisms} from './almanac.js'
import {melody} from './voyage.js'
import {localLights} from './lamplight.js'
import {medallion} from './inlay.js'
import {rayPools} from './ray-pools.js'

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
  const g=latitudes(16,32,(t,a)=>{
    const u=Math.sin(a),front=Math.cos(a),spread=Math.pow(Math.sin(Math.PI*t),.48)
    const rib=.5+.5*Math.cos(4*Math.PI*u)
    const lip=smooth(t,.78,1)
    const width=(.81+.31*t)*spread
    const curl=spread*(.071*u*u+.029*front*Math.cos(4*Math.PI*u))-.05*lip
    const shell=rgb(0x3a3b8b).lerp(rgb(0xe7c3ff),.61*spread+.21*rib)
      .lerp(rgb(0xffead6),.86*lip+.3*smooth(Math.abs(u),.85,1)*(1-lip))
    shell.multiplyScalar(.74+.36*rib+.27*(1-Math.abs(u)))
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
  const surface=new T.MeshStandardMaterial({map:shellGlaze(),vertexColors:true,roughness:.33,metalness:.22})
  surface.onBeforeCompile=shader=>{
    localLights(shader)
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float grazing=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
      outgoingLight+=diffuseColor.rgb*.19+
        (.17+.14*cos(vec3(.7,3.5,5.)+7.*grazing))*grazing;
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

// Follow a real row of vertices along the rib. A fixed offset from the
// centre line would detach the light strip where the arch narrows.
function canopy({main,far,put,solid,roof,metal,lamps}){
  const {x,y,z}=shell,arches=[],veins=[],sockets=[]
  // Leave a wide southern mouth for the last two pools. A regular
  // hexagon plants a column directly in the path of the swimming school.
  const bearings=[58,98,142,218,262,302]
  for(let k=0;k<6;k++){
    const a=bearings[k]*tau/360,dx=Math.sin(a),dz=Math.cos(a)
    const outside=(r,h)=>v(x+dx*r,y+h,z+dz*r)
    const foot=here(x+5.48*dx,z+5.48*dz)
    const path=[foot,outside(5.52,3.7),outside(5.23,6.41),outside(3.28,8.81),outside(.48,9.65)]
    const rib=sweep(path,[.37,.169,.24,.127,.095],.83,12,28,
      (t,b)=>rgb(0x5a7ba8).lerp(rgb(0xd7ffff),.38+.27*Math.cos(3*b)+.24*t))
    arches.push(rib)
    const edge=[]
    for(let i=0;i<=28;i++)edge.push(v().fromBufferAttribute(rib.attributes.position,i*12+2*k))
    veins.push(new T.TubeGeometry(new T.CatmullRomCurve3(edge),32,.025,5))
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
    veins.push(new T.TubeGeometry(path,14,.014,4))
    for(let i=1;i<10;i++){
      const p=path.getPoint(i/10),r=i===5?.097:i%2?.049:.036
      put(i%2?'bud':'gem',i%2?0xffdeb1:rim,p.x,p.y,p.z,r,i%2?r:1.87*r,r,0,0,0,true)
    }
  }
  const skin=new T.MeshStandardMaterial({vertexColors:true,metalness:.32,roughness:.3})
  skin.onBeforeCompile=localLights
  mesh(main,mergeGeometries(arches),skin).name='Nacre Court · vault'
  mesh(main,mergeGeometries(veins),lit(rim)).name='Nacre Court · lantern necklaces'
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
function reef({city,close,street,free,glow,put}){
  const parts=[],rnd=random(443015)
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
        parts.push(sweep([origin,knee,end],[r,.79*r,.024*scale],.86,6,4,
          f=>color.clone().lerp(rgb(0xffeab9),.62*f*f)))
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
  if(!parts.length)return
  const coral=new T.MeshLambertMaterial({vertexColors:true,emissive:0x150919})
  coral.onBeforeCompile=localLights
  mesh(close,mergeGeometries(parts),coral).name='Pearlveil · sea fans'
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

function lens({main,far,put,solid,metal,roof},{p,target},i,frame){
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
  const axis=joint(main,x,y+2.11,z)
  axis.name='Pearlveil · '+prisms[i].name
  mesh(axis,'hoop',gold,0,0,0,.778,.778,.879)
  mesh(axis,frame,metal).name='Prism · brass index'
  const crystal=latitudes(6,8,(t,a)=>{
    const r=.37*Math.sin(Math.PI*t)
    return [v(r*Math.sin(a),1.376*(t-.5),r*Math.cos(a)),
      rgb(tints[i]).lerp(rgb(ivory),.19+.19*Math.cos(3*a)+.33*t)]
  })
  const glass=new T.MeshStandardMaterial({vertexColors:true,flatShading:true,
    roughness:.17,metalness:.24,emissive:tints[i],emissiveIntensity:.4})
  glass.onBeforeCompile=localLights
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

export function nacreCourt(ctx){
  const {main,far,metal,roof,solid,updates}=ctx
  const {x,y,z}=shell,root=joint(main,x,y,z)
  root.name='Pearlveil · The nursery'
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
  const pearlSkin=new T.MeshStandardMaterial({color:0x95ebe1,roughness:.21,metalness:.24,emissive:0x493279})
  pearlSkin.onBeforeCompile=shader=>{
    localLights(shader)
    shader.vertexShader='varying vec3 shellNormal;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nshellNormal=normal;')
    shader.fragmentShader='varying vec3 shellNormal;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float nacre=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
      float seam=sin(6.*shellNormal.x+2.7*shellNormal.y)*.27+.28*shellNormal.z;
      vec3 bands=.5+.5*cos((nacre+.16*seam)*8.+vec3(.9,2.8,4.4));
      float silk=sin(49.*shellNormal.y+7.*seam);
      outgoingLight+=bands*(.48*pow(nacre,.85)+.042*silk);
      outgoingLight+=vec3(.14,.73,.64)*pow(nacre,3.);
      #include <opaque_fragment>`)
  }
  mesh(pearl,new T.SphereGeometry(1.44,48,32),pearlSkin)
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
  const frame=casting()
  const nodes=prisms.map((prism,i)=>lens(ctx,prism,i,frame))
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
