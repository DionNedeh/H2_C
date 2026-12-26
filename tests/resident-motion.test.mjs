import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'

const paint=new Proxy({},{get:(o,k)=>o[k]??(()=>paint),set:(o,k,x)=>(o[k]=x,true)})
globalThis.document??={createElement:()=>({getContext:()=>paint})}
const {performer,footwork,speech,blinking,scenes,stroll,clearance,repertoire,at,straggler}=await import('../src/resident-motion.js')
const {persona,outfit,everybody,dyeing}=await import('../src/resident-cast.js')
const {resident,orderParcel}=await import('../src/citizens.js')
const {residents,ramblers,allAddresses}=await import('../src/places.js')
const {keepers}=await import('../src/almanac.js')
const close=(a,b,e,note)=>assert.ok(Math.abs(a-b)<=e,`${note??''} ${a} vs ${b}`)

test('every scene starts and ends at rest and never runs its keys backwards',()=>{
  for(const [name,{time,tracks}] of Object.entries(scenes)){
    assert.ok(time>1&&time<7,name)
    for(const [channel,keys] of tracks){
      assert.ok(channel>=0,name)
      assert.equal(keys[1],0,name);assert.equal(keys.at(-1),0,name);assert.equal(keys.at(-2),time,name)
      for(let i=2;i<keys.length;i+=2){
        assert.ok(keys[i]>=keys[i-2],`${name} channel ${channel} key ${i}`)
        assert.ok(Number.isFinite(keys[i+1])&&Math.abs(keys[i+1])<3.2,name)
      }
    }
  }
})

test('each trade has tricks of its own, and everyone knows how to say hello',()=>{
  const trades=['lamplighter','conductor','clockworks','bakery','library','inn','apothecary','teahouse','nursery']
  const own=trades.map(role=>repertoire('cat',role))
  for(const r of own.concat(['otter','cat','moth','owl','rabbit','mouse'].map(kind=>repertoire(kind,''))))
    for(const name of [r.hello,...r.acts,...r.common])assert.ok(scenes[name],name)
  assert.equal(new Set(own.map(r=>r.acts[0])).size>=7,true)
  assert.ok(own[0].acts.includes('peer'));assert.ok(own[1].acts.includes('whistle'));assert.ok(own[2].acts.includes('watch'))
  assert.ok(own[3].acts.includes('flour'));assert.ok(own[4].acts.includes('read'))
})

const quiet=()=>({distance:3,yaw:.4,pitch:0,talking:false,line:null,carry:false,pace:0,portrait:false,arrived:false,served:false,dance:false,quiet:false,clock:0})
function run(hz,seconds,see=quiet(),options={kind:'cat',role:'conductor',seed:4.2},each){
  const act=performer(options)
  let pose
  for(let i=0;i<=Math.round(seconds*hz);i++){
    see.clock=i/hz
    pose=act(i?1/hz:0,i/hz,see)
    each?.(pose,i/hz)
  }
  return pose
}
test('performers with different time steps keep independent poses',()=>{
  const make=()=>performer({kind:'cat',role:'conductor',seed:4.2})
  const isolated=make(),together=make(),other=make(),see=quiet()
  const frames=Array.from({length:120},(_,i)=>[1/60,1/60,1/30,1/144][i%4])
  let t=0
  const expected=frames.map(dt=>{
    see.clock=t+=dt
    return isolated(dt,t,see).x.slice()
  })
  t=0
  for(const [i,dt] of frames.entries()){
    other(1/40,i/40,{...see,clock:i/40,dance:true})
    see.clock=t+=dt
    assert.deepEqual(together(dt,t,see).x,expected[i])
  }
})

test('a performance looks the same on a slow screen and a fast one',()=>{
  const line='The inn is lost! I’ll sound the whistle once it’s safe in port.'
  for(const see of [quiet(),{...quiet(),talking:true,line}]){
    const a=run(144,2.5,{...see}),b=run(48,2.5,{...see})
    for(const name of ['raiseA','outA','bendA','nod','look','lean','rise','smile','tail'])close(a.x[at[name]],b.x[at[name]],.075,name)
    close(a.gazeX,b.gazeX,.08,'gaze')
  }
})

test('nobody ever stands completely still or leaves the range of a joint',()=>{
  for(const kind of ['otter','cat','moth','owl','rabbit','mouse']){
    let before=null,still=0,longest=0
    run(30,40,quiet(),{kind,seed:kind.length*1.7},pose=>{
      let change=0
      for(let i=0;i<pose.x.length;i++){
        assert.ok(Number.isFinite(pose.x[i])&&Math.abs(pose.x[i])<3.6,kind)
        if(before)change+=Math.abs(pose.x[i]-before[i])
      }
      if(before){still=change<.002?still+1:0;longest=Math.max(longest,still)}
      before=Float64Array.from(pose.x)
      assert.ok(Math.abs(pose.gazeX)<=.461&&Math.abs(pose.gazeY)<=.341)
    })
    assert.ok(longest<3,kind+' froze for '+longest+' frames')
  }
})

