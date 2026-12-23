import * as T from 'three'
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
import {fixed} from './rendering.js'
import {weather} from './noise.js'
import {random} from './art.js'
import {elevation} from './land.js'
import {brass,postRuns} from './isles.js'
import {chase} from './almanac.js'
import {tau,v} from './motion.js'
import {turned} from './turnery.js'
import {tempo,breath,foundry,cogOutline,cogField,cogWheel,placed,strut,train,matte,polished,patina,lampLit,gravel,bedding,steady,hourly,minutely} from './clockwork.js'
import {spray,clippedBox} from './maples.js'

const gold=0xf0b45c,ivory=0xffe5ae,copper=0xb5623a,half=Math.PI/2
const pebble=0xcfae97,flag=0x9a7068,boxGreen=0x35674a,ink=0x331e39
// The clock gardens, laid out in the middle of the lawns: where each stands
// from the centre of the isle and how much grass it takes. The scattered
// flower beds that were here first move out to the rim and frame it.
export const plots=[
  {kind:'vitrine',u:-9.2,w:-4.4,r:3.05,glass:2.35},
  {kind:'flowerClock',u:9.2,w:3.7,r:3.25},
  {kind:'topiaryDial',u:-28.2,w:-1.2,r:3.1},
  {kind:'fountain',u:15,w:9.15,r:2.4},
  {kind:'orbits',u:-5.2,w:-17.4,r:2.9},
  {kind:'noonStone',u:.4,w:27.6,r:3.1},
  {kind:'exchange',u:-23.8,w:16.6,r:2.3},
  {kind:'topiaryGears',u:-20.4,w:-5.8,r:2},
  {kind:'vitrine',u:8.8,w:-13.6,r:2.15,glass:1.6},
  {kind:'spiral',u:12.8,w:-24,r:2},
  {kind:'armillary',u:18.4,w:18.8,r:1.9},
  {kind:'lookout',u:28,w:9.6,r:1.7},
  {kind:'cogBed',u:3.2,w:6.8,r:1.55},
  {kind:'cogBed',u:16.9,w:3.1,r:1.2},
  {kind:'cogBed',u:-14.8,w:-22.8,r:1.7},
  {kind:'cogBed',u:-14.8,w:22.8,r:1.6},
  {kind:'cogBed',u:26.8,w:-.4,r:1.65}
]
// Where a scattered bed should stand: where it was dealt, or at the rim of
// the garden it fell in, on whichever side of that spot has room.
export function makeRoom(x,z,clear){
  for(const {u,w,r} of plots){
    const cx=brass.x+u,cz=brass.z+w,dx=x-cx,dz=z-cz,out=r+.42
    if(dx*dx+dz*dz>=out*out)continue
    const a=Math.atan2(dx,dz)
    for(let k=0;k<24;k++){
      const b=a+(k%2?1:-1)*Math.ceil(k/2)*tau/24,q=[cx+out*Math.sin(b),cz+out*Math.cos(b)]
      if(clear(...q))return q
    }
  }
  return [x,z]
}
// How far a spot is from the straight lines that the swallow, the minute and
// the post take between their stops.
const legs=run=>run.slice(1).map((b,i)=>[run[i],b])
export const courses=[legs(chase),legs(postRuns[brass.id-1])]
export const onCourse=(x,z,lines=courses.flat())=>Math.min(...lines.map(([a,b])=>{
  const dx=b.x-a.x,dz=b.z-a.z,f=T.MathUtils.clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz),0,1)
  return Math.hypot(x-a.x-f*dx,z-a.z-f*dz)
}))
export const inGarden=(x,z,pad=0)=>plots.some(({u,w,r})=>Math.hypot(x-brass.x-u,z-brass.z-w)<r+pad)

