import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {joint,sweep,rgb,random,texture} from './art.js'
import {latitudes,profile} from './groom.js'
import {localLights} from './lamplight.js'
import {pointScale} from './rendering.js'
import {jointIndices} from './rig-batches.js'
import {v,tau} from './motion.js'

const smooth=T.MathUtils.smoothstep
// Station along the backbone, half-width, half-height and height of the keel.
// The pleats, mouth, irises and luminous constellations share this surface.
// The tail stock is part of the same skin, right up to the flukes.
const form=[
  [-3.236,.002,.002,.04],[-3.16,.066,.07,.04],[-2.95,.086,.092,.04],[-2.5,.099,.108,.042],
  [-2.053,.123,.132,.046],[-1.673,.171,.186,.059],[-1.223,.286,.309,.07],
  [-.672,.471,.435,.052],[-.279,.593,.559,.028],[.351,.668,.619,.023],
  [.792,.643,.551,.054],[1.256,.565,.465,.07],[1.601,.43,.327,.038],
  [1.788,.259,.178,-.008],[1.868,.085,.065,-.052],[1.881,.003,.004,-.068]
]
function flank(z,angle,side=1,rise=0){
  const [width,height,center]=profile(form,z)
  return v(side*(width+rise)*Math.sin(angle),center-(height+rise)*Math.cos(angle),z)
}
const midnight=0x113477,azure=0x37c2e8,snow=0xc2f3ff
const ink=0x0c143c,teal=0x2786b6
const smile=z=>1.397-.176*smooth(z,.79,1.65)+.084*smooth(z,1.62,1.874)

// The backbone from the brow to the flukes. Every joint turns a little later
// than the one ahead of it, so a stroke travels the length of the animal.
const spine=[[.95,.34],[-.45,.33],[-1.15,.33],[-1.85,.32],[-2.5,.3],[-3.06,.24]]
const bone={brow:0,hub:1,flukes:6,fins:[7,9],tips:[8,10],lobes:[11,12],eyes:[13,14],count:15}
// At most two joints share a vertex, each pair over its own stretch of skin.
function backbone(z){
  for(let k=0;k<spine.length;k++){
    const [at,half]=spine[k]
    if(z>=at+half)return [[k,1]]
    if(z>at-half){
      const w=smooth(at-z,-half,half)
      return [[k,1-w],[k+1,w]]
    }
  }
  return [[bone.flukes,1]]
}
function weigh(g,share){
  const p=g.attributes.position,index=jointIndices(p.count,bone.count),weight=new Float32Array(p.count*4)
  for(let i=0;i<p.count;i++)share(p.getX(i),p.getY(i),p.getZ(i)).forEach(([id,w],k)=>{index[4*i+k]=id;weight[4*i+k]=w})
  g.setAttribute('skinIndex',new T.BufferAttribute(index,4))
  g.setAttribute('skinWeight',new T.BufferAttribute(weight,4))
  return g
}
const along=(x,y,z)=>backbone(z)
const only=id=>()=>[[id,1]]

