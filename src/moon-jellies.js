import * as T from 'three'
import {tau} from './motion.js'
import {elevation} from './land.js'
import {pearl} from './isles.js'
import {random,rgb} from './art.js'
import {fixed} from './rendering.js'
import {current} from './nacre.js'

// The lantern jellies of Pearlveil drift in slow ovals over the streets, high
// enough for a rooftop and a Koi Leap. Each row is the middle of its oval on
// the plan of the island, both half axes, the lowest height of its rim over
// the ground, its size and its colour.
export const drifts=[
  [2,17,3.4,2.2,7.45,1.45,0xff9c8c],[-9.5,8,3,2.6,7.4,1.15,0x86f0e4],[-17,-8,2.4,3.6,7.9,1.6,0xff9ecb],
  [-3,-16.5,4.2,1.9,7.2,1.25,0xffc08a],[13.5,-14.5,3.2,2.3,7.7,1.55,0x8fe9ff],[17,6.5,2.2,2.9,7.5,1.3,0xff9385],
  [-8.5,-3.2,2.6,2.1,9.4,.85,0xc7adff],[11,1.2,1.7,2.5,9.2,.8,0xffd19c],[22,-17,2,2,9.6,.95,0xc0a4ff],[-24,14,2.2,2.8,8.6,1.2,0x9af3e2]
]
const arms=4,threads=9

// One mould for all of them. Every vertex only knows which part it belongs
// to, how far along it lies and how far across, and the shader does the rest.
function mould(){
  const at=[],part=[],index=[]
  function sheet(kind,nu,nv,seat){
    const start=at.length/3
    for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
      at.push(i/nu,j/nv,0);part.push(kind,seat)
      if(i&&j){
        const k=start+j*(nu+1)+i,l=k-nu-1
        index.push(l-1,l,k-1,l,k,k-1)
      }
    }
  }
  sheet(0,20,7,0)
  for(let i=0;i<arms;i++)sheet(1,2,7,(i+.5)/arms)
  for(let i=0;i<threads;i++)sheet(2,1,8,i/threads)
  sheet(3,1,1,0)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(at,3))
  g.setAttribute('part',new T.Float32BufferAttribute(part,2))
  g.setIndex(index)
  return g
}

