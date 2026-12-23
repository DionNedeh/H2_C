import * as T from 'three'
import {tau} from './motion.js'
import {random,rgb} from './art.js'
import {elevation,lotusPool,waterLevel} from './land.js'
import {localLights} from './lamplight.js'
import {pointScale} from './rendering.js'
import {gustSource,windy,gustAt,windHeading} from './wind.js'
import {sprout} from './flora.js'

// Small things somebody left lying in the garden. None is explained and none
// can be used. They only say that people were here a moment ago.
export const corners={
  can:[3.72,13.6,.5],picnic:[-7.2,12.7,.7],bath:[5.6,10.6,0],stones:[2.24,15.4],
  spinners:[[4.55,5.35],[-4.1,14.7],[5.4,-7.4],[-4.55,-11.55],[-8.6,-24],[11.8,-26.5],[-22.4,-47.6],[24.6,-6.2]],
  boats:[[-2.8,3.65,.6],[lotusPool.x+1.9,lotusPool.z+1.55,2.2],[-12.4,3.4,1.1]]
}
// No grass comes up through what lies on it.
export const spread=[[corners.picnic,.8],[corners.can,.42],[corners.bath,.24],[[2.32,15.96],.68]].map(([[x,z],r])=>({x,z,r}))

function wateringCan({put},x,z,a){
  const y=elevation(x,z),s=Math.sin(a),c=Math.cos(a),at=(u,w)=>[x+u*c+w*s,z-u*s+w*c]
  const piece=(type,col,u,h,w,...rest)=>{const [px,pz]=at(u,w);put(type,col,px,y+h,pz,...rest)}
  piece('copper',0x7fa3a8,0,.12,0,.1,.24,.1)
  piece('giltPost',0xe0a868,0,.235,0,.105,.016,.105);piece('giltPost',0xe0a868,0,.012,0,.106,.02,.106)
  piece('copper',0x6d9098,.17,.16,0,.02,.27,.02,0,a,-.92)
  piece('copper',0x8fb4b6,.285,.245,0,.045,.03,.045,0,a,-.92)
  piece('hoop',0xd49a5e,-.09,.17,0,.085,.1,.085,0,a)
  piece('hoop',0xd49a5e,0,.25,0,.075,.09,.075,0,a+Math.PI/2)
  // The gloves lie where they were pulled off, one palm up.
  for(const [u,w,turn,tone] of [[-.24,.17,.7,0xd98a72],[-.1,.27,-.5,0xc97763]]){
    const [gx,gz]=at(u,w),gy=elevation(gx,gz)+.018,b=a+turn,p=Math.sin(b),q=Math.cos(b)
    put('bud',tone,gx,gy,gz,.048,.017,.062,0,b)
    put('bud',0xf0c9a0,gx-.062*p,gy,gz-.062*q,.04,.018,.026,0,b)
    for(let i=0;i<4;i++){
      const d=(i-1.5)*.024
      put('bud',tone,gx+.07*p+d*q,gy,gz+.07*q-d*p,.011,.011,.034,0,b+d*5)
    }
    put('bud',tone,gx+.052*q,gy,gz-.052*p,.012,.011,.03,0,b+.9)
  }
  // Three seedlings in pots wait to be planted.
  for(let i=0;i<3;i++){
    const [px,pz]=at(.1+.17*i,.34+.05*(i%2)),py=elevation(px,pz)
    put('ceramic',[0xc0715a,0xa85f63,0xcf8a62][i],px,py+.04,pz,.05,.052,.05)
    put('bud',0x35243a,px,py+.074,pz,.038,.012,.038)
    for(let j=0;j<4;j++){const b=j*tau/4+i;put('leaf',j%2?0x79c08b:0x5ba37d,px+.026*Math.sin(b),py+.115,pz+.026*Math.cos(b),.014,.044,.006,.55,b)}
  }
}

