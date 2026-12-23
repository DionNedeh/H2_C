import * as T from 'three'
import {fixed} from './rendering.js'
import {localLights} from './lamplight.js'
import {weather} from './noise.js'

// The light of a room in one place. Moonlight only falls where a window
// lets it in, and floorboards, brass and glass all mirror the same fire,
// lamps and round window from where those really stand.
export const roomState={
  time:{value:0},sway:{value:1},flame:{value:1},
  pane:{value:null},paneUv:{value:new T.Vector4(1,1,0,0)},clouds:{value:null},
  dye:{value:new T.Vector4(.2,.3,1,0)},paneTint:{value:new T.Color(.35,.4,.9)},
  // Half the width of the rug, how round it is and whether its corners are cut.
  rug:{value:new T.Vector3(3.09,0,0)},
  outside:{value:0},walking:{value:0},street:{value:0},
  wood:{value:new T.Color(1,1,1)},blossom:{value:new T.Color(0xd397dc)}
}

// Everything in the shell is on one of six walls. Follow a mirrored ray to
// the wall it meets and add up what shines there.
export const roomGlow=`
  uniform float flame;
  uniform vec3 paneTint;
  vec3 toWall(vec3 p,vec3 ray){
    vec3 from=clamp(p,vec3(-6.8,.02,-6.6),vec3(6.8,6.3,6.8));
    ray+=1e-4*(2.*step(0.,ray)-1.);
    vec3 reach=(mix(vec3(-7.,0.,-6.75),vec3(7.,6.4,7.),step(0.,ray))-from)/ray;
    return from+ray*min(reach.x,min(reach.y,reach.z));
  }
  vec3 lamps(vec3 q,vec3 ray){
    float left=step(q.x,-6.96),right=step(6.96,q.x),ends=1.-max(step(q.z,-6.72)+step(6.96,q.z),0.);
    vec2 sconce=vec2(abs(mix(q.x,q.z,max(left,right)))-3.39,q.y-2.76);
    vec3 glow=vec3(1.5,.74,.27)*exp(-7.*dot(sconce,sconce))*max(max(left,right),1.-ends);
    vec2 port=vec2(abs(q.z)-4.94,q.y-3.62);
    glow+=vec3(.27,.23,.72)*(1.-smoothstep(.72,1.24,length(port)))*max(left,right);
    vec2 hearth=vec2(q.z,q.y-.82)*vec2(.93,1.2);
    glow+=vec3(1.9,.56,.1)*flame*exp(-1.7*dot(hearth,hearth))*left;
    float rim=length(q.xz)-1.62;
    glow+=vec3(.8,.42,.16)*exp(-9.*rim*rim)*step(6.3,q.y);
    return glow+mix(vec3(.056,.029,.024),vec3(.045,.03,.072),smoothstep(0.,5.6,q.y));
  }
  vec3 indoors(vec3 p,vec3 ray){
    vec3 q=toWall(p,ray);
    vec2 lens=q.xy-vec2(0.,3.5);
    float d=length(lens),leaf=.72+.28*sin(8.*atan(lens.y,lens.x)+3.*d);
    return lamps(q,ray)+paneTint*leaf*(1.-smoothstep(1.6,2.35,d))*step(q.z,-6.7)*1.25;
  }
`
// The blue glass of the window leans to the colour of the trade. The koi,
// the petals and the gold keep the colours they were painted with.
export const stained=`
  uniform vec4 dye,paneUv;
  uniform sampler2D pane;
  vec3 stain(vec3 c){
    float cool=smoothstep(.012,.17,c.b-.95*max(c.r,c.g));
    c=mix(c,dye.rgb*dot(c,vec3(.34,.47,.72))*1.25,cool*dye.a);
    // White glass is never quite white: it takes a breath of the same colour.
    return c*mix(vec3(1.),dye.rgb/max(.05,dot(dye.rgb,vec3(.34,.47,.19))),.24*dye.a);
  }
  vec3 throughPane(vec2 at,float blur){
    vec2 st=clamp(.5+at/4.37,.01,.99);
    return stain(textureLod(pane,st*paneUv.xy+paneUv.zw,blur).rgb);
  }
`
// The key light of light.js stands at (-5, 14, -18) from any point indoors.
export const moonRay=new T.Vector3(5,-14,18).normalize()
const lensHeight=3.5,lensWall=-6.73
export function moonfall(x,y){
  const k=(y+lensHeight)/14
  return [x+5*k,lensWall+18*k]
}
const gate=`
  // Follow the moonlight from the floor back to the wall it came through.
  vec3 moonGate(vec3 p){
    float k=(p.z+6.73)/18.;
    vec2 lens=vec2(p.x-5.*k,p.y+14.*k-3.5);
    float open=1.-smoothstep(1.9,2.14,length(lens));
    // The counter keeps its own shadow on the boards before it.
    float over=(p.z+2.62)/18.;
    vec2 top=vec2(p.x-5.*over,p.y+14.*over);
    open*=1.-step(0.,over)*(1.-smoothstep(2.2,2.34,abs(top.x)))*(1.-smoothstep(.84,.95,top.y));
    float j=(p.x+6.6)/5.;
    vec2 port=vec2(p.z-18.*j,p.y+14.*j-3.62);
    port.x=min(abs(port.x+4.94),abs(port.x-4.94));
    float round=1.-smoothstep(.86,1.08,length(port));
    return vec3(.3)+throughPane(lens,2.6)*open*3.4+vec3(.72,.7,1.1)*round;
  }
`
const sunLine='getDirectionalLightInfo( directionalLight, directLight );'
function letMoonIn(shader){
  shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_begin>',
    'vec3 moonShare=moonGate(inRoom);\n#include <lights_fragment_begin>')
  localLights(shader)
  // Three sorts the light that casts shadows first, and the scene adds it
  // first as well, so in both detail levels it is number zero.
  shader.fragmentShader=shader.fragmentShader.replace(sunLine,sunLine+`
    #if UNROLLED_LOOP_INDEX == 0
      directLight.color*=moonShare;
    #endif`)
}
function placeInRoom(shader){
  shader.vertexShader='varying vec3 inRoom;\n'+shader.vertexShader.replace('#include <project_vertex>',
    '#include <project_vertex>\n inRoom=(modelMatrix*vec4(transformed,1.)).xyz;')
}

