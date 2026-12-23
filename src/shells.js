import * as T from 'three'
import {tau,v} from './motion.js'
import {rgb,sweep} from './art.js'
import {leaves} from './reef-page.js'

// The moulds Pearlveil is made from. Each takes a loom, a frame that places
// it in the world and a few measures, and weaves itself with its foot or its
// hinge at the origin of that frame. Fronts face +z.
const half=Math.PI/2,cream=rgb(0xfff1dc),plum=rgb(0x3b2a63),smooth=T.MathUtils.smoothstep
export const gilt=0xf0b970
const matrix=new T.Matrix4(),euler=new T.Euler(),turn=new T.Quaternion(),place=v(),size=v()
export function frame(x,y,z,yaw=0,scale=1,pitch=0,roll=0,parent=null){
  matrix.compose(place.set(x,y,z),turn.setFromEuler(euler.set(pitch,yaw,roll,'YXZ')),size.setScalar(scale))
  return parent?new T.Matrix4().multiplyMatrices(parent,matrix):matrix.clone()
}

// A scallop valve. The flutes spread from the hinge and roll over at the lip,
// where the margin follows each of them in a small arc.
export function scallop(l,f,{w=1,h=1,flutes=8,spread=1.22,dish=.2,rows=4,hue=0xcbb6ff,lip=cream,nacre=.95,glow=.06,tier=0}={}){
  const edge=rgb(lip),k=Math.sin(spread)
  l.patch(flutes*3,rows,(u,t,p,ink)=>{
    const s=2*u-1,rib=.5-.5*Math.cos(tau*flutes*u),r=(.1+.9*t)*(1-.075*t*(1-rib))
    const a=s*spread,round=.86+.14*Math.cos(a)
    p.set(w*r*Math.sin(a)/k,h*r*Math.cos(a*.86)*round,dish*(Math.sin(Math.PI*Math.min(1,.08+t*.8))*(1-.5*s*s)+.32*(rib-.5)*(.2+t)-.55*t*t*t))
    ink.multiplyScalar(.5+.5*rib).lerp(plum,.46*(1-smooth(t,0,.5))).lerp(edge,.75*smooth(t,.72,1))
    if(t>.4&&t<.62)ink.lerp(edge,.3)
  },{frame:f,color:hue,nacre,glow,tier})
}

// A tall whelk. Its suture climbs one row for every turn, so the whorls lean
// as they do on the beach instead of lying in level rings.
export function turret(l,f,{r=.5,h=2,whorls=6,sides=8,hue=0xe7c8f2,nacre=.9,glow=.05,tier=0}={}){
  l.patch(sides,whorls*2+1,(u,t,p,ink)=>{
    const turns=t*whorls+u,bulge=Math.abs(Math.sin(Math.PI*turns)),a=u*tau
    const taper=Math.pow(1-t,.86),R=r*taper*(.76+.33*bulge)
    p.set(R*Math.sin(a),h*t,R*Math.cos(a))
    ink.multiplyScalar(.52+.52*bulge).lerp(cream,.44*smooth(t,.3,1))
    if(bulge<.34)ink.lerp(plum,.42)
  },{frame:f,color:hue,nacre,glow,tier,closed:true})
}

// A nautilus grows by the same share with every turn, so each whorl rests on
// the one before. Its mouth opens upwards and is wide enough to plant.
export function horn(l,f,{r=.5,turns=2.2,growth=2.3,steps=33,sides=9,hue=0xf3c3b4,stripe=0xb85a72,tier=1}={}){
  const snug=(growth-1)/(growth+1),lift=r*.98,band=rgb(stripe)
  l.patch(sides,steps,(u,t,p,ink)=>{
    // Steps are closer on the last whorl, which is the largest.
    const a=(Math.pow(t,.7)-1)*turns*tau,c=r*Math.pow(growth,a/tau),w=c*snug*(t===1?1.26:1.06),b=u*tau
    const out=c+w*Math.cos(b),k=Math.round(t*steps)
    p.set(out*Math.cos(a),lift+out*Math.sin(a),w*1.12*Math.sin(b))
    // Flames of colour run from the back of the shell in a zigzag and fade
    // out over its belly.
    const back=.5+.5*Math.cos(b),flame=(k+Math.round(1.4*Math.abs(Math.sin(b))))%3===0
    ink.multiplyScalar(.52+.36*back).lerp(band,flame?smooth(back,.06,.4)*(1-smooth(t,.9,.97)):0).lerp(cream,.8*smooth(t,.93,1))
  },{frame:f,color:hue,nacre:.34,glow:.05,tier,closed:true})
  return [r,lift,0]
}

