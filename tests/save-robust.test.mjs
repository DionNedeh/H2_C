import test from 'node:test'
import assert from 'node:assert/strict'
import {createPlayer} from '../src/motion.js'
import {installVisits} from '../src/visits.js'
import {installSave,saveKey} from '../src/save.js'
import {asideKey,bringBack,keepKey,settle,startOver} from '../src/adventure.js'
import {allAddresses,guestHouses} from '../src/places.js'
import {berths} from '../src/journey.js'
import {chapter,prisms} from '../src/almanac.js'

// A drawer that a browser can close, fill, lock or empty at any moment.
function drawer(entries={}){
  const map=new Map(Object.entries(entries))
  return {map,calls:0,stop:Infinity,after:Infinity,refuse(){},
    call(kind,key){if(++this.calls>this.stop)throw Error('The page is gone');if(this.calls===this.after)this.refuse(kind,key)},
    getItem(k){this.call('get',k);return map.get(k)??null},
    setItem(k,x){this.call('set',k);map.set(k,String(x))},
    removeItem(k){this.call('remove',k);map.delete(k)}}
}
function game(file){
  const s=createPlayer(),visits=installVisits(s),save=installSave(s,file)
  return {s,visits,save,file}
}
// A night far into the voyage with something in every part of the record.
function late(){
  const {s,save,file}=game(drawer()),q=s.quest
  Object.assign(q,{stage:'open',roundTrip:true,train:true,finale:3,docked:0,berth:0,nursery:true})
  q.inn.copy(berths[0].p);s.unlocked=true;s.rings=2
  for(const e of chapter.slice(0,9))s.voyage.marks.add(e.id)
  Object.assign(s.voyage,{stage:9,best:31.5,prisms:prisms.map(p=>p.target)})
  for(const r of allAddresses.slice(0,6)){s.visits.done.add(r.id);s.visits.best.set(r.id,20)}
  for(const r of [guestHouses[0],guestHouses[6]]){s.visits.done.add(r.id);s.voyage.marks.add('order/'+r.id)}
  s.visits.orders.set(allAddresses[9].id,{id:allAddresses[9].id,progress:2})
  for(let i=0;i<30;i++)q.school.add(s.p.clone().setX(i))
  s.luna.memories.add(2);save.step(1);save.flush()
  return {s,save,file,raw:file.map.get(saveKey)}
}

test('what a later version adds to a night travels through this one untouched',()=>{
  const {raw}=late(),data=JSON.parse(raw)
  const sequel={ship:'Moth',cargo:[1,null,{deep:'“tea”'}]}
  data.sequel=sequel;data.voyage.north={marks:['isle/1'],best:7.25};data['with "quotes"\n']=0
  // A plain assignment would set the prototype instead of a field.
  const text=JSON.stringify(data).replace(/}$/,',"__proto__":{"x":1},"constructor":"mine"}')
  const file=drawer({[saveKey]:text}),{s,save}=game(file)
  assert.ok(s.journal.restored)
  for(let i=0;i<3;i++){
    s.rings++;s.journal.dirty=true;save.step(1)
    const back=JSON.parse(file.map.get(saveKey))
    assert.equal(back.rings,data.rings+i+1)
    assert.deepEqual([back.sequel,back.voyage.north,back['with "quotes"\n'],back.constructor],[sequel,data.voyage.north,0,'mine'])
    assert.deepEqual(Object.getOwnPropertyDescriptor(back,'__proto__').value,{x:1})
  }
  // And again through a second session, with the known part still in charge.
  const again=game(file)
  assert.ok(again.s.journal.restored&&again.s.rings===s.rings&&again.s.sequel===undefined)
  again.save.flush()
  assert.deepEqual(JSON.parse(file.map.get(saveKey)).sequel,sequel)
  // A record too deep to be written back is protected before any harm is done.
  const deep='['.repeat(2e5)+']'.repeat(2e5),guarded=drawer({[saveKey]:raw.replace(/}$/,',"abyss":'+deep+'}')})
  const abyss=game(guarded),before=guarded.map.get(saveKey)
  abyss.save.step(9)
  assert.ok(abyss.s.journal.restored||/protected/.test(abyss.s.journal.status))
  if(!abyss.s.journal.restored)assert.equal(guarded.map.get(saveKey),before)
})

test('a night cut off anywhere or damaged anywhere never breaks the game or gets overwritten',()=>{
  const {raw}=late()
  const attempt=(text,what)=>{
    const file=drawer({[saveKey]:text}),{s,save}=game(file)
    save.step(7);save.flush()
    if(!s.journal.restored){
      assert.match(s.journal.status,/protected/,what)
      assert.equal(file.map.get(saveKey),text,what)
    }else{
      // What is accepted has to be a night that this version can store again.
      const {s:back}=game(drawer({[saveKey]:file.map.get(saveKey)}))
      assert.ok(back.journal.restored,what)
      assert.deepEqual([...back.journal.earned],[...s.journal.earned],what)
      assert.ok([s.p.x,s.p.y,s.p.z,s.yaw].every(Number.isFinite),what)
    }
    return s.journal.restored
  }
  for(let n=0;n<raw.length;n+=n<40?1:37)assert.equal(attempt(raw.slice(0,n),'cut at '+n),false)
  for(const text of ['null','0','[]','{}','"night"','\u0000','{"version":2}',raw.replace('"version":1','"version":2')])assert.equal(attempt(text,text),false)
  const strange=[null,-1,1e308,.5,'',true,[],{},[null],'__proto__',[[1,2,3]],[['constructor',0]]]
  // Every field, and the first entries of everything inside it.
  function visit(node,path,depth){
    for(const k of Object.keys(node).slice(0,4).concat(depth?[]:Object.keys(node).slice(4))){
      const old=node[k]
      for(const x of strange){node[k]=x;attempt(JSON.stringify(data),[...path,k]+' = '+JSON.stringify(x))}
      node[k]=old
      if(old&&typeof old==='object'&&depth<2)visit(old,[...path,k],depth+1)
    }
  }
  const data=JSON.parse(raw)
  visit(data,[],0)
  assert.ok(attempt(JSON.stringify(data),'whole again'))
})