function picnic({put,glow},x,z,a){
  // The cloth follows the slope in strips, so no corner of it hangs free.
  const s=Math.sin(a),c=Math.cos(a),at=(u,w)=>{const px=x+u*c+w*s,pz=z-u*s+w*c;return [px,elevation(px,pz)+.05,pz]}
  for(let i=0;i<7;i++)for(let j=0;j<6;j++){
    const [px,py,pz]=at((i-3)*.17,(j-2.5)*.17)
    put('cube',(i+j)%2?0xf2dcd8:i%2?0xb95b83:0x8d5fae,px,py,pz,.171,.012,.171,0,a)
  }
  const stand=(type,col,u,h,w,...rest)=>{const [px,py,pz]=at(u,w);put(type,col,px,py+h,pz,...rest)}
  // A basket with its lid ajar, two cups, a star-shaped tart with one bite out.
  stand('veneer',0xa9713f,.36,.09,.27,.13,.15,.1);stand('veneer',0xd09a5c,.36,.172,.27,.138,.018,.108,.22,a)
  stand('hoop',0xb98046,.36,.17,.27,.12,.13,.12,0,a)
  for(const [u,w,tone] of [[-.16,.1,0x9fd3dd],[.02,-.27,0xf3b1c4]]){
    stand('saucerRim',tone,u,.018,w,.062);stand('ceramic',tone,u,.05,w,.036,.034,.036)
    stand('bud',0x7a3c2c,u,.078,w,.028,.006,.028)
  }
  stand('giltPost',0xe5b36f,-.3,.02,-.2,.12,.012,.12)
  for(let i=0;i<4;i++){const b=i*tau/5;stand('leaf',0xe8a860,-.3+.05*Math.sin(b),.04,-.2+.05*Math.cos(b),.034,.02,.05,0,b+a)}
  stand('bud',0xc83c5e,-.3,.052,-.2,.036,.016,.036)
  for(const [u,w] of [[.12,.1],[.16,.05],[.1,.03]])stand('bud',0xd1324f,u,.026,w,.021)
  // A lamp in a jar, and two cushions still dented.
  stand('bud',0xffe3b0,.13,.06,.33,.045,.055,.045)
  const [lx,ly,lz]=at(.13,.33);glow('bud',0xffc36b,lx,ly+.06,lz,.05,.062,.05);put('giltPost',0xc98d51,lx,ly+.125,lz,.034,.016,.034)
  for(const [u,w,tone] of [[-.62,.02,0x6c5bb0],[.02,.66,0xc4627c]]){
    stand('bud',tone,u,.045,w,.2,.07,.19,0,a+.3);stand('bud',0xf0c98e,u,.094,w,.022,.012,.022)
  }
}

function birdbath({put,glow},x,z){
  const y=elevation(x,z)
  put('limestone',0x9d8aa6,x,y+.03,z,.2,.12,.2);put('limestone',0xb6a2b8,x,y+.31,z,.075,.5,.075)
  for(const h of [.12,.33,.54])put('giltPost',0xd7a066,x,y+h,z,.094,.026,.094)
  put('limestone',0xc6b3c4,x,y+.6,z,.27,.06,.27);put('limestone',0xb29db4,x,y+.655,z,.34,.05,.34)
  for(let i=0;i<14;i++){
    // A scalloped rim keeps the water in.
    const a=i*tau/14
    put('bud',i%2?0xd9c6d4:0xc2adc6,x+.315*Math.sin(a),y+.695,z+.315*Math.cos(a),.068,.034,.05,0,a)
  }
  put('post',0x39407f,x,y+.683,z,.29,.012,.29)
  glow('post',0x4b4c9e,x,y+.688,z,.27,.006,.27)
  // A small clay bird on the rim looks at what has fallen in.
  put('bud',0x6fa8c8,x+.3,y+.765,z+.07,.045,.042,.062,0,-1.3);put('bud',0x7db7d6,x+.265,y+.81,z+.06,.032)
  put('spike',0xf0b45e,x+.232,y+.808,z+.052,.009,.026,.009,0,0,1.57);put('leaf',0x568db4,x+.35,y+.77,z+.085,.016,.05,.008,1.3,1.3)
}

function paintedStones({put,glow},x,z){
  // A row laid out by a child: a ladybird, a moon, a fish, a face, a wave.
  const tones=[0xd2465a,0x35468c,0x4aa3a8,0xe7b15c,0x8a63bd]
  tones.forEach((tone,i)=>{
    const px=x-.02*i*i+.1*i,pz=z+.28*i,py=elevation(px,pz),r=.085+.014*Math.sin(i*2.3)
    put('bud',tone,px,py+.03,pz,r*1.2,.055,r,0,i*1.1)
    const dot=(u,w,size,ink,lit)=>(lit?glow:put)('bud',ink,px+u,py+.03+.055*Math.sqrt(Math.max(0,1-(u/r/1.2)**2-(w/r)**2)),pz+w,size,.006,size)
    if(i===0)for(const [u,w] of [[.03,.02],[-.035,.03],[-.01,-.035],[.045,-.02]])dot(u,w,.012,0x2a1526)
    else if(i===1)for(const [u,w,q] of [[0,0,.03],[.05,.03,.007],[-.045,.03,.006],[-.03,-.045,.007]])dot(u,w,q,0xffe7b0,true)
    else for(let k=0;k<6;k++){const a=k*tau/6+i;dot(.045*Math.sin(a),.045*Math.cos(a),.01,[0xfff2dc,0xffffff,0xffd98a][k%3])}
  })
}

