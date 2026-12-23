import test from 'node:test'
import assert from 'node:assert/strict'
import {createShare,shares} from '../src/pixel-share.js'
import {resolution} from '../src/resolution.js'
import {random} from '../src/art.js'

// A made-up screen and graphics card. `cost` says how many milliseconds the
// card needs for one picture at a share of the width and height. A picture is
// shown at the first tick of the screen after it is done, and the next one is
// asked for then. With `queue` a second picture may wait in line, as browsers
// allow, so the pace follows the card more closely.
function play({hz=60,seconds=60,cost=()=>4,still=()=>false,jitter=.15,queue=true,share=createShare(),start=0,stamp=x=>x}){
  const rnd=random(4711),steps=[],seen=[]
  let now=start*1000,free=now,last=now,was=share.share
  const end=(start+seconds)*1000
  while(now<end){
    const t=now/1000,rate=typeof hz==='function'?hz(t):hz,tick=1000/rate
    share.frame(stamp(now+(rnd()-.5)*jitter),still(t))
    if(share.share!==was){steps.push([t,was,share.share]);was=share.share}
    free=Math.max(free,now)+cost(share.share,t,rnd)
    const ready=queue?Math.max(now+.5,free-tick):free
    last=now
    now=(Math.floor(ready/tick+1e-6)+1)*tick
    seen.push(now-last)
  }
  return {steps,share,seen,pace:list=>seen.slice(-(list??300)).reduce((a,b)=>a+b,0)/Math.min(seen.length,list??300)}
}
// Part of every picture does not depend on its size.
const card=(full,fixed=.15)=>share=>full*(fixed+(1-fixed)*share*share)

test('a card with room to spare keeps every pixel, whatever the rate of the screen',()=>{
  for(const hz of [50,59.94,60,75,90,120,144,165,240])for(const queue of [true,false]){
    const {steps,share}=play({hz,seconds:300,cost:card(3.4),queue})
    assert.deepEqual(steps,[],hz+' Hz')
    assert.equal(share.share,1)
  }
})

test('sixty good pictures a second are enough for a faster screen',()=>{
  for(const hz of [120,144,240])assert.deepEqual(play({hz,seconds:300,cost:card(13)}).steps,[],hz+' Hz')
  // One that falls to forty gives up pixels all the same.
  for(const hz of [75,120,144])assert.ok(play({hz,cost:card(25)}).share.share<1,hz+' Hz')
})

test('a slow card soon draws fewer pixels, at once as few as it needs, and keeps up',()=>{
  for(const queue of [true,false]){
    const {steps,share,pace}=play({seconds:50,cost:card(25),queue})
    assert.equal(steps.length,1,JSON.stringify(steps))
    assert.ok(steps[0][0]>2&&steps[0][0]<6,'after '+steps[0][0]+' s')
    assert.ok(share.share<1&&share.share>=.6&&pace()<17.5,share.share+' at '+pace())
  }
  // Far too slow: the last step, and it stays there.
  const {steps,share}=play({seconds:300,cost:card(80)})
  assert.equal(share.share,shares.at(-1))
  assert.ok(steps.length<=2&&steps.at(-1)[0]<20)
})

test('no picture falls below three fifths of the usual width and height',()=>{
  assert.ok(Math.min(...shares)>=.6&&shares[0]===1)
  shares.slice(1).forEach((s,i)=>assert.ok(s<shares[i]&&s>shares[i]*.8))
  for(const high of [true,false])for(const [w,h,screen] of [[1366,768,1],[1920,1080,1],[2560,1440,1],[3840,2160,1.5],[390,844,3]]){
    const full=resolution(w,h,screen,high),seen=p=>p.width*p.scale
    for(const share of shares){
      const small=resolution(w,h,screen,high,share)
      assert.ok(Math.abs(seen(small)/seen(full)-share)<.003,JSON.stringify([w,h,screen,high,share]))
      // High keeps its canvas, which the grade fills in full sharpness.
      if(high)assert.deepEqual([small.width,small.height,small.dense],[full.width,full.height,full.dense])
      // The browser must not be asked for the exact pixels of a smaller one.
      else if(share<1)assert.equal(small.dense,false)
    }
  }
})

