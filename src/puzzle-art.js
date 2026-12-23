// The faces of the puzzles: gauge, clock, bells, hands, prism, shell and star
// chart. The rules live in voyage.js, visits.js and journey.js. Everything here
// only shows them. Each function draws once and hands back a setter, so a
// moving needle costs one attribute a frame and never a rebuilt panel.
const gold='#f3c06d',pale='#fff1cf',dark='#1b1030',dim='#6f5a86'
const rad=Math.PI/180
const polar=(cx,cy,r,deg)=>[+(cx+r*Math.sin(deg*rad)).toFixed(2),+(cy-r*Math.cos(deg*rad)).toFixed(2)]
export function sector(cx,cy,outer,inner,a,b){
  const [x,y]=polar(cx,cy,outer,a),[u,v]=polar(cx,cy,outer,b),[s,t]=polar(cx,cy,inner,b),[p,q]=polar(cx,cy,inner,a)
  const wide=b-a>180?1:0
  return `M${x} ${y}A${outer} ${outer} 0 ${wide} 1 ${u} ${v}L${s} ${t}A${inner} ${inner} 0 ${wide} 0 ${p} ${q}Z`
}
const spokes=(n,draw)=>Array.from({length:n},(_,i)=>`<g transform="rotate(${i*360/n})">${draw(i)}</g>`).join('')
const open=(w,h,name)=>`<svg class="art ${name}" viewBox="0 0 ${w} ${h}" aria-hidden="true">`

// ---- The needle in its gold band ----
const sweep=136
export const gaugeAngle=n=>(n-.5)*sweep
const flame='<path class="lick" d="M0 -23Q14 -9 9 3Q7 11 0 11Q-7 11 -9 3Q-13 -6 -3 -10Q-5 -17 0 -23Z" fill="#ff9d4a"/><path class="lick" d="M0 -10Q7 -2 4 5Q2 8 0 8Q-3 8 -4 4Q-5 -2 0 -10Z" fill="#ffe6a0"/>'
const kettle='<path d="M-15 8Q-17 -10 0 -11Q17 -10 15 8Z" fill="#d98a52"/><path d="M14 0Q23 -1 25 -10L20 -10Q19 -4 12 -5Z" fill="#d98a52"/><path d="M-12 -8Q-10 -22 0 -22Q10 -22 12 -8" stroke="#8a4a33" stroke-width="2.6" fill="none"/><circle cy="-12" r="2.4" fill="#ffe0a0"/><path d="M-11 5Q-12 -5 -4 -7" stroke="#ffd9ad" stroke-width="2" fill="none"/>'
export const cores={
  inn:kettle,teahouse:kettle,bakery:flame,lanterns:`<path d="M-11 11V-15L0 -25L11 -15V11Z" fill="#5a3049"/><path d="M-8 9V-13H8V9Z" fill="#2b1a3a"/><g transform="translate(0 2) scale(.66)">${flame}</g>`,
  apothecary:'<path d="M-17 -9H17Q17 11 0 11Q-17 11 -17 -9Z" fill="#4a3a63"/><ellipse cy="-9" rx="17" ry="4.6" fill="#8ff0dc"/><circle class="bubble" cx="-5" cy="-13" r="2.6" fill="#c8fff2"/><circle class="bubble" cx="5" cy="-17" r="1.8" fill="#c8fff2"/>',
  clockworks:'<path d="M0 -24V2" stroke="#ffdf9b" stroke-width="2.2"/><circle cy="4" r="8" fill="#d99a45"/><circle cy="4" r="5" fill="#ffd98a"/>',
  beats:spokes(12,()=>'<path d="M-2.6 -13L2 -19L3 -13Z" fill="#f3c06d"/>')+'<circle r="13.4" fill="#d99a45"/><circle r="9.4" fill="#2a1a40"/>'+spokes(4,()=>'<path d="M-1.4 -10H1.4V0H-1.4Z" fill="#f3c06d"/>')+'<circle r="3.4" fill="#fff1cf"/>'
}
export function gaugeArt({center,half,core}){
  const a=Math.max(-sweep/2,gaugeAngle(center-half)),b=Math.min(sweep/2,gaugeAngle(center+half))
  const ticks=Array.from({length:25},(_,i)=>{
    const deg=-sweep/2+i*sweep/24,[x,y]=polar(130,122,i%6?88:84,deg),[u,v]=polar(130,122,93,deg)
    return `<path d="M${x} ${y}L${u} ${v}"/>`
  }).join('')
  return open(260,146,'gauge')+`<path d="${sector(130,122,112,72,-74,74)}" fill="#140c28" stroke="#c99654" stroke-width="1.6"/>
    <path d="${sector(130,122,108,76,-sweep/2-2,sweep/2+2)}" fill="#33244f"/><path class="band" d="${sector(130,122,108,76,a,b)}"/>
    <g stroke="#cdb4de" stroke-width="1.4" opacity=".75">${ticks}</g><path d="${sector(130,122,112,110.4,-74,74)}" fill="#ffe0a0" opacity=".8"/>
    <g class="needle"><path d="M126.6 122L129 26L130 14L131 26L133.4 122Z" fill="${pale}"/><path d="M130 3l4.4 8-4.4 8-4.4-8Z" fill="${gold}"/></g>
    <circle cx="130" cy="122" r="33" fill="#1d1236" stroke="#d6a35e" stroke-width="1.8"/><circle cx="130" cy="122" r="29" fill="#2c1d4a"/><g transform="translate(130 121)" class="core">${cores[core]||''}</g></svg>`
}
export function gauge(host,options){
  host.innerHTML=gaugeArt(options)
  const root=host.firstElementChild,needle=root.querySelector('.needle')
  let near=null
  return n=>{
    needle.setAttribute('transform','rotate('+gaugeAngle(n).toFixed(2)+' 130 122)')
    const inside=Math.abs(n-options.center)<options.half
    if(inside!==near){near=inside;root.classList.toggle('near',inside)}
  }
}

