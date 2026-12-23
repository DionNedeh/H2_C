import * as T from 'three'
import {fixed,copyMaterial} from './rendering.js'
import {weather} from './noise.js'
import {random,rgb} from './art.js'
import {elevation,here} from './land.js'
import {brass,cityRoutes,spot} from './isles.js'
import {clock} from './almanac.js'
import {tau,v,obstacles} from './motion.js'
import {turned} from './turnery.js'
import {tile,straps} from './harbor-atlas.js'
import {polar} from './harbor-mesh.js'
import {millSites} from './brasswick.js'
import {tempo,breath,brassware,foundry,spinners,wheelCards,cogWheel,placed,strut,train,matte,polished,patina,lampLit,steady,windward,swinging,gauge} from './clockwork.js'
import {foliate,leafFall,dressMaple} from './maples.js'
import {clockGardens,inGarden} from './brass-garden.js'

const gold=0xf0b45c,ivory=0xffe5ae,copper=0xb5623a,ink=0x331e39,half=Math.PI/2

// Every vent and chimney of the city, in one draw. A puff swells and thins
// as it climbs, and a chimney blows rings. All of them let go on the same
// breath, a little later the farther they stand from the clock: three quick
// puffs and a pause at a vent, and one slow ring at a chimney.
function steamWorks(parent,vents){
  const g=new T.PlaneGeometry(1,1),from=[],kind=[]
  for(const {p,ring=false,size=1,climb=2.2} of vents){
    const wait=Math.hypot(p.x-clock.x,p.z-clock.z)*.016
    for(let k=0;k<(ring?2:3);k++){
      from.push(p.x,p.y,p.z,size)
      kind.push(ring?1:0,k*(ring?.5:.11)-wait,climb,.37*k+p.x)
    }
  }
  g.setAttribute('vent',new T.InstancedBufferAttribute(new Float32Array(from),4))
  g.setAttribute('puff',new T.InstancedBufferAttribute(new Float32Array(kind),4))
  const m=new T.MeshBasicMaterial({transparent:true,depthWrite:false})
  m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{tempo,oldAge:{value:weather()}})
    shader.vertexShader='uniform float tempo; attribute vec4 vent,puff; varying vec2 mist; varying vec3 airing;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      // A ring hangs in the air for two breaths and a puff is gone in one.
      float life=fract(tempo*(puff.x>.5?${(breath/2).toFixed(3)}:${breath.toFixed(3)})+puff.y);
      float grown=1.-(1.-life)*(1.-life);
      // A ring slows until it hangs. A puff keeps climbing while it wears away.
      float rise=mix(life*(1.3-.3*life),grown,puff.x);
      vec3 at=vent.xyz+vec3(.55*life*life*sin(puff.w*3.+tempo*.2)+.5*life*life,puff.z*rise,-.35*life*life);
      vec4 mvPosition=viewMatrix*vec4(at,1.);
      // A ring lies level. Show as much of it as this view looks up or down.
      float level=mix(1.,clamp(abs(normalize(mvPosition.xyz).y*.6+.25),.3,1.),step(.5,puff.x));
      float wide=vent.w*mix(mix(.24,1.25,grown),mix(.3,1.5,grown),puff.x);
      mvPosition.xy+=position.xy*vec2(wide,wide*level*mix(1.5,1.,puff.x));
      gl_Position=projectionMatrix*mvPosition;
      mist=position.xy*2.;airing=vec3(life,puff.x,puff.w);
    `)
    shader.fragmentShader='uniform sampler2D oldAge; uniform float tempo; varying vec2 mist; varying vec3 airing;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      float r=length(mist),life=airing.x;
      vec4 curl=texture2D(oldAge,mist*.16+vec2(airing.z*.37,-tempo*.021));
      vec4 wisp=texture2D(oldAge,mist*.36+curl.rg*.2+airing.z);
      float puffed=1.-smoothstep(.1,1.,r+.8*(wisp.r-.5)+1.1*life*curl.b);
      float thick=mix(.4,.26,life),hoop=1.-smoothstep(0.,thick,abs(r-.7+.1*(curl.g-.5)));
      float body=mix(puffed*(.45+.8*wisp.g),hoop*(.65+.6*wisp.b),airing.y);
      diffuseColor.a=body*smoothstep(0.,.07,life)*(1.-smoothstep(mix(.12,.45,airing.y),1.,life))*mix(.54,.62,airing.y);
      // Lit from below by the lamps while it is young, by the dusk later.
      diffuseColor.rgb=mix(vec3(1.05,.68,.42),vec3(.7,.54,.68),smoothstep(.0,.6,life+.2*mist.y))*(.78+.4*curl.r);
    `)
  }
  const n=kind.length/4,mesh=new T.InstancedMesh(g,m,n),box=new T.Box3(),still=new T.Matrix4()
  for(let i=0;i<n;i++)mesh.setMatrixAt(i,still)
  for(const {p,climb=2.2} of vents)box.expandByPoint(v(p.x-1,p.y-.5,p.z-1.4)).expandByPoint(v(p.x+2,p.y+climb+1,p.z+1))
  mesh.boundingSphere=box.getBoundingSphere(new T.Sphere())
  mesh.renderOrder=3;mesh.name='Brasswick · Steam'
  parent.add(fixed(mesh))
  return mesh
}

