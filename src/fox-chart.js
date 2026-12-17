// Coordinates shared by the journal engraving and the northern sky.
// The first path draws the leaping fox, the others trace its markings.
const strokes=[
  [[226,40],[213,45],[198,46],[189,54],[202,57],[218,55],[229,59],[212,65],[192,67],[179,64],
   [170,73],[186,78],[191,84],[175,84],[152,77],[137,78],[123,86],[106,86],[97,97],[78,103],
   [65,100],[79,93],[84,81],[70,84],[55,82],[40,77],[27,67],[19,55],[13,38],[16,20],
   [24,30],[40,35],[59,35],[78,42],[91,54],[103,58],[118,50],[137,44],[157,40],[154,29],
   [160,11],[174,27],[186,24],[197,13],[197,29],[205,36]],
  [[201,38],[190,35],[184,42],[170,44]],
  [[26,47],[49,62],[71,61],[92,68]]
]
export const foxStars=strokes.flat()
export const foxLines=[]
let n=0
for(const stroke of strokes){
  for(let i=1;i<stroke.length;i++)foxLines.push([n+i-1,n+i])
  if(!n)foxLines.push([stroke.length-1,0])
  n+=stroke.length
}
foxLines.push([49,38],[53,35])
// The sky reveals a contiguous range of segments as their endpoints light.
foxLines.sort((a,b)=>Math.max(...a)-Math.max(...b))

export function engraving(count){
  const lines=foxLines.map(([a,b])=>`<path d="M${foxStars[a]}L${foxStars[b]}" class="${a<count&&b<count?'lit':''}"/>`).join('')
  const stars=foxStars.map(([x,y],i)=>{
    const bright=i<count,r=i===count-1?4.7:i%5===0?2.9:1.65
    return `<g transform="translate(${x},${y})" class="${bright?'lit':''}">
      <circle r="${r*.62}"/>${bright||i%5===0?'<path d="M0 -1.55 Q.11 -.1 1.25 0 Q.11 .1 0 1.55 Q-.11 .1 -1.25 0 Q-.11 -.1 0 -1.55" transform="scale('+r+')"/>':''}</g>`
  }).join('')
  return `<svg viewBox="0 0 242 112" aria-label="Astral Fox constellation, ${count} stars lit" role="img">${lines}${stars}</svg>`
}
