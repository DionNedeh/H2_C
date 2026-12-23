import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createNyx} from '../src/nyx.js'
import {createPlayer,v,damp,angleDiff,clamp} from '../src/motion.js'
import {strand,trail,capsule,clear} from '../src/tethers.js'
import {along,links} from '../src/tail.js'
import {visage,surface} from '../src/visage.js'

// Everything here hangs from Nyx and moves by itself. The checks look at the
// simulation, not at the shader, so they need no renderer.
const paint=new Proxy({},{get:(o,k)=>o[k]??(()=>paint)})
function paintOnly(t){
  const old=Object.getOwnPropertyDescriptor(globalThis,'document')
  t.after(()=>{if(old)Object.defineProperty(globalThis,'document',old);else delete globalThis.document})
  globalThis.document={createElement:()=>({getContext:()=>paint})}
}
// He stands, runs, turns on his heel, sprints, leaps, turns over in the air,
// lands and stops short. The floor is flat and he moves by the clock, so
// every frame rate sees the same five seconds.
function perform(rate,watch,until=5.6){
  const scene=new T.Group(),nyx=createNyx(scene),s=createPlayer(),dt=1/rate
  s.room={};s.p.set(0,0,0);s.vel.set(0,0,0);s.yaw=0;s.ground=true
  const head=nyx.root.getObjectByName('Nyx head'),{chain,uniforms,panels,solids,ears,cue}=nyx.root.getObjectByName('Nyx tail').userData.loose
  // Whatever happens at once happens on a sixth of a second, so that it falls
  // on a frame at every rate.
  const at=clock=>{
    const t=clock+1e-6,a=t-2.5,b=a-1/3
    const go=t<.5?0:t<2?7.8*Math.min(1,(t-.5)*5):t<11/3?7.8+4.7*Math.min(1,(t-2)*4):12.5*Math.max(0,1-(t-11/3)*4.6)
    const height=a<0||a>7/6?0:b<0?10.6*a-11.5*a*a:Math.max(0,2.2556+9.2*b-14.288*b*b)
    return {go,height,want:t<4/3?0:2.8,up:a>1e-5&&a<7/6,second:b>0,sprint:t>2&&t<11/3}
  }
  let old=at(0)
  for(let n=0;n<=until*rate;n++){
    const t=n*dt,now=at(t)
    s.yaw+=angleDiff(s.yaw,now.want)*(1-Math.exp(-20*dt))
    s.bank=damp(s.bank,clamp(angleDiff(s.yaw,now.want),-1,1),10,dt)
    s.sprint=damp(s.sprint,now.sprint?1:0,7,dt)
    s.impact=old.up&&!now.up?.8:damp(s.impact,0,10,dt)
    s.ground=!now.up;s.airJumped=now.up&&now.second
    const dir=v(Math.sin(s.yaw),0,Math.cos(s.yaw)),climb=(now.height-old.height)/dt
    s.vel.copy(dir).multiplyScalar(now.go);s.vel.y=now.up?climb:0
    s.p.addScaledVector(dir,now.go*dt);s.p.y=now.height
    const m=nyx.animate(dt,t,s)
    old=now
    watch({t,n,s,m,nyx,scene,head,chain,uniforms,panels,solids,ears,cue})
  }
  return nyx
}

