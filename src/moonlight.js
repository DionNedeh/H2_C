import * as T from 'three'
import {pointScale} from './rendering.js'
import {v,obstacles} from './motion.js'
import {elevation} from './land.js'
import {facadeDistance} from './sight.js'
import {random} from './art.js'
import {bendMoon} from './luna-body.js'
import {lightWings} from './luna-wings.js'

const {damp,smoothstep:smooth,clamp}=T.MathUtils

// Mooncall shows a bearing. Stop at the first solid facade along that
// bearing so the lights never invite Nyx to walk through a shop wall.
export function guideRange(p,dir,range,walls=obstacles){
  const start={x:p.x,y:0,z:p.z}
  for(const o of walls){
    if(o.koiOnly)continue
    const x=o.x-p.x,z=o.z-p.z,along=x*dir.x+z*dir.z,r=o.r+.22
    const cross=x*dir.z-z*dir.x,extent=o.facade?4:r
    if(along< -extent||along>range+extent||Math.abs(cross)>=extent)continue
    // Sparks follow the ground, including slopes and jumps. Only sample
    // the terrain for obstacles close enough to intersect the bearing.
    start.y=elevation(o.x,o.z)
    if(o.y+o.h<start.y||o.y>start.y+2.3)continue
    if(o.facade)range=Math.min(range,facadeDistance(start,dir,o.facade,.22,.46))
    if(along<0||Math.abs(cross)>=r)continue
    range=Math.min(range,Math.max(0,along-Math.sqrt(r*r-cross*cross)))
  }
  return range
}
// Her light, painted on one card behind her: a soft inner glow, a thin lunar
// halo as on a frosty night, and a few motes that keep her company.
const cardHalf=.92
function aura(){
  const uniforms={time:{value:0},glow:{value:.5},ring:{value:1},warm:{value:0}}
  const card=new T.Sprite(new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      varying vec2 st;
      void main(){
        st=position.xy*${(2*cardHalf).toFixed(3)};
        vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);
        p.xy+=st;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform float time,glow,ring,warm;
      varying vec2 st;
      void main(){
        float r=length(st),a=atan(st.y,st.x);
        float fade=1.-smoothstep(${(cardHalf*.62).toFixed(3)},${cardHalf.toFixed(3)},r);
        float soft=exp(-5.1*r)*glow;
        // The ring has a sharp inner edge and melts away outwards.
        float width=.408+.006*sin(3.*a+time*.7)+.012*sin(time*1.3);
        float d=r-width,line=exp(-d*d*8000.)*(.42+.58*pow(.5+.5*sin(a-time*.42),1.5))+.34*exp(-max(d,0.)*21.)*smoothstep(-.016,.006,d);
        vec3 c=mix(vec3(1.,.47,.13),vec3(1.,.56,.42),warm)*soft*fade;
        c+=mix(vec3(.62,.5,1.),vec3(1.,.72,.42),.5+.5*sin(a+time*.31))*line*ring*.095*fade;
        for(int i=0;i<5;i++){
          float n=float(i),turn=n*1.2566+time*(.42+.11*n);
          vec2 p=vec2(cos(turn),sin(turn)*(.88+.05*n))*(.335+.035*sin(time*(.9+.2*n)+n*2.));
          float q=length(st-p);
          c+=vec3(1.,.8,.5)*(exp(-q*120.)*.9+exp(-q*36.)*.12)*ring*(.55+.45*sin(time*(2.1+.4*n)+n*1.7));
        }
        // Light mode adds this straight to the picture, where it shows more.
        if(linearToOutputTexel(vec4(.5)).r>.6)c*=.74;
        gl_FragColor=vec4(max(c,vec3(0.)),1.);
        #include <colorspace_fragment>
      }`
  }))
  card.name='Luna aura'
  card.frustumCulled=false
  return {card,uniforms}
}

// Each picture rewrites every vertex it draws, so a shorter draw can
// replace the pending upload even when the previous picture was hidden.
function upload(attribute,count){
  attribute.clearUpdateRanges()
  if(count<attribute.count)attribute.addUpdateRange(0,count*attribute.itemSize)
  attribute.needsUpdate=true
}

// Ribbons of light that lie along the path a point has really taken. One
// broad and soft behind her, a thread from each horn, and one from the tip
// of each wing. A single draw holds all five.
const marks=30,beat=1/60
const strands=[{width:.105,length:2.7,life:.46,hue:0},{width:.032,length:1.9,life:.4,hue:.35},{width:.032,length:1.9,life:.4,hue:.35},
  {width:.05,length:2.5,life:.42,hue:.2},{width:.05,length:2.5,life:.42,hue:.2}]
export function ribbons(scene){
  const rows=marks+1,vertices=strands.length*rows*2
  const place=new T.BufferAttribute(new Float32Array(vertices*3),3).setUsage(T.DynamicDrawUsage)
  const tint=new T.BufferAttribute(new Float32Array(vertices*3),3).setUsage(T.DynamicDrawUsage)
  const indices=[]
  for(let s=0;s<strands.length;s++)for(let i=0;i<marks;i++){
    const a=(s*rows+i)*2
    indices.push(a,a+1,a+2,a+1,a+3,a+2)
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',place);geometry.setAttribute('tint',tint);geometry.setIndex(indices)
  const uniforms={time:{value:0}}
  const mesh=new T.Mesh(geometry,new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec3 tint;varying vec3 kind;
      void main(){kind=tint;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      uniform float time;varying vec3 kind;
      void main(){
        float h=abs(kind.x),power=kind.y,hue=kind.z;
        float core=exp(-9.*h*h)*(1.-smoothstep(.8,1.,h));
        vec3 warm=mix(vec3(.72,.3,1.),mix(vec3(1.,.36,.44),vec3(1.,.66,.26),smoothstep(.4,.95,power)),smoothstep(.0,.5,power));
        vec3 cool=mix(vec3(.55,.3,1.),mix(vec3(1.,.42,.75),vec3(.3,1.,.82),smoothstep(.45,.9,power)),smoothstep(.0,.5,power));
        vec3 c=mix(warm,cool,smoothstep(.75,1.,hue));
        c+=.35*exp(-60.*h*h)*power;
        float shine=core*power*mix(.34,.5,smoothstep(.1,.3,hue));
        // As with the wings, light added before the grade needs more of it.
        if(linearToOutputTexel(vec4(.5)).r<.6){c=pow(c,vec3(1.5));shine*=1.7;}
        gl_FragColor=vec4(c,shine);
        #include <colorspace_fragment>
      }`
  }))
  mesh.name='Luna ribbon';mesh.frustumCulled=false
  scene.add(mesh)
  // Marks are laid at even times, whatever the refresh rate, so the same
  // flight always leaves the same ribbon.
  const trail=strands.map(()=>Array.from({length:marks},()=>({p:v(),power:0}))),last=strands.map(()=>v()),before=strands.map(()=>0)
  const a=v(),b=v(),along=v(),side=v(),view=v()
  const litMarks=strands.map(()=>0)
  let cursor=0,owed=0
  function update(t,dt,points,power,hue,eye,reset){
    uniforms.time.value=t
    if(reset){
      owed=0;litMarks.fill(0)
      trail.forEach((marked,s)=>{last[s].copy(points[s]);before[s]=0;for(const m of marked){m.p.copy(points[s]);m.power=0}})
    }
    let at=beat-owed
    for(;at<=dt;at+=beat){
      cursor=(cursor+1)%marks
      const f=dt>0?at/dt:1
      for(let s=0;s<strands.length;s++){
        const m=trail[s][cursor]
        if(m.power!==0)litMarks[s]--
        m.p.lerpVectors(last[s],points[s],f);m.power=before[s]+(power[s]-before[s])*f
        if(m.power!==0)litMarks[s]++
      }
    }
    owed=dt-(at-beat)
    // Keep laying marks at rest so the next lit tip joins its real path.
    // Only whole trailing strands with exactly zero power can be omitted.
    let used=0
    for(let s=0;s<strands.length;s++){
      last[s].copy(points[s]);before[s]=power[s]
      if(power[s]!==0||litMarks[s])used=s+1
    }
    if(!used){mesh.visible=false;return}
    // Three first sorts the transparent mesh by a sphere around all its
    // positions. Keep those positions intact until it has measured them.
    const shape=geometry.boundingSphere?used:strands.length
    let live=0
    for(let s=0;s<shape;s++){
      const {width,length,life}=strands[s]
      let metres=0
      b.copy(points[s])
      for(let i=0;i<rows;i++){
        const m=i?trail[s][(cursor-i+1+marks)%marks]:null,next=i<marks?trail[s][(cursor-i+marks)%marks].p:null
        a.copy(m?m.p:points[s]);metres+=a.distanceTo(b)
        along.subVectors(b,next||a)
        if(!i)along.subVectors(a,next)
        view.subVectors(eye,a);side.crossVectors(along,view)
        const span=side.length(),age=i?owed+(i-1)*beat:0
        const left=Math.max(0,1-age/life)*(1-smooth(metres,0,length)),shine=(m?m.power:power[s])*left
        side.multiplyScalar(span>1e-7?width*(.25+.75*left)*(s?1:smooth(metres,-.05,.22))/span:0)
        const n=(s*rows+i)*2
        place.setXYZ(n,a.x+side.x,a.y+side.y,a.z+side.z);place.setXYZ(n+1,a.x-side.x,a.y-side.y,a.z-side.z)
        tint.setXYZ(n,-1,shine,hue[s]);tint.setXYZ(n+1,1,shine,hue[s])
        if(shine>.004)live++
        b.copy(a)
      }
    }
    mesh.visible=live>1
    if(mesh.visible){
      geometry.setDrawRange(0,used*marks*6)
      upload(place,used*rows*2);upload(tint,used*rows*2)
    }
  }
  return Object.assign(update,{mesh})
}

