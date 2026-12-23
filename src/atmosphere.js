import * as T from 'three'
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js'
import {sunDepth,solidShadow} from './lamplight.js'
import {weather} from './noise.js'
import {within} from './sound-light.js'

// One on High, nought on Light. Shaders of the open sky read it to leave out
// their finest layers where a small chip has to paint the whole canvas.
export const richness={value:1}

// The air between Nyx and everything else. Every material that Three fogs
// reads these numbers, so a street, a tower and a far quay thin out by one
// rule. They are kept in one flat array, which Three hands on by reference
// when it copies the uniforms of its own materials.
//   0  haze near the horizon, and how dense it is
//   1  haze overhead, and how fast it thins with height
//   2  the glow toward the low sun, and the density of the ground mist
//   3  the bearing of that glow, and the height the mist lies at
//   4  metres of clear air round the lens, the most haze can cover,
//      how fast the mist thins with height
export const air=new Float32Array(20)
const horizon=new T.Color(),zenith=new T.Color(),glow=new T.Color()
const hue=(...rgb)=>new T.Color().setRGB(...rgb)
const evening={horizon:hue(.142,.088,.285),zenith:hue(.036,.045,.19),glow:hue(.52,.2,.13)}
const copperAir={horizon:hue(.198,.092,.205),zenith:hue(.05,.044,.185),glow:hue(.6,.24,.1)}
const reefAir={horizon:hue(.075,.13,.292),zenith:hue(.026,.062,.205),glow:hue(.34,.22,.24)}
const blend=(out,key,copper,reef)=>out.copy(evening[key]).lerp(copperAir[key],copper).lerp(reefAir[key],reef)
export function breathe({copper=0,reef=0,west=0,inside=false}={}){
  blend(horizon,'horizon',copper,reef).toArray(air,0)
  blend(zenith,'zenith',copper,reef).toArray(air,4)
  blend(glow,'glow',copper,reef).toArray(air,8)
  // On the western shore the whole low sky is lit, so its haze is too.
  air[0]+=.085*west;air[1]+=.03*west
  air[3]=inside?.0006:.0074
  air[7]=.043
  air[11]=inside?0:.0085
  // The dawn at the foot of the ringed planet, a little above the sea.
  air[12]=-.962;air[13]=.09;air[14]=-.258
  air[15]=3.15*Math.max(copper,reef)
  air[16]=13;air[17]=.86;air[18]=.52
  return air
}
breathe()

// The amount of haze along a sightline has an exact answer where the density
// halves with height: no steps, no texture, the same in both presets.
export const airAlong=`
vec4 airAlong(vec3 ray){
  float reach=length(ray);
  vec3 way=ray/max(reach,.001);
  float eye=max(0.,cameraPosition.y-air[3].w);
  float a=ray.y*air[1].w,b=max(ray.y,-eye-6.)*air[4].z;
  float thin=exp(-eye*air[1].w)*(abs(a)<.01?1.:(1.-exp(-a))/a);
  float mist=exp(-eye*air[4].z)*(abs(b)<.01?1.:(1.-exp(-b))/b);
  // Whatever stands beside Nyx keeps its full colour.
  float far=reach*reach/(reach+air[4].x);
  float depth=far*(air[0].w*min(thin,1.3)+air[2].w*min(mist,1.));
  float sunward=max(0.,dot(way,air[3].xyz));
  vec3 hue=mix(air[0].rgb,air[1].rgb,smoothstep(.0,.46,way.y));
  hue+=air[2].rgb*(.2*sunward+.8*sunward*sunward*sunward*sunward)*(1.-smoothstep(.05,.6,way.y));
  return vec4(hue,air[4].y*(1.-exp(-depth)));
}`
Object.assign(T.ShaderChunk,{
  fog_pars_vertex:within(`
#ifdef USE_FOG
  varying vec3 vFogRay;
#endif`),
  // The rotation of the view, undone, leaves the ray in world space.
  fog_vertex:`
#ifdef USE_FOG
  vFogRay=(vec4(mvPosition.xyz,0.)*viewMatrix).xyz;
#endif`,
  fog_pars_fragment:`
#ifdef USE_FOG
  uniform vec4 air[5];
  ${within('varying vec3 vFogRay;')}
  ${airAlong}
#endif`,
  // Light has already been turned into screen colours at this point.
  fog_fragment:`
#ifdef USE_FOG
  vec4 haze=airAlong(vFogRay);
  gl_FragColor.rgb=mix(gl_FragColor.rgb,linearToOutputTexel(vec4(haze.rgb,1.)).rgb,haze.a);
#endif`
})
for(const {uniforms} of Object.values(T.ShaderLib))if(uniforms.fogColor)uniforms.air={value:air}

