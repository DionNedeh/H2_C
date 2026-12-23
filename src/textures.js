import {hiss,noiseStrip,knock,normalise,ring,sampleRate} from './instruments.js'

// The air, the water and everything that scrapes, rustles or drips. Loops are
// a few seconds long, in stereo, with their ends folded over their beginnings.
// Their lengths share no common factor, so together they never repeat.
const {PI,sin,cos,exp,floor,min,max,abs}=Math,tau=2*PI
const hump=(t,at,width)=>exp(-(((t-at)/width)**2))
const pole=hz=>1-exp(-tau*hz/sampleRate)
// Work in short stretches with a pause after each, so that a loop of several
// seconds can be painted over many frames without one of them being late.
const stretch=6144
function* stretches(out,paint,cells){
  const state=new Float64Array(cells)
  for(let i=0;i<out.length;i+=stretch){
    paint(out,i,min(out.length,i+stretch),state)
    yield
  }
}
// Noise between two frequencies, shaped by a slowly moving hand.
function breath(out,seed,low,high,shape){
  const {grain,from}=noiseStrip(seed),a=pole(high),b=pole(low)
  return stretches(out,(out,start,end,state)=>{
    let [x,y,z]=state,level=0
    for(let i=start;i<end;i++){
      if(i%32===0)level=shape(i/sampleRate)
      x+=a*(grain[from+i&131071]-x);y+=a*(x-y);z+=b*(y-z)
      out[i]+=(y-z)*level
    }
    state[0]=x;state[1]=y;state[2]=z
  },3)
}
// Countless tiny contacts: dry leaves, gravel, embers, foam.
function grains(out,seed,rate,fade,low,shape){
  const {grain,from}=noiseStrip(seed),k=exp(-1/(fade*sampleRate)),b=pole(low),chance=rate/sampleRate*2
  return stretches(out,(out,start,end,state)=>{
    let [env,base]=state,odds=0
    for(let i=start;i<end;i++){
      if(i%32===0)odds=chance*shape(i/sampleRate)-1
      const at=from+i&131071
      if(grain[at]<odds)env+=(.5+.5*grain[at+7717&131071])**3
      const x=grain[at+30011&131071]*env
      base+=b*(x-base);env*=k
      out[i]+=x-base
    }
    state[0]=env;state[1]=base
  },2)
}
// A bubble is a sine that climbs as it nears the surface.
function bubble(out,from,hz,length,level,climb=.8){
  const n=min(out.length-from,floor(length*sampleRate))
  let at=0
  for(let i=0;i<n;i++){
    const u=i/n
    at+=tau*hz*(1+climb*u*u)/sampleRate
    out[from+i]+=level*sin(at)*sin(PI*min(1,u*9)/2)*(1-u)**2
  }
}
// A steady voice whose loudness is redrawn every 32 samples.
function steady(out,hz,level,shape=()=>1,phase=0){
  const w=tau*hz/sampleRate,a=2*cos(w)
  return stretches(out,(out,start,end,state)=>{
    if(!start){state[1]=sin(phase);state[0]=sin(phase+w)}
    let [y1,y2]=state,old=0,next=shape(start/sampleRate)
    for(let i=start;i<end;i++){
      if(i%32===0){old=next;next=shape((i+32)/sampleRate)}
      out[i]+=level*y2*(old+(next-old)*(i%32)/32)
      const y=a*y1-y2
      y2=y1;y1=y
    }
    state[0]=y1;state[1]=y2
  },2)
}
const swell=(t,seconds,k,shift=0)=>.5-.5*cos(tau*k*t/seconds+shift)
// A steady tone has to close its last cycle exactly at the splice.
const whole=(hz,seconds)=>Math.round(hz*seconds)/seconds
const chord=(seconds,side,voices)=>voices.map(([hz,level,beat])=>
  o=>steady(o,whole(hz*(1+side*.0011),seconds),level,t=>.62+.38*sin(tau*beat*t/seconds+hz+side)))
