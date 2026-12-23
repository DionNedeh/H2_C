import * as T from 'three'
import {localLights} from './lamplight.js'
import {pointScale} from './rendering.js'
import {rgb} from './art.js'
import {tau} from './motion.js'
import {breath} from './comfort.js'

// Everything small in town that the evening air moves: bunting, lantern
// strings, washing, hanging signs, a cat's tail, the vanes on the roofs.
// It is all built once in world space. The only thing that changes from
// frame to frame is the time, so a whole quarter costs a single draw.
//
// A vertex carries `sway`, how far it goes and which way at the end of a
// swing, and `beat`, the pace and the phase of that swing. A run of phases
// along a cloth or a tail makes the wave travel. A pace below zero marks a
// vane, which turns about the upright line through sway.xz instead. Below
// minus two it is clockwork: it turns steadily about the point sway, on a
// level axle whose heading is the phase, at a rate of minus three less pace.
export function breezeField(parent,cell=20){
  const meshes=[]
  const clock={value:0},push={value:1},pieces=[],dummy=new T.Object3D(),at=new T.Vector3(),tint=new T.Color()
  const finish=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.72})
  finish.onBeforeCompile=shader=>{
    localLights(shader)
    shader.uniforms.breezeTime=clock;shader.uniforms.breezePush=push
    shader.vertexShader=`uniform float breezeTime,breezePush;attribute vec3 sway;attribute vec3 beat;varying float glowing;
      vec2 veer(vec2 p,float a){float c=cos(a),s=sin(a);return vec2(c*p.x+s*p.y,c*p.y-s*p.x);}
      float gust(float t,float phase){return .72*sin(t+phase)+.28*sin(t*1.93+phase*1.7+1.3);}
      vec3 wind(vec3 p,float h,float a){vec3 k=vec3(sin(h),0.,cos(h));return p*cos(a)+cross(k,p)*sin(a)+k*dot(k,p)*(1.-cos(a));}
      float bearing(){float t=breezeTime,p=beat.y;return .62*sin(t*.23+p)+.31*sin(t*.61+p*2.)+.1*sin(t*1.7+p);}
    `+shader.vertexShader
      .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
        if(beat.x<-2.)objectNormal=wind(objectNormal,beat.y,-(beat.x+3.)*breezeTime);
        else if(beat.x<0.)objectNormal.xz=veer(objectNormal.xz,bearing());`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        glowing=beat.z;
        if(beat.x<-2.)transformed=sway+wind(transformed-sway,beat.y,-(beat.x+3.)*breezeTime);
        else if(beat.x<0.)transformed.xz=sway.xz+veer(transformed.xz-sway.xz,bearing());
        else transformed+=sway*breezePush*gust(breezeTime*beat.x,beat.y);`)
    shader.fragmentShader='varying float glowing;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      totalEmissiveRadiance+=diffuseColor.rgb*glowing;`)
  }
  finish.customProgramCacheKey=()=>'breeze'
  // Add a shape under a transform. The motion is worked out for each corner
  // from where it lands in the world: (point, set) => set(sx,sy,sz,pace,phase).
  function add(shape,colour,matrix,motion,glow=0){
    const g=shape.index?shape.toNonIndexed():shape
    const {position,color}=g.attributes,n=position.count
    const p=new Float32Array(n*3),c=new Float32Array(n*3),s=new Float32Array(n*3),b=new Float32Array(n*3)
    const centre=new T.Vector3()
    if(colour!==null)tint.copy(rgb(colour))
    for(let i=0;i<n;i++){
      at.fromBufferAttribute(position,i)
      const local=motion.local?motion.local(at.x,at.y,at.z):null
      if(matrix)at.applyMatrix4(matrix)
      at.toArray(p,i*3);centre.add(at)
      if(colour===null)c.set([color.getX(i),color.getY(i),color.getZ(i)],i*3)
      else tint.toArray(c,i*3)
      const [sx,sy,sz,pace,phase]=motion.at(at,local)
      s[i*3]=sx;s[i*3+1]=sy;s[i*3+2]=sz
      b[i*3]=pace;b[i*3+1]=phase;b[i*3+2]=glow
    }
    centre.divideScalar(n)
    pieces.push({p,c,s,b,key:Math.floor(centre.x/cell)+','+Math.floor(centre.z/cell)})
  }
  const place=(x,y,z,a=1,b=a,c=a,rx=0,ry=0,rz=0)=>{
    dummy.position.set(x,y,z);dummy.scale.set(a,b,c);dummy.rotation.set(rx,ry,rz,'YXZ');dummy.updateMatrix()
    return dummy.matrix.clone()
  }
  // Hang something from a point. It swings along one heading, farther the
  // lower it reaches.
  const hanging=(top,heading,angle,pace,phase)=>({at:p=>{
    const d=Math.max(0,top-p.y)*angle
    return [Math.sin(heading)*d,0,Math.cos(heading)*d,pace,phase]
  }})
  const vane=(x,z,phase)=>({at:()=>[x,0,z,-1,phase]})
  const still={at:()=>[0,0,0,1,0]}
  // Turn about a level axle through a point, `rate` radians a second.
  const clockwork=(p,heading,rate)=>({at:()=>[p.x,p.y,p.z,-3-T.MathUtils.clamp(rate,-.95,.95),heading]})
  function build(){
    const quarters=new Map()
    for(const piece of pieces){
      if(!quarters.has(piece.key))quarters.set(piece.key,[])
      quarters.get(piece.key).push(piece)
    }
    for(const parts of quarters.values()){
      const g=new T.BufferGeometry()
      for(const [name,key] of [['position','p'],['color','c'],['sway','s'],['beat','b']]){
        const all=new Float32Array(parts.reduce((n,o)=>n+o[key].length,0))
        let to=0
        for(const o of parts){all.set(o[key],to);to+=o[key].length}
        g.setAttribute(name,new T.BufferAttribute(all,3))
      }
      g.computeVertexNormals()
      g.computeBoundingSphere();g.boundingSphere.radius+=.5
      const m=new T.Mesh(g,finish)
      m.name='Vesper · things the air moves';m.receiveShadow=true
      m.updateMatrix();m.matrixAutoUpdate=false
      parent.add(m);meshes.push(m)
    }
    pieces.length=0
    return meshes
  }
  // The far side of town is a glow and an outline. A quarter goes to sleep
  // out there, with a little slack so that it cannot flicker on the line.
  function update(t,camera){
    clock.value=t;push.value=breath()
    if(camera)for(const m of meshes){
      const {center,radius}=m.geometry.boundingSphere
      m.visible=center.distanceTo(camera.position)-radius<(m.visible?43:40)
    }
  }
  return {add,place,hanging,vane,still,clockwork,build,update}
}

