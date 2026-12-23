import test,{after} from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import * as T from 'three'
import {createPlayer,obstacles,tau} from '../src/motion.js'
import {installVisits} from '../src/visits.js'
import {newJournal} from '../src/progress.js'
import {prepareDraws} from '../src/rendering.js'
import {elevation} from '../src/land.js'
import {cities,postRuns,wards} from '../src/isles.js'
import {chapter,chase,clock,doors,floats,keepers,prisms,shell,wildlife} from '../src/almanac.js'
import {branches} from '../src/crossing.js'
import {guestHouses} from '../src/places.js'
import {inGarden} from '../src/brass-garden.js'
import {coins,mast,mowing,plot,wrack} from '../src/turf.js'

// The lawns of the two cities, in the finished world: the turf, what grows in
// it, what has come down on it and all that they have to leave alone.
const pictures=registerHooks({load(url,context,next){
  return url.endsWith('.png')?{format:'module',source:'export default ""',shortCircuit:true}:next(url,context)
}})
const old=Object.getOwnPropertyDescriptor(globalThis,'document')
const brush=new Proxy({measureText:text=>({width:text.length*8.75})},{get:(o,k)=>o[k]??(()=>brush)})
globalThis.document={createElement:()=>({getContext:()=>brush})}
T.TextureLoader.prototype.load=()=>new T.Texture()
after(()=>{
  if(old)Object.defineProperty(globalThis,'document',old)
  else delete globalThis.document
})
const {createGarden}=await import('../src/garden.js')
const {commonSurvey,reach,sow,table,wayAt,ways}=await import('../src/commons.js')
pictures.deregister()
const town=new T.Group(),draw=createGarden(town),s=createPlayer(),eye=new T.PerspectiveCamera(56,16/9,.075,418)
installVisits(s);s.journal=newJournal();prepareDraws(town)
const lawns=cities.map(city=>{
  const turf=town.getObjectByName(city.name+' · turf'),{survey,sown,margin}=turf.userData,{data,width}=survey.image,{x:left,z:top,step}=survey.plot
  const at=(x,z,k=0)=>data[4*(Math.floor((z-top)/step)*width+Math.floor((x-left)/step))+k]/255
  return {city,turf,survey,sown,margin,at}
})
const blades=['Vesper',...cities.map(c=>c.name)].map(name=>town.getObjectByName(name+' · grass').material)
// Whoever and whatever waits at a spot of its own.
const marks=[clock,shell,...chase,...floats,...postRuns.flat(),...[...keepers,...doors,...wildlife,...prisms,chapter[8]].map(r=>r.p),
  ...guestHouses.map(r=>r.door),...branches.map(b=>b.step),...wards.map(w=>w.p)]
const here=(city,p)=>Math.hypot(p.x-city.x,p.z-city.z)<city.r-1
let time=0
function look(x,z,yaw,back=5){
  s.restore(x,z,yaw)
  eye.position.set(x-back*Math.sin(yaw),s.p.y+2.3,z-back*Math.cos(yaw));eye.lookAt(x,s.p.y+1,z);eye.updateMatrixWorld()
  draw(time+=1/60,eye,s,null)
}

test('the turf keeps off streets, squares, houses, gardens, doors and meeting places',()=>{
  for(const {city,at,margin} of lawns){
    let lawn=0,bare=0
    for(let x=city.x-34;x<city.x+34;x+=.37)for(let z=city.z-34;z<city.z+34;z+=.41){
      const d=margin(x,z),grass=at(x,z)
      if(d<-.3)assert.ok(grass<.03,[city.name,x,z,grass].join())
      if(d<1||city===cities[0]&&inGarden(x,z,.3))continue
      if(grass>.09||at(x,z,2)>.4)lawn++
      else bare++
    }
    // What is neither paved nor a garden is green, or a bed in the green.
    assert.ok(lawn>4000&&bare<lawn*.3,[city.name,lawn,bare].join())
    for(const p of marks)if(here(city,p))for(let k=0;k<8;k++){
      const x=p.x+.45*Math.sin(k*tau/8),z=p.z+.45*Math.cos(k*tau/8)
      assert.ok(at(x,z)<.02,[city.name,x,z].join())
    }
    for(const o of obstacles)if(here(city,o)&&!o.koiOnly&&o.h>1&&o.y<elevation(o.x,o.z)+.3)assert.ok(at(o.x,o.z)<.02,[city.name,o.x,o.z].join())
  }
  const [{city,at}]=lawns
  for(let x=-34;x<34;x+=.5)for(let z=-34;z<34;z+=.5)if(inGarden(city.x+x,city.z+z,-.2))assert.equal(at(city.x+x,city.z+z),0)
})

