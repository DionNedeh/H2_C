// A lilting 6/8 in G. Each row gives the bass and three harp strings,
// then the tune as pairs of eighth-note position and MIDI pitch. Rests
// in the answers leave room for the island sounds and Luna's voice.
const opening=[
  [[43,50,59,62],[0,71,2,74,3,76,5,74]],
  [[42,50,57,62],[1,69,3,66]],
  [[40,47,55,62],[0,67,1,69,2,71,4,74]],
  [[38,50,59,62],[0,71]],
  [[36,43,52,59],[1,64,2,67,3,71,5,69]],
  [[35,43,55,62],[0,67,3,62]],
  [[33,45,52,60],[0,64,2,69,3,72,4,71]],
  [[38,45,54,62],[0,69]]
]
const highTide=[
  [[40,47,55,62],[1,71,2,74,3,79]],
  [[35,47,54,62],[0,78,2,74,4,71]],
  [[36,43,52,60],[0,76,3,74,5,72]],
  [[43,50,59,62],[0,71,2,67]],
  [[33,45,55,60],[0,69,3,72,5,76]],
  [[35,47,55,62],[0,74,4,71]],
  [[36,43,52,59],[0,67,2,69,3,71]],
  [[38,45,54,60],[0,69,2,66,4,62]]
]
const returnHome=[
  [[43,50,59,62],[0,71,2,74,3,76,5,74]],
  [[42,50,57,62],[0,81,3,78,5,74]],
  [[40,47,55,62],[0,76,2,71,3,67]],
  [[38,47,55,62],[]],
  [[36,43,52,59],[0,64,2,67,3,74,5,71]],
  [[38,45,54,60],[0,69,3,66,5,69]],
  [[43,50,59,62],[0,67]],
  [[43,50,57,62],[]]
]
const score=[...opening,...opening,...highTide,...returnHome]
const eighth=.365
export const barLength=6*eighth
export const songLength=score.length

// A cello line for each eight bars, written into the rests of the tune.
const under=[[0,55,3,59],[0,57,4,62],[0,59,5,57],[1,55,2,57,3,59,5,62],[0,55,3,52],[0,55,4,59],[0,57,3,60],[1,54,2,57,3,60,4,62]]
const tideUnder=[[0,59,3,64],[0,62,4,54],[0,60,3,59,5,55],[3,59,4,62,5,66],[0,64,3,60],[0,59,2,62,3,67],[0,60,4,55],[0,57,3,60,5,57]]
const homeUnder=[[0,55,3,59],[0,66,4,62],[0,59,3,55],[0,62,1,59,2,62,3,67,5,64],[0,60,3,55],[0,57,3,60],[1,59,2,62,3,64,5,62],[]]
const cello=[...under,...under,...tideUnder,...homeUnder]

// Who carries the tune through the four sections of the song. The first pass
// is the one everybody hums. Later passes hand it around the orchestra.
const casting={
  garden:[['harp','flute','harp','harp'],['celesta','reed','flute','harp'],['reed','harp','celesta','flute'],['flute','bow','harp','celesta']],
  brass:[['box','box','box','box'],['box','reed','pluck','box'],['pluck','box','reed','celesta'],['reed','pluck','box','box']],
  pearl:[['flute','flute','flute','flute'],['kalimba','flute','glass','flute'],['flute','kalimba','celesta','glass'],['glass','flute','kalimba','flute']],
  room:[['felt','felt','felt','felt'],['celesta','felt','harp','felt'],['felt','reed','felt','celesta'],['harp','felt','celesta','felt']],
  train:[['flute','flute','flute','flute'],['reed','flute','pluck','reed'],['flute','reed','flute','pluck'],['pluck','flute','reed','flute']]
}
const major=[0,2,4,6,7,9,11],scale=[]
for(let n=0;n<128;n++)if(major.includes(n%12))scale.push(n)
// Move along the notes of G major, so a borrowed third always belongs.
export function degree(n,steps){
  let i=scale.findIndex(m=>m>=n)
  if(steps<0&&scale[i]!==n)i--
  return scale[Math.max(0,Math.min(scale.length-1,i+steps))]
}
export const inScale=n=>major.includes(((n%12)+12)%12)
export const harmony=index=>score[index%score.length][0]
// The same small hesitations each time round: a player's habits, not dice.
const feel=(index,k)=>{const x=Math.sin(index*12.9898+k*78.233)*43758.5453;return 2*(x-Math.floor(x))-1}

