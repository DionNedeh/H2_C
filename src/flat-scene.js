import * as T from 'three'

// Three walks the whole tree of the scene three times for every picture:
// for the places of things, for the colours and for the shadows. More than
// half of what it meets are joints and empty groups that never draw, and
// much of the rest is behind the camera. The tree hardly ever changes its
// shape, so keep it here as a few plain lists, leave alone what nobody can
// see, and hand Three only what may really be drawn. It still makes every
// decision itself, among fewer candidates.
const {prototype}=T.Object3D
let edits=0
for(const name of ['add','remove','attach']){
  const plain=prototype[name]
  prototype[name]=function(){
    edits++
    return plain.apply(this,arguments)
  }
}

const OWN=0,JOINT=1,SKIN=2,OTHER=3
const kindOf=o=>o.updateMatrixWorld===prototype.updateMatrixWorld?JOINT:o.isSkinnedMesh?SKIN:OTHER
// What the lists do with a thing: walk past it, let Three judge it with all
// that hangs from it, or judge it here by the ball that surrounds it. A group
// that sorts what it holds before or behind the rest is Three's as well.
const BARE=0,WHOLE=1,BALL=2
const roleOf=o=>o.isMesh||o.isPoints||o.isLine?o.children.length?WHOLE:BALL:
  o.isSprite||o.isLight||o.isLOD||o.isGroup&&o.renderOrder!==0?WHOLE:BARE
// A branch of fewer joints is not worth a test of its own, nor is a part of
// a figure that has one already.
const few=5,many=40
// What a sleeper may stretch by before anybody looks at it again.
const room=.6,share=.2