// Song is a pair: how far the light has run from brow to tail, and how loud
// it is. The same wave passes through the charts, the fins and the barnacles.
const singing=(shader,song)=>{
  shader.uniforms.song=song
  shader.vertexShader='varying vec3 rest;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nrest=position;')
  shader.fragmentShader=`uniform vec4 song; varying vec3 rest;
    float chorus(){
      float d=rest.z-song.x+.5*abs(rest.x),e=rest.z-song.z+.5*abs(rest.x);
      return song.y*exp(-d*d*2.6)+song.w*exp(-e*e*2.6);
    }
`+shader.fragmentShader
}
let charts
function hides(song){
  if(!charts){
    const map=texture(512,pleats),emissiveMap=texture(1024,chart)
    map.anisotropy=emissiveMap.anisotropy=4
    charts={map,emissiveMap}
  }
  // The dusk behind them catches the back in violet and the belly in aqua.
  const edge=`
    float rim=1.-abs(dot(normalize(vViewPosition),normal));
    rim*=rim*rim;
    outgoingLight+=rim*mix(vec3(.05,.36,.5),vec3(.5,.2,.62),smoothstep(-.35,.5,rest.y));
    #include <opaque_fragment>`
  const coat=new T.MeshStandardMaterial({vertexColors:true,roughness:.42,emissive:0xffffff,emissiveIntensity:1.31,...charts})
  coat.onBeforeCompile=shader=>{
    localLights(shader);singing(shader,song)
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      totalEmissiveRadiance*=.8+2.1*chorus();
      totalEmissiveRadiance+=vec3(.012,.09,.13)*chorus();`).replace('#include <opaque_fragment>',edge)
  }
  const skin=new T.MeshStandardMaterial({vertexColors:true,roughness:.49,emissive:0x061830})
  skin.onBeforeCompile=shader=>{
    localLights(shader);singing(shader,song)
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      // Thin membranes let the planet's light through and carry the song on.
      float thin=smoothstep(.55,1.5,abs(rest.x));
      totalEmissiveRadiance+=diffuseColor.rgb*(.16*thin+(.35+.9*thin)*chorus());`).replace('#include <opaque_fragment>',edge)
  }
  const light=new T.MeshBasicMaterial({vertexColors:true})
  light.onBeforeCompile=shader=>{
    singing(shader,song)
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      // An eye shines steadily. The lamps among the barnacles breathe.
      float lamp=1.-smoothstep(.5,.62,vColor.g/(vColor.r+vColor.g+vColor.b+.001));
      diffuseColor.rgb*=1.+chorus()*1.5;`)
  }
  return {coat,skin,light}
}

function whaleBody(adult){
  const stern=form[0][0],length=form.at(-1)[0]-stern
  const shape=latitudes(adult?68:50,adult?36:28,(t,a)=>{
    const z=stern+t*length,c=Math.cos(a)
    const high=smooth(-c,-.06,.76)
    const cheek=smooth(z,-1.21,.759)
    const wave=.055*Math.sin(5*z+.7*Math.cos(8*a))+.033*Math.sin(10*z)
    const line=(1-smooth(z,.691,1.612))*(.076+wave)+Math.cos(smile(z))
    const color=rgb(adult?midnight:0x4b3d97).lerp(rgb(0x17386e),high)
    color.lerp(rgb(0x3976bd),.42*(1+Math.sin(z*3.09+2.95*c))*(1-high))
    color.lerp(rgb(azure),.45*Math.exp(-((c-line+.12)**2)*27))
    color.lerp(rgb(0x96e6f8),smooth(c,line-.007,line+.16)*(.5+.5*cheek))
    color.lerp(rgb(snow),smooth(c,.42,1)*cheek)
    color.multiplyScalar(1+.079*Math.sin(a*8+z*4)*Math.sin(z*7.12))
    return [flank(z,a),color]
  })
  // One arc per side, one set of maps for the pod. Fold the saddle at the
  // spine and keel so neither the markings nor the normals need a seam. The
  // charts end where the tail stock begins.
  const uv=shape.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setXY(i,Math.max(0,(stern+uv.getY(i)*length+2.166)/4.047),1-Math.abs(uv.getX(i)*2-1))
  return shape
}
function ribbon(path,radius,tint,steps=14){
  const radii=typeof radius==='number'?[radius*.18,radius,radius,radius*.19]:radius
  const c=typeof tint==='number'?()=>rgb(tint):tint
  return sweep(path,radii,1,5,steps,c)
}
function bead(center,w,h,d,tint){
  return latitudes(5,8,(t,a)=>{
    const r=Math.sin(t*Math.PI)
    return [v(w*Math.sin(a)*r,-h*Math.cos(t*Math.PI),d*Math.cos(a)*r).add(center),rgb(tint)]
  })
}
function face(add,s){
  // The iris sits just above the smile, looking slightly forward along the orbit.
  const pupil=flank(1.107,1.616,s,.008),lid=only(bone.eyes[s<0?0:1])
  add('skin',bead(pupil,.041,.094,.108,ink),along)
  const offset=(x,y,z)=>pupil.clone().add(v(x*s,y,z))
  add('light',bead(offset(.025,-.004,.004),.027,.065,.071,0x69f8ff),lid)
  add('light',bead(offset(.041,.007,.006),.018,.047,.047,ink),lid)
  add('light',bead(offset(.062,.026,.017),.009,.017,.018,0xfff4df),lid)
  const mouth=Array.from({length:15},(_,i)=>{
    const z=.68+1.198*(1-(1-i/14)**1.62)
    return flank(z,smile(z),s,.009)
  })
  add('skin',ribbon(mouth,[.001,.009,.013,.012,.006],ink,19),along)
  // A heavy brow over each eye, turned up at the back.
  const brow=[1.31,1.2,1.07,.93].map((z,i)=>flank(z,1.75+.05*Math.sin(i*1.1),s,.012))
  add('skin',ribbon(brow,[.002,.018,.021,.002],0x2f69a8,10),along)
}
// Barnacles cling where the water is quickest: along the chin, over the brow
// and on the shoulders. Each little crater keeps a lamp of its own.
function barnacles(add,adult){
  const rnd=random(adult?4127:4129),beds=[[1.66,.62,9],[1.36,2.24,7],[.5,2.7,6],[-.62,2.9,5],[.96,.4,6]]
  for(const s of [-1,1])for(const [z,a,n] of beds)for(let i=0;i<(adult?n:n>>1);i++){
    const u=z+(rnd()-.5)*.34,w=a+(rnd()-.5)*.42,r=.017+.021*rnd()
    // Those under the jaw lie flat and blue, so as not to look like teeth.
    const low=a<1,foot=flank(u,w,s,-.006),tip=flank(u,w,s,(low?.007:.034)+(low?.006:.02)*rnd()),place=along(0,0,u)
    add('skin',sweep([foot,tip],[r*(low?1.3:1.7),r*.85],1,6,2,t=>rgb(0x5d86b8).lerp(rgb(low?0x7fb0dc:0xe9f6ff),t)),()=>place)
    add('light',bead(tip,r*.72,r*.72,r*.72,rnd()<.36?0xffcf8b:0x8ff6ff),()=>place)
  }
}
// Filter the painted pleats and star charts with the skin. Free-standing
// threads here shimmered and sometimes disappeared into the moving flanks.
function pleats(c,n){
  c.fillStyle='#fff';c.fillRect(0,0,n,n)
  for(let i=0;i<8;i++){
    const y=504-22*i,x=94+i*27
    const wash=c.createLinearGradient(x,y,506,y)
    wash.addColorStop(0,'#fff');wash.addColorStop(.52,'#88b0dd');wash.addColorStop(1,'#cdebff')
    c.lineCap='round';c.strokeStyle=wash;c.lineWidth=5
    c.beginPath();c.moveTo(x,y+6)
    c.bezierCurveTo(x+85,y-7,399,y-6,506,y+14+i*1.5);c.stroke()
  }
}
function chart(c,n){
  const glow=c.createLinearGradient(0,573,0,1010)
  glow.addColorStop(0,'#061830');glow.addColorStop(1,'#214773')
  c.fillStyle=glow;c.fillRect(0,0,n,n)
  function stroke(points,color,width){
    c.strokeStyle=color;c.lineWidth=width;c.beginPath()
    points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke()
  }
  function star(x,y,r,tint){
    const aura=c.createRadialGradient(x,y,0,x,y,r*2)
    aura.addColorStop(0,tint);aura.addColorStop(.27,tint+'85');aura.addColorStop(1,tint+'00')
    c.fillStyle=aura;c.fillRect(x-r*2,y-r*2,r*4,r*4)
    c.fillStyle=tint;c.beginPath()
    for(let i=0;i<=8;i++){
      const a=tau*i/8,k=i%2?r*.32:r
      c.lineTo(x+Math.cos(a)*k,y+Math.sin(a)*k*1.68)
    }
    c.fill()
  }
  const rnd=random(225)
  for(let i=0;i<231;i++)star(50+rnd()*820,9+rnd()*493,1.2+4.1*rnd(),rnd()<.17?'#ffd8a3':'#329fc0')
  for(const [y,tilt,tint] of [[366,.36,'#9d794d'],[366,-.53,'#3aaed9']]){
    c.strokeStyle=tint;c.lineWidth=6.8
    c.beginPath();c.ellipse(527,y,92,38,tilt,0,tau);c.stroke()
  }
  const spine=[[64,517],[213,391],[287,465],[386,397],[453,275],[527,366],[649,279],[697,390],[759,340]]
  const branch=[[213,391],[289,216],[453,275],[481,146],[629,202],[649,279]]
  stroke(branch,'#34acdb',7.5);stroke(spine,'#6bd3f5',9)
  for(const [x,y] of branch)star(x,y,10,'#9ff4ff')
  for(const [i,[x,y]] of spine.entries()){
    const gold=i===5||i===1||i===7
    star(x,y,i===5?34:gold?22:16,gold?'#ffce80':'#c4fbff')
  }
}
// Each cross-section describes reach, lift, sweep, half-chord and thickness.
// Keep the roots embedded in the shoulder and tail through the full stroke.
const fluke=[
  [0,.003,-.052,.157,.08],[.29,.054,-.15,.286,.071],
  [.67,.167,-.359,.249,.048],[.961,.184,-.564,.115,.027],
  [1.087,.157,-.713,.002,.001]
]
const flipper=[
  [0,0,0,.154,.087],[.292,.044,-.031,.231,.091],
  [.69,-.033,-.283,.293,.061],[.963,-.057,-.652,.279,.046],
  [1.16,.03,-1.041,.163,.026],[1.235,.115,-1.307,.001,.001]
]
// Fins are built where they grow and hang on the skeleton in one piece. The
// outer half has a joint of its own, which lags the shoulder.
function foil(rows,s,origin,root,tip){
  const reach=rows.at(-1)[0]
  const wing=latitudes(30,14,(t,a)=>{
    const x=reach*t
    const [h,z,w,d]=profile(rows,x)
    const under=s*Math.sin(a),edge=Math.cos(a)
    const point=v(s*x,h-d*under+.035*t*edge,z+w*edge).add(origin)
    const stripe=Math.exp(-(((t-.731+.057*edge)/.036)**2))
    const paint=rgb(midnight).lerp(rgb(teal),.45*t)
      .lerp(rgb(azure),smooth(t,.66,.99))
      .lerp(rgb(0xafe6ff),.68*smooth(under,-.07,.67))
      .lerp(rgb(0xf9cb8f),stripe*.85)
      .lerp(rgb(snow),.76*smooth(Math.abs(edge),.93,1)*smooth(t,.15,.8))
    return [point,paint]
  })
  return weigh(wing,x=>{
    const w=smooth((x-origin.x)*s/reach,.3,.72)
    return [[root,1-w],[tip,w]]
  })
}
const shoulders=[-1,1].map(s=>v(.503*s,-.14,.375)),peduncle=v(0,.04,-3.105)

function skywhale(scene,scale,adult){
  const body=joint(scene),bones=Array.from({length:bone.count},()=>new T.Bone())
  body.name=adult?'Vesper whale':'Vesper calf'
  // The hub carries the ribs, the fins and the eyes. The brow hangs ahead of
  // it, and five more joints follow behind.
  body.add(bones[bone.hub])
  const place=(id,parent,x,y,z)=>{
    const at=v()
    for(let p=bones[parent];p.isBone;p=p.parent)at.add(p.position)
    bones[parent].add(bones[id]);bones[id].position.set(x,y,z).sub(at)
  }
  place(bone.brow,bone.hub,0,.02,spine[0][0])
  for(let k=2;k<=bone.flukes;k++)place(k,k-1,0,.04,spine[k-1][0])
  shoulders.forEach((p,i)=>{
    const s=i?1:-1
    place(bone.fins[i],bone.hub,p.x,p.y,p.z)
    place(bone.tips[i],bone.fins[i],p.x+s*.62,p.y,p.z-.24)
    place(bone.lobes[i],bone.flukes,s*.5,.14,peduncle.z-.3)
    const eye=flank(1.107,1.616,s,.008)
    place(bone.eyes[i],bone.hub,eye.x,eye.y,eye.z)
  })
  const parts={coat:[],skin:[],light:[]}
  const add=(kind,g,share)=>parts[kind].push(share?weigh(g,share):g)
  add('coat',whaleBody(adult),along)
  // Dorsal fin sweeps back toward the flexible peduncle, over a row of knuckles.
  add('skin',sweep([v(0,.409,-.735),v(0,.569,-.835),v(0,.688,-1.015),v(0,.701,-1.163)],
    [.137,.086,.031,.001],1.487,12,14,t=>rgb(midnight).lerp(rgb(0x7ae7fa),t*t)),along)
  for(let i=0;i<6;i++){
    const z=-1.36-i*.17,[,h,c]=profile(form,z)
    add('skin',bead(v(0,c+h-.004*i,z),.034-.003*i,.044-.004*i,.07,i%2?teal:0x1d4a86),along)
  }
  for(const [i,s] of [-1,1].entries()){
    face(add,s)
    add('skin',foil(fluke,s,peduncle,bone.flukes,bone.lobes[i]))
    add('skin',foil(flipper,s,shoulders[i],bone.fins[i],bone.tips[i]))
  }
  barnacles(add,adult)
  body.updateMatrixWorld(true)
  const skeleton=new T.Skeleton(bones)
  const song={value:new T.Vector4(9,0,9,0)},hide=hides(song)
  for(const [kind,list] of Object.entries(parts)){
    const part=new T.SkinnedMesh(mergeGeometries(list),hide[kind])
    part.name=body.name+' · '+kind
    part.boundingSphere=new T.Sphere(v(0,0,-.7),3.6)
    body.add(part)
    part.bind(skeleton,new T.Matrix4())
  }
  body.scale.setScalar(scale)
  const [brow,hub,...back]=bones
  const [finL,tipL,finR,tipR]=[bone.fins[0],bone.tips[0],bone.fins[1],bone.tips[1]].map(i=>bones[i])
  const fins=[finL,finR],tips=[tipL,tipR],lobes=bone.lobes.map(i=>bones[i]),eyes=bone.eyes.map(i=>bones[i])
  // `stroke` counts tail beats, `effort` how hard it is swimming, `bend` how
  // sharply it is turning and `leap` how far it is out of its usual path.
  return {body,song,bones,pose(stroke,effort,bend,leap,blink){
    const swing=effort*(1+.5*leap)
    brow.rotation.x=.075*swing*Math.sin(stroke+.9)-.1*leap
    brow.rotation.y=.34*bend
    hub.rotation.x=.045*swing*Math.sin(stroke+.35)
    hub.position.y=.07*swing*Math.sin(stroke+1.7)
    for(let i=0;i<5;i++){
      const joint=back[i],late=stroke-.62*i,depth=[.06,.095,.14,.19,.31][i]
      joint.rotation.x=depth*swing*Math.sin(late)+.05*leap*(i<3?1:0)
      joint.rotation.y=-bend*[.2,.22,.26,.3,.2][i]+.022*Math.cos(.69*late)
      joint.rotation.z=.05*bend*i
    }
    const sweepAt=stroke*.52
    for(let i=0;i<2;i++){
      const s=i?1:-1,beat=sweepAt+.16*i
      // Fins row down, feather as they rise, and trail in along the body.
      fins[i].rotation.z=s*(.05+.3*Math.sin(beat)-.34*leap-.2*s*bend)
      fins[i].rotation.x=.2*Math.cos(beat-.35)-.12*leap
      fins[i].rotation.y=s*(.1*Math.sin(beat+.6)+.2*leap)
      tips[i].rotation.z=s*(.36*Math.sin(beat-.95)-.18*leap)
      tips[i].rotation.x=.16*Math.cos(beat-1.2)
      lobes[i].rotation.x=.3*swing*Math.sin(stroke-3.6)
      lobes[i].rotation.z=s*.13*swing*Math.sin(stroke-3.1)
      eyes[i].scale.y=1-.94*blink
    }
  }}
}
// The wider route keeps the fins clear of the railway. The pod passes under
// the floating sea at Lotus Lagoon and rises over the western shallows.
function skyOrbit(point,a,adult){
  const x=58.7*Math.sin(a),z=-29-57.8*Math.cos(a)
  const east=smooth(x,-19,11)
  const y=20.51-3.22*east+(1.75-1.07*east)*Math.sin(3*a)+7.2*breach(a)
  return point.set(x,y-(adult?0:1.42),z)
}
// Far out over the western water, with nothing overhead, she gathers speed,
// dips, and leaps in one long turning arc across the face of the planet.
const width=.46
const out=a=>Math.atan2(Math.sin(a+Math.PI/2),Math.cos(a+Math.PI/2))/width
function breach(a){
  const f=out(a)
  const rise=Math.max(0,Math.cos(Math.PI*f/2)),near=Math.abs(f)<1?rise*rise*rise:0
  return near-.17*Math.exp(-(((f+1)/.26)**2))-.1*Math.exp(-(((f-1.04)/.26)**2))
}
// One slow barrel roll in the middle of the leap. A whole turn ends where it
// began, so the angle may simply stay there until the next time around.
const roll=a=>tau*T.MathUtils.smootherstep(out(a),-.62,.8)

// Motes shaken from her flukes hang in the air where she left them. Each has
// a fixed place on the route and lights up again on her next pass.
function starMist(scene){
  const rnd=random(7741),count=300,seeds=new Float32Array(count*3).map(rnd)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(seeds,3))
  const at={value:0},clock={value:0}
  const mist=new T.Points(g,new T.ShaderMaterial({
    uniforms:{at,clock,pointScale},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`uniform float at,clock,pointScale; varying vec4 glow;
      float leap(float a){
        float f=atan(sin(a+1.570796),cos(a+1.570796))/${width.toFixed(2)};
        float rise=abs(f)<1.?max(0.,cos(1.570796*f)):0.;
        float before=(f+1.)/.26,after=(f-1.04)/.26;
        return rise*rise*rise-.17*exp(-before*before)-.1*exp(-after*after);
      }
      void main(){
        const float span=.66;
        float lag=at-.13-span*position.x;
        float a=span*(floor(lag/span)+position.x),age=(at-.13-a)/span;
        float x=58.7*sin(a),east=smoothstep(-19.,11.,x);
        vec3 p=vec3(x,20.51-3.22*east+(1.75-1.07*east)*sin(3.*a)+7.2*leap(a),-29.-57.8*cos(a));
        float w=6.2832*position.y+.8*age+3.*a,r=(.35+2.7*age)*sqrt(position.z);
        p+=vec3(r*sin(w)*sin(a),r*cos(w)-2.6*age*age+.24*sin(clock*.9+w),r*sin(w)*cos(a));
        vec4 view=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*view;
        float big=step(.9,fract(position.z*37.));
        gl_PointSize=pointScale*clamp((210.+520.*big)*(1.-.4*age)/max(1.,-view.z),1.2,34.);
        float twinkle=.55+.45*sin(clock*(1.4+position.y)+position.x*81.);
        float life=smoothstep(0.,.05,age)*pow(max(0.,1.-age),1.6)*twinkle*smoothstep(3.,9.,-view.z);
        glow=vec4(mix(vec3(.24,.72,1.),mix(vec3(.72,.5,1.),vec3(1.,.8,.5),step(.7,position.y)),smoothstep(.1,.9,position.z)),life*(.5+.5*big));
      }`,
    fragmentShader:`varying vec4 glow;
      void main(){
        float r=length(gl_PointCoord-.5)*2.;
        gl_FragColor=vec4(glow.rgb,glow.a*(exp(-5.*r*r)*(1.-smoothstep(.7,1.,r))));
        #include <colorspace_fragment>
      }`
  }))
  mist.name='Star mist'
  mist.frustumCulled=false
  scene.add(mist)
  return (a,t)=>{at.value=a;clock.value=t}
}

// The song: a call that runs from brow to tail, and a quicker answer from
// the calf a breath later. Two waves overlap so one can start before the
// last has quite left the flukes.
function sing(song,t,period,lag,pace){
  const wave=n=>{
    const f=((t-lag+n*period/2)%period+period)%period
    return [2.1-pace*f,T.MathUtils.smoothstep(f,0,.7)*(1-T.MathUtils.smoothstep(pace*f,4.6,5.8))]
  }
  const [a,x]=wave(0),[b,y]=wave(1)
  song.value.set(a,x,b,y*.55)
}

const room=10.6
export function whales(scene){
  const mother=skywhale(scene,3.85,true),calf=skywhale(scene,1.97,false),mist=starMist(scene)
  const here=v(),next=v(),tangent=v(),mum=v(),way=v()
  // The young one keeps to her wake through the narrows. Where the sky opens
  // it draws level and plays from one side of her to the other over her back.
  function young(point,t){
    const a=t*.062-.67,open=smooth(-Math.sin(a),.42,.86),turn=t*.3
    skyOrbit(point,a-.425+.2*open,false)
    // Wide enough to pass outside her fins, even in the middle of her roll.
    const r=13*open*Math.cos(turn)
    point.x+=Math.sin(a)*r;point.z-=Math.cos(a)*r
    point.y+=open*(12.6*Math.sin(turn)**2-.6)+.5*(1-open)*Math.sin(t*.61)
    // Her leap can bring her across its path, so it is eased aside from the
    // whole length of her, brow to flukes, before the two can touch.
    skyOrbit(mum,a,true);skyOrbit(way,a+.01,true).sub(mum).normalize()
    const f=T.MathUtils.clamp((point.x-mum.x)*way.x+(point.y-mum.y)*way.y+(point.z-mum.z)*way.z,-14,8)
    mum.addScaledVector(way,f)
    const d=Math.max(.5,point.distanceTo(mum))
    point.sub(mum).multiplyScalar(1+open*((d**4+room**4)**.25/d-1)).add(mum)
    return open
  }
  function aim(body,tilt){
    tangent.subVectors(next,here)
    body.position.copy(here)
    body.rotation.set(-Math.atan2(tangent.y,Math.hypot(tangent.x,tangent.z)),
      Math.atan2(tangent.x,tangent.z),tilt,'YXZ')
  }
  const wink=(t,seed)=>Math.max(0,Math.sin(t*.71+seed))**160
  let phase=0,last=0
  return (t,s)=>{
    phase+=(t-last)*(s.quest.nursery?2.1:1);last=t
    const a=phase*.062-.67,leap=Math.max(0,breach(a)),beat=phase*1.25-.67
    skyOrbit(here,a,true);skyOrbit(next,a+.001,true)
    aim(mother.body,.117*Math.sin(a*2.17)+.044*Math.cos(beat*.5)+roll(a))
    // She beats a few strokes, then rides them out.
    const effort=.62+.38*Math.sin(phase*.19)+.35*smooth(out(a),-1.6,-.8)*(1-smooth(out(a),-.3,.3))
    mother.pose(beat+.5*Math.sin(phase*.19),effort,.12,leap,wink(t,0))
    sing(mother.song,t,14,0,.92)
    // It looks a few metres ahead: its path has a corner where it draws level
    // with her brow or her flukes, and a nose held close to it would snap round.
    const open=young(here,phase);young(next,phase+.4)
    // It leans into its loops, outward from the turn it is making.
    const curl=open*Math.sin(phase*.3)
    aim(calf.body,.14*Math.sin(phase*.31)+.85*curl+.6*Math.max(0,breach(a-.2)))
    calf.pose(phase*2.35,.72+.4*open,.1+.42*open*Math.sin(phase*.3+.6),.5*Math.max(0,breach(a-.2)),wink(t*1.3,2))
    sing(calf.song,t,14,3.1,1.3)
    mist(a,t)
  }
}
