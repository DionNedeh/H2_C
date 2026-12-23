import * as T from 'three'
import {geo,random,rgb} from './art.js'
import {rod} from './structure.js'
import {v,tau} from './motion.js'
import {elevation,shore} from './land.js'
import {islandAt} from './isles.js'
import {guideways,frame,viaductStart,viaductEnd} from './railway.js'
import {weathervane,sleepingCat,creatures,garland,train} from './breeze.js'
import './joinery.js'

// The dressing of Vesper's towers, stalls and bell frame. Like the houses,
// each keeps its size, its place and everything it already had.
const brass=0xc88e59,gold=0xf9cd86,honey=0xffdb93,ink=0x3a2740,oak=0x6b3c37,blue=0x2a4966,verdigris=0x5b9187
const greens=[0x2f5a4a,0x3f6f55,0x28524f,0x5a7d58]
// The glaze on painted moons is brighter than any lamp could make it, so
// that they read after dark.
const pale=rgb(0xffe3a4).multiplyScalar(2.6)
const warm=[0xffcc78,0xffb870,0xffd796,0xffa98c]

// Lay parts round an upright axis, each with its back to it.
const around=(put,x,z)=>(type,col,a,R,y,w,h,d,rx=0,ry=0,rz=0,light=false)=>
  put(type,col,x+Math.sin(a)*R,y,z+Math.cos(a)*R,w,h,d,rx,ry+a,rz,light)

// Ivy winds up a column of radius r. It keeps to its own side of the wall.
function twine(put,x,y,z,r,top,rnd,{from=0,turns=.4,strands=3,step=.13}={}){
  const lay=around(put,x,z)
  for(let s=0;s<strands;s++){
    let a=from+s*tau/strands*.34,h=.05
    const reach=top*(.55+.45*rnd())
    while(h<reach){
      a+=turns*step/r*.6+(rnd()-.5)*.13/r;h+=step*(.7+.6*rnd())
      const size=.06+.05*rnd()*(1-.4*h/top)
      lay('ivy',greens[Math.floor(rnd()*4)],a,r+.03,y+h,size,size*1.05,size,-.35*rnd(),(rnd()-.5)*.8,(rnd()-.5)*2.4+Math.PI)
      lay('ivy',greens[Math.floor(rnd()*4)],a+(rnd()-.5)*.2/r,r+.045,y+h+(rnd()-.5)*.12,size*.8,size*.85,size*.8,-.5*rnd(),(rnd()-.5)*.9,(rnd()-.5)*2.6+Math.PI)
    }
  }
}