// All five arrangements share the same harmony and clock, so stepping
// through a door or boarding a train never restarts the melody.
export function playBar(index,place,play){
  const bar=index%score.length,pass=Math.floor(index/score.length),[[bass,fifth,third,top],tune]=score[bar]
  const inside=place==='room',rail=place==='train',brass=place==='brass',pearl=place==='pearl'
  const answer=bar>=8&&bar<16,alternate=pass%2
  const lead=casting[place][pass%4][bar>>3]
  const lower=inside||answer
  // Lean into the middle of each eight-bar phrase and let the end of it go.
  const arc=.9+.15*Math.sin(Math.PI*((bar%8)+.5)/8)
  const sound=(name,n,at,duration,level,pan,k)=>
    play(name,n,Math.max(0,at+.006*feel(index,k)),duration,level*arc*(1+.11*feel(index,k+40)),pan)
  const line=brass?[fifth,third,top,third]:rail?[third,top,fifth,third]:[fifth,third,top]
  const rhythm=brass?[0,1,3,4]:rail?[0,2,3,5]:[0,2,3]
  // On later passes the left hand finds one more note to say.
  if(!brass&&!rail&&!inside&&alternate&&bar%2){line.push(third);rhythm.push(5)}
  const rest=bar===31||((bar===7||bar===15)&&alternate)
  if(!rest){
    if(brass)sound('bass',bass,.002,1.1,.023,-.12,0)
    else sound(inside?'felt':'bow',bass,0,inside?1.9:2.84,.021,-.12,0)
    if(inside)sound('pad',third,.06,2.05,.0085,.25,1)
    else if(!brass)sound('bow',third,.074,2.45,.009,.33,1)
    for(let i=0;i<line.length;i++){
      if(inside&&i===1)continue
      const at=rhythm[i]*eighth+(i%2 ? .016 : .004)
      sound(pearl?(i%2?'kalimba':'glass'):inside?'harp':brass?'pluck':'felt',line[i],at,brass ? .65 : 1.34,i===0 ? .016 : .011,-.36+i*.19,2+i)
    }
    // Brasswick keeps time in wood and steel, a tock for every tick.
    if(brass){sound('tick',74,.003,.1,.007,.42,8);sound('tick',69,3*eighth+.003,.1,.0055,.3,9)}
  }
  for(let i=0;i<tune.length;i+=2){
    const beat=tune[i],note=tune[i+1]-(lower?12:0)
    const length=Math.min(4,(tune[i+2]??6)-beat)
    const at=beat*eighth+(beat%3 ? .024 : .009)
    const held=lead==='flute'||lead==='reed'||lead==='bow'
    const duration=held?length*eighth+.13:.8+length*.24
    const gain=(beat%3 ? .021 : .026)*(inside ? .86 : held ? .83 : 1)
    sound(lead,note,at,duration,gain,.19,10+i)
    // A quick grace note before the long tones, and a second voice a third
    // below. Both arrive only once the plain tune has been heard through.
    if(pass&&length>=3&&beat&&(bar+pass)%3===0)sound(lead,degree(note,1),at-.082,.16,gain*.46,.19,20+i)
    if(pass%4===2&&bar>=16&&bar<24||pass%4===3&&bar<8)
      sound(inside?'felt':pearl?'glass':'flute',degree(note,-2),at+.012,duration*.9,gain*.42,-.27,30+i)
    // A distant glass answer in the long spaces between phrases.
    if(!inside&&length>=3&&(pearl||answer||alternate)&&bar!==30)
      sound('glass',note+12,at+eighth*1.5,1.37,.007,-.54,50+i)
  }
}

