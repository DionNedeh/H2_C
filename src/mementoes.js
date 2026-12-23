import * as T from 'three'
import {tau} from './motion.js'
import {rgb,texture,mesh} from './art.js'
import {fixed} from './rendering.js'
import {sculptor} from './roomware.js'
import {sleeper} from './roomlife.js'
import {homeOf} from './households.js'
import {paintHome,caption} from './roomcloth.js'

// Small things that somebody kept. Each stands about a hand high on y = 0
// and looks along +z. They are what a keeper would save first in a fire.
const pi=Math.PI,brass=0xb87546,gold=0xffc671,cream=0xffe1b8,navy=0x33253e,wood=0x6e3531,oak=0x8a4a35,pearl=0xf3e6f5,steel=0x9fb0cf
const plinth=(p,c=wood,r=.12)=>{p('post',c,0,.015,0,r,.03,r);p('giltPost',gold,0,.034,0,r*.9,.01,r*.9)}
const petals=(p,x,y,z,n,r,c,tilt=.5,heart=gold)=>{
  for(let i=0;i<n;i++){const a=i*tau/n;p('bud',c,x+r*.62*Math.sin(a),y,z+r*.62*Math.cos(a),r*.36,r*.13,r*.52,tilt,a)}
  p('bud',heart,x,y+.12*r,z,r*.26,r*.22,r*.26)
}
const pot=(p,c)=>{p('taper',c,0,.055,0,.075,.11,.075,pi);p('giltPost',gold,0,.112,0,.082,.016,.082)}
const flower=(c,n,heart)=>p=>{
  pot(p,0x4c6f8e)
  for(const [x,h,k] of [[0,.31,1],[-.055,.23,.7],[.06,.25,.75]]){
    p('pole',0x5c8f58,x*.6,.11+h*.4,0,.006,h*.82,.006,0,0,-x*2.2);petals(p,x*1.15,.04+h,0,n,.085*k,c,-.5,heart)
    p('leaf',0x4f8a5a,x*.6+.03,.17,0,.018,.045,.03,0,0,-.8)
  }
}
const feather=(p,x,y,z,s,c,tilt)=>{
  const q=p.tilt(new T.Matrix4().makeRotationZ(tilt).setPosition(x,y,z))
  q('pole',cream,0,s*.5,0,.004,s,.004)
  for(let i=0;i<7;i++)for(const d of [-1,1])q('leaf',i%2?c:rgb(c).multiplyScalar(.8),d*s*.07,s*(.3+.1*i),0,s*(.11-.008*i),s*.075,.006,0,0,-d*.6)
}
const fishy=(p,y,k,body,patch)=>{
  p('orb',body,0,y,0,.13*k,.062*k,.05*k);p('orb',patch,.02*k,y+.018*k,0,.07*k,.05*k,.052*k)
  for(const s of [-1,1]){p('leaf',patch,-.155*k,y+s*.03*k,0,.05*k,.022*k,.01*k,0,0,-s*.7);p('bud',navy,.1*k,y+.012*k,s*.035*k,.009*k)}
  p('leaf',patch,.0,y+.07*k,0,.05*k,.028*k,.008*k,0,0,.3)
}
const wingPair=(p,y,k,c,edge)=>{for(const s of [-1,1]){
  p('leaf',c,s*.075*k,y+.045*k,0,.075*k,.05*k,.008,0,0,s*.55);p('leaf',edge,s*.06*k,y-.035*k,0,.05*k,.04*k,.008,0,0,-s*.5)
  p('bud',cream,s*.09*k,y+.05*k,.009,.016*k,.016*k,.004)
}}
export const keepsakes={
  boots(p){for(const s of [-1,1]){p('taper',oak,s*.06,.13,-.02,.05,.2,.05,pi);p('orb',oak,s*.06,.04,.03,.048,.042,.085);p('cube',navy,s*.06,.008,.015,.085,.016,.17);p('band',cream,s*.06,.225,-.02,.05,.05,.25,pi/2);for(let i=0;i<3;i++)p('cube',cream,s*.06,.09+.04*i,.034-.004*i,.05,.007,.006)}},
  keys(p){plinth(p);p('hoop',gold,0,.2,0,.09,.09,.4);for(const [i,a] of [-.5,-.1,.35].entries()){const q=p.tilt(new T.Matrix4().makeRotationZ(a).setPosition(0,.13,.01*i));q('cube',[gold,steel,0xe39a72][i],0,-.045,0,.014,.12,.012);q('band',[gold,steel,0xe39a72][i],0,.03,0,.026,.026,.3);q('cube',[gold,steel,0xe39a72][i],.018,-.09,0,.03,.014,.012)}},
  bell(p){plinth(p);p('bell',0xf0b45c,0,.24,0,.1,.18,.1);p('bud',brass,0,.05,0,.022);p('hoop',gold,0,.26,0,.022,.028,.5);p('band',cream,0,.07,0,.092,.092,.12,pi/2)},
  cup(p){p('saucer',pearl,0,0,0,.085);p('china',0xe48fa5,0,.005,0,.085);p('hoop',gold,.09,.075,0,.04,.04,.7);p('band',gold,0,.117,0,.086,.086,.12,pi/2);p('cube',0xf8f3ea,.02,.14,0,.034,.034,.034,.3,.4)},
  fan(p){plinth(p);for(let i=0;i<9;i++){const a=(i-4)*.24;p('cube',i%2?0xe8708f:0xffe6dc,.12*Math.sin(a),.05+.12*Math.cos(a),.004*i-.016,.05,.17,.004,0,0,-a);p('pole',wood,.07*Math.sin(a),.05+.07*Math.cos(a),.004*i-.012,.004,.14,.004,0,0,-a)}p('bud',gold,0,.055,.02,.016)},
  koi(p){plinth(p,0x24506a);p('pole',brass,0,.09,0,.008,.12,.008);fishy(p,.2,1.05,0xff9a4a,0xfff0d6)},
  float(p){p('orb',0x5fd0c4,0,.12,0,.115);p('bud',0xffffff,-.04,.17,.085,.018,.024,.01,0,0,0,1.2);for(const t of [0,1.05,2.1])p('hoop',0xd0a26a,0,.12,0,.118,.118,.32,0,t);p('hoop',0xd0a26a,0,.12,0,.118,.118,.32,pi/2);p('bud',0xd0a26a,0,.24,0,.025)},
  spool(p){for(const h of [.02,.2])p('post',wood,0,h,0,.075,.03,.075);p('post',0xc79cf2,0,.11,0,.06,.15,.06);for(let i=0;i<6;i++)p('band',i%2?0xe3c8ff:0xa87bdc,0,.05+.024*i,0,.058,.058,.12,pi/2);p('pole',steel,.075,.16,.02,.004,.22,.004,0,0,-.35)},
  crescent(p){for(let i=0;i<9;i++){const u=i/8,a=-1.35+2.7*u,k=Math.sin(pi*u);p('orb',i%2?0xe6a253:0xc97a38,.12*Math.sin(a),.05+.012*k,-.06+.12*Math.cos(a),.032+.034*k,.026+.034*k,.03+.012*k,0,a)}p('saucer',pearl,0,0,.01,.1)},
  jar(p){p('post',0xf0c890,0,.09,0,.07,.16,.07);p('post',0x9e3f45,0,.055,.0,.0715,.06,.0715);p('giltPost',gold,0,.182,0,.074,.03,.074);p('bud',gold,0,.205,0,.02);p('cube',cream,0,.1,.066,.07,.05,.01);p('gem',0x9e3f45,0,.1,.073,.014,.016,.003)},
  chair(p){for(const x of [-1,1])for(const z of [-1,1])p('pole',wood,x*.055,z<0?.13:.055,z*.05,.009,z<0?.26:.11,.009);p('cube',0xb33d56,0,.118,0,.13,.026,.12);p('cube',oak,0,.23,-.05,.13,.055,.012);p('bud',gold,0,.262,-.05,.014);p('gem',0xffe29a,0,.232,-.04,.014,.018,.005,0,0,0,1)},
  cuckoo(p){p('cube',oak,0,.12,0,.16,.17,.1);for(const s of [-1,1])p('cube',wood,s*.05,.235,0,.15,.02,.13,0,0,-s*.7);p('post',cream,0,.1,.052,.05,.01,.05,pi/2);p('hoop',gold,0,.1,.058,.05,.05,.3);p('cube',navy,.008,.112,.064,.006,.034,.004,0,0,-.5);p('bud',0xffc23e,0,.195,.075,.026,.024,.034);p('cone',0xd9642f,0,.194,.115,.009,.026,.009,pi/2);for(const s of [-1,1]){p('pole',gold,s*.03,.0,.02,.003,.09,.003);p('cone',oak,s*.03,-.02,.02,.014,.04,.014)}},
  watch(p){plinth(p);p('post',gold,0,.13,0,.085,.024,.085,pi/2);p('post',0xfff4dc,0,.13,.008,.074,.018,.074,pi/2,0,0,.4);p('cube',navy,0,.152,.02,.007,.05,.004);p('cube',0x9d2432,.018,.126,.021,.04,.006,.004);p('band',gold,0,.226,0,.018,.022,.4);for(let i=0;i<7;i++)p('hoop',i%2?gold:brass,.03+.017*i,.235-.03*i-.002*i*i,0,.012,.009,.4,0,i%2?1.2:0,-1)},
  oil(p){p('taper',0xc0503e,0,.05,0,.06,.1,.06);p('cone',brass,0,.13,0,.03,.07,.03);p('pole',gold,.035,.18,0,.005,.1,.005,0,0,-.7);p('hoop',gold,-.07,.055,0,.03,.036,.4);p('band',gold,0,.02,0,.061,.061,.15,pi/2)},
  cloud(p){plinth(p,0x4b4f8c);for(const [x,y,r] of [[-.07,.15,.05],[-.015,.18,.066],[.055,.155,.054],[0,.135,.058]])p('orb',0xe4e9ff,x,y,0,r,r*.86,r*.8);for(let i=0;i<4;i++)p('gem',0x8fd0f2,-.05+.034*i,.075-.008*(i%2),0,.006,.016,.006)},
  mortar(p){p('taper',0xd9cfe8,0,.075,0,.09,.13,.09,pi);p('post',0xd9cfe8,0,.012,0,.065,.024,.065);p('band',0x7fb48c,0,.135,0,.088,.088,.14,pi/2);p('veneer',oak,.045,.17,0,.014,.16,.014,0,0,-.6);p('bud',oak,.09,.235,0,.02);p('dome',0x8fc67a,0,.12,0,.078,.03,.078)},
  fox(p){
    // Folded, not carved: every plane of it is a flat sheet.
    p('cone',0xe07a34,0,.09,0,.075,.16,.05,0,.4);p('gem',0xe07a34,0,.21,.02,.07,.055,.05);p('gem',0xfff2df,0,.195,.045,.034,.036,.034)
    for(const s of [-1,1]){p('spike',0xe07a34,s*.045,.262,.01,.022,.06,.014,0,0,-s*.2);p('gem',navy,s*.024,.218,.055,.007)}p('gem',navy,0,.19,.082,.008)
    p('gem',0xe07a34,.105,.1,-.02,.04,.1,.03,0,0,-.6);p('gem',0xfff2df,.155,.17,-.02,.022,.045,.018,0,0,-.6)
  },
  quill(p){p('taper',navy,0,.04,0,.055,.08,.055);p('giltPost',gold,0,.084,0,.034,.014,.034);feather(p,0,.07,0,.27,0xd8b6f5,-.35)},
  inkpot(p){p('orb',0x2d3a78,0,.05,0,.07,.055,.07);p('giltPost',gold,0,.105,0,.035,.03,.035);p('post',0x90b8ff,0,.122,0,.028,.006,.028,0,0,0,.8);p('cube',cream,.09,.012,.03,.12,.006,.09,0,.4);p('bud',0x2d3a78,.1,.017,.03,.014,.002,.018)},
  mint(p){pot(p,0xd9ece0);for(let i=0;i<14;i++){const a=i*2.4,r=.055*Math.sqrt((i+1)/14),h=.16+.09*((i*5)%4)/3;p('pole',0x4f8f6a,r*Math.sin(a),h*.6+.03,r*Math.cos(a),.004,h*.8,.004);p('leaf',i%3?0x7fd39a:0xc6f2cf,r*1.4*Math.sin(a),h,r*1.4*Math.cos(a),.034,.012,.024,.3,a)}},
  snow(p){
    p('post',wood,0,.022,0,.09,.044,.09);p('dome',0xf4f8ff,0,.044,0,.078,.016,.078);p('cube',0xb36a4a,-.012,.09,0,.05,.06,.045);for(const s of [-1,1])p('cube',0xf4f8ff,-.012+s*.018,.133,0,.045,.012,.055,0,0,-s*.7);p('cube',0xffd27a,-.012,.09,.024,.016,.022,.003,0,0,0,1.2)
    p('cone',0x4f8f7a,.036,.1,.01,.022,.09,.022);for(let i=0;i<9;i++)p('bud',0xffffff,.06*Math.sin(i*2.4),.09+.012*i,.055*Math.cos(i*2.4),.005);p.glass()('orb',0xcfe4ff,0,.125,0,.095)
  },
  moth(p){plinth(p,0x4a3566);p('pole',brass,0,.08,0,.006,.1,.006);p('orb',cream,0,.17,0,.02,.06,.02);wingPair(p,.18,1.25,0xc49be8,0x8f68bd);for(const s of [-1,1])p('pole',gold,s*.018,.25,0,.003,.05,.003,0,0,-s*.5)},
  sunflower:flower(0xffc23e,11,0x7a3f2c),rose:flower(0xef6a8a,6,0xffd98a),poppy:flower(0xe8503a,5,0x33253e),jasmine:flower(0xfff8ea,6,0xffe08a),lotus:flower(0x7fa4f0,9,0xffe8b0),
  whisk(p){pot(p,0xe0a98a);p('veneer',oak,.02,.2,0,.013,.13,.013,0,0,-.25);for(let i=0;i<4;i++)p('hoop',steel,.055,.315,0,.03,.062,.14,0,i*pi/4,-.25);p('veneer',oak,-.04,.2,.01,.01,.2,.01,0,0,.3);p('orb',oak,-.075,.31,.01,.024,.034,.01,0,0,.3)},
  cap(p){p('dome',0x5b6ec4,0,.03,0,.1,.09,.09);p('cone',0x5b6ec4,.06,.12,0,.05,.13,.05,0,0,-1);p('orb',0xfff2df,.13,.115,0,.028);p('band',0xfff2df,0,.035,0,.1,.092,.28,pi/2);for(let i=0;i<5;i++)p('gem',0xffe29a,.07*Math.sin(i*1.3-1.6),.075+.02*(i%2),.075*Math.cos(i*1.3-1.6)*.9,.01,.012,.006)},
  ship(p){plinth(p,0x2f5f78,.13);p('orb',oak,0,.07,0,.13,.04,.045);p('cube',wood,0,.09,0,.2,.02,.06);p('pole',wood,0,.19,0,.006,.22,.006);p('pole',wood,-.07,.16,0,.005,.15,.005);p('sail',0xfff0dc,.045,.2,.004,.1,.14,1);p('sail',0xf0b9a0,-.035,.17,.004,.07,.1,1);p('cube',0xd8573a,.02,.31,0,.04,.02,.003)},
  comet(p){plinth(p);p('pole',brass,.0,.08,0,.007,.1,.007);p('orb',0xffc861,.05,.15,0,.045,.045,.045,0,0,0,1.1);for(let i=0;i<4;i++)p('cone',[0xff9a4a,0xffd98a,0xf06a4a,0xffeec0][i],-.05-.01*i,.2+.014*(i-1.5),.012*(i-1.5),.03-.003*i,.18+.02*i,.022,0,0,.98+.08*(i-1.5))},
  candle(p){p('saucer',brass,0,0,0,.06);p('hoop',gold,.085,.03,0,.025,.025,.6);p('post',0xfff0d8,0,.07,0,.028,.12,.028);p('bud',0xffb648,0,.158,0,.012,.03,.012,0,0,0,1.7);p('bud',0xfff0d8,.02,.1,.018,.01,.03,.008)},
  lighthouse(p){p('rock',0x5f6a8c,0,.03,0,.1,.045,.09);for(let i=0;i<4;i++)p('taper',i%2?0xe05a4a:0xfff0e0,0,.075+.045*i,0,.045-.005*i,.046,.045-.005*i);p('giltPost',gold,0,.238,0,.04,.01,.04);p('post',0xffe08a,0,.262,0,.022,.04,.022,0,0,0,1.6);p('cone',0x9e3f45,0,.3,0,.034,.036,.034)},
  whale(p){p('rock',0x36567f,0,.02,0,.12,.03,.08);p('orb',0x6f92d8,0,.13,0,.12,.07,.065);p('orb',0xe8f0ff,.02,.105,0,.1,.045,.056);p('orb',0x6f92d8,-.13,.165,0,.05,.025,.022,0,0,-.6);for(const s of [-1,1]){p('leaf',0x6f92d8,-.18,.21,s*.03,.02,.014,.045,0,s*.5);p('leaf',0x5a7cc4,.03,.09,s*.07,.035,.01,.03,s*.5);p('bud',navy,.085,.135,s*.047,.007)}for(let i=0;i<3;i++)p('bud',0xffe9b0,.03+.02*(i-1),.225+.015*(i%2),0,.007,.007,.007,0,0,0,1.2)},
  cat(p){plinth(p,0x4a3566);p('orb',0xe8b765,0,.1,0,.062,.085,.055);p('orb',0xe8b765,0,.21,.015,.048,.044,.042);for(const s of [-1,1]){p('spike',0xe8b765,s*.028,.258,.01,.015,.034,.01);p('bud',0x73e0c8,s*.018,.215,.053,.007,.009,.004,0,0,0,.9);p('bud',0xfff0d8,s*.025,.045,.045,.018,.014,.026)}for(let i=0;i<5;i++)p('bud',0xe8b765,.07+.012*Math.sin(i),.05+.03*i,-.03,.014)},
  thirteen(p){plinth(p);p('post',0xe0a052,0,.15,0,.1,.03,.1,pi/2);p('post',0xfff4dc,0,.15,.01,.088,.022,.088,pi/2,0,0,.4);for(let i=0;i<13;i++){const a=i*tau/13;p('gem',i?navy:0xd8402f,.07*Math.sin(a),.15+.07*Math.cos(a),.023,i?.005:.009,i?.009:.015,.003,0,0,-a)}const h=p.spin(0,.15,.03,{rate:-1.1});h('cube',0x9d2432,0,.175,.028,.006,.055,.003);p('bud',gold,0,.15,.03,.009)},
  feather(p){plinth(p);feather(p,0,.03,0,.27,0xf0c465,-.2);feather(p,-.02,.03,-.01,.2,0xe08a5a,.35)},
  matches(p){p('cube',0xb8412f,0,.022,0,.15,.044,.09);p('cube',0xf0d9a6,0,.045,0,.13,.004,.07);p('gem',gold,0,.049,0,.028,.002,.02);for(let i=0;i<4;i++){p('cube',0xf0d9a6,.02*i-.05,.062+.006*i,.0,.11,.006,.006,0,.35*i-.5,.12);p('bud',0xd8402f,.02*i+.002,.07+.008*i,-.02*i+.03,.007)}},
  apricot(p){p('saucer',pearl,0,0,0,.08);for(const [x,z,r] of [[-.04,.02,.042],[.045,.01,.04],[0,-.04,.04]]){p('orb',0xf5a04a,x,.055,z,r);p('bud',0xe8703a,x-.012,.055,z+.012,r*.86,r*.86,r*.86);p('leaf',0x5c8f58,x+.01,.1,z,.02,.006,.012,0,1)}p('orb',0xf5a04a,.005,.115,.005,.038)},
  leaf(p){plinth(p);p('cube',oak,0,.15,-.005,.18,.22,.012);p('cube',cream,0,.15,.002,.155,.195,.006);p('pole',0x8a4a2a,0,.13,.008,.003,.13,.003);for(let i=0;i<7;i++){const a=(i-3)*.5;p('leaf',i%2?0xd9642f:0xe89a3a,.035*Math.sin(a),.165+.035*Math.cos(a),.009,.016,.036,.003,0,0,-a)}},
  calendar(p){p('cube',wood,0,.1,-.02,.17,.2,.012,-.2);p('cube',0xfff4dc,0,.095,-.006,.15,.15,.012,-.2);p('cube',0xc04a38,0,.17,-.02,.15,.035,.014,-.2);for(let j=0;j<3;j++)for(let i=0;i<5;i++)p('cube',j===1&&i===3?0xd8402f:0x8a6a7a,-.052+.026*i,.12-.035*j,.004-.008*j,.014,.014,.003,-.2)},
  spoon(p){p('post',0x6b2c4b,0,.012,0,.1,.024,.06);p('orb',steel,0,.23,0,.034,.05,.01);p('taper',steel,0,.12,0,.007,.17,.005);p('bud',steel,0,.036,0,.013);p('gem',0xe85a6a,0,.06,.006,.008,.012,.004)},
  wing(p){plinth(p);p('giltPost',brass,0,.09,0,.012,.12,.012);for(let i=0;i<6;i++)p('leaf',i%2?0xe2a65a:0xffd998,.055+.018*i,.16+.022*i,-.004*i,.085-.006*i,.018,.004,0,0,.25+.17*i);p('band',gold,0,.155,0,.022,.022,.5);p('bud',0xd8402f,0,.155,.012,.009)},
  shell(p){p('rock',0x5f6a8c,0,.018,0,.09,.024,.07);for(let i=0;i<8;i++){const u=i/7,a=u*7;p('orb',i%2?0xffc9b8:0xf3a598,.05*(1-u)*Math.sin(a)*.8,.06+.135*u,.05*(1-u)*Math.cos(a)*.8,.062*(1-.78*u),.036*(1-.55*u),.062*(1-.78*u))}},
  ticket(p){plinth(p);for(let i=0;i<3;i++){const q=p.tilt(new T.Matrix4().makeRotationZ((i-1)*.3).setPosition((i-1)*.03,.06,.006*i));q('cube',[0xf0c465,0xe58a7a,0x8fd0ec][i],0,.075,0,.07,.13,.005);q('cube',navy,0,.1,.004,.045,.01,.002);q('gem',navy,0,.055,.004,.014,.014,.002)}},
  oyster(p){p('rock',0x5a6a9a,0,.016,0,.1,.022,.08);p('dome',0x8d79b4,0,.055,.0,.1,.03,.085,pi);p('dome',0xe9dcf6,0,.054,0,.09,.024,.076,pi);const lid=p.swing(0,.055,-.08,{axis:[1,0,0],rate:.42,amount:.16});for(let i=0;i<7;i++){const a=(i-3)*.32;lid('orb',i%2?0x8d79b4:0xb7a2da,.075*Math.sin(a),.115,-.075+.02*Math.cos(a),.022,.07,.014,-.35,0,-a*.7)}p('orb',0xffffff,0,.07,.005,.026,.026,.026,0,0,0,.55)},
  salt(p){p('cube',0x6b94b8,0,.085,0,.1,.17,.1);p('cone',0x7a4a7c,0,.205,0,.085,.075,.085,0,pi/4);p('cube',cream,0,.09,.052,.06,.07,.004);p('gem',0x7a4a7c,0,.09,.056,.016,.022,.003);for(let i=0;i<8;i++)p('cube',0xffffff,.09+.03*Math.sin(i*2.4),.006,.06+.03*Math.cos(i*2.4),.01,.01,.01,i,i)},
  glasses(p){p('cube',0x57407c,0,.02,0,.2,.04,.1);for(const s of [-1,1]){p('band',gold,s*.043,.085,.02,.034,.034,.2,-.15);p.glass()('orb',0xbfe4ff,s*.043,.085,.02,.032,.032,.006,-.15);p('pole',gold,s*.078,.07,-.025,.003,.1,.003,1.35)}p('arc',gold,0,.09,.022,.012,.009,.35)},
  starfish(p){p('rock',0x5f6a8c,0,.02,0,.1,.028,.08);for(let i=0;i<5;i++){const a=i*tau/5;p('cone',0xff9a7a,.05*Math.sin(a),.135+.05*Math.cos(a),.005,.028,.1,.018,0,0,-a);p('bud',0xffe0c4,.035*Math.sin(a),.135+.035*Math.cos(a),.022,.008)}p('bud',0xff9a7a,0,.135,.01,.036,.036,.02)}
}
// Where the three stand: the first on the mantel, beside the sleeper, and
// the others where the keeper sees them all day.
const stands=[[-6.42,2.49,1.52,pi/2-.12,1.85],[-6.42,2.49,-1.52,pi/2+.14,1.65],[-1.18,1.03,-6.02,.12,1.35]]