// Half a bubble of blown glass over a warm room, held in a gilt ring. The
// large ones have a cross of gilt bars.
export function porthole(l,f,{r=.4,hue=0xffb056,rim=gilt,glow=.62,tier=0,depth=.55,sides=14,bars=false}={}){
  const ember=rgb(0xa8472f),lamp=rgb(0xffe2a0),sky=rgb(0x7fb4e8)
  l.patch(sides,sides>9?3:2,(u,t,p,ink)=>{
    const a=u*tau,b=t*half,R=r*Math.cos(b)
    p.set(R*Math.cos(a),R*Math.sin(a),r*depth*Math.sin(b))
    // The lamp stands low in the room. The evening sky lies in the top pane.
    const d=Math.hypot(p.x,p.y+.22*r)/r
    ink.lerp(ember,.85*smooth(d,.35,1.15)).lerp(lamp,1-smooth(d,0,.6)).lerp(sky,.5*smooth(p.y/r,.3,.9)*smooth(t,.1,.5))
  },{frame:f,color:hue,nacre:.16,glow,tier,closed:true})
  l.patch(sides,2,(u,t,p)=>{
    const a=u*tau,R=r*(1.19-.19*t)
    p.set(R*Math.cos(a),R*Math.sin(a),r*.2*Math.sin(Math.PI*t)-.01)
  },{frame:f,color:rim,nacre:-1,tier,closed:true})
  if(bars)for(const k of [0,1]){
    const arc=[-1,-.5,0,.5,1].map(q=>{
      const a=q*half,c=r*Math.sin(a),h=r*depth*Math.cos(a)+.012
      return (k?v(0,c,h):v(c,0,h)).applyMatrix4(f)
    })
    rod(l,arc,.018,rim,{sides:3,steps:4,tier})
  }
}

// Tentacles stand in rings round a mouth, each a folded strip that lifts,
// leans out and curls up again at a bright bead. The whole crown closes when
// somebody comes to look.
export function anemone(l,f,{r=.2,h=.42,arms=14,hue=0xff6f8e,tip=0xffd9b8,phase=0,tier=1}={}){
  const flesh=rgb(hue),end=rgb(tip),stalk=flesh.clone().lerp(plum,.6),at=[0,h*.3,0]
  l.patch(8,2,(u,t,p,ink)=>{
    const a=u*tau,R=r*(1.2-.42*Math.sin(t*2.6))
    p.set(R*Math.sin(a),h*(.46*t-.12),R*Math.cos(a))
    ink.copy(stalk).multiplyScalar(.5+.8*t+.16*(Math.round(u*8)%2))
  },{frame:f,glow:.08,tier,closed:true})
  for(let i=0;i<arms;i++){
    const ring=i%3,a=i*2.39996,R=r*(.2+.34*ring),lean=.42+.46*ring,length=h*(1.02-.12*ring)*(.84+.32*((i*.618)%1))
    const c=Math.sin(a),s=Math.cos(a),w=r*.25,bend=.5*Math.sin(i*4.1)
    l.patch(2,4,(u,t,p,ink)=>{
      const out=R+length*lean*Math.sin(1.45*t),up=h*.3+length*(.86*t-.34*lean*Math.sin(Math.PI*t)*t+.1*ring*t*t*t)
      const wide=(2*u-1)*w*(1-.72*t+(t===1?.2:0)),fold=u===.5?w*(.8-.5*t):0,side=bend*length*t*t
      p.set(c*(out+fold)+s*(wide+side),up,s*(out+fold)-c*(wide+side))
      ink.copy(stalk).lerp(flesh,smooth(t,0,.45)).lerp(end,t===1?.8:.16*t)
      if(u===.5)ink.multiplyScalar(1.15)
    },{frame:f,glow:(u,t)=>.1+.62*t**3,shy:1,at,sway:.7,phase:phase+a,tier})
  }
}

