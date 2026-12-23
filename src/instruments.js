// The orchestra is made in the player's browser. Each note is computed once,
// a few milliseconds of arithmetic, then played back as a recording. A bar or
// a string is a handful of partials that fade at their own pace. A bowed or
// blown note is a small section of players reading one wave, never quite
// together. One recording costs a single source however rich it sounds.
const {PI,sin,cos,exp,abs,min,max,floor,round,sqrt}=Math,tau=2*PI
export const sampleRate=32000
export const pitch=n=>440*2**((n-69)/12)

// Private noise. The layout streams of the world must never be drawn from.
// Four seconds of it, read from a different place each time.
const grain=new Float32Array(131072)
for(let i=0,x=20771;i<grain.length;i++){
  x^=x<<13;x^=x>>>17;x^=x<<5
  grain[i]=x/2147483648
}
const place=seed=>Math.imul(seed,40503)>>>3&131071
export const noiseStrip=seed=>({grain,from:place(seed)})
export function hiss(seed){
  let at=place(seed)
  return ()=>grain[at++&131071]
}
export function normalise(out,peak=1){
  let top=0
  for(let i=0;i<out.length;i++)top=max(top,abs(out[i]))
  if(top>0)for(let i=0;i<out.length;i++)out[i]*=peak/top
  return out
}
// One damped partial, by recursion. It starts at zero, so it cannot click.
export function ring(out,hz,level,t60,from=0,phase=0){
  if(hz>sampleRate*.44||hz<=0||!level)return
  const w=tau*hz/sampleRate,r=10**(-3/(t60*sampleRate)),a=2*r*cos(w),b=r*r
  const end=min(out.length,floor(from+t60*1.25*sampleRate))
  let y2=level*sin(phase),y1=level*r*sin(w+phase)
  if(from<out.length)out[from]+=y2
  if(from+1<out.length)out[from+1]+=y1
  for(let i=from+2;i<end;i++){
    const y=a*y1-b*y2
    out[i]+=y;y2=y1;y1=y
  }
}
// A knuckle of filtered noise for felt, fingertips and mallets.
export function knock(out,level,cut,fade,seed,from=0,floorHz=60){
  const {grain,from:start}=noiseStrip(seed),a=1-exp(-tau*cut/sampleRate),b=1-exp(-tau*floorHz/sampleRate)
  const n=min(out.length-from,floor(fade*7*sampleRate)),k=exp(-1/(fade*sampleRate))
  let low=0,base=0,env=level
  for(let i=0;i<n;i++){
    low+=a*(grain[start+i&131071]-low);base+=b*(low-base)
    out[from+i]+=(low-base)*env*min(1,i/24)
    env*=k
  }
}