// Smoke and embers from chimneys that never move, and the glow round the
// lamps on the back steps. One draw for the town.
// Every puff is a pure function of the time: it leaves the pot lit from
// below, cools to the violet of the dusk, leans with the wind and thins out.
export function hearthSmoke(parent,pots,lamps=[],{puffs=11,embers=4,rise=3.1,seed=.37}={}){
  const each=puffs+embers,n=pots.length*each+lamps.length
  const origin=new Float32Array(n*3),seeds=new Float32Array(n*3)
  let k=0
  pots.forEach(({x,y,z,strength=1},i)=>{
    for(let j=0;j<each;j++,k++){
      const ember=j>=puffs
      origin.set([x,y,z],k*3)
      const r=Math.sin((i*37+j*11+1)*12.9898*seed)*43758.5453
      seeds.set([ember?(j-puffs)/embers:j/puffs,ember?-strength:strength,r-Math.floor(r)],k*3)
    }
  })
  // A strength far below nought marks a lamp, which stays where it is.
  for(const p of lamps){origin.set([p.x,p.y,p.z],k*3);seeds.set([0,-9,0],k++*3)}
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(origin,3))
  g.setAttribute('seeds',new T.BufferAttribute(seeds,3))
  g.computeBoundingSphere();g.boundingSphere.radius+=rise+2
  const time={value:0}
  const smoke=new T.Points(g,new T.ShaderMaterial({
    transparent:true,depthWrite:false,premultipliedAlpha:true,
    blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
    uniforms:{time,rise:{value:rise},pointScale},
    vertexShader:`attribute vec3 seeds;uniform float time,rise,pointScale;varying vec4 tone;varying float roll,ember;
      void main(){
        ember=step(seeds.y,0.);
        if(seeds.y<-5.){
          vec4 seen=modelViewMatrix*vec4(position,1.);
          gl_Position=projectionMatrix*seen;
          gl_PointSize=clamp(pointScale*1470./max(.4,-seen.z),1.,260.);
          tone=vec4(vec3(1.,.42,.13)*.42*smoothstep(.6,2.,-seen.z),0.);roll=0.;ember=2.;
          return;
        }
        float strength=abs(seeds.y),pace=mix(.115,.23+.1*seeds.z,ember);
        float age=fract(time*pace+seeds.x+seeds.z*.13);
        vec3 p=position;
        float h=rise*strength*(age*(1.35-.35*age));
        // The column wavers where it is young and leans over as it slows.
        float curl=time*.55+seeds.z*4.+h*1.35;
        p.y+=h*mix(1.,.85,ember);
        p.x+=(.1+.34*age)*sin(curl)*age*2.+1.25*age*age*strength;
        p.z+=(.1+.3*age)*cos(curl*.83+1.)*age*2.+.55*age*age*strength;
        vec4 view=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*view;
        float size=mix((.2+1.12*sqrt(age))*strength,.034,ember);
        gl_PointSize=clamp(pointScale*size*980./max(.4,-view.z),1.,190.);
        roll=seeds.z*6.283+age*1.4;
        float fade=smoothstep(0.,.07,age)*pow(1.-age,1.45);
        // Do not fill the lens with a puff that drifts across it.
        fade*=smoothstep(1.2,4.,-view.z);
        vec3 lit=mix(vec3(.93,.5,.27),vec3(.4,.33,.55),smoothstep(0.,.2,age));
        tone=mix(vec4(lit,.3*fade),vec4(1.5,.58,.16,.9*fade*(.6+.4*sin(time*5.+seeds.z*40.))),ember);
      }`,
    fragmentShader:`varying vec4 tone;varying float roll,ember;
      void main(){
        vec2 q=gl_PointCoord-.5;
        float d=length(q);
        if(d>.5)discard;
        if(ember>1.5){
          float halo=1.-d*2.;
          gl_FragColor=vec4(tone.rgb,1.);
          #include <colorspace_fragment>
          gl_FragColor=vec4(gl_FragColor.rgb*(halo*halo*.5+pow(halo,6.)),0.);
          return;
        }
        vec2 r=mat2(cos(roll),-sin(roll),sin(roll),cos(roll))*q;
        float wisp=.62+.38*sin(r.x*9.+2.*sin(r.y*7.+roll))*sin(r.y*8.+roll);
        float body=pow(1.-smoothstep(.0,.5,d),1.35);
        float a=tone.a*mix(body*wisp,1.-smoothstep(.1,.5,d),ember);
        // Embers add their light, smoke covers what is behind it. Light encodes
        // the colour here, and must do so before it is weighed: a thin puff
        // encoded afterwards is many times too bright, and ten of them white.
        gl_FragColor=vec4(tone.rgb,1.);
        #include <colorspace_fragment>
        gl_FragColor=vec4(gl_FragColor.rgb*a,a*(1.-ember));
      }`
  }))
  smoke.name='Vesper · chimney smoke'
  smoke.renderOrder=20
  parent.add(smoke)
  return Object.assign(smoke,{tick:t=>{time.value=t}})
}

