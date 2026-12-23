import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {createPlayer} from '../src/motion.js'
import {installVisits,activity} from '../src/visits.js'
import {installSave} from '../src/save.js'
import {allAddresses,allShops,guestHouses,residents,ramblers} from '../src/places.js'
import {chapter,entryById,wildlife,keepers,prisms,chase} from '../src/almanac.js'
import {conversations} from '../src/luna.js'
import {awardKeys,totalStars} from '../src/progress.js'
import {journeyTotals} from '../src/journal.js'
import {people,strollers,lore,pageNotes,roleOf,peopleTotals,completion,counterKnown} from '../src/whos-who.js'
import {cameo,hostCameo,guestCameo,luna,moods} from '../src/emblems.js'
import {wareFor,ware,sketch} from '../src/wares.js'
import {sector,gaugeAngle,gaugeArt,nearestTurn,chartArt,isles,berthArt,cores,couriers} from '../src/puzzle-art.js'
import {parsePrompt,speaker,spoken,portrait,wordPace} from '../src/dialogue.js'
import {readTag,errand} from '../src/hud-ui.js'
import {readComfort,applyComfort,comfortDefaults} from '../src/ui-settings.js'
import {moodOf} from '../src/luna-ui.js'
import {routeBetween,network,walk} from '../src/map-route.js'
import {chapterCrops,crop} from '../src/people-page.js'
import {elevation} from '../src/land.js'
import {pip,conductor,berths,nursery} from '../src/journey.js'
import {inkWith,writePrompt} from '../src/prompts.js'

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8')
const page=read('src/page.html')
function session(file=new Map()){
  const storage={getItem:key=>file.get(key)??null,setItem:(key,value)=>file.set(key,value)}
  const s=createPlayer(),visits=installVisits(s),save=installSave(s,storage)
  return {s,visits,save,file}
}
function complete(s){
  for(const id of awardKeys)s.journal.earned.set(id,0)
  Object.assign(s.quest,{stage:'open',roundTrip:true,finale:1,train:true,docked:0})
  s.quest.inn.copy(berths[0].p)
  s.voyage.marks=new Set(entryById.keys())
  s.voyage.stage=chapter.length
  s.voyage.prisms=prisms.map(p=>p.target)
  for(const room of allAddresses){
    s.visits.done.add(room.id);s.visits.best.set(room.id,40)
    s.visits.orders.delete(room.id)
  }
  for(const m of conversations)(m.city?s.luna.postcards:s.luna.memories).add(m.region)
}

test('Who’s who opens with Nyx and Luna alone and fills up as people are met',()=>{
  const {s}=session()
  const known=()=>people.filter(p=>p.known(s)).map(p=>p.id)
  assert.deepEqual(known(),['nyx','luna'])
  s.journal.earned.set('pip',0)
  assert.deepEqual(known(),['nyx','luna','pip'])
  s.quest.stage='arrival'
  assert.ok(!known().includes('orla'))
  s.quest.stage='choose'
  assert.ok(known().includes('orla'))
  // Ringing for the inn again later must not forget who keeps it.
  s.journal.earned.set('moor',5);s.quest.stage='music'
  assert.ok(known().includes('orla'))
  s.journal.earned.set('rail',3);s.journal.earned.set('tide',4)
  assert.deepEqual(known(),['nyx','luna','pip','orla','cato','nell'])
  s.voyage.stage=1
  assert.ok(known().includes('roux'))
  assert.ok(!known().includes('midge')&&!known().includes('mira'))
  s.visits.orders.set(guestHouses[0].id,{id:guestHouses[0].id,progress:0})
  assert.ok(known().includes('midge')&&known().includes('fenn'))
  s.voyage.stage=6
  assert.ok(known().includes('mira'))
  complete(s)
  assert.equal(known().length,people.length)
  assert.deepEqual(peopleTotals(s),{met:people.length,all:people.length,served:30,counters:30,pages:lore.length,places:lore.length})
})

