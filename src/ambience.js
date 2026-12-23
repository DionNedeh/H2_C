import {Vector3} from 'three'
import {elevation,waterLevel,tide,rail} from './land.js'
import {cityOf,brass,pearl} from './isles.js'
import {allShops} from './places.js'
import {clock,shell} from './almanac.js'
import {rung} from './cues.js'

const {hypot,max,min,sin,cos,random,PI}=Math
const near=(value,low,high)=>max(0,min(1,(value-low)/(high-low)))
const quiet=()=>{},still=()=>quiet
// The street outside each trade lets a little of its work through the door.
const voices=['bakery','clockworks','apothecary','lanterns','library','teahouse','inn']

// The night itself. A survey a few times a second listens to the ground, the
// water and the houses around Nyx, then moves a handful of loops to match.
// Single sounds are left to chance, so an hour of walking never repeats.
export function ambience({brush=quiet,grain=quiet,note=quiet,sound=quiet,bed=still,far={}}){
  const away={brush:far.brush||quiet,grain:far.grain||quiet,note:far.note||quiet,sound:far.sound||quiet}
  const leaves=bed('leaves','lowpass',5200),wind=bed('air','lowpass',520),water=bed('shore','lowpass',3600)
  const pool=bed('brook','lowpass',2300),insects=bed('crickets','highpass',2400),fire=bed('fire','lowpass',7000)
  const clocks=bed('ticking','lowpass',4600),lamp=bed('hum','lowpass',900),pearlHum=bed('shell','lowpass',2400),engine=bed('rumble','lowpass',300)
  const at=new Vector3()
  let begin=0,surveyed=0,birds=0,bits=0,shopAt=0,whale=0,creakAt=0,strike=0,puff=0,inn=0,gap=0
  let shoreLevel=0,shorePan=0,hush=0,gust=0,rush=0,lastTrain=0,joint=0,x0=0,z0=0,had=false
  let ear=0
  // Where a point in the world sits between the speakers, seen from the camera.
  const bearing=(p,o)=>{
    const dx=o.x-p.x,dz=o.z-p.z,d=hypot(dx,dz)
    return max(-1,min(1,(-cos(ear)*dx+sin(ear)*dz)/max(1.5,d)*near(d,.3,3)*.85))
  }
  const fade=(d,reach)=>max(0,1-d/reach)**2
  // Feel for water in eight directions, close by and a stone's throw away.
  function shoreline(p){
    let level=0,pan=0
    for(let i=0;i<8;i++){
      const a=i*PI/4,dx=sin(a),dz=cos(a)
      for(const r of [2.5,8]){
        const x=p.x+dx*r,z=p.z+dz*r
        if(elevation(x,z)>waterLevel(x,z)+.03)continue
        const w=r<4?.09:.05
        level+=w;pan+=w*(-cos(ear)*dx+sin(ear)*dz)
      }
    }
    const lift=1-near(p.y-elevation(p.x,p.z),3,16)*.8
    shoreLevel=min(1,level)*lift;shorePan=level?.8*pan/level:0
  }
  function survey(s,m,now){
    const {p}=s,q=s.quest,city=cityOf(s.last),trip=q.trip?.phase==='cruise',room=s.room
    const speed=now>surveyed?hypot(p.x-x0,p.z-z0)/(now-surveyed):0
    x0=p.x;z0=p.z
    // Small creatures fall silent as Nyx runs by, and take their time to begin again.
    const bustle=near(speed,4,12)
    hush=had?max(bustle,hush-(now-surveyed)*.22):0
    // Two slow waves that never line up make the gusts.
    gust=.5+.28*sin(now*.23)+.22*sin(now*.371+1.7)
    rush=near(speed,3,14)
    surveyed=now;had=true
    const inside=!!room,open=inside||trip?0:1
    if(open)shoreline(p)
    else shoreLevel=0
    const height=open?near(p.y-elevation(p.x,p.z),1,14):trip?1:0,slope=near(p.y,2,8)
    const green=city===brass?.42:city===pearl?.12:[1,.5,.42,.42,.85,.6,.95][s.last]??.6
    leaves(open*green*(.026+.034*gust)*(1-.4*height)*(1-.25*rush),.25*sin(now*.11),3600+2600*gust)
    wind(open*(.014+.03*gust*(.5+.5*slope)+.05*height*open)+(trip?.014:0),-.2*sin(now*.13),320+300*gust+420*height)
    water(open*shoreLevel*.15,shorePan,2500+1600*shoreLevel)
    const wet=city===pearl?.026:0
    const pond=open*max(fade(hypot(p.x+4.5,p.z-2),9),fade(hypot(p.x-27,p.z+11),11))
    pool(max(open*wet,.05*pond,room?.trade==='apothecary'?.024:room?.trade==='teahouse'?.013:0),inside?.3:shorePan*.6,inside?1100:2300,room?.trade==='apothecary'?.72:1)
    insects(open*(city===pearl?0:city?.3:1)*green*.017*(1-hush)*(1-.7*height)*(1-shoreLevel*.6),.1,2400,1+.01*sin(now*.07))
    // The hearth burns against the west wall of every parlour.
    at.set(-6.3,0,0)
    fire(inside?.05+.05*fade(hypot(p.x+6.3,p.z),9):0,inside?bearing(p,at):0,6800)
    const beat=hypot(p.x-clock.x,p.z-clock.z)
    const wound=(s.voyage?.stage??0)>4
    clocks(room?.trade==='clockworks'?.05:inside?.0055:city===brass?.012+.05*fade(beat,26)*(wound?1:.4):0,
      inside?-.2:city===brass?bearing(p,clock)*near(beat,2,12):0,inside?3600:2100+2600*fade(beat,24),wound||inside?1:.5)
    let lantern=inside?(room.trade==='lanterns'?.022:.006):0
    if(open&&(city||[2,3,5].includes(s.last)))lantern=.0075
    lamp(lantern,.2,820)
    const pearlAway=hypot(p.x-shell.x,p.z-shell.z)
    pearlHum(open*(city===pearl?.085*fade(pearlAway,24)*((s.voyage?.stage??0)>8?1:.45):0),city===pearl?bearing(p,shell):0,2200)
    express(s,now,open)
  }
  // The train circles overhead whether or not anyone is aboard.
  function express(s,now,open){
    const q=s.quest
    if(!open||!q.train||q.trip||q.parked||cityOf(s.last)){engine(0);lastTrain=0;return}
    rail.getPointAt(((q.engine%1)+1)%1,at)
    const d=at.distanceTo(s.p),level=1/(1+(d/8)**2)
    // It rises a shade in pitch on the way in and falls on the way out.
    const closing=lastTrain?max(-13,min(13,(lastTrain-d)/.15)):0
    lastTrain=d
    engine(.2*level,bearing(s.p,at),190+520*level,.9*(1+closing/210))
    if(d<24&&now>joint){
      joint=now+.62
      const pan=bearing(s.p,at)
      for(const delay of [0,.126]){
        away.sound(168,.13,delay,.03*level,pan,80)
        away.grain('clank',delay,.022*level,pan,.8)
      }
    }
  }
  // An owl, a nightingale, a whip-poor-will and a pair calling back and forth.
  function bird(pan){
    const choice=random()*5|0,f=1290+random()*300
    if(choice===0){
      for(const [t,hz,len] of [[0,392,.32],[.62,370,.16],[.86,392,.5]])away.sound(hz,len,t,.03,pan,hz*.94)
    }else if(choice===1){
      for(let i=0;i<7;i++)away.sound(f*(1.7+.08*(i%3)),.075,i*.093,.0075+.001*i,pan,f*(2.05-.05*i))
      away.sound(f*1.42,.3,.78,.009,pan,f*1.98)
    }else if(choice===2){
      for(let i=0;i<3;i++){const t=i*.74;sound(f,.1,t,.006,pan,f*1.3);sound(f*1.12,.24,t+.15,.007,pan,f*1.62)}
    }else{
      sound(f,.24,0,.0075,pan,f*1.43);sound(f*1.33,.2,.184,.006,pan,f*1.1)
      away.sound(f*.88,.31,.95,.011,-pan,f*1.26)
    }
  }
  // Two old friends, a long way up. Low glides that take their time.
  function whales(pan){
    const low=[98,110,123.5][random()*3|0]
    away.sound(low*1.5,2.6,0,.05,pan,low);away.sound(low*3,2.4,.06,.012,pan,low*2)
    away.sound(low,2.3,3.1,.042,-pan,low*1.335);away.sound(low*2,2.1,3.14,.01,-pan,low*2.67)
  }
  function drops(pan,count=3){
    for(let i=0;i<count;i++){
      const hz=430+random()*620
      sound(hz,.07+.05*random(),i*.11+.06*random(),.0095,pan+.3*(random()-.5),hz*(1.7+.5*random()))
    }
  }
  // What each trade is busy with, heard from inside or through the door.
  const work={
    inn(o,pan,k){random()<.5?o.grain('creak',0,.05*k,pan,.8):o.grain('clank',0,.022*k,pan,1.5)},
    bakery(o,pan,k){random()<.5?o.grain('clank',0,.04*k,pan,.86):(o.brush(520,300,.22,.05*k,0,pan,.05),o.brush(540,310,.2,.045*k,.33,pan,.05))},
    clockworks(o,pan,k){random()<.6?[0,.17,.34,.51].forEach(t=>o.note('tick',84,t,.1,.018*k,pan)):o.note('bell',79,0,1.2,.011*k,pan)},
    apothecary(o,pan,k){for(let i=0;i<3;i++)o.sound(360+90*i,.09,i*.13,.022*k,pan,700+140*i);if(random()<.4)o.note('glass',86,.42,.9,.01*k,pan)},
    lanterns(o,pan,k){for(let i=0;i<3;i++)o.note('chime',[91,88,95][i]-(i===2?2:0),i*.07+.02*random(),.4,.013*k,pan)},
    library(o,pan,k){o.grain('page',0,.055*k,pan);if(random()<.4)o.grain('page',.7,.04*k,pan,1.1)},
    teahouse(o,pan,k){random()<.55?[0,.13].forEach((t,i)=>o.note('chime',[93,90][i]+1,t,.25,.014*k,pan)):o.grain('steam',0,.03*k,pan,1.25)}
  }
  function doorway(s,now){
    let best=8.5,shop=null
    for(const o of allShops){
      const d=hypot(o.door.x-s.p.x,o.door.z-s.p.z)
      if(d<best){best=d;shop=o}
    }
    shopAt=now+(shop?2.6+3.4*random():1.4)
    if(shop&&voices.includes(shop.trade))work[shop.trade](away,bearing(s.p,shop.door),.35+1.5*fade(best,9))
  }
  function chance(s,now){
    const {p}=s,city=cityOf(s.last),pan=random()*1.5-.75
    if(now>shopAt)doorway(s,now)
    if(now>birds){
      birds=now+9+random()*11
      if(!city)bird(pan)
      else if(city===brass){
        // The tower tries four notes of the old tune, then thinks better of it.
        if(random()<.4){const side=bearing(p,clock);[71,74,76,74].forEach((n,i)=>away.note('bell',n,[0,.73,1.1,1.83][i],1.8,.024,side))}
        else for(const t of [0,.39,.78])away.grain('clank',t,.028,pan,1.15)
      }else for(let i=0;i<3;i++)away.note('glass',rung(6+(random()*8|0)),i*(.34+.2*random()),2,.021,pan*(1-i*.6))
    }
    if(now>bits){
      bits=now+3.2+random()*5.5
      if(city===pearl||shoreLevel>.3)drops(shoreLevel?shorePan:pan,2+(random()*4|0))
      else if(city===brass){if(random()<.7)away.grain('steam',0,.05,pan,.85+.3*random())}
      else if(random()<.45)away.grain('flutter',0,.05,pan)
      // A wind chime under an eave picks two or three neighbours of the chord.
      else for(let i=0;i<3;i++)away.note('chime',rung(9+(random()*5|0)),i*(.11+.12*random()),.8,.013,pan)
    }
    if(now>whale){
      if(whale)whales(pan)
      whale=now+(s.quest.nursery&&!city?19:46)+random()*30
    }
    if(now>strike){
      // Sails of the two mills on the crescent.
      strike=now+4+random()*4
      if(city===brass)away.grain('creak',0,.05,pan,.62)
    }
  }
  function indoors(s,now){
    if(now<puff)return
    puff=now+3+random()*4.5
    const pan=random()<.5?-.55:.5
    if(random()<.7)work[s.room.trade]?.({brush,grain,note,sound},pan,.55)
    else if(s.room.trade==='inn'||random()<.4)grain('creak',0,.022,-pan,.7+.3*random())
  }
  // Six feet and one kitchen. The house sways, and everything in it has a say.
  function walkingInn(s,now){
    const {quest:q,p}=s,step=Math.floor(q.steps/2.9)
    if(q.walking&&step!==inn){
      const d=hypot(p.x-q.inn.x,p.z-q.inn.z),weight=max(0,1-d/27),pan=bearing(p,q.inn)
      if(weight>0){
        const o=d>13?away:{sound,brush,grain}
        o.sound(118,.42,0,.05*weight,pan,48);o.sound(58,.5,.01,.055*weight,pan,36)
        o.brush(680,145,.49,.11*weight,.025,pan)
        if(now>creakAt){creakAt=now+.5;o.grain('creak',.16,.075*weight,pan,.62+.2*random());o.grain('clank',.21,.02*weight,pan,1.7)}
        if(q.inn.y<tide){o.grain('splash',.04,.11*weight,pan,.72);o.brush(2400,480,.4,.05*weight,.04,pan,.03)}
      }
    }
    inn=step
  }
  function update(s,m,now,level,yaw=s.yaw){
    ear=yaw
    if(!begin)begin=now+1.1
    if(now<begin)return
    if(now-surveyed>.15||now<surveyed)survey(s,m,now)
    walkingInn(s,now)
    if(!gap){gap=1;birds=now+4;bits=now+2;shopAt=now+1.5;strike=now+5}
    // Leave the air clear for conversation, and for the noise of a ride.
    if(level<1||s.ride||s.luna.gliding||s.quest.trip)return
    if(s.room)indoors(s,now)
    else chance(s,now)
  }
  return {update,reset(){begin=gap=surveyed=0;had=false}}
}
