import {here} from './land.js'
import {phrases} from './journey.js'
import {wards} from './isles.js'

// A memory is a conversation at a real place. These are separate from the
// 54 stars, so an existing completed constellation stays complete.
export const memories=[
  ['The moon in the pond',0,8,'On the garden path just south of Pip.',[
    'I waved at the moon in that pond for ten whole minutes.',
    'Did she wave back?',
    'Yes. Dreadful manners. She interrupted every time I spoke.'
  ]],
  ['A bell for two',4,-29,'On the promenade beside the pier bells.',[
    'That little bell rings flat. I used to sneak down here and tune it.',
    'It still sounds flat.',
    'Pip’s fry sing the missing note. I’d rather hear them.'
  ]],
  ['The crescent bun',-17,-53,'In the middle of the lantern market.',[
    'Pipkin made a bun in my exact likeness. A tiny masterpiece.',
    'Where is it?',
    'We had a brief but very meaningful friendship.'
  ]],
  ['One unused ticket',14,-58,'Below the Skytrain, a few steps from Cato.',[
    'I heard the last whistle, Nyx. I could have made that train.',
    'What stopped you?',
    'Every night I get to see the whole world. Just once I wanted to be in it.'
  ]],
  ['A whale’s secret',28,-6,'On the path south of the lotus pool.',[
    'The smallest whale thinks I’m an egg. She tried to hatch me once.',
    'You let her?',
    'It was cold. And she hums when she’s happy.'
  ]],
  ['A window left lit',-17,-36,'Follow the shallow road west from the pier.',[
    'I used to count the inn’s windows to fall asleep. One always stayed lit.',
    'Orla leaves it on for late arrivals.',
    'Oh. I thought I was the one keeping her company.'
  ]],
  ['A pocket of night',-31,-10,'At the eastern edge of the moth dance.',[
    'Could you fit a little piece of night in that coat?',
    'There’s a pocket just your size.',
    'Good. When I go back up there, you’ll have to come with me.'
  ]]
].map(([name,x,z,hint,lines],region)=>({id:'luna/'+region,region,name,p:here(x,z),hint,lines}))

export const duet=['We’ve seen every district. What do you want to do now?',
  'I asked for one night on the ground. Can we borrow tomorrow, too?']
// These six conversations have a separate album. Finding new places
// never changes the requirements for Luna's original gifts.
export const postcards=[
  ['Two halves of a ticket','I tore our ticket by mistake. You can have the half with the seat number.',
    'What did you get?','The part that says we’re travelling together.'],
  ['A spare second','The clock gave me a second for helping. I put it in a jar.',
    'What are you saving it for?','The next time we have to say goodbye.'],
  ['The apricot thief','That windmill has a sticky blade. I know who’s been eating the apricots.',
    'And the jam on your nose?','A very small windmill.'],
  ['The train below','There goes our train, swimming along under the glass.',
    'It’s a reflection, Luna.','I know. I’m waving to the two of us who stayed aboard.'],
  ['A very small sea','I could carry an ocean in a thimble if I left out the waves.',
    'Where would the rays sleep?','Oh. We’d better take the whole thing. Have you got a second thimble?'],
  ['The sound of a pearl','You can hear the sea in a shell. Do you know what the sea hears?',
    'What?','You and me, standing here whispering.']
].map(([name,...lines],i)=>{
  const w=wards[i]
  return {id:'postcard/'+i,city:w.city,region:w.id,p:w.p,name,lines,hint:'Find the floating letter in '+w.name+' · Press [L] to talk.'}
})
export const conversations=[...memories,...postcards]
export const heard=(l,m)=>(m.city?l.postcards:l.memories).has(m.region)
export function newLuna(){
  return {memories:new Set(),postcards:new Set(),chat:null,line:'',speaker:'Luna',voice:0,guide:0,cheer:0,
    echo:-1,echoTime:0,gliding:false,quiet:0,age:0,idle:0,nap:false,
    thought:0,aside:0,seenRings:0,onTrain:false,onKoi:false,look:null,room:null}
}
export function nearMemory(s){
  const m=conversations[s.last]
  if(!m||heard(s.luna,m)||s.visits.post||s.voyage?.run||s.room||!s.ground||s.ride||s.quest.trip)return null
  return m.p.distanceToSquared(s.p)<3.5**2?m:null
}
export function lunaAction(s){
  const q=s.quest,l=s.luna
  if(s.visits.dialog||s.voyage?.panel||q.stage==='choose')return ''
  if(q.stage==='music')return q.playing?'':'Echo a note'
  if(l.chat)return l.chat.index===l.chat.lines.length-1?'Close':'Next'
  if(s.aim)return s.aim.hoop&&l.memories.size>=3?'Tune ring':''
  if(q.trip||s.ride)return 'Chat'
  if(nearMemory(s))return 'Talk to Luna'
  if(l.gliding)return ''
  return 'Mooncall'
}

const musings=[
  'Nyx? If I fall asleep, tell the stars I’m out on important business.',
  'Do you think your shadow knows mine? They’ve been walking together all evening.',
  'I packed us a picnic. Well, I packed us a fork.',
  'I like it down here. You can hear the footsteps behind the windows.'
]
const railTalk=[
  'Cato saved me a window seat. I like the roof better.',
  'Look down there! That’s the road we taught the inn.',
  'We should wave. Someone’s always looking up.'
]
const koiTalk=['Faster! I want to see if my reflection can keep up.','That tickles all the way to my points!']
const visits=[
  'I can smell Bram’s supper from the chimney.',
  'Do you think they’d let me lick the icing off the spoon?',
  'If you see a spare minute in here, could I have it?',
  'A whole garden in little glass bottles.',
  'One of these lamps thinks we’re cousins.',
  'Shh. I want to hear how the story ends.',
  'I take my tea with two stars, please.'
]
const trades=['inn','bakery','clockworks','apothecary','lanterns','library','teahouse']

