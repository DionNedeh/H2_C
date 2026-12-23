import {districtAt,districts} from './land.js'
import {brass,pearl,wards} from './isles.js'
import {inn,allAddresses,guestHouses,ramblers,residents} from './places.js'
import {keepers,doors} from './almanac.js'
import {memories} from './luna.js'
import {rankAt,ranks} from './progress.js'

// Everybody Nyx has met, written up in the journal. Nyx keeps the pages and
// Luna insisted on writing the one about him. Nothing here is saved: a page
// opens from the stars, lights, orders and memories the player already owns,
// so an old journal unlocks the people it has clearly met.
const has=id=>s=>s.journal.earned.has(id)
const lit=id=>s=>s.voyage.marks.has(id)
const told=i=>s=>s.luna.memories.has(i)
const card=id=>s=>s.luna.postcards.has(id)
const posted=id=>s=>s.visits.best.has(id)
const past=n=>s=>s.voyage.stage>=n
const visited=id=>s=>s.visits.orders.has(id)||s.visits.done.has(id)
const minute=guestHouses[0].id,index=guestHouses[6].id
const ward=p=>districtAt(p.x,p.z)
const seen=p=>lit('ward/'+ward(p))
const keeper=name=>keepers.find(k=>k.name===name)
const rambler=name=>ramblers.find(k=>k.name===name)
const near=p=>wards[ward(p)-districts.length].name
const secrets=(list,city)=>s=>list.filter(e=>e.city===city).every(e=>s.voyage.marks.has(e.id))
const always=()=>true
const local=(name,page)=>{
  const k=keeper(name)||rambler(name),p=k.p||k.center
  return {id:name.toLowerCase(),name,kind:k.kind,city:k.city.id,at:near(p)+' · '+k.city.name,known:seen(p),
    hint:'Somebody in '+near(p)+' would like a word.',...page}
}

