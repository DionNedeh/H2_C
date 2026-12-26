import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {weather,reads} from '../src/noise.js'
import {random} from '../src/art.js'

// Many shaders leave out work where it would come to nothing. Each of these
// checks that it really does, so that a number tuned by eye cannot move a
// shape past the point where the shader stops looking.
const source=name=>readFileSync(new URL('../src/'+name,import.meta.url),'utf8')
const numbers=(text,pattern)=>{const m=text.match(pattern);assert.ok(m,String(pattern));return m.slice(1).map(Number)}
const smoothstep=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
const mix=(a,b,t)=>a+(b-a)*t,clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),fract=x=>x-Math.floor(x),step=(a,x)=>x<a?0:1

test('a read at a level worked out by hand is the read that textureGrad makes',()=>{
  const level=reads.match(/vec4 readAt[^]*?textureLod\(page,at,(.+)\);/)[1]
  const run=new Function('a','b','dot','max','log2','return '+level),rnd=random(5)
  for(let i=0;i<200;i++){
    const [a,b]=[0,1].map(()=>({x:(rnd()-.5)*40,y:(rnd()-.5)*40})),dot=(p,q)=>p.x*q.x+p.y*q.y
    assert.ok(Math.abs(run(a,b,dot,Math.max,Math.log2)-Math.log2(Math.max(Math.hypot(a.x,a.y),Math.hypot(b.x,b.y))))<1e-9)
  }
  // It cannot follow a long slope, so it is for sheets that would not either.
  assert.equal(weather().anisotropy,1)
  for(const file of ['firmament.js','sky.js','window-rooms.js'])assert.doesNotMatch(source(file),/textureGrad\(/)
})

test('the aurora is left out only below both of its curtains',()=>{
  const sky=source('firmament.js')
  const [stop]=numbers(sky,/if\(max\(band,back\)>(-[.\d]+)\)/),[light]=numbers(sky,/float light=smoothstep\((-[.\d]+),/)
  const [low,sway]=numbers(sky,/float hem=abs\(band-([.\d]+)-([.\d]+)\*threads\.g\)/),[wide]=numbers(sky,/smoothstep\(\.001,([.\d]+),hem\)/)
  const [veil]=numbers(sky,/smoothstep\((-[.\d]+),[.\d]+,back\)/)
  assert.ok(sway>=0&&stop<=Math.min(light,low-wide,veil))
  // The two heights are linear in the five waves. Try every combination
  // of their extremes right at the lowest ray that can enter the shader.
  const [gate]=numbers(sky,/if\(aurora>\.001&&ray\.y>([.\d]+)\)\{/)
  const heights=sky.match(/float fold=[^]*?float back=[^;]+;/)[0]
  const high=new Function('ray','k','clock','sin',heights.replaceAll('float ','let ')+'return Math.max(band,back)')
  const waves=heights.match(/sin\(/g).length
  for(let mask=0;mask<2**waves;mask++){
    let i=0
    assert.ok(high({y:gate},0,0,()=>mask&(1<<i++)?1:-1)<stop)
  }
  // The second moon has a halo that reaches below both curtains.
  assert.match(sky,/if\(aurora>\.001&&ray\.y>0\.03&&secondMoon>0\./)
})

test('the film on the sand ends where no wave, stain or lace has ever been',()=>{
  // The shader itself, up to the foam, with every kind of eddy and slope.
  const body=source('strand.js').match(/float tongue=[^]*?float bubble=[^\n]+/)[0].replace(/\/\/.*/g,'')
  const stop=body.match(/if\((.+)\)\{gl_FragColor=vec4\(0\.\);return;\}/)[1]
  const scalar=body.replace(/if\(.+return;\}/,'').replace(/vec2 drawn=[^;]+;/,'').replace(/float mesh=[^;]+;/,'let mesh=1;')
    .replace(/texture2D\(eddy,[^)]*\)\.b/,'tone').replace(/surge\(p,clock\)/,'phase0').replace(/\bfloat /g,'let ')
  const run=new Function('tone','fall','inland','phase0','n','smoothstep','clamp','fract','max','min','abs',
    scalar+`;return [${stop},Math.max(film,soaked,fresh,hem,lace,bubble)]`)
  const rnd=random(77);let ended=0
  for(let i=0;i<40000;i++){
    const n={r:rnd()-.5,g:rnd()-.5,b:rnd()-.5}
    const [over,most]=run(rnd(),rnd()*.6,rnd()*2-.4,rnd()*20,n,smoothstep,clamp,fract,Math.max,Math.min,Math.abs)
    if(over){ended++;assert.ok(most<=1e-12,most+' at '+i)}
  }
  assert.ok(ended>10000)
})

test('the pages of clover and leaves are read up to where they have become one tone',()=>{
  for(const file of ['terrain.js','quays.js']){
    const text=source(file)
    const [clover,leaves]=['bed\\+field>0\\.\\)\\w+','\\)fell'].map(what=>numbers(text,new RegExp(`if\\(range<(\\d+)\\.(?:&&)?${what}=readLong`))[0])
    const ends=[...text.matchAll(/float blur=smoothstep\(\d+\.,(\d+)\.,range\)/g)].map(m=>+m[1])
    assert.deepEqual([clover,leaves],ends,file)
    // And nothing of either is drawn beyond the fade of the whole layer.
    const [gate]=numbers(text,/if\(range<(\d+)\.&&(?:turf|herb)>\.1\)/),[fade]=numbers(text,/close=1\.-smoothstep\(\d+\.,(\d+)\.,range\)/)
    assert.equal(gate,fade)
  }
})

test('whole plaster is told from the first patch alone',()=>{
  const walls=source('finishes.js')
  const [gate,a,b]=numbers(walls,/if\(age>([.\d]+)\)age\+=([.\d]+)\*patchy\([^)]*\)\+([.\d]+)\*patchy/)
  const first=Math.min(...[...walls.matchAll(/smoothstep\(([.\d]+),[.\d]+,age\)/g)].map(m=>+m[1]))
  assert.ok(gate+a+b<=first+1e-9)
  // Mortar joints, and the damp at the foot of a wall.
  const [gap]=numbers(walls,/if\(gap<([.\d]+)\)joint/),[end,rough]=numbers(walls,/smoothstep\([.\d]+,([.\d]+),gap-([.\d]+)\*patchy/)
  assert.ok(gap>=end+rough-1e-9)
  for(const [,at,stop] of walls.matchAll(/if\(up<([.\d]+)\)damp=1\.-smoothstep\([.\d]+,([.\d]+),up/g))assert.ok(+at>=+stop)
  const [at,stop]=numbers(walls,/damp=m\.y<([.\d]+)\?1\.-smoothstep\([.\d]+,([.\d]+),m\.y/)
  assert.ok(at>=stop)
})
