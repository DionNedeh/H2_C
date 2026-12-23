import * as T from 'three'
import {tau} from './motion.js'
import {rgb} from './art.js'
import {weather} from './noise.js'
import {fixed,pointScale} from './rendering.js'
import {current,film} from './nacre.js'

// Light that has come through water. Shafts, webs of caustics, falling
// threads, panes of sea glass, pools and the soft shade at the foot of a
// coral are quads of one mesh, each with the number of its kind.
// The web on a wall is told which way the wall faces.
export const shine={shaft:0,web:1,thread:2,shade:3,glass:4,ripple:5,pool:6,wall:7}

const place=new T.Vector3()
export function glimmer(){
  const position=[],uv=[],tint=[],sort=[],index=[]
  // `strength` is the brightness of a light or the depth of a shade.
  function sheet(kind,nu,nv,sample,{color=0xffffff,strength=1,phase=0,frame=null}={}){
    const start=position.length/3,c=rgb(color)
    for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
      sample(i/nu,j/nv,place.set(0,0,0))
      if(frame)place.applyMatrix4(frame)
      position.push(place.x,place.y,place.z);uv.push(i/nu,j/nv)
      tint.push(c.r,c.g,c.b);sort.push(kind,strength,phase)
      if(i&&j){
        const k=start+j*(nu+1)+i,l=k-nu-1
        index.push(l-1,l,k-1,l,k,k-1)
      }
    }
  }
  // Two crossed planes that widen towards the ground.
  function shaft(top,foot,w0,w1,options){
    const dx=foot.x-top.x,dz=foot.z-top.z,a=Math.atan2(dx,dz)
    for(const k of [0,1]){
      const c=Math.cos(a+k*tau/4+.4),s=Math.sin(a+k*tau/4+.4)
      sheet(shine.shaft,1,2,(u,t,p)=>{
        const w=(u-.5)*(w0+(w1-w0)*t)
        p.set(top.x+dx*t+c*w,top.y+(foot.y-top.y)*t,top.z+dz*t-s*w)
      },options)
    }
  }
  function build(){
    const g=new T.BufferGeometry()
    for(const [name,data,width] of [['position',position,3],['uv',uv,2],['tint',tint,3],['sort',sort,3]])
      g.setAttribute(name,new T.Float32BufferAttribute(data,width))
    g.setIndex(index)
    for(const list of [position,uv,tint,sort])list.length=0
    return g
  }
  return {sheet,shaft,build}
}

// Rings spread from the last few footfalls inside the court.
const rings=6
export function footfalls(center,reach){
  const marks=Array.from({length:rings},()=>new T.Vector4(0,0,-99,0)),last=new T.Vector3(0,-99,0)
  let next=0,grounded=true
  return {marks,step(t,p,ground,speed){
    const landed=ground&&!grounded
    grounded=ground
    if(!ground||(p.x-center.x)**2+(p.z-center.z)**2>reach*reach)return
    if(!landed&&(p.x-last.x)**2+(p.z-last.z)**2<.62**2)return
    last.copy(p)
    marks[next].set(p.x,p.z,t,landed?1:Math.min(1,.45+speed*.1))
    next=(next+1)%rings
  }}
}

