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

// All five arrangements share the same harmony and clock, so stepping
// through a door or boarding a train never restarts the melody.
export function playBar(index,place,play){
  const bar=index%score.length,[[bass,fifth,third,top],tune]=score[bar]
  const inside=place==='room',rail=place==='train',brass=place==='brass',pearl=place==='pearl'
  const answer=bar>=8&&bar<16,alternate=Math.floor(index/score.length)%2
  const lead=inside?'felt':brass?'box':pearl||rail||answer?'flute':'harp'
  const lower=inside||answer
  const line=brass?[fifth,third,top,third]:rail?[third,top,fifth,third]:[fifth,third,top]
  const rhythm=brass?[0,1,3,4]:rail?[0,2,3,5]:[0,2,3]
  const rest=bar===31||((bar===7||bar===15)&&alternate)
  if(!rest){
    play(inside||brass?'felt':'bow',bass,0,inside?1.9:2.84,.021,-.12)
    if(!inside&&!brass)play('bow',third,.074,2.45,.009,.33)
    for(let i=0;i<line.length;i++){
      if(inside&&i===1)continue
      const at=rhythm[i]*eighth+(i%2 ? .016 : 0)
      play(pearl?'glass':inside?'harp':'felt',line[i],at,brass ? .65 : 1.34,i===0 ? .016 : .011,-.36+i*.19)
    }
  }
  for(let i=0;i<tune.length;i+=2){
    const beat=tune[i],pitch=tune[i+1]-(lower?12:0)
    const length=Math.min(4,(tune[i+2]??6)-beat)
    const at=beat*eighth+(beat%3 ? .024 : .009)
    const duration=lead==='flute'?length*eighth+.17:.8+length*.24
    const gain=(beat%3 ? .021 : .026)*(inside ? .86 : lead==='flute' ? .83 : 1)
    play(lead,pitch,at,duration,gain,.19)
    // A distant glass answer in the long spaces between phrases.
    if(!inside&&length>=3&&(pearl||answer||alternate)&&bar!==30)
      play('glass',pitch+12,at+eighth*1.5,1.37,.007,-.54)
  }
}
