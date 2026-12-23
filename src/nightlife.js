import * as T from 'three'
import {showBranch,pointScale} from './rendering.js'
import {shadow,random,rgb} from './art.js'
import {familiar} from './familiar.js'
import {here,elevation,waterLevel,tide} from './land.js'
import {wildlife,chapter} from './almanac.js'
import {brass,pearl,spot} from './isles.js'
import {v,tau,angleDiff,obstacles} from './motion.js'
import {springPoint,wander} from './springs.js'
import {presence} from './presence.js'

export {familiar}

// Fireflies live in small pockets. Blinks propagate in waves out from the
// centre, and the insects rise out of Nyx's way as he brushes past. The air
// he leaves behind him keeps turning for a moment and carries them around.
export function fireflies(parent,sites,seed=423){
  const rnd=random(seed),points=[],colors=[],drift=[]
  for(const [p,col,r=2.26,n=16] of sites){
    for(let j=0;j<n;j++){
      const a=rnd()*tau,d=Math.sqrt(rnd())*r
      points.push(p.x+d*Math.sin(a),p.y+.33+rnd()*1.41,p.z+d*Math.cos(a))
      colors.push(...rgb(col).lerp(rgb(0xfff2af),rnd()*.42).toArray())
      drift.push(rnd()*tau,.65+.52*rnd(),d)
    }
  }
  const g=new T.BufferGeometry()
  for(const [name,data] of [['position',points],['color',colors],['seed',drift]])g.setAttribute(name,new T.Float32BufferAttribute(data,3))
  const clock={value:0},fox={value:v()},wake={value:new T.Vector4()},draught={value:new T.Vector2()}
  const swarm=new T.Points(g,new T.ShaderMaterial({
    uniforms:{clock,fox,wake,draught,pointScale},depthWrite:false,transparent:true,blending:T.AdditiveBlending,vertexColors:true,
    vertexShader:`attribute vec3 seed; uniform float clock,pointScale; uniform vec3 fox; uniform vec4 wake; uniform vec2 draught; varying vec3 glow;
      void main(){
        float t=seed.x+seed.y*clock;
        vec3 p=position+vec3(.37*cos(t)+.21*cos(.43*t),.28*sin(1.47*t)+.055*cos(5.*t),.44*sin(.72*t));
        float close=1.-smoothstep(.32,2.1,length(p-fox));
        p.y+=.87*close;
        p.xz+=.46*close*vec2(sin(seed.x),cos(seed.x));
        vec3 behind=p-wake.xyz;
        float stir=wake.w*exp(-.34*dot(behind,behind))*(.55+.45*sin(seed.x*3.));
        p.xz+=stir*(draught*.62+.6*vec2(-behind.z,behind.x));
        p.y+=stir*(.24+.3*sin(3.*t));
        float beat=sin(clock*2.75-.73*seed.z+.88*sin(t)+seed.x*.45);
        // A sine may land a hair below minus one, where pow has no answer.
        float pulse=max(0.,.5+.5*beat);pulse*=pulse*pulse;
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=pointScale*clamp((119.+pulse*143.)/max(.6,-mv.z),1.,58.);
        glow=color*(.055+1.34*pulse)*(1.-smoothstep(15.,34.,-mv.z));
      }`,
    fragmentShader:`varying vec3 glow;
      void main(){
        vec2 q=(gl_PointCoord-.5)*2.;
        float r=length(q);
        gl_FragColor=vec4(glow*(.46*exp(-4.8*r)+1.44*exp(-20.*r*r*8.)),1.-smoothstep(.66,1.,r));
        #include <colorspace_fragment>
      }`
  }))
  parent.add(swarm)
  const old=v(),flow=v(),behind=v()
  let ready=false
  return (time,p,dt=0)=>{
    clock.value=time;fox.value.copy(p)
    if(!ready||old.distanceToSquared(p)>9){old.copy(p);behind.copy(p);flow.set(0,0,0);ready=true}
    if(dt>0){
      const soon=1-Math.exp(-3.4*dt),late=1-Math.exp(-2.2*dt)
      flow.x+=((p.x-old.x)/dt-flow.x)*soon;flow.z+=((p.z-old.z)/dt-flow.z)*soon
      behind.lerp(p,late)
    }
    old.copy(p)
    const speed=Math.hypot(flow.x,flow.z)
    wake.value.set(behind.x,p.y+.8,behind.z,T.MathUtils.smoothstep(speed,.6,6))
    draught.value.set(flow.x,flow.z).divideScalar(Math.max(4,speed))
  }
}

