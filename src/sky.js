import * as T from 'three'
import {mesh,random} from './art.js'
import {tau} from './motion.js'
import {waters} from './water.js'
import {weather} from './noise.js'
import {dusk} from './firmament.js'
import {chapter} from './almanac.js'
import {foxStars,foxLines,moonStars,moonLines} from './fox-chart.js'
import skyURL from '../assets/vesper.png'

// Stars, their connecting lines and the painted vault are at infinity.
// Their old sphere radii occasionally put them in front of the far coast.
function skyLines(g,options){
  const material=new T.LineBasicMaterial({
    ...options,transparent:true,fog:false,depthWrite:false,blending:T.AdditiveBlending
  })
  material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      gl_Position.z=gl_Position.w;`)
  }
  return new T.LineSegments(g,material)
}
function constellations(root,clock,secondMoon){
  const rnd=random(639),lines=[],points=[],magnitude=[]
  const vertex=(a,h)=>[Math.sin(a)*309,h*309,Math.cos(a)*309]
  for(let i=0;i<14;i++){
    let a=tau*i/14,h=.19+rnd()*.36,last
    for(let j=0;j<7;j++){
      a+=.023+.027*rnd();h+=rnd()*.165-.076
      const p=vertex(a,h)
      points.push(...p)
      magnitude.push(.54+.39*rnd())
      const planet=(-p[0]+p[1]*.329-.25*p[2])/(1.082*Math.hypot(...p))
      if(planet>.971){last=null;continue}
      if(last)lines.push(...last,...p)
      last=p
    }
  }
  for(let i=0;i<1190;i++){
    points.push(...vertex(rnd()*tau,.069+Math.pow(rnd(),1.26)*1.76))
    magnitude.push(.114+.73*Math.pow(rnd(),8))
  }
  // Close the otherwise empty polar cap. Uniform height on the unit sphere
  // gives an even scatter all the way to the zenith.
  const pole=1.829/Math.hypot(1,1.829)
  for(let i=0;i<204;i++){
    const a=rnd()*tau,h=pole+(1-pole)*rnd(),r=Math.sqrt(1-h*h)
    points.push(309*r*Math.sin(a),309*h,309*r*Math.cos(a))
    magnitude.push(.114+.73*Math.pow(rnd(),8))
  }
  const geometry=data=>new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(data,3))
  const dots=geometry(points)
  dots.setAttribute('magnitude',new T.Float32BufferAttribute(magnitude,1))
  const stars=new T.Points(dots,new T.ShaderMaterial({
    uniforms:{clock,secondMoon},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute float magnitude;
      uniform float clock,secondMoon;
      varying float power,temperature;
      void main(){
        vec3 ray=normalize(position);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(ray*316.,1.);
        gl_Position.z=gl_Position.w;
        float t=position.y+position.x*1.33;
        temperature=.5+.5*sin(t);
        float planet=dot(ray,normalize(vec3(-1.,.329,-.25)));
        power=(1.-smoothstep(.969,.976,planet))*magnitude*(.78+.22*cos(t+clock*(1.1+.62*temperature)))*smoothstep(.062,.182,ray.y);
        float moon=dot(ray,normalize(vec3(-.397,.426,-1.)));
        power*=1.-secondMoon*smoothstep(.9958,.9969,moon);
        gl_PointSize=1.17+power*14.;
      }`,
    fragmentShader:`
      varying float power,temperature;
      void main(){
        vec2 uv=abs(gl_PointCoord-.5)*2.;
        float r=length(uv);
        float rays=exp(-21.*min(uv.x,uv.y))*max(0.,1.-r);
        float core=1.-smoothstep(.065,.27,r);
        vec3 tint=mix(vec3(.44,.73,1.),vec3(1.,.68,.71),temperature);
        gl_FragColor=vec4(tint*(core*1.94+rays*.73+.64*exp(-3.9*r)),power);
        #include <colorspace_fragment>
      }`
  }))
  const chart=skyLines(geometry(lines),{color:0xf2d5ff,opacity:.223})
  stars.renderOrder=chart.renderOrder=-19
  root.add(stars,chart)
}
function constellation(sky,clock,lunar=false){
  // Fixed in the north. Project the flat drawing onto the sphere so the
  // tips don't clip the sky dome and camera travel causes no parallax.
  const starsAt=lunar?moonStars:foxStars,links=lunar?moonLines:foxLines
  const coords=starsAt.map(([x,y])=>new T.Vector3((x-121)*.0027+(lunar?.546:0),(lunar?.696:.53)+(56-y)*.0027,-1).setLength(312))
  const marks=new T.BufferGeometry().setFromPoints(coords)
  const joints=new T.BufferGeometry().setFromPoints(links.flatMap(([a,b])=>[coords[a],coords[b]]))
  const drawing=skyLines(joints,{color:lunar?0x97fafa:0xffd295,opacity:.53})
  const stars=new T.Points(marks,new T.ShaderMaterial({
    uniforms:{clock},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`uniform float clock; varying float amount;
      void main(){
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_Position.z=gl_Position.w;
        amount=.82+.18*cos(clock*2.+position.x);
        gl_PointSize=(12.+7.*amount)*(mod(float(gl_VertexID),5.)==0.?1.5:1.);
      }`,
    fragmentShader:`varying float amount;
      void main(){
        vec2 p=2.*abs(gl_PointCoord-.5);
        float r=length(p);
        float rays=exp(-23.*min(p.x,p.y))*max(0.,1.-r);
        gl_FragColor=vec4(${lunar?'vec3(.32,1.,.97)':'vec3(1.,.71,.36)'},amount*(.84*rays+exp(-4.8*r)+1.-smoothstep(.062,.175,r)));
        #include <colorspace_fragment>
      }`
  }))
  sky.add(drawing,stars)
  let last=-1
  return count=>{
    if(count===last)return
    last=count
    marks.setDrawRange(0,count)
    let visible=0
    for(const [a,b] of links){
      if(a>=count||b>=count)break
      visible+=2
    }
    joints.setDrawRange(0,visible)
  }
}
export function skyAndWater(scene){
  const map=new T.TextureLoader().load(skyURL)
  map.colorSpace=T.SRGBColorSpace;map.wrapS=T.RepeatWrapping
  const common={panorama:{value:map},weather:{value:weather()},clock:{value:0},west:{value:0},aurora:{value:0},secondMoon:{value:0}}
  scene.userData.firmament={map,dusk,common}
  const sky=mesh(scene,new T.SphereGeometry(342,52,30),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:common,
    vertexShader:`varying vec3 dir;void main(){
      dir=position;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      gl_Position.z=gl_Position.w;
    }`,
    fragmentShader:dusk+`varying vec3 dir;
    void main(){gl_FragColor=vec4(heavens(normalize(dir)),1.);
      #include <colorspace_fragment>
    }`
  }))
  // Draw after opaque scenery to avoid evaluating the atmosphere behind walls.
  sky.renderOrder=16
  constellations(sky,common.clock,common.secondMoon)
  const water=waters(scene,common),fox=constellation(sky,common.clock),moon=constellation(sky,common.clock,true)
  return (t,camera,s)=>{
    sky.position.copy(camera.position)
    fox(s.journal?.earned.size??0)
    moon(s.voyage?.marks.size??0)
    const story=s.voyage
    const ended=story?.stage===chapter.length,show=story?.panel?.kind==='finale'&&story.panel.index>=3
    common.aurora.value=story?Math.max(show?1:ended?.39:0,Math.min(1,Math.max(story.flare,story.firstLight)/4)):0
    common.secondMoon.value=ended?1:show?1-T.MathUtils.smoothstep(story.flare,6.4,9):0
    common.clock.value=t;common.west.value=T.MathUtils.smoothstep(-s.p.x,3,28)
    water(s.p,s.stride)
  }
}
