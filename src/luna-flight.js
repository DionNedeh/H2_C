import {MathUtils,Matrix4,Quaternion,Vector3} from 'three'
import {spring,wander,inertia} from './springs.js'
import {obstacles,angleDiff,tau} from './motion.js'
import {elevation} from './land.js'
import {random} from './art.js'
import {pip,conductor,nursery} from './journey.js'
import {nearMemory} from './luna.js'
import {outsidePrompt} from './visits.js'
import {fieldPrompt} from './voyage.js'
import {keepers} from './almanac.js'

// How Luna moves. She is a small body with momentum on a loose thread to
// Nyx: a behaviour says where she would like to be, that wish travels round
// him on an arc, and the body chases it, overshoots and settles. Tricks such
// as a spiral or a cartwheel are laid over the top and always close on
// themselves, so nothing here can cut from one pose to another.
//
// This file knows nothing about meshes. `luna-body` and `luna-face` draw
// what it decides, and `moonlight` leaves the light behind her.
const {clamp,damp,lerp,smoothstep:smooth}=MathUtils
const v=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const up=v(0,1,0)

// Every behaviour she can be in. The tests visit each of them.
export const behaviours=['home','sprint','guide','talk','bells','cheer','jump','flip','glide','ride','train','aim','nap',
  'coin','chase','inspect','peek','shoulder','ears','preen','whiff','waltz']
export const idles={coin:1.5,peek:3.9,inspect:4.3,shoulder:6.4,chase:3.4,ears:6.8,preen:5.6,whiff:6.5,waltz:6.3}
// Small scenes of her own. They want an audience with nothing else to do, so
// she keeps them for a moment without a prompt, a line or a nap coming up.
export const scenes=['preen','whiff','waltz']
// How far the middle of the moon stays from the middle of Nyx's head.
export const headRoom=.6
const wall=6.04
// The machines on either side of a room and at the back of it, the keeper and
// the guest. Nyx walks round them on the floor and she does so in the air.
const furnished=[[-5,0,.76,2.5],[5,0,.76,2.5],[-4,-4.65,.8,2.5],[0,-4.8,.45,2],[3.65,2.6,.45,1.9]].map(([x,z,r,h])=>({x,y:0,z,r,h}))
// People who keep to one spot outdoors. The others are asked where they are.
const settled=[pip,conductor,nursery,...keepers.map(k=>k.p)]

// Ease in and out of a turn with a steady middle, like a real somersault.
export function turnOver(u,ramp=.27){
  u=clamp(u,0,1)
  const x=Math.min(u,1-u),k=x/ramp
  const arc=x<ramp?x*k*k*(1-.5*k):x-.5*ramp,turn=arc/(1-ramp)
  return u<.5?turn:1-turn
}
// Wind back a little, go, then swing past the mark and return to it.
export function windUp(u,back=.07,past=.05){
  u=clamp(u,0,1)
  return turnOver((u-.1)/.7,.3)-back*Math.sin(Math.PI*Math.min(1,u/.26))**2+past*Math.sin(Math.PI*clamp((u-.68)/.32,0,1))**2
}
const pulse=(t,a,b,c,d)=>smooth(t,a,b)*(1-smooth(t,c,d))

// What a line is asking of her face and her flight. Read once per line.
export function toneOf(line){
  if(!line)return ''
  if(/goodbye|cold|fall asleep|come with me|keeping her company|to be in it|whispering|Shh|borrow tomorrow|brief but|^Oh\b|jam|very small windmill/i.test(line))return 'shy'
  if(/!/.test(line))return 'bright'
  if(/\?/.test(line))return 'curious'
  if(/used to|I heard|The part|Every night|You can hear/i.test(line))return 'wistful'
  return 'warm'
}

