import {playBar,barLength} from './score.js'
import {foley} from './foley.js'
import {brass,pearl,cityOf} from './isles.js'

// Harmonic weights, attack time and fraction of the note held before release.
// The box has a short inharmonic tine and the bowed notes a second, slightly
// sharp string. Keep the puzzle bells on their original pure frequencies.
const voices={
  sine:[null,.014,0],
  felt:[[1,.31,.08,.056,.018],.012,.026],
  harp:[[1,.22,.17,.043,.025,.02],.009,.055],
  box:[[1,.11,.043,.08],.005,.03],
  glass:[[1,.16,.023,.018,.03],.018,.07],
  flute:[[1,.09,.16,.03,.018],.094,.66],
  bow:[[1,.72,.39,.23,.086,.04],.43,.56]
}
const pitch=n=>440*2**((n-69)/12)
const preferenceKey='nyx.borrowedSky.sound.v1'
export const defaultLevels={muted:false,music:65,effects:90}
export function soundSettings(storage){
  const levels={...defaultLevels}
  try{
    const saved=JSON.parse(storage().getItem(preferenceKey))
    if(saved?.muted===true)levels.muted=true
    for(const key of ['music','effects']){
      const n=saved?.[key]
      if(Number.isInteger(n)&&n>=0&&n<=100)levels[key]=n
    }
  }catch{} // The offline game also runs with storage disabled.
  return {levels,save(){try{storage().setItem(preferenceKey,JSON.stringify(levels))}catch{}}}
}

function mixer(ctx){
  const music=ctx.createGain(),effects=ctx.createGain(),scenery=ctx.createGain()
  const waves={},playing=new Map()
  for(const bus of [music,effects,scenery]){
    bus.gain.value=0
    bus.connect(ctx.destination)
  }
  for(const [name,[harmonics]] of Object.entries(voices)){
    if(harmonics){
      const weights=Float32Array.of(0,...harmonics)
      waves[name]=ctx.createPeriodicWave(new Float32Array(weights.length),weights)
    }
  }
  // Reuse one short strip of noise. Each brush, splash and gust takes a
  // different section and sweeps its own band of frequencies through it.
  const noise=ctx.createBuffer(1,48000,24000)
  const samples=noise.getChannelData(0)
  for(let i=0;i<samples.length;i++)samples[i]=(Math.random()*2-1)*.7
  function envelope(bus,source,node,at,duration,level,pan,attack,hold=0,offset=0){
    const amp=ctx.createGain(),g=amp.gain,end=at+duration
    const peak=at+Math.min(attack,duration*.35)
    g.setValueAtTime(0,at)
    g.linearRampToValueAtTime(level,peak)
    if(hold)g.linearRampToValueAtTime(level*.76,peak+(end-peak)*hold)
    g.exponentialRampToValueAtTime(.00001,end)
    node.connect(amp)
    if(pan){
      const stereo=ctx.createStereoPanner()
      stereo.pan.value=pan
      amp.connect(stereo);stereo.connect(bus)
    }else amp.connect(bus)
    playing.set(source,bus)
    source.onended=()=>playing.delete(source)
    if(node===source)source.start(at)
    else source.start(at,offset)
    source.stop(end+.008)
  }
  function tone(bus,name,hz,at,duration,level,pan,endHz=hz){
    const o=ctx.createOscillator()
    if(waves[name])o.setPeriodicWave(waves[name])
    o.frequency.setValueAtTime(hz,at)
    if(endHz!==hz)o.frequency.exponentialRampToValueAtTime(endHz,at+duration*.72)
    if(name==='flute'){
      o.detune.setValueAtTime(-7,at)
      o.detune.linearRampToValueAtTime(0,at+.09)
      for(let i=1;i*.104<duration;i++)
        o.detune.linearRampToValueAtTime(i%2?5:-5,at+i*.104+.07)
    }
    const [,attack,hold]=voices[name]
    envelope(bus,o,o,at,duration,level,pan,attack,hold)
  }
  function brush(from,to,duration,level,delay=0,pan=0,attack=.009){
    const at=ctx.currentTime+delay
    const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter()
    source.buffer=noise
    filter.type='bandpass';filter.Q.value=.84
    filter.frequency.setValueAtTime(from,at)
    filter.frequency.exponentialRampToValueAtTime(to,at+duration*.8)
    source.connect(filter)
    envelope(scenery,source,filter,at,duration,level,pan,attack,.08,Math.random()*(2-duration))
  }
  const chime=bus=>(hz,duration=.32,delay=0,level=.044,pan=0,endHz=hz)=>
    tone(bus,'sine',hz,ctx.currentTime+delay,duration,level,pan,endHz)
  // Keep the arrangement fixed for the bar but allocate voices only
  // as their start times enter the scheduling window.
  const pending=[]
  function queue(name,hz,at,duration,level,pan){
    pending.push({name,hz,at,duration,level,pan})
  }
  function schedule(now){
    let count=0
    for(const note of pending){
      const {name,hz,at,duration,level,pan}=note
      if(at>now+.18)pending[count++]=note
      else if(at>=now)tone(music,name,hz,at,duration,level,pan)
    }
    pending.length=count
  }
  function bar(index,place,when){
    playBar(index,place,(name,n,delay,duration,level,pan)=>{
      const hz=pitch(n),at=when+delay
      queue(name,hz,at,duration,level,pan)
      if(name==='bow')queue(name,hz*1.003,at+.038,duration,.42*level,-pan)
      if(name==='harp')queue('sine',hz*1.002,at+.142,duration*.89,.17*level,-.48)
      if(name==='box'||name==='glass')queue('sine',hz*2.013,at,duration*.41,.19*level,pan)
    })
  }
  // Cancel queued notes too. A quick unmute must never replay a fanfare
  // or a phrase that was waiting for its turn when the game paused.
  function volume(bus,level){
    if(bus===music&&!level)pending.length=0
    bus.gain.setTargetAtTime(level,ctx.currentTime,level===0 ? .012 : .085)
    if(level===0)for(const [node,target] of playing){
      if(target===bus){
        node.stop(ctx.currentTime+.065)
        playing.delete(node)
      }
    }
  }
  return {music,effects,scenery,bar,schedule,sound:chime(effects),foley:{sound:chime(scenery),brush},volume}
}

