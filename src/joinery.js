import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {geo,variants} from './art.js'

// Shapes and finishes only a builder needs. They register themselves beside
// the plain ones, so that anything laid with the batcher can use them.

// The round head of a window: the glass alone, flush with the pane below.
function fanlight(n=12){
  const position=[],normal=[],uv=[]
  for(let i=0;i<n;i++)for(const [x,y] of [[0,0],[Math.cos(i*Math.PI/n),Math.sin(i*Math.PI/n)],
    [Math.cos((i+1)*Math.PI/n),Math.sin((i+1)*Math.PI/n)]]){
    position.push(x,y,.5);normal.push(0,0,1);uv.push(.5+x*.5,y)
  }
  return shape(position,normal,uv)
}
function shape(position,normal,uv){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  if(normal)g.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  if(!normal)g.computeVertexNormals()
  return g
}
// A moulding bent over that glass, open at the back where the wall hides it.
function archway(n=10,outer=1.2){
  const position=[],uv=[]
  const at=(i,r,z)=>{const a=i*Math.PI/n;return [r*Math.cos(a),r*Math.sin(a),z]}
  const face=(i,a,b)=>{
    const p=[at(i,...a),at(i+1,...a),at(i+1,...b),at(i,...b)],t=[[i/n,0],[(i+1)/n,0],[(i+1)/n,1],[i/n,1]]
    for(const k of [0,1,2,0,2,3]){position.push(...p[k]);uv.push(...t[k])}
  }
  for(let i=0;i<n;i++){
    face(i,[outer,.36],[.985,.5]);face(i,[outer,-.5],[outer,.36])
  }
  return shape(position,null,uv)
}
// One ivy leaf on a shallow fold. It lies on a wall and shows
// one side only.
function ivyLeaf(){
  const rim=[[0,-1],[.8,-.52],[.62,.2],[0,1.08],[-.62,.2],[-.8,-.52]]
  const position=[],uv=[]
  rim.forEach(([x,y],i)=>{
    const [u,w]=rim[(i+1)%rim.length]
    for(const [a,b,z] of [[0,-.24,.26],[x,y,Math.abs(x)*-.28],[u,w,Math.abs(u)*-.28]]){position.push(a,b,z);uv.push(.5+a*.5,.5+b*.5)}
  })
  return shape(position,null,uv)
}
// A small blossom, five folded petals round a shallow cup.
function blossom(){
  const position=[],uv=[]
  for(let i=0;i<5;i++){
    const a=i*Math.PI*.4,at=(d,r,z)=>[r*Math.sin(a+d),r*Math.cos(a+d),z]
    for(const p of [[0,0,0],at(.5,.62,.3),at(0,1,.42),[0,0,0],at(0,1,.42),at(-.5,.62,.3)]){position.push(...p);uv.push(.5+p[0]*.5,.5+p[1]*.5)}
  }
  return shape(position,null,uv)
}
// One scallop of an awning: padded cloth with a straight top and a round
// hem, seen from the street and from under the canvas.
function flap(){
  const rim=[[1,.45],[1,-.05],[.9,-.42],[.66,-.75],[.34,-.94],[0,-1],[-.34,-.94],[-.66,-.75],[-.9,-.42],[-1,-.05],[-1,.45]]
  const position=[],index=[],uv=[],n=rim.length
  const point=(x,y,z)=>{position.push(x,y,z);uv.push(.5+.5*x,.5+.5*y)}
  for(const [k,z] of [[1,0],[.8,.78],[0,1]])for(const [x,y] of k?rim:[[0,-.1]])point(x*k,k?-.1+(y+.1)*k:y,z)
  for(let i=0;i<n;i++){
    const j=(i+1)%n
    // The rim runs clockwise. The front goes against it, the back with it.
    index.push(i,n+j,j,i,n+i,n+j,n+i,2*n,n+j)
    if(i>0&&i<n-1)index.push(0,i,j===0?0:j)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(index);g.computeVertexNormals()
  return g
}
// Wrought iron: one S of round bar with a curl at each end, a unit tall,
// for brackets, cresting and arches.
function scroll(){
  // Walk out from the middle on a bar that bends harder the farther it goes.
  const arm=[]
  let x=0,y=0
  for(let i=0;i<=12;i++){
    arm.push([x,y])
    const a=5.4*((i+.5)/12)**2.2
    x+=Math.sin(a)/12;y+=Math.cos(a)/12
  }
  const tall=2*Math.max(...arm.map(([,h])=>h))
  const points=[...arm.slice(1).reverse().map(([u,h])=>new T.Vector3(-u/tall,-h/tall,0)),...arm.map(([u,h])=>new T.Vector3(u/tall,h/tall,0))]
  return new T.TubeGeometry(new T.CatmullRomCurve3(points),18,.036,3)
}
// A short round tub with a lid and no floor, because nobody sees the floor.
function lidded(n=9){
  const wall=new T.CylinderGeometry(1,1,1,n,1,true).toNonIndexed()
  const lid=new T.CircleGeometry(1,n).rotateX(-Math.PI/2).translate(0,.5,0).toNonIndexed()
  return mergeGeometries([wall,lid])
}
geo.fan??=fanlight()
geo.arch??=archway()
geo.ivy??=ivyLeaf()
geo.scroll??=scroll()
// The same leaf where it must stay in sight across the whole lake.
geo.frond??=ivyLeaf()
geo.bloom??=blossom()
geo.flap??=flap()
// The small change of a street: rods, bands and beads that are never more
// than a few pixels thick, with as few facets as still look round.
geo.rod??=new T.CylinderGeometry(1,1,1,5,1,true)
geo.drum??=lidded()
geo.knob??=new T.SphereGeometry(1,6,4)
// A handrail bent round a tower. It is seen from the street, never from an
// inch away, so four sides do for its section.
geo.handrail??=new T.TorusGeometry(1,.018,4,40)
// Battens, latches and sills. The same cube as ever, in a batch of its own
// that can be put away when nobody is near enough to see them.
geo.chip??=new T.BoxGeometry()
// How far off each of these is still worth drawing, in metres. A leaf or a
// bead is about two pixels tall by then. The windows and walls behind them
// stay, so a street keeps its outline all the way to the horizon.
for(const [part,reach] of [['scroll',36],['rod',34],['drum',36],['chip',42],['arch',50]])
  geo[part].userData.detailPlan??=[()=>null,reach,0]
// Ivy thins to a lozenge first. A whole wall of it would be missed sooner.
geo.ivy.userData.detailPlan??=[()=>shape([0,-1,0,.8,-.2,0,0,1,0, 0,-1,0,0,1,0,-.8,-.2,0],null,[.5,0,1,.4,.5,1,.5,0,.5,1,0,.4]),17,50]
Object.assign(variants,{
  // A pane and its round head, a train window, a scaled dome, coursed stone
  // for towers and the lime-washed brick of a town house.
  fan:['fan',10],coachPane:['cube',11],scales:['orb',12],masonry:['post',13],stucco:['cube',14],awning:['flap',7],
  arch:['arch',2],giltArch:['arch',3],fanboard:['fan',4],iron:['scroll',3],
  handrail:['handrail',3],wire:['rod',3],dowel:['rod',2],band:['drum',3],tub:['drum',0],cask:['drum',2],disc:['drum',7],shade:['drum',4],
  batten:['chip',2],bead:['chip',3],ledge:['chip',0],slat:['chip',4],card:['chip',7],folio:['chip',9]
})
