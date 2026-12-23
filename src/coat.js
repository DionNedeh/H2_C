import * as T from 'three'
import {v} from './motion.js'
import {clear,substeps} from './tethers.js'

const {smoothstep:smooth,clamp}=T.MathUtils

// Batch first so cloth, piping and buttons all get their weights from
// the same bind-space height. The shadow pass uses the same skeleton.
export function skinPart(parent,part,skeleton,weights){
  const {geometry,material}=part
  const pos=geometry.attributes.position
  const joints=new T.Uint16BufferAttribute(new Uint16Array(pos.count*4),4)
  const influence=new T.Float32BufferAttribute(new Float32Array(pos.count*4),4)
  const at=v()
  for(let i=0;i<pos.count;i++){
    joints.setXYZW(i,0,1,skeleton.bones.length-1,0)
    weights(influence,i,pos.getY(i),joints,at.fromBufferAttribute(pos,i))
  }
  geometry.setAttribute('skinIndex',joints);geometry.setAttribute('skinWeight',influence)
  const cloth=new T.SkinnedMesh(geometry,material)
  cloth.userData.fibres=part.userData.fibres
  cloth.userData.rigid=part.userData.rigid
  parent.remove(part);parent.add(cloth)
  cloth.bind(skeleton,parent.matrixWorld)
  cloth.frustumCulled=false
}

// Each panel wraps from the front edge round to the vent, so four lines of
// cloth hang from the waist. Knees meet the first two, air fills the third
// and the tail parts the last.
const lines=[.03,.33,.65,.965],rows=[0,.28,.53,.77,1]
const across=lines.length,deep=rows.length-1
const slot=(c,r)=>r?1+(r-1)*across+c:0

// Start the coat's motion below the waist seam and delay the last fold. The
// swing and hem joints say where the panel would like to hang. A plain panel
// follows them directly. One that knows its own cut hangs as cloth from the
// waist, and only leans that way.
export function bindHem(panel){
  const waist=new T.Bone(),swing=new T.Bone(),hem=new T.Bone(),cut=panel.userData.cut
  panel.add(waist);waist.add(swing);swing.add(hem)
  hem.position.y=-.32
  const meshes=panel.children.filter(part=>part.isMesh)
  if(!cut){
    panel.updateWorldMatrix(true,true)
    const skeleton=new T.Skeleton([waist,swing,hem])
    const blend=(weights,i,y)=>{
      const a=smooth(-y,.017,.25),b=smooth(-y,.32,.559)
      weights.setXYZW(i,1-a,a-b,b,0)
    }
    for(const part of meshes)skinPart(panel,part,skeleton,blend)
    return {swing,hem}
  }
  const rest=lines.map(u=>rows.map(f=>cut.at(u,f))),bones=[waist]
  for(let r=1;r<=deep;r++)for(let c=0;c<across;c++){
    const bone=new T.Bone()
    bone.position.copy(rest[c][r])
    waist.add(bone);bones.push(bone)
  }
  panel.updateWorldMatrix(true,true)
  const skeleton=new T.Skeleton(bones)
  // Four bones share every stitch. Their weights ease in and out, which
  // rounds the folds over each bone the way a cubic curve would.
  function between(list,x){
    let i=0
    while(i<list.length-2&&list[i+1]<x)i++
    return [i,smooth(x,list[i],list[i+1])]
  }
  for(const part of meshes)skinPart(panel,part,skeleton,(weights,i,y,joints,p)=>{
    const [u,f]=cut.locate(p),[c,a]=between(lines,u),[r,b]=between(rows,f)
    if(r){
      joints.setXYZW(i,slot(c,r),slot(c+1,r),slot(c,r+1),slot(c+1,r+1))
      weights.setXYZW(i,(1-a)*(1-b),a*(1-b),(1-a)*b,a*b)
    }else{
      joints.setXYZW(i,0,slot(c,1),slot(c+1,1),0)
      weights.setXYZW(i,1-b,(1-a)*b,a*b,0)
    }
  })
  return Object.assign(drape(panel,swing,hem,bones,rest,cut.side),{swing,hem})
}