// The street sees the backs of the orrery's bookcases. The librarian had
// them painted with the night sky, a figure to a panel.
const figures=[
  [[-.46,-.1],[-.24,.1],[-.02,.02],[.2,.15],[.44,-.04],[.2,-.16]],
  [[-.42,.14],[-.2,-.12],[.02,.12],[.24,-.12],[.45,.13]],
  [[-.4,-.15],[-.3,.12],[-.02,.17],[.1,-.06],[.32,.02],[.46,-.15]],
  [[-.45,.02],[-.18,.16],[.1,.08],[.3,-.14],[-.02,-.15],[-.18,.16]],
  [[-.44,-.16],[-.26,.03],[-.33,.17],[.04,.06],[.28,.16],[.42,-.1]]
]
export function nightPanels(put,x,z,a,i){
  const lay=(type,col,u,y,w,h,d,rz=0,rx=0,on=false)=>
    put(type,col,x+.197*Math.sin(a)+u*Math.cos(a),y,z+.197*Math.cos(a)-u*Math.sin(a),w,h,d,rx,a,rz,on)
  for(const [k,y] of [[0,2.7],[1,.7]]){
    const stars=figures[(i*2+k*3)%figures.length].map(([u,h])=>[u*1.22,y+h*1.1])
    stars.forEach(([u,h],j)=>{
      const big=j===(i+k)%5
      lay('gem',big?honey:0xe9c98a,u,h,big?.05:.03,big?.065:.036,.012,0,0,big)
      if(!j)return
      const [U,H]=stars[j-1],long=Math.hypot(u-U,h-H)-.1
      lay('bead',0xb98d5c,(u+U)/2,(h+H)/2,long,.009,.008,Math.atan2(h-H,u-U))
    })
  }
  // The moon waxes from case to case in the panel under the cornice.
  for(let j=-1;j<=1;j++){
    lay('disc',pale,j*.42,3.29,j?.075:.115,.012,j?.075:.115,0,Math.PI/2)
    const slip=((i+j+7)%7-3)*.035
    if(slip)lay('shade',0x204c64,j*.42+slip,3.293,j?.072:.11,.018,j?.072:.11,0,Math.PI/2)
  }
}
export function dressTower({put,air},[x,y,z,r,h,angle],index){
  const rnd=random(40127+index*613),lay=around(put,x,z)
  // The ages of the moon run round the wall in glazed tiles.
  const n=8*Math.round(tau*r/8/.34),band=y+h*.472
  for(let i=0;i<n;i++){
    const a=i*tau/n,side=i%8-4
    lay('casing',i%2?blue:0x33305e,a,r+.012,band,.27,.27,.04)
    if(side===0)continue
    // A pale disc, and over it a dark one that slides off as the moon fills.
    lay('disc',pale,a,r+.03,band,.088,.02,.088,Math.PI/2)
    if(Math.abs(side)<4)lay('shade',i%2?blue:0x33305e,a-Math.sign(side)*.036*Math.abs(side)/r,r+.04,band,.086,.02,.086,Math.PI/2)
  }
  for(const s of [-1,1])put('band',brass,x,band+s*.17,z,r+.03,.035,r+.03)
  // Windows in the dome, each under its own little cone. One tower keeps
  // the time for the whole market in place of them.
  const clock=index===2,up=.36*r,at=r*1.05*Math.sqrt(1-(up/(1.14*r))**2)
  for(let i=0;i<3;i++){
    const a=angle+Math.PI/6+i*tau/3,s=clock?.42*r:.3*r
    lay('walnut',ink,a,at-.1,y+h+up,s*1.16,s*1.5,.34)
    if(clock){
      lay('enamel',brass,a,at+.1,y+h+up+.02,s*.86,.07,s*.86,Math.PI/2)
      lay('post',0xd9a866,a,at+.125,y+h+up+.02,s*.75,.05,s*.75,Math.PI/2,0,0,true)
      lay('post',0xe4b878,a,at+.1265,y+h+up+.02,s*.49,.05,s*.49,Math.PI/2,0,0,true)
      for(const turn of [0,Math.PI])lay('giltArch',gold,a,at+.1,y+h+up+.02,s*.77,s*.77,.16,0,0,turn)
      for(let k=0;k<12;k++){
        const b=k*tau/12,u=Math.sin(b)*s*.62,o=at+.152
        put('cube',ink,x+Math.sin(a)*o+Math.cos(a)*u,y+h+up+.02+Math.cos(b)*s*.62,z+Math.cos(a)*o-Math.sin(a)*u,.018,k%3?.045:.09,.012,0,a,-b)
      }
      const c=v(x+Math.sin(a)*(at+.17),y+h+up+.02,z+Math.cos(a)*(at+.17))
      for(const [length,rate,w] of [[.42,-.012,.045],[.62,-.144,.03]]){
        const hand=air.place(c.x,c.y,c.z,1,1,1,0,a,-i-length*3).multiply(air.place(0,s*length*.46,length*.03,w,s*length,.014))
        air.add(geo.cube,0x3a2038,hand,air.clockwork(c,a,rate))
      }
      air.add(geo.gem,gold,air.place(c.x+Math.sin(a)*.03,c.y,c.z+Math.cos(a)*.03,.04),air.still,.3)
    }else{
      const lamp=warm[Math.floor(rnd()*4)]
      lay('pane',lamp,a,at+.075,y+h+up-.04,s*.62,s*.72,.05,0,0,0,true)
      lay('fan',lamp,a,at+.075,y+h+up-.04+s*.36,s*.62*.476,s*.62*.468,.05,0,0,0,true)
      lay('giltArch',brass,a,at+.07,y+h+up-.04+s*.36,s*.3,s*.3,.09)
      lay('gilt',brass,a,at+.1,y+h+up-.04-s*.42,s*.86,.05,.1)
      lay('walnut',ink,a,at+.105,y+h+up,.02,s*1,.02)
    }
    lay('spike',clock?blue:0x4a3868,a,at-.06,y+h+up+s*1.16,s*.92,s*.86,.36);lay('leaf',gold,a,at-.06,y+h+up+s*1.63,.045)
    lay('gilt',brass,a,at-.06,y+h+up+s*.76,s*1.4,.045,.44)
  }
  // A low coronet where the slates meet the wall.
  for(let i=0;i<24;i++)lay('gem',i%2?gold:brass,i*tau/24,r*1.11,y+h+.2,.05,i%2?.13:.09,.03)
  // Pots stand on the galleries, and lamps hang under them.
  for(let i=0;i<5;i++){
    const a=angle+.5+i*tau/5,k=i%2?.36:.68,floor=y+h*k+.08,R=r*1.1
    lay('tub',[0xb06a52,0x5b7f92][i%2],a,R,floor+.08,.075,.17,.075)
    for(let j=0;j<7;j++){
      const b=j*2.4
      lay('ivy',greens[j%4],a+Math.sin(b)*.07/R,R+Math.cos(b)*.05,floor+.22+.05*(j%3),.085,.12,.085,-.5,b,.2)
      if(j%2)lay('gem',i%2?0xf3a2b8:0xe9c0ff,a+Math.sin(b)*.09/R,R+Math.cos(b)*.07,floor+.29+.04*(j%3),.034,.03,.034)
    }
  }
  for(let i=0;i<4;i++){
    const a=angle+Math.PI/4+i*Math.PI/2,R=r*1.15+.1,top=y+h*.68-.03
    const X=x+Math.sin(a)*R,Z=z+Math.cos(a)*R,move=air.hanging(top,a+1.2,.3,1.05,index*2+i)
    lay('iron',ink,a,R-.12,top+.06,.32,.3,1,0,Math.PI/2,-.9)
    air.add(geo.rod,brass,air.place(X,top-.07,Z,.008,.16,.008),move)
    air.add(geo.spike,brass,air.place(X,top-.17,Z,.085,.09,.085),move)
    air.add(geo.knob,i%2?0xffc06a:0xff9d86,air.place(X,top-.27,Z,.065,.09,.065),move,1.2)
    air.add(geo.knob,brass,air.place(X,top-.38,Z,.03),move)
  }
  weathervane(air,creatures[(index*2+1)%creatures.length],x,y+h+r*2.23+.1,z,.72,index*2.3)
  twine(put,x,y,z,r,h*.62,rnd,{from:angle+2.2,strands:3,turns:.35})
  // One keeper watches the sky, one airs the linen and one keeps a cat.
  const deck=y+h*.68+.08
  if(index===0||index===3){
    const a=angle+2.6,R=r*1.1,p=(u,o,k)=>v(x+Math.sin(a)*(R+o)+Math.cos(a)*u,deck+k,z+Math.cos(a)*(R+o)-Math.sin(a)*u)
    for(const [u,o] of [[-.1,-.05],[.1,-.05],[0,.1]])rod(put,'wire',oak,p(0,0,.46),p(u,o,0),.014)
    rod(put,'copper',gold,p(0,-.17,.4),p(.05,.36,.82),.045);rod(put,'band',brass,p(.045,.31,.78),p(.055,.42,.87),.062)
  }
  if(index===1){
    const a=angle+.4,p=k=>v(x+Math.sin(a+k)*r*1.17,deck+.62,z+Math.cos(a+k)*r*1.17)
    for(const k of [0,1.15])lay('wire',oak,a+k,r*1.17,deck+.32,.014,.64,.014)
    garland(air,p(0),p(1.15),{sag:.1,flags:6,tints:[0xe8c9a8,0xd98aa0,0x9fb4d8],phase:2,size:1.05})
  }
  if(index===2){
    const a=angle+1.9,R=r*1.13
    const spot=new T.Matrix4().makeRotationY(a).setPosition(x+Math.sin(a)*R,y+h*.36+.09,z+Math.cos(a)*R)
    sleepingCat(air,spot,0xc9794c,.95,3)
  }
}

