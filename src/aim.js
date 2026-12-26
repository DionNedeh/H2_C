import * as T from 'three'
import {pointScale} from './rendering.js'
import {upload} from './upload.js'
import {up,tau,clamp} from './motion.js'
import {blended} from './fx.js'
import {halo,joint,lit,mesh,rgb} from './art.js'

// What Nyx sees while he holds a leap. The line, its landing and the ring all
// say the same thing in the same colour: aqua for a free leap, gold once a
// district or a ring has caught it, coral up to the place where it is blocked.
const free=[rgb(0x8fefff),rgb(0xf0fdff)],caught=[rgb(0xffbd55),rgb(0xfff3cf)],barred=[rgb(0xff5a49),rgb(0xffc1a6)]
const knots=33,slices=120

function thread(scene){
  const position=[],index=[]
  for(let i=0;i<=slices;i++){
    for(const s of [-1,1])position.push(i/slices,s,0)
    if(i){const k=2*i;index.push(k-2,k-1,k+1,k-2,k+1,k)}
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(position,3));geometry.setIndex(index)
  const uniforms={way:{value:Array.from({length:knots},()=>new T.Vector3())},t:{value:0},pointScale,reach:{value:1},stop:{value:1},open:{value:0},
    hue:{value:free[0].clone()},core:{value:free[1].clone()}}
  const strip=new T.Mesh(geometry,new T.ShaderMaterial({uniforms,side:T.DoubleSide,forceSinglePass:true,...blended,
    vertexShader:`uniform vec3 way[${knots}];uniform float t,reach,pointScale,open;varying vec3 st;varying float near;
    vec3 bow(float u){
      float k=clamp(u,0.,1.)*${knots-1}.,f=fract(k);int i=min(int(k),${knots-2});if(k>=${knots-1}.)f=1.;
      vec3 a=way[max(i-1,0)],b=way[i],c=way[i+1],d=way[min(i+2,${knots-1})];
      return .5*(2.*b+(c-a)*f+(2.*a-5.*b+4.*c-d)*f*f+(3.*b-a-3.*c+d)*f*f*f);
    }
    void main(){
      float u=position.x;
      vec3 p=bow(u),along=bow(u+.006)-bow(u-.006);
      vec4 eye=viewMatrix*vec4(p,1.);
      float wide=.16+.05*sin(u*reach*1.3-t*4.),px=wide*projectionMatrix[1][1]*540.*pointScale/max(.05,-eye.z);
      float grow=max(1.,3.2/max(.05,px));
      p+=normalize(cross(along,p-cameraPosition)+vec3(1e-5))*position.y*wide*min(grow,6.);
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      st=vec3(u,position.y,u*reach);near=smoothstep(.4,2.4,-eye.z)*open;
    }`,
    fragmentShader:`uniform float t,stop;uniform vec3 hue,core;varying vec3 st;varying float near;
    void main(){
      float y=st.y,h=abs(y),s=st.z,a;vec3 c=hue;
      if(st.x<stop){
        // Arrowheads of light run towards the landing over a soft thread.
        float k=fract((s+h*.34)*.62-t*1.35);
        float head=smoothstep(0.,.05,k)*(1.-smoothstep(.1,.3,k))*(1.-smoothstep(.72,1.,h));
        float fine=exp(-60.*y*y);
        a=.1*(1.-h*h)+.34*fine+.72*head;c=mix(hue,core,clamp(head+.4*fine,0.,1.));
        a*=.55+.45*st.x/max(.05,stop);
      }else{
        // Past a wall only faint, still dashes remain.
        a=.26*step(.5,fract(s*1.1))*(1.-smoothstep(.2,.42,h));c=mix(hue,vec3(.55,.5,.65),.75);
      }
      a*=near*smoothstep(0.,.5,s);
      if(a<.003)discard;
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
      gl_FragColor=vec4(gl_FragColor.rgb*a,a*.25);
    }`}))
  strip.name='Leap line';strip.frustumCulled=false;strip.renderOrder=2;scene.add(strip)
  return {strip,uniforms}
}
// A compass drawn on the ground where the leap will come down.
function landingRose(scene){
  const uniforms={t:{value:0},open:{value:0},gold:{value:0},hue:{value:free[0].clone()},core:{value:free[1].clone()}}
  const rose=mesh(scene,new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms,side:T.DoubleSide,...blended,
    vertexShader:`varying vec2 st;void main(){
      st=position.xy;vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;
      vec4 n=projectionMatrix*vec4(mv.xy,mv.z+.12,1.);gl_Position.z=n.z/n.w*gl_Position.w;
    }`,
    fragmentShader:`uniform float t,open,gold;uniform vec3 hue,core;varying vec2 st;
    float band(float r,float at,float w){float d=(r-at)/w;return exp(-d*d);}
    void main(){
      float r=length(st),a=atan(st.x,st.y),w=1.5*fwidth(r)+.012;
      float slow=a+t*.35,back=a-t*.55,wave=fract(t*.55);
      float eight=abs(fract(slow*8./6.2831853+.5)-.5)*2.,four=abs(fract(slow*4./6.2831853+.5)-.5)*2.,ticks=abs(fract(back*24./6.2831853+.5)-.5)*2.;
      float ink=band(r,.92,w)+.55*band(r,.8,w)+.55*(1.-smoothstep(.12,.3,ticks))*step(abs(r-.86),.035);
      ink+=mix(.2,.85,gold)*(1.-smoothstep(0.,.05,four*1.5-(1.-r/.76)*.7))*step(r,.76);
      ink+=gold*.4*(1.-smoothstep(0.,.05,eight*1.1-(1.-r/.56)*.6))*step(r,.56);
      // Ripples close on the middle, the way that Nyx will come in.
      ink+=.5*band(r,1.-wave,.05)*wave*(1.-wave)*3.;
      ink+=.16*exp(-3.*r*r);
      float alpha=min(1.,ink)*open*(1.-smoothstep(.96,1.,r));
      if(alpha<.003)discard;
      gl_FragColor=vec4(mix(hue,core,min(1.,ink*.55)),1.);
      #include <colorspace_fragment>
      gl_FragColor=vec4(gl_FragColor.rgb*alpha,alpha*.2);
    }`}))
  rose.name='Leap landing';rose.rotation.x=-Math.PI/2;rose.renderOrder=2
  return {rose,uniforms}
}
// Coloured film stretched across a sky ring, like a soap bubble's.
function soapFilm(hoop){
  const uniforms={t:{value:0},lit:{value:0}}
  const film=mesh(hoop,new T.CircleGeometry(1.21,48),new T.ShaderMaterial({uniforms,side:T.DoubleSide,...blended,
    vertexShader:'varying vec2 st;varying vec3 e;void main(){st=position.xy/1.21;vec4 q=modelViewMatrix*vec4(position,1.);e=normalize(q.xyz);gl_Position=projectionMatrix*q;}',
    fragmentShader:`uniform float t,lit;varying vec2 st;varying vec3 e;
    void main(){
      float r=length(st),a=atan(st.x,st.y);
      float thick=2.2*r*r+.5*sin(st.x*3.+t*.7)+.45*sin(st.y*4.-t*.9+st.x*2.);
      vec3 sheen=.62+.38*cos(thick*3.4+vec3(0.,2.1,4.2));
      float rays=pow(.5+.5*cos(a*8.-t*.8),6.)*smoothstep(.15,.9,r);
      float alpha=mix(.055,.16,lit)+.26*pow(r,5.)+lit*(.26*rays+.3*exp(-7.*r*r));
      vec3 c=mix(mix(sheen,vec3(.55,.95,1.),.35),vec3(1.,.83,.45),lit*.62);
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
      gl_FragColor=vec4(gl_FragColor.rgb*alpha,alpha*.12);
    }`}))
  film.name='Sky ring film'
  return {film,uniforms}
}

