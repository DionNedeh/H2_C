import * as T from 'three'
import {v,tau} from './motion.js'
import {here,elevation} from './land.js'
import {random,rgb,sweep} from './art.js'
import {guestHouses} from './places.js'
import {wards} from './isles.js'
import {shell,prisms} from './almanac.js'
import {current,loom,tiled,reefSkin,laceSkin} from './nacre.js'
import {reefPage,leaves} from './reef-page.js'
import {rows,straps} from './harbor-atlas.js'
import {glimmer,shine,tideLight,drifting,footfalls} from './tide-light.js'
import {moonJellies,drifts} from './moon-jellies.js'
import {frame,gilt,scallop,turret,horn,porthole,anemone,sponges,dome,starfish,lamp,seahorse,rayLantern,windHarp,frond,pearlString,rod} from './shells.js'

export {coralBough} from './coral-trees.js'

const half=Math.PI/2,smooth=T.MathUtils.smoothstep,cream=rgb(0xfff0d8)
const pinks=[0xff9c8c,0xff8fbf,0xffbe8a,0xffa3a8],cools=[0x7fe8da,0xb59cff,0x8fd2ff,0xd7a4ff]
const flesh=[0xff5f7e,0xff7d52,0xe066d8,0xff6fa8,0x2fcdbd,0x9a6bff]
const lampHues=[0xffc98f,0xffa795,0x9ff5e6]

// The high water of every spring tide is written on the walls: weed below,
// then a crust of barnacles where the sea turned back.
// A front door, as wide as given to either side of the middle, is kept clear.
function tideMark(l,f,w,d,low,high,seed,door=0){
  const weed=rgb(0x1d4a55),crust=rgb(0xd9cdbd),x=w/2+.022,z=d/2+.022
  const corners=[[-x,z],[x,z],[x,-z],[-x,-z],[-x,z]]
  const jamb=[door+.09,door].map(n=>n/(2*x)),posts=door?[0,.5-jamb[0],.5-jamb[1],.5+jamb[1],.5+jamb[0]]:[0,.25,.5,.75]
  const stops=[...posts,1,1.25,1.5,1.75,2,2.25,2.5,2.75,3,3.25,3.5,3.75,4]
  l.patch(stops.length-1,3,(q,t,p,ink)=>{
    const n=Math.round(q*(stops.length-1)),k=Math.min(3,Math.floor(stops[n])),g=stops[n]-k,u=stops[n]/4,[x0,z0]=corners[k],[x1,z1]=corners[k+1]
    const top=door&&(n===2||n===3)?.02:high*(.8+.2*Math.sin(u*31+seed)+.12*Math.sin(u*57+seed*2))
    const lift=t>.6?.012:0
    p.set((x0+(x1-x0)*g)*(1+lift),low+(top-low)*t,(z0+(z1-z0)*g)*(1+lift))
    ink.copy(weed).multiplyScalar(.6+.7*t+.18*Math.sin(u*83+t*9)).lerp(crust,t>.99?.85:t>.6?.38:0)
  },{frame:f,nacre:.3,glow:.05,tier:1})
}

// The slates of a pearl shop are hidden by the two valves of one great
// scallop. They follow the bends of the mansard and roll out over the eaves.
const slope=[[0,7.55],[1.32,6.69],[1.7,5.83],[2.32,5],[2.68,4.8],[2.74,4.66]]
function shellRoof(l,f,hue,lip){
  const edge=rgb(lip),dark=rgb(0x4a3b86)
  for(const s of [-1,1])l.patch(21,8,(u,t,p,ink)=>{
    const side=2*u-1,rib=.5-.5*Math.cos(tau*7*u),k=t*5,i=Math.min(4,Math.floor(k)),g=k-i
    const [x0,y0]=slope[i],[x1,y1]=slope[i+1],round=1+.045*(rib-.4)*smooth(t,.7,1)
    const swell=.1*(rib-.3)*(.35+.65*t)
    p.set(s*((x0+(x1-x0)*g)*round+swell*.72),y0+(y1-y0)*g+swell*.7,side*(1.62+.5*t+.05*rib*t))
    ink.multiplyScalar(.56+.48*rib).lerp(dark,.4*(1-smooth(t,0,.45))).lerp(edge,.8*smooth(t,.8,1)+.24*smooth(Math.abs(side),.9,1))
  },{frame:f,color:hue,nacre:.95,glow:.07})
}

