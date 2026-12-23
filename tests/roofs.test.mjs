import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {registerHooks} from 'node:module'

// The town's modules are loaded without their pictures. Nothing is built.
const pictures=registerHooks({load(url,context,next){
  return url.endsWith('.png')?{format:'module',source:'export default ""',shortCircuit:true}:next(url,context)
}})
const {townhouse}=await import('../src/town.js')
const {geo}=await import('../src/art.js')
pictures.deregister()
// Sheets of limewash to a metre of wall, as the lime finish itself lays them.
const lime=readFileSync(new URL('../src/finishes.js',import.meta.url),'utf8')
  .match(/surfaceKind<0?\.5\)\s*\{\s*vec2 repeatSize=max\([^;]*faceSize\*vec2\((\d*\.\d+),/)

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
  // the wash turns back after one sheet. Neither may happen across the gable.
  const ends=[]
  for(let i=0;i<uv.count;i++){
    assert.ok(uv.getX(i)>=0&&uv.getX(i)<=1&&uv.getY(i)===position.getY(i))
    if(Math.abs(normal.getZ(i))>.5)ends.push([position.getX(i)+.5,uv.getX(i)])
  }
  const widest=Math.max(...ends.map(([,u])=>u))
  assert.equal(ends.length,30)
  assert.ok(ends.every(([x,u])=>Math.abs(u-widest*x)<1e-6))
  assert.ok(lime,'no limewash sheet size found in the lime finish')
  const wash=+lime[1]
  assert.ok(wash>.2&&widest>.5&&widest*wall.w*wash<1)
})

test('the back of a house has an attic light and the brass verges of the front',()=>{
  const attic=parts.filter(p=>p.kind==='pane'&&p.lit&&p.y>wall.y)
  assert.deepEqual(attic.map(p=>Math.sign(p.z)),[1,-1])
  assert.equal(parts.filter(p=>p.kind==='pane'&&p.lit).length,14)
  // The attic light at the back is the one window without a round head.
  // A head is a flat leaf of glass that stands on the top edge of its own
  // pane, in the same plane and just inside the casement, under a moulding.
  const heads=parts.filter(p=>p.kind==='fan'&&p.lit)
  assert.equal(heads.length,13)
  for(const head of heads){
    const here=p=>p.x===head.x&&p.z===head.z
    const pane=parts.find(p=>p.kind==='pane'&&here(p)&&Math.abs(p.y+p.h/2-head.y)<1e-9)
    assert.ok(pane&&pane.d===head.d&&2*head.w<pane.w&&2*head.w>.9*pane.w,'head at '+[head.x,head.y,head.z])
    assert.ok(parts.some(p=>p.kind==='arch'&&p.y===head.y&&p.w===head.w&&p.h===head.h&&Math.hypot(p.x-head.x,p.z-head.z)<.05))
  }
  const back=attic[1],frame=parts.find(p=>p.kind==='walnut'&&p.z<-wall.d/2&&p.y===back.y&&p.w>back.w)
  const sill=parts.find(p=>p.kind==='lime'&&p.z<-wall.d/2&&p.y>wall.y)
  // The casement stands proud of the wall, clear of the slates and above the belt course.
  assert.ok(frame.z+frame.d/2>-wall.d/2&&back.z-back.d/2<frame.z-frame.d/2)
  for(const s of [-1,1])for(const y of [sill.y-sill.h/2,frame.y+frame.h/2]){
    assert.ok(under(s*sill.w/2,y)<-.2,'casement meets the roof at '+y)
  }
  const belt=Math.max(...parts.filter(p=>p.kind==='gilt'&&p.w>3&&p.d>3).map(p=>p.y+p.h/2))
  assert.ok(sill.y-sill.h/2>belt+.1&&frame.y+frame.h/2<wall.y+wall.h*.6)
  const verges=parts.filter(p=>p.kind==='gilt'&&p.y>wall.y&&Math.abs(p.z)>slabs[0].d/2)
  assert.equal(verges.length,12)
  for(const front of verges.filter(p=>p.z>0)){
    assert.ok(verges.some(p=>p.z===-front.z&&p.x===front.x&&p.y===front.y&&p.w===front.w&&p.h===front.h&&p.d===front.d&&p.rz===front.rz))
  }
})
