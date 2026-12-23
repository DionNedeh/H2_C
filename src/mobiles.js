import {tau} from './motion.js'
import {joint,batcher,staticHalo,random} from './art.js'
import {roomState} from './roomlight.js'
import {cup,lantern,pastry,wheel} from './workshop.js'

const brass=0xae6a3b,gold=0xffc16b,cream=0xffedbd,navy=0x382338,pink=0xed7ba1
const pi=Math.PI

// Small moving shop emblems hang overhead, clear of the walking routes.
function innSign({put,g},i){
  // The inn's hatchlings, roofs, socks and all.
  const coat=[0xa9384c,0x7a4372,0x2b6f77][i]
  put('cube',coat,0,.046,0,.633,.629,.54)
  put('cube',cream,0,-.01,0,.682,.041,.558)
  put('cube',brass,0,-.286,0,.698,.053,.586)
  for(const side of [-1,1]){
    put('cube',navy,side*.198,.493,0,.499,.087,.671,0,0,-side*.629)
    put('cube',gold,side*.198,.493,.331,.496,.061,.057,0,0,-side*.629)
    put('pole',gold,side*.293,.01,.258,.027,.627,.032)
    put('post',brass,side*.179,-.444,0,.034,.309,.034,0,0,side*.289)
    put('bud',gold,side*.214,-.576,.044,.094,.057,.142)
    for(const y of [-.157,.156]){
      put('cube',cream,side*.158,y,.28,.136,.157,.036,0,0,0,true)
      put('cube',navy,side*.158,y,.307,.027,.17,.023)
    }
  }
  put('post',brass,.223,.704,-.061,.042,.486,.044)
  put('post',gold,.223,.918,-.061,.065,.06,.065)
  staticHalo(g,0,0,.353,1.441,0xffae42,.52)
}
function canopy({put}){
  for(let j=-4;j<=4;j++){
    const col=j%2?0xd85043:0xffcf97
    put('cube',col,j*.213,.139,0,.219,.119,.96,.373)
    put('bud',col,j*.213,-.037,.416,.111,.153,.088)
    put('bud',gold,j*.213,-.183,.419,.027)
  }
  put('giltPost',brass,0,.322,0,.024,.442,.024)
  for(const s of [-1,1])put('pole',brass,s*.73,-.411,.139,.016,1.112,.017)
  put('cube',0x8f4a33,0,-.949,.141,1.684,.081,.413)
  for(let j=-1;j<=1;j++)pastry(put,j*.487,-.901,.167,.174,[pink,cream,0xea8035][j+1])
}
function gears({put,g,tick},i){
  put('post',brass,0,.442,-.053,.038,.971,.039)
  put('copper',gold,0,.831,.054,.034,.266,.034,pi/2)
  for(const [x,y] of [[-.223,-.01],[.515,.285]]){
    put('gilt',brass,x/2,y,-.061,Math.abs(x)+.078,.052,.045)
    put('copper',brass,x,y,.013,.039,.216,.039,pi/2)
  }
  const hour=wheel(g,-.223,-.01,.029,.526,12,i===2?0xc37842:gold)
  const minute=wheel(g,.515,.285,.091,.34,8,0x8eb7cf)
  put('ring',gold,0,0,.15,.873,.873,1.152)
  put('ring',brass,0,0,.15,.795,.795,.652)
  for(let j=0;j<12;j++){
    const a=j*tau/12
    put('gem',cream,.837*Math.cos(a),.837*Math.sin(a),.15,.076,.037,.055,0,0,a,true)
  }
  tick.push(time=>{
    hour.rotation.z=time*.36
    minute.rotation.z=-time*.54
  })
}
function vines({put,g},i){
  const rnd=random(1685+i)
  for(const s of [-1,1])put('pole',gold,s*.245,.414,0,.014,.954,.017,0,0,s*.539)
  put('bud',0x376469,0,-.087,0,.544,.346,.52)
  put('post',brass,0,.086,0,.578,.091,.573)
  put('ring',cream,0,.114,0,.59,.59,.78,pi/2)
  for(let j=0;j<13;j++){
    const a=j*tau/13,x=Math.sin(a),z=Math.cos(a)
    const len=2+Math.floor(rnd()*7)
    put('bud',j%2?0x278762:0x71a34e,x*.286,.218,z*.31,.11,.36,.127,.831,a)
    for(let k=0;k<len;k++){
      const r=.562+.083*Math.sin(k*1.417)
      put('leaf',k%2?0x40946b:0x67bc76,x*r,-.11*k+.154,z*r,.085,.141,.113,.352,a,k)
      if(k%2)put('bud',j%2?0xad79ef:pink,x*r,-.12*k+.103,z*r+.044,.093,.145,.104)
    }
    put('bud',0xe2a5ff,x*.587,-.106*len,z*.594,.041,.057,.041,0,0,0,true)
  }
  staticHalo(g,0,-.424,.331,2,0xb560ff,.38)
}
function paperKoi({put,g},i){
  const color=[0xff9946,0xdc8afb,0x68e5f1][i]
  lantern(put,0,-.34,0,.279,color)
  for(const s of [-1,1]){
    put('bud',color,s*.463,.092,0,.132,.333,.11,0,0,-s*.771,true)
    put('bud',cream,s*.443,.098,.069,.069,.286,.043,0,0,-s*.791)
    put('bud',color,s*.143,-.577,0,.091,.321,.066,0,0,s*.556,true)
    put('pole',gold,s*.517,-.222,0,.013,.693,.013)
    put('gem',cream,s*.517,-.602,0,.041,.134,.048,0,0,0,true)
    put('orb',navy,s*.126,.175,.221,.04)
  }
  staticHalo(g,0,.079,.231,2.38,color,.61)
}
function pages({put},i){
  put('copper',brass,0,.514,.088,.023,.218,.023,pi/2)
  const tint=[0x35857b,0x974361,0x5565af][i]
  for(const s of [-1,1]){
    put('cube',tint,s*.365,0,0,.777,1.047,.127,0,s*.34,s*.039)
    put('cube',cream,s*.356,.015,.061,.726,.981,.132,0,s*.34,s*.039)
    for(let k=-4;k<=4;k++){
      const h=.093*k
      put('cube',k%3?brass:tint,s*(.35-h*.053),h,.142,.47-.036*(k%3),.016,.017,0,s*.34,s*.039)
    }
    put('gem',gold,s*.35,.411,.157,.057,.058,.032)
    for(let j=0;j<4;j++)put('bud',cream,s*(.823+.071*j),-.153+j*.119,-.072,.066,.271+.038*j,.038,0,0,-s*(1.18-j*.16))
  }
  put('post',brass,0,0,.177,.029,1.067,.03)
  put('cube',0xe76641,0,-.537,.188,.087,.351,.028)
}
function pour({put,g,tick},i){
  const paint=[pink,0x62b385,0xf2b474][i]
  put('bud',paint,.169,.426,0,.424,.312,.376,0,0,.487)
  put('hoop',brass,.499,.559,0,.207,.21,.531)
  put('post',gold,.044,.698,0,.233,.072,.211,0,0,.478)
  put('bud',cream,-.003,.811,0,.061)
  put('spike',paint,-.233,.289,0,.147,.484,.146,0,0,1.734)
  put('ring',gold,.18,.424,0,.42,.405,.572,pi/2,0,.512)
  cup(put,-.361,-.724,0,.334,paint)
  const pour=joint(g,-.461,.154,.015),b=batcher(pour)
  for(let k=0;k<4;k++){
    b.put('bud',0xffc565,0,-k*.127,0,.039,.067,.039,0,0,0,true)
  }
  b.flush()
  staticHalo(g,-.385,-.271,.074,1.17,0xff9e51,.53)
  tick.push(time=>pour.position.y=.188-.127*((time*3.78)%1))
}
const art={inn:innSign,bakery:canopy,clockworks:gears,apothecary:vines,lanterns:paperKoi,library:pages,teahouse:pour}
export function mobiles(root,trade){
  const tick=[],rack=joint(root),mounts=batcher(rack)
  for(const [i,[x,z,a]] of [[-3.217,-3.33,.429],[3.217,-3.33,-.429],[5.53,2.566,-1.571]].entries()){
    mounts.put('giltPost',brass,x,6.364,z,.149,.1,.149)
    mounts.put('copper',brass,x,6.181,z,.036,.382,.036)
    mounts.put('bud',gold,x,6.01,z,.087)
    const hook=joint(rack,x,6.013,z),g=joint(hook,0,i===2?-2.54:-1.989,0),batch=batcher(g)
    const put=batch.put
    const cord=-g.position.y
    put('pole',brass,0,(cord+.514)*.5,0,.014,cord-.51,.017)
    put('gem',gold,0,cord-.19,0,.089,.212,.089)
    put('bud',gold,0,.519,0,.059)
    art[trade]({put,g,tick},i)
    batch.flush()
    for(const m of g.children)if(m.isInstancedMesh)m.castShadow=false
    tick.push((time,camera)=>{
      const nearby=Math.hypot(camera.position.x-x,camera.position.z-z)<1.773
      hook.visible=!nearby||camera.position.y<2.286
      hook.rotation.z=Math.sin(time*1.27+i*3.76)*(.048+.028*roomState.sway.value)
      g.rotation.y=a+.232*Math.sin(.818*time+i*2.866)
    })
  }
  mounts.flush()
  return (time,camera)=>{for(const update of tick)update(time,camera)}
}
