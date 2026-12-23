import {MathUtils,Vector3,Vector4} from 'three'
import {spring} from './springs.js'

// One wind for everything that grows or hangs. Fronts some fifteen metres
// apart travel over the island, so a gust can be watched crossing the lawn
// before it reaches the trees. Leaves, grass and petals all ask the same
// question, "how hard does it blow here", on the graphics card or below.
const heading=[.83,.558]
const {smoothstep:fade}=MathUtils

// The time, how hard it blows in all, and where Nyx stands.
export const gale={value:new Vector4(0,1,0,1e4)}
// Places something has just pushed the plants aside: x, height, z, how far.
export const treads={value:Array.from({length:8},()=>new Vector4(0,-50,0,0))}
// The last landing: x, height, z and its age. How hard is kept beside it.
export const thump={value:new Vector4(0,-50,0,9)},stirred={value:new Vector4(0,0,0,0)}
// Where the shy flowers think Nyx is. They take a moment to trust him.
export const glade={value:new Vector3(0,-50,0)}

export const gustSource=`
uniform vec4 gale;
float gustThen(vec2 p,float t){
  float along=dot(p,vec2(${heading})),across=dot(p,vec2(${-heading[1]},${heading[0]}));
  float front=sin(along*.41-t*1.42+1.25*sin(across*.17+t*.09)+.55*sin(across*.46-along*.12));
  float spell=.5+.5*sin(along*.057-t*.21+across*.039);
  front=.5+.5*front;
  return front*front*(.28+.72*spell);
}
float gustAt(vec2 p){return gustThen(p,gale.x);}
// A push along the ground, in metres at the tip of a slender stem.
vec2 breeze(vec2 p,float lag){
  float blow=gustAt(p-lag*vec2(${heading}));
  float sway=gale.x*1.9+p.x*.93+p.y*.71-lag*2.;
  vec2 calm=vec2(.034*sin(sway)+.02*sin(sway*2.3),.03*cos(sway*.83));
  float flutter=sin(gale.x*7.1+p.x*5.3+p.y*4.1-lag*5.);
  return gale.y*(calm+vec2(${heading})*(.29*blow+.034*blow*flutter)+vec2(${-heading[1]},${heading[0]})*.05*blow*flutter);
}
`
// What Nyx does to the plants around him. Stems lean out of his way, swing
// back when he has gone, and shiver in a ring where he lands.
export const stirSource=gustSource+`
uniform vec4 treads[8],thump,stirred;
vec3 stir(vec3 at,float height){
  vec3 push=vec3(0.);
  vec2 off=at.xz-gale.zw;
  float near=dot(off,off);
  if(near<90.){
    for(int i=0;i<8;i++){
      vec4 foot=treads[i];
      vec2 away=at.xz-foot.xz;
      float d=length(away),lift=abs(at.y-foot.y);
      if(d>.95||lift>1.3)continue;
      float k=foot.w*(1.-smoothstep(.12,.95,d))*(1.-smoothstep(.6,1.3,lift));
      push.xz+=away/max(d,.05)*k;
      push.y-=.55*abs(k);
    }
    vec2 ring=at.xz-thump.xz;
    float d=length(ring),front=d-thump.w*5.2;
    float shake=stirred.x*exp(-1.9*thump.w-1.6*front*front)*(1.-smoothstep(5.,7.5,d))*(1.-smoothstep(.6,1.6,abs(at.y-thump.y)));
    push.xz+=ring/max(d,.1)*shake*sin(front*5.+thump.w*17.);
    // The rush of a sprint combs whatever he passes.
    float rush=stirred.y*(1.-smoothstep(.4,2.7,sqrt(near)));
    push.xz+=rush*(stirred.zw*.34+.14*vec2(sin(gale.x*23.+at.x*9.),cos(gale.x*21.+at.z*9.)));
  }
  return push*height;
}
`
// An instanced plant is turned and scaled by its own matrix. A push in the
// world has to be taken back through it.
export const intoLeaf=`
vec3 intoLeaf(mat4 m,vec3 push){
  vec3 a=m[0].xyz,b=m[1].xyz,c=m[2].xyz;
  return vec3(dot(a,push)/max(dot(a,a),1e-6),dot(b,push)/max(dot(b,b),1e-6),dot(c,push)/max(dot(c,c),1e-6));
}
`
export function windy(shader){
  Object.assign(shader.uniforms,{gale,treads,thump,stirred})
}

