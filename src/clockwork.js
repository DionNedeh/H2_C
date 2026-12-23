import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {localLights} from './lamplight.js'
import {fixed} from './rendering.js'
import {weather} from './noise.js'
import {rgb} from './art.js'
import {tau} from './motion.js'
import {brass} from './isles.js'

// The city's own time, shared by everything that turns, swings or breathes
// in a shader. One number is written each frame however many parts move.
export const tempo={value:0}
// The great clock keeps a time of its own, since it is stuck until the
// minute has been brought home.
export const engine={value:0}
// The whole city draws one breath in five seconds: vents, mainsprings and
// chimneys all keep to it. This is how many it takes in one.
export const breath=.2

// What a casting is made of. Every part of a merged model carries one, so
// that a whole machine with its enamel, copper and lamps is a single draw.
export const matte=0,polished=1,patina=2,lampLit=3,gravel=4,bedding=5

// Brass has nothing to mirror out here. It borrows a sky from the direction
// of the reflection, bright overhead and violet at the horizon. Old copper
// weathers from the top down, in runs that follow the rain.
const sheen=`
  float isBrass=step(.5,vGrade)*step(vGrade,1.5),isOld=step(1.5,vGrade)*step(vGrade,2.5),isLamp=step(2.5,vGrade)*step(vGrade,3.5);
  vec3 wear=texture2D(oldAge,vec2(wareAt.x+.71*wareAt.z,.19*wareAt.y+.3*wareAt.z)*.43).rgb;
  vec3 fleck=texture2D(oldAge,(wareAt.xy+wareAt.zz)*1.7).rgb;
  float bloomed=isOld*smoothstep(.4,.62,wear.r+.24*(fleck.g-.5));
  diffuseColor.rgb*=1.+(.34*(fleck.r-.5)+.2*(wear.g-.5))*(1.-isLamp);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.1,.33,.285)*(.65+.8*fleck.g),bloomed*.86);
  float close=1.-smoothstep(6.,20.,length(vViewPosition));
  if(vGrade>4.5){
    // Carpet bedding: small round blooms set in rows, each with an eye and
    // six petals, over the dark green of their own leaves.
    vec2 g=wareAt.xz*mat2(4.9,2.6,-2.6,4.9),i=floor(g+.5);
    vec4 hand=texture2D(oldAge,(i+.5)*.0371);
    vec2 f=g-i-.34*(hand.rg-.5);
    float r=length(f),petal=.36+.1*cos(6.*atan(f.y,f.x)+hand.b*20.)*close+.12*(hand.a-.5),soft=.05+.12*(1.-close);
    float bloom=1.-smoothstep(petal-soft,petal+soft,r),eye=1.-smoothstep(.1-soft*.5,.12+soft,r);
    vec3 leaf=vec3(.018,.075,.04)*(.6+1.1*fleck.g);
    vec3 face=diffuseColor.rgb*(.55+.9*hand.g)*(1.05-.9*r*r)*(.72+.6*smoothstep(0.,petal,r));
    diffuseColor.rgb=mix(leaf,mix(face,vec3(.95,.62,.16),eye*close),mix(.72,bloom,.35+.65*close));
  }else if(vGrade>3.5){
    // Loose chippings two fingers wide, pale and dark, each lit on one side.
    // They melt into one tone before they are too small to draw.
    vec2 g=wareAt.xz*8.5,cell=floor(g),f=g-cell;
    float best=9.,tone=.5;
    vec2 aim=vec2(0.);
    for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
      vec2 o=vec2(float(i),float(j));
      vec4 hand=texture2D(oldAge,(cell+o+.5)*.0273);
      vec2 d=o+.16+.68*fract(hand.rg*7.3)-f;
      float q=dot(d,d);
      if(q<best){best=q;tone=fract(hand.b*9.1);aim=d;}
    }
    float stone=(.62+.72*tone)*(1.-.6*smoothstep(.12,.42,best))*(1.+.9*dot(aim,vec2(-.4,-.55)));
    diffuseColor.rgb*=mix(1.,stone*1.25,close)*(.84+.32*wear.g);
  }
  float buffed=clamp(isBrass+.55*isOld*(1.-bloomed),0.,1.);
`
export function castMetal(shader,all=null){
  localLights(shader)
  shader.uniforms.oldAge={value:weather()}
  const graded=all===null
  shader.vertexShader=(graded?'attribute float grade; varying float vGrade; ':'')+'varying vec3 wareAt;\n'+shader.vertexShader
    .replace('#include <begin_vertex>',`#include <begin_vertex>\n${graded?'vGrade=grade;':''}wareAt=position;`)
  shader.fragmentShader=(graded?'varying float vGrade; ':`const float vGrade=${Number(all).toFixed(1)}; `)+'uniform sampler2D oldAge; varying vec3 wareAt;\n'+shader.fragmentShader
    .replace('#include <color_fragment>','#include <color_fragment>\n'+sheen)
    .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.3,buffed);')
    .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=mix(metalnessFactor,.42,buffed);')
    .replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      vec3 mirrored=reflect(-normalize(vViewPosition),normal);
      float overhead=.5+.5*dot(mirrored,viewMatrix[1].xyz);
      float grazing=pow(1.-abs(dot(normalize(vViewPosition),normal)),4.);
      totalEmissiveRadiance+=buffed*diffuseColor.rgb*(mix(vec3(.3,.16,.42),vec3(1.05,.74,.5),overhead)*(.09+.62*pow(overhead,7.)+.5*grazing));
      totalEmissiveRadiance+=isLamp*diffuseColor.rgb*1.35;
    `)
}
export const brassware=new T.MeshStandardMaterial({vertexColors:true,roughness:.74,metalness:.04})
brassware.onBeforeCompile=shader=>castMetal(shader)

const paint=new T.Color(),turn=new T.Matrix4()
// Collect parts, each with its tint and what it is made of, into one model.
// A shape that already has colours of its own is only toned by the tint.
export function foundry(){
  const parts=[]
  function add(shape,tint,grade=matte,matrix=null){
    const g=shape.index?shape.toNonIndexed():shape.clone(),n=g.attributes.position.count
    if(matrix)g.applyMatrix4(matrix)
    const colors=new Float32Array(3*n),{position:p,normal,color:own}=g.attributes
    for(let i=0;i<n;i++){
      if(typeof tint==='function')paint.copy(tint(p.getX(i),p.getY(i),p.getZ(i),normal.getY(i),Math.floor(i/3)))
      else paint.copy(rgb(tint))
      if(own)paint.setRGB(paint.r*own.getX(i),paint.g*own.getY(i),paint.b*own.getZ(i))
      paint.toArray(colors,3*i)
    }
    const part=new T.BufferGeometry()
    part.setAttribute('position',p);part.setAttribute('normal',normal)
    part.setAttribute('color',new T.BufferAttribute(colors,3))
    part.setAttribute('grade',new T.BufferAttribute(new Float32Array(n).fill(grade),1))
    parts.push(part)
    return part
  }
  // Mark the last parts with a limb, for the shaders that move one.
  function limb(part,id){
    part.setAttribute('limb',new T.BufferAttribute(new Float32Array(part.attributes.position.count).fill(id),1))
    return part
  }
  function shape(){
    const moving=parts.some(p=>p.attributes.limb)
    if(moving)for(const p of parts)if(!p.attributes.limb)limb(p,0)
    const g=mergeGeometries(parts)
    parts.length=0
    return g
  }
  function flush(parent,name){
    if(!parts.length)return
    const m=new T.Mesh(shape(),brassware)
    m.name=name;m.receiveShadow=true
    m.geometry.computeBoundingSphere()
    parent.add(fixed(m))
    return m
  }
  return {add,limb,shape,flush,get empty(){return !parts.length}}
}

const from=new T.Vector3(),to=new T.Vector3(),up=new T.Vector3(0,1,0)
const spinTo=new T.Quaternion(),size=new T.Vector3(),middle=new T.Vector3()
// Places a unit shape that stands along Y between two points.
export function strut(a,b,w,d=w){
  from.set(...a);to.set(...b).sub(from)
  const length=to.length()
  spinTo.setFromUnitVectors(up,to.divideScalar(length))
  middle.copy(from).addScaledVector(to,length/2)
  return new T.Matrix4().compose(middle,spinTo,size.set(w,length,d))
}
export function placed(x,y,z,ry=0,sx=1,sy=sx,sz=sx,rx=0,rz=0){
  const m=new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz,'YXZ'))
  m.scale(size.set(sx,sy,sz))
  return m.setPosition(x,y,z).clone()
}

// The teeth of a real casting, for wheels that are seen from the side. The
// flanks lean, so a tooth is broad at its root and slips into the next gap.
export function cogOutline(teeth,r,depth,Shape=T.Shape){
  const wheel=new Shape(),step=tau/teeth
  for(let i=0;i<teeth;i++)for(const [f,d] of [[-.29,-.5],[-.16,.5],[.16,.5],[.29,-.5]]){
    const a=(i+f)*step,q=r+d*depth
    wheel[i||f!==-.29?'lineTo':'moveTo'](q*Math.cos(a),q*Math.sin(a))
  }
  wheel.closePath()
  return wheel
}
export function cogWheel(teeth,r,thick,spokes=5,rim=.24){
  const wheel=cogOutline(teeth,r,3.4*r/teeth),inner=r*(1-rim),hub=r*.24,w=r*.085
  for(let i=0;i<spokes&&spokes>0;i++){
    const a=i*tau/spokes,b=a+tau/spokes,slot=new T.Path()
    slot.absarc(0,0,hub,a+w/hub,b-w/hub,false)
    slot.absarc(0,0,inner,b-w/inner,a+w/inner,true)
    slot.closePath();wheel.holes.push(slot)
  }
  return new T.ExtrudeGeometry(wheel,{depth:thick,curveSegments:3,bevelEnabled:false}).translate(0,0,-thick/2)
}

// One wheel on a flat card, drawn from its distance to the metal. The slab
// behind the card has a thickness, which the eye looks into at the teeth
// and the spokes. Lengths are in pitch radii.
export const cogField=`
  float cogField(vec2 p,float teeth,float spokes){
    float r=length(p),a=atan(p.y,p.x),add=1.75/teeth;
    float t=abs(fract(a*teeth*.1591549+.5)-.5)*2.;
    float d=r-1.-add*(1.-2.*smoothstep(.3,.62,t));
    float rim=1.-1.7*add-.09;
    float arm=abs(fract(a*spokes*.1591549+.5)-.5)*6.2831853/spokes*r-.05-.045*(1.-r);
    float hole=min(min(rim-r,r-.25),arm);
    return max(max(d,hole),.075-r);
  }