// Waxed boards. Each one lies at its own slight angle, so the reflection of
// the window breaks from board to board as it would on a real floor.
export function waxedFloor(material){
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,roomState)
    placeInRoom(shader)
    shader.fragmentShader='varying vec3 inRoom;\nuniform vec3 rug;\nuniform sampler2D clouds;\n'+roomGlow+stained+gate+shader.fragmentShader
      .replace('#include <map_fragment>',`
        #include <map_fragment>
        vec2 lay=vec2(inRoom.x,inRoom.z-1.07),box=abs(lay);
        float square=max(max(box.x,box.y),mix(0.,(box.x+box.y)*.7072,rug.z));
        float past=mix(square,length(lay),rug.y)-rug.x;
        diffuseColor.rgb*=1.-.62*(1.-smoothstep(-.02,.27,past));
        float worn=texture2D(clouds,inRoom.xz*.19).r;
      `)
      .replace('#include <opaque_fragment>',`
        vec2 board=vec2(floor((inRoom.x+7.03)/3.515+floor((inRoom.z+7.03)/.5858)*5./7.),floor((inRoom.z+7.03)/.5858));
        vec2 lie=fract(sin(vec2(dot(board,vec2(12.9,78.2)),dot(board,vec2(39.3,11.1))))*43758.5)-.5;
        vec3 look=normalize(inRoom-cameraPosition);
        vec3 bounce=reflect(look,normalize(vec3(lie.x*.013,1.,lie.y*.018+.012*(worn-.5))));
        float glance=pow(1.-clamp(-look.y,0.,1.),4.);
        vec3 seen=vec3(0.);
        vec3 far=toWall(inRoom,bounce);
        seen=lamps(far,bounce)*.8;
        if(far.z<-6.7){
          float k=(inRoom.z+2.62)/max(1e-4,-bounce.z);
          vec2 counter=inRoom.xy+bounce.xy*k;
          float hidden=step(0.,k)*step(abs(counter.x),2.27)*step(counter.y,.88);
          vec2 lens=far.xy-vec2(0.,3.5);
          float inside=1.-smoothstep(2.05,2.22,length(lens));
          seen=mix(seen+throughPane(lens,1.3+2.*worn)*inside*1.7,vec3(.07,.032,.022),hidden);
        }
        float gloss=(.05+.62*glance)*(.5+.75*worn)*smoothstep(.02,.16,diffuseColor.g+.05);
        outgoingLight+=seen*gloss;
        #include <opaque_fragment>`)
    letMoonIn(shader)
  }
  material.customProgramCacheKey=()=>'waxed-floor'
  return material
}