// The moving toys share the look of the plants, and stay out of their packer.
function toy(shape,change){
  const m=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,flatShading:true})
  m.onBeforeCompile=shader=>{
    localLights(shader);change?.(shader)
    shader.vertexShader='attribute vec3 sway;varying float gleam;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ngleam=sway.y;')
    shader.fragmentShader='varying float gleam;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',
      'outgoingLight+=diffuseColor.rgb*(vec3(.22,.21,.32)+gleam*1.3);\n#include <opaque_fragment>')
  }
  // Three cannot see `change` from outside, and would turn the boats like wheels.
  m.customProgramCacheKey=()=>change?'toy that turns':'toy'
  return [shape,m]
}

// Eight bent vanes on a stick, painted by hand. They race when a gust comes.
function pinwheel(){
  const g=sprout(),tones=[0xff8fb5,0xffd27c,0x8fd8ff,0xb79bff].map(rgb)
  for(let k=0;k<8;k++){
    const a=k*tau/8,s=Math.sin(a),c=Math.cos(a),tone=tones[k%4],dark=tone.clone().multiplyScalar(.6),at=(u,v,z,col)=>g.dot(u*c+v*s,v*c-u*s,z,col,0,.16)
    const o=at(0,.012,.02,dark),b=at(-.012,.2,.004,tone),d=at(.075,.215,.05,tone),e=at(.105,.1,.075,dark)
    g.face(o,b,d);g.face(o,d,e)
  }
  const hub=Array.from({length:6},(_,i)=>g.dot(.022*Math.sin(i*tau/6),.022*Math.cos(i*tau/6),.035,rgb(0xffe2a0),0,.7)),tip=g.dot(0,0,.055,rgb(0xfff4d2),0,.9)
  for(let i=0;i<6;i++)g.face(hub[(i+1)%6],hub[i],tip)
  return g.build(false)
}
// Folded from a page of sheet music, with a leaf for a pennant.
function paperBoat(){
  const g=sprout(),paper=rgb(0xf4e8dc),fold=rgb(0xc9b4cf),l=.2,w=.075
  const bow=g.dot(0,.07,l,paper),stern=g.dot(0,.07,-l,paper),keel=[g.dot(0,-.02,l*.5,fold),g.dot(0,-.02,-l*.5,fold)]
  for(const s of [-1,1]){
    const a=g.dot(s*w,.055,l*.35,paper),b=g.dot(s*w,.055,-l*.35,paper)
    g.face(bow,a,keel[0]);g.face(keel[0],a,b,keel[1]);g.face(stern,keel[1],b)
    const p=g.dot(s*.012,.05,l*.5,fold),q=g.dot(s*.012,.05,-l*.5,fold),top=g.dot(0,.185,0,paper,0,.1)
    g.face(p,top,q)
  }
  // A floor above the waterline, or the pond would show inside the hull.
  g.face(...[[0,.144],[.04,.084],[.04,-.084],[0,-.144],[-.04,-.084],[-.04,.084]].map(([x,z])=>g.dot(x,.02,z,fold)))
  g.face(g.dot(0,.17,0,rgb(0x9b6d4d)),g.dot(.004,.27,0,rgb(0x9b6d4d)),g.dot(-.004,.27,0,rgb(0x9b6d4d)))
  g.face(g.dot(0,.265,0,rgb(0xff8fae),0,.3),g.dot(0,.215,0,rgb(0xff8fae),0,.3),g.dot(0,.235,-.085,rgb(0xffc4d3),0,.4))
  // Three staves with their notes, along either side.
  for(const s of [-1,1])for(let i=0;i<4;i++){
    const z=(i-1.5)*.03,y=.1+.012*(i%2),n=rgb(0x53335c)
    g.face(g.dot(s*.0085,y,z,n),g.dot(s*.0085,y+.013,z+.006,n),g.dot(s*.0085,y,z+.012,n))
  }
  return g.build(false)
}
// The star that fell into the birdbath. It is quite comfortable.
function fallenStar(){
  const g=sprout(),n=10,up=g.dot(0,.032,0,rgb(0xfff3c4),0,.9),down=g.dot(0,-.02,0,rgb(0xffc56a),0,.6)
  const rim=Array.from({length:n},(_,i)=>g.dot((i%2?.042:.1)*Math.sin(i*tau/n),0,(i%2?.042:.1)*Math.cos(i*tau/n),rgb(i%2?0xffcf74:0xffe59c),0,.75))
  for(let i=0;i<n;i++){g.face(rim[i],rim[(i+1)%n],up);g.face(rim[(i+1)%n],rim[i],down)}
  return g.build(false)
}