export function leapGuide(scene){
  const line=thread(scene),landing=landingRose(scene)
  const preview=new T.InstancedMesh(new T.OctahedronGeometry(.09),lit(0xccfdff),42)
  preview.frustumCulled=false;scene.add(preview)
  const warning=joint(scene)
  mesh(warning,'hoop',lit(0xff645b),0,0,0,.55)
  for(const side of [-1,1])mesh(warning,'cube',lit(0xffc3a1),0,0,.013,.064,.683,.04).rotation.z=side*Math.PI/4
  halo(warning,0,0,.022,2.28,0xff3c46,.5)
  const hoop=joint(scene)
  mesh(hoop,'hoop',lit(0xffbc51),0,0,0,1.21)
  mesh(hoop,'ring',lit(0xffe9b8),0,0,0,1.31)
  const aligned=mesh(hoop,'ring',lit(0xbaffff),0,0,0,1.42)
  const gems=[]
  for(let i=0;i<8;i++){
    const a=i*tau/8
    const gem=mesh(hoop,'gem',lit(0xffdf88),Math.sin(a)*1.22,Math.cos(a)*1.22,0,.084,.216,.068)
    gem.rotation.z=-a;gems.push(gem)
  }
  const film=soapFilm(hoop),dummy=new T.Object3D(),towards=new T.Vector3(),ground=new T.Vector3()
  let bright=0,shown=0,sampled=null
  function blend(uniforms,[hue,core],dt,cut){
    const k=cut?1:1-Math.exp(-11*dt)
    uniforms.hue.value.lerp(hue,k);uniforms.core.value.lerp(core,k)
  }
  return (t,dt,s)=>{
    const arc=s.aim||s.ride?.line
    hoop.visible=!!arc?.hoop&&!arc.blocked&&!s.ride?.bonus
    if(hoop.visible){
      hoop.position.copy(arc.hoop).addScaledVector(up,.89)
      hoop.lookAt(arc.curve.getTangent(.5,towards).add(hoop.position))
      hoop.rotateZ(t*.54)
      bright=T.MathUtils.damp(bright,arc.aligned?1:0,9,dt)
      aligned.visible=!!arc.aligned
      aligned.scale.setScalar(1.42+.05*Math.sin(t*3.4))
      hoop.scale.setScalar(1+.05*bright*(.5+.5*Math.sin(t*3.4)))
      gems.forEach((gem,i)=>gem.scale.set(.084,.216+.07*bright*(.5+.5*Math.sin(t*2.6-i*tau/8)),.068))
      film.uniforms.t.value=t;film.uniforms.lit.value=bright
    }else bright=0
    // An aim made between two steps has no curve until the next one.
    const aim=s.aim?.curve?s.aim:null,cut=!shown
    shown=T.MathUtils.damp(shown,aim?1:0,14,dt)
    if(!aim)shown=0
    preview.visible=line.strip.visible=!!aim
    landing.rose.visible=!!aim&&!aim.blocked
    warning.visible=!!aim?.blocked
    if(!aim){sampled=null;return}
    const {curve,blocked}=aim,stop=blocked?.t??1
    const state=blocked?barred:aim.aligned||aim.b>=0&&!aim.hoop?caught:free
    const {way,reach}=line.uniforms
    // Motion finishes lifting the arc before handing it over, and makes
    // a new curve for every change of aim. A moving obstacle only changes
    // where to stop, so keep the knots while the same arc is held.
    if(sampled!==curve){
      let far=0
      for(let i=0;i<knots;i++){
        curve.getPoint(i/(knots-1),way.value[i])
        if(i)far+=way.value[i].distanceTo(way.value[i-1])
      }
      reach.value=far;sampled=curve
    }
    line.uniforms.t.value=landing.uniforms.t.value=t
    line.uniforms.stop.value=stop;line.uniforms.open.value=landing.uniforms.open.value=shown
    blend(line.uniforms,state,dt,cut)
    // Beads slide along the thread, one large to every two small.
    preview.count=Math.ceil(42*stop)
    preview.material=lit(blocked?0xff775d:state===caught?0xffe2a0:0xccfdff)
    for(let i=0;i<preview.count;i++){
      const u=(i+t*4%1)*stop/preview.count
      curve.getPoint(u,dummy.position)
      dummy.rotation.set(0,t*1.3+i,0)
      dummy.scale.setScalar((i%3===0?.78:.36)*Math.min(1,u*9,(stop-u)*14+.15)*(.86+.14*Math.sin(t*3-i*.5)))
      dummy.updateMatrix();preview.setMatrixAt(i,dummy.matrix)
    }
    upload(preview.instanceMatrix,preview.count)
    if(blocked){
      warning.position.copy(blocked.point).addScaledVector(up,.68)
      warning.lookAt(s.p.x,warning.position.y,s.p.z)
      warning.scale.setScalar(.94+.063*Math.cos(t*4))
    }else{
      landing.rose.position.copy(way.value[knots-1])
      const near=ground.copy(landing.rose.position).distanceTo(s.p)
      landing.rose.scale.setScalar((aim.b>=0?1.35:1.05)*(.6+.4*shown)*clamp(.8+near*.012,1,1.4))
      landing.uniforms.gold.value=T.MathUtils.damp(landing.uniforms.gold.value,aim.b>=0?1:0,9,dt)
      blend(landing.uniforms,aim.b>=0?caught:free,dt,cut)
    }
  }
}