// Wool takes the moonlight without a shine, and lifts a little at the edge
// of the pile where the eye runs along it.
export function woollen(material){
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,roomState)
    placeInRoom(shader)
    shader.fragmentShader='varying vec3 inRoom;\n'+stained+gate+shader.fragmentShader
      .replace('#include <opaque_fragment>',`
        float pile=pow(1.-clamp(normalize(cameraPosition-inRoom).y,0.,1.),3.);
        outgoingLight+=diffuseColor.rgb*vec3(.34,.26,.3)*pile;
        #include <opaque_fragment>`)
    letMoonIn(shader)
  }
  material.customProgramCacheKey=()=>'woollen-rug'
  return material
}

// Clouds cross the moon behind the leaded glass, and single panes catch it
// as the eye moves.
export function leaded(material){
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,roomState)
    placeInRoom(shader)
    shader.fragmentShader='varying vec3 inRoom;\nuniform float time;\nuniform sampler2D clouds;\n'+stained+shader.fragmentShader
      .replace('#include <map_fragment>',`
        vec3 lead=stain(texture2D(map,vMapUv).rgb);
        vec2 sky=inRoom.xy*.052+vec2(time*.0061,-time*.0017);
        float veil=texture2D(clouds,sky).r;
        lead*=.68+.62*smoothstep(.26,.62,veil);
        vec3 look=normalize(inRoom-cameraPosition);
        float facet=texture2D(clouds,inRoom.xy*.9+look.xy*.7).g*texture2D(clouds,inRoom.xy*1.7-look.xy*.9).b;
        lead*=1.+1.5*smoothstep(.36,.56,facet);
        diffuseColor.rgb*=lead;`)
  }
  material.customProgramCacheKey=()=>'leaded-glass'
  return material
}
// The window as it lies on the floor, in the place its light really reaches.
export function windowPool(map){
  const g=new T.CircleGeometry(2.12,64),p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const [x,z]=moonfall(p.getX(i),p.getY(i))
    p.setXYZ(i,x,0,z)
  }
  g.computeVertexNormals()
  const material=new T.MeshBasicMaterial({map,transparent:true,opacity:.3,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,blending:T.AdditiveBlending})
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,roomState)
    placeInRoom(shader)
    shader.fragmentShader='varying vec3 inRoom;\nuniform float time;\nuniform sampler2D clouds;\n'+stained+shader.fragmentShader
      .replace('#include <map_fragment>',`
        vec3 light=stain(texture2D(map,vMapUv,1.2).rgb);
        float veil=texture2D(clouds,vec2(inRoom.x-1.2,inRoom.z)*.05+vec2(time*.0061,-time*.0017)).r;
        float before=(inRoom.z+2.62)/18.;
        float counter=step(abs(inRoom.x-5.*before),2.3)*(1.-smoothstep(.7,1.,14.*before));
        diffuseColor.rgb*=light*(.6+.7*smoothstep(.26,.62,veil))*(1.-counter);
        diffuseColor.a*=1.-smoothstep(.84,1.,2.*length(onDisc-.5));`)
      .replace('#include <common>','#include <common>\nvarying vec2 onDisc;')
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 onDisc;')
      .replace('#include <uv_vertex>','#include <uv_vertex>\nonDisc=uv;')
  }
  material.customProgramCacheKey=()=>'window-pool'
  return [g,material]
}