// The loose stardust: her wake, moondust thrown off by a stop or a loop,
// the runaway spark she plays with, and the path Mooncall draws.
const wake=18,path=54,motes=104
export function moonlight(scene,chest,g){
  const wings=lightWings(scene,chest),ribbon=ribbons(scene),{card,uniforms:light}=aura()
  g.add(card)
  const count=wake+path+motes+3,positions=new T.BufferAttribute(new Float32Array(count*3),3)
  const sizes=new T.BufferAttribute(new Float32Array(count*2),2)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',positions.setUsage(T.DynamicDrawUsage))
  geo.setAttribute('scaleTone',sizes.setUsage(T.DynamicDrawUsage))
  const material=new T.ShaderMaterial({
    uniforms:{pointScale},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec2 scaleTone;
      uniform float pointScale;
      varying float hue;
      void main(){
        hue=scaleTone.y;
        vec4 p=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*p;
        gl_PointSize=pointScale*clamp(100.*scaleTone.x/max(.25,-p.z),1.,42.);
      }`,
    fragmentShader:`
      varying float hue;
      void main(){
        vec2 d=abs(gl_PointCoord*2.-1.);
        float r=length(d);
        float shine=exp(-19.*min(d.x,d.y))*(1.-smoothstep(.04,1.,r));
        float halo=exp(-4.8*r);
        // Amber, cream, then rose and aqua for a celebration.
        vec3 c=mix(vec3(1.,.49,.1),vec3(1.,.94,.65),clamp(hue,0.,1.));
        c=mix(c,vec3(1.,.52,.78),clamp(hue-1.,0.,1.));
        c=mix(c,vec3(.5,.98,.93),clamp(hue-2.,0.,1.));
        gl_FragColor=vec4(c,halo+.84*shine+1.-smoothstep(.02,.14,r));
        #include <colorspace_fragment>
      }`
  })
  const sparks=new T.Points(geo,material)
  sparks.frustumCulled=false;sparks.name='Luna stardust'
  scene.add(sparks)
  const trail=Array.from({length:wake},()=>v()),dir=v(),from=v(),rnd=random(3308)
  let n=0,cursor=0,elapsed=0,glow=.42,heat=0
  function dot(x,y,z,size,tone){
    positions.setXYZ(n,x,y,z)
    sizes.setXY(n++,size,tone)
  }
  // A ring of motes, oldest replaced first: place, speed, life, size, tone.
  const stride=9,dust=new Float32Array(motes*stride)
  let oldest=0,owed=0,bursts=0
  function mote(p,vx,vy,vz,life,size,tone){
    const i=oldest*stride
    oldest=(oldest+1)%motes
    dust[i]=p.x+(rnd()-.5)*.16;dust[i+1]=p.y+(rnd()-.5)*.2;dust[i+2]=p.z+(rnd()-.5)*.16
    dust[i+3]=vx;dust[i+4]=vy;dust[i+5]=vz;dust[i+6]=life;dust[i+7]=size;dust[i+8]=tone
  }
  const points=Array.from({length:5},()=>v()),power=[0,0,0,0,0],hues=strands.map(s=>s.hue)
  const horns=[v(.207,-.14,0),v(.082,.239,0)]
  return (t,dt,p,goal,flight,body,camera)=>{
    const l=p.luna,base=g.position,{reset,carried,speed,velocity,mood}=flight
    wings(t,dt,p,!!l.gliding)
    const jumped=reset||carried
    // Ribbons.
    const flying=g.visible?(1-flight.opening)*(1-.8*mood.sleep):0,fast=smooth(speed,1.6,7.5)*flying,tipsOut=wings.shine()
    points[0].copy(base);points[0].y-=.03
    for(let i=0;i<2;i++)body.localToWorld(bendMoon(points[i+1].copy(horns[i])))
    // Follow the tips from the moment the wings show, before they shed light,
    // or the first lit mark is joined to wherever the last glide ended.
    if(wings.wings.visible){points[3].copy(wings.tips[0]);points[4].copy(wings.tips[1])}
    power[0]=fast*.8;power[1]=power[2]=Math.max(fast*.62,.7*flight.arcing*flying);power[3]=power[4]=tipsOut*.8
    hues[3]=hues[4]=wings.aurora()?1:.2
    ribbon(t,dt,points,power,hues,camera.position,jumped)
    // Wake.
    if(jumped||trail[cursor].distanceToSquared(base)>9)for(const point of trail)point.copy(base)
    elapsed+=dt
    if(elapsed>=.024){
      cursor=(cursor+1)%trail.length;elapsed%=.024
      trail[cursor].copy(base)
    }
    // Aura.
    glow=damp(glow,.44+(p.aim?.17:0)+(goal?.13:0)+flight.glide*.14+.12*mood.joy+.1*mood.sing-.1*mood.sleep,7,dt)
    heat=damp(heat,Math.max(mood.shy,.6*mood.joy),4,dt)
    light.time.value=t;light.glow.value=glow+.05*Math.cos(t*2.1);light.warm.value=heat
    light.ring.value=damp(light.ring.value,(1-.45*smooth(speed,3,10))*(1-.35*mood.sleep)*(1+.5*mood.joy),5,dt)
    n=0
    if(jumped)for(let i=6;i<dust.length;i+=stride)dust[i]=0
    if(g.visible){
      if(!l.nap){
        const weight=Math.min(1,.32+p.sprint*.63+flight.glide+(p.ride||l.cheer||goal?.75:0))
        for(let i=0;i<trail.length;i++){
          const a=trail[(cursor+trail.length-i)%trail.length],u=i/trail.length
          dot(a.x+Math.sin(i*8.1+t)*.11,a.y-.15-.31*u,a.z+.13*Math.cos(i*3.1+t),
            weight*(1-u)*(.35+.35*Math.cos(i*2.1-t*5)**2),1-u)
        }
      }
      // Moondust keeps a little of her speed, spreads, slows and sinks.
      owed+=flight.dust*dt
      for(;owed>=1;owed--)mote(base,velocity.x*.22+(rnd()-.5)*1.5,velocity.y*.22+(rnd()-.4)*1.4,velocity.z*.22+(rnd()-.5)*1.5,.5+.55*rnd(),.55+.65*rnd(),rnd())
      if(flight.bursts!==bursts){
        bursts=flight.bursts
        for(let i=0;i<flight.burstSize;i++){
          // Start in a shell around her, so the stars frame her face.
          const a=i*2.39996,y=1-2*(i+.5)/flight.burstSize,r=Math.sqrt(1-y*y),k=2.3+1.8*rnd()
          from.set(r*Math.cos(a),y,r*Math.sin(a)).multiplyScalar(.3).add(flight.burst)
          mote(from,r*Math.cos(a)*k,y*k+.5,r*Math.sin(a)*k,.7+.55*rnd(),.6+.6*rnd()**2,rnd()*(flight.burstSize>20?3:1.6))
        }
      }
      const drag=Math.exp(-3.3*dt)
      for(let i=0;i<dust.length;i+=stride){
        if(dust[i+6]<=0)continue
        dust[i+6]-=dt
        for(let k=0;k<3;k++){dust[i+k]+=dust[i+3+k]*(1-drag)/3.3;dust[i+3+k]*=drag}
        dust[i+4]-=.75*dt
        const left=dust[i+6]
        if(left>0)dot(dust[i],dust[i+1],dust[i+2],dust[i+7]*smooth(left,0,.55)*(.72+.28*Math.sin(left*21+i)),dust[i+8])
      }
      if(flight.sparkle>.02){
        const s=flight.spark
        dot(s.x,s.y,s.z,flight.sparkle*(1.5+.3*Math.sin(t*9)),.9)
        dot(s.x+.09*Math.cos(t*6),s.y+.06*Math.sin(t*7),s.z+.09*Math.sin(t*6),.6*flight.sparkle,2.2)
      }
      if(goal){
        dir.copy(goal).sub(p.p).setY(0)
        const range=dir.length()
        dir.normalize()
        const reach=p.room?Math.min(range,6):guideRange(p.p,dir,Math.min(range,13))
        const fade=Math.min(1,l.guide*3,(6-l.guide)*4)
        if(reach>.5)for(let i=0;i<path;i++){
          const u=(i/path+t*.39)%1,f=u*reach
          const wave=.17*Math.sin(u*11+t*3)
          const x=p.p.x+dir.x*f+dir.z*wave,z=p.p.z+dir.z*f-dir.x*wave
          const y=(p.room?0:elevation(x,z))+.24+.12*Math.cos(u*11+t*3)+.14*Math.sin(u*Math.PI)
          dot(x,y,z,(i%6===0?1.6:.57)*fade*Math.sin(Math.PI*u)**.36,.5+.5*Math.cos(11*u-4*t))
        }
      }
    }
    sparks.visible=n>0;geo.setDrawRange(0,n)
    if(n){upload(positions,n);upload(sizes,n)}
  }
}