// Tube sponges flare to a wavy mouth and stand close together, like the
// pipes of a small organ. A little light lives inside each of them.
export function sponges(l,f,{h=.6,n=4,hue=0xd29bff,seed=0,tier=1}={}){
  const tint=rgb(hue),deep=tint.clone().lerp(plum,.62)
  for(let i=0;i<n;i++){
    const a=i*2.4+seed,R=i?.12+.03*i:0,H=h*(1-.16*i),w=.066+.014*((i*7)%3),lean=.2+.25*i
    l.patch(10,5,(u,t,p,ink)=>{
      const b=u*tau,k=Math.round(t*5),y=H*[0,.34,.7,1,.98,.72][k],g=[1.05,.72,.98,1.62,1.18,.6][k]
      const wave=k===3||k===4?1+.17*Math.sin(3*b+i):1,out=R+lean*y*y*.4
      p.set(out*Math.sin(a)+w*g*wave*Math.sin(b),y-.05+(k===3?.03*Math.sin(3*b+i):0),out*Math.cos(a)+w*g*wave*Math.cos(b))
      ink.copy(deep).lerp(tint,[0,.16,.5,1,.8,.3][k]).multiplyScalar(k<4?.62+.5*(Math.round(u*10)%2):.8).lerp(cream,k===3?.34:0)
    },{frame:f,glow:(u,t)=>t>.75?.7:.04+.16*t,at:[0,0,0],sway:.05,phase:i,tier,closed:true})
  }
}

// Brain coral: a low dome whose folds are left to the pearl to pick out.
export function dome(l,f,{r=.3,h=.24,hue=0x69c7c4,nacre=.5,glow=.12,tier=1}={}){
  l.patch(11,3,(u,t,p,ink)=>{
    const a=u*tau,b=t*half,R=r*Math.cos(b)*(1+.06*Math.sin(3*a+1))
    p.set(R*Math.sin(a),h*Math.sin(b)-.03,R*Math.cos(a))
    ink.multiplyScalar(.42+.6*t+.16*((Math.round(u*11)+Math.round(t*3))%2))
  },{frame:f,color:hue,nacre,glow,tier,closed:true})
}

export function starfish(l,f,{r=.17,hue=0xff9b62,tier=1}={}){
  l.patch(10,2,(u,t,p,ink)=>{
    const k=Math.round(u*10)%2,a=u*tau,R=r*(1-t)*(k?.4:1)
    p.set(R*Math.sin(a),.012+r*.24*t+(t>0&&t<1?r*.09:0),R*Math.cos(a))
    ink.lerp(cream,k?.08:.3*t)
  },{frame:f,color:hue,glow:.24,tier,closed:true})
}

// A thin rod along a few points, gilt unless told otherwise.
export function rod(l,points,r,hue=gilt,{sides=4,steps=8,nacre=-1,glow=0,tier=0}={}){
  const c=rgb(hue)
  l.adopt(sweep(points,[r,r],1,sides,steps,()=>c),{nacre,glow,tier})
}

// A stem with flutes that wind around it. For every step it hands back a
// function that finds a place on the stem from an angle and a distance, so
// that a wire can be laid in a flute.
export function fluted(l,points,radii,{flutes=6,steps=20,twist=1,paint,...rest}){
  const curve=new T.CatmullRomCurve3(points),rings=[],sides=flutes*2
  let axis=v(1,0,0)
  if(Math.abs(curve.getTangent(0).x)>.9)axis=v(0,0,1)
  for(let i=0;i<=steps;i++){
    const t=i/steps,c=curve.getPoint(t),f=t*(radii.length-1),k=Math.floor(f),along=curve.getTangent(t)
    const r=T.MathUtils.lerp(radii[k],radii[Math.min(k+1,radii.length-1)],f-k)
    const side=along.clone().cross(axis).normalize(),up=side.clone().cross(along).normalize()
    axis=up
    rings.push((a,d=1)=>c.clone().addScaledVector(up,d*r*Math.cos(a+twist*t*tau)).addScaledVector(side,d*r*Math.sin(a+twist*t*tau)))
  }
  l.patch(sides,steps,(u,t,p,ink)=>{
    const rib=Math.round(u*sides)%2?0:1
    p.copy(rings[Math.round(t*steps)](u*tau,rib?1.06:.86))
    paint(t,rib,ink)
  },{...rest,closed:true})
  return rings
}

