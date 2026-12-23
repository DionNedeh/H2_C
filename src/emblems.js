import {roomCast} from './resident-framing.js'
import {trades} from './places.js'

// Cut-paper portraits for speech panels and the "Who's who" pages. They are
// drawn from the same dyes, hats and spectacles as the residents outside, so
// a face in the journal is the face the player met. Plain strings: a panel
// can build one while the game runs without touching a canvas or an image.
const pelts={
  owl:{root:'#72403b',fur:'#c77741',coat:'#742743',tie:'#f6b555',eye:'#f7af46',cream:'#ffe1ac'},
  cat:{root:'#39325c',fur:'#766a88',coat:'#253975',tie:'#c93e5c',eye:'#44e6d0',cream:'#f6dacb'},
  moth:{root:'#724893',fur:'#c196d9',coat:'#473570',tie:'#67c5d6',eye:'#6fd3f0',cream:'#ffe1ea'},
  otter:{root:'#743724',fur:'#c77345',coat:'#115666',tie:'#c3394f',eye:'#5cd9c6',cream:'#ffce97'},
  rabbit:{root:'#c9806b',fur:'#ffc799',coat:'#8b384b',tie:'#40a79a',eye:'#8a8eff',cream:'#ffe3ca'},
  mouse:{root:'#735564',fur:'#c29894',coat:'#226364',tie:'#d35772',eye:'#7bcb7c',cream:'#fed9b9'},
  fox:{root:'#241733',fur:'#4b2d63',coat:'#352036',tie:'#f3c06c',eye:'#a566f0',cream:'#b7a3b9'},
  moon:{root:'#e9a94f',fur:'#ffe3a0',coat:'#5a3a86',tie:'#ffd98a',eye:'#8b5bd8',cream:'#fff4d0'}
}
const gold='#f0bd6b',deep='#c98436',ink='#22132e'
// Vesper's dusk, Brasswick's furnace glow and Pearlveil's lagoon.
const skies=[['#7a4fa0','#2a1b4d'],['#b0633f','#3f2338'],['#3d8fa3','#1c2f5c']]
let serial=0

const ellipse=(x,y,rx,ry,fill,more='')=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${more}/>`
const path=(d,fill,more='')=>`<path d="${d}" fill="${fill}" ${more}/>`
const stroke=(d,color,w=1.4,more='')=>`<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" ${more}/>`
const both=draw=>draw+`<g transform="matrix(-1 0 0 1 100 0)">${draw}</g>`

function eyes(x,y,rx,ry,iris,{slit=false,sleepy=0}={}){
  const pupil=slit?ellipse(0,.6,rx*.26,ry*.66,ink):ellipse(0,.5,rx*.44,ry*.5,ink)
  const one=s=>`<g transform="translate(${50+s*x} ${y})">
    ${ellipse(0,0,rx,ry,'#fff7ea')}${ellipse(0,.6,rx*.8,ry*.84,iris)}${ellipse(0,-ry*.3,rx*.72,ry*.45,ink,'opacity=".28"')}${pupil}
    ${ellipse(-rx*.27,-ry*.34,rx*.27,ry*.23,'#fff')}${ellipse(rx*.3,ry*.36,rx*.13,ry*.12,'#fff','opacity=".85"')}
    ${sleepy?path(`M${-rx-1} ${-ry-1}H${rx+1}V${-ry+ry*2*sleepy}Q0 ${-ry+ry*2*sleepy-2.4} ${-rx-1} ${-ry+ry*2*sleepy}Z`,'var(--lid)'):''}
    ${sleepy?stroke(`M${-rx} ${-ry+ry*2*sleepy}Q0 ${-ry+ry*2*sleepy-3} ${rx} ${-ry+ry*2*sleepy}`,ink,1.9):
      stroke(`M${-s*rx*.62} ${-ry*.84}Q${s*rx*.3} ${-ry*1.42} ${s*rx*1.05} ${-ry*.34}l${s*2.6} -1.5`,ink,1.8)}</g>`
  return one(-1)+one(1)
}
const nose=(y,fill=ink)=>path(`M46.4 ${y}Q50 ${y-2.6} 53.6 ${y}Q52.4 ${y+3.6} 50 ${y+4}Q47.6 ${y+3.6} 46.4 ${y}Z`,fill)+ellipse(48.6,y+.2,1.1,.6,'#fff','opacity=".5"')
const smile=(y,w=5)=>stroke(`M50 ${y}V${y+2}M${50-w} ${y+1.4}Q${50-w*.45} ${y+5} 50 ${y+2}Q${50+w*.45} ${y+5} ${50+w} ${y+1.4}`,ink,1.3)
const whiskers=color=>both(stroke('M33 66Q24 64 17 66M33 69Q25 70 19 73',color,.9,'opacity=".8"'))
const blush=(y,x=21)=>both(ellipse(50-x,y,4.6,2.7,'#ee8490','opacity=".45"'))
const spectacles=(x,y,r)=>both(`<circle cx="${50-x}" cy="${y}" r="${r}" fill="none" stroke="${gold}" stroke-width="1.9"/>`)+stroke(`M${50-x+r} ${y-1}Q50 ${y-4} ${50+x-r} ${y-1}`,gold,1.7)
function blossom(x,y,fill,r=3.1){
  let petals=''
  for(let i=0;i<5;i++)petals+=ellipse(0,-r,r*.62,r*.92,fill,`transform="rotate(${i*72})"`)
  return `<g transform="translate(${x} ${y})">${petals}<circle r="${r*.5}" fill="${gold}"/></g>`
}

