import * as T from 'three'
import {pointScale} from './rendering.js'
import {random,rgb,texture} from './art.js'
import {tau} from './motion.js'
import {calm} from './comfort.js'

// Everything that flies off Nyx, the koi and her rewards is one of these. A
// spark is written to the card once, when it is born. The shader works out
// where it has got to from its age alone, so its path is the same at every
// refresh rate and the processor does nothing for it until it goes out.

// How the shader lays a sprite out in the world.
const facing=0,streak=1,ground=2,tumble=3,line=4,flier=5
// Painted sprites in the order of the atlas, then the shapes that would blur
// if they were drawn larger than a picture, which the shader works out.
const names=['puff','cloud','star','petal','bird','paw','snow','bubble','drop','moon','leaf','gem','flame','blossom','letter','cog',
  'glow','ring','ray','ripple','thread','shaft','compass']
const tile=Object.fromEntries(names.map((name,i)=>[name,i]))

// Drawn in white on nothing, one unit from the middle to the edge, y up. The
// red channel carries the shading and alpha the outline.
const grey=(l,a=1)=>`rgba(${l*255|0},${l*255|0},${l*255|0},${a})`
function soft(c,x,y,r,a,l=1){
  const g=c.createRadialGradient(x,y,0,x,y,r)
  for(const [k,f] of [[0,1],[.3,.74],[.6,.29],[.82,.07],[1,0]])g.addColorStop(k,grey(l,a*f))
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
}
function shape(c,points,fill){
  c.beginPath()
  points.forEach((p,i)=>i?p.length===2?c.lineTo(...p):p.length===4?c.quadraticCurveTo(...p):c.bezierCurveTo(...p):c.moveTo(...p))
  c.closePath();c.fillStyle=fill;c.fill()
}
function shaded(c,x0,y0,x1,y1,...stops){
  const g=c.createLinearGradient(x0,y0,x1,y1)
  stops.forEach((l,i)=>g.addColorStop(i/(stops.length-1),grey(l)))
  return g
}
const painters={
  puff(c,rand){
    for(let i=0;i<26;i++){
      const a=rand()*tau,r=.44*Math.sqrt(rand())
      soft(c,r*Math.cos(a),r*Math.sin(a),.24+.28*rand(),.23,.74+.26*(.5+Math.sin(a)*r))
    }
  },
  cloud(c,rand){
    for(let i=0;i<34;i++){
      const a=rand()*tau,r=.56*rand()**.6
      soft(c,r*Math.cos(a)*1.12,r*Math.sin(a)*.72,.15+.2*rand(),.31,.68+.32*(.5+Math.sin(a)*r))
    }
  },
  star(c){
    soft(c,0,0,.62,.34)
    for(const [n,r,w] of [[4,1.04,.062],[4,.46,.05]])for(let i=0;i<n;i++){
      c.save();c.rotate(i*tau/n+(r<1?tau/8:0))
      const g=c.createLinearGradient(0,0,r,0)
      for(const [k,a] of [[0,1],[.25,.62],[1,0]])g.addColorStop(k,grey(1,a))
      shape(c,[[0,-w],[r*.2,-w*.35,r,0],[r*.2,w*.35,0,w]],g);c.restore()
    }
    soft(c,0,0,.2,1)
  },
  petal(c){
    shape(c,[[0,-.96],[.5,-.58,.72,.24,.3,.86],[.14,.96,0,.7],[-.14,.96,-.3,.86],[-.72,.24,-.5,-.58,0,-.96]],shaded(c,0,-1,0,1,.42,.72,.95,1))
    c.lineWidth=.022;c.strokeStyle=grey(.55,.4)
    for(const x of [-.32,-.15,0,.15,.32]){c.beginPath();c.moveTo(0,-.84);c.quadraticCurveTo(x*1.5,-.1,x,.6);c.stroke()}
  },
  // A swallow folded from one sheet, seen from above: crescent wings, a small
  // body and two long streamers. One side of the crease lies in shade, and the
  // shader beats the wings about it.
  bird(c){
    for(const s of [-1,1]){
      const l=s<0?1:.84
      shape(c,[[0,-.12],[s*.1,-.5,s*.3,-.98],[s*.08,-.66,0,-.42]],grey(l*.86))
      shape(c,[[0,.5],[s*.3,.66,s*.56,.44],[s*.86,.2,s*.99,-.42],[s*.7,-.02,s*.4,.02],[s*.2,.04,0,-.16]],grey(l*.9))
      // The leading panel is turned up and catches the light.
      shape(c,[[0,.5],[s*.3,.66,s*.56,.44],[s*.86,.2,s*.99,-.42],[s*.72,.12,s*.46,.24],[s*.24,.3,0,.2]],grey(l))
      c.lineWidth=.014;c.strokeStyle=grey(.42,.42)
      c.beginPath();c.moveTo(s*.05,.2);c.lineTo(s*.52,.05);c.moveTo(s*.05,.24);c.lineTo(s*.74,.02);c.stroke()
    }
    shape(c,[[0,.94],[.05,.8,.115,.66],[.13,.2,0,-.36],[-.13,.2,-.115,.66],[-.05,.8,0,.94]],shaded(c,-.12,0,.12,0,1,1,.66,.76))
  },
  paw(c){
    for(const s of [-1,1]){
      soft(c,s*.5,.2,.27,1);soft(c,s*.21,.61,.28,1)
    }
    soft(c,0,-.3,.56,1);soft(c,.17,-.46,.34,.8);soft(c,-.17,-.46,.34,.8)
  },
  snow(c){
    c.lineCap='round';c.strokeStyle=grey(1,.95)
    soft(c,0,0,.8,.16)
    for(let i=0;i<6;i++){
      c.save();c.rotate(i*tau/6)
      c.lineWidth=.075;c.beginPath();c.moveTo(0,0);c.lineTo(0,.9);c.stroke()
      c.lineWidth=.055
      for(const [y,w] of [[.36,.2],[.62,.17]])for(const s of [-1,1]){c.beginPath();c.moveTo(0,y);c.lineTo(s*w,y+w*.82);c.stroke()}
      c.restore()
    }
    soft(c,0,0,.24,1)
  },
  bubble(c){
    const g=c.createRadialGradient(0,0,0,0,0,.92)
    for(const [k,l,a] of [[0,.8,.1],[.62,.8,.13],[.86,.9,.42],[.95,1,.95],[1,1,0]])g.addColorStop(k,grey(l,a))
    c.fillStyle=g;c.fillRect(-1,-1,2,2)
    c.save();c.rotate(.7);c.scale(1,.55);soft(c,0,1.08,.3,1);c.restore()
    soft(c,.34,-.44,.2,.62)
  },
  drop(c){
    shape(c,[[0,.98],[.12,.4,.6,.06,.52,-.42],[.44,-.98,-.44,-.98,-.52,-.42],[-.6,.06,-.12,.4,0,.98]],shaded(c,-.5,.4,.5,-.8,.95,.62,.78,1))
    soft(c,-.2,-.36,.24,1);soft(c,.2,-.62,.2,.5)
  },
  moon(c){
    c.beginPath();c.arc(-.06,0,.84,.92,tau-.92);c.arc(.3,0,.68,tau-1.42,1.42,true);c.closePath()
    c.fillStyle=shaded(c,-.9,.5,.4,-.6,1,.94,.72);c.fill()
  },
  leaf(c){
    shape(c,[[0,-1],[.42,-.3,.2,.94,-.1,1],[-.3,.5,-.32,-.4,0,-1]],shaded(c,-.3,0,.3,0,1,.8,.55))
  },
  gem(c){
    const p=[[0,.98],[.5,.16],[0,-.98],[-.5,.16]]
    p.forEach((a,i)=>shape(c,[a,p[(i+1)%4],[.08,.2]],grey([.7,.5,.82,1][i])))
  },
  flame(c){
    shape(c,[[.04,1],[.02,.5,.62,.22,.5,-.42],[.4,-1,-.4,-1,-.5,-.42],[-.58,.02,-.12,.3,.04,1]],shaded(c,0,1,0,-1,.5,.86,1))
    soft(c,0,-.46,.4,.8)
  },
  blossom(c){
    for(let i=0;i<5;i++){
      c.save();c.rotate(i*tau/5)
      shape(c,[[0,.02],[.42,.3,.44,.9,.13,.94],[0,.8],[-.13,.94],[-.44,.9,-.42,.3,0,.02]],shaded(c,0,0,0,1,.6,.9,1));c.restore()
    }
    soft(c,0,0,.26,1,.45)
    for(let i=0;i<5;i++)soft(c,.17*Math.sin(i*tau/5+.6),.17*Math.cos(i*tau/5+.6),.07,1)
  },
  letter(c){
    c.fillStyle=grey(.86);c.fillRect(-.9,-.6,1.8,1.2)
    shape(c,[[-.9,.6],[.9,.6],[0,-.12]],grey(1))
    c.lineWidth=.04;c.strokeStyle=grey(.5,.7);c.beginPath();c.moveTo(-.9,.6);c.lineTo(0,-.12);c.lineTo(.9,.6);c.stroke()
    soft(c,0,-.08,.23,1,.36)
  },
  cog(c){
    c.beginPath()
    for(let i=0;i<40;i++){
      const a=i*tau/40,r=i%5<2?.94:.72
      c[i?'lineTo':'moveTo'](r*Math.sin(a),r*Math.cos(a))
    }
    c.closePath();c.arc(0,0,.34,0,tau,true);c.fillStyle=shaded(c,-.7,.7,.7,-.7,1,.74,.52);c.fill()
  }
}
export const paintSprites=()=>{
  const map=texture(1024,c=>{
    const rand=random(7741)
    names.slice(0,16).forEach((name,i)=>{
      c.save();c.beginPath();c.rect(i%4*256,(i>>2)*256,256,256);c.clip()
      c.translate(i%4*256+128,(i>>2)*256+128);c.scale(112,-112)
      painters[name](c,rand);c.restore()
    })
  })
  // Shading, not colour. Multiplied out, the outline has no dark fringe.
  map.colorSpace=T.NoColorSpace;map.premultiplyAlpha=true;map.anisotropy=4
  return map
}