test('the brush and the skirts keep their length and stay out of his body and the floor',t=>{
  paintOnly(t)
  const out=v(),dir=v(),last=v(),spot=v()
  // How far a point is inside a solid. Ask a copy, since `clear` moves it.
  const inside=(p,r,solid)=>clear(spot.copy(p),r,solid,out)
  let worst=0,frames=0,low=Infinity,sharp=0,wrapped=false,flared=0,calm=0,through=0
  perform(60,({t:time,m,chain,panels,solids,uniforms,nyx})=>{
    const {points,lengths,size}=chain
    frames++
    for(let i=0;i<links;i++){
      const p=points[i+1]
      assert.ok(Number.isFinite(p.x+p.y+p.z))
      dir.subVectors(p,points[i])
      assert.ok(Math.abs(dir.length()/lengths[i]-1)<1e-5,'link '+i+' stretched at '+time)
      dir.normalize()
      if(i)sharp=Math.max(sharp,Math.acos(Math.min(1,dir.dot(last))))
      last.copy(dir)
      low=Math.min(low,p.y-.5*size[i])
      for(const solid of solids)if(i>=solid.from)worst=Math.max(worst,inside(p,size[i]*solid.reach,solid))
    }
    // The curve through the joints never doubles back on itself.
    for(const {w} of uniforms.spine.value)assert.ok(w>.8&&w<1.25)
    for(const panel of panels)for(const cell of panel.cells){
      const {p,r,c}=cell
      if(!r)continue
      assert.ok(p.y>.02,'the hem sank into the floor at '+time)
      const above=panel.cells[(r-1)*panel.lines+c].p
      assert.ok(p.distanceTo(above)<cell.drop*1.0601,'the cloth tore at '+time)
      for(let k=1;k<5;k++)assert.ok(inside(p,0,solids[k])<.035,'a leg came through the coat at '+time)
      // Nor between two lines of the cloth, where it is easiest to miss.
      if(c<panel.lines-1){
        const middle=dir.addVectors(p,panel.cells[r*panel.lines+c+1].p).multiplyScalar(.5)
        for(let k=1;k<5;k++)through=Math.max(through,inside(middle,.02,solids[k]))
      }
      if(r===4&&m.fold>.9)flared=Math.max(flared,p.distanceTo(cell.want))
    }
    if(m.fold>.95){
      // In the ball the tip comes round under him instead of flying behind.
      const body=nyx.root.getObjectByName('Nyx pelvis'),tip=body.worldToLocal(points[links].clone())
      if(tip.z>-.75&&tip.y<.1)wrapped=true
    }
    if(time>5.2)calm=Math.max(calm,...panels.flatMap(panel=>panel.cells.map(cell=>cell.s.length())))
  })
  assert.ok(frames>330&&worst<.01,'the brush went '+worst+' into his body')
  assert.ok(low>-.005,'the brush went through the floor by '+low)
  assert.ok(sharp<1.2,'the brush broke at '+sharp)
  assert.ok(wrapped,'the brush did not go round with him')
  assert.ok(through<.03,'a leg stood '+through+' outside the coat')
  assert.ok(flared>.12,'the skirts never opened: '+flared)
  assert.ok(calm<.35,'the skirts never settled: '+calm)
})

test('the same dance looks the same at 144, 72, 36 and 20 frames a second',t=>{
  paintOnly(t)
  // Film his hips, ribs, head and legs once, then hang everything loose from
  // that film again at each rate. His steps come from the clock, and a frame
  // more or less before a leap would otherwise be a different leap.
  const film=[]
  let joints=null
  perform(144,({t:time,m,nyx,cue})=>{
    joints??=[...function*walk(o){if(!o.isMesh)yield o;for(const child of o.children)yield* walk(child)}(nyx.root)]
    film.push({time,m:{...m},cue:{...cue},at:joints.map(o=>[o.position.clone(),o.quaternion.clone(),o.scale.clone()])})
  },5.67)
  const replay=every=>{
    const nyx=createNyx(new T.Group()),marks=[]
    const {chain,panels,ears,follow}=nyx.root.getObjectByName('Nyx tail').userData.loose
    const own=[...function*walk(o){if(!o.isMesh)yield o;for(const child of o.children)yield* walk(child)}(nyx.root)]
    assert.equal(own.length,joints.length)
    for(let n=0;n<film.length;n+=every){
      const {time,m,cue,at}=film[n]
      own.forEach((o,i)=>{o.position.copy(at[i][0]);o.quaternion.copy(at[i][1]);o.scale.copy(at[i][2])})
      follow(every/144,time,m,cue)
      if(n%28)continue
      const hips=nyx.root.position
      marks.push([...[chain.points[5],chain.points[links],panels[0].cells.at(-1).p,panels[1].cells.at(-2).p].map(p=>p.clone().sub(hips)),v(...ears[0].rotation.toArray().slice(0,3))])
    }
    return marks
  }
  const fast=replay(1)
  // As a rule he looks the same to a few centimetres, and he always comes to
  // rest in the same place. The mean is wider for one reason: out of a
  // somersault the brush may unwind round either side of him.
  for(const [every,rule,mean] of [[2,.012,.07],[4,.03,.13],[7,.06,.18]]){
    const other=replay(every),off=other.flatMap((row,i)=>row.map((p,k)=>p.distanceTo(fast[i][k]))).sort((a,b)=>a-b)
    const middle=off[off.length>>1],all=off.reduce((a,b)=>a+b)/off.length,rate=Math.round(144/every)+' Hz: '
    assert.ok(middle<rule,rate+middle+' m apart as a rule')
    assert.ok(all<mean,rate+all+' m apart on average')
    other.at(-1).forEach((p,k)=>assert.ok(p.distanceTo(fast.at(-1)[k])<.02,rate+'part '+k+' came to rest '+p.distanceTo(fast.at(-1)[k])+' m away'))
  }
})

