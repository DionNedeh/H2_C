import test from 'node:test'
import assert from 'node:assert/strict'
import {saveKey,installSave} from '../src/save.js'
import {bringBack,describeNight,keepKey,savedNight,startOver} from '../src/adventure.js'
import {hole,pace,wipeFrames,createWipe} from '../src/wipe.js'
import {letterFrom,whereabouts} from '../src/title.js'
import {createPlayer} from '../src/motion.js'
import {installVisits} from '../src/visits.js'
import {readFileSync} from 'node:fs'

function drawer(entries={},room=Infinity){
  const map=new Map(Object.entries(entries))
  return {map,getItem:k=>map.has(k)?map.get(k):null,removeItem:k=>map.delete(k),setItem(k,x){
    if(map.size>=room&&!map.has(k))throw Error('QuotaExceededError')
    map.set(k,String(x))
  }}
}
const night=(stars,lights=0,stage='open')=>JSON.stringify({earned:Array(stars).fill('a'),voyage:{marks:Array(lights).fill('b')},stage})

test('puts the old journey away before a new one starts',()=>{
  const old=night(31,12),file=drawer({[saveKey]:old,other:'1'})
  assert.deepEqual(startOver(file),{kept:true})
  assert.equal(file.getItem(saveKey),null)
  assert.equal(file.getItem(keepKey),old)
  assert.equal(file.getItem('other'),'1')
  // A quick look at the new start must not cost the old journey.
  const fresh=night(1,0,'intro')
  file.setItem(saveKey,fresh)
  assert.deepEqual(startOver(file),{kept:false})
  assert.equal(file.getItem(keepKey),old)
})

test('keeps everything where it is if there is no room for a backup',()=>{
  const old=night(9),file=drawer({[saveKey]:old,other:'1'},2)
  assert.throws(()=>startOver(file))
  assert.equal(file.getItem(saveKey),old)
  // Some browsers refuse without a word.
  const mute=drawer({[saveKey]:old})
  mute.setItem=()=>{}
  assert.throws(()=>startOver(mute))
  assert.equal(mute.getItem(saveKey),old)
})

test('trades the two journeys and loses neither',()=>{
  const old=night(31,12),now=night(6),file=drawer({[saveKey]:now,[keepKey]:old})
  assert.ok(bringBack(file))
  assert.equal(file.getItem(saveKey),old);assert.equal(file.getItem(keepKey),now)
  assert.ok(bringBack(file))
  assert.equal(file.getItem(saveKey),now);assert.equal(file.getItem(keepKey),old)
  // A start that was only a look around leaves nothing behind.
  file.setItem(saveKey,night(1,0,'intro'))
  assert.ok(bringBack(file))
  assert.equal(file.getItem(saveKey),old);assert.equal(file.getItem(keepKey),null)
  assert.equal(bringBack(file),false);assert.equal(file.getItem(saveKey),old)
})

test('can put away a journal from another version',()=>{
  const file=drawer({[saveKey]:'{"version":99'})
  assert.equal(savedNight('{"version":99'),null)
  assert.match(describeNight('{"version":99'),/cannot read/)
  assert.deepEqual(startOver(file),{kept:true})
  assert.equal(file.getItem(keepKey),'{"version":99')
  assert.equal(describeNight(night(1,2)),'1 star and 2 lights')
})

function game(file){
  const player=createPlayer(()=>{})
  installVisits(player,()=>{})
  return {player,saves:installSave(player,file)}
}
test('a running game does not write the old journey back',()=>{
  const file=drawer(),{player,saves}=game(file)
  player.journal.earned.set('ring',0);saves.flush()
  const old=file.getItem(saveKey)
  assert.deepEqual(savedNight(old),{stars:2,lights:0,stage:'intro'})
  startOver(file)
  player.p.x+=2;player.journal.dirty=true
  saves.flush();saves.step(9)
  assert.equal(file.getItem(saveKey),null)
  assert.equal(file.getItem(keepKey),old)
  // The next visit starts fresh, and the kept journey opens after a trade.
  assert.ok(!game(file).player.journal.restored)
  bringBack(file)
  const back=game(file).player
  assert.ok(back.journal.restored&&back.journal.earned.has('ring'))
})

