import * as T from 'three'
import {globe,seaMesh} from './world.js'
import {mesh,rgb} from './art.js'
import {v} from './motion.js'
import {tide} from './land.js'
import {dusk} from './firmament.js'

const surface=dusk+`
uniform vec3 planet;
uniform float live;
uniform vec3 walker[2],feet;
uniform vec4 ports[11];
uniform sampler2D image,contour;
uniform mat4 mirrorView;
varying vec3 pos;

// Project pools of window light and the lower shadows of the quays along
// the sightline. Only the major harbors need a strip in the water.
vec3 harborLight(vec3 base,vec2 p,vec2 sight,float distanceToEye,vec2 ripple){
  float fade=smoothstep(31.,66.,length(p-planet.xy));
  if(fade<.001)return base;
  vec3 water=base;
  for(int j=0;j<11;j++){
    vec4 port=ports[j];
    if(port.z<=0.)continue;
    vec2 delta=port.xy-p;
    float along=dot(sight,delta);
    float crossTrack=dot(vec2(-sight.y,sight.x),delta);
    float across=abs(crossTrack)/port.z;
    if(along<0.||along>62.||across>1.36)continue;
    float footprint=length(delta)-port.z;
    // The longest contributor here is the 34 m quay shadow.
    if(footprint>=34.)continue;
    float waves=.64+.36*ripple.x;
    float mass=(1.-smoothstep(.2,1.22,across))*(1.-smoothstep(.4,34.,footprint));
    water=mix(water,vec3(.039,.042,.122),mass*.72*fade);
    float at=crossTrack*.71+2.3*ripple.x+.58*ripple.y;
    float lengthMask=1.-smoothstep(0.,23.+sin(at)*5.,footprint);
    float slot=.54+.24*sin(at*3.11)+.22*sin(at*5.3);
    float beam=pow(max(0.,slot),5.)*(1.-smoothstep(.56,1.12,across))*lengthMask;
    vec3 tint=mix(vec3(.31,.42,.85),vec3(1.,.453,.109),port.w);
    water+=tint*(.048*mass+beam)*fade*waves*(1.-smoothstep(76.,158.,distanceToEye));
    water+=vec3(.18,.42,.41)*(1.-smoothstep(.4,2.8,abs(footprint+.97*ripple.x)))*fade*.327;
  }
  return water;
}
void main(){
  vec2 p=pos.xz;
  vec3 eye=pos-cameraPosition;
  float distanceToEye=length(eye);
  vec3 ray=eye/distanceToEye;
  vec2 earth=p-planet.xy;
  float radius=length(earth);
  float slope=max(0.,radius-planet.z)/${globe.radius.toFixed(1)};
  vec2 horizontal=earth/max(1.,radius);
  vec3 zenith=normalize(vec3(horizontal.x*slope,1.,horizontal.y*slope));
  float horizon=max(0.,dot(-ray,zenith));
  float nearView=1.-smoothstep(9.,64.,distanceToEye);
  vec2 drift=vec2(.011,.007)*clock;
  vec3 swell=texture2D(weather,p*vec2(.012,.043)+drift).rgb-.5;
  vec2 r1=texture2D(weather,p*vec2(.063,.12)+.035*swell.bg-1.82*drift).gb-.5;
  vec2 r2=texture2D(weather,p*vec2(.141,.421)+.039*r1+drift*3.3).gb-.5;
  vec2 bend=swell.bg*.028+r1*(.015+.024*nearView)+r2*.027*nearView;
  float edge=0.;
  float rings=0.;
  if(radius<64.){
    // A texel aligns to a vertex of the terrain, including the upper lotus
    // pool. Interpolation yields a continuous waterline on sloping banks.
    float depth=texture2D(contour,((p+vec2(70.,94.))*2.5+.5)/vec2(341.,326.)).r*.58-.09;
    edge=1.-smoothstep(-.011,.056,depth+.015*r1.x);
    for(int i=0;i<3;i++){
      vec3 origin=i==2?feet:walker[i];
      vec2 away=p-origin.xz;
      // Both envelopes are exactly zero beyond their outer radius.
      float radiusMax=i==2?1.46:3.68;
      if(dot(away,away)>=radiusMax*radiusMax||abs(pos.y-origin.y)>=.67)continue;
      float dist=length(away);
      float ring=.5+.5*cos(13.*dist-clock*6.5+.38*swell.r);
      float amp=pow(ring,8.)*(1.-smoothstep(.11,radiusMax,dist))*(1.-smoothstep(.15,.67,abs(pos.y-origin.y)));
      rings+=amp;
      bend+=away/max(.1,dist)*amp*.081;
    }
  }
  vec3 normal=normalize(zenith+vec3(bend.x,0.,bend.y));
  vec3 reflectedRay=reflect(ray,normal);
  // The reflection of the night sky lives at infinity. Fine detail is
  // damped at grazing angles, including the relatively calm western lake.
  vec3 dir=normalize(mix(reflect(ray,zenith),reflectedRay,.44+.56*nearView));
  vec3 reflected=heavens(dir);
  if(live>.5&&radius<64.&&pos.y<-.1){
    vec4 projected=mirrorView*vec4(pos,1.);
    vec2 uv=projected.xy/projected.w*.5+.5+bend*vec2(.145,.22);
    vec4 object=texture2D(image,clamp(uv,.001,.999));
    float frame=min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y));
    reflected=mix(reflected,object.rgb,object.a*.9*smoothstep(0.,.018,frame));
  }
  vec3 deep=mix(vec3(.007,.023,.067),vec3(.137,.067,.127),west);
  float facing=max(0.,dot(-ray,normal));
  float fresnel=.19+.695*pow(1.-min(facing,1.),2.27);
  vec3 color=mix(deep,reflected,fresnel);
  float razor=clamp(swell.g+.61*r1.x+.57*r2.y,0.,1.);
  color+=vec3(.147,.276,.316)*pow(razor,6.)*(.17+.83*nearView);
  color+=vec3(.045,.12,.187)*(.31+.57*nearView)*(.5+swell.r);
  color+=vec3(.89,.446,.136)*rings;
  color+=vec3(.395,.678,.81)*edge*(.38+.67*razor);
  vec2 sight=ray.xz/max(.01,length(ray.xz));
  color=harborLight(color,p,sight,distanceToEye,swell.rg+r1*.73+r2*.42);
  if(radius<53.){
    vec3 lights[4];
    lights[0]=vec3(-4.,.68,5.47);lights[1]=vec3(-1.1,.56,1.);
    lights[2]=vec3(24.,1.61,-14.);lights[3]=vec3(-36.,.94,-10.);
    for(int j=0;j<4;j++){
      vec3 from=lights[j]-pos;
      float value=pow(max(0.,dot(reflectedRay,normalize(from))),88.);
      color+=vec3(1.58,.813,.263)*value/(1.+dot(from,from)*.16);
    }
  }
  float glimmer=dot(reflectedRay,normalize(vec3(-1.,.06,-.561)));
  color+=vec3(.92,.392,.12)*pow(max(glimmer,0.),172.)*(.19+.79*razor);
  float vapor=smoothstep(47.,161.,distanceToEye+.93*swell.b+4.2*swell.r)*.717;
  vapor+=(1.-vapor)*(1.-smoothstep(.001,.084,horizon))*.87;
  // At the very edge, meet the same lower air as the sky dome even from
  // the highest jump on the outer parapets.
  vapor=max(vapor,smoothstep(${(globe.reach-42).toFixed(1)},${(globe.reach-6).toFixed(1)},radius));
  color=mix(color,nacre(ray),vapor);
  gl_FragColor=vec4(color,1.);
  #include <colorspace_fragment>
}`
export function waters(scene,common){
  const mirror=new T.PerspectiveCamera()
  const reflection=new T.WebGLRenderTarget(512,320,{type:T.HalfFloatType})
  mirror.layers.set(2)
  const view=new T.Matrix4(),enabled={value:0},steps={value:v()},legs=[v(800),v(800)]
  const ports=Array.from({length:11},()=>new T.Vector4(0,0,0,0))
  const contour={value:null}
  const uniforms={...common,image:{value:reflection.texture},mirrorView:{value:view},live:enabled,walker:{value:legs},feet:steps,
    ports:{value:ports},planet:{value:v(globe.x,globe.z,globe.coast)},contour}
  const material=new T.ShaderMaterial({
    uniforms,vertexShader:`varying vec3 pos;void main(){
      pos=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);}`,
    fragmentShader:surface
  })
  // Let opaque coastline and buildings reject the expensive reflection
  // shader before it runs. Water still writes depth before the sky (16).
  const lagoon=mesh(scene,new T.CircleGeometry(3.94,72),material,27,.934,-11)
  lagoon.rotation.x=-Math.PI/2
  lagoon.renderOrder=9
  mesh(scene,seaMesh(),material).renderOrder=10
  scene.userData.steps=legs
  const dir=v(),clear=rgb(0)
  // Limit the reflected scene to walking houses. Their actual leg positions
  // feed the small capillary waves whether or not a reflection is requested.
  scene.userData.reflect=(renderer,camera,p,high)=>{
    enabled.value=0
    if(!high||p.x>2||p.z< -57||p.z>3)return
    camera.getWorldDirection(dir)
    mirror.position.copy(camera.position);mirror.position.y=2*tide-camera.position.y
    dir.y=-dir.y
    mirror.up.set(0,-1,0)
    mirror.lookAt(dir.add(mirror.position))
    mirror.projectionMatrix.copy(camera.projectionMatrix)
    mirror.updateMatrixWorld()
    view.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
    renderer.getClearColor(clear)
    const alpha=renderer.getClearAlpha(),shadow=renderer.shadowMap.autoUpdate
    renderer.shadowMap.autoUpdate=false
    renderer.setRenderTarget(reflection);renderer.setClearColor(0,0)
    renderer.render(scene.parent||scene,mirror)
    renderer.setRenderTarget(null);renderer.setClearColor(clear,alpha);renderer.shadowMap.autoUpdate=shadow
    enabled.value=1
  }
  return p=>{
    if(!contour.value){
      contour.value=scene.userData.contour
      const near=(scene.userData.harbors||[]).filter(o=>!o.far)
      near.slice(0,ports.length).forEach((o,i)=>ports[i].set(o.x,o.z,o.r,i%4===1?.35:.9))
    }
    steps.value.copy(p)
  }
}