// Stars and petals thrown up around a creature that has just been drawn. One
// small cloud serves all six, as only one can be sketched at a time.
function sparkle(scene){
  const rnd=random(90211),count=46,seeds=new Float32Array(count*3).map(rnd)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(seeds,3))
  const age={value:9},heart={value:v()},tint={value:rgb(0xffd98a)}
  const cloud=new T.Points(g,new T.ShaderMaterial({
    uniforms:{age,heart,tint,pointScale},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`uniform float age,pointScale; uniform vec3 heart,tint; varying vec4 glow;
      void main(){
        float t=age-position.y*.62,a=6.2832*position.x+1.9*t,k=clamp(t/2.4,0.,1.);
        float r=(.34+.95*position.z)*(1.-exp(-3.4*max(0.,t)));
        vec3 p=heart+vec3(r*sin(a),.1+1.75*position.y*k+.5*sin(3.1416*k)+.1*sin(5.*t+a),r*cos(a));
        vec4 view=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*view;
        gl_PointSize=pointScale*clamp((95.+130.*position.z)/max(.6,-view.z),2.,64.);
        float life=smoothstep(0.,.12,t)*(1.-smoothstep(.55,1.,k));
        glow=vec4(mix(tint,vec3(1.,.93,.78),position.z),life*(.7+.3*sin(9.*t+a)));
      }`,
    fragmentShader:`varying vec4 glow;
      void main(){
        vec2 q=abs(gl_PointCoord-.5)*2.;
        float star=max(0.,1.-3.2*sqrt(q.x*q.y)-length(q));
        gl_FragColor=vec4(glow.rgb,glow.a*(star+.5*exp(-26.*dot(q,q))));
        #include <colorspace_fragment>
      }`
  }))
  cloud.frustumCulled=false;cloud.visible=false
  scene.add(cloud)
  return {
    throw(p,color){heart.value.copy(p);tint.value.set(color);age.value=0},
    step(dt){age.value=Math.min(9,age.value+dt);cloud.visible=age.value<3.2}
  }
}

// How far a creature may back away in each direction before it meets a wall,
// a slope or, for the two with paws, the water.
function shelter(p,paws){
  const reach=[]
  for(let i=0;i<16;i++){
    const a=i*tau/16
    let far=0
    for(let d=.15;d<=1.36;d+=.15){
      const x=p.x+d*Math.sin(a),z=p.z+d*Math.cos(a)
      if(obstacles.some(o=>!o.koiOnly&&o.y<p.y+1&&o.y+o.h>p.y+.1&&(o.x-x)**2+(o.z-z)**2<((o.facade?2.94:o.r)+.34)**2))break
      if(Math.abs(elevation(x,z)-p.y)>.34||paws&&elevation(x,z)<waterLevel(x,z)+.03)break
      far=d
    }
    reach.push(far)
  }
  // The clearest way out that still leads away from whoever is coming.
  return (dx,dz,out)=>{
    let best=-Infinity
    for(let i=0;i<16;i++){
      const a=i*tau/16,x=Math.sin(a),z=Math.cos(a),score=reach[i]*(.55+x*dx+z*dz)
      if(score<=best)continue
      best=score;out.set(p.x+x*reach[i],0,p.z+z*reach[i])
    }
    return out
  }
}

