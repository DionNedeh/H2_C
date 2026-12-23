import {texture,random} from './art.js'
import {tau} from './motion.js'
import {reads} from './noise.js'

// One sheet holds everything that can be seen through a lit window. The
// first eight cells are back walls. The next four are neighbours, painted as
// flat shadows facing right. The last four stand on a sill, except for the
// second of them, which is the far side of a train compartment.
const cells=16,rooms=8,neighbours=8,berth=14

const oak='#7a4636',oakLight='#b0714a',cream='#ffe6bf',ink='#3a1e33'
function wallpaper(c,base,stripe,motif,rnd){
  const wash=c.createLinearGradient(0,0,0,256)
  wash.addColorStop(0,base);wash.addColorStop(1,stripe)
  c.fillStyle=wash;c.fillRect(0,0,256,256)
  c.fillStyle='#ffffff14'
  for(let i=0;i<9;i++)c.fillRect(i*32,0,14,168)
  c.fillStyle=motif
  for(let j=0;j<6;j++)for(let i=0;i<9;i++){
    const x=i*32+(j%2)*16,y=18+j*26
    c.beginPath();c.moveTo(x,y-5);c.lineTo(x+3,y);c.lineTo(x,y+5);c.lineTo(x-3,y);c.fill()
  }
  // Panelled dado, a picture rail and a skirting board.
  c.fillStyle=oak;c.fillRect(0,170,256,86)
  c.fillStyle=oakLight;c.fillRect(0,168,256,5);c.fillRect(0,20,256,3)
  for(let i=0;i<6;i++){
    c.fillStyle='#0000001f';c.fillRect(8+i*43,181,32,52)
    c.fillStyle='#ffd9a02c';c.fillRect(8+i*43,181,32,2)
  }
  c.fillStyle=ink;c.fillRect(0,244,256,12)
  for(let i=0;i<120;i++){
    c.fillStyle=rnd()>.5?'#ffffff0b':'#2b10200f'
    c.fillRect(rnd()*256,rnd()*256,2+rnd()*9,1+rnd()*3)
  }
}
const pots=['#c8623f','#4d8f94','#e3a24e','#8b5a9e','#d98aa0','#5b7fb8']
function books(c,x,y,w,h,rnd){
  c.fillStyle='#3c1f2b';c.fillRect(x,y-h,w,h)
  for(let u=x+2;u<x+w-6;){
    const wide=5+rnd()*7,tall=h*(.58+rnd()*.34)
    if(rnd()<.12){u+=wide;continue}
    c.fillStyle=pots[Math.floor(rnd()*6)];c.fillRect(u,y-tall,wide-1,tall)
    c.fillStyle='#ffe4a28c';c.fillRect(u+1,y-tall*.8,wide-3,2)
    u+=wide
  }
  c.fillStyle=oakLight;c.fillRect(x-3,y,w+6,5)
}
function frame(c,x,y,w,h,sky,mark){
  c.fillStyle='#e9b465';c.fillRect(x-4,y-4,w+8,h+8)
  c.fillStyle=sky;c.fillRect(x,y,w,h)
  c.fillStyle=cream;c.beginPath();c.arc(x+w*.6,y+h*.42,Math.min(w,h)*.21,0,tau);c.fill()
  if(mark){c.fillStyle=sky;c.beginPath();c.arc(x+w*.69,y+h*.36,Math.min(w,h)*.18,0,tau);c.fill()}
}
function fern(c,x,y,s,tone){
  c.fillStyle=tone
  for(let k=0;k<11;k++){
    const a=-2.75+k*.24
    c.beginPath();c.ellipse(x+Math.cos(a)*s*.62,y+Math.sin(a)*s*.62,s*.52,s*.11,a,0,tau);c.fill()
  }
}
function pot(c,x,y,s,tone,leaf){
  fern(c,x,y-s*.7,s,leaf)
  c.fillStyle=tone;c.beginPath();c.moveTo(x-s*.4,y-s*.7);c.lineTo(x+s*.4,y-s*.7);c.lineTo(x+s*.28,y);c.lineTo(x-s*.28,y);c.fill()
}
function dial(c,x,y,r,a){
  c.fillStyle='#d99a50';c.beginPath();c.arc(x,y,r,0,tau);c.fill()
  c.fillStyle=cream;c.beginPath();c.arc(x,y,r*.82,0,tau);c.fill()
  c.strokeStyle=ink;c.lineWidth=Math.max(2,r*.1)
  c.beginPath();c.moveTo(x+Math.cos(a)*r*.6,y+Math.sin(a)*r*.6);c.lineTo(x,y);c.lineTo(x,y-r*.45);c.stroke()
}
function candle(c,x,y,h){
  c.fillStyle=cream;c.fillRect(x-3,y-h,6,h)
  c.fillStyle='#ffd06d';c.beginPath();c.ellipse(x,y-h-6,3.4,7,0,0,tau);c.fill()
}
const walls=[
  // A reading room with a ladder.
  (c,rnd)=>{
    wallpaper(c,'#b0697a','#8f5468','#ffcf9c3d',rnd)
    for(let j=0;j<5;j++)books(c,16,64+42*j,224,34,rnd)
    c.strokeStyle='#e0a35c';c.lineWidth=5
    for(const x of [150,176]){c.beginPath();c.moveTo(x+10,24);c.lineTo(x-8,250);c.stroke()}
    c.lineWidth=4
    for(let j=0;j<8;j++){c.beginPath();c.moveTo(156-j*2,48+j*26);c.lineTo(182-j*2,48+j*26);c.stroke()}
  },
  // A hearth, with the moon over the mantel.
  (c,rnd)=>{
    wallpaper(c,'#c98a63','#a8664f','#ffe2a644',rnd)
    c.fillStyle='#8b5a50';c.fillRect(64,120,128,136)
    for(let j=0;j<10;j++)for(let i=0;i<6;i++){
      c.fillStyle=['#a4675a','#935347','#b07a62'][(i*2+j)%3];c.fillRect(66+i*21+(j%2)*8,122+j*13,18,11)
    }
    c.fillStyle='#260f1c';c.beginPath();c.arc(128,200,40,Math.PI,0);c.lineTo(168,252);c.lineTo(88,252);c.fill()
    c.fillStyle='#ff9b3f';c.beginPath();c.moveTo(100,250);c.quadraticCurveTo(108,205,122,222);c.quadraticCurveTo(130,180,142,218);c.quadraticCurveTo(156,212,156,250);c.fill()
    c.fillStyle='#ffe08a';c.beginPath();c.moveTo(114,250);c.quadraticCurveTo(126,212,142,250);c.fill()
    c.fillStyle=oakLight;c.fillRect(52,112,152,11)
    frame(c,100,34,56,56,'#33406f',true)
    candle(c,74,112,20);candle(c,184,112,26);dial(c,54,72,13,2)
  },
  // A kitchen: plates above, copper below.
  (c,rnd)=>{
    wallpaper(c,'#93a08a','#7a8676','#fff0c23a',rnd)
    for(const y of [66,112]){
      c.fillStyle=oakLight;c.fillRect(20,y,150,5)
      for(let k=0;k<6;k++){
        c.fillStyle=k%2?'#eaf1ec':'#8fb7c9';c.beginPath();c.arc(34+k*24,y-12,11,0,tau);c.fill()
        c.fillStyle='#ffffff66';c.beginPath();c.arc(34+k*24,y-12,6,0,tau);c.fill()
      }
    }
    c.fillStyle='#6a4238';c.fillRect(178,28,68,4)
    for(let k=0;k<3;k++){
      const x=190+k*22,r=10+k*2
      c.fillStyle='#d7814b';c.fillRect(x-1,32,3,20);c.beginPath();c.arc(x,58+k*3,r,0,tau);c.fill()
      c.fillStyle='#ffc58866';c.beginPath();c.arc(x-3,54+k*3,r*.4,0,tau);c.fill()
    }
    c.fillStyle='#3d3348';c.fillRect(170,150,78,96)
    c.fillStyle='#ff9d4c';c.fillRect(184,190,50,26)
    c.fillStyle='#d7814b';c.beginPath();c.arc(208,140,16,0,tau);c.fill()
    pot(c,42,168,30,pots[0],'#4f7a52')
  },
  // A clockmaker’s wall.
  (c,rnd)=>{
    wallpaper(c,'#7787a4','#61708f','#ffe2a63a',rnd)
    dial(c,86,82,46,.4);dial(c,176,52,22,2.4);dial(c,206,112,17,-.6);dial(c,160,116,13,1.4)
    c.fillStyle=oak;c.fillRect(196,136,40,110)
    c.fillStyle='#1f1226';c.fillRect(203,146,26,74)
    c.strokeStyle='#e9b465';c.lineWidth=3;c.beginPath();c.moveTo(216,146);c.lineTo(212,200);c.stroke()
    c.fillStyle='#ffd37e';c.beginPath();c.arc(212,204,7,0,tau);c.fill()
    c.fillStyle=oakLight;c.fillRect(20,176,140,8)
    for(let k=0;k<5;k++){c.fillStyle=pots[k];c.fillRect(30+k*25,160-k%2*6,14,16+k%2*6)}
  },
  // A parlour, with an upright piano under three pictures.
  (c,rnd)=>{
    wallpaper(c,'#c0757a','#9b586b','#ffd6a03d',rnd)
    frame(c,26,38,50,40,'#4d6a94',false);frame(c,98,32,44,54,'#6a4a86',true);frame(c,166,42,60,38,'#3f6a74',false)
    c.fillStyle='#4a2633';c.fillRect(48,136,146,110)
    c.fillStyle='#2b1422';c.fillRect(48,178,146,8)
    c.fillStyle=cream;c.fillRect(56,182,130,9)
    c.fillStyle='#2b1422';for(let k=0;k<17;k++)c.fillRect(61+k*7.6,182,3,5)
    c.fillStyle='#e9b465';c.fillRect(48,134,146,4)
    candle(c,62,134,20);candle(c,180,134,16);pot(c,122,134,17,pots[1],'#60885a')
    pot(c,226,250,44,pots[2],'#41684f')
  },
  // A winter garden.
  (c,rnd)=>{
    wallpaper(c,'#8fa083','#6f836f','#fff0c238',rnd)
    for(let k=0;k<4;k++){
      const x=30+k*66,y=44+k%2*20
      c.strokeStyle=oak;c.lineWidth=2;c.beginPath();c.moveTo(x,0);c.lineTo(x,y);c.stroke()
      pot(c,x,y+18,25,pots[k+1],k%2?'#3f6b4c':'#5c8a56')
      for(let j=0;j<7;j++){c.fillStyle=j%2?'#3f6b4c':'#5c8a56';c.beginPath();c.ellipse(x+Math.sin(j*2)*8,y+12+j*9,5,3,j,0,tau);c.fill()}
    }
    c.fillStyle=oakLight;c.fillRect(20,170,216,7)
    for(let k=0;k<5;k++)pot(c,40+k*44,170,21,pots[k],k%2?'#4d7a4e':'#6d9360')
    pot(c,60,250,48,pots[0],'#33594a');pot(c,196,250,42,pots[3],'#4d7a4e')
  },
  // A bunk under a quilt of stars.
  (c,rnd)=>{
    wallpaper(c,'#7a6ba4','#5f5389','#ffe9ac4d',rnd)
    c.strokeStyle='#e9b465';c.lineWidth=2
    for(let k=0;k<4;k++){
      const x=140+k*26,y=36+Math.sin(k*2)*13
      c.beginPath();c.moveTo(x,0);c.lineTo(x,y);c.stroke()
      c.fillStyle=k===1?cream:'#ffcf7a';c.beginPath();c.arc(x,y+6,k===1?11:6,0,tau);c.fill()
    }
    c.fillStyle='#6d4152';c.fillRect(20,86,10,164);c.fillRect(216,150,10,100);c.fillRect(20,176,206,12)
    c.fillStyle='#b4566a';c.beginPath();c.moveTo(66,154);c.quadraticCurveTo(140,136,218,158);c.lineTo(218,210);c.lineTo(66,210);c.fill()
    c.fillStyle='#ffdf9b';for(let k=0;k<12;k++)c.fillRect(80+k%6*23,162+Math.floor(k/6)*22+k%2*5,5,5)
    c.fillStyle=cream;c.beginPath();c.ellipse(50,160,24,13,-.2,0,tau);c.fill()
    frame(c,48,36,40,40,'#28345f',true)
  },
  // A stillroom of coloured bottles.
  (c,rnd)=>{
    wallpaper(c,'#6f9a94','#567c7c','#ffe9ac3d',rnd)
    for(let j=0;j<3;j++){
      const y=74+j*44
      c.fillStyle='#2f2136';c.fillRect(18,y-36,220,36)
      for(let k=0;k<10;k++){
        const h=14+rnd()*15,x=28+k*21
        c.fillStyle=['#7fe0d4','#f59ab0','#ffc261','#a98bf0','#8fc7ff'][Math.floor(rnd()*5)]
        c.beginPath();c.arc(x+4,y-7,7,0,tau);c.fill();c.fillRect(x+1,y-h,6,h-6)
        c.fillStyle='#fff6d977';c.fillRect(x+1,y-12,2,8)
      }
      c.fillStyle=oakLight;c.fillRect(14,y,228,5)
    }
    c.strokeStyle='#e9b465';c.lineWidth=4
    c.beginPath();c.moveTo(150,206);c.lineTo(150,176);c.moveTo(118,182);c.lineTo(182,178);c.stroke()
    c.fillStyle='#e9b465';for(const x of [118,182]){c.beginPath();c.arc(x,196,14,0,Math.PI);c.fill()}
    pot(c,52,206,30,pots[4],'#4d7a4e')
  }
]
// Neighbours, as a lamp behind them would cut them out. Each is a plain
// silhouette with its feet on the bottom edge.
const shapes=[
  // A fox with a scarf and a tall ear on each side.
  c=>{
    c.beginPath();c.ellipse(122,196,42,62,0,0,tau);c.fill()
    c.beginPath();c.ellipse(126,108,38,33,0,0,tau);c.fill()
    c.beginPath();c.moveTo(150,96);c.lineTo(190,114);c.lineTo(150,126);c.fill()
    for(const x of [104,136]){c.beginPath();c.moveTo(x-14,90);c.lineTo(x-2,42);c.lineTo(x+15,86);c.fill()}
    c.beginPath();c.moveTo(88,210);c.bezierCurveTo(20,226,12,150,40,126);c.bezierCurveTo(42,170,66,180,94,180);c.fill()
    c.fillRect(92,134,62,15);c.fillRect(140,140,15,44)
  },
  // A cat in a shawl, carrying a lamp.
  c=>{
    c.beginPath();c.moveTo(70,256);c.quadraticCurveTo(82,140,126,130);c.quadraticCurveTo(170,140,176,256);c.fill()
    c.beginPath();c.arc(126,104,35,0,tau);c.fill()
    for(const s of [-1,1]){c.beginPath();c.moveTo(126+s*32,98);c.lineTo(126+s*30,50);c.lineTo(126+s*5,74);c.fill()}
    c.lineWidth=9;c.beginPath();c.moveTo(78,236);c.bezierCurveTo(30,240,54,180,28,168);c.stroke()
    c.lineWidth=8;c.beginPath();c.moveTo(158,166);c.lineTo(202,158);c.stroke()
    c.fillRect(194,158,18,28)
  },
  // An owl with a book.
  c=>{
    c.beginPath();c.ellipse(124,176,50,82,0,0,tau);c.fill()
    c.beginPath();c.ellipse(124,96,44,36,0,0,tau);c.fill()
    for(const s of [-1,1]){c.beginPath();c.moveTo(124+s*42,92);c.lineTo(124+s*40,48);c.lineTo(124+s*10,66);c.fill()}
    c.beginPath();c.moveTo(160,98);c.lineTo(180,108);c.lineTo(160,114);c.fill()
    c.save();c.translate(178,170);c.rotate(-.3);c.fillRect(-6,-20,34,38);c.restore()
    c.fillRect(104,244,12,12);c.fillRect(132,244,12,12)
  },
  // A rabbit in an apron, with a cup.
  c=>{
    c.beginPath();c.ellipse(124,196,44,62,0,0,tau);c.fill()
    c.beginPath();c.ellipse(130,112,33,31,0,0,tau);c.fill()
    for(const [x,r] of [[112,-.16],[138,.1]]){c.beginPath();c.ellipse(x,56,10,38,r,0,tau);c.fill()}
    c.beginPath();c.arc(78,218,17,0,tau);c.fill()
    c.lineWidth=11;c.beginPath();c.moveTo(150,166);c.lineTo(190,160);c.stroke()
    c.fillRect(184,146,24,20);c.lineWidth=4;c.beginPath();c.arc(210,155,7,0,tau);c.stroke()
  }
]
const sill=[
  c=>pot(c,128,256,86,'#000','#000'),
  // A cat sits with its back to the room.
  c=>{
    c.beginPath();c.moveTo(70,256);c.bezierCurveTo(66,170,96,140,120,134);c.bezierCurveTo(160,140,180,190,178,256);c.fill()
    c.beginPath();c.arc(122,108,37,0,tau);c.fill()
    for(const s of [-1,1]){c.beginPath();c.moveTo(122+s*34,104);c.lineTo(122+s*31,54);c.lineTo(122+s*4,78);c.fill()}
    c.lineWidth=16;c.beginPath();c.moveTo(166,242);c.bezierCurveTo(222,250,232,214,214,190);c.stroke()
  },
  null,
  // A small telescope beside a stack of books and a candle.
  c=>{
    c.save();c.translate(108,120);c.rotate(-.5);c.fillRect(-62,-15,110,30);c.fillRect(42,-21,32,42);c.fillRect(-82,-9,24,18);c.restore()
    c.lineWidth=9
    for(const x of [66,108,150]){c.beginPath();c.moveTo(108,128);c.lineTo(x,256);c.stroke()}
    for(let k=0;k<4;k++)c.fillRect(182-k%2*6,240-k*17,58,14)
    c.fillRect(204,158,10,34)
  }
]
// Facing seats, a luggage rack, and the dusk going by in the far window.
function compartment(c){
  const wood=c.createLinearGradient(0,0,0,256)
  wood.addColorStop(0,'#c0826a');wood.addColorStop(1,'#83483f')
  c.fillStyle=wood;c.fillRect(0,0,256,256)
  const dusk=c.createLinearGradient(0,56,0,166)
  dusk.addColorStop(0,'#2b2d67');dusk.addColorStop(.7,'#9a5c91');dusk.addColorStop(1,'#f4a26e')
  c.fillStyle='#e9b465';c.fillRect(74,50,108,122)
  c.fillStyle=dusk;c.fillRect(80,56,96,110)
  c.fillStyle='#fff3cf';for(let k=0;k<9;k++)c.fillRect(86+k*37%86,62+k*23%56,2,2)
  c.fillStyle='#e9b465';c.fillRect(126,56,4,110)
  c.fillStyle='#d8a05b';c.fillRect(0,34,256,4)
  for(let k=0;k<9;k++)c.fillRect(8+k*29,20,2,16)
  c.fillStyle='#7d3c4d';c.fillRect(18,12,52,22);c.fillStyle='#4a6f7e';c.fillRect(186,8,44,26)
  for(const x of [0,190]){
    c.fillStyle='#a23b52';c.beginPath();c.moveTo(x,256);c.lineTo(x,136);c.quadraticCurveTo(x+33,112,x+66,136);c.lineTo(x+66,256);c.fill()
    c.fillStyle='#ffd99c40';for(let j=0;j<3;j++)for(let i=0;i<3;i++){c.beginPath();c.arc(x+13+i*20,154+j*24,4,0,tau);c.fill()}
    c.fillStyle='#fff0d2';c.fillRect(x+13,126,40,16)
  }
}
let sheet
export function roomSheet(){
  if(sheet)return sheet
  const rnd=random(5419)
  return sheet=texture(1024,c=>{
    for(let n=0;n<cells;n++){
      c.save();c.translate(256*(n%4),256*Math.floor(n/4))
      c.beginPath();c.rect(0,0,256,256);c.clip()
      if(n<rooms)walls[n](c,rnd)
      else if(n===berth)compartment(c)
      else{
        c.fillStyle=c.strokeStyle='#000';c.lineCap=c.lineJoin='round'
        ;(n<12?shapes[n-neighbours]:sill[n-12])(c)
      }
      c.restore()
    }
  })
}

