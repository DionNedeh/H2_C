import * as T from 'three'
import {v} from './motion.js'
import {clear,substeps} from './tethers.js'
import {jointIndices} from './rig-batches.js'

const {smoothstep:smooth,clamp}=T.MathUtils

// Batch first so cloth, piping and buttons all get their weights from
// the same bind-space height. The shadow pass uses the same skeleton.
export function skinPart(parent,part,skeleton,weights){
  const {geometry,material}=part
  const pos=geometry.attributes.position
  const joints=new T.BufferAttribute(jointIndices(pos.count,skeleton.bones.length),4)
  const influence=new T.BufferAttribute(new Float32Array(pos.count*4),4)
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
    goal:v(),blown:v(),was:v(),want:v(),p:v(),s:v(),local:v(),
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
  let ready=false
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
  // The substeps run on plain numbers. A point is three of them in a row, the
  // same row in every list, and the last row of P is scratch. As vectors these
  // few lines cost more than all the rest of him, and every number that went
  // into a function or came out of it was made on the heap and thrown away.
  const size=cells.length,spare=3*size
  const P=new Float64Array(spare+3),V=new Float64Array(spare),old=new Float64Array(spare),push=new Float64Array(spare)
  const want=new Float64Array(spare),from=new Float64Array(spare),to=new Float64Array(spare),turned=new Float64Array(4*size)
  const drop=Float64Array.from(cells,cell=>cell.drop),span=Float64Array.from(cells,cell=>cell.span)
  // How much room each row of cloth keeps: its points, then its middles.
  const room=Float64Array.from([...rows.map((_,r)=>.03+.012*r),...rows.map((_,r)=>.032+.004*r)])
  const thickest=Math.max(...room)+1e-6,girth=Float64Array.from(rows,(_,r)=>.004*r)
  let posts=new Float64Array(0),part=new Uint8Array(0)
  const core=new Float64Array(3),gust=new Float64Array(3)
  const O=new Float64Array(3),U=new Float64Array(3),A=new Float64Array(3)
  const beatAt=new Float64Array(1)
  let h=0,k=0,blow=0,thick=0,heavy=0,wave=0,windy=false,girded=false,count=0
  const store=(list,at,p)=>{list[at]=p.x;list[at+1]=p.y;list[at+2]=p.z}
  // The capsules as they stand in this substep: an end, the way to the other
  // end and its length squared, the radius and what it gains along the way.
  // A box encloses both ends plus the larger radius and the thickest row
  // of cloth. Even a long shin gets a tight bound across its narrow sides.
  function stand(solids){
    count=solids.length
    if(part.length<count){posts=new Float64Array(15*count);part=new Uint8Array(count)}
    for(let j=0,at=0;j<count;j++,at+=15){
      const solid=solids[j],{a,b}=solid
      const ax=b.x-a.x,ay=b.y-a.y,az=b.z-a.z
      posts[at]=a.x;posts[at+1]=a.y;posts[at+2]=a.z
      posts[at+3]=ax;posts[at+4]=ay;posts[at+5]=az;posts[at+6]=ax*ax+ay*ay+az*az
      posts[at+7]=solid.r;posts[at+8]=solid.far-solid.r
      posts[at+9]=a.x+.5*ax;posts[at+10]=a.y+.5*ay;posts[at+11]=a.z+.5*az
      const reach=Math.max(solid.r,solid.far)+thickest
      posts[at+12]=reach+.5*Math.abs(ax);posts[at+13]=reach+.5*Math.abs(ay);posts[at+14]=reach+.5*Math.abs(az)
      part[j]=solid.part?1:0
    }
  }
  // `clear` from tethers.js, for one point against all of them. The brush only
  // ever comes between the vent and the side seam, and there the cloth goes
  // round it on the outside.
  function fend(o,row,c){
    let px=P[o],py=P[o+1],pz=P[o+2]
    const r=room[row]
    for(let j=0,at=0;j<count;j++,at+=15){
      if(Math.abs(py-posts[at+10])>posts[at+13]||Math.abs(pz-posts[at+11])>posts[at+14]||Math.abs(px-posts[at+9])>posts[at+12])continue
      const furry=part[j]===1
      if(!c&&furry)continue
      const tx=px-posts[at],ty=py-posts[at+1],tz=pz-posts[at+2]
      const ax=posts[at+3],ay=posts[at+4],az=posts[at+5],length=posts[at+6]
      const f=length>1e-9?Math.min(1,Math.max(0,(tx*ax+ty*ay+tz*az)/length)):0
      const wide=r+posts[at+7]+posts[at+8]*f
      const bx=tx-ax*f,by=ty-ay*f,bz=tz-az*f,near=bx*bx+by*by+bz*bz
      if(near>=wide*wide)continue
      let x=bx,y=by,z=bz
      if(furry){
        const lean=wide-Math.sqrt(near)
        x+=O[0]*lean;y+=O[1]*lean;z+=O[2]*lean
      }
      let l=x*x+y*y+z*z
      if(l<1e-10){x=1;y=z=0;l=1}
      l=1/(Math.sqrt(l)||1);x*=l;y*=l;z*=l
      const along=bx*x+by*y+bz*z,deep=Math.sqrt(Math.max(0,along*along+wide*wide-near))-along
      px+=x*deep;py+=y*deep;pz+=z*deep
    }
    P[o]=px;P[o+1]=py;P[o+2]=pz
  }
  // Below the belt he is an oval post, wider than he is deep.
  function hull(o,row){
    const dx=P[o]-core[0],dy=P[o+1]-core[1],dz=P[o+2]-core[2]
    const up=dx*U[0]+dy*U[1]+dz*U[2]
    if(up<-.25)return
    const x=dx*O[0]+dy*O[1]+dz*O[2],z=dx*A[0]+dy*A[1]+dz*A[2],grow=smooth(up,-.25,-.1)
    const abreast=x/(.27+girth[row]),along=z/(.22+girth[row])
    if(abreast*abreast+along*along>1.001*grow*grow)return
    const inside=Math.sqrt(abreast*abreast+along*along)
    if(inside>=grow||inside<1e-3)return
    const out=grow/inside-1,a=x*out,b=z*out
    P[o]=P[o]+O[0]*a+A[0]*b;P[o+1]=P[o+1]+O[1]*a+A[1]*b;P[o+2]=P[o+2]+O[2]*a+A[2]*b
  }
  function carry(i){
    const o=3*i,c=i%across,r=(i-c)/across
    const px=old[o]=P[o],py=old[o+1]=P[o+1],pz=old[o+2]=P[o+2]
    push[o]=push[o+1]=push[o+2]=0
    const wx=want[o]=from[o]+(to[o]-from[o])*k,wy=want[o+1]=from[o+1]+(to[o+1]-from[o+1])*k,wz=want[o+2]=from[o+2]+(to[o+2]-from[o+2])*k
    if(!r){
      const f=1/h
      P[o]=wx;P[o+1]=wy;P[o+2]=wz
      V[o]=(wx-px)*f;V[o+1]=(wy-py)*f;V[o+2]=(wz-pz)*f
      turned[4*i]=turned[4*i+1]=turned[4*i+2]=0;turned[4*i+3]=1
      return
    }
    // The front edges carry the buttons and hang heavier than the rest.
    const u=o-3*across,q=4*(i-across),slack=pull[r]*(c?1:1.4),calm=.8*Math.sqrt(slack),firm=slack*(1+.04*blow)
    // Hang where the coat is told to, but bend on from the fold above.
    const dx=wx-want[u],dy=wy-want[u+1],dz=wz-want[u+2],qx=turned[q],qy=turned[q+1],qz=turned[q+2],qw=turned[q+3]
    const tx=2*(qy*dz-qz*dy),ty=2*(qz*dx-qx*dz),tz=2*(qx*dy-qy*dx)
    const hx=wx+(dx+qw*tx+qy*tz-qz*ty+P[u]-wx)*.5-px,hy=wy+(dy+qw*ty+qz*tx-qx*tz+P[u+1]-wy)*.5-py,hz=wz+(dz+qw*tz+qx*ty-qy*tx+P[u+2]-wz)*.5-pz
    let f=firm*h
    let sx=V[o]+hx*f,sy=V[o+1]+hy*f,sz=V[o+2]+hz*f
    // The air inside holds the skirts apart, so they stream as a bell.
    f=(hx*O[0]+hy*O[1]+hz*O[2])*firm*1.6*h
    sx+=O[0]*f;sy+=O[1]*f;sz+=O[2]*f
    sy-=heavy*h
    f=calm*h
    sx+=V[u]*f;sy+=V[u+1]*f;sz+=V[u+2]*f
    if(windy){f=air[r]*h;sx+=gust[0]*f;sy+=gust[1]*f;sz+=gust[2]*f}
    // A flag has waves running down it, faster the harder it blows.
    if(wave>.01){
      const n=o+(c<across-1?3:0),m=o-(c?3:0),b=o+(r<deep?3*across:0),beat=beatAt[0]
      const ax=P[n]-P[m],ay=P[n+1]-P[m+1],az=P[n+2]-P[m+2],bx=P[u]-P[b],by=P[u+1]-P[b+1],bz=P[u+2]-P[b+2]
      const x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx,l=1/(Math.sqrt(x*x+y*y+z*z)||1)
      f=h*wave*flap[r]*(Math.sin(beat-1.9*r+1.1*c+side)+.5*Math.sin(1.63*beat-2.7*r-1.7*c+2*side))
      sx+=x*l*f;sy+=y*l*f;sz+=z*l*f
    }
    f=thick*h
    sx+=V[3*c]*f;sy+=V[3*c+1]*f;sz+=V[3*c+2]*f
    f=1/(1+(calm+air[r]+thick)*h)
    sx*=f;sy*=f;sz*=f
    V[o]=sx;V[o+1]=sy;V[o+2]=sz
    P[o]=px+sx*h;P[o+1]=py+sy*h;P[o+2]=pz+sz*h
  }
  function thread(i){
    // Threads down the panel do not stretch, and only fold a little.
    const o=3*i,u=o-3*across
    let dx=P[o]-P[u],dy=P[o+1]-P[u+1],dz=P[o+2]-P[u+2]
    const long=Math.sqrt(dx*dx+dy*dy+dz*dz)
    if(long>1e-6){
      const f=Math.min(Math.max(long,drop[i]*.92),drop[i])/long
      P[o]=P[u]+dx*f;P[o+1]=P[u+1]+dy*f;P[o+2]=P[u+2]+dz*f
    }
    // Across it, the gathers open and close.
    if(i%across===across-1)return
    dx=P[o+3]-P[o];dy=P[o+4]-P[o+1];dz=P[o+5]-P[o+2]
    const wide=Math.sqrt(dx*dx+dy*dy+dz*dz)
    if(wide>1e-6){
      const f=.5*(1-Math.min(Math.max(wide,span[i]*.8),span[i]*1.25)/wide)
      dx*=f;dy*=f;dz*=f
      P[o]+=dx;P[o+1]+=dy;P[o+2]+=dz
      P[o+3]-=dx;P[o+4]-=dy;P[o+5]-=dz
    }
  }
  function press(i,floor){
    const o=3*i,c=i%across,r=(i-c)/across,x=P[o],y=P[o+1],z=P[o+2]
    const dx=x-want[o],dy=y-want[o+1],dz=z-want[o+2],far=Math.sqrt(dx*dx+dy*dy+dz*dz)
    if(far>leash[r]){
      const f=1-leash[r]/far
      P[o]=x+(want[o]-x)*f;P[o+1]=y+(want[o+1]-y)*f;P[o+2]=z+(want[o+2]-z)*f
    }
    fend(o,r,c)
    if(girded)hull(o,r)
    if(floor)P[o+1]=Math.max(P[o+1],floor(P[o],P[o+2])+.05)
    push[o]+=P[o]-x;push[o+1]+=P[o+1]-y;push[o+2]+=P[o+2]-z
  }
  function middle(i){
    const o=3*i,c=i%across
    if(c===across-1)return
    const x=P[spare]=(P[o]+P[o+3])*.5,y=P[spare+1]=(P[o+1]+P[o+4])*.5,z=P[spare+2]=(P[o+2]+P[o+5])*.5
    fend(spare,rows.length+(i-c)/across,c)
    if(girded)hull(spare,0)
    const dx=P[spare]-x,dy=P[spare+1]-y,dz=P[spare+2]-z
    if(dx*dx+dy*dy+dz*dz<1e-10)return
    P[o]+=dx;P[o+1]+=dy;P[o+2]+=dz
    push[o]+=dx;push[o+1]+=dy;push[o+2]+=dz
    P[o+3]+=dx;P[o+4]+=dy;P[o+5]+=dz
    push[o+3]+=dx;push[o+4]+=dy;push[o+5]+=dz
  }
  function bind(i){
    const o=3*i,u=o-3*across,q=4*i,top=3*(i%across)
    // A knee may win against a thread, but only by a finger's width.
    let dx=P[o]-P[u],dy=P[o+1]-P[u+1],dz=P[o+2]-P[u+2]
    const far=Math.sqrt(dx*dx+dy*dy+dz*dz),long=Math.min(far,1.06*drop[i])
    let f=1/Math.max(far,1e-6)
    dx*=f;dy*=f;dz*=f
    // Caught between a knee and the brush the cloth may have to come out
    // on the other side. It slips round there, it never appears there.
    let hx=old[o]-old[u],hy=old[o+1]-old[u+1],hz=old[o+2]-old[u+2]
    f=1/(Math.sqrt(hx*hx+hy*hy+hz*hz)||1)
    hx*=f;hy*=f;hz*=f
    const bent=Math.acos(Math.max(-1,Math.min(1,dx*hx+dy*hy+dz*hz))),most=quick*h
    if(bent>most){
      f=1-most/bent
      dx+=(hx-dx)*f;dy+=(hy-dy)*f;dz+=(hz-dz)*f
      f=1/(Math.sqrt(dx*dx+dy*dy+dz*dz)||1)
      dx*=f;dy*=f;dz*=f
    }
    const x=P[o]=P[u]+dx*long,y=P[o+1]=P[u+1]+dy*long,z=P[o+2]=P[u+2]+dz*long
    hx=want[o]-want[u];hy=want[o+1]-want[u+1];hz=want[o+2]-want[u+2]
    f=1/(Math.sqrt(hx*hx+hy*hy+hz*hz)||1)
    hx*=f;hy*=f;hz*=f
    // The turn from where this thread should hang to where it does.
    let ax=hy*dz-hz*dy,ay=hz*dx-hx*dz,az=hx*dy-hy*dx,aw=hx*dx+hy*dy+hz*dz+1
    if(aw<1e-8){
      aw=0
      if(Math.abs(hx)>Math.abs(hz)){ax=-hy;ay=hx;az=0}
      else{ax=0;ay=-hz;az=hy}
    }
    f=1/Math.sqrt(ax*ax+ay*ay+az*az+aw*aw)
    turned[q]=ax*f;turned[q+1]=ay*f;turned[q+2]=az*f;turned[q+3]=aw*f
    f=1/h
    const sx=V[o]=(x-old[o])*f,sy=V[o+1]=(y-old[o+1])*f,sz=V[o+2]=(z-old[o+2])*f
    const px=push[o],py=push[o+1],pz=push[o+2],l=Math.sqrt(px*px+py*py+pz*pz)
    if(l>1e-7){
      f=1/l
      const nx=push[o]=px*f,ny=push[o+1]=py*f,nz=push[o+2]=pz*f
      const away=(sx-V[top])*nx+(sy-V[top+1])*ny+(sz-V[top+2])*nz
      if(away>.5){f=.5-away;V[o]=sx+nx*f;V[o+1]=sy+ny*f;V[o+2]=sz+nz*f}
    }
  }
  function step(dt,t,{reset=false,solids=[],floor=null,wind=null,stream=still0,core:belt=null,ripple=1}={}){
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
    if(belt)billow(gale,belt,solids,reset||!ready?1:1-Math.exp(-45*dt))
    // Wherever he appears, the cloth has already come to rest before the first
    // picture of him.
    const fresh=reset||!ready,settle=fresh?72:0
    if(fresh)for(let i=0;i<size;i++){
      const {was,goal}=cells[i]
      was.copy(goal);store(P,3*i,goal)
      V.fill(0,3*i,3*i+3);turned.fill(0,4*i,4*i+3);turned[4*i+3]=1
    }
    ready=true
    // Cloth in a stream is held by it. Without that each fold is dragged on by
    // the overshoot of the fold above, and at the pace of a run the hem flies
    // out in front of him like the end of a whip.
    // It is drawn tighter, too, and carries most of its own weight.
    blow=gale.length();thick=1.4*blow;heavy=9*(1-Math.min(1,blow/12))
    windy=!!wind;if(wind)store(gust,0,wind)
    girded=!!belt;if(belt)store(core,0,belt)
    store(O,0,outward);store(U,0,upward);store(A,0,ahead)
    for(let i=0;i<size;i++){store(from,3*i,cells[i].was);store(to,3*i,cells[i].goal)}
    const rate=2.2*blow
    wave=fresh?0:ripple*rate*rate*.0045*blow
    const steps=substeps(dt),pace=Math.min(dt,.1)/steps
    for(let q=1-settle;q<=steps;q++){
      k=Math.max(0,q/steps);h=q>0?pace:1/288
      if(!(h>0))break
      if(!q)V.fill(0)
      beatAt[0]=(beatAt[0]+rate*h)%(200*Math.PI)
      for(const s of solids)s.sweep(k)
      stand(solids)
      for(let i=0;i<size;i++)carry(i)
      for(let pass=0;pass<3;pass++){
        for(let i=across;i<size;i++)thread(i)
        for(let i=across;i<size;i++)press(i,floor)
        // A thigh is narrow enough to come up between two lines and show
        // through the cloth, and so is the brush, so both also meet the middle
        // of every span.
        if(pass)for(let i=across;i<size;i++)middle(i)
      }
      for(let i=across;i<size;i++)bind(i)
    }
    for(let i=0,o=0;i<size;i++,o+=3){
      cells[i].p.set(P[o],P[o+1],P[o+2])
      cells[i].s.set(V[o],V[o+1],V[o+2])
      cells[i].want.set(want[o],want[o+1],want[o+2])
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
