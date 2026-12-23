import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createNyx} from '../src/nyx.js'
import {createPlayer,v,forward} from '../src/motion.js'
import {installVisits} from '../src/visits.js'

// Nyx in short scenes of ordinary play, moved by the game's own physics. The
// checks follow single threads of his coat, the tip of his brush and his paws
// from frame to frame, so they see what an eye sees: which way the cloth
// blows, and whether anything jumps.
const paint=new Proxy({},{get:(o,k)=>o[k]??(()=>paint)})
globalThis.document={createElement:()=>({getContext:()=>paint})}
const nyx=createNyx(new T.Group()),find=name=>nyx.root.getObjectByName(name)
const {panels,chain,floor}=find('Nyx tail').userData.loose
const pelvis=find('Nyx pelvis'),head=find('Nyx head')
const paws=['right','left'].map(side=>find(`Nyx ${side} paw`)),toe=v(0,-.078,.185)
const hem=panels.flatMap(p=>p.cells.slice(16)),tip=chain.points.at(-1)

function player(){const s=createPlayer(),visits=installVisits(s);s.luna.look=v(1.1,1.7,-.2);return {s,visits}}
// Physics run at 60 Hz here, with one picture for each step.
function play(seconds,keys,watch=()=>{},setup){
  const away=player().s;away.room={};nyx.animate(1/60,0,away)
  const {s,visits}=player();setup?.(s,visits)
  for(let n=0;n<seconds*60;n++){
    const t=n/60
    visits.step(1/60,{move:v(),aim:v(0,0,-1),bend:0,...keys(t,s,n,visits)})
    const m=nyx.animate(1/60,t,s)
    nyx.root.updateMatrixWorld(true)
    watch({t:t+1/60,n,s,m})
  }
}
// How far the threads of the hem hang behind the waist, along his travel.
const local=v(),flow=v()
const behind=s=>{
  flow.copy(s.vel).setY(0).normalize()
  return hem.map((cell,i)=>local.copy(panels[i>>2].cells[i&3].p).sub(cell.p).dot(flow))
}
const mean=a=>a.reduce((x,y)=>x+y,0)/a.length
// The longest way any of these points goes from one picture to the next,
// beside the way he goes himself.
function strides(points){
  const old=points.map(()=>v()),now=v();let ready=false,most=0
  return {see(s){
    points.forEach((at,i)=>{
      now.copy(at()).sub(s.p)
      if(ready)most=Math.max(most,now.distanceTo(old[i]))
      old[i].copy(now)
    })
    ready=true
  },get most(){return most}}
}
const threads=hem.map(cell=>()=>cell.p),paw=paws.map(p=>()=>p.localToWorld(toe.clone()))
const ahead=v(0,0,-1),within=(t,a,b)=>t>=a&&t<b

test('the wind of travel streams the skirt behind him, higher the faster he goes',()=>{
  const seen=[false,true].map(sprint=>{
    const back=[],high=[];let front=-9
    play(2.4,()=>({move:ahead,sprint}),({t,s})=>{
      if(t<1.2)return
      const far=behind(s);back.push(mean(far));front=Math.max(front,-Math.min(...far))
      high.push(mean(hem.map(c=>c.p.y-s.p.y)))
    })
    return {back:mean(back),high:mean(high),front}
  }),[run,sprint]=seen
  assert.ok(run.back>.3,`at a run the hem hung only ${run.back} m behind the waist`)
  assert.ok(sprint.back>.42,`at a sprint only ${sprint.back} m`)
  assert.ok(sprint.high>run.high+.08,'the sprint did not lift the skirt')
  // Not one thread may fly out ahead of the waist it hangs from. A front edge
  // carried on by the fold above it once did, by 39 cm in every stride.
  for(const {front} of seen)assert.ok(front<.08,`a thread hung ${front} m ahead of him`)
})