// Struck and plucked instruments. Each mode has a ratio, a weight and a ring
// time at the C above middle C. Lower notes ring for longer.
const struck={
  celesta:{t:1.7,modes:[[1,1,1],[2.004,.1,.46],[3.97,.19,.25],[6.62,.055,.11],[9.1,.02,.06]],knock:[.1,1500,.006],trim:.92},
  box:{t:1.35,modes:[[1,1,1],[2.012,.16,.6],[3.02,.05,.4],[6.27,.17,.2],[11.8,.05,.07]],knock:[.06,5200,.002],trim:.8},
  glass:{t:2.6,modes:[[1,1,1],[1.0024,.5,1.1],[2.32,.1,.5],[4.25,.035,.3],[2.004,.13,.7]],soft:.034,trim:.86},
  kalimba:{t:1,modes:[[1,1,1],[2.003,.12,.44],[5.42,.17,.09],[8.9,.05,.04]],knock:[.28,900,.005],trim:.95},
  bell:{t:3.4,modes:[[.5,.24,1.2],[1,1,1],[1.0016,.5,1.05],[1.504,.13,.7],[2.002,.42,.66],[2.74,.14,.4],[3.01,.2,.42],[4.17,.12,.26],[5.43,.06,.16]],knock:[.05,3000,.003],trim:.72},
  chime:{t:2,modes:[[1,1,1],[2.001,.105,.5],[3.003,.032,.34],[4.02,.055,.2],[7.1,.018,.07]],knock:[.035,2100,.004],trim:1},
  tick:{t:.075,modes:[[1,1,1],[2.41,.5,.7],[4.13,.22,.5]],knock:[.5,3800,.0025],trim:.8}
}
// A plucked string leaves out the partials with a node under the finger.
function string({pluck,tilt,stretch,fade,count}){
  const modes=[]
  for(let n=1;n<=count;n++){
    const ratio=n*sqrt(1+stretch*n*n)/sqrt(1+stretch)
    modes.push([ratio,abs(sin(n*PI*pluck))/n**tilt,1/(1+fade*(n-1)**1.35)])
  }
  return modes
}
Object.assign(struck,{
  harp:{t:2.5,modes:string({pluck:.41,tilt:1.32,stretch:.00006,fade:.23,count:13}),knock:[.075,1900,.0035],pair:1.0011,trim:.95},
  felt:{t:2.7,modes:string({pluck:.127,tilt:1.72,stretch:.00031,fade:.3,count:10}),knock:[.16,420,.012],soft:.0055,pair:.9992,trim:.95},
  pluck:{t:1.25,modes:string({pluck:.19,tilt:1.13,stretch:.00012,fade:.34,count:14}),knock:[.12,2700,.003],pair:1.0017,trim:.72},
  bass:{t:.95,modes:string({pluck:.36,tilt:1.5,stretch:.00009,fade:.7,count:8}),knock:[.18,380,.011],soft:.003,trim:1}
})

// Sustained instruments. Weights of the harmonics when quiet and when open.
const odd=(n,k)=>n%2?1/n**k:.055/n**.6
const body=hz=>.55+1/(1+((hz-290)/120)**2)+.8/(1+((hz-520)/190)**2)+.5/(1+((hz-1200)/500)**2)
const vowels={a:[820,1230,2600],e:[470,1880,2650],i:[320,2180,2900],o:[500,900,2500],u:[340,760,2350],m:[250,1050,2200]}
function throat(vowel,size,dark){
  const f=vowels[vowel]
  return (n,hz)=>{
    let level=0
    for(let i=0;i<3;i++)level+=[1,.62,.24][i]/(1+((n*hz-f[i]*size)/((70+f[i]*.09)*size))**2)
    return (level+.035)/n**dark
  }
}
const blown={
  bow:{players:5,spread:7.5,vibrato:5.3,depth:8,onset:.19,trim:.9,
    soft:(n,hz)=>body(n*hz)/n**1.75,open:(n,hz)=>body(n*hz)/n**1.14},
  pad:{players:5,spread:11,vibrato:4.2,depth:5,onset:.4,trim:.95,
    soft:throat('u',1,.9),open:throat('o',1.02,.75)},
  choir:{players:6,spread:13,vibrato:5,depth:11,onset:.34,breath:.018,trim:.95,
    soft:throat('u',1.05,.7),open:throat('a',1.04,.62)},
  flute:{players:1,spread:0,vibrato:4.9,depth:9,onset:.055,breath:.075,trim:.85,chiff:.06,
    soft:n=>[1,.12,.05,.012][n-1]||0,open:n=>[1,.34,.15,.05,.024,.01][n-1]||0},
  reed:{players:1,spread:0,vibrato:4.7,depth:4.5,onset:.045,breath:.02,trim:.78,chiff:.03,
    soft:n=>n>9?0:odd(n,1.75),open:n=>n>17?0:odd(n,1.16)},
  squeeze:{players:3,spread:9,vibrato:0,depth:0,onset:.07,trim:.62,
    soft:n=>1/n**1.5,open:n=>(n%2?1:.6)/n**1.1}
}
// Who is speaking. Size moves the resonances of the throat, dark closes it.
export const speakers={
  luna:{root:79,size:1.62,dark:.72,breath:.07,chiff:.02,vibrato:6.2,depth:9,glassy:.34},
  nyx:{root:57,size:1.02,dark:1.25,breath:.05,vibrato:4.6,depth:7,hum:true},
  owl:{root:55,size:.86,dark:1.05,breath:.1,vibrato:4.8,depth:11},
  rabbit:{root:73,size:1.4,dark:.7,breath:.05,vibrato:5.8,depth:5},
  cat:{root:66,size:1.2,dark:.55,breath:.03,vibrato:5.2,depth:8},
  moth:{root:76,size:1.5,dark:1.1,breath:.15,vibrato:9.5,depth:17,glassy:.18},
  otter:{root:69,size:1.28,dark:.62,breath:.04,vibrato:5.5,depth:6},
  mouse:{root:82,size:1.75,dark:.6,breath:.04,vibrato:7,depth:5}
}
const loose={shaker:[.5,.045],brush:[.42,.2],tap:[.3,.05],drip:[.4,0]}
const seconds={bow:4.2,pad:4.2,choir:4.2,flute:3.2,reed:3.2,squeeze:3.4}