// The controller advances on the game clock. A pause stops conversation,
// the moving guide, cooldowns and expression cues together.
export function lunaStep(s,dt,k,signal){
  const l=s.luna,q=s.quest,a=s.visits
  const say=(line,who='Luna',duration=4.4)=>{
    l.speaker=who;l.line=line;l.voice=duration;l.age=0;l.quiet=12
    signal('lunaVoice',who)
  }
  const end=()=>{l.chat=null;l.voice=0;l.line=''}
  const call=k.call&&!k.cancel&&!k.reset
  const active=!!(call||k.jump||k.catch||k.door||k.cancel||k.reset||k.post)
  const still=s.ground&&!s.room&&!s.ride&&!s.aim&&!q.trip&&!a.post&&s.vel.lengthSq()<.04
  l.age+=dt;l.quiet-=dt
  l.voice=Math.max(0,l.voice-dt);l.cheer=Math.max(0,l.cheer-dt)
  l.guide=Math.max(0,l.guide-dt);l.echoTime=Math.max(0,l.echoTime-dt)
  if(!l.echoTime||q.stage!=='music'||q.playing||k.note!=null)l.echo=-1
  l.idle=still&&!l.voice&&!active&&!l.chat?l.idle+dt:0
  l.nap=l.idle>18
  if(l.room!==s.room){
    l.room=s.room;l.guide=0;end()
    if(s.room&&l.quiet<=0)say(visits[trades.indexOf(s.room.trade)]||'Shall we go in?')
  }
  if(a.dialog||s.voyage?.panel||q.stage==='choose'||q.stage==='music'){
    // Whoever thinks about an answer is not resting, and she stays awake for it.
    end();l.guide=l.idle=0;l.nap=false
    if(call&&q.stage==='music'&&!q.playing){
      l.echo=phrases[q.round][q.progress];l.echoTime=1.1
      signal('lunaEcho',l.echo)
    }
    return
  }
  if(l.chat&&(active&&!call||l.chat.spot.p.distanceToSquared(s.p)>4.5**2||s.ride||q.trip||s.aim))end()
  if(l.chat&&!l.voice)end()
  if(s.aim||q.trip||s.ride||k.reset||k.catch||k.door)l.guide=0
  if(call){
    l.idle=0;l.nap=false
    if(s.aim){
      if(l.memories.size>=3&&s.aim.hoop){
        l.cheer=.56
        say(s.aim.blocked?'I found the ring, but that path is blocked.':'There. Right through the middle!', 'Luna',2.4)
      }
      return
    }
    // Motion already consumed L if Q was released on this tick, even
    // when the tuned launch was blocked and there is no ride to show.
    if(k.aiming||k.cast)return
    if(q.trip||s.ride){
      const choices=q.trip?railTalk:koiTalk
      say(choices[l.thought++%choices.length]);return
    }
    const spot=l.chat?.spot||nearMemory(s)
    if(spot){
      l.guide=0
      if(!l.chat){
        const last=!spot.city&&l.memories.size===memories.length-1
        l.chat={spot,index:0,lines:last?[...spot.lines,...duet]:spot.lines}
        a.speaking=null
      }else if(++l.chat.index>=l.chat.lines.length){end();return}
      const i=l.chat.index
      say(l.chat.lines[i],i%2?'Nyx':'Luna',i===l.chat.lines.length-1?8:Infinity)
      if(i===2){
        const album=spot.city?l.postcards:l.memories
        album.add(spot.region);l.cheer=1.25
        if(a.pin===spot)a.pin=null
        signal('memory',spot)
      }
      return
    }
    if(l.gliding)return
    l.guide=6
    signal('mooncall')
    if(s.room)say(a.target==='exit'?'Back out into the night?':'I’ll light the way to the next stop.')
    else if(a.post)say(a.post.index===5?'Last stretch! I can see the postbox.':'I’ll catch the next chime’s light.')
    else if(a.pin)say('This way to '+a.pin.name+'. Follow my star!')
    else if(q.stage==='lead')say('I’ll point to the berth. Stay in the shallows so Orla can follow.')
    else if(q.stage==='intro')say('See that lantern? Pip knows every ripple in this pond.')
    else say(['Follow my star. Mind the flower beds!','A little moonlight for the road.','This way, longlegs!'][l.thought++%3])
    return
  }
  if(l.chat)return
  if(l.guide&&k.cancel){l.guide=0;end()}
  if(!l.voice)l.line=''
  // Occasional unsolicited lines only while unoccupied, never over a host
  // or a timed challenge. Re-entering a room does not restart a conversation.
  if(!a.post&&!a.speaking&&!s.voyage?.run&&l.quiet<=0&&!l.voice){
    if(l.idle>=9&&l.idle<10&&l.aside<musings.length)say(musings[l.aside++], 'Luna',5)
    else if(q.trip?.phase==='cruise'&&!l.onTrain){
      l.onTrain=true
      const trip=q.trip
      say(!trip.line?railTalk[0]:trip.returning?'There’s our little garden. I can pick out Pip’s lantern from here.':
        trip.line.city.id===1?'See that clock? It’s been a minute to midnight for an hour.':'Those pearls are full of sky. I can feel them pulling at my points.')
    }
    else if(s.ride&&!l.onKoi){l.onKoi=true;say(koiTalk[0])}
    else if(s.rings>l.seenRings)say('A perfect circle! I’ve always wanted to try being one.')
  }
  l.seenRings=s.rings
}