test('the ways of the post and of the swallow are trodden low and have nothing planted in them',()=>{
  for(const {city,at,sown} of lawns){
    let on=0,off=0,n=0,m=0
    for(let x=city.x-30;x<city.x+30;x+=.5)for(let z=city.z-30;z<city.z+30;z+=.5){
      const d=wayAt(city.id,x,z),grass=at(x,z)
      if(grass<.02)continue
      if(d<.3){on+=grass;n++}
      else if(d>1.2){off+=grass;m++}
    }
    assert.ok(n>20&&on/n<.72*off/m,[city.name,n,on/n,off/m].join())
    for(const [kind,x,,z] of sown)assert.ok(wayAt(city.id,x,z)>=.75,kind)
  }
  assert.ok(ways[0].length===chase.length-1+postRuns[0].length-1&&ways[1].length===postRuns[1].length-1)
})

test('what is planted stands on the lawn, clear of kerbs, walls and whoever waits there',()=>{
  const kinds=[['thrift','copperleaf','fallen'],['seapink','shells','anemone']]
  for(const [i,{city,sown,margin}] of lawns.entries()){
    const counts={}
    for(const [kind,x,y,z,size] of sown){
      counts[kind]=(counts[kind]??0)+1
      const at=kind+' '+[x.toFixed(2),z.toFixed(2)]
      assert.ok(margin(x,z)>=(kind==='fallen'?.12:.32),at)
      assert.ok(y<=elevation(x,z)&&y>elevation(x,z)-.03&&size>.5&&size<1.8,at)
      for(const p of marks)assert.ok(Math.hypot(p.x-x,p.z-z)>1.43,at)
      for(const o of obstacles)if(!o.koiOnly&&o.h>1&&o.y<y+.3)assert.ok(Math.hypot(o.x-x,o.z-z)>o.r+.3,at)
      if(!i)assert.ok(!inGarden(x,z),at)
    }
    assert.deepEqual(Object.keys(counts).sort(),kinds[i].sort())
    for(const kind of kinds[i])assert.ok(counts[kind]>55&&counts[kind]<190,city.name+' '+kind+' '+counts[kind])
  }
})

test('the same lawns are laid every time, from streams of their own',()=>{
  const plain={id:1,x:70,z:-49,w:72,margin:(x,z)=>2+Math.sin(x*.4)*Math.cos(z*.3)*2.4,solids:[{x:100,z:-10,r:1}],trees:[[110,-20]]}
  const [a,b]=[0,1].map(()=>{
    const survey=commonSurvey(plain),list=[]
    sow({...plain,survey,free:()=>true},(...hand)=>list.push(hand))
    return {data:survey.image.data,list}
  })
  assert.deepEqual(a.data,b.data)
  assert.deepEqual(a.list,b.list)
  assert.ok(a.list.length>150)
})

test('every plant of the cities is whole, rooted and light',()=>{
  for(const [name,{make,close,folds}] of Object.entries(table)){
    const g=make(),{position,normal,color,sway,shut}=g.attributes,n=position.count,index=g.index
    for(const [key,a] of Object.entries(g.attributes))assert.ok(a.count===n&&a.array.every(Number.isFinite),name+' '+key)
    assert.ok(index.count%3===0&&index.count/3<=180&&index.array.every(i=>i<n),name+' '+index.count/3)
    for(let i=0;i<index.count;i+=3)assert.equal(new Set([0,1,2].map(k=>index.getX(i+k))).size,3,name)
    let low=1,high=0,held=0
    for(let i=0;i<n;i++){
      for(let k=0;k<3;k++)assert.ok(color.getComponent(i,k)>=0&&color.getComponent(i,k)<=1,name)
      assert.ok(Math.hypot(normal.getX(i),normal.getY(i),normal.getZ(i))>.9,name+' normal '+i)
      assert.ok(Math.hypot(position.getX(i),position.getZ(i))<.3,name)
      low=Math.min(low,position.getY(i));high=Math.max(high,position.getY(i));held+=+(sway.getX(i)<.02)
    }
    // Low enough to look over, and held to the soil.
    assert.ok(low>-.06&&high<.45&&held>2,[name,low,high,held].join())
    assert.ok(!g.attributes.bend&&close<=30,name)
    assert.equal(!!shut,!!folds,name)
    if(shut){
      const wide=a=>Math.max(...Array.from({length:n},(_,i)=>Math.hypot(a.getX(i),a.getZ(i))))
      assert.ok(wide(shut)<wide(position)*.6,name)
    }
  }
})

