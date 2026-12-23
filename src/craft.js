import * as T from 'three'
import {tau,v} from './motion.js'
import {joint,mesh,random,batcher} from './art.js'
import {fixed,pointScale} from './rendering.js'
import {spring,springPoint} from './springs.js'
import {orderParcel} from './citizens.js'
import {furniture,stationKeys} from './places.js'
import {roomCast} from './resident-framing.js'
import {sculptor} from './roomware.js'
import {roomState} from './roomlight.js'

// The look of the work itself. src/visits.js decides what is right and when.
// This file only watches its state and answers: things to choose from hop up
// over the bench, the chosen one leaps in, a mistake shakes its head, and the
// finished order rides at Nyx's shoulder until somebody takes it.
const pi=Math.PI,gold=0xffc671,brass=0xb87546,cream=0xffe1b8,navy=0x33253e,wood=0x6e3531
const {clamp,smoothstep,lerp}=T.MathUtils
const dome=(p,c,x,y,z,r,h=r)=>p('dome',c,x,y,z,r,h,r)
const bloom=(p,n,r,c,heart,tilt=-.6)=>{
  p('pole',0x5c8f58,0,-.1,0,.008,.16,.008);for(const s of [-1,1])p('leaf',0x4f8a5a,s*.035,-.1,0,.034,.014,.02,0,0,s*.5)
  for(let i=0;i<n;i++){const a=i*tau/n;p('orb',c,r*.6*Math.sin(a),.01,r*.6*Math.cos(a),r*.36,r*.14,r*.5,tilt,a)}
  p('orb',heart,0,.02,0,r*.26,r*.22,r*.26)
}
const ringOf=(p,n,r,c)=>{for(let i=0;i<n;i++){const a=i*tau/n;p('cube',c,r*Math.sin(a),r*Math.cos(a),0,r*.32,r*.34,.045,0,0,-a)}
  p('band',c,0,0,0,r*.84,r*.84,.4);p('band',c,0,0,0,r*.28,r*.28,.34);for(let i=0;i<3;i++)p('cube',c,0,0,0,r*.13,r*1.6,.03,0,0,i*pi/3)}