function shopFronts(ctx,l,lace,glim){
  const {city,lamps}=ctx,vents=[]
  for(const [i,r] of guestHouses.filter(r=>r.city===city).entries()){
    const {x,z,angle,variant}=r,y=elevation(x,z)
    const f=new T.Matrix4().compose(v(x,y-.09,z),new T.Quaternion().setFromEuler(new T.Euler(0,angle,0)),v(1,1+.089*variant,1))
    const seat=(...a)=>v(...a).applyMatrix4(f)
    const hue=[0xd6bdff,0xffc3bd,0x9fe6de,0xffd3a6,0xc3c8ff,0xffb7d0][i%6],lip=[0xffe6cf,0xfff4e0,0xffd9e6][i%3]
    shellRoof(l,f,hue,lip)
    // Six gilt hoops stand round the dome of the observatory in the attic.
    for(let j=0;j<6;j++){
      const a=j*Math.PI/6,hoop=[]
      for(let k=0;k<=8;k++){
        const b=-.3+k*(Math.PI+.6)/8,q=1.21*Math.cos(b);hoop.push(seat(q*Math.cos(a),7.1+1.34*Math.sin(b),-q*Math.sin(a)*1.05))
      }
      rod(l,hoop,.024,gilt,{sides:3,steps:12})
    }
    // A crest over the gable and one small valve on each shoulder.
    scallop(l,frame(0,7.3,1.86,0,1,.12,0,f),{w:1.02,h:1.05,flutes:9,dish:.24,hue,lip})
    for(const s of [-1,1]){
      scallop(l,frame(2.36*s,5.02,1.98,0,1,.1,-.5*s,f),{w:.5,h:.56,flutes:5,rows:3,dish:.14,hue:lip,lip:hue})
      seahorse(l,frame(1.74*s,2.98,1.53,0,1.02,0,0,f),{hue:s*(i%2?1:-1)>0?0x8fe6de:0xffb1a4,light:lampHues[i%3],tier:1})
      const at=seat(1.74*s,3.52,2.06)
      lamps.light(at.x,at.y,at.z,1.5,lampHues[i%3],.62)
      rayLantern(l,frame(2.52*s,3.98,1.86,.5*s,1.05,-.42,0,f),{hue:s>0?0x9ff0ff:0xffb3c4,phase:i+s,tier:1})
      turret(l,frame(1.26*s,7.5,-.74,s,1,0,0,f),{r:.27,h:.86,whorls:5,sides:7,hue:0xf3cdd8})
      vents.push({p:seat(1.26*s,8.3,-.74),rise:2.6,stray:.5,count:5,size:.13,color:0xc9f6ff,bubble:1})
      // Fans take the place of downpipes on both flanks.
      for(const [k,d] of [-.92,.5].entries()){
        const p=seat(2.06*s,0,d),phase=i*3+k+s
        frond(lace,frame(p.x,elevation(p.x,p.z)-.05,p.z,angle+s*half+.2*k),'fan',
          {w:1.3-.2*k,h:1.35-.25*k,cup:.16,bow:.04,nu:3,nv:3,hue:(i+k)%2?0xff8f86:0x7fe0dc,glow:.6,sway:.05,phase})
      }
    }
    // The glass shell over the step lets the last of the sun through in
    // slow webs. It opens upwards, well clear of the sign and the sill.
    const R=2.35,rim=[]
    glim.sheet(shine.glass,14,3,(u,t,p)=>{
      const a=(2*u-1)*1.28,q=.3+(R-.3)*t*(1+.03*Math.abs(Math.sin(u*Math.PI*7)))
      p.set(q*Math.sin(a),4.64+.42*t*t+.1*Math.cos(a*2),1.52+q*Math.cos(a)*.98)
    },{color:i%2?0xffb0a8:0x8ff0e4,strength:.95,phase:7,frame:f})
    for(let k=0;k<=14;k++){
      const a=(k/7-1)*1.28;rim.push(seat(R*Math.sin(a),5.06+.1*Math.cos(a*2),1.52+R*Math.cos(a)*.98))
    }
    rod(l,rim,.032,gilt,{steps:16})
    for(const k of [0,3,11,14])pearlString(lace,frame(rim[k].x,rim[k].y,rim[k].z,angle),{h:k%14?.62:1.05,phase:k+i,crossed:false})
    const step=seat(0,0,3.4),dx=Math.cos(angle),dz=-Math.sin(angle)
    glim.sheet(shine.web,5,5,(u,t,p)=>{
      const a=(u-.5)*4.6,b=(t-.5)*3.9,X=step.x+a*dx-b*dz,Z=step.z+a*dz+b*dx
      p.set(X,elevation(X,Z)+.035,Z)
    },{color:i%2?0xffa9bd:0x9af7ea,strength:.34})
    for(const [px,pz,turn,w] of [[0,1.5,0,3.3],[1.765,0,half,2.7],[-1.765,0,-half,2.7]])glim.sheet(shine.wall,1,1,
      (u,t,p)=>p.set((u-.5)*w,.1+4.6*t,0),{color:0xa6f4ec,strength:.3,phase:angle+turn,frame:frame(px,0,pz,turn,1,0,0,f)})
    tideMark(l,f,3.46,2.87,.06,.95,i*2.3)
  }
  return vents
}