function shoulders(p,kind,trade){
  const coat=path('M10 100Q14 80 36 77L50 84L64 77Q86 80 90 100Z',p.coat)+path('M36 77L50 100L64 77L70 80L52 100H48L30 80Z',ink,'opacity=".28"')
  const trim=both(stroke('M36 77.5L48.6 97',gold,1.2)+`<circle cx="33" cy="91" r="1.5" fill="${gold}"/>`)
  if(kind==='fox')return coat+both(path('M33 78L30 66Q38 74 49 77L41 88Z','#4a2f4c')+stroke('M30.4 67Q38 75 48.6 77.6',gold,1))+
    `<g transform="translate(50 84)"><circle r="5.4" fill="${deep}"/><circle r="4.3" fill="#2b1a44"/>${path('M0 -4.4Q.6 -.6 4.4 0Q.6 .6 0 4.4Q-.6 .6 -4.4 0Q-.6 -.6 0 -4.4','#ffe7ad')}</g>`
  const bow=path('M50 82Q43 75 40 80Q40 87 50 83.4Q60 87 60 80Q57 75 50 82Z',p.tie)+`<circle cx="50" cy="82.6" r="2" fill="${gold}"/>`
  const apron=trade==='bakery'||kind==='mouse'||trade==='inn'?path('M38 100L42 86Q50 89 58 86L62 100Z',p.cream,'opacity=".92"'):''
  return coat+trim+apron+bow
}
const heads={
  owl:p=>both(path('M35 32Q26 27 20 14Q33 17 44 27Z',p.root)+path('M36 30Q30 26 25 19Q34 21 42 27Z',p.fur))+
    path('M50 22C74 22 81 40 80 55C79 73 66 81 50 81C34 81 21 73 20 55C19 40 26 22 50 22Z',p.root)+
    path('M50 27C70 27 76 42 75 55C74 69 63 77 50 77C37 77 26 69 25 55C24 42 30 27 50 27Z',p.fur)+
    both(ellipse(37,52,14.5,15.5,p.cream,'opacity=".9"')+stroke('M24 66Q27 72 33 75M22.5 60Q24 65 27 69',p.cream,1.3,'opacity=".65"'))+
    path('M50 34Q43 43 45 55H55Q57 43 50 34Z',p.fur)+
    eyes(13,52,9.6,10.4,p.eye)+spectacles(13,52,12.2)+
    path('M45.6 60Q50 56.6 54.4 60Q53.6 67 50 70Q46.4 67 45.6 60Z','#e08a3a')+path('M47 60Q50 58 51 60Q50 65 49.6 68Q47.2 65 47 60Z','#ffc070','opacity=".8"')+
    [[43,75],[50,76],[57,75]].map(([x,y])=>stroke(`M${x-3} ${y}Q${x} ${y+3} ${x+3} ${y}`,p.cream,1.2,'opacity=".7"')).join(''),
  cat:p=>both(path('M27 47L20 13Q36 20 46 32Z',p.root)+path('M29 39L25 21Q35 26 40 33Z','#d98b98'))+
    path('M50 27C70 27 80 40 79 54C78 71 65 80 50 80C35 80 22 71 21 54C20 40 30 27 50 27Z',p.root)+
    path('M50 31C68 31 75 42 74 54C73 67 63 75 50 75C37 75 27 67 26 54C25 42 32 31 50 31Z',p.fur)+
    both(path('M22 56Q15 60 14 67Q21 64 25 68Q25 72 23 76Q32 74 37 68Z',p.cream,'opacity=".92"'))+
    path('M50 58Q61 57 63 66Q61 75 50 76Q39 75 37 66Q39 57 50 58Z',p.cream)+
    eyes(13.5,51,8.7,9.6,p.eye,{slit:true})+nose(62,'#3a2036')+smile(66)+whiskers('#fff1e2')+blush(63),
  moth:p=>both(path('M36 58C24 32 8 22 -4 22C-2 34 0 38 -3 46C2 50 0 56 -2 62C10 74 24 74 36 68Z','#59398f')+path('M34 60C24 40 12 32 3 30C5 38 5 42 3 47C7 51 6 56 4 60C14 68 24 68 34 64Z','#8a63c4')+
      `<g transform="rotate(-24 15 47)">${ellipse(15,47,6.4,5,p.tie)}${ellipse(15,47,3.4,2.7,'#2a1b4d')}${ellipse(13.8,46,1,.8,'#fff')}</g>`+
      path('M34 70C20 72 10 80 8 92C20 94 32 88 38 78Z','#6b48a6'))+
    both(stroke('M42 31Q35 17 20 11',p.root,2.2)+[0,1,2,3,4,5].map(i=>stroke(`M${39-i*3.5} ${25-i*2.6}l${-1.2-i*.3} ${5.6-i*.4}M${39-i*3.5} ${25-i*2.6}l${3.6-i*.3} ${-4.4+i*.2}`,p.fur,1.5)).join(''))+
    both(path('M26 72Q19 78 21 86Q29 80 33 84Q36 77 44 78Z',p.cream))+
    path('M50 28C69 28 78 41 77 55C76 71 64 80 50 80C36 80 24 71 23 55C22 41 31 28 50 28Z',p.root)+
    path('M50 32C66 32 73 43 72 55C71 68 62 76 50 76C38 76 29 68 28 55C27 43 34 32 50 32Z',p.fur)+
    path('M50 25Q59 25 63 35Q55 31 51 40Q46 31 37 36Q41 25 50 25Z',p.cream)+
    ellipse(50,66,11,8,p.cream)+eyes(12.8,54,9.4,10.4,p.eye)+
    path('M48 63.6Q50 62.4 52 63.6Q51.4 66 50 66.2Q48.6 66 48 63.6Z','#8a4577')+stroke('M45.8 68.6Q50 72.4 54.2 68.6',ink,1.3)+blush(66)+blossom(27,37,'#ffb8cf'),
  otter:p=>both(ellipse(26,38,7.4,7.4,p.root)+ellipse(26.6,38.6,4.2,4.4,'#d87572'))+
    path('M50 25C71 25 80 39 80 54C80 72 67 81 50 81C33 81 20 72 20 54C20 39 29 25 50 25Z',p.root)+
    path('M50 29C68 29 76 41 75.6 54C75 69 64 77 50 77C36 77 25 69 24.4 54C24 41 32 29 50 29Z',p.fur)+
    path('M50 55Q65 53 67 65Q65 77 50 78Q35 77 33 65Q35 53 50 55Z',p.cream)+
    eyes(13.6,51,8.6,9.4,p.eye)+nose(59)+smile(63.4,6)+whiskers('#fff1dc')+blush(63,22),
  rabbit:p=>both(path('M39 37C26 30 20 12 27 3C38 3 45 20 46 34Z',p.root)+path('M38 32C30 26 26 14 29 8C35 9 40 20 41.6 31Z','#f1a2a0'))+
    path('M50 29C69 29 78 41 77 55C76 71 65 80 50 80C35 80 24 71 23 55C22 41 31 29 50 29Z',p.root)+
    path('M50 32C67 32 74 43 73 55C72 68 62 76 50 76C38 76 28 68 27 55C26 43 33 32 50 32Z',p.fur)+
    both(path('M27 62Q21 66 21 72Q28 71 32 76Q38 74 40 68Z',p.cream))+ellipse(50,67,11.5,8.4,p.cream)+
    eyes(13,53,8.9,10,p.eye)+path('M47.4 62.6Q50 61 52.6 62.6Q51.6 65.4 50 65.6Q48.4 65.4 47.4 62.6Z','#dd6f7d')+smile(65.6,4.4)+
    path('M48.4 71.2H51.6V74.4Q50 75.2 48.4 74.4Z','#fffaf0')+blush(65),
  mouse:p=>both(ellipse(24,33,14,14,p.root)+ellipse(24.6,33.8,9.6,9.8,'#f2a6a8'))+
    path('M50 30C68 30 77 42 76 55C75 71 64 80 50 80C36 80 25 71 24 55C23 42 32 30 50 30Z',p.root)+
    path('M50 33C66 33 72 44 71.6 55C71 68 62 76 50 76C38 76 29 68 28.4 55C28 44 34 33 50 33Z',p.fur)+
    ellipse(50,67,11,8.2,p.cream)+path('M50 26Q58 27 62 36Q54 33 50 41Q46 32 38 37Q42 27 50 26Z',p.cream,'opacity=".9"')+
    eyes(12.6,54,8.8,9.8,p.eye)+ellipse(50,63.4,2.8,2.2,'#e0707e')+stroke('M50 65.6V67.4M45.4 67.4Q48 70.6 50 67.6Q52 70.6 54.6 67.4',ink,1.3)+whiskers('#ffeadb')+blush(66)+blossom(71,39,'#ff9db4'),
  fox:p=>path('M70 92C96 86 104 60 92 40C97 34 92 24 84 20C88 30 82 34 80 42C76 54 70 62 68 72Z','#8d34dc')+path('M74 88C93 80 98 60 89 44C93 36 90 29 86 24C88 34 84 38 83 45C80 57 74 66 72 76Z','#c65cff')+path('M80 80C91 70 93 58 87 47C86 60 82 68 77 75Z','#f0a6ff','opacity=".7"')+
    both(path('M27 50C18 34 17 16 21 5C35 12 45 24 47 36Z',p.root)+path('M29 42C23 31 22 20 24 12C33 18 39 26 41 34Z','#7a3aa8')+path('M31 40C27 33 26 25 27 19C32 24 36 29 37.6 34Z','#c06be0','opacity=".6"'))+
    path('M50 30C68 30 80 42 79 52C78 60 85 62 87 68C78 68 74 73 66 77C58 82 42 82 34 77C26 73 22 68 13 68C15 62 22 60 21 52C20 42 32 30 50 30Z',p.fur)+
    path('M50 58C60 55 71 58 76 65C69 74 60 80 50 80C40 80 31 74 24 65C29 58 40 55 50 58Z',p.cream)+
    path('M50 42Q45 52 46 61Q50 63 54 61Q55 52 50 42Z',p.fur)+
    `<g style="--lid:${p.fur}">${eyes(14,53,8.8,8.8,p.eye,{sleepy:.27})}</g>`+
    nose(64.4)+stroke('M50 68.4V70.6M42 70.4Q46.6 74.6 50 70.8Q55 75.6 61.4 68.6',ink,1.5)+
    path('M23 41C24 27 36 18 50 21C60 14 74 22 78 38C72 34 68 34 66 37C66 31 61 30 58 31C52 34 44 42 34 42C38 38 39 35 38 33C32 35 27 38 23 41Z','#8a4a2e')+
    path('M27 38C31 28 40 23 50 25C44 27 40 31 38 33C34 34 30 36 27 38ZM58 31C53 32 46 39 39 41C44 37 47 31 53 28C58 26 63 27 66 31C63 30 60 30 58 31ZM66 24C71 26 75 31 77 36C73 33 70 32 67 33C69 30 68 27 66 24Z','#c98452'),
  moon:p=>luna('smile')
}
const hats={
  owl:p=>`<g transform="rotate(-7 50 30)">${ellipse(48,24,25,9.6,p.coat)}${path('M27 27Q50 20 73 27L72 34Q50 27.4 28 34Z',p.coat)}${stroke('M28 32.6Q50 26 72 32.6',gold,2.2)}${stroke('M34 21.4Q40 18.6 47 18.4',p.tie,1,'opacity=".7"')}</g>
    ${path('M29 27C22 19 14 14 9 4C22 5 31 14 34 25Z',p.tie)}${stroke('M31 26Q22 14 11 6',p.cream,1)}${path('M30 24.6l3.4 4.6-3.4 4.6-3.4-4.6Z','#c3faff')}`,
  cat:(p,trade)=>trade==='clockworks'?`${path('M31 32Q32 18 50 17Q68 18 69 32Z','#643747')}${path('M29.6 33Q50 25 70.4 33L70 36.6Q50 29 30 36.6Z',gold)}<circle cx="50" cy="24" r="4.8" fill="${gold}"/><circle cx="50" cy="24" r="3.1" fill="#fff3d8"/>${stroke('M50 22V24L51.6 25',ink,.9)}${spectacles(13.5,51,11)}`:
    `${path('M23 26Q27 15 50 13Q73 15 77 26L72 32H28Z','#2b3a72')}${path('M27.4 31Q50 24 72.6 31L72 36Q50 29.4 28 36Z',gold)}${path('M27 36.4Q50 27.4 73 36.4Q50 41.6 27 36.4Z','#1a2046')}${path('M50 19l3.6 4.6L50 28.4l-3.6-4.8Z','#8ff6f0')}${both(stroke('M45 23Q37 20 32 23M45 25.6Q39 24 35 26.4','#ffe0a0',1.1))}`,
  moth:()=>'',
  otter:p=>`${stroke('M22 40Q50 26 78 40','#4a2338',4.2)}${both(`<circle cx="38" cy="32" r="9.4" fill="${deep}"/><circle cx="38" cy="32" r="7.4" fill="#67b9c8"/>${path('M32.6 29.4Q36 25 41 26.4Q36 28 34 33Z','#e9ffff','opacity=".8"')}`)}${stroke('M47 31.6H53',gold,2.4)}`,
  rabbit:(p,trade)=>trade==='bakery'?`${path('M34 34Q24 25 31 17Q36 11 43 15Q50 7 58 14Q67 11 69 19Q73 27 65 34Q50 29 34 34Z','#fff6e8')}${path('M33.6 34Q50 28.6 65.4 34L64.6 38.4Q50 33 34.4 38.4Z',p.tie)}${stroke('M43 27V18M50 26V15M57 27V18','#e3cdb6',1)}`:
    `${path('M27 34Q29 21 50 20Q71 21 73 34Q50 27.6 27 34Z',p.coat)}${path('M27 33.4Q50 26.6 73 33.4L72.6 37Q50 30.4 27.4 37Z',p.tie)}${stroke('M27.2 33.6Q50 27 72.8 33.6',gold,1.1)}${path('M28 37.4Q50 29.6 72 37.4Q50 42 28 37.4Z','#3d2841')}<circle cx="50" cy="20" r="1.9" fill="${gold}"/>`,
  mouse:()=>'',fox:()=>'',moon:()=>''
}