// One recipe per kind of spark. Pairs are a range, or the start and the end.
//   life s · size m · alpha · glow adds its light instead of covering
//   gravity m/s² · drag 1/s · drift m/s, the curl of the air around it
//   spin turns it, rad/s · fade share of its life spent appearing, and when it starts to go
//   stretch: metres of tail per m/s for a streak, the fold of a tumbling sheet
const recipe=(sprite,mode,o)=>({tile:tile[sprite],mode,life:[.6,1],size:[.04,.02],alpha:.8,glow:1,gravity:0,drag:2,drift:0,spin:0,fade:[.08,.5],stretch:0,lift:1,...o})
export const recipes={
  // underfoot
  dust:recipe('puff',facing,{life:[.45,.85],size:[.06,.3],alpha:.34,glow:0,gravity:-.25,drag:3.4,drift:.1,spin:.9,fade:[.12,.18]}),
  haze:recipe('cloud',facing,{life:[.7,1.15],size:[.12,.5],alpha:.27,glow:.1,gravity:-.2,drag:3.2,drift:.13,spin:.5,fade:[.15,.2]}),
  blade:recipe('leaf',tumble,{life:[.5,.85],size:[.045,.034],alpha:.9,glow:0,gravity:5.4,drag:1.5,spin:9,fade:[.02,.6],stretch:.5}),
  print:recipe('paw',ground,{life:[1.3,1.75],size:[.13,.13],alpha:.5,glow:.75,drag:0,fade:[.05,.25]}),
  spark:recipe('ray',streak,{life:[.22,.42],size:[.012,.004],alpha:.95,glow:1,gravity:7,drag:1.2,fade:[0,.45],stretch:.035,lift:1.35}),
  drop:recipe('ray',streak,{life:[.38,.68],size:[.028,.014],alpha:.85,glow:.5,gravity:9.6,drag:.55,fade:[0,.7],stretch:.026}),
  spray:recipe('puff',facing,{life:[.34,.6],size:[.07,.32],alpha:.36,glow:.35,gravity:2.6,drag:2.4,spin:1,fade:[.05,.2]}),
  ripple:recipe('ripple',ground,{life:[.8,1.15],size:[.07,.62],alpha:.42,glow:.55,drag:0,fade:[.04,.18]}),
  // rings and light on the ground
  ring:recipe('ring',ground,{life:[.5,.5],size:[.18,1],alpha:.55,glow:.85,drag:0,fade:[.03,.12]}),
  hoop:recipe('ring',facing,{life:[.6,.6],size:[.3,1.5],alpha:.6,glow:.9,drag:0,fade:[.03,.15]}),
  pool:recipe('glow',ground,{life:[1.7,1.7],size:[1.3,2.3],alpha:.4,glow:1,drag:0,fade:[.18,.3]}),
  compass:recipe('compass',ground,{life:[2,2],size:[.6,1.55],alpha:.34,glow:.9,drag:0,spin:.5,fade:[.12,.45]}),
  shaft:recipe('shaft',facing,{life:[1.3,1.3],size:[.5,.62],alpha:.2,glow:1,drag:0,fade:[.2,.35],stretch:2.6}),
  // in the air
  wind:recipe('ray',streak,{life:[.42,.6],size:[.011,.006],alpha:.17,glow:.9,drag:.4,fade:[.3,.45],stretch:0}),
  mist:recipe('cloud',facing,{life:[.7,1.15],size:[.07,.34],alpha:.12,glow:.4,drag:2.4,drift:.2,spin:.6,fade:[.2,.25]}),
  // the six trails and the rewards
  mote:recipe('glow',facing,{life:[.7,1.25],size:[.058,.018],alpha:.85,glow:1,gravity:-.16,drag:2.6,drift:.3,fade:[.06,.35],lift:1.25}),
  petal:recipe('petal',tumble,{life:[1,1.8],size:[.078,.066],alpha:.92,glow:.22,gravity:.95,drag:1.9,drift:.36,spin:3.4,fade:[.05,.66],stretch:.55}),
  bloom:recipe('blossom',tumble,{life:[1.5,2.3],size:[.03,.085],alpha:.95,glow:.25,gravity:.5,drag:1.8,drift:.3,spin:2.1,fade:[.08,.7],stretch:.3}),
  ember:recipe('flame',facing,{life:[.65,1.2],size:[.082,.02],alpha:.85,glow:.85,gravity:-1.25,drag:2.2,drift:.42,fade:[.06,.4],lift:1.3}),
  bubble:recipe('bubble',facing,{life:[1,1.9],size:[.024,.085],alpha:.8,glow:.55,gravity:-.5,drag:2.1,drift:.38,fade:[.08,.86]}),
  comet:recipe('ray',streak,{life:[.32,.68],size:[.026,.008],alpha:.85,glow:1,drag:2.6,fade:[.03,.35],stretch:.085,lift:1.3}),
  glint:recipe('star',facing,{life:[.55,1.1],size:[.145,.07],alpha:.9,glow:1,gravity:.3,drag:2.5,drift:.16,spin:.8,fade:[.1,.4],lift:1.2}),
  flake:recipe('snow',tumble,{life:[1.1,2.1],size:[.078,.066],alpha:.85,glow:.6,gravity:.62,drag:2.3,drift:.42,spin:2,fade:[.08,.62]}),
  sliver:recipe('moon',facing,{life:[1,1.7],size:[.072,.06],alpha:.92,glow:.7,gravity:.2,drag:2.3,drift:.28,spin:1.2,fade:[.1,.6],lift:1.15}),
  shard:recipe('gem',tumble,{life:[.7,1.25],size:[.066,.026],alpha:.9,glow:.72,gravity:.85,drag:2.1,drift:.2,spin:5.4,fade:[.03,.5],lift:1.2}),
  cog:recipe('cog',tumble,{life:[.6,1],size:[.032,.026],alpha:.95,glow:.3,gravity:4.6,drag:1.3,spin:7,fade:[.02,.66]}),
  bird:recipe('bird',flier,{life:[2,3],size:[.12,.2],alpha:.96,glow:.2,gravity:-1.35,drag:.62,drift:.42,fade:[.07,.7],stretch:.85}),
  letter:recipe('letter',tumble,{life:[1.5,2.3],size:[.07,.08],alpha:.95,glow:.12,gravity:.4,drag:1.6,drift:.35,spin:2.6,fade:[.06,.72],stretch:.1}),
  pearl:recipe('bubble',facing,{life:[1.6,1.6],size:[.03,.062],alpha:1,glow:.7,drag:0,fade:[.12,.62],lift:1.15}),
  thread:recipe('thread',line,{life:[2.4,2.4],size:[.02,.014],alpha:.9,glow:1,drag:0,fade:[.16,.68],lift:1.25}),
  node:recipe('star',facing,{life:[2.4,2.4],size:[.25,.19],alpha:.95,glow:1,drag:0,spin:.35,fade:[.06,.68],lift:1.2})
}