export function moonJellies(parent){
  const rnd=random(90217),g=mould(),path=[]
  const material=new T.ShaderMaterial({
    uniforms:{tide:current.tide,visitor:current.visitor},transparent:true,depthWrite:false,side:T.DoubleSide,premultipliedAlpha:true,
    vertexShader:`
      attribute vec2 part; attribute vec4 path;
      uniform float tide; uniform vec3 visitor;
      varying vec3 seen; centroid varying vec3 hue; centroid varying vec4 body; centroid varying float greet;
      void main(){
        // A quick squeeze and a long rest. The rim follows the crown a little
        // late, and everything that trails below follows the rim.
        float beat=tide*.92+path.z,squeeze=pow(.5+.5*sin(beat),3.);
        float turn=path.z+tide*path.w,u=position.x,v=position.y,a=part.y*6.2832;
        vec3 p;
        if(part.x<.5){
          float b=v*1.83,late=pow(.5+.5*sin(beat-.75*v),3.);
          a=u*6.2832;
          float r=sin(b)*(1.-.2*late*v)*(1.+.035*sin(a*8.)*v*v);
          p=vec3(r*sin(a),.82*cos(b)*(1.+.13*squeeze)-.06*v*v*v*sin(a*8.),r*cos(a));
        }else if(part.x<1.5){
          float lag=beat-1.2-v*2.7,s=u*2.-1.;
          float wide=(.2*sin(3.1416*min(1.,.12+v*.9))+.02)*(1.+.3*sin(v*21.+beat));
          vec2 c=vec2(sin(a),cos(a));
          p=vec3(c.x*(.26+.1*v),.12-2.1*v,c.y*(.26+.1*v));
          p.xz+=vec2(c.y,-c.x)*s*wide+c*.12*s*s*sin(v*17.+beat*.7);
          p.xz+=v*vec2(.36*sin(lag),.3*cos(lag*.83));
          p.y+=.3*squeeze*v*(1.-.5*v);
        }else if(part.x<2.5){
          float lag=beat-.8-v*3.4+a;
          float r=.97*(1.-.2*pow(.5+.5*sin(beat-.75),3.))*(1.-.24*v);
          p=vec3(r*sin(a),-.22-(2.1+.7*sin(a*3.))*v,r*cos(a));
          p.xz+=v*vec2(.42*sin(lag),.36*cos(lag*.9));
          p.xz+=(u-.5)*.055*(1.-.6*v)*vec2(cos(a),-sin(a));
        }else p=vec3((position.xy-.5)*4.4,0.);
        vec4 seat=instanceMatrix[3];
        float size=length(instanceMatrix[0].xyz);
        seat.x+=path.x*sin(turn);seat.z+=path.y*cos(turn);
        seat.y+=.42*sin(tide*.31+path.z*2.)+size*.16*sin(beat-1.1);
        // Lean into the drift.
        vec2 way=normalize(vec2(path.x*cos(turn),-path.y*sin(turn)))*sign(path.w)*.2;
        if(part.x<2.5){
          p.xz+=way*p.y*(p.y>0.?1.:.72);
          p.y-=dot(way,p.xz)*.8;
          seat.xyz+=p*size;
        }
        vec4 mv=modelViewMatrix*vec4(seat.xyz,1.);
        if(part.x>2.5)mv.xy+=p.xy*size;
        seen=mv.xyz;hue=instanceColor;body=vec4(part.x,u,v,squeeze);
        greet=1.-smoothstep(3.,9.5,distance(visitor.xz,seat.xz));
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying vec3 seen; centroid varying vec3 hue; centroid varying vec4 body; centroid varying float greet;
      void main(){
        float u=body.y,v=body.z,light,cover=0.,away=length(seen);
        vec3 tone=hue;
        // The lamp inside burns up with each squeeze, and for a visitor.
        float lamp=.78+.34*body.w+.3*greet;
        if(body.x<.5){
          vec3 n=normalize(cross(dFdx(seen),dFdy(seen)));
          float facing=abs(dot(n,normalize(seen))),rim=pow(1.-facing,1.7);
          float spoke=abs(fract(u*16.)-.5)*2.,ribs=smoothstep(.72,1.,spoke)*smoothstep(.12,.45,v);
          vec2 cell=vec2(u*32.,v*9.);
          float freckle=1.-smoothstep(.14,.3,length((fract(cell)-.5)*vec2(1.,.8)));
          float hem=smoothstep(.9,.985,v);
          light=(.13+.5*rim+.17*ribs+.2*freckle*smoothstep(.3,.6,v)*(1.-hem)+.72*hem+.42*pow(1.-v,3.))*lamp;
          tone=mix(hue,vec3(1.,.94,.86),.24*freckle+.4*hem+.38*pow(1.-v,4.));
          cover=.1+.14*rim;
        }else if(body.x<1.5){
          float s=abs(u*2.-1.);
          light=(.13+.42*s*s+.12*sin(v*46.-u*5.))*(1.-smoothstep(.55,1.,v))*lamp;
          tone=mix(hue,vec3(1.,.9,.82),.3*s);
        }else if(body.x<2.5){
          float bead=smoothstep(.62,1.,sin(v*63.));
          light=(.17+.6*bead)*(1.-smoothstep(.5,1.,v))*lamp;
          tone=mix(hue,vec3(1.),.35*bead);
        }else{
          float r=length(vec2(u,v)-.5)*2.;
          light=(.27*exp(-7.*r*r)+.15*pow(max(0.,1.-r),2.))*lamp;
          tone=mix(vec3(1.,.8,.56),hue,smoothstep(0.,.45,r));
        }
        light*=smoothstep(1.2,3.6,away)*(1.-.5*smoothstep(40.,165.,away));
        cover*=smoothstep(1.2,3.6,away);
        gl_FragColor=vec4(tone,1.);
        #include <colorspace_fragment>
        gl_FragColor=vec4(gl_FragColor.rgb*max(0.,light),cover);
      }`
  })
  const jellies=new T.InstancedMesh(g,material,drifts.length),m=new T.Matrix4(),bounds=new T.Box3(),p=new T.Vector3()
  jellies.name='Pearlveil · lantern jellies'
  drifts.forEach(([x,z,rx,rz,rise,size,hue],i)=>{
    // Measure from the highest street below the oval.
    let y=0
    for(let k=0;k<12;k++)y=Math.max(y,elevation(pearl.x+x+rx*Math.sin(k*tau/12),pearl.z+z+rz*Math.cos(k*tau/12)))
    m.makeScale(size,size,size).setPosition(pearl.x+x,y+rise,pearl.z+z)
    jellies.setMatrixAt(i,m);jellies.setColorAt(i,rgb(hue))
    path.push(rx,rz,rnd()*tau,(i%2?-1:1)*(.055+.03*rnd()))
    for(const s of [-1,1])bounds.expandByPoint(p.set(pearl.x+x+s*(rx+2*size),y+rise+s*4*size,pearl.z+z+s*(rz+2*size)))
  })
  g.setAttribute('path',new T.InstancedBufferAttribute(new Float32Array(path),4))
  jellies.boundingSphere=bounds.getBoundingSphere(new T.Sphere())
  jellies.renderOrder=1
  parent.add(fixed(jellies))
  return jellies
}