// Luna is the only face that changes while she is on screen. Every mood is
// already in the drawing and a single attribute picks one, so the portrait
// beside the marker can laugh or doze without rebuilding anything.
export const moods=['smile','talk','cheer','wow','nap']
export function luna(mood='smile'){
  const eye=(x,y)=>`<g transform="translate(${x} ${y})"><g class="open">${ellipse(0,0,4.7,5.9,'#fffaf0')}${ellipse(.3,.4,3.8,4.9,'#8b5bd8')}${ellipse(.3,.6,2.2,3,'#2a1540')}${ellipse(-1.1,-1.9,1.5,1.7,'#fff')}${ellipse(1.5,2,.7,.8,'#fff')}
    ${stroke('M-4.9 -2.6Q0 -8.2 4.9 -2.8M-4.7 -3.4L-6.6 -5M-2.8 -5.2L-3.8 -7.3',ink,1.4)}</g>
    <g class="happy">${stroke('M-4.4 1.6Q0 -5.6 4.4 1.6',ink,1.9)}</g><g class="shut">${stroke('M-4.4 -.6Q0 4 4.4 -.6M-3.4 1.2L-4.6 3M0 2.2V4.2M3.4 1.2L4.6 3',ink,1.6)}</g></g>`
  return `<g class="moonface" data-mood="${mood}">
    ${path('M62 10C35 7 10 26 10 52C10 77 33 94 58 90C72 88 83 80 88 69C76 75 65 71 58 61C49 47 50 25 62 10Z','#e9a94f')}
    ${path('M58 12.4C34 12 13 29 13 52C13 74 34 90 56 87C67 85.6 76 80.6 82 74C71 75.6 62 71 55.4 62C46 48 47 27 58 12.4Z','#ffe3a0')}
    ${path('M42 17C27 23 16 36 16 52C16 60 18 67 22 73C18 53 26 32 42 17Z','#fff6d6','opacity=".8"')}
    ${ellipse(33,31,2.6,2.1,'#f2c676','opacity=".7"')}${ellipse(57,78,3,2.1,'#f2c676','opacity=".7"')}${ellipse(27,72,1.7,1.4,'#f2c676','opacity=".7"')}
    ${eye(25.4,48)}${eye(40.4,50.2)}
    ${ellipse(20.6,57.6,4,2.5,'#ff9b8b','opacity=".6"')}${ellipse(44,60,4,2.5,'#ff9b8b','opacity=".6"')}
    <g transform="translate(-2.4 0)"><g class="m-smile">${stroke('M31 59.6Q34.4 63.8 38.4 60.8',ink,1.5)}</g>
    <g class="m-talk">${path('M30.8 59.4Q35 61 39 60.4Q38 66.4 34.2 66.2Q31 65.6 30.8 59.4Z','#7c2b45')}${path('M32.6 64Q34.6 62.6 36.8 64.2Q35.6 66 34.2 66Q33 65.6 32.6 64Z','#ff8f9e')}</g>
    <g class="m-wow">${ellipse(34.6,62.4,2.5,3.1,'#7c2b45')}</g>
    <g class="m-nap">${stroke('M32.6 61.6Q34.6 63 36.8 62',ink,1.4)}</g></g></g>
    ${path('M76 31Q77 38 84 39Q77 40 76 47Q75 40 68 39Q75 38 76 31Z','#ffe9b0','class="spark"')}`
}

