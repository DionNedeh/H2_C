import {random} from './art.js'
import {spring} from './springs.js'

// Nyx's small performances: what he does while he waits, how he talks and how
// he celebrates. Each is a handful of curves laid over the pose underneath,
// written as [time, value, time, value …] and starting and ending at nothing.
// The springs of the pose carry the rest, so an act can be dropped at any
// moment and the body simply flows on.
//   R, L  arms      r, l  legs      cue  face, ears and tail
// hx, hy and hz place a wrist in front of the ribs, from the bottom of the
// breastbone. They only count while `hold` has the arm.

// Smooth curve through the keys, flat at every peak so nothing overshoots
// what was drawn.
export function curve(keys){
  const n=keys.length/2,t=[],v=[],d=[]
  for(let i=0;i<n;i++){t.push(keys[2*i]);v.push(keys[2*i+1])}
  for(let i=0;i<n;i++){
    if(!i||i===n-1){d.push(0);continue}
    const a=(v[i]-v[i-1])/(t[i]-t[i-1]),b=(v[i+1]-v[i])/(t[i+1]-t[i])
    const wa=t[i+1]-t[i],wb=t[i]-t[i-1]
    // The harmonic mean keeps a rise from turning back on itself.
    d.push(a*b<=0?0:3*(wa+wb)/((2*wa+wb)/a+(wa+2*wb)/b))
  }
  return x=>{
    if(x<=t[0])return v[0]
    if(x>=t[n-1])return v[n-1]
    let i=1
    while(x>t[i])i++
    const h=t[i]-t[i-1],f=(x-t[i-1])/h,g=1-f
    return v[i-1]*g*g*(1+2*f)+v[i]*f*f*(3-2*f)+h*f*g*(d[i-1]*g-d[i]*f)
  }
}
// Beats at regular times: up to each value and back to nothing.
const beats=(from,step,...sizes)=>[from,0,...sizes.flatMap((v,i)=>[from+step*(i+.5),v,from+step*(i+1),0])]

// Where a hanging wrist already is, so that a hold starts from there.
const wrist={hx:.4,hy:-.15,hz:.06}