// A cut-glass lamp under a small gilt cap.
export function lamp(l,f,{r=.1,h=.24,hue=0xffd49a,glow=2.1,tier=0}={}){
  l.patch(6,4,(u,t,p,ink)=>{
    const a=u*tau,R=r*[.3,.94,1,.72,.34][Math.round(t*4)]
    p.set(R*Math.sin(a),h*(t-1),R*Math.cos(a))
    ink.lerp(cream,.4*Math.sin(Math.PI*t))
  },{frame:f,color:hue,glow,tier,closed:true})
  l.patch(6,1,(u,t,p)=>{
    const a=u*tau,R=r*(1.3-1.2*t)
    p.set(R*Math.sin(a),-h*.08+h*.42*t,R*Math.cos(a))
  },{frame:f,color:gilt,nacre:-1,tier,closed:true})
}

// A gilt seahorse grips the wall with its tail and holds a lamp on its snout.
export function seahorse(l,f,{hue=0x8fe6de,light=0xffd49a,tier=0}={}){
  const spine=[[-.02,.02,.02],[.02,-.08,.09],[0,-.05,.19],[0,.09,.2],[0,.27,.13],[0,.47,.12],[0,.63,.2],[0,.69,.32]].map(p=>v(...p))
  const back=rgb(hue),belly=rgb(0xffe2c0)
  l.adopt(sweep(spine,[.016,.026,.036,.058,.092,.094,.07,.075],.82,7,15,(t,a)=>
    back.clone().multiplyScalar(.62+.38*Math.cos(t*46)).lerp(belly,.6*smooth(Math.cos(a),.1,.9))).applyMatrix4(f),{nacre:.8,glow:.13,tier})
  l.adopt(sweep([v(0,.7,.3),v(0,.665,.42),v(0,.66,.52)],[.07,.032,.042],1,6,4,()=>back.clone()).applyMatrix4(f),{nacre:.8,glow:.13,tier})
  // The fin on its back and the little crown.
  l.patch(4,1,(u,t,p,ink)=>{
    p.set(0,.2+.36*u,.05-t*(.03+.13*Math.sin(Math.PI*u)));ink.lerp(belly,t*.6)
  },{frame:f,color:hue,nacre:.9,glow:.25,tier})
  for(let k=-1;k<=1;k++)l.patch(3,1,(u,t,p)=>{
    const a=u*tau;p.set(.05*k*(1+t)+.02*(1-t)*Math.sin(a),.75+.1*t,.27+.02*(1-t)*Math.cos(a))
  },{frame:f,color:gilt,nacre:-1,tier,closed:true})
  lamp(l,frame(0,.62,.52,0,1,0,0,f),{hue:light,r:.085,h:.2,tier})
}

// A paper-thin ray on a cord. The cord is its root, so the whole lantern
// swings below it.
export function rayLantern(l,f,{hue=0x9fe8ff,drop=.7,phase=0,tier=0}={}){
  const at=[0,drop+.02,0]
  // Wings rise from a round body and droop at the tips. The belly is pale.
  l.patch(10,3,(u,t,p,ink)=>{
    const s=2*u-1,w=Math.abs(s),z=.38*(1-w)**.8*(1-2*t)-.2*w*w
    p.set(.64*s,.34*Math.sin(w*2.5)*w+.11*Math.sin(Math.PI*t)*(1-w)**2,z)
    ink.lerp(cream,.55*Math.sin(Math.PI*t)*(1-w)).lerp(plum,.4*smooth(w,.45,1))
  },{frame:f,color:hue,nacre:.5,glow:(u,t)=>.35+.95*Math.sin(Math.PI*t)*(1-Math.abs(2*u-1)),at,sway:.42,phase,tier})
  l.patch(6,2,(u,t,p,ink)=>{
    const a=u*tau,b=t*half;p.set(.13*Math.cos(b)*Math.sin(a),-.11*Math.sin(b)+.04,.2*Math.cos(b)*Math.cos(a));ink.lerp(cream,t)
  },{frame:f,color:0xffcf96,glow:1.3,at,sway:.42,phase,tier,closed:true})
  l.patch(1,4,(u,t,p)=>p.set((u-.5)*.03*(1-t),-.1*t,-.34-.6*t),{frame:f,color:hue,glow:.6,at,sway:.5,phase,tier})
  l.patch(1,1,(u,t,p)=>p.set((u-.5)*.016,drop*t+.04,0),{frame:f,color:gilt,nacre:-1,at,sway:.42,phase,tier})
}