const flowing=.24
// Each loop is its length, how far the ends overlap, and its layers for one side.
const loops={
  air:[3.13,flowing,(side,n)=>[o=>breath(o,911+side,70,1900,t=>.8+.2*sin(tau*t/n+side))]],
  leaves:[4.37,flowing,(side,n)=>[
    o=>grains(o,1201+side,820,.0011,2100,t=>.35+.65*swell(t,n,2,side)),
    o=>grains(o,1301+side,95,.0042,1300,t=>.2+.8*swell(t,n,3,1+side)),
    o=>breath(o,1401+side,900,3400,t=>.1+.13*swell(t,n,2,side))
  ]],
  shore:[6.29,flowing,(side,n)=>[
    o=>breath(o,2003+side,90,560,t=>.35+1.5*swell(t,n,2,side*.6)**2),
    o=>breath(o,2103+side,700,2600,t=>.06+.42*swell(t,n,2,.7+side*.6)**4),
    o=>grains(o,2203+side,300,.0016,1700,t=>swell(t,n,2,1.2+side*.6)**3),
    o=>{
      const rnd=hiss(2303+side)
      for(let i=0;i<13;i++)bubble(o,floor((.5+.5*rnd())*o.length*.94),330+190*rnd(),.07,.05)
    }
  ]],
  brook:[3.71,flowing,side=>[
    function*(o){
      const rnd=hiss(3001+side*17)
      for(let i=0;i<150;i++){
        if(i%20===19)yield
        const deep=rnd()>.35
        bubble(o,floor((.5+.5*rnd())*o.length*.98),deep?320+120*rnd():760+330*rnd(),deep?.075:.034,(deep?.2:.1)*(.6+.4*rnd()),deep?.5:.95)
      }
    },
    o=>breath(o,3101+side,240,1500,()=>.13)
  ]],
  // Two singers on each side. One chirps in threes, one holds a thin trill.
  crickets:[5.17,flowing,side=>[
    o=>{
      const hz=[4180,4460][side],every=[.655,.74][side],n=o.length
      for(let start=.05;start<5.2;start+=every)for(let k=0;k<3;k++){
        const from=floor((start+k*.041)*sampleRate),len=floor(.026*sampleRate)
        for(let i=0;i<len&&from+i<n;i++)o[from+i]+=.5*sin(tau*hz*i/sampleRate)*sin(PI*i/len)**2
      }
    },
    o=>steady(o,3350+side*210,.075,t=>max(0,sin(tau*(31+side*3)*t))**2*(.5+.5*sin(tau*t/2.585+side*2)))
  ]],
  fire:[4.61,flowing,(side,n)=>[
    o=>breath(o,4001+side,45,300,t=>1.1+.5*sin(tau*3*t/n+side)),
    o=>grains(o,4101+side,26,.0024,900,()=>1.3),
    o=>grains(o,4201+side,5,.008,500,()=>1.7)
  ]],
  ticking:[2,0,side=>[o=>{
    const strike=(at,hz,level)=>{
      const from=floor(at*sampleRate)
      ring(o,hz,level,.05,from);ring(o,hz*2.63,level*.45,.03,from);knock(o,level*1.2,4200,.0016,floor(at*977+hz),from)
    }
    for(let i=0;i<2;i++){strike(.011+i,side?1240:1310,.62);strike(.511+i,side?930:985,.5)}
    for(let i=0;i<8;i++)strike(.13+i*.25,side?2650:2390,side===i%2?.17:.09)
    if(side)for(let i=0;i<3;i++)strike(.31+i*2/3,1720,.12)
  }]],
  rumble:[2.89,flowing,side=>[
    o=>breath(o,5001+side,28,170,()=>3.4),
    o=>breath(o,5101+side,480,980,t=>.1*(1+.5*sin(tau*11*t))),
    o=>steady(o,62,.1),o=>steady(o,93.4,.055,undefined,side)
  ]],
  hum:[2,0,side=>chord(2,side,[[110,.5,3],[220,.3,5],[329.6,.12,2],[440,.07,7]])],
  shimmer:[4,0,side=>chord(4,side,[[783.99,.3,3],[1174.66,.26,5],[1567.98,.2,7],[1760,.11,9],[1975.53,.1,11],[2349.32,.06,13]])],
  shell:[6,0,side=>[
    ...chord(6,side,[[196,.34,1],[293.66,.26,2],[392,.18,3],[493.88,.12,2],[587.33,.06,4]]),
    o=>breath(o,6001+side,320,1500,t=>.5*swell(t,6,2,side*.5)**2)
  ]]
}
// The noise under the shell starts and ends in silence, so it needs no splice.
function* loop(name,side){
  const [seconds,fold,layers]=loops[name]
  const n=floor(seconds*sampleRate),lap=floor(fold*sampleRate),tape=new Float32Array(n+lap)
  for(const paint of layers(side,seconds+fold)){
    const work=paint(tape)
    if(work)yield* work
    yield
  }
  for(let i=0;i<lap;i++){
    const u=i/lap
    tape[i]=tape[i]*Math.sqrt(u)+tape[n+i]*Math.sqrt(1-u)
  }
  return tape.subarray(0,n)
}
// Short takes. Several of each, so that no two steps in a row are the same.
function take(seconds,paint){
  const out=new Float32Array(floor(seconds*sampleRate))
  for(const work of paint(out)||[])for(const pause of work);
  for(let i=0,n=min(out.length,320);i<n;i++)out[out.length-1-i]*=i/n
  return out
}
const shots={
  grass:i=>take(.2,o=>[
    grains(o,7001+i*13,2600,.0012,1500,t=>hump(t,.03,.02)+.55*hump(t,.095-.012*i,.028)),
    breath(o,7101+i,500,2600,t=>.55*hump(t,.05,.035))
  ]),
  cloth:i=>take(.34,o=>[
    breath(o,7201+i*7,240,1500+240*i,t=>hump(t,.08-.02*i,.045)*(1+.5*sin(tau*(23+4*i)*t))+.45*hump(t,.2,.05)),
    grains(o,7301+i,500,.0009,2600,t=>.5*hump(t,.1,.07))
  ]),
  skid:i=>take(.46,o=>[
    grains(o,7401+i,3100,.0016,700,t=>min(1,t*30)*exp(-t*6.5)),
    breath(o,7501+i,260,1300,t=>.8*min(1,t*40)*exp(-t*8)*(1+.3*sin(tau*47*t)))
  ]),
  splash:i=>take(.62,o=>{
    const rnd=hiss(7801+i*3)
    for(let k=0;k<9;k++)bubble(o,floor((.05+.36*(.5+.5*rnd()))*sampleRate),520+260*rnd(),.055,.16*(.7+.3*rnd()),1.1)
    return [breath(o,7601+i,380,3300,t=>1.2*min(1,t*70)*exp(-t*13)),grains(o,7701+i,900,.0014,1500,t=>min(1,t*9)*exp(-t*6))]
  }),
  // Wood slipping against wood: a rattle of tiny releases through two resonances.
  creak:i=>take(.74,o=>{
    const rnd=hiss(7901+i)
    let at=.03
    while(at<.6){
      const u=at/.6,level=sin(PI*u)*(.6+.4*rnd()),from=floor(at*sampleRate)
      ring(o,430+60*i+90*u,level*.6,.045,from);ring(o,1130+110*i+160*u,level*.3,.022,from)
      at+=(.0125+.009*abs(u-.45))*(1+.18*rnd())
    }
    return [breath(o,8001+i,160,700,t=>.35*sin(PI*min(1,t/.6))**2)]
  }),
  steam:i=>take(1.05,o=>[
    breath(o,8101+i,1700,6200,t=>min(1,t*14)*exp(-t*4.2)*2.4),
    breath(o,8201+i,400,1500,t=>.5*min(1,t*24)*exp(-t*9))
  ]),
  page:i=>take(.42,o=>[
    breath(o,8301+i,1100,5200,t=>1.7*sin(PI*min(1,t/.33))**2*(1+.6*sin(tau*(17+5*i)*t))),
    grains(o,8401+i,700,.0011,2400,t=>hump(t,.29,.03)*1.6)
  ]),
  flutter:i=>take(.7,o=>[
    breath(o,8501+i,300,2100,t=>max(0,sin(tau*(13.5+2*i)*t))**3*1.6*sin(PI*min(1,t/.66)))
  ]),
  clank:i=>take(.8,o=>{
    for(const [hz,level,t60] of [[612,.5,.34],[1007,.42,.27],[1583,.3,.2],[2411,.18,.12],[3350,.09,.07]])
      ring(o,hz*(1+.09*i),level,t60)
    knock(o,.6,2600,.003,8601+i)
  }),
  // Koi and rays roll under the surface: a deep push of water and its bubbles.
  tail:i=>take(.55,o=>{
    const rnd=hiss(8801+i)
    for(let k=0;k<5;k++)bubble(o,floor((.1+.3*(.5+.5*rnd()))*sampleRate),420+140*rnd(),.06,.11,.8)
    return [breath(o,8701+i,110,640,t=>1.9*sin(PI*min(1,t/.5))**2)]
  })
}
const takes={grass:3,cloth:2,skid:2,splash:3,creak:2,steam:2,page:2,flutter:2,clank:2,tail:2}
export const loopNames=Object.keys(loops),shotNames=Object.keys(shots)
export const variety=name=>takes[name]
export function* texture(name,i=0){
  if(loops[name]){
    const left=yield* loop(name,0),right=yield* loop(name,1),top=max(peak(left),peak(right))
    // Scale both sides alike to keep the picture they make between them.
    for(const side of [left,right])for(let j=0;j<side.length;j++)side[j]*=.8/top
    return [left,right]
  }
  if(!shots[name])throw Error('No recording called '+name)
  return [normalise(shots[name](i%takes[name]),.8)]
}
function peak(a){
  let top=1e-6
  for(const x of a)top=max(top,abs(x))
  return top
}

