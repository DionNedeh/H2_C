import {rgb} from './art.js'
import {loom} from './nacre.js'
import {frame,frond,table,pearlString} from './shells.js'

// Every tree in Pearlveil is one colony: a colour for the growing tips, one
// for the shaded heart and one for its lamps. Warm colonies stand between
// the cool ones, so that no street is lit in a single key.
const colonies=[
  {tip:0xff8f7d,heart:0x6a2454,lamp:0xffa58f},
  {tip:0x6fe6d6,heart:0x1f3f72,lamp:0x8ff7e8},
  {tip:0xff8ec6,heart:0x57236f,lamp:0xffa9cf},
  {tip:0xffc48a,heart:0x74304d,lamp:0xffcf95},
  {tip:0xa884ff,heart:0x35246f,lamp:0xc9b2ff}
]
export const colonyOf=n=>colonies[n%colonies.length]

// Dress one bough of the avenue. Fan trees open four lacy fans and table
// trees lift two plates of coral with fingers on top. The city deals each
// leaf a colour and a tilt from the stream that also plants its flower beds,
// so all of them are drawn here even where a frond needs fewer.
export function coralBough(ctx,{x,z,u,top,w,scale,turn,tree,bough},flower,rnd){
  const {far,put,lamps}=ctx,lace=ctx.lace??=loom()
  const {tip,heart,lamp}=colonyOf(tree),tabular=tree%3===1
  const phase=tree*2.1+bough*.8,tilts=[]
  for(let k=0;k<9;k++)tilts.push([flower(),.659+rnd()])
  // The heart of the bough holds its shape from across the water.
  far('crown',rgb(heart).lerp(rgb(tip),tabular?.3:.62),u,top+(tabular?-.03:.14*scale),w,(tabular?.72:.45)*scale,(tabular?.2:.23)*scale,(tabular?.7:.43)*scale,0,turn)
  // Small arms hang between the plates and curl towards the ground.
  for(let k=0;k<3;k++){
    const [hue,lean]=tilts[3*k],a=turn+k*2.1,r=.3*scale
    put('shard',rgb(hue).lerp(rgb(tip),.5),u+r*Math.sin(a),top-.32*scale,w+r*Math.cos(a),.06*scale,.27*scale,.06*scale,2.5+.4*(lean-1.1),a)
  }
  if(tabular){
    table(lace,frame(u,top-.06*scale,w,turn,scale,.07,.05),{r:1.12,hue:tip,heart,phase})
    table(lace,frame(u-.24*scale*Math.sin(turn),top+.3*scale,w-.24*scale*Math.cos(turn),turn+1.3,scale,-.1,.07),{r:.74,rise:.3,hue:tip,heart,glow:.85,phase:phase+1})
    for(const s of [0,1])frond(lace,frame(u+.1*scale*Math.sin(turn),top-.1*scale,w+.1*scale*Math.cos(turn),turn+.4+s*1.57,scale),'staghorn',
      {w:1.15,h:.98,cup:.12,bow:.06,nu:2,nv:2,hue:tip,stem:heart,glow:.75,sway:.05,phase})
  }else{
    // The fans face outwards and lean over the street, and the tallest one
    // stands up in the middle of the crown.
    for(let k=0;k<4;k++){
      const lean=tilts[2*k][1]-1.16,a=turn+[0,1.35,-1.35,3.14][k]+lean*.5,size=(k===3?1.2:1.5-.07*k)*scale
      frond(lace,frame(u-.12*scale*Math.sin(a),top-.16*scale,w-.12*scale*Math.cos(a),a,size,(k===3?.12:.44)+.2*lean),'fan',
        {w:1.24,h:1.02,cup:.3,bow:-.16,nu:4,nv:3,hue:tip,stem:heart,glow:.62,sway:.07,phase:phase+k})
    }
  }
  // Threads of pearls hang where the paths pass below, the outer ones longer.
  const out=Math.hypot(u-x,w-z)>1.3*scale?1:0
  for(let k=0;k<2+out;k++){
    const a=turn+k*2.3+.5,r=(.32+.2*k)*scale
    pearlString(lace,frame(u+r*Math.sin(a),top-.12*scale,w+r*Math.cos(a),a),{h:(.95+.3*((k*5+bough)%3))*(.8+.2*scale),hue:k%2?0xffe6d8:0xe9f4ff,phase:phase+k,crossed:k===0})
  }
  lamps.light(u,top-.15*scale,w,1.75*scale,lamp,.46)
  ctx.canopies??=[]
  ctx.canopies.push({x:u,y:top,z:w,hue:lamp,tree})
}
