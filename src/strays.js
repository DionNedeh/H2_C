import * as T from 'three'
import {queueRig} from './rig-batches.js'
import {showBranch} from './rendering.js'
import {mesh,joint,lit,sweep,rgb,staticShadow} from './art.js'
import {latitudes,batchRig} from './groom.js'
import {flag,skin,fluff,plump,gaze,strand,knob,band,oneCloth} from './familiar.js'
import {elevation} from './land.js'
import {v,tau,angleDiff} from './motion.js'
import {weather} from './noise.js'
import {spring,wander} from './springs.js'
import {presence} from './presence.js'

// Four cats that belong to nobody. Each has claimed a warm seat beside a road
// and lets nothing pass without a look.
const smooth=T.MathUtils.smoothstep,clamp=T.MathUtils.clamp
export const seats=[
  {x:-10,z:-47.5,yaw:-1.2,coat:[0xf0dcc4,0xfff6e6,0x8d6a86],iris:[0x8ff0ff,0x2b6aa0],collar:0xc9506b,seat:'crates'},
  {x:15.5,z:-5,yaw:.35,coat:[0x3a3360,0x6d62a0,0x231d40],iris:[0xffd866,0x9a5a1c],collar:0xe9b45e,seat:'stump'},
  {x:104.5,z:-6,yaw:-2.2,coat:[0xc27440,0xffd9a6,0x6e3522],iris:[0xb8f070,0x3e7a3a],collar:0x5a86a8,seat:'boiler'},
  {x:-6,z:-134,yaw:1.1,coat:[0xe4e8f8,0xffffff,0x9db4e0],iris:[0xffb0d8,0x9a3f78],collar:0x4fc0b4,seat:'shell'}
]

// The seats are part of the street furniture and share its static batches.
const furniture={
  crates({put,glow},x,y,z,a){
    const c=Math.cos(a),s=Math.sin(a),at=(u,w)=>[x+u*c+w*s,z-u*s+w*c]
    const box=(u,h,w,size,tall,turn)=>{
      const [px,pz]=at(u,w)
      put('cube',0x5b3a3c,px,y+h+tall/2,pz,size*.93,tall*.94,size*.93,0,a+turn)
      for(const e of [-1,1]){
        const k=size/2-.03,t=a+turn
        for(const i of [0,1,2])put('cube',i%2?0xb87a4e:0xa96a45,px+Math.sin(t)*k*e,y+h+tall*(.17+.33*i),pz+Math.cos(t)*k*e,size,tall*.27,.045,0,t)
        for(const i of [0,1,2])put('cube',i%2?0xa96a45:0xb87a4e,px+Math.cos(t)*k*e,y+h+tall*(.17+.33*i),pz-Math.sin(t)*k*e,.045,tall*.27,size,0,t)
      }
    }
    box(0,0,0,.74,.4,0);box(.06,.4,-.02,.6,.2,.3)
    const [u,w]=at(.52,.3)
    put('post',0x9a5f42,u,y+.12,w,.3,.24,.3);put('ring',0xe2a360,u,y+.2,w,.155,.155,.3,Math.PI/2)
    for(let i=0;i<5;i++)put('bud',i%2?0xffa96a:0xf4c56c,u+.075*Math.cos(i*1.26),y+.26,w+.075*Math.sin(i*1.26),.058,.054,.058)
    return .6
  },
  stump({put},x,y,z,a){
    put('post',0x5d4152,x,y+.27,z,.62,.58,.6,0,a);put('post',0xb98b6c,x,y+.565,z,.56,.03,.54,0,a)
    for(const r of [.19,.12,.05])put('ring',0x8a5f52,x,y+.58,z,r,r,.12,Math.PI/2)
    for(let i=0;i<5;i++){
      const b=a+i*tau/5
      put('rock',0x57394b,x+.33*Math.sin(b),y+.06,z+.33*Math.cos(b),.13,.16,.1,.1,b)
    }
    for(const [b,h] of [[.4,.16],[.72,.24],[2.9,.2]]){
      const u=x+.42*Math.sin(b+a),w=z+.42*Math.cos(b+a)
      put('twig',0xf4e6d2,u,y+h/2,w,.03,h,.03);put('bud',0xd3566c,u,y+h,w,.085,.055,.085)
    }
    return .58
  },
  boiler({put,glow},x,y,z,a){
    put('enamel',0x3e5a66,x,y+.25,z,.62,.5,.62);put('giltPost',0xd8924c,x,y+.05,z,.68,.09,.68)
    put('giltPost',0xd8924c,x,y+.47,z,.67,.07,.67);put('post',0xa8643e,x,y+.53,z,.6,.05,.6)
    for(let i=0;i<8;i++){const b=i*tau/8;put('bud',0xffd59a,x+.325*Math.sin(b),y+.3,z+.325*Math.cos(b),.022,.022,.022)}
    const u=x+.31*Math.sin(a),w=z+.31*Math.cos(a)
    put('gilt',0xf0b765,u,y+.26,w,.2,.2,.05,0,a)
    glow('bud',0xffa452,u+.03*Math.sin(a),y+.26,w+.03*Math.cos(a),.066,.066,.02,0,a)
    return .56
  },
  shell({put,glow},x,y,z,a){
    for(let i=0;i<9;i++){
      const b=a+Math.PI+(i-4)*.33
      put('bud',i%2?0xffd7e4:0xf4f1ff,x+.24*Math.sin(b),y+.52+.05*Math.cos((i-4)*.7),z+.24*Math.cos(b),.1,.26,.055,-.25,b)
    }
    put('post',0xcfd6ee,x,y+.16,z,.36,.34,.36);put('orb',0xf6eafc,x,y+.38,z,.37,.13,.36);put('orb',0x9edcd6,x,y+.44,z,.3,.085,.29)
    for(let i=0;i<7;i++){const b=a+i*.45-1.35;glow('bud',0xfff0dc,x+.35*Math.sin(b),y+.4,z+.35*Math.cos(b),.026)}
    return .5
  }
}