// ---- Clock faces ----
const roman=['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI']
export const face=(r,small)=>`<circle r="${r}" fill="#d29a55"/><circle r="${r*.93}" fill="#7c4a37"/><circle r="${r*.88}" fill="#fff0d2"/><circle r="${r*.6}" fill="none" stroke="#c9a06e" stroke-width=".8"/>`+
  spokes(small?12:60,i=>`<path d="M0 ${-r*.86}V${-r*(small||i%5===0?.78:.82)}" stroke="#6c4350" stroke-width="${small||i%5===0?1.6:.7}"/>`)+
  roman.map((txt,i)=>{
    if(small&&i%3)return ''
    const [x,y]=polar(0,0,r*(small?.62:.69),i*30)
    return `<text x="${x}" y="${y}" class="numeral" font-size="${r*(small?.27:.16)}">${txt}</text>`
  }).join('')
const hand=(r,wide)=>`<path d="M${-wide} ${r*.14}L${-wide*.7} ${-r*.4}L0 ${-r*.62}L${wide*.7} ${-r*.4}L${wide} ${r*.14}Z" fill="#8c2f55"/><path d="M0 ${-r*.36}l${wide*1.5} ${-wide*2}l${-wide*1.5} ${-wide*2}l${-wide*1.5} ${wide*2}Z" fill="#f3c06d"/>`
export const dialArt=()=>open(150,150,'dial')+`<g transform="translate(75 75)">${face(70)}
  <path d="M-1.6 9L-1 -52L0 -57L1 -52L1.6 9Z" fill="#40264d"/><g class="hour">${hand(70,3.8)}</g><circle r="5" fill="#d29a55"/><circle r="2.2" fill="#40264d"/></g></svg>`