// The letter tube runs from the boiler in the west along the fronts of the
// houses. Capsules shoot through it, a warm streak in blown glass.
function letterTube(parent,points){
  const curve=new T.CatmullRomCurve3(points,false,'centripetal'),length=curve.getLength()
  const g=new T.TubeGeometry(curve,Math.round(length*1.3),.15,8,false)
  const m=new T.MeshBasicMaterial({transparent:true,depthWrite:false})
  m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{tempo})
    shader.vertexShader='varying vec2 runAt; varying vec3 glassUp,glassEye;\n'+shader.vertexShader
      .replace('#include <project_vertex>',`#include <project_vertex>
        runAt=uv;glassUp=normalize(normalMatrix*normal);glassEye=-mvPosition.xyz;`)
    shader.fragmentShader='uniform float tempo; varying vec2 runAt; varying vec3 glassUp,glassEye;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      float s=runAt.x*${length.toFixed(2)},facing=clamp(abs(dot(normalize(glassUp),normalize(glassEye))),0.,1.);
      // Every thirteen metres a letter, nine metres a second.
      float near=(fract((s-tempo*9.)/13.)-.5)*13.;
      float pod=(1.-smoothstep(.3,.36,abs(near)))*smoothstep(.3,.6,facing);
      float caps=pod*smoothstep(.19,.23,abs(near));
      float wake=exp(-1.7*max(0.,-near-.3))*step(near,0.)*facing;
      float collar=1.-smoothstep(.06,.075,abs(fract(s/1.7+.5)-.5)*1.7);
      float rim=pow(1.-facing,2.);
      vec3 glass=vec3(.62,.74,.95)*(.16+.9*rim)+vec3(1.5,.7,.22)*.8*wake;
      glass+=vec3(1.,.9,.8)*smoothstep(.93,.985,dot(normalize(glassUp),normalize(vec3(-.35,.85,.4))));
      vec3 letter=mix(vec3(1.7,.95,.42),vec3(.72,.3,.13),caps);
      vec3 ring=vec3(.93,.58,.22)*(.35+.9*facing);
      diffuseColor.rgb=mix(mix(glass,letter,pod),ring,collar);
      diffuseColor.a=max(max(collar,pod),.2+.7*rim+.45*wake);
    `)
  }
  g.computeBoundingSphere()
  const mesh=new T.Mesh(g,m)
  mesh.name='Brasswick · Letter tube';mesh.renderOrder=2
  parent.add(fixed(mesh))
  return mesh
}

// The basket line: out from one mill past the great clock to the other, and
// home along the far side. A cable hangs in a shallow curve, and a basket
// swings in as it reaches a wheel. `t` in seconds, `i` counts the baskets.
export const baskets=6
const line=(()=>{
  const [a,b]=millSites.map(({u,w})=>spot(brass,u,w))
  const ends=[v(b.x,b.y+8.16,b.z),v(clock.x,clock.y+12.62,clock.z),v(a.x,a.y+8.16,a.z)]
  const along=ends[2].clone().sub(ends[0]).setY(0).normalize(),aside=v(along.z,0,-along.x)
  const at=(p,s,reach)=>p.clone().addScaledVector(aside,s*reach)
  const spans=[]
  for(const s of [-1,1]){
    const pts=[at(ends[0],s,2.05).addScaledVector(along,.2),at(ends[1],s,4.05),at(ends[2],s,2.05).addScaledVector(along,-.2)]
    if(s>0)pts.reverse()
    spans.push([pts[0],pts[1]],[pts[1],pts[2]])
  }
  return {spans:spans.map(([a,b])=>({a,b,length:a.distanceTo(b),sag:.042*a.distanceTo(b)})),aside,along}
})()
export const cables=line.spans
const turnaround=6.4
const lap=cables.reduce((n,s)=>n+s.length,0)+2*turnaround
const cableAt=({a,b,sag},f,out)=>{out.lerpVectors(a,b,f);out.y-=4*sag*f*(1-f);return out}
const facing=({a,b})=>Math.atan2(b.x-a.x,b.z-a.z),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
export function basketAt(t,i,out){
  let s=(t*1.45+i*lap/baskets)%lap
  for(let k=0;k<4;k++){
    const span=cables[k]
    if(s<span.length){
      cableAt(span,s/span.length,out.p)
      // The line bends at the clock. Lean into the turn and out of it again.
      const bend=k%2?cables[k-1]:cables[k+1],near=k%2?s:span.length-s
      out.heading=facing(span)+.5*wrap(facing(bend)-facing(span))*(1-T.MathUtils.smoothstep(near,0,1.6))
      return out
    }
    s-=span.length
    if(k%2===0)continue
    if(s<turnaround){
      // Round the bullwheel on the mill, in a half circle.
      const from=span.b,to=cables[(k+1)%4].a,f=s/turnaround,b=f*Math.PI
      const dir=facing(span)
      const cx=(from.x+to.x)/2,cz=(from.z+to.z)/2,rx=(from.x-to.x)/2,rz=(from.z-to.z)/2,r=Math.hypot(rx,rz)
      out.p.set(cx+rx*Math.cos(b)+Math.sin(dir)*r*.5*Math.sin(b),from.y+(to.y-from.y)*f,cz+rz*Math.cos(b)+Math.cos(dir)*r*.5*Math.sin(b))
      out.heading=dir-Math.sign(Math.sin(dir)*rz-Math.cos(dir)*rx)*b
      return out
    }
    s-=turnaround
  }
  return out
}
function basketLine(main,ware,updates){
  const {aside}=line
  // Two bullwheels lie flat on the mills, and four arms reach out from the
  // gallery of the clock to hold the line clear of its dials.
  const p=v(0,0,0),q=v(0,0,0)
  for(const span of cables)for(let i=0;i<12;i++){
    cableAt(span,i/12,p);cableAt(span,(i+1)/12,q)
    ware.add(new T.CylinderGeometry(.022,.022,1,3,1,true),0x57332c,matte,strut(p.toArray(),q.toArray(),1))
  }
  for(const {a} of [cables[0],cables[2]]){
    const o=v((a.x+cables[a===cables[0].a?3:1].b.x)/2,a.y,(a.z+cables[a===cables[0].a?3:1].b.z)/2)
    ware.add(cogWheel(24,2.02,.12,4,.14).rotateX(half),copper,patina,placed(o.x,o.y+.02,o.z))
    ware.add(new T.CylinderGeometry(.28,.34,.34,8),gold,polished,placed(o.x,o.y,o.z))
  }
  for(const s of [-1,1]){
    const tip=[clock.x+aside.x*4.05*s,clock.y+12.7,clock.z+aside.z*4.05*s]
    for(const [r,h] of [[2.3,12.72],[2.75,11.98]])
      ware.add(new T.BoxGeometry(1,1,1),gold,polished,strut([clock.x+aside.x*r*s,clock.y+h,clock.z+aside.z*r*s],tip,.1,.07))
    ware.add(cogWheel(12,.34,.08,4).rotateY(Math.atan2(aside.x,aside.z)),gold,polished,placed(tip[0],tip[1],tip[2]))
  }
  const car=foundry()
  const body=turned([[-1.72,.12,0xffffff],[-1.66,.36,0xffffff],[-1.36,.52,0xffffff],[-1.22,.54,0xffffff],[-1.22,.47]],8)
  car.add(body,0xa8423c,matte)
  car.add(turned([[-1.25,.545,0xffffff],[-1.18,.545]],8),gold,polished)
  car.add(turned([[-1.62,.4,0xffffff],[-1.56,.44]],8),gold,polished)
  car.add(turned([[-1.2,.46,0xffffff],[-1.14,0]],8),0x3a2430,matte)
  car.add(turned([[-.52,.62,0xffffff],[-.48,.62,0xffffff],[-.24,.34,0xffffff],[-.08,.06,0xffffff],[.04,.03]],8),0x2f8f7e,patina)
  car.add(turned([[-.56,.6,0xffffff],[-.5,.64]],8),gold,polished)
  for(let i=0;i<5;i++){
    const a=i*tau/5
    car.add(new T.CylinderGeometry(.02,.02,.72,3,1,true),gold,polished,placed(.49*Math.sin(a),-.86,.49*Math.cos(a)))
    car.add(new T.OctahedronGeometry(.05),0xffd98a,lampLit,placed(.6*Math.sin(a+.6),-.6,.6*Math.cos(a+.6),0,1,1.5,1))
  }
  car.add(new T.IcosahedronGeometry(.14),0xffc166,lampLit,placed(0,-.72,0))
  car.add(new T.BoxGeometry(.05,.3,.05),gold,polished,placed(0,.1,0))
  car.add(new T.TorusGeometry(.09,.03,4,8).rotateY(half),gold,polished,placed(0,.0,0))
  const cars=new T.InstancedMesh(car.shape(),copyMaterial(brassware),baskets)
  cars.name='Brasswick · Basket line'
  cars.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const box=new T.Box3()
  for(const {a,b,sag} of cables)box.expandByPoint(p.copy(a).setY(a.y+1)).expandByPoint(p.copy(b).setY(Math.min(a.y,b.y)-sag-2))
  cars.boundingSphere=box.expandByScalar(2).getBoundingSphere(new T.Sphere())
  main.add(cars)
  const model=new T.Object3D(),place={p:model.position,heading:0}
  model.rotation.order='YXZ'
  updates.push(t=>{
    if(!cars.visible)return
    for(let i=0;i<baskets;i++){
      basketAt(t,i,place)
      model.rotation.set(.035*Math.sin(t*1.3+i*2),place.heading,.05*Math.sin(t*1.7+i))
      model.updateMatrix();cars.setMatrixAt(i,model.matrix)
    }
    cars.instanceMatrix.needsUpdate=true
  })
  return cars
}

// Rails of brass let into the paving, a mark for each half metre and a long
// one for each fifth. A bead of lamplight steps along them towards the
// clock, one mark to a beat, as the seconds do on a watch.
function minuteRails(parent,street){
  const p=[],rail=[],index=[],laid=[]
  cityRoutes[brass.id-1].forEach((road,id)=>{
    const wide=id?.72:.95
    let run=0,row=-1
    for(let i=1;i<road.length-1;i+=2){
      const a=road[i-1],c=road[i+1],{x,z}=road[i],l=Math.hypot(c.x-a.x,c.z-a.z)
      run+=l
      const clear=laid.every(([u,w,k])=>k===id||(u-x)**2+(w-z)**2>1.7**2)&&Math.hypot(x-clock.x,z-clock.z)>5.95&&street(x,z)<-.9
      if(!clear){row=-1;continue}
      const nx=(c.z-a.z)/l,nz=-(c.x-a.x)/l,base=p.length/3
      for(const s of [-1,0,1]){
        const u=x+nx*s*wide,w=z+nz*s*wide
        p.push(u,elevation(u,w)+.022,w);rail.push(run,s*wide,wide)
      }
      if(row>=0)for(const k of [0,1])index.push(row+k,row+k+1,base+k,base+k,row+k+1,base+k+1)
      row=base;laid.push([x,z,id])
    }
  })
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('rail',new T.Float32BufferAttribute(rail,3))
  g.setIndex(index);g.computeBoundingSphere()
  const m=new T.MeshBasicMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4})
  m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{tempo,oldAge:{value:weather()}})
    shader.vertexShader='attribute vec3 rail; varying vec3 railAt; varying vec2 groundAt;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nrailAt=rail;groundAt=position.xz;')
    shader.fragmentShader='uniform float tempo; uniform sampler2D oldAge; varying vec3 railAt; varying vec2 groundAt;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      float s=railAt.x,side=abs(railAt.y),gaugeAt=railAt.z-.13;
      vec2 fine=max(vec2(fwidth(s),fwidth(railAt.y)),vec2(.003));
      float track=abs(side-gaugeAt)-.024;
      float mark=floor(s*2.+.5),major=1.-step(.5,mod(mark+1000.,5.));
      float tick=max(abs(fract(s*2.+.5)-.5)*.5-mix(.011,.02,major),abs(side-gaugeAt+mix(.12,.2,major))-mix(.07,.15,major));
      float jewel=mix(9.,abs(fract(s*2.+.5)-.5)*.5+side*.55-.07,major);
      float cut=clamp(.5-track/fine.y,0.,1.);
      cut=max(cut,clamp(.5-tick/max(fine.x,fine.y),0.,1.));
      float stone=clamp(.5-jewel/max(fine.x,fine.y),0.,1.);
      float groove=(1.-smoothstep(.0,.05,min(track,min(tick,jewel))))*(1.-max(cut,stone));
      // The bead rests on each mark and hurries over to the next.
      float beat=tempo*1.7,step=floor(beat)+smoothstep(.55,1.,fract(beat));
      float off=(fract((s-step*.5)/11.)-.5)*11.;
      float bead=exp(-off*off*7.)+.35*exp(-1.6*max(0.,-off))*step_(off);
      vec4 worn=texture2D(oldAge,groundAt*.9);
      vec3 metal=mix(vec3(.38,.17,.045),vec3(.78,.42,.12),worn.r)*(.6+.55*worn.g);
      metal=mix(metal,vec3(.05,.17,.14),.6*smoothstep(.54,.68,worn.b));
      vec3 enamel=vec3(.03,.23,.22)*(.7+.6*worn.r);
      vec3 seen=mix(metal,enamel,stone*(1.-cut))+vec3(1.9,.92,.3)*bead*(.35+.65*stone);
      float far=1.-smoothstep(16.,38.,distance(cameraPosition.xz,groundAt));
      diffuseColor.rgb=mix(vec3(.05,.02,.06),seen,max(cut,stone));
      diffuseColor.a=max(max(cut,stone)*.95,groove*.6)*far;
    `).replace('void main() {','float step_(float x){return x<0.?1.:0.;}\nvoid main() {')
  }
  const mesh=new T.Mesh(g,m)
  mesh.name='Brasswick · Minute rails';mesh.renderOrder=0
  parent.add(fixed(mesh))
  return mesh
}

