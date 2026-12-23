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
const fan={top:63,bottom:-36,folded:-84,reach:1.5,taper:.95,peak:.3}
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
        float u=uv.x,side=quill.x,order=quill.y,row=quill.z,o=spread[int(quill.w+.5)];
        float angle=mix(${(fan.folded*rad).toFixed(4)}-.12*order,mix(${(fan.top*rad).toFixed(4)},${(fan.bottom*rad).toFixed(4)},order)-.16*row*(1.-2.*order),o);
        angle+=side*load.y*(.4+.6*u)+load.x*u*u*(1.-.45*order);
        float reach=mix(${fan.reach.toFixed(3)}*(1.-${fan.taper.toFixed(3)}*(order-${fan.peak})*(order-${fan.peak})),.66*(1.-.6*(order-.35)*(order-.35)),row)*(1.+.13*aurora)*mix(.3,1.,clamp(o,0.,1.2));
        vec2 e=vec2(cos(angle),sin(angle)),n=vec2(-e.y,e.x);
        float shape=pow(sin(3.14159*pow(u,.74)),.62)*(1.-.18*row);
        float wide=(.088+.062*reach)*shape*mix(.55,1.,clamp(o,0.,1.));
        // Each vane leans on the next, and curls a little at its edges.
        vec2 q=e*(.05+reach*u)+n*(reach*(.085*sin(3.0*u)-.1*u*u)+uv.y*wide);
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
        float drift=u*5.2-time*1.25+kind.x*2.6+.8*sin(time*.55+u*7.+st.y*1.3);
        vec3 sky=mix(vec3(.16,.95,.72),vec3(.5,.3,1.),.5+.5*sin(drift));
        sky=mix(sky,vec3(1.,.36,.68),smoothstep(.35,1.,sin(drift*.62+2.1)));
        sky=mix(sky,vec3(1.,.85,.5),.75*shaft);
        float folds=pow(.5+.5*sin(st.y*5.5+u*17.-time*2.1+3.*kind.x),3.);
        vec2 cell=vec2(floor(u*17.),floor(st.y*2.5+3.)+7.*floor(kind.x*6.5+.5)+50.*kind.y);
        vec2 inCell=fract(vec2(u*17.,st.y*2.5+3.))-.5;
        float seed=hash(cell),stars=step(.62,seed)*(1.-smoothstep(.05,.2,length(inCell-.5*(vec2(hash(cell+3.),hash(cell+9.))-.5))));
        stars*=.35+.65*pow(.5+.5*sin(time*(2.+3.*seed)+40.*seed),3.);
        vec3 hue=mix(pearl,sky,aurora);
        // A pearl eye inset near the tip of each feather.
        float eye=abs(11.*(u-.84))+1.5*h;
        float inlay=(1.-smoothstep(.05,.22,abs(eye-.78)))*(1.-kind.y),pupil=(1.-smoothstep(.16,.34,eye))*(1.-kind.y);
        float film=.085+.055*barb+aurora*.15*folds;
        float body=film+.2*edge+.34*shaft*(1.-.45*u)+.14*beam+.26*inlay+.3*pupil+aurora*.62*stars;
        // The fan crowds together at the clasp. Thin it there, or eight
        // layers of light add up to plain white.
        float crowd=smoothstep(.0,.42,u)*(1.-.35*kind.y*u);
        gl_FragColor=vec4(hue+.16*beam+.2*pupil+.5*aurora*stars,amount*body*mix(.16,1.,crowd)*(1.-smoothstep(.93,1.,u)*.5));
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
  let open=0,shut=9,amount=0,fall=0
  function step(t,dt,p,gliding){
    const usable=!p.room&&!p.quest.trip&&!p.ride
    if(gliding&&!open)arch.kick(7)
    if(!gliding&&open)shut=0
    open=gliding?open+dt:0;shut+=dt
    amount=damp(amount,gliding&&usable?1:0,gliding?11:9.5,dt)
    wings.visible=amount>.02&&usable
    if(!wings.visible){
      for(let i=0;i<long;i++)springs[i](0,dt,true)
      arch(0,dt,true);roll(0,dt,true)
      return
    }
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
    // The third feather is the longest. Follow its point, through the same
    // curve the shader gives it.
    const order=2/(long-1),o=spread[2],reach=fan.reach*(1-fan.taper*(order-fan.peak)**2)*(1+.13*uniforms.aurora.value)*lerp(.3,1,clamp(o,0,1.2))
    for(let i=0;i<2;i++){
      const side=i*2-1
      const a=lerp(fan.folded*rad-.12*order,lerp(fan.top,fan.bottom,order)*rad,o)+side*load.y+load.x*(1-.45*order)
      const c=Math.cos(a),s=Math.sin(a),l=.05+reach,n=reach*(.085*Math.sin(3)-.1)
      tip.set(side*(.045+c*l-s*n),s*l+c*n,-reach*(.13+.2*order)-.24*Math.max(load.x,0)*reach)
      wings.localToWorld(tips[i].copy(tip))
    }
  }
  // How brightly the tips draw their light, and whether it is the aurora's.
  return Object.assign(step,{wings,tips,shine:()=>wings.visible?amount*clamp(spread[2],0,1):0,aurora:()=>uniforms.aurora.value})
}
