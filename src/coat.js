import * as T from 'three'
import {v} from './motion.js'
import {clear,substeps} from './tethers.js'

const {smoothstep:smooth}=T.MathUtils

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
const flap=[0,.15,.45,.8,1]
// Sixteen points of cloth in the world, held together by their threads.
function drape(panel,swing,hem,bones,rest,side){
  const cells=[],at=(c,r)=>cells[r*across+c]
  for(let r=0;r<=deep;r++)for(let c=0;c<across;c++)cells.push({c,r,rest:rest[c][r],
    goal:v(),was:v(),want:v(),p:v(),s:v(),carry:new T.Quaternion(),old:v(),push:v(),local:v(),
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
  const shift=new T.Matrix4(),inverse=new T.Matrix4(),d=v(),out=v(),outward=v(),gust=v(),held=v()
  let ready=false
  function step(dt,t,{reset=false,solids=[],floor=null,wind=null,rush=0}={}){
    swing.updateMatrix();hem.updateMatrix()
    shift.multiplyMatrices(swing.matrix,hem.matrix).multiply(basis.makeTranslation(0,.32,0))
    for(const cell of cells){
      const {rest,goal,was}=cell,a=smooth(-rest.y,.017,.25),b=smooth(-rest.y,.32,.559)
      was.copy(goal)
      goal.copy(rest).multiplyScalar(1-a)
      if(a)goal.addScaledVector(d.copy(rest).applyMatrix4(swing.matrix),a-b)
      if(b)goal.addScaledVector(d.copy(rest).applyMatrix4(shift),b)
      goal.applyMatrix4(panel.matrixWorld)
      if(reset||!ready){was.copy(goal);cell.p.copy(goal);cell.s.set(0,0,0)}
    }
    ready=true
    outward.set(side,0,0).transformDirection(panel.matrixWorld)
    const steps=substeps(dt),h=Math.min(dt,.1)/steps
    for(let q=1;q<=steps&&h>0;q++){
      const k=q/steps,now=t-dt+dt*k
      for(const s of solids)s.sweep(k)
      for(const cell of cells){
        const {c,r,p,s,old,want}=cell
        old.copy(p);cell.push.set(0,0,0)
        want.lerpVectors(cell.was,cell.goal,k)
        if(!r){p.copy(want);s.subVectors(p,old).divideScalar(h);cell.carry.identity();continue}
        // The front edges carry the buttons and hang heavier than the rest.
        const above=at(c,r-1),pace=pull[r]*(c?1:1.4),calm=.8*Math.sqrt(pace)
        // Hang where the coat is told to, but bend on from the fold above.
        d.subVectors(want,above.want)
        out.copy(d).applyQuaternion(above.carry).add(above.p)
        held.copy(want).lerp(out,.5).sub(p)
        s.addScaledVector(held,pace*h)
        // The air inside holds the skirts apart, so they stream as a bell.
        s.addScaledVector(outward,held.dot(outward)*pace*1.6*h)
        s.y-=9*h
        s.addScaledVector(above.s,calm*h)
        if(wind)s.addScaledVector(wind,air[r]*h)
        // Cloth in fast air ripples from the seam to the hem.
        if(rush>.01){
          gust.subVectors(p,at(1,0).p).normalize().lerp(outward,.4)
          s.addScaledVector(gust,h*rush*flap[r]*(17*Math.sin(now*19-r*1.5+c*1.9+side)+8*Math.sin(now*31.7-r*2.1-c*2.6)))
        }
        s.multiplyScalar(1/(1+(calm+air[r])*h))
        p.addScaledVector(s,h)
      }
      for(let pass=0;pass<3;pass++){
        for(const cell of cells){
          const {c,r,p}=cell
          if(!r)continue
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
        for(const cell of cells){
          const {c,r,p}=cell
          if(!r)continue
          held.copy(p)
          const far=p.distanceTo(cell.want)
          if(far>leash[r])p.lerp(cell.want,1-leash[r]/far)
          // The brush only ever comes between the vent and the side seam.
          for(const solid of solids)if(c||!solid.part)clear(p,.03+.012*r,solid,out,solid.part?outward:null)
          if(floor)p.y=Math.max(p.y,floor(p.x,p.z)+.05)
          cell.push.add(held.subVectors(p,held))
        }
        // A thigh is narrow enough to come up between two lines and show
        // through the cloth, so it also meets the middle of every span.
        if(pass)for(const cell of cells){
          const {c,r,p}=cell
          if(!r||c===across-1)continue
          const other=at(c+1,r)
          held.addVectors(p,other.p).multiplyScalar(.5);d.copy(held)
          for(const solid of solids)if(!solid.part)clear(held,.032+.004*r,solid,out)
          held.sub(d)
          if(held.lengthSq()<1e-10)continue
          p.add(held);cell.push.add(held);other.p.add(held);other.push.add(held)
        }
      }
      for(const cell of cells){
        const {c,r,p,s,old,push}=cell
        if(!r)continue
        const above=at(c,r-1)
        // A knee may win against a thread, but only by a finger's width.
        const taut=d.subVectors(p,above.p).length()/cell.drop
        if(taut>1.06)p.copy(above.p).addScaledVector(d,1.06/taut)
        cell.carry.setFromUnitVectors(held.subVectors(cell.want,above.want).normalize(),d.subVectors(p,above.p).normalize())
        s.subVectors(p,old).divideScalar(h)
        const l=push.length()
        if(l<1e-7)continue
        push.multiplyScalar(1/l)
        const away=d.subVectors(s,at(c,0).s).dot(push)
        if(away>.5)s.addScaledVector(push,.5-away)
      }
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