// A slack line between two points. Returns the point at u and gives its sag.
export function slack(a,b,sag){
  return (u,out=new T.Vector3())=>{
    out.lerpVectors(a,b,u);out.y-=sag*4*u*(1-u)
    return out
  }
}

const cord=new T.CylinderGeometry(1,1,1,3,1,true),bulb=new T.OctahedronGeometry(1),cap=new T.CylinderGeometry(.6,1,1,5,1,true)
const flag=new T.BufferGeometry()
flag.setAttribute('position',new T.Float32BufferAttribute([-1,0,0,1,0,0,0,-1,0, -1,0,0,0,0,0,0,-1,0].slice(0,9),3))
const paper=new T.SphereGeometry(1,7,5)
// Tie lanterns and flags to a line. The line swings most at the middle and
// carries whatever hangs from it, which swings a little farther by itself.
export function garland(field,a,b,{sag=.7,lights=0,flags=0,tints,lamps,phase=0,size=1}){
  const line=slack(a,b,sag),along=b.clone().sub(a),length=along.length()
  const side=new T.Vector3(along.z,0,-along.x).normalize(),pace=.95
  const loose=u=>.045*length*.3*Math.sin(Math.PI*u)
  const carried=(u,top,extra)=>({at:p=>{
    const d=loose(u)+Math.max(0,top-p.y)*extra
    return [side.x*d,0,side.z*d,pace,phase]
  }})
  const steps=Math.max(6,Math.round(length/1.1)),p=new T.Vector3(),q=new T.Vector3(),up=new T.Vector3(0,1,0)
  for(let i=0;i<steps;i++){
    line(i/steps,p);line((i+1)/steps,q)
    const m=new T.Matrix4().compose(p.clone().lerp(q,.5),new T.Quaternion().setFromUnitVectors(up,q.clone().sub(p).normalize()),new T.Vector3(.011,p.distanceTo(q)*1.02,.011))
    field.add(cord,0x3a2838,m,{at:o=>{
      const u=T.MathUtils.clamp(o.clone().sub(a).dot(along)/(length*length),0,1),d=loose(u)
      return [side.x*d,0,side.z*d,pace,phase]
    }})
  }
  const yaw=Math.atan2(along.x,along.z)
  for(let i=0;i<flags;i++){
    const u=(i+.5)/flags;line(u,p)
    field.add(flag,tints[i%tints.length],field.place(p.x,p.y+.01,p.z,.15*size,.34*size,1,0,yaw+Math.PI/2),{at:o=>{
      const d=loose(u),f=Math.max(0,p.y-o.y)
      return [side.x*(d+f*.34),f*.05,side.z*(d+f*.34),pace*1.0,phase+(f>.05?u*9:0)]
    }})
  }
  for(let i=0;i<lights;i++){
    const u=(i+.5+(flags?.5:0))/lights
    if(u>=1)continue
    line(u,p)
    const round=i%3!==1,s=size*(round?.15:.12),y=p.y-.13*size,move=carried(u,p.y,.16),tone=lamps[i%lamps.length]
    field.add(cord,0x3a2838,field.place(p.x,p.y-.06*size,p.z,.007,.13*size,.007),move)
    field.add(round?paper:bulb,tone,field.place(p.x,y-s*.9,p.z,s,s*(round?.92:1.6),s),move,1.25)
    field.add(cap,0xb87c4a,field.place(p.x,y-.01,p.z,s*.5,s*.24,s*.5),move)
    field.add(cord,0xe0a35c,field.place(p.x,y-s*(round?2.4:3),p.z,s*.1,s*.9,s*.1),move)
  }
}