const gearOf=c=>p=>{const q=p.tilt(new T.Matrix4());ringOf((n,d,...r)=>q(n==='cube'?'gilt':n==='band'?'hoop':n,d,...r),11,.13,c)}
const flask=c=>p=>{p('flask',c,0,-.15,0,.09,.105,.09);p('band',gold,0,-.01,0,.05,.05,.3,pi/2);p('bud',wood,0,.115,0,.03,.03,.03);p('bud',0xffffff,-.035,-.06,.07,.012,.03,.008,0,0,0,1.1)}
const gem=c=>p=>{p('gem',c,0,0,0,.085,.16,.07,0,0,0,.72);p('gem',0xffffff,-.02,.03,.05,.012,.05,.01,0,0,.2,1)}
const volume=(c,mark)=>p=>{
  p('cube',cream,.008,0,0,.19,.25,.05);for(const s of [-1,1])p('binding',c,0,0,s*.03,.21,.27,.014);p('binding',c,-.1,0,0,.02,.27,.07)
  for(const s of [-1,1])p('gilt',gold,0,s*.11,.039,.17,.007,.004);mark(p)
}
const ink=c=>p=>{p('orb',navy,0,-.05,0,.085,.07,.085);p('giltPost',gold,0,.02,0,.045,.035,.045);p('post',c,0,.04,0,.037,.008,.037,0,0,0,.95);p('post',c,0,-.05,0,.0855,.02,.0855,0,0,0,.6)}
const cubes=n=>p=>{for(let i=0;i<n;i++)p('cube',i%2?0xffe9c4:0xfffaf0,(i-(n-1)/2)*.105+(i===2?-.105:0),i===2?.075:-.03,i===2?0:.01*i,.092,.092,.092,0,.35*i+.2)}
const glazed=(p,x,y,r=.012)=>p('bud',0xfff4dc,x,y,.052,r,r,r*.7)
export const wares={
  Clover:p=>{for(let i=0;i<9;i++){const a=i*2.4,r=.02*Math.sqrt(i);p('orb',i%2?0xf3a8c8:0xffd9ea,r*1.6*Math.sin(a),.05-.006*i,r*1.6*Math.cos(a),.032)}p('pole',0x5c8f58,0,-.08,0,.008,.18,.008);for(let i=0;i<3;i++){const a=i*tau/3;p('orb',0x5fae66,.05*Math.sin(a),-.06,.05*Math.cos(a),.042,.01,.036,0,a)}},
  Thistle:p=>{p('orb',0x5d8a62,0,-.02,0,.062,.066,.062);for(let i=0;i<13;i++){const a=i*2.4,r=.014*Math.sqrt(i);p('cone',i%2?0xb27cf0:0xd9b0ff,r*Math.sin(a)*1.5,.09,r*Math.cos(a)*1.5,.011,.13,.011,r*Math.cos(a)*7,0,-r*Math.sin(a)*7)}for(let i=0;i<8;i++){const a=i*tau/8;p('cone',0x86b87a,.062*Math.sin(a),-.01,.062*Math.cos(a),.009,.05,.009,Math.cos(a),0,-Math.sin(a))}p('pole',0x5d8a62,0,-.13,0,.009,.14,.009)},
  Moonflower:p=>{bloom(p,7,.17,0xe9edff,0xffe6a0,-.35);p('orb',0xbfd0ff,0,.0,0,.045,.02,.045,0,0,0,.6)},
  Sun:p=>{dome(p,0xe6a24c,0,-.02,0,.1,.06);for(let i=0;i<10;i++){const a=i*tau/10;p('cone',i%2?0xf2bf6c:0xd98a3c,.12*Math.sin(a),0,.12*Math.cos(a),.028,.07,.02,Math.cos(a)*pi/2,0,-Math.sin(a)*pi/2)}p('orb',0xffe3a0,0,.035,0,.035,.012,.035)},
  Crescent:p=>{for(let i=0;i<9;i++){const u=i/8,a=-1.4+2.8*u,k=Math.sin(pi*u);p('orb',i%2?0xe6a253:0xc97a38,.12*Math.sin(a),.12*Math.cos(a)-.06,0,.036+.032*k,.03+.03*k,.03+.026*k,0,0,-a)}for(let i=-1;i<2;i++)glazed(p,.06*i,.06-.02*Math.abs(i))},
  Heart:p=>{for(const s of [-1,1])p('orb',0xd9705c,s*.045,.03,0,.066,.066,.038);p('cone',0xd9705c,0,-.065,0,.103,.14,.036,pi);for(let i=0;i<5;i++)glazed(p,-.06+.03*i,.05-.02*(i%2),.009)},
  Round:p=>{p('loaf',0xd9924c,0,0,0,.12,.085,.12);for(const a of [0,pi/2])p('cube',0xffe3ad,0,.078,0,.15,.012,.016,0,a+.5)},
  Braid:p=>{for(let i=0;i<6;i++)for(const s of [-1,1])p('loaf',i%2?0xe7b064:0xcf8740,-.12+.048*i,s*.022,s*.01,.036,.05,.034,0,0,s*.8+pi/2)},
  'Sugar stars':p=>{for(const [i,[x,y]] of [[-.07,-.02],[.07,-.03],[0,.07]].entries())for(let k=0;k<5;k++){const a=k*tau/5;p('gem',[0xffe9a8,0xffc7dc,0xcfe8ff][i],x+.02*Math.sin(a),y+.02*Math.cos(a),0,.02,.045,.02,0,0,-a,.35)}},
  Citrus:p=>{p('post',0xf5a03c,0,0,0,.12,.035,.12,pi/2-.3);p('post',0xffe9b8,0,0,.004,.108,.036,.108,pi/2-.3);for(let i=0;i<8;i++){const a=i*tau/8;p('leaf',0xffb84e,.058*Math.sin(a),.058*Math.cos(a)*.95,.024-.018*Math.cos(a),.022,.046,.006,0,0,-a)}p('leaf',0x5c9f58,.07,.12,0,.05,.012,.024,0,0,.5)},
  Plum:p=>{p('orb',0x6d3a86,0,-.01,0,.105,.1,.1);p('orb',0x9c66b8,.012,-.005,.012,.098,.094,.093);p('pole',wood,0,.11,0,.007,.06,.007,0,0,.2);p('leaf',0x5c9f58,.045,.12,0,.05,.012,.026,0,0,-.4)},
  Rose:p=>{bloom(p,6,.16,0xef6a8a,0xffc1cf);for(let i=0;i<5;i++){const a=i*tau/5+.4;p('orb',0xd94a72,.035*Math.sin(a),.045,.035*Math.cos(a),.036,.026,.018,-.3,a)}},
  Lavender:p=>{for(const [x,h] of [[-.05,.0],[0,.05],[.05,-.01]]){p('pole',0x6f9a62,x*.7,-.09,0,.006,.2,.006,0,0,-x);for(let i=0;i<6;i++)p('orb',i%2?0xa78be8:0xc9b4ff,x+(i%2?.012:-.012),h-.03+.028*i,.006*(i%3),.021-.002*i,.018,.02)}p('band',0xe0b070,0,-.12,0,.03,.03,.5,pi/2)},
  Lotus:p=>{for(const [n,r,c,h] of [[8,.17,0x5f86dc,0],[7,.125,0x92b2f5,.02],[5,.08,0xd8e5ff,.04]])for(let i=0;i<n;i++){const a=i*tau/n+h*20;p('leaf',c,r*.55*Math.sin(a),h,r*.55*Math.cos(a),r*.24,r*.16,r*.5,-.55-h*6,a)}p('orb',gold,0,.05,0,.022)},
  Mint:p=>{for(let i=0;i<8;i++){const a=i*pi/2+(i>>1)*.7,h=-.08+.045*(i>>1),r=.075-.008*(i>>1);p('leaf',i%2?0x86dca0:0x5fbf86,r*.8*Math.sin(a),h,r*.8*Math.cos(a),.034,.011,.055,-.35,a)}p('pole',0x4f8f6a,0,-.03,0,.007,.22,.007)},
  Jasmine:p=>{for(const [x,y,k] of [[0,.05,1],[-.08,-.03,.75],[.08,-.02,.8]]){for(let i=0;i<5;i++){const a=i*tau/5;p('leaf',0xfffaf0,x+.05*k*Math.sin(a),y+.05*k*Math.cos(a),0,.024*k,.046*k,.012,0,0,-a)}p('orb',0xffdf8c,x,y,.012,.014*k)}p('leaf',0x4f8a5a,.03,-.1,-.01,.07,.02,.02,0,0,.4)},
  Pink:flask(0xff86b4),Violet:flask(0xb18bff),Blue:p=>(p.trade==='library'?ink(0x6f9cff):flask(0x6cc4ff))(p),
  Brass:gearOf(0xf4bc69),Silver:p=>(p.trade==='library'?ink(0xe6e2ff):gearOf(0xb9cdea))(p),Copper:gearOf(0xd87d58),
  Amber:gem(0xffb04a),Lilac:gem(0xd69bff),'Sea glass':gem(0x70ead6),
  Scales:p=>{for(let j=0;j<3;j++)for(let i=0;i<3-(j%2);i++)p('post',[0xff9a4a,0xffc46a,0xf0703a][(i+j)%3],(i-(2-j%2)/2)*.09,.07-.065*j,.008*j,.054,.012,.054,pi/2-.25,0,0,.35)},
  Wings:p=>{for(const s of [-1,1])for(let i=0;i<4;i++)p('leaf',i%2?0xe3bcff:0xfff0dc,s*(.055+.028*i),.05-.036*i,0,.075-.008*i,.024,.01,0,0,s*(.75-.32*i),.3)},
  Fins:p=>{for(let i=0;i<6;i++){const a=-.95+.38*i;p('leaf',i%2?0x7fe0ea:0xbdf5ee,.09*Math.sin(a),-.05+.09*Math.cos(a),0,.022,.095,.008,0,0,-a,.3)}p('orb',0x4aa6c0,0,-.06,0,.04,.03,.02)},
  Woodland:volume(0x3f7a56,p=>{p('cone',0xffe1a0,0,.02,.042,.05,.09,.004);p('cube',0xffe1a0,0,-.045,.042,.014,.04,.004)}),
  River:volume(0x36629c,p=>{for(let i=-1;i<2;i++)for(let k=-2;k<3;k++)p('bud',0xcfeaff,k*.028,i*.04+.008*Math.sin(k*1.8),.042,.016,.006,.003)}),
  Insects:volume(0x8a4a7c,p=>{for(const s of [-1,1]){p('leaf',0xffe1a0,s*.034,.018,.042,.034,.024,.004,0,0,s*.5);p('leaf',0xffe1a0,s*.026,-.022,.042,.022,.018,.004,0,0,-s*.5)}p('leaf',0xffe1a0,0,0,.044,.007,.042,.005)}),
  Gold:ink(0xffc83e),
  'One cube':cubes(1),'Two cubes':cubes(2),'Three cubes':cubes(3)
}