test('The pages are derived from the existing save and add nothing to it',()=>{
  const {s,save,file}=session()
  const keys=raw=>Object.keys(JSON.parse(raw)).sort()
  save.flush()
  const before=keys([...file.values()][0])
  complete(s)
  for(const p of people){p.known(s);pageNotes(s,p);roleOf(s,p)}
  save.flush()
  assert.deepEqual(keys([...file.values()][0]),before)
  const back=session(file).s
  assert.deepEqual(peopleTotals(back),peopleTotals(s))
  for(const p of people)assert.deepEqual(pageNotes(back,p),pageNotes(s,p),p.id)
})

test('Every resident, keeper and rambler has a written page with a face',()=>{
  const {s}=session()
  complete(s)
  assert.equal(new Set(people.map(p=>p.id)).size,people.length)
  for(const name of ['Nyx','Luna','Pip','Orla','Cato','Nell','Midge','Roux','Mira',...keepers.map(k=>k.name),...ramblers.map(r=>r.name)])
    assert.ok(people.some(p=>p.name===name),name)
  for(const p of people){
    assert.ok(roleOf(s,p)&&p.at&&p.about.length&&p.about.every(line=>line.length>30),p.id)
    assert.ok(p.lead||p.hint.length>10,p.id+' has nothing to say before you meet')
    assert.equal(pageNotes(s,p).length,(p.notes||[]).length,p.id+' has a note that never opens')
    assert.doesNotMatch(JSON.stringify([p.at,p.about,p.notes,p.hint,p.quote]),/undefined|NaN|\bTODO\b/)
    assert.match(cameo(p),/^<svg class="cameo"/)
    assert.match(cameo(p,{known:false}),/unknown/)
    assert.doesNotMatch(cameo(p),/undefined|NaN/)
  }
  assert.deepEqual(strollers.map(r=>r.name),residents().slice(0,6).map(r=>r.name))
  for(const room of allAddresses){
    assert.ok(counterKnown(s,room))
    for(const face of [hostCameo(room),guestCameo(room)])assert.doesNotMatch(cameo(face),/undefined|NaN/,room.id)
  }
  for(const l of lore)assert.ok(l.known(s)&&l.text.length>60,l.id)
})

test('A blank page never gives away a later chapter',()=>{
  const {s}=session()
  const hidden=people.filter(p=>!p.known(s))
  assert.ok(hidden.every(p=>!p.hint.includes(p.name)))
  const told=lore.filter(l=>l.known(s)).flatMap(l=>[l.text,...pageNotes(s,l)]).join(' ')
  assert.doesNotMatch(told,/Brasswick|Pearlveil|Roux|Mira/)
  assert.doesNotMatch(people.filter(p=>p.known(s)).flatMap(p=>[...p.about,...pageNotes(s,p)]).join(' '),/Brasswick|Pearlveil|second moon/)
})

test('The night is only complete with every star, light and story',()=>{
  const all={totalStars,totalLights:entryById.size,totalShared:conversations.length}
  const {s}=session()
  assert.equal(completion(journeyTotals(s),all),0)
  complete(s)
  assert.equal(completion(journeyTotals(s),all),100)
  s.luna.postcards.delete(conversations.at(-1).region)
  assert.equal(completion(journeyTotals(s),all),99)
})

test('Every workbench choice, creature and speaker has its own drawing',()=>{
  for(const room of allAddresses)for(let stage=0;stage<3;stage++){
    const d=activity(room,stage)
    if(d.kind!=='pick')continue
    assert.equal(d.choices.length,3)
    for(const name of d.choices){
      assert.ok(wareFor(room.trade,name),room.trade+' has no picture of '+name)
      assert.doesNotMatch(ware(room.trade,name),/undefined|NaN/)
    }
  }
  for(const w of wildlife){
    assert.match(sketch(w.kind),/<path|<ellipse/,w.kind)
    assert.doesNotMatch(sketch(w.kind),/undefined|NaN/)
  }
  for(const name of [...people,...strollers].map(p=>p.name).concat(allAddresses.map(r=>r.host)))
    assert.match(portrait(name),/<svg/,name)
  assert.equal(portrait('Nobody'),'')
  assert.equal(speaker('Nobody'),undefined)
})

test('A spoken line is told apart from a plain notice',()=>{
  assert.deepEqual(spoken('Pip  ·  My fry remember every turn.'),{name:'Pip',line:'My fry remember every turn.'})
  assert.equal(spoken('Moonfall · Hold [Space] while falling to glide'),null)
  assert.equal(spoken('Best time  ·  38.2 s'),null)
  assert.equal(wordPace(5),34)
  assert.ok(wordPace(60)*60<=600)
})