// A gallery of glass between two walls. It carries a gilt keel, a hoop every
// metre or so and a lamp under the middle.
function glassBridge(l,lace,glim,lamps,from,to,rise,hue){
  const length=from.distanceTo(to),n=Math.max(3,Math.round(length/1.15)),along=to.clone().sub(from).setY(0).normalize(),side=v(along.z,0,-along.x)
  const at=t=>from.clone().lerp(to,t).add(v(0,4*rise*t*(1-t),0)),r=.56
  const line=[-1,0,1].map(()=>[])
  for(let k=0;k<=n;k++){
    const p=at(k/n)
    line.forEach((path,i)=>path.push(p.clone().addScaledVector(side,(i-1)*r).setY(p.y-(i===1?.2:0))))
    const hoop=[]
    for(let j=0;j<=6;j++){
      const a=j*Math.PI/6;hoop.push(p.clone().addScaledVector(side,r*Math.cos(a)).add(v(0,1.02*Math.sin(a)**.8,0)))
    }
    rod(l,hoop,.034,gilt,{sides:3,steps:6})
  }
  line.forEach((path,i)=>rod(l,path,i===1?.07:.045,i===1?0xe9b6c9:gilt,{sides:i===1?4:3,steps:n+2,nacre:i===1?.9:-1}))
  l.patch(2,n+2,(u,t,p,ink)=>{
    p.copy(at(t)).addScaledVector(side,(2*u-1)*r).y-=u===.5?.17:.01
    ink.multiplyScalar(.7+.3*Math.cos(t*n*tau))
  },{color:hue,nacre:.9,glow:.1})
  glim.sheet(shine.glass,6,n,(u,t,p)=>{
    const a=u*Math.PI
    p.copy(at(t)).addScaledVector(side,r*Math.cos(a)).y+=1.02*Math.sin(a)**.8
  },{color:hue,strength:.8,phase:5})
  const count=length>8?5:1
  for(let k=1;k<=count;k++){
    const p=at(k/(count+1)),warm=lampHues[k%2]
    p.y-=.42
    lamp(l,frame(p.x,p.y,p.z),{hue:warm,r:.13,h:.32})
    rod(l,[p.clone().add(v(0,.02,0)),p.clone().add(v(0,.26,0))],.015,gilt,{sides:3,steps:1})
    lamps.light(p.x,p.y-.15,p.z,1.9,warm,.6)
    if(count>1)for(const s of [-1,1])pearlString(lace,frame(p.x+along.x*s*1.05,p.y+.24-.02*k,p.z+along.z*s*1.05,Math.atan2(along.x,along.z)),{h:.9,phase:k+s,crossed:false})
  }
}