test('a full, refused or emptied drawer keeps the night on screen and says so',()=>{
  const {s,save,file}=late(),kept=()=>JSON.parse(file.map.get(saveKey)??'null')
  const {setItem}=file
  file.setItem=()=>{throw Error('QuotaExceededError')}
  s.rings=9
  assert.equal(save.flush(),false);assert.match(s.journal.status,/save failed/);assert.notEqual(kept().rings,9)
  file.setItem=setItem
  assert.equal(save.flush(),true);assert.equal(kept().rings,9);assert.equal(s.journal.notice,'')
  file.map.clear();s.rings=10
  assert.equal(save.flush(),false);assert.ok(s.journal.notice)
  assert.equal(file.map.size,0,'a cleared browser is not filled again unasked')
  const locked=game({getItem(){throw Error('SecurityError')},setItem(){throw Error('SecurityError')}})
  assert.equal(locked.save.flush(),false);assert.match(locked.s.journal.status,/unavailable/)
})

const now=late().raw,other=now.replace('"rings":2','"rings":5'),fresh=drawer()
game(fresh)
const blank=fresh.map.get(saveKey)
const actions=[['startOver',startOver],['bringBack',bringBack]]
const stores=[
  ['two nights',{[saveKey]:now,[keepKey]:other}],['one night',{[saveKey]:now}],['a kept night',{[keepKey]:other}],
  ['a look around',{[saveKey]:blank,[keepKey]:other}],['a night this version cannot read',{[saveKey]:'{"version":9}',[keepKey]:other}]
]
// What each action is for, as [open, kept].
function meant(name,open,kept){
  if(name==='bringBack')return kept===null?[open,null]:[kept,open===blank?null:open]
  return [null,open===null||open===blank&&kept!==null?kept:open]
}
function result(act,file){try{act(file);return true}catch{return false}}
const pair=file=>[file.map.get(saveKey)??null,file.map.get(keepKey)??null]

test('closing the page at any moment of a new start or a return loses no night',()=>{
  for(const [name,act] of actions)for(const [what,entries] of stores){
    const whole=drawer(entries),was=pair(whole)
    assert.ok(result(act,whole))
    const aim=meant(name,...was)
    assert.deepEqual(pair(whole),aim,name+' with '+what)
    assert.ok(!whole.map.has(asideKey))
    whole.lastIsTidying=!!aim[1]&&aim[1]===was[0]||name==='bringBack'&&was[1]!==null
    for(let stop=0;stop<whole.calls;stop++)for(let second=0;second<8;second++){
      const file=drawer(entries),at=name+' with '+what+', closed after '+stop+' and '+second+' steps'
      // Only a last step that removes a second copy can be left undone.
      file.stop=stop;assert.equal(result(act,file),stop===whole.calls-1&&whole.lastIsTidying)
      // Nothing is gone at that moment, except an older backup that the
      // player has agreed to give up for the one that took its place.
      const nights=[...file.map.values()],done=file.map.get(keepKey)===aim[1]&&!file.map.has(saveKey)
      for(const raw of was)if(raw&&raw!==blank)assert.ok(nights.includes(raw)||name==='startOver'&&done,at)
      // The next start tidies up, and that can be interrupted as well.
      file.calls=0;file.stop=second;result(settle,file)
      file.stop=Infinity;settle(file)
      assert.ok(!file.map.has(asideKey),at)
      const now=pair(file),twice=name==='bringBack'&&String(now)===String([aim[0],aim[0]])
      assert.ok([was,aim].some(x=>String(x)===String(now))||twice&&(!was[0]||was[0]===blank),at)
    }
  }
})

test('a browser that refuses any one step leaves the nights where they were',()=>{
  for(const [name,act] of actions)for(const [what,entries] of stores)for(const kind of ['loud','mute'])for(let k=1;;k++){
    // Refuse one write or removal, or everything from there on.
    const seen=[]
    for(const lasting of [false,true]){
      const file=drawer(entries),was=pair(file),at=name+' with '+what+', '+kind+' refusal '+k
      let n=0
      for(const f of ['setItem','removeItem']){
        const real=file[f].bind(file)
        file[f]=(...x)=>{
          if(++n===k||lasting&&n>k){if(kind==='loud')throw Error('QuotaExceededError');return}
          real(...x)
        }
      }
      const ok=result(act,file)
      seen.push(n>=k)
      for(const f of ['setItem','removeItem'])delete file[f]
      Object.assign(file,{setItem:(key,x)=>file.map.set(key,x),removeItem:key=>file.map.delete(key)})
      settle(file)
      const now=String(pair(file)),aim=String(meant(name,...was))
      if(ok)assert.ok(now===aim||name==='bringBack'&&(!was[0]||was[0]===blank)&&now===String([was[1],was[1]]),at)
      else assert.ok(now===String(was)||lasting&&now===aim,at+' '+now.length)
    }
    if(!seen.some(Boolean))break
  }
})