// A blown bulb with its filament. The glass is seen edge-on by the way it
// turns from the eye, and the wire is drawn on the disc that faces us.
function filaments(parent,bulbs){
  const m=new T.MeshBasicMaterial()
  m.onBeforeCompile=shader=>{
    shader.uniforms.tempo=tempo
    shader.vertexShader='varying vec3 bulbUp,bulbEye; varying float bulbId;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      bulbUp=normalize(normalMatrix*(mat3(instanceMatrix)*(position)));bulbEye=-mvPosition.xyz;
      bulbId=instanceMatrix[3].x+instanceMatrix[3].z;
    `)
    shader.fragmentShader='uniform float tempo; varying vec3 bulbUp,bulbEye; varying float bulbId;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      vec3 n=normalize(bulbUp),e=normalize(bulbEye);
      float facing=clamp(dot(n,e),0.,1.);
      vec2 p=n.xy;
      float wire=min(abs(p.x-.3*sin(p.y*13.)*(1.-smoothstep(.42,.5,abs(p.y)))),9.);
      wire=max(wire-.045,abs(p.y)-.46);
      float soft=max(fwidth(p.x)+fwidth(p.y),.02);
      float glow=.93+.07*sin(tempo*2.1+bulbId);
      float hot=clamp(.5-wire/soft,0.,1.)*(1.-smoothstep(.25,.9,soft*3.));
      float halo=exp(-3.2*dot(p*vec2(1.25,.9),p*vec2(1.25,.9)));
      diffuseColor.rgb=mix(vec3(.74,.27,.07),vec3(1.05,.6,.2),halo)*glow;
      diffuseColor.rgb+=vec3(1.1,.95,.62)*hot*glow+vec3(1.,.62,.3)*.5*pow(1.-facing,2.5);
      diffuseColor.rgb+=vec3(.9)*smoothstep(.965,.99,dot(n,normalize(vec3(-.45,.6,.62))));
    `)
  }
  const g=new T.SphereGeometry(1,8,6),globes=new T.InstancedMesh(g,m,bulbs.length)
  bulbs.forEach(([x,y,z],i)=>{globes.setMatrixAt(i,placed(x,y,z,0,.192,.32,.192));globes.setColorAt(i,rgb(0xffffff))})
  globes.name='Brasswick · Filament lamps'
  globes.computeBoundingSphere()
  parent.add(fixed(globes))
  return globes
}