const vertex=`
  attribute vec4 s0,s1,s2,s3,s4,s5,s6,s7;
  uniform float now,pointScale;uniform vec3 nyx;
  varying vec2 st;varying vec4 tint,note;varying float lift;
  vec3 turn(vec3 p,vec3 k,float a){return p*cos(a)+cross(k,p)*sin(a)+k*dot(k,p)*(1.-cos(a));}
  void main(){
    float age=now-s0.w,u=age/s1.w,mode=s6.y;
    gl_Position=vec4(2.,2.,2.,1.);
    if(u<0.||u>=1.)return;
    float drag=max(s5.y,.05),left=exp(-drag*age),glide=(1.-left)/drag,shade=1.;
    float size=mix(s2.x,s2.y,1.-(1.-u)*(1.-u)),turned=s2.z+s2.w*age;
    vec3 base=s0.xyz+s7.z*nyx,p=base,speed=s1.xyz,right=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
    vec3 above=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]),d;
    vec2 q=position.xy;
    float moving=mode==2.||mode==4.?0.:1.;
    // Drag, gravity and the slow eddies all have an exact answer at any age.
    p+=moving*(s1.xyz*glide-vec3(0.,s5.x*(age-glide)/drag,0.));
    vec3 swirl=vec3(sin(p.y*2.1+age*1.9+s5.w)+cos(p.z*1.7-age*1.1+s5.w*2.),
      .6*sin(p.x*1.6+age*1.4+s5.w*3.),cos(p.y*1.9-age*1.6+s5.w)+sin(p.x*1.5+age*1.2+s5.w*1.7));
    p+=moving*s5.z*age*(1.-.5*u)*swirl*.5;
    speed=speed*left-vec3(0.,s5.x*glide,0.);
    vec3 eye=(viewMatrix*vec4(p,1.)).xyz;
    // Never thinner than a pixel, or distant sparks would crawl.
    float px=size*projectionMatrix[1][1]*540.*pointScale/max(.05,-eye.z),grow=max(1.,1.05/max(px,.02));
    size*=min(grow,6.);
    if(mode==0.){
      float c=cos(turned),s=sin(turned);
      vec2 r=vec2(q.x*c-q.y*s,q.x*s+q.y*c);
      if(s6.w>0.){r=q*vec2(1.,s6.w);above=vec3(0.,1.,0.);r.y+=s6.w;}
      d=right*r.x+above*r.y;
      p.y=max(p.y,s6.z+size*.36);
      p+=d*size;
    }else if(mode==1.){
      p.y=max(p.y,s6.z+.012);
      float pace=length(speed);
      vec3 along=pace>.001?speed/pace:vec3(0.,1.,0.);
      vec3 side=normalize(cross(along,p-cameraPosition)+vec3(1e-5));
      p+=side*q.x*size+along*q.y*(size+(s6.w>0.?s6.w*pace:s7.w));
    }else if(mode==2.){
      vec3 n=normalize(s1.xyz),t=normalize(cross(n,vec3(0.,0.,1.))),b=cross(t,n);
      float c=cos(turned),s=sin(turned);
      p+=(t*(q.x*c+q.y*s)+b*(q.y*c-q.x*s))*size;
    }else if(mode==4.){
      vec3 span=s1.xyz*smoothstep(0.,s7.x,u),along=normalize(s1.xyz);
      vec3 side=normalize(cross(along,p-cameraPosition)+vec3(1e-5));
      p+=span*(q.y*.5+.5)+side*q.x*size;
    }else{
      // A sheet of paper, or a petal with a crease down its middle.
      float fold=mode==5.?s6.w*sin(age*(9.+2.*fract(s5.w))+s5.w*3.)+.22:s6.w;
      vec3 leaf=vec3(q.x*cos(fold),q.y,abs(q.x)*sin(fold)),n=vec3(-sign(q.x)*sin(fold),0.,cos(fold));
      if(mode==5.){
        vec3 fore=normalize(speed+vec3(0.,.001,0.)),wing=normalize(cross(fore,vec3(0.,1.,0.))+vec3(1e-4)),top=cross(wing,fore);
        leaf=wing*leaf.x+fore*leaf.y+top*leaf.z;n=wing*n.x+top*n.z;
      }else{
        vec3 k=normalize(vec3(sin(s5.w*7.),cos(s5.w*5.)*.7,cos(s5.w*3.)));
        // A petal that has come to rest on the ground stops turning.
        float rest=smoothstep(.02,.1,p.y-s6.z);
        leaf=turn(leaf,k,turned);n=turn(n,k,turned);
        leaf.y*=mix(.18,1.,rest);
      }
      shade=.62+.38*abs(dot(n,normalize(cameraPosition-p)));
      p.y=max(p.y,s6.z+.025);
      p+=leaf*size;
    }
    vec4 mv=viewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*mv;
    // Pull a sheet of light on the ground a little towards the eye, so that
    // a bump in the road does not bite a piece out of it.
    if(mode==2.){
      vec4 n=projectionMatrix*vec4(mv.xy,mv.z+.075,1.);
      gl_Position.z=n.z/n.w*gl_Position.w;
    }
    st=q;lift=mode==0.&&s6.w==0.?p.y-s6.z:1.;
    float near=smoothstep(.22,mode==0.?1.5:.8,-mv.z),far=1.-smoothstep(58.,92.,-mv.z);
    float a=(mode==4.?1.:smoothstep(0.,max(.001,s7.x),u))*(1.-smoothstep(s7.y,1.,u));
    tint=vec4(mix(s3.rgb,s4.rgb,smoothstep(0.,.8,u))*shade,s3.w*a*near*far/(grow*grow));
    note=vec4(s6.x,s4.w,u,s5.w);
  }`
