import {Vector3,MathUtils} from 'three'
import {drip,recipes as r} from './fx.js'
import {trailOf,shed,dye,silk} from './trails.js'
import {elevation,plazas,roadPaths,tide,waterLevel} from './land.js'
import {brass,cityOf,cityRoutes,islandAt,wards} from './isles.js'
import {clock,shell} from './almanac.js'
import {guestHouses,shops,shopWalks} from './places.js'
import {rgb} from './art.js'
import {clamp,natural,tau} from './motion.js'

// What the ground, the water and the air do when Nyx moves through them.
const {smoothstep,damp}=MathUtils

// Every steady stream in sparks a second, at full strength.
export const rates={ride:160,leap:148,sprint:64,wind:15,rush:24,fall:22,mist:9}

// Colours of the dust, of what the lawn throws up and of a dewy footprint on
// each of the three islands.
const lands=[
  {dust:0x9a8bc0,flowers:[0xe6a4ff,0xff9ad2,0xffe3b0],blade:0x5f8f68,dew:0x8ff0e4},
  {dust:0xc79a86,flowers:[0xffb35c,0xff8f6b,0xffe39a],blade:0x8c8a46,dew:0xffd08a},
  {dust:0x9cc3d6,flowers:[0xa6fff0,0xffc4e4,0xc4b6ff],blade:0x4f9a8c,dew:0xa8fff4}
].map(({dust,flowers,blade,dew})=>({dust:rgb(dust),flowers:flowers.map(c=>rgb(c)),blade:rgb(blade),dew:rgb(dew)}))
const landOf=s=>{const c=cityOf(s.last);return lands[c?c.id:0]}
const water=rgb(0xc3ecff),foam=rgb(0xe9fbff),gold=rgb(0xffc766),pale=rgb(0xfff3d6),aqua=rgb(0xa9f6ff),rose=rgb(0xf0b4ff)

// Metres to the nearest kerb, negative on the paving. The roads were stamped
// from these same surveys. Asked a few times a second, once for each step.
function kerb(x,z){
  let d=Infinity
  const near=(a,b,r)=>{const h=Math.hypot(x-a,z-b)-r;if(h<d)d=h}
  const city=islandAt(x,z)
  if(city){
    cityRoutes[city.id-1].forEach((road,i)=>{for(const p of road)near(p.x,p.z,i?1.43:2.04)})
    const yard=city===brass?clock:shell
    near(yard.x,yard.z,6.15)
    for(const w of wards)if(w.city===city)near(w.p.x,w.p.z,3.65)
    for(const h of guestHouses)if(h.city===city)near(h.door.x,h.door.z,2.04)
    return d
  }
  for(const {width,route} of roadPaths)for(const p of route)near(p.x,p.z,width)
  for(const [a,b,r] of plazas)near(a,b,r)
  shops.forEach((shop,i)=>{
    near(shop.x,shop.z,2.18);near(shop.door.x,shop.door.z,1.32)
    for(const p of shopWalks[i])near(p.x,p.z,1.04)
  })
  return d
}
export function footing(x,y,z){
  if(y<waterLevel(x,z)-.001||y<=tide)return 'water'
  return kerb(x,z)>.1?'turf':'stone'
}
const normal=new Vector3()
export function groundNormal(x,z,out=normal){
  const e=.32
  return out.set(elevation(x-e,z)-elevation(x+e,z),2*e,elevation(x,z-e)-elevation(x,z+e)).normalize()
}