// Whatever makes Brasswick a clock and not a town with a clock in it. The
// planners in ports.js report houses, trees and lamps here as they place
// them, and everything is cast together at the end.
export function brassworks(ctx){
  const {close,main,put,far,lamps,solid,updates,metal,roof}=ctx
  const leaves=foliate(close),cards=wheelCards(),near=wheelCards(),turns=spinners(),ware=foundry()
  const trees=[],bulbs=[],vents=[],fronts=[],rnd=random(30871)
  const wheels=(frame,rows,module,rate,tints=[gold,copper,metal],old=[.1,.7,.35])=>
    cards.mount(frame,train(rows,module,rate),tints,old,.13)

  // Dress the front of a house on the crescent. Broad shapes go into the
  // mesh of the terrace itself, which is seen across the water, and the
  // fittings into the street's own batches.
  function house(m,{x,y,z,w,h,angle,j,top,domed,col}){
    const cs=Math.cos(angle),sn=Math.sin(angle),k=fronts.length
    const at=(u,o)=>[x+u*cs+o*sn,z-u*sn+o*cs],face=1.6
    fronts.push({x,y,z,w,h,angle,at})
    const lot=(u,o)=>{const [a,b]=at(u,o);return elevation(a,b)}
    const side=k%2?1:-1
    const fix=(type,tint,u,l,o,a,b,c,rx=0,ry=0,rz=0,light=false)=>{const [p,q]=at(u,o);put(type,tint,p,y+l,q,a,b,c,rx,angle+ry,rz,light)}
    // An oriel turret on the upper floor: a corbel, a band of windows and a
    // little copper cap with a finial.
    if(k%3!==1){
      const u=side*(w*.5-.72),[p,q]=at(u,face+.05),b=y+h*.46,tall=h*.2+.5
      m.turn(p,b-.62,q,[[.06,0,.6],[.22,.16,.7],[.66,.62]],9,tile.panel,metal,1)
      m.turn(p,b,q,[[.66,0,.92],[.66,tall]],9,tile.gallery,col,1.42,3,.17)
      m.turn(p,b+tall,q,[[.78,0],[.78,.1]],9,0,metal,1.2)
      cap(m,p,b+tall+.1,q,[[.78,0],[.62,.34],[.3,.68],[.08,1],[0,1.42]],9,k)
      lamps.light(p,b+tall*.5,q,2.6,0xffa650,.4)
    }
    // A workshop behind the shutters: a warm pane, a train of wheels turning
    // in front of it and a pendulum beating beside them.
    if(k%2===0){
      const u=-side*w*.13,wide=1.72,l=.42,tall=Math.min(1.75,h*.29)
      const pane=(o,a,b,c,d,id,hue,low,high)=>m.face(corner(a,b,o),corner(c,b,o),corner(c,d,o),corner(a,d,o),id,hue,low,high)
      const corner=(a,b,o)=>{const [p,q]=at(a,o);return [p,y+b,q]}
      pane(face+.05,u-wide/2-.1,l-.1,u+wide/2+.1,l+tall+.1,0,metal,.62,1.1)
      pane(face+.075,u-wide/2,l,u+wide/2,l+tall,0,0xffa449,1.12,.62)
      const [p,q]=at(u,face+.16)
      const frame=placed(p,y+l+tall*.5,q,angle)
      const s=tall/1.75
      wheels(frame.clone().multiply(placed(-.42,-.2*s,0)),[[16,0,5],[10,.62,4],[13,-.35,5]],.055*s,.42)
      cards.add(frame.clone().multiply(placed(.62,.12*s,.02,0,.56*s)),{teeth:0,spokes:swinging,rate:2.5133,phase:k},gold)
      for(const e of [-1,1])fix('gilt',metal,u+e*(wide/2+.05),l+tall/2,face+.1,.09,tall+.2,.12)
      for(const e of [-.05,tall+.05])fix('gilt',metal,u,l+e,face+.1,wide+.2,.09,.16)
      fix('walnut',0x6b3a35,u,l-.17,face+.24,wide+.3,.07,.34)
      lamps.light(p,y+l+tall*.5,q,3,0xff9a3e,.42)
      // The glow on the lawn below comes from the window.
      ctx.source(at(u,face+1)[0],lot(u,face+1)+2.2,at(u,face+1)[1],0xff9a3e,3.4)
    }else{
      // A balcony on brackets over the awning, with a rail of turned posts
      // and washing-day wheels: the winch of a goods hoist.
      const b=.34+straps(h,true)[0],wide=w*.62
      const [p,q]=at(0,face+.42)
      m.block(p,y+b-.12,q,wide,.14,.92,angle,tile.panel,metal)
      for(const e of [-1,0,1])fix('gilt',metal,e*wide*.42,b-.3,face+.25,.07,.5,.07,.75)
      for(let i=0;i<=8;i++)fix('copper',metal,(i/8-.5)*(wide-.1),b+.28,face+.84,.022,.52,.022)
      fix('gilt',gold,0,b+.55,face+.84,wide,.055,.07)
      for(const e of [-1,1]){
        fix('gilt',gold,e*(wide/2-.04),b+.55,face+.43,.055,.055,.84)
        fix('gem',ivory,e*(wide/2-.04),b+.69,face+.84,.06,.1,.06,0,0,0,true)
      }
    }
    // Wheels on the upper wall, as large as the windows and in no hurry.
    // A round window behind them is lit, and shows their teeth from afar.
    if(k%3===1){
      const l=y+h*.79,frame=o=>{const [p,q]=at(0,face+o);return placed(p,l,q,angle)}
      ware.add(new T.CircleGeometry(1.06,22),0xf08a34,lampLit,frame(.06))
      ware.add(turned([[-.06,1.2,0xffffff],[.12,1.2,0xffffff],[.16,1.12,0xffffff],[.12,1.04,0xffffff],[0,1.02]],22).rotateX(half),gold,polished,frame(.05))
      for(let i=0;i<12;i+=3)ware.add(new T.BoxGeometry(.06,.2,.05),ink,matte,frame(.09).multiply(new T.Matrix4().makeRotationZ(i*tau/12)).multiply(placed(0,.93,0)))
      wheels(frame(.16),[[24,0,6],[13,.75,5],[11,2.6+half,4]],.058,.16,[copper,gold,metal],[.75,.15,.4])
      const [p,q]=at(0,face+.5)
      lamps.light(p,l,q,3.6,0xff9440,.4)
    }
    // Stacks at the back of the roof. One of each pair blows rings.
    const [p,q]=at(-side*w*.33,-1),low=top-(domed?.3:1.4)
    m.block(p,low,q,.46,domed?1.5:2.2,.46,angle,tile.panel,0xb0655a)
    m.block(p,low+(domed?1.5:2.2),q,.62,.13,.62,angle,0,metal)
    const lid=low+(domed?1.63:2.33)
    m.turn(p,lid,q,[[.13,0],[.15,.42],[.21,.44],[.19,.54]],6,0,0xc66f45,1.1)
    if(k%2===0)vents.push({p:v(p,lid+.5,q),ring:true,climb:3.4,size:1.25})
    // Dormers break the long slopes of the hipped roofs.
    if(!domed)for(const e of w>3.9?[-1,1]:[0]){
      const [a,b]=at(e*w*.2,1.28),l=top+.5
      m.block(a,l-.35,b,.74,1.02,1,angle,0,0x8b4651)
      const [c,d]=at(e*w*.2,1.785)
      const corner=(u,l)=>[c+u*cs,l,d-u*sn]
      m.face(corner(-.25,l-.18),corner(.25,l-.18),corner(.25,l+.42),corner(-.25,l+.42),tile.lantern,0xffffff,1.05)
      const ridge=(s,o)=>{const [a,b]=at(e*w*.2+s*.5,.75+o);return [a,l+.62,b]}
      const peak=o=>{const [a,b]=at(e*w*.2,.75+o);return [a,l+1.12,b]}
      m.face(ridge(-1,1.16),ridge(1,1.16),peak(1.16),null,0,0x8b4651,.95)
      m.face(ridge(1,1.16),ridge(1,-.4),peak(-.4),peak(1.16),0,roof,1.05,1.3)
      m.face(ridge(-1,-.4),ridge(-1,1.16),peak(1.16),peak(-.4),0,roof,.85,1.1)
    }
    // Copper pipes climb the corner, with a valve wheel, a gauge and a leak.
    const u=side*(w/2-.02),deep=face+.13,rise=h*.9
    const foot=lot(u,deep)-y-.1
    fix('copper',copper,u,(foot+rise)/2,deep,.06,rise-foot,.06)
    fix('copper',0x8d4a35,u-side*.17,(foot+rise*.62)/2,deep,.045,rise*.62-foot,.045)
    fix('copper',copper,u-side*.3,rise*.62,deep,.045,.3,.045,0,0,half)
    for(const l of [.45,h*.33,h*.62,rise])fix('copper',gold,u,l,deep,.095,.1,.095)
    const [a,b]=at(u,deep+.13)
    near.add(placed(a,y+1.5,b,angle,.2),{teeth:0,spokes:gauge,rate:1.3,phase:-.4+.5*rnd()},gold)
    const [c,d]=at(u-side*.17,deep+.12)
    near.add(placed(c,y+.86,d,angle,.15),{teeth:8,spokes:4,rate:0,phase:rnd()},0xc8412f)
    if(k%2)vents.push({p:v(...[at(u,deep+.1)].flatMap(([p,q])=>[p,y+.3+foot,q])),size:.7,climb:1.5})
    // The sleeping hoist: a beam from the gable, a pulley and a crate.
    if(k%4===3&&k%3!==1){
      const l=h+.02,o=face+1
      fix('walnut',0x6b3a35,-side*w*.2,l-.12,o-.55,.13,.16,1.5)
      const [a,b]=at(-side*w*.2,o+.02)
      near.add(placed(a,y+l-.32,b,angle+half,.17),{teeth:12,spokes:4,rate:.6,phase:0},gold)
      fix('copper',0xc9a06a,-side*w*.2,l-1.35,o+.02,.014,2.1,.014)
      fix('walnut',0x9a5a3c,-side*w*.2,l-2.62,o+.02,.46,.42,.46,0,.4)
      for(const e of [-.14,.14])fix('gilt',metal,-side*w*.2,l-2.62+e,o+.02,.48,.045,.48,0,.4)
    }
  }
  // A shop on the high road wears its train up the back corner of either
  // side wall, beside a pipe with a gauge, and one of its stacks is alight.
  function shop({matrix,scale},variant){
    for(const s of [-1,1]){
      const wall=matrix.clone().multiply(placed(s*1.76,0,0,s*half))
      wheels(wall.clone().multiply(placed(-s*1.08,.86,.05)),[[13,0,5],[9,1.35,4],[14,1.75,5],[8,1.4,4],[12,1.72,5]],.045,(variant%2?1:-1)*.3)
      const lay=(type,tint,x,y,z,a,b,c,rz=0)=>put(type,tint,x,y,z,a,b,c,0,0,rz,false,wall)
      lay('copper',copper,s*1.06,2.3,.07,.05,4.4,.05)
      lay('copper',0x8d4a35,s*.9,1.1,.07,.04,2,.04)
      lay('copper',copper,s*.98,2.1,.07,.04,.2,.04,half)
      for(const h of [.4,2.1,4.4])lay('copper',gold,s*1.06,h,.07,.085,.09,.085)
      near.add(wall.clone().multiply(placed(s*1.06,1.5,.16,0,.17)),{teeth:0,spokes:gauge,rate:1.1,phase:.6*rnd()-.3},gold)
      near.add(wall.clone().multiply(placed(s*.9,.8,.15,0,.13)),{teeth:8,spokes:4,rate:0,phase:rnd()},0xc8412f)
    }
    vents.push({p:v(variant%2?1.26:-1.26,7.75,-.74).applyMatrix4(matrix),ring:true,climb:2.8,size:1})
  }
  // Three wheels ride on the lintel of the station gate, the first thing a
  // passenger sees. They are the same three from the platform and the town.
  function gate(arch){
    for(const back of [0,1]){
      const frame=arch.clone().multiply(placed(0,5.42,0,back*Math.PI)).multiply(placed(0,0,.05)),rate=back?-.2:.2
      const [hub,right]=train([[22,0,6],[13,-.32,5]],.062,rate),left=train([[22],[13,Math.PI+.32,5]],.062,rate)[1]
      cards.mount(frame,[hub,right,left],[gold,copper,copper],[.2,.6,.6],.12)
    }
  }
  // Domes are clad in overlapping copper plates between bright ribs. Rain
  // has drawn the red out of them in green tears, more down some runs of
  // plates than others, and the lip of each plate shades the next below it.
  function cap(m,x,y,z,profile,n,seed){
    const last=profile.length-1,own=random(811+seed*7),rib=n>9?.13:0
    for(let i=0;i<n;i++){
      const a=i*tau/n,b=a+rib*tau/n,c=(i+1)*tau/n,wet=own(),shade=.78+.27*Math.cos((b+c)/2+2.29)
      for(let j=1;j<=last;j++){
        const [r0,h0]=profile[j-1],[r1,h1]=profile[j],age=.75*wet+.4*own()-.05-.14*(j===last)
        const plate=(from,to,hue,low,high)=>m.face(polar(x,y+h0,z,r0,from),polar(x,y+h0,z,r0,to),polar(x,y+h1,z,r1,to),
          r1?polar(x,y+h1,z,r1,from):null,0,hue,low,high)
        if(rib&&r1)plate(a,b,0xffc673,shade*.95,shade*1.1)
        plate(r1?b:a,c,coppers[Math.min(4,Math.floor(age*5))],shade*1.04,shade*.72)
      }
    }
  }
  // A weathercock for a finial: a running fox, with the arrow at its nose.
  function vane(x,y,z){
    const pin=v(x,y,z),fox=new T.Shape([[-.6,.3],[-.42,.16],[-.2,.2],[-.24,0],[-.14,0],[-.08,.16],[.14,.16],[.24,.0],[.33,.03],[.26,.2],[.36,.3],[.52,.31],[.38,.42],[.36,.52],[.29,.44],[.12,.36],[-.16,.36],[-.32,.32],[-.46,.46]].map(q=>new T.Vector2(...q)))
    turns.add(new T.ExtrudeGeometry(fox,{depth:.035,bevelEnabled:false}).translate(0,.14,-.017),gold,polished,null,pin,windward,0,x)
    turns.add(new T.BoxGeometry(1.24,.03,.03),copper,patina,placed(0,.1,0),pin,windward,0,x)
    turns.add(new T.ConeGeometry(.07,.2,4).rotateZ(-half),gold,polished,placed(.7,.1,0),pin,windward,0,x)
    put('copper',metal,x,y,z,.02,.5,.02)
  }
  // A songbird of tin and brass on a lamp. It follows the breeze a little
  // and the key in its back never quite runs down.
  function songbird(x,y,z,seed){
    const pin=v(x,y,z),tint=[0x2f8f8a,0xc2533a,0x7a4fb0,0xe0a03a][seed%4]
    const bird=(shape,hue,grade,at)=>turns.add(shape,hue,grade,at,pin,windward,0,seed*1.9)
    bird(new T.SphereGeometry(1,6,4),tint,matte,placed(0,.13,0,0,.085,.09,.13,-.35))
    bird(new T.IcosahedronGeometry(1,0),tint,matte,placed(0,.25,.075,0,.065))
    bird(new T.ConeGeometry(.024,.08,4).rotateX(half),gold,polished,placed(0,.245,.16))
    for(const s of [-1,1]){
      bird(new T.OctahedronGeometry(1),gold,polished,placed(s*.078,.14,-.02,s*.2,.02,.055,.11,-.5))
      bird(new T.OctahedronGeometry(1),ivory,lampLit,placed(s*.05,.268,.105,0,.014))
    }
    bird(new T.BoxGeometry(.075,.014,.16),gold,polished,placed(0,.07,-.17,0,1,1,1,-.5))
    turns.add(new T.CylinderGeometry(.01,.01,.08,3,1,true),gold,polished,placed(0,.24,-.045),pin,steady,1.6)
    for(const s of [-1,1])turns.add(new T.TorusGeometry(.03,.01,3,6),gold,polished,placed(s*.034,.3,-.045),pin,steady,1.6)
  }
  function lamp(x,y,z,tall){
    bulbs.push([x,y,z])
    if(bulbs.length%3===1)songbird(x,y+.78,z,bulbs.length)
  }
  function finish(){
    const up=v(0,1,0),lie={at:v(0,0,0),up}
    const litter=(x,z)=>{
      if(ctx.street(x,z)<.3||inGarden(x,z,.2))return null
      up.set(elevation(x-.3,z)-elevation(x+.3,z),.6,elevation(x,z-.3)-elevation(x,z+.3)).normalize()
      lie.at.set(x,elevation(x,z)+.035,z)
      return lie
    }
    for(const [i,tree] of trees.entries())dressMaple(tree,i,{leaves,cards:near,put,metal,litter,
      free:(x,z)=>ctx.street(x,z)<.12||ctx.gateway.distanceToPoint(new T.Vector2(x,z))<.6?null:elevation(x,z)})
    leafFall(close,trees)
    const {steam,bodies}=clockGardens(ctx,{leaves,turns,cards:near})
    for(const b of bodies){
      solid(...b)
      obstacles.at(-1).ornament=true
    }
    for(const p of steam)vents.push({p,size:.85,climb:1.7})
    // Four gratings breathe at the edge of the square, around the clock.
    for(let i=0;i<4;i++){
      const a=.6+i*half,p=here(clock.x+6.6*Math.sin(a),clock.z+6.6*Math.cos(a))
      for(let k=-2;k<=2;k++)put('gilt',metal,p.x+.13*k,p.y+.02,p.z,.05,.05,.62)
      for(const s of [-1,1])put('gilt',gold,p.x,p.y+.025,p.z+.31*s,.72,.06,.06)
      vents.push({p,size:1.1,climb:2})
    }
    const cars=basketLine(main,ware,updates)
    // The tube leaves the boiler, passes along the last house of the row and
    // crosses the south shore on crooked posts to the first house of the next.
    const {x,y,z}=ctx.exchange,post=[fronts.at(-1),fronts[0]]
    const run=[v(x,y,z),v(x,y+.7,z),v(x+.5,y+1.15,z+.7)]
    for(const f of post){
      const o=1.98,l=f===post[0]?4.1:3.5
      if(f!==post[0])for(let j=1;j<6;j++){
        const a=(34+j)*tau/38,{x,y,z}=spot(brass,28.7*Math.sin(a),28.7*Math.cos(a))
        run.push(v(x,y+3.75,z))
        if(ctx.street(x,z)<.3||!ctx.free(x,z,.25)||inGarden(x,z,.3))continue
        const u=x+.42*Math.sin(a),w=z+.42*Math.cos(a),floor=elevation(u,w)
        put('copper',metal,u,floor+1.95,w,.05,4,.05)
        for(const h of [.06,1.1,3.9])put('copper',gold,u,floor+h,w,.11,.11,.11)
        put('gilt',metal,x+.21*Math.sin(a),y+3.98,z+.21*Math.cos(a),.05,.05,.5,0,a)
        put('gem',ivory,u,floor+4.1,w,.06,.16,.06,0,0,0,true)
        solid(u,floor-.1,w,.13,4.2)
        obstacles.at(-1).ornament=true
      }
      for(const e of [-1,1]){
        const s=e*(f.w/2+.1),[u,w]=f.at(-s,o)
        run.push(v(u,f.y+l,w))
        put('gilt',metal,(u+f.at(-s*.9,1.55)[0])/2,f.y+l-.17,(w+f.at(-s*.9,1.55)[1])/2,.07,.07,.56,0,f.angle)
        put('copper',gold,u,f.y+l,w,.21,.12,.21,half,f.angle+half)
      }
    }
    letterTube(close,run)
    const rails=minuteRails(close,ctx.street)
    for(const f of [fronts[4],fronts[8],fronts[12]].filter(Boolean))if(f.tip)vane(f.x,f.tip,f.z)
    ware.flush(main,'Brasswick · Line and brackets')
    const wall=cards.flush(main)
    near.flush(close,'Brasswick · Gauges and grafts')
    turns.flush(close)
    const mist=steamWorks(main,vents),globes=filaments(main,bulbs)
    leaves.flush()
    // From Vesper the smallest of these would be less than a pixel.
    updates.push((t,camera,s)=>{
      tempo.value=t
      const d=(s.p.x-brass.x)**2+(s.p.z-brass.z)**2
      mist.visible=cars.visible=wall.visible=d<104**2
    })
    return {rails,globes}
  }
  return {house,cap,lamp,shop,gate,trees,fronts,finish}
}
const coppers=[0xc4683c,0xa4593c,0x86795c,0x4c8f7d,0x62a893]
