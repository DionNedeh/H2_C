import {recording,rootOf,sampleRate,noiseStrip} from './instruments.js'
import {texture,impulse,echo,variety} from './textures.js'

// Recordings are made ahead of time in small slices, a millisecond or so per
// frame. Anything still missing when it is needed is finished on the spot.
export function tapes(clock=()=>performance.now()){
  const ready=new Map(),queue=[]
  let work=null,current=''
  function begin(key){
    const [kind,name,detail]=key.split(' ')
    if(kind==='note')return recording(name,+detail)
    if(kind==='echo')return impulse(name,+detail)
    return texture(name,+detail||0)
  }
  function finish(value){
    ready.set(current,Array.isArray(value)?value:[value])
    work=null;current=''
  }
  const known=key=>ready.has(key)||current===key||queue.includes(key)
  return {
    ready:key=>ready.has(key),
    want(key){if(!known(key))queue.push(key)},
    step(budget=1.2){
      const stop=clock()+budget
      while(work||queue.length){
        if(!work){
          current=queue.shift()
          if(ready.has(current)){current='';continue}
          work=begin(current)
        }
        const {done,value}=work.next()
        if(done)finish(value)
        if(clock()>=stop)return
      }
    },
    take(key){
      if(!ready.has(key)){
        if(current!==key){
          // Leave the slice that is under way for later. This one is urgent.
          if(work)queue.unshift(current)
          work=begin(current=key)
        }
        for(let slice;work;)if((slice=work.next()).done)finish(slice.value)
      }
      return ready.get(key)
    },
    // The browser keeps a copy of its own. No need to hold on to two.
    drop(key){ready.set(key,null)}
  }
}

// The browser allows many more, but the ear does not. When the stage is full
// the least important voice leaves, with a fade too short to notice.
export const voiceLimit=48
const crowded=38
// How long each instrument takes to let go, as a time constant.
const release={bow:.085,pad:.15,choir:.16,flute:.045,reed:.04,squeeze:.05}
const {min,max,random}=Math
const finite=Number.isFinite

