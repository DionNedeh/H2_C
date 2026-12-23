import * as T from 'three'
import {joint,mesh,texture,sweep,rgb,random} from './art.js'
import {localLights} from './lamplight.js'
import {v,tau} from './motion.js'
import {latitudes,profile,comb,velvet} from './groom.js'
import {spring,wander} from './springs.js'

// Nyx's face: the skull under the fur, and the rig that moves on it. Lids,
// gaze and pupils live in one shader, the mouth is one small sheet that is
// laid along the muzzle again whenever it moves, and the soft parts (cheeks,
// chin, brows, nose and whiskers) are joints.
const {smoothstep:smooth,clamp,lerp}=T.MathUtils

// Height, cheek half-width, back depth, brow depth, snout projection, muzzle width.
const shape=[
  [-.266,.013,.022,.034,.055,.147],[-.252,.129,.095,.137,.116,.157],
  [-.222,.223,.171,.206,.133,.171],[-.176,.312,.237,.261,.146,.177],
  [-.123,.381,.284,.29,.158,.157],[-.074,.408,.313,.308,.158,.138],
  [-.045,.406,.335,.317,.126,.118],[-.012,.395,.347,.33,.052,.095],
  [.029,.39,.356,.335,.016,.087],[.10,.377,.351,.33,.006,.094],
  [.18,.338,.306,.273,0,.12],[.267,.248,.213,.207,0,.12],
  [.325,.131,.129,.117,0,.12],[.346,.005,.011,.009,0,.12]
]
export function surface(x,y){
  const [r,,z,s,w]=profile(shape,y)
  return Math.sqrt(Math.max(0,1-(x/r)**2))*(z+s*Math.exp(-((x/w)**2)))
}
// The markings: a charcoal mask, a pale bib and a little colour in the cheeks.
function coatAt(x,y,front){
  const u=Math.abs(x),bridge=Math.exp(-((x/.13)**2))
  const line=-.097+.041*bridge+.041*(u/.4)**3+.004*Math.sin(u*55)
  const bib=(1-smooth(y-line,-.021,.029))*smooth(front,-.07,.42)
  const shade=smooth(y,.08,.28)*.56+(1-smooth(y,-.27,-.165))*.32
  const mask=Math.exp(-(((u-.18)/.15)**2+((y-.027)/.068)**2))*smooth(front,0,.5)
  const coat=rgb(0x2c293a).lerp(rgb(0x584f61),smooth(front,.04,.85)*.79)
    .lerp(rgb(0x221a2e),mask*.94).lerp(rgb(0x8d7780),bridge*smooth(front,.7,1)*(1-smooth(y,-.06,.016)))
  coat.lerp(rgb(0xc2a2a6).lerp(rgb(0xffdfc9),smooth(front,.21,1)),bib)
  const flush=Math.exp(-(((u-.235)/.078)**2+((y+.081)/.034)**2))
  coat.lerp(rgb(0xd38d95),flush*smooth(front,.31,.73)*.17)
  return coat.multiplyScalar(1-shade)
}
const lipHeight=u=>-.118+u*u*(.033-.016*u)-.009*Math.sin(3*Math.abs(u))

function skull(head){
  const part=mesh(head,latitudes(68,112,(t,a)=>{
    const y=-.266+t*.612,[r,back]=profile(shape,y)
    const x=r*Math.sin(a),front=Math.cos(a)
    return [v(x,y,front<0?front*back:surface(x,y)),coatAt(x,y,front)]
  }),velvet)
  comb(part,36700,421,(d,p)=>{
    const u=Math.abs(p.x)
    const tuft=.14*smooth(u,.18,.35)*Math.cos(64*p.y+9*u)
    d.set(Math.sign(p.x)*(.56+u),-.39+p.y*2.05+.19*Math.sin(u*4.83)+tuft,-.73)
    if(p.z<.09)return .042
    // Comb the nap short across the full travel of the lips. Long guard
    // hairs otherwise poke through the tongue as the mouth opens.
    if(u<.21&&p.y<-.045){
      const y=p.y-lipHeight(p.x/.156)
      const lip=(1-smooth(u,.15,.205))*smooth(y,-.071,-.047)*(1-smooth(y,.018,.036))
      return lerp(.009+u*.045,.002,lip)
    }
    if(p.y>-.055&&p.y<.106&&p.z>.165&&u>.04&&u<.348)return .005
    if(p.y<-.113)return .009+u*.045
    if(p.y<.112&&p.z>.2)return .009
    return .023
  })
}
// A soft pad under the skin with the markings of the skin above it. At rest
// it is sunk out of sight. Pushed forward, it swells out of the fur. Sink it
// straight in, not just backwards: the skin under his chin is nearly level,
// and the rim of the pad would come out there as soon as his jaw drops.
function pad(head,cx,cy,rx,ry,seed){
  const g=joint(head),at=v(),{sin,cos}=Math
  const inward=(x,y)=>v(surface(x+.004,y)-surface(x-.004,y),surface(x,y+.004)-surface(x,y-.004),-.008).normalize()
  const part=mesh(g,latitudes(9,26,(t,a)=>{
    const x=cx+rx*t*cos(a),y=cy+ry*t*sin(a),[r]=profile(shape,y)
    return [v(x,y,surface(x,y)).addScaledVector(inward(x,y),.0045+.013*t*t),coatAt(x,y,Math.sqrt(Math.max(0,1-(x/r)**2)))]
  }),velvet)
  comb(part,420,seed,(d,p)=>{
    d.set(Math.sign(p.x)*(.56+Math.abs(p.x)),-.39+p.y*2.05,-.73)
    return .0085
  })
  // Out along the skin, and a little up it.
  at.set(surface(cx-.01,cy)-surface(cx+.01,cy),surface(cx,cy-.01)-surface(cx,cy+.01),.02).normalize()
  return {g,out:at}
}