const idle={
  // Finds Luna wherever she is hovering, smiles and gives her a nod.
  luna:{length:3.9,play:{
    'cue.gazeX':[0,0,.2,.2,.7,0],'cue.luna':[.12,0,.75,1,2.8,1,3.6,0],'cue.smile':[.45,0,1,1,2.9,.9,3.9,0],
    'look.roll':[.7,0,1.25,.17,2.4,.13,3.2,0],'look.pitch':[.2,0,.45,.07,1.05,-.03,1.5,0,1.72,.15,1.95,-.05,2.2,0],
    'ribs.roll':[.4,0,1.2,.1,2.6,.08,3.4,0],'ribs.pitch':[.2,0,.5,.05,1.1,-.05,2.6,-.03,3.3,0],
    'hips.x':[.3,0,1.05,-.04,2.7,-.035,3.5,0],'hips.roll':[.3,0,1.05,-.08,2.7,-.07,3.5,0],
    'hips.y':[.3,0,.55,-.02,1.1,.004,1.7,-.012,2.1,0],
    // Two fingers up by way of hello.
    'L.swing':[.55,0,.8,-.1,1.25,.55,2.3,.5,3,0],'L.flex':[.55,0,.85,.3,1.25,1.75,2.3,1.65,3,0],'L.out':[.6,0,1.25,.4,2.3,.36,3,0],
    'L.palm':[.7,0,1.25,.7,2.3,.7,3,0],'L.tilt':[1.1,0,1.35,.32,1.62,-.3,1.9,.28,2.15,-.12,2.5,0],'L.curl':[.7,0,1.2,-.3,2.3,-.25,3,0],
    'L.lift':[.8,0,1.25,.03,2.4,.02,3,0],'R.lift':[.8,0,1.25,.014,2.4,.01,3,0],
    'cue.perk':[.3,0,.8,.7,2.6,.5,3.4,0],'cue.wag':[1,0,1.5,.8,2.9,.6,3.8,0]}},
  // A tug at one cuff, then at the other.
  cuffs:{length:4.6,play:{
    'look.pitch':[.1,0,.6,.34,2.1,.3,2.5,.36,3.7,.3,4.3,0],'look.yaw':[.2,0,.8,.12,2,.1,2.7,-.14,3.7,-.1,4.4,0],
    'ribs.pitch':[.1,0,.7,.07,3.7,.06,4.4,0],
    'ribs.yaw':[.3,0,.9,.07,1.2,-.03,1.5,.07,1.8,-.02,2.6,-.08,2.95,.03,3.2,-.08,3.5,.02,4.3,0],
    'L.hold':[.15,0,.7,1,3.7,1,4.4,0],'R.hold':[.15,0,.7,1,3.7,1,4.4,0],
    'L.hx':[0,.4,.7,.1,1.05,.06,1.25,.12,1.5,.06,1.7,.13,2.4,.05,2.8,.09,3,.02,3.25,.09,3.45,.01,3.7,.04,4.5,.4],
    'L.hy':[0,-.15,.7,-.02,1.9,0,2.5,.05,3.5,.04,4.5,-.15],'L.hz':[0,.06,.7,.35,1.9,.35,2.5,.41,3.5,.41,4.5,.06],
    'R.hx':[0,-.4,.7,-.02,1.05,.03,1.25,-.06,1.5,.03,1.7,-.07,2.4,-.1,2.8,-.05,3,-.12,3.25,-.05,3.45,-.13,3.7,-.1,4.5,-.4],
    'R.hy':[0,-.15,.7,.04,1.9,.04,2.5,-.02,3.5,0,4.5,-.15],'R.hz':[0,.06,.7,.41,1.9,.41,2.5,.35,3.5,.35,4.5,.06],
    'R.curl':[.6,0,.95,.7,1.8,.6,2.3,0],'L.curl':[2.3,0,2.7,.7,3.5,.6,4,0],
    'R.palm':[.3,0,.8,.5,3.6,.4,4.3,0],'L.palm':[.3,0,.8,.4,3.6,.5,4.3,0],
    'L.lift':[1,0,1.25,.02,1.5,0,1.7,.02,2,0],'R.lift':[2.75,0,3,.02,3.25,0,3.45,.02,3.8,0]}},
  // Rolls one shoulder, then the other, and lets the neck follow round.
  shoulders:{length:3.8,play:{
    'R.lift':[.1,0,.5,.085,1.02,-.02,1.4,0],'L.lift':[1,0,1.45,.085,2,-.02,2.4,0],
    'R.swing':[.1,0,.38,.34,.88,-.52,1.45,0],'L.swing':[1,0,1.33,.34,1.83,-.52,2.45,0],
    'R.out':[.1,0,.6,.42,1.15,.1,1.6,0],'L.out':[1,0,1.55,.42,2.1,.1,2.5,0],
    'R.flex':[.1,0,.5,.7,1.05,.15,1.5,0],'L.flex':[1,0,1.45,.7,2,.15,2.45,0],
    'ribs.yaw':[.1,0,.45,.16,1.05,-.17,1.45,-.2,1.95,.17,2.6,0],'ribs.roll':[.1,0,.55,.13,1.05,-.03,1.5,-.14,2,.03,2.5,0],
    'hips.roll':[.1,0,.6,-.06,1.1,.02,1.55,.06,2.1,-.02,2.6,0],'hips.x':[.1,0,.6,.03,1.55,-.03,2.4,0],
    'ribs.pitch':[1.9,0,2.3,-.11,2.9,0],
    'look.roll':[.3,0,.8,-.16,1.6,.2,2.3,.26,2.75,-.16,3.4,0],'look.pitch':[1.9,0,2.35,.28,2.8,-.14,3.5,0],
    'look.yaw':[1.9,0,2.3,.2,2.8,-.18,3.5,0],'cue.sleepy':[2,0,2.4,.6,2.8,.5,3.2,0],'cue.smile':[2.8,0,3.1,.3,3.8,0]}},
  // Right up on his toes with both paws over his head, a tremble at the top,
  // and down with a bump.
  stretch:{length:4.6,play:{
    'hips.y':[0,0,.4,-.055,.85,.012,2.6,.012,2.85,-.06,3.15,.012,3.5,0],
    'hips.stretch':[.4,-.01,.95,.035,2.5,.04,2.85,-.03,3.2,.008,3.6,0],
    'hips.pitch':[0,0,.4,.07,.95,-.05,2.5,-.06,2.9,.07,3.3,0],
    'ribs.pitch':[0,0,.4,.17,1,-.2,2.45,-.26,2.9,.17,3.3,-.03,3.7,0],
    'ribs.roll':[1.1,0,1.55,.09,2.1,-.09,2.5,0],
    'look.pitch':[0,0,.4,.2,1.05,-.32,2.4,-.36,2.95,.17,3.4,-.04,3.8,0],
    'look.roll':[1.1,0,1.6,.07,2.15,-.07,2.6,0],
    'r.heel':[.45,0,.95,.72,2.45,.8,2.75,0],'l.heel':[.45,0,.95,.72,2.45,.8,2.75,0],
    'R.swing':[0,0,.42,-.42,1.15,2.72,2.4,2.86,3,-.2,3.4,.06,3.8,0],
    'L.swing':[0,0,.46,-.42,1.22,2.72,2.4,2.86,3.03,-.2,3.44,.06,3.84,0],
    'R.out':[.1,0,.7,.55,1.2,.2,2.4,.16,2.75,.7,3.15,.08,3.7,0],'L.out':[.1,0,.72,.55,1.24,.2,2.4,.16,2.75,.7,3.18,.08,3.7,0],
    'R.flex':[0,0,.45,.6,1.2,-.05,2.4,-.25,2.8,.35,3.3,0],'L.flex':[0,0,.48,.6,1.24,.1,2.4,-.2,2.8,.35,3.3,0],
    'R.lift':[.4,0,1.1,.05,2.4,.055,2.9,-.01,3.3,0],'L.lift':[.4,0,1.1,.05,2.4,.055,2.9,-.01,3.3,0],
    'R.curl':[.8,0,1.3,-.35,2.3,-.4,2.8,0],'L.curl':[.8,0,1.3,-.35,2.3,-.4,2.8,0],
    'R.splay':[.8,0,1.4,.2,2.4,.2,2.9,0],'L.splay':[.8,0,1.4,.2,2.4,.2,2.9,0],
    'cue.sleepy':[.6,0,1.2,.75,2.4,.85,2.8,0],'cue.droop':[.7,0,1.3,.6,2.4,.6,2.8,0],'cue.smile':[2.7,0,3.2,.5,4,.3,4.6,0]}},
  // Brushes a lapel, flicks the last speck away and dusts the other hip.
  dust:{length:4.4,play:{
    'look.pitch':[.1,0,.55,.36,1.9,.3,2.5,.42,3.4,.3,4,0],'look.yaw':[.1,0,.6,.24,1.7,.16,2.5,-.3,3.3,-.2,4,0],
    'ribs.yaw':[.1,0,.6,.08,1.8,.04,2.5,-.12,3.3,-.08,3.9,0],'ribs.pitch':[.1,0,.6,.06,2.6,.09,3.8,0],
    'ribs.roll':[2.2,0,2.7,-.06,3.4,-.05,3.9,0],
    'R.hold':[.15,0,.6,1,1.75,1,2.3,0],
    'R.hx':[0,-.4,.6,.02,.85,.1,1.05,.03,1.3,.11,1.5,.06,1.75,.2,2.3,-.4],
    'R.hy':[0,-.15,.6,.34,.85,.2,1.05,.34,1.3,.17,1.5,.24,1.75,.3,2.3,-.15],
    'R.hz':[0,.06,.6,.31,.85,.3,1.05,.32,1.3,.29,1.5,.32,1.75,.4,2.3,.06],
    'R.bend':[.6,0,.85,.4,1.05,-.4,1.3,.4,1.5,-.5,1.75,.7,2.1,0],'R.palm':[.2,0,.6,.4,1.7,.2,2.2,0],
    'L.swing':[2.1,0,2.5,.1,2.7,-.12,2.9,.12,3.1,-.14,3.3,.08,3.7,0],
    'L.out':[2.1,0,2.4,.2,2.6,.02,2.8,.22,3,0,3.2,.2,3.7,0],
    'L.flex':[2.1,0,2.5,.3,2.7,.12,2.9,.32,3.1,.1,3.7,0],'L.bend':[2.3,0,2.5,-.5,2.7,.5,2.9,-.5,3.1,.5,3.5,0],
    'hips.roll':[2.1,0,2.6,.05,3.3,.04,3.9,0],'cue.smile':[3.2,0,3.6,.35,4.4,0]}},
  // Something crosses the sky, slowly, from one side to the other.
  sky:{length:5.2,play:{
    'cue.gazeX':[0,0,.2,.8,1,.3,3,-.6,3.8,0],'cue.gazeY':[0,0,.25,.7,3.4,.6,4.4,0],
    'cue.perk':[.05,0,.3,1,3.6,.8,4.6,0],'cue.wonder':[.2,0,.8,.75,3.6,.6,4.6,0],'cue.up':[.3,0,1,.15,3.5,.13,4.6,0],
    'look.yaw':[.1,0,.3,-.06,.95,.62,1.5,.66,3.3,-.62,3.8,-.58,4.7,0],
    'look.pitch':[.2,0,.95,-.26,2.3,-.36,3.4,-.24,4.6,0],'look.roll':[.4,0,1.2,-.1,3.3,.12,4.4,0],
    'ribs.yaw':[.3,0,1.25,.24,1.8,.26,3.6,-.24,4.1,-.2,5,0],'ribs.pitch':[.3,0,1.3,-.1,3.4,-.1,4.6,0],
    'hips.yaw':[.5,0,1.5,.1,3.8,-.1,5,0],'hips.x':[.5,0,1.5,-.02,3.8,.02,5,0],
    'R.out':[.5,0,1.4,.08,3.6,.05,4.8,0],'L.swing':[.6,0,1.7,.12,3.4,.2,4.6,0],'L.flex':[.6,0,1.7,.2,3.4,.3,4.6,0],
    'cue.smile':[2,0,3,.5,4.4,.3,5.2,0]}},
  // One paw on the hip, the other foot keeping count.
  tap:{length:4.2,play:{
    'hips.x':[0,0,.2,-.02,.6,.07,3.4,.07,4,0],'hips.roll':[0,0,.2,-.02,.6,.13,3.4,.13,4,0],'ribs.roll':[.1,0,.7,-.17,3.4,-.16,4.1,0],
    'hips.y':[0,0,.3,-.025,.7,-.01,3.4,-.01,4,0],'ribs.yaw':[.1,0,.7,-.13,1.7,-.12,2.2,.1,3.2,.08,4,0],
    'R.hold':[.1,0,.65,1,3.3,1,3.95,0],'R.hx':[0,-.4,.35,-.52,.7,-.31,3.3,-.31,3.6,-.47,4.1,-.4],
    'R.hy':[0,-.15,.35,-.02,.7,.05,3.3,.05,4.1,-.15],'R.hz':[0,.06,.35,.16,.7,.06,3.3,.06,4.1,.06],
    'R.bend':[.4,0,.8,.6,3.2,.6,3.8,0],'R.lift':[.3,0,.8,.03,3.2,.03,3.8,0],'r.fore':[.2,0,.6,.07,3.3,.07,3.8,0],
    'r.toe':[.8,0,...[0,1,2,3,4,5].flatMap(i=>[.98+.36*i,.5,1.16+.36*i,0])],
    'ribs.pitch':beats(.8,.36,.03,.03,.03,.03,.03,.03),'L.curl':beats(.8,.36,.4,.4,.4,.4,.4,.4),
    'look.yaw':[.3,0,.8,-.4,1.6,-.36,2.1,.42,3,.36,3.7,0],'look.roll':[.3,0,.9,.14,1.6,.12,2.2,-.1,3.2,0],
    'look.pitch':[1.6,0,1.85,.09,2.15,0],'cue.gazeX':[.2,0,.5,-.5,1.6,-.4,1.85,.5,3,.3,3.6,0],
    'cue.effort':[.4,0,1,.25,3,.2,3.6,0]}},
  // Is it still there? Over one shoulder, then the other.
  tail:{length:4.8,play:{
    'cue.gazeX':[0,0,.25,1,1.6,.9,2.1,-1,3.4,-.9,4.1,0],'cue.gazeY':[.2,0,.7,-.45,3.4,-.45,4.1,0],
    'look.yaw':[.1,0,.28,-.08,.85,1.2,1.7,1.28,2.5,-1.16,3.4,-1.24,4.4,0],'look.pitch':[.2,0,.8,.22,1.3,.16,1.9,-.04,2.5,.22,3.3,.18,4.2,0],
    'look.roll':[.2,0,.9,.12,1.8,.05,2.5,-.13,3.4,-.08,4.2,0],
    'ribs.yaw':[.2,0,.95,.44,1.75,.42,2.6,-.44,3.4,-.42,4.4,0],'hips.yaw':[.3,0,1.05,.2,1.8,.18,2.7,-.2,3.4,-.18,4.4,0],
    'ribs.pitch':[.2,0,1,-.05,3.4,-.05,4.4,0],'hips.x':[.3,0,1,-.028,1.8,-.02,2.7,.03,3.4,.02,4.3,0],
    'L.out':[.3,0,.95,.3,1.7,.25,2.4,0],'R.out':[2,0,2.6,.3,3.4,.25,4.1,0],'L.lift':[.3,0,.9,.02,1.8,0],'R.lift':[2.1,0,2.6,.02,3.5,0],
    'cue.wag':[.7,0,1.1,1,3.5,1,4.4,0],'cue.smile':[1.1,0,1.6,.4,2.6,.8,3.8,.5,4.8,0],'cue.perk':[.2,0,.7,.4,3.4,.4,4.2,0]}},
  // Rocks onto his toes and drops, a little less each time.
  bounce:{length:3.3,play:{
    'hips.y':[0,0,.25,-.03,.5,.008,.78,-.034,1.04,.01,1.32,-.036,1.58,.006,1.86,-.024,2.3,0],
    'hips.stretch':[0,0,.25,-.014,.5,.016,.78,-.016,1.04,.018,1.32,-.018,1.58,.012,1.86,-.01,2.3,0],
    'r.heel':[.25,0,.5,.5,.76,0,1.04,.58,1.3,0,1.58,.36,1.84,0],'l.heel':[.25,0,.5,.5,.76,0,1.04,.58,1.3,0,1.58,.36,1.84,0],
    'ribs.pitch':[0,0,.28,.07,.55,-.05,.83,.07,1.1,-.06,1.37,.08,1.64,-.04,1.95,.04,2.5,0],
    'look.pitch':[.05,0,.35,.08,.62,-.07,.9,.08,1.17,-.08,1.45,.08,1.7,-.05,2.05,.03,2.6,0],
    'R.swing':[0,0,.3,-.34,.62,.4,.95,-.34,1.25,.42,1.55,-.24,1.95,.12,2.5,0],'L.swing':[0,0,.3,-.34,.62,.4,.95,-.34,1.25,.42,1.55,-.24,1.95,.12,2.5,0],
    'R.out':[0,0,.55,.18,1.7,.14,2.3,0],'L.out':[0,0,.55,.18,1.7,.14,2.3,0],
    'R.flex':[0,0,.6,.5,.95,.1,1.25,.55,1.6,.15,2.3,0],'L.flex':[0,0,.6,.5,.95,.1,1.25,.55,1.6,.15,2.3,0],
    'cue.perk':[.1,0,.5,.6,2,.4,2.8,0],'cue.smile':[.5,0,1,.6,2.4,.5,3.3,0],'cue.wag':[.4,0,1,.7,2.3,.5,3.2,0]}},
  // Fills his chest with the night air, holds it, and lets it all go.
  breathe:{length:4.8,play:{
    'ribs.pitch':[0,0,.4,.05,1.6,-.17,2.3,-.18,3.2,.08,4,0],'hips.stretch':[.2,0,1.6,.022,2.3,.024,3.2,-.012,4,0],
    'look.pitch':[.1,0,.5,.07,1.7,-.27,2.5,-.28,3.4,.1,4.3,0],'look.roll':[.6,0,1.8,.06,2.6,.05,3.6,0],
    'R.lift':[.3,0,1.6,.04,2.3,.042,3.1,-.012,3.9,0],'L.lift':[.3,0,1.65,.04,2.3,.042,3.15,-.012,3.9,0],
    'R.out':[.3,0,1.7,.16,2.4,.17,3.3,0],'L.out':[.3,0,1.7,.16,2.4,.17,3.3,0],
    'R.palm':[.5,0,1.7,-.5,2.5,-.5,3.5,0],'L.palm':[.5,0,1.7,-.5,2.5,-.5,3.5,0],
    'cue.sleepy':[.6,0,1.5,.9,2.7,.9,3.3,0],'cue.smile':[1.4,0,2.2,.5,3.8,.4,4.8,0],'cue.droop':[1,0,1.8,.4,2.8,.4,3.6,0]}},
  // One ear has caught a sound. The head goes after it.
  listen:{length:2.9,play:{
    'cue.listen':[0,0,.3,1,1.9,1,2.5,0],'cue.perk':[0,0,.25,1,1.9,.8,2.6,0],'cue.gazeX':[.1,0,.4,.6,1.8,.5,2.4,0],
    'look.yaw':[.15,0,.32,-.05,.75,.42,1.9,.38,2.6,0],'look.roll':[.2,0,.8,-.17,1.9,-.14,2.6,0],'look.pitch':[.2,0,.75,-.07,1.9,-.05,2.6,0],
    'ribs.yaw':[.35,0,.95,.13,1.9,.12,2.7,0],'ribs.roll':[.35,0,.95,-.05,1.9,-.04,2.7,0],
    'cue.hush':[.1,0,.5,.8,1.8,.7,2.4,0],'cue.smile':[1.7,0,2.2,.25,2.9,0]}}
}
// Only after a long wait.
const yawn={length:5.4,play:{
  'ribs.pitch':[0,0,.5,.05,1.5,-.17,2.5,-.2,3.3,.12,4,0],'hips.stretch':[.3,0,1.6,.022,2.5,.025,3.3,-.014,4,0],
  'look.pitch':[0,0,.5,.12,1.6,-.24,2.5,-.27,3.4,.16,4,0],'look.roll':[.6,0,1.7,.12,2.6,.1,3.4,0],
  'look.yaw':[3.6,0,3.78,.12,3.98,-.12,4.18,.08,4.4,0],
  'cue.mouth':[.9,0,1.6,.95,2.5,1,3,0],'cue.sleepy':[.3,0,1.2,1,2.9,1,3.6,.4,4,0],'cue.droop':[.5,0,1.5,1,2.8,1,3.7,0],
  'R.hold':[.4,0,1.2,1,2.7,1,3.4,0],'R.hx':[0,-.4,.7,-.34,1.25,-.1,2.7,-.09,3.4,-.4],
  'R.hy':[0,-.15,.7,.16,1.25,.5,2.7,.53,3.4,-.15],'R.hz':[0,.06,.7,.36,1.25,.44,2.7,.43,3.4,.06],
  'R.palm':[.6,0,1.2,.4,2.7,.4,3.3,0],'R.curl':[.8,0,1.3,-.2,2.6,-.2,3.2,0],
  'L.lift':[.6,0,1.6,.04,2.5,.045,3.3,0],'L.swing':[.8,0,1.7,-.35,2.6,-.42,3.4,0],'L.out':[.8,0,1.7,.4,2.6,.45,3.4,0],
  'L.flex':[.8,0,1.7,.3,2.6,.1,3.4,0],'L.curl':[1,0,1.8,-.3,2.6,-.3,3.2,0],
  'r.heel':[1.2,0,2,.22,2.6,.24,3.2,0],'l.heel':[1.2,0,2,.22,2.6,.24,3.2,0],
  'cue.perk':[3.5,0,3.9,.9,4.8,0],'cue.wonder':[3.5,0,3.8,.5,4.6,0],'cue.smile':[4,0,4.4,.4,5.4,0]}}

