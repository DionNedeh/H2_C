import {playBar,playLayers,layers,barLength} from './score.js'
import {rootOf} from './instruments.js'
import {variety,shotNames} from './textures.js'
import {mixer,tapes} from './mixer.js'
import {foley} from './foley.js'
import {ambience} from './ambience.js'
import {rewards,inKey} from './cues.js'
import {chatter} from './speech.js'
import {brass,pearl,cityOf} from './isles.js'
import {allAddresses,ramblers} from './places.js'
import {keepers} from './almanac.js'
import {roomCast} from './resident-framing.js'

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

export function arrangement(s){
  if(s.room)return 'room'
  if(s.quest.trip)return 'train'
  const city=cityOf(s.last)
  return city===brass?'brass':city===pearl?'pearl':'garden'
}
// The two moons rise over the end of the last conversation. Let them.
const dawn=s=>s.voyage?.flare>0
function musicLevel(s,talking){
  const panel=s.voyage.panel?.kind,dialog=s.visits.dialog?.kind
  if(s.quest.stage==='music'||panel==='song'||panel==='beats'||dialog==='time'||dialog==='trace')return 0
  if(dawn(s))return s.voyage.flare>7.6 ? .5 : 1.3
  if(talking)return .4
  if(s.luna.voice>0||panel||dialog||s.visits.speaking)return .62
  return 1
}
export function echoOf(s){
  if(s.room)return 'room'
  if(s.quest.trip?.phase==='cruise')return 'train'
  const city=cityOf(s.last)
  return city===pearl?'cove':city===brass||[2,3,5].includes(s.last)?'street':'garden'
}
// How much of each part of the orchestra the moment calls for.
export function mood(s,m,out,festive=0,warm=true){
  const trip=s.quest.trip?.phase==='cruise',run=s.voyage?.run,room=!!s.room,fly=!!(s.ride||s.luna.gliding)
  const pace=m?.pace||0,guiding=s.quest.stage==='lead'||s.quest.stage==='docking'
  const chase=run?(run.kind==='race'?1:.3):0
  out.pulse=Math.max((room?.35:.95)*(s.sprint||0)*pace,s.visits.post&&!room?.85:0,chase,trip?.8:0,guiding?.4:0)
  out.soar=s.ride?1:s.luna.gliding?.9:trip?.42:0
  out.grand=dawn(s)?1:Math.max(s.voyage?.firstLight>0?.85:0,festive)
  out.counter=warm&&!fly&&!out.grand?(out.pulse>.6?.5:.85):0
  out.dream=s.luna.nap?1:0
  out.local=room?(s.visits.dialog?.45:.9):0
  return out
}
// Names to voices. Residents without an entry speak like the rabbits do.
const people=new Map([['Luna','luna'],['Nyx','nyx'],['Pip','otter'],['Cato','cat'],['Nell','moth'],['Orla','owl'],
  ['Dandy','cat'],['Skiff','otter'],['Mimi','moth'],['Kit','cat'],['Flora','moth'],['Dusty','moth']])
for(const {host,guest,kind,trade} of allAddresses){people.set(guest,roomCast.guests[trade]);people.set(host,kind)}
for(const {name,kind} of [...keepers,...ramblers])people.set(name,kind)
export const voiceOf=name=>people.get(name)

// Read ahead through an arrangement, a few bars a frame, and order every
// recording it is going to ask for. The first pass of the tune comes first.
const noteKey=(name,n)=>'note '+name+' '+rootOf(name,n)
function* scout(place,library,trade){
  const order=(name,n)=>library.want(noteKey(name,n))
  for(let bar=0;bar<128;bar++){
    playBar(bar,place,order)
    if(bar>31)playLayers(bar-32,place,order,trade)
    if(bar%4===3)yield
  }
}
// Everything Nyx can touch, win or say, whatever the place.
function* props(library){
  const reward=rewards({grain(){},note:(name,n)=>library.want(noteKey(name,n))})
  for(const name of shotNames)for(let i=0;i<variety(name);i++)library.want('shot '+name+' '+i)
  yield
  for(const kind of ['chime','ring','crafted','served','posted','ride','greet','door','memory','award','rank','complete','learn',
    'summon','weave','rescue','arrive','crossing','aurora','mooncall']){reward(kind,1,0);yield}
  library.want(noteKey('nyx:m',0))
  for(let n=55;n<101;n+=2)library.want(noteKey('chime',n))
  for(const who of ['luna','otter','moth','owl','cat','rabbit','mouse']){
    yield
    for(const v of 'aeiou')library.want(noteKey(who+':'+v,0))
  }
}
// Wood and steel say less than a string section. Lift them to the same level.
const lift={brass:1.35}

