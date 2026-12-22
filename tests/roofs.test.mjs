import test,{after} from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import * as T from 'three'

// The attic wall is shaped while the town is built, so build it once without its pictures.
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
pictures.deregister()
createGarden(new T.Group())
const {townhouse}=await import('../src/town.js')
const {geo}=await import('../src/art.js')

// One plain house, part by part, in its own frame.
const parts=[]
townhouse(null,0,0,false,{put:(kind,col,x,y,z,w,h=w,d=w,rx=0,ry=0,rz=0,lit=false)=>parts.push({kind,x,y,z,w,h,d,rz,lit}),flush(){}})
const slabs=parts.filter(p=>p.kind==='slate'),wall=parts.find(p=>p.kind==='facing')
// Depth of a point of the gable end inside the nearest roof slab. Negative is clear of them all.
function under(x,y){
  return Math.max(...slabs.map(s=>{
    const along=(x-s.x)*Math.cos(s.rz)+(y-s.y)*Math.sin(s.rz),through=(y-s.y)*Math.cos(s.rz)-(x-s.x)*Math.sin(s.rz)
    return Math.min(s.w/2-Math.abs(along),s.h/2-Math.abs(through))
  }))
}
const {position,normal,uv}=geo.gable.attributes
const corner=i=>[wall.x+wall.w*position.getX(i),wall.y+wall.h*position.getY(i)]

test('the attic wall stays under the slates and one sheet of limewash crosses it',()=>{
  assert.equal(slabs.length,6)
  assert.ok(slabs.every(s=>s.d>wall.d+.5))
  let sides=0
  for(let i=0;i<position.count;i+=3){
    // The sloping sides, not the two ends or the floor.
    if(Math.abs(normal.getZ(i))>.5||normal.getY(i)<-.5)continue
    sides++
    const at=[0,1,2].map(k=>corner(i+k))
    for(let k=0;k<3;k++){
      const a=at[k],b=at[(k+1)%3]
      assert.ok(under(...a)>.02,'corner '+a)
      assert.ok(under((a[0]+b[0])/2,(a[1]+b[1])/2)>.02,'edge '+a+' '+b)
    }
  }
  assert.equal(sides,12)
  // A wall face is shaded darker along the edges of its 0 to 1 square, and
  // the wash turns back after 1/.41 m. Neither may happen across the gable.
  const ends=[]
  for(let i=0;i<uv.count;i++){
    assert.ok(uv.getX(i)>=0&&uv.getX(i)<=1&&uv.getY(i)===position.getY(i))
    if(Math.abs(normal.getZ(i))>.5)ends.push([position.getX(i)+.5,uv.getX(i)])
  }
  const widest=Math.max(...ends.map(([,u])=>u))
  assert.equal(ends.length,30)
  assert.ok(ends.every(([x,u])=>Math.abs(u-widest*x)<1e-6))
  assert.ok(widest>.5&&widest*wall.w*.41<1)
})