test('tells a returning player the place and the progress',()=>{
  const {player}=game(drawer()),at=whereabouts(player)
  assert.ok(at.place&&at.city&&at.chapter&&at.rank)
  assert.equal(at.step,'','the lettering says the name already')
  assert.deepEqual(at.stars,[player.journal.earned.size,54])
  assert.equal(at.lights[1],54)
  player.voyage.marks.add('one')
  assert.equal(whereabouts(player).lights[0],1)
})

test('lifts the lettering from its place in the painting',()=>{
  for(const [w,h] of [[1600,900],[1024,768],[2560,1080],[390,844]]){
    const {scale,x,y}=letterFrom(w,h,{left:60,top:80,width:400})
    assert.ok(scale>0&&scale<4&&[x,y].every(Number.isFinite))
  }
})

test('the title painting has the size that every crop of it counts on',()=>{
  const file=readFileSync(new URL('../assets/nyx-and-luna-title.webp',import.meta.url))
  assert.equal(file.toString('latin1',0,4)+file.toString('latin1',8,12),'RIFFWEBP')
  // The picture itself starts with a frame tag and three fixed bytes.
  const at=file.indexOf('VP8 ')+8
  assert.deepEqual([...file.subarray(at+3,at+6)],[0x9d,1,0x2a])
  assert.deepEqual([file.readUInt16LE(at+6)&0x3fff,file.readUInt16LE(at+8)&0x3fff],[1672,941])
})

test('closes a star over the whole screen and opens it again',()=>{
  const [w,h]=[1600,900],points=path=>path.match(/-?[\d.]+px -?[\d.]+px/g).map(p=>p.split(' ').map(parseFloat))
  for(const [x,y] of [[800,450],[60,870]])for(const rim of [0,1]){
    const shut=wipeFrames(x,y,w,h,false,rim),open=wipeFrames(x,y,w,h,true,rim)
    const count=points(shut[0].clipPath).length
    // Only equal polygons can be blended into one another.
    for(const f of [...shut,...open])assert.equal(points(f.clipPath).length,count)
    const spread=f=>Math.max(...points(f.clipPath).slice(5,-1).map(([a,b])=>Math.hypot(a-x,b-y)))
    const inner=f=>Math.min(...points(f.clipPath).slice(5,-1).map(([a,b])=>Math.hypot(a-x,b-y)))
    const corner=Math.max(...[[0,0],[w,0],[0,h],[w,h]].map(([a,b])=>Math.hypot(a-x,b-y)))
    assert.ok(inner(shut[0])>=corner,'the first frame hides nothing')
    assert.ok(inner(open.at(-1))>=corner,'the last frame hides nothing')
    assert.ok(spread(shut.at(-1))<=8&&spread(open[0])<=8)
    for(let i=1;i<shut.length;i++)assert.ok(spread(shut[i])<spread(shut[i-1])+.2)
    for(let i=1;i<open.length;i++)assert.ok(spread(open[i])>spread(open[i-1])-.2)
  }
  assert.match(hole(5,5,0,10,10),/^polygon\(evenodd,/)
  for(const [close,open] of Object.values(pace))assert.ok(close<=220&&close+open<=700,'quick enough')
})

test('fades plainly for reduced motion and holds the picture otherwise',()=>{
  const plays=[]
  const node=()=>({classList:{add(){},remove(){}},append(){},animate(frames,how){plays.push([frames,how]);return {cancel(){}}},
    ownerDocument:{createElement:node,defaultView:{innerWidth:800,innerHeight:600}}})
  let time=0,plain=true
  const wipe=createWipe(node(),{plain:()=>plain,now:()=>time})
  wipe.cut('door');assert.ok(!wipe.covering&&!wipe.busy)
  assert.deepEqual(plays.pop()[0],[{opacity:1},{opacity:0}])
  plain=false
  wipe.cut('door',{x:100,y:100});assert.ok(wipe.covering&&wipe.busy)
  wipe.reveal(()=>null);assert.ok(wipe.busy,'not before the star has closed')
  time=pace.door[0]
  assert.ok(!wipe.covering)
  wipe.reveal(()=>({x:400,y:300}));assert.ok(!wipe.busy)
})