export function cat(scene,{coat:[base,pale,mark],iris,collar},seed){
  const root=joint(scene),body=joint(root),accent=iris[0]
  root.name='Stray cat'
  const lean=new T.Vector4(0,0,0,.4),beat=new T.Vector4()
  const u={lean:{value:lean},beat:{value:beat},mood:{value:0},motif:{value:0},shine:{value:rgb(accent)},pelt:{value:weather()}}
  const fur=skin('cat',accent,u),guard=skin('cat',accent,u,true)
  const stripe=(c,k)=>c.lerp(rgb(mark),.55*smooth(Math.sin(k),.35,.85))
  // Sitting, tail around the paws: round haunches, narrow chest.
  const seat=latitudes(16,18,(f,a)=>{
    const y=.01+.5*f,k=f<.5?1:Math.cos((f-.5)*Math.PI)**.5
    const r=Math.sin(Math.PI*Math.min(1,.14+.86*f))**.42*(f===0?0:1),w=.215-.095*f,d=.25-.115*f
    const c=rgb(base).lerp(rgb(pale),smooth(Math.cos(a),.45,.95)*smooth(f,.12,.4))
    if(Math.cos(a)<.5)stripe(c,f*21+.6*Math.sin(a*3))
    return [v(w*r*Math.sin(a),y,d*r*Math.cos(a)-.06+.13*f*f),c]
  })
  fluff(mesh(body,seat,fur),260,811+seed,(d,p)=>{d.set(p.x*.4,-1,-.1);return p.z>.13?.042:.034},guard)
  for(const s of [-1,1]){
    mesh(body,plump(7,10,.105,.13,.165,base,pale),fur,s*.15,.12,-.03)
    mesh(body,plump(6,8,.043,.17,.046,base,pale),fur,s*.062,.16,.155)
    mesh(body,knob,pale,s*.066,.026,.205,.053,.033,.07)
    for(const i of [-1,1])mesh(body,'bud',mark,s*.066+i*.016,.026,.273,.004,.017,.006)
  }
  const neck=joint(body,0,.47,.055)
  mesh(neck,band,collar,0,.015,0,.108,.1,.2).rotation.x=1.45
  mesh(neck,'bud',lit(0xffd884),0,-.02,.114,.027)
  const head=joint(neck,0,.11,.025),jaw=joint(head,0,-.045,.15)
  fluff(mesh(head,plump(13,18,.198,.166,.166,base,pale,(p,c)=>{
    const cheek=Math.exp(-(((p.y+.05)/.07)**2))
    p.x*=1+.12*cheek
    if(p.z<.06||p.y>.05)stripe(c,p.x*46)
    c.lerp(rgb(pale),.7*smooth(p.z,.08,.15)*(1-smooth(p.y,-.02,.06)))
  }),fur,0,.03,.01),260,977+seed,(d,p)=>{if(p.z>.09)return 0;d.set(p.x*1.4,-.6,-.4);return p.y<0?.05:.03},guard)
  for(const s of [-1,1]){
    mesh(jaw,knob,pale,s*.033,0,0,.05,.037,.04)
    for(let i=0;i<3;i++){
      const w=sweep([v(s*.05,-.004+.008*i,.03),v(s*.13,.002+.018*i,.022),v(s*.2,-.02+.03*i,-.01)],[.0022,.0018,.0007],1,3,3,()=>rgb(0xffffff))
      mesh(jaw,w,fur)
    }
  }
  mesh(jaw,'bud',0xf08a94,0,.026,.036,.021,.015,.016)
  mesh(jaw,'bud',0x71304a,0,-.031,.022,.024,.01,.02)
  const ears=[-1,1].map(s=>{
    const ear=joint(head,s*.118,.145,-.005)
    const shell=latitudes(6,10,(f,a)=>{
      const w=.078*(1-f)**.72*(f===0?1:1),front=smooth(Math.cos(a),.2,.8)
      const c=rgb(base).lerp(rgb(mark),.55*smooth(f,.5,1)).lerp(rgb(0xf6a3b0),front*(1-smooth(f,.62,.8)))
      return [v(w*Math.sin(a)+s*.03*f,.165*f-.02,w*.42*Math.cos(a)*(1-.75*front)-.012*f),c]
    })
    mesh(ear,flag(shell,strand,s<0?.25:.75),fur)
    return ear
  })
  const eyes=[-1,1].map(s=>gaze(head,s,.083,.043,.152,.78,...iris))
  // The tail lies round the side of the seat, with its tip hanging over.
  // Six short lengths are cut from one curve, so that it bends like a rope.
  const tails=[],lengths=6,lie=new T.CatmullRomCurve3([v(0,0,0),v(.16,-.005,-.03),v(.285,-.09,.09),v(.32,-.23,.2),v(.27,-.29,.33),v(.19,-.25,.4)])
  const girth=t=>.043-.013*t*t
  let at=joint(body,.09,.055,-.2)
  for(let i=0;i<lengths;i++){
    const from=lie.getPointAt(i/lengths),part=t=>lie.getPointAt(clamp((i+t)/lengths,0,1)).sub(from),to=part(1)
    const tone=t=>stripe(rgb(base),(i+t)*4.6).lerp(rgb(mark),.8*smooth((i+t)/lengths,.68,.9))
    // Each runs a little way into its neighbours, which hides the seams.
    mesh(at,sweep([part(-.16),part(.33),part(.67),part(1.16)],[girth(i/lengths),girth((i+.5)/lengths),girth((i+1)/lengths)],1,7,2,tone),fur)
    // A bead in every joint closes the bend.
    mesh(at,ballOf(to,girth((i+1)/lengths)*.985,tone(1)),fur)
    tails.push(at)
    if(i<lengths-1)at=joint(at,...to.toArray())
  }
  oneCloth(root,fur)
  batchRig(root)
  const hairs=[]
  queueRig(body,{height:.35,radius:1.1,hairs})
  const yaw=spring(7,.8),pitch=spring(7,.8),roll=spring(5,.6),crouch=spring(9,.62),perk=spring(12,.45),glance=spring(22,.85),swish=spring(5,.7)
  let fresh=true,flick=0,phase=seed
  return {root,hairs,
    sleep(){fresh=true},
    pose(t,dt,{turn,rise,near,scare,calm,pace}){
      const first=fresh;fresh=false
      const doze=1-Math.max(near,scare),breath=Math.sin(t*(1.5+1.6*scare)+seed)
      const purr=calm*.004*Math.sin(t*88)
      const low=crouch(.17*scare+.05*doze,dt,first)
      body.scale.set(1+.012*breath+.4*low,1+.014*breath-low,1+.012*breath+.4*low)
      body.position.x=purr
      neck.position.y=.47-.05*low
      // The eyes go first. The head follows, and tips over if it is unsure.
      const look=clamp(turn*(1-doze)+.35*doze*wander(t*.16,seed),-1.15,1.15)
      head.rotation.y=yaw(look*.9,dt,first)
      head.rotation.x=pitch(clamp(rise*(1-doze),-.55,.4)+.24*doze-.1*scare,dt,first)
      head.rotation.z=roll(.2*near*(1-scare)*smooth(wander(t*.24,seed+4),.2,.7)-.16*near*smooth(-wander(t*.24,seed+4),.3,.8)+.05*doze,dt,first)
      const x=glance(clamp((turn-head.rotation.y)*.06+.0035*wander(t*.8,seed+9),-.012,.012),dt,first)
      // A slow blink is how a cat says that you may stay.
      const beatAt=(t*.21+seed*.37)%1,slow=calm*(smooth(beatAt,.05,.16)-smooth(beatAt,.3,.42))
      const quick=Math.max(0,Math.sin(t*1.3+seed))**140,lid=clamp(1-.62*doze-.95*Math.max(slow,quick),.04,1.12)
      const shut=lid<.09&&slow>.5
      for(const {eye,look:iris,beam} of eyes){
        eye.scale.y=shut?.001:lid*(1+.12*scare)
        iris.position.set(x,clamp(-rise*.012,-.008,.01),0)
        beam.scale.setScalar(shut?1:.001)
      }
      const up=perk(near-1.3*scare,dt,first)
      ears.forEach((ear,i)=>{
        const s=i?1:-1,twitch=.34*Math.max(0,wander(t*.7,seed+20+7*i)-.7)/.3
        ear.rotation.z=-s*(.1+.12*doze+.75*Math.max(0,-up)+twitch*.5)
        ear.rotation.y=s*(.25-.3*clamp(up,0,1)+twitch)-.35*clamp(look*s,0,.6)*s
        ear.rotation.x=-.55*Math.max(0,-up)
      })
      lean.set(.03*breath,.02*Math.sin(t*1.9+seed),0,.2)
      phase+=dt*(1.1+3.4*Math.min(1,pace/8)*near+4*scare)
      const s=swish(.16+.3*near*(1-calm*.6)+.4*scare,dt,first)
      flick=Math.sin(phase)
      tails.forEach((tail,i)=>{
        // The wave runs outwards and grows, and the very tip flicks last.
        const k=i/(lengths-1)
        tail.rotation.y=s*Math.sin(phase-k*1.9)*(.1+.42*k)
        tail.rotation.x=s*(.05+.3*k)*Math.max(-.3,Math.sin(phase*.7-k*1.6))*.6
        tail.rotation.z=k>.7?s*.5*Math.max(0,Math.sin(phase-1.9)):0
      })
    }}
}
const ballOf=(c,r,tint)=>latitudes(4,7,(f,a)=>{
  const k=Math.sin(f*Math.PI)
  return [v(c.x+r*k*Math.sin(a),c.y-r*Math.cos(f*Math.PI),c.z+r*k*Math.cos(a)),tint.clone()]
})

