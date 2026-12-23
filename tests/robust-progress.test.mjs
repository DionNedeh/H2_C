import test from 'node:test'
import assert from 'node:assert/strict'
import {createPlayer,v} from '../src/motion.js'
import {installVisits} from '../src/visits.js'
import {installSave,saveNotice} from '../src/save.js'
import {journalUI} from '../src/journal.js'
import {berths} from '../src/journey.js'
import {guestHouses,shops} from '../src/places.js'
import {chapter,lens,prisms} from '../src/almanac.js'

const finale='chapter/11'
function storage(raw=null){
  return {raw,writes:0,broken:null,
    getItem(){if(this.broken==='getItem')throw Error('busy');return this.raw},
    setItem(_,data){if(this.broken==='setItem')throw Error('full');this.raw=data;this.writes++}}
}
function session(file=storage()){
  const s=createPlayer(),visits=installVisits(s),save=installSave(s,file)
  function step(input){
    visits.step(1/120,{move:v(),bend:0,...input})
    save.step(1/120)
  }
  return {s,j:s.journal,file,save,visits,step}
}
const serve=(g,...rooms)=>{for(const r of rooms)g.s.visits.done.add(r.id);g.save.step(.01)}

test('one failed storage call costs no progress, and the next save catches up',()=>{
  for(const call of ['getItem','setItem']){
    const g=session(),{j,file}=g
    file.broken=call
    serve(g,shops[0])
    assert.match(j.status,/^Session only/)
    assert.ok(j.notice)
    // Still blocked a while later, then the room comes back.
    serve(g,shops[1]);g.save.step(7)
    assert.match(j.status,/^Session only/)
    file.broken=null
    g.save.step(7)
    assert.equal(j.status,'Saved in this browser')
    assert.equal(j.notice,'')
    const back=session(storage(file.raw))
    assert.ok(back.j.restored)
    assert.deepEqual([...back.j.earned],[...j.earned])
  }
})

test('a save that failed still gives way to another tab',()=>{
  const g=session(),{file}=g
  file.broken='setItem'
  serve(g,shops[0])
  file.broken=null
  const other=session(file)
  serve(other,shops[1],shops[2])
  const {raw,writes}=file
  g.save.step(7);serve(g,shops[3]);g.save.flush()
  assert.match(g.j.status,/another tab/)
  assert.equal(file.raw,raw)
  assert.equal(file.writes,writes)
})

test('every way of losing the save says what it means for the player',()=>{
  const said=[]
  const tell=j=>{assert.match(j.status,/^Session only/);said.push(j.notice)}
  // The stored record comes from another tab.
  let g=session()
  serve(session(g.file),shops[0]);g.save.step(7);tell(g.j)
  assert.match(g.j.notice,/another tab.*reload/i)
  // It is gone, so a reload would lose this night as well.
  g=session();g.file.raw=null;g.save.step(7);tell(g.j)
  assert.doesNotMatch(g.j.notice,/reload/i)
  assert.equal(g.file.raw,null)
  // It cannot be read.
  g=session(storage('{"version":9}'));g.save.step(7);tell(g.j)
  assert.equal(g.file.raw,'{"version":9}')
  // There is no room for it, or no storage at all.
  g=session();g.file.broken='setItem';serve(g,shops[0]);tell(g.j)
  g=session({getItem(){throw Error('blocked')}});tell(g.j)
  assert.ok(said.every(Boolean))
  assert.equal(new Set(said).size,said.length)
  assert.equal(session().j.notice,'')
})

test('the warning is spoken once and the journal button stays marked until saving works',()=>{
  const j={notice:''},said=[],marks=new Set()
  const step=saveNotice(j,{classList:{toggle:(name,on)=>on?marks.add(name):marks.delete(name)}},text=>said.push(text))
  step()
  assert.equal(said.length,0)
  j.notice='Lost'
  step();step()
  assert.deepEqual(said,['Lost'])
  assert.equal(marks.size,1)
  j.notice='';step();step()
  assert.equal(said.length,2)
  assert.match(said[1],/saving again/)
  assert.equal(marks.size,0)
})

// Stands in for any part of the page: every property is another such node.
function page(){
  const nodes=new Map()
  const node=()=>{
    const own=new Map([[Symbol.iterator,()=>[][Symbol.iterator]()],[Symbol.toPrimitive,()=>'']])
    return new Proxy(()=>{},{
      get:(_,k)=>own.get(k)??own.set(k,node()).get(k),
      set:(_,k,x)=>(own.set(k,x),true),
      apply:()=>node()
    })
  }
  return {node,el:id=>nodes.get(id)??nodes.set(id,node()).get(id)}
}
test('the journal passes the warning on as soon as no scene is in the way',t=>{
  const {node,el}=page(),old={}
  for(const [key,value] of Object.entries({document:node(),Option:function(){return node()},matchMedia:()=>({matches:true})})){
    old[key]=Object.getOwnPropertyDescriptor(globalThis,key)
    globalThis[key]=value
  }
  t.after(()=>{
    for(const key in old)if(old[key])Object.defineProperty(globalThis,key,old[key]);else delete globalThis[key]
  })
  const g=session(),said=[]
  const book=journalUI(el,g.s,{celebrate(){},warn:text=>said.push(text)})
  book.step(.1,false)
  assert.deepEqual(said,[])
  serve(session(g.file),shops[0]);g.save.step(7)
  book.step(.1,true)
  assert.deepEqual(said,[])
  book.step(.1,false);book.step(.1,false)
  assert.deepEqual(said,[g.j.notice])
})

test('the ending is kept from the moment its last card is on screen, however the player leaves',()=>{
  const ways={
    'closing the page':()=>{},
    'Back to garden':({s,visits})=>{visits.exit();s.rescue(true)},
    'putting the card away':({step})=>step({catch:true}),
    'leaving with X':({step})=>step({cancel:true})
  }
  for(const [name,leave] of Object.entries(ways)){
    const g=session(),{s,step}=g,a=s.voyage
    Object.assign(s.quest,{stage:'open',roundTrip:true,train:true,docked:0,finale:1})
    s.quest.inn.copy(berths[0].p)
    for(const e of chapter.slice(0,11))a.marks.add(e.id)
    a.stage=11;a.prisms=prisms.map(p=>p.target)
    for(const r of [guestHouses[0],guestHouses[6]])s.visits.done.add(r.id)
    s.restore(lens.x,lens.z+2.8,0)
    step()
    let lit=0
    a.onMark=entry=>{if(entry.id===finale)lit++}
    step({catch:true})
    assert.equal(a.panel.kind,'finale')
    const stored=()=>JSON.parse(g.file.raw).voyage.marks.includes(finale)
    while(a.panel.index<a.panel.lines.length-1){
      g.save.flush()
      assert.equal(stored(),false)
      step({catch:true})
    }
    assert.ok(stored(),name)
    leave(g)
    g.save.flush()
    const back=session(storage(g.file.raw)).s
    assert.ok(back.journal.restored,back.journal.status)
    assert.equal(back.voyage.stage,chapter.length,name)
    if(name==='closing the page')continue
    step()
    assert.equal(a.panel,null)
    assert.equal(a.stage,chapter.length,name)
    // The garden lights up as the card goes, not while it hides the view.
    assert.ok(a.firstLight>11,name)
    assert.equal(lit,1,name)
  }
})