// Three shafts of dust between the windows and the floor. A skewed tube
// fades where the eye grazes its side, so it has no edge.
export function moonShafts(root){
  const position=[],across=[],index=[],sides=28
  for(const [wall,cx,cy,cz,r] of [['z',0,lensHeight,lensWall+.2,1.72],['x',-6.4,3.62,-4.94,.84],['x',-6.4,3.62,4.94,.84]]){
    const base=position.length/3
    for(let i=0;i<=sides;i++){
      const a=i*2*Math.PI/sides,u=r*Math.cos(a),h=r*Math.sin(a)
      const x=cx+(wall==='z'?u:0),y=cy+h,z=cz+(wall==='x'?u:0)
      const fall=y/14
      for(const k of [0,1]){
        position.push(x+5*fall*k,y*(1-k)+.02*k,z+18*fall*k)
        across.push(i/sides,k,wall==='z'?1:.62)
      }
      if(i){const j=base+2*i;index.push(j-2,j-1,j,j,j-1,j+1)}
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setAttribute('across',new T.Float32BufferAttribute(across,3))
  g.setIndex(index);g.computeVertexNormals()
  const m=new T.Mesh(g,new T.ShaderMaterial({
    uniforms:roomState,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec3 across;varying vec3 along,normalDir,inRoom;
      void main(){
        along=across;inRoom=(modelMatrix*vec4(position,1.)).xyz;
        normalDir=normalize(mat3(modelMatrix)*normal);
        gl_Position=projectionMatrix*viewMatrix*vec4(inRoom,1.);
      }`,
    fragmentShader:`
      uniform float time;uniform vec3 paneTint;uniform sampler2D clouds;
      varying vec3 along,normalDir,inRoom;
      void main(){
        vec3 look=normalize(inRoom-cameraPosition);
        float side=abs(dot(normalize(normalDir),look));
        vec2 st=vec2(along.x*3.,along.y*.4);
        float dust=texture2D(clouds,st*.31+vec2(time*.004,-time*.011)).r*texture2D(clouds,inRoom.xy*.16+time*.006).b;
        float streak=.6+.4*sin(along.x*50.+3.*sin(along.x*17.));
        float light=pow(side,2.6)*(1.-smoothstep(.2,1.,along.y))*smoothstep(0.,.13,along.y)*(.35+1.7*dust)*streak*along.z;
        // Do not veil the view when the lens stands inside the beam.
        light*=smoothstep(.5,2.6,distance(inRoom,cameraPosition));
        // Light mode adds the beam to finished screen colours, where the same
        // amount weighs three times as much.
        light*=linearToOutputTexel(vec4(.5)).r>.6?.13:.34;
        gl_FragColor=vec4(mix(paneTint,vec3(.5,.52,1.),.35)*light,1.);
        #include <colorspace_fragment>
      }`
  }))
  m.name='Moonlight · shafts';m.renderOrder=3
  root.add(fixed(m))
  return m
}

// A draught from the letterbox. The hem travels furthest, the rail not at all.
export function draught(material){
  material.onBeforeCompile=shader=>{
    localLights(shader)
    Object.assign(shader.uniforms,roomState)
    shader.vertexShader='uniform float time,sway;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float drop=1.-smoothstep(.2,6.05,position.y);
      transformed.z+=drop*drop*(.05*sin(time*.83+position.x*2.1)+.028*sin(time*1.71+position.y*2.3+position.x*4.));
      transformed.x+=sign(position.x)*drop*drop*.02*(1.+sin(time*.61+position.y*1.2))*sway;`)
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float nap=pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),2.);
      outgoingLight+=diffuseColor.rgb*nap*.42;
      #include <opaque_fragment>`)
  }
  material.customProgramCacheKey=()=>'draught-velvet'
  return material
}
// Garlands and ferns stir in the same draught, and their blossoms take the
// colour of the address. Only what hangs along the walls may move: drawer
// pulls and clock studs share these draws.
export function stirring(material){
  const m=material.clone()
  m.onBeforeCompile=shader=>{
    localLights(shader)
    Object.assign(shader.uniforms,roomState)
    shader.vertexShader='uniform float time,sway;\nuniform vec3 blossom;\n'+shader.vertexShader
      .replace('#include <color_vertex>',`
        #include <color_vertex>
        float petal=smoothstep(1.05,1.3,min(vColor.r,vColor.b)/max(vColor.g,.001));
        vColor=mix(vColor,blossom*(.28+1.05*dot(vColor,vec3(.35,.5,.15))),.72*petal);`)
      .replace('#include <project_vertex>',`
        #include <project_vertex>
        vec3 hung=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;
        float strung=(1.-smoothstep(5.05,5.38,hung.y))*smoothstep(3.7,4.3,hung.y)*step(3.6,max(abs(hung.x),0.));
        float fern=step(6.,abs(hung.x))*step(3.9,abs(hung.z))*smoothstep(.9,2.,hung.y)*step(hung.y,2.7);
        vec3 push=(.016*strung+.011*fern)*vec3(sin(time*1.13+hung.z*2.+hung.y*3.),.4*sin(time*1.9+hung.x*5.),sin(time*1.37+hung.x*2.+hung.y*3.));
        mvPosition.xyz+=(viewMatrix*vec4(push,0.)).xyz;
        gl_Position=projectionMatrix*mvPosition;`)
  }
  m.customProgramCacheKey=()=>'stirring'
  return m
}

// The carved and gilded parts of a room keep the finish they have outdoors.
// Indoors they also mirror the room around them, and their wood is stained
// for the trade. This only relies on Three's own shader tokens and on the
// finish number that every such instance carries.
let varnish
export function varnished(finish){
  if(varnish)return varnish
  const m=varnish=finish.clone()
  m.onBeforeCompile=shader=>{
    finish.onBeforeCompile(shader)
    Object.assign(shader.uniforms,roomState)
    shader.vertexShader='varying vec3 inRoom,roomNormal;\nflat varying float ware;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nware=finishId;')
      .replace('#include <project_vertex>',`
        #include <project_vertex>
        mat4 toRoom=modelMatrix*instanceMatrix;
        inRoom=(toRoom*vec4(transformed,1.)).xyz;
        roomNormal=inverseTransformDirection(transformedNormal,viewMatrix);`)
    shader.fragmentShader='varying vec3 inRoom,roomNormal;\nflat varying float ware;\nuniform vec3 wood;\n'+roomGlow+shader.fragmentShader
      .replace('#include <color_fragment>','#include <color_fragment>\nif(ware>1.5&&ware<2.5)diffuseColor.rgb*=wood;')
      .replace('#include <opaque_fragment>',`
        float wax=ware<1.5?0.:ware<2.5?.3:ware<3.5?.95:ware<5.5?.85:ware<7.5?0.:ware<8.5?1.:.34;
        if(wax>0.){
          vec3 look=normalize(inRoom-cameraPosition),face=normalize(roomNormal);
          float graze=pow(1.-min(1.,abs(dot(look,face))),4.);
          vec3 mirrored=indoors(inRoom,reflect(look,face));
          vec3 tone=ware>2.5&&ware<3.5?diffuseColor.rgb*(.75+.5*graze):vec3(.07+.5*graze);
          outgoingLight+=mirrored*tone*wax;
        }
        #include <opaque_fragment>`)
  }
  m.customProgramCacheKey=()=>'varnished'
  return m
}
// The same mirror for a single polished sheet: the counter, or the bell on it.
export function polish(material,strength,metal=0){
  material.onBeforeCompile=shader=>{
    localLights(shader)
    Object.assign(shader.uniforms,roomState)
    placeInRoom(shader)
    shader.vertexShader='varying vec3 roomNormal;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      roomNormal=inverseTransformDirection(transformedNormal,viewMatrix);`)
    shader.fragmentShader='varying vec3 inRoom,roomNormal;\n'+roomGlow+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 look=normalize(inRoom-cameraPosition),face=normalize(roomNormal);
      float graze=pow(1.-min(1.,abs(dot(look,face))),4.);
      vec3 mirrored=indoors(inRoom,reflect(look,face));
      outgoingLight+=mirrored*mix(vec3(.06+.6*graze),diffuseColor.rgb*(.8+.4*graze),${metal.toFixed(2)})*${strength.toFixed(2)};
      #include <opaque_fragment>`)
  }
  material.customProgramCacheKey=()=>'polish '+strength+' '+metal
  return material
}
// Tongues of flame are torn by the draught: bright and whole at the coals,
// frayed and thin at the tips.
export function burning(material){
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,roomState)
    shader.vertexShader='varying vec3 tongue;\nuniform float time;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      tongue=position;
      float licked=position.y*position.y;
      transformed.x+=licked*(.16*sin(time*5.1+position.x*9.)+.09*sin(time*11.3+position.x*17.));`)
    shader.fragmentShader='varying vec3 tongue;\nuniform float time,flame;\nuniform sampler2D clouds;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        float lift=tongue.y/.62;
        float curl=texture2D(clouds,vec2(tongue.x*.5+.1*tongue.z,tongue.y*.42-time*.24)).r;
        float body=smoothstep(0.,.36,1.08-lift-1.15*(curl-.32));
        diffuseColor.rgb*=(.34+.72*body)*mix(1.1,.8,lift)*flame;
        diffuseColor.a=body*.82;`)
  }
  material.customProgramCacheKey=()=>'burning'
  return material
}
// Swap the outdoor finish of a finished group for the one above.
export function wax(root,finish){
  if(finish)root.traverse(m=>{if(m.isInstancedMesh&&m.material===finish)m.material=varnished(finish)})
}

