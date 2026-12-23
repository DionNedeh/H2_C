// Small paintings of everything a keeper can ask for, plus the pen sketches
// of the six creatures. Each is a string of SVG on a 64 by 64 field, so the
// choice cards at a workbench show an ingredient instead of only its name.
const p=(d,fill,more='')=>`<path d="${d}" fill="${fill}" ${more}/>`
const l=(d,color,w=2,more='')=>`<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" ${more}/>`
const e=(x,y,rx,ry,fill,more='')=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${more}/>`
const turn=(n,draw,cx=32,cy=32,from=0)=>Array.from({length:n},(_,i)=>`<g transform="rotate(${from+i*360/n} ${cx} ${cy})">${draw}</g>`).join('')
const wood='#4a2438',leaf='#5f9a78',shade='#22132e'

const stem=(top=30)=>l(`M32 ${top}Q30 48 33 60`,leaf,2.6)+p('M32 50Q20 50 17 42Q28 41 32 50Z',leaf)+p('M32.6 55Q43 53 46 45Q36 45 32.6 55Z','#7db78c')
const flower=(n,petal,tip,core,r=15,w=7)=>stem()+turn(n,e(32,24-r*.55,w,r*.62,petal)+e(32,20-r*.55,w*.55,r*.34,tip,'opacity=".7"'),32,24)+e(32,24,5,5,core)+e(30.6,22.6,1.6,1.3,'#fff','opacity=".6"')
const jar=(body,liquid,star='')=>p('M25 8H39V14H25Z','#b98252')+p('M27 14H37V22Q48 27 48 40Q48 56 32 57Q16 56 16 40Q16 27 27 22Z',body,'opacity=".45"')+
  p('M18.6 36Q32 31 45.4 36Q48 54 32 54.6Q16 54 18.6 36Z',liquid)+l('M27 14V22Q16 27 16 40Q16 56 32 57Q48 56 48 40Q48 27 37 22V14',"#fff3dc",1.6,'opacity=".85"')+l('M21.6 34Q22.6 29.6 27 27','#fff',2.4,'opacity=".8"')+
  e(27,46,1.8,1.8,'#fff','opacity=".55"')+e(36,41,1.3,1.3,'#fff','opacity=".55"')+star
const gear=(fill,light,dark)=>turn(10,p('M28.6 4.6H35.4L36.8 13H27.2Z',fill))+e(32,32,20.6,20.6,fill)+e(32,32,16,16,dark,'opacity=".32"')+turn(5,p('M29.8 16H34.2V30H29.8Z',light),32,32)+e(32,32,7,7,light)+e(32,32,3,3,shade)+l('M15.6 24A18.6 18.6 0 0 1 27 14.4','#fff',2,'opacity=".6"')
const glass=(fill,light)=>p('M32 5L51 24L41 58H23L13 24Z',fill)+p('M32 5L38 25L32 58L26 25Z',light,'opacity=".75"')+p('M13 24H51L38 25H26Z','#fff','opacity=".35"')+l('M32 5L51 24L41 58H23L13 24ZM13 24H51M32 5L26 25L32 58L38 25Z','#fff8e8',1.2,'opacity=".6"')
const frame=draw=>draw+p('M25 18H39L42 48H22Z','#ffd98a','opacity=".85"')+e(32,34,4,8,'#fff3c4')+l('M25 18H39L42 48H22ZM32 18V48',wood,2.6)+p('M21 16H43L38 10H26Z','#e2a95c')+p('M19 48H45L42 54H22Z','#e2a95c')+l('M32 10V5',"#e2a95c",2)
const book=(cover,mark)=>p('M12 12Q22 8 32 13Q42 8 52 12V52Q42 48 32 53Q22 48 12 52Z',cover)+p('M15 11Q24 7.4 32 12.4V50Q24 45.4 15 49Z','#fff2d8')+p('M49 11Q40 7.4 32 12.4V50Q40 45.4 49 49Z','#f3dfbb')+mark+l('M32 12.4V50','#b98d6a',1.2)
const ink=(fill,light)=>p('M24 14H40V22H24Z','#e2a95c')+p('M20 26Q22 21 27 21H37Q42 21 44 26L49 50Q49 56 43 56H21Q15 56 15 50Z','#fff3dc','opacity=".3"')+p('M18 38H46L48.4 50Q48 55 43 55H21Q16 55 15.6 50Z',fill)+p('M18 38Q32 34 46 38Q32 42 18 38Z',light)+
  l('M20 26Q22 21 27 21H37Q42 21 44 26L49 50Q49 56 43 56H21Q15 56 15 50Z','#fff3dc',1.5,'opacity=".8"')+p('M38 34Q48 18 58 4Q59 18 47 27Q43 31 40 36Z','#f6e8d2')+l('M37 38Q46 22 57 6',wood,1.2)
const cube=(x,y)=>p(`M${x} ${y}L${x+10} ${y-5}L${x+20} ${y}L${x+10} ${y+5}Z`,'#fffdf6')+p(`M${x} ${y}V${y+12}L${x+10} ${y+17}V${y+5}Z`,'#e6d6df')+p(`M${x+20} ${y}V${y+12}L${x+10} ${y+17}V${y+5}Z`,'#cbb6cc')
const crescent=p('M42 8Q12 12 13 36Q16 58 44 56Q28 48 28 34Q28 18 42 8Z','#e8a653')+p('M38 12Q17 17 17 36Q19 50 34 54Q23 46 23 34Q24 20 38 12Z','#ffd284')+[[21,24],[19,34],[23,44],[31,51]].map(([x,y])=>l(`M${x-4} ${y+2}Q${x+1} ${y+3} ${x+5} ${y-1}`,'#b86f31',1.8)).join('')
const round=e(32,34,23,21,'#cf7f3b')+e(32,31,21,18,'#f1b45f')+l('M20 27Q32 19 44 27M18 35Q32 27 46 35','#b86f31',2.2)+e(25,22,5,2.4,'#ffe2ac','opacity=".8"')
const braid=[0,1,2,3].map(i=>p(`M${8+i*11} ${40-i*7}Q${10+i*11} ${25-i*7} ${23+i*11} ${27-i*7}Q${27+i*11} ${38-i*7} ${16+i*11} ${44-i*7}Z`,i%2?'#f1b45f':'#e49b4a')+l(`M${12+i*11} ${38-i*7}Q${14+i*11} ${30-i*7} ${21+i*11} ${30-i*7}`,'#ffe0a6',1.6)).join('')

const table={
  inn:{
    Clover:stem(26)+[[32,14],[21,25],[43,25]].map(([x,y])=>p(`M32 28Q${x-9} ${y+6} ${x-7} ${y-4}Q${x-2} ${y-9} ${x} ${y-3}Q${x+2} ${y-9} ${x+7} ${y-4}Q${x+9} ${y+6} 32 28Z`,'#74bd7f')+e(x,y+1,2.6,1.6,'#c8efb8','opacity=".7"')).join(''),
    Thistle:stem()+p('M22 34Q18 24 24 20H40Q46 24 42 34Q32 42 22 34Z','#5d8f79')+[-36,-18,0,18,36].map(a=>`<g transform="rotate(${a} 32 30)">${l('M32 24V8','#c06be0',2.4)}</g>`).join('')+[-24,-12,0,12,24].map(a=>`<g transform="rotate(${a} 32 28)">${l('M32 22V6','#e7a2ff',2.2)}</g>`).join('')+l('M24 27L40 33M24 33L40 27','#3f6b5c',1.2),
    Moonflower:flower(6,'#e9ecff','#fff','#ffd98a',17,8)+l('M47 8A7 7 0 1 0 54 17A6 6 0 0 1 47 8','#ffe9b0',2),
    Sun:turn(10,p('M28.6 13L32 4L35.4 13Z','#f1b45f'))+e(32,32,19,19,'#cf7f3b')+e(32,31,16.6,16,'#ffd284')+l('M25 31Q32 25 39 31M25 38Q32 32 39 38','#cf7f3b',2),
    Crescent:crescent,
    Heart:p('M32 56C14 44 7 32 12 21C17 11 28 13 32 23C36 13 47 11 52 21C57 32 50 44 32 56Z','#cf7f3b')+p('M32 51C18 41 12 32 16 23.6C20 16 28 18 32 28C36 18 44 16 48 23.6C52 32 46 41 32 51Z','#e8687a')+e(22,25,4,2.6,'#ffc7c0','opacity=".85"')
  },
  bakery:{
    Crescent:crescent,Round:round,Braid:braid,
    'Sugar stars':[[21,22,11],[43,29,9],[27,44,10],[47,49,6]].map(([x,y,r])=>`<g transform="translate(${x} ${y})">${turn(5,p(`M0 ${-r}Q${r*.3} ${-r*.3} 0 0Q${-r*.3} ${-r*.3} 0 ${-r}Z`,'#fff1c4'),0,0)}<circle r="${r*.26}" fill="#ffc56b"/></g>`).join(''),
    Citrus:e(32,32,24,24,'#f0a23c')+e(32,32,21,21,'#fff0c4')+turn(8,p('M32 30L26.4 14.6Q32 10.6 37.6 14.6Z','#ffbe4d'))+e(32,32,2.4,2.4,'#fff0c4')+l('M14 25A19 19 0 0 1 25 14','#fff',2.2,'opacity=".7"'),
    Plum:e(32,36,20,20,'#5f2c71')+e(30,34,17,17,'#8a45a0')+l('M33 18Q27 36 33 54','#5f2c71',2)+l('M33 18Q34 9 41 6',wood,2.6)+p('M36 13Q44 6 53 11Q46 18 36 13Z',leaf)+e(23,28,4,6,'#d8a4ea','opacity=".7"')
  },
  clockworks:{Brass:gear('#d99a45','#ffd27c','#8c5524'),Silver:gear('#a9b3c9','#eef3ff','#5b647f'),Copper:gear('#c0663f','#ffab7a','#743420')},
  apothecary:{
    Rose:stem(28)+e(32,24,17,16,'#c43a63')+p('M17 24Q22 10 34 11Q47 13 47 26Q38 18 32 22Q22 18 17 24Z','#e8687f')+p('M24 27Q26 18 34 19Q41 21 40 28Q34 24 31 28Q28 24 24 27Z','#ff9fae')+l('M29 27Q32 21 37 25Q37 31 32 31','#8f2147',1.8),
    Lavender:[-14,0,14].map(a=>`<g transform="rotate(${a} 32 60)">${l('M32 60V30',leaf,2.2)}${[0,1,2,3,4].map(i=>e(28.4,30-i*5.4,3.4,3,'#9f7be6')+e(35.6,30-i*5.4,3.4,3,'#c1a3f7')).join('')}${e(32,4.6,2.8,3.4,'#dcc8ff')}</g>`).join(''),
    Lotus:p('M6 46Q32 60 58 46Q48 58 32 58Q16 58 6 46Z',leaf)+[-52,52,-28,28,0].map((a,i)=>`<g transform="rotate(${a} 32 50)">${p('M32 50Q20 32 32 14Q44 32 32 50Z',['#5f8fe0','#5f8fe0','#83b4f4','#83b4f4','#c4e2ff'][i])}</g>`).join('')+e(32,45,4,4.6,'#ffd98a'),
    Pink:jar('#ffd2df','#f27fa3'),Violet:jar('#dccbff','#9a6ae0'),Blue:jar('#c6e4ff','#4b9fe6')
  },
  lanterns:{
    Amber:glass('#e8942f','#ffd27c'),Lilac:glass('#9c72d6','#dcc3ff'),'Sea glass':glass('#3fae9f','#b2f5e4'),
    Scales:frame([0,1,2].map(r=>[0,1,2,3].map(i=>p(`M${11+i*11+(r%2)*5} ${20+r*10}a5.6 6 0 0 0 11 0Z`,r%2?'#e48a4c':'#f6b568')).join('')).join('')),
    Wings:frame(p('M24 24Q6 8 3 26Q3 40 23 40Z','#c79af0')+p('M40 24Q58 8 61 26Q61 40 41 40Z','#c79af0')+l('M22 28Q10 22 7 27M22 35Q12 34 8 32M42 28Q54 22 57 27M42 35Q52 34 56 32','#f1ddff',1.4)),
    Fins:frame(p('M23 22Q6 24 3 44Q16 40 22 45Z','#53bcae')+p('M41 22Q58 24 61 44Q48 40 42 45Z','#53bcae')+l('M22 28Q11 32 7 40M22 35Q15 37 12 40M42 28Q53 32 57 40M42 35Q49 37 52 40','#d2fff2',1.4))
  },
  library:{
    Woodland:book('#4f7f5e',p('M23.4 18L30 30H26.4L31 38H16L20.6 30H17Z','#5f9a78')+l('M23.4 38V43M36 22H45M36 28H46M36 34H43','#a5846a',1.8)),
    River:book('#3f78a8',l('M17 22Q20 18 23.4 22T30 22M17 30Q20 26 23.4 30T30 30M17 38Q20 34 23.4 38T30 38','#4b9fc9',2.2)+l('M36 22H45M36 28H46M36 34H43','#a5846a',1.8)),
    Insects:book('#8a5596',e(20.4,26,4.4,6,'#b98ae0')+e(26.6,26,4.4,6,'#b98ae0')+e(21,35,3.4,4.4,'#d9b6f4')+e(26,35,3.4,4.4,'#d9b6f4')+l('M23.4 20V40M23.4 21L20 16M23.4 21L27 16','#5a3553',1.6)+l('M36 22H45M36 28H46M36 34H43','#a5846a',1.8)),
    Gold:ink('#dc9a32','#ffd98a'),Silver:ink('#8d98b4','#e4ecff'),Blue:ink('#3d6fc4','#9cc4ff')
  },
  teahouse:{
    Rose:flower(7,'#ef87a4','#ffd0d8','#ffd98a',15,8),
    Mint:l('M32 60Q30 40 33 12',leaf,2.6)+[[14,18],[26,20],[38,20]].map(([y,w])=>p(`M32 ${y+8}Q${32-w*.5} ${y-6} ${32-w} ${y+4}Q${32-w*.6} ${y+16} 32 ${y+8}Z`,'#7fd6a4')+p(`M32 ${y+8}Q${32+w*.5} ${y-6} ${32+w} ${y+4}Q${32+w*.6} ${y+16} 32 ${y+8}Z`,'#5fbd8c')+l(`M32 ${y+8}L${32-w*.7} ${y+4}M32 ${y+8}L${32+w*.7} ${y+4}`,'#e0ffe9',1)).join('')+p('M33 14Q25 8 33 2Q41 8 33 14Z','#a5efc0'),
    Jasmine:[[22,22,1],[44,28,.78],[29,45,.7]].map(([x,y,k])=>`<g transform="translate(${x} ${y}) scale(${k})">${turn(5,e(0,-9.6,5,8.6,'#fffdf4')+l('M0 -4V-13','#e8d6b0',1),0,0)}<circle r="3.6" fill="#ffd269"/></g>`).join('')+p('M34 36Q48 38 54 50Q40 52 34 36Z',leaf),
    'One cube':cube(22,28),'Two cubes':cube(10,30)+cube(33,30),'Three cubes':cube(11,37)+cube(33,37)+cube(22,18)
  }
}
export const wareFor=(trade,name)=>table[trade]?.[name]
export const ware=(trade,name)=>`<svg class="ware" viewBox="0 0 64 64" aria-hidden="true">${wareFor(trade,name)||''}</svg>`

// Nyx's own pen, for creatures already watched. Brown ink, no colour.
const pen='#5a3550',wash='#c58f77'
const sketches={
  hare:p('M14 46Q12 34 26 32Q34 30 40 34Q52 36 51 47Q40 52 14 46Z',wash,'opacity=".28"')+l('M39 34Q36 12 42 8Q49 12 44 33M46 34Q50 14 56 14Q59 22 50 36M39 34Q50 31 54 39Q55 45 47 46M39 34Q20 26 13 40Q9 50 20 51H50Q53 47 47 46M20 51Q22 43 30 45M13 41Q7 39 8 45Q11 48 14 46',pen,1.7)+e(48,38.6,1.3,1.6,pen)+l('M53 41L60 40M53 42.4L59 44',pen,.9),
  ray:p('M4 28Q24 14 34 22Q46 14 60 26Q46 30 38 40Q34 48 28 40Q20 30 4 28Z',wash,'opacity=".28"')+l('M4 28Q24 12 34 22Q46 13 60 26Q46 30 38 40Q34 48 28 40Q20 30 4 28ZM33 43Q30 54 18 58M16 25Q26 24 31 31M50 24Q41 25 37 31',pen,1.7)+e(31,25,1.2,1.4,pen)+e(37,25,1.2,1.4,pen)+l('M46 48Q52 45 56 48M42 54Q50 51 57 55',pen,.9),
  mouse:p('M12 44Q12 26 30 26Q46 26 50 42Q44 52 12 48Z',wash,'opacity=".28"')+l('M50 42Q44 26 28 27Q10 30 11 45Q14 51 46 49Q53 47 50 42M38 28Q34 14 43 14Q51 17 45 30M11 45Q2 44 4 34Q6 28 10 31M50 42L56 43M48 45L56 47',pen,1.7)+e(44,37,1.3,1.6,pen)+`<circle cx="25" cy="38" r="5" fill="none" stroke="${pen}" stroke-width="1.4"/>`+l('M25 38V34.6M25 38L27.6 39M25 31V28M25 28H22M25 28H28',pen,1.2),
  moth:p('M32 24Q12 6 6 22Q6 38 30 38Q12 42 18 52Q30 54 32 40Q34 54 46 52Q52 42 34 38Q58 38 58 22Q52 6 32 24Z',wash,'opacity=".28"')+l('M31 26Q12 6 6 22Q6 38 30 38Q12 42 18 52Q30 54 32 42Q34 54 46 52Q52 42 34 38Q58 38 58 22Q52 6 33 26M32 20V46M32 20Q28 10 22 9M32 20Q36 10 42 9',pen,1.7)+`<circle cx="17" cy="25" r="4" fill="none" stroke="${pen}" stroke-width="1.3"/><circle cx="47" cy="25" r="4" fill="none" stroke="${pen}" stroke-width="1.3"/>`,
  bell:p('M12 32Q14 10 32 10Q50 10 52 32Q42 38 32 34Q22 38 12 32Z',wash,'opacity=".28"')+l('M12 32Q14 10 32 10Q50 10 52 32Q47 37 42 33Q37 38 32 34Q27 38 22 33Q17 37 12 32ZM20 36Q16 46 21 56M28 37Q31 46 27 58M36 37Q33 47 38 57M44 36Q49 46 43 55M22 20Q26 15 31 15',pen,1.7)+l('M52 46l5 -2l-1 4ZM7 50l5 -2l-1 4Z',pen,1.1)
}
export const sketch=kind=>`<svg class="sketch" viewBox="0 0 64 64" aria-hidden="true"><g stroke-linecap="round" stroke-linejoin="round">${sketches[kind]}</g></svg>`