// Follow the short way round. Twelve to one is a step, not eleven back.
export function nearestTurn(from,step,count){
  const delta=((step-from)%count+count+count/2)%count-count/2
  return from+delta
}
export function dial(host){
  host.innerHTML=dialArt()
  const node=host.querySelector('.hour')
  let turn=null
  return hour=>{
    turn=turn===null?hour:nearestTurn(turn,hour,12)
    node.style.transform='rotate('+turn*30+'deg)'
  }
}
const cog=(x,y,r,n,cls)=>`<g transform="translate(${x} ${y})"><g class="${cls}">${spokes(n,()=>`<path d="M-2.4 ${-r+1}L-1.6 ${-r-4}H1.6L2.4 ${-r+1}Z" fill="#b9793f"/>`)}<circle r="${r}" fill="#b9793f"/><circle r="${r*.68}" fill="#23163c"/>${spokes(4,()=>`<path d="M-1 ${-r*.8}H1V0H-1Z" fill="#b9793f"/>`)}<circle r="${r*.24}" fill="#f3c06d"/></g></g>`
export const handsArt=()=>open(330,112,'hands')+cog(110,82,13,10,'cog a')+cog(220,82,13,10,'cog b')+
  [55,165,275].map((x,i)=>`<g transform="translate(${x} 54)" class="face" data-hand="${i}">${face(48,true)}<g class="hour">${hand(56,3.2)}</g><circle r="4" fill="#d29a55"/></g>`).join('')+
  '<path class="link" d="M108 54H113M218 54H223" stroke="#f3c06d" stroke-width="2"/></svg>'
export function hands(host){
  host.innerHTML=handsArt()
  const faces=[...host.querySelectorAll('.face')],cogs=[...host.querySelectorAll('.cog')],turns=[null,null,null]
  return values=>values.forEach((n,i)=>{
    const old=turns[i]
    turns[i]=old===null?n:old+((n-old)%4+4)%4
    if(old===turns[i])return
    faces[i].querySelector('.hour').style.transform='rotate('+turns[i]*90+'deg)'
    faces[i].classList.toggle('set',n===0)
    if(cogs[i])cogs[i].style.transform='rotate('+turns[i]*-72+'deg)'
  })
}

// ---- Three bells on Tideglass Pier. The gems match the ones on the beam. ----
export const bellHues=['#7ff0ee','#ffc562','#d9a2ff']
export const bellsArt=()=>open(300,118,'bells')+`<path d="M22 14H278" stroke="#54304a" stroke-width="9" stroke-linecap="round"/><path d="M24 11.4H276" stroke="#a5674f" stroke-width="2" stroke-linecap="round"/>
  ${[70,150,230].map((x,i)=>`<g class="bell" data-bell="${i}" style="--hue:${bellHues[i]};transform-origin:${x}px 18px"><circle class="halo" cx="${x}" cy="66" r="42"/>
    <path d="M${x} 16V34" stroke="#d29a55" stroke-width="3"/><path d="M${x} 6l6 9-6 9-6-9Z" fill="${bellHues[i]}"/>
    <circle cx="${x}" cy="92" r="6" fill="#8c5524"/><path d="M${x-8} 36Q${x} 28 ${x+8} 36Q${x+18} 42 ${x+19} 62Q${x+20} 78 ${x+30} 86H${x-30}Q${x-20} 78 ${x-19} 62Q${x-18} 42 ${x-8} 36Z" fill="#dc9a45"/>
    <path d="M${x-6} 38Q${x-13} 44 ${x-13} 64Q${x-14} 78 ${x-20} 84H${x-12}Q${x-7} 74 ${x-7} 60Q${x-7} 46 ${x-2} 37Z" fill="#ffe0a0" opacity=".8"/>
    <path d="M${x-20} 66H${x+20}M${x-24} 78H${x+24}" stroke="#8c5524" stroke-width="1.6"/><path d="M${x-30} 84H${x+30}V89H${x-30}Z" fill="#f3c06d"/></g>`).join('')}</svg>`
const still=()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches
export function bells(host){
  host.innerHTML=bellsArt()
  const list=[...host.querySelectorAll('.bell')]
  return i=>{
    const bell=list[i]
    if(!bell)return
    bell.querySelector('.halo').animate([{opacity:.85},{opacity:0}],{duration:900,easing:'ease-out'})
    if(!still())bell.animate([0,13,-10,7,-4.6,2.4,-1,0].map(a=>({transform:'rotate('+a+'deg)'})),{duration:1150,easing:'ease-out'})
  }
}