// The tall houses on the sea wall each wear a different shell.
function seaWall(ctx,l,lace,glim){
  const {dwellings=[],lamps}=ctx,plots=new Map()
  for(const {x,y,z,w,h,angle,j} of dwellings){
    const f=frame(x,y,z,angle),seat=(...a)=>v(...a).applyMatrix4(f),kind=j%3
    const hue=[0xe3c6ff,0x9fe4de,0xffc0c6][kind],lip=[0xfff0dc,0xffe3d3,0xf1e8ff][kind],warm=[0xffb056,0xff9c64,0xffc070][j%3]
    plots.set(j,{f,w,h,y,seat})
    // Gable, shoulders and the domed crown of each house.
    scallop(l,frame(0,h+.3,1.75,0,1,.06,0,f),{w:w*.4,h:1.72,flutes:8,dish:.3,hue,lip})
    for(const s of [-1,1])scallop(l,frame(s*w*.44,h+.36,1.62,0,1,.06,-.26*s,f),{w:.5,h:.72,flutes:5,rows:3,dish:.16,hue:lip,lip:hue})
    const crown=h+2.2
    if(kind!==1)l.patch(22,5,(u,t,p,ink)=>{
      const [r,y]=[[1.78,.02],[1.66,.6],[1.37,1.33],[.99,1.89],[.5,2.27],[.14,2.47]][Math.round(t*5)]
      const a=u*tau,rib=.5+.5*Math.cos(a*11),R=r*(1+.05*rib*(1-t))
      p.set(R*Math.sin(a),crown+y-(t?0:.16*rib),R*Math.cos(a))
      ink.multiplyScalar(.5+.5*rib).lerp(rgb(lip),t?.12:.7)
    },{frame:f,color:hue,nacre:.95,glow:.07,closed:true})
    if(kind===0)turret(l,frame(0,crown+2.25,0,j,1,0,0,f),{r:.46,h:2.45,whorls:7,hue:0xffd9cf})
    else if(kind===1){
      // A pearl in a cup of petals.
      dome(l,frame(0,crown+2.72,0,0,1,0,0,f),{r:.4,h:.42,hue:0xfff4ea,nacre:1,glow:.42,tier:0})
      dome(l,frame(0,crown+2.68,0,0,1,Math.PI,0,f),{r:.4,h:.4,hue:0xffe3e6,nacre:1,glow:.3,tier:0})
      for(let k=0;k<5;k++)scallop(l,frame(0,crown+2.16,0,k*tau/5,1,.62,0,f),{w:.42,h:.9,flutes:4,rows:3,dish:.12,hue,lip})
      const p=seat(0,crown+2.7,0);lamps.light(p.x,p.y,p.z,2.2,0xffe0d8,.5)
    }else{
      turret(l,frame(.95,crown+.5,.6,j,1,.1,-.16,f),{r:.3,h:1.5,whorls:6,sides:7,hue:0xc9f1ec})
    }
    // Rooms behind blown glass: a large one over the door between two small
    // ones. They have the wall between the strap and the balcony, which is
    // level with the floor of the upper windows.
    const b=.21+h*rows[1][0],strap=.34+straps(h,false)[0],room=b-.16-strap,big=.8+.05*h
    for(const [px,r] of [[0,Math.min(.4*big,room*.44)],[-w*.33,Math.min(.21*big,room*.3)],[w*.33,Math.min(.21*big,room*.3)]]){
      porthole(l,frame(px,strap+room*.5,1.6,0,1,0,0,f),{r,hue:warm,sides:px?9:14,bars:!px})
    }
    const window=seat(0,.21+h*.5,2.0);lamps.light(window.x,window.y,window.z,2,warm,.42)
    // A half round balcony, with a net drying over the rail and a lamp.
    const rx=w*.33,rz=.78
    l.patch(10,2,(u,t,p,ink)=>{
      const a=u*Math.PI
      p.set(rx*Math.cos(a)*(t===1?.0:1),b-(t===0?.16:0),1.6+rz*Math.sin(a)*(t===1?0:1))
      ink.multiplyScalar(t===0?.42:.8)
    },{frame:f,color:hue,nacre:.8,glow:.02})
    const rail=[]
    for(let k=0;k<=8;k++){
      const a=k*Math.PI/8,p=seat(rx*Math.cos(a),b+.52,1.62+rz*Math.sin(a));rail.push(p)
      if(k%2===0)rod(l,[p.clone().setY(p.y-.54),p],.022,gilt,{sides:3,steps:1,tier:1})
    }
    rod(l,rail,.036,gilt,{sides:3,steps:9,tier:1})
    const slack=(j%2?-1:1)
    frond(lace,frame(slack*rx*.62,b+.5,1.66+rz*.8,slack*.5,1,Math.PI,0,f),'net',{w:1.1,h:.72,cup:-.1,bow:.1,nu:3,nv:2,hue:0xa48aa6,stem:0xf0cf9c,glow:.05,sway:.06,phase:j})
    const post=seat(-slack*rx*.8,b+.94,1.62+rz*.6)
    lamp(l,frame(post.x,post.y,post.z),{hue:lampHues[j%3],r:.1,h:.25})
    rod(l,[post.clone().setY(post.y-.95),post.clone().setY(post.y-.22)],.02,gilt,{sides:3,steps:1,tier:1})
    lamps.light(post.x,post.y-.12,post.z,1.7,lampHues[j%3],.66)
    tideMark(l,f,w,3.48,-.3,.9+.35*((j*.37)%1),j,.72)
    // The sea lies just behind them, and its light climbs the wall.
    glim.sheet(shine.wall,1,1,(u,t,p)=>p.set((u-.5)*w*1.02,.28+(3.2+.2*h)*t,1.66),{color:kind===2?0xffb0b8:0x9cf5ea,strength:.36,phase:angle,frame:f})
    // Kelp stands in the wet corners.
    for(const s of [-1,1])for(let k=0;k<2;k++){
      const p=seat(s*(w*.5+.12+.34*k),0,1.85+.22*k)
      if(ctx.street(p.x,p.z)<.2)continue
      frond(lace,frame(p.x,elevation(p.x,p.z)-.08,p.z,angle+s*.4+k),'kelp',
        {w:.62,h:1.9+.5*((j*7+k*3)%4)/3,cup:.14,bow:-.05,nu:2,nv:6,hue:k?0x7fd6a8:0x58c9bf,stem:0x1f4a56,glow:.34,sway:.6,phase:j+k})
    }
  }
  // Glass galleries join next door neighbours, and a long one with five
  // lamps leaps each open view of the sea.
  for(const [j,near] of plots){
    for(const reach of [1,3]){
      const far=plots.get(j+reach)
      if(!far||reach===1&&j%2||reach===3&&(plots.has(j+1)||plots.has(j+2)))continue
      const p=near.seat(-near.w/2+.1,0,-.2),q=far.seat(far.w/2-.1,0,-.2)
      const other=near.seat(near.w/2-.1,0,-.2)
      if(other.distanceTo(q)<p.distanceTo(q)){p.copy(other);q.copy(far.seat(-far.w/2+.1,0,-.2))}
      p.y=near.y+.21+near.h*(reach===1?.42:.6);q.y=far.y+.21+far.h*(reach===1?.42:.6)
      glassBridge(l,lace,glim,lamps,p,q,reach===1?.12:1.1,reach===1?0x9ff2e8:0xffb8b4)
    }
  }
}