// A sheet that lies on the slope, ring by ring, a little above the turf.
function sheet(x,z,from,to,segments,rings=1,lift=.035,wave=null){
  const p=[],index=[],row=segments+1
  for(let j=0;j<=rings;j++)for(let i=0;i<=segments;i++){
    const a=i*tau/segments,r=(from+(to-from)*j/rings)*(wave?wave(a):1),u=x+r*Math.sin(a),w=z+r*Math.cos(a)
    p.push(u,elevation(u,w)+lift,w)
    if(i&&j){
      const k=j*row+i
      index.push(k-row-1,k-1,k-row,k-row,k-1,k)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setIndex(index);g.computeVertexNormals()
  return g
}
// A lip of metal or clipped box that follows a closed line over the slope:
// up the outside, across the top and down the inside.
function lip(points,width,height,{closed=true,dip=.06,round=0}={}){
  const g=[],n=points.length,at=i=>points[(i+n)%n]
  const section=round?[[-1,0],[-1,.62],[-.6,1],[.6,1],[1,.62],[1,0]]:[[-1,0],[-1,1],[1,1],[1,0]]
  const row=i=>{
    const [x,z]=at(i),[ax,az]=closed||i?at(i-1):at(i),[bx,bz]=closed||i<n-1?at(i+1):at(i)
    const l=Math.hypot(bx-ax,bz-az)||1,nx=(bz-az)/l,nz=-(bx-ax)/l
    return section.map(([s,h])=>{
      const u=x+nx*s*width/2,w=z+nz*s*width/2
      return [u,elevation(u,w)-dip+h*(height+dip),w]
    })
  }
  const last=closed?n:n-1
  for(let i=0;i<last;i++){
    const a=row(i),b=row(closed?(i+1)%n:i+1)
    for(let k=1;k<section.length;k++)g.push(...a[k-1],...b[k-1],...b[k],...a[k-1],...b[k],...a[k])
    if(!closed&&!i)for(let k=2;k<section.length;k++)g.push(...a[0],...a[k-1],...a[k])
    if(!closed&&i===last-1)for(let k=2;k<section.length;k++)g.push(...b[0],...b[k],...b[k-1])
  }
  let mesh=new T.BufferGeometry()
  mesh.setAttribute('position',new T.Float32BufferAttribute(g,3))
  // Clipped box is soft all over. A brass lip keeps its arrises.
  if(round)mesh=mergeVertices(mesh,.001)
  mesh.computeVertexNormals()
  return mesh
}
const arc=(x,z,r,n,from=0,to=tau,wave=null)=>Array.from({length:n+(to-from<tau-.001?1:0)},(_,i)=>{
  const a=from+(to-from)*i/n,q=r*(wave?wave(a):1)
  return [x+q*Math.sin(a),z+q*Math.cos(a)]
})
const cogged=(teeth,deep)=>a=>{
  const t=Math.abs((a*teeth/tau+.5)%1-.5)*2
  return 1+deep*(1-2*T.MathUtils.smoothstep(t,.34,.6))
}
const numerals=['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI']
// Each letter is a stroke or two: its place across, its lean and its width.
const wedge=new T.Color(),hours=[0xf2a63c,0x8e55c9,0xe8683f,0xf4d58a]
const strokes={I:[[0,0]],V:[[-.055,-.2],[.055,.2]],X:[[0,-.42],[0,.42]]}
const advance={I:.11,V:.2,X:.22}

// A wheelhouse under glass. The well below the lattice is drawn from the
// ray that looks into it: three floors of wheels in mesh, the lamps in its
// wall and a mainspring that glows as it breathes.
function wellShader(){
  const layers=[
    {depth:.42,thick:.13,wheels:train([[22,0,5],[13,-.55,4],[17,-2.3,6]],.0345,.21,.2),shift:[-.36,.36],tint:[1,.55,.17]},
    {depth:.95,thick:.15,wheels:train([[15,0,5],[26,.75,7],[12,2.35,4]],.0345,-.33,.7),shift:[-.5,-.42],tint:[.93,.34,.13]},
    {depth:1.5,thick:.16,wheels:train([[34,0,8],[14,2.7,5]],.031,.13,1.1),shift:[.24,-.02],tint:[.2,.62,.48]}
  ]
  const n=x=>Number(x).toFixed(4)
  const floors=[...layers].reverse().map(({depth,thick,wheels,shift,tint})=>`
    if(${n(depth)}<wall){
      vec2 q=(p+go*${n(depth)})/R,s=go*${n(thick)}/R;
      ${wheels.map(w=>`
      { vec2 l=(q-vec2(${n(w.x+shift[0])},${n(w.y+shift[1])}))/${n(w.r)},k=s/${n(w.r)};
        if(dot(l,l)<1.7){
          float a=${n(w.rate)}*tempo+${n(w.phase)},c=cos(a),i=sin(a);mat2 m=mat2(c,-i,i,c);
          float d=cogField(m*l,${n(w.teeth)},${n(w.spokes)}),e=min(cogField(m*(l+k*.5),${n(w.teeth)},${n(w.spokes)}),cogField(m*(l+k),${n(w.teeth)},${n(w.spokes)}));
          float soft=.8*fwidth(l.x)+.8*fwidth(l.y),side=clamp(.5-e/soft,0.,1.),top=clamp(.5-d/soft,0.,1.);
          vec3 metal=vec3(${tint.map(n).join()})*(.12+.62*lampIn(length(q)));
          // A turned face throws two bright fans that stay put as it spins.
          float fan=pow(abs(dot(l/(length(l)+.001),vec2(.62,.78))),7.),edge=1.-smoothstep(0.,.06,-d);
          col=mix(col,metal*.2,side);
          col=mix(col,metal*(.42+.95*fan+.5*edge+.09*sin(length(l)*70.)),top);
        }
      }`).join('')}
      col*=${n(.97)};
    }`).join('')
  return `
    float lampIn(float r){return .3+.9*smoothstep(.1,1.05,r);}
    vec3 lookInto(vec2 p,vec3 ray,float R){
      float down=max(.15,-ray.y);
      vec2 go=ray.xz/down;
      float b=dot(p,go),g=dot(go,go)+.0001,wall=(-b+sqrt(max(0.,b*b-g*(dot(p,p)-R*R))))/g;
      float breath=.5+.5*sin(tempo*${n(breath*tau)});
      vec3 col,amber=vec3(1.5,.62,.17);
      if(wall<2.1){
        vec2 q=p+go*wall;
        float a=atan(q.y,q.x),rib=abs(fract(a*3.8197)-.5),lamp=1.-smoothstep(.02,.17,rib);
        col=vec3(.17,.055,.06)*(.5+.5*step(.06,abs(fract(wall*3.2)-.5)))*(1.-.33*wall);
        col+=amber*lamp*exp(-9.*abs(wall-.72))*2.2+amber*.24*exp(-2.4*abs(wall-.72));
        col=mix(col,vec3(.62,.33,.12)*(.4+amber*.4),step(.44,rib));
      }else{
        vec2 q=(p+go*2.1)/R;
        float r=length(q),a=atan(q.y,q.x);
        col=vec3(.1,.035,.055)*(.6+.5*step(.5,fract(r*7.)));
        float coil=abs(fract(r*7.5-a*.1591549-tempo*.02)-.5)*2.;
        col+=amber*(1.-smoothstep(.0,.55,r))*(.25+1.5*smoothstep(.45,.95,coil))*(.55+.75*breath);
      }
      ${floors}
      return col;
    }
  `
}
function vitrines(sites,parent){
  const p=[],well=[],index=[]
  for(const [k,{x,z,glass}] of sites.entries()){
    const g=sheet(x,z,0,glass,40,3,.05),base=p.length/3,{position}=g.attributes
    for(let i=0;i<position.count;i++){
      const u=position.getX(i),w=position.getZ(i)
      p.push(u,position.getY(i),w);well.push(u-x,w-z,glass,k*2.1)
    }
    for(const i of g.index.array)index.push(i+base)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('well',new T.Float32BufferAttribute(well,4))
  g.setIndex(index);g.computeBoundingSphere()
  const m=new T.MeshBasicMaterial()
  m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{tempo,oldAge:{value:weather()}})
    shader.vertexShader='attribute vec4 well; varying vec4 vWell; varying vec3 paneAt;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvWell=well;paneAt=position;')
    shader.fragmentShader='uniform float tempo; uniform sampler2D oldAge; varying vec4 vWell; varying vec3 paneAt;\n'+cogField+wellShader()+
      shader.fragmentShader.replace('#include <color_fragment>',`
        vec3 ray=normalize(paneAt-cameraPosition);
        float R=vWell.z,ct=cos(vWell.w),st=sin(vWell.w);
        mat2 set=mat2(ct,-st,st,ct);
        vec2 p=set*vWell.xy;
        vec3 deep=lookInto(p,vec3(set*ray.xz,ray.y).xzy,R);
        float r=length(p),a=atan(p.y,p.x),wide=max(fwidth(p.x)+fwidth(p.y),.002);
        // The pane mirrors the violet sky at a slant and holds a few scratches.
        float slant=pow(1.-clamp(-ray.y,0.,1.),3.2);
        vec4 dust=texture2D(oldAge,vWell.xy*.23);
        vec3 pane=deep*(1.-.5*slant)+vec3(.13,.08,.3)*(.02+.55*slant)*(.7+.6*dust.g);
        pane+=vec3(.5,.42,.66)*.12*smoothstep(.56,.64,texture2D(oldAge,vWell.yx*vec2(.09,.6)).r);
        // A lattice of brass: an inner hoop and eight bars, with a stud at
        // every crossing.
        float bar=min(abs(fract(a*1.2732395+.5)-.5)*.7853982*r-.028,abs(r-.58*R)-.034);
        bar=max(bar,.17*R-r);
        float studs=length(vec2(abs(fract(a*1.2732395+.5)-.5)*.7853982*r,r-.58*R))-.085;
        bar=min(min(bar,studs),max(abs(r-.17*R)-.04,-1.));
        float solidBar=clamp(.5-bar/wide,0.,1.),crown=1.-smoothstep(0.,.03,-bar);
        vec3 metal=vec3(.8,.43,.15)*(.34+.42*crown+.26*dust.r+.25*slant);
        pane*=.45+.55*smoothstep(-.01,.09,bar);
        diffuseColor.rgb=mix(pane,metal,solidBar);
      `)
  }
  const mesh=new T.Mesh(g,m)
  mesh.name='Brasswick · Wheelhouses under glass'
  parent.add(fixed(mesh))
}