// A medallion. Shops add a wash of their own colour behind their keeper.
export function cameo({kind,trade='',city=0,coat,sky},{known=true}={}){
  const p={...pelts[kind],...(coat?{coat}:null)},id='cameo'+serial++
  const [glow,dusk]=sky||skies[city]||skies[0]
  const head=heads[kind](p)
  return `<svg class="cameo${known?'':' unknown'}" viewBox="0 0 100 100" aria-hidden="true">
    <defs><radialGradient id="${id}" cx=".5" cy=".38" r=".7"><stop stop-color="${glow}"/><stop offset="1" stop-color="${dusk}"/></radialGradient>
    <clipPath id="${id}c"><circle cx="50" cy="50" r="45.5"/></clipPath></defs>
    <circle cx="50" cy="50" r="49" fill="${deep}"/><circle cx="50" cy="50" r="47.6" fill="#ffe0a0"/><circle cx="50" cy="50" r="46" fill="url(#${id})"/>
    <g clip-path="url(#${id}c)"><g fill="#fff1cf" opacity=".55"><circle cx="18" cy="24" r="1"/><circle cx="80" cy="20" r="1.3"/><circle cx="86" cy="46" r=".8"/><circle cx="12" cy="50" r=".9"/><circle cx="64" cy="10" r=".7"/></g>
    <g class="who">${kind==='moon'?`<g transform="translate(3 2)">${head}</g>`:shoulders(p,kind,trade)+head+hats[kind](p,trade)}</g></g>
    <circle cx="50" cy="50" r="45.4" fill="none" stroke="#1c1030" stroke-opacity=".5" stroke-width="1.6"/></svg>`
}
export const hostCameo=room=>({kind:room.kind,trade:room.trade,city:room.city?.id??0,coat:room.trade==='inn'?undefined:shade(room.tint)})
export const guestCameo=room=>({kind:roomCast.guests[room.trade],city:room.city?.id??0})
// Shop tints were chosen for awnings in lamplight. Darken them for wool.
function shade(tint){
  const part=k=>Math.round((tint>>k&255)*.58+14).toString(16).padStart(2,'0')
  return '#'+part(16)+part(8)+part(0)
}
export const tradeKinds=Object.keys(trades)
