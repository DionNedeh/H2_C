import test from 'node:test'
import assert from 'node:assert/strict'
import {createPlayer,v} from '../src/motion.js'
import {installVisits,visitGoal} from '../src/visits.js'
import {installSave} from '../src/save.js'
import {conductor,berths} from '../src/journey.js'
import {nextGoal,destinations,observeProgress,awardKeys} from '../src/progress.js'
import {atlasGroups,journeyTotals,shopRows} from '../src/journal.js'
import {atlas} from '../src/atlas.js'
import {conversations} from '../src/luna.js'
import {allAddresses,allShops,guestHouses} from '../src/places.js'
import {letters} from '../src/letters.js'
import {cities} from '../src/isles.js'
import {chapter,entryById,prisms,landmarks} from '../src/almanac.js'
import {storyBrief} from '../src/service-ui.js'
import {viewSettings} from '../src/settings.js'

function session(file=new Map()){
  const storage={getItem:key=>file.get(key)??null,setItem:(key,value)=>file.set(key,value)}
  const s=createPlayer(),visits=installVisits(s),save=installSave(s,storage)
  return {s,visits,save,file,storage}
}
function openRail(s){
  Object.assign(s.quest,{stage:'open',roundTrip:true,finale:1,train:true,docked:0})
  s.quest.inn.copy(berths[0].p)
  observeProgress(s)
}

test('Night Post reveals one distinct letter per receipt, including pre-release journals',()=>{
  const {s,file,save}=session()
  const rows=p=>shopRows(p,true,allAddresses)
  assert.equal(rows(s).filter(r=>r.letter).length,0)
  assert.deepEqual(Object.keys(letters).sort(),allAddresses.map(r=>r.id).sort())
  for(const room of allAddresses){
    s.visits.done.add(room.id)
    s.visits.best.set(room.id,36.5)
  }
  save.step(.01)
  assert.ok(![...file.values()][0].includes(letters.inn[1]))
  const back=session(file).s
  assert.ok(back.journal.restored)
  const mail=rows(back)
  assert.equal(mail.length,31)
  assert.equal(new Set(mail.map(row=>row.letter[1])).size,31)
  assert.ok(mail.every(row=>row.done&&row.letter[0]&&row.hint.includes('36.5')))
  assert.deepEqual(atlasGroups(back).map(group=>group[0]),['areas'])
})

test('The finale stays replayable while the journal points to a final postcard across the sea',()=>{
  const {s,save,file}=session()
  openRail(s)
  for(const id of awardKeys)s.journal.earned.set(id,0)
  s.voyage.marks=new Set(entryById.keys())
  s.voyage.stage=chapter.length
  s.voyage.prisms=prisms.map(p=>p.target)
  for(const room of allAddresses){
    s.visits.done.add(room.id)
    s.visits.best.set(room.id,44)
  }
  for(const m of conversations.slice(0,-1))(m.city?s.luna.postcards:s.luna.memories).add(m.region)
  assert.deepEqual(journeyTotals(s),{stars:54,lights:54,shared:12,complete:false})
  assert.equal(storyBrief(s)[0],'Epilogue')
  assert.equal(nextGoal(s).p,conductor)
  const card=conversations.at(-1)
  s.restore(card.p.x,card.p.z,0)
  assert.equal(nextGoal(s).p,card.p)
  s.luna.postcards.add(card.region)
  save.step(.01);save.flush()
  const back=session(file).s
  assert.equal(back.journal.restored,true)
  assert.deepEqual(journeyTotals(back),{stars:54,lights:54,shared:13,complete:true})
  assert.deepEqual(atlasGroups(back),[])
  assert.match(nextGoal(back).label,/Vesper/)
  back.restore(0,10,0)
  assert.match(nextGoal(back).hint,/All of Luna/)
})

test('Pause-map hit testing respects letterboxing and all islands, clearing markers on the train',()=>{
  const {s}=session()
  openRail(s)
  s.voyage.stage=7
  const ctx=new Proxy({createLinearGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]??(()=>{})})
  const draw=atlas({getContext:()=>ctx,getBoundingClientRect:()=>({width:400,height:225,left:29,top:70})})
  const ids=destinations.map(r=>r.id)
  assert.equal(new Set(ids).size,ids.length)
  for(const city of [undefined,...cities]){
    const {x,z}=city||{x:-2,z:-29}
    const scale=city?5.55:3.78
    s.restore(x,z,0);draw(s,0)
    const hit=p=>draw.pick(229+.5*scale*(p.x-x),182.5+.5*scale*(p.z-z))
    for(const place of [...allShops,...landmarks,...prisms].filter(r=>r.city===city))
      assert.equal(hit(place.door||place.p),place.id,place.name)
    if(!city){
      assert.equal(hit(s.quest.inn),'inn')
      assert.equal(hit(conductor),'rail')
    }
    assert.equal(draw.pick(31,125),undefined)
  }
  s.quest.trip={line:{}}
  draw(s,0)
  assert.equal(draw.pick(229,182.5),undefined)
})

test('The ticket opens on the pinned destination and respects the story lock',()=>{
  for(const [stage,index,choice] of [[6,0,1],[10,6,2],[2,6,1]]){
    const {s,visits}=session()
    openRail(s);s.voyage.stage=stage
    s.visits.pin=guestHouses[index]
    assert.equal(visitGoal(s).p,conductor)
    s.restore(conductor.x,conductor.z,0)
    visits.step(1/120,{move:v(),catch:true})
    assert.equal(s.voyage.panel.kind,'rail')
    assert.equal(s.voyage.panel.choice,choice)
  }
})

test('A cancelled finale stays open for replay, but leaving the end card records the ending once',()=>{
  const {s,visits}=session()
  openRail(s)
  const {p}=landmarks[0]
  s.restore(p.x,p.z+2.8,0)
  s.voyage.stage=chapter.length-1
  const press=(k='catch')=>visits.step(1/120,{move:v(),[k]:true})
  press();press('cancel')
  assert.equal(s.voyage.stage,chapter.length-1)
  for(let n=0;n<2;n++){
    press()
    const panel=s.voyage.panel
    assert.equal(panel.kind,'finale')
    for(let i=1;i<panel.lines.length;i++)press()
    press('cancel')
    assert.equal(s.voyage.stage,chapter.length)
    assert.equal(s.voyage.marks.size,1)
  }
  assert.ok(chapter.every(e=>e.memory&&e.memory!==e.hint))
})

test('Settings remember mouse and camera choices independently from progress and handle unavailable storage',()=>{
  const {file,storage}=session(),before=[...file.values()][0]
  const settings=viewSettings(()=>storage)
  Object.assign(settings.view,{invert:true,sensitivity:135,steady:true,high:false,opaque:true,sharp:true,dither:false})
  settings.save()
  assert.deepEqual(viewSettings(()=>storage).view,settings.view)
  assert.equal([...file.values()][0],before)
  assert.equal(viewSettings(()=>({getItem:()=>'{"sensitivity":-900}'})).view.sensitivity,100)
  const disabled=viewSettings(()=>{throw Error('disabled')})
  assert.deepEqual(disabled.view,{invert:false,sensitivity:100,steady:false,high:true,opaque:false,dither:true,sharp:false})
  disabled.save()
})