test('a card right at the edge does not swing between two sizes',()=>{
  for(const queue of [true,false])for(const full of [16.4,17,18.5,20,20.6,21,22,24,26])for(const noise of [.02,.12]){
    const {steps}=play({seconds:600,queue,cost:(share,t,rnd)=>card(full)(share)*(1+noise*(rnd()+rnd()-1)*2)})
    // Down once, then careful looks up a minute apart until one of them is
    // taken back. That is the last for a long while. A screen that shows only
    // whole ticks makes the card look slower than it is, and takes more looks.
    const back=steps.filter(([,a,b],i)=>i&&b<a&&steps[i-1][2]>steps[i-1][1])
    assert.ok(steps.length<=(queue?4:5)&&back.length<=1,full+' ms: '+JSON.stringify(steps))
    for(let i=1;i<steps.length;i++)assert.ok(steps[i][2]<steps[i][1]||steps[i][0]-steps[i-1][0]>55)
  }
})

test('the pixels come back once the scene gets lighter, one step at a time',()=>{
  // Half a minute at the lake, and then the rest of the night in town.
  const {steps,share}=play({seconds:400,cost:(share,t)=>card(t<30?34:11)(share)})
  assert.equal(share.share,1)
  const up=steps.filter(([,a,b])=>b>a)
  assert.ok(up.length>=2)
  for(const [,a,b] of up)assert.equal(shares.indexOf(a)-shares.indexOf(b),1)
  assert.ok(up[0][0]-steps[0][0]>55,'not before a minute of calm')
})

test('single hitches change nothing',()=>{
  for(const hz of [60,144]){
    // A long one every seven seconds, and three frames in a row now and then.
    let next=5,burst=0
    const {steps}=play({hz,seconds:300,cost:(share,t)=>{
      if(t>next){next+=7;burst=2;return 400}
      return burst-->0?90:card(8)(share)
    }})
    assert.deepEqual(steps,[],hz+' Hz')
  }
})

test('a hidden tab, a pause, a door and the title say nothing about the card',()=>{
  // Once a second in the background, and long gaps with no frame at all.
  assert.deepEqual(play({hz:t=>t>20&&t<90?1:60,seconds:200,cost:card(6)}).steps,[])
  assert.deepEqual(play({hz:t=>t>20&&t<90?.05:60,seconds:200,cost:card(6)}).steps,[])
  // Menus, wipes and new shaders are marked, however slow their frames are.
  const slow=t=>t%20>14
  assert.deepEqual(play({seconds:200,cost:(share,t)=>slow(t)?60:6,still:slow}).steps,[])
  // Neither do the first moments after them.
  assert.deepEqual(play({seconds:200,cost:(share,t)=>slow(t)||t%20<.8?60:6,still:slow}).steps,[])
})

test('a laptop that turns to 30 pictures a second gets its pixels back',()=>{
  for(const queue of [true,false]){
    const {steps,share}=play({hz:t=>t>60?30:60,seconds:1200,cost:card(6),queue})
    // It tries once, sees that nothing comes of it and lets go.
    assert.equal(share.share,1)
    assert.ok(steps.length<=2,JSON.stringify(steps))
    if(steps.length)assert.ok(steps[1][0]-steps[0][0]<8)
  }
  // Back at the socket, a card that really is slow is still noticed.
  const {share}=play({hz:t=>t<100?30:60,seconds:400,cost:(share,t)=>card(t<140?6:26)(share)})
  assert.ok(share.share<1)
})

test('a slow processor is not blamed on the pixels',()=>{
  const {steps,share}=play({seconds:900,cost:()=>27})
  assert.equal(share.share,1)
  assert.ok(steps.length<=6,JSON.stringify(steps))
  const soft=steps.reduce((sum,[t,,to],i)=>sum+(to<1?(steps[i+1]?.[0]??900)-t:0),0)
  assert.ok(soft<25,'soft for '+soft+' s')
})

test('a clock that says nothing useful is left alone',()=>{
  // Steps of a tenth of a second, no clock at all, and one that runs back.
  assert.deepEqual(play({cost:card(6),stamp:x=>Math.floor(x/100)*100}).steps,[])
  assert.deepEqual(play({cost:card(25),stamp:x=>Math.floor(x/100)*100}).steps,[])
  for(const stamp of [()=>5,()=>NaN,()=>undefined,x=>-x])assert.deepEqual(play({cost:card(40),stamp}).steps,[])
})

test('another detail level begins with every pixel',()=>{
  const share=createShare()
  play({share,cost:card(40),seconds:20})
  assert.ok(share.share<1)
  share.forget()
  assert.equal(share.share,1)
  assert.deepEqual(play({share,cost:card(5),seconds:60,start:20}).steps,[])
})