// A silhouette for a roof: the creatures of this world, cut from sheet
// brass and set on a compass arrow.
const drawings={
  fox:[[-.55,-.06],[-.3,.04],[-.12,.02],[.12,.06],[.2,.2],[.24,.38],[.32,.25],[.4,.36],[.42,.2],[.58,.1],[.4,.05],[.3,-.02],[.3,-.24],[.24,-.24],[.2,-.06],[-.04,-.08],[-.08,-.24],[-.14,-.24],[-.14,-.07],[-.34,-.1],[-.5,-.2],[-.72,-.16],[-.8,.02],[-.7,.12]],
  moon:[[.1,.4],[-.16,.36],[-.34,.16],[-.37,-.06],[-.26,-.26],[-.04,-.38],[.2,-.36],[.06,-.24],[0,-.08],[.0,.1],[.05,.25]],
  koi:[[.62,.02],[.44,.15],[.2,.2],[.06,.36],[-.08,.2],[-.3,.1],[-.52,.26],[-.66,.3],[-.56,.04],[-.66,-.2],[-.5,-.16],[-.3,-.02],[-.06,-.12],[.02,-.26],[.16,-.14],[.42,-.1]],
  whale:[[.62,.04],[.56,.2],[.3,.28],[0,.24],[-.28,.12],[-.46,.16],[-.56,.34],[-.76,.36],[-.7,.2],[-.6,.06],[-.4,-.02],[-.2,-.1],[-.06,-.3],[.04,-.13],[.3,-.12],[.54,-.08]],
  moth:[[0,.1],[.1,.3],[.42,.42],[.56,.28],[.4,.04],[.46,-.14],[.3,-.3],[.12,-.16],[0,-.28],[-.12,-.16],[-.3,-.3],[-.46,-.14],[-.4,.04],[-.56,.28],[-.42,.42],[-.1,.3]],
  hare:[[.5,.08],[.42,.18],[.3,.2],[.06,.46],[.0,.44],[.14,.22],[.02,.1],[-.24,.12],[-.44,.02],[-.54,-.02],[-.52,.08],[-.62,.04],[-.56,-.1],[-.44,-.16],[-.6,-.28],[-.42,-.26],[-.2,-.14],[.1,-.12],[.34,-.26],[.42,-.24],[.24,-.06],[.36,.02]]
}
export const creatures=Object.keys(drawings)
const cut=new Map()
export function silhouette(kind){
  if(!cut.has(kind)){
    const s=new T.Shape(drawings[kind].map(([x,y])=>new T.Vector2(x,y)))
    cut.set(kind,new T.ExtrudeGeometry(s,{depth:.035,bevelEnabled:false}).translate(0,0,-.0175))
  }
  return cut.get(kind)
}
const rod=new T.CylinderGeometry(1,1,1,4,1,true),point=new T.ConeGeometry(1,1,4)
export function weathervane(field,kind,x,y,z,size,phase){
  const gold=0xf0b765,brass=0xc28549,turn=field.vane(x,z,phase)
  field.add(rod,brass,field.place(x,y+.33*size,z,.021*size,.66*size,.021*size),field.still)
  field.add(bulb,gold,field.place(x,y+.24*size,z,.06*size),field.still)
  // The four quarters stay put under the creature that turns.
  for(let i=0;i<2;i++)field.add(rod,brass,field.place(x,y+.3*size,z,.011*size,.5*size,.011*size,Math.PI/2,i*Math.PI/2),field.still)
  field.add(rod,brass,field.place(x,y+.52*size,z,.016*size,.95*size,.016*size,Math.PI/2,Math.PI/2),turn)
  field.add(point,gold,field.place(x+.53*size,y+.52*size,z,.06*size,.17*size,.03*size,0,0,-Math.PI/2),turn)
  field.add(silhouette(kind),gold,field.place(x,y+.87*size,z,.92*size,.92*size,size),turn,.1)
  if(kind==='moon')field.add(bulb,0xffe6a8,field.place(x+.17*size,y+.9*size,z,.07*size),turn,.9)
}

