import * as T from 'three'
import {geo,texture,random,rgb} from './art.js'
import {elevation} from './land.js'
import {hearth} from './finishes.js'
import {beam,rod} from './structure.js'
import {v,tau} from './motion.js'
import {localLights} from './lamplight.js'
import {breezeField,garland,hearthSmoke,weathervane,sleepingCat,creatures,train} from './breeze.js'
import './joinery.js'

// What a house has gathered since it was built. The town house itself is in
// town.js, and the shop front in shopfront.js. Everything here is dressing on
// the other three walls and the roof: how it was framed, where it was mended,
// who lives above the shop and what they left outside. It stands within the
// strip that a walker's shoulders already keep clear, so none of it is solid.
const brass=0xc28549,gold=0xe7b066,lead=0x352736,oak=0x6b3c37,ivory=0xd9bba0,copper=0x9a6450,verdigris=0x5b9187
const greens=[0x2f5a4a,0x3f6f55,0x28524f,0x5a7d58,0x6d4f6b]

// Turn a wall of the house to face the builder: u runs along it to the
// right, o is how far out from the middle of the house.
export function facing(put,yaw){
  const c=Math.cos(yaw),s=Math.sin(yaw)
  const lay=(type,col,u,y,o,a,b,d,rx=0,ry=0,rz=0,light=false)=>put(type,col,u*c+o*s,y,o*c-u*s,a,b,d,rx,ry+yaw,rz,light)
  lay.at=(u,y,o)=>v(u*c+o*s,y,o*c-u*s)
  return lay
}
const sides=[Math.PI/2,-Math.PI/2],rear=Math.PI
// How far out each wall stands, half its width and its windows (u,y,w,h).
const plan=yaw=>yaw===rear?{out:1.435,half:1.62,windows:[[-.924,1.09,.93,1.19],[.924,1.09,.93,1.19],[-.924,3.526,.93,1.19],[.924,3.526,.93,1.19]]}:
  {out:1.73,half:1.32,windows:[[0,1.09,1.26,1.23],[0,3.526,1.26,1.23]]}

// Ivy climbs from the foot of a wall, forks, and parts around the windows.
function creeper(lay,wall,rnd,{from=-1,reach=1,leaves=120,top=4.7}={}){
  const {out,half,windows}=wall,tips=[]
  const blocked=(u,y)=>windows.some(([a,b,w,h])=>Math.abs(u-a)<w*.5+.1&&y>b-h*.5-.13&&y<b+h*.5+w*.47+.12)
  for(let i=0;i<4;i++)tips.push({u:from*half*(.97-i*.07),y:.16,a:(rnd()-.5)*.5-from*.12*i})
  for(let n=0;n<leaves;){
    const tip=tips[Math.floor(rnd()*tips.length)]
    tip.a=tip.a*.86+(rnd()-.5)*.62
    let u=tip.u+Math.sin(tip.a)*.085,y=tip.y+Math.cos(tip.a)*.085
    if(blocked(u,y)){u=tip.u+Math.sign(from)*.07;y=tip.y+.03}
    if(Math.abs(u)>half+.04||y>top*reach||blocked(u,y)){
      const other=tips[Math.floor(rnd()*tips.length)]
      tip.u=other.u;tip.y=Math.max(.2,other.y*(.35+.5*rnd()));tip.a=(rnd()-.5)*1.7;n++
      continue
    }
    tip.u=u;tip.y=y
    for(let k=0;k<2;k++,n++){
      const s=.062+.05*rnd(),du=(rnd()-.5)*.15,dy=(rnd()-.5)*.11
      if(blocked(u+du,y+dy))continue
      lay('ivy',greens[Math.floor(rnd()*(y>3?5:4))],u+du,y+dy,out+.035+.05*rnd(),s,s*1.05,s,-.42*rnd(),(rnd()-.5)*.8,(rnd()-.5)*2.4+Math.PI)
    }
    if(rnd()<.05&&tips.length<9)tips.push({...tip,a:tip.a+(rnd()<.5?-.9:.9)})
  }
}

// Oak framing on an upper storey: sill and head, posts and curved-looking
// pairs of braces in the two panels beside the window.
function framing(lay,{out,half,windows}){
  const o=out+.018,put=(...args)=>lay(...args)
  const inner=Math.max(...windows.map(([u,,w])=>Math.abs(u)+w*.5))+.13,spot=(half+inner)/2
  for(const y of [2.67,4.79])lay('walnut',oak,0,y,o,2*half+.12,.12,.055)
  for(const s of [-1,1]){
    for(const u of [inner,half])lay('walnut',oak,s*u,3.73,o,.095,2.04,.06)
    if(half-inner<.3)continue
    lay('walnut',oak,s*spot,3.6,o-.004,half-inner,.085,.05)
    for(const [a,b,c,d] of [[inner,2.72,half,3.56],[half,3.64,inner,4.74]])
      beam((...at)=>put(at[0],at[1],at[2],at[3],at[4],at[5],at[6],at[7],at[8],at[9]),'walnut',oak,v(s*a,b,o),v(s*c,d,o),.05,.08,0)
  }
  if(windows.length>2){
    // The middle panel of the back wall carries a saltire.
    for(const s of [-1,1])beam((...at)=>put(...at),'walnut',oak,v(-.27*s,2.74,o),v(.27*s,4.72,o),.05,.08,0)
    for(const s of [-1,1])lay('walnut',oak,s*.32,3.73,o,.085,2.04,.06)
  }
}
// Scales hung on the weather side, a course at a time.
function hungSlates(lay,{out,half,windows},roof){
  const inner=Math.max(...windows.map(([u,,w])=>Math.abs(u)+w*.5))+.09,w=half+.06-inner
  for(const s of [-1,1])for(let j=0;j<2;j++)
    lay('slate',roof,s*(inner+w/2),3.16+j*1.06,out+.03-j*.004,w,1.08,.07,.022)
  if(windows.length>2)for(let j=0;j<2;j++)lay('slate',roof,0,3.16+j*1.06,out+.03,.66,1.08,.07,.022)
  lay('walnut',oak,0,2.655,out+.05,2*half+.14,.07,.13)
}
function quoins(lay,{out,half},tone){
  for(const s of [-1,1])for(let j=0;j<6;j++){
    const w=j%2?.36:.24
    lay('ledge',tone,s*(half+.115-w/2),.39+j*.352,out+.022,w,.335,.06)
  }
}
function drainpipe(lay,{out,half},side,patina){
  const u=side*(half-.02),o=out+.095
  lay('wire',patina,u,2.42,o,.046,4.56,.046)
  lay('gilt',copper,u,4.78,o,.2,.17,.17);lay('gilt',brass,u,4.88,o,.23,.045,.2)
  for(const y of [.78,2.02,3.3,4.3]){
    lay('gilt',brass,u,y,o-.035,.135,.045,.13)
    lay('band',patina,u,y+.12,o,.056,.07,.056)
  }
  beam((...at)=>lay(...at),'gilt',patina,v(u,.2,o),v(u,.1,o+.2),.075)
}
// Leaded shutters folded back flat, each with a slot of moonlight cut in it.
function shutters(lay,{out},[u,y,w,h],tint){
  for(const s of [-1,1]){
    const x=u+s*(w*.5+.235)
    lay('casing',tint,x,y,out+.035,.29,h*1.02,.045,0,-s*.09)
    for(const d of [-.3,.3]){
      lay('walnut',lead,x,y+d*h,out+.063,.31,.05,.02,0,-s*.09)
      lay('gem',brass,x-s*.1,y+d*h,out+.078,.02,.03,.02)
    }
    for(let k=-1;k<=1;k++)lay('walnut',lead,x,y+k*.07+.02,out+.064,.17,.022,.016,.4,-s*.09)
    lay('gem',gold,x,y+h*.36,out+.066,.035,.055,.012,0,0,0,true)
  }
}