// A harp the wind plays: a horn-shaped neck, a pearl sound shell and seven
// strings that shine one after another.
export function windHarp(l,f,{hue=0xffd9a0,string=0xa4fff0,tier=1}={}){
  const gold=rgb(gilt),pale=rgb(hue)
  l.adopt(sweep([v(-.36,-.06,0),v(-.5,.55,0),v(-.34,1.25,0),v(.16,1.52,0),v(.62,1.36,0),v(.7,1.12,0),v(.56,1.06,0)],
    [.085,.062,.052,.046,.04,.03,.012],1,6,20,t=>gold.clone().lerp(pale,.4*t)).applyMatrix4(f),{nacre:-1,tier})
  scallop(l,frame(.1,-.03,-.02,0,1,-.1,-.22,f),{w:.56,h:.62,flutes:6,rows:3,dish:.2,hue:0xffc4d2,tier})
  for(let i=0;i<7;i++){
    const x=-.3+.13*i,top=1.36+.12*Math.sin((i+1)*.5)-.02*i,low=.22+.05*i*(i<4?.6:1)
    l.patch(3,1,(u,t,p)=>{
      const a=u*tau;p.set(x+.05*t+.009*Math.sin(a),low+(top-low)*t,.009*Math.cos(a))
    },{frame:f,color:string,glow:1.35,phase:i*.9,tier,closed:true})
  }
}

// Cards from the lacy page. A sea fan or a staghorn stands on its foot and
// cups a little, a kelp blade hangs in the water and a string hangs from it.
export function frond(l,f,kind,{w=1,h=1,cup=.24,bow=.2,nu=3,nv=4,hue=0xffa08c,stem=0x5b2a66,glow=.8,sway=.34,phase=0,tier=0}={}){
  const foot=rgb(stem)
  l.patch(nu,nv,(u,t,p,ink)=>{
    const s=2*u-1
    p.set(w*.5*s,h*t,-cup*w*s*s*(.3+.7*t)-bow*h*t*t)
    ink.copy(foot).lerp(rgb(hue),smooth(t,.02,.62))
  },{frame:f,color:hue,glow,at:[0,0,0],sway,phase,tier,page:leaves[kind]})
}
export function pearlString(l,f,{h=1.2,w=.09,hue=0xfff0ea,glow=.5,phase=0,tier=0,crossed=true}={}){
  for(let k=0;k<(crossed?2:1);k++)l.patch(1,2,(u,t,p)=>{
    const s=(u-.5)*w
    p.set(k?0:s,-h*(1-t),k?s:0)
  },{frame:f,color:hue,glow,at:[0,0,0],sway:.26,phase,tier,page:leaves.pearls})
}
// A table of coral, lifted at the rim like a shallow bowl.
export function table(l,f,{r=1,rise=.22,hue=0xff9c8c,heart=0x57276b,glow=.7,phase=0,tier=0}={}){
  const middle=rgb(heart),[x0,y0,x1,y1]=leaves.plate,mx=(x0+x1)/2,my=(y0+y1)/2,k=(x1-x0)/2
  // The page is laid flat over the disc, so each sample carries its own place.
  l.disc(14,2,(u,t,p,ink,at)=>{
    const a=u*tau,R=t*(1+.07*Math.sin(3*a+phase))
    p.set(r*R*Math.sin(a),rise*r*(t*t-.32)+.07*r*t*Math.sin(5*a+phase),r*R*Math.cos(a))
    ink.copy(middle).lerp(rgb(hue),smooth(t,.2,1))
    at.set(mx+k*t*.98*Math.sin(a),my+k*t*.98*Math.cos(a))
  },{frame:f,glow:(u,t)=>glow*(.25+.75*t),at:[0,-.4,0],sway:.05,phase,tier})
}