test('a visitor is greeted once, and the eyes get to him before the head does',()=>{
  const see={...quiet(),distance:14,yaw:0},act=performer({kind:'rabbit',seed:2.4})
  const hello=repertoire('rabbit','').hello,seen=[]
  let pose,eye=null,head=null,from
  for(let i=0;i<60*16;i++){
    const t=i/60
    if(t>7){see.distance=3.4;see.yaw=.8}
    pose=act(1/60,t,see)
    if(pose.acting!==seen.at(-1))seen.push(pose.acting)
    const turned=pose.x[at.look]+pose.x[at.twist]
    if(t<7)from=[turned+pose.gazeX,turned]
    if(t>=7&&eye===null&&turned+pose.gazeX>from[0]+.6*(.8-from[0]))eye=t
    if(t>=7&&head===null&&turned>from[1]+.6*(.8-from[1]))head=t
  }
  assert.equal(seen.filter(n=>n===hello).length,1)
  assert.ok(eye!==null&&head!==null&&eye<head-.04,`eyes ${eye}, head ${head}`)
})

test('lids follow an uneven beat and always open again',()=>{
  for(const seed of [0,1.3,7.7]){
    const starts=[]
    let shut=0,long=0
    for(let i=0;i<120*90;i++){
      const x=blinking(i/120,seed)
      assert.ok(x>=0&&x<=1)
      if(x>.9)shut++;else{if(shut)starts.push(i/120);shut=0}
      long=Math.max(long,shut)
    }
    assert.ok(starts.length>=22&&starts.length<=48,starts.length)
    assert.ok(long/120<.12)
    const gaps=starts.slice(1).map((t,i)=>t-starts[i])
    assert.ok(Math.max(...gaps)-Math.min(...gaps)>1.5)
  }
})

test('a mouth keeps time with the words and rests once they are said',()=>{
  const line='My fry remember every turn. Will you lead them?'
  const {syllables,phrases,time}=speech(line)
  assert.equal(phrases.length,2)
  assert.ok(phrases[1].asks&&!phrases[0].asks)
  assert.ok(syllables.length>=11&&syllables.length<=14,syllables.length)
  assert.ok(time>2&&time<5)
  for(let i=1;i<syllables.length;i++)assert.ok(syllables[i].start>=syllables[i-1].start+syllables[i-1].time-1e-9)
  const long=speech(line+' '+line)
  assert.ok(long.time>time*1.8)
  let moved=0,last=0,after=0
  run(60,time+2,{...quiet(),talking:true,portrait:true,line},{kind:'otter',seed:3},(pose,t)=>{
    if((pose.open>.35)!==(last>.35))moved++
    last=pose.open
    if(t>time+.4)after=Math.max(after,pose.open)
  })
  assert.ok(moved>=8,'mouth moved '+moved)
  assert.ok(after<.02)
  for(const empty of ['','…','42'])assert.ok(Number.isFinite(speech(empty).time))
})

// Walk a circle and note how far each paw slides while it carries weight.
function walk(hz,speed,radius=2.4){
  const step=footwork(),size=.87,slides=[],yaws=[]
  let phase=0,steps=0,side=0,worst=0,lift=0
  const old=[null,null]
  for(let i=0;i<hz*8;i++){
    phase+=speed/radius/hz
    const x=radius*Math.sin(phase),z=radius*Math.cos(phase),yaw=phase+Math.PI/2
    const gait=step(1/hz,x,z,yaw,size)
    if(gait.landed&&gait.landed!==side){steps++;side=gait.landed}
    if(i<hz)continue
    let up=0
    gait.feet.forEach((f,k)=>{
      if(f.swing>=0)up++
      if(f.swing<0&&old[k])worst=Math.max(worst,Math.hypot(f.wx-old[k][0],f.wz-old[k][1]))
      old[k]=f.swing<0?[f.wx,f.wz]:null
      lift=Math.max(lift,f.lift)
      assert.ok(Math.hypot(f.x,f.z)<.5,'a paw under the body')
    })
    assert.ok(up<2,'one paw always on the ground')
  }
  return {steps,worst,lift}
}
test('paws stay planted on a curve at any frame rate, one after the other',()=>{
  for(const hz of [30,60,144])for(const speed of [.5,.95]){
    const {steps,worst,lift}=walk(hz,speed)
    assert.ok(worst<.004,`${hz} Hz at ${speed}: slid ${worst}`)
    assert.ok(steps>14&&steps<56,`${steps} steps`)
    assert.ok(lift>.04)
  }
})

