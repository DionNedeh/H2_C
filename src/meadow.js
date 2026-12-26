import {tau,obstacles} from './motion.js'
import * as T from 'three'
import {random,mesh,rgb,joint,sharpStops} from './art.js'
import {elevation,shore} from './land.js'
import {tileSurface} from './visibility.js'
import {MeshRows} from './mesh-data.js'
import {moorings} from './vesper.js'
import {founded,contactReach,contactShade} from './terrain.js'
import {dusk} from './lanterns.js'
import {stirSource,gustSource,intoLeaf,windy,gale,windHeading} from './wind.js'

const clock={value:0}
// Field blades share the wind of the whole garden, and part around Nyx. Anchor
// the root and bend only the upper half of each blade. A gust turns the blades
// over, so a paler wave runs across the lawn with it. The band nearest a path
// stays short and thin. Blades with a reach sink into their turf over the last
// part of it, so that the patches beyond can be left out without one being
// seen to go.
function blades(reach){
  const m=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true})
  m.customProgramCacheKey=()=>reach?'lawn':'meadow'
  m.onBeforeCompile=shader=>{
    windy(shader)
    if(reach)shader.uniforms.reach=reach
    shader.vertexShader=`attribute float bend;${reach?'uniform float reach;':''}\n`+stirSource+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec2 blown=breeze(position.xz,bend);
      vec3 shove=(vec3(blown.x,-.3*length(blown),blown.y)*2.1+stir(position,1.))*bend;
      transformed+=shove;
      vColor.rgb*=1.+bend*2.3*length(blown);
      ${reach?'transformed.y-=.45*smoothstep(.72*reach,reach,distance(transformed,cameraPosition));':''}
    `)
  }
  return m
}
// The blades are unlit, so each tuft takes the tint of the ground pools it
// stands in: the shade below a tree and the glow at the foot of a lamp.
// Lamplight is greyed a little, as grass returns less of it than stone, and
// it catches the root far less than the blade above.
const gloom=rgb(dusk),lampLift=1.6,lampGrey=.3,lampShare=[.15,.62]
// The ground of an isle keeps lamplight of its own, which reaches well beyond
// the pool drawn at a lamp's foot. A tuft there takes this much of it
// instead, up to what the pool gave at the foot.
const lampGain=.9,lampMost=.41
// A pool thins towards its rim as the disc it is drawn with.
const spread=q=>{
  let i=0
  while(q>sharpStops[i+1][0])i++
  const [a,u]=sharpStops[i],[b,w]=sharpStops[i+1]
  return u+(w-u)*(q-a)/(b-a)
}
// The lawn of each isle, its ground and its blades in one place. The ground
// lies in drifts of deep and pale turf, with one cast for its shaded roots
// and another for its sunlit tips. The blades have a root, both ends of the
// tip range and a rarer seed head. The tips stay within half as much again
// as the sunlit lawn they grow from.
export const lawns=[
  {deep:0x3f5c4c,pale:0x7aa85a,shaded:[.7,1,1.36],sunlit:[1.12,1.1,.86],
    root:0x22372a,shy:0x446a41,bold:0x64884d,seed:0xb9783f},
  {deep:0x2a5250,pale:0x43866c,shaded:[.82,.86,1.08],sunlit:[1.08,1.1,.93],
    root:0x10303c,shy:0x236e70,bold:0x3c8c87,seed:0x8672c4}
]

function sward(){
  const pos=new MeshRows(3),tint=new MeshRows(3),bend=new MeshRows(1),sites=[]
  const shade=new T.Color(),sun=new T.Color()
  let paint
  function vertex(x,y,z,col,f){
    pos.push(x,y,z);tint.push(col.r,col.g,col.b);bend.push(f)
  }
  function tuft(rnd,x,z,height,low,tip,count){
    shade.copy(low).lerp(tip,.32);sun.copy(low).lerp(tip,.62)
    sites.push([x,z,bend.length,count*5])
    for(let j=0;j<count;j++){
      const a=j*2.4+rnd()*.35,c=Math.cos(a),s=Math.sin(a),h=height*(.51+.867*rnd())
      const r=.021+.176*rnd(),aX=x+r*c,aZ=z+r*s,y=elevation(aX,aZ)-.035,w=.011+rnd()*.023
      const curl=(.19+.86*rnd())*h,lift=h*(.87+.26*rnd())
      vertex(aX+w*s,y,aZ-w*c,low,0);vertex(aX-w*s,y,aZ+w*c,low,0)
      vertex(aX+.79*w*s+curl*.26*c,y+h*.681,aZ-.79*w*c+curl*.26*s,s>c?sun:shade,h*.29)
      vertex(aX-.79*w*s+curl*.26*c,y+h*.67,aZ+.79*w*c+curl*.26*s,s>c?shade:sun,h*.29)
      vertex(aX+curl*c,y+lift,aZ+curl*s,tip,h)
    }
  }
  function grow(parent,size,reach,thin){
    const field=new T.BufferGeometry(),n=bend.length
    field.setAttribute('position',new T.BufferAttribute(pos.take(),3))
    field.setAttribute('color',paint=new T.BufferAttribute(tint.take(),3))
    field.setAttribute('bend',new T.BufferAttribute(bend.take(),1))
    // Five corners and three faces per blade. The island lawns fit in
    // 16 bits, the meadow needs 32. Write the final index directly.
    const ids=new (n>65535?Uint32Array:Uint16Array)(n/5*9)
    for(let i=0,j=0;i<n;i+=5){
      ids[j++]=i;ids[j++]=i+1;ids[j++]=i+2
      ids[j++]=i+2;ids[j++]=i+1;ids[j++]=i+3
      ids[j++]=i+2;ids[j++]=i+3;ids[j++]=i+4
    }
    field.setIndex(new T.BufferAttribute(ids,1))
    return tileSurface(mesh(parent,field,blades(reach)),size,.4,null,reach,thin)
  }
  // The lantern field hands out its pools once they are laid, each with the
  // axes it is measured along. Given the lamplight of the ground and its
  // colour, a tuft takes its glow from that and only shade from the pools,
  // which lies over the glow as it does on the ground. Vesper also shades
  // its ground around foundations, and the tufts beside them lose as much
  // light as that ground does.
  function settle(pools,{lampAt,lampTint,solids=[]}){
    const a=paint.array,greyed=c=>c.lerp(new T.Color().setScalar(.2126*c.r+.7152*c.g+.0722*c.b),lampGrey)
    const cast=pools.map(({tint,strength})=>{
      const lit=tint.r+tint.g+tint.b>.3
      return {c:lit?greyed(tint.clone()):tint,lit,strength:lit?Math.min(1,strength*lampLift):strength}
    })
    const ember=lampAt&&greyed(rgb(lampTint))
    const feet=solids.filter(founded).map(({x,z,r})=>({x,z,r,reach:contactReach(r)**2}))
    function wash(first,count,{r,g,b},alpha,lit){
      for(let i=first;i<first+count;i++){
        const k=lit?lampShare[+(i%5>1)]:1,at=i*3
        a[at]+=(r*k-a[at])*alpha;a[at+1]+=(g*k-a[at+1])*alpha;a[at+2]+=(b*k-a[at+2])*alpha
      }
    }
    for(let i=0;i<sites.length;i++){
      const [x,z,first,count]=sites[i]
      for(let j=0;j<feet.length;j++){
        const foot=feet[j],dx=x-foot.x,dz=z-foot.z,d=dx*dx+dz*dz
        if(d<foot.reach)wash(first,count,gloom,1-contactShade(Math.sqrt(d),foot.r))
      }
      const lamp=lampAt?.(x,z)
      if(lamp)wash(first,count,ember,Math.min(lampMost,lampGain*lamp),true)
      for(let j=0;j<pools.length;j++){
        const pool=pools[j],dx=x-pool.x,dz=z-pool.z
        if(dx*dx+dz*dz>pool.reach)continue
        const {across,along}=pool,{c,lit,strength}=cast[j]
        if(lit&&lampAt)continue
        const q=(dx*across[0]+dz*across[1])**2+(dx*along[0]+dz*along[1])**2
        if(q<1)wash(first,count,c,strength*spread(Math.sqrt(q)),lit)
      }
    }
    paint.needsUpdate=true
    sites.length=0
  }
  return {tuft,grow,settle}
}

export function meadow(scene,roadAt,lamps){
  const rnd=random(8701),turf=sward(),low=rgb(0x122e39)
  function tuft(rnd,x,z,d){
    const height=(.109+rnd()*.315)*Math.min(1,d+.32)
    const tip=rgb(0x276067).lerp(rgb(0x9cbe82),.47+.42*Math.sin(x*2.714+z*1.23))
    if(rnd()<.16)tip.set(0xa382cc)
    turf.tuft(rnd,x,z,height,low,tip,d<1.6?10:6)
  }
  for(let i=0;i<8840;i++){
    const x=rnd()*82-34,z=rnd()*87-70,d=roadAt(x,z),base=elevation(x,z)
    if(base<-.08||shore(x,z)>.923||d<.06||d>3&&rnd()<.52)continue
    tuft(rnd,x,z,d)
  }
  // The banks, the hills and the last strip above the tide lie outside that
  // field. Sow them from another stream, so that no earlier tuft moves, and
  // keep the inlaid dial of each berth clear.
  const shoreRnd=random(8702)
  for(let i=0;i<7300;i++){
    const x=shoreRnd()*118-61,z=shoreRnd()*110-84,s=shore(x,z)
    if(s>.985||s<=.923&&x>-34&&x<48&&z>-70&&z<17)continue
    const d=roadAt(x,z),base=elevation(x,z)
    if(base<-.08||d<.06||moorings.some(([u,w])=>Math.hypot(x-u,z-w)<2.9)||d>3&&shoreRnd()<.52)continue
    tuft(shoreRnd,x,z,d)
  }
  // Past thirty-odd metres a blade is a third of a pixel wide, and every
  // other one is enough.
  const cull=turf.grow(scene,7,undefined,{from:32,keep:v=>Math.floor(v/5)%2===0})
  // Flutter individual blossom petals below the wisteria.
  const g=new T.PlaneGeometry(1,1,3,3),p=g.attributes.position,colors=[]
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i)
    p.setXYZ(i,x*(1-2.3*y*y+.44*y),1.84*y,.88*x*x+.46*y*y)
    const tint=rgb(0xc676c1).lerp(rgb(0xffedde),.5+y).multiplyScalar(.91+.36*x*x)
    colors.push(tint.r,tint.g,tint.b)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.computeVertexNormals()
  const m=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true})
  m.onBeforeCompile=shader=>{
    shader.uniforms.wind=clock
    shader.uniforms.gale=gale
    shader.vertexShader='uniform float wind;\n'+gustSource+intoLeaf+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float phase=instanceMatrix[3].z+wind*1.87;
      float h=1.-fract(wind*.107+instanceMatrix[3].x*.689);
      // Each was let go when this one's gust reached its branch, or hung on
      // through a lull and comes down small and late.
      float gust=gustThen(instanceMatrix[3].xz,wind-(1.-h)/.107);
      transformed*=smoothstep(0.,.058,h)*(1.-smoothstep(.89,1.,h))*mix(.72,1.2,smoothstep(.08,.45,gust));
      // One that sails right past the lens would hide what is behind it.
      transformed*=smoothstep(.8,2.6,distance(instanceMatrix[3].xyz+vec3(0.,h*3.,0.)-h*vec3(${windHeading[0]},0.,${windHeading[1]})*(1.4+2.4*gust),cameraPosition));
      float pitch=1.3*sin(phase*1.54)+.61;
      transformed.yz=mat2(cos(pitch),sin(pitch),-sin(pitch),cos(pitch))*transformed.yz;
      transformed.xz=mat2(cos(phase),sin(phase),-sin(phase),cos(phase))*transformed.xz;
      vec2 sail=vec2(${windHeading})*(1.4+2.4*gust);
      vec3 drift=vec3(.34*sin(phase*.62),0.,.2*cos(phase));
      // It comes down wind of its tree, and lands where it always has.
      drift.xz-=h*sail;
      transformed+=intoLeaf(instanceMatrix,drift);
      transformed.y+=h*125.;
    `)
  }
  const petals=new T.InstancedMesh(g,m,315),part=new T.Object3D()
  for(let i=0;i<315;i++){
    const x=10*rnd()-5,z=21*rnd()-11
    part.position.set(x,elevation(x,z)+.083,z);part.rotation.y=rnd()*tau;part.scale.setScalar(.023+rnd()*.022)
    part.updateMatrix();petals.setMatrixAt(i,part.matrix)
    petals.setColorAt(i,rgb(i%2?0xe8b8ff:0xffdbbc))
  }
  petals.computeBoundingSphere()
  petals.boundingSphere.radius+=7.2
  scene.add(petals)
  // The lantern pools are laid after the last tree and lamp are placed.
  // These tufts take their lamplight from the pools alone. The ground keeps
  // a fainter light farther out, in which Vesper's cool blades would only
  // turn grey.
  let settled
  return (t,camera)=>{
    settled||=(turf.settle(lamps.pools,{solids:obstacles}),true)
    clock.value=t;cull(t,camera)
  }
}