// What hangs from the front rail of each stall, by what the stall sells.
const wares=[
  // Bunches of dried flowers, heads down.
  (hang,k)=>{
    hang(geo.rod,greens[k%4],0,-.12,.02,.17,.02)
    for(let j=0;j<5;j++)hang(geo.knob,[0xd98aa0,0xb48ae0,0xf0c27e][k%3],.045*Math.sin(j*2.4),-.24-.02*(j%2),.034,.045,.034,.045*Math.cos(j*2.4))
  },
  // Rolled charts with a wax seal.
  (hang,k)=>{
    hang(geo.pole,[0xf0dcb6,0xd9b98c][k%2],0,-.2,.04,.26,.04);hang(geo.rod,0xb8455c,0,-.2,.044,.03,.044)
    hang(geo.gem,0xb8455c,.03,-.24,.024,.03,.014,.036)
  },
  // Honey rings and a gingerbread heart.
  (hang,k)=>{
    if(k%2)hang(geo.link,0xc47535,0,-.17,.095,.095,.13)
    else{hang(geo.gem,0xa8583a,0,-.17,.1,.12,.03);hang(geo.gem,0xffe2c4,0,-.17,.05,.06,.045)}
  },
  // Coloured lamp glass, lit to show it off.
  (hang,k)=>{
    hang(geo.spike,brass,0,-.12,.06,.06,.06);hang(geo.knob,[0xffb35c,0x7fdcd8,0xff8fb0,0xb99aff,0xffd796][k%5],0,-.21,.065,.085,.065,0,1.15)
    hang(geo.knob,brass,0,-.31,.025,.03,.025)
  }
]
export function dressStall({put,air},[x,y,z,color],index){
  geo.link??=new T.TorusGeometry(1,.26,5,12)
  const rnd=random(7703+index*331),front=z+.93,beamY=y+2.03
  put('wire',oak,x,beamY,front,.02,2.3,.02,0,0,Math.PI/2)
  for(let i=0;i<5;i++){
    const u=x-.8+i*.4,phase=index*1.7+i*.9,move=air.hanging(beamY,0,.26,1.2+.1*(i%3),phase)
    air.add(geo.rod,0xcdb699,air.place(u,beamY-.03,front,.006,.09,.006),move)
    wares[index]((shape,tone,du,dy,a,b,c,dz=0,glow=0)=>air.add(shape,tone,air.place(u+du,beamY+dy,front+dz,a,b,c),move,glow),i)
  }
  // Pennants at the two front corners and a brass knob on every post.
  for(const s of [-1,1]){
    const u=x+s*1.42,w=z+1.05
    put('wire',brass,u,y+2.6,w,.016,.72,.016);put('leaf',gold,u,y+2.98,w,.04)
    const p=v(u,y+2.9,w),turn=s>0?0:Math.PI
    air.add(pennon,s>0?color:0xffce98,air.place(u,y+2.84,w,.42,.2,1,0,turn),{at:o=>{
      const d=Math.hypot(o.x-p.x,o.z-p.z)
      return [0,.05*d,.42*d,2.1,index+s-d*5]
    }})
    put('iron',ink,x+s*1.08,y+1.98,z-.55,.3,.36,1,0,0,s*.9)
    // Turned rings and a painted barber stripe on the posts.
    for(let k=0;k<4;k++)put('band',k%2?gold:color,x+s*1.25,y+1.02+k*.3,z,.071,.05,.071)
  }
  // The shelf at the back, where the good jars live.
  put('walnut',oak,x,y+1.39,z-.56,2.3,.045,.24);put('gilt',brass,x,y+1.4,z-.435,2.32,.055,.02)
  for(const s of [-1,1])for(const u of [.55,1.1])put('gilt',brass,x+s*u,y+1.29,z-.56,.03,.2,.18,.5)
  for(let i=0;i<9;i++){
    const u=x-1.02+i*.255,tall=.13+.1*rnd(),tone=[color,0x5b7f92,0xd9a566,0x8d6bb8,0xb8455c][Math.floor(rnd()*5)]
    if(index===1&&i%2)for(let k=0;k<4;k++)put('binding',[0xbf7451,blue,ink,0x87507c][(i+k)%4],u-.07+k*.045,y+1.41+.11,z-.56,.04,.18+.03*(k%2),.15)
    else{
      put('tub',tone,u,y+1.41+tall/2,z-.56,.062,tall,.062);put('band',brass,u,y+1.41+tall,z-.56,.05,.03,.05)
      put('leaf',gold,u,y+1.44+tall,z-.56,.022);put('lime',0xf0dcb6,u,y+1.4+tall*.5,z-.497,.06,.05,.008)
    }
  }
  // Baskets on the cobbles, tucked under the counter's lip.
  for(const s of [-1,1]){
    const u=x+s*.72,w=z+.83,g=elevation(u,w),tones=[[0xf08a4e,0xf0b35a],[0xe3bd86,0x9fb4d8],[0xd98a4a,0xf0c890],[0xffc06a,0x8fe0e0]][index]
    put('cask',0x9a6148,u,g+.12,w,.15,.24,.13);put('band',oak,u,g+.22,w,.162,.04,.142)
    for(let k=0;k<6;k++)put('leaf',tones[k%2],u+.075*Math.sin(k*2.4),g+.265+.025*(k%2),w+.06*Math.cos(k*2.4),.058)
  }
  // A balance on the counter that never quite settles.
  const u=x+(index%2?-1:1)*1.03,w=z+.47,b=y+.905
  put('band',brass,u,b+.02,w,.06,.035,.06);put('wire',brass,u,b+.17,w,.01,.3,.01);put('leaf',gold,u,b+.34,w,.022)
  for(const s of [-1,1]){
    const phase=index*2,dip={at:p=>[0,(p.x-u)*.16,0,.8,phase]}
    air.add(geo.cube,gold,air.place(u+s*.055,b+.305,w,.11,.012,.014),dip)
    air.add(geo.rod,brass,air.place(u+s*.11,b+.25,w,.004,.11,.004),dip)
    air.add(geo.spike,gold,air.place(u+s*.11,b+.2,w,.05,.025,.05,Math.PI),dip)
  }
}
const pennon=new T.BufferGeometry()
pennon.setAttribute('position',new T.Float32BufferAttribute([0,.5,0,0,-.5,0,.5,.32,0, 0,-.5,0,.5,-.2,0,.5,.32,0, .5,.32,0,.5,-.2,0,1,.12,0],3))

