import * as T from 'three'
import {pointScale} from './rendering.js'
import {starField,celestialFrame} from './starfield.js'
import {waters} from './water.js'
import {weather} from './noise.js'
import {dusk} from './firmament.js'
import {richness} from './atmosphere.js'
import {mesh,random} from './art.js'
import {chapter} from './almanac.js'
import {calm} from './comfort.js'
import {foxStars,foxLines,moonStars,moonLines} from './fox-chart.js'
import skyURL from '../assets/vesper.png'

// Stars, their connecting lines and the painted vault are at infinity.
// Their old sphere radii occasionally put them in front of the far coast.
function skyLines(g,options){
  const material=new T.LineBasicMaterial({
    ...options,transparent:true,fog:false,depthWrite:false,blending:T.AdditiveBlending
  })
  // A line that dips into the cloud tops and the horizon haze fades out
  // there, as the stars it joins already do.
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying float lift;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      gl_Position.z=gl_Position.w;
      lift=smoothstep(.2,.3,normalize(position).y);`)
    shader.fragmentShader='varying float lift;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      diffuseColor.a*=lift;`)
  }
  return new T.LineSegments(g,material)
}
function constellations(root,clock,secondMoon){
  const {dots,lines}=starField()
  const stars=new T.Points(dots,new T.ShaderMaterial({
    uniforms:{clock,secondMoon,pointScale},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      ${celestialFrame}
      attribute float magnitude;
      uniform float clock,secondMoon,pointScale;
      varying float power,temperature;
      void main(){
        vec3 ray=normalize(position);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(ray*316.,1.);
        gl_Position.z=gl_Position.w;
        float t=position.y+position.x*1.33,kind=fract(position.x*.731+position.z*.377);
        temperature=.5+.5*sin(t);
        // Most stars burn calmly. One in three glitters, the more so the
        // lower it stands, and a few swell and fade over a dozen seconds.
        float glitter=sin(t+clock*(1.1+1.3*temperature))*sin(t*1.7+clock*(1.9+.8*kind));
        float shine=.93+.07*cos(t+clock*.6);
        if(kind>.62)shine=.8+(.2+.16*(1.-ray.y))*glitter;
        if(kind>.93)shine=.62+.38*sin(t+clock*(.42+.2*temperature));
        temperature=clamp(temperature+.3*step(.62,kind)*glitter*(1.-ray.y),0.,1.);
        power=magnitude*shine*smoothstep(.062,.182,ray.y);
        float moon=dot(ray,moonPole);
        power*=1.-secondMoon*smoothstep(.9958,.9969,moon);
        gl_PointSize=pointScale*(1.17+power*14.);
      }`,
    fragmentShader:`
      varying float power,temperature;
      void main(){
        vec2 uv=abs(gl_PointCoord-.5)*2.;
        float r=length(uv);
        float rays=exp(-21.*min(uv.x,uv.y))*max(0.,1.-r);
        float core=1.-smoothstep(.065,.27,r);
        vec3 tint=mix(vec3(.44,.73,1.),vec3(1.,.68,.71),temperature);
        gl_FragColor=vec4(tint*(core*1.94+rays*.73+.64*exp(-3.9*r)),power);
        #include <colorspace_fragment>
      }`
  }))
  const chart=skyLines(lines,{color:0xf2d5ff,opacity:.223})
  stars.renderOrder=chart.renderOrder=-19
  root.add(stars,chart)
}
function constellation(sky,clock,lunar=false){
  // Fixed in the north. Project the flat drawing onto the sphere so the
  // tips don't clip the sky dome and camera travel causes no parallax.
  const starsAt=lunar?moonStars:foxStars,links=lunar?moonLines:foxLines
  const coords=starsAt.map(([x,y])=>new T.Vector3((x-121)*.0027+(lunar?.546:0),(lunar?.696:.53)+(56-y)*.0027,-1).setLength(312))
  const marks=new T.BufferGeometry().setFromPoints(coords)
  const joints=new T.BufferGeometry().setFromPoints(links.flatMap(([a,b])=>[coords[a],coords[b]]))
  const drawing=skyLines(joints,{color:lunar?0x97fafa:0xffd295,opacity:.53})
  const stars=new T.Points(marks,new T.ShaderMaterial({
    uniforms:{clock,pointScale},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`uniform float clock,pointScale; varying float amount;
      void main(){
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_Position.z=gl_Position.w;
        amount=.82+.18*cos(clock*2.+position.x);
        gl_PointSize=pointScale*(12.+7.*amount)*(mod(float(gl_VertexID),5.)==0.?1.5:1.);
      }`,
    fragmentShader:`varying float amount;
      void main(){
        vec2 p=2.*abs(gl_PointCoord-.5);
        float r=length(p);
        float rays=exp(-23.*min(p.x,p.y))*max(0.,1.-r);
        gl_FragColor=vec4(${lunar?'vec3(.32,1.,.97)':'vec3(1.,.71,.36)'},amount*(.84*rays+exp(-4.8*r)+1.-smoothstep(.062,.175,r)));
        #include <colorspace_fragment>
      }`
  }))
  sky.add(drawing,stars)
  let last=-1
  return count=>{
    if(count===last)return
    last=count
    marks.setDrawRange(0,count)
    let visible=0
    for(const [a,b] of links){
      if(a>=count||b>=count)break
      visible+=2
    }
    joints.setDrawRange(0,visible)
  }
}
// Seen only by the dome itself, not by the sea or through portholes: what is
// too fine to survive there. The weather field supplies every texture, laid
// flat on the sky from below so that no seam shows anywhere above.
const deepSky=`
uniform float richness;
vec3 deepSky(vec3 ray,vec3 space){
  // Slopes are measured before anything branches, and handed to each read.
  vec2 plan=ray.xz/(1.+ray.y),planX=dFdx(plan),planY=dFdy(plan);
  vec2 plane=ray.xz/(ray.y+.16),planeX=dFdx(plane),planeY=dFdy(plane);
  vec3 rayX=dFdx(ray),rayY=dFdy(ray);
  float open=smoothstep(.02,.2,ray.y);
  if(open<=0.)return space;
  vec2 q=giantFace(ray);
  float ahead=dot(ray,giantPole);
  // Nothing of this passes in front of the ringed planet.
  float clear=ahead>.6?smoothstep(1.,1.03,length(q))*(1.-.8*smoothstep(1.1,1.2,length(vec2(q.x,q.y*5.29)))*(1.-smoothstep(2.2,2.34,length(vec2(q.x,q.y*5.29))))):1.;
  vec2 drift=vec2(.00074,-.00041)*clock;
  // The violet neighbour in the south turns a real face to the late sun.
  if(ray.z>0.){
    vec2 disc=vec2(atan(ray.x,ray.z)/.814,(asin(ray.y)-.522)/.52);
    float r=length(disc);
    if(r<1.){
      vec3 n=vec3(disc,sqrt(1.-r*r));
      // Belts of cloud on a tilted globe, curled only a little.
      vec2 tilted=vec2(.94*disc.x+.34*disc.y,.94*disc.y-.34*disc.x);
      vec2 land=vec2(atan(tilted.x,n.z+.12)*.21+.0011*clock,tilted.y*.9);
      vec2 landX=vec2(.3*length(rayX.xz),1.9*rayX.y),landY=vec2(.3*length(rayY.xz),1.9*rayY.y);
      vec3 plume=textureGrad(weather,land*.9,landX*.9,landY*.9).rgb-.5;
      float curl=textureGrad(weather,land*vec2(1.1,3.4)+.09*plume.gb,landX*vec2(1.1,3.4),landY*vec2(1.1,3.4)).r;
      float belts=.5+.5*sin(tilted.y*17.+3.*plume.r+2.*sin(tilted.y*5.));
      float noon=dot(n,normalize(vec3(-.74,-.3,.38)));
      float lit=smoothstep(-.12,.8,noon);
      vec3 body=mix(vec3(.12,.075,.3),vec3(.5,.31,.66),smoothstep(.3,.75,curl*.75+.22*belts));
      body=body*(vec3(.09,.08,.17)+vec3(1.,.82,.9)*lit);
      body+=vec3(.42,.3,.95)*pow(1.-n.z,3.)*(.16+.9*smoothstep(-.35,.5,noon));
      float cover=1.-smoothstep(.965,.998,r);
      // The painted limb stays bright toward the sunset only.
      space*=mix(.3,1.,smoothstep(-.75,.35,noon)*.8+.2);
      space=mix(space,body+space*.16,cover*(.55+.45*open));
      clear*=1.-cover;
    }
  }
  if(clear>.01){
    // Veils of lit gas at two depths. They slide over each other, and over
    // the painted river, at paces no eye catches but any long look does.
    vec3 warp=textureGrad(weather,plan*.47+drift,planX*.47,planY*.47).rgb-.5;
    float gas=textureGrad(weather,plan*1.13+.36*warp.gb+1.9*drift,planX*1.4,planY*1.4).r;
    float thread=richness>.5?textureGrad(weather,plan*3.1+.62*warp.rg-2.7*drift,planX*3.6,planY*3.6).r:.5;
    float across=dot(ray,riverPole)+.17*warp.g+.07*(gas-.5);
    float river=exp(-across*across*20.);
    float lane=smoothstep(.5,.72,.62*thread+.46*gas+.12*warp.b)*exp(-across*across*70.);
    vec3 hue=mix(vec3(.1,.2,.9),vec3(.6,.15,.86),smoothstep(-.24,.24,warp.b+.35*ray.x));
    hue=mix(hue,vec3(.95,.4,.78),.45*exp(-across*across*160.)*smoothstep(.42,.75,gas));
    float veil=smoothstep(.3,.82,gas)*(.35+1.5*thread*thread);
    vec3 lightOf=hue*veil*(.34*river+.055)*(1.-.8*lane);
    space=mix(space,space*(1.-.6*lane)+lightOf,open*clear);
  }
  // Ice clouds, far above the banks and quicker than they are. The low sun
  // reaches them from beneath.
  float low=smoothstep(.045,.14,ray.y)*(1.-smoothstep(.3,.56,ray.y));
  if(low>.01){
    vec3 comb=textureGrad(weather,plane*vec2(.031,.052)+vec2(.0021,.0009)*clock,planeX*vec2(.031,.052),planeY*vec2(.031,.052)).rgb;
    float wisp=richness>.5?textureGrad(weather,plane*vec2(.09,.21)+.09*comb.gb+vec2(.0034,.0012)*clock,planeX*vec2(.09,.21),planeY*vec2(.09,.21)).r:comb.g;
    // They thin out before the ringed planet, or it would lose its belts.
    float ice=low*smoothstep(.5,.88,.6*comb.r+.5*wisp)*(.2+.8*clear);
    float sun=sunlight(ray);
    vec3 tint=mix(vec3(.17,.13,.42),vec3(1.12,.5,.36),smoothstep(.05,.85,sun));
    tint+=vec3(.05,.3,.24)*aurora*smoothstep(.2,.9,-ray.z);
    space=mix(space,tint,ice*(.27+.09*sun));
  }
  return space;
}
`
// Now and then a star falls, one long scratch of light that is over in about
// a second. The clock alone decides when and where, so there is nothing to
// keep but the plan of the last one, and nothing to draw between two of them.
// In a calm picture it takes three times as long for less than half the way,
// which makes a glimmer that sinks and not a streak that darts.
const pause=43
const fall={night:-1,start:0,length:1,reach:0,way:0,power:1,age:0,from:new T.Vector3(),course:new T.Vector3()}
export function shootingStar(t){
  const night=Math.floor(t/pause)
  if(fall.night!==night){
    const rnd=random(9176+night*131)
    for(let i=0;i<3;i++)rnd()
    fall.night=night
    fall.start=5+rnd()*(pause-12);fall.length=1.05+.7*rnd()
    const a=rnd()*Math.PI*2,h=.42+.4*rnd(),r=Math.sqrt(1-h*h),turn=rnd()<.5?-1:1
    fall.from.set(Math.sin(a)*r,h,Math.cos(a)*r)
    fall.course.set(Math.cos(a)*turn,-.34-.4*rnd(),-Math.sin(a)*turn).normalize()
    fall.reach=.34+.22*rnd()
  }
  const mild=calm()
  fall.age=(t-night*pause-fall.start)/(mild?3*fall.length:fall.length)
  fall.way=mild?.42*fall.reach:fall.reach;fall.power=mild?.6:1
  return fall.age<0||fall.age>1?null:fall
}
function fallingStar(root){
  const uniforms={head:{value:new T.Vector3()},tail:{value:new T.Vector3()},power:{value:0}}
  const streak=mesh(root,new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,depthTest:true,side:T.DoubleSide,blending:T.AdditiveBlending,
    vertexShader:`uniform vec3 head,tail;varying vec2 at;void main(){
      at=uv;
      vec3 ray=normalize(mix(tail,head,uv.x));
      vec3 side=normalize(cross(head-tail,ray));
      gl_Position=projectionMatrix*modelViewMatrix*vec4((ray+side*(uv.y-.5)*.016)*314.,1.);
      gl_Position.z=gl_Position.w;
    }`,
    fragmentShader:`uniform float power;varying vec2 at;void main(){
      float side=abs(at.y-.5)*2.,along=at.x*at.x*at.x;
      float line=(1.-smoothstep(.02,.1+.24*at.x,side))+.32*exp(-7.*side*side);
      float glow=line*along*(1.-smoothstep(.975,1.,at.x));
      gl_FragColor=vec4(mix(vec3(.6,.5,1.25),vec3(2.4,2.15,1.8),along),glow*power);
      #include <colorspace_fragment>
    }`
  }))
  streak.renderOrder=-19;streak.frustumCulled=false;streak.visible=false
  streak.name='Falling star'
  return t=>{
    const now=shootingStar(t)
    streak.visible=!!now
    if(!now)return
    const {age,from,course,way,power}=now,gone=1-(1-age)*(1-age)
    uniforms.head.value.copy(from).addScaledVector(course,way*gone).normalize()
    uniforms.tail.value.copy(from).addScaledVector(course,way*Math.max(0,gone-.42*Math.min(1,age*3))).normalize()
    uniforms.power.value=Math.min(1,age*9)*(1-age*age)*power
  }
}
// The north is never quite dark. What the windows light in the last chapter
// is this same veil, many times brighter.
const whisper=.15
export function skyAndWater(scene){
  const map=new T.TextureLoader().load(skyURL)
  map.colorSpace=T.SRGBColorSpace;map.wrapS=T.RepeatWrapping
  const common={panorama:{value:map},weather:{value:weather()},clock:{value:0},west:{value:0},aurora:{value:0},secondMoon:{value:0}}
  scene.userData.firmament={map,dusk,common}
  const sky=mesh(scene,new T.SphereGeometry(342,52,30),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{...common,richness},
    vertexShader:`varying vec3 dir;void main(){
      dir=position;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      gl_Position.z=gl_Position.w;
    }`,
    fragmentShader:dusk+deepSky+`varying vec3 dir;
    void main(){vec3 ray=normalize(dir);gl_FragColor=vec4(deepSky(ray,heavens(ray)),1.);
      #include <colorspace_fragment>
    }`
  }))
  // Draw after opaque scenery to avoid evaluating the atmosphere behind walls.
  sky.renderOrder=16
  constellations(sky,common.clock,common.secondMoon)
  const water=waters(scene,common),fox=constellation(sky,common.clock),moon=constellation(sky,common.clock,true),fall=fallingStar(sky)
  return (t,camera,s)=>{
    sky.position.copy(camera.position)
    fox(s.journal?.earned.size??0)
    moon(s.voyage?.marks.size??0)
    fall(t)
    const story=s.voyage
    const ended=story?.stage===chapter.length,show=story?.panel?.kind==='finale'&&story.panel.index>=3
    common.aurora.value=story?Math.max(show?1:ended?.55:whisper,Math.min(1,Math.max(story.flare,story.firstLight)/4)):whisper
    common.secondMoon.value=ended?1:show?1-T.MathUtils.smoothstep(story.flare,6.4,9):0
    common.clock.value=t;common.west.value=T.MathUtils.smoothstep(-s.p.x,3,28)
    water(s.p,s.stride)
  }
}