const size=2048
function wave(weights,hz){
  const table=new Float32Array(size+1),top=min(28,floor(sampleRate*.36/hz))
  let total=0
  for(let n=1;n<=top;n++){
    const level=weights(n,hz)
    if(!(level>.0004))continue
    total+=level*level
    // Shift each harmonic a little, or the whole section peaks at once.
    const w=tau*n/size,shift=n*n*.7
    for(let i=0;i<=size;i++)table[i]+=level*sin(w*i+shift)
  }
  const scale=1/sqrt(total||1)
  for(let i=0;i<=size;i++)table[i]*=scale
  return table
}
function turnWave(out,from,n,quiet,bright,at,step,amp,mix){
  for(let j=0;j<n;j++){
    const a=at|0,f=at-a,q=quiet[a]+f*(quiet[a+1]-quiet[a]),b=bright[a]+f*(bright[a+1]-bright[a])
    out[from+j]+=amp*(q+mix*(b-q))
    at+=step
    if(at>=size)at-=size
  }
  return at
}
// Read one wave per player. Pitch, loudness and brightness drift every 32
// samples, which is finer than anyone can hear and cheap enough to do here.
function* section(out,hz,spec,seed){
  const {players=1,spread=0,vibrato=0,depth=0,onset=.05,breath=0,chiff=0,soft,open}=spec
  const quiet=wave(soft,hz),bright=wave(open,hz),rnd=hiss(seed),block=32
  for(let k=0;k<players;k++){
    const side=players>1?2*k/(players-1)-1:0
    const detune=side*spread+rnd()*spread*.35,start=(.5+.5*rnd())*onset*.45*min(1,k)
    const rate=vibrato*(1+.09*rnd()),turn=rnd()*PI,drift=1+rnd(),level=1/sqrt(players)
    let at=(.5+.5*rnd())*size,vib=turn
    for(let i=0;i<out.length;i+=block){
      const t=i/sampleRate-start
      if(t<0)continue
      const rise=1-exp(-t*2.6/onset),settle=min(1,max(0,t-.16)*2.4)
      const cents=detune+depth*settle*sin(vib)+(chiff?-26*exp(-t*38):0)+1.8*sin(t*drift*2.1+turn)
      vib+=tau*rate*block/sampleRate
      const step=size*hz*2**(cents/1200)/sampleRate
      const mix=min(1,rise*(.42+.16*sin(t*1.7+turn)+.3*exp(-t*2.2)))
      const amp=level*rise*(1+.05*sin(t*3.1+drift*4))
      at=turnWave(out,i,min(block,out.length-i),quiet,bright,at,step,amp,mix)
      if((i&32767)===32736)yield
    }
    yield
  }
  if(!breath&&!chiff)return
  // Air rushing past the lip, in a loose band around the note itself.
  const w=tau*min(hz*2.1,sampleRate*.3)/sampleRate,r=.93,a=2*r*cos(w),b=r*r
  const {grain,from}=noiseStrip(seed+5)
  let y1=0,y2=0,air=0
  for(let i=0;i<out.length;i++){
    if(i%16===0){
      const t=i/sampleRate
      air=.16*(breath*(1-exp(-t*30))+chiff*3*exp(-t*42)*min(1,t*500))
    }
    const y=a*y1-b*y2+grain[from+i&131071]
    y2=y1;y1=y
    out[i]+=y*air
  }
}
function percussion(name,out){
  const [level,fade]=loose[name],rnd=hiss(name.length*7919)
  if(name==='drip'){
    // A drop closing over its own bubble. The note climbs as it shrinks.
    let at=0
    for(let i=0;i<out.length;i++){
      const t=i/sampleRate
      at+=tau*(620+2600*t+900*t*t*18)/sampleRate
      out[i]=level*sin(at)*exp(-t*26)*min(1,t*600)
    }
    return
  }
  let low=0,slow=0
  for(let i=0;i<out.length;i++){
    const t=i/sampleRate,x=rnd()
    low+=.62*(x-low);slow+=.13*(low-slow)
    const swirl=name==='brush'?sin(PI*min(1,t/.34))**2*(.7+.3*sin(t*71)):exp(-t/fade)*min(1,t*900)
    out[i]=level*(low-slow)*swirl+(name==='tap'?.3*sin(tau*190*t)*exp(-t*48)*min(1,t*700):0)
  }
}
const spoken=/^(\w+):(\w)$/
export const names=[...Object.keys(struck),...Object.keys(blown),...Object.keys(loose)]
// Let the end of a tape die away, in case a note outlasts it.
function taper(out,time){
  const n=min(out.length,floor(time*sampleRate))
  for(let i=0;i<n;i++)out[out.length-1-i]*=i/n
  return out
}
// The nearest recording is at most this many semitones away.
export const span=name=>spoken.test(name)?24:name in loose||name==='tick'?48:name in blown?6:5
// A long note takes several milliseconds to work out. Pause between players
// and partials, so that it can be spread over the frames before it is needed.
export function* recording(name,midi){
  const hz=pitch(midi),voice=name.match(spoken)
  if(voice){
    const who=speakers[voice[1]],out=new Float32Array(floor(.75*sampleRate))
    const vowel=who.hum?'m':voice[2]
    yield* section(out,hz,{...who,players:1,onset:.03,soft:throat(vowel,who.size*.94,who.dark+.5),open:throat(vowel,who.size,who.dark)},midi*31+vowel.charCodeAt(0))
    // Moonlight in the small voices: a glass partial riding on each vowel.
    if(who.glassy){ring(out,hz*2.002,who.glassy,.5);ring(out,hz*4.01,who.glassy*.35,.24)}
    return normalise(taper(out,.09),.8)
  }
  if(name in loose){
    const out=new Float32Array(floor(sampleRate*(name==='brush'?.42:.3)))
    percussion(name,out)
    return out
  }
  if(name in struck){
    const {t,modes,knock:tap,soft=.0014,pair,trim}=struck[name]
    const life=t*2**((72-midi)/26)
    const out=new Float32Array(floor(min(3.4,life*1.15+.05)*sampleRate))
    for(const [ratio,level,time] of modes){
      const share=pair?.62:1
      ring(out,hz*ratio,level*share,life*time)
      if(pair)ring(out,hz*ratio*pair,level*.4,life*time*1.12)
      yield
    }
    for(let i=0,n=soft*sampleRate;i<n;i++)out[i]*=.5-.5*cos(PI*i/n)
    if(tap)knock(out,tap[0]*3,tap[1],tap[2],midi*97+7)
    return normalise(taper(out,.075),trim)
  }
  const spec=blown[name]
  if(!spec)throw Error('No instrument called '+name)
  const out=new Float32Array(floor(seconds[name]*sampleRate))
  yield* section(out,hz,spec,midi*131+name.length)
  return normalise(taper(out,.35),spec.trim)
}
export function record(name,midi){
  const work=recording(name,midi)
  for(;;){
    const {done,value}=work.next()
    if(done)return value
  }
}
// Recordings sit a fixed distance apart, so a note always finds the same one.
export function rootOf(name,midi){
  const voice=name.match(spoken)
  if(voice)return speakers[voice[1]].root
  const step=span(name)
  return step>=24?72:round(midi/step)*step
}