// The iris alone, painted flat. The shader sinks it behind the cornea.
function irisPaint(){
  const map=texture(512,(c,n)=>{
    const rnd=random(177),x=n/2,y=n/2,R=n*.47
    c.fillStyle='#170924';c.fillRect(0,0,n,n)
    const jewel=c.createLinearGradient(0,y-R,0,y+R)
    ;['#14082c','#331468','#7324c4','#c04cff','#ffc4ff'].forEach((col,i)=>jewel.addColorStop(i/4,col))
    c.fillStyle=jewel;c.beginPath();c.arc(x,y,R,0,tau);c.fill()
    // Fibres in two layers: long dark ones, then bright ones that fork.
    for(let j=0;j<520;j++){
      const a=tau*rnd(),far=R*(.62+.36*rnd()),near=R*(.2+.24*rnd()),bend=.1*(rnd()-.5)
      c.strokeStyle=j<190?'#1c04404a':rnd()>.36?'#f0b6ff44':'#ffe3ff36'
      c.lineWidth=j<190?3+5*rnd():.8+2.2*rnd()
      c.beginPath();c.moveTo(x+near*Math.cos(a),y+near*Math.sin(a))
      c.quadraticCurveTo(x+.6*far*Math.cos(a+bend),y+.6*far*Math.sin(a+bend),x+far*Math.cos(a),y+far*Math.sin(a));c.stroke()
    }
    // A warm collar round the pupil, and dust like stars further out.
    const collar=c.createRadialGradient(x,y,R*.18,x,y,R*.62)
    collar.addColorStop(0,'#ffb9786b');collar.addColorStop(.55,'#ff8fd03a');collar.addColorStop(1,'#ff8fd000')
    c.fillStyle=collar;c.beginPath();c.arc(x,y,R*.62,0,tau);c.fill()
    for(let j=0;j<120;j++){
      const a=tau*rnd(),r=R*(.5+.42*rnd())
      c.fillStyle=j%5?'#fec6ff80':'#fff2dcc0'
      c.beginPath();c.arc(x+Math.cos(a)*r,y+Math.sin(a)*r,1+3*rnd()*rnd(),0,tau);c.fill()
    }
  })
  map.anisotropy=4
  return map
}
// The outline of an open eye, from the inner corner at -1 to the outer at 1.
// `lid` holds how far it is open above and below the line where the lids
// meet, how far the upper lid slants, and how heavy its fold is.
const almond=u=>Math.max(0,1-u*u)**.68,line=u=>.005+.002*u-.003*u*u
const eyeCurves=`
  uniform vec4 lids[2],gaze[2];
  float almond(float u){return pow(max(0.,1.-u*u),.68);}
  float line(float u){return .005+.002*u-.003*u*u;}
  float under(float u,vec4 lid){return line(u)+almond(u)*(-.015-.016*lid.y);}
  float over(float u,vec4 lid){
    return max(line(u)+almond(u)*(-.015+.081*lid.x+.017*lid.z*u*min(1.,lid.x*2.)),under(u,lid)+.0002);
  }
`
const lin=hex=>{const c=rgb(hex);return `vec3(${[c.r,c.g,c.b].map(x=>x.toFixed(5))})`}