// Blossoms and cakes are made to be seen from above. They bow to the lens.
const faceUp=new Set(['Clover','Moonflower','Rose','Lotus','Sun','Round'])

// A pressure gauge in brass and enamel. The band turns to where the moment
// lies and the needle carries the very number that the timing is judged by.
function pressure(root){
  const g=joint(root),model=sculptor(g),{put}=model
  g.name='Craft · gauge'
  const half=(r,z,c,light)=>{for(let i=0;i<22;i++){const a=pi*(i+.5)/22-pi/2;put('cube',c,r*.5*Math.sin(a),r*.5*Math.cos(a),z,r*pi/21,r,.012,0,0,-a,light)}}
  half(.41,-.02,0x3a2146,false);half(.355,-.006,0xfff0d4,.55)
  put('arc',gold,0,0,0,.41,.41,.7);put('arc',brass,0,0,.008,.366,.366,.3)
  put('gilt',gold,0,-.03,0,.92,.07,.05);put('walnut',wood,0,-.085,-.004,.72,.07,.05);put('gem',0xff8f7a,0,-.03,.035,.03,.035,.02,0,0,0,.7)
  for(const s of [-1,1]){put('bud',gold,s*.46,-.03,0,.045);put('leaf',gold,s*.3,-.1,.02,.1,.03,.014,0,0,s*.2);put('gem',cream,s*.17,-.085,.026,.03,.02,.01)}
  put('hoop',gold,0,.455,0,.036,.036,.6);put('dome',brass,0,.4,0,.05,.03,.03)
  for(let i=0;i<=20;i++){const a=pi*(i/20-.5),long=i%5===0;put('cube',long?0x8c3c4c:navy,(long?.305:.316)*Math.sin(a),(long?.305:.316)*Math.cos(a),.004,long?.011:.006,long?.05:.028,.006,0,0,-a)}
  model.flush('Craft · gauge')
  const band=joint(g,0,0,.01),needle=joint(g,0,0,.026)
  const zone=mesh(band,new T.RingGeometry(.2,.29,26,1,pi/2-.15*pi,.3*pi),new T.MeshBasicMaterial({color:0xffc23e,side:T.DoubleSide}))
  const pin=sculptor(needle)
  pin.put('gilt',0xb5344a,0,.13,0,.013,.27,.008);pin.put('gem',0xe0506a,0,.27,0,.017,.045,.006);pin.put('orb',0xb5344a,0,-.055,0,.022,.032,.008);pin.put('orb',gold,0,0,.004,.036,.036,.018)
  pin.flush('Craft · needle')
  const cool=new T.Color(0xe59a2e),hot=new T.Color(0xffe27a).multiplyScalar(1.35)
  return {g,set(d,glow){
    needle.rotation.z=pi*(.5-d.needle)
    band.rotation.z=pi*(.5-d.center)
    zone.material.color.copy(cool).lerp(hot,glow)
  }}
}

