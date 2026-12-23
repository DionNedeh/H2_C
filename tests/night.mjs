// A whole night of The Borrowed Sky, played with the same keys as at home on
// the stage of stage.mjs. Only the walks are cut short. The player keeps a
// ledger of his own, and after every deed it has to agree with the journal,
// the map, Who's who, the title screen, the marker and the stored save.
import assert from 'node:assert/strict'
import {drawer,open} from './stage.mjs'
import {createPlayer} from '../src/motion.js'
import {installVisits,visitGoal} from '../src/visits.js'
import {installSave,saveKey} from '../src/save.js'
import {inn,shops,guestHouses,allAddresses} from '../src/places.js'
import {pip,chimes,landing,conductor,nursery,berths,phrases} from '../src/journey.js'
import {chapter,keepers,clock,shell,lens,prisms,wildlife,doors,wardPins,entryById} from '../src/almanac.js'
import {porters,cityOf} from '../src/isles.js'
import {districts,allDistricts} from '../src/land.js'
import {memories,postcards,conversations} from '../src/luna.js'
import {awardKeys,totalStars,ranks,rankAt,nextGoal} from '../src/progress.js'
import {journeyTotals,storyRows,atlasGroups} from '../src/journal.js'
import {people,peopleTotals} from '../src/whos-who.js'
import {whereabouts} from '../src/title.js'
import {beatCenter,melody,needle} from '../src/voyage.js'
import {letters} from '../src/letters.js'

const note=['KeyA','KeyS','KeyD'],flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const row=p=>[p.x,p.y,p.z]
// Everything about a night that a save has to bring back. What is on the
// screen for the moment, like a ride or an open panel, is not part of it.
export function record(s){
  const {quest:q,visits:a,voyage:v,journal:j,luna:l}=s
  return {
    earned:[...j.earned],trail:j.trail,auto:j.auto,rings:s.rings,unlocked:s.unlocked,finished:s.finished,
    memories:[...l.memories],postcards:[...l.postcards],marks:[...v.marks],
    // The last card counts as read once it is on screen.
    stage:chapter.filter(e=>v.marks.has(e.id)).length,prisms:[...v.prisms],best:v.best,
    done:[...a.done].sort(),orders:[...a.orders].map(([id,o])=>[id,o.progress]),letters:[...a.best].sort((x,y)=>x[0]<y[0]?-1:1),
    pin:a.pin?.id??null,post:a.post?[a.post.id,a.post.index,a.post.elapsed,a.post.origin,a.post.route.map(row)]:null,
    quest:q.stage==='music'?'shoal':q.stage==='choose'?(q.finale?'open':'arrival'):q.stage,docked:q.docked,finale:q.finale,
    berth:['open','choose'].includes(q.stage)&&q.finale?q.docked:q.berth,nursery:q.nursery,train:q.train,roundTrip:q.roundTrip,
    inn:row(q.inn),travel:q.travel,school:[q.school.length,q.school.keys.length],road:[q.road.length,q.road.keys.length],
    links:s.links.map(l=>[l.a,l.b,l.curve.points.map(row),l.hoop?row(l.hoop):null])
  }
}
export function revive(raw){
  const s=createPlayer(),visits=installVisits(s),file={getItem:()=>raw,setItem(_,x){file.next=x}}
  return {s,visits,save:installSave(s,file),file}
}
const said=text=>text.replace(/\s+/g,' ').trim()