test('turning on the spot is a shuffle, and standing leaves both paws alone',()=>{
  const step=footwork()
  let moved=0
  for(let i=0;i<600;i++){
    const yaw=i<200?0:Math.min(2.4,(i-200)*.012)
    const {feet}=step(1/60,1,1,yaw,1)
    for(const f of feet){assert.ok(f.lift<.004);if(i<200)assert.ok(f.swing<0);if(f.swing>=0)moved++}
  }
  assert.ok(moved>10)
})

test('a tipped sole touches the ground at its lowest point',()=>{
  assert.equal(clearance(0),.104)
  for(const pitch of [-.5,-.2,.3,.7])assert.ok(clearance(pitch)>.09&&clearance(pitch)<.25)
})

test('a stroll keeps to its loop and its pace, and stops to look at things',()=>{
  const loop={x:-18,z:-51.54,a:3.6,b:.64,seed:.37}
  for(const hz of [30,120]){
    const walk=stroll(loop)
    let last=null,rests=0,resting=false,top=0
    for(let i=0;i<hz*60;i++){
      const p=walk(1/hz,false)
      close(((p.x-loop.x)/loop.a)**2+((p.z-loop.z)/loop.b)**2,1,1e-9,'on the loop')
      if(last)top=Math.max(top,Math.hypot(p.x-last[0],p.z-last[1])*hz)
      last=[p.x,p.z]
      if(p.resting&&!resting)rests++
      resting=p.resting
    }
    assert.ok(top>.7&&top<1.2,'pace '+top);assert.ok(rests>=3)
    const from={...walk(1/hz,true)}
    for(let i=0;i<hz*2;i++)walk(1/hz,true)
    const to={...walk(1/hz,true)}
    for(let i=0;i<hz;i++)walk(1/hz,true)
    close(walk.place.x,to.x,1e-3,'waits while it talks');assert.ok(Math.hypot(to.x-from.x,to.z-from.z)<.3)
  }
})

test('loose ends trail behind, stay within reach and settle',()=>{
  const lag=straggler(9,.35,.3),p=new T.Vector3()
  lag(0,p)
  let most=0
  for(let i=0;i<60;i++){p.x+=.05;most=Math.max(most,-lag(1/60,p).x)}
  assert.ok(most>.1&&most<=.3)
  for(let i=0;i<240;i++)lag(1/60,p)
  close(lag.lag.x,0,1e-3)
  p.x+=40
  close(lag(1/60,p).x,0,1e-9,'a jump is not a swing')
})

test('nobody in the three towns shares a costume',()=>{
  const names=[...residents(),...ramblers,...keepers].map(r=>r.name).concat(allAddresses.flatMap(r=>[r.host,r.guest]),'Pip','Cato','Nell')
  for(const name of new Set(names))assert.ok(everybody.includes(name),name+' has nothing of their own')
  const looks=[...new Set(names)].map(name=>JSON.stringify(persona(name)))
  assert.equal(new Set(looks).size,looks.length)
  assert.ok(outfit('Pipkin','rabbit','bakery',0).kit.includes('cloud'))
  assert.ok(outfit('Cato','cat','conductor',0).kit.some(k=>k==='whistle'))
})

test('a new coat keeps its blush and its shading',()=>{
  const base=[0x2b2549,0x6c6078,0xf6dacb],dye=dyeing('cat','ginger',base)
  const c=x=>new T.Color(x)
  const fur=dye(c(0x6c6078)),dark=dye(c(0x6c6078).multiplyScalar(.5))
  assert.ok(fur.r>fur.g*1.8&&fur.g>fur.b,'orange')
  assert.ok(dark.r<.85*fur.r&&dark.r>.35*fur.r)
  const cream=dye(c(0xf6dacb));close(cream.r,c(0xf6dacb).r,.05);close(cream.b,c(0xf6dacb).b,.08)
  const blush=dye(c(0xff4058));assert.ok(blush.r>blush.g*2.5&&blush.b>blush.g*.8)
  assert.equal(dyeing('cat','ash',base),null)
})

test('a new coat covers the roots as well as the tips',()=>{
  const base=[0x2b2549,0x6c6078,0xf6dacb],dye=dyeing('cat','ginger',base)
  for(const shade of [1,.7,.4]){
    const root=dye(new T.Color(0x2b2549).multiplyScalar(shade))
    assert.ok(root.r>root.b*2,`blue shows through at ${shade}`)
  }
})

