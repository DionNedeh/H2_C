import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createPlayer,v} from '../src/motion.js'
import {installVisits} from '../src/visits.js'
import {strideController} from '../src/stride.js'
import {allAddresses} from '../src/places.js'
import {brass,pearl,spot} from '../src/isles.js'
import {rail} from '../src/land.js'
import {soundscape,mood,echoOf,voiceOf} from '../src/sound.js'
import {voiceLimit,tapes} from '../src/mixer.js'
import {playBar,playLayers,layers,barLength,songLength,inScale} from '../src/score.js'
import {inKey,rewards,rung} from '../src/cues.js'
import {sing,moodOf,chatter} from '../src/speech.js'
import {names,recording,rootOf,sampleRate} from '../src/instruments.js'
import {loopNames,shotNames,spaceNames,texture,impulse,variety} from '../src/textures.js'

// A Web Audio device made of paper. It keeps the real rules: values must be
// finite, ramps may not touch zero, a source starts once, ends when its time
// is up and then says so. Every connection is written down.
function device(){
  const nodes=new Set(),running=new Set()
  const ctx={state:'running',currentTime:0,sampleRate:48000,peak:0,started:0,created:0,
    resume:async()=>{ctx.state='running'}}
  const finite=(...values)=>values.forEach(x=>assert.ok(Number.isFinite(x),'finite, not '+x))
  function param(initial){
    const events=[]
    let value=initial
    function add(event){
      finite(event.at,event.to)
      assert.ok(event.at>=0)
      events.push(event)
      if(events.length>60)settle(ctx.currentTime)
    }
    const from=(e,t,base)=>e.kind==='set'?e.to:e.to+(base-e.to)*Math.exp(-(t-e.at)/e.time)
    // Only forget what is already in the past.
    function settle(now){
      while(events.length>1&&events[1].at<=now){value=from(events[0],events[1].at,value);events.shift()}
    }
    const at=t=>{
      let x=value
      const due=events.filter(e=>e.at<=t).sort((a,b)=>a.at-b.at)
      due.forEach((e,i)=>{x=from(e,due[i+1]?.at??t,x)})
      return x
    }
    return {
      get value(){return at(ctx.currentTime)},set value(x){finite(x);value=x;events.length=0},
      setValueAtTime(to,t){add({kind:'set',to,at:t})},
      setTargetAtTime(to,t,time){finite(time);assert.ok(time>0);add({kind:'aim',to,at:t,time})},
      linearRampToValueAtTime(to,t){add({kind:'set',to,at:t})},
      exponentialRampToValueAtTime(to,t){assert.ok(to>0);add({kind:'set',to,at:t})},
      cancelScheduledValues(t){for(let i=events.length;i--;)if(events[i].at>=t)events.splice(i,1)}
    }
  }
  function node(kind,extra={}){
    const n={kind,to:new Set(),...extra,
      connect(next){assert.ok(next);n.to.add(next);nodes.add(n)},
      disconnect(next){if(next)n.to.delete(next);else{n.to.clear();nodes.delete(n)}}}
    ctx.created++
    return n
  }
  function source(kind,extra){
    const n=node(kind,{...extra,
      start(at=0,offset=0){
        finite(at,offset);assert.equal(n.at,undefined)
        n.at=Math.max(at,ctx.currentTime);running.add(n);ctx.started++
      },
      stop(at=0){finite(at);assert.ok(n.at!==undefined);n.end=Math.max(at,ctx.currentTime)}})
    return n
  }
  Object.assign(ctx,{destination:node('out'),
    createGain:()=>node('gain',{gain:param(1)}),
    createStereoPanner:()=>node('pan',{pan:param(0)}),
    createBiquadFilter:()=>node('filter',{frequency:param(350),Q:param(1),detune:param(0)}),
    createConvolver:()=>node('hall',{buffer:null}),
    createWaveShaper:()=>node('shape',{curve:null}),
    createDynamicsCompressor:()=>node('squash',Object.fromEntries(['threshold','knee','ratio','attack','release'].map(k=>[k,param(0)]))),
    createOscillator:()=>source('tone',{frequency:param(440),detune:param(0)}),
    createBufferSource:()=>source('tape',{buffer:null,playbackRate:param(1),detune:param(0)}),
    createBuffer(channels,length,rate){
      assert.ok(length>0)
      const data=Array.from({length:channels},()=>new Float32Array(length))
      return {duration:length/rate,length,getChannelData:i=>data[i]}
    }})
  ctx.advance=now=>{
    ctx.currentTime=now
    for(const n of running){
      const end=Math.min(n.end??Infinity,n.kind==='tape'&&!n.loop?n.at+n.buffer.duration/Math.max(.05,n.playbackRate.value):Infinity)
      if(end<=now){running.delete(n);n.onended?.()}
    }
    ctx.peak=Math.max(ctx.peak,running.size)
  }
  return Object.assign(ctx,{nodes,running})
}
// Recordings with nothing on them. Their length is all the mixer looks at.
const blank={ready:()=>true,want(){},step(){},drop(){},take:key=>[new Float32Array(key.startsWith('shot')?6400:48000)]}
const none=()=>({move:v(),aim:v(0,0,-1),sprint:false,slow:false,jump:false,up:false,catch:false,cast:false,
  hold:false,bend:0,cancel:false,reset:false,call:false,door:false,post:false,note:null,choice:null})