export function tideLight(parent,geometry,court,marks){
  const material=new T.ShaderMaterial({
    uniforms:{tide:current.tide,visitor:current.visitor,eddy:{value:weather()},court:{value:new T.Vector2(court.x,court.z)},marks:{value:marks}},
    transparent:true,depthWrite:false,side:T.DoubleSide,premultipliedAlpha:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,
    vertexShader:`
      attribute vec3 tint,sort;
      varying vec3 at,hue,seen; varying vec2 across; flat varying vec3 kind;
      void main(){
        at=position;hue=tint;across=uv;kind=sort;
        vec4 mv=modelViewMatrix*vec4(position,1.);
        seen=mv.xyz;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      uniform float tide; uniform sampler2D eddy; uniform vec2 court; uniform vec3 visitor; uniform vec4 marks[${rings}];
      varying vec3 at,hue,seen; varying vec2 across; flat varying vec3 kind;
      ${film}
      // Two slow fields drift through each other. Light gathers in bright
      // lines wherever they agree, as it does on the floor of a clear pool.
      // Dividing by the slope keeps a line as fine where they part slowly.
      float vein(float d,vec2 q){
        vec2 a=dFdx(q),b=dFdy(q),g=vec2(dFdx(d),dFdy(d));
        float step2=max(1e-9,.5*(dot(a,a)+dot(b,b)));
        float gap=abs(d)/max(.35,sqrt(dot(g,g)/step2));
        return exp(-gap*46.)+.3*exp(-gap*9.);
      }
      float web(vec2 p){
        vec2 q=texture2D(eddy,p*.143+tide*vec2(.0068,.0047)).gb;
        vec2 r=texture2D(eddy,p*.187+vec2(.37,.11)-tide*vec2(.0051,-.0059)).bg;
        return (vein(q.x-r.x,p)*.85+vein(q.y-r.y,p)*.6)*(.45+1.1*q.y);
      }
      void main(){
        float away=length(seen),light=0.,cover=0.,near=smoothstep(.5,2.1,away);
        vec3 tone=hue;
        if(kind.x<.5){
          float s=sin(3.1416*across.x),v=across.y;
          vec2 q=vec2(dot(at.xz,vec2(.79,.61)),at.y);
          float veil=.62+.76*texture2D(eddy,vec2(q.x*.21+tide*.006,q.y*.017)).g;
          float mote=smoothstep(.93,.99,texture2D(eddy,q*.137+tide*vec2(.0021,.0052)).a)*(1.-smoothstep(9.,19.,away));
          float ends=smoothstep(0.,.1,v)*(1.-smoothstep(.6,1.,v));
          light=s*s*ends*(.6*veil+1.9*mote);
        }else if(kind.x<1.5||kind.x>6.5){
          vec2 edge=smoothstep(vec2(0.),vec2(.26),across)*(1.-smoothstep(vec2(.74),vec2(1.),across));
          // On a wall the web runs along the stones and fades with the height.
          bool wall=kind.x>6.5;
          vec2 q=wall?vec2(dot(at.xz,vec2(cos(kind.z),-sin(kind.z))),at.y):at.xz;
          light=edge.x*edge.y*web(q)*(wall?1.15-.95*across.y:1.);
        }else if(kind.x<2.5){
          float v=across.y,fall=v*9.-tide*1.9+kind.z;
          float drop=pow(.5+.5*sin(6.2832*fall),6.)+.5*pow(.5+.5*sin(6.2832*(fall*1.7+.3)),10.);
          light=sin(3.1416*across.x)*(.26+drop)*smoothstep(0.,.03,v)*(1.-smoothstep(.86,1.,v));
        }else if(kind.x<3.5){
          float r=length(across*2.-1.);
          cover=1.-smoothstep(.15,1.,r);
        }else if(kind.x<4.5){
          vec3 n=normalize(cross(dFdx(seen),dFdy(seen)));
          float facing=abs(dot(n,normalize(seen))),rim=pow(1.-facing,2.);
          // Leaded panes follow the flutes of a shell. Each has its own stain.
          float flute=across.x*kind.z,seam=abs(fract(flute)-.5)*2.,line=smoothstep(.93,.985,seam);
          float bow=abs(fract(across.y*4.-.5*seam*seam)-.5)*2.,lead=max(line,smoothstep(.93,.99,bow));
          float stain=fract(sin(floor(flute)*12.99+floor(across.y*4.-.5*seam*seam+.5)*7.23)*437.5);
          vec3 sheen=nacreFilm(facing,1.2+.8*stain);
          tone=mix(hue,sheen,.45)+.35*rim;
          tone=mix(tone,vec3(1.,.72,.42),lead);
          light=.1+.12*stain+.42*rim+.34*web(vec2(at.x+.6*at.y,at.z-.4*at.y))+.16*lead;
          cover=.17+.2*rim+.42*lead;
        }else if(kind.x<5.5){
          // The compass rose of the court, traced again as it is cut into the
          // slate, so that light runs along the wire and not beside it.
          vec2 delta=at.xz-court;
          float r=length(delta),a=atan(delta.x,delta.y);
          float phase=a*8./6.28319,span=6.28319*r/8.;
          float indexGap=abs(fract(phase+.5)-.5)*span,offset=abs(r-4.176);
          float rim=min(abs(abs(r-5.48)-.314)-.032,abs(r-3.21)-.034);
          float wire=.68*abs(offset-1.578*indexGap/span)-.022,bezel=length(vec2(indexGap,offset));
          float gem=min(abs(bezel-.214)-.021,offset+1.57*indexGap-.145);
          float cutLine=min(rim,min(gem,max(wire,.208-bezel))),soft=max(fwidth(cutLine),.012);
          float inlay=1.-smoothstep(-soft,soft,cutLine),halo=1.-smoothstep(0.,.11,cutLine);
          float ring=0.;
          for(int i=0;i<${rings};i++){
            float age=tide-marks[i].z;
            if(age<0.||age>4.)continue;
            float d=length(at.xz-marks[i].xy),front=(d-.25-1.75*age)/(.16+.09*age);
            ring+=marks[i].w*exp(-front*front)*exp(-.95*age);
          }
          float d=length(at.xz-visitor.xz),close=1.-smoothstep(.3,1.9,d);
          float slow=pow(.5+.5*sin(r*2.1-tide*.8+.4*sin(a*4.)),6.);
          tone=mix(vec3(.42,1.,.9),vec3(1.,.66,.7),.5+.5*sin(a*4.+r*1.7-tide*.5));
          light=inlay*(1.5*ring+.45*close+.3*slow)+halo*(.34*ring+.1*close)+.13*ring;
          light*=smoothstep(2.86,2.98,r)*(1.-smoothstep(5.86,6.05,r));
        }else{
          vec2 c=across*2.-1.;
          float r=length(c),d=length(at.xz-visitor.xz);
          float wave=sin(24.*r-tide*2.1+kind.z)*.5+.5;
          vec3 sheen=nacreFilm(clamp(1.-r*.5,0.,1.),1.5+.4*wave);
          tone=mix(hue,sheen,.35);
          light=(.2+.5*web(at.xz*1.9)+.12*wave)*(1.-smoothstep(.95,1.,r));
          light+=.35*(1.-smoothstep(.0,.18,abs(d-.5-.4*sin(tide*1.4))))*(1.-r);
          cover=.62*(1.-smoothstep(.94,1.,r));
        }
        light*=kind.y*near*(1.-smoothstep(42.,74.,away));
        cover*=(kind.x>3.5?1.:kind.y)*near;
        gl_FragColor=vec4(tone,1.);
        #include <colorspace_fragment>
        gl_FragColor=vec4(kind.x>2.5&&kind.x<3.5?vec3(0.):gl_FragColor.rgb*light,cover);
      }`
  })
  const mesh=new T.Mesh(geometry,material)
  mesh.name='Pearlveil · light through water'
  mesh.renderOrder=1
  geometry.computeBoundingSphere()
  parent.add(fixed(mesh))
  return mesh
}