`

// A pendulum hangs from the top of its card, and a gauge fills one.
const partField=`
  float partField(vec2 p,vec2 kind){
    if(kind.y>0.)return cogField(p,kind.x,kind.y);
    float r=length(p);
    if(kind.y<-1.5)return r-1.;
    vec2 q=p-vec2(0.,1.);
    float rod=max(abs(q.x)-.03,max(q.y,-1.55-q.y)),bob=length(p+vec2(0.,.62))-.34;
    return min(min(rod,bob),length(q)-.09);
  }
`

// Two wheels whose teeth meet turn against each other at rates set by their
// teeth. Each row is [teeth, bearing from the one before, spokes].
export function train(rows,module,rate,phase=0){
  const wheels=[]
  let x=0,y=0,last
  for(const [teeth,bearing=0,spokes=5] of rows){
    const r=module*teeth/2
    if(last){
      const k=last.teeth/teeth
      x+=(last.r+r)*Math.cos(bearing);y+=(last.r+r)*Math.sin(bearing)
      phase=bearing+Math.PI-Math.PI/teeth+k*(bearing-last.phase)
      rate=-last.rate*k
    }
    last={x,y,r,teeth,spokes,rate,phase}
    wheels.push(last)
  }
  return wheels
}

// Two more things a card can show. Both take the place of the spokes.
export const swinging=-1,gauge=-2

// All the wheels on the walls of the city, two triangles to a wheel, with
// the pendulums and gauges between them.
export function wheelCards(){
  const entries=[]
  function add(matrix,{teeth,spokes,rate,phase},tint,old=0,thick=.1){
    entries.push([matrix.clone(),rgb(tint),teeth,spokes,rate,phase,old,thick])
  }
  // A train of wheels in the plane of a wall. The frame looks along +Z.
  function mount(frame,wheels,tints,old=[],thick){
    wheels.forEach((w,i)=>add(turn.makeScale(w.r,w.r,w.r).setPosition(w.x,w.y,.012*(i%2)).premultiply(frame),w,tints[i%tints.length],old[i%old.length]??0,thick))
  }
  function flush(parent,name='Brasswick · Wheels on the walls'){
    if(!entries.length)return
    const g=new T.PlaneGeometry(2.36,2.36)
    g.setAttribute('cog',new T.InstancedBufferAttribute(Float32Array.from(entries.flatMap(e=>e.slice(2,6))),4))
    g.setAttribute('alloy',new T.InstancedBufferAttribute(Float32Array.from(entries.flatMap(e=>e.slice(6,8))),2))
    const m=new T.MeshStandardMaterial({roughness:.36,metalness:.38,alphaTest:.3,alphaToCoverage:true})
    m.onBeforeCompile=shader=>{
      localLights(shader)
      Object.assign(shader.uniforms,{tempo,oldAge:{value:weather()}})
      shader.vertexShader='attribute vec4 cog; attribute vec2 alloy; uniform float tempo; varying vec2 plateAt; varying vec3 plateEye,plateX,plateY; flat varying vec4 vCog; flat varying vec2 vAlloy;\n'+
        shader.vertexShader.replace('#include <project_vertex>',`
          #include <project_vertex>
          float s=length(instanceMatrix[0].xyz);
          mat3 frame=mat3(instanceMatrix)/s;
          plateAt=position.xy;
          plateEye=(cameraPosition-(modelMatrix*instanceMatrix*vec4(position,1.)).xyz)*frame/s;
          plateX=normalMatrix*frame[0];plateY=normalMatrix*frame[1];
          float turned=cog.z*tempo+cog.w;
          // A pendulum hurries through the middle of its beat, and the needle
          // of a gauge shivers about its mark.
          if(cog.y<-1.5)turned=cog.w+.16*sin(tempo*cog.z)+.05*sin(tempo*cog.z*3.7+cog.w);
          else if(cog.y<-.5)turned=.3*sin(tempo*cog.z+cog.w);
          vCog=vec4(cog.xy,turned,cog.w);vAlloy=alloy;
        `)
      shader.fragmentShader='uniform sampler2D oldAge; varying vec2 plateAt; varying vec3 plateEye,plateX,plateY; flat varying vec4 vCog; flat varying vec2 vAlloy;\n'+cogField+partField+
        shader.fragmentShader.replace('#include <map_fragment>',`
          bool swings=vCog.y<-.5&&vCog.y>-1.5,dial=vCog.y<-1.5;
          float ct=dial?1.:cos(vCog.z),st=dial?0.:sin(vCog.z);
          mat2 spun=mat2(ct,-st,st,ct);
          vec2 along=-plateEye.xy/max(.12,plateEye.z)*vAlloy.y;
          vec2 pin=swings?vec2(0.,1.):vec2(0.),q=spun*(plateAt-pin)+pin;
          vec2 slip=spun*along;
          float feather=.75*fwidth(plateAt.x)+.75*fwidth(plateAt.y);
          float face=partField(q,vCog.xy),body=face,deep=0.;
          for(int i=1;i<4;i++){
            float d=partField(q+slip*(float(i)/3.),vCog.xy);
            if(d<body){body=d;deep=float(i)/3.;}
          }
          float front=clamp(.5-face/feather,0.,1.);
          diffuseColor.a=clamp(.5-body/feather,0.,1.);
          vec2 e=vec2(.012,0.);
          vec2 lean=vec2(partField(q+e,vCog.xy)-face,partField(q+e.yx,vCog.xy)-face)/e.x;
          lean=lean*spun;
          float r=length(plateAt);
          vec4 grain=texture2D(oldAge,q*.31+vCog.w);
          float bevel=(1.-smoothstep(.0,.05,-face))*front;
          // Turned rings show where the wheel was faced on the lathe.
          float lathe=.5+.5*sin(r*96.);
          diffuseColor.rgb*=mix(.34,.82+.3*(grain.r-.5)+.06*lathe,front)+.42*bevel;
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.3,.26)*(.6+.9*grain.g),vAlloy.x*smoothstep(.36,.6,grain.r+.3*(grain.b-.5)));
          if(dial){
            // An enamel face, a red quarter and a blued needle in a brass rim.
            float a=atan(plateAt.x,plateAt.y),wide=2.*feather;
            float ticks=max(abs(fract(a*2.5465+.5)-.5)*.3927*r-.025,abs(r-.62)-.09);
            float hand=max(abs(plateAt.x*cos(vCog.z)-plateAt.y*sin(vCog.z))-.045*(1.-r)-.012,max(r-.66,-dot(plateAt,vec2(sin(vCog.z),cos(vCog.z)))-.2));
            vec3 card=mix(vec3(.95,.82,.58),vec3(.75,.16,.08),smoothstep(-.02,.02,.08-abs(r-.62))*step(1.1,a)*step(a,2.3));
            card=mix(vec3(.12,.05,.1),card,clamp(.5+min(ticks,hand)/wide,0.,1.));
            card=mix(vec3(.12,.05,.1),card,clamp(.5+(r-.1)/wide,0.,1.));
            diffuseColor.rgb=mix(diffuseColor.rgb,card,clamp(.5+(.8-r)/wide,0.,1.));
          }
        `).replace('#include <normal_fragment_maps>',`
          #include <normal_fragment_maps>
          vec2 tip=lean*mix(1.5,.75*bevel,front)+.05*normalize(plateAt+.0001)*sin(r*48.)*front;
          normal=normalize(normal+plateX*tip.x+plateY*tip.y);
        `).replace('#include <emissivemap_fragment>',`
          #include <emissivemap_fragment>
          float overhead=.5+.5*dot(reflect(-normalize(vViewPosition),normal),viewMatrix[1].xyz);
          totalEmissiveRadiance+=diffuseColor.rgb*(1.-.7*vAlloy.x)*(.1+.8*pow(overhead,6.))*mix(vec3(.4,.2,.5),vec3(1.1,.8,.52),overhead);
        `)
    }
    const cards=new T.InstancedMesh(g,m,entries.length)
    entries.forEach(([matrix,tint],i)=>{cards.setMatrixAt(i,matrix);cards.setColorAt(i,tint)})
    cards.receiveShadow=true;cards.name=name
    cards.computeBoundingSphere()
    parent.add(fixed(cards))
    entries.length=0
    return cards
  }
  return {add,mount,flush,entries}
}

// Everything that turns about an upright pin and stands in one place: the
// hands of the flower clock, the arms of the fountain's orrery and every
// weather vane. Each part knows its pin and how it goes, so all are one draw.
// One that travels around its pin also knows the lean of the ground there.
export const steady=0,hourly=1,minutely=2,windward=3
const hands={value:new T.Vector2()}
export function pointHands(minute){hands.value.set(-minute/12,-minute)}
export function spinners(){
  const halves=[[],[]],cast=foundry()
  // The shape is given around its own pin and is carried there by the shader.
  function add(shape,tint,grade,matrix,pin,mode=steady,rate=0,phase=0,slope=[0,0]){
    const part=cast.add(shape,tint,grade,matrix),n=part.attributes.position.count
    const pins=new Float32Array(3*n),goes=new Float32Array(3*n),lean=new Float32Array(2*n)
    for(let i=0;i<n;i++){pin.toArray(pins,3*i);goes.set([mode,rate,phase],3*i);lean.set(slope,2*i)}
    part.setAttribute('pin',new T.BufferAttribute(pins,3))
    part.setAttribute('goes',new T.BufferAttribute(goes,3))
    part.setAttribute('lean',new T.BufferAttribute(lean,2))
    halves[+(pin.x>brass.x+4)].push(part)
  }
  // The west and the east of the isle are seldom in one view. Each has a draw.
  function flush(parent){
    const m=brassware.clone(),p=new T.Vector3()
    m.customProgramCacheKey=()=>'spinners'
    m.onBeforeCompile=shader=>{
      castMetal(shader)
      Object.assign(shader.uniforms,{tempo,hands})
      shader.vertexShader='uniform float tempo; uniform vec2 hands; attribute vec3 pin,goes; attribute vec2 lean; mat2 swivel;\n'+shader.vertexShader
        .replace('#include <beginnormal_vertex>',`
          #include <beginnormal_vertex>
          float gusty=sin(tempo*.31+pin.x)+.5*sin(tempo*.83+pin.z*1.7)+.22*sin(tempo*2.1+pin.x);
          float turned=goes.z+(goes.x<.5?tempo*goes.y:goes.x<1.5?hands.x:goes.x<2.5?hands.y:.42*gusty);
          swivel=mat2(cos(turned),-sin(turned),sin(turned),cos(turned));
          objectNormal.xz=swivel*objectNormal.xz;
        `).replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed.xz=swivel*transformed.xz;transformed.y+=dot(lean,transformed.xz);transformed+=pin;')
    }
    for(const parts of halves){
      if(!parts.length)continue
      const g=mergeGeometries(parts),box=new T.Box3(),{pin,position}=g.attributes
      for(let i=0;i<pin.count;i++){
        const r=Math.hypot(position.getX(i),position.getZ(i))
        p.fromBufferAttribute(pin,i);p.y+=position.getY(i)
        box.expandByPoint(p.addScalar(r)).expandByPoint(p.addScalar(-2*r))
      }
      g.boundingBox=box;g.boundingSphere=box.getBoundingSphere(new T.Sphere())
      const mesh=new T.Mesh(g,m)
      mesh.name='Brasswick · Hands and vanes';mesh.receiveShadow=true
      parent.add(fixed(mesh))
    }
  }
  return {add,flush}
}