// Still water with rings where the jets land, and the jets themselves.
function water({x,y,z},parent){
  const p=[],flow=[],index=[]
  const push=(u,h,w,a,b,c)=>{p.push(u,h,w);flow.push(a,b,c)}
  const n=28
  push(x,y+.47,z,0,0,0)
  for(let i=0;i<=n;i++){
    const a=i*tau/n
    push(x+1.45*Math.sin(a),y+.47,z+1.45*Math.cos(a),1.45*Math.sin(a),1.45*Math.cos(a),0)
    if(i)index.push(0,i,i+1)
  }
  // Eight bright arcs leap from the coping to the foot of the pillar.
  for(let k=0;k<8;k++){
    const a=(k+.5)*tau/8,dx=Math.sin(a),dz=Math.cos(a),base=p.length/3
    for(let i=0;i<=9;i++){
      const f=i/9,r=1.44-.72*f,h=y+.62+2.5*f*(1-f)*.95-.15*f,w=.02+.035*f
      push(x+dx*r+dz*w,h,z+dz*r-dx*w,1,f,1+k);push(x+dx*r-dz*w,h,z+dz*r+dx*w,-1,f,1+k)
      if(i){const j=base+2*i;index.push(j-2,j-1,j,j,j-1,j+1)}
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('flow',new T.Float32BufferAttribute(flow,3))
  g.setIndex(index);g.computeBoundingSphere()
  const m=new T.MeshBasicMaterial({transparent:true,side:T.DoubleSide,forceSinglePass:true,depthWrite:false})
  m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{tempo,oldAge:{value:weather()}})
    shader.vertexShader='attribute vec3 flow; varying vec3 vFlow,dropAt;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvFlow=flow;dropAt=position;')
    shader.fragmentShader='uniform float tempo; uniform sampler2D oldAge; varying vec3 vFlow,dropAt;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      if(vFlow.z>.5){
        float beads=texture2D(oldAge,vec2(vFlow.z*.37+vFlow.x*.06,vFlow.y*.5-tempo*.62)).r;
        float core=1.-abs(vFlow.x);
        diffuseColor.rgb=mix(vec3(.62,.55,.95),vec3(1.7,1.12,.6),smoothstep(.4,.7,beads));
        diffuseColor.a=core*(.35+.65*smoothstep(.34,.6,beads));
      }else{
        vec2 q=vFlow.xy;
        float r=length(q),a=atan(q.x,q.y),ring=0.;
        vec2 slope=vec2(0.);
        for(int k=0;k<8;k++){
          float b=(float(k)+.5)*.7853982;
          vec2 l=q-.74*vec2(sin(b),cos(b));
          float d=length(l)+.001,wave=sin(d*34.-tempo*7.-float(k))*exp(-d*4.2);
          ring+=wave;slope+=l/d*wave;
        }
        vec3 ray=normalize(dropAt-cameraPosition),n=normalize(vec3(slope.x*.16,1.,slope.y*.16));
        vec3 seen=reflect(ray,n);
        float mirror=.12+.88*pow(1.-clamp(-dot(ray,n),0.,1.),3.);
        float lamp=pow(max(0.,dot(seen,normalize(vec3(-q.x,1.35,-q.y)))),46.);
        vec3 bed=vec3(.03,.16,.18)*(1.2-.5*r)+vec3(.35,.13,.03)*step(.9,abs(sin(a*8.)))*step(.95,r);
        diffuseColor.rgb=mix(bed,vec3(.24,.16,.48)+vec3(.35,.16,.1)*max(0.,ring),mirror)+vec3(2.1,1.05,.38)*lamp+vec3(.5,.42,.6)*smoothstep(.55,1.3,ring);
        diffuseColor.a=.94;
      }
    `)
  }
  const mesh=new T.Mesh(g,m)
  mesh.name='Brasswick · Orrery fountain';mesh.renderOrder=2
  parent.add(fixed(mesh))
}

// Wheels, hedges and kerbs all reach some way into the soil, so that no
// slope can show their undersides. Faces that are wholly buried are dropped.
function aboveGround(g){
  const {position:p}=g.attributes,keep=[],out=new T.BufferGeometry()
  for(let i=0;i<p.count;i+=3)
    if([i,i+1,i+2].some(k=>p.getY(k)>elevation(p.getX(k),p.getZ(k))-.1))keep.push(i,i+1,i+2)
  for(const [name,{array,itemSize:n}] of Object.entries(g.attributes)){
    const data=new array.constructor(n*keep.length)
    keep.forEach((from,to)=>{for(let k=0;k<n;k++)data[n*to+k]=array[n*from+k]})
    out.setAttribute(name,new T.BufferAttribute(data,n))
  }
  out.computeBoundingSphere()
  return out
}
// Lay out every garden. `leaves` takes the sprays that soften the clipped
// box and fill the beds, and `turns` whatever goes round on a pin.
export function clockGardens(ctx,{leaves,turns,cards}){
  const {close,put,lamps,source,solid,metal,roof}=ctx,rnd=random(77101)
  const box=foundry(),sites=[],steam=[],bodies=[]
  const sun=v(),out=v(),face=v(),spot=v(),leaf=clippedBox()
  let ware=foundry()
  const at=(x,z,h=0)=>v(x,elevation(x,z)+h,z)
  const block=(x,y,z,r,h)=>bodies.push([x,y,z,r,h])
  const lathe=(rows,sides)=>turned(rows.map(([y,r])=>[y,r,0xffffff]),sides)
  // A tuft stands upright, or leans a little away from the middle.
  function tuft(id,x,z,w,h,a,lean=.12,tint=0xffffff,light=1){
    spot.copy(at(x,z,-.05*h))
    out.set(Math.sin(a)*lean,1,Math.cos(a)*lean);face.set(Math.sin(a),.35,Math.cos(a))
    leaves.add(id,spot,out,face,w,h,tint,light)
  }
  function shaggy(x,y,z,r,h,n,size=.42){
    for(let i=0;i<n;i++){
      const a=i*2.39996+x,f=(i+.5)/n,b=half*(1-1.5*f)
      out.set(Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b))
      face.set(out.z*.6,.8,-out.x*.6)
      spot.set(x+out.x*r*.82,y+out.y*h*.82,z+out.z*r*.82)
      leaves.add(spray.box,spot,out,face,size,size*.62,0xffffff,.82+.4*rnd())
    }
  }
  function ball(x,y,z,r,n=7){
    box.add(new T.IcosahedronGeometry(1,1),boxGreen,matte,placed(x,y,z,x*3,r))
    shaggy(x,y,z,r,r,n,r*1.1)
  }
  function planter(x,z,s=.34,h=.4){
    const y=elevation(x,z)-.06
    put('casing',roof,x,y+h/2,z,2*s,h,2*s)
    for(const k of [.12,.92])put('gilt',metal,x,y+h*k,z,2*s+.05,.045,2*s+.05)
    for(const a of [-1,1])for(const b of [-1,1])put('gem',gold,x+a*s,y+h+.03,z+b*s,.045,.075,.045)
    return y+h
  }
  function cone(x,z,h,s=.32){
    const y=planter(x,z,s)
    put('copper',0x5a3328,x,y+.1,z,.045,.3,.045)
    box.add(lathe([[0,.02],[.02,s*1.12],[.2*h,s*1.02],[.62*h,s*.5],[h,.03]],9),boxGreen,matte,placed(x,y+.14,z))
    shaggy(x,y+.2+.25*h,z,s*1.05,.7*h,9,.4)
    put('gem',ivory,x,y+.2+h,z,.05,.12,.05,0,0,0,true)
    block(x,y-.4,z,s*1.05,h+.5)
  }
  function hedge(points,width,height,options){
    box.add(lip(points,width,height,{round:1,...options}),boxGreen)
    const step=.27
    let run=step/2
    for(let i=0;i<points.length-(options?.closed===false?1:0);i++){
      const [ax,az]=points[i],[bx,bz]=points[(i+1)%points.length],l=Math.hypot(bx-ax,bz-az)
      for(;run<l;run+=step){
        const f=run/l,x=ax+(bx-ax)*f,z=az+(bz-az)*f,s=rnd()<.5?-1:1
        out.set((bz-az)/l*s*.75,1,-(bx-ax)/l*s*.75);face.set((bz-az)/l*s,.4,-(bx-ax)/l*s)
        leaves.add(spray.box,at(x,z,height*(.5+.32*rnd())),out,face,.36+.1*rnd(),.22+.1*rnd(),0xffffff,.85+.45*rnd())
      }
      run-=l
    }
  }
  function court({x,z,r},tint=pebble,from=0){
    ware.add(sheet(x,z,from,r,30,2,.03),tint,gravel)
    ware.add(lip(arc(x,z,r,30),.07,.09),gold,polished)
  }
  function bench(x,z,yaw){
    const y=elevation(x,z),c=Math.cos(yaw),s=Math.sin(yaw)
    const to=(u,w)=>[x+u*c+w*s,z-u*s+w*c]
    const slat=(type,tint,u,h,w,a,b,d,rx=0)=>{const [px,pz]=to(u,w);put(type,tint,px,y+h,pz,a,b,d,rx,yaw)}
    for(let i=0;i<4;i++)slat('walnut',0x8a4b34,0,.47,-.18+.13*i,1.5,.05,.11)
    for(let i=0;i<3;i++)slat('walnut',0x8a4b34,0,.62+.14*i,-.27-.05*i,1.5,.1,.045,-.3)
    for(const k of [-1,1]){
      slat('gilt',metal,.7*k,.22,.18,.06,.46,.07);slat('gilt',metal,.7*k,.45,-.25,.06,.92,.07,-.2)
      slat('gilt',metal,.7*k,.66,.02,.06,.05,.5)
      const [px,pz]=to(.74*k,0)
      cards.add(placed(px,y+.4,pz,yaw+k*half,.2),{teeth:10,spokes:4,rate:0,phase:k},gold)
    }
    block(x,y-.1,z,.5,.55)
  }
  function gnome(kind,x,y,z,a,r){
    // The fourth numeral lies flat with its foot to the middle.
    const text=numerals[kind],wide=[...text].reduce((n,k)=>n+advance[k],0)
    let run=-wide/2
    for(const letter of text){
      run+=advance[letter]/2
      for(const [shift,lean] of strokes[letter]){
        const u=x+r*Math.sin(a)+(run+shift)*Math.cos(a),w=z+r*Math.cos(a)-(run+shift)*Math.sin(a)
        put('cube',0xe9a955,u,elevation(u,w)+.07,w,.05,.05,.4/Math.cos(lean),0,a+lean,0,true)
      }
      run+=advance[letter]/2
    }
  }
  // A beetle of enamel and tin goes round and round a path, wound by a key.
  // Its legs are wire, and it leans with the ground as it goes.
  function beetle(x,z,r,rate,phase,i){
    const pin=at(x,z,.045),slope=[(elevation(x+r,z)-elevation(x-r,z))/2/r,(elevation(x,z+r)-elevation(x,z-r))/2/r]
    pin.y=(elevation(x+r,z)+elevation(x-r,z)+elevation(x,z+r)+elevation(x,z-r))/4+.045
    const way=Math.sign(rate),shell=[0x2f8f8a,0xb23a45,0x6a4bb0,0xd08a2c][i%4]
    const part=(shape,tint,grade,u,h,o,...rest)=>turns.add(shape,tint,grade,placed(u*way,h,r+o,...rest),pin,steady,rate,phase,slope)
    part(new T.SphereGeometry(1,7,4),shell,polished,-.02,.075,0,0,.15,.085,.11)
    part(new T.IcosahedronGeometry(1,0),ink,polished,.135,.065,0,0,.06,.05,.07)
    part(new T.BoxGeometry(.29,.012,.012),gold,polished,-.02,.16,0)
    part(new T.CylinderGeometry(.009,.009,.1,3,1,true),gold,polished,-.05,.2,0)
    for(const s of [-1,1]){
      part(new T.OctahedronGeometry(1),ivory,lampLit,.175,.085,s*.035,0,.016)
      part(new T.TorusGeometry(.034,.011,3,6).rotateY(half),gold,polished,-.05,.262,s*.036)
      for(const [u,l] of [[.08,.4],[-.02,0],[-.12,-.4]])part(new T.CylinderGeometry(.008,.008,.13,3,1,true).rotateX(half),gold,polished,u,.03,s*.12,l*s*way,1,1,1,.45*s)
    }
  }
  const make={
    vitrine({x,z,r,glass}){
      ware.add(sheet(x,z,glass+.18,r,36,1,.03),pebble,gravel)
      ware.add(lip(arc(x,z,glass+.1,40),.24,.085),flag,matte)
      ware.add(lip(arc(x,z,glass+.01,40),.09,.115),gold,polished)
      ware.add(lip(arc(x,z,r,36),.06,.07),copper,patina)
      sites.push({x,z,glass})
      for(let i=0;i<12;i++){
        const a=i*tau/12,u=x+(glass+.12)*Math.sin(a),w=z+(glass+.12)*Math.cos(a)
        put('gem',i%3?gold:ivory,u,elevation(u,w)+.1,w,.04,.05,i%3?.07:.12,0,a,0,i%3===0)
      }
      lamps.light(x,elevation(x,z)+.25,z,glass*2.7,0xff9a3e,.5)
      source(x,elevation(x,z)+2.2,z,0xffa04a,3.4)
      for(let i=0;i<4;i++){
        const a=(i+.5)*half+.2
        steam.push(at(x+(r-.12)*Math.sin(a),z+(r-.12)*Math.cos(a),.05))
      }
    },
    flowerClock(p){
      const {x,z,r}=p
      // Twelve wedges of carpet bedding, one to the hour, on a low mound.
      const mound=sheet(x,z,.4,2.03,48,4,.04),{position:swell}=mound.attributes
      for(let i=0;i<swell.count;i++){
        const r=Math.hypot(swell.getX(i)-x,swell.getZ(i)-z)
        swell.setY(i,swell.getY(i)+.16*(1-((r-1.2)/.83)**2))
      }
      mound.computeVertexNormals()
      ware.add(mound,(u,h,w)=>wedge.setHex(hours[Math.floor(((Math.atan2(u-x,w-z)/tau+1+1/24)%1)*12)%4]),bedding)
      ware.add(sheet(x,z,2.02,2.74,36,1,.04),0x43263f,matte)
      ware.add(lip(arc(x,z,2.74,36),.06,.08),gold,polished)
      ware.add(lip(arc(x,z,2.04,36),.08,.11),gold,polished)
      ware.add(lip(arc(x,z,.42,16),.07,.13),gold,polished)
      for(let i=0;i<4;i++)hedge(arc(x,z,2.98,7,i*half+.17,(i+1)*half-.17),.4,.36,{closed:false})
      for(let i=0;i<12;i++){
        const a=i*tau/12
        gnome((12-i)%12,x,0,z,a+Math.PI,2.38)
      }
      const pin=at(x,z,.5)
      for(const [mode,length,w,h] of [[hourly,1.3,.15,0],[minutely,1.95,.11,.07]]){
        const blade=new T.Shape([[-.05,-.5],[-.03,length*.55],[-w,length*.74],[0,length],[w,length*.74],[.03,length*.55],[.05,-.5],[0,-.62]].map(q=>new T.Vector2(...q)))
        turns.add(new T.ExtrudeGeometry(blade,{depth:.035,bevelEnabled:false}).rotateX(-half),mode===hourly?copper:gold,mode===hourly?patina:polished,placed(0,h,0),pin,mode)
        turns.add(new T.OctahedronGeometry(1),ivory,lampLit,placed(0,h+.05,-length*.8,0,.05,.05,.11),pin,mode)
      }
      turns.add(cogWheel(12,.3,.07,4),gold,polished,placed(0,-.09,0,0,1,1,1,half),pin,steady,.4)
      put('copper',metal,x,pin.y-.3,z,.09,.62,.09)
      put('gem',ivory,x,pin.y+.16,z,.1,.13,.1,0,0,0,true)
      lamps.light(x,pin.y+.2,z,2.6,0xffb45e,.5)
      source(x,pin.y+1.6,z,0xffb45e,3.2)
    },
    topiaryDial(p){
      const {x,z}=p
      court(p)
      ware.add(lip(arc(x,z,1.05,20),.06,.06),gold,polished)
      for(let i=0;i<12;i++){
        const a=i*tau/12,u=x+2.62*Math.sin(a),w=z+2.62*Math.cos(a)
        if(i%3===0)cone(u,w,1.15,.29)
        else{
          const y=planter(u,w,.2,.24)
          ball(u,y+.2,w,.25,6)
        }
      }
      // It shows five to twelve, the minute that would not pass.
      for(const [a,l] of [[Math.PI+tau/12*.95,2.05],[Math.PI+.06,1.35]]){
        const tip=[x+l*Math.sin(a),z+l*Math.cos(a)],foot=[x+.32*Math.sin(a),z+.32*Math.cos(a)]
        const mid=[x+.7*l*Math.sin(a),z+.7*l*Math.cos(a)]
        hedge([foot,mid],.3,.42,{closed:false})
        const dx=Math.cos(a)*.3,dz=-Math.sin(a)*.3
        const barb=[x+.62*l*Math.sin(a),z+.62*l*Math.cos(a)]
        hedge([[barb[0]+dx,barb[1]+dz],tip,[barb[0]-dx,barb[1]-dz]],.24,.46,{closed:false})
      }
      const y=elevation(x,z)
      put('giltPost',metal,x,y+.18,z,.3,.42,.3);put('enamel',ink,x,y+.4,z,.25,.1,.25)
      put('orb',gold,x,y+.62,z,.2)
      put('gem',ivory,x,y+.93,z,.06,.17,.06,0,0,0,true)
      block(x,y,z,.36,.9)
    },
    fountain(p){
      const {x,z}=p,y=elevation(x,z)
      court(p,flag,1.4)
      ware.add(turned([[-.14,1.72,0xffffff],[.08,1.72,0xffffff],[.1,1.58,0xffffff],[.46,1.58,0xffffff],[.48,1.74,0xffffff],[.6,1.74,0xffffff],[.6,1.46,0xffffff],[.3,1.44]],24),0xa2706a,matte,placed(x,y,z))
      ware.add(new T.TorusGeometry(1.6,.035,4,28).rotateX(half),gold,polished,placed(x,y+.62,z))
      ware.add(turned([[.2,.52,0xffffff],[.42,.5,0xffffff],[.52,.26,0xffffff],[.95,.15,0xffffff],[1.02,.24,0xffffff],[1.1,.24,0xffffff],[1.16,.1,0xffffff],[1.62,.05]],12),copper,patina,placed(x,y,z))
      for(let i=0;i<8;i++){
        const a=(i+.5)*tau/8,dx=Math.sin(a),dz=Math.cos(a)
        put('copper',metal,x+1.6*dx,y+.64,z+1.6*dz,.075,.13,.075,-.5,a+Math.PI)
        cards.add(placed(x+1.6*dx,y+.29,z+1.6*dz,a,.16),{teeth:12,spokes:4,rate:i%2?-.5:.5,phase:i},i%2?gold:copper,i%2?0:.7)
      }
      water({x,y,z},close)
      const pin=v(x,y+1.72,z)
      turns.add(new T.IcosahedronGeometry(.17,1),0xffc36b,lampLit,null,pin,steady,.2)
      const hoop=(r,tilt,rate)=>turns.add(new T.TorusGeometry(r,.014,3,32).rotateX(half+tilt),gold,polished,null,pin,steady,rate)
      hoop(.36,.5,.5);hoop(1.12,.16,-.12)
      for(const [i,[r,s,tint,h]] of [[.42,.05,0xf6d9a8,.05],[.62,.08,0xe2703f,-.05],[.86,.1,0x3aa79b,.09],[1.12,.13,0x9a6fd8,-.1]].entries()){
        const rate=1.1/(1+i*.9)
        turns.add(new T.CylinderGeometry(.012,.012,r,4).rotateZ(half).translate(r/2,0,0),gold,polished,placed(0,h,0),pin,steady,rate,i*1.7)
        turns.add(new T.IcosahedronGeometry(s,1),tint,i%2?matte:polished,placed(r,h+.02,0),pin,steady,rate,i*1.7)
        if(i===3)turns.add(new T.TorusGeometry(.21,.016,3,18).rotateX(half+.4),ivory,polished,placed(r,h+.02,0),pin,steady,rate,i*1.7)
      }
      lamps.light(x,y+1.72,z,3.4,0xffb45c,.72)
      source(x,y+2.1,z,0xffb45c,4.6)
      block(x,y-.2,z,1.72,.8)
      // Both stand on the side away from the course of the runaway minute.
      for(const a of [-.7,-2.2])bench(x+2.06*Math.sin(a),z+2.06*Math.cos(a),a+Math.PI)
    },
    orbits(p){
      const {x,z}=p
      court(p)
      for(const [r,from,span,planet,s] of [[2.55,.5,5.5,2.1,.3],[1.75,2.6,5.1,4.4,.24],[1.02,4.7,4.6,.9,.2]]){
        hedge(arc(x,z,r,Math.round(span*r*1.6),from,from+span),.3,.34,{closed:false})
        const a=from+planet
        ball(x+r*Math.sin(a),elevation(x+r*Math.sin(a),z+r*Math.cos(a))+.34+s*.7,z+r*Math.cos(a),s,8)
      }
      spiral(x,z,1.75)
    },
    noonStone(p){
      const {x,z}=p,y=elevation(x,z)
      court(p)
      ware.add(sheet(x,z,1.35,2.05,30,1,.05),0x43263f,matte)
      for(const r of [1.33,2.07])ware.add(lip(arc(x,z,r,30),.05,.065),gold,polished)
      for(let i=0;i<12;i++)gnome((12-i)%12,x,0,z,i*tau/12+Math.PI,1.7)
      const fin=new T.Shape([[-.62,0],[.72,0],[.5,.34],[-.62,1.5]].map(q=>new T.Vector2(...q)))
      const eye=new T.Path();eye.absarc(-.26,.44,.2,0,tau,true);fin.holes.push(eye)
      ware.add(new T.ExtrudeGeometry(fin,{depth:.08,bevelEnabled:false,curveSegments:8}).translate(0,0,-.04),copper,patina,placed(x,y+.16,z,half))
      ware.add(turned([[-.1,.95,0xffffff],[.12,.95,0xffffff],[.17,.86]],12),flag,matte,placed(x,y,z))
      ware.add(sheet(x,z,0,.87,12,1,.17),flag,matte)
      put('gem',ivory,x,y+1.72,z+.6,.08,.13,.08,0,0,0,true)
      block(x,y-.1,z,.72,1.5)
      for(const a of [2.2,-2.2])bench(x+2.5*Math.sin(a),z+2.5*Math.cos(a),a+Math.PI)
      for(const a of [.62,-.62])cone(x+2.55*Math.sin(a),z+2.55*Math.cos(a),1.2,.3)
    },
    exchange(p){
      const {x,z}=p,y=elevation(x,z)
      court(p,flag)
      // The boiler that sends the city's letters round: a riveted drum with
      // a glass collar, a brass dome and three gauges.
      ware.add(turned([[-.1,.98,0xffffff],[.16,.98,0xffffff],[.22,.8,0xffffff],[1.5,.8]],16),copper,patina,placed(x,y,z))
      for(const h of [.3,.9,1.46])ware.add(turned([[-.05,.83,0xffffff],[.05,.83]],16),gold,polished,placed(x,y+h,z))
      ware.add(turned([[1.5,.8,0xffffff],[1.62,.72]],16),gold,polished,placed(x,y,z))
      ware.add(turned([[1.62,.62,0xffffff],[2.15,.62]],12),0xffa348,lampLit,placed(x,y,z))
      for(let i=0;i<8;i++){
        const a=i*tau/8
        put('copper',metal,x+.66*Math.sin(a),y+1.88,z+.66*Math.cos(a),.035,.56,.035)
      }
      ware.add(turned([[2.14,.76,0xffffff],[2.24,.78,0xffffff],[2.42,.66,0xffffff],[2.72,.36,0xffffff],[2.84,.14,0xffffff],[3.1,.12]],16),gold,polished,placed(x,y,z))
      for(let i=0;i<18;i++){
        const a=i*tau/18
        put('gem',gold,x+.84*Math.sin(a),y+.62,z+.84*Math.cos(a),.03,.03,.03)
        put('gem',gold,x+.84*Math.sin(a),y+1.2,z+.84*Math.cos(a),.03,.03,.03)
      }
      for(const a of [-.7,2.5]){
        const u=x+1.15*Math.sin(a),w=z+1.15*Math.cos(a)
        put('copper',metal,u,y+.62,w,.08,1.3,.08)
        ware.add(new T.CylinderGeometry(.08,.08,.44,8),copper,patina,strut([u,y+1.25,w],[x+.75*Math.sin(a),y+1.25,z+.75*Math.cos(a)],.9))
        put('copper',metal,u,y+1.27,w,.12,.12,.12)
        cards.add(placed(u,y+1.4,w,a,.17),{teeth:8,spokes:4,rate:.3,phase:0},0xd24b38,0)
      }
      lamps.light(x,y+1.9,z,3.6,0xffa04a,.66)
      source(x,y+2.2,z,0xffa04a,4.4)
      steam.push(v(x,y+3.1,z))
      block(x,y-.1,z,.95,3)
      ctx.exchange={x,y:y+2.95,z,face:[[.35,1.04],[1.2,.98],[-2.1,1.02]].map(([a,h])=>[a,h])}
      ctx.exchange.floor=y
      bench(x-.4,z+1.8,Math.PI)
    },
    topiaryGears(p){
      const {x,z}=p
      court(p)
      const y=planter(x-.58,z,.36,.42),h=planter(x+.9,z,.3,.42)
      for(const [u,low,r,teeth,phase] of [[-.58,y,.92,10,.1],[.9,h,.62,7,.42]]){
        put('copper',0x5a3328,x+u,low+.3,z,.06,.62,.06)
        const wheel=cogOutline(teeth,r,.24),eye=new T.Path()
        eye.absarc(0,0,r*.34,0,tau,true);wheel.holes.push(eye)
        const top=low+.45+r
        box.add(new T.ExtrudeGeometry(wheel,{depth:.26,curveSegments:5,bevelThickness:.07,bevelSize:.06,bevelSegments:1}).translate(0,0,-.13).rotateZ(phase),boxGreen,matte,placed(x+u,top,z))
        for(let i=0;i<teeth*2;i++){
          const a=i*tau/teeth/2
          out.set(Math.cos(a),Math.sin(a),(i%2-.5)*.7);face.set(0,.3,i%2?1:-1)
          spot.set(x+u+Math.cos(a)*r*.86,top+Math.sin(a)*r*.86,z+(i%2-.5)*.18)
          leaves.add(spray.box,spot,out,face,.36,.25,0xffffff,.9+.3*rnd())
        }
        put('giltPost',gold,x+u,top,z,.09,.34,.09,half)
        block(x+u,low-.4,z,.4,.6)
      }
    },
    spiral({x,z,r}){
      court({x,z,r})
      spiral(x,z,2.1)
      for(const a of [1,1+Math.PI])bench(x+1.4*Math.sin(a),z+1.4*Math.cos(a),a+Math.PI)
    },
    armillary(p){
      const {x,z}=p,y=elevation(x,z)
      court(p)
      ware.add(turned([[-.1,.5,0xffffff],[.12,.5,0xffffff],[.16,.3,0xffffff],[.7,.17,0xffffff],[.78,.3,0xffffff],[.88,.3,0xffffff],[.9,.06,0xffffff],[1.02,.05]],10),flag,matte,placed(x,y,z))
      const pin=v(x,y+1.48,z)
      for(const [tx,ty] of [[0,0],[half,0],[.72,.4],[half,half]])
        turns.add(new T.TorusGeometry(.47,.02,4,28).rotateX(tx).rotateY(ty),tx===.72?copper:gold,tx===.72?patina:polished,null,pin,steady,.11)
      turns.add(new T.CylinderGeometry(.014,.014,1.2,4),ivory,polished,placed(0,0,0,0,1,1,1,.42),pin,steady,.11)
      turns.add(new T.IcosahedronGeometry(.11,1),0xffc87a,lampLit,null,pin)
      lamps.light(x,y+1.48,z,1.9,0xffb55c,.55)
      block(x,y-.1,z,.42,2)
      for(let i=0;i<5;i++){
        const a=i*tau/5+.3,u=x+1.45*Math.sin(a),w=z+1.45*Math.cos(a)
        ball(u,planter(u,w,.2,.24)+.2,w,.25,6)
      }
    },
    lookout(p){
      const {x,z}=p,y=elevation(x,z),yaw=1.2
      court(p,flag)
      const eye=[x+.1*Math.sin(yaw),y+1.3,z+.1*Math.cos(yaw)],far=[x+1.05*Math.sin(yaw),y+1.78,z+1.05*Math.cos(yaw)]
      const mid=eye.map((q,i)=>q*.45+far[i]*.55),back=eye.map((q,i)=>q*1.45-far[i]*.45)
      ware.add(new T.CylinderGeometry(.085,.075,1,10),copper,patina,strut(eye,mid,1))
      ware.add(new T.CylinderGeometry(.13,.1,1,10),gold,polished,strut(mid,far,1))
      ware.add(new T.CylinderGeometry(.06,.05,1,8),gold,polished,strut(back,eye,1))
      ware.add(new T.CylinderGeometry(.118,.118,.02,10),0x9fd8ff,lampLit,strut(far.map((q,i)=>q-(far[i]-mid[i])*.01),far.map((q,i)=>q+(far[i]-mid[i])*.03),1))
      for(let i=0;i<3;i++){
        const a=i*tau/3+.4
        ware.add(new T.CylinderGeometry(.03,.045,1,6),0x7a4030,matte,strut([x+.42*Math.sin(a),y,z+.42*Math.cos(a)],[x+.1*Math.sin(yaw),y+1.34,z+.1*Math.cos(yaw)],1))
      }
      cards.add(placed(x+.36*Math.sin(yaw)+.12*Math.cos(yaw),y+1.45,z+.36*Math.cos(yaw)-.12*Math.sin(yaw),yaw+half,.14),{teeth:10,spokes:4,rate:.2,phase:0},gold)
      block(x,y-.1,z,.34,1.4)
      bench(x-1.05*Math.sin(yaw),z-1.05*Math.cos(yaw),yaw)
    },
    cogBed(p){
      const {x,z,r}=p,wave=cogged(12,.075),mix=p.u>10?spray.violet:spray.sun
      ware.add(sheet(x,z,0,r*.9,48,2,.05,wave),(u,h,w)=>wedge.setHex(Math.hypot(u-x,w-z)<r*.5?0x8a4fc4:p.u>10?0xe0567f:0xf09a3a),bedding)
      ware.add(lip(arc(x,z,r*.9,48,0,tau,wave),.07,.13),gold,polished)
      ware.add(lip(arc(x,z,r*.46,16),.06,.13),copper,patina)
      for(let i=0;i<15;i++){
        const a=i*tau/15,d=r*(i%2?.6:.76)
        tuft(i%4===1?spray.fern:mix,x+d*Math.sin(a),z+d*Math.cos(a),.58,.4+.08*rnd(),a+(rnd()-.5),.3,0xffffff,1+.25*rnd())
      }
      for(let i=0;i<6;i++){
        const a=i*tau/6+.2
        tuft(spray.fern,x+r*.3*Math.sin(a),z+r*.3*Math.cos(a),.6,.42,a,.4)
      }
      const y=elevation(x,z)
      put('copper',metal,x,y+.5,z,.05,1.1,.05)
      ball(x,y+1.2,z,.36,11)
      put('gem',gold,x,y+1.66,z,.05,.14,.05)
    }
  }
  function spiral(x,z,h){
    const y=planter(x,z,.4,.42),rows=11,sides=9,p=[]
    put('copper',0x5a3328,x,y+.1,z,.05,.3,.05)
    // A cone cut by one groove that winds up it four times.
    const at=(f,i)=>{
      const a=i*tau/sides,deep=.5+.5*Math.cos(f*4*tau-a),r=(.46*(1-f)+.03)*(.7+.42*deep)
      return [x+r*Math.sin(a),y+.12+f*h,z+r*Math.cos(a)]
    }
    for(let j=0;j<rows*2;j++)for(let i=0;i<sides;i++){
      const a=at(j/rows/2,i),b=at(j/rows/2,i+1),c=at((j+1)/rows/2,i+1),d=at((j+1)/rows/2,i)
      p.push(...a,...b,...c,...a,...c,...d)
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.computeVertexNormals()
    box.add(g,boxGreen)
    for(let i=0;i<20;i++){
      const f=i/20,a=f*4*tau,r=(.46*(1-f)+.03)*.98
      out.set(Math.sin(a),.45,Math.cos(a));face.set(Math.sin(a)*.3,1,Math.cos(a)*.3)
      spot.set(x+r*Math.sin(a),y+.12+f*h,z+r*Math.cos(a))
      leaves.add(spray.box,spot,out,face,.34,.2,0xffffff,.95+.3*rnd())
    }
    put('copper',gold,x,y+.16+h,z,.06,.08,.06)
    for(let i=0;i<3;i++)put('gem',ivory,x,y+.34+h,z,.045,.17,.02,0,0,i*Math.PI/3,true)
    block(x,y-.4,z,.46,h+.6)
  }
  // Wheels too large to melt were left where the first city stood, and the
  // lawn has grown up around them.
  make.relic=({x,z,r,yaw,lean})=>{
    const y=elevation(x,z)
    ware.add(cogWheel(Math.round(r*15),r,.17,r>.8?5:4,.3),copper,patina,placed(x,y+r*.42,z,yaw,1,1,1,lean,.4*yaw))
    ware.add(new T.CylinderGeometry(r*.17,r*.17,.26,8).rotateX(half),gold,polished,placed(x,y+r*.42,z,yaw,1,1,1,lean))
    for(let i=0;i<5;i++){
      const s=(i/2-1)*r*.8,o=i%2?.16:-.16
      tuft(i%2?spray.fern:spray.sun,x+s*Math.cos(yaw)+o*Math.sin(yaw),z-s*Math.sin(yaw)+o*Math.cos(yaw),.6,.42+.1*rnd(),yaw+(i%2?0:Math.PI),.35,0xffffff,1+.2*rnd())
    }
    block(x,y-.2,z,r*.5,r*1.4)
  }
  const relics=[]
  for(let i=0;i<900&&relics.length<7;i++){
    const a=rnd()*tau,q=7+23*Math.sqrt(rnd()),x=brass.x+q*Math.sin(a),z=brass.z+q*Math.cos(a),r=.62+.36*rnd()
    if(ctx.street(x,z)<r+.35||!ctx.free(x,z,r+.15)||inGarden(x,z,r+.75)||onCourse(x,z)<r+1||relics.some(p=>Math.hypot(p.x-x,p.z-z)<8))continue
    relics.push({kind:'relic',x,z,r,yaw:rnd()*Math.PI,lean:.35*(rnd()-.5)})
  }
  // Neighbours share a draw, a quarter of the isle at a time, so that what is
  // behind the camera costs nothing.
  const all=[...plots.map(p=>({...p,x:brass.x+p.u,z:brass.z+p.w})),...relics]
  all.sort((a,b)=>Math.atan2(a.x-brass.x,a.z-brass.z)-Math.atan2(b.x-brass.x,b.z-brass.z))
  for(const [i,site] of all.entries()){
    make[site.kind](site)
    if(i%6!==5&&i<all.length-1)continue
    const metal=ware.flush(close,'Brasswick · Clock gardens')
    metal.geometry=aboveGround(metal.geometry)
    const g=aboveGround(box.shape())
    g.deleteAttribute('grade')
    const hedges=new T.Mesh(g,leaf)
    hedges.name='Brasswick · Clipped box'
    hedges.castShadow=hedges.receiveShadow=true
    close.add(fixed(hedges))
    ware=foundry()
  }
  vitrines(sites,close)
  for(const [i,[kind,r,rate,phase]] of [['flowerClock',2.4,.11,0],['flowerClock',2.4,.11,2.5],['vitrine',2.8,-.09,1],['vitrine',2.8,-.09,3.6],
    ['noonStone',1.12,.2,0],['cogBed',1.82,.14,2],['exchange',1.42,-.17,.5]].entries()){
    const {u,w}=plots.find(p=>p.kind===kind)
    beetle(brass.x+u,brass.z+w,r,rate,phase,i)
  }
  return {steam,bodies}
}