// Strings of pearls swing over the streets from crown to crown and from the
// crowns to the eaves, with shell lamps on them. Only a pair that has a road
// between it and room to walk below is tied.
function garlands(ctx,l,lace){
  const {city,street,lamps,canopies=[]}=ctx,ties=canopies.map(p=>({p:v(p.x,p.y-.08,p.z),home:p.tree}))
  for(const [i,{x,z,angle}] of guestHouses.filter(r=>r.city===city).entries())for(const s of [-1,1]){
    const f=frame(x,elevation(x,z),z,angle);ties.push({p:v(2.3*s,4.95,1.7).applyMatrix4(f),home:-1-i})
  }
  const spans=[]
  for(const [i,a] of ties.entries())for(const b of ties.slice(i+1)){
    const d=a.p.distanceTo(b.p),mid=a.p.clone().lerp(b.p,.5)
    if(a.home===b.home||d<4.6||d>10.5||street(mid.x,mid.z)>-.2)continue
    const sag=.07*d,low=Math.min(a.p.y,b.p.y)-sag-elevation(mid.x,mid.z)
    if(low>3.35)spans.push({a:a.p,b:b.p,mid,sag,d})
  }
  const hung=[]
  for(const span of spans.sort((a,b)=>Math.abs(a.d-7)-Math.abs(b.d-7))){
    if(hung.length>8||hung.some(o=>o.mid.distanceTo(span.mid)<6))continue
    hung.push(span)
    const {a,b,sag,d}=span,yaw=Math.atan2(b.x-a.x,b.z-a.z),n=Math.round(d/.95),c=Math.cos(yaw),s=Math.sin(yaw)
    const at=t=>a.clone().lerp(b,t).add(v(0,-4*sag*t*(1-t),0))
    for(let k=0;k<n;k++)for(const flat of [0,1])lace.patch(1,1,(u,t,p)=>{
      const w=(u-.5)*.085;p.copy(at((k+t)/n)).add(v(flat*w*c,(1-flat)*w,-flat*w*s))
    },{color:0xfff0ea,glow:.42,page:leaves.pearls})
    for(const [k,t] of [.24,.5,.76].entries()){
      const p=at(t),hue=lampHues[(k+hung.length)%3]
      scallop(l,frame(p.x,p.y-.02,p.z,yaw+half,1,.1),{w:.17,h:-.2,flutes:4,rows:2,dish:.06,hue:0xffd9e6,tier:1})
      lamp(l,frame(p.x,p.y-.16,p.z),{hue,r:.085,h:.22,tier:1})
      pearlString(lace,frame(p.x,p.y-.36,p.z,yaw+half),{h:.4,w:.06,phase:k+hung.length,crossed:false,tier:1})
      lamps.light(p.x,p.y-.26,p.z,1.5,hue,.6)
    }
  }
  ctx.garlands=hung
}

// Sea glass laid in rings round the wards' brass seals and the prisms.
function mosaics(ctx,l){
  const glass=[0x7fe3d4,0xffa08f,0xc7a6ff,0xfff1d6,0x5fb0dc]
  const sites=[...prisms.map(r=>[r.p,.8]),...wards.filter(w=>w.city===ctx.city).map(w=>[w.p,.8])]
  const ink=new T.Color()
  for(const [[p,inner],n] of sites.map((s,i)=>[s,i])){
    // Dark grout first, then the glass.
    l.patch(36,1,(u,t,q)=>{
      const r=inner+.45*t,x=p.x+r*Math.sin(u*tau),z=p.z+r*Math.cos(u*tau);q.set(x,elevation(x,z)+.013,z)
    },{color:0x1c1a3a,tier:1,closed:true})
    for(let ring=0;ring<3;ring++){
      const r0=inner+.03+ring*.13,r1=r0+.105,count=26+ring*4
      for(let k=0;k<count;k++){
        const a0=(k+.08)/count*tau+ring*.2,a1=(k+.92)/count*tau+ring*.2,wavy=ring===1?.012*Math.sin(k*tau/count*6):0
        const hue=glass[ring===1?(k%3?3:1):(k+n+ring)%5]
        ink.copy(rgb(hue)).multiplyScalar(.55+.3*((k*.618+ring*.31)%1))
        l.patch(1,1,(u,t,q)=>{
          const a=a0+(a1-a0)*u,r=r0+wavy+(r1-r0)*t,x=p.x+r*Math.sin(a),z=p.z+r*Math.cos(a)
          q.set(x,elevation(x,z)+.021,z)
        },{color:ink,nacre:.4,glow:.07,tier:1})
      }
    }
  }
}

function groundShade(glim,x,z,r,strength=.5){
  glim.sheet(shine.shade,2,2,(u,t,p)=>{
    const X=x+(u-.5)*2*r,Z=z+(t-.5)*2*r;p.set(X,elevation(X,Z)+.028,Z)
  },{strength})
}