// Both eyes, their lids and lashes as one sheet. The lids are drawn as skin
// over the eyeball, so they fold, stretch and cast a shadow without moving a
// corner, and the iris is never squashed.
function makeEyes(head){
  const points=[],fits=[],index=[],cols=40,rows=14
  const bulge=(x,u,y)=>{
    const h=almond(u),e=clamp((y-line(u)+.031*h)/(.097*h+1e-6),0,1)
    return surface(x,y)+.0055+.01*h+.044*h*(e-e*e)
  }
  for(const s of [-1,1]){
    const first=points.length/3
    for(let i=0;i<=cols;i++)for(let j=0;j<=rows;j++){
      const u=2*i/cols-1,b=j/rows,h=almond(u),x=s*(.178+.121*u),y=line(u)+h*(-.044+.137*b)
      // The rim of the socket dives into the fur.
      const seat=(1-Math.abs(2*b-1)**7)*(1-Math.abs(u)**18)
      points.push(x,y,lerp(surface(x,y)-.003,bulge(x,u,y),seat))
      fits.push(0,0,0,0,0,0,0)
      if(i&&j){
        const k=first+i*(rows+1)+j,l=k-rows-1
        s>0?index.push(l-1,k-1,k,l-1,k,l):index.push(l-1,k,k-1,l-1,l,k)
      }
    }
    // Lashes ride on the edge of the upper lid. Their depth is a cubic in the
    // height of the edge, so they stay on the skin wherever the lid stops.
    const start=points.length/3,span=72
    for(let i=0;i<=span;i++){
      const u=2*i/span-1,h=almond(u),wing=smooth(u,.62,1),x=s*(.178+.121*u)
      const split=u>.2?1-.3*smooth(u,.2,.5)*(1-wing)*(.5+.5*Math.cos(i*tau/6)):1
      for(let j=0;j<3;j++){
        const f=j/2,reach=j===1?.5:split*f
        const px=x+s*reach*(.009*h+.034*wing),py=reach*(.0145*h*(1+.18*u)+.024*wing)
        const lift=y=>j?lerp(bulge(x,u,y),surface(px,y+py)+.0075+.004*h,f)+.0045*h*Math.sin(f*Math.PI*.75):bulge(x,u,y)+.0012
        const at=[-.025,.012,.049,.086].map(lift)
        // Divided differences at four even heights.
        const d1=at.map((z,k)=>k?(z-at[k-1])/.037:z),d2=(d1[2]-d1[1])/.074,d3=((d1[3]-d1[2])/.074-d2)/.111
        const out=py-(j?0:.0016),edge=line(u)+.066*h,k=edge+.025
        points.push(px,edge+out,at[0]+k*(d1[1]+(k-.037)*(d2+(k-.074)*d3)))
        fits.push(at[0],d1[1],d2,d3,1+f,u,out)
        if(i&&j){
          const k=start+3*i+j
          s>0?index.push(k-4,k-1,k,k-4,k,k-3):index.push(k-4,k,k-1,k-4,k-3,k)
        }
      }
    }
  }
  const g=new T.BufferGeometry(),fit=new T.InterleavedBuffer(new Float32Array(fits),7)
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('fit',new T.InterleavedBufferAttribute(fit,4,0))
  g.setAttribute('lash',new T.InterleavedBufferAttribute(fit,3,4))
  g.setIndex(index);g.computeVertexNormals()
  const uniforms={iris:{value:irisPaint()},lids:{value:[new T.Vector4(1,1,0,0),new T.Vector4(1,1,0,0)]},
    gaze:{value:[new T.Vector4(0,0,.3,0),new T.Vector4(0,0,.3,0)]}}
  const material=new T.MeshLambertMaterial()
  material.onBeforeCompile=shader=>{
    localLights(shader)
    Object.assign(shader.uniforms,uniforms)
    shader.vertexShader='attribute vec4 fit;attribute vec3 lash;varying vec3 eyeAt,eyeView;varying float vLash;'+eyeCurves
      +shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vLash=lash.x;
      if(lash.x>.5){
        float edge=over(lash.y,lids[position.x>0.?1:0]),k=edge+.025;
        transformed.y=edge+lash.z;
        transformed.z=fit.x+k*(fit.y+(k-.037)*(fit.z+(k-.074)*fit.w));
      }
      eyeAt=transformed;
      eyeView=(inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz-transformed;`)
    shader.fragmentShader='uniform sampler2D iris;varying vec3 eyeAt,eyeView;varying float vLash;'+eyeCurves
      +shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      int who=eyeAt.x>0.?1:0;
      vec4 lid=lids[who],look=gaze[who];
      float side=eyeAt.x>0.?1.:-1.,u=(abs(eyeAt.x)-.178)/.121,h=almond(u);
      float top=over(u,lid),low=under(u,lid),y=eyeAt.y,soft=fwidth(y)*.8+1e-5;
      vec3 ink=${lin(0x14091b)};
      // How much of this fragment is painted, and not lit like skin.
      float paint=1.;
      vec3 picture=mix(ink,${lin(0x3b2150)},clamp(vLash-1.,0.,1.)*.8);
      if(vLash<.5){
        vec2 q=vec2(eyeAt.x-side*.173,y-.002);
        vec3 eye=normalize(eyeView);
        // Look through the cornea at an iris that lies a little behind it.
        vec2 p=(q-look.xy-eye.xy/max(eye.z,.42)*.0095)/.0565;
        float r=length(p),fine=fwidth(r)+1e-4;
        float rise=clamp((y-line(u)+.031*h)/(.097*h+1e-5),0.,1.);
        vec3 white=mix(${lin(0xfff4f8)},${lin(0xc9a5c4)},smoothstep(.35,1.,rise));
        white=mix(white,${lin(0x9d7fa6)},pow(abs(u),3.)*.75);
        white=mix(white,${lin(0xc4748a)},(1.-smoothstep(-.985,-.86,u))*.8);
        white*=mix(.5,1.,smoothstep(.98,1.24,r));
        vec3 gem=texture2D(iris,p*.47+.5).rgb;
        gem*=mix(1.,.2,smoothstep(.8,.99,r));
        // Light from the upper left gathers in a crescent on the far side.
        float far=dot(p,vec2(.42,-.907));
        float pool=smoothstep(.2,.86,far)*(1.-smoothstep(.8,.96,r))*smoothstep(.36,.74,r);
        gem+=pool*(.55*vec3(1.,.36,.86)+.4*vec3(1.,.72,.5)*smoothstep(.72,.9,far));
        // A slit in bright light, nearly round in wonder.
        float slim=mix(.17,.6,look.z),tall=mix(.76,.86,look.z);
        float slit=abs(p.x)/slim-1.+p.y*p.y/(tall*tall),thin=fwidth(slit)+1e-4;
        gem*=mix(.38,1.,smoothstep(0.,.85,slit));
        gem=mix(${lin(0x07020f)},gem,smoothstep(-thin,thin,slit));
        picture=mix(gem,white,smoothstep(1.-fine,1.+fine,r));
        // The lid and its lashes shade the ball, more so as they come down.
        float shade=smoothstep(-.002,.013+.019*h,top-y);
        picture*=mix(vec3(.26,.17,.36),vec3(1.),shade);
        // Reflections stay on the wet surface and hardly follow the gaze.
        vec2 g=(q-look.xy*.45)/.0565;
        float sky=(1.-smoothstep(.5,.98,length((g-vec2(-.04,.5))/vec2(1.,.44))))*step(r,1.);
        picture+=sky*vec3(.05,.055,.15)*shade;
        float sharp=fwidth(g.x)+.01;
        float window=1.-smoothstep(.165-sharp,.165+sharp,length((g-vec2(-.34,.27))*vec2(1.,.86)));
        float haze=exp(-12.*dot(g-vec2(-.34,.27),g-vec2(-.34,.27)));
        float moon=(1.-smoothstep(.1-sharp,.1+sharp,length(g-vec2(.4,-.36))))
          *smoothstep(.085-sharp,.085+sharp,length(g-vec2(.35,-.31)));
        picture+=haze*vec3(.24,.17,.36);
        picture=mix(picture,vec3(1.,.985,1.),window);
        picture=mix(picture,vec3(1.,.84,.68),moon*.85);
        // Tears lie along the lower lid.
        float wet=(y-low-.0021)/.0013;
        picture+=exp(-wet*wet)*h*vec3(.42,.38,.46)*(1.-smoothstep(.2,1.,abs(u-.18)));
        float open=smoothstep(-soft,soft,top-y)*smoothstep(-soft,soft,y-low);
        // Skin. Dusky violet by the lashes, charcoal where it meets the mask.
        float above=y-top,fold=(above-.0125*h-.001)/(.0021+.001*h);
        vec3 skin=mix(${lin(0x57386f)},${lin(0x2a2136)},smoothstep(.0,.034,above));
        skin*=1.-.62*exp(-fold*fold)*smoothstep(.2,.75,lid.x)*(1.+lid.w);
        float below=low-y;
        if(below>0.)skin=mix(${lin(0x4a3448)},${lin(0x2b2236)},smoothstep(.002,.02,below));
        diffuseColor.rgb=skin;
        // Liner above, thicker towards the outer corner. A pink rim below.
        float liner=.0016+h*(.0024+.0022*smoothstep(-.4,.9,u));
        float dark=smoothstep(-soft,soft,above)*smoothstep(-soft,soft,liner-above);
        float rim=smoothstep(-soft,soft,below)*smoothstep(-soft,soft,.0027*h+.0004-below);
        picture=mix(picture,ink,dark);
        picture=mix(picture,mix(${lin(0xe0a3b6)},${lin(0x5b3954)},smoothstep(.3,1.,abs(u))),rim*.9);
        paint=max(open,max(dark,rim*.9));
        paint*=1.-smoothstep(.99,1.02,abs(u));
      }`).replace('#include <opaque_fragment>',`
      #include <opaque_fragment>
      gl_FragColor.rgb=mix(gl_FragColor.rgb,picture,paint);`)
  }
  const eyes=mesh(head,g,material)
  eyes.name='Nyx eyes';eyes.receiveShadow=true;eyes.frustumCulled=false
  eyes.userData.dynamic=true
  return {lids:uniforms.lids.value,gaze:uniforms.gaze.value}
}