// ---- A mirror that throws moonlight at the pearl ----
export const prismArt=()=>open(260,132,'prism')+`<path d="M18 122Q70 112 118 92" stroke="#b9fff6" stroke-width="7" opacity=".28"/><path d="M18 122Q70 112 118 92" stroke="#e8fffb" stroke-width="2" opacity=".9"/>
  <g stroke="${dim}" stroke-width="1.4" stroke-dasharray="2 5"><path d="M130 62V36M166 84H222M130 108V130M94 84H52"/></g>
  <g class="pearl"><circle class="halo" cx="130" cy="18" r="22" fill="#8ffff0"/><path d="M106 24Q108 36 130 38Q152 36 154 24Q144 32 130 32Q116 32 106 24Z" fill="#8175b5"/><circle cx="130" cy="17" r="11" fill="#e9dcff"/><circle cx="126.6" cy="13.4" r="3.6" fill="#fff"/></g>
  <g class="mirror" style="transform-origin:130px 84px"><path class="ray" d="M130 68V34" stroke="#cffff6" stroke-width="8" opacity=".4"/><path class="ray" d="M130 68V34" stroke="#fff" stroke-width="2.4"/>
  <path d="M130 62L148 84L130 106L112 84Z" fill="#6fd8dc"/><path d="M130 62L138 84L130 106L122 84Z" fill="#d9fffb"/><path d="M130 62L148 84L130 106L112 84Z" stroke="#f3c06d" stroke-width="2"/><path d="M130 57l3.6 5h-7.2Z" fill="#f3c06d"/></g></svg>`
export function prism(host){
  host.innerHTML=prismArt()
  const mirror=host.querySelector('.mirror')
  let turn=null
  return quarter=>{
    turn=turn===null?quarter:nearestTurn(turn,quarter,4)
    mirror.style.transform='rotate('+turn*90+'deg)'
    host.firstElementChild.classList.toggle('near',quarter===0)
  }
}

// ---- A constellation traced one star at a time ----
const starPath='M0 -9Q1.4 -1.4 9 0Q1.4 1.4 0 9Q-1.4 1.4 -9 0Q-1.4 -1.4 0 -9Z'
export function chartArt(pattern,names,prompts=names){
  const spots=pattern.map((n,i)=>[36+i*57,[26,52,78][n]])
  return open(300,112,'chart')+spots.slice(1).map(([x,y],i)=>`<path class="seam" data-seam="${i+1}" pathLength="1" d="M${spots[i]}L${x} ${y}"/>`).join('')+
    spots.map(([x,y],i)=>`<g class="star" data-star="${i}" transform="translate(${x} ${y})"><circle class="ring" r="15"/><path d="${starPath}"/><text y="29" data-prompt="${prompts[pattern[i]]}">${names[pattern[i]]}</text></g>`).join('')+'</svg>'
}
export function chart(host,pattern,names,prompts){
  host.innerHTML=chartArt(pattern,names,prompts)
  const stars=[...host.querySelectorAll('.star')],seams=[...host.querySelectorAll('.seam')]
  return index=>{
    stars.forEach((s,i)=>{s.classList.toggle('done',i<index);s.classList.toggle('next',i===index)})
    seams.forEach((s,i)=>s.classList.toggle('done',i+1<index))
  }
}

// ---- The shell behind the pearls. An arrow turns round when it is time to answer. ----
export const shellArt=()=>{
  // Seven ribs fan out from the hinge and each ends in its own scallop.
  const ends=[-81,-58,-35,-12,12,35,58,81].map(a=>[+(160+144*Math.sin(a*rad)).toFixed(1),+(112-104*Math.cos(a*rad)).toFixed(1)])
  const rim=ends.slice(1).map(([x,y],i)=>`A24 21 0 0 1 ${x} ${y}`).join('')
  const ribs=[-69,-46,-23,0,23,46,69].map(a=>`M160 112L${(160+134*Math.sin(a*rad)).toFixed(1)} ${(112-96*Math.cos(a*rad)).toFixed(1)}`).join('')
  return open(320,122,'shell')+`<path d="M160 118L${ends[0]}${rim}Z" fill="#6d61a8"/><path d="M160 116L${ends[0]}${rim}Z" fill="#8f82cb" transform="translate(16 13) scale(.9)"/>
  <path d="${ribs}" stroke="#c9bff2" stroke-width="2" opacity=".5"/><path d="M136 108Q160 98 184 108L176 120H144Z" fill="#d8cbf6"/><path d="M144 113Q160 107 176 113" stroke="#8f82cb" stroke-width="1.6"/></svg>`
}