// A back balcony with the week's washing, or a telescope for the clear
// nights. Its deck rides on three iron scrolls over the ground floor.
function balcony(lay,{out},rnd,tint,field,frame,telescope,phase){
  const y=2.74,o=out+.36,front=out+.68,wide=2.98
  lay('walnut',oak,0,y,o,wide,.085,.72);lay('gilt',brass,0,y+.03,front+.015,wide+.05,.05,.035)
  for(let k=-4;k<=4;k++)lay('walnut',k%2?0x7d483d:0x6e3f3a,k*.33,y+.05,o,.31,.02,.7)
  for(const u of [-1.28,0,1.28]){
    lay('iron',lead,u,y-.31,out+.3,.95,.62,1.2,0,Math.PI/2,-.62)
    lay('walnut',oak,u,y-.075,o,.09,.09,.72)
    lay('gem',brass,u,y-.62,out+.07,.05,.09,.06)
  }
  lay('walnut',oak,0,y+.78,front-.01,wide+.04,.06,.085)
  lay('gilt',brass,0,y+.16,front-.01,wide,.025,.025)
  for(const s of [-1,1]){
    lay('walnut',oak,s*(wide/2-.03),y+.42,front-.01,.085,.82,.085);lay('gem',gold,s*(wide/2-.03),y+.9,front-.01,.055,.1,.055)
    lay('walnut',oak,s*(wide/2-.03),y+.78,o,.06,.05,.68)
    for(let k=0;k<3;k++)lay('wire',lead,s*(wide/2-.03),y+.42,o-.2+k*.19,.013,.72,.013)
  }
  for(let k=-9;k<=9;k++){
    if(k%3)lay('wire',lead,k*.155,y+.42,front-.01,.012,.7,.012)
    else lay('gem',brass,k*.155,y+.45,front-.01,.045,.16,.02)
    if(k%3===0)for(const d of [-.24,.24])lay('gilt',lead,k*.155,y+.45+d,front-.01,.02,.3,.02)
  }
  for(const u of [-1.16,1.05]){
    lay('tub',0xb06a52,u,y+.17,o+.12,.1,.2,.1);lay('band',brass,u,y+.27,o+.12,.118,.035,.118)
    for(let k=0;k<9;k++){
      const a=k*2.4,r=.05+.055*Math.sqrt(k)
      lay('ivy',greens[k%4],u+Math.sin(a)*r,y+.38+.05*(k%3),o+.12+Math.cos(a)*r,.09,.13,.09,-.5,a,.2)
      if(k%2)lay('gem',k%4===1?tint:0xf3c2a2,u+Math.sin(a)*r*1.15,y+.47+.03*(k%3),o+.13+Math.cos(a)*r*1.15,.035,.03,.035)
    }
  }
  const at=(u,h,w)=>lay.at(u,h,w).applyMatrix4(frame)
  if(telescope){
    // Three legs, a brass tube and somebody's folding chair.
    for(let k=0;k<3;k++){
      const a=k*tau/3+.4
      beam((...p)=>lay(...p),'walnut',oak,v(.28,y+.72,o+.05),v(.28+.25*Math.sin(a),y+.06,o+.05+.2*Math.cos(a)),.032)
    }
    lay('band',brass,.28,y+.74,o+.05,.045,.08,.045)
    lay('copper',gold,.32,y+.93,o+.17,.062,.62,.062,Math.PI/2-.52,.35)
    lay('band',brass,.4,y+1.07,o+.4,.085,.12,.085,Math.PI/2-.52,.35)
    lay('copper',lead,.2,y+.74,o-.17,.036,.2,.036,Math.PI/2-.52,.35)
    lay('printed',tint,-.38,y+.33,o,.36,.035,.34);lay('printed',tint,-.38,y+.53,o-.18,.36,.32,.03,-.2)
    for(const s of [-1,1])beam((...p)=>lay(...p),'walnut',oak,v(-.38+s*.17,y+.06,o+.16),v(-.38+s*.17,y+.66,o-.2),.028)
  }else{
    // A line of small clothes. Every hem lifts a beat after its shoulders.
    const a=at(-1.42,y+1.42,front),b=at(1.42,y+1.42,front),along=b.clone().sub(a),yaw=Math.atan2(along.x,along.z)
    for(const s of [-1,1])lay('walnut',oak,s*1.42,y+1.12,front,.05,.72,.05)
    const normal=v(along.z,0,-along.x).normalize(),tones=[0xe8c9a8,tint,0x9fb4d8,0xd98aa0,0xf0e0c4]
    const steps=8
    for(let k=0;k<steps;k++){
      const p=a.clone().lerp(b,k/steps),q=a.clone().lerp(b,(k+1)/steps)
      p.y-=.36*(k/steps)*(1-k/steps);q.y-=.36*((k+1)/steps)*(1-(k+1)/steps)
      const m=new T.Matrix4().compose(p.clone().lerp(q,.5),new T.Quaternion().setFromUnitVectors(v(0,1,0),q.clone().sub(p).normalize()),v(.008,p.distanceTo(q),.008))
      field.add(geo.pole,0xcdb699,m,field.still)
    }
    for(let k=0;k<6;k++){
      const u=(k+.65)/6.3,p=a.clone().lerp(b,u);p.y-=.36*u*(1-u)
      const g=garment[k%3],s=.86+.22*rnd()
      field.add(g,tones[(k+Math.floor(phase))%5],field.place(p.x,p.y,p.z,s,s,s,0,yaw+Math.PI/2),{at:o=>{
        const d=Math.max(0,p.y-o.y)
        return [normal.x*d*.3,d*.05,normal.z*d*.3,1.25,phase+k*.8-d*3.2]
      }})
      for(const e of [-.13,.13])field.add(geo.cube,oak,field.place(p.x+Math.sin(yaw)*e*s,p.y+.015,p.z+Math.cos(yaw)*e*s,.018,.06,.025,0,yaw),field.still)
    }
  }
}
const cloth=points=>{
  const s=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)))
  return new T.ShapeGeometry(s)
}
// A shirt, a pair of long stockings and a square of sheet, hung by the top.
const garment=[
  cloth([[-.12,0],[.12,0],[.27,-.1],[.21,-.2],[.13,-.15],[.13,-.42],[-.13,-.42],[-.13,-.15],[-.21,-.2],[-.27,-.1]]),
  cloth([[-.13,0],[.13,0],[.13,-.3],[.2,-.42],[.08,-.46],[.04,-.3],[.02,-.12],[-.02,-.12],[-.04,-.3],[0,-.46],[-.12,-.42],[-.13,-.3]]),
  cloth([[-.17,0],[.17,0],[.17,-.25],[.175,-.5],[0,-.5],[-.175,-.5],[-.17,-.25]])
]