// Paws travel in hops: a crouch, a leap that carries all of the distance, and
// a soft landing. The feet never slide while they are on the ground.
function hopper(at){
  const from=at.clone(),to=at.clone()
  const gait={phase:1,rest:0,hop:0,stretch:1,pitch:0,kick:0,rise:0,speed:0,heading:0,moving:false}
  let length=.4
  return {gait,reset(p){from.copy(p);to.copy(p);gait.phase=1;gait.rest=.4;gait.hop=0;gait.moving=false},
    step(p,goal,dt,urgent,pause){
      gait.moving=gait.phase<1
      if(!gait.moving){
        gait.rest-=dt*(1+4*urgent)
        const dx=goal.x-p.x,dz=goal.z-p.z,far=Math.hypot(dx,dz)
        gait.hop=0;gait.kick=0;gait.rise=0;gait.speed=0
        gait.stretch=1;gait.pitch=0
        if(far<.13||gait.rest>0)return
        const stride=Math.min(far,.3+.24*urgent)
        length=stride
        from.copy(p);to.set(p.x+dx/far*stride,0,p.z+dz/far*stride)
        gait.heading=Math.atan2(dx,dz);gait.phase=0;gait.rest=pause;gait.moving=true
      }
      gait.phase=Math.min(1,gait.phase+dt/(.5-.18*urgent))
      const f=gait.phase,k=T.MathUtils.clamp((f-.24)/.52,0,1),high=.1+.42*length
      p.x=from.x+(to.x-from.x)*k;p.z=from.z+(to.z-from.z)*k
      gait.hop=4*k*(1-k)*high
      gait.rise=k>0&&k<1?(1-2*k)*2.2:0
      gait.speed=k>0&&k<1?length/.26:0
      const crouch=Math.sin(Math.PI*Math.min(1,f/.24))*(f<.24?1:0),land=f>.76?Math.sin(Math.PI*(f-.76)/.24):0
      gait.stretch=1-.2*crouch-.26*land+.16*Math.sin(Math.PI*k)
      gait.pitch=k>0&&k<1?-.42*(1-2*k):.1*crouch
      gait.kick=k>0&&k<1?1.1*Math.sin(Math.PI*k):0
    }}
}