// A brass wheel with square teeth and four spokes.
const wheels=new Map()
function cog(teeth){
  if(!wheels.has(teeth)){
    const s=new T.Shape(Array.from({length:teeth*4},(_,i)=>{
      const a=(i+.5)*tau/(teeth*4),r=i%4<2?1:.84
      return new T.Vector2(r*Math.cos(a),r*Math.sin(a))
    }))
    for(let k=0;k<4;k++){
      const hole=new T.Path(),a=k*tau/4
      hole.moveTo(.24*Math.cos(a+.7),.24*Math.sin(a+.7))
      for(const [r,b] of [[.62,.2],[.64,.785],[.62,1.37],[.24,.87]])hole.lineTo(r*Math.cos(a+b),r*Math.sin(a+b))
      s.holes.push(hole)
    }
    wheels.set(teeth,new T.ExtrudeGeometry(s,{depth:.16,bevelEnabled:false}).translate(0,0,-.08))
  }
  return wheels.get(teeth)
}
// Two wheels in mesh on a wall. Teeth pass at the same speed on both.
export function train(field,p,heading,r,phase=0){
  const c=Math.cos(heading),s=Math.sin(heading),rate=.42
  const wheel=(du,dy,size,teeth,turn,tone)=>{
    const at=new T.Vector3(p.x+c*du,p.y+dy,p.z-s*du),move=field.clockwork(at,heading,turn)
    const m=new T.Matrix4().compose(at,new T.Quaternion().setFromEuler(new T.Euler(0,heading,phase+(teeth===8?tau/16:0),'YXZ')),new T.Vector3(size,size,size*.8))
    field.add(cog(teeth),tone,m,move)
    field.add(bulb,0xffe0a0,field.place(at.x+s*size*.1,at.y,at.z+c*size*.1,size*.17),move,.35)
  }
  wheel(0,0,r,12,rate,0xd79a55)
  wheel(r*1.17,r*1.12,r*.69,8,-rate*1.5,0xb8705a)
}