function stage(levels={music:65,effects:90,muted:false},library=blank){
  let audio,now=0
  const ctx=device(),s=createPlayer((kind,data)=>audio?.cue(kind,s,data)),visits=installVisits(s),stride=strideController()
  audio=soundscape(levels,(x,z)=>Math.sin(x+z),()=>ctx,library)
  const act=none()
  function run(seconds,fps=30,each){
    const end=now+seconds
    while(now<end-1e-9){
      now+=1/fps
      each?.(act,now)
      if(!s.frozen)visits.step(1/fps,act)
      act.jump=act.catch=false
      ctx.advance(now)
      audio.update(s,stride(1/fps,s),now*.3)
      assert.ok(audio.voices<=voiceLimit)
    }
  }
  return {ctx,s,visits,audio,levels,run,act}
}

test('an evening of everything leaves no node behind and never overfills the stage',()=>{
  const {ctx,s,visits,audio,run,act,levels}=stage()
  run(1);audio.unlock();run(.1)
  const at=(where,x,z)=>{const p=where?spot(where,x,z):{x,z};s.restore(p.x,p.z,0)}
  // Walk, sprint, jump, spin and turn on the garden stones.
  run(12,30,(k,t)=>{k.move.set(Math.sin(t*.8),0,Math.cos(t*1.3)).normalize();k.sprint=t%6>2;k.jump=t%1.4<.034;k.up=t%1.4<.8})
  act.move.set(0,0,0);act.sprint=false;act.up=false
  // Ride the first arc and glide down from it.
  s.unlocked=true;at(null,0,-4.7);act.catch=true
  run(8,30,k=>{k.up=!s.ride})
  act.up=false
  s.luna.gliding=true;run(2,30,()=>{s.luna.gliding=true});s.luna.gliding=false
  // A full visit with conversation and three steps of an order.
  visits.enter(allAddresses[3]);run(2)
  s.visits.dialog={target:'host',kind:'offer',line:s.room.story};run(4)
  s.visits.dialog=null
  for(const n of [1,2,3]){audio.cue('crafted',s,n);run(.6)}
  audio.cue('served',s,s.room);run(2)
  s.room=null
  for(const where of [brass,pearl]){at(where,2,14);run(9,30,(k,t)=>{k.move.set(Math.sin(t),0,-1).normalize();k.sprint=true})}
  act.move.set(0,0,0);act.sprint=false
  // The loop train, then the same train seen from the pier.
  s.frozen=true
  run(12,30,(_,t)=>{s.quest.trip={phase:'cruise'};s.p.copy(rail.getPointAt(t*.05%1))})
  s.quest.trip=null;s.quest.train=true;at(null,0,8)
  run(12,30,(_,t)=>{s.quest.engine=t*.053%1;s.quest.walking=true;s.quest.steps=t*4;s.quest.inn.set(4,-.4,9)})
  s.quest.walking=false
  // The end of the story.
  s.voyage.panel={kind:'finale',index:3,lines:[['Luna','a'],['Nyx','b'],['Pip','Just one?'],['Luna','Oh, Nyx. Look how many.']]}
  s.voyage.flare=9;audio.cue('aurora',s)
  run(9,30,()=>{s.voyage.flare=Math.max(0,s.voyage.flare-1/30)})
  s.voyage.panel=null;s.frozen=false
  run(30)
  assert.ok(ctx.started>1500,'a busy evening: '+ctx.started)
  assert.ok(ctx.peak<=voiceLimit)
  // Silence. Every voice bows out within a moment and unplugs itself.
  audio.pause(true)
  ctx.advance(ctx.currentTime+.08)
  assert.equal(ctx.running.size,0)
  assert.equal(audio.voices,0)
  const standing=[...ctx.nodes]
  assert.ok(standing.length<40,standing.length+' nodes stay')
  assert.ok(standing.every(n=>['gain','filter','squash','shape','hall'].includes(n.kind)),'only the desk stays plugged in')
  // The desk is the same one after another hour of play.
  audio.pause(false);run(20)
  assert.ok(ctx.running.size>0)
  levels.muted=true;audio.refresh()
  ctx.advance(ctx.currentTime+.08)
  assert.equal(ctx.running.size,0)
  assert.equal(ctx.nodes.size,standing.length)
})

