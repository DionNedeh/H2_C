import * as T from 'three'
import {mesh,random,rgb} from './art.js'
import {v,tau} from './motion.js'
import {tide} from './land.js'
import skyURL from '../assets/vesper.png'

// The same view-dependent sky and planet are used by the water and the dome.
const dusk=`
uniform sampler2D panorama;
uniform float west;
vec3 heavens(vec3 ray){
  float altitude=asin(clamp(ray.y,-1.,1.));
  vec2 st=vec2(.5+atan(ray.x,-ray.z)/6.283185,.536+altitude*.448);
  vec3 space=texture2D(panorama,vec2(st.x,clamp(st.y,.003,.998))).rgb;
  space*=vec3(.84,.89,1.12);
  float warm=clamp(west*.62+.58*smoothstep(.1,.98,-ray.x),0.,1.);
  vec3 haze=mix(vec3(.095,.046,.19),vec3(1.,.398,.214),warm);
  space=mix(space,space*vec3(.66,1.24,1.01)+vec3(.0,.076,.096),warm*.85);
  space=mix(space,haze,(1.-smoothstep(-.1,.42,ray.y))*warm*.87);
  vec3 center=normalize(vec3(-1.,.313,-.25));
  float d=dot(ray,center);
  vec3 behind=space;
  if(d>.69){
    vec3 side=normalize(cross(center,vec3(0.,1.,0.)));
    vec2 p=vec2(dot(ray,side),dot(ray,cross(side,center)))/.215;
    float radius=length(p);
    vec2 q=mat2(.977,-.212,.212,.977)*p;
    float ring=length(q*vec2(1.,5.9));
    float bands=.68+.17*sin(108.*ring)+.12*sin(54.*ring);
    float mask=smoothstep(1.09,1.14,ring)*(1.-smoothstep(2.21,2.24,ring));
    mask*=.19+.81*smoothstep(.0,.035,abs(ring-1.8));
    vec3 belt=vec3(1.85,.84,.454)*bands;
    space+=belt*mask*.52;
    space+=vec3(.2,.085,.053)*exp(-5.*abs(radius-1.));
    if(radius<1.){
      vec3 n=vec3(q,sqrt(1.-radius*radius));
      float a=q.y+sin(q.x*9.+q.y*12.)*.023+.046*n.z;
      float detail=.47+.17*cos(42.*a)+.08*sin(a*97.)+.19*cos(a*14.+sin(q.x*5.));
      vec3 col=mix(vec3(.222,.138,.301),vec3(1.1,.66,.418),detail);
      col*=.342+1.09*max(0.,dot(n,normalize(vec3(1.,-.24,.47))));
      col+=vec3(.85,.367,.19)*pow(1.-n.z,2.);
      space=mix(space,col,.96);
      if(q.y<0.)space+=belt*mask*.77;
    }
    float dawn=length(p-vec2(.312,-1.24));
    space+=vec3(1.2,.54,.184)*(.24/(dawn+.079)+1.47*(1.-smoothstep(.074,.092,dawn)));
    space=mix(behind,space,smoothstep(.69,.845,d));
  }
  // Ridges fade from plum to apricot across the mirror lake.
  if(ray.x<-.21&&abs(ray.y)<.22){
    float angle=atan(ray.z,-ray.x);
    float visibility=smoothstep(.21,.83,-ray.x);
    for(int i=0;i<4;i++){
      float f=float(i);
      float x=angle*13.+f*27.;
      float y=.092-f*.022+.021*sin(x)+.009*cos(x*3.513)+.006*sin(x*7.237)+.003*cos(x*14.24);
      float mist=1.-smoothstep(-.01,.052,ray.y);
      vec3 ridge=mix(vec3(.57,.277,.336),vec3(.115,.087,.236),f*.31);
      ridge=mix(ridge,vec3(.74,.412,.408),mist*.59);
      float edge=1.-smoothstep(y-.003,y+.004,ray.y);
      space=mix(space,ridge,visibility*(.59+.08*f)*edge*smoothstep(-.22,-.16,ray.y));
    }
  }
  return space;
}`
export function skyAndWater(scene){
  const map=new T.TextureLoader().load(skyURL)
  scene.userData.firmament={map,dusk}
  map.colorSpace=T.SRGBColorSpace;map.wrapS=T.RepeatWrapping
  const common={panorama:{value:map},clock:{value:0},west:{value:0}}
  const sky=mesh(scene,new T.SphereGeometry(215,64,40),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:common,
    vertexShader:`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:dusk+`varying vec3 dir;
    void main(){gl_FragColor=vec4(heavens(normalize(dir)),1.);
      #include <colorspace_fragment>
    }`
  }))
  sky.renderOrder=-20
  const rnd=random(639),lines=[],points=[]
  for(let i=0;i<14;i++){
    let a=tau*i/14,h=.177+rnd()*.36,last
    for(let j=0;j<7;j++){
      a+=.023+.027*rnd();h+=rnd()*.165-.076
      const p=[Math.sin(a)*117,h*117,Math.cos(a)*117]
      points.push(...p)
      if(last)lines.push(...last,...p)
      last=p
    }
  }
  const geometry=data=>new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(data,3))
  const stars=new T.Points(geometry(points),new T.PointsMaterial({size:.53,color:0xffddff,transparent:true,fog:false,depthWrite:false,blending:T.AdditiveBlending}))
  sky.add(stars,new T.LineSegments(geometry(lines),new T.LineBasicMaterial({color:0xe9c6ff,transparent:true,fog:false,opacity:.28,depthWrite:false})))
  const mirror=new T.PerspectiveCamera(),reflection=new T.WebGLRenderTarget(480,288,{type:T.HalfFloatType})
  mirror.layers.set(2)
  const view=new T.Matrix4(),enabled={value:0},steps={value:v()},legs=[v(800),v(800)]
  const uniforms={...common,image:{value:reflection.texture},mirrorView:{value:view},live:enabled,walker:{value:legs},feet:steps}
  function water(x,y,z,r){
    const material=new T.ShaderMaterial({
      uniforms,vertexShader:`varying vec3 pos;void main(){
        pos=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);}`,
      fragmentShader:dusk+`
      varying vec3 pos;uniform float clock,live;uniform vec3 walker[2],feet;
      uniform sampler2D image;uniform mat4 mirrorView;
      void main(){
        vec2 p=pos.xz;
        float t=clock;
        float f=sin(p.y*7.+t*1.22+sin(p.x*2.8+t)*1.14);
        float g=cos(p.x*9.2+p.y*13.-t*2.1+sin(p.x*3.-t));
        float h=sin(p.y*24.+cos(p.x*7.+t)*2.+t*1.86);
        float soften=1.-smoothstep(16.,79.,length(pos-cameraPosition));
        vec2 offset=vec2(f+g,g+h)*(.001+.006*soften);
        float rip=0.;
        for(int i=0;i<3;i++){
          vec3 origin=i==2?feet:walker[i];
          float dist=length(p-origin.xz);
          float ring=.5+.5*cos(12.*dist-t*6.);
          rip+=pow(ring,9.)*(1.-smoothstep(.1,i==2?1.43:3.68,dist))*(1.-smoothstep(.18,.7,abs(pos.y-origin.y)));
        }
        vec3 n=normalize(vec3(offset.x,1.,offset.y+rip*.05));
        vec3 ray=normalize(pos-cameraPosition);
        vec3 dir=reflect(ray,n);
        vec3 reflected=heavens(dir);
        if(live>.5&&pos.y<-.1){
          vec4 projected=mirrorView*vec4(pos,1.);
          vec2 uv=projected.xy/projected.w*.5+.5+offset*.37;
          vec4 object=texture2D(image,clamp(uv,.001,.999));
          reflected=mix(reflected,object.rgb,object.a*.87);
        }
        vec3 deep=mix(vec3(.019,.025,.088),vec3(.185,.085,.139),west);
        vec3 color=mix(deep,reflected,.34+.58*pow(1.-abs(ray.y),2.));
        color+=vec3(.72,.35,.114)*rip*(.92+.21*h);
        color+=vec3(.109,.219,.261)*soften*pow(max(0.,.51*f+.3*g+.19*h),11.);
        vec3 lights[4];
        lights[0]=vec3(-4.,.68,5.47);lights[1]=vec3(-1.1,.56,1.);
        lights[2]=vec3(24.,1.61,-14.);lights[3]=vec3(-36.,.94,-10.);
        for(int j=0;j<4;j++){
          vec3 from=lights[j]-pos;
          color+=vec3(1.41,.732,.245)*pow(max(0.,dot(dir,normalize(from))),64.)/(1.+dot(from,from)*.21);
        }
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
    })
    const pool=mesh(scene,r?new T.CircleGeometry(r,72):new T.PlaneGeometry(236,236),material,x,y,z)
    pool.rotation.x=-Math.PI/2
  }
  water(-2,tide,-29)
  water(27,.934,-11,3.94)
  scene.userData.steps=legs
  const dir=v(),clear=rgb(0)
  // Mirror only the moving buildings, shoreline highlights and their lights.
  // The rest of the scene never incurs a second full render.
  scene.userData.reflect=(renderer,camera,p,high)=>{
    enabled.value=0
    if(!high||p.x>2||p.z< -57||p.z>3)return
    camera.getWorldDirection(dir)
    mirror.position.copy(camera.position);mirror.position.y=2*tide-camera.position.y
    dir.y=-dir.y
    mirror.up.set(0,-1,0)
    mirror.lookAt(dir.add(mirror.position))
    mirror.projectionMatrix.copy(camera.projectionMatrix)
    mirror.updateMatrixWorld()
    view.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
    renderer.getClearColor(clear)
    const alpha=renderer.getClearAlpha(),shadow=renderer.shadowMap.autoUpdate
    renderer.shadowMap.autoUpdate=false
    renderer.setRenderTarget(reflection);renderer.setClearColor(0,0)
    renderer.render(scene.parent||scene,mirror)
    renderer.setRenderTarget(null);renderer.setClearColor(clear,alpha);renderer.shadowMap.autoUpdate=shadow
    enabled.value=1
  }
  return (t,camera,s)=>{
    sky.position.copy(camera.position)
    common.clock.value=t;common.west.value=T.MathUtils.smoothstep(-s.p.x,3,28)
    steps.value.copy(s.p)
    stars.material.opacity=.79+.16*Math.sin(t*1.75)
  }
}