// Sloped doors down to the cellar, one leaf let into the other.
function cellar(lay,{out},tint,foot){
  const y=foot
  for(const s of [-1,1]){
    lay('lime',0x8d7480,s*.42,y+.2,out+.21,.1,.4,.5);lay('walnut',tint,s*.19,y+.3,out+.24,.37,.05,.6,.52)
    lay('gilt',brass,s*.19,y+.335,out+.24,.03,.02,.52,.52)
    for(const d of [-.17,.17])lay('gilt',lead,s*.2,y+.325-d*.5,out+.24+d*.87,.3,.022,.045,.52)
  }
  lay('leaf',brass,.07,y+.345,out+.25,.035)
}
function vent(lay,y,o,tint){
  lay('enamel',lead,0,y,o,.2,.05,.2,Math.PI/2);lay('arch',tint,0,y,o+.02,.18,.18,.05);lay('arch',tint,0,y,o+.02,.18,.18,.05,0,0,Math.PI)
  for(let k=-2;k<=2;k++)lay('gilt',brass,0,y+k*.068,o+.035,2*Math.sqrt(.029-(k*.068)**2),.022,.04,.6)
  lay('gem',gold,0,y,o+.06,.03,.05,.02)
}

// A crooked stack. Each course was laid by eye on the one below.
function chimney(put,side,tone,rnd,pots){
  let x=side*1.26,z=-.74,lean=0
  for(let j=0;j<4;j++){
    lean+=(rnd()-.5)*.17
    put('lime',tone,x,6.3+j*.38,z,.47-.02*j,.42,.47-.02*j,0,.06*Math.sin(j*3),lean)
    if(j%2)put('walnut',lead,x,6.3+j*.38+.2,z,.52-.02*j,.05,.52-.02*j,0,0,lean)
    x-=Math.sin(lean)*.38
  }
  put('lime',tone,x,7.79,z,.56,.12,.56,0,.1,lean);put('gilt',brass,x,7.86,z,.5,.03,.5,0,.1,lean)
  for(const s of [-1,1]){
    const h=.26+.1*rnd(),px=x+s*.12,tilt=(rnd()-.5)*.22
    put('tub',0xb8705a,px,7.86+h/2,z+s*.05,.082,h,.082,0,0,tilt)
    put('band',copper,px-Math.sin(tilt)*h*.5,7.86+h,z+s*.05,.1,.04,.1,0,0,tilt)
    if(s===side){
      // A tin hood on three pins turns the rain, and leaks a little glow.
      put('spike',copper,px,7.86+h+.17,z+s*.05,.15,.11,.15)
      for(let k=0;k<3;k++)put('wire',lead,px+.07*Math.sin(k*2.1),7.86+h+.07,z+s*.05+.07*Math.cos(k*2.1),.008,.13,.008)
      put('gem',0xff9a4a,px,7.86+h+.01,z+s*.05,.05,.03,.05,0,0,0,true)
    }
  }
  // A thin iron stay, because everybody agrees it will not fall.
  rod(put,'wire',lead,v(x-side*.1,7.5,z+.18),v(side*.7,6.98,z+.86),.013)
  pots.push(v(x,8.25,z))
}
// A little gabled window riding the steep part of the mansard.
function dormer(put,side,z,color,roof,tint,lamp){
  const lay=facing(put,side*Math.PI/2),u=-side*z
  lay('stucco',color,u,5.86,1.42,.84,1.02,.96)
  lay('walnut',lead,u,5.4,1.92,.96,.09,.12);lay('walnut',lead,u,5.8,1.89,.6,.62,.06)
  lay('pane',lamp,u,5.76,1.912,.47,.46,.05,0,0,0,true)
  lay('fan',lamp,u,5.99,1.912,.47*.476,.47*.468,.05,0,0,0,true)
  lay('arch',lead,u,5.99,1.9,.47*.476,.47*.468,.12)
  lay('walnut',lead,u,5.83,1.945,.032,.62,.03);lay('walnut',lead,u,5.86,1.945,.48,.035,.03)
  lay('lime',ivory,u,5.505,1.96,.62,.055,.15)
  for(const s of [-1,1]){
    lay('slate',roof,u+s*.27,6.42,1.42,.72,.075,1.2,0,0,-s*.76)
    lay('gilt',brass,u+s*.27,6.42,2.03,.72,.09,.05,0,0,-s*.76)
    lay('walnut',lead,u+s*.4,5.85,1.92,.085,.96,.075)
  }
  lay('walnut',tint,u,6.36,1.905,.3,.16,.04)
  lay('gem',gold,u,6.4,1.94,.05,.09,.03,0,0,0,true)
  lay('spike',brass,u,6.83,2,.05,.3,.05);lay('leaf',brass,u,6.71,2,.06)
}
// A brass fence along the ridge, and slates that do not quite match.
function crown(put,rnd,roof){
  for(let k=-6;k<=6;k++){
    const z=k*.265
    if(!k)continue
    put('gilt',brass,0,7.5,z,.028,.14,.028);put('gem',k%2?gold:brass,0,7.62+(k%2?0:.05),z,.026,k%2?.055:.085,.05)
  }
  put('gilt',brass,0,7.515,0,.032,.028,3.4)
  for(const s of [-1,1]){
    put('spike',brass,0,7.72,s*1.68,.05,.42,.05);put('leaf',brass,0,7.53,s*1.68,.075)
    for(let k=0;k<3;k++){
      const lower=k%2,z=(rnd()-.5)*2.6
      if(!lower&&z<-.2)continue
      const [x,y,a]=lower?[1.68,5.317,.815]:[.578,6.945,.63],d=(rnd()-.5)*.5
      const nx=Math.sin(a),ny=Math.cos(a)
      put('printed',k===1?0x6a5a86:rgb(roof).offsetHSL(.03*(rnd()-.5),-.1,.05+.05*rnd()),
        s*(x+d*Math.cos(a)+nx*.135),y-d*Math.sin(a)+ny*.135,z,.32,.03,.36,(rnd()-.5)*.07,(rnd()-.5)*.24,-s*a)
    }
  }
}