// Whatever grows close to the lens melts away there, so that a camera that
// drifts into a flower bed looks through it. `from` and `to` are metres.
export function lensFade(shader,from,to){
  const marker='#include <clipping_planes_fragment>'
  shader.fragmentShader=shader.fragmentShader.replace(marker,marker+`
    float lens=length(vViewPosition);
    if(lens<${to.toFixed(2)}){
      float melt=smoothstep(${from.toFixed(2)},${to.toFixed(2)},lens);
      if(melt<=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))))discard;
    }
  `)
}

// The same gust on the processor, for lanterns, seeds and sounds.
export function gustAt(x,z,t){
  const along=x*heading[0]+z*heading[1],across=z*heading[0]-x*heading[1]
  const front=.5+.5*Math.sin(along*.41-t*1.42+1.25*Math.sin(across*.17+t*.09)+.55*Math.sin(across*.46-along*.12))
  return front*front*(.28+.72*(.5+.5*Math.sin(along*.057-t*.21+across*.039)))
}
export const windHeading=heading

// Leave a mark where Nyx treads and let it swing back. The eldest mark is
// used again, so the count stays fixed however far he runs.
export function footpath(){
  const marks=treads.value.slice(1).map(slot=>({slot,swing:spring(9.4,.2),held:0}))
  const last=new Vector3(1e4,0,0)
  let at=0,fall=0,airborne=false,before=0,body=0,first=true
  const calm=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches?.45:1
  return (t,camera,s)=>{
    const {p}=s,dt=Math.min(.1,Math.max(0,t-before));before=t
    const vx=s.vel?.x??0,vy=s.vel?.y??0,vz=s.vel?.z??0,speed=Math.hypot(vx,vz)
    const down=s.ground!==false
    gale.value.set(t,calm,p.x,p.z)
    // A cut to another place leaves no trail between the two.
    if(first||p.distanceToSquared(last)>36){
      for(const m of marks){m.swing(0,0,true);m.slot.w=0;m.held=0}
      last.copy(p);glade.value.copy(p);first=false
    }
    body=MathUtils.damp(body,down&&!s.ride?.55+.25*fade(speed,1,8):.18,9,dt)
    treads.value[0].set(p.x,p.y,p.z,body*.62)
    // Marks lie a stride apart along his way, however long a frame took.
    const stride=.38+.085*speed,gone=p.distanceTo(last)
    if(down&&!s.ride&&speed>.4)for(let d=stride;d<=gone;d+=stride){
      const m=marks[at]
      at=(at+1)%marks.length
      last.lerp(p,stride/(gone-d+stride))
      m.slot.set(last.x,last.y,last.z,0);m.swing(.5+.04*speed,0,true);m.held=.05-(gone-d)/speed
    }
    for(const m of marks){
      if((m.held-=dt)<=0)m.swing(0,dt)
      m.slot.w=m.swing.value*.62
    }
    if(!down){airborne=true;fall=Math.min(fall,vy)}
    else{
      if(airborne&&fall<-3){
        thump.value.set(p.x,p.y,p.z,0)
        stirred.value.x=calm*Math.min(.62,-fall*.045)
      }
      airborne=false;fall=0
    }
    thump.value.w=Math.min(9,thump.value.w+dt)
    const rush=down?s.sprint??0:0
    stirred.value.y=MathUtils.damp(stirred.value.y,rush,6,dt)*1
    if(speed>.5){stirred.value.z=vx/speed;stirred.value.w=vz/speed}
    glade.value.lerp(p,1-Math.exp(-1.15*dt))
  }
}
