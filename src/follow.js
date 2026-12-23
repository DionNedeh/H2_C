import * as T from 'three'
import {elevation} from './land.js'
import {v,damp} from './motion.js'
import {spring,wander} from './springs.js'
import {capsule,trail} from './tethers.js'
import {makeTail,links} from './tail.js'
import {bindHem,skinPart} from './coat.js'
export {makeTail,bindHem,skinPart}

const {smoothstep:smooth,clamp}=T.MathUtils

// His joints, found once by name after the whole rig is assembled.
function find(body){
  const named=name=>body.getObjectByName('Nyx '+name)
  return {chest:named('chest'),head:named('head'),legs:['right paw','left paw'].map(name=>{
    const paw=named(name)
    return [paw.parent.parent,paw.parent,paw]
  })}
}
// Something soft on a pivot. Its far end trails the place it ought to be, and
// the joint turns after it. The answer is a small turn in the parent's frame,
// with how far it is squashed along its own length in w.
function dangle({rate,drag,most,air=.012},gain=1){
  const lag=trail(rate,drag,air,most),at=v(),off=v(),turn=new T.Vector4()
  return (o,reach,parent,undo,dt,reset)=>{
    at.copy(reach).add(o.position).applyMatrix4(parent.matrixWorld)
    off.copy(lag(at,dt,reset)).applyQuaternion(undo)
    const l=reach.lengthSq()
    turn.w=off.dot(reach)/l
    off.crossVectors(reach,off).multiplyScalar(gain/l)
    turn.x=off.x;turn.y=off.y;turn.z=off.z
    return turn
  }
}
// An ear bends in three places: gristle at the root, and less and less of it
// up to a tip that flops.
function bindEar(ear){
  const root=new T.Bone(),bend=new T.Bone(),tip=new T.Bone()
  ear.add(root);root.add(bend);bend.add(tip)
  bend.position.y=.17;tip.position.y=.17
  ear.updateWorldMatrix(true,true)
  const skeleton=new T.Skeleton([root,bend,tip])
  for(const part of ear.children.filter(o=>o.isMesh))skinPart(ear,part,skeleton,(weights,i,y)=>{
    const a=smooth(y,.05,.25),b=smooth(y,.23,.45)
    weights.setXYZW(i,1-a,a-b,b,0)
  })
  return {ear,bend,tip}
}
// Everything loose on Nyx: ears, hair, coat and tail. The primary pose is set
// first and handed over in `cue`, together with the measured motion in `m`.
export function followThrough({tail,ears,locks,tails}){
  const body=tail.root.parent,roll=body.parent
  const bones=find(body)
  const solids=[capsule(.235,{far:.25,from:1,reach:.95}),capsule(.13,{far:.115,from:1,reach:.62}),capsule(.13,{far:.115,from:1,reach:.62}),
    capsule(.105,{far:.12,from:1,reach:.62}),capsule(.105,{far:.12,from:1,reach:.62}),capsule(.45,{from:2,reach:1})]
  const from=v(),to=v(),origin=v(),lean=new T.Quaternion(),upright=new T.Quaternion(),frame=new T.Quaternion(),air=v(),flow=v()
  const ground={x:0,z:0,y:0,dx:0,dz:0,real:0}
  const floor=(x,z)=>ground.y+(x-ground.x)*ground.dx+(z-ground.z)*ground.dz
  // He knows where the ground is when he turns over, and lifts his tail clear.
  // It comes down again after he has opened up, not while he does.
  let spare=0
  const clearance=(x,z)=>floor(x,z)+spare
  // The road under his tail, as a tilted plane. Indoors and on decks there is
  // no terrain to ask, so trust the paws: he stands on the floor he left. The
  // land under a room may cross its floor by chance, so it has to agree with
  // his paws for a moment before it counts as the ground.
  function survey(dt,m){
    const p=roll.parent.position
    if(m.floor!==undefined||m.aboard>.5){
      ground.y=m.floor??p.y;ground.x=p.x;ground.z=p.z;ground.dx=ground.dz=0
      return
    }
    const height=elevation(p.x,p.z)
    if(m.reset||m.grounded&&Math.abs(height-p.y)>=.004)ground.real=0
    if(m.grounded&&Math.abs(height-p.y)<.004)ground.real+=dt
    if(ground.real>.12){
      // He is never under it.
      ground.x=p.x;ground.z=p.z;ground.y=Math.min(height,p.y)
      ground.dx=(elevation(p.x+.8,p.z)-elevation(p.x-.8,p.z))/1.6
      ground.dz=(elevation(p.x,p.z+.8)-elevation(p.x,p.z-.8))/1.6
    }else{
      // Stepping off a deck leaves its boards above him, so the floor he
      // remembers sinks with him until he stands on another.
      ground.y=m.grounded||m.reset?p.y:Math.min(ground.y,p.y)
      ground.dx=ground.dz=0
    }
  }
  // Where his body is this frame, for whatever has to go round it.
  function pose(reset){
    body.updateWorldMatrix(true,false)
    const {chest,head,legs}=bones
    chest.parent.updateWorldMatrix(false,false);chest.updateWorldMatrix(false,false);head.updateWorldMatrix(false,false)
    solids[0].place(from.set(0,.7,0).applyMatrix4(body.matrixWorld),to.set(0,.3,0).applyMatrix4(chest.matrixWorld),reset)
    legs.forEach((leg,i)=>{
      for(const o of leg)o.updateWorldMatrix(false,false)
      const [hip,knee,paw]=leg
      from.setFromMatrixPosition(hip.matrixWorld);to.setFromMatrixPosition(knee.matrixWorld)
      solids[1+i].place(from,to,reset)
      from.setFromMatrixPosition(paw.matrixWorld)
      solids[3+i].place(to,from,reset)
    })
    from.set(0,.12,-.03).applyMatrix4(head.matrixWorld)
    solids[5].place(from,from,reset)
  }
  // Direct the tail: choose a silhouette for what he is doing, then add the
  // slow life and the quick remarks that pass along it. The chain decides how
  // it gets there.
  function swish(dt,t,m,{breath,working,listen,lookUp,attend,wag,hush,act}){
    const {run,pace,lean:sprint,fly,lift,glide,focus,skate,aboard,turn,follow,settle,push,brake,fold,spin,relax,reset}=m
    tail.start('idle')
    tail.toward('walk',run)
    tail.toward('run',run*smooth(pace,.25,.95))
    tail.toward('dash',sprint*Math.max(run,fly))
    tail.toward('aim',focus)
    tail.toward('surf',skate)
    tail.toward('roof',aboard)
    tail.toward(lift>0?'rise':'fall',fly*Math.min(1,Math.abs(lift)*1.5)*(1-glide))
    tail.toward('apex',fly*(1-Math.min(1,Math.abs(lift)*1.9))*(1-glide)*.9)
    tail.toward('glide',glide*Math.max(fly,.6))
    tail.toward('hush',hush)
    const ball=Math.max(fold,spin)
    tail.toward('ball',ball)
    const {climb,sideways}=tail,quiet=(1-hush)*(1-ball)
    // A lazy figure of eight at rest. Its size and its middle wander.
    const lazy=quiet*Math.max(.12,1-run-.7*fly-.8*skate-.6*focus)*(1-.45*listen)
    const wide=lazy*(.15+.07*wander(t*.21,4)),tall=lazy*(.085+.04*wander(t*.17,5)),drift=lazy*.11*wander(t*.33,6)
    // Once in a while the tip has an opinion of its own.
    const slot=Math.floor(t/2.9),chance=wander(slot,31),when=t-slot*2.9-.5-.7*Math.abs(wander(slot,32))
    const flick=lazy*(act?0:1)*(chance>-.25?1:0)*(.55+.45*Math.abs(chance))
    // It goes up on its toes with the rest of him when he stretches or yawns.
    reach=damp(reach,act==='stretch'||act==='yawn'||act==='breathe'?quiet:0,3.4,dt)
    // Steps travel down the brush. So does a happy wag, from the hips.
    const step=run*quiet*(.75+.25*pace),happy=wag*quiet
    for(let i=0;i<links;i++){
      const u=i/(links-1),late=t*1.16-u*2.5
      climb[i]+=tall*(.3+u)*Math.sin(2*late+.7)+.05*lazy*breath*(.4+u)
      sideways[i]+=wide*(.35+1.25*u)*Math.sin(late)+drift*(.5+u)
      const beat=when-.05*i
      if(flick&&i>3&&beat>0&&beat<1.1)
        sideways[i]-=flick*(u-.3)*1.35*Math.sin(beat*13.5)*Math.exp(-beat*4.6)*(chance>.2?1:-1)
      climb[i]+=step*(.17*Math.sin(m.phase-.3-u*3.6)*(.3+u)+.07*Math.sin(2*m.phase-.6-u*3.1))
      sideways[i]+=step*(.26*Math.sin(m.phase*.5-u*3)+.12*Math.sin(m.phase-1.4-u*3.4))*(.25+u)
      sideways[i]+=happy*(.46-.1*u)*Math.sin(t*13.6-u*2.3)
      climb[i]+=happy*(.16*Math.sin(2*(t*13.6-u*2.3))+.14)*(1-u)
      // Counter the lean of a turn with the root, and brake with all of it.
      sideways[i]+=.34*turn*(1-u)*(1-.6*skate)-.2*follow*u
      climb[i]+=.42*brake*(1-.3*u)-.2*push*(1-u)-.24*settle*(1-u)+.3*settle*u
      sideways[i]+=working*.16*Math.sin(t*4.2-u*2)+listen*.12*(u-.4)-lookUp*.2*u
      climb[i]+=lookUp*.5*u+listen*.2*u
      // Steer a glide like a kite's tail.
      sideways[i]+=glide*(.1*Math.sin(t*3.1-u*3.4)*(.4+u)+.26*turn*(u-.2))
      climb[i]+=glide*.08*Math.sin(t*4.3-u*3.9)+reach*(.34-.5*u+.05*Math.sin(t*19-u*4)*u)
    }
    tail.direct()
    // Leave the root on the pelvis but let the brush keep the horizon, except
    // in a somersault, where it goes round with him.
    roll.getWorldQuaternion(upright);body.getWorldQuaternion(lean)
    frame.slerpQuaternions(upright,lean,.3+.5*ball)
    tail.root.updateWorldMatrix(false,false)
    origin.setFromMatrixPosition(tail.root.matrixWorld)
    // He drags most of the air along with him. What is left streams through
    // the fur, and when he stops short it rolls on past and takes the tail.
    const {speed}=tail.chain
    if(reset)flow.set(0,0,0)
    flow.lerp(speed[0],1-Math.exp(-6*dt))
    air.set(.5*wander(t*.31,11),.12*wander(t*.43,12),.5*wander(t*.27,13)).addScaledVector(flow,.9)
    survey(dt,m)
    spare=reset?0:Math.max(.6*Math.min(1,1.7*ball),damp(spare,0,7,dt))
    puff=damp(puff,.05*Math.abs(settle)+.1*wag-.05*sprint+.02*breath*relax,10,dt)
    strands.reset=reset;strands.plump=plump;strands.tense=3600*ball+60*hush;strands.hold=.2+.8*ball
    tail.update(dt,t,origin,frame,strands)
    tail.glow.material.opacity=.435+.093*breath+.31*focus+.12*wag
  }
  // The skirts hang from the waist as cloth. Lean them only as far as intent
  // goes. Speed, knees, spins and landings move them by themselves.
  const cloth={reset:false,solids:null,floor,wind:air,stream:v(),core:v(),ripple:1},strands={reset:false,solids,floor:clearance,wind:air,plump:null,tense:0,hold:0}
  const brush=Array.from({length:4},()=>Object.assign(capsule(.1),{part:true}))
  const hips=capsule(.155),wraps=[hips,...solids.slice(1,5),...brush]
  // The air going past his hips. It takes a moment to seize the cloth, and
  // when he stops short it rolls on past him and carries the skirts along.
  const gusts=[spring(12,.55),spring(12,.7),spring(12,.55)],last=v()
  function blow(dt,reset){
    const {core,stream}=cloth
    from.set(0,.66,.01).applyMatrix4(body.matrixWorld)
    core.copy(from)
    if(reset)last.copy(core)
    to.subVectors(last,core).divideScalar(Math.max(dt,1e-4));last.copy(core)
    // From below he shelters them with his own legs.
    to.y*=.45
    stream.set(gusts[0](to.x,dt,reset),gusts[1](to.y,dt,reset),gusts[2](to.z,dt,reset))
  }
  function hang(dt,t,m){
    const {run,lean:sprint,fly,lift,skate,glide,settle,brake,spin,aboard,drive=m.push-m.brake,turn,follow,sweep,reset,pace}=m
    from.set(-.07,.66,.01).applyMatrix4(body.matrixWorld);to.set(.07,.66,.01).applyMatrix4(body.matrixWorld)
    hips.place(from,to,reset)
    for(let i=0;i<brush.length;i++){
      brush[i].r=.86*tail.width((i+.35)/links);brush[i].far=.86*tail.width((i+1)/links)
      brush[i].place(tail.chain.points[i],tail.chain.points[i+1],reset)
    }
    cloth.reset=reset;cloth.solids=wraps;cloth.ripple=1-.55*glide
    blow(dt,reset)
    for(let i=0;i<2;i++){
      const s=i*2-1,panel=tails[i]
      panel.swing.rotation.x=.03+.15*run*pace+.3*sprint+.2*fly+.2*aboard+.14*glide+.05*drive-.05*spin
      panel.swing.rotation.z=s*(.02+.05*fly*(1-lift)+.05*brake+.16*spin+.07*settle+.05*skate)+.05*follow
      panel.swing.rotation.y=-.04*turn
      panel.hem.rotation.x=.14*sprint+.05*run*pace+.06*sweep+.012*Math.sin(t*1.7+s)*(1-run)
      panel.hem.rotation.z=s*(.04*settle+.07*spin)+.012*Math.sin(t*1.3+2*s)*(1-run)
      panel.swing.parent.parent.updateWorldMatrix(false,false)
      panel.step(dt,t,cloth)
    }
  }
  let puff=0,reach=0
  const plump=u=>1+puff*Math.sin(Math.PI*Math.min(1,u*1.3))
  // The two ears are the same shape and never the same mind. Each has its own
  // spring for how far it lies back, how far out it leans and where it points.
  const pinnae=ears.map((ear,i)=>({...bindEar(ear),
    back:spring(i?19:16.5,i?.42:.47),out:spring(i?17:15,.46),aim:spring(i?15:18,.52),
    whip:dangle({rate:i?23:20,drag:.33,most:.13,air:.014}),flop:dangle({rate:i?13:14.5,drag:.24,most:.085,air:.01}),
    reach:v((i?1:-1)*.09,.5,-.07),top:v((i?1:-1)*.05,.3,-.05)}))
  const headTurn=new T.Quaternion(),undo=new T.Quaternion()
  function prick(dt,t,m,{drift,listen,lookUp,attend,perk,droop,act}){
    const {run,pace,lean,fly,lift,skate,aboard,glide,spin,brake,settle,turn,focus,reset}=m
    // Streamlined at speed, pinned in a fall, up again as soon as it is over.
    const flat=.1*run*pace+.42*lean+fly*(.16-.24*lift)+.27*skate+.22*aboard+.2*glide+.24*spin+.16*brake+.58*droop
    pinnae.forEach((p,i)=>{
      const s=i*2-1,{ear}=p
      // A sound here, a leaf there. They turn quickly, then hold.
      const pause=i?2.3:2.9,slot=Math.floor(t/pause+i*.4),guess=wander(slot,41+i),since=t/pause+i*.4-slot
      const scan=drift*(guess>-.1?guess*.62:0)*(1-smooth(since,.72,.8))
      const start=pause*(since-.3)
      const flick=drift*(wander(slot,51+i)>.18&&start>0?Math.sin(start*27)*Math.exp(-start*7.5):0)*(act?.4:1)
      const near=Math.max(0,s*attend),far=Math.max(0,-s*attend)
      const back=clamp(flat*(1+.12*s)-.13*perk+.14*lookUp-.05*scan+.03*s*turn-.1*listen*i,-.24,.92)
      const out=.05+.24*droop+.13*flat-.055*perk+(i?.3:.03)*listen+.1*Math.abs(scan)+.05*focus
      const aim=scan*s+near*.72+far*.2-.24*perk*(1-near)+.3*flat+(i?.42:0)*listen
      p.back(back,dt,reset);p.out(out,dt,reset);p.aim(aim,dt,reset)
      const whip=p.whip(ear,p.reach,bones.head,undo,dt,reset)
      ear.rotation.set(clamp(-p.back.value+whip.x-.3*flick-.1*Math.abs(whip.w),-1.1,.42),
        s*.19+s*clamp(p.aim.value,-.7,1)+.5*whip.y,
        clamp(-s*(p.out.value+.12*flick)+whip.z-s*.12*Math.max(0,-whip.w),-.8,.8))
      const long=1+clamp(.3*whip.w+.05*perk-.03*settle,-.09,.09)
      ear.scale.set(1/Math.sqrt(long),long,1/Math.sqrt(long))
      ear.updateWorldMatrix(false,false)
      const flop=p.flop(p.bend,p.top,ear,ear.getWorldQuaternion(headTurn).invert(),dt,reset)
      const fold=.34*droop+.1*lean+.06*fly+.05*Math.max(0,-lift)*fly
      p.bend.rotation.set(clamp(.55*flop.x-.4*fold-.14*flick,-.55,.4),0,clamp(.55*flop.z-s*.35*droop,-.5,.5))
      p.tip.rotation.set(clamp(.95*flop.x-.8*fold+.2*flick,-.75,.55),0,clamp(.95*flop.z-s*(.3*droop+.12*flick),-.65,.65))
    })
  }
  const tufts=locks.map((lock,i)=>({...lock,sway:dangle(lock),seed:i*7+61}))
  const lapels=tails.map((panel,i)=>({stand:panel.swing.parent.parent.userData.collar,
    flutter:dangle({rate:24,drag:.32,most:.022,air:.004}),reach:v((i?1:-1)*.2,.2,.02)}))
  for(const {stand} of lapels)if(stand&&bones.chest!==stand.parent){
    // The collar belongs to the ribs, like everything else above the belt.
    bones.chest.add(stand);stand.position.y-=bones.chest.position.y
  }
  // The watch chain hangs between two pins, so it can only swing out and back.
  const fob=tails.map(panel=>panel.swing.parent.parent.userData.fob).find(Boolean)
  const tick=dangle({rate:13,drag:.11,most:.03,air:.002}),below=v(0,-.09,0)
  function ruffle(dt,t,m){
    bones.head.getWorldQuaternion(undo).invert()
    for(const {root,reach,sway,seed} of tufts){
      const turn=sway(root,reach,bones.head,undo,dt,m.reset),calm=.012*(1+m.glide)
      root.rotation.set(turn.x+calm*wander(t*.7,seed),turn.y+calm*wander(t*.6,seed+1),turn.z+calm*wander(t*.8,seed+2))
      root.scale.setScalar(1+clamp(turn.w*.12,-.035,.035))
    }
    bones.chest.getWorldQuaternion(headTurn).invert()
    lapels.forEach(({stand,flutter,reach},i)=>{
      if(!stand)return
      const turn=flutter(stand,reach,bones.chest,headTurn,dt,m.reset),s=i*2-1
      stand.rotation.set(clamp(turn.x,-.12,.12),0,clamp(turn.z-s*(.025*m.fly*(1-m.lift)+.03*m.lean),-.13,.13))
    })
    if(!fob)return
    body.getWorldQuaternion(headTurn).invert()
    // It comes away from the waistcoat, and taps back against it.
    const turn=tick(fob,below,body,headTurn,dt,m.reset)
    fob.rotation.x=-Math.abs(clamp(turn.x,-.5,.5));fob.rotation.z=clamp(.35*turn.z,-.12,.12)
  }
  const quiet={breath:0,drift:0,working:0,listen:0,lookUp:0,attend:0,perk:0,droop:0,wag:0,hush:0,act:''},now={...quiet}
  // Everything he says about a frame, with what he leaves out at rest.
  function follow(dt,t,m,cue){
    for(const key in quiet)now[key]=cue[key]??quiet[key]
    pose(m.reset)
    ruffle(dt,t,m)
    prick(dt,t,m,now)
    swish(dt,t,m,now)
    hang(dt,t,m)
  }
  // For the tests, which ask the simulation itself rather than its shader.
  tail.root.userData.loose={chain:tail.chain,uniforms:tail.uniforms,panels:tails,solids,floor,ears,follow,cue:now}
  return Object.assign(follow,{tip:tail.tip})
}