// Gardens of the sea floor on the lawns. They keep to turf that nothing else
// needs, and nothing here has to be walked around.
function gardens(ctx,l,lace,glim){
  const {city,street,free}=ctx,rnd=random(660271),taken=[],vents=[]
  const pick=list=>list[Math.floor(rnd()*list.length)]
  function sites(kind,count,{low=1.2,high=9,room=.7,apart=3,inner=7,outer=28.5,level=1},plant){
    for(let i=0,n=0;i<count*60&&n<count;i++){
      const a=rnd()*tau,r=inner+(outer-inner)*Math.sqrt(rnd()),x=city.x+Math.sin(a)*r,z=city.z+Math.cos(a)*r,d=street(x,z)
      if(d<low||d>high||!free(x,z,room)||taken.some(p=>(p.x-x)**2+(p.z-z)**2<(apart+p.r)**2*.25))continue
      const slopes=[[.6,0],[-.6,0],[0,.6],[0,-.6]].map(([u,w])=>elevation(x+u,z+w)-elevation(x,z))
      if(Math.max(...slopes.map(Math.abs))>level)continue
      taken.push({kind,x,z,r:apart,room});n++
      plant(here(x,z),a,n)
    }
  }
  const at=(p,dx,dz,sink=.04)=>{const q=here(p.x+dx,p.z+dz);q.y-=sink;return q}
  // A few harps stand where the wind comes over the lawns.
  sites('harp',4,{low:.75,high:4,room:.5,apart:5.6,inner:9,outer:30,level:.45},(p,a,n)=>{
    const face=Math.atan2(city.x-p.x,city.z-p.z)
    windHarp(l,frame(p.x,p.y,p.z,face+.3*Math.sin(n),1.28))
    groundShade(glim,p.x,p.z,.9,.42)
    vents.push({p:p.clone(),rise:2.4,stray:.8,count:12,size:.05,color:0xffe7b8})
  })
  // Tide pools hold a star, a pearl and a crown or two.
  sites('pool',7,{low:1.45,room:.9,apart:5,level:.16},(p,a,n)=>{
    const r=.78+.24*rnd(),y=Math.max(p.y,...[0,1,2,3].map(k=>elevation(p.x+r*Math.sin(k*half),p.z+r*Math.cos(k*half))))+.05
    // A low bank of wet sand, and a ring of round stones set into it. No two
    // are alike, and a few wear a crust of coral.
    const shape=t=>1+.1*Math.sin(3*t+n)+.05*Math.sin(5*t),sand=rgb(0x3b3560),shore=(b,k)=>r*shape(b)*k
    l.patch(18,2,(u,t,q,ink)=>{
      const b=u*tau,k=Math.round(t*2),R=shore(b,[1.4,1.12,.9][k]),x=p.x+R*Math.sin(b),z=p.z+R*Math.cos(b)
      q.set(x,k?y+[0,.03,-.07][k]:elevation(x,z)-.06,z)
      ink.copy(sand).multiplyScalar(k===2?.4:1)
    },{nacre:.1,tier:1,closed:true})
    for(let k=0;k<13;k++){
      const b=(k+.3*rnd())*tau/13,size=.13+.1*rnd(),R=shore(b,1.14),x=p.x+R*Math.sin(b),z=p.z+R*Math.cos(b)
      const hue=pick([0x6b5f92,0x4f4a7c,0x8a7bab,0x5d6f9c,0xc97f86,0x54949b]),tall=.55+.35*rnd()
      l.patch(7,3,(u,t,q,ink)=>{
        const c=u*tau,d=(t-.12)*half,e=size*Math.cos(d)*(1+.16*Math.sin(2*c+k))
        q.set(1.25*e*Math.sin(c),size*tall*Math.sin(d)*(1+.12*Math.cos(3*c+k)),e*Math.cos(c))
        ink.multiplyScalar(.42+.72*t+.12*((k+Math.round(u*7))%2))
      },{frame:frame(x,Math.max(y,elevation(x,z)-.02),z,b,1,0,.2*Math.sin(k*2.4)),color:hue,nacre:.16,glow:.03,tier:1,closed:true})
    }
    glim.sheet(shine.pool,2,2,(u,t,q)=>q.set(p.x+(u-.5)*2.1*r,y+.015,p.z+(t-.5)*2.1*r),{color:n%2?0x59d8cf:0x7fb4ff,strength:.9,phase:n})
    starfish(l,frame(p.x+r*1.12*Math.sin(a),y+.1,p.z+r*1.12*Math.cos(a),n,1,.2),{hue:pick(pinks),r:.2})
    starfish(l,frame(p.x+r*.4,y-.0,p.z-r*.3,n*2),{hue:0xffd38a,r:.15})
    const q=v(p.x-r*1.2*Math.sin(a+.7),y,p.z-r*1.2*Math.cos(a+.7))
    anemone(l,frame(q.x,q.y+.02,q.z,n),{r:.15,h:.36,hue:pick(flesh),phase:n})
    dome(l,frame(p.x+r*1.18*Math.sin(a+2.2),y+.08,p.z+r*1.18*Math.cos(a+2.2)),{r:.1,h:.12,hue:0xfff5ea,nacre:1,glow:.5})
    frond(lace,frame(p.x-r*1.25*Math.sin(a),y-.08,p.z-r*1.25*Math.cos(a),a),'feather',{w:.72,h:.82,nu:2,nv:3,hue:pick(cools),sway:.3,phase:n,tier:1})
  })
  // Coral heads: fans at the back, staghorn and domes, pipes and crowns.
  sites('coral',11,{low:1.3,room:.8,apart:4.4},(p,a,n)=>{
    const [x,z]=[p.x,p.z],face=Math.atan2(city.x-x,city.z-z)+rnd()-.5,warm=n%2,main=pick(warm?pinks:cools),other=pick(warm?cools:pinks)
    groundShade(glim,x,z,1.5,.5)
    for(let k=0;k<3;k++){
      const b=face+Math.PI+(k-1)*.9,q=at(p,.5*Math.sin(b),.5*Math.cos(b)),s=1.25+.5*rnd()-(k===1?0:.3)
      frond(lace,frame(q.x,q.y,q.z,face+(k-1)*.5,s,-.12),'fan',{w:1.16,h:1,nu:3,nv:4,cup:.22,bow:-.08,hue:k===1?main:other,glow:.72,sway:.16,phase:n+k,tier:1})
    }
    for(let k=0;k<2;k++){
      const q=at(p,.3*Math.sin(face+k*2-.8),.3*Math.cos(face+k*2-.8))
      frond(lace,frame(q.x,q.y,q.z,face+k*1.5),'staghorn',{w:.86,h:.8,cup:.1,bow:0,nu:2,nv:3,hue:other,glow:.8,sway:.04,phase:n,tier:1})
    }
    for(let k=0;k<3;k++){
      const b=face+(k-1)*1.1,d=.62+.24*rnd(),q=at(p,d*Math.sin(b),d*Math.cos(b))
      if(k===1)anemone(l,frame(q.x,q.y,q.z,rnd()*tau),{r:.2,h:.46,hue:pick(flesh),phase:n+k})
      else dome(l,frame(q.x,q.y,q.z,rnd()*tau),{r:.2+.14*rnd(),h:.2+.08*rnd(),hue:k?0xffa7b8:0x74d3cb})
    }
    const q=at(p,.72*Math.sin(face+1.9),.72*Math.cos(face+1.9))
    sponges(l,frame(q.x,q.y,q.z),{h:.52+.3*rnd(),hue:warm?0xb58cff:0xff9a72,seed:n})
    starfish(l,frame(...at(p,.98*Math.sin(face-.6),.98*Math.cos(face-.6),-.01).toArray(),n),{hue:0xff9c5e})
  })
  // Crowns beside the kerb, close enough to notice a passing paw.
  sites('crown',17,{low:.5,high:1.15,room:.25,apart:2.6,inner:6.3,outer:30},(p,a,n)=>{
    for(let k=0;k<2+n%2;k++){
      const b=a+k*2.3,q=at(p,k?.34*Math.sin(b):0,k?.34*Math.cos(b):0)
      if(street(q.x,q.z)<.3)continue
      anemone(l,frame(q.x,q.y,q.z,b),{r:.18-.03*k,h:.48-.08*k,arms:15-k*3,hue:flesh[(n+k*2)%6],tip:(n+k*2)%6>3?0xd9fff2:0xffdcb4,phase:n+k*2})
    }
    groundShade(glim,p.x,p.z,.7,.42)
  })
  // Great snails left their houses here. Somebody planted them.
  sites('snail',8,{low:.85,high:3.2,room:.55,apart:4,inner:8,outer:29},(p,a,n)=>{
    const face=a+1.2*n,s=.8+.3*rnd()
    const m=frame(p.x,p.y-.07,p.z,face,s),[hue,stripe]=pick([[0xffe3d2,0xc4566a],[0xe6dcff,0x6d55b8],[0xffeacb,0xc9713f],[0xd3f4ec,0x2f8f94]])
    const q=v(...horn(l,m,{hue,stripe})).applyMatrix4(m)
    for(let k=0;k<3;k++)frond(lace,frame(q.x,q.y-.06,q.z,face+k*2.1,.62,.3),k===1?'staghorn':'feather',{w:.9,h:1,nu:2,nv:3,hue:k===1?0xff9f8f:pick(cools),glow:.8,sway:.24,phase:n+k,tier:1})
    groundShade(glim,p.x,p.z,.9,.5)
  })
  // Pipes that breathe. Each blows a wandering chain of bubbles.
  sites('vent',9,{low:.7,high:4,room:.4,apart:3.4,inner:7,outer:30},(p,a,n)=>{
    sponges(l,frame(p.x,p.y,p.z),{h:.5+.36*rnd(),n:4+n%2,hue:[0xff8f7a,0xb08cff,0x5fd8cb][n%3],seed:n})
    vents.push({p:v(p.x,p.y+.45,p.z),rise:3.6+1.8*rnd(),stray:.45,count:13,size:.15,color:n%3?0xbdf5ff:0xffd9d2,bubble:1})
    groundShade(glim,p.x,p.z,.55,.45)
  })
  // Kelp groves near the wall, taller than a lamp post.
  sites('kelp',9,{low:.9,room:.5,apart:3.6,inner:22,outer:30.5},(p,a,n)=>{
    for(let k=0;k<5;k++){
      const b=k*2.4,q=at(p,(.12+.13*k)*Math.sin(b),(.12+.13*k)*Math.cos(b),.08)
      frond(lace,frame(q.x,q.y,q.z,b),'kelp',{w:.6+.12*(k%3),h:2.1+1.3*rnd(),cup:.12,bow:.05*(k%3-1),nu:2,nv:7,hue:k%2?0x74dcae:0x55c6c4,stem:0x1c4453,glow:.36,sway:.62,phase:n+k*.4})
    }
    groundShade(glim,p.x,p.z,.8,.4)
  })
  ctx.planted=taken
  return vents
}

