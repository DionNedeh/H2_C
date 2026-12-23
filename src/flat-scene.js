import * as T from 'three'

// Three walks the whole tree of the scene three times for every picture:
// for the places of things, for the colours and for the shadows. More than
// half of what it meets are joints and empty groups that never draw. The
// tree hardly ever changes its shape, so keep it here as a few plain lists
// and hand Three only what can really be drawn.
const {prototype}=T.Object3D
let edits=0
for(const name of ['add','remove','attach']){
  const plain=prototype[name]
  prototype[name]=function(){
    edits++
    return plain.apply(this,arguments)
  }
}

// Sprites, points and lights count as well. So does a group that sorts all
// it holds before or behind the rest, which only Three itself can do.
const shows=o=>o.isMesh||o.isPoints||o.isSprite||o.isLine||o.isLight||o.isLOD||o.isGroup&&o.renderOrder!==0
const OWN=0,JOINT=1,SKIN=2,OTHER=3
const kindOf=o=>o.updateMatrixWorld===prototype.updateMatrixWorld?JOINT:o.isSkinnedMesh?SKIN:OTHER

export function flatScene(scene){
  let made=-1,fresh=true
  // Everything, parents first: its parent's row, and how it stood last time.
  let all=[],above=[],kinds=[],moved=new Uint8Array(0),stood=new Float64Array(0)
  // Only what draws, and what holds it. `past` is the row after its branch.
  let rows=[],draws=[],past=[]
  const seen=[],casters=[]
  function place(o,parent){
    const row=all.length,kind=o===scene?OWN:kindOf(o)
    all.push(o);above.push(parent);kinds.push(kind)
    if(kind!==OTHER)for(const c of o.children)place(c,row)
  }
  // Says whether anything in this branch draws. What does draw stays whole:
  // Three goes on to its children by itself.
  function pick(o){
    const row=rows.length,on=shows(o)
    rows.push(o);draws.push(on);past.push(row+1)
    if(on)return true
    let any=false
    for(const c of o.children)any=pick(c)||any
    if(any)past[row]=rows.length
    else rows.length=draws.length=past.length=row
    return any
  }
  function renew(){
    if(made===edits)return
    made=edits;fresh=true
    all=[];above=[];kinds=[];rows=[];draws=[];past=[]
    place(scene,-1)
    for(const c of scene.children)pick(c)
    moved=new Uint8Array(all.length)
    stood=new Float64Array(all.length*10).fill(NaN)
  }
  // The same places in the world as Three's own update would give, but
  // whatever stands as it stood in the last picture is left alone. A joint
  // that somebody has asked about since then carries Three's own mark. Only a
  // thing posed for a moment, updated and put back would go unnoticed. Nothing
  // in the scene does that.
  function settle(force){
    renew()
    for(let i=0,at=0;i<all.length;i++,at+=10){
      const o=all[i],kind=kinds[i],lead=above[i]
      let go=lead>=0?moved[lead]===1:force===true
      if(kind===OTHER){o.updateMatrixWorld(go);continue}
      if(o.matrixAutoUpdate){
        const {position:p,quaternion:q,scale:s}=o,{x,y,z}=p,a=q._x,b=q._y,c=q._z,d=q._w,u=s.x,v=s.y,w=s.z
        if(o.matrixWorldNeedsUpdate||x!==stood[at]||y!==stood[at+1]||z!==stood[at+2]||a!==stood[at+3]||b!==stood[at+4]||
          c!==stood[at+5]||d!==stood[at+6]||u!==stood[at+7]||v!==stood[at+8]||w!==stood[at+9]){
          stood[at]=x;stood[at+1]=y;stood[at+2]=z;stood[at+3]=a;stood[at+4]=b
          stood[at+5]=c;stood[at+6]=d;stood[at+7]=u;stood[at+8]=v;stood[at+9]=w
          o.matrix.compose(p,q,s)
          go=true
        }
      }
      if(o.matrixWorldNeedsUpdate||go){
        if(o.matrixWorldAutoUpdate){
          if(lead<0)o.matrixWorld.copy(o.matrix)
          else o.matrixWorld.multiplyMatrices(all[lead].matrixWorld,o.matrix)
        }
        o.matrixWorldNeedsUpdate=false
        moved[i]=1
        if(kind===SKIN)bound(o)
      }else{
        moved[i]=0
        if(fresh&&kind===SKIN)bound(o)
      }
    }
    fresh=false
  }
  function bound(o){
    o.bindMatrixInverse.copy(o.bindMode===T.AttachedBindMode?o.matrixWorld:o.bindMatrix).invert()
  }
  function gather(){
    renew()
    let n=0,m=0
    for(let i=0;i<rows.length;){
      const o=rows[i]
      if(!o.visible){i=past[i];continue}
      if(draws[i]){
        seen[n++]=o
        if(o.castShadow||o.children.length)casters[m++]=o
      }
      i++
    }
    seen.length=n;casters.length=m
  }
  // Three only ever asks the scene for its children. Lend it the short list
  // for the time of one picture.
  function render(renderer,camera){
    gather()
    const {children}=scene
    scene.children=seen
    try{renderer.render(scene,camera)}
    finally{scene.children=children}
  }
  // The shadow pass need not hear of anything that casts none. This hands
  // back the list to restore after it, if one of our own pictures is due.
  function shorten(){
    if(scene.children!==seen)return
    scene.children=casters
    return seen
  }
  scene.updateMatrixWorld=settle
  return {render,shorten}
}
