import {MathUtils} from 'three'
import {springPoint,wander} from './springs.js'

// How everyone who lives here moves. Pure maths on numbers: a performance
// comes out as a handful of channels, and citizens.js hangs them on the joints.
// Nothing in this file allocates once a resident is standing.
const {clamp,smoothstep:smooth,damp}=MathUtils
const between=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a))
// The same number for the same resident every time, and no shared stream.
export const chance=(seed,n)=>{const x=Math.sin(seed*91.7+n*47.313+1.37)*24634.6345;return x-Math.floor(x)}

// Paw A is free. Paw B may hold a lantern or a cup. Angles are in radians and
// offsets in units of the model, added to the pose at rest. Forward and up are
// positive. An arm goes out from its own side and turns in towards the middle.
// Sway, tilt and cock lean towards A, and look and twist turn towards B.
const groups=[
  // Torso: heavy, with a visible settle. Head: lighter and led by the eyes.
  [10,.58,['sway','rise','push','lean','twist','tilt','squash']],
  [12.5,.64,['nod','look','cock','neck']],
  // The shoulder drives, and the forearm arrives after it and overshoots.
  [15,.62,['raiseA','outA','turnA','reachA','raiseB','outB','turnB','reachB']],
  [13,.46,['bendA','wagA','bendB','wagB']],
  [25,.86,['browA','browB','frown','lids','joy','smile','gape','purse','pupil']],
  [11,.42,['earA','earB','earTurn']],
  [6.5,.4,['tail','curl']],
  [9,.75,['wings','spread']],
  [16,.8,['staff','tool','gadget','puff','page','tapA','tapB']]
]
const names=groups.flatMap(g=>g[2])
export const at=Object.fromEntries(names.map((name,i)=>[name,i]))
const width=names.length

// Residents usually take the same step. Only the coefficients depend on dt,
// so share those across the cast and keep the pose and speed per performer.
const response=groups.map(([rate,drag,list])=>({
  count:list.length,decay:rate*drag,omega:rate*Math.sqrt(1-drag*drag),square:rate*rate,
  position:0,velocity:0,s:0
}))
let lastStep=NaN
function sample(dt){
  for(const g of response){
    const fall=Math.exp(-g.decay*dt),c=Math.cos(g.omega*dt)*fall,s=Math.sin(g.omega*dt)/g.omega*fall
    g.position=c+g.decay*s;g.velocity=c-g.decay*s;g.s=s
  }
  lastStep=dt
}
function bank(){
  const x=new Float64Array(width),speed=new Float64Array(width)
  return {x,step(goal,dt,reset){
    if(reset){x.set(goal);speed.fill(0);return x}
    if(dt!==lastStep||dt===0)sample(dt)
    let i=0
    for(const {count,position,velocity,s,square} of response){
      for(let n=0;n<count;n++,i++){
        const off=x[i]-goal[i],v=speed[i]
        x[i]=goal[i]+off*position+v*s
        speed[i]=v*velocity-square*off*s
      }
    }
    return x
  }}
}

// Small scenes, written as keys of [seconds, value] for each channel. They all
// begin and end at rest. A scene is written from the side of the free paw, so
// here a turn towards A is positive as well. Offsetting the keys of the hand, the head and the ears
// against each other is what makes one gesture out of them.
function scene(time,keys){
  const tracks=Object.entries(keys).map(([name,list])=>{
    if(!(name in at))throw Error('No such channel: '+name)
    const sign=name==='look'||name==='twist'?-1:1
    return [at[name],Float64Array.from([0,0,...list,time,0],(value,i)=>i%2&&value?sign*value:value)]
  })
  return {time,tracks}
}
function play({tracks},t,out,weight){
  for(let k=0;k<tracks.length;k++){
    const [channel,keys]=tracks[k]
    let i=0
    while(i<keys.length-4&&keys[i+2]<=t)i+=2
    const from=keys[i],to=keys[i+2]
    const f=to>from?clamp((t-from)/(to-from),0,1):1
    out[channel]+=weight*(keys[i+1]+(keys[i+3]-keys[i+1])*f*f*(3-2*f))
  }
}
const beats=(from,step,count,high,low=-high)=>Array.from({length:count},(_,i)=>[from+i*step,i%2?low:high]).flat()

