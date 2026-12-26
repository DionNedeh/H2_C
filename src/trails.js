import * as T from 'three'
import {blended,recipes} from './fx.js'
import {rgb} from './art.js'
import {ranks} from './progress.js'

// Ribbons of light that something moving leaves behind it: Nyx's tail, his
// palms in a glide, his paws on a wake. Each is a ring of points written once
// as he passes them. The shader joins neighbours, ages them and lets the air
// carry them off, so only the newest point is ever sent again.
const width=16,rate=60
export const silk={satin:0,ember:1,tide:2,comet:3,frost:4,aurora:5,vapour:6,swirl:7}

const vertex=`
  attribute vec4 p0,a0,a1,a2,a3,b0,b1,b2,b3,p1;
  uniform float now;
  varying vec2 st;varying vec4 tint;varying vec3 edge,note;
  // Every point drifts by its own age, so both ends of a joint agree.
  vec3 waft(vec4 s){
    float g=now-s.w;
    return s.xyz+g*vec3(.16*sin(s.w*7.+g*3.),.13*sin(s.w*9.+g*2.3)+.05*g,.16*cos(s.w*8.+g*2.7));
  }
  void main(){
    float ua=(now-a0.w)/a1.y,ub=(now-b0.w)/a1.y,x=position.x;
    gl_Position=vec4(2.,2.,2.,1.);
    // Never join two ribbons, two separate strokes or the two ends of a ring.
    if(a1.w!=b1.w||b1.x<0.||b0.w<a0.w||ub>=1.||a1.y<=0.)return;
    vec3 a=waft(a0),b=waft(b0),c=a,d=b;
    if(a1.x>=0.&&p0.w<=a0.w&&a0.w-p0.w<.12)c=waft(p0);
    if(p1.w>=b0.w&&p1.w-b0.w<.12)d=waft(p1);
    vec3 p=mix(a,b,x),along=normalize(mix(b-c,d-a,x)+vec3(0.,1e-5,0.));
    float u=clamp(mix(ua,ub,x),0.,1.),style=mod(a1.w,8.),run=mix(a2.w,b2.w,x);
    vec3 side=normalize(cross(along,cameraPosition-p)+vec3(1e-5));
    // Aurora hangs like a curtain. Everything else turns to the eye, and
    // satin twists as it goes, so its width breathes along its length.
    if(style==5.)side=normalize(mix(side,vec3(0.,1.,0.),.78));
    float wide=mix(abs(a1.x),b1.x,x)*pow(1.-u,.55)*(.12+.88*smoothstep(0.,.1,now-mix(a0.w,b0.w,x)));
    if(style==0.||style==7.)wide*=.42+.58*abs(cos(run*1.7+now*1.4));
    if(style==5.)p.y+=wide*.5+.07*sin(run*2.4-now*2.);
    p+=side*position.y*wide;
    vec4 mv=viewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*mv;
    st=vec2(run,position.y);
    // A ribbon that streams past the lens must never veil the view.
    tint=vec4(mix(a2.rgb,b2.rgb,x),mix(a1.z,b1.z,x)*(1.-smoothstep(.25,1.,u))*smoothstep(.8,3.,-mv.z)*(.25+.75*smoothstep(0.,.07,now-mix(a0.w,b0.w,x))));
    edge=mix(a3.rgb,b3.rgb,x);note=vec3(style,u,now);
  }`
