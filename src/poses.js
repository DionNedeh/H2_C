import {MathUtils} from 'three'
import {wander} from './springs.js'

const {lerp,smoothstep,clamp}=MathUtils

// Nyx's whole primary pose as plain numbers. Angles are in radians and read
// the way an animator would say them, the same for both sides:
//   hips   x left, y up, z ahead, pitch leaning forward, stretch taller
//   ribs   on top of the hips
//   look   where the face points, measured from the body's own frame and
//          not from the ribs, so a twisting chest never drags the gaze along
//   arms   swing forward, out from the body, flex the elbow, cross the
//          forearm over the belly, palm 1 turned inward. `hold` hands the
//          arm to a point in front of the ribs, measured from the middle
//   legs   on the ground an offset from the gait and a knee turned out, in
//          the air thigh forward, knee bent, toes pointed
//   cue    what the face, ears and tail are told
// Index 0 is his right side and 1 his left.
const arm=()=>({swing:0,out:0,twist:0,flex:0,cross:0,palm:0,bend:0,tilt:0,curl:0,splay:0,
  lift:0,hold:0,hx:0,hy:0,hz:0})
const leg=()=>({up:0,heel:0,toe:0,fore:0,wide:0,turn:0,thigh:0,spread:0,knee:0,point:0})
export const blankPose=()=>({
  hips:{x:0,y:0,z:0,pitch:0,yaw:0,roll:0,stretch:0},
  ribs:{pitch:0,yaw:0,roll:0},
  look:{pitch:0,yaw:0,roll:0},
  neck:{y:0,z:0},
  arms:[arm(),arm()],legs:[leg(),leg()],
  cue:{smile:0,wonder:0,effort:0,sleepy:0,wince:0,gazeX:0,gazeY:0,
    perk:0,droop:0,wag:0,hush:0,listen:0,up:0,luna:0,mouth:0}
})

// How quickly each part answers and how soon it settles. The hips lead. The
// ribs, head, shoulders, elbows and wrists each answer a little later and
// overshoot a little more, which is what makes one motion flow into the next.
const answers={
  hips:[27,.8],ribs:[21,.66],look:[17,.72],neck:[17,.66],legs:[27,.8],cue:[13,1],
  swing:[18,.6],out:[17,.58],twist:[17,.7],lift:[19,.62],flex:[15.5,.56],cross:[15.5,.6],
  palm:[14,.66],bend:[14,.5],tilt:[14,.5],curl:[13,.7],splay:[13,.7],
  hold:[15,1],hx:[17,1],hy:[17,1],hz:[17,1]
}
const each=(pose,visit)=>{
  for(const part of ['hips','ribs','look','neck','cue'])for(const key in pose[part])visit(pose[part],key,part)
  for(const part of ['arms','legs'])for(const side of [0,1])
    for(const key in pose[part][side])visit(pose[part][side],key,part==='legs'?'legs':key)
}
// Carry a second pose after the first through one spring for every number.
// The goal moves in a straight line across a frame and the spring is solved
// exactly for it, so the path is the same at 30 frames a second or 144.
export function follower(goal){
  const pose=blankPose(),slots=[],groups=new Map()
  each(goal,(from,key,name)=>slots.push({from,key,name}))
  let n=0
  each(pose,(to,key)=>{
    const slot=slots[n++],[rate,drag]=answers[slot.name]
    const id=rate+'/'+drag
    if(!groups.has(id))groups.set(id,{rate,drag,list:[]})
    groups.get(id).list.push({from:slot.from,to,key,x:0,speed:0,goal:0})
  })
  const banks=[...groups.values()]
  function step(dt,reset){
    for(const {rate,drag,list} of banks){
      if(reset){
        for(const s of list){s.to[s.key]=s.x=s.goal=s.from[s.key];s.speed=0}
        continue
      }
      const decay=rate*drag,swing=rate*rate-decay*decay,loss=Math.exp(-decay*dt)
      const omega=Math.sqrt(Math.max(0,swing))
      const c=omega?Math.cos(omega*dt):1,sn=omega?Math.sin(omega*dt)/omega:dt
      for(const s of list){
        const next=s.from[s.key],ramp=(next-s.goal)/dt,late=2*drag/rate*ramp
        const offset=s.x-s.goal+late,speed=s.speed-ramp
        s.x=loss*(offset*c+(speed+decay*offset)*sn)+next-late
        s.speed=loss*(speed*c-(decay*speed+rate*rate*offset)*sn)+ramp
        s.goal=next;s.to[s.key]=s.x
      }
    }
    return pose
  }
  return Object.assign(step,{pose})
}
export function copier(from,to){
  const list=[],out=[]
  each(from,(part,key)=>list.push([part,key]))
  each(to,(part,key)=>out.push([part,key]))
  return ()=>{
    for(let i=0;i<list.length;i++)out[i][0][out[i][1]]=list[i][0][list[i][1]]
  }
}