// The mouth follows the muzzle. Measure the muzzle once, so that a smile
// costs a few additions and no surface sampling.
function makeMouth(head){
  const across=49,up=25,x0=-.216,y0=-.2,step=.009,map=new Float32Array(across*up)
  for(let j=0;j<up;j++)for(let i=0;i<across;i++)map[j*across+i]=surface(x0+i*step,y0+j*step)
  function relief(x,y){
    const a=clamp((x-x0)/step,0,across-1.001),b=clamp((y-y0)/step,0,up-1.001),i=Math.floor(a),j=Math.floor(b)
    const k=j*across+i,f=a-i,low=map[k]+f*(map[k+1]-map[k]),high=map[k+across]+f*(map[k+across+1]-map[k+across])
    return low+(b-j)*(high-low)
  }
  const now={left:0,right:0,wide:0,open:0,round:0,press:0},last={left:9}
  // The line between the lips. It keeps the curl it always had at rest.
  const lipX=u=>.156*u*(1+now.wide-.46*now.round)
  function lipY(u){
    const a=Math.abs(u),corner=u<0?now.right:now.left,mid=1-a*a
    return lipHeight(u)+corner*(.034*a*a-.0065*mid)+now.press*(.0042*mid-.007*a*a)+.003*now.round*mid
  }
  const cols=34,dark=rgb(0x291326),sheen=rgb(0x4d2a48)
  const lineAt=new Float32Array((cols+1)*12),lineInk=[],lineIndex=[]
  for(let i=0;i<=cols;i++)for(let j=0;j<4;j++){
    lineInk.push(...(j===1?sheen:dark).toArray())
    if(i&&j){const k=4*i+j;lineIndex.push(k-5,k,k-1,k-5,k-4,k)}
  }
  const dynamic=(array,colors,index)=>{
    const g=new T.BufferGeometry(),points=new T.BufferAttribute(array,3).setUsage(T.DynamicDrawUsage)
    g.setAttribute('position',points);g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(index)
    return [g,points]
  }
  const material=new T.MeshBasicMaterial({vertexColors:true})
  const [smileShape,smilePoints]=dynamic(lineAt,lineInk,lineIndex)
  const smile=mesh(head,smileShape,material)
  smile.name='Nyx smile'
  // Inside: a dark roof, a warm tongue, the lower lip and two small fangs.
  const inner=26,rows=[0,.2,.5,.66,.86,1],tones=[0x1d0c1c,0x2a1022,0x451a2f,0xa04a5c,0xdf8f95,0x321628].map(rgb)
  const mouthAt=new Float32Array(((inner+1)*rows.length+6)*3),mouthInk=[],mouthIndex=[]
  for(let i=0;i<=inner;i++)for(let j=0;j<rows.length;j++){
    mouthInk.push(...tones[j].toArray())
    if(i&&j){const k=i*rows.length+j,l=k-rows.length;mouthIndex.push(l-1,k,k-1,l-1,l,k)}
  }
  const fangs=(inner+1)*rows.length,ivory=rgb(0xfff1e3)
  for(let i=0;i<6;i++)mouthInk.push(...(i%3===2?ivory.clone().multiplyScalar(.82):ivory).toArray())
  mouthIndex.push(fangs,fangs+2,fangs+1,fangs+3,fangs+5,fangs+4)
  const [mouthShape,mouthPoints]=dynamic(mouthAt,mouthInk,mouthIndex)
  // The same sheet speaks and gasps. Only his own lines go by the name of his voice.
  const [voice,gasp]=['Nyx voice','Nyx gasp'].map(name=>{
    const lip=mesh(head,mouthShape,material)
    lip.name=name;lip.visible=false
    return lip
  })
  for(const part of [smile,voice,gasp]){part.userData.dynamic=true;part.frustumCulled=false}
  function lay(){
    for(let i=0;i<=cols;i++){
      const u=i/cols*2-1,x=lipX(u),y=lipY(u),z=relief(x,y)+.0028
      const w=(.0005+.0039*Math.sin(i*Math.PI/cols)**.43)*(1+.28*now.press-.12*now.open)
      for(let j=0;j<4;j++){
        const f=1-j*2/3,k=3*(4*i+j)
        lineAt[k]=x;lineAt[k+1]=y+w*f;lineAt[k+2]=z+(j===1||j===2?w*.8:-.0012)
      }
    }
    smilePoints.needsUpdate=true
    if(!voice.visible&&!gasp.visible)return
    const span=.65*(1+.16*now.wide-.12*now.round),deep=.046*now.open
    const drop=n=>deep*Math.max(0,1-n*n)**(1-.42*now.round)
    let k=0
    for(let i=0;i<=inner;i++){
      const n=i/inner*2-1,u=n*span,x=lipX(u),y=lipY(u),d=drop(n)
      for(let j=0;j<rows.length;j++){
        const py=y-d*rows[j]
        mouthAt[k++]=x;mouthAt[k++]=py;mouthAt[k++]=relief(x,py)+.0042
      }
    }
    for(const s of [-1,1]){
      const u=s*.52*span,long=Math.min(.0125,.62*drop(.52))*(1-.85*now.round)
      for(let i=0;i<3;i++){
        const x=lipX(u)+(i===2?-s*.001:(i-.5)*.0092),py=lipY(u)-(i===2?long:0)
        mouthAt[k++]=x;mouthAt[k++]=py;mouthAt[k++]=relief(x,py)+.0056
      }
    }
    mouthPoints.needsUpdate=true
  }
  return Object.assign(speaking=>{
    voice.visible=speaking;gasp.visible=!speaking&&now.open>.02
    let moved=voice.visible!==last.voice
    for(const key in now)if(Math.abs(now[key]-last[key])>.0015)moved=true
    if(!moved&&last.left!==9)return
    Object.assign(last,now);last.voice=voice.visible
    lay()
  },{now})
}