// The arch of the landing: pearls wind up both pillars and swing between
// the braces, a shell sits at each foot.
function landing(ctx,l,lace,glim){
  const gate=ctx.main.getObjectByName(ctx.city.name+' · station gateway')
  if(!gate)return
  for(const s of [-1,1]){
    const helix=[]
    for(let k=0;k<=22;k++){
      const a=k*.72,r=.285;helix.push(v(2.54*s+r*Math.sin(a),.62+k*.127,r*Math.cos(a)).applyMatrix4(gate.matrix))
    }
    const pale=rgb(s>0?0xffc1bb:0xa5efe6)
    l.adopt(sweep(helix,[.05,.042,.026],1,5,44,t=>pale.clone().multiplyScalar(.7+.3*Math.cos(t*90))),{nacre:.95,glow:.16})
    for(let k=0;k<2;k++)pearlString(lace,frame(s*(1.05+.55*k),3.52,0,0,1,0,0,gate.matrix),{h:.62-.2*k,phase:k+s,hue:0xfff2e8})
    const foot=v(2.54*s,0,0).applyMatrix4(gate.matrix)
    for(let k=0;k<5;k++){
      const a=k*tau/5+.3,x=foot.x+.42*Math.sin(a),z=foot.z+.42*Math.cos(a)
      if(k%2)frond(lace,frame(x,elevation(x,z)-.05,z,a),'staghorn',{w:.55,h:.55,nu:2,nv:2,cup:.1,hue:k===1?0xff9e90:0x8eeadf,glow:.8,sway:.05,phase:k,tier:1})
      else anemone(l,frame(x,elevation(x,z)-.03,z,a),{r:.12,h:.3,arms:12,hue:flesh[k],phase:k})
    }
  }
}