test('on a ride the skirt lifts and streams, whichever way the koi turns',()=>{
  const back=[],high=[]
  play(2.6,(t,s,n)=>{s.unlocked=true;if(n<1)s.restore(-.5,-4.2,0);return {catch:n===45}},({s})=>{
    if(!s.ride||s.vel.length()<9)return
    back.push(mean(behind(s)));high.push(mean(hem.map(c=>c.p.y))-pelvis.getWorldPosition(local).y)
  })
  assert.ok(back.length>60,'he never got his ride')
  assert.ok(mean(back)>.15,`the hem trailed only ${mean(back)} m`)
  assert.ok(mean(high)>.5,'the skirt hung down')
})

test('when he stops the skirt swings past him and comes to rest',()=>{
  const lead=[];let still=0
  play(3.4,t=>({move:t<1.4?ahead:v(),sprint:true}),({t})=>{
    // He runs along -z, so ahead of the waist is a smaller z.
    if(t>1.3)lead.push(mean(hem.map((c,i)=>panels[i>>2].cells[i&3].p.z-c.p.z)))
    if(t>3)still=Math.max(still,...hem.map(c=>c.s.length()))
  })
  const rest=lead.at(-1)
  assert.ok(lead[0]<-.4&&Math.max(...lead)>rest+.08,`from ${lead[0]} to ${Math.max(...lead)}, at rest ${rest}`)
  assert.ok(still<.2,`the hem still moved at ${still} m/s`)
})

test('a fall lifts the skirt and a glide fills it',()=>{
  let still=0,lift=0;const glide=[],height=s=>mean(hem.map(c=>c.p.y-s.p.y))
  play(1.3,(t,s,n)=>{if(n===30){s.p.y+=9;s.ground=false}return {}},({t,s})=>{
    if(t<.4)still=height(s)
    if(t>.6&&!s.ground)lift=Math.max(lift,height(s))
  })
  play(3,(t,s,n)=>{s.luna.memories.add(0);return {move:ahead,jump:n===30,up:within(t,.5,3)}},({s,m})=>{
    if(m.glide>.9)glide.push(height(s))
  })
  assert.ok(lift>still+.5,`it rose from ${still} to ${lift} m`)
  assert.ok(glide.length>20&&mean(glide)>still+.1&&mean(glide)<lift)
})

const scenes={
  'a turn on his heel':[2.6,t=>({move:t<.3?v():t<1.1?ahead:t<1.9?v(0,0,1):v(1,0,0)})],
  'a reversal at a sprint':[2.9,t=>({sprint:true,move:t<1.3?ahead:t<1.5?v():t<2.4?v(1,0,0):v(-1,0,0)})],
  'a run with two jumps':[2.4,(t,s,n)=>({move:ahead,jump:n===48||n===110,up:t<1.2})],
  'a ride and the leap from it':[3,(t,s,n)=>{s.unlocked=true;if(n<1)s.restore(-.5,-4.2,0);return {catch:n===45,jump:n===95,move:t>1.6?v(1,0,0):v()}}]
}
for(const name in scenes)test(`nothing on him jumps in ${name}`,()=>{
  const cloth=strides(threads),brush=strides([()=>tip]),feet=strides(paw)
  play(...scenes[name],({s})=>{cloth.see(s);brush.see(s);feet.see(s)})
  assert.ok(cloth.most<.45,`the hem went ${cloth.most} m in a frame`)
  assert.ok(brush.most<1,`the tip of the brush went ${brush.most} m in a frame`)
  assert.ok(feet.most<.4,`a paw went ${feet.most} m in a frame`)
})

test('a rescue over two metres brings him back with cloth and brush at rest',()=>{
  const cloth=strides(threads),brush=strides([()=>tip])
  let most=0
  play(2,(t,s,n)=>{
    if(n===66){s.p.x+=1.8;s.p.z+=1.2;s.vel.set(0,0,0);s.yaw=Math.PI}
    return {move:t<1.05?ahead:v(),sprint:true}
  },({t,s})=>{
    if(t<1.11)return
    cloth.see(s);brush.see(s)
    // Later on he eases into standing, and the coat with him.
    if(t<1.17)most=Math.max(most,...hem.map(c=>c.s.length()),chain.speed.at(-1).length())
  })
  assert.ok(cloth.most<.06&&brush.most<.06,`hem ${cloth.most} m, brush ${brush.most} m in a frame`)
  assert.ok(most<1,`cloth or brush at ${most} m/s after it`)
})