// What Nyx and Luna are doing plays along. Each part belongs to a layer whose
// loudness follows the game, so these notes only sound while it calls for them.
//   pulse: sprints, chases and deliveries   soar: koi and moonfall
//   counter: a second melody for wanderers   grand: the night's great moments
//   dream: Luna asleep on Nyx's shoulder     local: the room's own trade
export const layers=['pulse','soar','counter','grand','dream','local']
const trades={inn:'squeeze',bakery:'pluck',clockworks:'box',apothecary:'glass',lanterns:'celesta',library:'reed',teahouse:'kalimba'}
function ladder(chord,low,high){
  const notes=[]
  for(let n=low;n<=high;n++)if(chord.some(c=>(n-c)%12===0))notes.push(n)
  return notes
}
export function playLayers(index,place,play,trade='inn'){
  const bar=index%score.length,pass=Math.floor(index/score.length),[chord,tune]=score[bar]
  const [bass,fifth,third,top]=chord,rail=place==='train',brass=place==='brass',pearl=place==='pearl'
  const answer=bar>=8&&bar<16
  const part=(layer,name,n,at,duration,level,pan,k)=>
    play(name,n,Math.max(0,at+.005*feel(index,k)),duration,level*(1+.14*feel(index,k+9)),pan,layer)
  // Brushes on a small drum. The train adds the double beat of its wheels.
  part('pulse','brush',60,.004,.4,.013,.22,0)
  part('pulse','tap',60,2*eighth,.18,.009,.28,1)
  part('pulse','brush',60,3*eighth+.004,.34,.0095,.18,2)
  part('pulse',brass?'tick':'tap',brass?79:60,5*eighth,.18,.0105,.3,3)
  for(let i=0;i<6;i++)part('pulse',pearl&&i%2?'drip':'shaker',60,(i+.02)*eighth,.12,i%3?.0042:.0064,-.4,4+i)
  if(rail)for(const i of [0,3])part('pulse','tap',60,(i+.42)*eighth,.14,.0085,-.16,11+i)
  part('pulse','bass',bass,.002,.8,.019,-.05,15)
  part('pulse','bass',bar%2?fifth-12<33?fifth:fifth-12:bass,3*eighth,.62,.0135,-.05,16)
  if(bar%2)part('pulse','bass',degree(harmony(index+1)[0],1),5*eighth,.3,.0105,-.05,17)
  // Sixteenths climbing and falling through the chord, never the same way
  // twice in a row, over one long bright tone from the strings.
  const steps=ladder(chord,62,87),turn=(bar*5+pass)%4
  for(let i=0;i<12;i++){
    const up=(i+turn)%12,n=steps[Math.min(steps.length-1,up<6?up+(turn>1?1:0):11-up+(turn%2))]
    part('soar',pearl?'kalimba':i%2?'harp':'celesta',n,i*eighth/2+.003,.7,i%6===0?.0105:.0066,.46-.08*up,20+i)
  }
  part('soar','bow',top+12<=81?top+12:top,.03,2.05,.0072,-.42,33)
  part('soar','pad',third,.02,2.1,.0085,.36,34)
  const line=cello[bar],raise=answer?12:0
  for(let i=0;i<line.length;i+=2){
    const beat=line[i],length=(line[i+2]??6)-beat
    part('counter',answer?'celesta':place==='room'?'reed':'bow',line[i+1]+raise,beat*eighth+.02,answer?1.2:length*eighth+.12,answer?.0085:.0105,-.44,40+i)
  }
  // The full company: a choir on the chord, bells on the first beat and the
  // tune doubled an octave up, as high as the bells go.
  for(const [i,n] of [fifth,third,top].entries())part('grand','choir',n+(n<55?12:0),.02+.03*i,2.12,.0105,-.5+.5*i,50+i)
  part('grand','bell',top+12,.006,2.3,.0092,.1,54)
  part('grand','bass',bass,.002,1.4,.02,0,55)
  for(let i=0;i<tune.length;i+=2)if(tune[i+1]+12<=90)
    part('grand','bell',tune[i+1]+12,tune[i]*eighth+.012,1.5,.0074,.32,56+i)
  for(let i=0;i<tune.length;i+=2)
    part('dream','box',tune[i+1]+(tune[i+1]<76?12:0),tune[i]*eighth+.03+.012*i,1.3,.0125,.12,66+i)
  // A few notes in the voice of the shop, after the tune has had its say.
  const local=trades[trade]||'celesta',reply=ladder(chord,64,80)
  if(bar%2)for(let i=0;i<3;i++)
    part('local',local,reply[(bar+i*2+pass)%reply.length],(3.5+i*.75)*eighth,local==='squeeze'||local==='reed'?.42:.9,.0082,-.38+.2*i,76+i)
  else part('local',local,third+12,4*eighth,local==='squeeze'||local==='reed'?.7:1.2,.007,-.3,79)
}