// Vertex half. A pane and the fanlight above it look into one room, so both
// measure from the line where the arch springs, in widths of the window.
export const roomVertex=`
  bool fan=finishId==10.;
  if(finishId==6.||fan||finishId==11.){
    vec3 n=fan||abs(normal.y)>.7?vec3(0.,0.,1.):normal;
    vec3 across=normalize(cross(vec3(0.,1.,0.),n));
    mat4 place=modelViewMatrix*instanceMatrix;
    vec3 look=(place*vec4(transformed,1.)).xyz;
    gaze=vec3(dot(look,normalize((place*vec4(across,0.)).xyz)),
      dot(look,normalize((place*vec4(0.,1.,0.,0.)).xyz)),
      dot(look,normalize((place*vec4(n,0.)).xyz)));
    float run=abs(dot(dims,across)),span=run*(fan?2.1008:1.);
    pane=vec3(dot(position,across)*run,(fan?position.y:position.y-.5)*dims.y,0.)/span;
    pane.z=fan?0.:dims.y/span;
    // Neighbours are told apart by where they live and by the shade they
    // chose for their lamp. Round first, so that both halves of one window
    // agree to the last bit.
    vec3 door=floor((instanceMatrix*vec4(0.,fan?0.:.5,0.,1.)).xyz*7.+.5);
    lodger=fract(sin(dot(door,vec3(12.9898,78.233,37.719)))*43758.5453);
    #ifdef USE_INSTANCING_COLOR
      lodger=fract(lodger+dot(floor(instanceColor*63.+.5),vec3(.137,.291,.573)));
    #endif
  }
`
export const roomVaryings='varying vec3 pane, gaze; flat varying float lodger;\n'