// Everything that follows the plan of the finished city: the streets, the
// trees, the houses and the lamps all have their places by now.
export function reefCity(ctx){
  const {city,main,close,updates,lamps}=ctx,l=ctx.stone??=loom(),lace=ctx.lace??=loom(),glim=ctx.glim??=glimmer()
  const drift=shopFronts(ctx,l,lace,glim)
  seaWall(ctx,l,lace,glim)
  mosaics(ctx,l)
  garlands(ctx,l,lace)
  drift.push(...gardens(ctx,l,lace,glim))
  landing(ctx,l,lace,glim)
  // Light falls through each jelly onto the street it wanders over.
  for(const [x,z,rx,rz,,size,hue] of drifts)glim.sheet(shine.web,5,5,(u,t,p)=>{
    const X=city.x+x+(u-.5)*2*(rx+1.9*size),Z=city.z+z+(t-.5)*2*(rz+1.9*size)
    p.set(X,elevation(X,Z)+.032,Z)
  },{color:rgb(hue).r>rgb(hue).b?0xffa9c2:0x9ff2ee,strength:.3})
  for(const [k,p] of (ctx.canopies??[]).entries())if(k%4===0)
    drift.push({p:v(p.x,p.y-3.6,p.z),rise:4.4,stray:2.2,count:10,size:.055,color:p.hue})
  const reach={value:27}
  const shells=tiled(close,l.build(),reefSkin(),{name:'Pearlveil · shells',reach,most:4})
  const fronds=tiled(close,lace.build(),laceSkin(reefPage()),{name:'Pearlveil · fronds',reach,most:2})
  const steps=footfalls(shell,6.4)
  tideLight(close,glim.build(),shell,steps.marks)
  drifting(close,drift,random(31337))
  moonJellies(main)
  const {tide,visitor}=current
  let last
  updates.push((t,camera,s)=>{
    const dt=last===undefined?0:Math.min(.1,Math.max(0,t-last)),far=last===undefined||visitor.value.distanceToSquared(s.p)>16
    last=t
    tide.value=t
    // The crowns take a moment to notice Nyx and to trust him again.
    if(far)visitor.value.copy(s.p)
    else visitor.value.lerp(s.p,1-Math.exp(-4.5*dt))
    if(!close.parent)return
    steps.step(t,s.p,s.ground!==false,s.vel?Math.hypot(s.vel.x,s.vel.z):0)
    reach.value=close.userData.reduced?17:27
    shells(camera);fronds(camera)
  })
}