// The world past the round windows: the roofs of the street with their lamps
// lit, and whatever the weather is doing at this address. 0 is a clear night
// with a falling star now and then, 1 is rain on the glass, 2 is petals.
export const weathered=`
  uniform float time,outside,walking,street;
  uniform vec3 blossom;
  uniform sampler2D clouds;
  float chance(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  // Two sizes of drop. Each clings, swells and runs, and bends the view.
  vec4 onPane(vec2 pane){
    if(outside<.5||outside>1.5)return vec4(0.);
    vec4 sum=vec4(0.);
    for(int i=0;i<2;i++){
      float n=i==0?9.:17.;
      vec2 p=(pane+.5)*vec2(n,n*.42);
      float lane=floor(p.x),run=chance(vec2(lane,float(i)*7.));
      p.y+=time*(.1+.25*run)+run*9.+.12*sin(time*1.4+run*40.);
      vec2 cell=vec2(lane,floor(p.y)),f=fract(p)-.5;
      float h=chance(cell+float(i)*31.);
      f.x+=.24*(h-.5)+.05*sin(p.y*9.);
      vec2 d=vec2(f.x,(f.y+.14)*2.2);
      float r=.15+.12*h,bead=(1.-smoothstep(r*.45,r,length(d)))*step(.34,h);
      float trail=(1.-smoothstep(.01,.075,abs(f.x)))*smoothstep(-.16,.02,f.y)*(1.-smoothstep(.0,.5,f.y))*step(.34,h)*.35;
      sum.xy+=bead*d/r;sum.z+=.5*bead+trail*.5;
    }
    return sum;
  }
  vec3 beyond(vec3 color,vec3 look,vec2 pane){
    float az=atan(look.x,-look.z)+walking*time*.011;
    for(int i=0;i<2;i++){
      float n=i==0?17.:9.,c=az*n+float(i)*3.7+street,id=floor(c),f=fract(c)-.5;
      float h=chance(vec2(id,float(i)+street)),wide=.34+.15*h;
      float wall=(i==0?.075:.022)+.055*h,peak=wall+.062*max(0.,1.-abs(f)/wide)*step(.2,fract(h*7.));
      peak=max(peak,(wall+.075+.02*h)*step(abs(f-.18),.045));
      float body=step(abs(f),wide)*(1.-smoothstep(peak-.0025,peak+.0025,look.y));
      body=max(body,(1.-smoothstep(-.004,.012,look.y-(i==0?.045:.008))));
      vec3 brick=i==0?vec3(.115,.082,.24):vec3(.04,.024,.092);
      vec2 room=vec2(f*4.2+.5,(wall-look.y)*(i==0?62.:46.));
      vec2 w=abs(fract(room)-.5),cell=floor(room);
      float lamp=chance(cell+id*3.1)*step(0.,room.y)*step(room.y,3.)*step(abs(f),wide-.06);
      float glow=step(.52,lamp)*(1.-smoothstep(.22,.3,w.x))*(1.-smoothstep(.27,.36,w.y))*(.8+.2*sin(time*.7+lamp*70.));
      brick+=vec3(1.5,.6,.13)*glow*(i==0?.6:1.);
      color=mix(color,brick,body);
    }
    if(outside<.5){
      float turn=floor(time/11.),k=fract(time/11.)*7.;
      vec2 from=vec2(chance(vec2(turn,1.))-.8,.15+.4*chance(vec2(turn,2.))),q=pane-from-vec2(.8,-.35)*k*.6;
      float along=dot(q,normalize(vec2(-.8,.35))),off=abs(dot(q,normalize(vec2(.35,.8))));
      color+=vec3(1.3,1.15,1.5)*step(0.,along)*(1.-smoothstep(0.,.24,along))*(1.-smoothstep(0.,.0055,off))*step(k,1.5);
    }else if(outside>1.5){
      for(int i=0;i<3;i++){
        float n=4.+2.2*float(i);
        vec2 p=pane*n+vec2(time*(.21+.06*float(i)),time*(.3+.07*float(i)))+float(i)*4.3;
        vec2 cell=floor(p),f=fract(p)-.5;
        float h=chance(cell);
        f+=.24*vec2(sin(time*1.1+h*30.),cos(time*.9+h*50.));
        float a=time*(1.+h)+h*20.;f=mat2(cos(a),-sin(a),sin(a),cos(a))*f;
        float petal=(1.-smoothstep(.07,.11,length(f*vec2(1.,1.9))))*step(.42,h);
        color=mix(color,blossom*(.95+.5*h),petal*.85);
      }
    }else color=mix(color,color*.82+vec3(.02,.03,.06),.7)+vec3(.12,.14,.22)*smoothstep(.985,1.,chance(vec2(floor(pane.x*60.+pane.y*8.),floor(pane.y*3.+time*9.))))*.5;
    return color;
  }
`

export function prepareRoomLight(maps){
  const {offset,repeat}=maps.glass
  roomState.pane.value=maps.glass
  roomState.paneUv.value.set(repeat.x,repeat.y,offset.x,offset.y)
  roomState.clouds.value=weather()
}