export async function night({deep=false,storage=drawer(),each=()=>{},...how}={}){
  let g=await open({storage,...how})
  const stars=new Set(['district/0']),lights=new Set(),told=new Set(),met=new Set(['nyx','luna'])
  let deeds=0,chapterAt=0,rung=0
  const s=()=>g.player,run=(...x)=>g.run(...x)
  // The next deed waits until the star of a door or a rescue has closed, and
  // until the doors take a knock again.
  const tap=(...x)=>{g.tap(...x);while(g.d.wipe.busy||g.d.wipe.fresh)g.frame()}
  const E=()=>tap('KeyE')
  const lit=(...ids)=>{for(const id of ids){assert.ok(entryById.has(id),id);lights.add(id)}}
  const won=(...ids)=>{for(const id of ids){assert.ok(awardKeys.includes(id),id);stars.add(id)}}
  // Cut a walk short. The paws come down on the ground, as after a real one.
  function at(p,yaw=0){
    if(s().room)tap('KeyB')
    s().restore(p.x,p.z,yaw);g.frame();look()
  }
  // Standing in a district is what discovers it.
  function look(){
    const area=s().last,city=cityOf(area),d=allDistricts[area]
    if(flat(s().p,d.p)<=d.r)(city?lights:stars).add((city?'ward/':'district/')+area)
    if(!cityOf(area)&&flat(s().p,districts[1].p)<6)stars.add('leap')
  }
  const sorted=set=>[...set].sort()

  // ---- After every deed ----
  async function check(name){
    deeds++
    const p=s(),where='deed '+deeds+' · '+name
    assert.deepEqual(g.warnings,[],where)
    // The tally is exactly what has been done, neither less nor more.
    assert.deepEqual(sorted(p.journal.earned.keys()),sorted(stars),where)
    assert.deepEqual(sorted(p.voyage.marks),sorted(lights),where)
    assert.deepEqual(journeyTotals(p),{stars:stars.size,lights:lights.size,shared:told.size,
      complete:stars.size===54&&lights.size===54&&told.size===13},where)
    assert.equal(p.journal.trail,p.journal.auto?rankAt(stars.size):p.journal.trail,where)
    // The marker, the objective and the next goal lead somewhere.
    const goal=visitGoal(p),next=nextGoal(p)
    for(const {p:o,label} of [goal,next])assert.ok(label&&[o.x,o.y,o.z].every(Number.isFinite),where)
    assert.ok(said(g.text('task')),where+' has no objective')
    assert.ok([...row(p.p),...row(p.vel),p.yaw,p.bank,p.sprint].every(Number.isFinite),where)
    // People stay met.
    const known=new Set(people.filter(x=>x.known(p)).map(x=>x.id))
    for(const id of met)assert.ok(known.has(id),where+' forgot '+id)
    for(const id of known)met.add(id)
    // Close the page here and come back to the same night.
    g.page.fire(g.win,'pagehide')
    assert.equal(g.el('overlay').hidden,false,where)
    assert.equal(p.journal.status,'Saved in this browser',where)
    const raw=storage.getItem(saveKey),back=revive(raw)
    assert.ok(back.s.journal.restored,where+' '+back.s.journal.status)
    assert.deepEqual(record(back.s),record(p),where)
    if(p.voyage.stage===back.s.voyage.stage)assert.equal(nextGoal(back.s).label,nextGoal(p).label,where)
    assert.deepEqual(peopleTotals(back.s),peopleTotals(p),where)
    const {trip}=p.quest,here=p.visits.returnPoint?.p??p.p
    if(p.ground&&!trip&&!p.ride)assert.ok(flat(back.s.p,here)<1e-9&&cityOf(back.s.last)===cityOf(p.last),where)
    if(!trip&&p.voyage.stage===back.s.voyage.stage){
      const {place,...rest}=whereabouts(p),again=whereabouts(back.s)
      assert.deepEqual({...again,place},{...rest,place},where)
      assert.deepEqual([again.stars,again.lights],[[stars.size,totalStars],[lights.size,54]],where)
    }
    // A second reading of the same night stores the same words.
    back.save.flush()
    const words=JSON.parse(back.file.next??raw),first=JSON.parse(raw)
    delete words.checkpoint;delete first.checkpoint
    assert.deepEqual(words,first,where)
    await pages(where)
    // Every rank is announced once, after the words that are still on screen.
    if(rung<rankAt(stars.size))g.until(()=>g.stage.cues.includes('rank'),12)
    rung+=g.stage.cues.filter(c=>c==='rank').length;g.stage.cues.length=0
    assert.equal(rung,rankAt(stars.size),where)
    if(deep&&!(p.room||p.voyage.panel||p.voyage.run||p.quest.trip||['music','choose'].includes(p.quest.stage)))await reload(where)
    await each(g,where)
  }
  // Open the book at the next chapter and compare what is printed there.
  async function pages(where){
    const p=s()
    g.down('KeyJ');g.up('KeyJ')
    assert.equal(g.el('journal').hidden,false,where)
    const tabs=g.el('chapters').children,score=k=>said(tabs[k].lastElementChild.textContent)
    const cities=allAddresses.filter(r=>r.city)
    assert.deepEqual([0,1,2,4,5,6,7].map(score),[
      [...stars].filter(k=>!k.includes('/')).length+' / 9',lights.size+' / 54',told.size+' / 13',
      [...stars,...lights].filter(k=>/^(district|ward)\//.test(k)).length+' / 13',
      [...stars,...lights].filter(k=>k.startsWith('order/')).length+' / 31',
      [...stars,...lights].filter(k=>k.startsWith('post/')).length+' / 31',(rankAt(stars.size)+1)+' / 6'],where)
    const {met:n,all}=peopleTotals(p)
    assert.equal(score(3),n+' / '+all,where)
    const k=chapterAt++%tabs.length
    g.click(tabs[k])
    const records=g.el('records').children,lines=records.map(li=>said(li.textContent))
    assert.ok(records.length&&lines.every(Boolean),where)
    assert.equal(said(g.text('totalStars')),k===1?lights.size+' / 54 lights':stars.size+' / 54 stars',where)
    const done=list=>list.filter(li=>li.classList.contains('lit')).length
    if(k===0){
      assert.equal(done(records),storyRows(p).filter(r=>r.done).length,where)
      assert.ok(lines[0].includes('Stars'+stars.size+' / 54')&&lines[0].includes('Lights'+lights.size+' / 54'),where)
      const current=storyRows(p).filter(r=>r.current)
      assert.ok(current.length<2,where)
    }
    if(k===1)assert.equal(done(records),[...lights].filter(id=>/^(chapter|sketch|door)\//.test(id)).length,where)
    if(k===4)assert.equal(done(records),[...stars,...lights].filter(id=>/^(district|ward)\//.test(id)).length,where)
    if(k===5||k===6){
      const kind=k===5?'order/':'post/'
      assert.equal(records.length,31,where)
      assert.equal(done(records),[...stars,...lights].filter(id=>id.startsWith(kind)).length,where)
    }
    if(k===8)assert.equal(records.length,stars.size+lights.size,where)
    for(const [id,,left] of atlasGroups(p)){
      const kind={areas:'ward/',orders:'order/',post:'post/'}[id],of=id==='areas'?wardPins.map(w=>w.id):cities.map(r=>kind+r.id)
      assert.equal(left,of.filter(x=>!lights.has(x)).length,where)
    }
    // Turn to the map without closing the book first.
    g.click('journalMap')
    assert.equal(g.el('overlay').hidden,false,where)
    const orders=[...stars,...lights].filter(x=>x.startsWith('order/')).length,mail=[...stars,...lights].filter(x=>x.startsWith('post/')).length
    assert.equal(said(g.text('ledger')),orders+' / 31 orders served · '+p.visits.orders.size+' in progress · '+mail+' letters sent',where)
    assert.ok(said(g.text('storyName'))&&said(g.text('storyBrief'))&&said(g.text('destination')),where)
    const served=g.el('route').children.filter(o=>/^✉|^✦ .*  ·  /.test(o.textContent))
    assert.ok(g.el('route').children.length>30&&served.length>=mail,where)
    g.down('Escape');g.up('Escape')
    assert.ok(g.el('overlay').hidden&&g.el('journal').hidden,where)
    g.frame()
  }
  // Close the whole page and open it again, title and all.
  async function reload(where='a reload'){
    g.close()
    const before=record(s()),goal=nextGoal(s()).label
    g=await open({storage,...how,start:false})
    assert.deepEqual(record(s()),before,where)
    assert.equal(nextGoal(s()).label,goal,where)
    g.frame();run(.7)
    assert.equal(g.el('title').hidden,false,where)
    if(!g.el('titleStory').hidden){
      const at=whereabouts(s())
      assert.equal(g.text('titleStars'),stars.size+' / 54',where);assert.equal(g.text('titleLights'),lights.size+' / 54',where)
      assert.equal(g.text('titlePlace'),at.place,where)
      assert.equal(g.el('titleStarsBar').style.width,100*stars.size/54+'%',where)
    }
    tap('KeyF');run(.8)
    assert.equal(g.el('title').hidden,true,where)
  }

  // ---- Deeds ----
  const errors=()=>said(g.text('feedback'))+said(g.text('fieldReply'))
  // One bench after another, with a wrong answer first at every one.
  function bench(){
    const d=s().visits.dialog,step=s().visits.active.progress,still=()=>assert.equal(s().visits.active?.progress,step,d.title)
    assert.equal(g.el('service').hidden,false)
    if(d.kind==='pick'){
      assert.equal(g.el('items').children.length,3)
      tap(note[(d.answer+1)%3]);still();assert.ok(errors())
      tap(note[d.answer])
    }else if(d.kind==='time'){
      g.until(()=>Math.abs(d.needle-d.center)>.25);E();still();assert.ok(errors())
      g.until(()=>Math.abs(d.needle-d.center)<.06,30,1000/60);E()
    }else if(d.kind==='dial'){
      E();still();assert.ok(errors())
      tap('KeyA');tap('KeyD')
      for(let i=0;i<12&&d.hour!==d.answer;i++)tap(i%2?'KeyD':'Digit3')
      E()
    }else{
      assert.equal(d.kind,'trace')
      tap(note[d.pattern[0]]);tap(note[(d.pattern[1]+1)%3]);still();assert.equal(d.index,0)
      for(const n of d.pattern)tap(note[n])
    }
    assert.equal(s().visits.dialog,null,d.title);assert.equal(s().visits.active.progress,step+1,d.title)
  }
  const doorOf=r=>r===inn?s().quest.inn:r.door
  const spots={host:[0,-1.9],guest:[2.4,1.6],left:[-3.3,0],right:[3.3,0],back:[-3.3,-3.2]}
  const stand=k=>{s().p.set(spots[k][0],0,spots[k][1]);g.frame()}
  function enter(r){
    const d=doorOf(r)
    at(r===inn?{x:d.x+3,z:d.z}:d)
    if(r===inn)tap('KeyB')
    else E()
    assert.equal(s().room?.id,r.id,'the door of '+r.name)
    assert.equal(g.text('region'),r.name)
    const area=r===inn?null:r.city?'ward/':'district/'
    if(area)(r.city?lights:stars).add(area+wardOf(r))
    else stars.add('district/'+innArea())
    run(.4)
  }
  const near=(list,p)=>list.reduce((a,b)=>flat(a.p,p)<=flat(b.p,p)?a:b)
  const wardOf=r=>r.city?near(wardPins.filter(w=>w.city===r.city),r.door).area:near(districts,r.door).id
  const innArea=()=>near(districts,s().quest.inn).id
  async function serve(r,careful=false,then=()=>{}){
    enter(r)
    const kinds=[]
    // The workbench waits for the order, and the guest does as well.
    stand('left');E();assert.equal(s().visits.dialog,null)
    stand('guest');E();assert.equal(s().visits.dialog.kind,'chat');E()
    stand('host');E();assert.equal(s().visits.dialog.kind,'offer');tap('KeyX')
    assert.equal(s().visits.orders.has(r.id),false)
    E();E()
    assert.ok(s().visits.orders.has(r.id))
    for(let i=0;i<3;i++){
      const wrong=['left','right','back'].find(k=>k!==s().visits.target)
      stand(wrong);E();assert.equal(s().visits.dialog,null)
      if(careful&&i===1){tap('KeyB');await check(r.name+' left with '+i+' of 3');enter(r)}
      stand(s().visits.target);E()
      const {kind}=s().visits.dialog
      kinds.push(kind)
      if(careful){tap('KeyX');assert.equal(s().visits.dialog,null);E()}
      bench()
      if(careful)await check(r.name+' · '+kind)
    }
    stand('guest');E();assert.equal(s().visits.dialog.kind,'delivery');E()
    ;(r.city?lights:stars).add('order/'+r.id)
    assert.ok(s().visits.done.has(r.id));then()
    E();assert.equal(s().visits.dialog,null)
    await check(r.name+' served')
    return kinds
  }
  // From inside the shop to the postbox.
  async function deliver(r,careful=false){
    if(s().room?.id!==r.id)enter(r)
    tap('KeyP')
    const {post}=s().visits
    assert.equal(post?.id,r.id);assert.equal(s().room,null)
    if(careful){
      tap('KeyX');assert.equal(s().visits.post,null);await check('a letter given back')
      enter(r);tap('KeyP')
    }
    const p=s().visits.post
    assert.equal(g.el('errand').hidden,false)
    for(const [i,o] of p.route.entries()){
      if(careful&&i===3)await check('a letter on its way')
      at(o)
    }
    assert.equal(s().visits.post,null,r.name)
    ;(r.city?lights:stars).add('post/'+r.id)
    assert.ok(letters[r.id])
    await check('the letter of '+r.guest)
  }
  function talk(p,kind){
    at(p);E()
    assert.equal(s().voyage.panel?.kind,kind)
    assert.equal(g.el('encounter').hidden,false)
    const {lines}=s().voyage.panel
    for(let i=0;i<lines.length;i++)E()
    assert.equal(s().voyage.panel,null)
  }
  function follow(){
    const r=s().voyage.run
    assert.equal(g.el('errand').hidden,false)
    for(const [i,p] of r.path.entries()){
      s().p.copy(p)
      assert.ok(g.until(()=>r.index>i,12),r.name+' '+i);look()
    }
    assert.equal(s().voyage.run,null)
  }
  async function crossing(city,back=false){
    at(back?porters[city.id-1].p:conductor);E()
    assert.equal(s().voyage.panel?.kind,back?'return':'rail')
    if(!back)tap(note[city.id])
    E()
    assert.equal(s().quest.trip?.line?.city.id,city.id)
    g.until(()=>s().quest.trip?.phase==='cruise');await check('on the Skytrain')
    assert.ok(g.until(()=>!s().quest.trip,60))
    assert.equal(cityOf(s().last)?.id??0,back?0:city.id)
    at(s().p)
    await check('stepped off in '+(back?'Vesper':city.name))
  }
  async function hear(m){
    at(m.p);run(.3)
    if(!cityOf(m.region))assert.ok(said(g.text('task')))
    for(let i=0;i<20&&!(m.city?s().luna.postcards:s().luna.memories).has(m.region);i++)tap('KeyL')
    told.add(m.id)
    for(let i=0;i<6&&s().luna.chat;i++)tap('KeyL')
    assert.equal(s().luna.chat,null)
    await check('Luna · '+m.name)
  }
  return {get g(){return g},get s(){return s()},get deeds(){return deeds},stars,lights,told,met,at,E,tap,run,check,reload,serve,deliver,enter,stand,bench,talk,follow,crossing,hear,errors,won,lit}
}

// The night itself, from the first key to the last star.
export async function play(n){
  const {at,E,tap,run,check,won,lit}=n,s=()=>n.s,g=()=>n.g,kinds=new Set()
  // ---- The title and the prologue ----
  assert.equal(g().text('titlePrompt'),'Press any key to begin')
  tap('Space');run(1);await check('the first key')
  E();assert.equal(s().quest.stage,'intro')
  at(pip);E();won('pip');assert.equal(s().quest.stage,'shoal');await check('Pip')
  at(chimes);E();won('leap');assert.equal(s().quest.stage,'music')
  for(const [round,tune] of phrases.entries()){
    assert.equal(s().quest.round,round)
    g().until(()=>!s().quest.playing)
    tap(note[(tune[0]+1)%3]);assert.ok(s().quest.playing,'a wrong bell plays the call again')
    g().until(()=>!s().quest.playing);tap('KeyL');assert.equal(s().luna.echo,tune[0])
    if(!round){
      // Walk away in the middle and take it up again.
      tap('KeyX');assert.equal(s().quest.stage,'shoal');await check('left the bells');E();g().until(()=>!s().quest.playing)
    }
    for(const k of tune)tap(note[k])
  }
  assert.equal(s().quest.stage,'arrival');won('bells');await check('the inn’s call')
  await n.reload()
  const q=()=>s().quest
  for(const berth of [1,0]){
    if(berth)g().until(()=>flat(s().quest.inn,landing)<.05,20)
    else assert.match(storyRows(s()).find(r=>r.id==='festival').hint,/Bellwater/)
    at({x:q().inn.x+3,z:q().inn.z});E();assert.equal(q().stage,'choose')
    tap('KeyX');assert.equal(q().stage,berth?'arrival':'open');await check('Orla’s menu closed')
    E();tap(berth?'KeyA':'KeyD');tap(note[berth*2]);assert.equal(q().berth,berth)
    E();assert.equal(q().stage,'lead');await check('a road for the inn')
    // Lead it on foot for a while.
    at({x:-20,z:-28},berth?0:Math.PI);g().d.shot.cut(berth?0:Math.PI,.2)
    g().down('KeyW');run(1.4);g().up('KeyW');run(.5);await check('through the shallows')
    at(berths[berth].p);E();assert.equal(q().stage,'docking');await check('the inn is on its way')
    at({x:berths[berth].p.x+5,z:berths[berth].p.z})
    assert.ok(g().until(()=>q().stage==='open',60));won(berth?'moor':'festival');run(1)
    await check('moored in '+berths[berth].name)
    if(berth){
      at(conductor);E();assert.ok(q().trip&&!q().trip.line);await check('Cato’s circuit')
      assert.ok(g().until(()=>!q().trip,60));won('rail');at(conductor);await check('all the way round')
      await n.reload()
    }
  }
  at(nursery);E();won('tide');await check('the tide is up');E();E();await check('down and up again')
  for(const d of districts){at(d.p);await check(d.name)}
  // ---- Koi Leaps: a shortcut, then one through the ring ----
  const leap=(from,to,ring)=>{
    at(from);const yaw=Math.atan2(to.x-from.x,to.z-from.z)
    g().d.shot.cut(yaw,.2);g().down('KeyQ');g().frame();assert.ok(s().aim)
    if(ring){for(const code of note)if(code!=='KeyS'){
      g().down(code);for(let i=0;i<120&&!s().aim.aligned;i++)g().frame(1000/60);g().up(code);if(s().aim.aligned)break
    }assert.ok(s().aim.aligned)}
    assert.ok(!s().aim.blocked);g().up('KeyQ');g().frame();assert.ok(s().ride);g().until(()=>!s().ride);run(.5)
  }
  const [garden,pier,,,,quarter]=districts
  leap({x:garden.p.x+4,z:garden.p.z},quarter.p,false);won('weave');await check('a road of light')
  leap(pier.p,quarter.p,true);won('ring');assert.equal(s().rings,1);await check('through the ring')
  // ---- Luna's seven memories ----
  for(const m of memories)await n.hear(m)
  // ---- The nineteen doors of Vesper ----
  for(const [i,r] of [inn,...shops].entries()){
    for(const k of await n.serve(r,i<7))kinds.add(k)
    if(i%2)await n.deliver(r,i<5)
  }
  for(const [i,r] of [inn,...shops].entries())if(!(i%2))await n.deliver(r)
  assert.equal(n.stars.size,54);assert.match(nextGoal(s()).hint,/All stars lit/)
  assert.equal(s().journal.trail,ranks.length-1)
  // Every trail of the ranks can be worn, and the choice is kept.
  for(const i of [0,3,ranks.length-1]){
    tap('KeyJ');g().click(g().el('chapters').children[7])
    const b=g().el('records').children[i].querySelector('button')
    if(!b.disabled)g().click(b)
    tap('KeyJ');assert.equal(s().journal.trail,i);await check('the trail '+ranks[i].trail)
  }
  // ---- Secrets of the first shore, then the east ----
  const secrets=async city=>{
    for(const e of wildlife.filter(e=>e.city===city)){
      at(e.p);n.g.down('KeyW');run(.15);E();n.g.up('KeyW');assert.match(n.g.text('phrase'),/Stand still/);E()
      at(e.p);run(1);E();assert.match(n.g.text('speaker'),new RegExp(e.name));E();lit(e.id);await check(e.name)
    }
    for(const e of doors.filter(e=>e.city===city)){
      at(e.p);E();tap(note[(e.answer+1)%3]);assert.ok(n.errors());tap(note[e.answer]);E();lit(e.id);await check(e.name)
    }
  }
  const settle=async city=>{
    for(const w of wardPins.filter(w=>w.city===city)){at(w.p);lit(w.id);await check(w.name)}
    for(const m of postcards.filter(m=>m.city===city))await n.hear(m)
    await secrets(city)
    for(const r of guestHouses.filter(r=>r.city===city)){
      if(!s().visits.done.has(r.id))for(const k of await n.serve(r))kinds.add(k)
      await n.deliver(r)
    }
  }
  await secrets(null)
  const [brass,pearl]=[porters[0].city,porters[1].city]
  at(conductor);E();tap('KeyD');assert.match(n.errors(),/clock/);tap('KeyX')
  await n.crossing(brass);await n.crossing(brass,true);await n.crossing(brass)
  n.talk(keepers[0].p,'roux');lit('chapter/0');await check(chapter[0].name)
  await serveChapter(0,1)
  at(clock);E();tap('KeyL');assert.ok(n.errors())
  const d=()=>s().voyage.panel
  tap('KeyS');for(const k of [0,1,2])while(d()&&d().hands[k])tap(note[k])
  lit('chapter/2');await check(chapter[2].name)
  n.talk(clock,'race');tap('KeyX');assert.equal(s().voyage.run,null);await check('the minute got away')
  n.talk(clock,'race');n.follow();lit('chapter/3');assert.ok(s().voyage.best>0);await check(chapter[3].name)
  at(clock);E()
  for(let i=0;i<3;i++){
    n.g.until(()=>Math.abs(needle(d())-beatCenter(i))>.25);E();assert.equal(d().index,i);assert.ok(n.errors())
    n.g.until(()=>Math.abs(needle(d())-beatCenter(i))<.05,30,1000/60);E()
  }
  lit('chapter/4');await check(chapter[4].name)
  n.talk(clock,'race');n.follow();await check('raced once more')
  await settle(brass);await n.crossing(brass,true);await n.reload()
  await n.crossing(pearl)
  n.talk(keepers[1].p,'mira');lit('chapter/5');await check(chapter[5].name)
  await serveChapter(6,6)
  for(const [i,o] of prisms.entries()){
    at(o.p);E();E();assert.ok(n.errors());tap('KeyA');tap('KeyD')
    for(let k=0;k<o.target;k++)tap('KeyD')
    if(i<2)E()
    else lit('chapter/7')
    assert.equal(d(),null);await check(o.name)
  }
  n.talk(chapter[8].p,'nursery');n.follow();lit('chapter/8');await check(chapter[8].name)
  at(shell);E()
  for(const tune of melody){
    n.g.until(()=>!d().listen);tap('KeyL');assert.ok(n.errors());tap(note[(tune.at(-1)+1)%3]);assert.equal(d().index,0)
    for(const k of [...tune].reverse())tap(note[k])
  }
  lit('chapter/9');await check(chapter[9].name)
  await settle(pearl);await n.crossing(pearl,true)
  n.talk(chapter[10].p,'vigil');n.follow();lit('chapter/10');await check(chapter[10].name)
  assert.equal(nextGoal(s()).p.distanceTo(lens),0)
  assert.equal(n.lights.size,53);await n.reload()
  const {lines}=(at(lens),E(),d())
  for(let i=1;i<lines.length;i++)E()
  lit('chapter/11');await check('the last card');E();run(1);assert.equal(s().voyage.stage,12);await check(chapter[11].name)
  // ---- After the end ----
  assert.deepEqual([n.stars.size,n.lights.size,n.told.size],[54,54,13])
  n.talk(lens,'finale');await check('the ending once more');await n.reload()
  assert.deepEqual([...kinds].sort(),['dial','pick','time','trace'])
  assert.deepEqual([s().visits.done.size,s().visits.best.size,conversations.length],[31,31,13])
  assert.deepEqual([s().journal.earned.size,s().voyage.marks.size],[totalStars,entryById.size])
  async function serveChapter(house,stage){
    assert.equal(s().voyage.stage,stage)
    for(const k of await n.serve(guestHouses[house],false,()=>lit('chapter/'+stage)))kinds.add(k)
  }
  return n
}