// Fragment half: a box behind the glass, a lamp hung in it, whoever is home,
// whatever stands on the sill and the curtains. All of it is worked out from
// one ray, with three reads of the sheet at most.
export const roomFragment=reads+`
uniform sampler2D recess;
uniform float hearth;
vec2 cellAt(float n,vec2 w){
  return (vec2(mod(n,4.),3.-floor(n*.25))+clamp(w,.015,.985))*.25;
}
// Light through a set of coloured quarries, for the round heads.
vec3 stained(float k){
  return k<.2?vec3(1.,.5,.42):k<.42?vec3(1.,.8,.42):k<.6?vec3(.45,.86,.86):k<.8?vec3(.74,.56,1.):vec3(1.,.93,.78);
}
// How the glass and the slant of the view change from pixel to pixel is
// measured by the caller, before it has asked whether this is a window. A
// slope measured in here would make some drivers furnish a room behind every
// stone of the town.
vec3 roomLight(vec3 tint,vec3 sky,float along,float away,vec4 paneTo,vec4 slantTo){
  vec4 dice=fract(lodger*vec4(1.,17.313,113.71,911.37));
  bool coach=surfaceKind==11.,arch=surfaceKind==10.;
  float home=coach?1.:smoothstep(.035,.16,dot(tint,vec3(.3,.55,.15)));
  float waver=sin(hearth*1.7+lodger*40.)+.6*sin(hearth*2.9+lodger*91.)+.4*sin(hearth*4.3+dice.y*60.);
  float candle=step(.68,dice.w),fire=coach?0.:step(dice.y,.3);
  vec3 lampTint=mix(vec3(1.,.73,.38),vec3(1.,.6,.33),dice.z);
  lampTint=mix(lampTint,vec3(1.,.8,.55),step(.8,dice.x)*.7);
  lampTint*=mix(vec3(1.),tint*1.4,.5);
  float power=(.92+.5*dice.y)*(1.+candle*.075*waver);
  // The averages a far window settles to, so that none of them crawls.
  vec3 calm=mix(vec3(.052,.056,.13),lampTint*(.68+.2*dice.y),home);
  float close=1.-smoothstep(26.,54.,away);
  if(close<=0.)return calm+sky*.12;
  vec3 ray=normalize(vec3(gaze.xy,min(gaze.z,-.001)));
  float left=coach?1.12:.74+.44*dice.x,right=coach?1.12:.74+.44*(1.-dice.x);
  float deep=coach?1.5:1.05+.85*dice.y,top=.74,base=-max(1.38,pane.z+.1);
  vec3 stepIn=vec3(((ray.x>0.?right:-left)-pane.x)/ray.x,((ray.y>0.?top:base)-pane.y)/ray.y,-deep/ray.z);
  // The back wall is read for every pixel, wherever the ray ends, so that
  // the picture keeps an even level of detail along the corners.
  vec2 far=pane.xy+ray.xy*stepIn.z;
  float cell=coach?14.:floor(dice.z*7.999);
  vec4 farTo=(paneTo+slantTo*deep)*.25/vec2(left+right,2.12).xyxy;
  vec3 wall=readAt(recess,cellAt(cell,vec2((far.x+left)/(left+right),1.-(top-far.y)/2.12)),farTo.xy,farTo.zw).rgb;
  vec3 paper=mix(vec3(.5,.23,.24),vec3(.32,.3,.35),dice.w);
  float s=min(stepIn.x,min(stepIn.y,stepIn.z));
  vec3 hit=vec3(pane.xy,0.)+ray*s;
  if(s<stepIn.z){
    if(stepIn.x<stepIn.y)wall=paper*(hit.y<-.68?.62:1.)*(.86+.14*step(.5,fract(hit.z*4.5)));
    else wall=ray.y>0.?paper*1.5+.12:vec3(.32,.17,.13)*(.8+.2*step(.5,fract(hit.x*3.6+.5*floor(hit.z*3.))));
  }
  vec3 lamp=vec3(mix(-left,right,coach?.5:.28+.44*dice.w),coach?.52:.3-.26*dice.x,-deep*(coach?.5:.62));
  vec3 toLamp=hit-lamp;
  float reach=1./(1.+2.3*dot(toLamp,toLamp));
  vec3 light=lampTint*power*home*(.3+1.75*reach);
  vec3 grate=hit-vec3(right*.6,base+.1,-deep*.8);
  light+=fire*home*vec3(1.,.31,.07)*(.8+.16*waver)*1.1/(1.+3.2*dot(grate,grate));
  light+=vec3(.034,.045,.105)+vec3(.05,.07,.16)*(1.-home);
  vec3 room=wall*wall*light*2.05+wall*light*.24;
  // The lamp itself, by the closest pass of the ray.
  vec3 offset=lamp-vec3(pane.xy,0.);
  float pass=length(offset-ray*dot(offset,ray));
  room+=lampTint*power*home*(.2*exp(-pass*pass*11.)+(coach?.5:.95)*(1.-smoothstep(.05,.082,pass)));
  // Somebody crosses the room in front of the lamp, turns and comes back.
  bool guest=!arch&&(coach?dice.x>.3:dice.w<.5)&&home>.5;
  float shade=0.;
  if(guest){
    float swing=coach?0.:hearth*.14+lodger*44.,turn=coach?sign(dice.y-.5):clamp(cos(swing)*5.,-1.,1.);
    vec2 stand=pane.xy+ray.xy*(-deep*.4/ray.z);
    stand.x-=coach?.52*sign(dice.z-.5):.62*sin(swing);
    stand.y+=coach?1.17+.006*sin(hearth*1.1+lodger*20.):1.42-.012*abs(sin(hearth*2.1));
    vec2 q=vec2(.5+stand.x/(coach?.92:1.18)*(turn<0.?min(turn,-.12):max(turn,.12)),stand.y/(coach?.92:1.18));
    q.x=.5+(q.x-.5)/max(.02,turn*turn);
    if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){
      vec4 to=(paneTo+slantTo*deep*.4)*.25/(coach?.92:1.18);
      to.xz/=max(.12,abs(turn));
      shade=readAt(recess,cellAt(8.+floor(fract(lodger*57.)*3.999),q),to.xy,to.zw).a;
    }
  }
  // Curtains hang just behind the glass. A few are drawn, and then only a
  // shadow shows on them.
  float drawn=step(.86,fract(lodger*29.7))*home*float(!coach);
  vec2 hang=pane.xy+ray.xy*(-.055/ray.z);
  float tie=(hang.y+.74)*(coach?2.2:4.),waist=(coach?.6:1.)-.58*exp(-tie*tie)*step(-.74,hang.y)-.42*step(hang.y,-.74);
  float edge=.5-(.12+.17*dice.y)*waist*step(.12,fract(lodger*7.7));
  float cloth=max(drawn,smoothstep(edge-.006,edge+.012,abs(hang.x)));
  float fold=.5+.5*sin(hang.x*(58.+12.*dice.x)+sin(hang.y*2.6+lodger*9.)*1.6);
  float dyeId=fract(lodger*3.31);
  vec3 dye=coach?vec3(.62,.1,.16):dyeId<.25?vec3(.66,.16,.24):dyeId<.45?vec3(.36,.2,.5):dyeId<.65?vec3(.8,.4,.2):dyeId<.82?vec3(.16,.42,.46):vec3(.86,.68,.52);
  // Lamplight soaks through, most where the cloth hangs near the lamp.
  float soak=1./(1.+1.7*dot(hang-lamp.xy,hang-lamp.xy));
  vec3 drape=dye*(.5+.62*fold)*(lampTint*power*home*(.3+.62*soak+.3*drawn)+vec3(.045,.05,.11));
  drape+=vec3(1.,.72,.36)*home*.16*(1.-smoothstep(.0,.018,abs(hang.y+.74)))*(1.-drawn);
  room=mix(room,vec3(.085,.028,.06)*(.6+light*.35),shade*.86);
  room=mix(room,drape*(1.-.5*shade*drawn),cloth);
  // A plant, a cat or a telescope on the sill.
  if(!arch&&!coach&&fract(lodger*83.1)>.42){
    vec2 stand=pane.xy+ray.xy*(-.1/ray.z);
    stand.x-=.2*sign(fract(lodger*19.7)-.5);stand.y+=pane.z+.015;
    vec2 q=vec2(.5+stand.x/.52,stand.y/.52);
    if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){
      float pick=fract(lodger*61.3),thing=pick<.5?12.:pick<.78?13.:15.;
      vec4 to=(paneTo+slantTo*.1)*.25/.52;
      float a=readAt(recess,cellAt(thing,q),to.xy,to.zw).a;
      room=mix(room,vec3(.07,.05,.075)*(.5+.6*home),a*.9);
    }
  }
  // Leaded glass. Every quarry sits at a slightly different tilt and
  // catches another part of the sky.
  float lead=0.,spark=0.;
  if(arch){
    float r=length(pane.xy)/.47,a=atan(pane.y,pane.x)/3.14159*5.;
    vec2 q=vec2(a,r);
    float ray5=abs(fract(a+.5)-.5)*r*.3,rim=abs(r-.44)*.47,w=(abs(dot(pane.xy,paneTo.xy))+abs(dot(pane.xy,paneTo.zw)))/max(length(pane.xy),.01)/.94;
    lead=max(1.-smoothstep(.009,.012+w,ray5),1.-smoothstep(.009,.012+w,rim))*step(.03,r);
    float petal=floor(a)+(r<.44?9.:0.);
    vec3 stain=stained(fract(petal*.61+dice.x*7.));
    float shown=step(.35,fract(lodger*13.3));
    room=mix(room,(room*.55+lampTint*power*home*.34)*mix(vec3(1.),stain*1.5,.78*shown),.82);
    spark=fract(sin(petal*41.3+lodger*17.)*917.);
  }else if(!coach&&fract(lodger*5.9)>.6){
    vec2 d=vec2(pane.x+pane.y*.62,pane.x-pane.y*.62)*5.2,q=abs(fract(d)-.5);
    float w=5.2*(abs(paneTo.x+.62*paneTo.y)+abs(paneTo.z+.62*paneTo.w));
    lead=.8*smoothstep(.462-w,.485,max(q.x,q.y))*(1.-smoothstep(.16,.5,w));
    spark=fract(sin(dot(floor(d),vec2(12.7,4.1))+lodger*31.)*917.);
  }
  room*=1.-.84*lead;
  float glint=pow(clamp(1.-along,0.,1.),3.);
  room+=sky*(.05+.5*glint+.13*spark*spark)*(1.-.6*lead);
  return mix(calm+sky*.12,room,close);
}
`