// Ease a part toward the pose of a state by that state's weight.
function hips(o,w,x,y,z,pitch,yaw,roll,stretch=0){
  o.x+=(x-o.x)*w;o.y+=(y-o.y)*w;o.z+=(z-o.z)*w
  o.pitch+=(pitch-o.pitch)*w;o.yaw+=(yaw-o.yaw)*w;o.roll+=(roll-o.roll)*w
  o.stretch+=(stretch-o.stretch)*w
}
function turnTo(o,w,pitch,yaw,roll){
  o.pitch+=(pitch-o.pitch)*w;o.yaw+=(yaw-o.yaw)*w;o.roll+=(roll-o.roll)*w
}
function hang(a,w,swing,out,flex,cross=0,palm=1,bend=0,tilt=0,curl=.45,splay=0,twist=0,lift=0){
  a.swing+=(swing-a.swing)*w;a.out+=(out-a.out)*w;a.flex+=(flex-a.flex)*w
  a.cross+=(cross-a.cross)*w;a.palm+=(palm-a.palm)*w;a.bend+=(bend-a.bend)*w
  a.tilt+=(tilt-a.tilt)*w;a.curl+=(curl-a.curl)*w;a.splay+=(splay-a.splay)*w
  a.twist+=(twist-a.twist)*w;a.lift+=(lift-a.lift)*w
}
function dangle(l,w,thigh,spread,knee,point){
  l.thigh+=(thigh-l.thigh)*w;l.spread+=(spread-l.spread)*w
  l.knee+=(knee-l.knee)*w;l.point+=(point-l.point)*w
}