const pull=[0,420,270,180,130],air=[0,.8,1.6,2.4,3.1],leash=[0,.12,.26,.4,.52]
const quick=34,flap=[0,.12,.4,.75,1],lean=[0,.6,.85,1,1]
// Sixteen points of cloth in the world, held together by their threads.
//   stream  the air going past him, m/s, whichever way he faces
//   core    the middle of his hips, which that air has to go round
//   ripple  how much of a flutter this moment allows
function drape(panel,swing,hem,bones,rest,side){
  const cells=[],at=(c,r)=>cells[r*across+c]
  for(let r=0;r<=deep;r++)for(let c=0;c<across;c++)cells.push({c,r,rest:rest[c][r],
    goal:v(),blown:v(),was:v(),want:v(),p:v(),s:v(),carry:new T.Quaternion(),old:v(),push:v(),local:v(),
    drop:r?rest[c][r].distanceTo(rest[c][r-1]):0,
    span:c<across-1?rest[c+1][r].distanceTo(rest[c][r]):0,home:new T.Quaternion()})
  const basis=new T.Matrix4(),x=v(),y=v(),z=v(),turn=new T.Quaternion()
  // How a patch of cloth faces: up its own line, and across to its neighbours.
  function facing(c,r,get,out){
    y.subVectors(get(c,r-1),get(c,Math.min(r+1,deep))).normalize()
    x.subVectors(get(Math.min(c+1,across-1),r),get(Math.max(c-1,0),r))
    x.addScaledVector(y,-x.dot(y))
    if(x.lengthSq()<1e-9)x.set(1,0,0).addScaledVector(y,-y.x)
    x.normalize()
    return out.setFromRotationMatrix(basis.makeBasis(x,y,z.crossVectors(x,y)))
  }
  const still=(c,r)=>at(c,r).rest,moved=(c,r)=>at(c,r).local
  for(const cell of cells)if(cell.r)facing(cell.c,cell.r,still,cell.home).invert()
  const shift=new T.Matrix4(),inverse=new T.Matrix4(),d=v(),out=v(),outward=v(),held=v(),still0=v()
  const upward=v(),ahead=v(),flow=v(),hang=v(),before=v(),line=v(),off=v(),gale=v()
  let ready=false,beat=0
  // Where the skirts would hang in this much air. Each line of the cloth is
  // led down from the waist the way a thread would stream: straight down in
  // still air, back at a run, nearly level in a sprint. The air parts before
  // his hips and hurries round them, so the front edges are carried out past
  // his thighs, not in between them, and no two lines ever cross.
  function billow(stream,core,solids,ease){
    const blow=stream.lengthSq(),speed=Math.sqrt(blow)
    if(speed<.05){for(const {blown} of cells)blown.set(0,0,0);return}
    for(const solid of solids)if(solid.part)solid.sweep(1)
    const swept=blow/(blow+6)
    for(let c=0;c<across;c++){
      before.copy(at(c,0).goal);line.copy(before)
      for(let r=1;r<=deep;r++){
        const {goal,blown}=at(c,r),w=lean[r]*swept
        d.subVectors(goal,before);before.copy(goal)
        const long=d.length()
        // Out from the axis of his hips to the end of the last thread.
        out.subVectors(line,core).addScaledVector(d,.5);out.addScaledVector(upward,-out.dot(upward))
        const far=Math.max(.05,out.length()),near=Math.min(1,.05/(far*far))
        out.multiplyScalar(1/far)
        const lee=stream.dot(out)/speed
        flow.copy(stream).multiplyScalar(1/speed)
        if(lee<0)flow.multiplyScalar(1+near).addScaledVector(out,-2*near*lee)
        const rush=Math.min(1,flow.length())*(1-.6*smooth(-lee,0,.8))
        // Its weight, the wind, and the air that keeps the coat a bell. Right
        // in the wind the cloth lies against him, in his lee it flies free.
        hang.copy(flow).multiplyScalar(.18*blow*rush).addScaledVector(out,1.5+.09*blow*clamp(lee+.35,0,.6))
        hang.y-=9
        hang.normalize()
        d.multiplyScalar((1-w)/long).addScaledVector(hang,w).normalize()
        if(d.y>.1){d.y=.1;d.normalize()}
        line.addScaledVector(d,long)
        out.subVectors(line,core);out.addScaledVector(upward,-out.dot(upward))
        const inside=.21-out.length()
        if(inside>0)line.addScaledVector(out.normalize(),inside*swept)
        // His brush lies in the same wind. The front of the skirt is led
        // along its flank and the vent up over its back, like a cloth laid
        // over it, instead of asking for a place in the middle of the fur.
        // All of it fades with the wind, so nothing stirs when that dies.
        const root=at(c,r-1).goal
        for(let pass=0;pass<3;pass++){
          let hit=false
          for(const solid of solids)if(solid.part){
            const deep=clear(off.copy(line),.04+.012*r,solid,out,outward)
            if(!deep)continue
            hit=true
            held.copy(out);held.y*=c/3
            if(held.lengthSq()<.1)held.copy(outward)
            held.normalize()
            line.addScaledVector(held,swept*deep/Math.max(.45,held.dot(out)))
          }
          if(!hit)break
          line.sub(root).normalize()
          if(line.y>.35){line.y=.35;line.normalize()}
          line.multiplyScalar(long).add(root)
        }
        // As the brush whips past, that place is suddenly on its other side,
        // so what the wind adds is eased over a few hundredths of a second.
        line.sub(goal);blown.lerp(line,ease);goal.add(blown);line.copy(goal)
      }
    }
  }
  // Below the belt he is an oval post, wider than he is deep.
  function hull(p,core,room){
    off.subVectors(p,core)
    const up=off.dot(upward)
    if(up<-.25)return
    const x=off.dot(outward),z=off.dot(ahead),grow=smooth(up,-.25,-.1)
    const inside=Math.hypot(x/(.27+room),z/(.22+room))
    if(inside>=grow||inside<1e-3)return
    const out=grow/inside-1
    p.addScaledVector(outward,x*out).addScaledVector(ahead,z*out)
  }
  // Each part of a step is a function of its own. In one long function the
  // engine stops folding the vector sums into it, and every number that goes
  // into one of them or comes out is made and thrown away.
  let k=0,h=0,blow=0,thick=0,heavy=0,wave=0,wind=null
  function carry(cell){
    const {c,r,p,s,old,want}=cell
    old.copy(p);cell.push.set(0,0,0)
    want.lerpVectors(cell.was,cell.goal,k)
    if(!r){p.copy(want);s.subVectors(p,old).divideScalar(h);cell.carry.identity();return}
    // The front edges carry the buttons and hang heavier than the rest.
    const above=at(c,r-1),slack=pull[r]*(c?1:1.4),calm=.8*Math.sqrt(slack),firm=slack*(1+.04*blow)
    // Hang where the coat is told to, but bend on from the fold above.
    d.subVectors(want,above.want)
    out.copy(d).applyQuaternion(above.carry).add(above.p)
    held.copy(want).lerp(out,.5).sub(p)
    s.addScaledVector(held,firm*h)
    // The air inside holds the skirts apart, so they stream as a bell.
    s.addScaledVector(outward,held.dot(outward)*firm*1.6*h)
    s.y-=heavy*h
    s.addScaledVector(above.s,calm*h)
    if(wind)s.addScaledVector(wind,air[r]*h)
    // A flag has waves running down it, faster the harder it blows.
    if(wave>.01){
      x.subVectors(at(Math.min(c+1,across-1),r).p,at(Math.max(c-1,0),r).p)
      y.subVectors(above.p,at(c,Math.min(r+1,deep)).p)
      s.addScaledVector(z.crossVectors(x,y).normalize(),h*wave*flap[r]*
        (Math.sin(beat-1.9*r+1.1*c+side)+.5*Math.sin(1.63*beat-2.7*r-1.7*c+2*side)))
    }
    s.addScaledVector(at(c,0).s,thick*h)
    s.multiplyScalar(1/(1+(calm+air[r]+thick)*h))
    p.addScaledVector(s,h)
  }
  function thread(cell){
    const {c,r,p}=cell
    if(!r)return
    // Threads down the panel do not stretch, and only fold a little.
    const above=at(c,r-1).p
    d.subVectors(p,above)
    const long=d.length(),length=Math.min(Math.max(long,cell.drop*.92),cell.drop)
    if(long>1e-6)p.copy(above).addScaledVector(d,length/long)
    // Across it, the gathers open and close.
    if(c<across-1){
      const other=at(c+1,r).p
      d.subVectors(other,p)
      const wide=d.length(),span=Math.min(Math.max(wide,cell.span*.8),cell.span*1.25)
      if(wide>1e-6){d.multiplyScalar(.5*(1-span/wide));p.add(d);other.sub(d)}
    }
  }
  function press(cell,solids,core,floor){
    const {c,r,p}=cell
    if(!r)return
    held.copy(p)
    const far=p.distanceTo(cell.want)
    if(far>leash[r])p.lerp(cell.want,1-leash[r]/far)
    // The brush only ever comes between the vent and the side seam.
    for(const solid of solids)if(c||!solid.part)clear(p,.03+.012*r,solid,out,solid.part?outward:null)
    if(core)hull(p,core,.004*r)
    if(floor)p.y=Math.max(p.y,floor(p.x,p.z)+.05)
    cell.push.add(held.subVectors(p,held))
  }
  function middle(cell,solids,core){
    const {c,r,p}=cell
    if(!r||c===across-1)return
    const other=at(c+1,r)
    held.addVectors(p,other.p).multiplyScalar(.5);d.copy(held)
    for(const solid of solids)if(c||!solid.part)clear(held,.032+.004*r,solid,out,solid.part?outward:null)
    if(core)hull(held,core,0)
    held.sub(d)
    if(held.lengthSq()<1e-10)return
    p.add(held);cell.push.add(held);other.p.add(held);other.push.add(held)
  }
  function bind(cell){
    const {c,r,p,s,old,push}=cell
    if(!r)return
    const above=at(c,r-1)
    // A knee may win against a thread, but only by a finger's width.
    d.subVectors(p,above.p)
    const far=d.length(),long=Math.min(far,1.06*cell.drop)
    d.multiplyScalar(1/Math.max(far,1e-6))
    // Caught between a knee and the brush the cloth may have to come out
    // on the other side. It slips round there, it never appears there.
    held.subVectors(old,above.old).normalize()
    const turned=Math.acos(clamp(d.dot(held),-1,1)),most=quick*h
    if(turned>most)d.lerp(held,1-most/turned).normalize()
    p.copy(above.p).addScaledVector(d,long)
    cell.carry.setFromUnitVectors(held.subVectors(cell.want,above.want).normalize(),d)
    s.subVectors(p,old).divideScalar(h)
    const l=push.length()
    if(l>1e-7){
      push.multiplyScalar(1/l)
      const away=d.subVectors(s,at(c,0).s).dot(push)
      if(away>.5)s.addScaledVector(push,.5-away)
    }
  }
  function step(dt,t,{reset=false,solids=[],floor=null,wind:breeze=null,stream=still0,core=null,ripple=1}={}){
    swing.updateMatrix();hem.updateMatrix()
    shift.multiplyMatrices(swing.matrix,hem.matrix).multiply(basis.makeTranslation(0,.32,0))
    for(const cell of cells){
      const {rest,goal,was}=cell,a=smooth(-rest.y,.017,.25),b=smooth(-rest.y,.32,.559)
      was.copy(goal)
      goal.copy(rest).multiplyScalar(1-a)
      if(a)goal.addScaledVector(d.copy(rest).applyMatrix4(swing.matrix),a-b)
      if(b)goal.addScaledVector(d.copy(rest).applyMatrix4(shift),b)
      goal.applyMatrix4(panel.matrixWorld)
    }
    outward.set(side,0,0).transformDirection(panel.matrixWorld)
    upward.set(0,1,0).transformDirection(panel.matrixWorld)
    ahead.set(0,0,1).transformDirection(panel.matrixWorld)
    // Wind from his other side carries this panel out. Wind from its own side
    // cannot blow it through him. It lays it against his leg and turns, and
    // leaves along his hip towards the back.
    const into=stream.dot(outward)
    gale.copy(stream);if(into<0)gale.addScaledVector(outward,-.9*into).addScaledVector(ahead,.5*into)
    if(core)billow(gale,core,solids,reset||!ready?1:1-Math.exp(-45*dt))
    // Wherever he appears, the cloth has already come to rest before the first
    // picture of him.
    const fresh=reset||!ready,settle=fresh?72:0
    if(fresh)for(const {was,goal,p,s,carry} of cells){was.copy(goal);p.copy(goal);s.set(0,0,0);carry.identity()}
    ready=true
    // Cloth in a stream is held by it. Without that each fold is dragged on by
    // the overshoot of the fold above, and at the pace of a run the hem flies
    // out in front of him like the end of a whip.
    // It is drawn tighter, too, and carries most of its own weight.
    blow=gale.length();thick=1.4*blow;heavy=9*(1-Math.min(1,blow/12));wind=breeze
    const rate=2.2*blow
    wave=fresh?0:ripple*rate*rate*.0045*blow
    const steps=substeps(dt),pace=Math.min(dt,.1)/steps
    for(let q=1-settle;q<=steps;q++){
      k=Math.max(0,q/steps);h=q>0?pace:1/288
      if(!(h>0))break
      if(!q)for(const {s} of cells)s.set(0,0,0)
      beat=(beat+rate*h)%(200*Math.PI)
      for(const s of solids)s.sweep(k)
      for(const cell of cells)carry(cell)
      for(let pass=0;pass<3;pass++){
        for(const cell of cells)thread(cell)
        for(const cell of cells)press(cell,solids,core,floor)
        // A thigh is narrow enough to come up between two lines and show
        // through the cloth, and so is the brush, so both also meet the middle
        // of every span.
        if(pass)for(const cell of cells)middle(cell,solids,core)
      }
      for(const cell of cells)bind(cell)
    }
    inverse.copy(panel.matrixWorld).invert()
    for(const cell of cells)cell.local.copy(cell.r?cell.p:cell.goal).applyMatrix4(inverse)
    for(const cell of cells){
      if(!cell.r)continue
      const bone=bones[slot(cell.c,cell.r)]
      bone.position.copy(cell.local)
      bone.quaternion.copy(facing(cell.c,cell.r,moved,turn)).multiply(cell.home)
    }
  }
  return {step,cells,rows:deep,lines:across}
}