test('he settles into the same pose at 30, 60 and 144 frames a second',t=>{
  paintOnly(t)
  const rest=[30,60,144].map(rate=>{
    let last
    perform(rate,({s,chain,panels,ears})=>{
      last=[chain.points[5],chain.points[links],panels[0].cells.at(-1).p,panels[1].cells.at(-2).p].map(p=>p.clone().sub(s.p))
      last.push(v(...ears[0].rotation.toArray().slice(0,3)))
    },5.67)
    return last
  })
  for(const other of [rest[0],rest[2]])other.forEach((p,k)=>
    assert.ok(p.distanceTo(rest[1][k])<.06,'part '+k+' came to rest '+p.distanceTo(rest[1][k])+' m away'))
})

test('a strand led along a smooth path does not know the frame rate',()=>{
  const lengths=Array(8).fill(.18),turn=new T.Quaternion(),origin=v(),up=v(0,1,0),ends=[]
  for(const rate of [20,30,60,144]){
    const brush=strand(lengths,{firm:u=>120+500*(1-u)**2,calm:12,air:4,heavy:2,loose:.3,bend:.7})
    const soft=trail(15,.3,.012,.09),lag=v(),rows=[]
    for(let n=0;n<=3*rate;n++){
      const t=n/rate
      origin.set(1.2*Math.sin(2.1*t),.9+.1*Math.sin(5*t),2*t);turn.setFromAxisAngle(up,.8*Math.sin(1.7*t))
      brush.step(origin,turn,n?1/rate:0);lag.copy(soft(origin,1/rate,!n))
      if(n%rate===0)rows.push([brush.points[4].clone(),brush.points[8].clone(),lag.clone()])
    }
    ends.push(rows)
  }
  for(const rows of ends)rows.forEach((row,i)=>row.forEach((p,k)=>
    assert.ok(p.distanceTo(ends[2][i][k])<.03,'moved by '+p.distanceTo(ends[2][i][k]))))
})

test('a jump across the world or a long pause leaves nothing behind',t=>{
  paintOnly(t)
  const scene=new T.Group(),nyx=createNyx(scene),s=createPlayer()
  s.room={};s.p.set(0,0,0)
  const {chain,panels}=nyx.root.getObjectByName('Nyx tail').userData.loose
  const near=()=>{
    for(const p of chain.points)assert.ok(p.distanceTo(s.p)<3.2,'the brush was left behind')
    for(const panel of panels)for(const {p} of panel.cells)assert.ok(p.distanceTo(s.p)<1.9,'the coat was left behind')
  }
  for(let i=0;i<30;i++){s.vel.set(0,0,12);s.p.z+=.2;nyx.animate(1/60,i/60,s)}
  near()
  s.room=null;s.p.set(-180,40,220);s.ground=false
  nyx.animate(1/60,.6,s);near()
  // A tab that slept hands over one enormous frame.
  s.p.x+=.4;nyx.animate(4,4.6,s);near()
  for(let i=0;i<40;i++){s.p.y-=.05;nyx.animate(.05,5+i*.05,s);near()}
  assert.ok(chain.speed.every(p=>p.length()<30))
  // Two frames at the same instant are allowed, and change nothing.
  const tip=chain.points[links].clone()
  nyx.animate(0,7,s);assert.ok(chain.points[links].distanceTo(tip)<1e-6)
})