// What his hands say while he talks. Short, with the stress early on.
const talk={
  offer:{length:2.3,play:{
    'L.swing':[0,0,.12,-.1,.42,.72,.8,.6,1.05,.74,1.6,.62,2.2,0],'L.flex':[0,0,.4,.95,.8,.75,1.05,1,1.6,.8,2.2,0],
    'L.out':[0,0,.45,.2,1.6,.16,2.2,0],'L.palm':[0,0,.45,-1.1,1.6,-1,2.2,0],'L.curl':[.1,0,.5,-.25,1.6,-.2,2.2,0],
    'ribs.yaw':[0,0,.45,-.09,1.6,-.07,2.2,0],'look.roll':[.1,0,.6,.09,1.6,.07,2.2,0],'look.pitch':beats(.2,.42,.07,.05,.03)}},
  shrug:{length:2.4,play:{
    'R.lift':[0,0,.12,-.01,.45,.058,1.2,.05,1.7,0],'L.lift':[0,0,.12,-.01,.42,.062,1.2,.054,1.7,0],
    'R.flex':[0,0,.45,1.05,1.3,.95,2.1,0],'L.flex':[0,0,.42,1.05,1.3,.95,2.1,0],'R.out':[0,0,.45,.3,1.3,.27,2.1,0],'L.out':[0,0,.42,.34,1.3,.3,2.1,0],
    'R.palm':[0,0,.45,-1.15,1.3,-1.1,2.1,0],'L.palm':[0,0,.42,-1.15,1.3,-1.1,2.1,0],'R.swing':[0,0,.5,.18,1.3,.14,2.1,0],'L.swing':[0,0,.5,.18,1.3,.14,2.1,0],
    'look.roll':[.1,0,.5,-.15,1.4,-.12,2,0],'look.pitch':[.1,0,.5,-.06,1.4,-.04,2,0],'cue.wonder':[.1,0,.5,.45,1.3,.3,1.9,0]}},
  heart:{length:2.5,play:{
    'R.hold':[0,0,.5,1,1.6,1,2.3,0],'R.hx':[0,-.4,.5,-.03,1.6,-.02,2.4,-.4],'R.hy':[0,-.15,.5,.26,.9,.24,1.6,.26,2.4,-.15],
    'R.hz':[0,.06,.3,.3,.55,.3,1.6,.3,2.4,.06],'R.palm':[0,0,.5,.3,1.6,.3,2.3,0],'R.curl':[.1,0,.5,-.2,1.6,-.15,2.2,0],
    'ribs.pitch':[.1,0,.55,.06,1.6,.05,2.2,0],'look.pitch':[.1,0,.55,.1,1.1,0,1.5,.06,2.1,0],'look.roll':[.2,0,.7,.1,1.6,.08,2.2,0],
    'cue.smile':[.2,0,.7,.4,1.8,.3,2.5,0]}},
  point:{length:2.2,play:{
    'R.swing':[0,0,.14,-.12,.42,.85,.85,.72,1.1,.92,1.5,.8,2.1,0],'R.flex':[0,0,.42,1.5,.85,1.25,1.1,1.6,1.5,1.45,2.1,0],
    'R.out':[0,0,.45,.12,1.5,.1,2.1,0],'R.palm':[.1,0,.5,-.35,1.5,-.3,2.1,0],'R.curl':[.1,0,.45,-.35,1.5,-.3,2.1,0],
    'ribs.yaw':[0,0,.45,.1,1.5,.08,2.1,0],'look.pitch':beats(.25,.42,.08,.06),'cue.gazeY':[.2,0,.5,.3,1.3,.2,1.8,0]}},
  toss:{length:2,play:{
    'L.swing':[0,0,.25,.42,.55,.2,.85,.52,1.2,.4,1.9,0],'L.flex':[0,0,.28,1.2,.6,.4,.9,.7,1.9,0],'L.out':[0,0,.3,-.05,.65,.62,1.2,.5,1.9,0],
    'L.palm':[0,0,.3,.3,.65,-.9,1.2,-.8,1.8,0],'L.bend':[.1,0,.35,.4,.65,-.55,1.1,0],
    'look.yaw':[.1,0,.6,.14,1.2,.1,1.8,0],'look.roll':[.1,0,.6,-.09,1.3,-.06,1.9,0],'ribs.yaw':[.1,0,.6,.1,1.3,.07,1.9,0]}}
}
const nods={
  nod:{length:1.1,play:{'look.pitch':[0,0,.12,-.035,.36,.17,.64,-.03,.95,0],'ribs.pitch':[.05,0,.4,.03,.8,0],'cue.smile':[.2,0,.5,.3,1.1,0]}},
  twice:{length:1.4,play:{'look.pitch':[0,0,.1,-.03,.3,.14,.52,.02,.74,.12,1,-.015,1.3,0],'cue.gazeY':[.1,0,.4,.2,1.2,0]}},
  tilt:{length:1.9,play:{'look.roll':[0,0,.45,.17,1.2,.15,1.8,0],'look.yaw':[0,0,.5,.05,1.2,.04,1.8,0],'cue.perk':[0,0,.35,.8,1.3,.5,1.9,0],'cue.wonder':[.1,0,.5,.4,1.3,.2,1.8,0]}}
}
// Good news, in four sizes. The feet leave the floor only in the last two.
const cheers={
  yes:{length:.9,play:{
    'look.pitch':[0,0,.12,-.05,.32,.15,.55,-.03,.85,0],'cue.smile':[0,0,.2,.9,.9,0],'cue.wag':[0,0,.3,.8,.9,0],'hips.y':beats(0,.4,-.02)}},
  pump:{length:1.6,play:{
    'R.swing':[0,0,.1,-.2,.3,2.15,.38,2.2,.58,.2,.76,.62,1.1,.5,1.55,0],'R.flex':[0,0,.1,.5,.3,.75,.38,.7,.58,1.95,.76,1.6,1.1,1.7,1.55,0],
    'R.out':[0,0,.3,.5,.4,.45,.58,.12,.8,.24,1.1,.18,1.55,0],'R.curl':[0,0,.16,1.1,1.2,1.1,1.55,0],'R.palm':[0,0,.3,-.2,1.2,-.1,1.5,0],
    'R.lift':[0,0,.32,.05,.58,-.02,.85,0],
    'L.flex':[0,0,.3,.35,.58,1.3,1.1,1,1.55,0],'L.swing':[0,0,.3,.45,.58,-.35,1.1,-.2,1.55,0],'L.out':[.1,0,.58,.38,1.1,.28,1.55,0],
    'L.curl':[.1,0,.4,.8,1.2,.8,1.5,0],
    'hips.y':[0,0,.1,-.05,.32,.02,.58,-.135,.82,.012,1.05,-.012,1.3,0],'hips.stretch':[0,0,.1,-.01,.33,.035,.58,-.03,.82,.012,1.2,0],
    'hips.pitch':[0,0,.32,-.06,.58,.1,.85,0],'hips.yaw':[0,0,.32,-.14,.58,.12,1.1,.06,1.5,0],
    'ribs.pitch':[0,0,.1,.08,.32,-.22,.58,.24,.85,-.04,1.2,0],'ribs.yaw':[0,0,.32,-.3,.58,.24,1.1,.14,1.55,0],'ribs.roll':[0,0,.32,.12,.58,-.1,1.1,-.05,1.5,0],
    'look.pitch':[0,0,.32,-.2,.6,.14,.85,-.06,1.2,0],'look.roll':[.4,0,.62,.1,1.1,.07,1.5,0],
    'r.heel':[.05,0,.31,.45,.54,0],'l.heel':[.05,0,.31,.45,.54,0],
    'cue.smile':[0,0,.3,1,1.3,.8,1.6,0],'cue.wag':[.1,0,.5,1,1.6,0],'cue.perk':[0,0,.2,.9,1.2,.5,1.6,0],'cue.effort':[.3,0,.55,.6,.9,0]}},
  hop:{length:1.7,play:{
    'hips.y':[0,0,.2,-.11,.38,.13,.47,.165,.56,.13,.72,-.09,.95,.012,1.2,0],
    'r.up':[.27,0,.38,.13,.47,.17,.56,.13,.66,0],'l.up':[.27,0,.38,.13,.47,.17,.56,.13,.66,0],
    'r.heel':[.2,0,.34,.8,.5,.75,.66,0],'l.heel':[.2,0,.34,.5,.5,.95,.66,0],'l.fore':[.27,0,.47,-.13,.66,0],
    'hips.stretch':[0,0,.2,-.03,.38,.045,.55,.01,.72,-.04,.95,.01,1.2,0],
    'ribs.pitch':[0,0,.2,.18,.45,-.24,.74,.16,1,-.04,1.3,0],'look.pitch':[0,0,.2,.12,.45,-.26,.76,.12,1,-.04,1.3,0],
    'R.swing':[0,0,.2,-.7,.47,2.5,.72,1.7,.95,2,1.6,0],'L.swing':[0,0,.2,-.7,.47,2.3,.72,1.5,.95,1.8,1.6,0],
    'R.out':[0,0,.2,.2,.47,.42,1,.4,1.6,0],'L.out':[0,0,.2,.2,.47,.5,1,.45,1.6,0],
    'R.flex':[0,0,.2,.8,.47,.3,.74,1.2,1,.9,1.6,0],'L.flex':[0,0,.2,.8,.47,.3,.74,1.2,1,.9,1.6,0],
    'R.curl':[0,0,.3,1.1,1.1,1,1.6,0],'L.curl':[0,0,.3,1.1,1.1,1,1.6,0],
    'cue.smile':[0,0,.25,1,1.3,1,1.7,0],'cue.wag':[.2,0,.6,1,1.7,0],'cue.perk':[0,0,.3,1,1.2,.6,1.7,0],'cue.wonder':[.1,0,.45,.6,1,0]}},
  jubilee:{length:3.1,play:{
    'hips.y':[0,0,.2,-.12,.38,.14,.48,.18,.58,.14,.74,-.1,.98,.12,1.07,.15,1.16,.12,1.32,-.08,1.6,.01,2,0],
    'r.up':[.28,0,.38,.14,.48,.185,.58,.14,.68,0,.88,0,.98,.12,1.07,.155,1.16,.12,1.26,0],'l.up':[.28,0,.38,.14,.48,.185,.58,.14,.68,0,.88,0,.98,.12,1.07,.155,1.16,.12,1.26,0],
    'r.heel':[.2,0,.36,.9,.5,.8,.68,0,.88,0,1,.6,1.26,0],'l.heel':[.2,0,.36,.6,.5,.95,.68,0,.88,0,1,.9,1.26,0],
    'l.fore':[.28,0,.48,-.14,.68,0],'r.fore':[.88,0,1.07,-.14,1.26,0],
    'hips.stretch':[0,0,.2,-.035,.4,.05,.58,.01,.74,-.045,.98,.045,1.16,.01,1.32,-.035,1.6,0],
    'ribs.pitch':[0,0,.2,.2,.47,-.26,.75,.12,1.06,-.24,1.34,.06,1.8,-.16,2.5,-.12,3,0],
    'ribs.roll':[.3,0,.5,.12,1.07,-.12,1.5,0],'ribs.yaw':[1.3,0,1.7,.12,2.1,-.12,2.5,.08,2.9,0],
    'look.pitch':[0,0,.2,.14,.47,-.28,.75,.08,1.06,-.26,1.8,-.22,2.5,-.18,3,0],'look.roll':[1.4,0,1.8,.12,2.3,-.1,2.9,0],
    'R.swing':[0,0,.2,-.8,.48,2.7,2.3,2.6,2.95,0],'L.swing':[0,0,.2,-.8,.48,2.6,2.3,2.5,2.95,0],
    'R.out':[0,0,.48,.45,1.2,.55,1.6,.25,2,.6,2.35,.35,2.95,0],'L.out':[0,0,.48,.5,1.2,.55,1.6,.6,2,.25,2.35,.45,2.95,0],
    'R.flex':[0,0,.2,.8,.48,.15,.75,.7,1.05,.1,2.2,.2,2.9,0],'L.flex':[0,0,.2,.8,.48,.15,.75,.7,1.05,.1,2.2,.2,2.9,0],
    'R.splay':[.2,0,.5,.2,2.3,.2,2.8,0],'L.splay':[.2,0,.5,.2,2.3,.2,2.8,0],
    'R.curl':[.2,0,.5,-.35,2.3,-.35,2.8,0],'L.curl':[.2,0,.5,-.35,2.3,-.35,2.8,0],
    'cue.smile':[0,0,.25,1,2.6,1,3.1,0],'cue.wag':[.2,0,.6,1,2.8,1,3.1,0],'cue.perk':[0,0,.3,1,2.2,.7,3,0],'cue.wonder':[.1,0,.5,.7,2,.5,2.8,0]}}
}