function slip(x,y,w,h,uv,at){
  const g=new T.PlaneGeometry(w,h),a=g.attributes.uv
  const [u,v,p,q]=uv
  for(let i=0;i<a.count;i++)a.setXY(i,(u+p*a.getX(i))/caption.width,1-(v+q*(1-a.getY(i)))/caption.height)
  return g.applyMatrix4(new T.Matrix4().makeTranslation(x,y,0).premultiply(at))
}
// The picture beside the hearth, and the easel with its note. One sheet of
// canvas serves the whole street: it is repainted on the doorstep.
export const pictureFrame=new T.Matrix4().makeRotationY(pi/2).setPosition(-6.9,4.23,-2.83)
const easel=new T.Matrix4().makeRotationFromEuler(new T.Euler(-.13,-pi/2+.42,0,'YXZ')).setPosition(6.34,0,-3.12)
export function gallery(root){
  const map=texture(caption.width,()=>{},caption.height)
  map.anisotropy=4
  const c=map.image.getContext('2d'),material=new T.MeshLambertMaterial({map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.2})
  const parts=[slip(0,0,.99,1.32,[0,0,384,512],pictureFrame.clone().multiply(new T.Matrix4().makeTranslation(0,0,.115))),
    slip(0,1.42,.88,.6875,[384,0,384,300],easel.clone().multiply(new T.Matrix4().makeTranslation(0,0,.052))),
    slip(0,.86,.7,.386,[384,300,384,212],easel.clone().multiply(new T.Matrix4().makeTranslation(0,0,.052)))]
  for(const g of parts){const m=mesh(root,g,material);m.name='Home · canvas';m.receiveShadow=true;fixed(m)}
  const model=sculptor(root),frame=model.inFrame(pictureFrame),stand=model.inFrame(easel)
  for(const [w,h,d,c] of [[1.24,1.57,.02,navy],[1.17,1.5,.05,gold],[1.09,1.42,.08,wood],[1.03,1.36,.1,gold]])frame('cube',c,0,0,d,w,h,.03)
  for(const s of [-1,1])for(const t of [-1,1]){frame('gem',cream,s*.57,t*.735,.1,.05,.09,.03,0,0,.78);frame('leaf',gold,s*.49,t*.735,.09,.09,.028,.02);frame('leaf',gold,s*.57,t*.64,.09,.028,.09,.02)}
  frame('dome',gold,0,.77,.07,.14,.07,.03);frame('bud',0xffe4a4,0,.8,.1,.03,.03,.015)
  for(const s of [-1,1]){stand('veneer',oak,s*.36,.86,0,.022,1.76,.022,0,0,s*.09);stand('bud',gold,s*.28,1.75,0,.03)}
  stand('veneer',oak,0,.82,-.24,.02,1.7,.02,.27);stand('walnut',oak,0,1.03,.03,1.02,.045,.09);stand('gilt',gold,0,1.055,.075,1.02,.016,.012)
  stand('walnut',0x5b2a3a,0,1.42,.02,.99,.79,.03);stand('walnut',0x5b2a3a,0,.86,.02,.78,.46,.03)
  stand('bud',0xe0503a,0,1.72,.07,.026);stand('bud',0xf0b9a0,-.008,1.727,.09,.008)
  model.flush('Home · frames')
  return room=>{paintHome(c,room,homeOf(room));map.needsUpdate=true}
}
export function mementoes(root,room){
  const home=homeOf(room),model=sculptor(root)
  home.keep.forEach((name,i)=>{
    const [x,y,z,turn,k]=stands[i]
    keepsakes[name](model.inFrame(new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),turn),new T.Vector3(k,k,k))))
  })
  sleeper(model.put,home.coat,[0x7a3350,0x2f5f78,0x6a4a8c][room.city?.id||0])
  model.flush('Home · '+room.id)
}