test('standing still for minutes reaches a steady state',()=>{
  const {ctx,audio,run}=stage()
  audio.unlock();run(20,12)
  const early=ctx.nodes.size
  run(150,12)
  assert.ok(ctx.nodes.size<early+90,'live graph went from '+early+' to '+ctx.nodes.size)
  // Voices come from notes and birds. No frame may build nodes of its own.
  const before=ctx.created,frames=300
  run(frames/60,60)
  assert.ok((ctx.created-before)/frames<3.2,'nodes per frame: '+(ctx.created-before)/frames)
})

test('pause, mute and either slider bring the gains to rest and let them return',()=>{
  const {ctx,audio,run,levels}=stage()
  audio.unlock();run(5)
  const gate=[...ctx.nodes].find(n=>n.to.has(ctx.destination))
  assert.equal(gate.kind,'gain')
  assert.ok(gate.gain.value>.99)
  const fall=change=>{
    change();ctx.advance(ctx.currentTime+.25)
    assert.ok(gate.gain.value<1e-4,'gate at '+gate.gain.value)
    assert.equal(ctx.running.size,0)
  }
  fall(()=>audio.pause(true))
  const held=ctx.started
  run(1);audio.cue('complete',createPlayer());audio.sound(440)
  assert.equal(ctx.started,held)
  audio.pause(false);run(1)
  assert.ok(gate.gain.value>.99&&ctx.started>held)
  fall(()=>{levels.muted=true;audio.refresh()})
  levels.muted=false;audio.refresh();run(1)
  assert.ok(gate.gain.value>.99)
  // A slider at zero is silence for its half, not for the other.
  levels.effects=0;audio.refresh();ctx.advance(ctx.currentTime+.1)
  const music=ctx.started
  audio.cue('ride',createPlayer());audio.sound(440)
  assert.equal(ctx.started,music)
  run(3)
  assert.ok(ctx.started>music)
  levels.music=0;audio.refresh();ctx.advance(ctx.currentTime+.1)
  assert.equal(ctx.running.size,0)
  const silent=ctx.started
  run(3)
  assert.equal(ctx.started,silent)
})

