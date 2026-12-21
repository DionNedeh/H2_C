import test from 'node:test'
import assert from 'node:assert/strict'
import {createPlayer} from '../src/motion.js'
import {installVisits} from '../src/visits.js'
import {strideController} from '../src/stride.js'
import {playBar,barLength} from '../src/score.js'
import {soundscape,soundSettings,arrangement} from '../src/sound.js'
import {foley} from '../src/foley.js'

test('five arrangements share one clock and keep both passes inside the playable range',()=>{
  const s=createPlayer(),places=new Set(),parts=new Set()
  for(const state of [{last:0},{last:7},{last:10},{room:{}},{room:null,quest:{trip:{}}}]){
    const place=arrangement(Object.assign(s,state))
    places.add(place)
    const voices=new Set()
    for(let bar=0;bar<64;bar++){
      playBar(bar,place,(name,n,at,duration,gain,pan)=>{
        voices.add(name)
        assert.ok(n>=33&&n<=93&&Number.isInteger(n))
        assert.ok(at>=0&&at<barLength&&duration>0&&duration<3)
        assert.ok(gain>0&&gain<.04&&Math.abs(pan)<=1)
      })
    }
    parts.add([...voices].sort().join())
  }
  assert.deepEqual([...places],['garden','brass','pearl','room','train'])
  assert.equal(parts.size,5)
})

// Exercise the scheduler without creating a device, a browser or a timer.
function session(){
  const s=createPlayer()
  installVisits(s)
  const m=strideController()(1/60,s)
  const levels={music:65,effects:90,muted:false},sources=[]
  const param={setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){},setTargetAtTime(){}}
  const node=()=>({connect(){},gain:{...param},frequency:param,detune:param,pan:{},Q:{}})
  const source=()=>({...node(),setPeriodicWave(){},start(at){this.at=at;sources.push(this)},stop(end){this.end=end}})
  const ctx={state:'running',currentTime:0,createGain:node,createStereoPanner:node,
    createPeriodicWave:()=>({}),createBuffer:()=>({getChannelData:()=>new Float32Array(1)}),
    createOscillator:source,createBufferSource:source,createBiquadFilter:node}
  const audio=soundscape(levels,()=>-1,()=>ctx)
  function update(now){ctx.currentTime=now;audio.update(s,m)}
  return {s,audio,sources,levels,update}
}

test('the score waits for interaction, skips missed bars and cancels queued notes on pause or mute',()=>{
  const {audio,sources,levels,update}=session()
  update(0)
  assert.equal(sources.length,0)
  levels.effects=0
  audio.unlock();update(.1)
  const first=sources.length
  assert.ok(first>3&&sources.every(o=>o.at<=.28))
  update(.12)
  assert.equal(sources.length,first)
  update(.73)
  assert.ok(sources.length>first)
  assert.ok(sources.slice(first).every(o=>o.at>=.73&&o.at<=.91))
  const scheduled=sources.length
  update(40)
  assert.ok(sources.length<=scheduled+16)
  assert.ok(sources.slice(scheduled).every(o=>o.at>=40&&o.at<=40.18))
  levels.effects=90;audio.refresh()
  audio.sound(440,.5,1)
  audio.pause(true)
  assert.ok(sources.every(o=>o.end<40.1))
  const count=sources.length
  audio.sound(440);update(41)
  assert.equal(sources.length,count)
  audio.pause(false);update(42)
  assert.ok(sources.length>count)
  levels.muted=true;audio.refresh()
  assert.ok(sources.every(o=>o.end<42.1))
  const muted=sources.length
  update(43);audio.cue('ride');audio.sound(440)
  assert.equal(sources.length,muted)
})

test('the pier, shell, escapement and shop instruments leave only gameplay cues audible',()=>{
  const {s,audio,sources,levels,update}=session()
  audio.unlock();update(0)
  audio.cue('airJump',s)
  s.quest.stage='music'
  update(.1)
  assert.ok(sources.length>0&&sources.every(o=>o.end<.2))
  const count=sources.length
  audio.sound(392,1)
  assert.equal(sources.length,count+1)
  s.quest.stage='open'
  s.voyage.panel={kind:'song'};update(4)
  s.voyage.panel={kind:'beats'};update(8)
  s.voyage.panel=null
  s.visits.dialog={kind:'time'};update(12)
  s.visits.dialog={kind:'trace'};update(16)
  assert.equal(sources.length,count+1)
  s.visits.dialog=null
  levels.effects=0;audio.refresh();update(20)
  const withMusic=sources.length
  assert.ok(withMusic>count+1)
  audio.sound(392,1)
  assert.equal(sources.length,withMusic)
  levels.music=0;levels.effects=90;audio.refresh()
  audio.sound(392,1);update(21)
  assert.equal(sources.length,withMusic+1)
})

test('steps use new paw contacts, change in shallow water and stay quiet against a wall',()=>{
  const s=createPlayer(),sample=strideController(),dt=1/60
  const brushes=[],world=foley({brush:hz=>brushes.push(hz),sound(){}},()=>-1)
  for(let i=0;i<180;i++){
    if(i<60||i>=120)s.p.z-=dt*3.25
    if(i===120)s.p.y=-.24
    world.update(s,sample(dt,s),i*dt,1)
    if(i===59)assert.ok(brushes.length>=2&&brushes.every(hz=>hz===1520))
    if(i===74)brushes.length=0
    if(i===119)assert.equal(brushes.length,0)
  }
  assert.ok(brushes.length>=2&&brushes.every(hz=>hz===2400))
})

test('mix preferences are independent of progress and tolerate missing audio or storage',()=>{
  const entries=new Map(),storage=()=>({getItem:key=>entries.get(key),setItem:(k,v)=>entries.set(k,v)})
  const prefs=soundSettings(storage)
  Object.assign(prefs.levels,{music:0,effects:76,muted:true})
  prefs.save()
  assert.deepEqual(soundSettings(storage).levels,prefs.levels)
  assert.equal(entries.size,1)
  const unavailable=()=>{throw Error('unavailable')}
  const fallback=soundSettings(unavailable)
  fallback.save()
  const audio=soundscape(fallback.levels,()=>-1,unavailable)
  audio.unlock();audio.update();audio.sound(392)
})

test('incremental scheduling retains every absolute attack across a bar',()=>{
  const {audio,levels,sources,update}=session(),expected=[]
  levels.effects=0
  playBar(0,'garden',(name,n,delay)=>{
    const at=.012+delay
    expected.push(at)
    if(name==='bow')expected.push(at+.038)
    if(name==='harp')expected.push(at+.142)
  })
  audio.unlock()
  for(let i=0;i<119;i++){
    update(i/60)
    assert.ok(sources.every(o=>o.at<=i/60+.18))
  }
  const chronological=(a,b)=>a-b
  assert.deepEqual(sources.map(o=>o.at).sort(chronological),expected.sort(chronological))
})
