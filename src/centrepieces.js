import * as T from 'three'
import {tau} from './motion.js'
import {random} from './art.js'
import {bottle,pastry,lantern} from './workshop.js'
import {sculptor} from './roomware.js'
import {vapour} from './roomlife.js'

// One proud thing per trade, and the clutter that a trade collects around it.
// All of it stands where nobody can walk: behind the counter, along the walls
// under the sconces, on top of the cabinets and up in the beams.
const pi=Math.PI,brass=0xb87546,gold=0xffc671,cream=0xffe1b8,navy=0x33253e,wood=0x6e3531,oak=0x8a4a35,ebony=0x341d30
const beam=5.97

// A low dresser below the window gives every keeper somewhere to put things.
export const dresser={y:1.03,z:-6.12,half:1.52}
function sideboard(put,face,panel){
  const {y,z,half}=dresser
  put('walnut',ebony,0,.5,z-.02,half*2,.94,.52)
  put('walnut',wood,0,y-.035,z,half*2+.16,.07,.66)
  put('gilt',gold,0,y-.078,z+.3,half*2+.1,.026,.05)
  put('gilt',brass,0,.09,z+.25,half*2,.11,.06)
  for(let i=-2;i<=2;i++){
    put('walnut',face,i*.6,.52,z+.25,.54,.68,.04)
    put('casing',panel,i*.6,.52,z+.275,.4,.52,.02)
    put('gem',gold,i*.6,.52,z+.295,.07,.13,.03)
  }
}
const chain=(put,x,from,to,z,r=.007)=>put('pole',brass,x,(from+to)/2,z,r,(from-to),r)
const teacup=(put,x,y,z,r,color,turn=0)=>{
  const at=put.at(x,y,z,turn)
  at('tea',color,0,0,0,r);at('band',gold,0,1.31*r,0,r,r,.4*r,pi/2)
  at('hoop',gold,1.02*r,.82*r,0,.45*r,.45*r,1.3*r)
}
function book(put,x,y,z,w,h,d,color,turn=0){
  const at=put.at(x,y,z,turn)
  at('cube',cream,.01*w,0,0,w*.95,h*.8,d*.94)
  for(const s of [-1,1])at('binding',color,0,s*h*.46,0,w,h*.13,d)
  at('binding',color,-w*.49,0,0,w*.05,h,d);for(const s of [-1,1])at('gilt',gold,-w*.5,0,s*d*.3,w*.05,h*1.03,d*.05)
}
// Teeth and spokes for a wheel whose axle is the z axis of its frame.
function cog(put,x,y,z,r,n,color,rate,phase=0,depth=.05){
  const at=rate?put.spin(x,y,z,{rate,phase}):put
  at('hoop',color,x,y,z,r*.86,r*.86,depth*14)
  at('hoop',ebony,x,y,z-.01,r*.72,r*.72,depth*6)
  for(let i=0;i<n;i++){
    const a=i*tau/n
    at('gilt',color,x+r*.95*Math.sin(a),y+r*.95*Math.cos(a),z,r*2.5/n,r*.17,depth,0,0,-a)
  }
  const arms=r>.4?5:4
  for(let i=0;i<arms;i++){
    const a=i*tau/arms
    at('gilt',color,x+r*.43*Math.sin(a),y+r*.43*Math.cos(a),z,r*.11,r*.84,depth*.7,0,0,-a)
  }
  at('giltPost',gold,x,y,z+depth*.3,r*.17,depth*1.8,r*.17,pi/2);at('gem',0xe3563f,x,y,z+depth*1.35,r*.08,r*.08,.02)
}