// Wheels turn in the crest over the three bells, for the look of the thing.
export function dressBells({put,air},{x,y,z}){
  const rnd=random(9151)
  for(const s of [-1,1]){
    train(air,v(x+s*.56,y+4.1,z+s*.12),s>0?0:Math.PI,.2,s)
    const u=x+s*2.29,floor=elevation(u,z)
    twine(put,u,floor,z,.2,2.9,rnd,{from:s,strands:2,turns:.8,step:.16})
    const top=y+3.62,X=x+s*2.68,move=air.hanging(top,Math.PI/2,.3,1.1,s*1.4)
    put('gilt',brass,x+s*2.46,top+.05,z,.5,.045,.045);put('iron',ink,x+s*2.4,top-.14,z,.34,.4,1,0,0,-s*.8)
    air.add(geo.rod,brass,air.place(X,top-.08,z,.009,.2,.009),move);air.add(geo.spike,brass,air.place(X,top-.21,z,.12,.12,.12),move)
    air.add(geo.knob,0xffc06a,air.place(X,top-.35,z,.09,.125,.09),move,1.2);air.add(geo.knob,brass,air.place(X,top-.5,z,.035,.05,.035),move)
  }
}

// Scrolls carry the eaves of a pavilion and glass drops catch the lamps.
export function dressPavilion({put,air},x,y,z,r,index){
  const lay=around(put,x,z),rnd=random(3307+index)
  for(let i=0;i<40;i++)lay('gem',i%4?brass:gold,i*tau/40,r*1.1,y+4.36,.035,i%4?.07:.13,.03)
  for(let i=0;i<10;i++){
    const a=Math.PI/2-(i+.5)*tau/10,R=r*1.05,X=x+Math.sin(a)*R,Z=z+Math.cos(a)*R,top=y+3.95
    lay('iron',ink,a,R-.02,top+.02,.34,.26,1,0,0,Math.PI/2)
    const move=air.hanging(top,a,.34,1.3,i*1.3)
    air.add(geo.rod,brass,air.place(X,top-.08,Z,.006,.18,.006),move)
    air.add(geo.gem,i%2?0x9fd6ff:0xffc793,air.place(X,top-.24,Z,.04,.085,.04),move,.7)
  }
  if(index)for(let i=0;i<10;i+=3){
    const a=i*tau/10,X=x+Math.cos(a)*r,Z=z+Math.sin(a)*r
    twine(put,X,Math.min(y,elevation(X,Z)),Z,.15,2.6,rnd,{from:i,strands:2,turns:.9,step:.17})
  }
}