export function mixer(ctx,library=tapes()){
  const make=(kind,...args)=>ctx['create'+kind]?.(...args)
  // An odd device can leave out a node. Join up whatever exists.
  const chain=(...nodes)=>nodes.filter(Boolean).reduce((a,b)=>(a.connect(b),b))
  const gain=(value=1)=>{const g=make('Gain');g.gain.value=value;return g}
  const glide=(param,value,time,at=ctx.currentTime)=>{if(param&&finite(value))param.setTargetAtTime(value,at,time)}
  const filter=(type,hz,q=.5)=>{
    const f=make('BiquadFilter')
    if(f){f.type=type;f.frequency.value=hz;f.Q.value=q}
    return f
  }
  // Everything meets at one desk: a slow, gentle compressor to glue the
  // night together, a fast one for the odd coincidence, and a soft ceiling
  // that no sum of voices can pass.
  function squash(threshold,knee,ratio,attack,recover){
    const c=make('DynamicsCompressor')
    if(c)for(const [key,value] of Object.entries({threshold,knee,ratio,attack,release:recover}))c[key].value=value
    return c
  }
  const desk=gain(),gate=gain(0),ceiling=make('WaveShaper')
  if(ceiling){
    const curve=new Float32Array(2049)
    for(let i=0;i<curve.length;i++){
      const x=i/1024-1,a=Math.abs(x)
      curve[i]=Math.sign(x)*(a<.6?a:.6+.36*Math.tanh((a-.6)/.36))
    }
    ceiling.curve=curve
  }
  chain(desk,squash(-20,14,2.2,.012,.28),gain(1.05),squash(-7,4,12,.002,.12),gain(1.15),ceiling,gate,ctx.destination)

  // Every kind of place has a hall of its own, built the first time Nyx walks
  // into it. The echo of the street can then die away behind the door while
  // the parlour already answers. A hall nobody uses is unplugged and costs nothing.
  const air=gain(),halls=[]
  let hall=null,wanted=''
  function setSpace(name){wanted=name}
  function tuneSpace(now){
    for(const h of halls)if(h.live&&h!==hall&&now>h.until){air.disconnect(h.node);h.live=false}
    if(!wanted||hall?.name===wanted||!ctx.createConvolver)return
    let next=halls.find(h=>h.name===wanted)
    if(!next){
      const rate=ctx.sampleRate||48000,key='echo '+wanted+' '+rate
      if(!library.ready(key)){library.want(key);return}
      next={name:wanted,node:make('Convolver'),level:gain(0),live:false,until:0}
      next.node.buffer=tape(key,rate)
      chain(next.node,next.level,desk);halls.push(next)
    }
    if(!next.live){air.connect(next.node);next.live=true}
    glide(next.level.gain,echo(wanted),.12,now)
    if(hall){glide(hall.level.gain,0,.14,now);hall.until=now+3.2}
    hall=next
  }

  const buses=[]
  function channel(send,trim,shade){
    const input=gain(trim),fader=gain(0),wet=gain(send)
    chain(input,shade,fader,desk);chain(fader,wet,air)
    const bus={input,fader,shade,level:0,fades:null}
    buses.push(bus)
    return bus
  }
  const music=channel(.3,1.9,filter('lowpass',15000)),effects=channel(.26,1.25),scenery=channel(.2,1.05)
  // Sounds from across the water share the scenery's slider, but lose their
  // edge on the way and arrive mostly as echo.
  const far=channel(.95,1.05,filter('lowpass',2300))
  scenery.fades=far

  const buffers=new Map()
  function tape(key,rate=sampleRate){
    let buffer=buffers.get(key)
    if(buffer)return buffer
    const sides=key==='noise'?[noiseStrip(1).grain]:library.take(key)
    buffer=ctx.createBuffer(sides.length,sides[0].length,rate)
    sides.forEach((side,i)=>{const out=buffer.getChannelData(i);out.set(side.subarray(0,out.length))})
    buffers.set(key,buffer)
    if(key!=='noise')library.drop?.(key)
    return buffer
  }

  const voices=[]
  function tidy(v){
    if(v.over)return
    v.over=true
    const i=voices.indexOf(v)
    if(i>=0){voices[i]=voices[voices.length-1];voices.pop()}
    for(const node of v.nodes)node.disconnect?.()
    v.source.onended=null
  }
  function hush(v,now=ctx.currentTime){
    if(v.leaving)return
    v.leaving=true;v.until=now+.065
    v.amp.gain.cancelScheduledValues?.(now)
    v.amp.gain.setTargetAtTime(0,now,.012)
    v.source.stop(now+.065)
  }
  // Find room for one more. Cues and voices rank highest, then the tune and
  // Nyx's own feet. Echoes, extra parts and far-away birds make way for them.
  function seat(rank){
    const now=ctx.currentTime
    for(let i=voices.length-1;i>=0;i--)if(voices[i].until+.2<now)tidy(voices[i])
    if(voices.length>=voiceLimit)return false
    let active=0,weakest=null
    for(const v of voices){
      if(v.leaving)continue
      active++
      if(!weakest||v.rank<weakest.rank||v.rank===weakest.rank&&v.until<weakest.until)weakest=v
    }
    if(active<crowded)return true
    if(weakest.rank>rank)return false
    hush(weakest)
    return true
  }
  // Start one voice. Each stage of the envelope approaches its goal instead
  // of drawing a line to it, so a voice can be let go at any moment.
  function perform(bus,source,head,at,{attack=.002,hold=Infinity,fall=0,level,pan=0,rank,offset}){
    const amp=make('Gain'),nodes=head?[source,head,amp]:[source,amp],g=amp.gain
    const until=at+hold+fall*7
    g.value=0
    g.setValueAtTime(0,at)
    g.setTargetAtTime(level,at,attack/3)
    if(pan){
      const stereo=make('StereoPanner')
      if(stereo){stereo.pan.value=max(-1,min(1,pan));nodes.push(stereo)}
    }
    chain(...nodes,bus.input)
    const voice={source,amp,nodes,bus,rank,until,leaving:false,over:false}
    voices.push(voice)
    source.onended=()=>tidy(voice)
    if(offset===undefined)source.start(at)
    else source.start(at,offset)
    if(hold<Infinity){g.setTargetAtTime(0,at+hold,fall);source.stop(until)}
    return voice
  }
  const player=(key,rate)=>{
    const source=make('BufferSource')
    source.buffer=tape(key)
    if(source.playbackRate)source.playbackRate.value=rate
    return source
  }
  const sane=(...values)=>values.every(finite)
  // One note of an instrument. `bend` ends it on another pitch.
  function note(bus,name,n,at,duration,level,pan=0,rank=2,bend=n,fall=release[name]??.1){
    if(!sane(n,at,duration,level,pan,bend)||!(level>0)||!seat(rank))return
    const root=rootOf(name,n),source=player('note '+name+' '+root,2**((n-root)/12))
    if(bend!==n)source.playbackRate?.setTargetAtTime(2**((bend-root)/12),at+duration*.3,duration*.3)
    const speech=name.includes(':')
    perform(bus,source,null,at,{hold:duration,fall:speech ? .022 : fall,attack:speech ? .012 : .002,level,pan,rank})
  }
  // A short take from the prop room, a little different every time.
  const last={}
  function grain(bus,name,delay,level,pan=0,rate=1,rank=1){
    if(!sane(delay,level,pan,rate)||!(level>.0002)||!seat(rank))return
    const i=last[name]=((last[name]??0)+1)%variety(name)
    const speed=rate*(.93+.14*random()),source=player('shot '+name+' '+i,speed)
    const length=tape('shot '+name+' '+i).duration||.5
    perform(bus,source,null,ctx.currentTime+max(0,delay),{hold:length/speed,fall:.01,level,pan,rank})
  }
  // A plain falling or rising tone, for the body of a thud and for bubbles.
  function tone(bus,hz,duration,delay,level,pan=0,endHz=hz,rank=2){
    if(!sane(hz,duration,delay,level,pan,endHz)||!(hz>0)||!(duration>0)||!seat(rank))return
    const at=ctx.currentTime+max(0,delay),o=make('Oscillator')
    o.frequency.setValueAtTime(hz,at)
    if(endHz!==hz)o.frequency.exponentialRampToValueAtTime(max(1,endHz),at+duration*.72)
    const attack=min(.008,duration*.3)
    perform(bus,o,null,at,{attack,hold:attack*1.5,fall:(duration-attack)/6.5,level,pan,rank})
  }
  // A band of the endless wind, swept from one colour to another.
  function brush(bus,from,to,duration,level,delay=0,pan=0,attack=.009,tune=1,rank=2){
    if(!sane(from,to,duration,level,delay,pan,attack,tune)||!(duration>0)||!(level>.0002)||!seat(rank))return
    const at=ctx.currentTime+max(0,delay),source=player('noise',1.5),band=filter('bandpass',from*tune,.84)
    source.loop=true
    band.frequency.setValueAtTime(from*tune,at)
    band.frequency.exponentialRampToValueAtTime(to*tune,at+duration*.8)
    const rise=min(attack,duration*.4)
    perform(bus,source,band,at,{attack:rise,hold:rise*1.3,fall:(duration-rise)/6,level:level*.7,pan,rank,offset:random()*4})
  }
  // Loops that stay: wind, water, wheels. They start only once their tape is
  // ready, cost nothing while silent and leave the stage after a rest.
  function bed(bus,name,type='lowpass',hz=16000,q=.4){
    const key='loop '+name
    let v=null,quiet=0,at=-1,old=-1
    return (level,pan=0,tone=hz,rate=1)=>{
      const now=ctx.currentTime
      if(v&&(v.over||v.leaving))v=null
      if(!sane(level,pan,tone,rate))return
      if(!(level>.0004)){
        if(!v)return
        if(!quiet){quiet=now;glide(v.amp.gain,0,.3)}
        else if(now-quiet>2.4){hush(v);v=null}
        return
      }
      if(!v){
        if(!library.ready(key)&&!buffers.has(key)){library.want(key);return}
        if(!seat(4))return
        const source=player(key,rate),head=filter(type,tone,q)
        source.loop=true
        v=perform(bus,source,head,now,{level:0,pan:pan||.0001,rank:4,offset:random()*1.7})
        at=-1
      }
      quiet=0
      // Eight adjustments a second are plenty. Skip the ones nobody can hear.
      if(now-at<.12&&Math.abs(level-old)<.12*old)return
      at=now;old=level
      glide(v.amp.gain,level,.16)
      glide(v.nodes[1].frequency,tone,.14)
      glide(v.nodes[3]?.pan,max(-1,min(1,pan)),.2)
      glide(v.source.playbackRate,rate,.2)
    }
  }
  function volume(bus,level,time=level>bus.level?.24:.09){
    if(bus.level===level)return
    bus.level=level
    glide(bus.fader.gain,level,level===0 ? .012 : time)
    if(level===0)for(const v of [...voices])if(v.bus===bus)hush(v)
    if(bus.fades)volume(bus.fades,level,time)
  }
  return {music,effects,scenery,far,library,note,grain,tone,brush,bed,volume,setSpace,
    shade(hz){glide(music.shade?.frequency,hz,.35)},
    open(value){glide(gate.gain,value?1:0,value ? .04 : .016)},
    step(now){tuneSpace(now)},
    get voices(){return voices.length}}
}