export function flatScene(scene){
  let made=-1,fresh=true,size=0,most=0
  // Everything, parents first. `past` is the row after a branch.
  const all=[]
  let above=new Int32Array(0),past=new Int32Array(0),kinds=new Uint8Array(0),roles=new Uint8Array(0)
  // How each stood the last time, and whether its place in the world is new.
  let stood=new Float64Array(0),moved=new Uint8Array(0),late=new Uint8Array(0)
  // Balls: as the thing or its geometry has it, then in the world.
  let balls=new Float64Array(0)
  // Branches that may sleep: how far they reach from their root, which holds
  // which, and which of them the lake can mirror. `posed` ones are joints of
  // a skin that hangs elsewhere, so they never rest while they are hidden.
  let dens=new Uint8Array(0),posed=new Uint8Array(0),within=new Int32Array(0),reach=new Float64Array(0),asleep=new Uint8Array(0),wet=new Uint8Array(0)
  let rows=new Int32Array(0),leap=new Int32Array(0),count=0
  const seen=[],casters=[],shades=[],mirrors=[],reflected=[]
  let castBalls=new Float64Array(0)
  const planes=new Float64Array(24),frustum=new T.Frustum(),clip=new T.Matrix4(),ball=new T.Sphere()
  // A joint of this branch holds something that draws, somebody reads where it
  // is, and the skin that last came by it on the way up from its bones.
  let holds=new Uint8Array(0),busy=new Uint8Array(0),climbed=new Int32Array(0)
  const index=new Map(),dressed=new Map()
  let watch=null

  function place(o,parent){
    const row=size++,kind=o===scene?OWN:kindOf(o)
    all[row]=o
    if(size>most)grow()
    above[row]=parent;kinds[row]=kind
    if(kind!==OTHER)for(let k=0;k<o.children.length;k++)place(o.children[k],row)
    past[row]=size
  }
  function grow(){
    most=Math.max(512,2*most)
    const longer=list=>{const next=new Int32Array(most);next.set(list);return next}
    above=longer(above);past=longer(past)
    const more=new Uint8Array(most);more.set(kinds);kinds=more
  }
  // Somebody comes or goes every few seconds while Nyx is on his way, and that
  // picture must not be late for it.
  function renew(){
    if(made===edits)return
    made=edits;fresh=true;size=0
    place(scene,-1)
    all.length=size
    if(roles.length<size){
      stood=new Float64Array(most*10);balls=new Float64Array(most*8);castBalls=new Float64Array(most*4);reach=new Float64Array(most)
      ;[roles,moved,late,asleep,dens,wet,posed,busy,holds]=Array.from({length:9},()=>new Uint8Array(most))
      ;[within,climbed,rows,leap]=Array.from({length:4},()=>new Int32Array(most))
    }
    stood.fill(NaN);balls.fill(NaN);reach.fill(-1);within.fill(-1);climbed.fill(-1)
    for(const list of [moved,late,asleep,dens,wet,posed,busy,holds])list.fill(0)
    index.clear();dressed.clear()
    for(let i=0;i<size;i++){
      roles[i]=i&&kinds[i]===OTHER?WHOLE:roleOf(all[i])
      index.set(all[i],i)
    }
    for(let i=0;i<size;i++){
      // Somebody reads the place of this one without bringing it up to date.
      if(all[i].userData.awake)for(let k=i;k>=0;k=above[k])busy[k]=1
      if(!all[i].isSkinnedMesh)continue
      const {skeleton}=all[i]
      // The parts of one figure stand side by side on the same bones.
      if(!skeleton||dressed.get(skeleton)===above[i])continue
      dressed.set(skeleton,above[i])
      for(let k=i;k>=0;k=above[k])climbed[k]=i
      for(const bone of skeleton.bones)for(let k=index.get(bone)??-1;k>=0&&climbed[k]!==i;k=above[k]){climbed[k]=i;posed[k]=1}
    }
    for(let i=size-1;i>0;i--){
      if(roles[i])holds[i]=1
      if(all[i].layers.mask&4||kinds[i]===OTHER)wet[i]=1
      if(holds[i])holds[above[i]]=1
      if(wet[i])wet[above[i]]=1
    }
    for(let i=1;i<size;i++){
      const up=above[i],outer=dens[up]?up:within[up]
      within[i]=outer
      if(kinds[i]!==JOINT||roles[i]===WHOLE||busy[i]||posed[i]||!all[i].matrixAutoUpdate||past[i]-i<few||outer>=0&&past[outer]-outer<many)continue
      dens[i]=1
      // Nothing in it draws, so nobody will ever see it.
      if(!holds[i])reach[i]=-Infinity
    }
    // Only what draws, and what holds it.
    count=0
    for(let k=1;k<size;k=past[k])list(k)
    // The lake sees only layer 2. Keep the first member of each reflected
    // branch (a lamp or a whole walking house) in scene order. Those roots
    // join layer 2 at construction. Three still checks every layer inside
    // them, including a keeper fading out of view.
    mirrors.length=0
    for(let i=1;i<size;){
      if(!wet[i])i=past[i]
      else if(all[i].layers.mask&4||roles[i]===WHOLE){mirrors.push(all[i]);i=past[i]}
      else i++
    }
  }
  function list(i){
    if(!holds[i])return
    const row=count++
    rows[row]=i
    if(roles[i]!==WHOLE)for(let k=i+1;k<past[i];k=past[k])list(k)
    leap[row]=count
  }

  // Say who is looking before the places of things are settled. Whatever is
  // out of sight of this camera, casts no shadow into its picture and cannot
  // stand in the lake may then sleep until it comes back.
  function look(camera,sun,lake){
    aim(camera)
    watch={sun,lake}
  }
  function aim(camera){
    if(!camera.parent&&camera.matrixWorldAutoUpdate)camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    frustum.planes.forEach(({normal:n,constant},i)=>{planes[4*i]=n.x;planes[4*i+1]=n.y;planes[4*i+2]=n.z;planes[4*i+3]=constant})
  }
  const beyond=(x,y,z,r)=>{
    for(let k=0;k<24;k+=4)if(planes[k]*x+planes[k+1]*y+planes[k+2]*z+planes[k+3]< -r)return true
    return false
  }
  function sleeps(i){
    const far=reach[i]
    if(far===-Infinity)return true
    if(far<0||far===Infinity||watch.lake&&wet[i])return false
    const e=all[i].matrixWorld.elements,r=far*(1+share)+room
    if(!beyond(e[12],e[13],e[14],r))return false
    if(!watch.sun)return true
    ball.center.set(e[12],e[13],e[14]);ball.radius=r
    return !watch.sun.intersectsSphere(ball)
  }

  // The same places in the world as Three's own update would give, but
  // whatever stands as it stood in the last picture is left alone. A joint
  // that somebody has asked about since then carries Three's own mark. Only a
  // thing posed for a moment, updated and put back would go unnoticed. Nothing
  // in the scene does that.
  function settle(force){
    renew()
    let previous=null,parent=-1
    for(let i=0,n=size;i<n;){
      const o=all[i],kind=kinds[i],lead=above[i]
      if(watch&&!o.visible&&posed[i]===0){late[i]=1;i=past[i];continue}
      let go=lead>=0?moved[lead]===1:force===true
      if(late[i]===1){late[i]=0;go=true}
      if(kind===OTHER){o.updateMatrixWorld(go);i=past[i];continue}
      if(o.matrixAutoUpdate){
        const at=i*10,{position:p,quaternion:q,scale:s}=o,{x,y,z}=p,a=q._x,b=q._y,c=q._z,d=q._w,u=s.x,v=s.y,w=s.z
        if(o.matrixWorldNeedsUpdate||x!==stood[at]||y!==stood[at+1]||z!==stood[at+2]||a!==stood[at+3]||b!==stood[at+4]||
          c!==stood[at+5]||d!==stood[at+6]||u!==stood[at+7]||v!==stood[at+8]||w!==stood[at+9]){
          // A branch that grows reaches farther by as much. One that was next to
          // nothing, or is pulled more one way than another, is measured again.
          if(reach[i]>=0&&(u!==stood[at+7]||v!==stood[at+8]||w!==stood[at+9])){
            const was=stood[at+7],even=was>1e-6&&was===stood[at+8]&&was===stood[at+9]&&u===v&&v===w
            reach[i]=even?reach[i]*u/was:-1
          }
          stood[at]=x;stood[at+1]=y;stood[at+2]=z;stood[at+3]=a;stood[at+4]=b
          stood[at+5]=c;stood[at+6]=d;stood[at+7]=u;stood[at+8]=v;stood[at+9]=w
          o.matrix.compose(p,q,s)
          go=true
        }
      }
      if(o.matrixWorldNeedsUpdate||go){
        // Parts of a rig and batches of a moving fixture often share a
        // local transform. Reuse only a sibling computed on this walk.
        const same=parent===lead&&previous&&o.matrixWorldAutoUpdate&&o.matrix.equals(previous.matrix)
        if(o.matrixWorldAutoUpdate){
          if(lead<0)o.matrixWorld.copy(o.matrix)
          else if(same)o.matrixWorld.copy(previous.matrixWorld)
          else o.matrixWorld.multiplyMatrices(all[lead].matrixWorld,o.matrix)
        }
        o.matrixWorldNeedsUpdate=false
        moved[i]=1
        balls[8*i+4]=NaN
        if(kind===SKIN){
          if(same&&previous.isSkinnedMesh&&previous.bindMode===T.AttachedBindMode&&o.bindMode===T.AttachedBindMode)
            o.bindMatrixInverse.copy(previous.bindMatrixInverse)
          else bound(o)
        }
        if(o.matrixWorldAutoUpdate){previous=o;parent=lead}
      }else{
        moved[i]=0
        if(fresh&&kind===SKIN)bound(o)
      }
      if(dens[i]===1){
        if(watch&&sleeps(i)){asleep[i]=1;i=past[i];continue}
        if(asleep[i]===1){asleep[i]=0;moved[i]=1}
      }
      i++
    }
    fresh=false;watch=null
  }
  function bound(o){
    o.bindMatrixInverse.copy(o.bindMode===T.AttachedBindMode?o.matrixWorld:o.bindMatrix).invert()
  }

  // The ball round a thing, in the world, a hair larger than Three's own.
  function wrap(i,o){
    const own=o.boundingSphere!==undefined?o:o.geometry
    if(own.boundingSphere===null)own.computeBoundingSphere()
    const {center:c,radius}=own.boundingSphere,{x,y,z}=c,at=8*i
    if(balls[at+4]===balls[at+4]&&x===balls[at]&&y===balls[at+1]&&z===balls[at+2]&&radius===balls[at+3])return
    balls[at]=x;balls[at+1]=y;balls[at+2]=z;balls[at+3]=radius
    const e=o.matrixWorld.elements,X=e[0]*x+e[4]*y+e[8]*z+e[12],Y=e[1]*x+e[5]*y+e[9]*z+e[13],Z=e[2]*x+e[6]*y+e[10]*z+e[14]
    const r=radius*Math.sqrt(Math.max(e[0]*e[0]+e[1]*e[1]+e[2]*e[2],e[4]*e[4]+e[5]*e[5]+e[6]*e[6],e[8]*e[8]+e[9]*e[9]+e[10]*e[10]))
    balls[at+4]=X;balls[at+5]=Y;balls[at+6]=Z;balls[at+7]=r+1e-3
    for(let k=within[i];k>=0;k=within[k]){
      const m=all[k].matrixWorld.elements,dx=X-m[12],dy=Y-m[13],dz=Z-m[14],far=Math.sqrt(dx*dx+dy*dy+dz*dz)+r
      if(!(far<=reach[k]))reach[k]=far
    }
  }
  function gather(mask,shadows){
    renew()
    let n=0,m=0
    for(let row=0;row<count;){
      const i=rows[row],o=all[i]
      if(!o.visible||asleep[i]===1){row=leap[row];continue}
      const role=roles[i]
      if(role===WHOLE){
        for(let k=within[i];k>=0;k=within[k])reach[k]=Infinity
        seen[n++]=o
        if(shadows&&(o.castShadow||o.children.length)){castBalls[4*m+3]=Infinity;casters[m++]=o}
        row=leap[row]
        continue
      }
      if(role===BALL){
        if(o.frustumCulled){
          wrap(i,o)
          const at=8*i+4,x=balls[at],y=balls[at+1],z=balls[at+2],r=balls[at+3]
          if((o.layers.mask&mask)&&!beyond(x,y,z,r))seen[n++]=o
          if(shadows&&o.castShadow){
            castBalls[4*m]=x;castBalls[4*m+1]=y;castBalls[4*m+2]=z;castBalls[4*m+3]=r
            casters[m++]=o
          }
        }else{
          for(let k=within[i];k>=0;k=within[k])reach[k]=Infinity
          if(o.layers.mask&mask)seen[n++]=o
          if(shadows&&o.castShadow){castBalls[4*m+3]=Infinity;casters[m++]=o}
        }
      }
      row++
    }
    seen.length=n;casters.length=m
  }
  // Three only ever asks the scene for its children. Lend it the short list
  // for the time of one picture.
  function draw(renderer,camera,list){
    const {children}=scene
    scene.children=list
    try{renderer.render(scene,camera)}
    finally{scene.children=children}
  }
  function render(renderer,camera,shadows=true){
    aim(camera);gather(camera.layers.mask,shadows)
    draw(renderer,camera,seen)
  }
  function mirror(renderer,camera){
    renew()
    let n=0
    for(const o of mirrors){
      let p=o.parent
      while(p&&p.visible)p=p.parent
      if(!p)reflected[n++]=o
    }
    reflected.length=n
    draw(renderer,camera,reflected)
  }
  // The shadow pass need not hear of anything that casts none into its box.
  // This hands back the list to restore after it, if one of our own pictures
  // is due.
  function shorten(lights){
    if(scene.children!==seen)return
    if(lights.length!==1||!lights[0].shadow){scene.children=casters;return seen}
    const [light]=lights
    light.shadow.updateMatrices(light)
    const box=light.shadow.getFrustum().planes
    let n=0
    for(let i=0,at=0;i<casters.length;i++,at+=4){
      const x=castBalls[at],y=castBalls[at+1],z=castBalls[at+2],r=castBalls[at+3]
      let k=0
      if(r!==Infinity)for(;k<6;k++){
        const {normal:q,constant}=box[k]
        if(q.x*x+q.y*y+q.z*z+constant< -r)break
      }else k=6
      if(k===6)shades[n++]=casters[i]
    }
    shades.length=n
    scene.children=shades
    return seen
  }
  scene.updateMatrixWorld=settle
  return {look,render,mirror,shorten}
}