// Run on the Web Audio clock. Schedule one bar at a time just ahead of
// the downbeat. A stalled frame never produces a backlog of missed bars.
export function soundscape(levels,roadAt,create=()=>new AudioContext(),library=tapes()){
  let ctx,mix,feet,world,reward,talk,paused=false,still=false,failed=false
  let music=-1,effects=-1,scenery=-1,duck=1,index=0,next=0,celebrating=0,festive=0,feast=0
  let place='',prepared='',then=0,common=props,scouts=[]
  // Keep the arrangement fixed for the bar but allocate voices only
  // as their start times enter the scheduling window.
  const pending=[],presence=Object.fromEntries(layers.map(k=>[k,0])),wanted={...presence}
  function prepare(where,trade){
    if(prepared!==where+trade){
      prepared=where+trade
      scouts=[scout(where,library,trade),...scouts.slice(-1)]
      if(common){scouts.push(common(library));common=null}
    }
    if(scouts.length&&scouts[0].next().done)scouts.shift()
    library.step(ctx?1.1:2.2)
  }
  function plan(bar,where,when,trade,from=when){
    const trim=lift[where]||1
    const keep=(name,n,delay,duration,level,pan,layer='',lag=0)=>{
      const at=when+delay+lag
      if(at>=from)pending.push({name,n,at,duration,level:level*trim,pan,layer})
    }
    playBar(bar,where,(name,n,delay,duration,level,pan)=>{
      keep(name,n,delay,duration,level,pan)
      // A second desk of strings, slightly sharp and slightly late. The harp
      // is answered by its own echo from the other side of the garden.
      if(name==='bow')keep(name,n+.052,delay,duration,.42*level,-pan,'',.038)
      if(name==='harp')keep(name,n+.03,delay,duration*.89,.17*level,-.48,'',.142)
    })
    playLayers(bar,where,keep,trade)
  }
  function schedule(now){
    let count=0
    for(const note of pending){
      if(note.at>now+.18){pending[count++]=note;continue}
      if(note.at<now)continue
      const {name,n,at,duration,level,pan,layer}=note
      const share=layer?presence[layer]:1-.45*presence.dream
      if(share>.04)mix.note(mix.music,name,n,at,duration,level*share,pan,layer?1:2)
    }
    pending.length=count
  }
  function refresh(){
    if(!ctx)return
    const quiet=paused||levels.muted
    const score=quiet?0:duck*levels.music/100,fx=quiet?0:levels.effects/100
    mix.open(!quiet)
    if(score!==music){
      // Step back quickly for a voice. Return without anyone noticing.
      mix.volume(mix.music,score,score<music ? .13 : music>0 ? .55 : .085)
      music=score
      if(!score){
        // Cancel queued notes too. A quick unmute must never replay a fanfare
        // or a phrase that was waiting for its turn when the game paused.
        pending.length=0
        if(next>ctx.currentTime+barLength)index--
        next=0
      }
    }
    if(fx!==effects){
      mix.volume(mix.effects,effects=fx)
      if(!fx)talk.hush()
    }
    // Musical puzzles get an uncluttered channel even if a bird call
    // or a distant clock was already scheduled before the first bell. A town
    // that stands still for a photograph makes no sound either.
    const ambient=duck===0||still?0:fx
    if(ambient!==scenery){
      mix.volume(mix.scenery,scenery=ambient)
      if(!ambient)world.reset()
    }
  }
  function build(){
    ctx=create()
    mix=mixer(ctx,library)
    const {note,grain,tone,brush,bed}=mix
    // The same few tools on each channel, with times counted from now.
    const kit=bus=>({
      note:(name,n,delay,length,level,pan=0,rank=1)=>note(bus,name,n,ctx.currentTime+delay,length,level,pan,rank),
      grain:(...a)=>grain(bus,...a),sound:(hz,length=.32,delay=0,level=.044,pan=0,end=hz)=>tone(bus,hz,length,delay,level,pan,end),
      brush:(...a)=>brush(bus,...a),bed:(...a)=>bed(bus,...a)
    })
    const near=kit(mix.scenery),front=kit(mix.effects)
    feet=foley(near,roadAt)
    world=ambience({...near,far:kit(mix.far)})
    reward=rewards({grain:front.grain,note:(name,n,delay,length,level,pan)=>front.note(name,n,delay,length,level,pan,3)})
    talk=chatter((...a)=>note(mix.effects,...a))
  }
  function unlock(){
    if(failed||levels.muted)return
    if(!ctx){
      try{
        build()
        refresh()
      }catch{
        ctx=null;failed=true
        return
      }
    }
    if(ctx.state==='suspended'||ctx.state==='interrupted')ctx.resume().catch(()=>{})
  }
  function audible(){return effects>0&&ctx?.state==='running'}
  function sound(hz,length=.32,delay=0,level=.044){
    if(!audible()||!(hz>0))return
    const n=69+12*Math.log2(inKey(hz)/440)
    mix.note(mix.effects,'chime',n,ctx.currentTime+Math.max(0,delay),length*.5,level,0,3,n,Math.max(.02,length*.16))
  }
  const great={complete:[11,.9],rank:[7,.55],summon:[5,.4],aurora:[1,0]}
  const fanfare=['complete','posted','served','summon','arrive','rank','memory','learn']
  function cue(kind,s,data){
    if(!audible())return
    const now=ctx.currentTime
    if(fanfare.includes(kind))celebrating=now+1.7
    if(great[kind]){festive=now+great[kind][0];feast=great[kind][1]}
    if(kind==='say')say(data,now)
    if(scenery>0)feet.cue(kind,s,now)
    if(duck===0&&(kind==='hint'||kind==='place'))return
    reward(kind,kind==='posted'?data&&data.best>data.post?.elapsed:data,now)
  }
  // `frozen` keeps the music and the cues and only quiets the world, whose
  // wind and wheels would otherwise hold the note they had when it stopped.
  function pause(value,frozen=false){
    paused=value;still=frozen
    refresh()
  }
  // Who said what, and has it been sung yet? The screen shows a line for as
  // long as it takes to read. The voice only needs to begin it.
  let heardAt=-9,spotlight=null,page=null,leaf=-1,line='',age=0,treasures=-1,passer=null,guide=0
  function say(text,now){
    const [name,words]=typeof text==='string'?text.split('  ·  '):[]
    if(!words||!people.has(name))return
    talk.say(words,people.get(name),now,name)
    heardAt=now
  }
  function listen(s,now){
    const a=s.visits,l=s.luna,dialog=a.dialog,panel=s.voyage.panel
    if(dialog!==spotlight){
      spotlight=dialog
      if(dialog&&['offer','chat','delivery'].includes(dialog.kind)){
        const host=dialog.target==='host',name=host?s.room?.host:s.room?.guest
        talk.say(dialog.line,people.get(name),now,name)
      }else if(dialog)talk.hush()
    }
    const row=panel?.lines?.[panel.index]
    if(panel!==page||row&&panel.index!==leaf){
      page=panel;leaf=panel?.index??-1
      if(row){if(people.has(row[0]))talk.say(row[1],people.get(row[0]),now,row[0])}
      else if(panel)talk.hush()
    }
    // The conversation owns its line. An older clock means it was said again.
    const speaking=l.voice>0&&l.line&&!dialog&&!panel
    if(speaking&&(l.line!==line||l.age<age-.05))talk.say(l.line,l.speaker==='Nyx'?'nyx':'luna',now)
    line=speaking?l.line:'';age=l.age
    // Without the words of an event, a passer-by still has a voice.
    const local=!panel&&a.speaking
    if(local&&local!==passer&&now-heardAt>.4)talk.say(local.line,people.get(local.name)||local.kind,now,local.name)
    passer=local
    const found=(l.memories?.size||0)+(l.postcards?.size||0)
    if(treasures>=0&&found===treasures+1){reward('memory',null,now);celebrating=now+1.7}
    treasures=found
    // Luna answers a mooncall by lighting the way. The light has a sound.
    if(l.guide>guide+.5)reward('mooncall',null,now)
    guide=l.guide||0
  }
  function update(s,stride,yaw){
    if(paused||levels.muted||!s||failed)return
    const here=arrangement(s)
    prepare(here,s.room?.trade)
    if(!ctx||ctx.state!=='running')return
    const now=ctx.currentTime,dt=Math.max(0,Math.min(.25,now-then))
    then=now
    if(effects>0){listen(s,now);talk.step(now)}
    const level=musicLevel(s,talk.speaking(now))*(now<celebrating&&!dawn(s) ? .42 : 1)
    if(duck!==level){duck=level;refresh()}
    mix.setSpace(echoOf(s));mix.step(now)
    mix.shade(s.luna.nap?3400:s.room?7200:s.visits.speaking||s.luna.voice>0?8500:15000)
    // Parts enter within half a second and take their time to leave.
    mood(s,stride,wanted,now<festive?feast:0,index>8)
    for(const k of layers){
      const rate=wanted[k]>presence[k]?3.4:.75
      presence[k]+=(wanted[k]-presence[k])*(1-Math.exp(-dt*rate))
    }
    if(music>0&&here!==place&&next>now+.24){
      // Through a door in the middle of a bar: the new band picks up the
      // melody exactly where the last one put it down.
      pending.length=0
      plan(index-1,here,next-barLength,s.room?.trade,now+.03)
    }
    place=here
    if(music>0&&next<=now+.18){
      next=Math.max(now+.012,next)
      plan(index++,here,next,s.room?.trade)
      next+=barLength
    }
    if(music>0)schedule(now)
    if(scenery>0){
      feet.update(s,stride,now,level)
      world.update(s,stride,now,level,yaw??s.yaw)
    }
  }
  return {unlock,refresh,pause,sound,cue,update,
    get voices(){return mix?.voices??0},
    get suspended(){return ctx?.state==='suspended'||ctx?.state==='interrupted'}}
}