// ---- Tickets, doors, berths and the three shores ----
export const isles=[
  // A lamp in the wisteria, the clock that lost a minute and the open shell.
  '<path d="M8 50Q32 40 56 50V58H8Z" fill="#3c2563"/><path d="M29 52Q31 36 27 24Q33 28 36 22Q35 38 37 52Z" fill="#5a3049"/><path d="M9 25Q12 8 32 8Q52 8 55 25Q48 32 40 26Q32 34 24 26Q16 32 9 25Z" fill="#8a5fd0"/><g fill="#c79af0"><path d="M14 28l3 12 3-12ZM23 29l2.6 15 2.8-15ZM42 29l2.6 14 2.8-14ZM50 26l2 10 2-10Z"/></g><path d="M46 40h7v9h-7Z" fill="#ffcf78"/><path d="M45 40l4.5 -4 4.5 4Z" fill="#d29a55"/>',
  '<path d="M20 58V22L32 6L44 22V58Z" fill="#8c4a3c"/><path d="M18 22L32 4L46 22Z" fill="#3f8a80"/><circle cx="32" cy="32" r="11" fill="#ffd27c"/><circle cx="32" cy="32" r="8.6" fill="#fff3d8"/><path d="M32 26V32L36 34" stroke="#7c2b45" stroke-width="2" fill="none"/><path d="M27 58V50Q32 44 37 50V58Z" fill="#3b2036"/><path d="M6 58h52" stroke="#d99a45" stroke-width="3"/>',
  '<path d="M6 22Q10 54 32 56Q54 54 58 22L46 38L46 24L32 44L18 24L18 38Z" fill="#8f82cb"/><path d="M12 32Q20 50 32 52Q44 50 52 32L44 44L42 34L32 49L22 34L20 44Z" fill="#c9bff2"/><circle cx="32" cy="20" r="10" fill="#d8fff8"/><circle cx="29" cy="17" r="3.4" fill="#fff"/><path d="M4 58Q18 53 32 58T60 58" stroke="#8ff0dc" stroke-width="2.4" fill="none"/>'
]
export const isle=id=>`<svg class="isle" viewBox="0 0 64 64" aria-hidden="true">${isles[id]}</svg>`
export const berthArt=[
  '<path d="M4 12Q30 26 60 10" stroke="#a5674f" stroke-width="2" fill="none"/>'+[[12,18,'#ff9d4a'],[27,23,'#ffd27c'],[43,20,'#f27fa3'],[55,14,'#ffb35e']].map(([x,y,c])=>`<path d="M${x} ${y}v5" stroke="#a5674f"/><ellipse cx="${x}" cy="${y+12}" rx="6" ry="7.6" fill="${c}"/><ellipse cx="${x-1.6}" cy="${y+10}" rx="1.8" ry="3.4" fill="#fff" opacity=".6"/>`).join('')+'<path d="M2 50H62V60H2Z" fill="#5a3049"/><path d="M4 53Q12 49 20 53T36 53T52 53T62 53" stroke="#7fb9e0" stroke-width="2" fill="none"/>',
  [[14,46],[32,42],[50,47]].map(([x,y])=>`<path d="M${x} 62Q${x-2} 54 ${x} ${y+4}" stroke="#5f9a78" stroke-width="2" fill="none"/><path d="M${x-9} ${y}Q${x-8} ${y-9} ${x} ${y-7}Q${x+8} ${y-9} ${x+9} ${y}Q${x} ${y+7} ${x-9} ${y}Z" fill="#e24d52"/><circle cx="${x}" cy="${y-1}" r="2.4" fill="#2a1540"/>`).join('')+
    [[20,16,'#9efaff',-14],[43,20,'#ffb9fd',18]].map(([x,y,c,a])=>`<g transform="translate(${x} ${y}) rotate(${a})"><path d="M0 0Q-13 -12 -13 0Q-11 7 0 3Q11 7 13 0Q13 -12 0 0Z" fill="${c}"/><path d="M0 -4V6" stroke="#4a2e63" stroke-width="2"/></g>`).join('')
]
export const berth=i=>`<svg class="isle" viewBox="0 0 64 64" aria-hidden="true">${berthArt[i]}</svg>`
export const doorArt=open(64,76,'door')+'<path d="M8 74V30Q8 4 32 4Q56 4 56 30V74Z" fill="#7a4a35"/><path d="M12 74V31Q12 8 32 8Q52 8 52 31V74Z" fill="#3f7f78"/><path d="M32 8V74M12 40H52" stroke="#2a5a58" stroke-width="2"/><circle cx="32" cy="24" r="7.6" fill="#ffd98a"/><path d="M32 16.4V31.6M24.4 24H39.6" stroke="#7a4a35" stroke-width="1.6"/><circle cx="45" cy="50" r="3.2" fill="#f3c06d"/><path d="M43.6 58a1.8 1.8 0 1 1 3 0l1 5h-5Z" fill="#1b1030"/><path d="M4 74H60" stroke="#d29a55" stroke-width="4"/></svg>'
export const padlock='<svg class="isle" viewBox="0 0 64 64" aria-hidden="true"><path d="M20 30V22Q20 9 32 9Q44 9 44 22V30" stroke="#8c7ba3" stroke-width="5" fill="none"/><path d="M13 29H51V56H13Z" fill="#6d5a86"/><circle cx="32" cy="40" r="4" fill="#1b1030"/><path d="M30.4 41H33.6V49H30.4Z" fill="#1b1030"/></svg>'