// What the air carries: lights that seed heads have let go, which rise and are
// taken down wind, and petals that fall from the boughs of the park trees.
// Each remembers how hard it blew when it was freed, so that a gust sets more
// of them loose, and one after it finds the air empty.
function airborne(parent,clocks,trees){
  const rnd=random(70301),count=Math.min(240,clocks.length),pos=[],lot=[],fall=[]
  for(let i=0;i<count;i++){
    const [x,z,y]=clocks[Math.floor(i*clocks.length/count)]
    pos.push(x,y,z);lot.push(rnd(),rnd(),rnd());fall.push(0)
  }
  for(const [x,z,s] of trees)for(let i=0;i<16;i++){
    const a=rnd()*tau,d=(.8+2.6*Math.sqrt(rnd()))*s,u=x+d*Math.sin(a),w=z+d*Math.cos(a),y=elevation(x,z)+(2.9+.8*rnd())*s
    pos.push(u,y,w);lot.push(rnd(),rnd(),rnd());fall.push(y-elevation(u,w)-.03)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('lot',new T.Float32BufferAttribute(lot,3))
  g.setAttribute('fall',new T.Float32BufferAttribute(fall,1))
  // Light adds to what is behind it and a petal covers it. Both are drawn at
  // once, as the colour is weighed before it is blended.
  const material=new T.ShaderMaterial({uniforms:{pointScale},transparent:true,depthWrite:false,
    blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
    vertexShader:`${gustSource}
      attribute vec3 lot;attribute float fall;uniform float pointScale;varying float power,petal,spin;varying vec3 tint;
      void main(){
        petal=step(.01,fall);
        float span=mix(9.,7.,petal)+6.*lot.x,life=fract(gale.x/span+lot.y),since=life*span;
        float gust=gustThen(position.xz,gale.x-since);
        vec3 at=position;
        at.xz+=vec2(${windHeading})*since*(.16+.5*gust)*mix(1.,.62,petal)+vec2(sin(since*1.1+lot.z*20.),cos(since*.9+lot.x*20.))*.26*min(1.,since*.4);
        at.y+=mix(.11*since+.16*sin(since*.8+lot.z*9.)*min(1.,since*.5),-fall*min(1.,life*1.12)+.12*sin(since*1.9+lot.z*9.)*(1.-life),petal);
        vec4 view=modelViewMatrix*vec4(at,1.);
        gl_Position=projectionMatrix*view;
        float shown=smoothstep(0.,.08,life)*(1.-smoothstep(mix(.62,.94,petal),1.,life))*(1.-smoothstep(26.,40.,-view.z))*smoothstep(.5,1.4,-view.z);
        power=shown*mix((.45+.75*gust)*(.8+.2*sin(gale.x*2.1+lot.z*30.)),.4+.6*smoothstep(.03,.3,gust),petal);
        tint=mix(mix(vec3(1.,.83,.55),vec3(.72,.8,1.),lot.z),mix(vec3(.46,.22,.66),vec3(.92,.55,.72),lot.z),petal);
        spin=since*(1.6+2.*lot.x)+lot.z*9.;
        gl_PointSize=pointScale*min(12.,mix(.06+.035*lot.x,.036+.02*lot.x,petal)*160./max(1.,-view.z));
      }`,
    fragmentShader:`
      varying float power,petal,spin;varying vec3 tint;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;float r=length(p);
        if(r>1.||power<.004)discard;
        // A bright grain under a tuft of fine rays.
        float seed=exp(-22.*r*r)+.3*exp(-4.5*r*r)*(1.-r)+pow(.5+.5*cos(atan(p.y,p.x)*7.),6.)*(1.-r)*.35;
        // A cupped oval that turns over as it comes down.
        vec2 q=mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*p;
        q.y/=.28+.34*abs(sin(spin*.7));
        float leaf=1.-smoothstep(.72,.95,length(q));
        gl_FragColor=vec4(tint*mix(1.,.62+.4*q.x*q.x+.2*q.y,petal),1.);
        #include <colorspace_fragment>
        gl_FragColor=vec4(gl_FragColor.rgb,petal)*power*mix(seed,leaf,petal);
      }`})
  windy(material)
  const motes=new T.Points(g,material)
  motes.name='Vesper · seeds and petals'
  motes.frustumCulled=false
  motes.renderOrder=13
  parent.add(motes)
  return motes
}

export function vignettes({scene,put,glow,updates,clocks,trees}){
  const draw={put,glow}
  wateringCan(draw,...corners.can);picnic(draw,...corners.picnic)
  birdbath(draw,...corners.bath);paintedStones(draw,...corners.stones)
  // The sticks stand in the ground and never move. Only the wheels turn, in
  // one mesh, by the wind that has passed over each.
  const wheels=new T.InstancedMesh(...toy(pinwheel(),shader=>{
    windy(shader)
    shader.vertexShader=gustSource+shader.vertexShader
      .replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vec2 stood=instanceMatrix[3].xz;
        float whirl=gale.x*2.4*gale.y+1.5*sin(gale.x*.71+stood.x)+2.2*sin(gale.x*.31+stood.y);
        mat2 whirling=mat2(cos(whirl),sin(whirl),-sin(whirl),cos(whirl));
        transformed.xy=whirling*transformed.xy;
      `)
  }),corners.spinners.length)
  const part=new T.Object3D()
  corners.spinners.forEach(([x,z],i)=>{
    const y=elevation(x,z),h=.62+.14*Math.sin(i*2.1),turn=-.6+1.4*Math.sin(i*1.7)
    put('pole',0xe9d3bd,x,y+h/2-.05,z,.012,h+.1,.012);put('bud',0xf0be6a,x,y+h+.012,z,.018)
    put('leaf',0xd76a92,x+.03,y+h*.72,z+.01,.04,.014,.006,0,.4,.3);put('leaf',0xd76a92,x-.03,y+h*.72,z+.01,.04,.014,.006,0,-.4,-.3)
    part.position.set(x+.03*Math.sin(turn),y+h,z+.03*Math.cos(turn));part.rotation.set(-.12,turn,0,'YXZ');part.scale.setScalar(.95+.2*Math.sin(i*3.3))
    part.updateMatrix();wheels.setMatrixAt(i,part.matrix)
  })
  wheels.name='Vesper · wind-spinners';wheels.renderOrder=5;wheels.receiveShadow=true
  wheels.computeBoundingSphere();scene.add(wheels)
  const boats=new T.InstancedMesh(...toy(paperBoat()),corners.boats.length)
  boats.name='Vesper · paper boats';boats.renderOrder=5;boats.receiveShadow=true
  boats.instanceMatrix.setUsage(T.DynamicDrawUsage);boats.frustumCulled=false
  scene.add(boats)
  const shoved=corners.boats.map(()=>true)
  const [bx,bz]=corners.bath,star=new T.Mesh(...toy(fallenStar())),pool=elevation(bx,bz)+.7
  star.name='Vesper · fallen star';star.renderOrder=5;scene.add(star)
  const motes=airborne(scene,clocks,trees),sources=[...clocks,...trees]
  const near=(list,{x,z},range)=>list.some(([a,b])=>(a-x)**2+(b-z)**2<range*range)
  updates.push((t,camera)=>{
    const eye=camera.position
    if(boats.visible=near(corners.boats,eye,24)){
      corners.boats.forEach(([x,z,turn],i)=>{
        // A boat rides the ripple and is nudged about its mooring by the wind.
        const blow=gustAt(x,z,t)
        part.position.set(x+.1*Math.sin(t*.31+z)+.12*blow*windHeading[0],waterLevel(x,z)+.012+.01*Math.sin(t*1.7+x),z+.1*Math.cos(t*.27+x)+.12*blow*windHeading[1])
        part.rotation.set(.05*Math.sin(t*1.3+z),turn+.35*Math.sin(t*.23+x)+.2*blow,.07*Math.sin(t*1.7+x+.8)+.1*blow)
        part.scale.setScalar(1);part.updateMatrix();boats.setMatrixAt(i,part.matrix)
        // A gust that catches one shoves a little water ahead of it.
        const caught=shoved[i]?blow>.3:blow>.62
        if(caught&&!shoved[i])scene.userData.ripple?.(part.position.x,part.position.z,.3)
        shoved[i]=caught
      })
      boats.instanceMatrix.needsUpdate=true
    }
    if(star.visible=near([corners.bath],eye,16)){
      star.position.set(bx+.09*Math.sin(t*.4),pool+.008*Math.sin(t*1.9),bz+.09*Math.cos(t*.33))
      star.rotation.set(.12*Math.sin(t*1.1),t*.21,.12*Math.cos(t*1.3))
    }
    wheels.visible=near(corners.spinners,eye,30)
    motes.visible=near(sources,eye,34)
  })
}
