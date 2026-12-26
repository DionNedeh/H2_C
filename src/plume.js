import * as T from 'three'
import {pointScale} from './rendering.js'

// Steam from the express, smoke from houses on legs, sparks from a brake
// and the water a brass foot throws up. A puff is written once, when it is
// born, and the shader carries it from there. So it stays where the engine
// left it instead of being towed along behind.
export const puff={steam:0,spark:1,splash:2,smoke:3}
const life=[2.5,.62,.8,4.2]

export function plume(parent,count=220){
  const birth=new Float32Array(count*4).fill(-99),going=new Float32Array(count*4)
  const g=new T.BufferGeometry(),time={value:0}
  const born=new T.BufferAttribute(birth,4),heading=new T.BufferAttribute(going,4)
  born.setUsage(T.DynamicDrawUsage);heading.setUsage(T.DynamicDrawUsage)
  // Every point is placed by the shader. The plain positions only count them.
  g.setAttribute('position',new T.BufferAttribute(new Float32Array(count*3),3))
  g.setAttribute('birth',born);g.setAttribute('going',heading)
  const points=new T.Points(g,new T.ShaderMaterial({
    transparent:true,depthWrite:false,premultipliedAlpha:true,
    blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
    uniforms:{time,pointScale},
    vertexShader:`attribute vec4 birth,going;uniform float time,pointScale;varying vec4 tone;varying vec2 look;
      void main(){
        float kind=going.w,age=time-birth.w;
        float span=kind<.5?${life[0].toFixed(2)}:kind<1.5?${life[1].toFixed(2)}:kind<2.5?${life[2].toFixed(2)}:${life[3].toFixed(2)};
        float u=age/span,seed=fract(birth.w*7.31+birth.x*3.17+birth.z*1.73);
        if(age<0.||u>=1.){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;return;}
        bool cloud=kind<.5||kind>2.5;
        vec3 p=birth.xyz;
        if(cloud){
          // The jet spends itself against the air, then drifts and climbs.
          p+=going.xyz*(1.-exp(-2.3*age))/2.3;
          p+=vec3(.2*age*age,(kind<.5?.34:.52)*age,.09*age*age);
          p+=.16*age*vec3(sin(age*2.1+seed*31.),0.,cos(age*1.8+seed*17.));
        }else p+=going.xyz*age-vec3(0.,(kind<1.5?3.4:4.9)*age*age,0.);
        vec4 view=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*view;
        float size=cloud?(kind<.5?.3+1.5*sqrt(u):.24+1.05*sqrt(u)):kind<1.5?.045*(1.-.6*u):.085*(1.-.4*u);
        gl_PointSize=clamp(pointScale*size*980./max(.4,-view.z),1.,210.);
        // Clear the lens for whoever rides behind the funnel.
        float lens=cloud?smoothstep(1.6,5.,-view.z):1.;
        look=vec2(cloud?1.:0.,seed*6.283+age*.8);
        vec3 lit=mix(vec3(1.,.66,.42),vec3(.5,.42,.66),smoothstep(0.,kind<.5?.42:.2,u));
        tone=cloud?vec4(lit,(kind<.5?.5:.32)*smoothstep(0.,.05,u)*pow(1.-u,1.5)*lens):
          kind<1.5?vec4(vec3(1.7,.74,.22),0.)*(1.-u*u):vec4(vec3(.62,.78,.95)*.7,.3)*(1.-u*u);
      }`,
    fragmentShader:`varying vec4 tone;varying vec2 look;
      void main(){
        vec2 q=gl_PointCoord-.5;
        float d=length(q);
        if(d>.5)discard;
        vec2 r=mat2(cos(look.y),-sin(look.y),sin(look.y),cos(look.y))*q;
        float wisp=.66+.34*sin(r.x*9.+2.*sin(r.y*7.+look.y))*sin(r.y*8.+look.y);
        float cloud=pow(1.-smoothstep(0.,.5,d),1.3)*wisp;
        // Encode the colour first and weigh it afterwards, or thin steam turns
        // into a solid white column in Light.
        vec2 weight=look.x>.5?vec2(tone.a*cloud):vec2(1.,tone.a)*(1.-smoothstep(.2,.5,d));
        gl_FragColor=vec4(tone.rgb,1.);
        #include <colorspace_fragment>
        gl_FragColor=vec4(gl_FragColor.rgb*weight.x,weight.y);
      }`
  }))
  points.name='Vesper · steam, sparks and splashes'
  points.frustumCulled=false
  points.renderOrder=20
  parent.add(points)
  let next=0,first=count,end=0
  // Writes run consecutively around the ring, even between pictures.
  // Keep one span on each side of the wrap until Three has uploaded it.
  for(const attr of [born,heading])attr.onUpload(()=>attr.clearUpdateRanges())
  function touch(attr,at){
    const ranges=attr.updateRanges,last=ranges[ranges.length-1]
    if(!last){attr.addUpdateRange(at,4);attr.needsUpdate=true}
    else if(at===last.start+last.count)last.count+=4
    else if(!at&&last.start)attr.addUpdateRange(0,4)
  }
  function tick(t){
    if(t<time.value){first=0;end=count}
    time.value=t
    // Keep the original blend order, including both ends of a live wrap.
    // Only trim expired ends, well past the shader's float-time cutoff.
    const now=Math.fround(t)
    while(first<end&&now-birth[4*first+3]>life[going[4*first+3]]+.1)first++
    while(end>first&&now-birth[4*end-1]>life[going[4*end-1]]+.1)end--
    if(first>=end){first=count;end=0;g.setDrawRange(0,0)}
    else g.setDrawRange(first,end-first)
  }
  // One seed for all of them. Nothing in the layout of the world draws on it.
  let k=61
  const dice=()=>(k=(k*16807)%2147483647)/2147483647-.5
  function emit(kind,p,x,y,z,spread=0){
    const at=next*4
    birth[at]=p.x+dice()*spread*.2;birth[at+1]=p.y;birth[at+2]=p.z+dice()*spread*.2;birth[at+3]=time.value
    going[at]=x+dice()*spread;going[at+1]=y+dice()*spread*.6;going[at+2]=z+dice()*spread;going[at+3]=kind
    touch(born,at);touch(heading,at)
    first=Math.min(first,next);end=Math.max(end,next+1)
    g.setDrawRange(first,end-first)
    next=(next+1)%count
  }
  return {points,emit,tick}
}
// Give a steady stream at any frame rate: how many are due after dt.
export function valve(){
  let owed=0
  return (rate,dt)=>{owed=Math.min(6,owed+rate*dt);const n=Math.floor(owed);owed-=n;return n}
}