export function footwork(pool,ribbons){
  const spot=new Vector3(),fore=new Vector3(),across=new Vector3(),place=new Vector3(),up=new Vector3(0,1,0)
  const last=new Vector3(),moved=new Vector3(),course=new Vector3()
  const flecks=drip(),wind=drip(),spume=drip(),fall=drip(),mist=drip(),twine=drip()
  const planted=[false,false]
  let airborne=false,airTime=0,plunge=0,somersault=1,jumped=false,riding=null,wet=0,pace=0,halted=true,kicked=false,ready=false,line=null
  const {rand,plain,put}=pool,spread=k=>(rand()-.5)*2*k
  const ring=(kind,x,y,z,from,to,scale=1,strength=1,flat=false,delay=0)=>{
    const b=plain(from,to),n=flat?up:groundNormal(x,z)
    b.scale=scale;b.strength=strength;b.delay=delay
    put(kind,x,y,z,n.x,n.y,n.z)
  }

  // A crown of drops and the rings that spread from it.
  function splash(x,z,power,vx=0,vz=0){
    const y=waterLevel(x,z)+.02
    ring(r.ripple,x,y,z,foam,water,.55+.75*power,.55+.45*power,true)
    if(power>.55)ring(r.ripple,x,y,z,foam,water,1+power,.7,true,.13)
    const n=Math.round(4+13*power),b=plain(foam,water)
    b.floor=y-.02;b.scale=.8+.5*power
    for(let i=0;i<n;i++){
      const a=(i+rand())*tau/n,h=.35+.65*rand()
      put(r.drop,x+.09*Math.sin(a),y+.03,z+.09*Math.cos(a),(.5+1.1*power)*Math.sin(a)*h+vx*.16,(1.3+2.5*power)*(.55+.45*rand()),(.5+1.1*power)*Math.cos(a)*h+vz*.16)
    }
    b.scale=.7+power;b.strength=.6+.5*power
    for(let i=0;i<1+Math.round(2*power);i++)put(r.spray,x+spread(.08),y+.1,z+spread(.08),spread(.4)+vx*.08,.6+.7*rand(),spread(.4)+vz*.08)
  }
  // Dust, a few petals and whatever the lawn lets go of.
  function scuff(s,x,z,y,power,vx,vz,kind){
    const land=landOf(s),b=plain(land.dust)
    if(kind==='turf')b.from.lerp(land.blade,.5),b.to.lerp(land.blade,.35)
    b.floor=y;b.scale=.7+.7*power;b.strength=(kind==='turf'?.55:.85)*(.5+.6*power)
    for(let i=0;i<1+Math.round(2.2*power);i++)
      put(r.dust,x+spread(.05),y+.05,z+spread(.05),vx*.1+spread(.45),.2+.4*rand(),vz*.1+spread(.45))
    if(kind!=='turf')return
    plain(land.blade);pool.brush.floor=y
    for(let i=0;i<Math.round(1.6*power+rand());i++)
      put(r.blade,x+spread(.07),y+.05,z+spread(.07),vx*.14+spread(.7),1+1.1*rand()*(.6+power),vz*.14+spread(.7))
    if(rand()<.34+.4*power){
      plain(land.flowers[Math.floor(rand()*3)]);pool.brush.floor=y
      put(r.petal,x+spread(.12),y+.08,z+spread(.12),vx*.12+spread(.4),1+rand(),vz*.12+spread(.4))
    }
  }
  function print(x,y,z,yaw,color,strength){
    const n=groundNormal(x,z),b=plain(color)
    b.angle=yaw;b.strength=strength
    put(r.print,x,y+.035,z,n.x,n.y,n.z)
  }
  // The stride notes where each paw struck. Fall back to a place beside him
  // if that is missing or belongs to an earlier stand.
  function contact(s,foot,side){
    const {x,z}=s.p,yaw=s.yaw
    if(Number.isFinite(foot.x)&&Math.hypot(foot.x-x,foot.z-z)<1)return spot.set(foot.x,0,foot.z)
    return spot.set(x+side*.15*Math.cos(yaw)+.1*Math.sin(yaw),0,z-side*.15*Math.sin(yaw)+.1*Math.cos(yaw))
  }
  function paw(s,foot,side){
    const at=contact(s,foot,side),y=elevation(at.x,at.z),kind=footing(at.x,y,at.z)
    const speed=Math.hypot(s.vel.x,s.vel.z),power=smoothstep(speed,3.4,8)*.42+.5*(s.sprint||0)
    if(kind==='water'){
      wet=5;splash(at.x,at.z,.12+.62*power,s.vel.x,s.vel.z)
      return
    }
    if(kind==='turf')print(at.x,y,at.z,s.yaw,landOf(s).dew,.5+.5*power)
    else if(wet>0)print(at.x,y,at.z,s.yaw,water,.9*Math.min(1,wet/3))
    if(power>.08)scuff(s,at.x,at.z,y,power,s.vel.x,s.vel.z,kind)
  }

  function skid(s,power){
    const {p}=s,y=elevation(p.x,p.z),kind=footing(p.x,y,p.z),land=landOf(s)
    const reach=course.length(),dx=course.x/reach,dz=course.z/reach
    if(kind==='water'){
      splash(p.x+dx*.3,p.z+dz*.3,.75+.4*power,course.x*.7,course.z*.7)
      return
    }
    const n=Math.round(16+20*power)
    for(let i=0;i<n;i++){
      // Two furrows, one from each paw, thrown forwards and to the sides.
      const side=i%2?1:-1,k=i/n,d=.12+.55*k,x=p.x+dx*d+dz*.13*side,z=p.z+dz*d-dx*.13*side
      const roll=rand(),out=side*(.3+1.1*rand())*(.5+power),on=(2.2+2.6*power)*(.4+.6*rand())
      const vx=dx*on+dz*out,vz=dz*on-dx*out
      let b
      if(kind==='stone'&&roll<.42){
        b=plain(pale,gold);b.floor=y;b.delay=.1*k;b.scale=1.15
        put(cityOf(s.last)===brass&&roll<.08?r.cog:r.spark,x,y+.03,z,vx*1.15,.7+1.9*rand(),vz*1.15)
      }else if(kind==='turf'&&roll<.4){
        b=plain(roll<.1?land.flowers[i%3]:land.blade);b.floor=y;b.delay=.1*k
        put(roll<.1?r.petal:r.blade,x,y+.05,z,vx*.8,1.2+1.5*rand(),vz*.8)
      }else{
        b=plain(land.dust);if(kind==='turf')b.from.lerp(land.blade,.5)
        b.floor=y;b.delay=.13*k;b.strength=.8+.45*power;b.scale=1+.6*power
        put(roll>.8?r.haze:r.dust,x,y+.05,z,vx*.75,.3+.7*rand(),vz*.75)
      }
    }
  }
  function launch(s,look){
    const {x,z}=s.p,y=elevation(x,z),kind=footing(x,y,z)
    // Off the roof of the train. The road is far below and feels nothing.
    if(s.p.y-y>1){ring(r.ring,x,s.p.y+.05,z,look.colors[0],look.colors[1],.95,.8,true);return}
    if(kind==='water'){splash(x,z,.7,s.vel.x*.5,s.vel.z*.5);return}
    ring(r.ring,x,y+.05,z,look.colors[0],look.colors[1],.95,.8)
    const b=plain(landOf(s).dust);b.floor=y
    for(let i=0;i<7;i++){
      const a=(i+rand())*tau/7
      put(r.dust,x+.12*Math.sin(a),y+.05,z+.12*Math.cos(a),1.5*Math.sin(a),.25,1.5*Math.cos(a))
    }
    // Light drawn up off the road after him.
    for(let i=0;i<6;i++)shed(pool,look,x+spread(.22),y+.1+.3*rand(),z+spread(.22),spread(.4)+s.vel.x*.25,1.7+2.2*rand(),spread(.4)+s.vel.z*.25)
  }
  function touchdown(s,look,force){
    const {x,z}=s.p,y=s.quest?.trip?s.p.y:elevation(x,z),kind=s.quest?.trip?'stone':footing(x,y,z)
    if(force<.12)return
    if(kind==='water'){wet=5;splash(x,z,.55+.6*force,s.vel.x*.4,s.vel.z*.4);return}
    const strong=smoothstep(force,.45,1)
    ring(r.ring,x,y+.05,z,look.colors[1],look.colors[0],.72+1.15*force,.55+.45*force,!!s.quest?.trip)
    if(strong>.1)ring(r.ring,x,y+.05,z,pale,look.colors[0],1+1.9*force,.5*strong,!!s.quest?.trip,.09)
    if(s.quest?.trip)return
    const land=landOf(s),b=plain(land.dust),n=Math.round(5+10*force)
    if(kind==='turf'){b.from.lerp(land.blade,.5);b.to.lerp(land.blade,.35)}
    b.floor=y;b.scale=.9+.7*force;b.strength=.7+.5*force
    for(let i=0;i<n;i++){
      const a=(i+.6*rand())*tau/n,v=(1.3+2.4*force)*(.7+.5*rand())
      put(i%3?r.dust:r.haze,x+.16*Math.sin(a),y+.05,z+.16*Math.cos(a),v*Math.sin(a)+s.vel.x*.16,.25+.5*force*rand(),v*Math.cos(a)+s.vel.z*.16)
    }
    for(let i=0;i<Math.round(3+7*force);i++){
      const a=rand()*tau,v=1+1.6*force
      if(kind==='turf'){
        plain(i%2?land.blade:land.flowers[i%3]);pool.brush.floor=y
        put(i%2?r.blade:r.petal,x,y+.08,z,v*Math.sin(a),1.2+1.7*force*rand(),v*Math.cos(a))
      }else shed(pool,look,x+.2*Math.sin(a),y+.08,z+.2*Math.cos(a),v*Math.sin(a),.7+1.2*force*rand(),v*Math.cos(a))
    }
  }
  function second(s,look){
    const {x,y,z}=s.p
    ring(r.ring,x,y+.02,z,aqua,look.colors[0],1.05,1,true)
    ring(r.ring,x,y-.08,z,pale,aqua,.62,.7,true,.05)
    const b=plain(aqua,look.colors[0])
    for(let i=0;i<9;i++){
      const a=(i+rand()*.5)*tau/9
      put(i%3?r.comet:r.glint,x+.25*Math.sin(a),y+.05,z+.25*Math.cos(a),1.7*Math.sin(a)+s.vel.x*.2,-2.4-1.2*rand(),1.7*Math.cos(a)+s.vel.z*.2)
    }
    b.scale=1
  }
  function mount(s){
    const {x,y,z}=s.p,first=s.ride.line===natural,a=first?gold:aqua,b=first?pale:rose
    line=first
    const level=elevation(x,z),low=y-level<1
    if(low)ring(r.ring,x,Math.max(level,waterLevel(x,z))+.06,z,b,a,1.5,1)
    const up2=s.ride.cast?1:.6
    const n=Math.round(18*up2),brush=plain(b,a)
    for(let i=0;i<n;i++){
      const w=(i+rand())*tau/n
      put(r.comet,x+.2*Math.sin(w),y+.1,z+.2*Math.cos(w),2.2*Math.sin(w),2.6+1.8*rand(),2.2*Math.cos(w))
    }
    brush.floor=level
    for(let i=0;i<14;i++)put(r.drop,x+spread(.25),y+.1,z+spread(.25),spread(1.7),2.2+2*rand(),spread(1.7))
    plain(b,a)
    for(let i=0;i<9;i++)put(i%2?r.bubble:r.glint,x+spread(.35),y+.4+rand(),z+spread(.35),spread(.8),.4+rand(),spread(.8))
  }
  function dismount(s){
    const {x,y,z}=s.p,a=line?gold:aqua,b=line?pale:rose,brush=plain(b,a)
    // The path lets go of him in a fan of drops along the way he was going.
    for(let i=0;i<16;i++)put(i%4?r.drop:r.glint,x+spread(.3),y+.25+.4*rand(),z+spread(.3),s.vel.x*.35+spread(1.2),1+2.3*rand(),s.vel.z*.35+spread(1.2))
    brush.strength=.9
    put(r.hoop,x,y+.75,z,0,0,0)
  }

  function update(t,dt,s,{tail,calm}){
    const {p,vel}=s,m=s.stride,look=trailOf(s),trip=!!s.quest?.trip
    const speed=Math.hypot(vel.x,vel.z)
    moved.subVectors(p,last)
    const jump=!ready||moved.lengthSq()>9
    last.copy(p)
    fore.set(Math.sin(s.yaw),0,Math.cos(s.yaw));across.set(fore.z,0,-fore.x)
    if(jump){
      // A rescue, a journey or a door. Nothing connects the two places.
      ready=true;airborne=!s.ground;airTime=plunge=pace=0;jumped=!!s.airJumped;somersault=1;riding=s.ride
      for(let i=0;i<ribbons.count;i++)ribbons.rest(i)
      planted[0]=planted[1]=true
      return
    }
    wet=Math.max(0,wet-dt)
    // --- paws
    const walking=s.ground&&!trip&&!s.ride
    if(m?.feet)for(let i=0;i<2;i++){
      const down=!!m.feet[i].planted&&walking
      if(down&&!planted[i]&&speed>1.2)paw(s,m.feet[i],i*2-1)
      planted[i]=down
    }
    if(walking&&m){
      // The first stride out of a stand kicks something up behind it.
      if(m.push>.55&&!kicked&&speed>2){
        kicked=true
        const x=p.x-fore.x*.22,z=p.z-fore.z*.22,y=elevation(x,z),kind=footing(x,y,z)
        if(kind==='water')splash(x,z,.5,-vel.x,-vel.z)
        else for(let i=0;i<3;i++)scuff(s,x+spread(.1),z+spread(.1),y,.75,-fore.x*11,-fore.z*11,kind)
      }else if(m.push<.2)kicked=false
    }
    // He pulls up within a tenth of a second, too soon to be followed frame by
    // frame. Watch for the pace falling away and throw the whole slide at once,
    // each grain with its own moment and its own place along the way.
    if(walking&&speed>7){
      if(speed>=pace*.85)halted=false
      if(speed>=pace){pace=speed;course.copy(vel).setY(0)}
    }
    if(walking&&!halted&&pace>7.5&&speed<pace*.62){halted=true;skid(s,smoothstep(pace,7.5,12.2))}
    pace*=Math.exp(-3.4*dt)
    // --- into the air and back
    // The leaps on and off the train are led by its timetable. They take off
    // quietly but come down on something, so their time in the air counts too.
    const aloft=!s.ground&&!s.ride,flying=aloft&&!trip
    if(aloft){
      if(flying&&!airborne&&!riding&&vel.y>4)launch(s,look)
      airborne=true;airTime+=dt;plunge=Math.min(plunge,vel.y)
    }else{
      if(airborne&&s.ground&&airTime>.09)touchdown(s,look,clamp(-plunge/17,0,1))
      airborne=false;airTime=0;plunge=0
    }
    if(s.airJumped&&!jumped&&flying){second(s,look);somersault=0}
    jumped=!!s.airJumped
    // Two ribbons wind about him through the somersault, one from each side.
    if(somersault<1&&flying){
      somersault=Math.min(1,somersault+dt/.56)
      const turn=(m?.flip>0&&m.flip<tau?m.flip:tau*smoothstep(somersault,0,1))
      for(const side of [-1,1]){
        // Tilted towards the view from behind, where a loop in the line of
        // his somersault would be seen edge on.
        const a=turn*1.3+(side>0?Math.PI:0),radius=.66+.3*Math.sin(Math.PI*somersault)
        place.copy(p).addScaledVector(across,Math.sin(a)*radius).addScaledVector(fore,.5*Math.cos(a)*radius)
        place.y+=.72+.76*Math.cos(a)*radius
        const dyed=dye(look,t+side,1.5*Math.min(1,somersault*6,(1-somersault)*5+.15),1.3)
        dyed.style=silk.swirl;dyed.life=.6
        ribbons.draw(side<0?3:4,place,dt,dyed)
      }
    }else{somersault=1;ribbons.rest(3);ribbons.rest(4)}
    const drop=fall.take(flying&&vel.y<-9.5&&!calm?rates.fall*smoothstep(-vel.y,9.5,17):0,dt)
    for(let i=0;i<drop;i++){
      const a=rand()*tau,d=.75+.8*rand(),b=plain(foam,look.colors[0])
      b.length=.35+.35*rand()
      put(r.wind,p.x+d*Math.sin(a),p.y-.9+1.6*rand(),p.z+d*Math.cos(a),vel.x*.2,.6,vel.z*.2)
    }
    // --- gliding: two breaths of vapour from his palms
    const gliding=!!s.luna?.gliding&&!s.ride
    if(s.ride){
      for(const side of [-1,1]){
        // Wakes peel off the path on either side of him.
        place.copy(p).addScaledVector(across,side*(.24+.05*Math.sin(t*5+side))).addScaledVector(fore,-.1)
        place.y+=.12
        const dyed=dye(look,t,.9,1.15)
        dyed.style=silk.tide;dyed.life=.72;dyed.from.lerp(line?pale:foam,.5);dyed.to.lerp(line?gold:aqua,.6)
        ribbons.draw(side<0?1:2,place,dt,dyed)
      }
    }else if(gliding){
      for(const side of [-1,1]){
        place.copy(p).addScaledVector(across,side*.88).addScaledVector(fore,.08)
        place.y+=1.04-.15*side*(s.bank||0)+.05*Math.sin(t*5.2)
        const dyed=dye(look,t,1.05,.7)
        dyed.style=silk.vapour;dyed.life=.78;dyed.from.lerp(pale,.7);dyed.to.lerp(foam,.5)
        ribbons.draw(side<0?1:2,place,dt,dyed)
      }
      const n=mist.take(rates.mist,dt)
      for(let i=0;i<n;i++){
        const side=rand()<.5?-1:1
        plain(pale,look.colors[0])
        put(i%2?r.mist:r.mote,p.x+across.x*side*.8,p.y+1,p.z+across.z*side*.8,vel.x*.3,.2,vel.z*.3)
      }
    }else{ribbons.rest(1);ribbons.rest(2)}
    // --- speed
    const run=s.ground&&!trip&&speed>7?smoothstep(s.sprint||0,.2,.8):flying&&!gliding&&speed>8?.55*smoothstep(s.sprint||0,.2,.8):0
    const flow=s.ride?1:run
    if(flow>.02){
      if(tail&&tail.distanceToSquared(p)<6)place.copy(tail)
      else{place.copy(p).addScaledVector(fore,-.62);place.y+=1.02+.08*Math.sin(t*9)}
      // On foot it is spent before it can reach the camera behind him.
      const dyed=dye(look,t,flow,s.ride?1.25:1)
      if(!s.ride)dyed.life*=.56
      ribbons.draw(0,place,dt,dyed)
    }else ribbons.rest(0)
    const fast=calm||trip?0:s.ride?rates.rush:s.ground&&speed>9.5?rates.wind*smoothstep(s.sprint||0,.55,.95):0
    const gusts=wind.take(fast,dt)
    if(gusts){
      const norm=Math.max(.001,vel.length()),dx=vel.x/norm,dy=vel.y/norm,dz=vel.z/norm
      for(let i=0;i<gusts;i++){
        // Keep them out of a wide tunnel around him, at the rim of the view.
        const a=-.5+rand()*(Math.PI+1),d=1.9+1.7*rand(),ahead=(s.ride?6:4)+5*rand()
        const b=plain(foam,look.colors[0])
        b.length=.55+.75*rand();b.strength=.8+.4*rand()
        const x=p.x+dx*ahead+across.x*d*Math.cos(a),z=p.z+dz*ahead+across.z*d*Math.cos(a)
        const y=Math.max(p.y+dy*ahead+.55+d*Math.sin(a)*.85,elevation(x,z)+.18)
        put(r.wind,x,y,z,dx*.4,dy*.4,dz*.4)
      }
    }
    // --- the trail he has earned
    if(s.ride){
      if(!riding)mount(s)
      const n=spume.take(rates.ride,dt)
      for(let i=0;i<n;i++){
        const back=spume.lag(i),a=rand()*tau,d=.1+.26*rand()
        const x=p.x-vel.x*back+across.x*d*Math.cos(a)-fore.x*.12,y=p.y-vel.y*back+.1+d*Math.sin(a),z=p.z-vel.z*back+across.z*d*Math.cos(a)-fore.z*.12
        const vx=vel.x*.16+across.x*Math.cos(a)*1.5+spread(.5),vy=vel.y*.16+.7+1.3*Math.sin(a),vz=vel.z*.16+across.z*Math.cos(a)*1.5+spread(.5)
        if(rand()<.24){plain(line?pale:foam,line?gold:aqua);put(r.drop,x,y,z,vx*1.3,vy+1.2,vz*1.3)}
        else{plain(null);shed(pool,look,x,y,z,vx,vy,vz)}
      }
    }else{
      if(riding)dismount(s)
      const shedding=s.ground&&s.sprint>.13&&vel.lengthSq()>48?rates.sprint*s.sprint:0
      const n=flecks.take(shedding,dt)
      if(n){
        const y=trip?p.y:elevation(p.x,p.z)
        for(let i=0;i<n;i++){
          const back=flecks.lag(i)+.024,h=rand()
          plain(null);pool.brush.floor=y;pool.brush.strength=.55+.45*Math.min(1,s.sprint)
          shed(pool,look,p.x-vel.x*back+across.x*spread(.2),p.y+.06+.5*h*h,p.z-vel.z*back+across.z*spread(.2),
            vel.x*.13+spread(.55),.5+.9*rand(),vel.z*.13+spread(.55))
        }
      }
    }
    riding=s.ride
    // A pair of little gold and lilac currents trace the sideways train leap.
    const lift=Math.abs(s.transfer||0),strands=twine.take(rates.leap*lift,dt)
    for(let i=0;i<strands;i++){
      const back=twine.lag(i),angle=(t-back)*8,side=i%2?1:-1,d=side*(.19+.28*lift)
      plain(side>0?gold:rose,side>0?pale:rose)
      put(rand()<.6?r.mote:r.comet,p.x-vel.x*back+Math.cos(angle)*d,p.y+.18,p.z-vel.z*back+Math.sin(angle)*d,spread(.5),.3+.7*rand(),spread(.5))
    }
  }
  return {update,ring,splash,reset(){ready=false}}
}