// Boards cut to the shape of the trade, hung on two links from a scroll.
const backs={}
const board=(points,holes=[])=>{
  const s=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)))
  for(const [x,y,r] of holes){const p=new T.Path();p.absarc(x,y,r,0,tau,true);s.holes.push(p)}
  const g=new T.ExtrudeGeometry(s,{depth:.05,bevelEnabled:false,curveSegments:8}).translate(0,0,-.025)
  // A gilt sheet a little larger shows as a rim round the painted board.
  g.userData.back=new T.ShapeGeometry(s,8)
  return g
}
const round=(r,n,f=()=>1)=>Array.from({length:n},(_,i)=>[r*f(i)*Math.cos(i*tau/n),r*f(i)*Math.sin(i*tau/n)])
const boards={
  teahouse:board([[-.2,.14],[.17,.14],[.24,.02],[.36,.13],[.41,.1],[.27,-.12],[.17,-.2],[-.16,-.2],[-.25,-.12],[-.37,-.08],[-.4,.06],[-.3,.12],[-.27,.05],[-.32,.04],[-.31,-.03],[-.24,-.03]]),
  clockworks:board(round(.29,24,i=>i%3?1:1.17),[[0,0,.17]]),
  bakery:board([[-.38,-.12],[-.34,.05],[-.2,.18],[0,.23],[.2,.18],[.34,.05],[.38,-.12],[.27,-.1],[.18,-.01],[0,.03],[-.18,-.01],[-.27,-.1]]),
  apothecary:board([[-.08,.26],[.08,.26],[.08,.13],[.24,-.14],[.2,-.25],[-.2,-.25],[-.24,-.14],[-.08,.13]],[[0,-.1,.07]]),
  lanterns:board([[0,.27],[.09,.17],[.2,.12],[.16,.08],[.16,-.16],[.21,-.22],[-.21,-.22],[-.16,-.16],[-.16,.08],[-.2,.12],[-.09,.17]],[[0,-.04,.085]]),
  library:board([[-.36,.17],[-.14,.21],[0,.14],[.14,.21],[.36,.17],[.36,-.17],[.14,-.13],[0,-.21],[-.14,-.13],[-.36,-.17]])
}
for(const [trade,g] of Object.entries(boards))backs[trade]=g.userData.back
function hangingBoard(field,put,frame,trade,tint,side,phase){
  const x=side*2.17,y=3.72,z=1.3,p=v(x,y,z).applyMatrix4(frame)
  put('gilt',lead,side*2.08,y,z,.76,.042,.042);put('gem',gold,side*2.48,y,z,.06,.045,.045)
  put('iron',lead,side*1.99,y-.2,z,.6,.46,1,0,0,side*.8)
  put('gilt',brass,side*1.765,y-.07,z,.05,.42,.12)
  const yaw=new T.Euler().setFromRotationMatrix(frame,'YXZ').y,move=field.hanging(p.y,yaw,.34,1.15,phase)
  for(const s of [-1,1])field.add(geo.cube,brass,field.place(p.x+Math.cos(yaw)*s*.13,p.y-.08,p.z-Math.sin(yaw)*s*.13,.014,.17,.014,0,yaw),move)
  field.add(backs[trade],0xe0a659,field.place(p.x,p.y-.4,p.z,.92,.92,1,0,yaw),move,.07)
  field.add(boards[trade],tint,field.place(p.x,p.y-.4,p.z,.8,.8,1.25,0,yaw),move,.16)
}