// For the lens: how far each reaches to the sides, and from where to where.
const reach={hare:[.42,0,1.2],mouse:[.45,0,1.05],moth:[.86,-.4,.5],bell:[.46,-.55,.5],ray:[.82,-.12,.24]}
function melting({root},kind,size){
  const [radius,low,high]=reach[kind]
  return presence(root,{radius:radius*size,core:.4*size,low:low*size,high:high*size})
}
const hues={hare:0xffb6e1,mouse:0xffcf68,moth:0xff9c4a,bell:0xa8f6ff,ray:0x7bffee}
// One creature of the field guide, at home around its own spot. It grazes,
// notices Nyx, bolts when he charges in, and creeps back once he is quiet.
function dweller(scene,entry,index,burst){
  const {kind,p,id}=entry,paws=kind==='hare'||kind==='mouse',hover=paws?0:1.23
  const size=kind==='ray'?1.12:1.25,pet=familiar(scene,kind,size),there=melting(pet,kind,size),rnd=random(6113+index*977)
  const ground=shadow(scene,p.x,p.y+.014,p.z,1.49,1.08,.51)
  const at=p.clone(),goal=p.clone(),refuge=v(),away=v(),before=v(),old=p.clone()
  const legs=paws?hopper(at):null,glide=paws?null:springPoint(kind==='moth'?3.4:2.3,.62)
  const mood={dt:0,look:{yaw:0,pitch:0},shy:0,joy:0,hop:0,stretch:1,pitch:0,bank:0,speed:0,surge:0,turn:0,rise:0,kick:0,tilt:0,
    flap:1,fold:0,sneeze:0,way:1,swim:0,wound:0,push:0}
  let attention=0,fear=0,joy=0,twirl=false,spin=0,known=null,watched=false,wait=1,yaw=rnd()*tau,turning=0,noticed=false,ready=false
  let sneeze=9+rnd()*9,perch=0,resting=0,hide=null
  return (t,cam,s,dt)=>{
    const d=s.p.distanceTo(p),near=d<(pet.root.parent?51:48)
    showBranch(scene,pet.root,near)
    ground.visible=near
    if(!near){ready=false;return}
    for(const hair of pet.hairs)hair.visible=d<13
    const marks=s.voyage.marks,drawn=marks.has(id),open=s.voyage.panel?.creature===entry
    const fresh=!ready
    if(fresh){
      // Nobody saw it while it slept, so it starts from home.
      ready=true;known??=drawn;old.copy(s.p)
      at.copy(p);goal.copy(p);fear=joy=0;legs?.reset(at)
      if(glide)glide(before.set(p.x,elevation(p.x,p.z)+hover,p.z),0,true)
    }
    const pace=dt>0?Math.min(16,Math.hypot(s.p.x-old.x,s.p.z-old.z)/dt):0
    old.copy(s.p)
    if(drawn&&!known||open&&!watched){
      // The likeness is caught. A second look earns a smaller greeting: the
      // last of the three springs, without the turn.
      twirl=drawn&&!known;joy=twirl?1:1-.65*2/3
      if(twirl)burst.throw(before.set(at.x,elevation(at.x,at.z)+(hover||.35),at.z),hues[kind])
      if(drawn)pet.startle(1.2);else joy=0
    }
    known=drawn;watched=open
    joy=Math.max(0,joy-dt*.3)
    attention=T.MathUtils.damp(attention,1-T.MathUtils.smoothstep(d,2.4,5.3),5,dt)
    if(d<8.5&&!noticed)pet.startle(.6)
    noticed=d<(noticed?9.5:8.5)
    // A rush within a few steps alarms it. Standing still calms it soonest.
    const alarm=open||joy>.1?0:T.MathUtils.smoothstep(pace,4.2,9)*(1-T.MathUtils.smoothstep(d,2.6,6.2))
    if(alarm>fear+.25&&fear<.3)pet.startle(1.4)
    fear=alarm>fear?T.MathUtils.damp(fear,alarm,16,dt):Math.max(0,fear-dt*(s.voyage.still?.5:pace<3.6?.26:.08))
    const shy=T.MathUtils.smoothstep(fear,.18,.62)*(1-Math.min(1,joy*3))
    const dx=s.p.x-at.x,dz=s.p.z-at.z,gap=Math.hypot(dx,dz)||1
    wait-=dt
    if(shy>.25)shelterFor(refuge,away.set(-dx/gap,0,-dz/gap),goal)
    else if(attention>.35){
      // Brave again: half a pace out from home to meet him, never underfoot.
      const step=Math.min(.42,Math.max(0,gap-1.15))
      goal.set(p.x+(s.p.x-p.x)/Math.max(1,d)*step,0,p.z+(s.p.z-p.z)/Math.max(1,d)*step)
      wait=1.2
    }else if(wait<0){
      const a=rnd()*tau,r=.2+rnd()*.5
      goal.set(p.x+Math.sin(a)*r,0,p.z+Math.cos(a)*r);wait=2.2+rnd()*4
    }
    const time=t+index*4.11,facing=Math.atan2(dx,dz)
    let heading=yaw,lift=0
    mood.dt=dt
    if(paws){
      legs.step(at,goal,dt,Math.max(shy,joy),.5+rnd()*1.4)
      const g=legs.gait
      mood.hop=g.hop;mood.stretch=g.stretch;mood.pitch=g.pitch;mood.kick=g.kick;mood.rise=g.rise;mood.speed=g.speed
      heading=g.moving?g.heading:attention>.2||noticed&&shy<.1?facing:yaw+.25*Math.sin(time*.4)*dt
      if(joy>.35){
        // Three springs on the spot, with a full turn in the middle one.
        const beat=(1-joy)/.65*3,k=beat%1
        mood.hop=Math.max(mood.hop,4*k*(1-k)*.52);mood.stretch=1+.2*Math.sin(Math.PI*k)-.2*(k<.12||k>.9?1:0)
        mood.rise=(1-2*k)*2.4
        spin=beat>1&&beat<2?tau*T.MathUtils.smootherstep(k,.05,.95):0
      }else spin=0
      lift=elevation(at.x,at.z)
      before.set(at.x,lift,at.z)
    }else{
      const l=(1-attention)*(1-shy)*(1-Math.min(1,joy*2))
      // A moth settles now and then, and opens its wings to the lamplight.
      if(kind==='moth'){
        perch-=dt
        if(perch<-9)perch=5+rnd()*4
        const down=perch>0&&attention<.5&&shy<.1&&joy<.1&&d>3.4
        resting=T.MathUtils.damp(resting,down?1:0,down?1.8:7,dt)
      }
      goal.x+=l*(p.x+Math.sin(.91*time)*.62-goal.x);goal.z+=l*(p.z+.44*Math.cos(.81*time)*(1+.4*Math.sin(.37*time))-goal.z)
      const floor=Math.max(elevation(goal.x,goal.z),waterLevel(goal.x,goal.z)===tide?tide:0)
      const drift=kind==='bell'?.2*Math.sin(time*1.525-.5):.13*Math.sin(time*1.9)
      goal.y=Math.max(floor,elevation(goal.x,goal.z))+T.MathUtils.lerp(hover+drift*(1-.5*attention)+.52*shy+.5*Math.sin(Math.PI*Math.min(1,joy*1.4))-.12*attention,.3,resting)
      const flight=glide(goal,dt),{velocity:q}=glide
      at.x=flight.x;at.z=flight.z;lift=elevation(at.x,at.z)
      const speed=Math.hypot(q.x,q.z)
      heading=attention>.15||joy>.1||shy>.2?facing:speed>.12?Math.atan2(q.x,q.z):yaw
      spin=twirl&&joy>.3?tau*T.MathUtils.smootherstep((1-joy)/.7,.05,.95):0
      mood.speed=speed;mood.surge=q.y;mood.rise=q.y;mood.hop=0
      mood.pitch=T.MathUtils.clamp(-q.y*.32+speed*.1,-.6,.6)*(1-resting)
      mood.bank=T.MathUtils.clamp(-turning*.22,-.6,.6)+(kind==='ray'&&joy>.3?spin:0)
      mood.stretch=1+.06*Math.sin(time*3.05)*(kind==='bell'?1:.4)
      mood.fold=resting;mood.flap=1+.35*Math.max(shy,joy)-.25*attention
      mood.swim+=dt*(1.5+2.6*mood.sneeze+2*joy)*mood.way
      if(kind==='bell'){
        sneeze-=dt
        if(sneeze<0){sneeze=11+rnd()*13;mood.way*=-1;pet.startle(1.5);mood.sneeze=1}
        mood.sneeze=T.MathUtils.damp(mood.sneeze,0,3.2,dt)
        mood.push=mood.sneeze*1.2
      }
      before.copy(flight)
      if(kind==='ray')spin=0
    }
    const turn=angleDiff(yaw,heading),swing=turn*(1-Math.exp(-(shy>.2?11:6)*dt))
    yaw+=swing;turning=T.MathUtils.damp(turning,dt>0?T.MathUtils.clamp(swing/dt,-7,7):0,9,dt)
    mood.turn=turning
    // Watch his face, or the road, or nothing in particular.
    const watching=noticed||shy>.1
    mood.look.yaw=watching?T.MathUtils.clamp(angleDiff(yaw,facing),-1.1,1.1):.5*wander(time*.42,index)
    mood.look.pitch=watching?T.MathUtils.clamp(-(s.p.y+1.15-before.y-(paws?.6:0))/Math.max(1,gap),-.5,.35):.22*wander(time*.5,index+9)
    mood.tilt=open&&!drawn?.34*Math.sin(time*2.2):0
    mood.shy=shy;mood.joy=joy
    mood.wound+=dt*(5*joy+3*shy)
    pet.root.position.copy(before)
    pet.root.rotation.y=yaw+spin
    pet.pose(time,attention,drawn,mood)
    there(dt,s,pet.root.position,open,fresh)
    ground.position.set(at.x,lift+.026,at.z)
    ground.material.opacity=(hover?.26:.57)*(1-Math.min(.45,mood.hop))
  }
  function shelterFor(out,dir,goal){
    hide??=shelter(p,paws)
    hide(dir.x,dir.z,out);goal.x=out.x;goal.z=out.z
    wait=1.6
  }
}