export const people=[
  {id:'nyx',name:'Nyx',kind:'fox',city:0,lead:true,by:'Luna',at:'Wherever the lamps are lit',known:always,
    role:s=>'Fox · '+ranks[rankAt(s.journal.earned.size)].name,
    about:['Nyx said I could write this page if I stuck to the facts. Fact one: he is a fox. Fact two: the rest of him is mostly legs, ears and that coat. Fact three: when I missed the last train he didn’t scold me once.',
      'He stops for everybody. A lost inn, a sleepy moth, one very small fish. I have been watching people from a long way up for a long time, and I can tell you that not everybody stops.'],
    notes:[
      [has('leap'),'He can draw a road across the lake and ride a koi along it. He says anyone could do it. I have looked. They can’t.'],
      [has('moor'),'An entire inn put its feet where he walked. Now he checks behind him before he sits down.'],
      [told(6),'There is a pocket in his coat that is just my size. I mean to leave a crumb in it so he remembers.'],
      [card(7),'We tore our ticket in two. He has the half with the seat number. Mine says we’re travelling together.'],
      [past(5),'The gilt wings on his clasp are from Brasswick. It’s what you wear when you’ve given a town back its tomorrow.'],
      [past(12),'He asked a garden for a light and it gave him a moon. I asked him if he was surprised. He said no, he’d met the garden.']
    ]},
  {id:'luna',name:'Luna',kind:'moon',city:0,lead:true,at:'My shoulder, mostly',known:always,role:()=>'The moon, on her night off',
    about:['Luna is the moon. Not a piece of it and not a picture of it. She missed the midnight train, she is about the size of a crescent bun, and she has opinions about both.',
      'She waves at everyone, because somebody is always looking up. She packed for this trip herself. She packed a fork.'],
    notes:[
      [told(0),'Her own reflection interrupts her. She thinks it has dreadful manners. They’re very alike.'],
      [told(2),'Pipkin once baked a bun in her exact likeness. She calls it a brief but meaningful friendship.'],
      [told(3),'She heard the last whistle. She could have made that train. “Every night I get to see the whole world,” she told me. “Just once I wanted to be in it.”'],
      [told(5),'She used to count the inn’s windows to fall asleep. The one that stayed lit was Orla’s. Each of them thought she was keeping the other company.'],
      [card(8),'She keeps a spare second in a jar. It’s for the next time we have to say goodbye.'],
      [card(9),'She denies the apricots. There was jam on her nose.'],
      [past(10),'The shell gave her reflection back. It came home on the end of my own voice, singing.'],
      [s=>s.luna.memories.size===memories.length,'She asked for one night on the ground. Then she asked if we could borrow tomorrow, too.'],
      [past(12),'Up there she has a seat with the best view in the world. Down here she takes the long way home.']
    ]},
  {id:'pip',name:'Pip',kind:'otter',city:0,at:'The garden pond · Vesper',known:has('pip'),hint:'Look for a lantern beside the garden pond.',
    role:'Lamplighter',quote:'My fry remember every turn.',
    about:['Pip lights the lamps in the garden and looks after the little fish in the pond. Show the fry a path once and they will swim it for ever. It was Pip who knew that the pier bells could call a lost inn home.'],
    notes:[
      [has('bells'),'The fry still swim the very first road we showed them.'],
      [told(1),'One of the pier bells rings flat. Luna won’t have it mended. She says the fry sing the note that’s missing.'],
      [posted('lanterns0'),'Reed wrote to say that one of the fry took a shine to a lantern, circled the pond six times and led the parade on the seventh.'],
      [past(11),'Pip has been saving a little light in every window since the moon went missing. Nobody asked. That’s what a lamplighter is.']
    ]},
  {id:'orla',name:'Orla',kind:'owl',trade:'inn',city:0,at:'The Wandering Inn',known:s=>['choose','lead','docking','open'].includes(s.quest.stage)||has('moor')(s)||visited('inn')(s),
    hint:'Her inn is out on the lake. Call it with the pier bells.',role:'Keeper of the Wandering Inn',quote:'Stand clear of the front step. It’s a size twelve.',
    about:['Orla’s inn has legs, and she has long since stopped apologising for it. When it loses its way she doesn’t shout. She waits for somebody to walk ahead through the shallows, and the inn puts its feet where they walked.'],
    notes:[
      [has('festival'),'She has opened for two festivals now, one at each mooring. The inn remembers both. It taps its feet.'],
      [visited('inn'),'Bram had walked all night to get there. Orla had supper on before he’d said a word.'],
      [told(5),'One window is always lit for late arrivals. She has never once let it go out.']
    ]},
  {id:'cato',name:'Cato',kind:'cat',city:0,at:'The High Belfry · Vesper',known:has('rail'),hint:'Ride the Skytrain all the way round with its conductor.',
    role:'Conductor of the Skytrain',quote:'One loop of Vesper. Jump off wherever you like!',
    about:['Cato wouldn’t sound the whistle while the inn was lost. The train sat above the belfry with all its lamps lit until Orla was safe in port. That tells you most of what you need to know about Cato.'],
    notes:[
      [told(3),'There is one unused ticket on the platform below the train. Cato has never asked whose it is.'],
      [s=>s.journal.earned.size>=10,'Cato saves Luna a seat by the window every night. She rides on the roof and leaves little silver crumbs.'],
      [past(1),'The same train goes east to Brasswick and north to Pearlveil. Cato calls that a detour.']
    ]},
  {id:'nell',name:'Nell',kind:'moth',city:0,at:'Lotus Lagoon · Vesper',known:has('tide'),hint:'Ask the moth beside the lotus pool about the sea overhead.',
    role:'Keeper of the tide',quote:'The tide is rising! Look up for the whales.',
    about:['Nell can lift the whole lagoon into the air and hang it over the lotus pool like washing. There are whales in it. When it has been up long enough, Nell lets the tide rest for a while.'],
    notes:[
      [told(4),'The smallest whale is sure that Luna is an egg. She tried to hatch her once. She hums when she’s happy.'],
      [posted('lanterns2'),'Reed held up a lamp and a whale blinked back. Then she rolled over to show him the stars on her belly.']
    ]},
  local('Roux',{role:'Stationkeeper at Pendulum Quay',known:past(1),hint:'Somebody is waiting under the clocks on Pendulum Quay.',quote:'Your crescent punched a hole in midnight.',
    about:['Roux keeps the station on time. The station keeps moving the hands when Roux looks away. When we stepped off the train the whole quay had been living the same minute since Luna came down, and the first thing Roux gave us was a joke.'],
    notes:[
      [past(4),'We chased the minute through ten gold arches. Roux told us whose time we were racing. Our own.'],
      [past(5),'“We have tomorrow back!” I have never seen anybody so pleased about a Tuesday.'],
      [posted(minute),'Midge wrote to say the minute still walks backwards on Sundays. Roux says it has earned a day off.']
    ]}),
  {id:'midge',name:'Midge',kind:'rabbit',city:1,at:'The Thirteenth Hour · Brasswick',known:visited(minute),hint:'Ask for the stolen minute at The Thirteenth Hour.',
    role:'Catcher of a loose minute',quote:'There! The minute stopped biting.',
    about:['Midge found a minute running backwards down the street and simply picked it up. It bit. Midge held on. Without that we would all still be at one minute to twelve.'],
    notes:[[past(2),'The two of them parted as friends. I saw the minute wave.']]},
  {id:'fenn',name:'Fenn',kind:'cat',trade:'clockworks',city:1,at:'The Thirteenth Hour · Brasswick',known:visited(minute),hint:'The clockmaker at The Thirteenth Hour keeps odd hours.',
    role:'Clockmaker',about:['Fenn’s shop is named after an hour nobody else has room for. Give Fenn a silver gear and a steady paw and even a stolen minute will sit still and be mended.'],
    notes:[[past(3),'When the three great hands met at noon, Fenn’s whole shop struck thirteen.']]},
  local('Cricket',{role:'Regular on the hill',quote:'If it tastes familiar, you’re early.',about:['Cricket drinks tea that was brewed a day ahead, and will save you a cup for yesterday if you ask nicely.'],
    notes:[[posted('port1-teahouse'),'Tilly’s thank-you note arrived the day before we carried it. Cricket wasn’t surprised.']]}),
  local('Fenwick',{role:'Knocker at little doors',quote:'I tried a key once. It sneezed.',about:['There are small doors all over the islands and they only take answers. Fenwick has been collecting the questions.'],
    notes:[[secrets(doors,brass),'We told Fenwick what was behind both of Brasswick’s. A table laid for two and a paintbrush that shook itself dry.']]}),
  local('Peri',{role:'A very slow walker',quote:'I walked very slowly and it let me hear its heartbeat.',about:['Peri once met a small clock with whiskers and never quite got over it. Follow Peri’s advice in the orchards. Stand still. Let it come to you.'],
    notes:[[lit('sketch/2'),'I showed Peri my sketch of the tickmouse. We counted the turns of its tail together.']]}),
  local('Micael',{role:'Watchmender',quote:'She can fix a watch in her sleep.',about:['Micael’s smallest apprentice has whiskers, a winding tail and no idea that she is an apprentice. She does excellent work.'],notes:[]}),
  local('Soot',{role:'Cousin to a cinder moth',quote:'Tell her we’re having tea last Thursday.',about:['Soot finds warm little tracks along the eastern sea wall and always knows who left them.'],
    notes:[[lit('sketch/3'),'The flecks on a cinder moth’s wings are Sunday afternoons. Soot has a few as well, near the collar.']]}),
  local('Mira',{role:'Nurse to the lantern rays',known:past(6),hint:'Somebody is waiting on the Glass Landing.',quote:'My little rays used to follow your reflection home.',
    about:['Mira minds the nursery where the lantern rays sleep. When the moon’s reflection vanished the smallest ones lost their way, and she stood on the landing with a lamp every night in case they saw it.'],
    notes:[
      [past(9),'We walked the school home through the pools. The littlest kept stopping to look back, so everybody stopped.'],
      [s=>s.luna.postcards.size===6,'She strung Luna a crown, one pearl for every stop we made. It’s a perfect fit. Luna says all her best hats are.']
    ]}),
  {id:'tern',name:'Tern',kind:'owl',trade:'library',city:2,at:'The Sunken Index · Pearlveil',known:visited(index),hint:'The tide charts are kept at The Sunken Index.',
    role:'Librarian of the deep',about:['Tern keeps the tide charts in a library that has been under water more than once. The books have got used to it. Some of them have asked to go back.'],
    notes:[[past(7),'We drew a river in silver ink and three mirrors turned up along its banks. Tern filed them under M.']]},
  {id:'dimple',name:'Dimple',kind:'rabbit',city:2,at:'The Sunken Index · Pearlveil',known:visited(index),hint:'Somebody at The Sunken Index is looking for a river.',
    role:'Mapmaker',quote:'Read it by moonlight.',about:['Dimple wanted to find the place where the little rays were born, and wouldn’t settle for a map that only showed where things are now.'],
    notes:[[posted(index),'Dimple drew one small star there. By the time the ink was away a second had appeared beside it.']]},
  local('Coralie',{role:'Friend of bubbles',quote:'The smallest ones have whole thunderclouds inside.',about:['Please don’t pop the bubbles where Coralie can see you. Each one has weather in it, and somebody would have to put it back.'],notes:[]}),
  local('Kelp',{role:'Nearly a lighthouse',quote:'Then I found out about the standing still.',about:['Kelp wanted to be a lighthouse and still has the voice for it. These days Kelp walks along the shore and is a very good lighthouse to whoever happens to be next to them.'],notes:[]}),
  local('Vellum',{role:'Minder of reflections',quote:'Leave a saucer of starlight on the sill.',about:['In Pearlveil a reflection may wander off on its own. Vellum knows how to coax one back and how to be polite if it brings a friend.'],
    notes:[[past(10),'Luna asked Vellum how long a reflection usually stays cross. “About a saucer,” said Vellum.']]}),
  local('Beryl',{role:'Listener at low tide',quote:'Now I know why the bell sounds like a choir.',about:['On still nights Beryl walks the northwest shore and listens for a jellyfish with a veil.'],
    notes:[[lit('sketch/4'),'Tiny silver fish live in her skirts. When she sneezes the whole school changes direction. Beryl made me tell it twice.']]}),
  local('Tippet',{role:'Keeper of ribbons',quote:'I gave her a ribbon so she could find her tail.',about:['Tippet has a box full of ribbons and a long list of small creatures who might need one.'],
    notes:[[lit('sketch/5'),'The ribbon ray still wears hers. The grown-up rays pretend they don’t want one.']]})
]