// Bills for the midnight express and slates chalked by each shopkeeper
// share one small printed sheet.
const wares={
  teahouse:['TODAY','Rose  ·  Mint','Jasmine','& plum cake'],clockworks:['MENDED','Alarms','Hiccups','while you nap'],
  bakery:['WARM','Moon buns','Sun tarts','till dawn'],apothecary:['FRESH','Cloud balm','Night dew','ask for Iris'],
  lanterns:['LIT HERE','Koi  ·  Moth','Whale','by the pair'],library:['BORROW','Maps to stars','Tales','bring a lamp']
}
const trades=Object.keys(wares)
function printer(){
  const map=texture(1024,c=>{
    const bill=(n,top,bottom,paint)=>{
      c.save();c.translate(n*256,0);c.beginPath();c.rect(0,0,256,384);c.clip()
      const g=c.createLinearGradient(0,0,0,384);g.addColorStop(0,top);g.addColorStop(1,bottom)
      c.fillStyle='#f2ddb4';c.fillRect(0,0,256,384);c.fillStyle=g;c.fillRect(12,12,232,360)
      c.strokeStyle='#f4c878';c.lineWidth=3;c.strokeRect(19,19,218,346)
      c.textAlign='center';c.textBaseline='middle';paint()
      // Handled, folded in four and rained on.
      c.fillStyle='#ffffff14';c.fillRect(127,0,2,384);c.fillRect(0,191,256,2)
      c.fillStyle='#3a1c2c22';c.fillRect(0,330,256,54)
      c.restore()
    }
    const moon=(x,y,r)=>{
      c.fillStyle='#ffeebc';c.beginPath();c.arc(x,y,r,0,tau);c.fill()
      c.fillStyle='#e8bf7c55';for(const [a,b,s] of [[-.3,.1,.2],[.25,-.3,.14],[.3,.35,.17]]){c.beginPath();c.arc(x+a*r,y+b*r,s*r,0,tau);c.fill()}
    }
    bill(0,'#241b57','#a5517f',()=>{
      moon(128,132,66)
      c.fillStyle='#1a1233'
      c.fillRect(38,168,64,38);c.fillRect(106,160,66,46);c.beginPath();c.moveTo(176,206);c.lineTo(176,154);c.lineTo(214,154);c.quadraticCurveTo(232,176,232,206);c.fill()
      c.fillRect(196,126,12,30)
      c.fillStyle='#ffc56a';for(let k=0;k<6;k++)c.fillRect(46+k*21+(k>2?8:0),174,12,14)
      for(const x of [56,86,122,154,190,218]){c.beginPath();c.arc(x,210,9,0,tau);c.fill()}
      c.strokeStyle='#f4c878';c.lineWidth=4;c.beginPath();c.moveTo(24,222);c.lineTo(232,222);c.stroke()
      c.fillStyle='#ffe9b8';c.font='italic 24px Georgia, serif';c.fillText('The',128,42)
      c.font='bold 36px Georgia, serif';c.fillText('MIDNIGHT',128,262,206);c.fillText('EXPRESS',128,298,206)
      c.font='15px Georgia, serif';c.fillText('Vesper · Brasswick · Pearlveil',128,334,206)
    })
    bill(1,'#5a2350','#c8674c',()=>{
      c.fillStyle='#ffd27e'
      for(let k=0;k<5;k++){const x=48+k*40,y=78+18*Math.sin(k*1.3);c.fillRect(x-1,24,2,y-40);c.beginPath();c.ellipse(x,y,16,21,0,0,tau);c.fill()}
      for(let k=0;k<7;k++){c.fillStyle=k%2?'#ffe6bf':'#8d2f5c';c.beginPath();c.moveTo(30+k*28,150);c.lineTo(58+k*28,150);c.lineTo(54+k*28,184);c.arc(44+k*28,184,10,0,Math.PI);c.fill()}
      c.fillStyle='#3a1838';c.fillRect(40,196,176,34)
      c.fillStyle='#ffe9b8';c.font='bold 34px Georgia, serif';c.fillText('NIGHT',128,266,206);c.fillText('MARKET',128,300,206)
      c.font='italic 17px Georgia, serif';c.fillText('Bellwater, by lantern',128,336,206)
    })
    bill(2,'#123a55','#6a4a9c',()=>{
      for(const s of [-1,1])for(const [a,b,w,h,r] of [[48,-26,46,30,-.5],[36,26,32,22,.6]]){
        c.fillStyle='#ffd9a0';c.save();c.translate(128+s*a,140+b);c.rotate(s*r);c.beginPath();c.ellipse(0,0,w,h,0,0,tau);c.fill()
        c.fillStyle='#c8678f';c.beginPath();c.arc(s*10,0,h*.45,0,tau);c.fill();c.restore()
      }
      c.fillStyle='#ffeebc';c.beginPath();c.ellipse(128,142,9,42,0,0,tau);c.fill()
      c.fillStyle='#ffe9b8';c.font='bold 33px Georgia, serif';c.fillText('MOTH',128,250,206);c.fillText('DANCE',128,284,206)
      c.font='italic 17px Georgia, serif';c.fillText('Poppy Cove at dusk',128,326,206)
    })
    bill(3,'#f0dcb6','#d9b98c',()=>{
      c.fillStyle='#4a2a40';c.font='bold 40px Georgia, serif';c.fillText('LOST',128,64)
      c.save();c.translate(128,170);c.rotate(-.3)
      for(let k=0;k<6;k++){c.fillStyle=k%2?'#b8455c':'#3d5f8c';c.fillRect(-22,-66+k*19,44,19)}
      c.fillStyle='#b8455c';c.beginPath();c.ellipse(16,56,42,19,.1,0,tau);c.fill();c.restore()
      c.fillStyle='#4a2a40';c.font='italic 23px Georgia, serif';c.fillText('one warm sock',128,286,200)
      c.font='17px Georgia, serif';c.fillText('Reward: its twin',128,322,200)
    })
    trades.forEach((trade,i)=>{
      const x=i%4*256,y=384+Math.floor(i/4)*320
      c.save();c.translate(x,y);c.beginPath();c.rect(0,0,256,320);c.clip()
      c.fillStyle='#7a4636';c.fillRect(0,0,256,320);c.fillStyle='#29303a';c.fillRect(14,14,228,292)
      c.fillStyle='#ffffff0d';for(let k=0;k<7;k++)c.fillRect(20,28+k*38,216,16)
      c.textAlign='center';c.textBaseline='middle'
      const [head,...lines]=wares[trade]
      c.fillStyle='#ffd58a';c.font='bold 38px Georgia, serif';c.fillText(head,128,58,206)
      c.strokeStyle='#f3e6cf';c.lineWidth=3;c.beginPath();c.moveTo(46,88);c.quadraticCurveTo(128,98,210,86);c.stroke()
      c.fillStyle='#f3e6cf';c.font='italic 32px Georgia, serif'
      lines.forEach((line,k)=>c.fillText(line,128,132+k*46,206))
      c.fillStyle='#e58fa6';c.beginPath();c.arc(128,276,12,0,tau);c.fill()
      c.fillStyle='#29303a';c.beginPath();c.arc(135,272,11,0,tau);c.fill()
      c.restore()
    })
  })
  map.anisotropy=4
  return map
}
function billboards(parent){
  const position=[],uv=[],index=[]
  const quad=(matrix,w,h,[a,b,c,d])=>{
    const n=position.length/3
    for(const [x,y] of [[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]]){
      position.push(...v(x*w,y*h,0).applyMatrix4(matrix).toArray())
      uv.push(a+(x+.5)*(c-a),1-(b+(.5-y)*(d-b)))
    }
    index.push(n,n+1,n+2,n,n+2,n+3)
  }
  return {
    bill:(matrix,n,w=.4)=>quad(matrix,w,w*1.5,[n/4,0,(n+1)/4,.375]),
    slate(matrix,trade,w=.4){
      const i=trades.indexOf(trade),x=i%4/4,y=.375+Math.floor(i/4)*.3125
      quad(matrix,w,w*1.25,[x,y,x+.25,y+.3125])
    },
    finish(){
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(position,3))
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
      g.setIndex(index);g.computeVertexNormals()
      const paper=new T.MeshStandardMaterial({map:printer(),roughness:.86,emissive:0xffffff,emissiveIntensity:.07})
      paper.onBeforeCompile=localLights
      const m=new T.Mesh(g,paper)
      m.name='Vesper · bills and chalked slates';m.receiveShadow=true
      m.updateMatrix();m.matrixAutoUpdate=false
      parent.add(m)
      return m
    }
  }
}