test('the turf is laid around the lens alone, whole, and sleeps with the streets',()=>{
  const bands=city=>[' · grass',' · far grass'].map(n=>town.getObjectByName(city.name+n)),p=new T.Vector3(),m=new T.Matrix4()
  for(const {city,turf,margin} of lawns){
    const load=[0,0]
    let worst=0
    for(const light of [false,true]){
      town.userData.reduced=light
      for(let i=0;i<70;i++){
        const a=i*2.4,r=3+26*Math.sqrt(i/70),x=city.x+r*Math.sin(a),z=city.z+r*Math.cos(a)
        if(margin(x,z)>-.2)continue
        look(x,z,i*1.7)
        assert.ok(turf.visible)
        let faces=0
        for(const [k,band] of bands(city).entries()){
          // None is left out for want of room.
          assert.ok(band.count<band.instanceMatrix.count,band.name+' '+band.count)
          faces+=band.count*band.geometry.index.count/3
          for(let j=0;j<band.count;j++){
            band.getMatrixAt(j,m);p.setFromMatrixPosition(m)
            assert.ok(Math.hypot(p.x-eye.position.x,p.z-eye.position.z)<reach[+light][k]+3.5,band.name)
          }
        }
        load[+light]+=faces;worst=Math.max(worst,faces)
      }
    }
    assert.ok(load[0]>0&&load[1]<load[0]*.75,load.join())
    assert.ok(worst<19000,city.name+' '+worst)
    town.userData.reduced=false
    // Past the wall the turf goes first, and with the streets it is all gone.
    look(city.x,city.z,1);assert.ok(turf.visible)
    s.restore(0,10,0);eye.position.set(0,4,15);draw(time+=1/60,eye,s,null)
    assert.ok(!turf.visible||!turf.parent.visible||!turf.parent.parent)
  }
})

test('one program grows the grass of all three islands, each by its own numbers',()=>{
  const shaders=blades.map(material=>{
    const shader={uniforms:{},vertexShader:T.ShaderLib.lambert.vertexShader,fragmentShader:T.ShaderLib.lambert.fragmentShader}
    material.onBeforeCompile(shader)
    return shader
  })
  const [vesper,brass,pearl]=shaders
  for(const o of [brass,pearl]){
    assert.equal(o.vertexShader,vesper.vertexShader);assert.equal(o.fragmentShader,vesper.fragmentShader)
  }
  const read=key=>shaders.map(o=>o.uniforms[key].value.toArray())
  // Vesper is neither mown nor rocked by a tide, and lies where it did.
  assert.deepEqual(read('habit')[0],[.08,.23,0,0])
  assert.deepEqual(read('plot')[0],[plot.x,plot.z,plot.w,plot.d])
  assert.deepEqual(read('land').map(([w])=>w),[341,181,181])
  // Brasswick is mown, Pearlveil sways and stands about twice as high.
  const [,clipped,ribbon]=read('habit')
  assert.ok(clipped[2]===1&&clipped[3]===0&&ribbon[2]===0&&ribbon[3]>0)
  assert.ok(ribbon[0]+ribbon[1]>2*(clipped[0]+clipped[1]))
  for(const key of ['gale','treads','thump','stirred'])for(const o of shaders)assert.equal(o.uniforms[key],vesper.uniforms[key])
})

test('the mower makes one lap along the kerb and then goes to and fro',()=>{
  const [,body]=mowing.match(/float mown\(vec2 p,float edge\)\{([\s\S]*?)\n\}/)
  const [,a,b]=body.match(/vec2\(([-.\d]+),([-.\d]+)\)/)
  const clamp=(v,l,h)=>Math.min(h,Math.max(l,v)),smoothstep=(l,h,v)=>{const t=clamp((v-l)/(h-l),0,1);return t*t*(3-2*t)},mix=(u,v,t)=>u+(v-u)*t
  const mown=new Function('p','edge','sin','dot','vec2','mix','clamp','smoothstep',body.replace('float rows','let rows'))
  const at=(x,z,edge)=>mown([x,z],edge,Math.sin,(p,q)=>p[0]*q[0]+p[1]*q[1],(...v)=>v,mix,clamp,smoothstep)
  const turns=[]
  let last=0
  for(let u=0;u<30;u+=.01){
    const row=at(u*a,u*b,3)
    assert.equal(at(u*a,u*b,.8),1)
    assert.ok(Math.abs(row)<=1)
    if(last&&Math.sign(row)!==last)turns.push(u)
    last=Math.sign(row)
  }
  // Rows a little over a metre wide, all alike.
  for(let i=2;i<turns.length;i++)assert.ok(Math.abs(turns[i]-turns[i-1]-1.15)<.03,turns[i]-turns[i-1])
  assert.ok(turns.length>20&&Math.abs(Math.hypot(a,b)-1)<.001)
})

test('the pages of maple leaves, shells and coin-leaves tile and thin out evenly',()=>{
  for(const [page,order] of [mast(),wrack(),coins()].flatMap(p=>[[p,1],[p,3]])){
    const {data,width}=page.image,shown=depth=>{
      let n=0
      for(let i=order;i<data.length;i+=4)if(data[i]<255*depth)n++
      return n/width/width
    }
    const [some,half,all]=[.2,.5,.97].map(shown)
    assert.ok(some>.005&&half>some*1.6&&all>half*1.15&&all<.75,[some,half,all].join())
    assert.equal(page.wrapS,T.RepeatWrapping)
  }
})