const fragment=`
  uniform sampler2D atlas;
  varying vec2 st;varying vec4 tint,note;varying float lift;
  float band(float r,float at,float w){float d=(r-at)/w;return exp(-d*d);}
  void main(){
    float kind=floor(note.x+.5),r=length(st),a,l=1.;
    if(kind<16.){
      vec2 cell=vec2(mod(kind,4.),floor(kind/4.)),at=st*.5+.5;
      vec4 ink=texture2D(atlas,vec2((cell.x+at.x)/4.,1.-(cell.y+1.-at.y)/4.));
      a=ink.a;l=ink.r/max(ink.a,.004);
    }else if(kind==16.)a=max(0.,exp(-4.6*r*r)-.01);
    else if(kind==17.){
      float e=.86+.02*sin(atan(st.x,st.y)*5.+note.w),wide=mix(.13,.05,note.z);
      a=band(r,e,wide*.36)+.42*band(r,e-.05,wide)+.1*smoothstep(.1,e,r)*step(r,e);
    }else if(kind==18.){
      float x=1.-abs(st.x),y=st.y*.5+.5;
      a=x*x*smoothstep(0.,.8,y)*(1.-smoothstep(.9,1.,y));
    }else if(kind==19.)a=band(r,.88,.045)+.62*band(r,.6,.05)*(1.-note.z)+.3*band(r,.34,.06)*(1.-note.z);
    else if(kind==20.){float x=abs(st.x);a=exp(-9.*x*x);}
    else if(kind==21.){float x=1.-abs(st.x),y=st.y*.5+.5;a=x*x*(1.-y)*(1.-y)*smoothstep(0.,.05,y);}
    else{
      // A compass rose drawn in light: two rims, eight points and their ticks.
      float t=atan(st.x,st.y),p=abs(fract(t*8./6.2831853+.5)-.5)*2.,m=abs(fract(t*4./6.2831853+.5)-.5)*2.;
      float w=.011;
      a=band(r,.93,w)+.6*band(r,.84,w*.8)+.5*band(r,.42,w);
      a+=.75*(1.-smoothstep(0.,.02,m*1.6-(1.-r/.8)*.62))*step(r,.8)*smoothstep(.12,.3,r);
      a+=.5*step(abs(r-.885),.03)*(1.-smoothstep(.03,.12,p));
      a+=.12*exp(-3.*r*r);
    }
    a*=smoothstep(-.01,.11,lift)*tint.a;
    if(a<.002)discard;
    gl_FragColor=vec4(tint.rgb*l,1.);
    #include <colorspace_fragment>
    gl_FragColor=vec4(gl_FragColor.rgb*a,a*(1.-note.y));
  }`