const fragment=`
  varying vec2 st;varying vec4 tint;varying vec3 edge,note;
  float thread(float y,float at,float w){float d=(y-at)/w;return exp(-d*d);}
  void main(){
    float style=floor(note.x+.5),y=st.y,h=abs(y),s=st.x,u=note.y,t=note.z,a,glow=1.;
    float rim=1.-h*h;
    vec3 c=mix(tint.rgb,edge,smoothstep(.1,.95,h));
    if(style==0.){
      // Three strands of lilac silk in a loose plait.
      float w=s*2.3-t*1.1;
      a=.8*thread(y,.56*sin(w),.12)+.62*thread(y,.56*sin(w+2.1),.1)+.5*thread(y,.56*sin(w+4.2),.09)+.12*rim;
      c=mix(tint.rgb,edge,.5+.5*sin(w*.5+y*2.));
    }else if(style==1.){
      // An ember line that breaks up as it cools.
      float burn=.5+.27*sin(s*9.3+3.*sin(s*2.7+y*3.))+.23*sin(s*17.-y*5.);
      float keep=smoothstep(u*1.15-.12,u*1.15+.16,burn);
      a=keep*(.95*thread(y,.12*sin(s*4.),.24)+.34*rim*rim);c=mix(c,tint.rgb*vec3(1.,.55,.3),u*.8);
    }else if(style==2.){
      // Water: two glassy edges with caustics wandering between them.
      float web=thread(y,.55*sin(s*3.6+t*2.2),.11)+thread(y,-.5*sin(s*4.7-t*1.8+1.),.1);
      a=.07*rim+.5*thread(h,.87,.07)*(.6+.4*sin(s*2.7-t*3.))+.5*web*rim;
    }else if(style==3.){
      // The tail of a comet, hottest along the middle.
      a=.92*thread(y,0.,.13)+.32*thread(y,0.,.5)*rim;c=mix(edge,tint.rgb,smoothstep(0.,.42,h+u*.6));
    }else if(style==4.){
      // Three frosted hairlines with glints held inside them.
      float ice=smoothstep(.82,1.,sin(s*21.+sin(s*5.)*4.));
      a=.62*thread(y,0.,.07)+.38*(thread(y,.55,.06)+thread(y,-.55,.06))+.12*rim+.34*ice*thread(h,.28,.3);
    }else if(style==5.){
      // Rays of a curtain, bright along the hem and lost towards the top.
      float up=y*.5+.5,ray=.55+.28*sin(s*8.+t*1.3)+.17*sin(s*19.-t*2.1);
      a=smoothstep(0.,.1,up)*pow(1.-up,1.35)*ray*1.05+.42*thread(up,.1,.055);
      // Teal and rose make grey halfway, so keep the seam short and vivid.
      c=mix(tint.rgb,edge,smoothstep(.22,.5,up+.1*sin(s*1.9+t)));
      c=max(vec3(0.),mix(vec3(dot(c,vec3(.3333))),c,1.55));
    }else if(style==6.){
      // Breath on cold air.
      a=.5*rim*rim*(.72+.28*sin(s*5.+y*2.));glow=.7;
    }else{
      a=.2*rim+.8*thread(y,.5*sin(s*3.+t*3.),.13)+.6*thread(h,.84,.09);
    }
    a*=tint.a;
    if(a<.003)discard;
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
    gl_FragColor=vec4(gl_FragColor.rgb*a,a*(1.-glow));
  }`

export function ribbonSet(parent,count=6,length=48){
  // Three points of each ring are written twice, so that every joint finds
  // its neighbours next to it in the buffer.
  const block=length+3,total=count*block
  const data=new Float32Array(total*width)
  const buffer=new T.InstancedInterleavedBuffer(data,width,1).setUsage(T.DynamicDrawUsage)
  const geometry=new T.InstancedBufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute([0,-1,0,0,0,0,0,1,0,1,-1,0,1,0,0,1,1,0],3))
  geometry.setIndex([0,3,4,0,4,1,1,4,5,1,5,2])
  const at=(name,point,part)=>geometry.setAttribute(name,new T.InterleavedBufferAttribute(buffer,4,point*width+part*4))
  at('p0',0,0);at('p1',3,0)
  for(let i=0;i<4;i++){at('a'+i,1,i);at('b'+i,2,i)}
  const now={value:0}
  const mesh=new T.Mesh(geometry,new T.ShaderMaterial({uniforms:{now},vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide,forceSinglePass:true,...blended}))
  mesh.name='Ribbons';mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=2
  parent.add(mesh)
  let lo=total,hi=0,clock=0,until=-1
  buffer.onUpload(()=>{lo=total;hi=0})
  const strands=Array.from({length:count},()=>({cursor:0,owed:0,on:false,x:0,y:0,z:0,vx:0,vy:0,vz:0,far:0}))
  function write(id,n,x,y,z,birth,fresh,look){
    const s=strands[id]
    for(let k=id*block+n;k<(id+1)*block;k+=length){
      let i=k*width
      data[i++]=x;data[i++]=y;data[i++]=z;data[i++]=birth
      data[i++]=fresh?-1:look.width;data[i++]=look.life;data[i++]=look.alpha;data[i++]=look.style+8*id
      data[i++]=look.from.r;data[i++]=look.from.g;data[i++]=look.from.b;data[i++]=s.far
      data[i++]=look.to.r;data[i++]=look.to.g;data[i++]=look.to.b;data[i++]=0
      if(k<lo)lo=k
      if(k>=hi)hi=k+1
    }
    until=Math.max(until,birth+look.life)
  }
  // Lead a ribbon on to this place. The look may change along its way.
  function draw(id,p,dt,look){
    const s=strands[id]
    // Everything beyond the last used ring still has a birth of -10000.
    // Keep the whole ring, including the three repeated points, until the
    // air clears. A strand at rest may still be fading behind a new one.
    geometry.instanceCount=Math.max(geometry.instanceCount,Math.min((id+1)*block,total-3))
    if(!s.on){
      s.on=true;s.owed=0;s.x=p.x;s.y=p.y;s.z=p.z;s.vx=s.vy=s.vz=0
      write(id,s.cursor,p.x,p.y,p.z,clock-dt,true,look)
      s.cursor=(s.cursor+1)%length
    }
    const dx=p.x-s.x,dy=p.y-s.y,dz=p.z-s.z,span=Math.hypot(dx,dy,dz),start=s.far,before=s.owed
    s.owed+=dt*rate
    const steps=s.owed
    while(s.owed>=1){
      s.owed--
      const f=Math.min(1,Math.max(0,1-s.owed/Math.max(1e-6,steps-before)))
      s.far=start+span*f
      // Leave each place at the speed it was reached, so a slow screen draws
      // the same round loop as a quick one.
      const bend=f*(1-f)**2*dt,on=f*f*(3-2*f)-f*f*(1-f)
      write(id,s.cursor,s.x+dx*on+s.vx*bend,s.y+dy*on+s.vy*bend,s.z+dz*on+s.vz*bend,clock-s.owed/rate,false,look)
      s.cursor=(s.cursor+1)%length
    }
    s.x=p.x;s.y=p.y;s.z=p.z;s.far=(start+span)%512
    if(dt>1e-6){s.vx=dx/dt;s.vy=dy/dt;s.vz=dz/dt}
    // The leading end is written every frame and kept only when it lifts off.
    write(id,s.cursor,p.x,p.y,p.z,clock,false,look)
  }
  function rest(id){
    const s=strands[id]
    if(!s.on)return
    s.on=false;s.cursor=(s.cursor+1)%length
  }
  function blank(){
    for(let k=0;k<total;k++)data[k*width+3]=-1e4
    geometry.instanceCount=0
    lo=0;hi=total;clock=0;until=-1
    for(const s of strands)s.on=false
  }
  blank()
  let quiet=true
  function step(dt){
    clock+=dt
    if(until>=clock){quiet=false;return}
    if(!quiet&&!strands.some(s=>s.on)){blank();quiet=true}
    if(quiet)clock=0
  }
  function show(){
    now.value=clock;mesh.visible=until>=clock&&until>0
    if(hi>lo&&mesh.visible){
      buffer.clearUpdateRanges();buffer.addUpdateRange(lo*width,(hi-lo)*width);buffer.needsUpdate=true
    }
  }
  return {mesh,data,count,draw,rest,step,show,clear(){blank();quiet=true;show()},total}
}