// Five places, five echoes. Each side gets its own noise for width. Distance
// lets the highs die first, and hard walls answer early and more than once.
const spaces={
  garden:{seconds:2.1,fade:1.75,cut:[5200,1100],start:.034,taps:[[.041,.16],[.067,.1],[.103,.07]],level:.5},
  street:{seconds:1.35,fade:1,cut:[6400,1700],start:.016,taps:[[.019,.5],[.031,.36],[.047,.3],[.071,.2],[.098,.12]],level:.72},
  room:{seconds:.62,fade:.43,cut:[5600,2300],start:.004,taps:[[.0052,.6],[.0091,.55],[.0137,.4],[.0186,.34],[.0262,.2]],level:.6},
  train:{seconds:.5,fade:.27,cut:[3300,900],start:.006,taps:[[.0073,.7],[.0149,.34]],level:.32},
  cove:{seconds:2.9,fade:2.5,cut:[8200,2700],start:.022,taps:[[.029,.3],[.053,.26],[.081,.2],[.127,.14]],level:.72}
}
export const spaceNames=Object.keys(spaces)
export const echo=name=>spaces[name].level
export function* impulse(name,rate=48000){
  const {seconds,fade,cut:[bright,dull],start,taps}=spaces[name],sides=[]
  for(const side of [0,1]){
    const out=new Float32Array(floor(seconds*rate)),{grain,from:seed}=noiseStrip(9001+side*71+name.length),from=floor(start*rate)
    const k=10**(-3/(fade*rate)),n=out.length
    let env=1,low=0,a=0
    for(let i=from;i<n;i++){
      if((i-from)%256===0)a=1-exp(-tau*(dull+(bright-dull)*exp(-3.2*(i-from)/(fade*rate)))/rate)
      low+=a*(grain[seed+i&131071]-low)
      out[i]=low*env*min(1,(i-from)/(rate*.012))*min(1,(n-i)/(rate*.05))
      env*=k
    }
    for(const [t,level] of taps){
      const at=floor((t+side*.0017)*rate)
      for(let i=0;i<24&&at+i<n;i++)out[at+i]+=level*.9*sin(PI*(i+1)/25)*(i<12?1:-.4)
    }
    sides.push(out)
    yield
  }
  return sides
}