// Things left along a wall at street level, in metres from the ground.
const nook={
  barrels(put,u,rnd,tint){
    for(const [d,s] of [[-.24,1],[.2,.86]]){
      const h=.56*s,r=.185*s
      put('veneer',0x8a5342,u+d,h/2,.2,r,h,r)
      for(const k of [.12,.5,.88])put('band',k===.5?brass:lead,u+d,h*k,.2,r*1.05,.035,r*1.05)
      put('enamel',oak,u+d,h,.2,r*.9,.03,r*.9)
    }
    put('spike',tint,u-.24,.66,.2,.16,.2,.16);put('leaf',gold,u-.24,.77,.2,.03)
  },
  crates(put,u,rnd,tint){
    const fruit=[[0xf08a4e,0xf0b35a],[0xb8455c,0xd96a62],[0x8d6bb8,0x6a4f9c]]
    for(const [d,y,k] of [[-.27,0,0],[.26,0,1],[-.02,.32,2]]){
      const w=.46,h=.28
      put('walnut',0x7d4a3c,u+d,y+.03,.2,w,.05,.32)
      for(const s of [-1,1]){
        for(const j of [.09,.21])put('walnut',0x9a6148,u+d,y+j,.2+s*.16,w,.085,.022)
        for(const e of [-1,1])put('walnut',oak,u+d+e*.21,y+.15,.2+s*.15,.045,h,.04)
        put('walnut',0x9a6148,u+d+s*.225,y+.15,.2,.02,.19,.3)
      }
      for(let n=0;n<8;n++)put('leaf',fruit[k][n%2],u+d-.15+n%4*.1,y+.25+.03*(n%3),.13+Math.floor(n/4)*.14,.062,.058,.062)
      for(let n=0;n<3;n++)put('ivy',greens[n],u+d-.12+n*.12,y+.31,.2,.06,.08,.06,-1.1,n*2)
    }
  },
  bench(put,u,rnd,tint){
    for(let k=0;k<3;k++)put('walnut',0x8a5342,u,.41,.09+k*.105,1.02,.035,.09)
    for(let k=0;k<2;k++)put('walnut',0x8a5342,u,.58+k*.14,.035,1.02,.1,.03,-.1)
    for(const s of [-1,1]){
      put('iron',lead,u+s*.42,.22,.2,.5,.42,1,0,Math.PI/2);put('gilt',lead,u+s*.42,.6,.03,.035,.5,.035,-.1)
      put('gilt',brass,u+s*.42,.58,.2,.04,.03,.32)
    }
    put('printed',tint,u-.3,.51,.15,.3,.12,.26,-.2,.3,.1);put('printed',0xe3bd86,u-.24,.57,.12,.26,.11,.24,-.5,-.2,.2)
    put('binding',0x4a6f8c,u+.18,.445,.18,.2,.035,.14,0,.4)
  },
  pots(put,u,rnd,tint){
    for(let j=0;j<3;j++){
      const d=(j-1)*.34,s=[.8,1.15,.65][j]
      put('tub',[0xb8654e,0x5b7f92,0xc98a5a][j],u+d,.13*s,.2,.13*s,.26*s,.13*s)
      put('band',copper,u+d,.26*s,.2,.15*s,.035,.15*s)
      for(let k=0;k<11;k++){
        const a=k*2.4,r=.045+.05*Math.sqrt(k)*s
        put('ivy',greens[(k+j)%4],u+d+Math.sin(a)*r,.36*s+.055*(k%4),.2+Math.cos(a)*r*.8,.1*s,.15*s,.1*s,-.45,a,.3*Math.sin(k))
        if(k%3===j%3)put('gem',j===1?tint:0xf0a8bc,u+d+Math.sin(a)*r*1.2,.46*s+.05*(k%4),.21+Math.cos(a)*r,.035,.03,.035)
      }
    }
    // A watering can, still half full.
    put('band',verdigris,u+.52,.1,.22,.085,.2,.085);rod(put,'wire',verdigris,v(u+.58,.1,.22),v(u+.74,.26,.22),.018)
  },
  bicycle(put,u,rnd,tint){
    // Somebody is delivering letters, and has gone in for a cup of tea.
    const bar=(x,y,X,Y,w=.016,col=tint,z=.2,Z=z)=>rod(put,'wire',col,v(u+x,y,z),v(u+X,Y,Z),w)
    for(const x of [-.46,.46]){
      for(const turn of [0,Math.PI])put('arch',lead,u+x,.3,.2,.225,.225,.045,0,0,turn);put('band',brass,u+x,.3,.2,.03,.09,.03,Math.PI/2)
      for(let k=0;k<4;k++)put('cube',0xd9c3ac,u+x,.3,.2,.006,.5,.006,0,0,k*Math.PI/4+.2)
      put('arch',tint,u+x,.32,.2,.255,.255,.09)
    }
    bar(-.46,.3,-.02,.27);bar(-.02,.27,-.16,.7);bar(-.16,.62,.32,.66);bar(-.02,.27,.33,.6);bar(-.46,.3,-.14,.6,.012);bar(.46,.3,.3,.82,.018)
    bar(.3,.84,.2,.87,.012,brass,.02,.02);bar(.3,.84,.3,.84,.0121,brass,-.02,.42);bar(-.16,.7,-.17,.76,.012,brass)
    put('bud',0x5a2f33,u-.18,.79,.2,.13,.045,.075);put('band',brass,u-.02,.27,.2,.075,.03,.075,Math.PI/2)
    put('cask',0xa87850,u+.56,.72,.2,.17,.22,.16);put('band',oak,u+.56,.82,.2,.18,.03,.17)
    for(let k=0;k<6;k++){
      put('lime',k%3?0xf4e3c4:0xe9b7a8,u+.47+k*.036,.87+.02*(k%2),.18+.03*(k%3),.012,.13,.19,.1*(k%3-1),.12*(k%2),.14*(k-2.5))
      if(k%2)put('gem',0xb8455c,u+.464+k*.036,.88+.02*(k%2),.18+.03*(k%3),.008,.02,.02)
    }
    put('leaf',0xffcf86,u+.5,.56,.2,.045,.05,.045,0,0,0,true);put('band',brass,u+.47,.56,.2,.05,.05,.05,0,0,Math.PI/2)
  },
  pump(put,u,rnd,tint){
    put('lime',0x8d7480,u,.07,.24,.62,.14,.42)
    put('tub',tint,u-.14,.46,.2,.07,.72,.07);for(const y of [.2,.5,.8])put('band',brass,u-.14,y,.2,.084,.045,.084)
    put('spike',brass,u-.14,.92,.2,.09,.16,.09);put('leaf',gold,u-.14,1.02,.2,.032)
    rod(put,'wire',brass,v(u-.12,.64,.2),v(u+.08,.62,.2),.028);rod(put,'wire',brass,v(u+.08,.63,.2),v(u+.09,.52,.2),.03)
    rod(put,'wire',tint,v(u-.14,.8,.2),v(u-.42,.98,.2),.018);rod(put,'wire',tint,v(u-.42,.98,.2),v(u-.5,.62,.2),.016);put('leaf',gold,u-.5,.6,.2,.03)
    put('cask',0x9a6148,u+.1,.24,.24,.125,.21,.125);for(const y of [.18,.31])put('band',lead,u+.1,y,.24,.132,.028,.132)
    put('ceramic',0x3f6f9c,u+.1,.335,.24,.11,.012,.11)
    for(let k=0;k<6;k++)put('ivy',greens[k%4],u-.3+.1*k,.16+.03*(k%2),.43,.06,.08,.06,-.6,k,Math.PI)
  },
  logs(put,u){
    for(let j=0;j<3;j++)for(let k=0;k<5-j;k++){
      const x=u+(k-(4-j)/2)*.17,y=.09+j*.145
      put('veneer',[0x7a4a3c,0x8f5c46,0x694037][(j+k)%3],x,y,.18,.078,.32,.078,Math.PI/2)
      put('gem',0xe0b98c,x,y,.338,.062,.062,.012,0,0,.4*k)
    }
    put('gilt',lead,u+.5,.3,.12,.03,.6,.03,0,0,.12);put('gilt',brass,u+.47,.58,.12,.16,.09,.03,0,0,.12)
  }
}
const kinds=['bench','barrels','pots','crates','bicycle','pots','logs','crates','pump','barrels']