test('Prompts become groups of caps and words without losing any of either',()=>{
  const groups=parsePrompt('[A] [S] [D]  ·  Choose     [X]  ·  Step back')
  assert.equal(groups.length,2)
  assert.deepEqual(groups[0].filter(p=>p.keys).flatMap(p=>p.keys),['[A]','[S]','[D]'])
  assert.deepEqual(groups[1],[{keys:['[X]'],run:'[X]'},{text:' Step back'}])
  assert.deepEqual(parsePrompt('Luna missed the midnight train.'),[[{text:'Luna missed the midnight train.'}]])
  assert.deepEqual(parsePrompt(''),[])
  // Punctuation stays against its cap.
  assert.equal(parsePrompt('Press [E], then wait.')[0][2].text,', then wait.')
})

test('Painted prompts still hear about a new controller',()=>{
  const painted=[],plain={textContent:'',dataset:{}},fancy={textContent:'',dataset:{ink:'caps'}}
  inkWith((node,text)=>painted.push(text))
  writePrompt(plain,'Press [E]');writePrompt(fancy,'Press [E]')
  assert.equal(plain.textContent,'Press E')
  assert.deepEqual(painted,['Press [E]'])
  inkWith(null)
})

test('The marker keeps its distance and its direction apart from its name',()=>{
  assert.deepEqual(readTag('Pip · lamplighter  ·  17 m'),{left:false,label:'Pip · lamplighter',metres:'17',right:false})
  assert.deepEqual(readTag('‹  Wind chime 3 / 5  ·  8 m'),{left:true,label:'Wind chime 3 / 5',metres:'8',right:false})
  assert.deepEqual(readTag('Runaway minute · 5 / 10  ·  114 m  ›'),{left:false,label:'Runaway minute · 5 / 10',metres:'114',right:true})
  assert.deepEqual(readTag('The orrery'),{left:false,label:'The orrery',metres:'',right:false})
})

test('The errand clock follows deliveries, races and lessons, and rests otherwise',()=>{
  const {s}=session()
  assert.equal(errand(s),null)
  s.visits.best.set('lanterns0',31)
  s.visits.post={id:'lanterns0',index:2,elapsed:12.3,route:[1,2,3,4,5]}
  assert.deepEqual(errand(s),{kind:'post',name:'Night Post',done:2,all:5,time:12.3,best:31})
  s.visits.post=null
  s.voyage.best=0
  s.voyage.run={kind:'race',name:'Runaway minute',path:chase,index:3,time:8,rest:0}
  assert.equal(errand(s).best,0);assert.equal(errand(s).time,8)
  s.voyage.run={kind:'nursery',name:'A bedtime glow',path:[1,2],index:1,time:3,rest:1}
  assert.equal(errand(s).time,null);assert.equal(errand(s).waiting,true)
  for(const kind of ['post','race','nursery','vigil'])assert.match(couriers[kind],/<path/,kind)
})

test('Instrument drawings are finite and their hands take the short way round',()=>{
  assert.equal(gaugeAngle(.5),0)
  assert.equal(gaugeAngle(0),-gaugeAngle(1))
  assert.doesNotMatch(sector(0,0,10,5,-1,1),/NaN|undefined/)
  for(const core of Object.keys(cores))assert.doesNotMatch(gaugeArt({center:.62,half:.08,core}),/NaN|undefined/)
  assert.doesNotMatch(chartArt([0,1,2,1,0],['A','S','D']),/NaN|undefined/)
  assert.ok(isles.length>=3&&berthArt.length===berths.length)
  let turn=0
  for(const hour of [11,10,11,0,1,0,11]){
    const next=nearestTurn(turn,hour,12)
    assert.equal(((next%12)+12)%12,hour)
    assert.ok(Math.abs(next-turn)<=6)
    turn=next
  }
})

