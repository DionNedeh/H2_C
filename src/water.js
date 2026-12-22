import * as T from 'three'
import {globe,seaMesh} from './world.js'
import {mesh,rgb} from './art.js'
import {v} from './motion.js'
import {tide,elevation,lotusPool as lotus,waterLevel} from './land.js'
import {brass,pearl} from './isles.js'
import {dusk} from './firmament.js'

const surface=dusk+`
uniform vec3 planet;
uniform float live;
uniform vec3 walker[2];
uniform vec4 paws[4];
uniform vec4 ports[11];
uniform vec4 glints[8];
uniform vec3 lakeside;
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
    // The longest contributor here is the 34 m quay shadow.
    float reach=port.z+34.;
    if(dot(delta,delta)>=reach*reach)continue;
    float footprint=length(delta)-port.z;
    // Spray and contact shade wrap around the foot of a seawall, even
    // when looking out to sea with the reflected windows behind us.
    if(footprint<4.){
      float wash=abs(footprint+.62*ripple.x+.25*ripple.y);
      float foam=1.-smoothstep(.17,1.12,wash);
      float shallows=1.-smoothstep(.4,2.8,wash);
      water*=1.-.26*shallows*fade;
      water+=vec3(.18,.42,.41)*(shallows*.33+foam*(.24+.19*ripple.y))*fade;
    }
    float along=dot(sight,delta);
    float crossTrack=dot(vec2(-sight.y,sight.x),delta);
    float across=abs(crossTrack)/port.z;
    if(along<0.||along>62.||across>1.36)continue;
    float projected=fade*smoothstep(0.,5.,along)*(1.-smoothstep(56.,62.,along));
    // Wave faces turned away from the quay stay dark, which breaks each
    // column of lamplight into dashes.
    float waves=.25+.75*smoothstep(-.2,.25,ripple.x+.5*ripple.y);
    float mass=(1.-smoothstep(.2,1.22,across))*(1.-smoothstep(.4,34.,footprint));
    water=mix(water,vec3(.039,.042,.122),mass*.72*projected);
    float at=crossTrack*.71+2.3*ripple.x+.58*ripple.y;
    float lengthMask=1.-smoothstep(2.,31.+sin(at)*3.,footprint);
    float slot=.54+.24*sin(at*3.11)+.22*sin(at*5.3);
    float beam=1.3*pow(max(0.,slot),3.)*(1.-smoothstep(.56,1.12,across))*lengthMask;
    float pool=(1.-smoothstep(.25,1.15,across))*exp(-.085*max(footprint,0.))*(1.-smoothstep(26.,34.,footprint));
    vec3 tint=mix(vec3(.31,.42,.85),vec3(1.,.453,.109),port.w);
    // A cool quay keeps a faint sheen. Warm lamplight takes the place of
    // the sky on the faces it reaches, the wash at the foot of the wall
    // included, and its cores stop short of white where nothing grades the
    // picture afterwards. The pool stays low enough for dark water to part
    // the beams in a narrow channel seen from the quay above.
    float glow=min(.45*pool+beam,1.1)*(.35+.65*port.w)*projected*waves*(1.-smoothstep(76.,158.,distanceToEye));
    water=water*(1.-min(1.,1.5*port.w*glow))+tint*glow;
  }
  return water;
}
// A texel of the survey aligns to a vertex of the terrain, including the
// upper lotus pool.
vec2 survey(vec2 q){
  return ((q+vec2(70.,94.))*2.5+.5)/vec2(341.,326.);
}
// One where the ground stands clear of the water.
float landAt(vec2 q){
  return 1.-smoothstep(.03,.2,textureLod(contour,survey(q),0.).r);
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
  vec2 sight=ray.xz/max(.01,length(ray.xz));
  vec2 drift=vec2(.011,.007)*clock;
  vec3 swell=texture2D(weather,p*vec2(.012,.043)+drift).rgb-.5;
  vec2 r1=texture2D(weather,p*vec2(.063,.12)+.035*swell.bg-1.82*drift).gb-.5;
  vec2 r2=texture2D(weather,p*vec2(.141,.421)+.039*r1+drift*3.3).gb-.5;
  vec2 bend=swell.bg*.028+r1*(.015+.024*nearView)+r2*.027*nearView;
  float edge=0.,bank=0.,lamplit=0.;
  float rings=0.;
  vec3 deep=mix(vec3(.007,.023,.067),vec3(.137,.067,.127),west);
  vec2 bedX=dFdx(p)*.14,bedY=dFdy(p)*.14;
  if(radius<64.){
    // Interpolation yields a continuous waterline on sloping banks.
    float depth=texture2D(contour,survey(p)).r*.58-.09;
    edge=1.-smoothstep(-.011,.056,depth+.015*r1.x);
    float graze=1.-smoothstep(.1,.3,horizon);
    vec2 pond=p-vec2(-4.5,2.);
    if(graze>.001&&pos.y<-.1&&dot(pond,pond)>25.){
      // A ray leaving the water climbs as steeply as the view descends. If
      // it is still over land where it would be a metre up, the bank hides
      // the sky. A nearer sample deepens the shade close in and keeps it
      // under a narrow islet. The water below the sunset stays bright.
      float span=min((1.2+.6*r1.x+.7*r2.y)/max(.03,horizon),24.);
      bank=graze*(.6*landAt(p+sight*span*.4)+.4*landAt(p+sight*span))*(1.-.65*sunlight(ray));
      // A lantern on the bank hangs a broken thread of light below itself,
      // drawn out toward the eye past the point where a still lake would
      // mirror it. Only the lake within reach of those lanterns looks. Each
      // thread breaks to a rhythm of its own, unlike its neighbour's.
      vec2 lit=p-lakeside.xy;
      if(dot(lit,lit)<lakeside.z){
        for(int j=0;j<8;j++){
          vec4 lampAt=glints[j];
          if(lampAt.w<=0.)break;
          vec2 toLamp=lampAt.xz-p;
          float along=dot(sight,toLamp);
          if(along<.5||along>34.)continue;
          float across=dot(vec2(-sight.y,sight.x),toLamp)+(.9*r2.x+.55*r1.y)*(.1+.02*along);
          float thread=1.-smoothstep(.04,.06+.012*distanceToEye,abs(across));
          if(thread<=0.)continue;
          float u=along*horizon/lampAt.y;
          float rung=(17.+8.*fract(.37*lampAt.x))*u+1.7*lampAt.z+9.*r2.y+14.*r1.x;
          float dash=.3+.7*smoothstep(-.2,.5,.62*sin(rung-1.6*clock)+.38*sin(2.3*rung-2.9*clock));
          lamplit+=thread*dash*smoothstep(.08,.5,u)*(1.-smoothstep(1.,1.9,u));
        }
        lamplit=min(lamplit,1.)*graze;
      }
    }
    for(int i=0;i<2;i++){
      vec3 origin=walker[i];
      vec2 away=p-origin.xz;
      float radiusMax=3.68;
      if(dot(away,away)>=radiusMax*radiusMax||abs(pos.y-origin.y)>=.67)continue;
      float dist=length(away);
      float ring=.5+.5*cos(13.*dist-clock*6.5+.38*swell.r);
      float amp=pow(ring,8.)*(1.-smoothstep(.11,radiusMax,dist))*(1.-smoothstep(.15,.67,abs(pos.y-origin.y)));
      rings+=amp;
      bend+=away/max(.1,dist)*amp*.081;
    }
    for(int i=0;i<4;i++){
      vec4 paw=paws[i];
      float age=clock-paw.w;
      if(age>=.62)break;
      vec2 away=p-paw.xz;
      float reach=.12+1.84*age;
      if(dot(away,away)>(reach+.12)*(reach+.12)||abs(paw.y-pos.y)>.1)continue;
      float dist=length(away);
      float front=dist-reach+.036*r1.x;
      float crest=1.-smoothstep(.009,.071,abs(front));
      crest+=.38*(1.-smoothstep(.006,.049,abs(front+.147)));
      float amp=.69*crest*(1.-smoothstep(.03,.62,age));
      rings+=amp;
      bend+=away/max(.1,dist)*amp*.095;
    }
    // The bed stays fixed under the moving surface. The displaced view
    // and narrow threads of focused light fade below the deeper water.
    float shelf=nearView*smoothstep(.06,.54,horizon)*(1.-smoothstep(.045,.37,depth));
    if(shelf>.001){
      vec2 bed=(p+max(0.,depth)*(.81*ray.xz+4.*bend))*.14;
      vec3 grain=textureGrad(weather,bed,bedX,bedY).rgb;
      vec3 sand=mix(vec3(.022,.119,.135),vec3(.19,.103,.128),west);
      sand*=.42+.88*grain.r+.29*grain.g;
      float lace=1.-smoothstep(.012,.076,abs(r1.y+.54*r2.x+.29*swell.b));
      sand+=vec3(.104,.189,.166)*lace*(.27+.73*grain.b);
      deep=mix(deep,sand,shelf);
    }
  }
  vec3 normal=normalize(zenith+vec3(bend.x,0.,bend.y));
  vec3 reflectedRay=reflect(ray,normal);
  // The reflection of the night sky lives at infinity. Fine detail is
  // damped at grazing angles, including the relatively calm western lake.
  vec3 dir=normalize(mix(reflect(ray,zenith),reflectedRay,.44+.56*nearView));
  vec3 reflected=heavens(dir);
  if(bank>.001){
    // Dark planting by night, and warm sand below the low sun.
    vec3 shade=mix(mix(vec3(.016,.02,.036),vec3(.035,.022,.038),west),vec3(.2,.105,.08),.7*sunlight(ray));
    reflected=mix(reflected,shade,.7*bank);
  }
  if(live>.5&&radius<64.&&pos.y<-.1){
    vec4 projected=mirrorView*vec4(pos,1.);
    vec2 uv=projected.xy/projected.w*.5+.5+bend*vec2(.145,.22);
    vec4 object=texture2D(image,clamp(uv,.001,.999));
    float frame=min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y));
    // The image already carries its opacity in its colour. Glows can add up
    // to more than one, which must not take light away from the sky.
    float cover=.9*smoothstep(0.,.018,frame);
    reflected=reflected*(1.-min(object.a,1.)*cover)+object.rgb*cover;
  }
  float facing=max(0.,dot(-ray,normal));
  float fresnel=.19+.695*pow(1.-min(facing,1.),2.27);
  vec3 color=mix(deep,reflected,fresnel);
  float razor=clamp(swell.g+.61*r1.x+.57*r2.y,0.,1.);
  color+=vec3(.147,.276,.316)*pow(razor,6.)*(.17+.83*nearView);
  color+=vec3(.045,.12,.187)*(.31+.57*nearView)*(.5+swell.r)*(1.-.7*bank);
  color+=vec3(.89,.446,.136)*rings;
  color=color*(1.-min(1.,1.3*lamplit))+vec3(.95,.44,.12)*lamplit;
  color+=vec3(.395,.678,.81)*edge*(.38+.67*razor);
  if(pos.y>.5){
    // The tide leaves the lotus pool here and lights the water round its foot.
    vec2 foot=p-vec2(${(lotus.x-1).toFixed(1)},${lotus.z.toFixed(1)});
    color+=vec3(.045,.22,.28)*(.5+.6*razor)/(1.+3.*dot(foot,foot));
  }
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
// A planted paw has a fixed world-space anchor. Keep the latest impacts
// newest first so the shader can stop at the first expired wave.
function footfalls(paws){
  let contacts=0,grounded=true
  function splash({x,z},time){
    const level=waterLevel(x,z)
    if(elevation(x,z)>level)return
    const wave=paws.pop()
    paws.unshift(wave.set(x,level,z,time))
  }
  return (p,m,time)=>{
    if(!m||m.reset){
      for(const paw of paws)paw.w=-1
      contacts=0;grounded=true
      return
    }
    const feet=m.feet
    const planted=(feet[0].planted?1:0)|(feet[1].planted?2:0)
    if(m.grounded&&p.y<=lotus.y+.08){
      if(!grounded)splash(p,time)
      else{
        const touch=planted&~contacts
        for(let i=0;i<2;i++)if(touch&(1<<i))splash(feet[i],time)
      }
    }
    contacts=planted
    grounded=m.grounded
  }
}

export function waters(scene,common){
  const mirror=new T.PerspectiveCamera()
  const reflection=new T.WebGLRenderTarget(512,320,{type:T.HalfFloatType,samples:4,resolveDepthBuffer:false})
  mirror.layers.set(2)
  const view=new T.Matrix4(),enabled={value:0},legs=[v(800),v(800)]
  const paws=Array.from({length:4},()=>new T.Vector4(0,0,0,-1)),step=footfalls(paws)
  const ports=Array.from({length:11},()=>new T.Vector4(0,0,0,0))
  const glints=Array.from({length:8},()=>new T.Vector4(0,0,0,0)),lakeside=v()
  const contour={value:null}
  const uniforms={...common,image:{value:reflection.texture},mirrorView:{value:view},live:enabled,walker:{value:legs},paws:{value:paws},
    ports:{value:ports},glints:{value:glints},lakeside:{value:lakeside},planet:{value:v(globe.x,globe.z,globe.coast)},contour}
  const material=new T.ShaderMaterial({
    uniforms,vertexShader:`varying vec3 pos;void main(){
      pos=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);}`,
    fragmentShader:surface
  })
  // Let opaque coastline and buildings reject the expensive reflection
  // shader before it runs. Water still writes depth before the sky (16).
  const lagoon=mesh(scene,new T.CircleGeometry(lotus.r,72),material,lotus.x,lotus.y,lotus.z)
  lagoon.rotation.x=-Math.PI/2
  lagoon.renderOrder=9
  mesh(scene,seaMesh(),material).renderOrder=10
  scene.userData.steps=legs
  const dir=v(),clear=rgb(0),frustum=new T.Frustum(),bounds=new T.Box3()
  function walkersInView(){
    const walkers=scene.userData.movingFacades
    if(!walkers?.length)return true
    for(const house of walkers){
      // The facade anchor follows the floor, including the inn's kneeling
      // pose. An unplaced walker starts below the lake. Keep the pass if
      // any anchor is missing or hasn't been updated yet.
      if(!house)return true
      const {x,y,z,scale}=house
      if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(z)||
        !Number.isFinite(scale)||scale<=0||y<tide)return true
      // Enclose the 7.7 m roof plus roll, and leave room for the swinging
      // knees below the floor. The 5 m radius spans the extended gangway,
      // corner lamps and expanding foot rings at every heading.
      const r=5*scale
      bounds.min.set(x-r,tide-2.5*scale,z-r)
      bounds.max.set(x+r,y+9*scale,z+r)
      if(frustum.intersectsBox(bounds))return true
    }
    return false
  }
  const walkers=scene.userData.reflectors=[]
  scene.userData.releaseReflection=()=>reflection.dispose()
  function reflected(o){
    if(!o.visible)return false
    if(o.layers.test(mirror.layers)&&o.material?.visible){
      if(o.isSprite&&(!o.frustumCulled||frustum.intersectsSprite(o)))return true
      if((o.isMesh||o.isLine||o.isPoints)&&o.count!==0&&(!o.frustumCulled||frustum.intersectsObject(o)))return true
    }
    return o.children.some(reflected)
  }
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
    frustum.setFromProjectionMatrix(view)
    if(!walkersInView()||walkers.length&&!walkers.some(reflected))return
    renderer.getClearColor(clear)
    const alpha=renderer.getClearAlpha(),shadow=renderer.shadowMap.autoUpdate
    const target=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),mip=renderer.getActiveMipmapLevel()
    try{
      renderer.shadowMap.autoUpdate=false
      renderer.setRenderTarget(reflection);renderer.setClearColor(0,0)
      renderer.render(scene.parent||scene,mirror)
    }finally{
      renderer.shadowMap.autoUpdate=shadow
      renderer.setRenderTarget(target,face,mip)
      renderer.setClearColor(clear,alpha)
    }
    enabled.value=1
  }
  // The eight lanterns standing nearest the western lake, spaced apart, each
  // with its height above the water. A circle round them bounds their reach.
  function lakeLamps(){
    const wet=(x,z)=>elevation(x,z)<tide-.02,banks=[],chosen=[]
    for(const l of scene.userData.lanterns||[]){
      if(l.x>-6||l.z>-5||l.z< -50)continue
      let reach=6
      for(let a=0;a<16&&reach>.5;a++)for(let d=.5;d<reach;d+=.5)
        if(wet(l.x+d*Math.sin(a*Math.PI/8),l.z+d*Math.cos(a*Math.PI/8))){reach=d;break}
      if(reach<6)banks.push({l,reach})
    }
    banks.sort((a,b)=>a.reach-b.reach)
    for(const {l} of banks)if(chosen.length<8&&chosen.every(o=>o.distanceTo(l)>4))chosen.push(l)
    if(!chosen.length)return
    const centre=chosen.reduce((sum,l)=>sum.add(l),v()).divideScalar(chosen.length)
    chosen.forEach((l,i)=>glints[i].set(l.x,l.y-tide,l.z,1))
    lakeside.set(centre.x,centre.z,(Math.max(...chosen.map(l=>Math.hypot(l.x-centre.x,l.z-centre.z)))+18)**2)
  }
  let surveyed=false
  return (p,stride)=>{
    if(!surveyed){
      surveyed=true
      lakeLamps()
    }
    if(!contour.value){
      contour.value=scene.userData.contour
      const near=(scene.userData.harbors||[]).filter(o=>!o.far)
      near.slice(0,ports.length).forEach((o,i)=>{
        // The two playable quays flare out below their walkable rims.
        const radius=o===brass||o===pearl?o.r+1.65:o.r
        const warmth=o===brass?.9:o===pearl?.12:i%4===1?.72:.9
        ports[i].set(o.x,o.z,radius,warmth)
      })
    }
    step(p,stride,common.clock.value)
  }
}