export function arrangement(s){
  if(s.room)return 'room'
  if(s.quest.trip)return 'train'
  const city=cityOf(s.last)
  return city===brass?'brass':city===pearl?'pearl':'garden'
}
function musicLevel(s){
  const panel=s.voyage.panel?.kind,dialog=s.visits.dialog?.kind
  if(s.quest.stage==='music'||panel==='song'||panel==='beats'||dialog==='time'||dialog==='trace')return 0
  if(s.voyage.flare>0||s.luna.voice>0||panel||dialog||s.visits.speaking)return .36
  return 1
}

// Run on the Web Audio clock. Schedule one bar at a time just ahead of
// the downbeat. A stalled frame never produces a backlog of missed bars.
export function soundscape(levels,roadAt,create=()=>new AudioContext()){
  let ctx,mix,world,paused=false,failed=false
  let music=-1,effects=-1,scenery=-1,duck=1,index=0,next=0,celebrating=0
  function refresh(){
    if(!ctx)return
    const quiet=paused||levels.muted
    const score=quiet?0:duck*levels.music/100,fx=quiet?0:levels.effects/100
    if(score!==music){
      mix.volume(mix.music,music=score)
      if(!score){
        if(next>ctx.currentTime+barLength)index--
        next=0
      }
    }
    if(fx!==effects)mix.volume(mix.effects,effects=fx)
    // Musical puzzles get an uncluttered channel even if a bird call
    // or a distant clock was already scheduled before the first bell.
    const ambient=duck===0?0:fx
    if(ambient!==scenery){
      mix.volume(mix.scenery,scenery=ambient)
      if(!ambient)world.resetAmbience()
    }
  }
  function unlock(){
    if(failed||levels.muted)return
    if(!ctx){
      try{
        ctx=create()
        mix=mixer(ctx)
        world=foley(mix.foley,roadAt)
        refresh()
      }catch{
        ctx=null;failed=true
        return
      }
    }
    if(ctx.state==='suspended'||ctx.state==='interrupted')ctx.resume().catch(()=>{})
  }
  function audible(){return effects>0&&ctx?.state==='running'}
  function sound(...args){if(audible())mix.sound(...args)}
  function cue(kind,s){
    if(!audible())return
    if(kind==='complete'||kind==='posted'||kind==='served'||kind==='summon'||kind==='arrive')
      celebrating=ctx.currentTime+1.7
    if(scenery>0)world.cue(kind,s,ctx.currentTime)
  }
  function pause(value){
    paused=value
    refresh()
  }
  function update(s,stride){
    if(!ctx||ctx.state!=='running'||paused||levels.muted)return
    const now=ctx.currentTime,level=musicLevel(s)*(now<celebrating ? .32 : 1)
    if(duck!==level){duck=level;refresh()}
    if(music>0&&next<=now+.18){
      next=Math.max(now+.012,next)
      mix.bar(index++,arrangement(s),next)
      next+=barLength
    }
    if(music>0)mix.schedule(now)
    if(scenery>0)world.update(s,stride,now,level)
  }
  return {unlock,refresh,pause,sound,cue,update,
    get suspended(){return ctx?.state==='suspended'||ctx?.state==='interrupted'}}
}
