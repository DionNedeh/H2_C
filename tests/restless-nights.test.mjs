import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {drawer,open} from './stage.mjs'
import {clear,dice,mischief,open as covered,release,step,witness} from './hands.mjs'
import {record,revive} from './night.mjs'
import {saveKey} from '../src/save.js'
import {journeyTotals} from '../src/journal.js'
import {nextGoal} from '../src/progress.js'

// Written by version 1.0.0 itself, at nine different places in the story.
const old=JSON.parse(readFileSync(new URL('nights-1.0.json',import.meta.url),'utf8')).map(night=>JSON.stringify(night))
const {NIGHTS=0,FIRST=1}=process.env

// What the browser holds is the night on the screen. A marker that Nyx has
// already reached may be gone, as it would be a moment later in the game.
function saved(g,where){
  g.page.fire(g.win,'pagehide')
  const {s}=revive(g.storage.getItem(saveKey)),now=record(g.player),then=record(s)
  assert.ok(s.journal.restored,where+' refuses its own save')
  if(!then.pin)now.pin=null
  assert.deepEqual(then,now,where)
}
async function restless(seed,actions,finish){
  const r=dice(seed),start=seed%5?old[seed%old.length]:null,trail=[]
  let g=await open({storage:drawer(start?{[saveKey]:start}:{}),reduced:r()<.2,compileTime:r()<.3?400:0}),look=witness(g)
  try{
    for(let n=1;n<=actions;n++){
      trail.push(r()<.3?step(g):mischief(g,r))
      look('after '+trail.at(-1))
      if(n%5===0)await new Promise(setImmediate)
      if(n%23===0)saved(g,'saved')
      if(n%90===0){
        // Everything can be closed again. Nyx stands still without a key once
        // the last of his way has run out, and walks with one.
        release(g);clear(g);g.run(.6);clear(g)
        g.until(()=>g.player.ground&&!g.player.ride,20);g.run(.6)
        assert.deepEqual([...g.d.keys],[],'a key that nobody holds')
        const s=g.player,from=s.p.clone();let moved=0
        if(s.ground&&!s.quest.trip&&!s.ride){
          g.run(.5);assert.ok(from.distanceTo(s.p)<.05,'walks alone')
          for(const k of ['KeyW','KeyA','KeyS','KeyD']){g.down(k);g.run(.5);g.up(k);moved=Math.max(moved,from.distanceTo(s.p))}
          assert.ok(moved>.3,'held by '+covered(g))
        }
        const {storage}=g;g.close();g=await open({storage});look=witness(g)
      }
    }
    release(g)
    for(let still=0,last='';finish&&!(journeyTotals(g.player).complete&&g.player.voyage.stage===12);){
      trail.push(step(g))
      const s=g.player,now=JSON.stringify([record(s),s.quest.progress,s.quest.round,!!s.room,s.voyage.run?.index,s.voyage.panel?.index,s.voyage.panel?.hands,s.visits.dialog?.index,s.visits.dialog?.hour])
      still=now===last?still+1:0;last=now
      assert.ok(still<40,'no way on: '+nextGoal(s).label+' · '+nextGoal(s).hint)
    }
    look('at the end');saved(g,'at the end')
  }catch(error){
    error.message='night '+seed+', after '+trail.length+' deeds ('+trail.slice(-8).join(', ')+'): '+error.message
    throw error
  }
}

test('nights of version 1.0 open, tell and store the same, and can be finished',async()=>{
  for(const [i,raw] of old.entries()){
    const {s,save,file}=revive(raw),d=JSON.parse(raw)
    assert.ok(s.journal.restored,'night '+i)
    assert.deepEqual([...s.journal.earned.keys()].filter(k=>!d.earned.some(e=>e[0]===k)),[],'night '+i)
    save.flush()
    // A shop may stand by now where somebody stopped, so the place can move.
    assert.deepEqual({...JSON.parse(file.next??raw),checkpoint:0},{...d,checkpoint:0},'night '+i)
  }
  await restless(3,0,true)
})

// Hands that press, click, close, unplug and leave at random, and between
// them a deed that gets on with the story. NIGHTS=200 plays longer ones to
// the very end, FIRST picks the first of them.
test('restless hands never break, lose or lock a night',async()=>{
  if(NIGHTS)for(let i=0;i<NIGHTS;i++)await restless(Number(FIRST)+i,900,true)
  else for(let seed=1;seed<=7;seed++)await restless(seed,110,false)
})