// A cat asleep: a loaf, a tucked head, two ears and a tail that will not
// quite keep still.
const loaf=new T.SphereGeometry(1,8,6),ear=new T.ConeGeometry(1,1,4)
export function sleepingCat(field,frame,tone,scale=1,phase=0){
  const set=(shape,col,x,y,z,a,b,c,rx=0,ry=0,rz=0,move=null)=>
    field.add(shape,col,frame.clone().multiply(field.place(x*scale,y*scale,z*scale,a*scale,b*scale,c*scale,rx,ry,rz)),move??field.still)
  // Its flank rises and falls as it breathes.
  const breath={at:p=>[0,.006*scale,0,1.25,phase]}
  set(loaf,tone,0,.1,0,.2,.12,.12,0,0,0,breath)
  set(loaf,tone,.17,.1,.05,.09,.08,.08)
  for(const s of [-1,1])set(ear,tone,.18+s*.035,.19,.045-s*.03,.032,.07,.02,0,.6,-s*.1)
  set(bulb,0xffe2c4,.245,.075,.078,.034,.026,.034)
  // The tail hangs over the edge. The curl runs down it to the tip.
  const curve=new T.CatmullRomCurve3([[-.17,.08,0],[-.25,.05,.07],[-.27,-.06,.12],[-.25,-.19,.13],[-.19,-.27,.14]].map(p=>new T.Vector3(...p)))
  const tail=new T.TubeGeometry(curve,10,.026,4),side=new T.Vector3(1,0,0).transformDirection(frame)
  field.add(tail,tone,frame.clone().multiply(field.place(0,0,0,scale)),{local:(x,y)=>Math.max(0,.09-y)/.36,at:(p,u)=>
    [side.x*.1*scale*u*u,.03*scale*u*u,side.z*.1*scale*u*u,1.5,phase-u*1.9]})
}