test('Luna’s face follows the conversation',()=>{
  const l={cheer:0,gliding:false,nap:false,echo:-1,speaker:'Luna',line:'I waved at the moon in that pond.'}
  assert.equal(moodOf(l,false),'smile')
  assert.equal(moodOf(l,true),'talk')
  assert.equal(moodOf({...l,line:'Oh! A whale.'},true),'wow')
  assert.equal(moodOf({...l,speaker:'Nyx'},true),'smile')
  assert.equal(moodOf({...l,nap:true},false),'nap')
  assert.equal(moodOf({...l,cheer:1,nap:true},false),'cheer')
  for(const mood of moods)assert.match(luna(mood),new RegExp('data-mood="'+mood+'"'))
})

test('Reading comfort survives a missing or damaged setting',()=>{
  for(const raw of [null,'','{','null','[]','{"large":"yes","contrast":1}'])assert.deepEqual(readComfort(raw),comfortDefaults)
  assert.deepEqual(readComfort('{"large":true,"contrast":true}'),{large:true,contrast:true})
  const classes=new Set(),root={classList:{toggle:(name,on)=>on?classes.add(name):classes.delete(name)}}
  applyComfort(root,{large:true,contrast:false})
  assert.deepEqual([...classes],['largeText'])
  for(const name of ['.largeText','.highContrast'])assert.ok((page+read('src/wayfinding.css')).includes(name),name)
})

test('The dotted way on the map keeps to the streets and stays on dry land',()=>{
  for(const [a,b] of [[pip,conductor],[pip,nursery],[conductor,pip],...allShops.filter(r=>!r.city).map(r=>[pip,r.door])]){
    const path=routeBetween(0,a,b)
    assert.equal(path[0],a);assert.equal(path.at(-1),b)
    assert.ok(path.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.z)))
    const length=path.slice(1).reduce((sum,p,i)=>sum+Math.hypot(p.x-path[i].x,p.z-path[i].z),0)
    assert.ok(length<=Math.hypot(a.x-b.x,a.z-b.z)*2.3+16)
    for(const p of path.slice(1,-1))assert.ok(elevation(p.x,p.z)>-.3,'the way leads into the lake')
  }
  for(const room of guestHouses){
    const id=room.city.id,from=guestHouses.find(r=>r.city===room.city).door
    const path=routeBetween(id,from,room.door)
    assert.equal(path.at(-1),room.door)
  }
  const two=network([[{x:0,z:0},{x:20,z:0}],[{x:60,z:0},{x:80,z:0}]])
  assert.equal(walk(two,{x:0,z:0},{x:80,z:0}).length,2)
})

test('Every element the interface asks for is on the page exactly once',()=>{
  const ids=[...page.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1])
  assert.equal(new Set(ids).size,ids.length)
  const have=new Set(ids)
  for(const file of readdirSync(new URL('../src',import.meta.url)).filter(f=>f.endsWith('.js'))){
    for(const [,id] of read('src/'+file).matchAll(/\bel\('([A-Za-z]+)'\)/g))assert.ok(have.has(id),file+' looks for #'+id)
  }
  for(const [,refs] of page.matchAll(/aria-(?:labelledby|controls|describedby)="([^"]+)"/g))
    for(const id of refs.split(' '))assert.ok(have.has(id),'aria points at #'+id)
  for(const tab of ['controls','settings','credits'])assert.ok(have.has(tab+'Tab')&&have.has(tab+'Page'))
})

test('Every chapter has a painted head cut from inside the picture',()=>{
  const source=read('src/journal.js'),at=source.indexOf('const tabs=['),tabs=source.slice(at,source.indexOf('\n]',at))
  for(const [id,[x,y,w]] of Object.entries(chapterCrops)){
    assert.ok(tabs.includes("['"+id+"'"),id)
    assert.ok(x>=0&&y>=0&&x+w<=1672&&y+w*.15<=941,id)
    assert.doesNotMatch(crop(x,y,w,.15),/NaN|Infinity|:-/)
  }
  assert.equal(tabs.match(/\n?\s*\['|,\['/g).length,Object.keys(chapterCrops).length)
})

test('Credits are short, honest and name the library and its licence',()=>{
  const credits=page.slice(page.indexOf('id="creditsPage"'),page.indexOf('</section>',page.indexOf('id="creditsPage"')))
  for(const phrase of ['The Borrowed Sky','Three.js','MIT','Thank you for playing'])assert.ok(credits.includes(phrase),phrase)
})