// The six trails a player can earn. Each has its own kind of light, its own
// way of moving and its own ribbon, in the colours the journal shows.
const looks=[
  // Lilac dusk: wisteria petals turning over in a warm haze.
  {style:silk.satin,width:.1,life:.62,alpha:.72,kinds:[[recipes.petal,.52],[recipes.mote,1]]},
  // Lantern gold: sparks that climb out of the footprints like a stirred fire.
  {style:silk.ember,width:.07,life:.55,alpha:.8,kinds:[[recipes.ember,.62],[recipes.comet,.76],[recipes.mote,1]]},
  // Tideglass: pearls of air and quick drops.
  {style:silk.tide,width:.1,life:.6,alpha:.66,kinds:[[recipes.bubble,.58],[recipes.drop,.8],[recipes.mote,1]]},
  // Rose comet: long streaks with a star at their head.
  {style:silk.comet,width:.115,life:.68,alpha:.8,kinds:[[recipes.comet,.54],[recipes.glint,.8],[recipes.mote,1]]},
  // Winter moon: snow and slivers of moon that hang where he passed.
  {style:silk.frost,width:.1,life:.7,alpha:.72,kinds:[[recipes.flake,.56],[recipes.sliver,.68],[recipes.mote,1]]},
  // Aurora: a curtain of every colour, scattered with cut light.
  {style:silk.aurora,width:.26,life:.74,alpha:.72,kinds:[[recipes.shard,.34],[recipes.glint,.62],[recipes.bubble,.74],[recipes.mote,1]]}
].map((o,i)=>({...o,colors:ranks[i].colors.map(c=>rgb(c)),from:rgb(0),to:rgb(0)}))

export const trailOf=s=>looks[s.journal?.trail??0]??looks[0]
// One spark of a trail. The kind and the colour are drawn for each of them, so
// a palette of four mingles and never blinks from one to the next.
export function shed(pool,look,x,y,z,vx,vy,vz){
  const roll=pool.rand(),{colors,kinds}=look,{brush}=pool
  let k=0
  while(kinds[k][1]<roll&&k<kinds.length-1)k++
  const i=Math.floor(pool.rand()*colors.length)
  brush.from.copy(colors[i]);brush.to.copy(colors[(i+1)%colors.length])
  pool.put(kinds[k][0],x,y,z,vx,vy,vz)
}
// The colours of the ribbon itself drift slowly through the palette.
export function dye(look,t,alpha=1,scale=1,out=ribbon){
  // Two colours keep to the middle and the hem. Halfway they would be grey.
  const {colors}=look,n=colors.length,turn=n>2?t*.42:0
  // A palette of four rests on each pair and passes quickly to the next.
  const i=Math.floor(turn)%n,k=Math.min(1,Math.max(0,(turn-Math.floor(turn)-.35)/.3)),on=k*k*(3-2*k)
  out.from.copy(colors[i]).lerp(colors[(i+1)%n],on)
  out.to.copy(colors[(i+1)%n]).lerp(colors[(i+2)%n],on)
  out.style=look.style;out.width=look.width*scale;out.life=look.life;out.alpha=look.alpha*alpha
  return out
}
const ribbon={style:0,width:.1,life:.6,alpha:.6,from:rgb(0),to:rgb(0)}