// What the island has done to the railway since: ivy up the dry piers and
// over the lip of the viaduct, scrolls in the haunches and hanging lamps.
// None of it is part of the structure above, whose pieces all bear load.
export function overgrowth({put,air}){
  const rnd=random(60617),loop=guideways[0],bronze=0x906048
  for(const line of guideways)for(const [j,d] of line.piers.entries()){
    const {x,y,z,nx,nz,yaw}=frame(line,d)
    // Scrolls spring from the collar under each sweeping bracket.
    for(const s of [-1,1])for(const k of [-1,1])
      put('iron',ink,x+s*.36*nx+k*.42*nz,y-1.72,z+s*.36*nz-k*.42*nx,.7,.62,1,0,yaw+Math.PI/2,k*.9)
    for(let k=0;k<8;k++){
      const a=k*Math.PI/4
      put('gem',bronze,x+.6*Math.sin(a),y-.55,z+.6*Math.cos(a),.05,.075,.05)
    }
    const wet=!islandAt(x,z)&&shore(x,z)>.98
    if(wet||j%3===2)continue
    const floor=elevation(x,z)
    twine(put,x,floor+.45,z,.33,(y-floor)*.72,rnd,{from:j*2.1,strands:2,turns:.7,step:.15})
  }
  const n=Math.ceil((viaductEnd-viaductStart)/1.45)
  for(let i=1;i<n;i++)for(const s of [-1,1]){
    const {x,y,z,nx,nz,yaw}=frame(loop,viaductStart+i*(viaductEnd-viaductStart)/n),u=x+s*.68*nx,w=z+s*.68*nz
    // Ivy spills over the parapet in uneven swags.
    const fall=.35+.95*Math.max(0,Math.sin(i*.9+s*1.3))*rnd()
    for(let k=0;k*.075<fall;k++){
      const size=.075*(1-.35*k*.075/fall),drift=(rnd()-.5)*.24
      put('ivy',greens[Math.floor(rnd()*4)],u+drift*nz+.03*s*nx,y-.06-k*.075,w-drift*nx+.03*s*nz,size,size*1.1,size,-.3*rnd(),yaw+s*Math.PI/2+(rnd()-.5)*.7,Math.PI+(rnd()-.5)*1.6)
    }
    if(i%3!==1||!air)continue
    // A lamp under every third bay sways when the train goes over.
    const top=y-.7,move=air.hanging(top,yaw+Math.PI/2,.24,1.1,i*1.3+s)
    air.add(geo.rod,bronze,air.place(u,top-.1,w,.01,.22,.01),move)
    air.add(geo.spike,gold,air.place(u,top-.24,w,.1,.1,.1),move)
    air.add(geo.knob,loop.light,air.place(u,top-.36,w,.075,.105,.075),move,1.1)
    air.add(geo.knob,gold,air.place(u,top-.49,w,.03,.045,.03),move)
  }
}