test('the deck he stepped off does not hold his tail up while he falls past it',t=>{
  paintOnly(t)
  const scene=new T.Group(),nyx=createNyx(scene),s=createPlayer(),dt=1/60
  // High over the land, so that the only floor he can know is the deck.
  s.room=null;s.p.set(0,40,0);s.vel.set(0,0,0);s.ground=true
  const {chain,floor}=nyx.root.getObjectByName('Nyx tail').userData.loose
  let steep=0,frames=0
  for(let n=0;n<200;n++){
    if(n===40){s.ground=false;s.luna.gliding=true;s.vel.set(0,-3.4,7)}
    if(n>=40)s.p.addScaledVector(s.vel,dt)
    nyx.animate(dt,n*dt,s)
    assert.ok(floor(s.p.x,s.p.z)<=s.p.y+1e-6,'the remembered floor is over his feet at frame '+n)
    if(n<110)continue
    frames++
    steep+=(chain.points[links].y-chain.points[0].y)/chain.lengths.reduce((a,b)=>a+b)
  }
  assert.ok(steep/frames<.6,'the brush stands '+steep/frames+' of its length above him in a glide')
})

test('the cross sections of the brush turn smoothly from the root to the tip',t=>{
  paintOnly(t)
  const at=v(),next=v(),a=new T.Matrix4(),b=new T.Matrix4(),x=v(),y=v()
  perform(30,({n,uniforms})=>{
    if(n%5)return
    const {spine,side}=uniforms
    along(spine.value,side.value,0,at,a)
    for(let i=1;i<=60;i++){
      along(spine.value,side.value,i/60,next,b)
      for(let k=0;k<3;k++)assert.ok(x.setFromMatrixColumn(a,k).dot(y.setFromMatrixColumn(b,k))>.86,'a kink at '+i/60)
      assert.ok(next.distanceTo(at)<.09)
      a.copy(b);at.copy(next)
    }
  },4)
})