// Dress one shop. `put` lays in the house's own frame, which is stretched to
// its height. Loose things stand on the ground in a frame that is not.
function dressHouse({shop,i,g,put,flat,field,bills,pots,color,roof,lamplit,glow}){
  const rnd=random(5113+i*977),frame=g.matrix,style=i%3,tint=shop.tint,phase=i*1.7
  const brick=[0xa8655a,0x97605f,0x8f6a72][i%3],stack=i%2?1:-1,foot=.12/g.scale.y
  for(const [k,yaw] of [...sides,rear].entries()){
    const wall=plan(yaw),lay=facing(put,yaw)
    if(style===0)framing(lay,wall)
    else if(style===1)hungSlates(lay,wall,roof)
    else if(yaw===rear)framing(lay,wall)
    if(yaw!==rear||style===1)quoins(lay,wall,style===1?0xa88a90:ivory)
    if(yaw!==rear&&(i+k)%3!==1)shutters(lay,wall,wall.windows[0],tint)
    if(k===(i%2))drainpipe(lay,wall,k?1:-1,i%4===1?verdigris:copper)
  }
  const back=facing(put,rear),wall=plan(rear)
  if(i%3===0||i%5===2)balcony(back,wall,rnd,tint,field,frame,i%2===1,phase)
  else{
    // A string of bright mending ran out of wash halfway across the back.
    back('iron',lead,0,2.98,wall.out+.05,.7,.5,1,0,0,.4);back('gem',gold,0,3.24,wall.out+.09,.05,.08,.05)
  }
  cellar(back,wall,rgb(tint).multiplyScalar(.62).getHex(),foot)
  vent(back,6.58,1.475,oak)
  if(i%2===0)vent(facing(put,0),6.86,1.475,oak)
  // A lamp on a scroll keeps the back step lit.
  const lampSide=i%2?1:-1
  back('iron',lead,lampSide*.17,2.2,wall.out+.2,.5,.42,1,0,Math.PI/2,-.7);back('gilt',lead,0,2.36,wall.out+.17,.03,.03,.36)
  back('spike',copper,0,2.27,wall.out+.34,.1,.12,.1);back('leaf',0xffcf86,0,2.13,wall.out+.34,.06,.1,.06,0,0,0,true)
  back('band',brass,0,2.02,wall.out+.34,.07,.03,.07)
  const lit=back.at(0,2.13,wall.out+.36).applyMatrix4(frame)
  glow(lit)
  // Two walls in five are left to the ivy.
  const hands=[[sides[1],1],[rear,-1],[sides[0],-1],[sides[0],1],[rear,1]]
  const [yaw,from]=hands[i%5]
  creeper(facing(put,yaw),plan(yaw),rnd,{from,reach:.72+.28*rnd(),leaves:style===1?95:150})
  if(i%3!==1){const [b,f]=hands[(i+2)%5];creeper(facing(put,b),plan(b),rnd,{from:f,reach:.5+.3*rnd(),leaves:90})}
  chimney(put,stack,brick,rnd,pots)
  dormer(put,-stack,.42,color,roof,tint,lamplit(-stack*1.9,6,.42))
  crown(put,rnd,roof)
  // A vane stands behind the middle finial, clear of the reward that floats
  // in front of the shop.
  const tip=v(0,7.55,-.02).applyMatrix4(frame)
  weathervane(field,creatures[i%creatures.length],tip.x,tip.y,tip.z,.84,phase)
  hangingBoard(field,put,frame,shop.trade,tint,i%2?-1:1,phase)
  if(shop.trade==='clockworks'){
    // The clockmaker's own wheels, out on the wall where all can see them.
    const side=i%2?1:-1,p=v(side*1.8,2.98,-1.06).applyMatrix4(frame),turn=side*Math.PI/2+shop.angle
    train(field,p,turn,.27,phase)
  }
  // The ground.
  const away=[sides[0],sides[1],rear]
  for(const [k,yaw] of away.entries()){
    const {out,half}=plan(yaw),near=facing(flat,yaw),name=kinds[(i*3+k)%kinds.length]
    const u=yaw===rear?(k+i)%2?1.02:-1.02:(i+k)%2?.28:-.28
    // Lay the nook in the wall's frame, with its back against the plaster.
    nook[name]((type,col,x,y,z,a,b=a,c=a,...turn)=>near(type,col,x,y,z+out+.02,a,b,c,...turn),u,rnd,tint)
    const bill=(i+k)%3
    if(bill===0||yaw!==rear&&(i*3+k)%4===0){
      const side=u>0?-1:1,m=new T.Matrix4().makeRotationFromEuler(new T.Euler(0,yaw,(rnd()-.5)*.09,'YXZ'))
      const p=near.at(side*(half-.29),1.42,out+(style===2||yaw!==rear?.062:.05))
      if(yaw===rear)p.copy(near.at(0,1.5,out+.03))
      bills.bill(new T.Matrix4().multiplyMatrices(flat.frame,m.setPosition(p)),(i+k*2)%4,.36)
    }
  }
  const slab=new T.Matrix4().makeRotationFromEuler(new T.Euler(-.16,0,0))
  const left=i%2?1:-1
  flat('walnut',oak,left*1.08,.29,2.055,.47,.57,.035,-.16)
  bills.slate(new T.Matrix4().multiplyMatrices(flat.frame,slab.setPosition(left*1.08,.293,2.076)),shop.trade,.42)
  if(i%3===2){
    // Somebody came in out of the rain.
    const x=-left*1.66
    flat('tub',0x5b7f92,x,.16,2.02,.075,.32,.075);flat('band',brass,x,.32,2.02,.086,.03,.086)
    for(const [d,c,a] of [[-.03,tint,.12],[.035,0x4a3a6b,-.16]]){
      flat('spike',c,x+d,.46,2.02,.045,.52,.045,Math.PI,0,a);flat('wire',gold,x+d+Math.sin(a)*.3,.76,2.02,.01,.14,.01,0,0,a)
    }
  }
  if(i%3===1){
    // The cat has the best seat, on a cushion at the foot of the side wall.
    const yaw=sides[i%2],p=facing(flat,yaw).at(i%2?-.86:.86,0,plan(yaw).out+.24)
    const spot=new T.Matrix4().makeRotationY(yaw+(i%2?.4:-.3)).setPosition(p.x,.2,p.z)
    flat('limestone',0x8d7480,p.x,.09,p.z,.23,.2,.23);flat('printed',tint,p.x,.2,p.z,.4,.05,.32,0,yaw)
    sleepingCat(field,new T.Matrix4().multiplyMatrices(flat.frame,spot.setPosition(p.x,.215,p.z)),[0x3b2c3f,0xc9794c,0xd9c3ac,0x6f6480][i%4],1.05,phase)
  }
}

