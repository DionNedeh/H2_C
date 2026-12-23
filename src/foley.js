import {tide} from './land.js'
import {cityOf,brass} from './isles.js'

const {hypot,abs,min,max,random}=Math
export function shallows({x,y,z}){
  return y<=tide||(y<.934&&(x-27)**2+(z+11)**2<3.81**2)
}
// The round rug in every parlour. Past its fringe the boards begin.
const onRug=p=>p.x*p.x+(p.z-1.07)**2<3.09**2
const quiet=()=>{},still=()=>quiet
const near=(value,low,high)=>max(0,min(1,(value-low)/(high-low)))

// Everything that belongs to Nyx's own body and to the ride underneath. The
// instruments come from the mixer. `grain`, `bed` and `note` are optional, so
// the rules can be checked with nothing but a brush and a tone.
export function foley({sound,brush,grain=quiet,bed=still,note=quiet},roadAt){
  let contacts=0,stepAfter=0,gliding=false,rail=false,travel=0
  let x=0,y=0,z=0,then=0,speed=0,climb=0,wasRiding=false,wave=0,side=1
  let braking=false,pushing=false,turning=false,spinning=false,skidAfter=0,rustleAfter=0
  const wind=bed('air','bandpass',700,.5),swim=bed('brook','lowpass',1200),glow=bed('shimmer','lowpass',5200),wheels=bed('rumble','lowpass',420)
  const vary=(by=.16)=>1-by+2*by*random()
  function ground(s){
    const {p,room,quest}=s
    if(room)return onRug(p)?'rug':'wood'
    if(quest?.trip)return 'metal'
    if(shallows(p))return 'water'
    const city=cityOf(s.last)
    if(city)return city===brass?'plate':'pearl'
    return roadAt(p.x,p.z)>0?'grass':'stone'
  }
  function splash(level,pan=0){
    brush(2400,480,.38,.071*level,0,pan,.025,vary(.1))
    grain('splash',0,.085*level,pan,vary(.14))
    sound(355*vary(.1),.135,.038,.017*level,pan,780)
    sound(540*vary(.1),.105,.109,.012*level,-pan,1030)
  }
  // Heel first, then the toes roll down. The faster the pace, the closer the
  // two come together, until a sprint lands on the ball of the paw alone.
  function foot(on,strength,pan,pace=.5){
    if(on==='water'){splash(strength*vary(),pan);return}
    const lag=.066*(1-near(pace,.15,.95))+.009,s=strength*vary(.12),tune=vary(.07)*(pan>0?1.03:.98)
    const grass=on==='grass',soft=grass||on==='rug',inside=on==='wood'||on==='rug'
    const body=(inside?196:grass?109:on==='metal'?172:147)*tune
    // A soft pad, followed by the lighter scrape of the toes.
    sound(body,.105,0,(soft?.021:.026)*s,pan,body*.57)
    brush(grass?3400:inside?630:1520,grass?1330:420,(grass ? .19 : .1)*(1.2-.35*pace),(on==='rug'?.03:.048)*s,lag,pan,.009,tune)
    if(grass)grain('grass',lag*.4,.062*s,pan,vary(.12)*(.92+.22*pace))
    else if(!soft)sound(body*2.13,.062,lag*.7,.0085*s,pan,body*1.84)
    // Brasswick's streets are riveted. Pearlveil's answer like a glass rim.
    if(on==='plate'&&random()<.55)sound(612*vary(.05),.09,lag,.0052*s,pan,598)
    if(on==='pearl')note('glass',[86,88,91,83][random()*4|0],lag,.12,.0042*s,pan,1)
    if(on==='wood'&&random()<.09)grain('creak',.03,.011*s,pan,1.35)
  }
  function rustle(level,pan=0,rate=1){
    grain('cloth',0,level*vary(),pan,rate*vary(.1))
  }
  function cue(kind,s,now){
    if(!s)return
    const on=ground(s),dry=on!=='water'
    switch(kind){
      case 'land':{
        const hit=s.impact||0,heavy=near(hit,.45,.95)
        stepAfter=now+.12
        // Both paws, the second a moment late, then the weight, then the coat.
        foot(on,.5+.55*hit,-.1,.9);foot(on,.36+.4*hit,.1,.9)
        sound(104,.16+.12*heavy,.004,.03*hit+.03*heavy,0,43)
        if(dry&&heavy>.1)grain('skid',.02,.045*heavy,0,.72)
        if(!dry&&heavy>0){splash(.9*heavy+.3);grain('tail',.03,.06*heavy)}
        rustle(.02+.03*hit,.08,.9)
        break
      }
      case 'jump':
        foot(on,.34,0,1)
        brush(540,2500,.24,.039,0,-.11,.04);rustle(.03,-.1,1.15)
        break
      case 'airJump':
        // The tuck pulls the air in. The follow-through in `update` lets it go.
        brush(760,3650,.33,.053,.014,-.26,.083)
        brush(2690,410,.34,.045,.152,.26,.099)
        rustle(.036,.1,1.2)
        break
      case 'door':
        sound(320,.085,0,.024,0,128)
        brush(1940,620,.143,.09,.011)
        sound(114,.175,.11,.022,0,71)
        grain('creak',.03,.03,.2,1.15)
        break
      case 'ride':splash(1);brush(530,2150,.96,.061,.09,.16,.19);grain('tail',.05,.08);wave=0;break
      case 'weave':brush(2230,440,.69,.05,0,-.16,.12);break
      case 'posted':case 'crafted':brush(3270,1510,.165,.046,.025,.14,.022);if(kind==='posted')grain('page',.02,.05,.1);break
      case 'ring':brush(1540,460,.48,.072,0,0,.11);break
      case 'rescue':splash(.8);grain('tail',.1,.07,-.1);break
    }
  }
  function train(p,cruise,now){
    if(cruise&&!rail){
      // Cato's two-pipe whistle as the engine pulls away.
      sound(550,.85,0,.018,-.36,587)
      sound(828,.92,.035,.012,-.29,880)
      brush(980,390,1.32,.064,0,-.27,.19)
      grain('steam',0,.05,-.3);grain('steam',.72,.034,-.25,1.1)
      travel=0
    }
    if(!cruise&&rail)grain('steam',.1,.045,.2,.85)
    if(cruise&&rail){
      travel+=hypot(p.x-x,p.z-z)
      if(travel>=8){
        travel%=8
        for(const delay of [0,.126]){
          sound(174,.14,delay,.012,-.12,82)
          brush(910,330,.11,.037,delay,.13)
          grain('clank',delay+.004,.006,delay?-.2:.2,.8)
        }
      }
    }
    rail=cruise
  }
  // Air, water and wheels follow the speed actually travelled. They are
  // redrawn a dozen times a second at most.
  function moving(s,m,now,dt){
    const trip=s.quest.trip,cruise=trip?.phase==='cruise',riding=!!s.ride,glide=!!s.luna.gliding
    const flying=!m.grounded&&!cruise&&!riding&&!s.room
    const fall=near(-climb,5,22),run=(m.lean||0)*near(speed,7,12.5)
    const rush=cruise?.38*near(speed,1,13):riding?.42:glide?.3:flying?.1+.62*fall:.13*run
    wind(.17*rush*rush+.03*rush,.16*(m.turn||0),380+1500*rush+260*fall,.8+.5*rush)
    swim(riding?.075:0,.2*(s.bank||0),900+900*near(speed,9,18),.85+.02*speed)
    glow(glide?.034:0,-.1,2600+900*near(speed,2,8))
    wheels(cruise?.062*near(speed,.4,12):0,-.05,240+22*speed,.62+.034*speed)
    // One beat of the koi's tail for every three metres of the arc.
    if(riding){
      wave+=speed*dt
      if(wave>3.1){
        wave%=3.1;side=-side
        grain('tail',0,.052,.3*side,.95+.02*speed)
        brush(1100,520,.3,.02,.05,-.3*side,.09)
      }
    }else if(wasRiding){splash(.5);rustle(.025)}
    wasRiding=riding
  }
  function update(s,m,now,level){
    const dt=max(0,min(.1,now-then)),{p}=s
    then=now
    const planted=i=>m.feet?.[i]?.planted?1<<i:0
    const feet=planted(0)|planted(1),touch=feet&~contacts,lift=contacts&~feet
    contacts=feet
    const travelled=hypot(p.x-x,p.z-z)
    if(dt>0&&travelled<4){
      const ease=1-Math.exp(-dt*9)
      speed+=ease*(min(24,travelled/dt)-speed)
      climb+=ease*(max(-30,min(30,(p.y-y)/dt))-climb)
    }
    const pace=m.pace||0,lean=m.lean||0,walks=m.grounded&&!s.quest.trip&&pace>.01
    if(touch&&walks&&now>=stepAfter){
      const on=ground(s),pan=touch===1 ? .12 : -.12
      foot(on,.31+.38*pace+.15*lean,pan,pace)
      if(pace>.45)rustle(.007+.013*pace*(.6+lean),-pan,1.05+.2*lean)
      stepAfter=now+.092
    }else if(lift&&walks&&pace>.75&&lean>.4&&ground(s)==='grass')grain('grass',0,.014*pace,lift===1 ? .1 : -.1,1.4)
    // Leaning back against the ground, digging in, or whipping round.
    if(walks||m.grounded&&!s.quest.trip){
      const brake=m.brake||0,push=m.push||0,turn=abs(m.turn||0)
      if(brake>.36&&!braking&&speed>3.4&&now>skidAfter){
        braking=true;skidAfter=now+.55
        const on=ground(s)
        if(on==='water')splash(.8);else grain('skid',0,(on==='rug'?.018:.044)*near(speed,2.5,11),.06,on==='grass'?.74:on==='wood'?1.2:.96)
        rustle(.028,-.1,.86)
      }
      if(brake<.12)braking=false
      if(push>.5&&!pushing&&lean>.05){pushing=true;brush(680,1900,.2,.016,0,0,.05);rustle(.018,.05,1.1)}
      if(push<.2)pushing=false
      if(turn>.62&&!turning&&now>rustleAfter&&speed>2){turning=true;rustleAfter=now+.3;rustle(.024,.2*Math.sign(m.turn),1)}
      if(turn<.3)turning=false
    }
    // Halfway through a somersault the tail comes over the top.
    const spin=m.spin||0
    if(spin>.6&&!spinning){spinning=true;brush(900,2500,.2,.046,0,.34,.08);brush(2300,620,.26,.04,.12,-.34,.09);rustle(.034,-.2,1.3)}
    if(spin<.2)spinning=false
    if(s.luna.gliding&&!gliding){brush(540,1770,.91,.046,0,.18,.17);rustle(.03,.1,.8)}
    if(gliding&&!s.luna.gliding)rustle(.022,-.1,1.05)
    gliding=s.luna.gliding
    moving(s,m,now,dt)
    train(p,s.quest.trip?.phase==='cruise',now)
    x=p.x;y=p.y;z=p.z
  }
  return {cue,update,splash,get speed(){return speed}}
}