// The clock that is being set, large enough to read across the room. Its hour
// hand has weight: it swings past the hour and comes back to it.
function timepiece(root){
  const g=joint(root),model=sculptor(g),{put}=model
  g.name='Craft · dial'
  put('post',0xfff0d4,0,0,-.02,.39,.03,.39,pi/2,0,0,.5);put('post',0x3a2146,0,0,-.045,.44,.03,.44,pi/2)
  put('hoop',gold,0,0,0,.42,.42,.9);put('hoop',brass,0,0,.012,.365,.365,.3)
  for(let i=0;i<12;i++){
    const a=i*tau/12,main=i%3===0
    put(main?'gem':'cube',main?0xa83a55:navy,.305*Math.sin(a),.305*Math.cos(a),.008,main?.024:.012,main?.05:.045,.01,0,0,-a)
  }
  put('gilt',navy,0,.13,.014,.01,.27,.006);put('dome',brass,0,.455,0,.075,.05,.05);put('bud',gold,0,.515,0,.022)
  for(const s of [-1,1]){put('bud',gold,s*.3,-.36,0,.045);put('leaf',gold,s*.17,.475,0,.09,.028,.014,0,0,-s*.35)}
  model.flush('Craft · dial')
  const hour=joint(g,0,0,.026),pin=sculptor(hour),turn=spring(14,.45)
  pin.put('gilt',0xb5344a,0,.08,0,.02,.18,.008);pin.put('gem',0xe0506a,0,.19,0,.034,.06,.008);pin.put('orb',gold,0,0,.004,.034,.034,.016)
  pin.flush('Craft · hour')
  return {g,set(d,dt,reset){
    const goal=-d.hour*tau/12
    hour.rotation.z=turn(goal+tau*Math.round((turn.value-goal)/tau),dt,reset)
  }}
}