test('a town that is frozen for a photograph falls silent while its music plays on',()=>{
  const {ctx,s,audio,run}=stage(),loops=()=>[...ctx.running].filter(n=>n.loop).length
  audio.unlock();run(8,30,k=>{k.move.set(0,0,-1);k.sprint=true})
  assert.ok(loops()>0,'the air rushes past')
  audio.pause(false,true);s.frozen=true;run(.5)
  assert.equal(loops(),0)
  const started=ctx.started;run(10)
  assert.ok(ctx.started>started+20,'the tune goes on');assert.equal(loops(),0)
  const before=ctx.started;audio.sound(1319,.09);assert.equal(ctx.started,before+1,'the shutter')
  audio.pause(false);s.frozen=false;run(2,30,k=>{k.move.set(0,0,-1);k.sprint=true})
  assert.ok(loops()>0)
})

test('every envelope closes before its source is cut',()=>{
  const {ctx,audio,s,run}=stage(),{createBufferSource,createOscillator}=ctx,open=[]
  for(const make of [createBufferSource,createOscillator]){
    const key=make===createBufferSource?'createBufferSource':'createOscillator'
    ctx[key]=()=>{const n=make();open.push(n);return n}
  }
  audio.unlock();run(2)
  let checked=0
  const watch=ctx.advance
  ctx.advance=now=>{
    for(const n of open)if(!n.done&&n.end<=now){
      n.done=true
      const amp=[...n.to].find(x=>x.kind==='gain')||[...[...n.to][0]?.to||[]].find(x=>x.kind==='gain')
      if(!amp)continue
      ctx.currentTime=n.end
      assert.ok(amp.gain.value<.001,n.kind+' cut at '+amp.gain.value)
      checked++
    }
    watch(now)
  }
  for(const kind of ['complete','ride','land','posted','airJump','served','learn','aurora']){s.impact=.9;audio.cue(kind,s,{best:9,post:{elapsed:3}});run(1.5)}
  audio.pause(true);ctx.advance(ctx.currentTime+.1)
  assert.ok(checked>90,'checked '+checked)
})

