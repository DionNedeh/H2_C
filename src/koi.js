import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {luminousMap} from './lamplight.js'
import {pointScale} from './rendering.js'
import {v,up,tau,clamp} from './motion.js'
import {geo,halo,joint,random,rgb,sweep,texture} from './art.js'
import {blended} from './fx.js'

export const scales=texture(512,(ctx,n)=>{
  const rand=random(627)
  ctx.scale(2,2);n/=2
  const grad=ctx.createLinearGradient(0,0,0,n)
  ;['#ffe5ad','#ff810c','#ff5810','#ff9635','#ffedbf'].forEach((col,i)=>grad.addColorStop(i/4,col))
  ctx.fillStyle=grad;ctx.fillRect(0,0,n,n)
  for(let k=0;k<420;k++){
    ctx.beginPath();ctx.arc(rand()*n,rand()*n,rand()*1.7+.38,0,tau)
    ctx.fillStyle=k%2?'#eb3d1d4f':'#ffe4a040';ctx.fill()
  }
  ctx.fillStyle='#ffedca'
  for(const [x,y] of [[60,58],[194,69],[131,156],[39,180]]){
    ctx.beginPath();ctx.ellipse(x,y,23,28,.3,0,tau);ctx.fill()
  }
  ctx.lineWidth=1.5;ctx.strokeStyle='#fff5ac9f'
  for(let j=-1;j<20;j++)for(let k=0;k<11;k++){
    const x=25*k+(j%2)*12,y=14*j
    ctx.beginPath();ctx.arc(x,y,13,.08,3.07);ctx.stroke()
    ctx.strokeStyle='#fff4ba62';ctx.lineWidth=.7
    ctx.beginPath();ctx.arc(x-.5,y+1,9,.54,2.58);ctx.stroke()
    ctx.strokeStyle='#ffcb81be';ctx.lineWidth=1.19
    ctx.fillStyle='#fffac8aa';ctx.beginPath();ctx.arc(x+5,y+8,1,0,tau);ctx.fill()
  }
})