export const scenes={
  // Hellos
  wave:scene(2.25,{raiseA:[.2,-.2,.52,.42,1.66,.4,2.02,.05],outA:[.2,-.1,.52,1.12,1.66,1.08,2.05,.1],bendA:[.2,-.1,.6,.2,1.66,.16],
    wagA:[.2,-.2,.5,1.42,.67,0.72,.84,1.42,1.01,0.72,1.18,1.42,1.35,0.72,1.52,1.42,1.72,1.07,2.05,-.1],cock:[.5,-.17,1.6,-.13],look:[.4,.05,1.6,.05],rise:[.18,-.035,.42,.05,.7,0],squash:[.18,-.06,.42,.06,.7,0],
    sway:[.5,-.03,1.6,-.025],tilt:[.5,-.06,1.6,-.05],browA:[.35,.024,1.6,.018],browB:[.35,.024,1.6,.018],smile:[.4,1,1.8,.9],
    joy:[.62,0,.78,.95,1.18,.95,1.34,0],gape:[.42,.1,.55,.7,.78,.2,.95,.55,1.2,0],earA:[.4,.2,1.6,.14],earB:[.4,.2,1.6,.14],
    tail:beats(.5,.2,7,.3),wings:[.4,.5,1.6,.3]}),
  bow:scene(2.7,{raiseA:[.3,-.12,.8,1.02,1.7,1.0,2.2,.06],turnA:[.8,.95,1.7,.95],bendA:[.3,0,.85,1.06,1.7,1.0,2.2,-.08],
    outB:[.8,.62,1.7,.56],raiseB:[.8,-.46,1.7,-.4],lean:[.3,-.09,.95,.52,1.55,.5,2.1,-.05],nod:[.35,-.1,1.05,.3,1.55,.27,2.1,-.08],
    push:[.95,-.05,1.6,-.05],rise:[.3,.02,.95,-.05,1.6,-.045,2.1,.02],lids:[.7,0,.95,.85,1.5,.85,1.75,0],smile:[.3,.5,2.2,.9],
    tail:[.95,-.2,1.6,.2],earA:[1.05,.36,1.6,.3,2,-.1],earB:[1.05,.36,1.6,.3,2,-.1],wings:[.8,-.5,1.6,-.4]}),
  tip:scene(2,{raiseA:[.18,-.15,.52,2.28,1.25,2.24,1.7,.05],turnA:[.52,.5,1.25,.5],bendA:[.18,0,.56,.95,.85,.72,1.25,.92],
    nod:[.3,-.06,.74,.2,1.15,.14,1.5,-.05],cock:[.5,.11,1.3,.09],lean:[.75,.13,1.2,.09],browA:[.95,.026,1.5,.02],browB:[.95,.02,1.5,.01],
    lids:[.6,0,.74,.5,.98,.5,1.12,0],smile:[.4,1,1.6,.9],tail:beats(.5,.28,4,.26),earA:[.5,-.12,1.3,-.1],earB:[.5,.16,1.3,.1]}),
  flutter:scene(2.4,{rise:[.25,-.07,.6,.13,1.15,.05,1.5,.1,2,0],squash:[.25,-.05,.55,.06,.9,0],wings:[.2,-.4,.45,1.5,1.5,1.2],spread:[.45,.34,1.6,.24],
    raiseA:[.25,-.2,.6,.6,1.7,.5],outA:[.25,-.1,.6,.98,1.7,.9],raiseB:[.3,-.2,.66,.55,1.7,.5],outB:[.3,-.1,.66,.98,1.7,.9],bendA:[.7,.2,1.6,.2],bendB:[.76,.2,1.6,.2],
    wagA:[.6,1.2,.8,.7,1,1.2,1.2,.7,1.4,1.15,1.7,.7],wagB:[.68,1.2,.88,.7,1.08,1.2,1.28,.7,1.48,1.15,1.78,.7],cock:[.6,.15,1.6,.1],joy:[.62,0,.8,.95,1.4,.95,1.56,0],smile:[.4,1,2,.8],gape:[.55,.5,.85,.1],
    earA:[.6,-.26,1.6,-.2],earB:[.6,-.26,1.6,-.2]}),
  hail:scene(2.4,{staff:[.2,0,.42,1,1.7,1,1.95,0],raiseB:[.2,-.1,.62,.86,1.2,.8,1.7,.82,2.02,-.05],bendB:[.6,.3,1.7,.26],lean:[.6,-.06,1.6,-.04,2.02,.05],
    rise:[.2,-.03,.55,.05,.9,0,1.98,-.03,2.2,0],squash:[.2,-.05,.55,.05,.9,0,1.98,-.05],cock:[.6,.16,1.6,.12],raiseA:[.3,-.15,.75,.42,1.6,.4],outA:[.3,-.1,.75,1.1,1.6,1.05],
    bendA:[.75,.2,1.6,.16],wagA:[.3,-.15,.72,1.35,.9,.75,1.08,1.35,1.26,.75,1.44,1.3,1.62,.9],smile:[.4,1,2,.9],gape:[.5,.65,.8,.2,1,.55,1.25,0],browA:[.4,.02,1.6,.02],browB:[.4,.02,1.6,.02],tail:beats(.5,.2,7,.34)}),

  // What anybody does while the night goes by
  gaze:scene(4,{look:[.35,.62,1.45,.68,2.1,-.55,3.2,-.6],nod:[.35,-.05,1.2,-.14,2.1,-.02,3.2,-.08],twist:[.6,.16,1.5,.18,2.4,-.15,3.3,-.16],
    sway:[.8,.02,1.6,.024,2.6,-.022,3.3,-.024],browA:[.5,.015,1.4,.02,2.3,.004],browB:[2.2,.015,3.2,.018],earA:[.5,-.1,1.4,-.12,2.3,.1],earB:[.5,.1,1.4,.1,2.3,-.12]}),
  stretch:scene(3.7,{rise:[.4,-.045,1.3,.06,2.1,.07,2.5,-.03],squash:[.4,-.05,1.3,.075,2.1,.085,2.5,-.045,2.8,.01],lean:[.4,.09,1.3,-.16,2.1,-.18,2.5,.07],
    raiseA:[.4,.3,1.25,.5,2.1,.55,2.55,.05],raiseB:[.45,.1,1.35,.3,2.1,.34,2.55,-.05],outA:[.4,-.05,1.25,1.4,2.1,1.5,2.55,.1],outB:[.45,-.05,1.35,1.16,2.1,1.3,2.55,.1],bendA:[1.2,.3,1.7,.1,2.1,.05],
    nod:[.5,.1,1.35,-.3,2.1,-.34,2.6,.09],lids:[.8,0,1.15,.92,2.15,1,2.55,.15,2.9,.4,3.1,0],gape:[.9,0,1.3,1,2.05,1.05,2.4,.1],purse:[1.3,.5,2,.55],
    browA:[1.2,.03,2.1,.034],browB:[1.2,.03,2.1,.034],earA:[1.3,.42,2.1,.46,2.6,-.12],earB:[1.3,.42,2.1,.46,2.6,-.12],tail:[1.3,.1,2,-.12],curl:[1.3,-.5,2.1,-.55],
    wings:[1.2,-.8,2.1,-.8,2.6,.9],spread:[1.2,.36,2.1,.4],wagA:[.4,.1,1.25,1.2,2.1,1.45,2.55,-.1],wagB:[.45,.1,1.35,.5,2.1,.7,2.55,-.1]}),
  scratch:scene(2.7,{raiseA:[.2,-.12,.6,2.42,1.8,2.38,2.3,.05],outA:[.6,.92,1.8,.88],bendA:[.6,.62,1.8,.6],wagA:beats(.68,.09,12,.34),cock:[.6,.27,1.7,.24],
    nod:[.6,.1,1.7,.08],look:[.6,-.16,1.7,-.12],lids:[.6,0,.8,.55,1.7,.6,1.95,0],smile:[.8,.8,1.8,.7],earA:[.6,.34,1.7,.3],tilt:[.6,.05,1.7,.05],tapB:beats(.9,.14,5,.5,0)}),
  sneeze:scene(2.8,{nod:[.3,-.1,.62,-.02,1.02,-.32,1.2,.46,1.5,.1,1.72,-.03],lean:[.4,-.05,1.02,-.17,1.2,.3,1.55,.04],rise:[1.02,.03,1.2,-.05,1.5,.01],
    squash:[1.02,.05,1.18,-.085,1.4,.03,1.6,0],gape:[.4,.25,.62,.1,1.02,.85,1.2,.3,1.36,0],lids:[.35,.25,.62,.2,.95,.75,1.12,1,1.42,1,1.6,.1,1.9,.45,2.05,0],
    frown:[.4,.5,1.02,.8,1.4,0],browA:[1.02,.03,1.2,-.02,1.5,.02],browB:[1.02,.03,1.2,-.02,1.5,.02],raiseA:[.8,.3,1.05,1.9,1.45,1.8,1.85,.1],turnA:[1.05,.8,1.45,.8],bendA:[1.05,1.1,1.45,1],
    earA:[1.02,-.2,1.25,.75,1.6,-.1],earB:[1.02,-.2,1.25,.75,1.6,-.1],cock:beats(1.62,.09,6,.14),puff:[1.14,0,1.2,.6,1.6,0],wings:[1.15,2,1.5,.2],tail:[1.2,.5,1.5,-.2]}),
  heels:scene(3.3,{lean:beats(.4,.42,7,-.075,.095),rise:beats(.61,.21,12,.018,0),raiseA:[.3,-.52,2.9,-.5],raiseB:[.3,.05,2.9,.05],outA:[.3,-.12,2.9,-.1],bendA:[.3,.3,2.9,.3],
    nod:beats(.5,.42,6,.05,-.05),purse:[.4,.8,2.8,.8],gape:[.5,.16,2.7,.14],look:[.8,.22,1.7,.25,2.3,-.18],tapA:beats(.4,.42,6,.42,-.2),tapB:beats(.4,.42,6,.42,-.2),tail:beats(.4,.42,6,.22)}),
  hum:scene(4.2,{sway:beats(.5,.62,6,.045),tilt:beats(.55,.62,6,.07),cock:beats(.68,.62,6,-.13),nod:beats(.6,.31,11,.05,-.02),lids:[.5,.55,3.4,.6],smile:[.4,.8,3.7,.8],
    purse:[.5,.6,3.5,.6],gape:beats(.7,.31,9,.26,.06),raiseA:beats(.6,.62,6,.4,.08),outA:[.6,.2,3.4,.2],earA:beats(.8,.62,5,.14),earB:beats(.8,.62,5,-.14),tail:beats(.7,.62,5,.36)}),
  brush:scene(2.4,{nod:[.3,.34,1.7,.32],look:[.3,.1,1.7,.08],raiseA:[.3,.95,.6,.7,.82,1.0,1.05,.68,1.3,.98,1.6,.7],turnA:[.3,.85,1.7,.85],bendA:[.3,1.05,1.7,1],wagA:beats(.45,.2,6,.32),
    lean:[.4,.05,1.7,.04],lids:[.4,.2,1.6,.2],puff:[.6,0,.8,.22,1.2,0],browA:[1.9,.02],browB:[1.9,.02]}),
  behind:scene(3.1,{look:[.4,.88,1.5,.94,1.9,.1,2.1,0],twist:[.55,.34,1.5,.37,2,-.04],nod:[.5,.16,1.4,.2],browA:[.6,.026,1.4,.026],earA:[.5,-.16,1.4,-.14],
    tail:beats(.55,.17,8,.62),curl:[.6,.35,1.6,.3],smile:[1.2,.7,2.4,.8],joy:[1.62,0,1.75,.8,2.15,.8,2.3,0],raiseA:[.6,-.26,1.5,-.26],outA:[.6,.22,1.5,.22]}),
  shiver:scene(1.9,{squash:[.2,-.045,1,-.05,1.3,.02],rise:[.2,-.03,1,-.03],tilt:beats(.24,.06,14,.035),cock:beats(.27,.06,14,-.06),raiseA:[.25,.9,1.1,.9],turnA:[.25,.9,1.1,.9],bendA:[.25,1.1,1.1,1.1],
    lids:[.25,.6,1.1,.6],earA:beats(.24,.08,11,.26),earB:beats(.28,.08,11,.26),wings:[.2,1.8,1.1,1.6],tail:beats(.24,.08,10,.24),frown:[.3,.4,1,.4]}),

  // Tricks of the trade
  peer:scene(5,{staff:[.25,0,.55,1,3.9,1,4.2,0],raiseB:[.25,-.1,.9,.82,2.3,.94,3.8,.8,4.25,-.06],outB:[.9,.26,3.8,.2],bendB:[.95,.42,3.8,.36],turnB:[.9,-.2,3.8,-.2],
    lean:[.3,-.06,1.1,.33,2.4,.4,3.7,.32,4.2,-.04],twist:[1,-.2,2.2,-.26,3.7,-.14],push:[1.1,.03,3.7,.03],nod:[1,.2,1.7,.12,2.5,.26,3.7,.16],look:[1,-.26,1.8,-.36,2.7,.22,3.6,.1],
    cock:[1.2,-.12,2.2,-.18,3,.12,3.7,.05],pupil:[1,.5,3.7,.5],browA:[1.1,.03,2.1,.012,3.5,.02],browB:[1.1,.012,2.4,.032,3.5,.02],raiseA:[1,-.45,3.6,-.4],outA:[1,.35,3.6,.3],
    gape:[2.5,0,2.7,.4,3.1,.3,3.4,0],smile:[2.6,.9,4.3,.7],earA:[1,-.18,3.6,-.16],earB:[1,-.18,3.6,-.16],tail:[1.1,.3,1.9,-.3,2.7,.36,3.5,-.2],curl:[1.1,.4,3.6,.4]}),
  tend:scene(3.8,{look:[.4,-.62,2.9,-.6],nod:[.4,-.1,1.2,-.16,1.7,.02,2.6,-.14],twist:[.5,-.2,2.9,-.18],raiseB:[.4,.32,2.9,.3],raiseA:[.5,1.5,1,1.62,2.7,1.5],turnA:[.5,1.05,2.7,1.05],bendA:[.6,.5,2.7,.45],
    wagA:beats(.9,.16,10,.32),purse:[1.4,1,1.9,1],gape:[1.42,.32,1.85,.3],frown:[.6,.3,1.3,.3],lids:[.6,.2,1.3,.2,2.7,.5,3,0],smile:[2.4,1,3.4,.9],cock:[.5,-.12,2.8,.1],earB:[.5,-.15,2.8,-.12],tail:beats(.6,.4,6,.2)}),
  watch:scene(3.6,{gadget:[.1,1,2.7,1],raiseB:[.2,-.08,.6,.58,2.3,.56,2.7,.05],turnB:[.6,.42,2.3,.42],bendB:[.6,.62,2.3,.6],outB:[.6,-.1,2.3,-.1],nod:[.5,.36,2.1,.34,2.5,-.07],look:[.5,-.22,2.1,-.2,2.6,.2,3.1,.12],
    cock:[.6,-.1,2.1,-.08],raiseA:[.8,.52,2.1,.5],turnA:[.8,.62,2.1,.62],bendA:[.85,.62,2.1,.58],wagA:beats(1.1,.1,8,.18),frown:[.7,.8,1.5,.8,1.9,0],lids:[.7,.24,1.7,.24],
    browA:[1.95,.034,2.6,.03],browB:[1.95,.034,2.6,.03],gape:[1.95,.42,2.2,.1],tapA:beats(1,.2,7,.45,0),earA:[2,-.2,2.5,-.16],earB:[2,-.2,2.5,-.16],tail:beats(.6,.4,6,.32),reachB:[.6,.08,2.3,.08],reachA:[.8,.06,2.1,.06]}),
  whistle:scene(3,{tool:[.05,1,2.5,1],raiseA:[.2,-.14,.62,1.98,1.9,2.02,2.4,.05],turnA:[.62,.98,1.9,.98],bendA:[.62,.96,1.9,.96],lean:[.4,-.05,1.0,-.15,1.18,.1,1.8,.08,2.1,0],
    rise:[1,.05,1.18,-.01,1.8,0],squash:[1,.07,1.2,-.03,1.8,-.02],nod:[1,-.14,1.18,.06,1.8,.04],purse:[.8,1,1.9,1],gape:[1.1,.2,1.85,.2],lids:[1.05,0,1.16,.8,1.8,.86,2,0],frown:[1.1,.4,1.8,.4],
    browA:[2.1,.02],browB:[2.1,.02],earA:[1.2,.4,1.8,.42,2.1,-.1],earB:[1.2,.4,1.8,.42,2.1,-.1],tail:[1.2,-.4,1.8,-.36],raiseB:[1,-.25,1.8,-.2],smile:[2,.9,2.7,.7]}),
  flour:scene(3.2,{raiseA:[.3,.8,1.7,.76,2.2,.2],raiseB:[.3,.8,1.7,.76,2.2,.2],turnA:[.3,.34,.52,.86,.7,.34,.9,.86,1.08,.34,1.28,.86,1.5,.34],turnB:[.3,.34,.52,.86,.7,.34,.9,.86,1.08,.34,1.28,.86,1.5,.34],
    bendA:[.35,.42,1.7,.4],bendB:[.35,.42,1.7,.4],puff:[.5,.2,.62,1,.86,.3,1,1.1,1.24,.35,1.38,1.2,2.1,0],nod:[.4,.16,1.3,.14,1.55,-.12,2,-.05],lids:[.56,.6,.76,0,.94,.6,1.12,0,1.3,.7,1.7,.3],
    rise:[.52,-.015,.7,.01,.9,-.015,1.08,.01,1.28,-.02],smile:[.3,.8,2.8,.9],gape:[1.6,.3,2.1,.1],cock:[1.6,-.12,2.6,-.1],earA:[.52,.12,.7,-.08,.9,.12,1.1,-.08,1.3,.14],earB:[.56,.12,.74,-.08,.94,.12,1.14,-.08,1.34,.14],reachA:[.3,.07,1.7,.07],reachB:[.3,.07,1.7,.07]}),
  taste:scene(3.6,{raiseA:[.3,1.1,.6,1.0,1.0,1.92,1.75,1.9,2.3,.4],turnA:[.3,.4,1,1.02,1.75,1.02],bendA:[.4,.2,1.0,1.0,1.75,.95],gape:[.95,.6,1.15,.1,1.4,.3,1.6,.1,1.8,.24,2,0],purse:[1.1,.8,2,.6],
    lids:[1.1,.3,1.3,.95,2,.95,2.2,0],nod:[.4,.12,1,-.02,2.2,.13,2.4,-.04,2.6,.13,2.8,-.02],smile:[1.6,1,3.2,.9],browA:[2.1,.034,2.9,.02],browB:[2.1,.034,2.9,.02],rise:[2.1,.03,2.5,0],tail:beats(2,.16,7,.4),earA:[2.1,-.2,2.9,-.1],earB:[2.1,-.2,2.9,-.1]}),
  read:scene(5.4,{gadget:[.1,1,4.9,1],raiseB:[.25,.72,4.6,.7],bendB:[.3,.5,4.6,.48],turnB:[.3,.5,4.6,.5],nod:[.45,.3,1.4,.26,2,.33,3.4,.26,4,.32],look:[.5,-.24,1.2,-.05,1.4,-.26,2,-.06,2.2,-.25,3.2,-.05,3.45,-.24,4.3,-.06],
    raiseA:[1.9,.2,2.3,.92,2.75,.86,3.1,.1],turnA:[2.2,.66,2.45,.62,2.8,1.05],bendA:[2.3,.6,2.8,.5],page:[2.35,0,2.85,1,3.4,1,3.42,0],lids:[.6,.22,3.2,.2],gape:beats(3.6,.16,5,.14,0),browA:[3.4,.03,4.3,.026],browB:[3.5,.02,4.3,.02],
    cock:[.6,.08,2,.05,3.5,-.13,4.4,-.1],smile:[3.5,.8,4.8,.8],earA:[3.5,-.12,4.4,-.1],earB:[.8,.06,2,.04],reachB:[.3,.08,4.6,.08],reachA:[2.3,.09,2.8,.09]}),
  specs:scene(2.2,{raiseA:[.2,-.1,.6,2.0,1.15,2.06,1.6,.05],turnA:[.6,.72,1.15,.72],bendA:[.6,.96,.85,1.12,1.15,1.0],nod:[.5,.12,.8,.02,1.1,-.08,1.5,0],lids:[.7,0,.82,.95,.98,.95,1.1,0],browA:[1,.032,1.6,.02],browB:[1,.032,1.6,.02],
    neck:[.8,.012,1.2,.01],look:[1.2,.08,1.7,.05],pupil:[1.1,.4,1.8,.3]}),
  sip:scene(4.4,{raiseB:[.3,.22,.7,.5,1.35,1.52,2.1,1.6,2.7,.62,3.6,.4],turnB:[.7,.35,1.35,.95,2.1,1.0,2.7,.4],bendB:[.7,.2,1.4,.72,2.1,.78,2.7,.2],nod:[.5,.2,.95,.1,1.5,-.05,2.05,-.18,2.6,.05],lids:[.6,.4,1.1,.94,2.2,1,2.9,.9,3.1,0],
    purse:[1.2,1,2.1,1,2.6,0],gape:[1.3,.22,2.05,.2,2.45,0,2.7,.5,3,.05],smile:[2.4,1,4,.9],rise:[2.5,.04,2.8,.045,3.3,-.03],squash:[2.5,.05,2.8,.05,3.3,-.03],lean:[1.4,-.05,2.1,-.09,2.8,0],earA:[1.4,.14,2.2,.16,3.1,-.12],earB:[1.4,.14,2.2,.16,3.1,-.12],tail:[1.4,.3,2.2,-.2,3,.3]}),
  vial:scene(4.4,{tool:[.1,1,3.9,1],raiseA:[.3,.8,.7,.6,1.6,.62,2.1,.95,3.4,.98],outA:[.7,1.0,1.6,.98,2.1,.12],turnA:[2.1,.55,3.4,.5],bendA:[.7,.3,1.6,.3,2.2,.55,3.4,.5],wagA:[.6,.9,.72,1.3,.84,.7,.96,1.3,1.08,.7,1.2,1.3,1.32,.7,1.44,1.2,1.6,.9,2.1,0],cock:[.8,-.28,1.6,-.26,2.2,.1,3.3,.06],
    look:[.8,-.16,1.6,-.14,2.2,.14,3.4,.1],lids:[.9,.6,1.5,.64,1.8,0],browA:[1.9,.034,3.2,.03],browB:[1.9,.02,3.2,.03],pupil:[2.1,.6,3.3,.6],gape:[2.2,.36,2.7,.22,3.2,0],nod:[2.2,-.1,3.3,-.06],smile:[2.4,.9,4,.9],wings:[.8,-.4,1.6,-.4,2.1,.9,3,.3],earA:[2,-.2,3.3,-.16],earB:[2,-.2,3.3,-.16],reachA:[2.1,.09,3.4,.09]}),
  lullaby:scene(6,{raiseA:[.8,1.2,1.7,.6,2.6,1.3,3.5,.6,4.4,1.15],raiseB:[1.2,.66,2.1,1.24,3,.6,3.9,1.24,4.8,.6],outA:[.8,.62,1.7,.9,2.6,.56,3.5,.9,4.4,.55],outB:[1.2,.9,2.1,.56,3,.9,3.9,.56,4.8,.7],bendA:[1,.1,1.9,.5,2.8,.05,3.7,.5,4.6,.1],bendB:[1.4,.5,2.3,.05,3.2,.5,4.1,.05,5,.4],
    wagA:[1,.24,1.9,-.24,2.8,.24,3.7,-.24],wagB:[1.4,-.24,2.3,.24,3.2,-.24,4.1,.24],sway:[1,.05,1.9,-.05,2.8,.05,3.7,-.05,4.6,.04],tilt:[1.1,.08,2,-.08,2.9,.08,3.8,-.08,4.7,.05],cock:[1.3,-.15,2.2,.15,3.1,-.15,4,.15,4.9,-.08],nod:[1,-.06,3,.02,4.6,-.05],
    lids:[1,.5,4.6,.55],smile:[.6,.9,5.4,.9],purse:[1,.5,4.4,.5],gape:beats(1,.45,8,.3,.08),wings:[.8,-.7,4.8,-.7],spread:[.8,.3,4.8,.3],rise:[1.4,.03,2.3,-.02,3.2,.03,4.1,-.02],earA:[1.2,.12,2.1,-.12,3,.12,3.9,-.12],earB:[1.2,-.12,2.1,.12,3,-.12,3.9,.12]}),
  hush:scene(2.5,{raiseA:[.2,-.1,.6,1.86,1.7,1.84],turnA:[.6,1.05,1.7,1.05],bendA:[.6,1.0,1.7,.98],lean:[.7,.12,1.7,.1],nod:[.6,.1,1.7,.08],purse:[.6,1,1.7,1],gape:[.7,.16,1.5,.14],lids:[.8,.3,1.5,.3],browA:[.6,.03,1.7,.026],browB:[.6,.03,1.7,.026],
    look:[1.75,-.3,2.1,-.2],smile:[1.2,.8,2.2,.8],rise:[.7,-.03,1.7,-.025],earA:[.7,-.2,1.7,-.2],earB:[.7,-.2,1.7,-.2],wings:[.6,-.6,1.7,-.6]}),
  polish:scene(3.6,{tool:[.1,1,3.1,1],raiseA:[.3,.78,2.1,.78,2.8,.9],turnA:[.3,.62,2.8,.5],bendA:[.3,.5,2.8,.5],raiseB:[.4,.7,1.9,.72,2.4,.1],turnB:[.4,.72,1.9,.72],bendB:[.4,.5,1.9,.48],wagB:beats(.5,.13,12,.42),nod:[.4,.26,1.7,.24,2.2,-.02,2.8,.04],
    look:[.4,.18,1.7,.16,2.2,.1],cock:[.4,-.08,1.8,-.1,2.3,.14],purse:[1.7,.8,1.95,.8],gape:[1.72,.2,1.94,.16],lids:[.4,.2,1.8,.2,2.3,.36],smile:[2.1,1,3.2,.9],browA:[2.1,.03,2.9,.02],browB:[2.1,.02,2.9,.02],tail:beats(.5,.3,8,.14),reachA:[.3,.08,2.8,.08],reachB:[.4,.07,1.9,.07]}),

  // Said with the hands
  offer:scene(1.7,{raiseA:[.15,-.08,.42,1.42,1.15,1.36],outA:[.42,.42,1.15,.4],bendA:[.42,.34,.62,.12,1.15,.16],turnA:[.42,-.3,1.15,-.3],lean:[.42,.055,1.1,.04],nod:[.4,.07,.7,-.03],cock:[.42,-.09,1.1,-.07],browA:[.35,.02,1.1,.014],browB:[.35,.02,1.1,.014],sway:[.4,.018,1.1,.016]}),
  both:scene(1.9,{raiseA:[.15,-.08,.46,1.52,1.3,1.44],raiseB:[.2,-.08,.52,.92,1.3,.84],outA:[.46,.6,1.3,.56],outB:[.52,.6,1.3,.56],bendA:[.46,.5,.7,.2,1.3,.22],bendB:[.52,.5,.76,.2,1.3,.22],rise:[.42,.022,.8,0],nod:[.44,-.07,.8,.05,1.1,0],browA:[.4,.028,1.3,.02],browB:[.4,.028,1.3,.02],earA:[.44,-.14,1.2,-.08],earB:[.44,-.14,1.2,-.08]}),
  heart:scene(1.9,{raiseA:[.5,1.08,1.4,1.06],reachA:[.5,.07,1.4,.07],turnA:[.5,1.12,1.4,1.12],bendA:[.5,1.06,1.4,1.04],nod:[.5,.12,1.3,.1],cock:[.5,.13,1.4,.12],lids:[.55,0,.75,.72,1.2,.72,1.4,0],smile:[.5,1,1.6,.9],lean:[.5,-.03,1.4,-.03],rise:[.5,.016,1.4,.01],browA:[.5,.018,1.4,.016],browB:[.5,.018,1.4,.016]}),
  point:scene(1.7,{raiseA:[.15,-.1,.4,.62,1.2,.56],outA:[.15,-.05,.4,.92,1.2,.86],bendA:[.4,.2,1.2,.18],wagA:[.2,-.1,.42,1.4,.62,1.02,.84,1.36,1.2,1.26],nod:[.4,-.08,.62,.06,.84,-.05,1.05,.03],browA:[.36,.036,1.2,.03],browB:[.36,.012,1.2,.01],pupil:[.4,.25,1.2,.2],rise:[.38,.02,.8,0],earA:[.4,-.18,1.2,-.12]}),
  count:scene(1.8,{raiseA:[.35,1.72,.6,1.52,.82,1.72,1.04,1.52,1.26,1.7],outA:[.35,.26,1.3,.26],turnA:[.35,.7,1.3,.7],bendA:[.35,.5,.6,.75,.82,.5,1.04,.75,1.26,.5],nod:[.36,-.03,.6,.07,.82,-.03,1.04,.07,1.26,-.02],browA:[.35,.012,1.2,.016],browB:[.35,.012,1.2,.016],twist:[.5,.05,1.2,-.04]}),
  shrug:scene(1.7,{raiseA:[.4,1.16,1.1,1.1],raiseB:[.4,.6,1.1,.55],outA:[.4,.78,1.1,.74],outB:[.4,.74,1.1,.7],bendA:[.4,.66,1.1,.6],bendB:[.4,.66,1.1,.6],neck:[.4,-.025,1.1,-.022],rise:[.4,.028,1.1,.024],cock:[.42,.18,1.1,.16],browA:[.4,.034,1.1,.03],browB:[.4,.034,1.1,.03],earA:[.45,.2,1.1,.2],earB:[.45,.2,1.1,.2]}),
  secret:scene(2,{lean:[.4,.2,1.5,.17],push:[.4,.05,1.5,.045],raiseA:[.45,1.66,1.4,1.62],turnA:[.45,.62,1.4,.62],bendA:[.45,.8,1.4,.78],look:[.35,.34,.62,.08,1.4,.08],nod:[.4,.03,1.4,-.02],lids:[.4,.26,1.4,.26],browA:[.4,.026,1.4,.02],browB:[.4,-.004,1.4,0],earA:[.4,-.16,1.4,-.16],earB:[.4,-.16,1.4,-.16]}),
  sweep:scene(2,{raiseA:[.3,1.5,.65,1.62,1.25,1.4],turnA:[.3,1.0,.65,.5,1.1,-.5],outA:[.3,.05,.7,.5,1.2,.94],bendA:[.3,.75,.7,.3,1.2,.05],look:[.4,-.1,1.1,.3,1.5,.1],twist:[.35,-.1,1.1,.13],nod:[.5,-.06,1.2,-.08],browA:[.4,.02,1.3,.024],browB:[.4,.02,1.3,.024],sway:[.35,-.02,1.1,.025]}),
  listen:scene(1.3,{nod:[.2,.12,.42,-.015,.66,.09,.9,0],lids:[.18,.5,.36,0],smile:[.2,.6,1,.5],browA:[.4,.012,.9,.008],browB:[.4,.012,.9,.008],earA:[.3,-.07,.9,-.05],earB:[.36,-.07,.9,-.05]}),

  // Good news
  joy:scene(2.9,{rise:[.2,-.075,.44,.17,.66,-.05,.86,.09,1.04,-.03,1.2,0],squash:[.2,-.11,.4,.1,.62,-.09,.84,.06,1.04,-.05,1.2,.01],raiseA:[.2,-.35,.46,.5,1.6,.45,2.1,.3],raiseB:[.2,-.35,.46,.42,1.6,.38,2.1,.2],outA:[.2,-.12,.46,1.3,1.6,1.2,2.1,.5],outB:[.2,-.12,.46,1.24,1.6,1.12,2.1,.45],
    bendA:[.46,.2,1.6,.2],bendB:[.46,.2,1.6,.2],wagA:[.2,-.2,.48,1.35,.66,.8,.84,1.35,1.02,.85,1.2,1.3,1.6,.9],nod:[.2,.12,.46,-.24,1.4,-.12],cock:beats(.7,.26,5,.13),joy:[.36,0,.5,1,2.1,1,2.35,0],gape:[.3,.2,.46,1.05,1.2,.8,2,.35],smile:[.3,1,2.7,1],browA:[.4,.04,2,.03],browB:[.4,.04,2,.03],
    earA:[.24,-.2,.5,.34,.68,-.3,.9,.16],earB:[.24,-.2,.5,.34,.68,-.3,.9,.16],tail:beats(.4,.12,14,.72),curl:[.4,-.4,1.8,-.3],wings:[.3,1.9,2,1.2],spread:[.4,.34,2,.2],wagB:[.2,-.2,.5,1.3,.68,.75,.86,1.3,1.04,.8,1.22,1.25,1.6,.8]}),
  clap:scene(2.2,{raiseA:[.3,.95,1.6,.9],raiseB:[.3,.92,1.6,.88],turnA:beats(.32,.13,10,1.0,.55),turnB:beats(.32,.13,10,1.0,.55),bendA:[.3,.36,1.6,.34],bendB:[.3,.36,1.6,.34],rise:beats(.36,.26,5,.03,0),nod:[.3,-.1,1.5,-.06],cock:[.4,.13,1.5,.11],joy:[.4,0,.54,1,1.5,1,1.7,0],gape:[.36,.7,1.4,.5],smile:[.3,1,2,1],
    earA:beats(.4,.26,5,-.18,0),earB:beats(.46,.26,5,-.18,0),tail:beats(.4,.14,10,.5),wings:[.4,1.2,1.6,.8],reachA:[.3,.08,1.6,.08],reachB:[.3,.08,1.6,.08]})
}