const visitor=(x,z,more={})=>({p:new T.Vector3(x,0,z),quest:{stage:'x',inn:new T.Vector3(90,0,0)},...more})
test('a resident waves at Nyx, answers when spoken to and carries on with the work',()=>{
  const scene=new T.Group(),animate=resident(scene,'cat',0,0,0,1,{who:'Cato',role:'conductor'})
  const p=visitor(0,14),hand=animate.root.getObjectByName('arm-1'),mouth=animate.root.getObjectByName('smile')
  let high=0,spoke=0
  for(let i=0;i<60*12;i++){
    if(i===420)p.p.z=3
    if(i===620)p.heard={text:'Cato  ·  One loop of Vesper. Jump off wherever you like!'}
    animate(i/60,p,0,false)
    if(i>420&&i<620)high=Math.min(high,hand.rotation.x)
    if(i>620)spoke=Math.max(spoke,mouth.scale.y)
  }
  assert.ok(high<-1.8,'raised to '+high)
  assert.ok(spoke>.45,'opened to '+spoke)
  // Words meant for somebody else are none of Cato's business.
  p.heard={text:'Pip  ·  The fry still swim the very first road you showed them.'}
  let other=0
  for(let i=0;i<120;i++){animate(12.2+i/60,p,0,false);if(i>40)other=Math.max(other,mouth.scale.y)}
  assert.ok(other<.75)
})

test('delight when an order arrives, with the parcel held in both arms',()=>{
  const scene=new T.Group(),animate=resident(scene,'mouse',0,0,0,1,{who:'Fig',variant:1})
  const gift=orderParcel(animate.root,0),p=visitor(0,2,{room:{},portrait:false})
  for(let i=0;i<120;i++)animate(i/60,p,0,false)
  let hop=0
  for(let i=120;i<300;i++){
    animate(i/60,p,0,false,0,gift)
    hop=Math.max(hop,animate.root.getObjectByName('body').position.y)
  }
  assert.ok(hop>.1,'hopped '+hop)
  assert.equal(gift.parent.name,'body')
  close(animate.root.getObjectByName('arm1').rotation.z,.145,.02)
})

test('a paw held to the face touches the fur and never sinks into it',()=>{
  const palm=new T.Vector3(),m=new T.Matrix4()
  for(const [kind,who,role] of [['cat','Felix','clockworks'],['moth','Nell','nursery'],['rabbit','Biscuit','bakery']])
    for(const scene of ['specs','hush','sneeze','secret','scratch','taste']){
      const animate=resident(new T.Group(),kind,0,0,0,1,{who,role}),p=visitor(0,4,{room:{}})
      const part=name=>animate.root.getObjectByName(name)
      let deepest=9
      for(let i=0;i<150;i++){
        if(i===30)animate.perform(scene)
        animate(i/60,p,0,false)
        animate.root.updateMatrixWorld(true)
        palm.set(0,-.121,.056).applyMatrix4(part('fore-1').matrixWorld).applyMatrix4(m.copy(part('head').matrixWorld).invert())
        palm.y-=.03
        deepest=Math.min(deepest,Math.hypot(palm.x/.53,palm.y/.43,palm.z/.45))
      }
      assert.ok(deepest>.94,`${kind} ${scene} ${deepest}`)
    }
})

test('whatever is being read is held level, whatever the arm is doing',()=>{
  for(const [kind,who,role,scene] of [['owl','Folio','library','read'],['cat','Felix','clockworks','watch']]){
    const animate=resident(new T.Group(),kind,0,0,0,1,{who,role}),p=visitor(0,4,{room:{}}),up=new T.Vector3()
    let seen=0
    for(let i=0;i<170;i++){
      if(i===20)animate.perform(scene)
      animate(i/60,p,0,false)
      const tool=animate.root.getObjectByName('toolB')
      if(tool.scale.x<.5)continue
      animate.root.updateMatrixWorld(true)
      up.set(0,1,0).transformDirection(tool.matrixWorld)
      assert.ok(up.y>.85,`${who} tips it to ${up.y}`);seen++
    }
    assert.ok(seen>40,who+' puts it to use')
  }
})

test('people who pass the festival stop, dance to its tempo and then walk on',async()=>{
  const {citizens}=await import('../src/citizens.js')
  const {berths}=await import('../src/journey.js')
  const updates=[],scene=new T.Group(),locals=residents()
  citizens({scene,updates,put(){},glow(){}})
  const s=visitor(0,60,{quest:{stage:'open',berth:0,inn:new T.Vector3(90,0,0)},visits:{locals,speaking:null}})
  const camera=new T.PerspectiveCamera(),before=new T.Vector3()
  const near=locals.findIndex(r=>r.name==='Dandy')
  let still=0,moved=0
  for(let i=1;i<60*24;i++){
    for(const update of updates)update(i/60,camera,s)
    const {p}=locals[near]
    if(i>120)p.distanceTo(before)<.0004?still++:moved++
    before.copy(p)
  }
  assert.ok(locals[near].p.distanceTo(berths[0].p)<20)
  assert.ok(still>60*8,'danced for '+still/60);assert.ok(moved>60*3,'walked for '+moved/60)
})