// A house that walks travels light. It keeps to the shapes its own batches
// already draw, so what it carries costs nothing extra to lay out.
export function strollingHome(put,{color,roof,lamplit,main,seed}){
  const rnd=random(8101+seed*47),plain={knob:'bud',wire:'copper',dowel:'veneer',band:'giltPost',tub:'limestone',cask:'veneer',stucco:'stucco'}
  const lay=(type,...at)=>type==='iron'||type==='ivy'?undefined:put(plain[type]??type,...at)
  const pots=[]
  chimney(lay,seed%2?-1:1,[0xa8655a,0x8f6a72,0x97605f][seed],rnd,pots)
  dormer(lay,seed%2?1:-1,.42,color,roof,0x9a4a5c,lamplit(seed%2?1.9:-1.9,6,.42))
  crown(lay,rnd,roof)
  for(const yaw of sides){
    const wall=plan(yaw),side=facing(lay,yaw)
    framing(side,wall)
    if(!main)shutters(side,wall,wall.windows[0],[0x9a4a5c,0x4a6f8c,0xc07a4a][seed])
  }
  const back=facing(lay,rear),wall=plan(rear)
  framing(back,wall);vent(back,6.58,1.475,oak)
  // A trunk, a bedroll and a coil of rope ride on the back step.
  back('walnut',oak,0,.08,wall.out+.24,1.9,.07,.42)
  back('casing',0x7a3140,-.42,.33,wall.out+.23,.72,.42,.36);for(const u of [-.68,-.16])back('gilt',brass,u,.33,wall.out+.235,.05,.44,.38)
  back('printed',0xe3bd86,.36,.25,wall.out+.2,.6,.26,.26);for(const u of [.18,.54])back('walnut',lead,u,.25,wall.out+.2,.05,.28,.28)
  for(const s of [-1,1])beam((...p)=>back(...p),'gilt',brass,v(s*.86,.05,wall.out+.42),v(s*.86,-.2,wall.out+.03),.045)
  return pots[0]
}

// The lamp behind a window: most are lit, each in its own warmth, and here
// and there someone has gone to bed or out to the square. The shop is always
// open, and one of the two rooms over its door is always awake.
const warmth=[0xffcc78,0xffc06a,0xffd796,0xffb070,0xffc49a,0xffcc78],unlit=0x1a1630
export function lamplight(seed){
  const rnd=random(7001+seed*613),memory=new Map(),late=rnd()<.5?-1:1
  return (x,y,z)=>{
    const key=Math.round(x*4)+','+Math.round(y*4)+','+Math.round(z*4)
    if(!memory.has(key)){
      const shop=y<2.5&&z>1.2,awake=y>2.5&&y<5&&z>1.2&&Math.sign(x)===late
      const out=!shop&&!awake&&rnd()<.27
      memory.set(key,out?unlit:warmth[Math.floor(rnd()*warmth.length)])
    }
    return memory.get(key)
  }
}

// Which eaves the strings are tied to: house and front or back corner at
// each end, how far it dips, then lights or flags.
// Every one crosses a gap where nothing stands taller than a stall.
const party=[0xb8455c,0xe3b06a,0x4c86a0,0x8d5fa8,0xf0d8b0],candles=[0xffc06a,0xff9d86,0xffd796,0xc9a2ff],pond=[0xffc06a,0x8fe0e0,0xffa6b8]
export const strings=[
  [1,1,1, 2,-1,1, .35,3,0],[2,1,1, 3,-1,1, .95,5,12],[3,1,1, 4,1,1, .8,7,0],[3,1,1, 5,1,1, .75,0,15],
  [3,1,1, 7,-1,1, .7,5,10],[5,-1,1, 6,1,1, .7,7,0],[5,-1,1, 7,-1,1, 1,0,17],[6,-1,1, 9,-1,1, 1,8,0],
  [8,1,1, 9,-1,1, 1,0,17],[4,-1,-1, 11,1,-1, .4,0,8],[10,1,1, 14,-1,1, .7,6,0],[10,1,1, 13,1,-1, .35,0,7],
  [12,-1,1, 13,1,1, .7,4,10],[12,-1,1, 14,-1,1, .6,6,0],[13,1,1, 14,-1,1, .3,0,6],[15,-1,1, 16,1,1, .55,6,0]
].map(([i,a,b,j,c,d,sag,lights,flags],k)=>({a:[i,a,b],b:[j,c,d],sag,lights,flags,tints:party,lamps:k%3===1?pond:candles,phase:k*1.9}))
// Slim pieces go in with the battens. Broad ones carry the outline.
const slim={walnut:'batten',gilt:'bead',lime:'ledge',casing:'slat',printed:'card',binding:'folio',cube:'batten'}
const whittled=put=>(type,col,x,y,z,a,b=a,c=a,...turn)=>
  put(slim[type]&&a+b+c-Math.max(a,b,c)-Math.min(a,b,c)<.19?slim[type]:type,col,x,y,z,a,b,c,...turn)
export function neighbourhood(scene,updates,block,field=breezeField(scene)){
  const bills=billboards(scene),pots=[]
  const lamps=[],glow=p=>lamps.push(p)
  return {
    field,
    // `g` is the house as it stands, stretched and sunk a little. Loose
    // things need the ground and their own proportions.
    dress(shop,i,g,look){
      const ground=new T.Matrix4().compose(v(g.position.x,elevation(g.position.x,g.position.z),g.position.z),g.quaternion,v(.97,.97,.97))
      const flat=whittled(block.inFrame(ground))
      flat.frame=ground
      dressHouse({shop,i,g,put:whittled(block.inFrame(g.matrix)),flat,field,bills,pots,glow,...look})
    },
    finish(houses){
      const eave=([i,x,z])=>v(x*1.86,4.72,z*1.5).applyMatrix4(houses[i].matrix)
      for(const {a,b,...look} of strings)garland(field,eave(a),eave(b),look)
      field.build();bills.finish()
      const smoke=hearthSmoke(scene,pots,lamps)
      updates.push((t,camera)=>{hearth.value=t;field.update(t,camera);smoke.tick(t)})
    }
  }
}