// Light that adds and dust that covers share a draw. Both are multiplied out,
// and only what covers has any alpha left to take from the picture beneath.
export const blended={transparent:true,depthWrite:false,blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor}

const width=32
export function sparkPool(parent,size=1024){
  const data=new Float32Array(size*width),ends=new Float64Array(size),rand=random(90533)
  const buffer=new T.InstancedInterleavedBuffer(data,width,1).setUsage(T.DynamicDrawUsage)
  const geometry=new T.InstancedBufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,0,-1,0,1,-1,0,-1,1,0,0,1,0,1,1,0],3))
  geometry.setIndex([0,1,4,0,4,3,1,2,5,1,5,4])
  for(let i=0;i<8;i++)geometry.setAttribute('s'+i,new T.InterleavedBufferAttribute(buffer,4,4*i))
  geometry.instanceCount=0
  const uniforms={now:{value:0},pointScale,nyx:{value:new T.Vector3()},atlas:{value:paintSprites()}}
  const mesh=new T.Mesh(geometry,new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide,forceSinglePass:true,...blended}))
  mesh.name='Sparks';mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=3
  parent.add(mesh)
  // Upload only the slots that changed since the card last had them.
  let lo=size,hi=0,clock=0,count=0,rover=0,born=0
  buffer.onUpload(()=>{lo=size;hi=0})
  function touch(i){if(i<lo)lo=i;if(i>=hi)hi=i+1}
  // Settings for the sparks that follow. Shared, so that none has to be made.
  const brush={from:rgb(0xffffff),to:rgb(0xffffff),scale:1,strength:1,slow:1,delay:0,floor:-1000,tether:0,angle:null,length:.5}
  function plain(from,to=from){
    if(from){brush.from.copy(from);brush.to.copy(to)}
    brush.scale=brush.strength=brush.slow=1;brush.delay=brush.tether=0;brush.floor=-1000;brush.angle=null;brush.length=.5
    return brush
  }
  function put(kind,x,y,z,vx=0,vy=0,vz=0){
    // A full pool gives up its oldest places in turn and never grows.
    const slot=count<size?count++:rover++%size
    // In a calm picture the same sparks open slowly, stay near and glow softly.
    const mild=calm(),slow=brush.slow*(mild?1.35:1),k=mild&&kind.mode!==line?.55:1
    const vary=.78+.44*rand(),life=(kind.life[0]+(kind.life[1]-kind.life[0])*rand())*slow
    const start=clock+brush.delay,scale=(kind.mode===ground||kind.mode===line?1:vary)*brush.scale
    const {from,to}=brush
    let i=slot*width
    data[i++]=x;data[i++]=y;data[i++]=z;data[i++]=start
    data[i++]=vx*k;data[i++]=vy*k;data[i++]=vz*k;data[i++]=life
    data[i++]=kind.size[0]*scale;data[i++]=kind.size[1]*scale
    data[i++]=brush.angle??rand()*tau;data[i++]=kind.spin*k*(kind.mode===ground?1:2*rand()-1)
    data[i++]=from.r*kind.lift;data[i++]=from.g*kind.lift;data[i++]=from.b*kind.lift;data[i++]=kind.alpha*brush.strength*(mild?.7:1)
    data[i++]=to.r*kind.lift;data[i++]=to.g*kind.lift;data[i++]=to.b*kind.lift;data[i++]=kind.glow
    data[i++]=kind.gravity;data[i++]=kind.drag;data[i++]=kind.drift;data[i++]=rand()*tau
    data[i++]=kind.tile;data[i++]=kind.mode;data[i++]=brush.floor;data[i++]=kind.stretch
    data[i++]=kind.fade[0];data[i++]=kind.fade[1];data[i++]=brush.tether;data[i++]=brush.length
    ends[slot]=start+life
    touch(slot);born++
  }
  // Move the clock on and put out the sparks whose time is up.
  function step(dt,nyx){
    clock+=dt
    if(nyx)uniforms.nyx.value.copy(nyx)
    for(let i=0;i<count;i++)while(i<count&&clock>=ends[i]){
      const last=--count
      if(i===last)break
      data.copyWithin(i*width,last*width,(last+1)*width);ends[i]=ends[last];touch(i)
    }
    // Whenever the air is clear, start the clock again and keep it exact.
    if(!count)clock=0
    else if(clock>900){
      for(let i=0;i<count;i++){data[i*width+3]-=clock;ends[i]-=clock;touch(i)}
      clock=0
    }
  }
  function show(){
    uniforms.now.value=clock;geometry.instanceCount=count;mesh.visible=count>0
    if(hi>lo){
      buffer.clearUpdateRanges();buffer.addUpdateRange(lo*width,(Math.min(hi,size)-lo)*width);buffer.needsUpdate=true
    }
  }
  function clear(){count=0;clock=0;show()}
  return {mesh,data,brush,plain,put,step,show,clear,rand,size,get count(){return count},get born(){return born},get clock(){return clock}}
}

// Whole sparks owed at a steady rate. Fractions carry over to the next frame,
// so a second holds the same number of them on every screen. `lag` tells how
// long ago within this frame the i-th one was due.
export function drip(){
  let owed=0,pace=1,whole=0
  return {
    take(rate,dt){
      pace=Math.max(rate,1e-6);owed+=rate*dt
      whole=Math.floor(owed+1e-9);owed=Math.max(0,owed-whole)
      return whole
    },
    lag:i=>(whole-1-i+owed)/pace,
    reset(){owed=0}
  }
}