// Bubbles climb from the vents, spores leave the canopies and dust hangs in
// the light of the court. A drift gives a foot, how high it goes, how far it
// strays, how many grains it has, their size, their colour and their kind.
export function drifting(parent,drifts,rnd){
  const position=[],seed=[],tint=[],habit=[]
  for(const {p,rise,stray,count,size,color,bubble=0} of drifts)for(let i=0;i<count;i++){
    const a=rnd()*tau,r=stray*Math.sqrt(rnd())*(bubble?.4:1)
    position.push(p.x+r*Math.sin(a),p.y,p.z+r*Math.cos(a))
    seed.push(rnd(),(.75+.5*rnd())*(bubble?.105:.021),rnd()*tau,size*(.55+.75*rnd()))
    habit.push(rise*(.72+.28*rnd()),stray,bubble)
    const c=rgb(color).lerp(rgb(0xfff4e0),.3*rnd())
    tint.push(c.r,c.g,c.b)
  }
  const g=new T.BufferGeometry()
  for(const [name,data,width] of [['position',position,3],['seed',seed,4],['habit',habit,3],['tint',tint,3]])
    g.setAttribute(name,new T.Float32BufferAttribute(data,width))
  g.computeBoundingSphere();g.boundingSphere.radius+=6
  const grains=new T.Points(g,new T.ShaderMaterial({
    uniforms:{tide:current.tide,visitor:current.visitor,pointScale},transparent:true,depthWrite:false,premultipliedAlpha:true,
    vertexShader:`
      attribute vec4 seed; attribute vec3 habit,tint;
      uniform float tide,pointScale; uniform vec3 visitor;
      varying vec3 hue; varying vec2 look;
      void main(){
        float f=fract(seed.x+seed.y*tide),bubble=habit.z,wobble=tide*(bubble>.5?1.9:.42)+seed.z;
        vec3 p=position;
        p.y+=habit.x*f;
        p.xz+=(bubble>.5?.09+.2*f:.34*habit.y+.4)*vec2(sin(wobble+f*3.),cos(wobble*.83+f*2.));
        // They swirl aside for whoever walks through.
        vec2 off=p.xz-visitor.xz;
        float push=(1.-smoothstep(.2,1.5,length(off)))*(1.-smoothstep(1.4,2.4,abs(p.y-visitor.y-.9)));
        p.xz+=normalize(off+vec2(.001))*push*.7;
        vec4 mv=modelViewMatrix*vec4(p,1.);
        float away=max(.7,-mv.z),grown=bubble>.5?min(1.,f*5.)*(1.+.35*f):1.;
        look=vec2(bubble,smoothstep(0.,.07,f)*(1.-smoothstep(bubble>.5?.95:.7,1.,f))*(1.-smoothstep(24.,44.,away))*smoothstep(.7,1.6,-mv.z));
        hue=tint*(bubble>.5?1.:.65+.35*sin(tide*1.3+seed.z*3.));
        gl_Position=projectionMatrix*mv;
        gl_PointSize=pointScale*clamp(seed.w*grown*1016./away,1.5,bubble>.5?90.:26.);
      }`,
    fragmentShader:`
      varying vec3 hue; varying vec2 look;
      void main(){
        vec2 q=(gl_PointCoord-.5)*2.;
        float r=length(q),light,cover=0.;
        if(r>1.)discard;
        if(look.x>.5){
          float skin=smoothstep(.62,.93,r)*(1.-smoothstep(.93,1.,r));
          float spark=1.-smoothstep(.08,.24,length(q-vec2(-.36,-.4)));
          float back=(1.-smoothstep(.1,.42,length(q-vec2(.3,.42))))*.3;
          light=.62*skin+spark+back+.05;cover=.1*skin;
        }else light=.55*exp(-5.*r*r)+.75*exp(-34.*r*r);
        gl_FragColor=vec4(hue,1.);
        #include <colorspace_fragment>
        gl_FragColor=vec4(gl_FragColor.rgb*light*look.y,cover*look.y);
      }`
  }))
  grains.name='Pearlveil · bubbles and spores'
  grains.renderOrder=2
  parent.add(fixed(grains))
  return grains
}
