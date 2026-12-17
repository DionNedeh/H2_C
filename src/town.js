import * as T from 'three'
import {v,tau,damp} from './motion.js'
import {elevation,tide,rail,carriageGap} from './land.js'
import {mesh,lit,halo,batcher,joint,geo,random,tube} from './art.js'
import {resident} from './citizens.js'

const brass=0xc28549,lead=0x352736,ivory=0xeecba5,honey=0xffcc78,teal=0x204c64
// Little narrow houses, with a curved mansard, a glazed shop and lamps.
function townhouse(g,color,roof,detailed,block=batcher(g)){
  const {put,flush}=block
  const glow=(type,x,y,z,w,h,d)=>put(type,honey,x,y,z,w,h,d,0,0,0,true)
  put('cube',color,0,2.48,0,3.46,4.96,2.87)
  for(const y of [.11,2.52,4.91]){
    put('cube',lead,0,y,0,3.73,.174,3.08)
    put('cube',brass,0,y+.092,0,3.78,.059,3.15)
  }
  for(const i of [-1,1])for(const j of [-1,1]){
    put('pole',ivory,i*1.704,2.5,j*1.41,.103,4.97,.103)
    for(let k=0;k<4;k++)put('cube',brass,i*1.704,.82+1.18*k,j*1.41,.216,.112,.217)
  }
  for(const s of [-1,1]){
    for(let i=0;i<3;i++){
      const a=[.815,1.121,.63][i]
      put('cube',roof,s*[1.68,1.229,.578][i],[5.317,6.18,6.945][i],0,[1.31,1.071,1.54][i],.237,3.52,0,0,-s*a)
      put('cube',brass,s*[1.68,1.229,.578][i],[5.317,6.18,6.945][i],1.769,[1.31,1.071,1.54][i],.109,.076,0,0,-s*a)
    }
    put('post',brass,s*1.26,6.34,-.74,.183,2.41,.183)
    for(const y of [7.14,7.55])put('post',lead,s*1.26,y,-.74,.237,.137,.237)
  }
  put('gable',color,0,4.94,0,1.98,2.47,1.46)
  put('bud',brass,0,7.49,0,.143,.21,.143)
  const window=(x,y,z,turn,w,h)=>{
    const f=Math.cos(turn),r=Math.sin(turn)
    const pane=(type,col,dx,dy,dz,a,b,c,on=false)=>put(type,col,x+dx*f+dz*r,y+dy,z-dx*r+dz*f,a,b,c,0,turn,0,on)
    pane('cube',lead,0,0,0,w+.158,h+.148,.144)
    pane('bud',lead,0,h*.5,0,w*.54,w*.54,.086)
    pane('cube',honey,0,0,.066,w,h,.057,true)
    pane('orb',honey,0,h*.5,.066,w*.476,w*.468,.047,true)
    if(detailed){
      // Warm panes are broken up by transoms, interior shades and side drapes.
      for(const s of [-1,1]){
        pane('cube',0x733341,s*w*.445,0,.117,.114,h,.039)
        pane('cube',0x835148,s*w*.264,.084,.135,.027,h,.029)
        pane('cube',0x714343,0,s*h*.256,.134,w,.036,.039)
        pane('bud',0xffdda6,s*w*.155,h*.156,.109,.057,.077,.029,true)
      }
    }
    pane('cube',lead,0,.129,.127,.051,h+w*.41,.037)
    pane('cube',lead,0,h*.4,.131,w+.06,.067,.057)
    pane('cube',ivory,0,-h*.55,.092,w+.226,.115,.211)
    if(detailed&&y>3&&y<5){
      pane('cube',0x765244,0,-h*.61,.21,w+.041,.24,.341)
      for(let i=0;i<10;i++){
        pane('leaf',i%2?0x3c6447:0x468652,(i*.096-.43)*w,-h*.42,.29,.126,.176,.167)
        pane('bud',i%3?0xf797b4:0xeacaff,(i*.096-.43)*w,-h*.32+.065*Math.sin(i*2),.34,.117,.088,.11)
      }
    }
  }
  for(const s of [-1,1]){
    for(const y of [1.09,3.526]){
      window(.924*s,y,1.459,0,1.132,1.24)
      window(.924*s,y,-1.459,Math.PI,.93,1.19)
      window(1.74*s,y,.017,s*Math.PI/2,1.26,1.23)
    }
  }
  window(0,5.767,1.476,0,.926,.967)
  for(let i=-5;i<=5;i++){
    const c=i%2?0xb43442:ivory
    put('cube',c,i*.331,2.313,1.84,.334,.093,1.125,.365)
    put('bud',c,i*.331,2.018,2.35,.176,.237,.06)
  }
  if(detailed){
    for(const s of [-1,1]){
      put('post',brass,s*1.45,6.269,.612,.124,1.945,.124)
      put('post',lead,s*1.45,7.236,.612,.168,.123,.168)
      for(let k=0;k<14;k++){
        const y=1.1+.293*k
        put('leaf',k%2?0x356344:0x3e784c,1.77*s,y,1.488,.146,.232,.093,.29,0,.59*Math.sin(2*k))
        if(k%3===1)put('bud',0xd284ba,1.77*s,y+.076,1.549,.127,.099,.12)
      }
    }
    put('cube',lead,0,2.65,1.812,2.08,.118,.88)
    for(let j=-5;j<=5;j++)put('pole',brass,j*.2,2.981,2.243,.021,.656,.023)
    put('cube',brass,0,3.28,2.24,2.14,.055,.069)
    for(const s of [-1,1]){
      put('pole',brass,1.54*s,1,2.13,.037,2.18,.037)
      glow('orb',1.55*s,1.62,2.28,.126,.179,.126)
      halo(g,1.55*s,1.62,2.32,1.32,0xffaf52,.74)
    }
  }
  flush()
}
function walker({scene},color,scale,offset,main){
  const group=joint(scene),house=joint(group),body=joint(house)
  group.scale.setScalar(scale)
  townhouse(body,color,offset===1?0x524380:teal,main)
  const keeper=main?resident(house,'owl',0,2.67,1.94,.88):null
  const {put,flush}=batcher(house)
  put('cube',lead,0,-.11,0,3.62,.32,3.19)
  put('cube',brass,0,-.268,0,3.41,.077,3)
  for(let i=-3;i<=3;i++){
    put('spike',brass,i*.455,-.38,1.21,.164,.38,.158,Math.PI)
    put('bud',honey,i*.455,-.56,1.21,.065,.095,.067,0,0,0,true)
  }
  flush()
  const legs=[]
  for(const s of [-1,1]){
    const leg=joint(group),foot=joint(leg),knee=joint(leg)
    const shin=mesh(leg,'post',brass),thigh=mesh(leg,'post',brass)
    mesh(knee,'post',lead,0,0,0,.27,.37,.27).rotation.z=Math.PI*.5
    mesh(knee,'post',brass,0,0,0,.207,.42,.207).rotation.z=Math.PI*.5
    mesh(knee,'orb',lit(0xffdb93),s*.214,0,0,.037,.092,.092)
    mesh(foot,'orb',brass,0,.094,0,.164,.183,.171)
    for(let j=-1;j<=1;j++)tube(foot,[v(0,.14,0),v(j*.148,.13,.179),v(j*.385,.047,.57),v(j*.476,.009,.74)],.052,brass,8,6)
    const ripples=[]
    for(let k=0;k<2;k++){
      const m=mesh(leg,'ring',new T.MeshBasicMaterial({color:honey,transparent:true,depthWrite:false}),0,.031,0,1)
      m.rotation.x=-Math.PI/2;ripples.push(m)
    }
    legs.push({s,thigh,shin,foot,knee,ripples})
  }
  group.traverse(o=>{o.layers.enable(2);if(o.isMesh&&!o.material.transparent&&!o.material.isMeshBasicMaterial)o.castShadow=true})
  const axis=v(0,1,0),temp=v(),hip=v()
  function rod(m,a,b,w){
    m.position.lerpVectors(a,b,.5);temp.subVectors(b,a)
    m.scale.set(w,temp.length(),w);m.quaternion.setFromUnitVectors(axis,temp.normalize())
  }
  group.rotation.y=1.7
  let stride=0,last=0
  return (t,camera,player)=>{
    const q=player.quest,move=!main||q.walking
    const x=main?q.inn.x:-32-10*offset+4*Math.cos(t*.18+offset)
    const z=main?q.inn.z:-21-10*offset+Math.sin(t*.18+offset)*7
    const dt=Math.min(.08,t-last);last=t
    stride=damp(stride,move?1:0,6,dt)
    const phase=(main?q.steps/5.8:t*.31+offset)*tau
    group.position.set(x,Math.max(elevation(x,z),tide),z)
    const look=main&&!move?Math.atan2(player.p.x-x,player.p.z-z):q.direction
    const a=look-group.rotation.y
    group.rotation.y=main?group.rotation.y+Math.atan2(Math.sin(a),Math.cos(a))*(1-Math.exp(-dt*4)):Math.atan2(-4*Math.sin(t*.18+offset),7*Math.cos(t*.18+offset))
    const resting=main&&q.stage==='open'
    const h=resting?1.67:3.66
    house.position.y=damp(house.position.y||h,h,3,dt)
    const lift=house.position.y+.117*stride*Math.cos(phase*2)
    house.rotation.z=.039*stride*Math.sin(phase)
    body.position.y=lift-house.position.y
    keeper?.(t)
    for(let i=0;i<2;i++){
      const {s,thigh,shin,foot,knee,ripples}=legs[i]
      const phaseU=((phase/tau+i*.5)%1)
      const flight=phaseU<.5?Math.sin(phaseU*2*Math.PI):0
      const dz=(phaseU<.5?2*ease(phaseU*2)-1:3-4*phaseU)*1.45*stride
      hip.set(s*.927,lift-.16,0)
      foot.position.set(s*.99,flight*.99*stride,dz)
      foot.rotation.x=flight*.36*stride
      // Two equal brass links, the joint always folding toward the rear.
      const diff=temp.subVectors(hip,foot.position)
      const bend=Math.sqrt(Math.max(0,2.18**2-diff.lengthSq()*.25))
      knee.position.lerpVectors(hip,foot.position,.5)
      knee.position.addScaledVector(v(0,diff.z,-diff.y).normalize(),bend)
      rod(thigh,hip,knee.position,.115);rod(shin,knee.position,foot.position,.084)
      ripples.forEach((m,k)=>{
        const u=(phaseU+.5+k*.5)%1
        m.position.set(foot.position.x,.035,dz)
        m.scale.set(1.96*u+.14,1.96*u+.14,.63)
        m.material.opacity=(1-u)*stride*(1-flight)
      })
      if(main)scene.userData.steps[i].copy(foot.position).applyQuaternion(group.quaternion).add(group.position)
    }
  }
}
function ease(t){return t*t*(3-2*t)}
function railway({scene,put,glow,updates}){
  const line=rail
  const n=132,ds=line.getLength()/n
  for(let i=0;i<n;i++){
    const p=line.getPointAt(i/n),d=line.getTangentAt(i/n),a=Math.atan2(d.x,d.z)
    put('cube',0x52394a,p.x,p.y,p.z,1.19,.191,ds+.08,-Math.asin(d.y),a)
    for(const s of [-1,1])glow('cube',0xf4af62,p.x+s*.51*d.z,p.y+.129,p.z-s*.51*d.x,.042,.068,ds+.07,-Math.asin(d.y),a)
    if(i%7===0&&!(p.x< -11&&p.z< -1&&p.z> -44)){
      const h=p.y-elevation(p.x,p.z)
      put('post',0x836579,p.x,p.y-h*.5-.08,p.z,.286,h,.286)
      put('post',brass,p.x,p.y-h+.28,p.z,.549,.56,.549)
      for(const side of [-1,1]){
        put('cube',brass,p.x+1.14*d.x*side,p.y-1.24,p.z+1.14*d.z*side,.143,3.19,.143,side*.827,a)
        glow('bud',honey,p.x+.31*d.z*side,p.y-1.58,p.z-.31*d.x*side,.093)
      }
      for(let r=0;r<3;r++)put('post',brass,p.x,p.y-.18-r*.32,p.z,.92-.18*r,.33,.92-.18*r)
    }
  }
  const cars=[]
  for(let i=0;i<5;i++){
    const g=joint(scene),{put,flush}=batcher(g)
    put('cube',0x532a4b,0,.49,0,1.51,.51,3.18)
    put('cube',i?0x833348:teal,0,1.178,0,1.47,1.29,3.096)
    put('cube',brass,0,1.883,0,1.58,.14,3.32)
    put('post',teal,0,1.974,0,.803,3.3,.38,Math.PI/2)
    for(const side of [-1,1]){
      for(let k=-1;k<=1;k++){
        put('cube',honey,side*.745,1.26,.97*k,.068,.82,.689,0,0,0,true)
        put('post',brass,side*.69,.391,.95*k,.262,.15,.262,0,0,Math.PI/2)
      }
    }
    if(!i){
      put('post',lead,0,2.28,1,.179,1.57,.179)
      put('post',brass,0,3.01,1,.304,.224,.304)
      put('orb',honey,0,1.1,1.59,.23,.235,.124,0,0,0,true)
      halo(g,0,1.1,1.71,2.96,0xffb04c)
    }
    flush();cars.push(g)
  }
  updates.push((t,camera,s)=>{
    cars.forEach((g,i)=>{
      const u=(s.quest.engine+1-i*carriageGap)%1
      g.position.copy(line.getPointAt(u))
      g.lookAt(line.getPointAt((u+.003)%1))
    })
  })
}
export function town(context){
  const {scene,updates,solid,foliage,put,glow,lamp}=context
  const face=new T.Shape()
  face.moveTo(-1,0);face.lineTo(-.47,.74);face.lineTo(0,1);face.lineTo(.47,.74);face.lineTo(1,0);face.closePath()
  geo.gable=new T.ExtrudeGeometry(face,{depth:2,bevelEnabled:false}).translate(0,0,-1)
  updates.push(walker(context,0xaf3544,1,0,true),walker(context,0x72456c,.69,1,false),walker(context,0x218079,.65,2,false))
  const rnd=random(947)
  // Fixed houses share draw calls. Keep each walking house in its own frame.
  const facades=batcher(scene)
  for(const [x,z,angle] of [[-27,-56,1.3],[-22,-62,.2],[-17,-64,.2],[-7,-57,-.3],[-6,-46,2.89],
    [1,-46,2.88],[7,-58,.88],[4,-61,.6],[23,-57,-1.3],[22,-50,-1.65],[19,-39,-.99],
    [-2,-38,.184],[11,-24,2.72],[12,-32,-1.66],[15,-34,-2],[37,-9,-1.7],[36,-20,-1.18],[18,-8,-.46]]){
    const y=elevation(x,z),g=new T.Object3D()
    g.position.set(x,y-.12,z);g.rotation.y=angle;g.scale.set(.97,.64+rnd()*.62,.97);g.updateMatrix()
    townhouse(g,[0x88506b,0xb05951,0x547285,0xb08268][Math.floor(rnd()*4)],rnd()>.46?teal:0x453864,false,{put:facades.inFrame(g.matrix),flush:()=>{}})
    solid(x,y,z,2,8)
    const a=x+2.39*Math.sin(angle),b=z+2.39*Math.cos(angle)
    foliage.bush(a,y,b,1.2);foliage.vine(a,y+3.12,b,angle,.85)
    lamp(a+1.33*Math.cos(angle),y,b-1.33*Math.sin(angle),.96)
  }
  facades.flush()
  // Low upholstered seats and a brass floor-to-ceiling library at the orrery.
  for(let i=0;i<7;i++){
    const a=i*.435+.11,x=7.6+Math.sin(a)*3.18,z=-1.2+Math.cos(a)*3.18
    put('cube',0x392638,x,1.78,z,1.436,3.57,.24,0,a)
    for(let j=0;j<5;j++){
      const h=.37+j*.666
      put('cube',brass,x,h,z,1.41,.051,.49,0,a)
      glow('cube',honey,x-.219*Math.sin(a),h-.042,z-.219*Math.cos(a),1.31,.023,.035,0,a)
      for(let k=-4;k<=4;k++){
        const height=.28+.29*rnd()
        put('cube',[0xc78057,0x285569,0x87507c,0xa34145][Math.floor(rnd()*4)],x+.141*k*Math.cos(a)-.158*Math.sin(a),h+height/2,z-.141*k*Math.sin(a)-.158*Math.cos(a),.13,height,.26,0,a)
      }
    }
  }
  for(const s of [-1,1]){
    put('cube',0x705575,7.6+s*1.73,.362,-1.2,.743,.736,2.239)
    put('cube',0x60486c,7.6+s*2,.781,-1.2,.279,.793,2.227)
  }
  put('post',brass,7.6,.53,-1.2,.216,1.06,.216)
  put('post',0x534053,7.6,1.067,-1.2,1.07,.119,1.07)
  glow('post',honey,7.6,1.121,-1.2,1.082,.043,1.082)
  railway(context)
}