test('every shader of his is put together from whole lines',t=>{
  paintOnly(t)
  // No driver here, so check what a driver would trip over first. Three puts
  // its own defines right after a prefix, and one that does not end its last
  // line takes the whole material with it. His eyes were lost that way once.
  const nyx=createNyx(new T.Group()),seen=new Set(),chunks={MeshLambertMaterial:'lambert',MeshStandardMaterial:'standard',MeshPhysicalMaterial:'physical',MeshBasicMaterial:'basic',MeshDepthMaterial:'depth'}
  let checked=0
  nyx.root.traverse(o=>{for(const m of [o.material,o.customDepthMaterial].flat()){
    const name=chunks[m?.type]
    if(!name||seen.has(m)||m.onBeforeCompile===T.Material.prototype.onBeforeCompile)continue
    seen.add(m)
    const {vertexShader,fragmentShader,uniforms}=T.ShaderLib[name],shader={vertexShader,fragmentShader,uniforms:{...uniforms}}
    m.onBeforeCompile(shader)
    for(const [part,plain] of [['vertexShader',vertexShader],['fragmentShader',fragmentShader]]){
      const text=shader[part]
      if(text===plain)continue
      checked++
      for(const line of text.split('\n'))assert.ok(!line.includes('#')||/^\s*(#|\/\/)/.test(line),o.name+' '+part+': '+line)
      assert.ok(text.startsWith('#')||/^[^#]*\n\s*#/.test(text),'the prefix of '+o.name+' runs into the next line')
      const count=c=>text.split(c).length
      assert.equal(count('{'),count('}'),o.name+' '+part)
      assert.equal(count('('),count(')'),o.name+' '+part)
      assert.ok(!/undefined|NaN|\[object/.test(text),o.name+' '+part)
      // Backwards edges are undefined, and some drivers do take offence.
      for(const [all,from,to] of text.matchAll(/smoothstep\(\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*,/g))assert.ok(+from<+to,o.name+' '+all)
    }
  }})
  assert.ok(checked>8,'only '+checked+' shaders seen')
  // What the eyes need from the chunks must really have been found there.
  const eyes=nyx.root.getObjectByName('Nyx eyes').material,shader={vertexShader:T.ShaderLib.lambert.vertexShader,fragmentShader:T.ShaderLib.lambert.fragmentShader,uniforms:{}}
  eyes.onBeforeCompile(shader)
  for(const name of ['eyeAt=','eyeView='])assert.ok(shader.vertexShader.includes(name),name)
  assert.ok(/texture2D\(iris/.test(shader.fragmentShader))
})

test('ears and eyelids keep within their reach and never move as a pair',t=>{
  paintOnly(t)
  let apart=0,frames=0
  const range=[v(9,9,9),v(-9,-9,-9)]
  perform(60,({ears,head})=>{
    const {lids,gaze}=head.userData.face,[a,b]=ears.map(ear=>ear.rotation)
    for(const {rotation:r} of ears){
      assert.ok(r.x>-1.11&&r.x<.43&&Math.abs(r.z)<.81&&Math.abs(r.y)<1.4)
      range[0].min(v(r.x,r.y,r.z));range[1].max(v(r.x,r.y,r.z))
    }
    apart+=Math.abs(a.x-b.x)+Math.abs(a.z+b.z);frames++
    for(const lid of lids)assert.ok(lid.x>=0&&lid.x<=1.3&&lid.y>=-1&&lid.y<=1.35)
    for(const look of gaze)assert.ok(Math.abs(look.x)<.042&&Math.abs(look.y)<.034&&look.z>=0&&look.z<=1)
  })
  assert.ok(range[1].x-range[0].x>.45,'the ears hardly moved')
  assert.ok(apart/frames>.05,'the ears are mirrored')
})

test('each cue moves the right part of his face',t=>{
  paintOnly(t)
  const still={focus:0,lean:0,fly:0,drift:0,turn:0,pose:0}
  const head=new T.Group(),expression=visage(head,()=>{}),{lids,gaze,mouth,sides,nose}=head.userData.face
  const voice=head.getObjectByName('Nyx voice'),gasp=head.getObjectByName('Nyx gasp'),smile=head.getObjectByName('Nyx smile')
  const [right,left]=sides
  let clock=0
  // Hold a cue until everything has settled, and read it between two blinks.
  const hold=cue=>{
    let open=[0,0]
    for(let i=0;i<150;i++){
      expression(1/60,clock+=1/60,{...still,...cue})
      if(i>110)open=open.map((x,k)=>Math.max(x,lids[k].x))
    }
    const line=smile.geometry.attributes.position,corner=i=>(line.getY(4*i+1)+line.getY(4*i+2))/2
    return {open,under:lids.map(l=>l.y),slant:lids.map(l=>l.z),look:gaze.map(g=>[g.x,g.y,g.z]),
      brow:[right,left].map(o=>-o.lift.rotation.x),knit:left.tilt.rotation.z,cheek:left.cheek.g.position.length(),
      corners:[corner(0),corner(34)],mouth:{...mouth},voice:voice.visible,gasp:gasp.visible,fan:left.whiskers.rotation.z}
  }
  const rest=hold({})
  assert.ok(!rest.voice&&!rest.gasp&&rest.open[0]>.7)
  const happy=hold({smile:.7})
  assert.ok(happy.corners[1]>rest.corners[1]+.012&&happy.corners[0]>rest.corners[0]+.005)
  assert.ok(happy.corners[1]-rest.corners[1]>1.15*(happy.corners[0]-rest.corners[0]),'a smile starts on one side')
  assert.ok(happy.under[1]<rest.under[1]-.3&&happy.cheek>rest.cheek+.006&&happy.fan>rest.fan+.05)
  assert.ok(!happy.voice&&!happy.gasp,'a small smile keeps his mouth closed')
  const awe=hold({wonder:1})
  assert.ok(awe.open[1]>rest.open[1]+.15&&awe.brow[0]>rest.brow[0]+.05&&awe.look[0][2]>rest.look[0][2]+.4)
  assert.ok(awe.gasp&&!awe.voice&&awe.mouth.round>.5,'he gasps without a word')
  // How far the open edge of a soft pad stands outside the skin around it.
  const bare=pad=>{
    const skin=pad.children.find(o=>o.isMesh&&!o.userData.fibres).geometry.attributes,p=v(),mid=v()
    let most=-1,swell=-1
    for(let i=0;i<skin.position.count;i++){
      p.fromBufferAttribute(skin.position,i).add(pad.position)
      // Measure across the skin, which is steep under the chin.
      const down=(surface(p.x,p.y+.004)-surface(p.x,p.y-.004))/.008,over=(surface(p.x+.004,p.y)-surface(p.x-.004,p.y))/.008
      const out=(p.z-surface(p.x,p.y))/Math.hypot(1,down,over)
      if(skin.uv.getY(i)>.999)most=Math.max(most,out);else swell=Math.max(swell,out)
    }
    return [most,swell]
  }
  const {chin}=head.userData.face,[rim,swell]=bare(chin)
  assert.ok(rim<.0005&&swell>.005,'his jaw drops '+swell+' and bares '+rim)
  const strain=hold({effort:1})
  assert.ok(strain.brow[1]<rest.brow[1]-.04&&strain.knit>rest.knit+.1&&strain.mouth.press>.8&&strain.open[1]<rest.open[1]-.12)
  assert.ok(strain.slant[0]>.5&&!strain.gasp)
  const tired=hold({sleepy:1})
  assert.ok(tired.open[0]<rest.open[0]-.35&&tired.open[0]>.05)
  const hurt=hold({wince:1})
  assert.ok(hurt.open[1]<.45&&hurt.under[1]<-.2&&hurt.cheek>rest.cheek+.008)
  for(const [cue,axis,sign] of [[{gazeX:1},0,1],[{gazeX:-1},0,-1],[{gazeY:1},1,1],[{gazeY:-1},1,-1]]){
    const {look}=hold(cue)
    for(let k=0;k<2;k++)assert.ok(sign*(look[k][axis]-rest.look[k][axis])>.012,'he did not look where he was told')
  }
  // Speech opens the voice at once and in more than one shape.
  const shapes=new Set()
  for(let i=0;i<120;i++){
    expression(1/60,clock+=1/60,{...still,syllable:.6})
    assert.ok(voice.visible&&!gasp.visible)
    shapes.add(Math.round(mouth.wide*25)+'/'+Math.round(mouth.round*6))
  }
  assert.ok(shapes.size>5,'he only knows one vowel')
  expression(1/60,clock+=1/60,still);assert.equal(voice.visible,false)
  // Half a minute at rest. Blinks come at uneven moments, one lid a little ahead.
  const blinks=[],twitch=[]
  let shut=false,odd=0
  for(let i=0;i<1800;i++){
    expression(1/60,clock+=1/60,{...still,drift:1})
    const down=lids[0].x<.25
    if(down&&!shut)blinks.push(clock)
    shut=down;odd=Math.max(odd,Math.abs(lids[0].x-lids[1].x));twitch.push(nose.position.y)
  }
  const gaps=blinks.slice(1).map((x,i)=>x-blinks[i])
  assert.ok(blinks.length>=6&&blinks.length<=20,blinks.length+' blinks')
  assert.ok(Math.max(...gaps)>1.6*Math.min(...gaps)&&odd>.05)
  assert.ok(Math.max(...twitch)-Math.min(...twitch)>.003,'his nose never moves')
})