// A dark medallion with a gold rim behind each thing on offer. It lifts a
// small bun or a blossom clear of the shelves and garlands behind it.
function medallion(root){
  const uniforms={open:{value:0},sour:{value:0},time:roomState.time}
  const m=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
    vertexShader:'varying vec2 at;void main(){at=position.xy*2.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`
      uniform float open,sour,time;varying vec2 at;
      void main(){
        float r=length(at),a=atan(at.y,at.x);
        float rim=1.-smoothstep(.012,.035,abs(r-.84)),thread=1.-smoothstep(.004,.018,abs(r-.75));
        // Twelve studs walk round the rim, once in half a minute.
        float walk=fract((a+time*.2)*1.9098593)-.5,stud=1.-smoothstep(.03,.062,length(vec2(walk*.44,r-.795)));
        float shine=.72+.28*sin(a*2.-time*.9),face=1.-smoothstep(.8,.86,r);
        vec3 gold=mix(vec3(1.1,.66,.24),vec3(.72,.16,.24),sour);
        vec3 c=mix(vec3(.1,.045,.2),vec3(.028,.014,.07),r)+gold*(rim+.5*thread)*shine+vec3(1.,.86,.6)*stud*face*.8;
        gl_FragColor=vec4(c,open*max(.84*face,rim));
        #include <colorspace_fragment>
      }`}))
  m.name='Craft · medallion';m.renderOrder=3
  root.add(fixed(m))
  return uniforms
}

// Ninety sparks: a wreath that runs out along the rim of the bench, and a
// spiral that climbs out of the middle and falls back.
function sparkler(root){
  const rnd=random(60413),count=90,at=new Float32Array(count*3),dye=new Float32Array(count*3),c=new T.Color()
  for(let i=0;i<count;i++){
    at.set([i/count*tau*7,rnd(),i<36?0:1],3*i)
    c.setHex([0xffc84e,0xfff0c4,0xff9ad0,0x9fe8ff][i%4]).toArray(dye,3*i)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(at,3));g.setAttribute('color',new T.BufferAttribute(dye,3))
  const uniforms={origin:{value:new T.Vector3()},age:{value:9},pointScale}
  const m=new T.Points(g,new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,vertexColors:true,
    vertexShader:`
      uniform vec3 origin;uniform float age,pointScale;varying vec3 tint;
      void main(){
        float a=position.x,seed=position.y,u=clamp(age/(.75+.65*seed),0.,1.);
        float ease=1.-pow(1.-u,3.);
        vec3 p=origin;
        if(position.z<.5)p+=vec3(sin(a),0.,cos(a))*(.2+.86*ease)+vec3(0.,.03+.16*sin(u*3.14),0.);
        else{
          float r=(.1+.62*seed)*ease,twist=a+3.2*ease;
          p+=vec3(sin(twist)*r,(.35+1.25*seed)*ease-.95*u*u,cos(twist)*r);
        }
        vec4 mv=viewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp((.05+.06*seed)*(1.-.6*u)*projectionMatrix[1][1]*540.*pointScale/max(.1,-mv.z),1.,60.);
        tint=color*(1.-u)*(.8+.6*seed)*1.7;
      }`,
    fragmentShader:`
      varying vec3 tint;
      void main(){
        vec2 q=abs(gl_PointCoord*2.-1.);
        // A small star with four soft rays.
        float core=1.-smoothstep(0.,.55,length(q)),ray=max(0.,1.-9.*min(q.x,q.y))*(1.-smoothstep(.1,1.,max(q.x,q.y)));
        gl_FragColor=vec4(tint*(core+.55*ray),1.);
        #include <colorspace_fragment>
      }`
  }))
  m.name='Craft · sparks';m.frustumCulled=false;m.renderOrder=5;m.visible=false
  root.add(fixed(m))
  let wait=0
  return {
    burst(p,delay=0){uniforms.origin.value.copy(p);uniforms.age.value=0;wait=delay;m.visible=false},
    step(dt){
      if((wait-=dt)>0)return
      m.visible=(uniforms.age.value+=dt)<1.45
    }
  }
}

// Shaking the head at a mistake. The time since the last one is infinite
// until there is one, and the sine of that is not a number.
export const shake=(age,fade,rate)=>age<3?Math.exp(-fade*age)*Math.sin(age*rate):0

// How long ago each bench was answered. The benches read this to play their
// own part: a kettle pours, a page turns, a wheel spins up.
export function rhythm(){
  const beat={dt:0,station:null,hit:Infinity,wrongAt:null,miss:Infinity,answer:null}
  let visit,target,last=null,error='',wrong=-1,index=0
  beat.watch=(s,dt)=>{
    const {dialog}=s.visits
    beat.dt=dt;beat.hit+=dt;beat.miss+=dt;beat.answer=null
    if(visit!==s.visits.returnPoint){visit=s.visits.returnPoint;beat.hit=beat.miss=Infinity;last=null}
    else if(target!==s.visits.target&&stationKeys.includes(target)){
      beat.station=target;beat.hit=0
      beat.answer=last?.target===target?last:null
    }
    target=s.visits.target
    if(dialog){
      if(dialog!==last){error='';wrong=-1;index=0}
      const tripped=dialog.error&&(!error||dialog.wrong!==wrong||dialog.index<index)
      if(tripped){beat.wrongAt=dialog.target;beat.miss=0}
      error=dialog.error||'';wrong=dialog.wrong;index=dialog.index??0
      last=dialog
    }
  }
  return beat
}

export function craftwork(root){
  const beat=rhythm(),shelf=new Map(),sparks=sparkler(root),table=joint(root)
  table.name='Craft · table'
  const gauge=pressure(root),clock=timepiece(root),opening=spring(13,.62),chime=spring(13,.62),glow=spring(11,1)
  // Three places over the bench, and one more for the thing that was chosen.
  const slots=Array.from({length:3},(_,i)=>({g:joint(table),tray:joint(table),ware:null,name:'',rise:spring(12+i,.55),at:v(),turn:0}))
  for(const slot of slots){slot.g.rotation.order='YXZ';slot.back=medallion(slot.tray)}
  const leap={g:joint(table),ware:null,from:v(),to:v(),age:9}
  const right=v(),toward=v(),goal=v(),parcels=[],ride=springPoint(8.5,.62),size=spring(10,.5),bench=v()
  const thread=stars(table)
  let shown=null,facing=null,delay=0,held=null,handing=0,carried=null
  function ware(name,trade){
    const key=trade+'/'+name
    if(!shelf.has(key)){
      const g=new T.Group(),model=sculptor(g),put=model.put
      put.trade=trade
      wares[name](put);model.flush('Craft · '+name)
      shelf.set(key,g)
    }
    return shelf.get(key)
  }
  function fill(slot,g){
    if(slot.ware===g)return
    if(slot.ware)slot.g.remove(slot.ware)
    slot.ware=g
    if(g)slot.g.add(g)
  }
  function axes(camera,key){
    const e=camera.matrixWorld.elements
    right.set(e[0],0,e[2]).normalize()
    bench.copy(furniture[key]).setY(.925)
    toward.set(right.z*-1,0,right.x)
    if(toward.x*(camera.position.x-bench.x)+toward.z*(camera.position.z-bench.z)<0)toward.negate()
  }
  // Nyx stands between the lens and the bench with his ears up. Whatever is on
  // offer floats just over the line of sight that grazes them, and grows a
  // little, so that it can be read from behind him.
  const lift=spring(8,1),share=spring(8,1)
  let clear=2,masked=0
  function overhead(s,camera,dt,reset){
    const c=camera.position,ax=s.p.x-c.x,az=s.p.z-c.z,bx=bench.x+toward.x*.36-c.x,bz=bench.z+toward.z*.36-c.z
    const near=Math.max(.6,Math.hypot(ax,az)),far=Math.max(.6,Math.hypot(bx,bz))
    const inLine=smoothstep((ax*bx+az*bz)/near/far,.93,.985)*(far>near?1:0)
    const graze=clamp(c.y+(s.p.y+2.12-c.y)*far/near+.4,2,2.95)
    masked=share(inLine,dt,reset);clear=lift(lerp(2,graze,masked),dt,reset)
  }
  function update(t,dt,s,camera){
    beat.watch(s,dt)
    const {dialog}=s.visits,key=dialog?.target
    const pick=dialog?.kind==='pick'&&stationKeys.includes(key)?dialog:null,time=dialog?.kind==='time'?dialog:null
    if(beat.hit===0){
      axes(camera,beat.station)
      const chosen=beat.answer?.kind==='pick'&&shown?slots[beat.answer.answer]:null
      if(chosen){
        leap.age=0;leap.from.copy(chosen.at);leap.to.copy(bench).setY(1.22)
        const g=chosen.ware;fill(chosen,null);fill(leap,g);chosen.rise(0,0,true)
      }
      sparks.burst(goal.copy(bench).setY(1.12),chosen?.5:0)
    }
    sparks.step(dt)
    if(pick&&pick!==shown){
      shown=pick;delay=0
      pick.choices.forEach((name,i)=>{fill(slots[i],ware(name,s.room.trade));slots[i].name=name;slots[i].rise(0,0,true)})
    }
    if(pick){axes(camera,key);delay+=dt}
    else if(dialog&&stationKeys.includes(key))axes(camera,key)
    if(dialog&&stationKeys.includes(key)){overhead(s,camera,dt,dialog!==facing);facing=dialog}
    let some=false
    for(let i=0;i<slots.length;i++){
      const slot=slots[i]
      // They come up one after another, a little too high, and settle.
      const open=slot.rise(pick&&delay>.08*i?1:0,dt)
      slot.tray.visible=slot.g.visible=!!slot.ware&&open>.02
      if(!slot.g.visible){if(!pick)fill(slot,null);continue}
      some=true
      const sulk=pick&&pick.wrong===i&&pick.error?1:0,slip=sulk*Math.exp(-3.4*beat.miss),no=sulk*shake(beat.miss,3.4,23)
      slot.at.copy(bench).addScaledVector(right,(i-1)*lerp(.58,.92,masked)+.05*no).addScaledVector(toward,.34-.1*Math.abs(i-1))
      slot.at.y=1.02+(clear-1.02)*open+.028*Math.sin(t*1.9+i*2.1)-.075*sulk*(1-slip)
      slot.g.position.copy(slot.at)
      const grow=Math.max(.001,open)*(lerp(1.5,2.2,masked)-.3*sulk),squash=1+.12*clamp(slot.rise.velocity*.12,-1,1)
      slot.g.scale.set(grow/Math.sqrt(squash),grow*squash,grow/Math.sqrt(squash))
      slot.tray.position.copy(slot.at).addScaledVector(toward,-.16*grow)
      slot.tray.rotation.set(0,Math.atan2(toward.x,toward.z),.1*no);slot.tray.scale.setScalar(.46*grow)
      slot.back.open.value=clamp(open,0,1);slot.back.sour.value=sulk
      slot.g.rotation.set(faceUp.has(slot.name)?.8:.12,Math.atan2(toward.x,toward.z)+.42*Math.sin(t*.8+i*1.7),.34*no)
    }
    leap.age+=dt
    leap.g.visible=!!leap.ware&&leap.age<.62
    if(leap.g.visible){
      // Draw back and stretch, then dive into the work with a half turn.
      const a=leap.age,wind=smoothstep(a,0,.16),fall=clamp((a-.16)/.4,0,1),u=fall*fall*(3-2*fall)
      leap.g.position.lerpVectors(leap.from,leap.to,u)
      leap.g.position.y+=.13*wind*(1-u)+.34*Math.sin(pi*fall)*(1-.4*fall)
      const crouch=1-.2*Math.sin(pi*clamp(a/.16,0,1))+.16*Math.sin(pi*fall),k=lerp(1.5,2.2,masked)*(1-.72*smoothstep(fall,.62,1))
      leap.g.scale.set(k/crouch,k*crouch,k/crouch)
      leap.g.rotation.y+=dt*(3+15*fall);leap.g.rotation.z=0
      some=true
    }else if(leap.ware)fill(leap,null)
    if(!some&&!pick)shown=null

    const gate=opening(time?1:0,dt)
    gauge.g.visible=gate>.02
    if(gauge.g.visible){
      if(time){gauge.set(time,glow(time.inBand?1:0,dt))}
      const no=time?.error?shake(beat.miss,3.6,24):0
      gauge.g.position.copy(bench).addScaledVector(toward,.42).addScaledVector(right,.03*no)
      gauge.g.position.y=1.3+(clear-1.3)*gate+.02*Math.sin(t*1.7)
      gauge.g.rotation.set(-.06,Math.atan2(toward.x,toward.z),.07*no+.02*Math.sin(t*1.3))
      gauge.g.scale.setScalar(Math.max(.001,gate)*lerp(1.06,1.5,masked))
    }
    const setting=dialog?.kind==='dial'?dialog:null,face=chime(setting?1:0,dt)
    if(setting)clock.set(setting,dt,!clock.g.visible)
    clock.g.visible=face>.02
    if(clock.g.visible){
      const no=setting?.error?shake(beat.miss,3.6,24):0
      clock.g.position.copy(bench).addScaledVector(toward,.42).addScaledVector(right,.03*no)
      clock.g.position.y=1.3+(clear+.12-1.3)*face+.02*Math.sin(t*1.7)
      clock.g.rotation.set(0,Math.atan2(toward.x,toward.z),.07*no+.02*Math.sin(t*1.3))
      clock.g.scale.setScalar(Math.max(.001,face)*lerp(1,1.4,masked))
    }
    const trace=dialog?.kind==='trace'?dialog:null
    thread(t,dt,trace,bench,toward,beat,clear,lerp(1,1.6,masked))
    table.visible=some||thread.open()

    // The finished order. It pops out of the last bench, takes its place at
    // Nyx's shoulder, on the side his tail leaves free, and offers itself when he speaks to the guest.
    const id=s.room.city?.id||0,ready=s.visits.target==='guest'&&!s.visits.done.has(s.room.id)
    if(ready&&held!==s.room){
      held=s.room
      carried=parcels[id]??=orderParcel(root,id)
      const from=beat.hit<1?furniture[beat.station]:s.p
      ride(goal.copy(from).setY(1.35),0,true);ride.kick(0,3.4,0);size(0,0,true);handing=0
    }
    for(const p of parcels)if(p)p.visible=p===carried&&held===s.room
    if(!held)return beat
    if(held!==s.room||!ready&&!s.visits.done.has(s.room.id)){held=null;for(const p of parcels)if(p)p.visible=false;return beat}
    if(ready){
      const offer=dialog?.kind==='delivery'
      if(offer){
        const p=roomCast.guest;toward.subVectors(camera.position,p).setY(0).normalize()
        goal.copy(p).addScaledVector(toward,.86).setY(.86);goal.x+=toward.z*.12;goal.z-=toward.x*.12
      }else goal.set(s.p.x+Math.cos(s.yaw)*.98+Math.sin(s.yaw)*.1,s.p.y+1.8,s.p.z-Math.sin(s.yaw)*.98+Math.cos(s.yaw)*.1)
      goal.y+=.035*Math.sin(t*2.1)
      ride(goal,dt);size(offer?.86:.8,dt)
    }else{
      // Taken. The guest already has it in both paws, so follow it down.
      handing+=dt
      goal.copy(roomCast.guest).setY(.72);ride(goal,dt);size(0,dt)
      if(handing>.45)held=null
    }
    // Nyx steps out of a portrait, and so does what he carries.
    if(s.portrait&&dialog&&dialog.kind!=='delivery'&&ready)carried.visible=false
    const k=Math.max(.001,size.value)
    carried.position.copy(ride.value);carried.scale.setScalar(k)
    carried.rotation.set(clamp(ride.velocity.z*.05,-.35,.35),t*.55,clamp(-ride.velocity.x*.05,-.35,.35)+.05*Math.sin(t*1.6))
    return beat
  }
  update.beat=beat
  return update
}

// The constellation that is being drawn, hung in the air before the chart.
function stars(root){
  const g=joint(root),lights=batcher(g),links=batcher(g),one=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler(),p=v(),size=v(),next=v(),up=v(0,1,0)
  for(let i=0;i<5;i++)lights.put('gem',0xffffff,0,0,0,.05,.05,.05,0,0,0,true)
  lights.flush();const dots=g.children[0]
  for(let i=0;i<4;i++)links.put('pole',0xffffff,0,0,0,.01,.01,.01,0,0,0,true)
  links.flush();const lines=g.children[1]
  for(const m of [dots,lines]){m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage)}
  const open=spring(11,.6),lit=Array.from({length:5},()=>spring(14,.42)),waiting=new T.Color(0xb7a4ff),found=new T.Color(0xffe39a).multiplyScalar(1.4),c=new T.Color()
  let path=[0,0,0,0,0]
  const point=(i,out)=>out.set((i-2)*.27,(1-path[i])*.19,0)
  const step=(t,dt,trace,bench,toward,beat,clear,wide)=>{
    const k=open(trace?1:0,dt)
    g.visible=k>.02
    if(!g.visible)return
    if(trace){path=trace.pattern;g.userData.index=trace.index}
    const no=trace?.error?shake(beat.miss,3.6,24):0
    g.position.copy(bench).addScaledVector(toward,.45);g.position.y=1.3+(clear+.05-1.3)*k
    g.rotation.set(0,Math.atan2(toward.x,toward.z),.06*no);g.scale.setScalar(Math.max(.001,k)*wide)
    for(let i=0;i<5;i++){
      const on=lit[i](trace?i<trace.index?1:0:1,dt),glow=.046+.05*on+.006*Math.sin(t*3+i*1.7)
      q.setFromEuler(e.set(0,t*.9+i,0))
      dots.setMatrixAt(i,one.compose(point(i,p),q,size.set(glow*.62,glow*1.25,glow*.62)))
      dots.setColorAt(i,c.copy(waiting).lerp(found,clamp(on,0,1)))
      if(i===4)continue
      point(i+1,next).sub(p)
      const reach=clamp(lit[i+1].value,0,1),length=next.length()
      q.setFromUnitVectors(up,size.copy(next).normalize())
      lines.setMatrixAt(i,one.compose(p.addScaledVector(next,.5*reach),q,size.set(.007,Math.max(.0001,length*reach),.007)))
      lines.setColorAt(i,found)
    }
    for(const m of [dots,lines])m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true
  }
  step.open=()=>g.visible
  return step
}