export const acts={...idle,yawn,...talk,...nods,...cheers}
export const idleActs=Object.keys(idle)
const sides={R:['arms',0],L:['arms',1],r:['legs',0],l:['legs',1]}

// Runs one act at a time over a pose. It decides what happens next from what
// is going on, and drops everything the moment he has something to do.
export function director(goal,seed=48271){
  const rnd=random(seed),sway=spring(3.1,.86),clips={}
  for(const name in acts){
    const {length,play}=acts[name]
    clips[name]={name,length,tracks:Object.entries(play).map(([path,keys])=>{
      const [who,key]=path.split('.'),side=sides[who]
      const part=side?goal[side[0]][side[1]]:goal[who]
      if(!(key in part))throw Error('No such joint: '+path)
      const rest=key in wrist?(key==='hx'?(who==='R'?-1:1):1)*wrist[key]:0
      return {part,key,rest,at:curve(keys)}
    })}
  }
  let act=null,time=0,deck=[],lastIdle='',pause=0,wait=0,lean=0,shift=0,yawnAt=41
  let line=0,wasTalking=false,nodAt=0,lastWord='',lastCheer=0
  const out={act:'',name:'',stance:0,shift:0,wait:0}
  const between=(a,b)=>a+(b-a)*rnd()
  function start(name){act=clips[name];time=0;return act}
  function deal(names,last){
    // A shuffled deck, dealt to the end. No act follows itself, not even
    // across two decks.
    const cards=[...names]
    for(let i=cards.length-1;i>0;i--){
      const j=Math.floor(rnd()*(i+1));[cards[i],cards[j]]=[cards[j],cards[i]]
    }
    if(cards[cards.length-1]===last)cards.unshift(cards.pop())
    return cards
  }
  function pick(names){
    let name
    do name=names[Math.floor(rnd()*names.length)];while(name===lastWord&&names.length>1)
    return lastWord=name
  }
  function restart(){
    act=null;wait=lean=0;pause=4.2;shift=3.4;yawnAt=41;wasTalking=false;line=0;nodAt=1.3
  }
  restart()
  // rest: standing with nothing to do. talking / hearing: a conversation.
  // steady: standing on the ground at all. cheer: seconds of joy left.
  function step(dt,{reset,rest,steady,talking,hearing,age,cheer}){
    if(reset){restart();lastCheer=cheer;out.stance=sway(0,dt,true);out.shift=0}
    else{
      const kind=act&&(act.name in cheers?'cheer':act.name in talk?'talk':act.name in nods?'nod':'idle')
      if(!steady||kind==='idle'&&!rest||kind==='talk'&&!talking||kind==='nod'&&!hearing)act=null
      else if(act&&(time+=dt)>=act.length){
        if(kind==='idle')pause=between(2.2,4.8)
        act=null
      }
      if(cheer>lastCheer+.05&&steady)
        start(cheer>1.8?'jubilee':cheer>1?'hop':cheer>.7?'pump':'yes')
      lastCheer=cheer
      if(talking||hearing){
        // A new line starts a new gesture, and a long one gets another.
        if(talking&&!wasTalking||age<line){nodAt=between(1,1.7);if(talking&&!act&&steady)start(pick(Object.keys(talk)))}
        else if(!act&&steady&&age<3.4&&talking&&age>1.2)start(pick(Object.keys(talk)))
        else if(!act&&steady&&hearing&&age>nodAt){start(pick(Object.keys(nods)));nodAt=age+between(2.1,3.7)}
        line=age
      }
      wasTalking=talking
      wait=rest?wait+dt:0
      if(!rest){
        lean=0;shift=3.4;pause=Math.max(pause,4.2);yawnAt=41
      }else if(!act){
        pause-=dt;shift-=dt
        if(shift<=0){
          // Weight goes from one leg to the other, or for a while to neither.
          lean=lean?-Math.sign(lean)*(rnd()<.2?0:between(.7,1)):rnd()<.5?1:-1
          shift=between(4.4,8.5)
        }
        if(wait>yawnAt){start('yawn');yawnAt=wait+between(48,75)}
        else if(pause<=0){
          if(!deck.length)deck=deal(idleActs,lastIdle)
          start(lastIdle=deck.pop())
        }
      }
      // How briskly the weight is moving, so the knees can give on the way.
      const before=out.stance
      out.stance=sway(lean,dt);out.shift=Math.min(1,Math.abs(out.stance-before)/Math.max(1e-5,dt)/1.3)
    }
    out.act=act&&act.name in idle||act?.name==='yawn'?act.name:'';out.name=act?.name??'';out.wait=wait
    return out
  }
  // Lay the running act over the pose of this frame.
  function apply(){
    if(!act)return
    for(const k of act.tracks)k.part[k.key]+=k.at(time)-k.rest
  }
  return {step,apply,play:start,stop(){act=null},out}
}
