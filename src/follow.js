import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {mesh,joint,sweep,halo,rgb} from './art.js'
import {v,damp} from './motion.js'
import {comb} from './groom.js'

// Skin, guard hairs and the depth pass all bend about the same spine. Only
// four sway parameters cross the CPU/GPU boundary each frame.
export function makeTail(body){
  const root=joint(body,0,.674,-.157)
  const path=[v(),v(.034,-.107,-.32),v(.059,-.063,-.651),v(.02,.113,-.909),
    v(-.07,.405,-1.043),v(-.17,.707,-1.114),v(-.212,.927,-1.235),v(-.281,.979,-1.401),
    v(-.382,.936,-1.563)]
  const lock=(t,a)=>Math.cos(6*a-4.3*t)+.72*Math.sin(11*a-6.53*t)
  const colors=(t,a)=>{
    const ridge=lock(t,a),tip=t+.041*ridge
    return rgb(0x21192a).lerp(rgb(0x4b3853),t)
      .lerp(rgb(0x9824ea),T.MathUtils.smoothstep(tip,.561,.808))
      .lerp(rgb(0xef82ff),T.MathUtils.smoothstep(tip,.748,.952))
      .multiplyScalar(.89+.104*ridge+.085*Math.sin(a*8-t*11)+.082*Math.sin(5*a+t*7))
  }
  const coat=new T.MeshStandardMaterial({vertexColors:true,roughness:.91})
  const fibres=coat.clone();fibres.side=T.DoubleSide
  const geometry=sweep(path,[.104,.218,.336,.382,.348,.247,.147,.071,.001],1.04,38,48,colors)
  const spine=new T.CatmullRomCurve3(path)
  const {position,uv}=geometry.attributes,spinePoint=v(),delta=v()
  for(let i=0;i<position.count;i++){
    const t=uv.getY(i),a=Math.PI*2*uv.getX(i)
    spine.getPoint(t,spinePoint)
    delta.fromBufferAttribute(position,i).sub(spinePoint)
    const amount=.033+.035*T.MathUtils.smoothstep(t,.46,.82)
    delta.multiplyScalar(1+amount*lock(t,a)).add(spinePoint)
    position.setXYZ(i,delta.x,delta.y,delta.z)
  }
  geometry.computeVertexNormals()
  // Break up the edge of the luminous brush with curved locks. Parameterize
  // them along the same backbone as the guard hairs and their shadow pass.
  const brush=[geometry]
  function curl(start,points,widths){
    const lock=sweep(points,widths,.8,10,16,(t,a)=>colors(start+(1-start)*t,a))
    const uv=lock.attributes.uv
    for(let i=0;i<uv.count;i++)uv.setY(i,start+(1-start)*uv.getY(i))
    brush.push(lock)
  }
  curl(.66,[v(-.169,.701,-1.123),v(-.213,.929,-1.218),v(-.266,1.037,-1.342),
    v(-.336,1.082,-1.511),v(-.389,1.041,-1.608)],[.06,.084,.048,.017,.001])
  curl(.64,[v(-.211,.697,-1.124),v(-.313,.848,-1.218),v(-.397,.917,-1.357),
    v(-.487,.922,-1.507),v(-.526,.874,-1.564)],[.066,.081,.052,.022,.001])
  curl(.69,[v(-.143,.747,-1.143),v(-.118,.896,-1.264),v(-.178,1.013,-1.429),
    v(-.231,1.041,-1.538),v(-.258,1.017,-1.635)],[.072,.061,.04,.013,.001])
  const tail=mesh(root,mergeGeometries(brush),coat)
  const tangents=Array.from({length:64},(_,i)=>spine.getTangent(i/63))
  const layer=comb(tail,28100,844,(d,p,t)=>{
    d.copy(tangents[Math.floor(t*63)])
    const wind=T.MathUtils.smoothstep(t,.43,.81)
    d.x+=wind*.266*Math.sin(27*p.x-4*t)
    d.y+=wind*.183*Math.sin(33*p.z+8*t)
    return (.089+.031*Math.sin(t*9))*(1-.38*T.MathUtils.smoothstep(t,.76,1))
  },fibres)
  const bend={value:new T.Vector4()}
  function deform(shader){
    shader.uniforms.sway=bend
    shader.vertexShader='uniform vec4 sway;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float f=uv.y;
      float a=sway.y*f*sin(sway.x*3.2-f*2.1)+sway.w*f*f;
      transformed.yz=mat2(cos(a),sin(a),-sin(a),cos(a))*transformed.yz;
      float curl=sway.z*f*f;
      transformed.xz=mat2(cos(curl),-sin(curl),sin(curl),cos(curl))*transformed.xz;
      transformed.x+=f*f*.14*sin(sway.x*2.1);
    `).replace('#include <beginnormal_vertex>',`
      #include <beginnormal_vertex>
      float ang=sway.y*uv.y*sin(sway.x*3.2-uv.y*2.1)+sway.w*uv.y*uv.y;
      objectNormal.yz=mat2(cos(ang),sin(ang),-sin(ang),cos(ang))*objectNormal.yz;
      float twist=sway.z*uv.y*uv.y;
      objectNormal.xz=mat2(cos(twist),-sin(twist),sin(twist),cos(twist))*objectNormal.xz;
    `)
  }
  tail.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
  tail.customDepthMaterial.onBeforeCompile=deform
  for(const m of [tail,layer]){
    m.userData.dynamic=true
    m.frustumCulled=false
    m.material.onBeforeCompile=shader=>{
      deform(shader)
      shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        totalEmissiveRadiance+=vColor.rgb*smoothstep(.31,.83,vColor.b)*1.42;
      `)
    }
  }
  const glow=halo(root,-.283,.855,-1.17,1.14,0xcc50ff,.55)
  return {root,glow,wave(t,amount,swivel,rise){
    bend.value.set(t,amount,swivel,rise)
    // Keep the glow and Luna's avoidance point on the deformed brush.
    const angle=amount*.86*Math.sin(t*3.2-1.806)+rise*.86**2
    const c=Math.cos(angle),s=Math.sin(angle),yaw=swivel*.86**2
    const z=-1.387*c+.974*s
    glow.position.set(-.276*Math.cos(yaw)+z*Math.sin(yaw)+.104*Math.sin(t*2.1),
      .974*c+1.387*s,z*Math.cos(yaw)+.276*Math.sin(yaw))
  }}
}
// Batch first so cloth, piping and buttons all get their weights from
// the same bind-space height. The shadow pass uses the same skeleton.
export function skinPart(parent,part,skeleton,weights){
  const {geometry,material}=part
  const pos=geometry.attributes.position
  const joints=new T.Uint16BufferAttribute(new Uint16Array(pos.count*4),4)
  const influence=new T.Float32BufferAttribute(new Float32Array(pos.count*4),4)
  for(let i=0;i<pos.count;i++){
    joints.setXYZW(i,0,1,skeleton.bones.length-1,0)
    weights(influence,i,pos.getY(i))
  }
  geometry.setAttribute('skinIndex',joints);geometry.setAttribute('skinWeight',influence)
  const cloth=new T.SkinnedMesh(geometry,material)
  cloth.userData.fibres=part.userData.fibres
  cloth.userData.rigid=part.userData.rigid
  parent.remove(part);parent.add(cloth)
  cloth.bind(skeleton,parent.matrixWorld)
  cloth.frustumCulled=false
}
// Start the coat's motion below the waist seam and delay the last fold.
export function bindHem(panel){
  const waist=new T.Bone(),swing=new T.Bone(),hem=new T.Bone()
  panel.add(waist);waist.add(swing);swing.add(hem)
  hem.position.y=-.32
  panel.updateWorldMatrix(true,true)
  const skeleton=new T.Skeleton([waist,swing,hem])
  const blend=(weights,i,y)=>{
    const a=T.MathUtils.smoothstep(-y,.017,.25),b=T.MathUtils.smoothstep(-y,.32,.559)
    weights.setXYZW(i,1-a,a-b,b,0)
  }
  for(const part of [...panel.children])if(part.isMesh)skinPart(panel,part,skeleton,blend)
  return {swing,hem}
}
// Everything loose on Nyx: ears, hair, coat and tail. The primary pose is set
// first and handed over in `cue`, together with the measured motion in `m`.
export function followThrough({tail,ears,locks,tails}){
  const tip=v()
  let earLag=0,hairLag=0,skirtLag=0,trail=0,tailFloat=0
  function follow(dt,t,m,{breath,drift,bounce,drive,beat,working,listen,lookUp,attend}){
    if(m.reset)earLag=hairLag=skirtLag=trail=tailFloat=locks.rotation.z=0
    const {phase,run,turn,lean,fly,skate,focus,glide,lift,relax,aboard,
      settle,push,brake,lead,coil,sweep,apex,extend,spin,clothLag,tipLag}=m
    hairLag=damp(hairLag,run*.139*Math.sin(phase*2)-lean*.21-skate*.109+.41*settle-.12*lift-.18*drive,23,dt)
    locks.rotation.x=hairLag
    locks.rotation.z=damp(locks.rotation.z,.172*m.follow-.046*run*Math.sin(phase-.96)+.008*drift*breath,13,dt)
    earLag=damp(earLag,-.18*run-.18*fly-.32*skate-.46*lean+.142*bounce*run+.34*settle-.26*aboard-.18*drive-.21*extend-.24*coil-.22*spin,18,dt)
    skirtLag=damp(skirtLag,run*.28+fly*(.37-.117*lift)+skate*.34+lean*.34+.19*settle+aboard*.29+.21*glide+.12*drive+.23*sweep,11,dt)
    for(let i=0;i<2;i++){
      const s=i*2-1
      const cycle=s*run*Math.sin(phase-.17),lag=s*run*Math.sin(phase-.63)
      ears[i].rotation.x=earLag+.151*Math.pow(Math.max(0,Math.cos(3*t+s)),24)*drift-.14*lookUp+.068*attend*s+.048*lag
      ears[i].rotation.z=-s*(.051+.041*breath+.14*m.follow*s+(i?.39:.05)*listen)
      const billow=Math.sin(phase*2-.68+s*.51)*run
      const panel=tails[i]
      // Ease out the flare before a fast trailing panel folds up the back.
      const flare=.04+skirtLag-.136*lag+.112*m.follow*s+.049*billow-.135*spin+.11*clothLag
      panel.swing.rotation.x=flare<.52?flare:.52+.18*Math.tanh((flare-.52)/.18)
      panel.swing.rotation.z=s*(.012+.06*run+.048*fly+.103*brake+.14*clothLag)+.124*m.follow
      panel.swing.rotation.y=-.145*m.flutter+.062*cycle
      panel.hem.rotation.x=.036*Math.sin(3*t+s)+skirtLag*.38-.12*s*run*Math.sin(phase-1.12)+.052*billow-.18*clothLag+.21*tipLag
      panel.hem.rotation.z=.137*m.flutter+s*(.057*lift+.093*settle+.094*tipLag)
    }
    // The brush swings wide on the exit of a turn. The tip follows the
    // base after the shoulders have already changed direction.
    const swish=-.42*turn+.94*m.swish
    trail=damp(trail,run*.126*beat+working*.22-lean*.085,8.6,dt)
    tailFloat=damp(tailFloat,.17*brake-.11*push-.143*lift+.205*settle-.29*coil+.2*sweep,8,dt)
    // Curl the brush to one side during the tuck. Countersteering on
    // a short indoor flip must still leave room for the tip to swing by.
    const tailYaw=swish*(1-.68*skate)+.396-.139*relax+.144*Math.sin(t*1.92)+
      run*.147*Math.sin(phase*.5)+.62*skate+.17*lean+.21*listen+trail
    tail.root.rotation.set(.013+.045*breath+run*(-.066+.106*Math.sin(phase-1))-.103*skate-.12*fly-.099*lean+tailFloat-.18*spin+.13*clothLag,
      T.MathUtils.lerp(tailYaw,.94,.86*clothLag),
      .13*Math.cos(t*2)+.133*m.follow+.045*run*Math.sin(phase-.71))
    const arc=.58*(m.swish-m.follow)*(1-.75*clothLag)+.17*run*Math.sin(phase-1.74)+.215*lead*(apex+sweep)+.29*tipLag
    const flare=-.092*run-.146*lean+.19*brake+.13*glide-.093*lift+.067*run*Math.sin(phase*2-1.19)-.205*clothLag+.22*tipLag
    tail.wave(t,.093+.057*run+.048*fly,arc,flare)
    tail.glow.material.opacity=.435+.093*breath+.31*focus
    tail.glow.getWorldPosition(tip)
  }
  return Object.assign(follow,{tip})
}