function makeNose(head){
  const leather=new T.MeshStandardMaterial({color:0x1b121f,roughness:.33})
  const nose=joint(head,0,-.041,.461)
  const form=new T.SphereGeometry(1,32,18),pos=form.attributes.position
  for(let i=0;i<pos.count;i++)pos.setX(i,pos.getX(i)*(1+pos.getY(i)*.36))
  form.computeVertexNormals()
  mesh(nose,form,leather,0,0,0,.048,.033,.035)
  mesh(nose,'bud',0x9b7486,-.013,.022,.027,.012,.003,.002)
  mesh(nose,'bud',0x5a4058,.017,.017,.029,.006,.002,.002)
  for(const s of [-1,1])mesh(nose,'bud',0x0c0712,s*.026,.001,.029,.012,.008,.006).rotation.z=s*.48
  // A tiny philtrum gives the muzzle volume below the nose.
  const foot=lipHeight(0)
  mesh(head,sweep([v(0,-.061,.467),v(0,-.079,surface(0,-.079)+.001),
    v(0,-.104,surface(0,-.104)+.001),v(0,foot,surface(0,foot)+.0028)],[.0021,.00185,.0011,.0001],
    .76,6,12,t=>rgb(0x7e565c).lerp(rgb(0x9e7274),t)),velvet)
  return nose
}
// Tactile hairs, finer than a stitch, pale only where they catch the light.
// They hang on two joints so that he can sweep them forward.
function makeWhiskers(head,s){
  const g=joint(head,s*.105,-.084,surface(.105,-.084)),rnd=random(s<0?611:617)
  const hair=(from,out,rise,back,width,sides=4)=>{
    const p=(f,sag)=>v(from[0]+s*out*f-g.position.x,from[1]+rise*f+sag-g.position.y,from[2]-back*f**1.5-g.position.z)
    mesh(g,sweep([p(0,0),p(.33,.006),p(.68,.004),p(1,-.012)],[width*.8,width,width*.55,.00004],.8,sides,13,
      t=>rgb(0x57404f).lerp(rgb(0xf0d3d8),smooth(t,.1,.9))),velvet)
  }
  for(let j=0;j<6;j++){
    const x=s*(.086+j*.0165),y=-.088-.014*(j%2)+.004*j,z=surface(x,y)+.002
    mesh(head,'bud',0x5a3d47,x,y,z,.0031,.0025,.0031)
    hair([x,y,z],.17+.075*rnd()-.012*j,.052-.03*j%.05-.026*(j%2)+.012*rnd(),.07+.035*rnd(),.00094-.00005*j)
  }
  return g
}

