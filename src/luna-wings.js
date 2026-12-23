import * as T from 'three'
import {v} from './motion.js'
import {spring} from './springs.js'
import {memories} from './luna.js'

const {damp,lerp,clamp}=T.MathUtils
// Moonfall. Two fans of light that open one feather after another, each past
// its mark and back, then carry the air: they arch under load, ripple with
// speed, roll against a bank and flick shut. Long flight feathers lie behind
// a short row that hides where they meet.
const long=7,short=5,rad=Math.PI/180
// Shared by the shader and by the light that trails from the tips.
const fan={top:50,bottom:-66,folded:-86,reach:1.32}
function feathers(){
  const position=[],uv=[],quill=[],indices=[]
  for(const side of [-1,1])for(const [row,count,slices] of [[0,long,22],[1,short,12]])for(let i=0;i<count;i++){
    const start=position.length/3,order=i/(count-1)
    for(let j=0;j<=slices;j++)for(let k=0;k<=4;k++){
      position.push(0,0,0);uv.push(j/slices,k*.5-1);quill.push(side,order,row,Math.round(order*(long-1)))
      if(j&&k){const n=start+j*5+k;indices.push(n-6,n-5,n,n-6,n,n-1)}
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('quill',new T.Float32BufferAttribute(quill,4))
  g.setIndex(indices)
  return g
}
export function lightWings(scene,chest){
  const spread=new Float32Array(long),load=new T.Vector4()
  const uniforms={time:{value:0},aurora:{value:0},amount:{value:0},spread:{value:spread},load:{value:load}}
  const wings=new T.Mesh(feathers(),new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,blending:T.AdditiveBlending,uniforms,
    vertexShader:`
      uniform float time,amount,aurora,spread[${long}];
      // arch, roll, airspeed, flutter
      uniform vec4 load;
      attribute vec4 quill;
      varying vec2 st;varying vec3 kind;
      void main(){
        st=uv;
        float u=uv.x,side=quill.x,order=quill.y,row=quill.z,o=spread[int(quill.w+.5)],k=clamp(o,0.,1.25);
        // The feathers hang from an arm of light: out to an elbow, up to a wrist.
        float r=(1.-order)*(1.-.14*row);
        vec2 arm=vec2(.4*pow(r,.85),.36*pow(r,1.35)-.05*r)*k;
        float fanned=mix(${(fan.top*rad).toFixed(4)},${(fan.bottom*rad).toFixed(4)},order)-.175*row*(1.-2.*order);
        float angle=mix(${(fan.folded*rad).toFixed(4)}-.12*order,fanned,o);
        angle+=side*load.y*(.4+.6*u)+load.x*u*u*(1.-.45*order);
        float reach=mix(${fan.reach.toFixed(3)}*(1.-.52*pow(order,1.25))*(1.-.1*exp(-70.*order*order)),.56*(1.-.3*order),row)*(1.+.13*aurora)*(.3+.7*k);
        vec2 e=vec2(cos(angle),sin(angle)),n=vec2(-e.y,e.x);
        float shape=pow(sin(3.14159*pow(u,.8)),.6)*(1.-.1*row);
        float wide=(.1+.05*reach)*shape*(.55+.45*min(k,1.));
        // Each vane leans on the next, and curls a little at its edges.
        vec2 q=arm+e*(.02+reach*u)+n*(reach*(.16*sin(2.8274*u)-.12*u*u)*(1.-.5*order)+uv.y*wide);
        float ripple=sin(6.1*time-3.6*u+2.1*order+side*.4)*.052*u*load.z+sin(17.*time+9.*order-5.*u)*.02*u*u*load.w;
        float z=-reach*u*(.13+.2*order)-.24*max(load.x,0.)*u*u*reach+ripple+.055*wide/.15*(1.-uv.y*uv.y)-.03*uv.y*shape+.05*row-.012*order;
        kind=vec3(order,row,o);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(side*(.045+q.x),q.y,z,1.);
      }`,
    fragmentShader:`
      uniform float time,amount,aurora;
      varying vec2 st;varying vec3 kind;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
      void main(){
        float u=st.x,h=abs(st.y);
        float shaft=1.-smoothstep(.0,.1*(1.15-u),h);
        float edge=smoothstep(.72,.97,h)*(1.-smoothstep(.985,1.,h));
        // Barbs sweep out from the shaft and catch a light that runs along.
        float barb=.5+.5*sin(74.*u+13.*h*(1.-.35*u));
        float beam=pow(.5+.5*cos(time*4.3-u*6.4+kind.x*1.7),14.);
        vec3 pearl=mix(vec3(1.,.42,.12),vec3(1.,.9,.55),smoothstep(.05,.75,u));
        pearl=mix(pearl,vec3(.86,.66,1.),.55*smoothstep(.55,1.,u)*h);
        // The aurora hangs in folds that drift outwards along every feather.
        float drift=u*4.2-time*1.25+kind.x*2.2+.8*sin(time*.55+u*5.+st.y*1.3);
        vec3 sky=mix(vec3(.05,.92,.62),vec3(.4,.2,1.),.5+.5*sin(drift));
        sky=mix(sky,vec3(1.,.2,.56),smoothstep(.5,1.,sin(drift*.62+2.1)));
        sky=mix(sky,vec3(1.,.85,.5),.75*shaft);
        float folds=pow(.5+.5*sin(st.y*5.5+u*17.-time*2.1+3.*kind.x),3.);
        vec2 cell=vec2(floor(u*17.),floor(st.y*2.5+3.)+7.*floor(kind.x*6.5+.5)+50.*kind.y);
        vec2 inCell=fract(vec2(u*17.,st.y*2.5+3.))-.5;
        float seed=hash(cell),stars=step(.62,seed)*(1.-smoothstep(.05,.2,length(inCell-.5*(vec2(hash(cell+3.),hash(cell+9.))-.5))));
        stars*=.35+.65*pow(.5+.5*sin(time*(2.+3.*seed)+40.*seed),3.);
        vec3 hue=mix(pearl,sky,aurora);
        // Every long feather carries a crescent of its own near the tip.
        vec2 q=vec2(12.5*(u-.84),st.y);
        float inlay=(1.-smoothstep(.36,.42,length(q)))*smoothstep(.36,.42,length(q-vec2(.2,.12)))*(1.-kind.y);
        float d=length(q)-.62,ring=exp(-54.*d*d)*(1.-kind.y);
        shaft*=1.-smoothstep(.74,.8,u)*(1.-kind.y);
        float film=.085+.055*barb+aurora*.13*folds;
        float body=film+.2*edge+.34*shaft*(1.-.45*u)+.14*beam+.62*inlay+.1*ring+aurora*.62*stars;
        // The feathers crowd together along the arm. Thin them there, or six
        // layers of light add up to plain white.
        float crowd=smoothstep(.0,.42,u)*(1.-.35*kind.y*u);
        vec3 c=hue+.16*beam+.35*inlay+.5*aurora*stars;
        float power=amount*body*mix(.16,1.,crowd)*(1.-smoothstep(.93,1.,u)*.5);
        // High adds light before it is graded, where the same amount shows far
        // less against a bright sky. Deepen the hue and give it more there.
        if(linearToOutputTexel(vec4(.5)).r<.6){c=pow(c,vec3(1.9));power*=mix(2.5,2.9,aurora);}
        gl_FragColor=vec4(c,power);
        #include <colorspace_fragment>
      }`
  }))
  wings.name='Moonfall wings'
  wings.frustumCulled=false
  // The clasp is held by the ribs. The waist leans and the chest counter-
  // turns, so a root-space approximation breaks away on a hard bank.
  if(chest){
    chest.add(wings)
    wings.position.set(0,1.119-chest.position.y,-.239)
  }else scene.add(wings)
  // The upper feathers lead, and each one follows its neighbour.
  const springs=Array.from({length:long},(_,i)=>spring(17-i*.9,.44)),arch=spring(12,.34),roll=spring(9,.5)
  const tips=[v(),v()],tip=v()
  let open=0,shut=9,amount=0,fall=0,glint=0
  function step(t,dt,p,gliding){
    const usable=!p.room&&!p.quest.trip&&!p.ride
    if(gliding&&!open)arch.kick(7)
    if(!gliding&&open)shut=0
    open=gliding?open+dt:0;shut+=dt
    amount=damp(amount,gliding&&usable?1:0,gliding?11:9.5,dt)
    wings.visible=amount>.02&&usable
    if(!wings.visible){
      for(let i=0;i<long;i++)springs[i](0,dt,true)
      arch(0,dt,true);roll(0,dt,true);glint=0
      return
    }
    // The tips draw their light once the fan is out, not while it opens.
    glint=damp(glint,gliding&&open>.45?1:0,gliding?4:12,dt)
    // One flick up and out before they close.
    const flick=gliding?0:Math.sin(Math.min(1,shut/.16)*Math.PI)*.16
    for(let i=0;i<long;i++)spread[i]=Math.max(-.05,springs[i]((gliding?Number(open>i*.034):Number(shut<.05+(long-1-i)*.018))+flick,dt))
    fall=damp(fall,-p.vel.y,9,dt)
    const air=Math.hypot(p.vel.x,p.vel.z)
    load.x=arch(clamp(.05*fall+.012*air-.06,-.2,.42),dt)
    load.y=-roll(clamp(p.bank||0,-1,1),dt)*.22
    load.z=clamp(.45+air*.07,0,1.1);load.w=clamp(fall*.12-.1,0,1)
    uniforms.time.value=t;uniforms.amount.value=amount
    uniforms.aurora.value=Number(p.luna.memories.size===memories.length)
    if(!chest){
      wings.position.copy(p.p);wings.position.y+=.99
      wings.rotation.set(.07,p.yaw,-p.bank*.17,'YXZ')
    }
    // Follow the point of the second feather, the longest, through the same
    // curve the shader gives it.
    const order=1/(long-1),o=spread[1],k=clamp(o,0,1.25),r=1-order
    const reach=fan.reach*(1-.52*order**1.25)*(1-.1*Math.exp(-70*order*order))*(1+.13*uniforms.aurora.value)*(.3+.7*k)
    for(let i=0;i<2;i++){
      const side=i*2-1
      const a=lerp(fan.folded*rad-.12*order,lerp(fan.top,fan.bottom,order)*rad,o)+side*load.y+load.x*(1-.45*order)
      const c=Math.cos(a),s=Math.sin(a),l=.02+reach,n=reach*(.16*Math.sin(2.8274)-.12)*(1-.5*order)
      tip.set(side*(.045+.4*r**.85*k+c*l-s*n),(.36*r**1.35-.05*r)*k+s*l+c*n,-reach*(.13+.2*order)-.24*Math.max(load.x,0)*reach)
      wings.localToWorld(tips[i].copy(tip))
    }
  }
  // How brightly the tips draw their light, and whether it is the aurora's.
  return Object.assign(step,{wings,tips,shine:()=>wings.visible?amount*glint:0,aurora:()=>uniforms.aurora.value})
}