test('after a deep landing the brush droops to the floor, stays above it and rises',()=>{
  const high=[];let low=9,face=9,landed=0
  play(2.9,(t,s,n)=>{if(n===1){s.p.y+=7;s.ground=false}return {}},({t,s})=>{
    if(s.ground&&t>.3)landed||=t
    chain.points.forEach((p,i)=>{
      if(!i)return
      low=Math.min(low,p.y-floor(p.x,p.z))
      face=Math.min(face,head.worldToLocal(local.copy(p)).sub(flow.set(0,.13,-.04)).length())
    })
    if(landed)high.push([t-landed,tip.y-floor(tip.x,tip.z)])
  })
  const at=(a,b)=>high.filter(([t])=>t>=a&&t<b).map(([,y])=>y)
  assert.ok(landed,'he never came down')
  assert.ok(Math.min(...at(0,.5))<.3,`the tip only sank to ${Math.min(...at(0,.5))} m`)
  assert.ok(Math.min(...at(1.6,2.2))>.9,'it did not rise again')
  assert.ok(low>.05,`a link lay ${low} m over the floor`)
  assert.ok(face>.3,`a link came within ${face} m of the middle of his head`)
})

test('at a sprint the leg drives out straight and the paw comes home in one arc',()=>{
  const [,ankle]=paws,knee=ankle.parent,hip=knee.parent,H=v(),K=v(),A=v(),feet=strides(paw)
  let was=false,reach=0,before=0,off=[],air=0,n=0
  play(2.6,()=>({move:ahead,sprint:true}),({t,s,m})=>{
    if(t<1.3)return
    feet.see(s)
    hip.getWorldPosition(H);knee.getWorldPosition(K);ankle.getWorldPosition(A)
    reach=A.distanceTo(H)/(H.distanceTo(K)+K.distanceTo(A))
    const down=m.feet[1].down
    if(was&&!down)off.push(before)
    was=down;before=reach;n++;if(!down&&!m.feet[0].down)air++
  })
  assert.ok(off.length>1&&mean(off)>.89,`the leg let go at ${mean(off)} of its length`)
  assert.ok(air/n>.5&&air/n<.8,`both paws were up for ${air/n} of the stride`)
  assert.ok(feet.most<.24,`a paw went ${feet.most} m in a frame`)
})

test('lamplight cannot bleach the tip of his brush',()=>{
  const {material}=find('Nyx tail').children[0]
  const shader={uniforms:{},vertexShader:T.ShaderLib.physical.vertexShader,fragmentShader:T.ShaderLib.physical.fragmentShader}
  material.onBeforeCompile(shader)
  const code=shader.fragmentShader,from=code.indexOf('{',code.lastIndexOf('outgoingLight=max(outgoingLight,vec3(0.))')-20)
  const block=code.slice(from,code.indexOf('#include <opaque_fragment>'))
  assert.ok(from>0&&block.includes('outgoingLight.g'))
  // The same few lines of GLSL, read as JavaScript.
  const run=new Function('light','max','min','exp','mix','smoothstep',block.replaceAll('float ','let ')
    .replace('outgoingLight=max(outgoingLight,vec3(0.))','for(const k in light)light[k]=max(light[k],0)')
    .replace(/outgoingLight\*=([^;]+);/,'{const by=$1;for(const k in light)light[k]*=by}')
    .replaceAll('outgoingLight','light')+'return light')
  const lit=(r,g,b)=>run({r,g,b},Math.max,Math.min,Math.exp,(a,b,t)=>a+(b-a)*t,(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)})
  assert.deepEqual(lit(.4,.05,.5),{r:.4,g:.05,b:.5})
  for(const power of [1,3,20]){
    const {r,g,b}=lit(1.1*power,.9*power,1.2*power)
    assert.ok(Math.max(r,b)<=1.13&&g<.56*Math.max(r,b)&&r>g&&b>g,`${r} ${g} ${b}`)
  }
  // A thin hair can come out below zero, which must not turn into a blaze.
  const {r,g,b}=lit(-.2,-.1,-.3)
  assert.ok(r===0&&g===0&&b===0)
})
