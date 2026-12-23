import * as T from 'three'
import {fixed,pointScale} from './rendering.js'
import {random,rgb} from './art.js'
import {tau} from './motion.js'
import {roomState} from './roomlight.js'

// Everything in a room that is lighter than air, in one draw per room:
// steam curls and thins, embers rise and cool, bubbles wobble up to the
// surface, and dust only shows where a moonbeam crosses it. The paths are
// closed loops of the clock, so nothing here needs a step or a memory.
const STEAM=0,EMBER=1,BUBBLE=2,DUST=3
let airMaterial
function material(){
  return airMaterial??=new T.ShaderMaterial({
    uniforms:{...roomState,pointScale},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec4 path;attribute vec3 dye;attribute float kind;
      uniform float time,pointScale;
      varying vec3 tint;varying vec3 look;
      void main(){
        vec3 p=position;
        float span=path.x,size=path.y,seed=path.z,fade=1.;
        float u=fract(time*path.w+seed);
        if(kind<.5){
          float a=seed*40.+time*.9+u*5.;
          p.y+=span*u;
          p.xz+=vec2(sin(a),cos(a*.8))*span*.17*u*(1.+.4*sin(time*.37+seed*9.));
          size*=.34+.95*u;fade=smoothstep(0.,.16,u)*pow(1.-u,1.4)*.21;
        }else if(kind<1.5){
          float a=seed*50.+time*2.3;
          p.y+=span*u;p.xz+=vec2(.05,.16)*vec2(sin(a),cos(a*.63+seed*20.))*(.3+u);
          size*=1.-.6*u;fade=smoothstep(0.,.05,u)*(1.-u*u)*(1.1+.5*sin(time*7.+seed*60.));
        }else if(kind<2.5){
          p.y+=span*u;p.x+=.012*sin(time*3.+seed*30.);
          size*=.5+.5*u;fade=smoothstep(0.,.1,u)*(1.-smoothstep(.93,1.,u));
        }else{
          float a=seed*60.+time*.21;
          p+=vec3(.5*sin(a),.32*sin(a*.7+seed*8.),.5*cos(a*.83));
          float k=(p.z+6.73)/18.;
          float beam=1.-smoothstep(1.2,2.2,length(vec2(p.x-5.*k,p.y+14.*k-3.5)));
          float j=(p.x+6.6)/5.;
          vec2 port=vec2(p.z-18.*j,p.y+14.*j-3.62);port.x=min(abs(port.x+4.94),abs(port.x-4.94));
          beam=max(beam,.8*(1.-smoothstep(.5,1.,length(port))));
          fade=beam*(.35+.65*pow(.5+.5*sin(time*.9+seed*90.),2.));
        }
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(size*projectionMatrix[1][1]*540.*pointScale/max(.1,-mv.z),1.,220.);
        // A puff right before the lens would only fog the picture.
        fade*=smoothstep(.5,1.7,-mv.z);
        tint=dye*fade;look=vec3(kind,seed,u);
      }`,
    fragmentShader:`
      uniform sampler2D clouds;
      varying vec3 tint;varying vec3 look;
      void main(){
        vec2 q=gl_PointCoord*2.-1.;
        float d=length(q),a;
        if(look.x<.5){
          float c=cos(look.y*30.+look.z*1.7),s=sin(look.y*30.+look.z*1.7);
          float curl=texture2D(clouds,mat2(c,-s,s,c)*q*.13+look.y).r;
          a=(1.-smoothstep(.1,1.,d))*smoothstep(.3,.68,curl+.16*(1.-d));
        }else if(look.x<1.5)a=1.-smoothstep(.0,1.,d);
        else if(look.x<2.5){
          a=smoothstep(.5,.9,d)*(1.-smoothstep(.9,1.,d))*.55+.1*(1.-smoothstep(.85,1.,d));
          a+=1.3*(1.-smoothstep(.0,.26,length(q-vec2(-.36,-.38))));
        }else a=1.-smoothstep(.05,1.,d);
        gl_FragColor=vec4(tint*a,1.);
        #include <colorspace_fragment>
      }`
  })
}
export function vapour(root,seed=3301){
  const rnd=random(seed),at=[],path=[],dye=[],kind=[]
  const one=(k,x,y,z,span,size,rate,color,seed=rnd())=>{
    at.push(x,y,z);path.push(span,size,seed,rate);dye.push(...rgb(color).toArray());kind.push(k)
  }
  return {
    steam(x,y,z,height,size,color,n=9){for(let i=0;i<n;i++)one(STEAM,x+.03*(rnd()-.5),y,z+.03*(rnd()-.5),height*(.8+.4*rnd()),size,.24+.05*rnd(),color,(i+.6*rnd())/n)},
    embers(x,y,z,wide,height,n){for(let i=0;i<n;i++)one(EMBER,x,y,z+wide*(rnd()-.5),height*(.5+.6*rnd()),.022+.02*rnd(),.16+.2*rnd(),i%3?0xff8b32:0xffd27a)},
    bubbles(x,y,z,r,height,color,n=7){for(let i=0;i<n;i++){const a=rnd()*tau,q=r*Math.sqrt(rnd());one(BUBBLE,x+q*Math.sin(a),y,z+q*Math.cos(a),height,.028+.05*r*4*rnd(),.3+.3*rnd(),color)}},
    dust(color,n=150){for(let i=0;i<n;i++){
      // Start inside one of the beams rather than anywhere in the room.
      const k=.1+.3*rnd(),u=2.6*(rnd()-.5)
      one(DUST,5*k+u,Math.max(.3,3.5+2.4*(rnd()-.5)-14*(k-.13)),-6.73+18*k,0,.012+.02*rnd()**2,0,color)
    }},
    flush(name='Room · air'){
      if(!at.length)return null
      const g=new T.BufferGeometry()
      for(const [key,list,size] of [['position',at,3],['path',path,4],['dye',dye,3],['kind',kind,1]])
        g.setAttribute(key,new T.Float32BufferAttribute(list,size))
      g.computeBoundingSphere();g.boundingSphere.radius+=1.4
      const m=new T.Points(g,material())
      m.name=name;m.renderOrder=4
      root.add(fixed(m))
      return m
    }
  }
}

// Somebody small sleeps by every hearth. The body swells with a slow breath,
// an ear answers the fire now and then, and the tail keeps the nose warm.
export function sleeper(put,coat,cushion){
  const at=put.at(-6.17,0,2.74,1.18),pale=0xfff0dc,dark=0x3a2036
  const tone=k=>rgb(coat).multiplyScalar(k)
  at('orb',cushion,0,.075,0,.47,.085,.4);at('band',0xe9b468,0,.08,0,.46,.39,.12,Math.PI/2)
  for(let i=0;i<4;i++){const a=i*tau/4+.78;at('bud',0xe9b468,.43*Math.sin(a),.08,.37*Math.cos(a),.035)}
  const breath=at.swell(0,.1,0,{rate:1.7,amount:.028})
  breath('orb',coat,.03,.235,-.03,.31,.16,.24);breath('orb',coat,.2,.235,.02,.16,.145,.18);breath('orb',tone(.86),-.14,.235,-.05,.15,.13,.17)
  breath('orb',pale,-.03,.19,.14,.16,.08,.09)
  // Head on its paws, eyes shut in two short lashes.
  const head=at.swell(-.2,.13,.13,{rate:1.7,amount:.012,phase:-.7})
  head('orb',coat,-.2,.235,.15,.125,.105,.115);head('orb',pale,-.25,.205,.22,.06,.045,.055);head('bud',0xe07a7a,-.275,.222,.268,.014,.01,.01)
  for(const [x,z,y] of [[-.275,.185,.262],[-.18,.262,.258]])head('arc',dark,x,y,z,.022,.018,.022,.3,-.55,Math.PI)
  for(const [i,[x,z]] of [[-.255,.075],[-.115,.125]].entries()){
    const ear=at.swing(x,.31,z,{axis:[.6,0,1],rate:i?.71:.53,amount:.13,phase:i*2})
    ear('cone',coat,x,.345,z,.045,.1,.03,-.12,-.5,i?-.25:.3);ear('cone',0xf0a9a4,x-.006,.34,z+.012,.026,.07,.02,-.12,-.5,i?-.25:.3)
  }
  for(const s of [0,1])at('orb',pale,-.29+.13*s,.14,.24+.05*s,.05,.032,.06)
  // The tail comes round the front and ends in a pale tip.
  for(let i=0;i<11;i++){
    const u=i/10,a=1.2+2.35*u,r=.335-.03*u
    at('bud',u>.78?pale:tone(1-.12*(i%2)),r*Math.sin(a)*1.02+.03,.155+.02*Math.sin(u*3),r*Math.cos(a)*-.86+.0,.075+.035*Math.sin(u*Math.PI),.062+.03*Math.sin(u*Math.PI),.07+.03*Math.sin(u*Math.PI))
  }
}