export function visage(head,makeBrow){
  skull(head)
  const nose=makeNose(head),eyes=makeEyes(head),mouth=makeMouth(head),chin=pad(head,0,-.196,.096,.04,871)
  const sides=[-1,1].map(s=>{
    // A brow rises over the forehead from the middle of the skull, and tips
    // about its own middle.
    const lift=joint(head),tilt=joint(lift,s*.17,.115,0)
    makeBrow(joint(tilt,-s*.17,-.115,0),s)
    return {s,lift,tilt,cheek:pad(head,s*.214,-.066,.092,.05,866+s),whiskers:makeWhiskers(head,s),
      upper:spring(s<0?36:33,.66),lower:spring(26,.8),slant:spring(21,.7),raise:spring(s<0?17:15.5,.5),knit:spring(20,.58),
      puff:spring(19,.55),fan:spring(s<0?21:18,.4),corner:spring(s<0?18:16.5,.62)}
  })
  const lookX=spring(47,.82),lookY=spring(43,.86),pupil=spring(8.5,.75),width=spring(19,.7),press=spring(18,.75),
    gape=spring(17,.6),pout=spring(24,.8),sniffing=spring(26,.6)
  const between=(k,seed)=>.5+.5*wander(k,seed)
  // Eyelids drop fast, rest a moment and come up slowly.
  const shut=a=>smooth(a,0,.062)*(1-smooth(a,.084,.27))
  function blinking(t,slow){
    let b=0
    for(let k=Math.floor(t/3.3)-1,end=k+2;k<=end;k++){
      const a=(t-3.3*k-2.1*between(k,61))/slow
      b=Math.max(b,shut(a),wander(k,62)>.42?shut(a-.33):0)
    }
    return b
  }
  // Eyes jump and hold. Each hold lasts a little over a second and most of
  // them come back to where he was looking.
  const glance=(k,seed)=>wander(k,74)<-.05?0:wander(k,seed)
  function dart(t,seed){
    const k=Math.floor(t/1.25),since=t/1.25-k
    return glance(since<.62*between(k,71)?k-1:k,seed)+.075*wander(Math.floor(t*3.1+.4*between(k,75)),seed+5)
  }
  let first=true
  function expression(dt,t,cue){
    const {focus,lean,fly,drift,turn,pose,attend=0,lookUp=0,working=0,syllable=0,
      smile=0,wonder=0,effort=0,sleepy=0,wince=0,gazeX=0,gazeY=0}=cue
    const reset=first,talking=syllable>.02;first=false
    dt=Math.min(dt,.1)
    // Look where he is told, and let the eyes wander only when he is not.
    const free=drift*(1-.75*Math.max(focus,wonder,Math.abs(gazeX)))*(1-.8*sleepy)
    const x=lookX(clamp(.035*gazeX-.022*pose+.024*turn+.026*attend+.025*free*dart(t,72),-.039,.039),dt,reset)
    const y=lookY(clamp(.024*gazeY+.03*lookUp-.011*working-.008*sleepy+.004*wonder+.012*free*dart(t,81),-.023,.027),dt,reset)
    const wide=pupil(clamp(.26+.62*wonder-.14*focus-.12*effort+.16*sleepy+.045*wander(t*.45,83)+.09*smile,.04,1),dt,reset)
    const mood=drift*wander(t*.23,91),calm=drift*(1-Math.max(smile,effort,wince))
    // Three quick breaths through the nose, now and then.
    const k=Math.floor(t/4.7),a=t-4.7*k-2.6*between(k,64),keen=Math.max(drift,.6*wonder)
    const sniff=wander(k,65)>-.15&&a>0&&a<.62?Math.max(0,Math.sin(a*30.4))*keen:0
    const twitch=sniffing(sniff,dt,reset)
    for(let i=0;i<2;i++){
      const o=sides[i],{s}=o,lid=eyes.lids[i],look=eyes.gaze[i]
      const smirk=s<0?.62*smile+.2*smile*smile:smile,hurt=wince*(s<0?.72:1)
      const b=blinking(t-.011*i,1+1.5*sleepy)*(1-.72*wonder)
      const open=o.upper(clamp(.93-.055*drift-.17*focus-.115*lean+.105*fly+s*.03*drift+.11*lookUp-.053*working
        +.29*wonder-.25*effort-.5*sleepy*(1+.12*s)-.72*hurt-.13*smirk+(y>0?4.2:7)*y,.07,1.27),dt,reset)
      const under=o.lower(clamp(1-.95*smirk-.7*effort-1.5*hurt-.3*focus+.25*wonder-.5*sleepy-5*y,-.85,1.3),dt,reset)
      // The ball never blinks on its own: the cheek and brow squeeze with it.
      lid.set(clamp(open,0,1.3)*(1-b),clamp(under,-1,1.35)*(1-.22*b),
        clamp(o.slant(.7*effort+.42*focus+.5*hurt-.42*wonder-.45*sleepy+.12*smirk,dt,reset),-1,1),.35*sleepy)
      look.set(clamp(x-s*.0022*(1+focus),-.041,.041),y,clamp(wide,0,1),0)
      const raise=o.raise(-.006*s*drift+.0055*drift*wander(t*.6,93+i)+.016*fly-.023*focus+.011*pose*s+.026*lookUp+s*.008*attend
        +(s>0?.034:.026)*wonder-.019*effort-.022*hurt+.014*smile*(s>0?1:.1)-.006*sleepy+.007*syllable*(s>0?1:.5)+.004*mood*s,dt,reset)
      const knit=o.knit(.114*focus-.049*pose+.026*working+.21*effort+.17*hurt-.13*wonder-.12*sleepy-.03*smile,dt,reset)
      o.lift.rotation.x=-clamp(raise-.009*b,-.045,.062)/.29
      o.tilt.rotation.z=s*clamp(knit,-.3,.4)
      o.tilt.position.x=s*(.17-.011*clamp(effort+.5*focus+.6*hurt,0,1.2))
      const full=clamp(o.puff(.0125*smirk+.012*hurt+.005*effort+.0026*syllable,dt,reset)+.0052*b,-.002,.019)
      o.cheek.g.position.copy(o.cheek.out).multiplyScalar(full);o.cheek.g.position.y+=.62*full
      const fan=o.fan(.2*smirk+.13*wonder-.17*effort-.12*hurt+.3*twitch+.05*syllable+.035*drift*wander(t*.9,96+i),dt,reset)
      o.whiskers.rotation.set(0,-s*clamp(.9*fan*(wonder+.4),-.3,.4),s*clamp(fan,-.35,.45))
      const now=mouth.now,corner=o.corner(clamp(smirk-.72*effort+.3*hurt-.24*sleepy-.62*wonder+.11*calm*wander(t*.31,98+i),-1,1.1),dt,reset)
      if(s<0)now.right=corner;else now.left=corner
    }
    nose.position.y=-.041+.0044*twitch+.0012*drift*wander(t*1.7,67)+.0016*Math.max(mouth.now.left,mouth.now.right)
    nose.rotation.set(-.1*twitch,0,.05*wander(k,66)*twitch)
    nose.scale.set(1+.05*twitch,1-.045*twitch,1)
    // Shapes for his words: open vowels, wide ones and round ones, in no
    // order that repeats. How far it opens comes with the sound itself. The
    // same mouth yawns when he is sleepy, and a yawn has one shape only.
    const beat=t*6.7,vowel=wander(beat,85),lips=wander(beat+.4,86)
    const grin=smooth(smile,.72,1),awe=smooth(wonder,.3,1)
    const now=mouth.now,idle=gape(.78*awe+.42*grin+.24*wince,dt,reset),said=syllable*(.93+.14*vowel)
    now.wide=width(clamp(.12*smile+.07*effort+.2*wince-.05*sleepy+(talking?.15*lips*(1-sleepy):0),-.2,.3),dt,reset)
    now.round=clamp(pout(clamp(.85*awe+(talking?lerp(Math.max(0,-lips)*.8,.7,sleepy):0),0,1),dt,reset),0,1)
    now.press=clamp(press(effort+.45*wince+.25*focus,dt,reset),0,1.1)*(1-Math.min(1,syllable*2))
    now.open=clamp(Math.max(said,idle),0,1.08)
    mouth(talking)
    const jaw=now.open
    chin.g.position.set(0,-.012*jaw,.0135*jaw+.004*clamp(now.press,0,1))
  }
  // For the tests, which look at the muscles and not at the pixels.
  head.userData.face={lids:eyes.lids,gaze:eyes.gaze,mouth:mouth.now,sides,nose,chin:chin.g}
  return expression
}