// The held part of every state: what he would settle into if the moment
// lasted. The follower above turns these into motion. `c` carries what the
// stride controller does not know: who is talking, the opening shot, work.
export function posture(o,m,t,c){
  const {run,turn,lean,fly,skate,focus,glide,lift,aboard,push,brake,reach,lead,extend,
    apex,pullX,pullZ,skid,crouch,grade,climb,heave,settle}=m
  const walk=run*m.walk,jog=run*m.jog,dash=run*m.dash
  const {pose,working,attend,reply,syllable,stance,calm}=c
  const breath=Math.sin(t*1.9),slowBreath=Math.sin(t*1.9-.7),cue=o.cue
  const [rightLeg,leftLeg]=o.legs
  for(const l of o.legs)l.up=l.heel=l.toe=l.fore=l.wide=l.turn=0
  for(let i=0;i<2;i++){
    const a=o.arms[i]
    a.hold=a.lift=0;a.hx=i?.4:-.4;a.hy=-.15;a.hz=.06
  }
  for(const key in cue)cue[key]=0

  // Standing. The weight rests over one leg, the shoulders lean back the
  // other way and the head finds the level again. The breath starts low and
  // arrives at the head last.
  hips(o.hips,1,.066*stance,.006*breath-.014*Math.abs(stance)-.03*c.shift,0,-.012-.006*breath,
    -.13*stance+.05*wander(t*.31,3)*calm,.092*stance,.007*breath-.01*c.shift)
  turnTo(o.ribs,1,.012-.028*slowBreath+.03*c.shift,.11*stance+.035*wander(t*.37,4)*calm,-.145*stance)
  turnTo(o.look,1,.012*Math.sin(t*1.9-1.5)+.03*wander(t*.43,5)*calm,
    .085*wander(t*.27,6)*calm-.05*stance,.045*stance+.035*wander(t*.23,7)*calm)
  o.neck.y=.004*slowBreath;o.neck.z=0
  for(let i=0;i<2;i++){
    const s=i*2-1,a=o.arms[i]
    hang(a,1,-.044+.03*wander(t*.4,11+i)*calm,.297+.012*slowBreath,.33+.03*wander(t*.33,13+i)*calm,
      0,1,0,0,.4+.06*wander(t*.5,15+i),0,0,.006*slowBreath)
  }

  // The leg with nothing to carry rests on its toes, knee turned out. The
  // toes stay where they are, so nothing slides.
  for(let i=0;i<2;i++){
    const free=smoothstep((i?-1:1)*stance,.15,1)*calm*(1-run),l=o.legs[i]
    l.heel=.36*free;l.turn=.34*free
  }

  // Three gaits. The lean grows from the ankles up: hips, then ribs, with
  // the face still level and hunting for the far end of the road.
  hips(o.hips,run,0,-.022*walk-.03*jog-.072*dash,.012*jog+.055*dash,
    -.03*walk+.23*jog+.37*dash,0,0)
  turnTo(o.ribs,run,-.045*walk+.15*jog+.25*dash,0,0)
  turnTo(o.look,run,-.045*walk-.02*jog-.01*dash,0,0)
  o.neck.z+=.012*jog+.045*dash;o.neck.y-=.012*dash
  for(let i=0;i<2;i++){
    hang(o.arms[i],run,.02*walk+.1*jog+.12*dash,.33*walk+.3*jog+.24*dash,.46*walk+1.3*jog+1.42*dash,
      .02*walk+.1*jog+.06*dash,1-.12*walk,-.08*walk,0,.5*walk+.85*jog+.42*dash,.05*dash)
  }
  // Uphill he pulls himself forward. Downhill he sits back and lets the
  // knees take the steps.
  const steep=grade*(.35+.65*run)
  o.hips.pitch+=.42*steep;o.ribs.pitch+=(steep>0?.24:.12)*steep;o.hips.z+=.09*steep
  o.hips.y-=.1*Math.abs(steep);o.look.pitch-=.34*steep
  for(const a of o.arms)a.out+=.4*Math.max(0,-steep)

  // Lean into the push, whichever way it points. This one rule carries the
  // wind-up of a start, the weight thrown back in a stop, the bank of a bend
  // and the drive out of a pivot.
  const ahead=pullZ,inside=pullX
  const throwBack=Math.max(0,-ahead),drive=Math.max(0,ahead)
  // A dash is already most of the way down there.
  const room=1-.6*dash-.25*jog
  o.hips.pitch+=.26*drive*room-.24*throwBack;o.hips.z+=.075*drive-.13*throwBack
  o.hips.y-=.055*drive*room+.075*throwBack+.05*Math.abs(turn)*run
  o.ribs.pitch+=.24*drive*room-.2*throwBack;o.look.pitch+=.06*drive+.14*throwBack
  o.neck.z+=.035*drive
  o.hips.x+=.075*inside*run
  o.hips.roll-=.15*inside*run+(.07+.17*jog+.23*dash)*turn*run+.05*turn
  o.hips.yaw+=.1*turn*run
  o.ribs.roll-=(.1+.12*run)*turn+.09*inside*run
  o.ribs.yaw+=.24*turn*(.4+.6*run)
  // The head has already gone round the corner.
  o.look.yaw+=.62*turn;o.look.roll-=.12*turn*run;cue.gazeX+=.75*turn
  for(let i=0;i<2;i++){
    const s=i*2-1,a=o.arms[i],outside=Math.max(0,-turn*s),inner=Math.max(0,turn*s)
    a.out+=run*(.62*outside-.06*inner)+.3*drive*(1-run)
    a.swing+=run*(-.12*outside+.16*inner)-.45*drive*(1-m.step)
    a.flex-=.35*outside*run
  }
  // A skid. The braced leg is out in front, both arms fly up for balance and
  // the fingers spread.
  if(skid>.001){
    const back=Math.cos(m.slip)
    hips(o.hips,skid*.85,-.09*Math.sin(m.slip),-.15,-.16*back,-.46*back,-.2*m.brace*back,.1*Math.sin(m.slip))
    turnTo(o.ribs,skid*.8,.1*back,.26*m.brace*back,-.16*Math.sin(m.slip))
    turnTo(o.look,skid*.7,.12,0,0)
    for(let i=0;i<2;i++){
      const front=.5+.5*(i*2-1)*m.brace
      hang(o.arms[i],skid,lerp(.95,-.75,front),lerp(.95,1.12,front),lerp(.75,.55,front),0,.2,-.5,.2,.12,.16)
    }
    cue.wince+=.45*skid;cue.effort+=.35*skid
  }

  // The feet have stopped and the rest of him has not. He tips over them,
  // catches it and rocks back.
  const tip=Math.max(0,-m.recoil)*(1-run)*(1-crouch)
  if(tip>.001){
    o.hips.pitch+=.5*tip;o.hips.z+=.12*tip;o.hips.y-=.05*tip;o.ribs.pitch+=.62*tip;o.look.pitch+=.12*tip
    for(const a of o.arms){a.swing-=1.1*tip;a.out+=.5*tip}
  }

  // The opening shot. One palm up for Luna, the other hand turned out.
  if(pose>0){
    const offer=.92+.08*Math.cos(1.17*c.wait)
    hips(o.hips,pose,.012,.004*breath,0,-.02,-.03,-.022,.006*breath)
    turnTo(o.ribs,pose,.018-.02*slowBreath,.01,.012)
    turnTo(o.look,pose,-.05+.024*breath,.05+.045*Math.sin(t*.89),.124+.03*Math.sin(t*1.27))
    hang(o.arms[0],pose,.475,.879,.22,1.666,.885,0,-.31,1.08)
    hang(o.arms[1],pose,.219,.263+.884*offer,.22,-.695*offer,-.815*offer,0,.032,.31-.14*Math.cos(3*t),.133*offer)
  }
  // Bent over a counter, both hands on the work.
  if(working>0){
    hips(o.hips,working,.018*Math.sin(t*1.3),-.02,.02,.07,.03*Math.sin(t*1.3),0,.004*breath)
    turnTo(o.ribs,working,.15+.02*slowBreath,.04*Math.sin(2.1*t),.02*Math.sin(t*1.3))
    turnTo(o.look,working,.2+.03*Math.sin(t*.9),.05*Math.sin(2.1*t-.6),.05*Math.sin(t*.7))
    for(let i=0;i<2;i++){
      const s=i*2-1,share=i?1:.71
      hang(o.arms[i],working,-.044+share*(.79+.12*Math.cos(4.2*t+s)),.27+.01*breath,.22+share*.723,
        0,-s*share*c.tool/(Math.PI/2),.23*share+share*.09*Math.sin(4.2*t+s),0,.59+.08*Math.sin(4.2*t+s))
    }
    cue.effort+=.18*working;cue.gazeY-=.5*working
  }

  // Someone is speaking. Turn from the feet up, so each part only has to go
  // a little of the way.
  o.hips.yaw+=.14*attend;o.ribs.yaw+=.24*attend;o.look.yaw+=.92*attend;cue.gazeX+=.5*attend
  o.hips.pitch+=.03*c.hearing;o.ribs.pitch+=.05*c.hearing;o.look.roll+=.07*c.hearing*Math.sin(t*.6)
  o.look.pitch-=reply*(.05+.09*syllable)-.025*c.hearing*Math.sin(t*1.1)
  o.ribs.pitch-=.05*syllable*reply;o.hips.y+=.008*syllable*reply
  // Hands come off his sides to talk and beat along with the words. He
  // listens on one hip, with his weight a little toward whoever it is.
  o.ribs.yaw+=.07*reply*wander(t*.9,51);o.ribs.roll+=.05*reply*wander(t*.7,52)-.035*c.hearing
  o.look.roll+=.08*reply*wander(t*.8,53);o.hips.x+=.03*c.hearing;o.hips.roll+=.04*c.hearing
  for(let i=0;i<2;i++){
    const a=o.arms[i],beat=syllable*(i?1:.6)
    a.flex+=reply*(.42+.2*beat+.12*wander(t*.8,54+i));a.swing+=reply*(.08+.14*beat);a.out+=.05*reply
    a.palm-=.3*reply;a.lift+=.01*beat*reply;a.flex+=.14*c.hearing
  }
  cue.smile+=.34*reply+.12*c.hearing;cue.perk+=.45*c.hearing

  // On the carriage roof. Side on to the wind with a wide base. He shelters
  // behind a forearm when it gusts and looks about when it drops.
  if(aboard>.001){
    const w=aboard,gust=smoothstep(wander(t*.42,21),-.35,.5),sway=wander(t*1.15,22),jolt=wander(t*3.1,23)
    hips(o.hips,w,.03*sway,-.105-.012*jolt-.02*gust,.055+.02*gust,.2+.1*gust,-.42,-.035*sway,0)
    turnTo(o.ribs,w,.14+.12*gust+.03*jolt,.2,.05*sway)
    turnTo(o.look,w,.06+.1*gust,.05+(1-gust)*.55*wander(t*.35,24),-.05*sway)
    // His left arm is the one ahead.
    hang(o.arms[1],w,lerp(.75,1.62,gust),lerp(.95,.42,gust),lerp(.7,1.5,gust),lerp(.1,.62,gust),lerp(.3,1.5,gust),-.2,0,.35,.08)
    hang(o.arms[0],w,-.5+.12*sway,.85+.16*sway,.75+.1*jolt,0,.4,-.35,.2,.3,.12)
    cue.effort+=.4*gust*w;cue.droop+=.55*w;cue.wonder+=.3*(1-gust)*w
  }

  // Holding a cast. The right arm points the way and follows the bend, the
  // left is cocked behind him like the back hand of a fencer.
  if(focus>.001){
    const w=focus,b=c.bend,hum=.012*Math.sin(t*7.3)
    hips(o.hips,w,-.02+.03*b,-.092+.006*breath,.035,.09,.55+.1*b,-.05*b,0)
    turnTo(o.ribs,w,.02+.02*slowBreath,.12+.16*b,-.1*b)
    turnTo(o.look,w,-.04,.05+.34*b,-.09*b);cue.gazeX+=.7*b*w
    hang(o.arms[0],w,1.62+hum+.06*Math.abs(b),.16-.42*b,.24-.1*Math.abs(b),.05,1.75,-.3,-.25*b,.1,.12)
    hang(o.arms[1],w,-.72-.1*b,1.02+hum,1.72,-.2,.2,-.45,0,.72,.1)
    cue.effort+=.3*w;cue.perk+=.8*w;cue.hush+=.75*w
  }

  // In the air. Three drawings, blended by how fast he is rising: driving
  // off one leg, hanging at the top, and dropping with everything trailing.
  const air=Math.max(fly,m.legFlight)*(1-skate)
  if(air>.001){
    const up=smoothstep(lift,.12,.86),down=smoothstep(-lift,.02,.72),top=1-up-down
    const go=.32+.68*m.pace
    // The spine bows from the driving paw to the crown on the way up, opens
    // at the top and curls over the legs on the way down.
    hips(o.hips,air*(1-glide),0,.02*up,.03*go*up,(.36*up+.27*top-.02*down)*go+.06*down,
      -.3*lead*go*(up+.7*top)-.1*lead*down,.08*lead*go*(top+up),.055*up+.02*top)
    turnTo(o.ribs,air*(1-glide),(-.3*up-.22*top)*go-.1*up+.2*down,.5*lead*go*(up+.8*top)+.14*lead*down,-.12*lead*(top+.5*down))
    turnTo(o.look,air*(1-glide),-.24*up-.04*top+.36*down,.06*lead*top,.07*lead*top)
    o.neck.y+=.018*up*air;cue.gazeY+=air*(.55*up-.7*down);cue.wonder+=.35*top*air
    for(let i=0;i<2;i++){
      const s=i*2-1,front=.5+.5*s*lead,rear=1-front,a=o.arms[i],l=o.legs[i],w=air*(1-glide)
      // The opposite arm goes up with the leading knee. At the top both
      // float out, and on the way down they are left above him.
      const float=.05*Math.sin(t*5.1+2*i)
      hang(a,w,
        up*lerp(2.5,-1.05,front)+top*lerp(1.35,-.75,front)+down*lerp(.75,.1,front),
        up*lerp(.35,.6,front)+top*(.95+.15*front+float)+down*(1.78+.2*front+2*float),
        up*lerp(.55,.8,front)+top*lerp(.45,.6,front)+down*(.6+float),
        0,lerp(.3,.8,down),-.3*up-.45*top-.7*down,-.1*down,.24,.13)
      dangle(l,1,
        go*(up*lerp(-.95,2.05,front)+top*lerp(-.95,1.8,front)+down*lerp(-.5,1.12,front))+(1-go)*(up*lerp(-.12,.5,front)+top*lerp(.35,1.25,front)+down*lerp(.05,.62,front)),
        .09+.05*top,
        go*(up*lerp(.12,2.05,front)+top*lerp(1.05,1,front)+down*lerp(1.3,.8,front))+(1-go)*(up*lerp(.2,.9,front)+top*lerp(1.35,1.75,front)+down*lerp(.7,.9,front)),
        up*lerp(1.1,.5,front)+top*lerp(1,.4,front)+down*lerp(.75,.1,front))
    }
    // Reach for the floor. The arms stay up and the chest comes forward.
    const r=reach*air*(1-glide)
    o.hips.pitch-=.06*r;o.ribs.pitch+=.1*r;o.look.pitch+=.12*r;cue.effort+=.4*r
    // A little salute as he opens out of the somersault.
    const flourish=smoothstep(m.since,.33,.46)*(1-smoothstep(m.since,.62,.95))*air*(1-glide)
    if(flourish>0){
      turnTo(o.ribs,flourish*.8,-.3,.16*lead,.12*lead)
      turnTo(o.look,flourish*.6,-.12,.1*lead,-.1*lead)
      const high=lead>0?1:0
      hang(o.arms[high],flourish,2.5,.5,.3,-.1,-.4,-.7,.2,.02,.2)
      hang(o.arms[1-high],flourish,-.2,1.62,.25,0,-.3,-.4,0,.05,.18)
      cue.smile+=.8*flourish
    }
    if(m.transfer){
      // The hop between the platform and the roof is always the same arc.
      const w=Math.abs(m.transfer)
      o.ribs.roll+=.1*m.transfer;o.look.pitch+=.14*w
    }
  }
  // Under the moonlight wings. They carry him by the shoulder blades, so the
  // chest leads, the hips swing below and behind, and the legs trail.
  if(glide>.001){
    const w=glide,flare=reach,puff=wander(t*1.7,31),flutter=wander(t*4.6,32)
    const pace=.55+.45*m.pace,beat=Math.sin(t*2.3)
    hips(o.hips,w,.05*turn+.012*puff,-.01+.02*puff,-.05*(1-flare)-.08*flare,
      lerp(.5*pace+.04*puff,-.3,flare),.07*turn-.05*beat,-.34*turn-.03*puff,.03)
    turnTo(o.ribs,w,lerp(-.16-.03*puff,-.08,flare),.2*turn+.04*beat,-.2*turn+.035*flutter)
    turnTo(o.look,w,lerp(.05-.05*puff,.32,flare),.55*turn+.09*wander(t*.6,33),.1*turn+.03*puff)
    for(let i=0;i<2;i++){
      const s=i*2-1,inner=turn*s
      hang(o.arms[i],w,lerp(-.24+.1*puff,.35,flare)-.12*inner,
        lerp(1.42-.42*inner+.07*flutter*s+.05*puff,2.05,flare),lerp(.2+.09*wander(t*3.7,34+i),.35,flare),
        0,.15,lerp(-.12+.16*wander(t*5.2,36+i),-.85,flare),.1*inner,.1,.2,0,.02)
      // A lazy scissor from the hips, with the knees a beat behind.
      const kick=Math.sin(t*2.3+Math.PI*i),knee=Math.sin(t*2.3+Math.PI*i-1.1)
      dangle(o.legs[i],w,-.3+.2*kick+.05*puff-.12*inner,.07+.04*Math.abs(turn),.5-.3*knee,1.02-.14*knee)
    }
    cue.smile+=.25*w;cue.wonder+=.35*w*(1-flare);cue.gazeY-=.3*w+.4*flare*w
  }

  // Riding the koi's wake, side on like a surfer, left paw leading. Knees
  // sink through the dips and let go over the crests. One hand trails to
  // steer and the other balances.
  if(skate>.001){
    const w=skate,edge=clamp(turn,-1,1),chop=wander(t*2.6,41),deep=clamp(.55+.9*heave+.25*Math.abs(edge),0,1.35)
    const nose=-climb*.55
    hips(o.hips,w,.1*edge,-.1-.125*deep+.01*chop,-.02-.05*nose,.1+.06*deep+.2*edge,-1.12+.12*edge,.55*nose-.03*chop,-.03*heave)
    turnTo(o.ribs,w,.16+.16*deep+.13*edge,.3+.2*edge,-.1*edge+.25*nose+.03*chop)
    turnTo(o.look,w,-.04-.45*climb-.05*heave,.02+.45*edge,-.2*edge)
    // Left arm ahead and low on the way up, high as he drops.
    hang(o.arms[1],w,.3+.25*edge+.1*chop,1.32-.35*edge-.3*climb+.3*heave,.38+.12*chop,.1,.4,-.2,0,.12,.16)
    hang(o.arms[0],w,-.35+.3*edge,1.28+.62*edge+.42*climb-.28*heave-.05*chop,.62-.35*edge,-.1,.3,-.5+.2*chop,.15,.14,.18)
    cue.smile+=.45*w;cue.effort+=.3*Math.abs(edge)*w;cue.wonder+=.25*w*clamp(-heave,0,1);cue.gazeX+=.6*edge*w
    cue.wag+=.2*w
  }

  // Down hard, one hand on the ground and the other flung back.
  if(crouch>.001){
    const w=clamp(crouch,0,1),high=lead>0?1:0
    hips(o.hips,w,-.03*lead,-.3,-.05,.42,-.22*lead,.06*lead,-.03)
    turnTo(o.ribs,w,.62,.12*lead,-.1*lead)
    turnTo(o.look,w,.22,-.05*lead,.04*lead)
    o.neck.z+=.03*w
    hang(o.arms[high],w,1.1,.28,.1,0,.9,-.75,0,.05,.2)
    hang(o.arms[1-high],w,-1.05,.95,.35,0,.4,-.3,0,.35,.1)
    cue.wince+=.5*w;cue.effort+=.6*w;cue.droop+=.6*w;cue.hush+=.7*w
  }
  // Every other landing bends what the legs could not absorb.
  o.ribs.pitch+=.42*settle*(1-crouch);o.look.pitch+=.14*settle
  for(let i=0;i<2;i++){
    const a=o.arms[i]
    a.out+=.55*settle*(1-crouch)*(1-.5*run);a.flex+=.35*settle
  }
  cue.wince+=.75*settle*smoothstep(m.hit,.55,1)
  cue.effort+=.72*dash+.18*jog+.4*push*run
  cue.gazeY-=.12*dash;cue.droop+=.25*dash
}