// The six who stroll round Vesper every evening share a page.
export const strollers=residents().slice(0,6).map(({name,line},i)=>({
  name,kind:['cat','otter','moth','cat','moth','moth'][i],line:line.replace(/ Press \[B\] near its feet\.| Pin one and press \[T\] to face its door\./,'')
}))
export const strollersKnown=s=>s.journal.earned.has('pip')

// What the three shores are, in the words the game already uses for them.
export const lore=[
  {id:'lake',name:'The salt lake',art:'lake',known:always,
    text:'Three islands sit in one wide, shallow lake. In places it’s thin enough to walk on, and at night it holds the whole sky upside down. Sailfins skim the salt before a storm. If you’re lost, follow their ripples to dry land.'},
  {id:'light',name:'The borrowed light',art:'light',known:always,
    text:'Luna only wanted one night in the garden, but more things lean on the moon than you’d think. Without her light Orla’s inn forgot which way was home.',
    more:[
      [past(1),'In Brasswick a whole quay ran out of minutes.'],
      [past(6),'In Pearlveil the lantern rays couldn’t find their shell.'],
      [past(12),'So the windows lent her theirs. Now there is enough light for a moon up there and a moon down here.']
    ]},
  {id:'houses',name:'Walking houses',art:'inn',known:has('bells'),hint:'Ring the bells and see what answers.',
    text:'Some houses on the lake would rather not stay put. The Wandering Inn has feet, a front step in a size twelve and a good memory for roads. Show it a path once, lay a festival at the end of it, and it will know the way.'},
  {id:'vesper',name:'Vesper',art:0,known:always,
    text:'A garden town of wisteria, warm windows and shops that stay open for anyone still awake. The lamps go on early here and nobody hurries to put them out. Seven districts, one belfry, and a train that runs over the rooftops.'},
  {id:'brasswick',name:'Brasswick',art:1,known:s=>s.voyage.stage>=1||wards.some(w=>w.city===brass&&s.voyage.marks.has('ward/'+w.id)),hint:'East of Vesper, by Skytrain.',
    text:'Clocks, windmills and apricots, all on one hill. When Luna came down the quay stuck at one minute to midnight.',
    more:[[past(5),'Now the windmills turn, the bakers are up, and somebody always leans out of a window to ask what day it is.']]},
  {id:'pearlveil',name:'Pearlveil',art:2,known:s=>s.voyage.stage>=6||wards.some(w=>w.city===pearl&&s.voyage.marks.has('ward/'+w.id)),hint:'North of Vesper, by Skytrain.',
    text:'Glass landings, reefs and pearls full of sky. The tide here follows the moon’s reflection home every night.',
    more:[[past(10),'The great shell likes its tunes answered from right to left. Do it properly and it gives back what it has been keeping for you.']]}
]

export const pageNotes=(s,page)=>(page.notes||page.more||[]).filter(([open])=>open(s)).map(([,line])=>line)
export const roleOf=(s,page)=>typeof page.role==='function'?page.role(s):page.role
export const counterKnown=(s,room)=>visited(room.id)(s)
export function peopleTotals(s){
  const met=people.filter(p=>p.known(s)).length
  const served=allAddresses.filter(r=>r!==inn&&counterKnown(s,r)).length
  return {met,all:people.length,served,counters:allAddresses.length-1,pages:lore.filter(l=>l.known(s)).length,places:lore.length}
}
// Every light, star and story counts the same, so the last one makes a hundred.
export function completion({stars,lights,shared},{totalStars,totalLights,totalShared}){
  const all=totalStars+totalLights+totalShared,n=stars+lights+shared
  return n>=all?100:Math.min(99,Math.floor(n/all*100))
}