// ---- Couriers for the timers. Each errand has its own small companion. ----
export const couriers={
  post:'<path class="wing" d="M22 21Q12 4 4 6Q8 18 20 24Z" fill="#fff4dc"/><path d="M10 28L40 18L46 22L40 24Q34 34 20 33Z" fill="#f6e0b8"/><path d="M40 18L46 22L40 24Z" fill="#e8956a"/><path class="wing far" d="M24 22Q26 6 36 3Q36 16 30 23Z" fill="#ffe3b0"/><path d="M12 27L4 33L14 31Z" fill="#e6c594"/><path d="M22 31h13v9H22Z" fill="#fff6e4"/><path d="M22 31l6.5 5 6.5 -5" stroke="#c1506b" stroke-width="1.5" fill="none"/><circle cx="37" cy="21.4" r="1.1" fill="#2a1540"/>',
  race:'<path class="wing" d="M16 22Q4 6 1 14Q2 26 14 28Z" fill="#ffe6a6"/><path class="wing far" d="M32 22Q44 6 47 14Q46 26 34 28Z" fill="#ffe6a6"/><circle cx="24" cy="25" r="13" fill="#d99a45"/><circle cx="24" cy="25" r="10" fill="#fff3d8"/><path d="M24 18V25L29 28" stroke="#7c2b45" stroke-width="2" fill="none"/><path d="M20 9H28V13H20Z" fill="#d99a45"/>',
  nursery:'<path d="M3 20Q16 8 25 15Q35 8 46 18Q36 22 30 30Q26 38 21 30Q14 22 3 20Z" fill="#6fd8dc"/><path d="M12 19Q20 16 24 22Q29 16 37 18" stroke="#d9fffb" stroke-width="1.6" fill="none"/><path class="wing far" d="M25 33Q24 42 14 45" stroke="#6fd8dc" stroke-width="2.2" fill="none"/><circle cx="22" cy="19" r="1.2" fill="#152f4c"/><circle cx="28" cy="19" r="1.2" fill="#152f4c"/><circle cx="14" cy="45" r="3" fill="#ffd98a"/>',
  vigil:'<path d="M14 16H34L38 40H10Z" fill="#ffcf78" opacity=".9"/><path class="lick" d="M24 20Q31 28 27 34Q24 37 21 34Q17 29 24 20Z" fill="#fff6d8"/><path d="M14 16H34L38 40H10ZM24 16V40" stroke="#6b3a4d" stroke-width="2.4" fill="none"/><path d="M11 14H37L31 8H17Z" fill="#d29a55"/><path d="M8 40H40V44H8Z" fill="#d29a55"/><path d="M24 8Q24 2 29 3" stroke="#d29a55" stroke-width="2" fill="none"/>'
}
export const courier=kind=>`<svg class="courier" viewBox="0 0 48 48" aria-hidden="true">${couriers[kind]}</svg>`