const pieces={
  teahouse(put,air){
    sideboard(put,0x8b3f4c,0x5b2a4d)
    const {y,z}=dresser
    // The samovar: a turned urn on a stepped foot, a chimney with its pot
    // keeping warm on top, a tap, and two ears to carry it by.
    const at=put.at(.86,y,z+.02)
    at('gilt',brass,0,.035,0,.46,.07,.46);at('urn',0xe6a253,0,.06,0,.285,.31,.285)
    for(const h of [.2,.3,.4,.545])at('band',gold,0,h,0,.27+.01*Math.sin(h*20),.27,.12,pi/2)
    for(let i=0;i<14;i++){const a=i*tau/14;at('gem',i%2?0xf08ca8:cream,.287*Math.sin(a),.44,.287*Math.cos(a),.018,.05,.018,0,a)}
    for(const s of [-1,1]){at('hoop',brass,s*.31,.47,0,.075,.1,.5);at('bud',wood,s*.375,.47,0,.028,.06,.028)}
    at('giltPost',gold,0,.7,0,.15,.05,.15);at('orb',0xd2607c,0,.8,0,.15,.115,.15)
    at('band',gold,0,.87,0,.075,.075,.3,pi/2);at('bud',gold,0,.92,0,.033);at('hoop',gold,-.17,.81,0,.06,.07,.5);at('cone',0xd2607c,.18,.83,0,.035,.16,.035,0,0,-1.05)
    at('copper',gold,0,.2,.3,.022,.16,.022,pi/2);at('gem',cream,0,.25,.36,.02,.06,.02);at('copper',gold,0,.165,.375,.018,.07,.018)
    teacup(put,.86,y,z+.33,.07,0xfff1ea,.6)
    air.steam(.86,y+.98,z,.9,.42,0xffe6da);air.steam(.86,y+.1,z+.33,.35,.2,0xffe6da)
    for(const [x,c] of [[.32,0xe46d85],[.12,0x62a58d],[-.1,0xf2c06f]]){put('giltPost',gold,x,y+.21,z-.06,.072,.026,.072);put('post',c,x,y+.1,z-.06,.085,.2,.085);put('gem',cream,x,y+.1,z+.026,.03,.05,.008)}
    // Cups on hooks along three beams. Each one swings on its own handle.
    const glazes=[0xf09bb1,0xfff0e2,0x83bfb0,0xb7a0e4,0xf3c27c]
    for(const [bz,from,to,n] of [[0,2.35,4.5,6],[0,-4.5,-2.35,6],[3.35,-2.9,2.9,11]]){
      put('pole',gold,(from+to)/2,beam-.31,bz,.016,to-from+.3,.016,0,0,pi/2)
      for(const x of [from-.1,to+.1])chain(put,x,beam,beam-.31,bz,.012)
      for(let i=0;i<n;i++){
        const x=from+(to-from)*i/(n-1),h=beam-.33,k=i*7+bz
        const hang=put.swing(x,h,bz,{axis:[0,0,1],rate:1.1+.13*(i%4),amount:.09,phase:k})
        hang('arc',gold,x,h-.03,bz,.03,.04,.03)
        teacup(hang,x,h-.31,bz,.105,glazes[(i+(bz?2:0))%5],i%2?pi/2:-pi/2)
      }
    }
    // Paper screens, lit from behind, with a plum branch across the panels.
    const screen=(x,z,turn)=>{
      for(let i=-1;i<=1;i++){
        const at=put.at(x+Math.sin(turn)*0+Math.cos(turn)*i*.5,0,z-Math.sin(turn)*i*.5,turn+(i?i*.34:0)*-1)
        at('cube',0xe8a87c,0,1.03,-.012,.46,1.72,.008,0,0,0,.5);at('cube',0xffd9a0,0,1.2,-.006,.3,.9,.004,0,0,0,.62)
        for(const s of [-1,1]){at('walnut',ebony,s*.245,1.02,0,.034,1.98,.045);at('walnut',ebony,0,1.02+s*.9,0,.5,.045,.045)}
        for(const h of [.62,1.05,1.48])at('walnut',ebony,0,h,0,.47,.016,.022)
        at('walnut',ebony,0,1.03,0,.014,1.75,.02);at('walnut',wood,0,.3,.004,.46,.36,.02);at('gem',gold,0,.3,.02,.07,.1,.012)
        for(let k=0;k<5;k++){
          const u=-.2+.1*k,h=.95+.2*i+.13*k
          at('pole',0x5b2b41,u,h,.014,.009,.17,.009,0,0,-.62)
          at('bud',k%2?0xf0688f:0xfff0ee,u+.03,h+.08,.022,.036,.036,.012);at('bud',0xffd98a,u+.03,h+.08,.034,.01)
        }
      }
    }
    screen(-6.36,-2.95,pi/2-.25);screen(6.4,3.15,-pi/2-.2)
    for(const s of [-1,1]){
      for(let i=0;i<3;i++){const x=s*(4.05+.42*i),h=.34+.1*(i%2);put('post',[0x5a8f85,0xc35a71,0xe4b061][i],x,4.83+h/2,-6.42,.15,h,.15);put('giltPost',gold,x,4.83+h,-6.42,.16,.03,.16);put('bud',gold,x,4.86+h,-6.42,.04)}
    }
  },
  lanterns(put,air){
    sideboard(put,0x8e2f2b,0x24395c)
    const {y,z}=dresser,rnd=random(4501),hues=[0xffa04a,0xff7a5c,0xe39bff,0x7fe3e0,0xffd36b]
    // Blown glass over the parlour, like a shoal turning round the wheel.
    // Every globe has a small flame of its own inside.
    for(let i=0;i<22;i++){
      const a=i*2.399,r=2.05+.95*((i*.618)%1),x=r*Math.sin(a),Z=r*Math.cos(a),drop=.35+.78*rnd(),s=.1+.075*rnd(),h=beam+.1
      const hang=put.swing(x,h,Z,{axis:[Math.cos(a),0,-Math.sin(a)],rate:.8+.4*rnd(),amount:.035,phase:i})
      hang('pole',brass,x,h-drop/2,Z,.006,drop,.006);hang('giltPost',gold,x,h-drop-.02,Z,s*.4,.05,s*.4)
      hang('bud',hues[i%5],x,h-drop-.05-s*1.15,Z,s*.42,s*.62,s*.42,0,0,0,1.5)
      hang.glass()('globe',hues[i%5],x,h-drop-.05-s*1.1,Z,s)
      if(i%3===0)hang('cone',hues[(i+2)%5],x,h-drop-.09-s*2.35,Z,s*.16,s*.5,s*.16,pi)
    }
    // The furnace mouth, a gather of molten glass on the pipe, and floats.
    const at=put.at(.78,y,z)
    at('dome',0x7a3a36,0,0,0,.42,.5,.3);for(let i=-4;i<=4;i++){const a=i*pi/9.5;at('cube',i%2?0xb9523c:0xd98a5c,.27*Math.sin(a),.11+.25*Math.cos(a),.27,.075,.1,.07,0,0,-a)}
    at('bud',0xffa53a,0,.13,.24,.19,.17,.05,0,0,0,1.35);at('bud',0xfff0b8,0,.09,.265,.11,.08,.04,0,0,0,1.5)
    at('giltPost',brass,0,.56,0,.09,.16,.09);at('band',gold,0,.64,0,.09,.09,.3,pi/2)
    for(const [i,[x,r]] of [[-.02,.13],[-.34,.17],[.24,.1]].entries()){
      put.glass()('orb',hues[(i*2+3)%5],x,y+r,z+.04*i,r);put('bud',hues[(i*2+3)%5],x,y+r*.8,z+.04*i,r*.35,r*.35,r*.35,0,0,0,1.1)
      for(const t of [0,pi/2])put('hoop',0xc9965c,x,y+r,z+.04*i,r*1.02,r*1.02,.35*r,0,t+.4);put('hoop',0xc9965c,x,y+r,z+.04*i,r*1.02,r*1.02,.35*r,pi/2)
    }
    // Blowpipes in their rack, three still glowing.
    for(const [X,Z,turn] of [[-6.4,-2.95,pi/2],[6.42,3.15,-pi/2]]){
      const at=put.at(X,0,Z,turn)
      at('walnut',wood,0,.1,0,1.1,.2,.5);for(const h of [.75,1.45]){at('walnut',wood,0,h,-.12,1.1,.07,.1);for(const s of [-1,1])at('giltPost',gold,s*.52,h,-.06,.04,.09,.04)}
      for(const s of [-1,1])at('walnut',wood,s*.52,.78,-.12,.07,1.5,.07)
      for(let i=0;i<5;i++){
        const x=(i-2)*.2,hot=i%2===0,len=1.55+.12*(i%3)
        at('copper',0x8b7f92,x,.2+len/2,-.03,.013,len,.013,-.05);at('giltPost',wood,x,.62,-.02,.022,.3,.022,-.05)
        const s=.075+.02*(i%3);if(hot){at('bud',0xff8434,x,.24+len+s*.6,-.1,s*.8,s*1.1,s*.8,0,0,0,1.6);at('bud',0xffe08a,x,.24+len+s*.4,-.1,s*.4,s*.6,s*.4,0,0,0,1.8)}
        else at.glass()('globe',hues[i],x,.24+len+s*.9,-.1,s*1.15)
      }
      at('taper',0x4a5a78,.32,.33,.1,.14,.28,.14);at('disc',0x86a8d8,.32,.471,.1,.08,.08,1,-pi/2)
    }
    for(const s of [-1,1])for(let i=0;i<3;i++)lantern(put,s*(4.02+.42*i),4.83,-6.42,.105+.02*(i%2),hues[(i+(s>0?2:0))%5])
  },
  bakery(put,air){
    sideboard(put,0xb06a3c,0x2f5f78)
    const {y,z}=dresser
    // Dough rising under a cloth, and one that has got away with it.
    for(const [x,r,c,p] of [[.95,.24,0x5b89a6,0],[.42,.18,0xd98a5c,2.1]]){
      put('dome',c,x,y+.2,z,r,.2,r,pi);put('post',c,x,y+.02,z,r*.5,.04,r*.5);put('band',cream,x,y+.2,z,r*1.02,r*1.02,.25,pi/2)
      const rise=put.swell(x,y+.17,z,{rate:.7,amount:.06,phase:p})
      rise('dome',0xf6dcae,x,y+.18,z,r*.95,r*.8,r*.95)
      if(r>.2)for(let i=0;i<9;i++){const a=i*tau/9;rise('sail',i%2?0xd8573a:0xfff0dc,x+r*.52*Math.sin(a),y+.19+r*.56,z+r*.52*Math.cos(a),r*.42,r*.95,1,-.82,a)}
    }
    const roll=(p,x,h,Z,s,c,turn=0)=>{const at=p.at(x,h,Z,turn);at('loaf',c,0,s*.62,0,s*.62,s*1.35,s*.6,0,0,pi/2);for(let i=-1;i<=1;i++)at('cube',0xffe3ad,i*s*.55,s*1.17,0,s*.09,s*.05,s*.62,0,.5,0)}
    for(let i=0;i<3;i++)roll(put,-.05+.04*(i%2)-.02*i,y+.0+.0,z-.12+.17*i,.1,[0xd58a45,0xc9743a,0xe09c52][i],.2*i)
    // Tall cooling racks against the walls: five trays each, still warm.
    for(const [X,Z,turn,seed] of [[-6.38,-2.95,pi/2,0],[6.4,3.15,-pi/2,1]]){
      const at=put.at(X,0,Z,turn)
      for(const s of [-1,1])for(const d of [-1,1]){at('copper',brass,s*.5,.98,d*.25,.022,1.86,.022);at('bud',ebony,s*.5,.05,d*.25,.055)}
      at('copper',gold,0,1.92,.25,.018,1.02,.018,0,0,pi/2);at('copper',gold,0,1.92,-.25,.018,1.02,.018,0,0,pi/2)
      for(let k=0;k<5;k++){
        const h=.28+.36*k
        at('gilt',0x9aa3b8,0,h,0,1.02,.018,.52);at('gilt',brass,0,h+.02,.26,1.02,.045,.018)
        const n=[3,5,4,5,3][(k+seed)%5]
        for(let i=0;i<n;i++){
          const x=(i-(n-1)/2)*(.92/n)
          if(k%2===seed)roll(at,x,h+.01,.02*(i%2),.46/n,[0xd58a45,0xbf6b34,0xe7ab5e][(i+k)%3],k)
          else{at('dome',[0xe09c52,0xf0bd77][i%2],x,h+.01,.02,.085,.09,.17);at('bud',cream,x,h+.1,.02,.03,.014,.07,0,0,.3)}
        }
      }
      air.steam(X,1.62,Z,.7,.6,0xffe2b4)
    }
    // Sacks, a sieve and pretzels from the beams.
    for(const s of [-1,1]){
      for(let i=0;i<3;i++){const x=s*(4.02+.44*i);put('sack',[0xe9d3a6,0xd9bf90,0xf3e2bd][i],x,4.82,-6.44,.2,.3,.19,0,i);put('gem',[0xc04a38,0x3f7796,0x7c5da2][i],x,5.06,-6.24,.06,.08,.012)}
    }
    for(const [bz,from,to,n] of [[0,2.5,4.4,4],[0,-4.4,-2.5,4],[3.35,-2.8,2.8,8]])for(let i=0;i<n;i++){
      const x=from+(to-from)*i/(n-1),len=.24+.16*((i*3+1)%3),h=beam
      const hang=put.swing(x,h,bz,{rate:.95+.1*(i%3),amount:.06,phase:i*2+bz})
      hang('pole',0xc99a5c,x,h-len/2,bz,.009,len,.009)
      if(i%2){for(const t of [-1,1])hang('band',0xc06a30,x+t*.07,h-len-.1,bz,.09,.1,.24,0,0,t*.3);hang('band',0xc06a30,x,h-len-.2,bz,.075,.09,.24);for(let k=0;k<7;k++)hang('gem',0xfff4dc,x+.13*Math.sin(k*2.1),h-len-.13+.09*Math.cos(k*2.7),bz+.034,.009)}
      else for(let k=0;k<4;k++)for(const t of [-1,1])hang('loaf',[0xe7b064,0xd48f48][k%2],x+t*.05,h-len-.09-.12*k,bz,.062,.09,.062,0,0,t*.55)
    }
    air.dust(0xffe8c4)
  },
  clockworks(put,air,{same}){
    sideboard(put,0x50415f,0x1c3158)
    const {y,z}=dresser
    // Thirteen pendulums, each a little longer than the last. They start
    // together, drift into waves and meet again once a minute.
    const spread=(n,at)=>{
      for(let i=0;i<n;i++){
        const swings=20+i,share=(20/swings)**2,pull={rate:swings*tau/60,amount:.42,phase:pi/2}
        at(i,share,pull)
      }
    }
    put('walnut',wood,.68,y+.035,z,.9,.07,.62)
    for(const d of [-1,1]){for(const s of [-1,1])put('giltPost',brass,.68+s*.2,y+.4,z+d*.27,.018,.78,.018,0,0,s*.52);put('bud',gold,.68,y+.77,z+d*.27,.04)}
    put('giltPost',gold,.68,y+.74,z,.016,.6,.016,pi/2)
    spread(13,(i,share,pull)=>{
      const Z=z-.222+.037*i,len=.6*share,at=put.swing(.68,y+.73,Z,{axis:[0,0,1],...pull}),h=y+.73-len
      at('pole',gold,.68,h+len/2,Z,.0035,len,.0035);at('orb',[0xf0b45c,0xe58a5a,0x9cc4ef][i%3],.68,h,Z,.045,.045,.014)
    })
    put('walnut',wood,0,beam-.18,3.35,5,.07,.12)
    spread(13,(i,share,pull)=>{
      const x=-2.28+.38*i,len=.98*share,at=put.swing(x,beam-.21,3.35,{axis:[1,0,0],...pull}),h=beam-.21-len
      at('pole',gold,x,h+len/2,3.35,.009,len,.009);at('orb',i%3?0xf0b45c:0x9cc4ef,x,h,3.35,.085,.085,.053);at('band',ebony,x,h,3.35,.061,.061,.03)
    })
    // The gear wall: one train up both side walls and over the long cabinet.
    const wallR=put.at(6.86,0,0,-pi/2),wallL=put.at(-6.86,0,0,pi/2)
    const tones=[gold,0xc97a45,0x9db7da,0xe0a052]
    const train=(at,list,sign)=>{let speed=.3*sign,last=0,x0=0,y0=0;list.forEach(([x,h,n],i)=>{
      const r=n*.0265
      if(i){speed*=-last/n}
      // Set each wheel so that its teeth fall in the gaps of the one before.
      const a=i?Math.atan2(x-x0,h-y0):0
      cog(at,x,h,.12+.05*(i%2)*0,r,n,tones[i%4],speed,i?a+pi+(pi/n)*(i%2?1:1):0,.055)
      last=n;x0=x;y0=h
    })}
    const link=(x,y,a,p,q)=>{const d=(p+q)*.0265*.965;return [x+d*Math.sin(a),y+d*Math.cos(a)]}
    const chainOf=(x,h,steps)=>{const out=[[x,h,steps[0][0]]];for(let i=1;i<steps.length;i++){const [px,py,pn]=out[i-1],[n,a]=steps[i],[nx,ny]=link(px,py,a,pn,n);out.push([nx,ny,n])}return out}
    train(wallR,chainOf(-2.35,5.32,[[20],[11,1.75],[24,1.42],[13,1.72],[20,1.45],[10,1.7],[19,1.5]]),1)
    train(wallR,chainOf(-3.15,3.72,[[19],[12,.2],[9,1.2]]),-1);train(wallR,chainOf(3.15,3.72,[[19],[12,-.2],[9,-1.2]]),1)
    train(wallL,chainOf(-2.75,5.35,[[17],[10,1.35],[21,1.7],[12,1.5],[18,1.62],[11,1.45],[16,1.75]]),1)
    // Two long-case clocks, and like every clock here they agree.
    for(const [X,Z,turn] of [[-6.5,-2.95,pi/2],[6.52,3.15,-pi/2]]){
      const at=put.at(X,0,Z,turn)
      at('walnut',ebony,0,.16,0,.74,.32,.46);at('walnut',wood,0,1.02,-.03,.56,1.44,.36);at('walnut',ebony,0,1.92,0,.74,.52,.44);at('walnut',wood,0,2.21,0,.82,.08,.5)
      at('gilt',gold,0,.33,.0,.76,.03,.48);at('gilt',gold,0,1.68,0,.76,.035,.47);at('arc',gold,0,2.24,.1,.3,.2,.6);at('gem',gold,0,2.5,.1,.05,.12,.05)
      at('casing',0x101a36,0,1.02,.152,.4,1.22,.01);for(const s of [-1,1])at('giltPost',gold,s*.3,1.02,.15,.028,1.36,.028)
      at('post',0xfff0cf,0,1.93,.222,.215,.02,.215,pi/2,0,0,.72);at('band',gold,0,1.93,.232,.222,.222,.12)
      for(let i=0;i<12;i++){const a=i*tau/12;at('gem',navy,.18*Math.sin(a),1.93+.18*Math.cos(a),.236,.011,i%3?.018:.03,.004,0,0,-a)}
      same(at,0,1.93,.244,.17)
      const bob=at.swing(0,1.6,.17,{rate:1.62*2,amount:.13});bob('pole',gold,0,1.13,.17,.008,.94,.008);bob('orb',gold,0,.66,.17,.1,.1,.03);bob('band',brass,0,.66,.185,.07,.07,.1)
    }
    for(const s of [-1,1])for(let i=0;i<2;i++){const x=s*(4.15+.62*i);put('casing',[0x355c86,0x6b3546][i],x,5.0,-6.44,.42,.36,.3);put('cone',[0x24395c,0x4a2440][i],x,5.29,-6.44,.31,.24,.25,0,pi/12);put('post',0xfff0cf,x,5.0,-6.28,.13,.015,.13,pi/2,0,0,.7);put('band',gold,x,5,-6.27,.135,.135,.1);same(put,x,5,-6.262,.105)}
  },
  apothecary(put,air){
    sideboard(put,0x48684a,0x2c2148)
    const {y,z}=dresser,glow=[0x7ff0b0,0xd59bff,0x7fcfff]
    // The still: a flask over a small flame, a coil, and a slow drip.
    const at=put.at(.9,y,z)
    for(const s of [-1,1])at('copper',brass,s*.15,.09,0,.012,.22,.012,0,0,s*.3);at('band',gold,0,.19,0,.13,.13,.2,pi/2)
    at('bud',0xffa53a,0,.07,0,.04,.07,.04,0,0,0,1.5);at('taper',navy,0,.015,0,.07,.03,.07)
    at('dome',glow[0],0,.36,0,.15,.13,.15,pi,0,0,.8);at.glass()('flask',0xb8ffe0,0,.2,0,.19)
    at('copper',gold,-.17,.7,0,.02,.32,.02,0,0,1.15);at('copper',gold,-.33,.52,0,.02,.24,.02)
    for(let i=0;i<6;i++)at('hoop',i%2?gold:brass,-.33,.17+.055*i,0,.095,.095,.5,pi/2,0,.06)
    at.glass()('vial',glow[1],-.33,0,.18,.055);at('bud',glow[1],-.33,.07,.18,.045,.06,.045,0,0,0,.9)
    air.bubbles(.9,y+.27,z,.11,.17,glow[0]);air.steam(.9,y+.7,z,.5,.3,0xbfffd9)
    for(const [i,[x,r]] of [[.2,.085],[-.02,.11],[-.25,.075]].entries()){
      put('dome',glow[(i+1)%3],x,y+r*.95,z-.02,r*.86,r*.86,r*.86,pi,0,0,.75);put.glass()('flask',glow[(i+1)%3],x,y,z-.02,r);put('bud',wood,x,y+r*2.5,z-.02,r*.27,r*.25,r*.27)
      air.bubbles(x,y+r*.4,z-.02,r*.5,r*.8,glow[(i+1)%3])
    }
    // Herbs drying in bunches from every beam, heads down.
    const rnd=random(711),stems=[0x5f8a4e,0x86a05a,0x4e7a62],heads=[0xb18be8,0xf2a0b8,0xf0c465,0xe9e3ff,0x87bff0]
    for(const [bz,from,to,n] of [[0,2.3,4.7,7],[0,-4.7,-2.3,7],[3.35,-3,3,13]])for(let i=0;i<n;i++){
      const x=from+(to-from)*i/(n-1),h=beam,len=.42+.26*rnd(),kind=Math.floor(rnd()*5),leaf=stems[Math.floor(rnd()*3)]
      const hang=put.swing(x,h,bz,{rate:.8+.3*rnd(),amount:.045,phase:i*1.7+bz,axis:[.3,0,1]})
      hang('pole',0xc9a06a,x,h-.06,bz,.007,.14,.007);hang('band',0xd9b074,x,h-.14,bz,.038,.038,.5,pi/2)
      for(let k=0;k<7;k++){
        const a=k*tau/7,lean=.16+.1*rnd(),u=Math.sin(a),w=Math.cos(a),d=len*(.82+.3*rnd())
        const X=x+u*lean*d*.5,Y=h-.12-d*.5,Z=bz+w*lean*d*.5
        hang('pole',leaf,X,Y,Z,.006,d,.006,-w*lean,0,u*lean)
        hang('leaf',leaf,x+u*lean*d*.62,h-.12-d*.6,bz+w*lean*d*.62,.03,.1,.03,-w*lean,0,u*lean)
        hang('bud',heads[kind],x+u*lean*d,h-.13-d,bz+w*lean*d,.032+.012*(kind%2),.07,.032+.012*(kind%2),-w*lean,0,u*lean)
      }
    }
    // Carboys on the floor and a tall wormwood in a tub.
    for(const [X,Z,s] of [[-6.4,-2.95,1],[6.42,3.15,-1]]){
      for(const [i,[dx,dz,r]] of [[0,0,.36],[.12,.62,.25],[.16,-.6,.27]].entries()){
        const x=X+s*dx*.6,Z2=Z+dz
        put('dome',glow[i],x,r*.98,Z2,r*.9,r*.86,r*.9,pi,0,0,.42);put.glass()('flask',glow[i],x,.03,Z2,r)
        put('walnut',wood,x,.03,Z2,r*1.7,.06,r*1.7,0,.3);put('bud',wood,x,r*2.55,Z2,r*.27,r*.2,r*.27);for(const h of [.3,.9])put('hoop',0xc9965c,x,r*h+.03,Z2,r*(h>.5?1:.88),r*(h>.5?1:.88),r*.6,pi/2)
        air.bubbles(x,r*.3,Z2,r*.5,r*.9,glow[i])
      }
    }
    for(const s of [-1,1]){
      for(let i=0;i<3;i++){
        const x=s*(4.0+.45*i),k=i+(s>0?1:0)
        // Moon-caps in jars, lit by themselves.
        put('taper',0x4c3a5c,x,4.9,-6.42,.15,.16,.15)
        for(let j=0;j<4;j++){const a=j*1.9+k,r=.07*(j?1:0),h=.2+.07*((j*3+k)%3);put('pole',0xf0e4d0,x+r*Math.sin(a),4.96+h/2,-6.42+r*Math.cos(a),.016,h,.016);put('dome',glow[(j+k)%3],x+r*Math.sin(a),4.95+h,-6.42+r*Math.cos(a),.075,.06,.075,0,0,0,.85)}
      }
    }
  },
  library(put,air){
    sideboard(put,0x5d3a72,0x2a1547)
    const {y,z}=dresser,rnd=random(902),skins=[0x7d2f4e,0x2f5f78,0x8a5a2c,0x4e3a86,0x2f6b58]
    // An armillary sphere: three rings about one small sun.
    const X=.92,Y=y+.5
    put('taper',wood,X,y+.04,z,.17,.08,.17);put('giltPost',gold,X,y+.15,z,.022,.2,.022);put('arc',brass,X,Y,z,.29,.29,.8,0,0,pi)
    put('bud',0xffd27a,X,Y,z,.055,.055,.055,0,0,0,1.5)
    for(const [i,[r,rate,axis,c]] of [[.25,.35,[0,1,0],gold],[.2,-.5,[.5,1,0],0xe9b468],[.15,.8,[1,.4,.2],0xbfa4ff]].entries()){
      const at=put.spin(X,Y,z,{axis,rate,phase:i});at('hoop',c,X,Y,z,r,r,.5*r,i*.9,i*.7);at('bud',[0x7fc8ff,0xf09bb1,0xa8f0d0][i],X+r*Math.cos(i*.7),Y,z-r*Math.sin(i*.7),.026,.026,.026,0,0,0,.8)
    }
    let h=y;for(let i=0;i<5;i++){const t=.045+.02*rnd();book(put,.32,h+t/2,z,.34-.02*i,t,.25,skins[i],.4*(rnd()-.5));h+=t}
    put('bud',0xfff0cf,.32,h+.05,z,.03,.055,.03);put('bud',0xffc45a,.32,h+.13,z,.018,.042,.018,0,0,0,1.8)
    h=y;for(let i=0;i<3;i++){const t=.05+.015*rnd();book(put,-.12,h+t/2,z-.03,.3,t,.23,skins[(i+3)%5],.5*(rnd()-.5));h+=t}
    // Two ladders on a rail along the long cabinet.
    const wall=put.at(6.873,0,0,-pi/2)
    wall('giltPost',gold,0,4.32,.76,.024,5.1,.024,0,0,pi/2);for(let i=-2;i<=2;i++)wall('giltPost',brass,i*1.2,4.32,.7,.018,.12,.018,pi/2)
    for(const [x,lean] of [[1.55,.055],[-1.95,.055]]){
      const len=4.38,tilt=wall.at(x,0,.8)
      for(const s of [-1,1]){tilt('veneer',oak,s*.22,len/2+.01,.08,.028,len,.028,-lean);tilt('giltPost',gold,s*.22,4.33,-.03,.045,.05,.045,0,0,pi/2);tilt('bud',ebony,s*.22,.05,.2,.05)}
      for(let i=1;i<13;i++){const u=i*.33;tilt('veneer',i%4?0xa2603f:gold,0,u,.2-(u*.055),.019,.46,.019,0,0,pi/2)}
    }
    // Loose pages circle the lamp. They have been told to sit down.
    for(let i=0;i<16;i++){
      const a=i*2.399,r=2.2+1.1*((i*.618)%1),lift=4.75+.85*((i*.382)%1)
      const x=r*Math.sin(a),Z=r*Math.cos(a),at=put.spin(0,lift,0,{axis:[.03*Math.sin(i),1,.03*Math.cos(i)],rate:(i%3?.1:.14)*(i%5?1:-1),phase:0})
      at('sail',i%4?0xfff0d2:0xe6d4ff,x,lift,Z,.21,.29,1,-1.15+.5*Math.sin(i*3),a,.4*Math.cos(i*5))
      at('cube',0x8a5a54,x,lift+.004,Z,.13,.17,.003,-1.15+.5*Math.sin(i*3),a,.4*Math.cos(i*5))
    }
    // The celestial globe, and a lectern facing it across the room.
    const at=put.at(-6.36,0,-2.95),g=.4,G=1.12
    at('taper',wood,0,.06,0,.34,.12,.34);at('giltPost',brass,0,.36,0,.05,.5,.05);at('giltPost',gold,0,.62,0,.12,.05,.12);at('hoop',gold,0,G,0,g*1.13,g*1.13,.9,0,.5,.4);at('band',wood,0,G,0,g*1.2,g*1.2,.35,pi/2)
    const turn=at.spin(0,G,0,{axis:[.4,1,.05],rate:.16});turn('orb',0x26306e,0,G,0,g)
    for(let i=0;i<34;i++){const u=1-2*(i+.5)/34,a=i*2.399,r=Math.sqrt(1-u*u);turn('gem',i%4?0xffe2a4:0x9fdcff,g*r*Math.sin(a),G+g*u,g*r*Math.cos(a),i%5?.012:.024,i%5?.012:.024,.012,0,a,0,1.2)}
    for(const [i,q] of [.55,0,-.55].entries())turn('hoop',gold,0,G+g*q,0,g*Math.sqrt(1-q*q)*1.004,g*Math.sqrt(1-q*q)*1.004,.12,pi/2)
    const L=put.at(6.36,0,3.15,-pi/2-.25)
    L('taper',wood,0,.06,0,.3,.12,.3);L('giltPost',brass,0,.55,0,.045,.95,.045);L('walnut',wood,0,1.08,.03,.66,.05,.48,.42);for(const s of [-1,1]){L('cube',0xfff0d2,s*.15,1.13,.03,.28,.03,.38,.42,0,s*.08);for(let i=0;i<5;i++)L('cube',0x8a5a54,s*.15,1.168-.029*i+.02,-.09+.065*i,.2,.004,.012,.42)}
    for(const s of [-1,1]){let h=4.82;for(let i=0;i<4;i++){const t=.07+.03*rnd();book(put,s*4.2,h+t/2,-6.42,.46,t,.33,skins[(i+(s>0?2:0))%5],.5*(rnd()-.5));h+=t}
      for(let i=0;i<3;i++){put('post',0xf3dfb4,s*(4.72+.1*i),4.88+.08*(i%2),-6.42,.05,.56,.05,pi/2,.2*i);put('band',0xc04a38,s*(4.72+.1*i),4.88+.08*(i%2),-6.38,.052,.052,.3,0,.2*i)}}
  },
  inn(put,air){
    sideboard(put,0x7a3340,0x24395c)
    const {y,z}=dresser,hides=[0x9a5a34,0x35606a,0x7c3148,0xc08a4c]
    // The key board. A room is free when its key hangs still, and no key
    // hangs still in a house that walks.
    put('walnut',wood,.72,y+.36,z-.13,1.12,.6,.05);put('gilt',gold,.72,y+.67,z-.12,1.18,.035,.07);put('gilt',gold,.72,y+.06,z-.12,1.18,.035,.07)
    for(let j=0;j<2;j++)for(let i=0;i<6;i++){
      const x=.28+.176*i,h=y+.6-.28*j,k=put.swing(x,h,z-.08,{rate:1.5+.07*((i*3+j)%5),amount:.1,phase:.3*i+j})
      put('bud',gold,x,h,z-.09,.018);k('band',[gold,0xe9a07a,0xbfd0f0][(i+j)%3],x,h-.045,z-.07,.03,.03,.3);k('gilt',[gold,0xe9a07a,0xbfd0f0][(i+j)%3],x,h-.12,z-.07,.013,.1,.013);k('gilt',gold,x+.018,h-.155,z-.07,.03,.013,.012)
      k('gem',hides[(i+j)%4],x+.028,h-.075,z-.055,.022,.032,.006)
    }
    // Trunks and cases. Nobody has come back for the green one.
    const trunk=(p,x,h,Z,w,t,d,c,turn=0)=>{
      const at=p.at(x,h,Z,turn)
      at('cube',c,0,t/2,0,w,t,d);at('cube',ebony,0,t*.68,0,w*1.01,.018,d*1.01)
      for(const s of [-1,1]){at('gilt',brass,s*w*.3,t/2,0,.05,t*1.03,d*1.03);for(const u of [-1,1])for(const q of [.06,.94])at('gem',gold,s*w*.49,t*q,u*d*.49,.035,.035,.035)}
      at('gilt',gold,0,t*.66,d*.51,.09,.08,.02);at('arc',oak,0,t*.86,d*.52,.07,.04,.3)
      at('gem',0xf3dfb4,w*.17,t*.35,d*.51,.07,.06,.006);at('gem',0xe07a6a,-w*.14,t*.4,d*.511,.05,.05,.006)
    }
    trunk(put,-6.36,0,-2.95,.98,.48,.6,hides[0],pi/2);trunk(put,-6.38,.48,-2.92,.8,.32,.5,hides[1],pi/2+.14);trunk(put,-6.36,.8,-2.98,.6,.24,.4,hides[2],pi/2-.2)
    put('post',0xd9a7c0,-6.36,1.13,-2.98,.17,.18,.17);put('post',0xf6e0e8,-6.36,1.23,-2.98,.185,.045,.185);put('band',0x7c3148,-6.36,1.13,-2.98,.173,.173,.3,pi/2)
    for(const s of [-1,1]){trunk(put,s*4.28,4.82,-6.42,.72,.34,.42,hides[s>0?3:1],.06);trunk(put,s*4.26,5.16,-6.42,.5,.22,.34,hides[s>0?2:3],-.12)}
    // A coat stand by the door side: scarf, hat, umbrella and one lead.
    const at=put.at(6.4,0,3.15,-pi/2)
    at('taper',wood,0,.05,0,.26,.1,.26);at('veneer',oak,0,.98,0,.03,1.86,.03);at('bud',gold,0,1.95,0,.055)
    for(let i=0;i<4;i++){const a=i*tau/4+.4,u=Math.sin(a),w=Math.cos(a);at('copper',brass,u*.12,1.76,w*.12,.014,.26,.014,-w*.9,0,u*.9*-1);at('bud',gold,u*.23,1.86,w*.23,.028)}
    at('sail',0xa93a4e,.21,1.45,.13,.36,.78,1,0,.9);at('sail',0x35606a,-.18,1.4,-.12,.34,.86,1,0,-.6);at('sail',0xc08a4c,-.1,1.48,.2,.32,.72,1,0,-.3)
    at('taper',0x35253e,0,2.05,0,.16,.17,.16);at('post',0x35253e,0,1.97,0,.26,.018,.26);at('band',0xc04a38,0,2,0,.163,.163,.3,pi/2)
    at('cone',0x7c3148,.32,.5,.2,.06,.72,.06,pi);at('copper',brass,.32,.92,.2,.012,.16,.012);at('arc',wood,.36,1,.2,.04,.05,.5)
    // Lamps that tell which way the inn is leaning, a ham, onions, and washing.
    for(const [bz,from,to,n] of [[0,2.4,4.5,4],[0,-4.5,-2.4,4],[3.35,-2.9,2.9,9]])for(let i=0;i<n;i++){
      const x=from+(to-from)*i/(n-1),len=.3+.17*((i*2+1)%3),hang=put.swing(x,beam,bz,{rate:.9,amount:.055,phase:.1*i+bz*.2})
      hang('pole',0xc99a5c,x,beam-len/2,bz,.008,len,.008);const b=beam-len
      if(i%4===0){hang('giltPost',brass,x,b-.02,bz,.055,.05,.055);hang('bud',0xffc060,x,b-.12,bz,.05,.085,.05,0,0,0,1.5);hang('giltPost',brass,x,b-.22,bz,.06,.035,.06);for(let k=0;k<4;k++){const a=k*tau/4;hang('pole',gold,x+.058*Math.sin(a),b-.12,bz+.058*Math.cos(a),.006,.18,.006)}}
      else if(i%4===1){for(let k=0;k<7;k++)hang('bud',k%2?0xe9d9c0:0xc98a5a,x+.05*Math.sin(k*2.2),b-.05-.052*k,bz+.05*Math.cos(k*2.2),.05,.047,.05)}
      else if(i%4===2){hang('loaf',0xb5583f,x,b-.18,bz,.12,.18,.11);hang('bud',cream,x,b-.01,bz,.035,.07,.035)}
      else{for(let k=0;k<3;k++)hang('cube',[0xa93a4e,0x35606a,0xf0c465][k],x+(k-1)*.12,b-.1,bz,.09,.17,.02),hang('cube',[0xa93a4e,0x35606a,0xf0c465][k],x+(k-1)*.12+.03,b-.18,bz,.13,.06,.02)}
    }
    // The stew has been on since the inn last sat down.
    const pot=[-6.3,1.02,0]
    put('copper',ebony,-6.3,1.4,0,.014,.5,.014);const swing=put.swing(-6.3,1.6,0,{axis:[1,0,0],rate:.9,amount:.05})
    swing('arc',brass,...pot,.2,.24,.5,0,pi/2);swing('dome',navy,...pot,.24,.24,.24,pi);swing('band',brass,...pot,.24,.24,.3,pi/2);swing('disc',0xd98a43,pot[0],pot[1]-.02,0,.22,.22,1,-pi/2)
    air.steam(-6.3,1.1,0,.7,.4,0xffe0bd)
  }
}

// Dress a trade. `dials` are the clock faces that the shelves left without
// hands: they are filled here, in one draw with every other clock.
export function centrepieces(root,trade,dials=[]){
  const model=sculptor(root),air=vapour(root)
  // The station clock counts five minutes a second and a half, and so do they.
  const same=(put,x,y,z,r)=>{
    const long=put.spin(x,y,z,{rate:-.324}),short=put.spin(x,y,z,{rate:-.027,phase:1})
    long('cube',0x9d2432,x,y+r*.42,z,r*.09,r*.92,.006);short('cube',navy,x,y+r*.27,z-.004,r*.15,r*.62,.006)
  }
  pieces[trade](model.put,air,{same})
  for(const {frame,x,y,z,r} of dials)same(model.inFrame(frame),x,y,z,r)
  model.flush('Trade · '+trade)
  air.flush()
}