export function lunaFlight({gentle:mild=false,walls=obstacles,walkers=()=>[],head=null}={}){
  // Asked before every trick. A gentle Luna leaves out what spins or races.
  const gentle=typeof mild==='function'?mild:()=>mild
  const position=v(),velocity=v(),accel=v(),quaternion=new Quaternion(),axis=v(0,1,0)
  const spark=v(),burst=v(),gaze=v(),at=v(),palm=v()
  const mood={joy:0,sleep:0,shy:0,think:0,awe:0,effort:0,sing:0,sly:0,drowsy:0}
  const out={position,at,velocity,accel,quaternion,axis,gaze,spark,burst,mood,act:'home',since:0,stretch:1,scale:1,reset:false,
    curl:0,lag:0,sweep:0,twist:0,talk:0,lead:0,glide:0,flight:0,opening:0,speed:0,dust:0,sparkle:0,bursts:0,burstSize:0,
    spinning:0,arcing:0,run:0,party:0,bliss:0,wink:0}
  const rnd=random(7741),dice=random(1283)

  // The wish, in the round about Nyx, and the body that follows it.
  let phi=0,vphi=0,radius=1.2,vradius=0,height=1.7,vheight=0
  const off=v(),vel=v(),target=v(),lastTarget=v(),here=v(),from=v(),drift=v(),raw=v()
  const blends=[inertia(.13),inertia(.13),inertia(.13)]
  const wish={phi:0,r:1,y:1,x:0,h:0,z:0,rate:9,w:12,drag:.52,roll:0,pitch:0,yaw:0,turn:1,scale:1,look:'viewer',curl:0,snug:false}
  const extra=v(),lastPoint=v(),lastVelocity=v()
  let ready=false,room=null,shown=true,clock=0,azimuth=0,heading=0,a0=0,da=0,h0=0,dh=0
  let act='home',since=0,lift=0,flank=1,toward=0,side=1
  let grounded=true,somersault=false,cheering=0,beat=-1,progress=0,echo=-1
  let wind=0,windLength=0,coil=0
  const windward=v()
  // Tricks laid over the flight. Each one ends where it began.
  const trick={lap:{u:1,time:1,way:1},loop:{u:1,time:1,way:1,size:.34,turns:1},flip:{u:1,time:1},coin:{u:1,time:1,turns:2}}
  const busy=name=>trick[name].u<1
  // Finish the turn in hand before another. A restart half way would cut.
  const start=(name,time,values)=>{if(!gentle()&&!busy(name))Object.assign(trick[name],{u:0,time},values)}
  let lastLap=-9,party=0,partyLength=1,wiggle=0,hop=0,airborne=false
  let idle=null,wait=2.4,bag=[],previousIdle='',restful=false
  // Whoever Nyx is talking to, how long ago that was, and a hop to his other side.
  let partner=null,alone=9,vault=0
  let glanceAt=0,glance='viewer',tone='',line=null
  const crown=v(0,2.32,0),brow=v(0,1.66,0),point=v()

  const yawTurn=spring(9,.62),pitchTurn=spring(10,.6),roll=spring(11,.42)
  const jelly=spring(19,.36),curl=spring(17,.3),lag=spring(16,.3),sweep=spring(15,.3),twist=spring(13,.34)
  const base=new Quaternion(),inverse=new Quaternion(),part=new Quaternion(),matrix=new Matrix4()
  const local=v(),look=v(),wish3=v(),tip=v(),aimed=v(),lookAt=v()

  const place=(angle,r,y)=>{wish.phi=angle;wish.r=r;wish.y=y}
  // Beside Nyx on her present flank, and so far ahead of him. Seen from the
  // side she would be hidden behind his head there, so she pulls out in front.
  const beside=(across,ahead,y)=>{
    const s=Math.sin(azimuth-heading)**2
    across*=1-.42*s;ahead+=.72*s
    place(heading+flank*Math.atan2(across,ahead),Math.hypot(across,ahead),y)
  }
  // Her own corner of the picture: over his shoulder, on the right outdoors.
  const corner=()=>azimuth+side*1.965
  const nearby=(share=1)=>place(corner(),1.224*share+.09*wander(.31*clock,4),1.69+.07*wander(.27*clock,9))
  function hover(size=1){
    // A slow figure of eight that never quite repeats.
    wish.x=size*(.075*Math.sin(1.13*clock)+.05*wander(.53*clock,1))*Math.cos(azimuth)
    wish.z=-size*(.075*Math.sin(1.13*clock)+.05*wander(.53*clock,1))*Math.sin(azimuth)
    wish.h=size*(.062*Math.sin(2.26*clock+.6)+.045*wander(.71*clock,2))
  }
  const plan={
    home(){
      nearby();hover()
      wish.h+=out.run*.055*Math.cos(2*stride)
      wish.roll=.09*wander(.43*clock,3)+.05*Math.sin(1.13*clock)
      wish.look=glance
      if(partner)wish.look='speaker'
      else if(out.talking){
        // A remark in passing still gets a hop, a tilt and a look his way.
        const age=out.age
        wish.h+=.045*Math.sin(5.2*age)*Math.exp(-.7*age)
        wish.roll+=(tone==='curious'?-.24:.12*Math.sin(3.1*age))*pulse(age,0,.35,1.6,2.6)
        wish.look=age%3.4<1.9?'nyx':'viewer'
      }
    },
    sprint(c){
      // Neck and neck. She edges ahead, falls back and edges ahead again.
      const surge=wander(.72*clock,6)
      beside(.98+.1*wander(.6*clock,7),.62+.34*surge,1.5+.12*wander(.5*clock,8))
      wish.h=.075*Math.cos(2*stride-.5)
      wish.w=13;wish.rate=10
      wish.roll=.05*Math.sin(5.1*clock);wish.curl=-.5
      wish.look=surge>.35||c%3.4>2.75?'nyx':'ahead'
    },
    guide(c){
      // Dart ahead, stop, look back and beckon him on with a hop.
      const beat=c%2.3,dart=pulse(beat,.05,.42,1.15,1.7),far=room?.72:1.4
      const along=far+dart*(room?.22:.6),share=room?.62:.5
      const x=Math.sin(corner())*1.224*share+Math.sin(toward)*along,z=Math.cos(corner())*1.224*share+Math.cos(toward)*along
      place(Math.atan2(x,z),Math.hypot(x,z),1.98-.12*dart)
      const call=pulse(beat,1.08,1.24,1.8,2.05)
      wish.h=.05*Math.sin(2.6*clock)+call*.12*Math.abs(Math.sin(7.4*(beat-1.08)))
      wish.w=13;wish.rate=11
      wish.roll=call*.3*Math.sin(7.4*(beat-1.08));wish.pitch=-.12*call
      wish.look=beat>.95&&beat<2.1?(beat<1.6?'nyx':'viewer'):'goal';wish.turn=1.15
    },
    talk(c){
      const mine=out.talking,shy=tone==='shy'||tone==='wistful'
      place(azimuth+side*(forward+(mine&&shy?.09:0)),1.56-(mine?0:.1),1.67-(mine&&shy?.07:0)+(mine&&tone==='bright'?.05:0))
      hover(.62)
      const age=out.age
      if(mine){
        // Each phrase starts with the whole body, not only the mouth.
        wish.h+=.055*Math.sin(5.2*age)*Math.exp(-.5*age)*(tone==='bright'?1.7:1)
        wish.roll=tone==='curious'?-.3*smooth(age,.1,.5):shy?.2+.06*Math.sin(1.6*age):.13*Math.sin(3.1*age)*Math.exp(-.35*age)
        wish.pitch=shy?.14:tone==='bright'?-.1:.02
        wish.look=shy?(age%3.6<1.5?'away':'nyx'):age%4.1<2.6?partner&&age%8.2>4.1?'speaker':'nyx':'viewer'
      }else{
        // Listening: lean in, nod now and then.
        wish.roll=-.13+.05*Math.sin(1.1*clock)
        wish.pitch=.1*pulse(age%2.7,1.1,1.25,1.35,1.6)+.02
        wish.look=age%5<3.9?'nyx':'viewer'
      }
      wish.turn=.72;wish.scale=1.41
    },
    bells(){
      const note=ringing>=0?ringing-1:0
      place(corner()-side*.12,1.2,1.74)
      hover(.6)
      wish.x+=.2*note*Math.cos(azimuth);wish.z-=.2*note*Math.sin(azimuth)
      wish.w=15
      wish.roll=-.24*note+.1*Math.sin(3.4*clock);wish.pitch=-.12*smooth(hop,0,1)
      wish.look=ringing>=0?'viewer':'nyx'
    },
    cheer(c){
      if(close){place(azimuth+side*forward,1.52,1.72);wish.scale=1.41}
      else{place(corner(),1.2,1.78);wish.scale=1.08}
      const shake=wiggle*Math.sin(19*c)
      wish.x=.045*shake*Math.cos(azimuth);wish.z=-.045*shake*Math.sin(azimuth)
      wish.h=.05*Math.abs(Math.sin(9.5*c))*wiggle
      wish.roll=.3*shake;wish.pitch=-.1;wish.look='viewer';wish.w=15
    },
    jump(){
      // The spiral itself is a trick. Lead his rise, then wait for the feet.
      place(corner(),1.04,1.62);hover(.4)
      wish.look='nyx';wish.pitch=-.1;wish.w=13
    },
    flip(){
      place(corner(),1.12,1.72);hover(.3)
      wish.look='viewer';wish.w=14
    },
    glide(c){
      // Out in front and above his wings, pulling. A tug, a breath, a tug.
      const tug=.5+.5*Math.sin(3.3*c-.8)
      beside(.9,1.15+.17*tug,2.46+.05*tug)
      wish.h=.05*Math.sin(3.3*c);wish.w=11
      wish.roll=-flank*side*.1+.08*Math.sin(1.7*c);wish.pitch=-.1*tug
      wish.curl=-.35-.35*tug;wish.scale=1.09
      wish.look=c%3.1>2?'nyx':'ahead'
    },
    ride(c){
      // Carve across his wake on an edge, like a surfer beside a boat.
      const carve=Math.sin(2.05*c+.4)
      beside(1.12+.14*carve,.34+.16*Math.cos(2.05*c),1.62+.16*Math.sin(4.1*c+.9))
      wish.w=12;wish.rate=11
      wish.roll=.34*Math.cos(2.05*c+.4)*side;wish.pitch=.12
      wish.curl=.45*carve;wish.look=c%2.9>2?'viewer':'ahead'
    },
    train(){
      // Tucked in against his collar, holding on. The wind does the rest.
      place(heading+flank*1.42,.68,1.49)
      wish.h=.014*wander(8.3*clock,11);wish.x=.012*wander(9.1*clock,12);wish.z=.012*wander(7.7*clock,13)
      wish.w=17;wish.drag=.62;wish.scale=.9;wish.snug=true
      wish.roll=.12*side+.05*wander(6.5*clock,14);wish.pitch=.1
      wish.curl=-.8+.35*wander(5.4*clock,15);wish.look=clock%6>4.6?'nyx':'ahead'
    },
    aim(){
      beside(.82,.5,2.02);hover(.5)
      wish.look='ahead';wish.turn=1.2;wish.pitch=-.08
    },
    nap(c){
      // Sink towards his shoulder, catch herself, and sink again.
      const nod=c%7.3,sink=.11*smooth(nod,1.2,6.4)-.11*smooth(nod,6.4,6.75)
      place(corner()+side*.1,1.0+.05*wander(.17*clock,5),1.42-sink)
      wish.x=.05*Math.sin(.61*clock);wish.z=.05*Math.cos(.47*clock);wish.h=.045*Math.sin(1.32*clock)
      wish.rate=2.6;wish.w=5;wish.drag=.8
      wish.roll=.5+.5*sink+.05*Math.sin(.66*clock);wish.pitch=.16+sink;wish.look='away';wish.turn=.2;wish.curl=.35
    },
    coin(c){
      nearby();hover(.5)
      wish.h+=.13*pulse(c,.1,.4,.9,1.3)
      wish.look='viewer';wish.roll=.04*Math.sin(2*clock)
    },
    chase(c){
      // One of her own sparks gets away. She takes the same line, late.
      runaway(c-.24,wish3)
      place(wish3.x,wish3.y,wish3.z)
      wish.w=15;wish.rate=17;wish.look='spark';wish.turn=1.1
    },
    inspect(c){
      const bow=pulse(c,.5,1,3.05,3.25),startle=pulse(c,3.2,3.32,3.5,4.1)
      place(azimuth+side*(1.42+.13*Math.sin(1.9*c)*bow),1.42-.06*bow+.1*startle,lerp(1.5,.74+floor,Math.max(bow,.6*startle))+.42*startle)
      wish.h=.03*Math.sin(5.5*c)*bow
      wish.rate=7;wish.pitch=.34*bow-.3*startle;wish.roll=.24*Math.sin(1.5*c)*bow
      wish.look=c<3.4?'spark':'viewer';wish.turn=1.05
    },
    peek(c){
      // Hide behind him, look round one side, then pop up over the top.
      const first=pulse(c,.62,.84,1.5,1.72),second=pulse(c,2.25,2.45,3.4,3.7),away=1-smooth(c,3.4,3.7)
      place(azimuth+side*lerp(1.965,lerp(2.86,2.3,first)+.28*second,away),lerp(1.224,.78-.1*second,away),1.58+.18*first*away+.86*second*away)
      wish.rate=12;wish.w=15;wish.snug=c>.3&&c<3.3
      wish.roll=-side*.34*first+.1*second*Math.sin(9*c);wish.pitch=.08*second
      wish.look='viewer';wish.scale=.94
    },
    shoulder(c){
      // Settle against his cheek and swing her points like feet.
      const sat=smooth(c,.3,.9)*(1-smooth(c,5.9,6.4))
      place(heading+perch*1.62,lerp(1.1,.665,sat),lerp(1.75,1.49,sat))
      wish.h=.012*Math.sin(1.9*clock);wish.rate=7;wish.w=14;wish.drag=.6;wish.snug=true;wish.scale=.9
      wish.roll=perch*screen*.2*sat+.05*Math.sin(1.9*c)
      wish.curl=.3*Math.sin(3.8*c)*sat;wish.look=c%4.4<2.4?'viewer':'nyx';wish.turn=.6
    },
    ears(c){
      const sat=smooth(c,.55,1.15)*(1-smooth(c,6.2,6.7))
      place(phi,lerp(.95,.03,sat),lerp(2.5,crown.y+.11,sat))
      wish.x=crown.x*sat;wish.z=crown.z*sat;wish.h=.011*Math.sin(1.9*clock)*sat
      wish.rate=8;wish.w=15;wish.drag=.62;wish.snug=true;wish.scale=.84
      wish.roll=.16*Math.sin(1.3*c)*sat;wish.curl=.24*Math.sin(2.6*c)*sat
      wish.look=c%3.7<2?'far':'viewer';wish.turn=.9
    },
    preen(c){
      // The lens will do for a mirror. She draws herself up and tries one
      // profile, the other, chin up, hold it, and settles the matter with a
      // wink. Then a glance at Nyx, in case he has something to say.
      // She keeps to her side of his tail, or she would swim through it.
      const size=gentle()?.5:1,near=smooth(c,0,.7)*(1-smooth(c,4.75,5.4))
      const one=pulse(c,.95,1.2,1.75,1.95),two=pulse(c,1.88,2.16,2.75,2.98),chin=pulse(c,3.05,3.32,4.5,4.95)
      const gather=pulse(c,.66,.84,.9,1.08)+.8*pulse(c,2.8,2.95,3.02,3.2)
      nearby(1+.1*near);hover(.3)
      wish.h+=size*(.07*near+.05*one+.05*two+.12*chin-.075*gather)
      const x=size*(.09*one-.09*two);wish.x+=x*Math.cos(azimuth);wish.z-=x*Math.sin(azimuth)
      wish.yaw=size*(.52*one-.36*two-.1*gather);wish.turn=.6
      wish.roll=size*(-.3*one+.3*two+.07*Math.sin(6*(c-3.3))*chin)
      wish.pitch=size*(.16*gather-.26*chin);wish.curl=size*(.5*(one+two)+.5*gather-.4*chin)
      wish.scale=1+.3*near+.06*chin;wish.look=c>4.6?'nyx':'viewer'
    },
    whiff(c){
      // Somebody is baking. She follows her nose with her eyes shut, wakes
      // up a good way off, dashes back and was never gone at all.
      const sniff=pulse(c,.2,.36,.42,.62)+pulse(c,.82,.98,1.06,1.3),adrift=pulse(c,1.35,2.1,4,4.12),out=smooth(c,1.45,3.95)*(1-smooth(c,4.16,4.4))
      const start=pulse(c,4,4.1,4.2,4.5),innocent=pulse(c,4.95,5.3,6.1,6.5)
      place(corner()+side*(.12*Math.sin(2.2*c)*adrift-.1*out),1.224+.8*out,1.69+.24*out)
      hover(.4)
      wish.h+=.045*sniff+.055*Math.sin(3.3*c)*adrift+.13*start
      if(c<4.1)wish.rate=5
      else{wish.rate=12;wish.w=14}
      wish.pitch=-.17*sniff-.2*adrift+.1*start;wish.roll=.15*Math.sin(2.2*c+.8)*adrift+.1*Math.sin(4.4*c)*innocent
      wish.curl=-.3*adrift+.5*start;wish.scale=1+.045*sniff+.05*start
      wish.look=c<4.02?'away':c<4.8?'nyx':c<5.55?'far':'viewer'
    },
    waltz(c){
      // Three bars for one, since it is her night off: down on the first
      // beat, up on the others, a turn in the third bar and a curtsy.
      const beat=tau*(c-.4)/1.5,dance=pulse(c,.25,.85,4.4,4.95),turn=pulse(c,3.35,3.85,4.2,4.7),curtsy=pulse(c,4.95,5.22,5.5,5.95)
      const x=.19*Math.sin(beat)*dance,z=.12*(1-Math.cos(beat))*dance,a=Math.cos(azimuth),b=Math.sin(azimuth)
      nearby();hover(.3)
      wish.x+=x*a-z*b;wish.z-=x*b+z*a
      wish.h+=-(.065*Math.cos(beat)+.014*Math.cos(3*beat))*dance+.12*turn-.12*curtsy
      wish.w=14
      wish.roll=.24*Math.sin(beat)*dance+.1*curtsy;wish.yaw=.16*Math.sin(beat-.9)*dance*(1-turn)
      wish.pitch=.32*curtsy-.06*dance;wish.curl=.3*Math.sin(beat)*dance+.6*curtsy
      wish.look=c>4.85&&c<5.75?'nyx':'viewer'
    }
  }
  let stride=0,ringing=-1,shelter=1,close=false,forward=.958,floor=0,perch=-1,screen=1
  // The line the runaway spark takes, as an angle, a distance and a height.
  function runaway(c,to){
    c=clamp(c,0,2.75)
    return to.set(corner()+side*.62*Math.sin(2.7*c),1.3+.26*Math.sin(3.9*c)*smooth(c,0,.6),1.7+.5*Math.sin(4.6*c)*(1-.6*smooth(c,2.1,2.75)))
  }

  // Solid things near the two of them.
  const near=[],surveyed=v(1e6,0,0)
  let surveyedAt=-9
  function survey(p){
    if(surveyed.distanceToSquared(p)<1&&clock-surveyedAt<1)return
    surveyed.copy(p);surveyedAt=clock;near.length=0
    for(const o of walls){
      if(o.koiOnly)continue
      const reach=(o.facade?4:o.r)+4.5
      if(Math.abs(o.x-p.x)<reach&&Math.abs(o.z-p.z)<reach)near.push(o)
    }
  }
  // How far one thing pushes. With some `give` it starts a little before they
  // touch, and the way round is a curve. A clear cut would show as a jump.
  const yielding=(short,give)=>give?.5*(short+Math.sqrt(short*short+give)):Math.max(0,short)
  // A trunk, a post or a person: straight out from the middle. Nyx himself is
  // sometimes let through, under an arch, and then it is no wall to her either.
  function round(p,o,b,margin,give){
    const y=p.y+o.y
    if(y<b.y-.2)return
    const dx=p.x+o.x-b.x,dz=p.z+o.z-b.z,d=Math.max(1e-4,Math.hypot(dx,dz)),short=b.r+margin-d
    if(short<-.4)return
    const push=yielding(short,give)*(1-smooth(y,b.y+b.h+.1,b.y+b.h+.5))*smooth(Math.hypot(p.x-b.x,p.z-b.z),.7*b.r,b.r)
    o.x+=dx/d*push;o.z+=dz/d*push
  }
  // A shop with its awning, in its own frame: out through the side that Nyx
  // is on. The sizes are those that stop the camera in sight.js.
  function past(p,o,b,margin,give){
    const {x,y=0,z,angle,scale=1,stretch=scale}=b,c=Math.cos(angle),n=Math.sin(angle)
    const h=(p.y+o.y-y)/stretch
    if(h<-.5||h>7.9)return
    const m=margin/scale,awning=smooth(h,1.05,1.5)*(1-smooth(h,3.1,3.5)),eaves=smooth(h,4.3,4.7),gable=smooth(h,6.1,6.4)
    const wide=1.98+.24*eaves-.63*gable,back=-1.679-.251*eaves,fore=Math.max(1.779+.8*awning,1.779+.151*eaves)
    const px=p.x-x,pz=p.z-z,nx=(px*c-pz*n)/scale,nz=(px*n+pz*c)/scale
    // The inn can walk right over him.
    if(Math.abs(nx)<1.7&&nz>-1.4&&nz<1.5)return
    const lx=nx+(o.x*c-o.z*n)/scale,lz=nz+(o.x*n+o.z*c)/scale
    const right=wide+m-lx,left=wide+m+lx,front=fore+m-lz,rear=lz-back+m
    const depth=Math.min(right,left,front,rear)
    if(depth<-.4)return
    // Never through the house to a side where he is not. Beside a corner two
    // sides will do, and near the corner itself she goes out by both, so that
    // the way round it is a curve and not a leap from one wall to the other.
    const a=right+3*(1-smooth(nx,1.4,2.1)),e=left+3*(1-smooth(-nx,1.4,2.1))
    const f=front+3*(1-smooth(nz,1.2,1.9)),r=rear+3*(1-smooth(-nz,1.1,1.8)),least=Math.min(a,e,f,r)
    // A wall that she only brushes sends her to no other side of the house.
    const brush=1-smooth(depth,0,.3)
    const share=(way,short)=>yielding(short,give)*(1-smooth(way-least,0,.5))*(1-brush*smooth(short-depth,0,.3))
    const off=scale*(1-smooth(h,7.5,7.9)),sx=off*(share(a,right)-share(e,left)),sz=off*(share(f,front)-share(r,rear))
    o.x+=sx*c+sz*n;o.z+=sz*c-sx*n
  }
  // Move a point, given from Nyx, out of everything solid.
  function clear(p,o,margin,give){
    if(!room){
      for(let i=0;i<near.length;i++){
        const b=near[i]
        if(b.facade)past(p,o,b.facade,margin,give)
        // A lamp post is only stepped round.
        else if(b.r>=.55||!give)round(p,o,b,margin,b.r<.55?0:give)
      }
      const houses=walkers()
      for(let i=0;i<houses.length;i++)if(Math.abs(houses[i].x-p.x)<8&&Math.abs(houses[i].z-p.z)<8)past(p,o,houses[i],margin,give)
    }
    for(let i=0;i<company;i++)round(p,o,bodies[i],margin,give)
    if(room&&Math.max(Math.abs(p.x),Math.abs(p.z))<=wall){
      const edge=wall-.36
      o.x=clamp(o.x,-edge-p.x,edge-p.x);o.z=clamp(o.z,-edge-p.z,edge-p.z)
    }
  }

  // Whoever and whatever she has to fly round. Refilled once a frame.
  const people=Array.from({length:6},()=>({x:0,y:0,z:0,r:.42,h:1.95}))
  let bodies=people,company=0
  function gather(p){
    if(room){bodies=furnished;company=furnished.length;return}
    bodies=people;company=0
    const meet=q=>{
      if(company<people.length&&Math.abs(q.x-p.p.x)<3.4&&Math.abs(q.z-p.p.z)<3.4&&Math.abs(q.y-p.p.y)<3){
        const b=people[company++];b.x=q.x;b.y=q.y;b.z=q.z
      }
    }
    for(let i=0;i<settled.length;i++)meet(settled[i])
    const locals=p.visits?.locals
    if(locals)for(let i=0;i<locals.length;i++)meet(locals[i].p)
  }
  // How far to follow a direction in one frame. All of it, unless it comes
  // from almost straight above.
  const believe=(dt,{x,z})=>1-Math.exp(-dt*(3+900*smooth(Math.hypot(x,z),.3,1.4)**2))

  // Which behaviour, most pressing first.
  function choose(p,goal){
    const l=p.luna,q=p.quest
    if(p.ride)return 'ride'
    if(q.trip)return q.trip.phase==='cruise'?'train':'home'
    if(l.gliding)return 'glide'
    if(party>0)return 'cheer'
    if(q.stage==='music')return 'bells'
    if(close)return 'talk'
    if(p.aim)return 'aim'
    if(busy('flip'))return 'flip'
    if(busy('lap')||airborne)return 'jump'
    if(goal)return 'guide'
    if(p.sprint>(act==='sprint'?.12:.34)&&drift.x*drift.x+drift.z*drift.z>25)return 'sprint'
    if(l.nap)return 'nap'
    return idle||'home'
  }
  // For how long nothing will want the player's attention: no prompt on the
  // screen, no remark of hers coming up, and no yawn.
  function audience(p){
    const l=p.luna
    if(room||!p.visits||p.near||p.quest.prompt?.(p)||outsidePrompt(p)||fieldPrompt(p)||nearMemory(p))return 0
    const line=9-l.idle,yawn=14-l.idle
    return line>0&&!(l.quiet>line)?line:yawn
  }
  // While Nyx stands about she finds things to do, one after another.
  function amuse(p,dt,goal){
    const l=p.luna,trip=p.quest.trip
    const calm=p.ground&&p.vel.lengthSq()<.04&&!goal&&!close&&!p.aim&&!p.ride&&!trip&&!p.title&&!l.nap&&!p.portrait&&
      party<=0&&!['music','choose'].includes(p.quest.stage)&&!p.visits?.dialog&&!p.visits?.post&&!p.visits?.speaking&&!partner&&!p.voyage?.panel&&!p.voyage?.run&&!busy('lap')
    // One draw for every rest, so that no two evenings bring the same order.
    if(!calm){if(restful)rnd();restful=false;idle=null;wait=Math.max(wait,1.9);return false}
    restful=true
    // She has something to say, and says it to his face.
    if(l.voice>0&&scenes.includes(idle)){idle=null;wait=2.4}
    wait-=dt
    if(wait>0)return false
    if(idle){wait+=scenes.includes(idle)?3+3*rnd():1.5+1.9*rnd();idle=null;return false}
    // A rest that has to last longer takes nothing off the next scene.
    if(l.idle>13.2||l.voice>0){wait=0;return false}
    // What does not suit the moment stays in the bag for a better one.
    const free=audience(p),i=bag.findIndex(name=>!(gentle()&&['coin','chase','whiff','waltz'].includes(name)||room&&['inspect','chase'].includes(name)||
      scenes.includes(name)&&!(free>idles[name])))
    if(i<0){
      const more=Object.keys(idles).filter(name=>!bag.includes(name))
      for(let i=more.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[more[i],more[j]]=[more[j],more[i]]}
      if(more[0]===previousIdle)more.push(more.shift())
      bag.push(...more)
      return false
    }
    idle=bag.splice(i,1)[0]
    previousIdle=idle
    return true
  }
  function begin(next,p){
    const before=act
    act=out.act=next;since=0
    // Sit on the shoulder away from the tail, so neither covers the other.
    if(next==='shoulder'){
      perch=1
      if(tailTip){point.copy(tailTip).sub(p.p);perch=Math.cos(heading)*point.x-Math.sin(heading)*point.z>0?-1:1}
      if(Math.cos(heading+perch*1.62-azimuth)>.45)perch=-perch
    }
    screen=Math.cos(heading-azimuth)>=0?1:-1
    if(next==='coin')start('coin',1.35,{turns:2})
    // Hold back and gather before a dash of her own choosing. Nothing that
    // has to keep up with Nyx may wait for this.
    if(!gentle()&&['chase','inspect','peek','ears','guide','cheer'].includes(next)&&before!=='jump'&&before!=='flip')wind=windLength=.15
  }
  let tailTip=null,shove=0,over=0
  const soon=v(),nudge=v()

  // Out of whatever is solid. Pressed close to him she goes up over his ears,
  // not into them.
  function squeeze(p){
    // Where he will be in a moment, too, or the corner of a house that he
    // passes would only move her once it touches her.
    soon.copy(p).addScaledVector(drift,.1)
    if(!room)clear(soon,target,.36,.012)
    clear(p,target,.36,.012)
    if(!wish.snug)target.y+=Math.max(0,(1-smooth(Math.hypot(target.x,target.z),.5,.98))*(2.5-target.y))
    target.y+=over*Math.max(0,2.85-target.y)
  }
  // Somebody stands between her and Nyx, who is on his way. Whoever has a
  // wall behind them leaves no way round, so she takes the one over the hat.
  function held(){
    let most=0
    if(!room)for(let i=0;i<company;i++){
      const b=bodies[i],x=position.x-b.x,z=position.z-b.z,d=Math.max(1e-4,Math.hypot(x,z))
      const beyond=-((target.x-off.x)*x+(target.z-off.z)*z)/d
      most=Math.max(most,smooth(beyond,.35,.9)*(1-smooth(d,b.r+.4,b.r+.8)))
    }
    return most
  }
  function tick(h,s,p){
    clock+=h;since+=h
    azimuth=a0+da*s;heading=h0+dh*s
    Object.assign(wish,neutral)
    plan[act](since)
    phi=wrap(phi)
    const away=angleDiff(phi,wish.phi)
    // To his other side the short way leads round behind his head. Leap over it.
    if(vault&&Math.abs(away)<.3)vault=0
    const y=wish.y+vault*.95*smooth(Math.abs(away),.4,1.7)
    const rate=wish.rate
    if(wind<=0){
      vphi+=(rate*rate*away-2*.9*rate*vphi)*h;phi+=vphi*h
      vradius+=(rate*rate*(wish.r-radius)-1.8*rate*vradius)*h;radius+=vradius*h
      vheight+=(rate*rate*(y-height)-1.8*rate*vheight)*h;height+=vheight*h
      coil=damp(coil,0,17,h)
    }else{
      if(wind===windLength){
        windward.set(Math.sin(wish.phi)*wish.r-off.x,y-off.y,Math.cos(wish.phi)*wish.r-off.z)
        const d=windward.length()
        if(d<.45)wind=0
        windward.divideScalar(Math.max(d,.01))
      }
      wind=Math.max(0,wind-h);coil=damp(coil,1,18,h)
      if(!wind)vel.addScaledVector(windward,1.7)
    }
    extra.set(wish.x+blends[0].step(h),wish.h+blends[1].step(h),wish.z+blends[2].step(h))
    target.set(Math.sin(phi)*radius,height+lift,Math.cos(phi)*radius).add(extra).addScaledVector(windward,-.17*coil)
    // Behind his head from where the player sits, slide out to one side of
    // it. He leans a long way into a turn, so ask where the head really is.
    if(!wish.snug){
      const c=Math.cos(azimuth),n=Math.sin(azimuth),x=target.x-brow.x,z=target.z-brow.z,across=x*c-z*n,back=-x*n-z*c
      if(Math.abs(across)>.2)shelter=across>0?1:-1
      const short=.94-shelter*across,slide=.5*(short+Math.sqrt(short*short+.012))*smooth(back,-.05,.35)*(1-smooth(target.y,2.35,2.75))
      target.x+=shelter*slide*c;target.z-=shelter*slide*n
    }
    squeeze(p.p)
    const w=wish.w,damping=2*wish.drag*w,feed=.8/h
    let ax=w*w*(target.x-off.x)-damping*(vel.x-feed*(target.x-lastTarget.x))
    let ay=w*w*(target.y-off.y)-damping*(vel.y-feed*(target.y-lastTarget.y))
    let az=w*w*(target.z-off.z)-damping*(vel.z-feed*(target.z-lastTarget.z))
    lastTarget.copy(target)
    const cap=125/Math.sqrt(125*125+ax*ax+ay*ay+az*az)
    vel.x+=ax*cap*h;vel.y+=ay*cap*h;vel.z+=az*cap*h
    // Nudge her off his head well before the hard limit.
    let dx=off.x-brow.x,dy=off.y-brow.y,dz=off.z-brow.z,d=Math.hypot(dx,dy,dz)
    const soft=wish.snug?.02:.14
    if(d<headRoom+soft&&d>1e-4)vel.addScaledVector(point.set(dx,dy,dz),190*(headRoom+soft-d)/d*h)
    // At speed that comes too late. Let her brake for him from further out.
    const nearing=-(vel.x*dx+vel.y*dy+vel.z*dz)/Math.max(d,1e-4)-12*Math.max(0,d-headRoom)
    if(nearing>0&&d>1e-4)vel.addScaledVector(point.set(dx,dy,dz),nearing/d*(1-Math.exp(-40*h)))
    off.addScaledVector(vel,h)
    dx=off.x-brow.x;dy=off.y-brow.y;dz=off.z-brow.z;d=Math.hypot(dx,dy,dz)
    if(d<headRoom){
      if(d<1e-4){dy=d=1;dx=dz=0}
      off.set(brow.x+dx/d*headRoom,brow.y+dy/d*headRoom,brow.z+dz/d*headRoom)
      const into=(vel.x*dx+vel.y*dy+vel.z*dz)/d
      if(into<0)vel.addScaledVector(point.set(dx,dy,dz),-into/d)
    }
    tricks(h)
    position.lerpVectors(from,p.p,s).add(point)
    point.subVectors(position,lastPoint).divideScalar(h)
    lastPoint.copy(position)
    const ease=1-Math.exp(-52*h)
    lastVelocity.copy(velocity)
    velocity.lerp(point,ease)
    point.subVectors(velocity,lastVelocity).divideScalar(h)
    accel.lerp(point,1-Math.exp(-34*h))
  }
  const neutral={x:0,h:0,z:0,rate:9,w:12,drag:.52,roll:0,pitch:0,yaw:0,turn:1,scale:1,look:'viewer',curl:0,snug:false}
  const wrap=a=>a-tau*Math.round(a/tau)
  // Everything that is choreographed rather than chased. Leaves the finished
  // offset from Nyx in `point`.
  let cartwheel=0,somersaulted=0,pirouette=0,veil=0
  // How far a lap has taken her round him. The body underneath knows nothing
  // of it, so what pushes the finished pose has to be turned back for the body.
  let lapped=0
  function swing(q,a){
    if(!a)return q
    const c=Math.cos(a),s=Math.sin(a),{x,z}=q
    q.x=x*c+z*s;q.z=z*c-x*s
    return q
  }
  function tricks(h){
    const {lap,loop,flip,coin}=trick
    for(const k in trick)trick[k].u=Math.min(1,trick[k].u+h/trick[k].time)
    point.copy(off)
    if(lap.u<1){
      swing(point,lapped=lap.way*tau*turnOver(lap.u,.34))
      point.y+=.42*Math.sin(Math.PI*lap.u)
    }else lapped=0
    cartwheel=somersaulted=pirouette=0
    if(loop.u<1){
      const a=loop.turns*tau*turnOver(loop.u,.2),r=loop.size,s=r*Math.sin(a)*loop.way
      point.x+=s*Math.cos(azimuth);point.z-=s*Math.sin(azimuth);point.y+=r*(1-Math.cos(a))
      cartwheel=a*loop.way
    }
    if(flip.u<1){
      const a=tau*turnOver(flip.u),s=-.3*Math.sin(a)
      point.x+=s*Math.sin(heading);point.z+=s*Math.cos(heading);point.y+=.3*(1-Math.cos(a))
      somersaulted=a
    }
    if(coin.u<1)pirouette=coin.turns*tau*windUp(coin.u,.1/coin.turns,.08/coin.turns)
    // Crossing between the camera and his face, pass over the ears instead.
    // A lap crosses at speed, so it starts to climb sooner.
    const a=Math.atan2(point.x,point.z)-azimuth,r=Math.hypot(point.x,point.z),k=Math.sin(Math.PI*lap.u)
    const cover=smooth(r*Math.cos(a),lerp(.02,-.6,k),lerp(.4,.85,k))*(1-smooth(Math.abs(r*Math.sin(a)),lerp(.52,.35,k),lerp(.92,1.35,k)))
    veil=damp(veil,cover,16,h)
    point.y+=veil*Math.max(0,2.5-point.y)
  }

  // Lean on every part of the state once a frame, then step the body in
  // small, equal slices so the path is the same at any refresh rate.
  function step(dt,p,camera,goal,tail=null,hand=null){
    const l=p.luna,q=p.quest,panel=p.voyage?.panel,actor=panel?.lines?.[panel.index]?.[0]
    const visible=!p.portrait,riding=!!(p.ride||q.trip)
    tailTip=tail
    const travel=here.distanceTo(p.p),reset=!ready||room!==p.room||!shown||travel>7
    // A nudge to a new spot, such as a doorstep, carries her along with him.
    const carried=!reset&&travel>Math.max(.7,48*dt)
    from.copy(reset||carried?p.p:here)
    if(dt>0){raw.subVectors(p.p,from).divideScalar(dt).clampLength(0,26)}
    if(carried)raw.copy(drift)
    here.copy(p.p);room=p.room;shown=visible;ready=true

    aimed.copy(camera.position).sub(p.p)
    const sight=Math.hypot(aimed.x,aimed.z)>.12?Math.atan2(aimed.x,aimed.z):a0+da
    // Come towards the lens to talk, unless a wall has pushed the lens in.
    forward=lerp(1.75,.958,smooth(aimed.length(),1.7,3.1))
    // A lens pinned right above him looks from every side at once. She takes
    // her time to believe it, or she would be thrown about.
    const sure=believe(dt,aimed)
    a0=reset?sight:a0+da;da=reset?0:angleDiff(a0,sight)*sure
    h0=reset?p.yaw:h0+dh;dh=reset?0:angleDiff(h0,p.yaw)
    azimuth=a0;heading=h0
    // Outdoors her corner is on the right. In company she goes where nobody
    // stands, so that both faces stay free, and returns a while later.
    partner=!room&&!riding&&p.partner||null
    alone=partner?0:reset?9:alone+dt
    const across=partner?Math.sin(Math.atan2(partner.x-p.p.x,partner.z-p.p.z)-azimuth):0
    const berth=room?-1:Math.abs(across)>.16?-Math.sign(across):alone>1.6?1:side
    if(berth!==side){
      side=berth;vault=reset?0:1
      if(!reset&&!gentle())wind=windLength=.15
    }
    if(goal)toward=Math.atan2(goal.x-p.p.x,goal.z-p.p.z)
    // Change sides only once the old one is clearly the wrong one.
    if(reset||flank*Math.sin(corner()-heading)<-.34)flank=Math.sin(corner()-heading)>=0?1:-1

    close=(!!l.chat||actor==='Luna'||actor==='Nyx')&&!room&&!riding
    const mine=actor?actor==='Luna':l.voice>0&&l.speaker==='Luna'
    out.talking=mine;out.age=actor?panel.time:l.age
    const text=actor?panel.lines[panel.index][1]:l.voice>0?l.line:''
    if(text!==line){line=text;tone=toneOf(text);out.tone=tone;if(mine&&!riding&&!reset)vel.y+=.55}
    stride=p.stride?.phase??0
    out.run=p.stride?.run??0

    // Things that happen, rather than things that are.
    const takeoff=grounded&&!p.ground&&p.vel.y>3&&!riding
    const landing=!grounded&&p.ground&&!riding
    if(takeoff&&!reset){
      airborne=true
      if(clock-lastLap>1.7&&!p.title){lastLap=clock;start('lap',1.02,{way:side})}
    }
    if(p.ground||riding||l.gliding)airborne=false
    if(landing&&!reset)vel.y-=1.5*Math.max(p.impact||0,.3)
    if(p.airJumped&&!somersault&&!riding&&!reset)start('flip',.56)
    somersault=!!p.airJumped;grounded=!!p.ground
    if(l.cheer>cheering+.05&&!reset){
      party=partyLength=Math.max(1.15,l.cheer)
      if(l.cheer>=1)start('loop',l.cheer>=2?1.35:.86,{size:close?.24:.36,turns:l.cheer>=2?2:1,way:side,u:-.16})
      else start('coin',.95,{turns:1})
    }
    cheering=l.cheer
    if(q.stage==='music'){
      const key=l.echo>=0?l.echo:q.beat
      if(key>=0&&(key!==beat||q.progress!==progress||l.echo!==echo)){hop=1;if(!reset)vel.y+=2.1}
      beat=key;progress=q.progress;echo=l.echo;ringing=key
    }else beat=ringing=-1
    if(reset){
      idle=null;wait=2.4;party=wind=coil=hop=over=0;airborne=false
      for(const k in trick)trick[k].u=1
      line=null
    }
    party=Math.max(0,party-dt);hop=damp(hop,0,5,dt)
    wiggle=party>0?pulse(partyLength-party,Math.min(.95,partyLength*.55),1.05,partyLength-.18,partyLength):0

    if(head){
      head.getWorldPosition(brow)
      // The parting between his ears, and the middle of his skull.
      crown.set(-.02,.66,-.03).applyMatrix4(head.matrixWorld).sub(p.p)
      brow.sub(p.p)
    }else{brow.set(0,1.66,0);crown.set(0,2.32,0)}
    floor=room||riding?0:elevation(position.x,position.z)-p.p.y
    if(!(floor>-9))floor=0
    survey(p.p);gather(p)

    const fresh=amuse(p,dt,goal)
    const next=choose(p,goal)
    if(reset){
      act=out.act=next;since=0
      clock+=dt
      Object.assign(wish,neutral);plan[act](0)
      phi=wish.phi;radius=wish.r;height=wish.y;vphi=vradius=vheight=0
      lift=0;target.set(Math.sin(phi)*radius,height,Math.cos(phi)*radius);lift=clearTail(camera,p.p)
      target.y+=lift+wish.h;target.x+=wish.x;target.z+=wish.z
      squeeze(p.p);veil=0
      off.copy(target);lastTarget.copy(target);vel.set(0,0,0);drift.set(0,0,0);raw.set(0,0,0)
      for(const b of blends)b.clear()
      position.copy(p.p).add(off);lastPoint.copy(position);velocity.set(0,0,0);accel.set(0,0,0)
    }else if(next!==act||fresh){
      begin(next,p)
      // Hand the small motions over too, so the wish has no step in it.
      Object.assign(wish,neutral);plan[act](0)
      blends[0].shift(extra.x-wish.x-blends[0].step(0));blends[1].shift(extra.y-wish.h-blends[1].step(0));blends[2].shift(extra.z-wish.z-blends[2].step(0))
      // Start an idle turn by what is left of the frame, so its timing does
      // not depend on the refresh rate.
      if(fresh){since=Math.min(.09,-wait);wait+=idles[idle]}
    }
    if(!reset&&dt>0){
      if(carried)lastPoint.add(point.copy(p.p).sub(here0))
      lift=clearTail(camera,p.p)
      // Nearly all of a change in his speed is left behind in her body: he
      // springs away, she hangs back a moment and then hurls herself after.
      point.subVectors(raw,drift);drift.copy(raw)
      vel.x-=.86*point.x;vel.y-=.8*point.y;vel.z-=.86*point.z
      const n=Math.max(1,Math.round(dt*240)),h=dt/n
      for(let i=1;i<=n;i++)tick(h,i/n,p)
      const stuck=held();over=damp(over,stuck,stuck>over?14:3.5,dt)
      // What she is about to fly into turns her aside before she is there.
      if(!room){
        const ahead=.08
        swing(tip.copy(vel),lapped).add(drift).multiplyScalar(ahead).add(position).sub(p.p);point.copy(tip)
        clear(p.p,point,.33,0)
        vel.addScaledVector(swing(point.sub(tip),-lapped),(1-Math.exp(-18*dt))/ahead)
      }
      // Whatever the body was doing, it ends the frame on this side of a wall.
      point.subVectors(position,p.p)
      const x=point.x,y=point.y,z=point.z
      clear(p.p,point,room?.24:.33,0)
      point.y=Math.max(point.y,floor+.32)
      // Better a wing in the plaster for a moment than a jump, so she is eased
      // out of it, and no longer flies on into the wall.
      const shift=Math.hypot(point.x-x,point.y-y,point.z-z)
      shove=shift>1e-6?room?Math.min(11,shift/dt):Math.min(11,shift*(1-Math.exp(-20*dt))/dt,shove+130*dt):0
      if(shove){
        const k=shove*dt/shift,nx=(point.x-x)/shift,ny=(point.y-y)/shift,nz=(point.z-z)/shift
        const into=swing(tip.copy(vel),lapped).add(drift).dot(nudge.set(nx,ny,nz))
        if(into<0)vel.addScaledVector(swing(nudge,-lapped),-into*(1-Math.exp(-22*dt)))
        off.add(swing(tip.set(point.x-x,point.y-y,point.z-z).multiplyScalar(k),-lapped))
        position.set(x+(point.x-x)*k,y+(point.y-y)*k,z+(point.z-z)*k).add(p.p);lastPoint.copy(position)
      }
    }
    here0.copy(p.p)
    out.since=since;out.reset=reset;out.carried=carried
    pose(dt,p,camera,goal,panel,actor,riding,hand)
    return out
  }
  const here0=v()

  // A high swish can otherwise cover her face. Compare her with the upper
  // half of the tail at the same depth and let her rise gently over it.
  const tipView=v(),aimView=v(),rootView=v()
  function clearTail(camera,p){
    if(room||!tailTip)return 0
    tipView.copy(tailTip).applyMatrix4(camera.matrixWorldInverse)
    aimView.copy(p).add(target);aimView.y-=lift
    aimView.applyMatrix4(camera.matrixWorldInverse)
    if(tipView.z>=-.25||aimView.z>=tipView.z)return 0
    rootView.copy(p);rootView.y+=.8;rootView.applyMatrix4(camera.matrixWorldInverse)
    let rise=0
    for(let i=0;i<4;i++){
      const k=.17*i,depth=aimView.z/lerp(tipView.z,Math.min(-.25,rootView.z),k)
      const dx=aimView.x-.132-lerp(tipView.x,rootView.x,k)*depth,dy=aimView.y-lerp(tipView.y,rootView.y,k)*depth
      rise=Math.max(rise,(1-smooth(Math.abs(dx),.24,.8))*(1-smooth(Math.abs(dy),.5,1))*clamp(.66-dy,0,.74))
    }
    return rise
  }

  function pose(dt,p,camera,goal,panel,actor,riding,hand){
    const l=p.luna,q=p.quest
    const opening=out.opening=smooth(p.title||0,.01,.98)
    out.talk=damp(out.talk,act==='talk'||act==='cheer'&&close?1:0,6.5,dt)
    out.flight=damp(out.flight,riding?1:0,9,dt)
    out.glide=damp(out.glide,l.gliding?1:0,l.gliding?9:15,dt)
    out.lead=damp(out.lead,goal?1:0,7,dt)
    const speed=velocity.length()
    out.speed=speed
    // Everything her face needs to know, already blended.
    const drowsy=l.nap?0:smooth(l.idle||0,13.5,17.8)
    const feel=(key,value,rate=8)=>mood[key]=out.reset?value:damp(mood[key],value,rate,dt)
    feel('joy',Math.max(party>0?1:0,l.cheer>0?1:0,act==='ride'?.75:0,act==='glide'?.45:0,act==='flip'?.8:0,busy('coin')?.7:0,act==='shoulder'?.55:0,act==='peek'&&since>2.3?.6:0,
      act==='preen'&&since>3.7?.42:0,act==='waltz'?.4:0,
      act==='talk'&&out.talking&&tone==='bright'?.55:0,opening*.5),party>0?13:7)
    feel('sleep',l.nap?1:0,l.nap?1.6:11)
    feel('drowsy',drowsy,3)
    feel('shy',act==='talk'&&(tone==='shy'||tone==='wistful')&&out.talking?1:act==='whiff'&&since>4.5?.5:0,5)
    feel('think',act==='talk'&&(out.talking?tone==='curious':true)?.8:act==='aim'?.5:act==='inspect'&&since<3.2?.7:0,6)
    feel('awe',act==='inspect'&&since>3.2&&since<4?1:act==='jump'?.45:act==='chase'?.35:act==='ears'&&since<2?.4:act==='whiff'&&since>4&&since<4.6?1:0,14)
    feel('effort',act==='train'?1:act==='sprint'?.7:act==='glide'?.4:0,6)
    feel('sing',Math.max(hop,l.echo>=0?.8:0,act==='waltz'&&since>.6&&since<4.8?.35:0,act==='whiff'&&since>4.9&&since<5.7?.5:0),18)
    feel('sly',act==='peek'&&since<2?1:act==='guide'&&since%2.3>1&&since%2.3<2?.6:act==='preen'&&since<4.6?.5:0,9)
    // Eyes shut for sheer pleasure, and a wink.
    out.bliss=out.reset?0:damp(out.bliss,act==='whiff'&&since>1.3&&since<4||act==='waltz'&&since>1.1&&since<3.2?1:0,act==='whiff'&&since>=4?30:9,dt)
    out.wink=act==='preen'&&since>3.7&&since<3.9?1:0
    out.wiggle=wiggle;out.tone=tone;out.party=out.reset?0:damp(out.party,party>0?1:0,10,dt)

    // Face the camera, then turn part of the way to whatever has her
    // attention. The eyes make up the difference. Her face sits near the
    // round edge, so she turns less that way or an eye would go over it.
    at.copy(position)
    if(opening>0&&hand){
      palm.copy(hand).y+=.283+.026*Math.sin(2.31*clock)+.012*wander(.9*clock,22)
      at.lerp(palm,opening)
    }
    matrix.lookAt(camera.position,at,up);part.setFromRotationMatrix(matrix)
    // A lens that brushes past her may turn her round, but never in one frame.
    base.slerp(part,out.reset?1:Math.min(believe(dt,point.subVectors(camera.position,at)),17*dt/Math.max(.001,base.angleTo(part))))
    inverse.copy(base).invert()
    attend(p,camera,goal,panel,actor)
    local.subVectors(lookAt,at)
    const far=local.length()
    local.divideScalar(Math.max(far,.001)).applyQuaternion(inverse)
    const keen=(1-.7*mood.sleep)*wish.turn
    const viewer=wish.look==='viewer'&&!opening
    const wantYaw=viewer?0:clamp(local.x*.86*keen,-.34,.52),wantPitch=viewer?0:clamp(-local.y*.62*keen,-.5,.5)
    look.copy(velocity).applyQuaternion(inverse)
    wish3.copy(accel).applyQuaternion(inverse)
    // Lean into the way she is going, and harder into a change of it.
    const bank=clamp(-.043*look.x-.0052*wish3.x,-.62,.62)*(1-.7*mood.sleep)*(1-opening)
    const lean=clamp(.034*look.z+.0034*wish3.z,-.44,.4)*(1-opening)
    const settle=out.reset
    const sway=opening*(.09*Math.sin(1.7*clock)+.04*wander(.6*clock,21))
    const y=yawTurn(wantYaw+wish.yaw-.1*opening,dt,settle)
    const x=pitchTurn(wantPitch+wish.pitch+lean,dt,settle)
    const z=roll(bank+wish.roll+sway+.07*(p.bank||0),dt,settle)
    quaternion.copy(base)
    if(somersaulted){
      point.set(Math.cos(heading),0,-Math.sin(heading))
      quaternion.premultiply(part.setFromAxisAngle(point,somersaulted))
    }
    quaternion.multiply(part.setFromAxisAngle(up,y+pirouette))
    quaternion.multiply(part.setFromAxisAngle(point.set(1,0,0),x))
    quaternion.multiply(part.setFromAxisAngle(point.set(0,0,1),z+cartwheel))
    const arcing=busy('loop')&&trick.loop.u>0||busy('flip')||busy('lap')
    out.arcing=arcing?1:0;out.spinning=arcing&&!busy('lap')||busy('coin')?1:0

    // Where the eyes point, in her own frame. Looking straight at the
    // viewer they stay locked on while the body rolls underneath.
    inverse.copy(quaternion).invert()
    local.subVectors(viewer?camera.position:lookAt,at).normalize().applyQuaternion(inverse)
    gaze.copy(local)

    // Long in the direction she is going, round and squat when she stops.
    if(speed>.25){
      point.copy(velocity).divideScalar(speed)
      if(point.dot(axis)<0)point.negate()
      axis.lerp(point,1-Math.exp(-15*dt)).normalize()
    }
    if(coil>.05)axis.lerp(point.copy(windward).multiplyScalar(windward.dot(axis)<0?-1:1),1-Math.exp(-20*coil*dt)).normalize()
    if(act==='train')axis.lerp(point.set(Math.sin(heading),0,Math.cos(heading)).multiplyScalar(Math.cos(heading)*axis.z+Math.sin(heading)*axis.x<0?-1:1),1-Math.exp(-9*dt)).normalize()
    const along=accel.dot(axis)*Math.tanh(1.4*velocity.dot(axis))
    const pull=.19*Math.tanh(speed/9)+clamp(.0038*along,-.19,.12)-.27*coil+(act==='train'?.14+.05*wander(6*clock,17):0)
    const breath=Math.sin(clock*(1.32+1.1*(1-mood.sleep)))
    // An exponent cannot reach zero, and its partner keeps the volume.
    out.stretch=Math.exp(clamp(jelly(pull*(1-opening),dt,settle)+.05*wiggle*Math.sin(23*clock),-.36,.34))
    const size=(1-.115*opening)*lerp(1,wish.scale,1-opening)
    out.scale=settle?size:damp(out.scale,size,7,dt)
    out.breath=1+(.012+.02*mood.sleep)*breath

    // The horns lag behind the belly and ring when it stops.
    inverse.copy(quaternion).invert()
    wish3.copy(accel).applyQuaternion(inverse);look.copy(velocity).applyQuaternion(inverse)
    const pushX=.95*wish3.x+.313*wish3.y,pushY=-.313*wish3.x+.95*wish3.y
    const windX=.95*look.x+.313*look.y,windY=-.313*look.x+.95*look.y
    const loose=1-.75*opening
    out.curl=curl(clamp((-.021*pushX-.055*windX)*loose+wish.curl+.95*coil+.16*breath+.5*mood.joy*Math.sin(8*clock)*wiggle,-1.9,1.9),dt,settle)
    out.lag=lag(clamp((.05*pushY+.1*windY)*loose,-3,3),dt,settle)
    out.sweep=sweep(clamp((-.024*wish3.z-.075*look.z)*loose,-1.8,1.8),dt,settle)
    out.twist=twist(clamp((.014*pushX+.3*z+.16*wander(.5*clock,18))*loose,-1.1,1.1),dt,settle)

    // Too tight a curl would fold the inside of the crescent through itself.
    // Ease both bends towards a limit together, so they never hit a stop.
    const load=Math.max(0,out.curl)+1.6*Math.abs(out.lag),give=1/Math.sqrt(1+(load/2.4)**2)
    out.curl*=give;out.lag*=give

    // What to leave in the air.
    const braking=Math.max(0,-accel.dot(velocity)/Math.max(speed,.6)-16)
    out.dust=Math.min(70,braking*.9+(busy('lap')?42:0)+(busy('loop')&&trick.loop.u>0?30:0)+(busy('flip')?46:0)+(act==='sprint'?16:0)+(act==='ride'?26:0)+
      (busy('coin')?20:0)+(p.aim?6:0))*(1-mood.sleep)*(gentle()?.3:1)
    out.sparkle=damp(out.sparkle,act==='chase'?1:act==='inspect'&&since<3.9?.8:0,9,dt)
    if(act==='chase'){
      runaway(since,wish3)
      spark.set(Math.sin(wish3.x)*wish3.y,wish3.z+.1*Math.sin(9*since),Math.cos(wish3.x)*wish3.y).add(p.p)
      if(since>2.85&&sparked!==1){sparked=1;pop(spark,16);start('coin',.85,{turns:1})}
    }else if(act==='inspect'){
      const spring=pulse(since,3.12,3.3,3.6,4.3)
      spark.set(Math.sin(azimuth+side*1.42)*1.55,floor+.2+.75*spring,Math.cos(azimuth+side*1.42)*1.55).add(p.p)
      if(since>3.2&&sparked!==1){sparked=1;pop(spark,9)}
    }else if(act==='preen'){
      if(since>3.82&&sparked!==1){sparked=1;pop(at,gentle()?3:7)}
    }else if(act==='waltz'){
      if(since>3.3&&sparked!==1){sparked=1;start('coin',1.45,{turns:1})}
    }else sparked=0
    // Stars at the very top of the cartwheel.
    const crest=busy('loop')&&trick.loop.u>.5/trick.loop.turns
    if(crest&&!crested)pop(at,partyLength>=2?34:24)
    crested=crest
    if(hop>.97)pop(at,5)
  }
  let sparked=0,crested=false
  function pop(at,size){burst.copy(at);out.burstSize=size;out.bursts++}

  // Pick the thing she is looking at. Glances at rest are short and varied.
  function attend(p,camera,goal,panel,actor){
    if(clock>glanceAt){
      const r=dice()
      glance=r<.46?'viewer':r<.76?'nyx':r<.9?'far':'away'
      glanceAt+=glance==='viewer'?1.5+2.2*dice():.7+1.3*dice()
    }
    const speaker=partner||p.visits?.speaking?.p||panel?.creature?.p
    let kind=wish.look
    if(out.opening>.2)kind=clock%5.4<2.2?'nyx':'viewer'
    if(act==='home'&&(p.visits?.dialog))kind='nyx'
    if(act==='home'&&speaker&&!actor?.startsWith('Luna'))kind='speaker'
    switch(kind){
      case 'nyx':lookAt.copy(p.p).add(brow);break
      case 'goal':goal?lookAt.copy(goal).setY(goal.y+1):lookAt.copy(camera.position);break
      case 'ahead':lookAt.set(Math.sin(heading)*14,1.4+.4*clamp(p.vel.y,-9,9),Math.cos(heading)*14).add(p.p);break
      case 'spark':lookAt.copy(spark);break
      case 'speaker':lookAt.copy(speaker).setY(speaker.y+1.2);break
      case 'far':lookAt.set(9*Math.sin(azimuth+2.4+wander(.3*clock,31)),3.4+1.6*wander(.4*clock,32),9*Math.cos(azimuth+2.4)).add(p.p);break
      case 'away':lookAt.copy(at).addScaledVector(point.set(Math.cos(azimuth),-.35,-Math.sin(azimuth)),2.4*side).addScaledVector(point.set(Math.sin(azimuth),0,Math.cos(azimuth)),1.7);break
      default:lookAt.copy(camera.position)
    }
  }
  return Object.assign(out,{step})
}