test('every event of the game has something to say, in any place and without a player',()=>{
  const files=['motion','journey','crossing','visits','voyage','post'].map(f=>readFileSync(new URL('../src/'+f+'.js',import.meta.url),'utf8')).join()
  const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8')
  const body=main.slice(main.indexOf('function event(kind'),main.indexOf('\n}',main.indexOf('function event(kind')))
  const kinds=new Set([...files.matchAll(/signal\('(\w+)'/g),...body.matchAll(/case '(\w+)'/g)].map(m=>m[1]))
  for(const kind of ['award','rank','summon','rescue','complete'])kinds.add(kind)
  assert.ok(kinds.size>23,kinds.size+' kinds')
  // Keys of a puzzle ring from the event itself, undecorated and exact.
  kinds.delete('note')
  const data={crafted:2,chime:1,posted:{best:20,post:{elapsed:12}},say:'Pip  ·  The whole garden is awake!',complete:'x',
    door:allAddresses[1],served:allAddresses[1],crossing:'Vesper',arrive:'Brasswick',place:'Moon Garden',hint:'Listen again'}
  const {ctx,audio,s,levels,run}=stage()
  levels.music=0
  audio.unlock();run(2)
  for(const kind of kinds)for(const where of ['garden','water','room']){
    s.room=where==='room'?allAddresses[1]:null
    if(where==='water')s.p.y=-.2
    const before=ctx.started
    audio.cue(kind,s,data[kind]);audio.update(s,{},0)
    assert.ok(ctx.started>before||kind==='place',kind+' in the '+where)
    ctx.advance(ctx.currentTime+20);s.p.y=.2
    // None of these may throw or start a bad note either.
    audio.cue(kind,undefined);audio.cue(kind,s,null)
    ctx.advance(ctx.currentTime+20)
  }
  audio.cue('no such thing',s,NaN);audio.sound(NaN);audio.sound(-4);audio.sound(440,NaN)
})

test('rewards stay in the key of the score, in range, and apart from one another',()=>{
  const shapes=new Set(),lines=[]
  const reward=rewards({grain(){},note:(name,n,delay,length,level,pan=0)=>{
    lines.push(name+n)
    assert.ok(names.includes(name),name)
    assert.ok(inScale(n),name+' '+n)
    assert.ok(n>=33&&n<=98&&delay>=0&&delay<4&&length>0&&length<4&&level>0&&level<.06&&Math.abs(pan)<=1)
  }})
  const kinds=['complete','posted','served','crafted','chime','ring','weave','learn','ride','summon','arrive','crossing',
    'aurora','memory','award','rank','door','place','hint','rescue','tick','greet','mooncall']
  for(const kind of kinds){
    lines.length=0
    assert.equal(reward(kind,kind==='door'?{}:1,40),true)
    assert.ok(lines.length,kind)
    shapes.add(lines.join())
  }
  assert.equal(shapes.size,kinds.length)
  assert.equal(reward('unknown',1,0),false)
  // The bells of the listening puzzles are already in tune. Leave them alone.
  for(const hz of [392,493.88,587.33,196,246.94,293.66])assert.equal(inKey(hz),hz)
  for(let i=0;i<12;i++)assert.ok(inScale(Math.round(69+12*Math.log2(inKey(392*2**(i/6))/440))))
  assert.ok(rung(5)-rung(0)===12&&rung(-5)===rung(0)-12)
})

test('the layers of the score fit the same bar as the melody and follow what Nyx does',()=>{
  const heard=new Set()
  for(const place of ['garden','brass','pearl','room','train'])for(let bar=0;bar<songLength*2;bar++){
    playLayers(bar,place,(name,n,at,duration,level,pan,layer)=>{
      heard.add(layer)
      assert.ok(names.includes(name)&&Number.isInteger(n)&&n>=33&&n<=93,name+n)
      assert.ok(at>=0&&at<barLength&&duration>0&&duration<3&&level>0&&level<.04&&Math.abs(pan)<=1)
    },'teahouse')
  }
  assert.deepEqual([...heard].sort(),[...layers].sort())
  // Four passes of the song and no two alike.
  const passes=[0,1,2,3].map(pass=>{
    const notes=[]
    for(let bar=0;bar<songLength;bar++)playBar(bar+pass*songLength,'garden',(...a)=>notes.push(a[0]+a[1]))
    return notes.join()
  })
  assert.equal(new Set(passes).size,4)
  const s=createPlayer();installVisits(s)
  const still=mood(s,{pace:0},{},0,false)
  assert.ok(layers.every(k=>still[k]===0))
  s.sprint=1
  assert.ok(mood(s,{pace:1},{}).pulse>.8)
  s.sprint=0;s.ride={}
  assert.equal(mood(s,{pace:0},{}).soar,1)
  s.ride=null;s.luna.nap=true
  assert.equal(mood(s,{pace:0},{}).dream,1)
  s.voyage.flare=5
  assert.equal(mood(s,{pace:0},{}).grand,1)
  assert.deepEqual([echoOf(s),echoOf(Object.assign(s,{room:{}}))],['garden','room'])
})

test('voices turn words into short tunes with a mood and a contour',()=>{
  const {ctx,audio,s,run,levels}=stage()
  assert.deepEqual([moodOf('Faster!'),moodOf('Can you hear it?'),moodOf('It is quiet…'),moodOf('The door is blue.')],['bright','curious','tender','plain'])
  for(const who of ['luna','nyx','owl','rabbit','cat','moth','otter','mouse']){
    const line=sing('Do you see how many there are? I counted every one of them, twice!',who,'Pip'),again=sing('Do you see how many there are? I counted every one of them, twice!',who,'Pip')
    assert.deepEqual(line,again)
    assert.ok(line.notes.length>1&&line.notes.length<=12&&line.length<4)
    for(const {at,n,vowel,hold,level} of line.notes){
      assert.ok(at>=0&&hold>0&&level>0&&level<.1&&Number.isInteger(n)&&n>40&&n<100&&'aeiou'.includes(vowel))
      rootOf(who+':'+(who==='nyx'?'m':vowel),n)
    }
  }
  const last=text=>sing(text,'luna').notes.at(-1).n-sing(text,'luna').notes.at(-2).n
  assert.ok(last('Is that the moon?')>0&&last('That is the moon.')<0)
  // One line at a time. A new one takes the floor from the last.
  const spoken=[],talk=chatter((name,n,at)=>spoken.push([name,at]))
  talk.say('The stars have come down to swim with us tonight.','luna',1)
  talk.step(1.2);talk.say('Yes.','nyx',1.3)
  const before=spoken.length
  for(let t=1.3;t<5;t+=.05)talk.step(t)
  assert.ok(before&&spoken.slice(before).length&&spoken.slice(before).every(([name])=>name==='nyx:m'))
  talk.say('',null,9);talk.say(undefined,'luna',9)
  // On stage: one line of Luna's is sung once, and again only when repeated.
  levels.music=0;audio.unlock();run(.5)
  const words=()=>[...ctx.nodes].filter(n=>n.kind==='tape').length
  s.luna.line='Look at the water!';s.luna.speaker='Luna';s.luna.voice=3;s.luna.age=0
  const quiet=words();run(.3)
  assert.ok(words()>quiet)
  assert.equal(voiceOf('Orla'),'owl');assert.equal(voiceOf('Pip'),'otter')
  for(const {host,guest} of allAddresses)assert.ok(voiceOf(host)&&voiceOf(guest),host+' and '+guest)
})

test('every instrument, loop and echo is drawn with clean, finite samples',()=>{
  const play=g=>{let r;do r=g.next();while(!r.done);return r.value}
  const sound=(label,data,limit)=>{
    let peak=0
    for(let i=0;i<data.length;i++){const a=Math.abs(data[i]);if(!(a<=limit))assert.fail(label+' reaches '+a+' at '+i);if(a>peak)peak=a}
    assert.ok(peak>.05,label+' is empty')
  }
  for(const name of names){
    const tape=play(recording(name,rootOf(name,67)))
    sound(name,tape,1.01)
    assert.ok(tape.length<=sampleRate*4.5)
    assert.ok(Math.abs(tape[tape.length-1])<.02,name+' ends in the air')
  }
  for(const who of ['luna:a','nyx:m','owl:o']){const tape=play(recording(who,rootOf(who,79)));sound(who,tape,1.01);assert.ok(Math.abs(tape.at(-1))<.02)}
  for(const name of shotNames){assert.ok(variety(name)>1);for(const side of play(texture(name,0)))sound(name,side,1.01)}
  for(const name of ['fire','ticking']){assert.ok(loopNames.includes(name));for(const side of play(texture(name,0))){sound(name,side,1.01);assert.ok(Math.abs(side[0]-side.at(-1))<.12)}}
  for(const side of play(impulse(spaceNames[2],8000)))sound('echo',side,1.2)
})

test('recordings are made in slices, once each, and finished on the spot when needed early',()=>{
  let t=0
  const library=tapes(()=>t+=.4)
  library.want('note celesta 79');library.want('note celesta 79');library.want('shot page 0')
  let frames=0
  while(!library.ready('shot page 0')&&frames<4000){library.step(1);frames++}
  assert.ok(library.ready('note celesta 79')&&frames>1&&frames<4000)
  const [tape]=library.take('note box 86')
  assert.ok(tape.length>1000&&library.ready('note box 86'))
  // An urgent one must not lose the work that was under way.
  library.want('note bell 67');library.step(.1)
  library.take('note tick 72')
  while(!library.ready('note bell 67')&&frames++<8000)library.step(1)
  assert.ok(library.take('note bell 67')[0].length>1000)
})