// Light on its way through the air, on High only: the low sun between the
// crowns and the gables, the glow round the nearest lanterns, and mist in
// the hollows. It is worked out once at half the resolution of the scene
// from the depth and the shadow map that exist anyway. Sixteen neighbouring
// pixels start at different depths, and the four soft reads in the grade
// cover exactly those sixteen.
export const steps=9,shaftReach=32
export function createAirlight(){
  const target=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false})
  const lamps=Array.from({length:6},()=>new T.Vector4()),glows=Array.from({length:6},()=>new T.Vector3())
  const unproject=new T.Matrix4(),shadowView=new T.Matrix4()
  const uniforms={
    depth:{value:null},sunDepth,shadowView:{value:shadowView},unproject:{value:unproject},eye:{value:new T.Vector3()},
    sunward:{value:new T.Vector3()},sunlight:{value:new T.Vector3()},mistlight:{value:new T.Vector3()},
    level:{value:0},clock:{value:0},eddies:{value:weather()},lamps:{value:lamps},glows:{value:glows}
  }
  const material=new T.ShaderMaterial({
    depthTest:false,depthWrite:false,uniforms,
    vertexShader:'varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`
    precision highp sampler2DShadow;
    varying vec2 coord;
    uniform sampler2D depth,eddies;
    uniform sampler2DShadow sunDepth;
    uniform mat4 shadowView,unproject;
    uniform vec3 eye,sunward,sunlight,mistlight;
    uniform float level,clock;
    uniform vec4 lamps[6];
    uniform vec3 glows[6];
    void main(){
      vec4 at=unproject*vec4(coord*2.-1.,textureLod(depth,coord,0.).r*2.-1.,1.);
      vec3 ray=at.xyz/at.w-eye;
      float reach=length(ray);
      ray/=reach;
      vec3 light=vec3(0.);
      // Two axes across the light. Whatever is drawn on them runs along it.
      vec3 across=normalize(vec3(sunward.z,0.,-sunward.x)),up=cross(sunward,across);
      // The glow round a lamp, summed along the whole sightline.
      for(int i=0;i<6;i++){
        if(lamps[i].w<=0.)continue;
        vec3 to=lamps[i].xyz-eye;
        float along=dot(to,ray),miss=sqrt(max(0.,dot(to,to)-along*along)+.09);
        if(along<=0.||miss>=5.)continue;
        float seen=(atan((reach-along)/miss)+atan(along/miss))/miss;
        // A lamp just outside the picture must not veil all of it.
        light+=glows[i]*seen*(1.-smoothstep(1.4,5.,miss))*smoothstep(0.,8.,along);
      }
      float end=min(reach,${shaftReach.toFixed(1)}),pace=end/${steps.toFixed(1)};
      ivec2 cell=ivec2(gl_FragCoord.xy)&3;
      // An ordered 4 by 4 pattern: every start depth once in each square,
      // with close ones side by side, which the grade blurs less evenly.
      int turn=cell.x^cell.y;
      float start=(float(((turn&2)<<2)|((cell.y&2)<<1)|((turn&1)<<1)|(cell.y&1))+.5)/16.;
      float sun=0.,mist=0.,full=0.;
      if(sunlight.g>0.||mistlight.b>0.)for(int i=0;i<${steps};i++){
        float gone=pace*(float(i)+start);
        // The first few metres stay clear, like the haze of the scene, so
        // nothing comes between the lens and Nyx.
        if(gone<=2.)continue;
        float open=smoothstep(2.,11.,gone);
        vec3 p=eye+ray*gone;
        float height=max(0.,p.y-level);
        vec3 eddy=textureLod(eddies,p.xz*.021+vec2(.0061,.0037)*clock+p.y*.031,1.).rgb;
        float thick=smoothstep(.34,.68,.62*eddy.r+.2*eddy.g+.18*eddy.b);
        mist+=open*thick*exp(-1.15*height);
        vec4 q=shadowView*vec4(p,1.);
        vec2 rim=smoothstep(${solidShadow},1.,abs(q.xy*2.-1.));
        float held=1.-max(rim.x,rim.y);
        if(held<=0.)continue;
        held*=(.55+.9*thick)*open*exp(-.075*height);
        full+=held;
        float lit=textureLod(sunDepth,vec3(q.xy,min(q.z,.9999)),0.);
        if(lit<=0.)continue;
        // Unseen clouds in the west break the light into broad, slow beams.
        vec2 lane=vec2(dot(p,across),dot(p,up));
        held*=.06+1.7*smoothstep(.4,.68,.6*textureLod(eddies,lane*.043+.0009*clock,1.).r+.4*textureLod(eddies,lane*.13-.0013*clock,1.).g);
        sun+=held*lit;
      }
      // Air scatters most of the light straight on, so the shafts stand out
      // toward the sun and all but vanish with it behind the lens.
      float bend=dot(ray,sunward);
      float phase=.95/pow(1.25-.8*bend,1.5);
      // Open air would only veil the view. Most of its glow is held back,
      // so the light shows where a crown or a gable cuts it into beams.
      float share=sun/max(full,.001);
      sun*=mix(1.7,.28,smoothstep(.2,1.1,share));
      // The sky has its own light in it already.
      sun*=1.-.9*smoothstep(120.,240.,reach);
      light+=(sunlight*phase*sun+mistlight*mist*(.75+.35*phase))*pace;
      gl_FragColor=vec4(light,1.);
    }`
  })
  const quad=new FullScreenQuad(material)
  function setSize(w,h){target.setSize(Math.max(1,w>>1),Math.max(1,h>>1))}
  function render(renderer,camera,scene,sun,{lights,level,clock,shafts,mist,haze}){
    const {matrix}=sun.shadow
    uniforms.depth.value=scene.depthTexture
    unproject.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse)
    shadowView.copy(matrix)
    uniforms.eye.value.setFromMatrixPosition(camera.matrixWorld)
    uniforms.sunward.value.subVectors(sun.position,sun.target.position).normalize()
    uniforms.sunlight.value.set(sun.color.r,sun.color.g,sun.color.b).multiplyScalar(sun.intensity*shafts)
    uniforms.mistlight.value.set(air[0],air[1],air[2]).multiplyScalar(mist)
    uniforms.level.value=level;uniforms.clock.value=clock
    lights.forEach((light,i)=>{
      const {position:p,color:c,intensity}=light
      lamps[i].set(p.x,p.y,p.z,intensity)
      glows[i].set(c.r,c.g,c.b).multiplyScalar(intensity*haze)
    })
    renderer.setRenderTarget(target)
    quad.render(renderer)
  }
  return {render,setSize,texture:target.texture,target,dispose(){target.dispose();material.dispose();quad.dispose()}}
}

// Low banks of mist that drift over the lake, the pond and the lawns. Each is
// an upright card that turns with the view and thins toward every edge, so
// it never meets the ground or a wall in a line. It fades out before the
// lens can pass through it.
export function mistBanks(scene,spots,clock){
  const pos=[],size=[],uv=[],ind=[]
  spots.forEach(([x,y,z,w,h,drift=1,strength=1],i)=>{
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
      pos.push(x,y,z);size.push(w,h,drift,strength);uv.push(u,v)
    }
    ind.push(4*i,4*i+1,4*i+2,4*i,4*i+2,4*i+3)
  })
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('bank',new T.Float32BufferAttribute(size,4))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(ind)
  g.boundingSphere=new T.Sphere(new T.Vector3(),1e4)
  const m=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,
    uniforms:{clock,eddies:{value:weather()},air:{value:air}},
    vertexShader:`
      attribute vec4 bank;
      uniform float clock;
      varying vec2 at,cloth;
      varying float strength;
      varying vec3 sight;
      void main(){
        // Banks slide to and fro at their own pace.
        vec3 place=position;
        float t=clock*.021*bank.z+position.x*.37+position.z*.21;
        place.xz+=vec2(sin(t),cos(t*.83))*bank.x*.17;
        vec3 away=place-cameraPosition;
        vec2 side=normalize(vec2(-away.z,away.x)+1e-4);
        place.xz+=side*(uv.x-.5)*bank.x;
        place.y+=uv.y*bank.y;
        at=uv;
        cloth=vec2(uv.x*bank.x*.045+position.x*.13+clock*.004*bank.z,uv.y*bank.y*.09+position.z*.11-clock*.0016);
        float d=length(away.xz);
        strength=bank.w*smoothstep(bank.x*.32,bank.x*.32+7.,d)*(1.-smoothstep(62.,96.,d));
        sight=place-cameraPosition;
        gl_Position=projectionMatrix*viewMatrix*vec4(place,1.);
        // Nothing to see from here: spare the whole card.
        if(strength<=0.)gl_Position=vec4(2.,2.,2.,1.);
      }`,
    fragmentShader:`
      uniform sampler2D eddies;
      uniform vec4 air[5];
      varying vec2 at,cloth;
      varying float strength;
      varying vec3 sight;
      void main(){
        vec3 slow=texture2D(eddies,cloth*.6).rgb;
        float wisp=texture2D(eddies,cloth*vec2(1.7,2.6)+.12*slow.gb).r;
        float body=sin(3.14159*at.x);
        // Two eddies shape the top. Where they cross, the step would run
        // backwards and fill the card up to its upper edge.
        float brow=.18+.5*slow.r;
        float crest=smoothstep(0.,.2,at.y)*(1.-smoothstep(brow,max(brow+.1,.42+.58*slow.g),at.y));
        float cover=body*body*crest*smoothstep(.2,.72,.55*wisp+.45*slow.r);
        float sunward=max(0.,dot(normalize(sight),air[3].xyz));
        vec3 tint=air[0].rgb*1.25+air[2].rgb*(.1+.9*sunward*sunward*sunward)+.035;
        gl_FragColor=vec4(tint,.34*strength*cover);
        #include <colorspace_fragment>
      }`
  })
  const banks=new T.Mesh(g,m)
  banks.name='Mist banks'
  // After the clouds and the sea mist, under the glow of the lanterns.
  banks.renderOrder=1
  scene.add(banks)
  return banks
}

// Where the low sun finds a gap in a crown or between two roofs, it leans a
// long pale beam on the ground. Both presets draw these; the pass above adds
// the shade of whatever really stands in the way on High. A spot is the foot
// of a beam: x, y, z, its length, its width and its strength.
export function sunBeams(scene,spots,clock){
  const pos=[],lean=[],uv=[],ind=[]
  spots.forEach(([x,y,z,length,width,strength=1],i)=>{
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
      pos.push(x,y,z);lean.push(length,width,strength,i*.371%1);uv.push(u,v)
    }
    ind.push(4*i,4*i+1,4*i+2,4*i,4*i+2,4*i+3)
  })
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('lean',new T.Float32BufferAttribute(lean,4))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(ind)
  g.boundingSphere=new T.Sphere(new T.Vector3(),1e4)
  const m=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    uniforms:{clock,eddies:{value:weather()},air:{value:air},richness},
    vertexShader:`
      attribute vec4 lean;
      varying vec2 at;
      varying float power,own;
      void main(){
        // The sun of the shadow map sinks as the view nears the western shore.
        vec3 sunward=normalize(mix(vec3(-14.,18.,-18.),vec3(-27.,9.,-6.),smoothstep(5.,29.,-cameraPosition.x)));
        vec3 place=position+sunward*uv.y*lean.x,sight=place-cameraPosition;
        vec3 side=cross(sunward,sight);
        float d=length(sight),turned=length(side)/max(d,.001);
        place+=side/max(length(side),.001)*(uv.x-.5)*lean.y*(1.25-.45*uv.y);
        at=uv;own=lean.w;
        // Like the shafts, they show best against the light.
        power=lean.z*smoothstep(.12,.4,turned)*smoothstep(2.5,8.,d)*(1.-smoothstep(40.,64.,d))
          *(.3+.7*smoothstep(-.3,.85,dot(sight,sunward)/max(d,.001)));
        gl_Position=projectionMatrix*viewMatrix*vec4(place,1.);
        if(power<=0.)gl_Position=vec4(2.,2.,2.,1.);
      }`,
    fragmentShader:`
      uniform sampler2D eddies;
      uniform vec4 air[5];
      uniform float clock,richness;
      varying vec2 at;
      varying float power,own;
      void main(){
        // Leaves stir far above and let through now this strand, now that.
        float strand=texture2D(eddies,vec2(at.x*.19+own,own*.7+at.y*.017+clock*.0031)).r;
        float dust=texture2D(eddies,vec2(at.x*.6+own,at.y*.9-clock*.009)).g;
        float edge=sin(3.14159*at.x);
        float ends=smoothstep(0.,.3,at.y)*(1.-smoothstep(.45,1.,at.y));
        float glow=edge*edge*ends*smoothstep(.3,.72,strand)*(.65+.7*dust);
        // Light adds the beam to finished screen colours, where a little
        // linear light goes a long way.
        gl_FragColor=vec4((air[2].rgb+vec3(.12,.1,.12))*(mix(.14,.88,richness)*power*glow),1.);
        #include <colorspace_fragment>
      }`
  })
  const beams=new T.Mesh(g,m)
  beams.name='Sunbeams'
  beams.renderOrder=17
  scene.add(beams)
  return beams
}