export function strays(context){
  const {scene,solid}=context
  const all=seats.map((seat,i)=>{
    const y=elevation(seat.x,seat.z),high=furniture[seat.seat](context,seat.x,y,seat.z,seat.yaw)
    solid(seat.x,y,seat.z,.44,high+.6)
    staticShadow(scene,seat.x,y+.014,seat.z,1.6,1.5,.6)
    const pet=cat(scene,seat,i*4.7+1)
    pet.root.position.set(seat.x,y+high,seat.z);pet.root.rotation.y=seat.yaw
    pet.root.scale.setScalar(.88)
    return {pet,seat,there:presence(pet.root,{radius:.36,low:-.05,high:.82}),p:pet.root.position,near:0,scare:0,calm:0}
  })
  const manner={turn:0,rise:0,near:0,scare:0,calm:0,pace:0}
  return (t,dt,s,pace,quiet)=>{
    for(const c of all){
      const d=c.p.distanceTo(s.p),on=d<(c.pet.root.parent?41:38)
      showBranch(scene,c.pet.root,on)
      if(!on){c.pet.sleep();c.scare=0;continue}
      for(const hair of c.pet.hairs)hair.visible=d<11
      c.near=T.MathUtils.damp(c.near,1-smooth(d,8,12),3.2,dt)
      const alarm=smooth(pace,5,9)*(1-smooth(d,1.8,3.6))
      c.scare=alarm>c.scare?T.MathUtils.damp(c.scare,alarm,18,dt):Math.max(0,c.scare-dt*.55)
      c.calm=T.MathUtils.damp(c.calm,quiet>1.6&&d<5.5?1:0,1.6,dt)
      const facing=Math.atan2(s.p.x-c.p.x,s.p.z-c.p.z)
      manner.turn=clamp(angleDiff(c.seat.yaw,facing),-1.35,1.35)
      // Out of its sight it would rather stare ahead than strain its neck.
      if(Math.abs(angleDiff(c.seat.yaw,facing))>2.3)manner.turn*=.25
      manner.rise=clamp((c.p.y+.6-s.p.y-1.5)/Math.max(1,d),-.5,.5)
      manner.near=c.near;manner.scare=c.scare;manner.calm=c.calm;manner.pace=pace
      c.pet.pose(t,dt,manner)
      c.there(dt,s,c.p)
    }
  }
}
