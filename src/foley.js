import {tide} from './land.js'
import {cityOf,brass,pearl} from './isles.js'

function shallows({x,y,z}){
  return y<=tide||(y<.934&&(x-27)**2+(z+11)**2<3.81**2)
}

export function foley({sound,brush},roadAt){
  let contacts=0,stepAfter=0,innStep=0,gliding=false,rail=false,travel=0
  let x=0,z=0,ambientAt=0
  function splash(level,pan=0){
    brush(2400,480,.38,.071*level,0,pan,.025)
    sound(355,.135,.038,.017*level,pan,780)
    sound(540,.105,.109,.012*level,-pan,1030)
  }
  function foot(s,strength,pan){
    const {p,room}=s
    if(!room&&!s.quest.trip&&shallows(p)){splash(strength,pan);return}
    const grass=!room&&!s.quest.trip&&!cityOf(s.last)&&roadAt(p.x,p.z)>0
    const pitch=(room?196:grass?109:147)*(.94+.12*Math.random())
    // A soft pad, followed by the lighter scrape of the toes.
    sound(pitch,.105,0,.017*strength,pan,pitch*.57)
    brush(grass?3400:room?630:1520,grass?1330:420,grass ? .19 : .1,.048*strength,.008,pan)
    if(!grass)sound(pitch*2.13,.062,.014,.006*strength,pan,pitch*1.84)
  }
  function cue(kind,s,now){
    switch(kind){
      case 'land':stepAfter=now+.12;foot(s,.68+.62*s.impact,0);break
      case 'jump':brush(540,2500,.24,.039,0,-.11,.04);break
      case 'airJump':
        brush(760,3650,.33,.053,.014,-.26,.083)
        brush(2690,410,.34,.152,.26,.099)
        break
      case 'door':
        sound(320,.085,0,.024,0,128)
        brush(1940,620,.143,.09,.011)
        sound(114,.175,.11,.022,0,71)
        break
      case 'ride':splash(1);brush(530,2150,.96,.061,.09,.16,.19);break
      case 'weave':brush(2230,440,.69,.05,0,-.16,.12);break
      case 'posted':case 'crafted':brush(3270,1510,.165,.046,.025,.14,.022);break
      case 'ring':brush(1540,460,.48,.072,0,0,.11);break
    }
  }
  function train(p,cruise){
    if(cruise&&!rail){
      // Cato's two-pipe whistle as the engine pulls away.
      sound(550,.85,0,.018,-.36,587)
      sound(828,.92,.035,.012,-.29,880)
      brush(980,390,1.32,.064,0,-.27,.19)
      travel=0
    }
    if(cruise&&rail){
      travel+=Math.hypot(p.x-x,p.z-z)
      if(travel>=8){
        travel%=8
        for(const delay of [0,.126]){
          sound(174,.14,delay,.009,-.12,82)
          brush(910,330,.11,.037,delay,.13)
        }
      }
    }
    rail=cruise;x=p.x;z=p.z
  }
  function ambience(s,now){
    // The inn's two feet alternate over a 5.8 metre stride in town.js.
    const {quest:q,p}=s,step=Math.floor(q.steps/2.9)
    if(q.walking&&step!==innStep){
      const weight=Math.max(0,1-Math.hypot(p.x-q.inn.x,p.z-q.inn.z)/23)
      if(weight>0){
        sound(118,.42,0,.045*weight,0,48)
        brush(680,145,.49,.11*weight,.025)
        if(q.inn.y<tide)splash(weight*.79)
      }
    }
    innStep=step
    if(!ambientAt)ambientAt=now+4
    if(now<ambientAt||s.ride||s.luna.gliding)return
    ambientAt=now+11+Math.random()*8
    const city=cityOf(s.last),pan=Math.random()*1.24-.62
    if(city===pearl||shallows(p)||Math.hypot(p.x+4.5,p.z-2)<8||Math.hypot(p.x-27,p.z+11)<9){
      brush(810,1960,1.62,.035,0,pan,.54)
      splash(.39,pan)
    }else if(city===brass){
      for(const delay of [0,.39,.78])brush(2400,1180,.094,.032,delay,pan)
      sound(784,.64,1.17,.009,pan)
    }else{
      // A pair of small calls from opposite sides of the canopy.
      const f=1290+Math.random()*300
      sound(f,.24,0,.006,pan,f*1.43)
      sound(f*1.33,.2,.184,.005,pan,f*1.1)
      sound(f*.88,.31,.95,.003,-pan,f*1.26)
    }
  }
  function update(s,m,now,level){
    const feet=(m.feet[0].planted?1:0)|(m.feet[1].planted?2:0)
    const touch=feet&~contacts
    contacts=feet
    if(touch&&m.grounded&&m.pace>.01&&now>=stepAfter&&!s.quest.trip){
      foot(s,.31+.38*m.pace+.15*m.lean,touch===1 ? .12 : -.12)
      stepAfter=now+.092
    }
    if(s.luna.gliding&&!gliding)brush(540,1770,.91,.046,0,.18,.17)
    gliding=s.luna.gliding
    train(s.p,s.quest.trip?.phase==='cruise')
    if(level===1&&!s.room&&!s.quest.trip)ambience(s,now)
  }
  return {cue,update,resetAmbience(){ambientAt=0}}
}