export function creatures({scene,updates}){
  const fire=fireflies(scene,[
    [here(-4.8,5.67),0xffcb6f],[here(3,2.25),0xf9b4cf,1.65,9],[here(5,10.87),0xdbff7c,2.41,13],
    [here(-7.86,-9),0xbcfb71],[here(4,-33),0x89f9f2],[here(-11,-53),0xffac63],
    [here(29,-11),0x69ffed],[here(-37,-12),0xf698ff],[here(-21,-27),0x60f6de],[here(11,-59),0xffcb73],
    [spot(brass,-21,3),0xffcc78],[spot(brass,-14,-15),0xffca57],[spot(brass,13,-9),0xffad53],[spot(brass,5,19),0xffa875],
    [spot(pearl,-16,-7),0x8affed],[spot(pearl,5,-3),0x8ce4ff,4,28],[spot(pearl,18,12),0x91dae9],[spot(pearl,-8,15),0xe6a9ff]
  ])
  const burst=sparkle(scene),sites=wildlife.map((entry,i)=>dweller(scene,entry,i,burst))
  // Three young rays that keep together, bank into their turns and lag a
  // little behind whoever they follow.
  const school=Array.from({length:3},(_,i)=>{
    const size=.53+.097*i,pet=familiar(scene,'ray',size)
    return {pet,there:melting(pet,'ray',size),swim:springPoint(4.6-.5*i,.66),
      yaw:0,turn:0,mood:{dt:0,look:{yaw:0,pitch:0},shy:0,joy:0,hop:0,stretch:1,pitch:0,bank:0,speed:0,turn:0,rise:0,flap:1}}
  })
  const slot=v()
  let previous=0
  updates.push((t,cam,s)=>{
    const dt=Math.min(.1,t-previous);previous=t
    fire(t,s.p,dt)
    burst.step(dt)
    for(const update of sites)update(t,cam,s,dt)
    const a=s.voyage,r=a.run?.kind==='nursery'?a.run:null
    const den=a.stage>=9?spot(pearl,5,-3):chapter[8].p
    const p=r?r.fish:den
    school.forEach((ray,i)=>{
      const {pet,swim,mood}=ray,near=p.distanceToSquared(s.p)<32**2,fresh=near&&!pet.root.visible||!pet.root.parent
      showBranch(scene,pet.root,near)
      if(!near)return
      for(const hair of pet.hairs)hair.visible=false
      const w=i*tau/3+t*.73,scale=r?1.41:a.stage>=9?3.54:1.06
      slot.set(p.x+Math.sin(w)*scale,p.y+(a.stage>=9?3.28:1.11)+.31*Math.sin(w*2+i),p.z+Math.cos(w)*scale)
      const q=swim(slot,dt,fresh||swim.value.distanceToSquared(slot)>8**2),{velocity:u}=swim
      const speed=Math.hypot(u.x,u.z),goal=speed>.2?Math.atan2(u.x,u.z):ray.yaw
      if(fresh)ray.yaw=w+1.57
      const step=angleDiff(ray.yaw,goal)*(1-Math.exp(-7*dt))
      ray.yaw+=step
      ray.turn=T.MathUtils.damp(ray.turn,dt>0?T.MathUtils.clamp(step/dt,-5,5):0,7,dt)
      mood.dt=dt;mood.speed=speed;mood.turn=ray.turn;mood.rise=u.y
      mood.bank=T.MathUtils.clamp(-ray.turn*.3,-.75,.75);mood.pitch=T.MathUtils.clamp(-u.y*.4,-.6,.6)
      mood.flap=.7+.18*Math.min(3,speed);mood.joy=r&&r.rest===0?.12:0
      pet.root.position.copy(q)
      pet.root.rotation.y=ray.yaw
      pet.pose(t+i*1.7,0,false,mood)
      ray.there(dt,s,q,false,fresh)
    })
  })
}