// The blades of a kept lawn reach as far as one is still wider than a pixel,
// which is not as far on the smaller canvas of the light preset.
const reach={value:44}
// A kept lawn for an isle: shorter tufts that grow up to the trunks and bed
// stones, in a group of their own that sleeps before the streets around it.
export function lawn({city,close,street,free,lamps,lampAt,accent,roots}){
  const lawnRnd=random(5171+city.id),turf=sward(),{root,shy,bold,seed}=lawns[city.id-1],low=rgb(root)
  // No tuft stands in the bole of a tree or in a root, which thins from the
  // bole to its toe. Skip its six random draws per blade so the tufts
  // after it keep their places without building any discarded geometry.
  const rooted=(x,z)=>roots.some(([ax,az,bx,bz])=>{
    const ux=bx-ax,uz=bz-az,f=Math.min(1,Math.max(0,((x-ax)*ux+(z-az)*uz)/(ux*ux+uz*uz)))
    return Math.hypot(x-ax-f*ux,z-az-f*uz)<.46-.3*f
  })
  for(let i=0;i<4200;i++){
    const a=tau*lawnRnd(),r=Math.sqrt(lawnRnd())*33.2,x=city.x+r*Math.sin(a),z=city.z+r*Math.cos(a),d=street(x,z)
    if(d<.2||!free(x,z,-.55)||d>=1.5&&lawnRnd()<.35)continue
    const height=(.07+lawnRnd()*.17)*Math.min(1,d+.35)
    const tip=rgb(shy).lerp(rgb(bold),.47+.42*Math.sin(x*2.714+z*1.23))
    if(lawnRnd()<.12)tip.set(seed)
    const count=d<1.5?8:6
    if(rooted(x,z)){
      for(let j=0;j<6*count;j++)lawnRnd()
    }else turf.tuft(lawnRnd,x,z,height,low,tip,count)
  }
  const patch=joint(close),cull=turf.grow(patch,7,reach)
  turf.settle(lamps.pools,{lampAt,lampTint:accent})
  return (t,camera,near,reduced)=>{
    patch.visible=near
    reach.value=reduced?28:44
    if(near)cull(t,camera)
  }
}