// The whole fish is one mesh, so a koi costs a single draw. Each corner says
// what it belongs to and how loosely it hangs, and the shader sends one wave
// through all of it, from the gills to the last fringe of the veil tail.
const skin=0,fin=1,detail=2
function wear(g,kind,color,side=0){
  const n=g.attributes.position.count,tint=new Float32Array(n*4),flex=new Float32Array(n*4)
  const c=rgb(color)
  for(let i=0;i<n;i++){tint.set([c.r,c.g,c.b,1],4*i);flex.set([kind,0,side,0],4*i)}
  g.setAttribute('color',new T.BufferAttribute(tint,4))
  g.setAttribute('flex',new T.BufferAttribute(flex,4))
  return g
}
// A fin is a sheet of silk between a root and a tip. `spine` is its middle,
// `span` the half-width at right angles to it. Both may curve on the way.
const ember=rgb(0xff6a12),apricot=rgb(0xffa848),cream=rgb(0xfff0cf)
function veil(spine,span,{side=0,loose=1,rows=14,columns=8,root=.94,tip=.3}={}){
  const position=[],uv=[],tint=[],flex=[],index=[],c=rgb(0)
  for(let i=0;i<=rows;i++)for(let j=0;j<=columns;j++){
    const u=i/rows,a=j/columns*2-1
    const p=spine(u,a).addScaledVector(span(u),a)
    position.push(p.x,p.y,p.z);uv.push(a,u)
    c.copy(ember).lerp(apricot,Math.min(1,u*2.4)).lerp(cream,T.MathUtils.smoothstep(u+.12*Math.abs(a),.42,1))
    tint.push(c.r,c.g,c.b,T.MathUtils.lerp(root,tip,u*u))
    flex.push(fin,u*loose,side,a)
    if(i&&j){
      const n=i*(columns+1)+j,m=n-columns-1
      index.push(m-1,m,n,m-1,n,n-1)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('color',new T.Float32BufferAttribute(tint,4))
  g.setAttribute('flex',new T.Float32BufferAttribute(flex,4))
  g.setIndex(index);g.computeVertexNormals();return g
}
const swell=u=>Math.sin(Math.PI*Math.min(1,.09+.91*u)**.7)
let koi
function sculpt(){
  const parts=[]
  const body=sweep([v(0,0,-.76),v(0,.02,-.46),v(0,.04,-.1),v(0,.018,.24),v(0,-.004,.45),v(0,-.012,.565)],
    [.046,.108,.17,.204,.199,.142,.03],1.12,28,40)
  parts.push(wear(body,skin,0xffffff))
  const round=(shape,color,x,y,z,r,flat=1)=>{
    const g=geo[shape].clone().scale(r*flat,r,r).translate(x,y,z)
    parts.push(wear(g,detail,color))
  }
  for(const s of [-1,1]){
    round('orb',0xf9d798,s*.128,.035,.383,.066)
    round('orb',0x260d38,s*.137,.036,.389,.056)
    round('bud',0xffffea,s*.171,.06,.411,.018)
    round('bud',0xe9c8ff,s*.178,.018,.398,.009)
    // Whiskers trail back from the corners of the mouth.
    for(const [r,z,drop] of [[.17,.3,.05],[.11,.42,.085]]){
      const g=sweep([v(s*.05,-.075,.5),v(s*(.05+r*.5),-.085-drop*.4,z+.1),v(s*(.06+r),-.09-drop,z-.06)],[.0085,.006,.001],1,6,10)
      parts.push(wear(g,detail,0xffd79a))
    }
    // Pectorals like the sleeves of a robe.
    parts.push(veil((u,a)=>v(s*(.15+.42*u**.86),-.07-.1*u-.05*u*u,.2-.5*u**1.25-.05*a*a*u),
      u=>v(s*.035*u,.004,.2*swell(u)),{side:s,rows:16,columns:10,tip:.26}))
    // Small pelvic fins beneath, swept back.
    parts.push(veil(u=>v(s*(.09+.13*u),-.13-.09*u,-.2-.27*u),u=>v(s*.02,.01,.075*swell(u)),{side:s*.6,rows:8,columns:5,loose:.7}))
    // Two long lobes of the veil tail.
    parts.push(veil((u,a)=>v(0,s*(.035+.44*u**.82-.06*u*u),-.69-.86*u+.05*a*a*u),
      u=>v(.012*s,.17*swell(u)+.012,-.055*u*s*s),{rows:20,columns:9,tip:.2}))
  }
  // The gauze between them, and a sail down the back.
  parts.push(veil((u,a)=>v(0,.015*a,-.7-.6*u+.12*a*a*u),u=>v(.02*u,.05+.2*u,0),{rows:14,columns:9,root:.7,tip:.12}))
  parts.push(veil(u=>v(0,.168+.1*Math.sin(Math.PI*u**.62)-.07*u,.24-.76*u),u=>v(0,.085*Math.sin(Math.PI*Math.min(1,.1+.86*u)),-.05),{rows:16,columns:5,loose:.55,tip:.5}))
  parts.push(veil(u=>v(0,-.15-.1*u,-.42-.2*u),u=>v(0,.01,.07*swell(u)),{rows:7,columns:4,loose:.6}))
  const geometry=mergeGeometries(parts)
  for(const g of parts)g.dispose()
  geometry.computeBoundingSphere()
  geometry.boundingSphere.radius+=.35
  const silk=new T.MeshStandardMaterial({map:scales,emissiveMap:scales,emissive:0xffb952,emissiveIntensity:.79,roughness:.29,
    vertexColors:true,transparent:true,side:T.DoubleSide,forceSinglePass:true})
  const root=new T.Group(),fish=new T.Mesh(geometry,silk)
  fish.name='Koi';fish.userData.shared=true;fish.renderOrder=1
  root.add(fish)
  joint(root,0,0,-.673).name='Koi tail'
  const swimming=beat=>shader=>{
    luminousMap(shader)
    shader.uniforms.beat=beat
    shader.vertexShader='attribute vec4 flex;uniform float beat;varying vec4 weave;\n'+shader.vertexShader.replace('#include <beginnormal_vertex>',`
      #include <beginnormal_vertex>
      float loose=flex.y,back=clamp((.5-position.z)/1.26,0.,1.72);
      // The wave runs from head to tail at a steady length and widens on the
      // way. What hangs loosely answers later and swings farther.
      float swayed=.011+.098*back*back,phase=beat+position.z*3.35-loose*.62;
      float bend=swayed*sin(phase)+.055*loose*sin(phase-.9);
      float slope=swayed*3.35*cos(phase)-.156*back*sin(phase);
      objectNormal=normalize(vec3(objectNormal.x-slope*objectNormal.z,objectNormal.y,objectNormal.z+slope*objectNormal.x));
      weave=vec4(flex.x,flex.w,loose,sin(phase));
    `).replace('#include <begin_vertex>',`
      #include <begin_vertex>
      // Side fins scull at half the beat and are drawn back by the stroke.
      float stroke=beat*.5+flex.z*.6-loose*1.75;
      transformed.y+=abs(flex.z)*loose*(.13*sin(stroke)+.03);
      transformed.z-=abs(flex.z)*loose*.075*cos(stroke);
      transformed+=normal*(.03*loose*sin(beat*1.25-loose*6.4+flex.w*2.4));
      transformed.x+=bend;
    `)
    shader.fragmentShader='varying vec4 weave;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      vec4 sampledDiffuseColor=weave.x>.5?vec4(1.):texture2D(map,vMapUv);
      diffuseColor*=sampledDiffuseColor;
    `).replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 dyed=weave.x>.5?vColor.rgb:vec3(1.);
      if(weave.x>.5&&weave.x<1.5){
        // Rays fan out through the silk to a scalloped, fraying hem.
        float ray=.5+.5*cos(weave.y*26.),far=weave.z;
        float hem=1.-smoothstep(.8,1.,abs(weave.y)+.12*far*ray)*.85;
        float fringe=1.-smoothstep(.84+.12*ray,1.02,far+.1*weave.y*weave.y);
        dyed*=.7+.5*pow(ray,3.);
        diffuseColor.rgb*=.8+.3*ray;
        diffuseColor.a*=hem*fringe*(.62+.38*pow(ray,2.));
        if(diffuseColor.a<.02)discard;
      }
    `).replace('#include <opaque_fragment>',`
      float gleam=pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),2.);
      outgoingLight+=vec3(.59,.34,.131)*gleam*(weave.x<.5?1.:.4);
      #include <opaque_fragment>
    `)
    shader.fragmentShader=shader.fragmentShader.replace('totalEmissiveRadiance *= sampledDiffuseColor.rgb;',
      'totalEmissiveRadiance *= sampledDiffuseColor.rgb*dyed*(weave.x>1.5?.35:1.);')
  }
  return {root,silk,swimming}
}
export function fish(scene,scale){
  koi??=sculpt()
  const root=koi.root.clone(),beat={value:0},silk=koi.silk.clone()
  silk.onBeforeCompile=koi.swimming(beat)
  root.traverse(m=>{if(m.material===koi.silk)m.material=silk})
  scene.add(root);root.scale.setScalar(scale)
  halo(root,0,0,-.18,2.16,0xff862e,.34)
  const face=new T.Object3D(),heading=v()
  let last=null,roll=0,pace=1
  return (point,dir,t,hurry=0)=>{
    const dt=last===null?1:Math.min(.125,Math.max(0,t-last)),first=last===null;last=t
    root.position.copy(point)
    // Lean into a turn as a bird does, and beat faster against a current.
    const turn=first||!dt?0:clamp((heading.z*dir.x-heading.x*dir.z)/dt,-2,2)
    heading.copy(dir)
    roll=T.MathUtils.damp(roll,-.34*turn+.1*Math.sin(t*2.1),5,dt)
    pace=T.MathUtils.damp(pace,1+.75*hurry,4,dt)
    face.lookAt(dir);face.rotateZ(roll)
    root.quaternion.slerp(face.quaternion,1-Math.exp(-15*dt))
    beat.value=first?t*7.3:beat.value+dt*pace*(7.3+.84*Math.cos(3.2*t))
  }
}

// A woven path: a loose braid of water and light around the line that Nyx
// rides. All of its strands are one mesh, wound and unwound by the shader.
//   radius m · phase · turns, rad/m · half-width m · what it is made of
const light=0,ribbon=1,film=2,wire=3
const braid=[
  [.008,0,0,.034,light],
  [.02,0,.35,.34,film],
  ...[0,1,2].map(i=>[.13,i*tau/3,.62,.105,ribbon]),
  ...[0,1].map(i=>[.2,i*Math.PI+.7,-.44,.075,ribbon]),
  ...[0,1,2,3].map(i=>[.235+.03*(i%2),i*tau/4+.3,i%2?1.05:-.88,.0085,wire])
]
const flowing=`
  float wind(vec4 coil,float s,float t){return coil.y+s*coil.z+t*(coil.z>0.?.55:-.4);}
`
export function stream(scene,curve,first){
  const g=joint(scene),length=curve.getLength(),slices=clamp(Math.ceil(length*3.4),60,170)
  const rows=slices+1,count=2*rows*braid.length
  const channel=(n,size=3)=>new T.BufferAttribute(new Float32Array(n*size),size)
  const centre=channel(count),nrm=channel(count),bin=channel(count),lace=channel(count,4),coil=channel(count,4)
  const index=new Uint16Array(6*braid.length*slices)
  const axis=v(1,0,0),side=v(),point=v(),tangent=v()
  // Every strand uses the same frame. Write the first one directly
  // into the buffers, with one arc-length lookup for both samples.
  for(let i=0;i<=slices;i++){
    const t=curve.getUtoTmapping(i/slices)
    curve.getTangent(t,tangent)
    side.crossVectors(tangent,axis).normalize();axis.crossVectors(side,tangent).normalize()
    curve.getPoint(t,point)
    for(let k=2*i;k<=2*i+1;k++){
      centre.setXYZ(k,point.x,point.y,point.z);nrm.setXYZ(k,axis.x,axis.y,axis.z);bin.setXYZ(k,side.x,side.y,side.z)
    }
  }
  for(let j=0;j<braid.length;j++){
    const [radius,phase,twist,half,made]=braid[j],from=2*j*rows
    if(j)for(const attr of [centre,nrm,bin])attr.array.copyWithin(3*from,0,6*rows)
    for(let i=0;i<=slices;i++){
      const k=from+2*i
      lace.setXYZW(k,-1,made,length*i/slices,i/slices);lace.setXYZW(k+1,1,made,length*i/slices,i/slices)
      coil.setXYZW(k,radius,phase,twist,half);coil.setXYZW(k+1,radius,phase,twist,half)
      if(i){
        const a=6*(j*slices+i-1)
        index[a]=k-2;index[a+1]=k-1;index[a+2]=k+1
        index[a+3]=k-2;index[a+4]=k+1;index[a+5]=k
      }
    }
  }
  const geometry=new T.BufferGeometry()
  for(const [name,data] of Object.entries({position:centre,nrm,bin,lace,coil}))geometry.setAttribute(name,data)
  geometry.setIndex(new T.BufferAttribute(index,1));geometry.computeBoundingSphere();geometry.boundingSphere.radius+=1
  const uniforms={t:{value:0},pointScale,span:{value:length},rider:{value:new T.Vector2(-99,0)},grow:{value:1e3},pulse:{value:-9},fade:{value:1},
    core:{value:rgb(first?0xfff0bd:0xe9fdff)},glow:{value:rgb(first?0xffa437:0x55cdff)},deep:{value:rgb(first?0xff5f3c:0x9a6bff)}}
  const cloth=new T.Mesh(geometry,new T.ShaderMaterial({uniforms,side:T.DoubleSide,forceSinglePass:true,...blended,
    vertexShader:`attribute vec3 nrm,bin;attribute vec4 lace,coil;
    uniform float t,span,pointScale;uniform vec2 rider;
    varying vec4 st;varying float near,wake;
    ${flowing}
    void main(){
      float s=lace.z,a=wind(coil,s,t);
      float d=s-rider.x;
      // The braid opens around Nyx like water at a bow and closes behind him.
      wake=rider.y*exp(-d*d*.22);
      float ends=.25+.75*smoothstep(0.,2.4,s)*smoothstep(0.,2.4,span-s);
      float r=coil.x*ends*(.82+.18*sin(s*.8-t*1.7+coil.y))*(1.+1.5*wake);
      vec3 out_=nrm*cos(a)+bin*sin(a),p=position+out_*r;
      vec3 along=normalize(cross(nrm,bin))+coil.z*coil.x*(bin*cos(a)-nrm*sin(a));
      vec4 eye=viewMatrix*modelMatrix*vec4(p,1.);
      vec3 across=normalize(cross(along,p-cameraPosition)+vec3(1e-5));
      float wide=coil.w*(1.+.3*sin(s*1.7-t*2.6+coil.y));
      if(lace.y==1.)wide*=.45+.55*abs(cos(s*.8+coil.y-t*.8));
      float px=wide*projectionMatrix[1][1]*540.*pointScale/max(.05,-eye.z);
      float grow=max(1.,1.1/max(.02,px));
      p+=across*lace.x*wide*min(grow,5.);
      gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(p,1.);
      st=vec4(lace.x,s,lace.y,coil.y);
      near=smoothstep(.55,3.4,-eye.z)/grow;
    }`,
    fragmentShader:`uniform float t,span,grow,pulse,fade;uniform vec3 core,glow,deep;
    varying vec4 st;varying float near,wake;
    float line(float y,float at,float w){float d=(y-at)/w;return exp(-d*d);}
    void main(){
      float y=st.x,s=st.y,h=abs(y),made=st.z,a;
      // Pulses of brighter water overtake one another towards the far end.
      float surge=pow(.5+.5*sin(s*.72-t*3.1),5.)+.5*pow(.5+.5*sin(s*1.23-t*4.7+2.),7.);
      vec3 c;
      if(made<.5){a=(.5+.5*surge)*exp(-3.2*y*y)*(1.-h);c=mix(core,glow,.25*h);}
      else if(made<1.5){
        float fold=y+.35*sin(s*1.6-t*2.4+st.w);
        float grain=.5+.5*sin(fold*9.+sin(s*2.1-t*5.)*1.3);
        a=(1.-h*h)*(.1+.24*grain*grain+.2*surge)+.3*line(h,.88,.1);
        c=mix(deep,glow,smoothstep(-.8,.7,fold));c=mix(c,core,.55*grain*surge);
      }else if(made<2.5){
        float web=line(y,.62*sin(s*1.9-t*2.3),.07)+line(y,.55*sin(s*2.7-t*3.4+2.),.055)+line(y,-.48*sin(s*1.3-t*1.9+4.),.06);
        a=(1.-h)*(1.-h)*.09+.17*web*(1.-h*h);
        c=mix(glow,core,.35+.5*web);
      }else{a=.34+.66*surge;a*=1.-h*h;c=mix(glow,core,.4+.5*surge);}
      float front=grow-s,front2=s-pulse;
      float drawn=smoothstep(0.,1.6,front),spark=exp(-front*front*.5)+1.2*exp(-front2*front2*.16);
      a=a*(1.+.7*wake)+spark*(1.-h)*(made==2.?.07:.3);
      c=mix(c,core,clamp(spark,0.,1.));
      a*=drawn*near*fade*smoothstep(0.,.5,s)*smoothstep(0.,.5,span-s);
      a=min(a,1.);
      if(a<.003)discard;
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
      gl_FragColor=vec4(gl_FragColor.rgb*a,a*(made==1.?.16:0.));
    }`}))
  cloth.name='Koi path'
  g.add(cloth)
  // Glints carried along in the current, each over its own short stretch.
  const beads=channel(1500),attrs=channel(beads.count),flow=channel(beads.count),rnd=random(916)
  for(let j=0;j<beads.count;j++){
    const u=rnd(),t=curve.getUtoTmapping(u)
    curve.getPoint(t,point);curve.getTangent(t,tangent)
    beads.setXYZ(j,point.x,point.y,point.z);flow.setXYZ(j,tangent.x,tangent.y,tangent.z)
    attrs.setXYZ(j,u,rnd()*tau,.082+rnd()**4*.351)
  }
  const drops=new T.BufferGeometry()
  drops.setAttribute('position',beads)
  drops.setAttribute('flow',flow)
  drops.setAttribute('phase',attrs)
  g.add(new T.Points(drops,new T.ShaderMaterial({
    uniforms:{t:uniforms.t,pointScale,span:uniforms.span,grow:uniforms.grow,fade:uniforms.fade,rider:uniforms.rider,fire:{value:rgb(first?0xffaa36:0x77dcff)}},
    depthWrite:false,blending:T.AdditiveBlending,transparent:true,
    vertexShader:`attribute vec3 phase,flow; uniform float t,pointScale,span,grow,fade;uniform vec2 rider; varying float bloom;
      void main(){
        float a=t*2.+phase.x*41.+phase.y,leg=fract(t*.31+phase.y*3.7),d=phase.x*span-rider.x;
        vec3 p=position+vec3(sin(a),cos(a),cos(a*2.))*phase.z*(1.+1.4*rider.y*exp(-d*d*.2))+flow*(leg-.5)*2.4;
        vec4 q=modelViewMatrix*vec4(p,1.);
        bloom=(.57+.43*cos(phase.x*32.-t*3.+phase.y))*sin(leg*3.1416)*fade*step(phase.x*span,grow)*smoothstep(.5,2.6,-q.z);
        gl_Position=projectionMatrix*q;gl_PointSize=pointScale*clamp(58.*(.45+.55*bloom)*(.5+2.*phase.z)/-q.z,1.,17.);
      }`,
    fragmentShader:`varying float bloom; uniform vec3 fire;
      void main(){
        float d=length(gl_PointCoord-.5)*2.,a=exp(-5.*d*d)-.007;
        if(a<=0.)discard;
        gl_FragColor=vec4(fire*(1.+.8*a),bloom*a);
        #include <colorspace_fragment>
      }`
  })))
  const swim=fish(g,first?1.26:1.08),here=v(),dir=v()
  let trail=.035,dirSign=1,hold=null,pace=0,ridden=null,growing=false,pulsing=false
  return {g,length,line:null,
    // Unroll from the launch, or send one wave of light down the whole path.
    unroll(){growing=true;uniforms.grow.value=0},
    chime(){pulsing=true;uniforms.pulse.value=-3},
    dissolve(dt){uniforms.fade.value=Math.max(0,uniforms.fade.value-dt*1.25);return uniforms.fade.value<=0},
    update(t,dt,rider){
      uniforms.t.value=t
      if(growing&&(uniforms.grow.value+=dt*(26+length*1.1))>length+4){growing=false;uniforms.grow.value=1e3}
      if(pulsing&&(uniforms.pulse.value+=dt*(16+length*.6))>length+9){pulsing=false;uniforms.pulse.value=-99}
      uniforms.rider.value.y=T.MathUtils.damp(uniforms.rider.value.y,rider?1:0,rider?9:4,dt)
      if(rider)uniforms.rider.value.x=rider.u*length
      // It makes for its place ahead of Nyx faster and faster, holds it as
      // long as he rides, and goes back to its round at a swimmer's pace.
      if(rider){
        const sign=rider.reverse?-1:1,place=clamp(rider.u+sign*3.5/rider.length,.018,.982),most=dt*45/length
        // One that is born under him is there already.
        if(hold===null){hold=1;trail=place}
        hold=T.MathUtils.damp(hold,1,7,dt)
        const was=trail
        // Close to him it keeps his pace from the first moment, or he would
        // swim through it.
        const gap=Math.abs(place-trail)*length
        if(ridden!==null)trail+=(rider.u-ridden)*(1-T.MathUtils.smoothstep(gap,4,10))
        trail=clamp(trail+clamp((place-trail)*(1-Math.exp(-22*hold*hold*dt)),-most,most),.018,.982)
        if(dt>0)pace=(trail-was)/dt
        ridden=rider.u
        // It turns round to lead him once it is there.
        dirSign=gap<4?sign:Math.sign(place-trail)
      }else{
        ridden=null;hold=T.MathUtils.damp(hold??0,0,5,dt)
        const round=.49+.45*Math.sin(t*.755-1.34)
        pace=T.MathUtils.damp(pace,clamp(3.4*(round-trail),-.5,.5),12,dt)
        trail=clamp(trail+pace*dt,.018,.982)
        // Nose first, whichever way that is.
        if(Math.abs(pace)>.02)dirSign=Math.sign(pace)
      }
      const at=curve.getUtoTmapping(trail)
      curve.getTangent(at,dir).multiplyScalar(dirSign)
      swim(curve.getPoint(at,here).addScaledVector(up,.61+.51*hold+.152*Math.sin(t*3)),dir,t,rider?1:0)
    },
    dispose(){
      // The other koi still wear this shape. Only the silk is its own.
      g.traverse(m=>{
        if(m.userData.shared){m.material.dispose();return}
        if(!m.material)return
        m.material.dispose()
        if(!m.isSprite)m.geometry.dispose()
      })
    }}
}

// The road that Nyx draws for the inn: a string of lit drops that swell in
// turn, so the eye is led the way he walked.
export function stringOfLights(scene,limit=1600){
  const geometry=new T.BufferGeometry(),place=new T.BufferAttribute(new Float32Array(limit*3),3)
  geometry.setAttribute('position',place)
  const order=new T.BufferAttribute(new Float32Array(limit),1)
  for(let i=0;i<limit;i++)order.setX(i,i)
  geometry.setAttribute('order',order)
  const t={value:0}
  const points=new T.Points(geometry,new T.ShaderMaterial({
    uniforms:{t,pointScale,fire:{value:rgb(0xffcb84)}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`attribute float order;uniform float t,pointScale;varying float swell;
      void main(){
        swell=pow(.5+.5*sin(order*.42-t*4.),4.);
        vec4 q=modelViewMatrix*vec4(position+vec3(0.,.05*swell,0.),1.);
        gl_Position=projectionMatrix*q;
        gl_PointSize=pointScale*clamp((150.+120.*swell)/-q.z,2.,38.);
      }`,
    fragmentShader:`varying float swell;uniform vec3 fire;
      void main(){
        float d=length(gl_PointCoord-.5)*2.,a=.5*max(0.,exp(-4.2*d*d)-.015)+(.5+.5*swell)*(1.-smoothstep(.16,.32,d));
        gl_FragColor=vec4(mix(fire,vec3(1.,.95,.82),.5*swell),a*.9);
        #include <colorspace_fragment>
      }`
  }))
  points.frustumCulled=false
  return {points,place,t}
}