// A sound for each syllable of what is really being said. Vowels open the mouth
// or round it, m, b and p close it, and the full stops are breaths.
const shapes={a:[1,.12],e:[.66,-.25],i:[.5,-.4],y:[.46,-.35],o:[.86,.8],u:[.52,1]}
export function speech(text){
  const syllables=[],phrases=[]
  let t=.16,start=t,loud=1
  const words=text.match(/[\p{L}’']+|[.!?…,:;–—]/gu)??[]
  const close=mark=>{
    if(t>start)phrases.push({start,end:t,asks:mark==='?',calls:mark==='!'})
  }
  words.forEach((word,i)=>{
    if(/^[.!?…]$/.test(word)){close(word);t+=.4;start=t;loud=1;return}
    if(/^[,:;–—]$/.test(word)){t+=.2;return}
    const parts=word.toLowerCase().replace(/([^aeiouy])e(s|d)?$/,'$1$2').match(/[^aeiouy]*[aeiouy]+[^aeiouy]*/g)??[word.toLowerCase()]
    parts.forEach((part,k)=>{
      const vowel=part.match(/[aeiouy]/)?.[0]??'e',[open,round]=shapes[vowel]
      // Long words carry the weight of a sentence, and so does its first one.
      const stress=k===0?(word.length>5||loud>1?1:word.length>3?.7:.4):.45
      const time=.138+.055*stress+(part.length>3?.02:0)
      syllables.push({start:t,time,open:open*(.62+.38*stress),round,stress,shut:/^[mbp]/.test(part)?1:0})
      t+=time
    })
    loud=1;t+=.018
    if(i===words.length-1)close('')
  })
  return {syllables,phrases,time:t}
}
function reader(){
  let text=null,said=null,i=0
  const now={open:0,round:0,stress:0,phrase:-1,quiet:true,asks:false}
  return (line,t)=>{
    if(line!==text){text=line;said=speech(line);i=0}
    const {syllables,phrases}=said
    if(i&&syllables[i-1]?.start>t)i=0
    while(i<syllables.length&&syllables[i].start+syllables[i].time<t)i++
    const s=syllables[i],f=s?(t-s.start)/s.time:-1
    now.open=now.round=now.stress=0
    if(f>=0&&f<=1){
      const swell=Math.sin(Math.PI*clamp(s.shut?f*1.12-.12:f,0,1))
      now.open=s.open*(.24+.76*swell)*(s.shut&&f<.16?0:1);now.round=s.round;now.stress=s.stress*swell
    }
    now.phrase=-1;now.asks=false
    for(let k=0;k<phrases.length;k++)if(t>=phrases[k].start-.1&&t<phrases[k].end){now.phrase=k;now.asks=phrases[k].asks&&t>phrases[k].end-.7}
    now.quiet=t>said.time
    return now
  }
}

// Lids fall in six hundredths of a second and take three times as long to
// open. The beat is never regular, and now and then there are two in a row.
const lid=x=>smooth(x,0,.058)*(1-smooth(x,.076,.21))
export function blinking(time,seed=0){
  const span=3.35,n=Math.floor(time/span),x=time-n*span
  const start=n===0?.193:.15+2.5*chance(seed,n)
  return Math.max(lid(x-start),chance(seed,n+.5)<.24?lid(x-start-.31):0)
}

const manners={
  // Greeting, the acts that suit nobody else, and a share of everyone's.
  lamplighter:{hello:'hail',acts:['peer','tend','peer'],common:['behind','heels','stretch','scratch','gaze']},
  conductor:{hello:'tip',acts:['whistle','watch','watch'],common:['heels','brush','gaze','behind']},
  clockworks:{hello:'tip',acts:['watch','specs','watch'],common:['brush','gaze','heels','scratch']},
  bakery:{hello:'wave',acts:['flour','taste','flour'],common:['hum','sneeze','scratch','heels']},
  library:{hello:'bow',acts:['read','specs','read'],common:['gaze','hum','stretch']},
  inn:{hello:'bow',acts:['polish','specs'],common:['hum','brush','gaze','heels']},
  apothecary:{hello:'flutter',acts:['vial','vial'],common:['shiver','hum','gaze','sneeze']},
  teahouse:{hello:'wave',acts:['sip','sip'],common:['hum','behind','gaze','brush']},
  nursery:{hello:'flutter',acts:['lullaby','hush','lullaby'],common:['shiver','gaze','hum']}
}
const everyone={
  otter:{hello:'hail',acts:['peer','tend'],common:['behind','heels','stretch','scratch','hum']},
  cat:{hello:'tip',acts:['watch'],common:['stretch','behind','brush','scratch','gaze']},
  moth:{hello:'flutter',acts:['shiver'],common:['hum','gaze','brush','stretch']},
  owl:{hello:'bow',acts:['specs'],common:['gaze','brush','hum','stretch']},
  rabbit:{hello:'wave',acts:['heels'],common:['sneeze','scratch','hum','behind','brush']},
  mouse:{hello:'wave',acts:['sip'],common:['hum','behind','sneeze','gaze']}
}
const gestures=['offer','both','count','sweep','heart','point','shrug','secret']
export const repertoire=(kind,role)=>manners[role]??everyone[kind]

// One actor. Feed it what is going on around it and it answers with a pose.
export function performer({kind,role='',seed=0}){
  const {hello,acts,common}=repertoire(kind,role)
  const goal=new Float64Array(width),springs=bank(),read=reader()
  const fly=kind==='moth',calm=.86+.28*chance(seed,1)
  const pose={x:springs.x,blink:0,gazeX:0,gazeY:0,open:0,round:0,attention:0,acting:null}
  let act=null,since=0,strength=0,count=0,wait=1.6+3.4*chance(seed,2),previous=''
  let absent=99,voice=0,phrase=-1,last=null,carried=false,festive=0
  let fixX=0,fixY=0,held=0,look=0,seen=0,startled=9,shift=1,shifts=0,settle=0,nods=0
  let ready=false
  function start(name){
    act=scenes[name];pose.acting=previous=name;since=0;strength=1
  }
  function choose(near){
    count++
    // Close to Nyx the tricks of the trade win. Alone, anything goes.
    const pool=chance(seed,count)<(near?.66:.5)?acts:common
    let pick=Math.floor(pool.length*chance(seed,count+.3))
    if(pool[pick]===previous)pick=(pick+1)%pool.length
    start(pool[pick])
    wait=(near?4.6:2.7)+(near?6:4.6)*chance(seed,count+.7)
  }
  function add(channel,value){goal[at[channel]]+=value}
  // What the resident sees: `yaw` and `pitch` to Nyx from the way the feet
  // point, and his distance. `line` is what it is saying, null in silence.
  function step(dt,time,see){
    const {distance,yaw,pitch,talking,line,carry,pace,portrait}=see
    const fresh=!ready||see.arrived
    if(fresh){absent=99;act=null;pose.acting=null;strength=0;carried=carry;look=seen=0}
    goal.fill(0)
    const t=time*calm,near=distance<7.2
    if(distance>7.4)absent+=dt
    pose.attention=damp(pose.attention,talking||distance<4.12?1:near?.62:0,5,dt)
    const care=pose.attention

    // --- which scene is on
    voice=talking?(last===line?voice+dt:0):0
    if(talking&&last!==line)phrase=-1
    last=talking?line:null
    const said=talking?read(line,voice):null
    const speaking=!!said&&!said.quiet
    if(carry&&!carried&&!fresh)start('joy')
    else if(see.served)start('clap')
    else if(speaking&&said.phrase>=0&&said.phrase!==phrase){
      phrase=said.phrase
      absent=0
      // The first words start with an open paw. After that, no two people
      // reach for the same gestures, and nobody repeats one straight away.
      let pick=phrase?Math.floor(gestures.length*chance(seed+line.length,phrase)):chance(seed,line.length)<.6?0:1
      if(gestures[pick]===previous)pick=(pick+3)%gestures.length
      if(!carry)start(gestures[pick])
    }else if(!talking&&absent>5&&distance<(pace>.3?4.8:6.3)&&!see.quiet&&(!act||since>.6)){
      start(hello);absent=0;wait=2.6+2*chance(seed,count)
    }else if(talking&&!speaking){
      nods+=dt
      if(!act&&nods>2.4+2.6*chance(seed,count+9)){nods=0;count++;start('listen')}
    }else if(!talking&&!act){
      wait-=dt
      if(pace<.3&&wait<0&&!(see.dance&&chance(seed,count)<.7)){if(see.quiet)wait=2;else choose(near)}
    }
    if(act){
      since+=dt
      // A scene of its own gives way to a conversation, and to walking on.
      const interrupted=talking&&!gestures.includes(pose.acting)&&!['listen','joy','clap'].includes(pose.acting)||pace>.5&&!['wave','tip','flutter','hail'].includes(pose.acting)
      if(interrupted)strength=Math.max(0,strength-dt*5)
      if(since>=act.time||strength<=0){act=null;pose.acting=null}
      else play(act,since,goal,strength*(pace>.3?.8:1))
    }

    // --- being alive
    // Breath fills the chest first and lifts the shoulders after it.
    const breath=Math.sin(t*2.05),chest=Math.sin(t*2.05-.55)
    add('rise',.006*breath);add('squash',.011*breath)
    add('outA',.034*chest);add('outB',.034*chest)
    add('nod',-.013*chest);add('lean',-.012*breath)
    // Weight goes from one hip to the other every few seconds and stays.
    settle-=dt
    if(settle<0){shift=(shift>0?-1:1)*(.55+.45*chance(seed,++shifts+.1));settle=3.4+4.2*chance(seed,shifts)}
    const hip=shift*(1-smooth(pace,.1,.6))*(fly?.3:1)
    add('sway',.026*hip);add('tilt',.034*hip);add('cock',-.04*hip+.03*wander(t*.43,seed+3)*(1-.4*care));add('twist',.045*wander(t*.31,seed+5)+.03*hip)
    add('nod',.036*wander(t*.52,seed+7))
    add('raiseA',.07*wander(t*.6,seed+11));add('raiseB',.05*wander(t*.55,seed+13));add('bendA',.09+.08*wander(t*.7,seed+17));add('bendB',.09+.08*wander(t*.66,seed+19))
    // Ears listen on their own. Each flicks when it feels like it.
    for(const [k,name] of ears){
      const n=Math.floor(t/1.9+k*.5),u=t/1.9+k*.5-n
      add(name,.04*wander(t*.8,seed+23+k)-.07*care)
      if(chance(seed+k*7,n)<.34)add(name,.34*smooth(u,.1,.14)*(1-smooth(u,.16,.3)))
    }
    add('tail',.26*Math.sin(t*1.55+seed)+.16*wander(t*.7,seed+29)+(care>.5?.1*Math.sin(t*5.2):0))
    add('curl',.12*wander(t*.6,seed+31))
    add('smile',.25+.45*care)
    add('browA',.004*breath+.008*care);add('browB',.004*breath+.008*care)
    add('pupil',.14*wander(t*.4,seed+37)+.24*care)

    // --- the festival has one tempo, and everyone in earshot shares it
    festive=damp(festive,see.dance&&!talking&&!act&&pace<.3?1:0,3.2,dt)
    if(festive>.004){
      const beat=see.clock*1.86*Math.PI,bounce=Math.abs(Math.sin(beat)),side=Math.sin(beat),turn=Math.sin(beat*.25)
      add('rise',festive*(.055*bounce-.018));add('squash',festive*(.055*bounce-.03));add('sway',festive*.06*side);add('tilt',festive*.1*side)
      add('twist',festive*.24*turn);add('cock',-festive*.15*Math.sin(beat-.5));add('nod',festive*.09*Math.cos(beat*2))
      const swap=Math.sin(beat*.25)>0?1:0
      add('raiseA',festive*(1.5*swap+.5+.34*Math.sin(beat)));add('raiseB',festive*(1.0*(1-swap)+.3-.34*Math.sin(beat)))
      add('outA',festive*(.5+.22*Math.cos(beat)));add('outB',festive*(.5-.22*Math.cos(beat)))
      add('bendA',festive*(.5+.3*Math.sin(beat-.7)));add('bendB',festive*(.5-.3*Math.sin(beat-.7)));add('wagA',festive*.3*Math.sin(beat-1));add('wagB',-festive*.3*Math.sin(beat-1))
      add('tail',festive*.5*Math.sin(beat-.9));add('smile',festive);add('joy',festive*.95*smooth(Math.sin(beat*.125+seed),.5,.7))
      add('earA',festive*.2*Math.sin(beat*2-.8));add('earB',festive*.2*Math.sin(beat*2-.8));add('wings',festive*.6);add('tapA',festive*.4*Math.max(0,side));add('tapB',festive*.4*Math.max(0,-side))
    }

    // --- speaking and hearing
    let open=0,round=0
    if(speaking){
      open=said.open;round=said.round
      add('nod',.075*said.stress-.02);add('browA',.012*said.stress);add('browB',.012*said.stress);add('squash',.012*said.stress)
      add('look',.05*Math.sin(voice*1.7+seed));add('cock',.05*Math.sin(voice*1.13+seed)+(said.asks?.16:0));add('twist',.05*Math.sin(voice*.94+seed))
      if(said.asks){add('browA',.024);add('browB',.024);add('nod',-.07)}
      add('smile',.3)
    }else if(talking){add('cock',.055);add('nod',.02);add('smile',.4)}

    // --- the eyes arrive first, then the head, and the feet if they must
    held-=dt
    if(held<0||fresh){
      const n=++count*.618,bored=chance(seed,n+.2),oldX=fixX
      if(near||talking){
        // Read a face: one eye, the other, the mouth. Now and then a thought
        // pulls the eyes away, more often in the middle of a sentence.
        const away=bored<(speaking?.2:portrait?.09:.16)
        fixX=away?(chance(seed,n)<.5?-1:1)*(.2+.2*chance(seed,n+.4)):.07*(chance(seed,n)-.5)
        fixY=away?.16*(chance(seed,n+.6)-.35):.05*(chance(seed,n+.6)-.6)
        held=away?.35+.5*chance(seed,n+.8):.55+1.7*chance(seed,n+.8)
      }else{
        fixX=1.3*(chance(seed,n)-.5);fixY=.34*(chance(seed,n+.6)-.55)
        held=.8+2.6*chance(seed,n+.8)
      }
      if(Math.abs(fixX-oldX)>.34&&!fresh)startled=0
    }
    startled+=dt
    const follow=(near||talking)&&(Math.abs(yaw)<2.1)?1:0
    look=damp(look,follow,follow?7:4,dt);seen=damp(seen,follow,follow?26:9,dt)
    const aimX=clamp(fixX+look*yaw,-1.5,1.5),aimY=fixY+look*pitch
    const sightX=clamp(fixX+seen*yaw,-1.5,1.5),sightY=fixY+seen*pitch
    add('look',clamp(aimX*(.7+.1*look),-.98,.98));add('nod',-clamp(aimY*.62,-.42,.36))
    // The chest gives the neck a hand with a long turn.
    add('twist',clamp(aimX*.22,-.26,.26))

    const x=springs.step(goal,dt,fresh)
    const headX=x[at.look]+x[at.twist],headY=-x[at.nod]-x[at.lean]*.7
    const eyeX=clamp(sightX-headX,-.46,.46),eyeY=clamp(sightY-headY,-.34,.34)
    pose.gazeX=fresh?eyeX:damp(pose.gazeX,eyeX,46,dt);pose.gazeY=fresh?eyeY:damp(pose.gazeY,eyeY,46,dt)
    pose.blink=Math.max(blinking(time,seed),lid(startled))
    pose.open=fresh?open:damp(pose.open,open,34,dt);pose.round=damp(pose.round,round,20,dt)
    ready=true;carried=carry
    return pose
  }
  // Ask for one scene by name, whatever else was going on.
  step.cue=start
  return step
}
const ears=[[0,'earA'],[1,'earB']]

// Paws that stay where they are put. Both the pace and the turn come from how
// the root really moved, so nothing that carries a resident has to say so.
// Lengths are in units of the model.
const home=.063,hipWidth=.18
export function footwork(){
  const feet=[-1,1].map(s=>({s,wx:0,wz:0,wy:0,fromX:0,fromZ:0,fromY:0,fromPitch:0,round:0,swing:-1,x:s*hipWidth,z:home,yaw:0,lift:0,pitch:0,heel:0}))
  const gait={feet,pace:0,turn:0,ahead:0,side:0,bob:0,roll:0,stride:0,push:0,lively:0,landed:0}
  let px=0,pz=0,py=0,vx=0,vz=0,ready=false,next=0,stepTime=.24
  function rest(f,x,z,yaw,size,sn,cs){
    f.wx=x+size*(cs*f.s*hipWidth+sn*home)
    f.wz=z+size*(cs*home-sn*f.s*hipWidth)
    f.wy=yaw+f.s*.05
  }
  return Object.assign((dt,x,z,yaw,size)=>{
    const sn=Math.sin(yaw),cs=Math.cos(yaw)
    const jump=Math.sqrt((x-px)*(x-px)+(z-pz)*(z-pz))
    if(!ready||jump>.9||dt>.25){
      for(const f of feet){rest(f,x,z,yaw,size,sn,cs);f.swing=-1;f.lift=f.pitch=f.heel=0}
      vx=vz=gait.pace=gait.turn=gait.bob=gait.roll=gait.stride=gait.push=gait.lively=0
      px=x;pz=z;py=yaw;ready=true
    }
    if(dt>1e-6){
      const was=gait.pace
      vx=damp(vx,(x-px)/dt,16,dt);vz=damp(vz,(z-pz)/dt,16,dt)
      gait.turn=damp(gait.turn,between(py,yaw)/dt,12,dt)
      gait.pace=Math.sqrt(vx*vx+vz*vz)/size
      gait.push=damp(gait.push,clamp((gait.pace-was)/dt,-6,6),9,dt)
    }
    px=x;pz=z;py=yaw
    const pace=gait.pace,moving=pace>.14
    gait.ahead=(sn*vx+cs*vz)/size;gait.side=(cs*vx-sn*vz)/size
    // How lately it was going somewhere. A last step comes down softly, and
    // someone who only turns on the spot keeps both paws on the floor.
    gait.lively=moving?Math.min(1,gait.lively+dt*8):Math.max(0,gait.lively-dt*3.4)
    stepTime=clamp(.3-.075*pace,.15,.27)
    const reach=moving?.5*stepTime:0
    let worst=null,most=0
    gait.landed=0
    for(const f of feet){
      goal.s=f.s
      rest(goal,x,z,yaw,size,sn,cs)
      const dx=goal.wx-f.wx,dz=goal.wz-f.wz,off=Math.sqrt(dx*dx+dz*dz)/size,twist=between(f.wy,goal.wy)
      if(f.swing>=0){
        f.swing+=dt/stepTime
        const w=Math.min(1,f.swing),left=(1-w)*stepTime
        const e=w*w*(3-2*w)
        const tx=goal.wx+vx*(left+reach),tz=goal.wz+vz*(left+reach)
        f.wx=f.fromX+(tx-f.fromX)*e;f.wz=f.fromZ+(tz-f.fromZ)*e
        // Somebody who spins right round aims past half a turn. Keep counting,
        // or the paw would go back the other way, and never far from the body.
        const ahead=gait.turn*left,aim=between(f.fromY,goal.wy+ahead)
        f.round=aim+2*Math.PI*Math.round((f.round-aim)/(2*Math.PI))
        f.wy=f.fromY+f.round-ahead-clamp(f.round*(1-e)-ahead,-.8,.8)
        const high=gait.lively*(.052+.045*Math.min(1.8,pace))
        f.lift=high*Math.sin(Math.PI*w)**.8
        // Peel off heel first, reach with the toes up, then slap down flat.
        f.pitch=gait.lively*Math.min(1,pace*1.4)*(.62*smooth(w,0,.12)*(1-smooth(w,.2,.56))-.4*smooth(w,.5,.78)*(1-smooth(w,.9,1)))+f.fromPitch*(1-smooth(w,0,.12))
        if(w>=1){f.swing=-1;f.lift=0;f.pitch=0;next=-f.s;gait.landed=f.s}
      }else{
        // Late in the stance the heel comes up and the weight rolls forward.
        const behind=moving?clamp(((goal.wx-f.wx)*vx+(goal.wz-f.wz)*vz)/(size*size*Math.max(.2,pace)),0,.24):0
        f.pitch=damp(f.pitch,gait.lively*1.9*Math.max(0,behind-.035),30,dt)
        // Never let a paw be left behind by something faster than its legs.
        if(off>.21){const pull=1-.21/off;f.wx+=dx*pull;f.wz+=dz*pull}
        if(Math.abs(twist)>.72)f.wy+=twist-Math.sign(twist)*.72
        const need=Math.max(off/(moving?Math.max(.05,.46*pace*stepTime):.045),Math.abs(twist)/.42)+(f.s===next?.12:0)
        if(need>most){most=need;worst=f}
      }
      const rx=(f.wx-x)/size,rz=(f.wz-z)/size
      f.x=cs*rx-sn*rz;f.z=sn*rx+cs*rz;f.yaw=between(yaw,f.wy)
    }
    if(worst&&most>1&&feet[0].swing<0&&feet[1].swing<0){
      worst.swing=0;worst.fromX=worst.wx;worst.fromZ=worst.wz;worst.fromY=worst.wy
      worst.fromPitch=worst.pitch;worst.round=between(worst.wy,yaw)
    }
    const up=feet[0].swing>=0?feet[0]:feet[1].swing>=0?feet[1]:null
    const arc=up?Math.sin(Math.PI*Math.min(1,up.swing)):0,stir=gait.lively*Math.min(1,.35+pace*.75)
    gait.bob=stir*arc;gait.roll=up?-up.s*stir*arc:0
    gait.stride=damp(gait.stride,clamp((feet[1].z-feet[0].z)/.3,-1,1)*stir,26,dt)
    return gait
  },{gait,reset(){ready=false}})
}
const goal={s:1,wx:0,wz:0,wy:0}

// The lowest point of the sole for a paw tipped by some angle, so that a heel
// can lift while the toes keep the ground.
const sole=[[-.168,.006],[-.131,-.066],[-.067,-.097],[.016,-.104],[.104,-.094],[.174,-.077],[.207,-.053],[.222,-.014]]
export function clearance(pitch){
  const c=Math.cos(pitch),s=Math.sin(pitch)
  let low=0
  for(let i=0;i<sole.length;i++)low=Math.max(low,sole[i][0]*s-sole[i][1]*c)
  return low
}

// Whatever hangs from a moving joint is late. This follows one point through
// the world and reports how far behind it a soft thing would be.
export function straggler(rate,drag,most){
  const point=springPoint(rate,drag),lag={x:0,y:0,z:0}
  let ready=false
  return Object.assign((dt,p,reset=false)=>{
    if(!ready||reset||point.value.distanceToSquared(p)>1){point(p,0,true);ready=true}
    else if(dt>0)point(p,dt)
    lag.x=clamp(point.value.x-p.x,-most,most);lag.y=clamp(point.value.y-p.y,-most,most);lag.z=clamp(point.value.z-p.z,-most,most)
    return lag
  },{lag})
}

// A walk with somewhere to be: along the same loop as ever, but at the pace of
// a stroll, slowing for the bends and stopping to look at things. `a` and `b`
// are half the length and width of a loop that lies along the axes. One that
// lies across them gives both half ways as `along` and `across`.
//
// Nobody walks through Nyx either. Whoever meets him stops, waits for a while
// and turns back, and hops out of his way along its own loop if he keeps on
// coming, since only the loop is known to be free of lamps and shop fronts.
const polite=1.45,close=.95
export function stroll({x,z,a=0,b=0,along=[a,0],across=[0,b],start=x,seed}){
  const [ax,az]=along,[bx,bz]=across,long=Math.hypot(ax,az),wide=Math.hypot(bx,bz)
  let phase=start,speed=0,left=5+4*chance(seed,0),n=0,resting=false,way=1,patience=0
  const place={x:0,z:0,heading:0,resting:false,met:false}
  function put(){
    const s=Math.sin(phase),c=Math.cos(phase)
    place.x=x+ax*s+bx*c;place.z=z+az*s+bz*c;place.resting=resting
    place.heading=Math.atan2(way*(ax*c-bx*s),way*(az*c-bz*s))
  }
  put()
  // `y` is where the walker stands. Nyx on the roof above is in nobody's way.
  return Object.assign((dt,busy,visitor=null,y=visitor?.p.y)=>{
    if(!busy)left-=dt
    if(left<0){
      n++;resting=!resting
      left=resting?3.2+3.4*chance(seed,n):6+7*chance(seed,n)
    }
    const s=Math.sin(phase),c=Math.cos(phase),fx=ax*c-bx*s,fz=az*c-bz*s,run=Math.hypot(fx,fz)
    // Ease off where the path bends hardest, at the narrow ends of the loop.
    const top=.62+.42*smooth(run,Math.min(long,wide)*.9,Math.max(long,wide)*.8)
    let goal=busy||resting?0:top*way,rate=busy?9:3.4
    place.met=false
    if(visitor&&!busy&&Math.abs(visitor.p.y-y)<1.7){
      const {p,vel}=visitor,fast=vel?vel.x*vel.x+vel.z*vel.z:0
      let dx=p.x-place.x,dz=p.z-place.z
      // One who runs counts from where he will come closest in half a second.
      const soon=fast>1?clamp(-(dx*vel.x+dz*vel.z)/fast,0,.5):0
      if(soon){dx+=vel.x*soon;dz+=vel.z*soon}
      const gap=Math.hypot(dx,dz)
      if(gap<polite){
        const toward=dx*fx+dz*fz
        if(goal*toward>0){goal*=smooth(gap,close,polite);place.met=true}
        if(gap<close){
          const hop=2.6*(1-smooth(gap,.5,close))
          goal+=toward>0?-hop:hop;rate=9
          if(hop>.4)place.met=true
        }
      }
      patience=place.met?patience+dt:0
      if(patience>3.4){way=-way;patience=0}
    }
    speed=damp(speed,goal,rate,dt)
    phase+=dt*speed/Math.max(.35,run)
    put()
    return place
  },{place})
}