// A lopsided wave that hangs at the top and snaps through the bottom.
const spring=x=>Math.cos(x)+.2*Math.cos(2*x)
// The part of the stride that keeps time with the paws. It is added after the
// springs, so that it never smears, and each joint reads the same beat a
// little later than the one before it.
export function gait(o,m){
  const {phase,run}=m,walk=run*m.walk,jog=run*m.jog,dash=run*m.dash
  if(run<1e-4)return
  const on=Math.cos(phase),hip=Math.sin(phase-.1)
  // The walk rides up over a straight leg. Both runs sink onto a bent one and
  // are thrown clear.
  const bob=spring(2*phase-.3)
  o.hips.y+=.021*walk*Math.cos(2*phase-.25)-(.06*jog+.066*dash)*bob
  o.hips.stretch+=.006*walk*Math.cos(2*phase-.5)-(.02*jog+.026*dash)*bob
  o.hips.x-=(.05*walk+.024*jog+.012*dash)*Math.cos(phase-.12)
  o.hips.roll-=(.14*walk+.08*jog+.06*dash)*Math.cos(phase-.1)
  o.hips.yaw-=(.19*walk+.26*jog+.36*dash)*hip
  o.hips.pitch+=(.012*walk+.035*jog+.055*dash)*Math.sin(2*phase-.35)
  o.hips.z+=(.01*walk+.012*jog+.018*dash)*Math.sin(2*phase-.6)
  const chest=Math.sin(phase-.27)
  o.ribs.yaw+=(.36*walk+.5*jog+.68*dash)*chest
  o.ribs.roll+=(.21*walk+.09*jog+.05*dash)*Math.cos(phase-.34)
  o.ribs.pitch-=(.02*walk+.045*jog+.07*dash)*Math.sin(2*phase-.95)
  o.look.pitch+=(.02*walk+.03*jog+.035*dash)*Math.sin(2*phase-1.35)
  o.look.roll+=(.05*walk+.03*jog+.02*dash)*Math.cos(phase-.62)
  o.look.yaw+=.03*walk*Math.sin(phase-.6)
  o.neck.y-=(.004*walk+.014*jog+.016*dash)*Math.cos(2*phase-1.05)
  for(let i=0;i<2;i++){
    const s=i*2-1,a=o.arms[i]
    // +1 with the arm at the front of its swing. The shoulder pulls it
    // through, the elbow folds late and the wrist flicks last.
    const at=-s*Math.sin(phase-.2),elbow=-s*Math.sin(phase-.78),wrist=-s*Math.sin(phase-1.3)
    const fore=Math.max(0,at),aft=Math.max(0,-at)
    a.swing+=(.5*walk+.82*jog+1.16*dash)*at-.1*walk
    a.flex+=walk*(.05+.3*elbow)+jog*.34*elbow+dash*.55*elbow
    a.cross+=(.1*walk+.3*jog+.34*dash)*fore*fore
    a.out+=(.1*walk+.17*jog+.27*dash)*aft-(.03*walk)*fore
    a.bend+=(.26*walk+.24*jog+.36*dash)*wrist
    a.tilt+=.08*walk*wrist
    a.lift+=(.012*walk+.018*jog+.03*dash)*aft-.01*dash*fore
    a.curl-=.16*walk*wrist
  }
}

// The somersault. One tight ball, opened with a snap. It follows the turn
// itself, so it is laid over the springs and not through them.
export function tuckIn(o,m){
  const w=m.fold,open=m.sweep
  if(w>.001){
    hips(o.hips,w,0,.05,0,.4,0,0,-.045)
    turnTo(o.ribs,w,.92,0,0)
    turnTo(o.look,w,1.72,0,0)
    for(let i=0;i<2;i++){
      const front=.5+.5*(i*2-1)*m.lead
      hang(o.arms[i],w,1.02-.12*front,.4,1.5,.5,.6,.3,0,1,0)
      dangle(o.legs[i],w,2.2+.12*front,.14,2.42,.7)
    }
  }
  if(open>.001){
    o.hips.stretch+=.035*open;o.hips.pitch-=.1*open;o.ribs.pitch-=.22*open
    for(let i=0;i<2;i++){
      const front=.5+.5*(i*2-1)*m.lead
      o.arms[i].out+=.35*open
      o.legs[i].knee+=(lerp(.5,.35,front)-o.legs[i].knee)*.6*open
      o.legs[i].thigh+=(lerp(-.55,1.1,front)-o.legs[i].thigh)*.5*open
    }
  }
}
