import * as T from 'three'
import {tau,obstacles} from './motion.js'
import {random,joint,rgb} from './art.js'
import {elevation} from './land.js'
import {brass,cities,postRuns} from './isles.js'
import {chase} from './almanac.js'
import {lawns} from './meadow.js'
import {founded,contactReach,contactShade} from './terrain.js'
import {softly,within,chart,groundRelief,weave,carpet} from './turf.js'
import {sprout,stalk,leaf,beds,mixed,give} from './flora.js'

// The lawns of the two cities, as rich as Vesper's meadows and each in its own
// voice. Brasswick clips its turf, mows it in bands, edges it with thrift and
// copper leaves and never quite keeps up with the maples. In Pearlveil the
// grass is that of a sea bed, long and slow in the tide of the air, with sand,
// shells and small anemones between its drifts.
const {smoothstep:fade,clamp,lerp}=T.MathUtils
const step=.25

// How far a spot is from the wall of a house, along its own axes.
function wallAt({x,z,angle,scale=1},u,w){
  const c=Math.cos(angle),s=Math.sin(angle),dx=u-x,dz=w-z
  const a=Math.abs(dx*c-dz*s)-1.98*scale,b=Math.abs(dx*s+dz*c-.05*scale)-1.74*scale
  return Math.hypot(Math.max(a,0),Math.max(b,0))+Math.min(0,Math.max(a,b))
}
// The straight ways between the stops of the post, and of Brasswick's swallow.
// They are trodden low, and nothing taller than turf is planted in them.
const legs=run=>run.slice(1).map((b,i)=>[run[i],b])
export const ways=cities.map((city,i)=>[...legs(postRuns[i]),...city===brass?legs(chase):[]])
export const wayAt=(id,x,z)=>{
  let near=Infinity
  for(const [a,b] of ways[id-1]){
    const dx=b.x-a.x,dz=b.z-a.z,f=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz),0,1)
    const u=x-a.x-f*dx,w=z-a.z-f*dz
    near=Math.min(near,u*u+w*w)
  }
  return Math.sqrt(near)
}

// Read the finished city once: how high grass may stand at each place, how
// much has come down there, where the copper beds or the sand pockets lie and
// how deep the shade is at the foot of whatever stands on it.
export function commonSurvey({id,x:left,z:top,w,margin,solids,trees=[],marks=[],keep=()=>1}){
  const n=Math.round(w/step),data=new Uint8Array(n*n*4),noise=softly(random(61440+id)),each=within({x:left,z:top,step},n,n)
  const warm=id===1
  for(let j=0,k=0;j<n;j++)for(let i=0;i<n;i++,k+=4){
    const x=left+(i+.5)*step,z=top+(j+.5)*step,d=margin(x,z)
    if(d<-.9)continue
    const plot=noise(x*.29,z*.29),fine=noise(x*1.7+9,z*1.7),free=keep(x,z)
    // Beds keep a pace of turf between them and the kerb.
    const bed=fade(plot+.24*(fine-.5),warm?.66:.66,warm?.76:.79)*fade(d,.42,.95)*free
    const trodden=d>0?lerp(.5,1,fade(wayAt(id,x,z),.35,1)):1
    // Clipped turf is level. Sea-grass grows in hassocks and is thin on sand.
    const stand=warm?.8+.2*fine:.34+.5*noise(x*.43+31,z*.43)+.26*fine
    data[k]=255*fade(d,.03,.36)*stand*(1-(warm?.8:.72)*bed)*trodden*free
    data[k+2]=255*bed
    // Whatever drifts is caught along the kerb, on both sides of it.
    const swept=Math.exp(-((d-.05)**2)*(d>0?13:34))*fade(noise(x*.6+5,z*.6),.38,.8)
    data[k+1]=255*free*(warm?.34:.24)*Math.max(swept,.4*fade(d,.1,.7)*fade(fine+.4*plot,.75,1.2),warm?0:.9*bed*(.4+fine))
  }
  for(const [x,z,s=1] of trees)each(x,z,4.4*s,(k,u,w)=>{
    const d=Math.hypot(u-x,w-z)/s,edge=margin(u,w),under=1-fade(d,1.5,4.1)
    // The maples shed most of what lies in Brasswick, deepest by the bole.
    if(warm)data[k+1]=Math.min(225,data[k+1]+255*keep(u,w)*under*(.2+.62*noise(u*1.1,w*1.1)*(1-.45*fade(d,.7,3)))*fade(edge,-.5,.15))
    data[k]*=.35+.65*fade(d,.5,1.9)
    data[k+3]=Math.max(data[k+3],150*(1-fade(d,.3,2.6)))
  })
  for(const o of solids){
    const house=o.facade,r=house?2.7:o.r
    each(o.x,o.z,Math.max(r+.4,contactReach(r)),(k,u,w)=>{
      const d=house?wallAt(house,u,w):Math.hypot(u-o.x,w-o.z)-o.r
      const open=fade(d,.02,.28)
      data[k]*=open;data[k+1]*=.25+.75*open
      data[k+3]=Math.max(data[k+3],255*(1-contactShade(Math.max(0,d+(house?.6:o.r)),house?.6:o.r)))
    })
  }
  // Whoever waits on a lawn, or has something to show there, has it mown.
  for(const p of marks)each(p.x,p.z,1.3,(k,u,w)=>{data[k]*=fade(Math.hypot(u-p.x,w-p.z),.7,1.25)})
  return Object.assign(chart(data,n,n),{plot:{x:left,z:top,w,d:w,step}})
}

// Plants that only the cities have. Each is one small mesh, as Vesper's are.
const cushion=(low,high)=>()=>{
  const g=sprout()
  // A hassock of fine leaves.
  for(let k=0;k<14;k++){
    const a=k*2.4,s=Math.sin(a),c=Math.cos(a),r=.018+.0062*k,far=r+.055+.0062*k,h=.078-.0026*k
    const l=g.dot(r*s-.009*c,-.02,r*c+.009*s,rgb(low)),q=g.dot(r*s+.009*c,-.02,r*c-.009*s,rgb(low))
    g.face(l,q,g.dot(far*s,h,far*c,rgb(high),give(h)))
  }
  // Round heads of florets, each on a bare stem.
  for(let k=0;k<5;k++){
    const a=k*2.4+.5,s=Math.sin(a),c=Math.cos(a),r=.02+.02*k,h=.23-.014*k+.03*Math.sin(k*4.1),x=(r+.05)*s,z=(r+.05)*c,w=.031-.0012*k
    g.face(g.dot(r*.4*s-.003,0,r*.4*c,rgb(low)),g.dot(r*.4*s+.003,0,r*.4*c,rgb(low)),g.dot(x,h,z,mixed(low,high,.6),give(h)))
    const rows=[[.62,-.34,0x9a8a93],[1,.1,0xd9c9d2],[.62,.6,0xffffff]].map(([R,y,tone],j)=>Array.from({length:5},(_,i)=>{
      const b=i*tau/5+j*.6
      return g.dot(x+w*R*Math.sin(b),h+w*y,z+w*R*Math.cos(b),rgb(tone).multiplyScalar(i%2?.86:1),give(h),.04*(j+1),1)
    }))
    g.weave(rows,true)
    const crown=g.dot(x,h+w*.82,z,rgb(0xffffff),give(h),.14,1)
    for(let i=0;i<5;i++)g.face(rows[2][i],rows[2][(i+1)%5],crown)
  }
  return g.build()
}
// Coral bells: scalloped copper leaves on short stalks, and a few wands of
// cream bells so small that they only show as a haze over the bed.
function copperleaf(){
  const g=sprout()
  for(let k=0;k<9;k++){
    const a=k*2.4,far=.055+.0135*k,h=.115-.0085*k,r=.062+.0018*k,x=far*Math.sin(a),z=far*Math.cos(a),dark=k%3===0
    const rib=dark?0x5c1f24:0x7d3020,rim=dark?0x9a4030:0xd98247,tilt=.42+.05*k
    const foot=g.dot(x*.2,-.02,z*.2,rgb(0x4a1c20)),heart=g.dot(x,h,z,rgb(rib),give(h)),edge=[]
    g.face(foot,g.dot(x*.2+.007,-.02,z*.2,rgb(0x4a1c20)),heart)
    for(let i=0;i<=10;i++){
      const b=a+Math.PI+.34+i*(tau-.68)/10,R=r*(i%2?1.08:.9),u=R*Math.sin(b),w=R*Math.cos(b)
      const out=u*Math.sin(a)+w*Math.cos(a)
      edge.push(g.dot(x+u,h-tilt*out+(i%2?.013:-.006),z+w,mixed(rib,rim,i%2?1:.6),give(h)))
    }
    for(let i=1;i<edge.length;i++)g.face(heart,edge[i-1],edge[i])
  }
  for(let k=0;k<3;k++){
    const a=k*2.1+.8,x=.05*Math.sin(a),z=.05*Math.cos(a),top=.33+.03*k
    stalk(g,[[x*.4,.02,z*.4],[x,top*.6,z],[x*1.7,top,z*1.7]],.004,0x6d2b2a,0xb0584a)
    for(let i=0;i<4;i++){
      const t=.62+.12*i,b=i*2.4+k,y=top*t,u=x*(.6+1.1*t)+.018*Math.sin(b),w=z*(.6+1.1*t)+.018*Math.cos(b),e=.0095
      const c=g.dot(u,y+e,w,rgb(0xd77f6b),give(y),.1),ids=[0,1,2].map(j=>g.dot(u+e*Math.sin(j*tau/3),y-e,w+e*Math.cos(j*tau/3),rgb(0xffe6cf),give(y),.3))
      for(let j=0;j<3;j++)g.face(ids[j],ids[(j+1)%3],c)
    }
  }
  return g.build()
}
// Three maple leaves that came down together, curled and propped on each other.
function fallenLeaves(){
  const g=sprout()
  for(let k=0;k<3;k++){
    const a=k*2.2+.3,x=.075*Math.sin(a),z=.075*Math.cos(a),turn=a*1.7,s=Math.sin(turn),c=Math.cos(turn),r=.082+.012*k,low=.012+k*.013
    const heart=g.dot(x,low,z,rgb(0xb89a86),0,0,1),edge=[]
    for(let i=0;i<15;i++){
      // Five lobes, deep between them, with the stem side cut short.
      const b=(i-7)*tau/15,lobe=i%3===1,R=r*(lobe?1.05-.32*Math.abs(b)/Math.PI:.5)
      edge.push(g.dot(x+R*Math.sin(b+turn),low+(lobe?.036+.02*Math.sin(k*3+i):.006),z+R*Math.cos(b+turn),rgb(lobe?0xffffff:0xc9ab98),lobe?.05:.01,0,1))
    }
    for(let i=0;i<14;i++)g.face(heart,edge[i],edge[i+1])
    const stem=w=>g.dot(x-1.15*r*s+w*c,low+.008,z-1.15*r*c-w*s,rgb(0x8a3d28))
    g.face(heart,stem(-.003),stem(.003))
  }
  return g.build()
}
// A ribbed shell half buried on its edge, a turret beside it and two pearls.
function shells(){
  const g=sprout(),n=9,rows=[]
  for(let j=0;j<3;j++){
    const d=[.012,.075,.128][j]
    rows.push(Array.from({length:n},(_,i)=>{
      const a=(i/(n-1)-.5)*2.1,rib=i%2,y=d*Math.cos(a)-.014,z=-.045*(d/.128)**2+(rib?.008:-.003)*j
      return g.dot(d*Math.sin(a),y*.93,z-.02,mixed(rib?0xffffff:0xd9b7b9,0xfff3e4,j/2),0,rib?.1:.03,j===1?1:.7)
    }))
  }
  g.weave(rows)
  const turret=[]
  for(let j=0;j<6;j++)turret.push(Array.from({length:6},(_,i)=>{
    const a=i*tau/6+j*.5,r=[.036,.031,.033,.021,.022,.002][j]
    return g.dot(.1+j*.017,.024+r*Math.sin(a)+j*.004,.055+r*Math.cos(a)-j*.006,rgb(j%2?0xc98f9d:0xffeede),0,.07)
  }))
  g.weave(turret,true)
  for(const [x,y,z,r] of [[-.075,.012,.05,.018],[-.03,.008,.082,.012]]){
    const top=g.dot(x,y+r,z,rgb(0xffffff),0,.55),foot=g.dot(x,y-r,z,rgb(0xb7a3c4),0,.05)
    const ring=Array.from({length:6},(_,i)=>g.dot(x+r*Math.sin(i*tau/6),y,z+r*Math.cos(i*tau/6),rgb(0xeadff0),0,.22))
    for(let i=0;i<6;i++){g.face(ring[i],ring[(i+1)%6],top);g.face(ring[(i+1)%6],ring[i],foot)}
  }
  return g.build()
}
// A small crown of the sea floor. It is drawn in while nobody is near, and
// opens as Nyx comes and stands still.
function anemone(){
  const g=sprout(true),ring=(r,y,tone,h=y)=>Array.from({length:7},(_,i)=>{
    const a=i*tau/7,s=Math.sin(a),c=Math.cos(a)
    return g.dot(r*s,y,r*c,tone,give(h),0,.75,[r*.82*s,y*.9,r*.82*c])
  })
  const rows=[ring(.05,-.02,rgb(0x6b5566)),ring(.036,.045,rgb(0xa98a9d)),ring(.05,.085,rgb(0xd8bccb))]
  g.weave(rows,true)
  const mouth=g.dot(0,.07,0,rgb(0x5a3350),give(.07),0,.6,[0,.066,0])
  for(let i=0;i<7;i++)g.face(rows[2][i],rows[2][(i+1)%7],mouth)
  for(let k=0;k<15;k++){
    const a=k*2.4,s=Math.sin(a),c=Math.cos(a),out=.6+.4*((k*7)%15)/15,r=.044
    // Root, bend and bead of an arm, and where each waits while it is shut.
    const at=(d,y,w,tone,gleam,sd,sy)=>g.dot(d*s+w*c,y,d*c-w*s,tone,give(y)*1.6,gleam,gleam>.3?.25:.8,[sd*s+w*.5*c,sy,sd*c-w*.5*s])
    const l=at(r*.8,.08,-.008,rgb(0xcdb0c0),0,r*.7,.078),q=at(r*.8,.08,.008,rgb(0xcdb0c0),0,r*.7,.078)
    const m=at(r+.052*out,.142,-.0065,rgb(0xf2dfe8),.1,r*.6,.1),n=at(r+.052*out,.142,.0065,rgb(0xf2dfe8),.1,r*.6,.1)
    const tip=at(r+.094*out,.158-.02*out,0,rgb(0xfff4e2),.75,r*.22,.112)
    g.face(l,q,n,m);g.face(m,n,tip)
  }
  return g.build()
}
// How near each must be to be seen. Shells and leaves lie low and go first.
export const table={
  thrift:{make:cushion(0x3f5a3c,0x87a061),close:25},copperleaf:{make:copperleaf,close:26},fallen:{make:fallenLeaves,close:19},
  seapink:{make:cushion(0x1f5a5a,0x5fb0a2),close:25},shells:{make:shells,close:21},anemone:{make:anemone,close:24,folds:true}
}

// What grows by the kerb, what fills the beds and what has come down. Every
// spot is dealt from a stream of its own, and one that is taken is let go.
export function sow({id,survey,margin,free,keep=()=>1,trees=[]},add){
  const rnd=random(61450+id),{x:left,z:top,w}=survey.plot,{data,width:n}=survey.image,warm=id===1
  const read=(x,z,k)=>data[4*(Math.floor((z-top)/step)*n+Math.floor((x-left)/step))+k]/255
  const plant=(kind,x,z,room,kerb,size,tint,sink=0,lean=.12)=>{
    const turn=rnd()*tau,a=rnd()*lean,b=rnd()*lean
    if(margin(x,z)<kerb||!free(x,z,room)||keep(x,z)<1||wayAt(id,x,z)<.75)return false
    add(kind,x,elevation(x,z)-sink,z,size,turn,tint,a,b)
    return true
  }
  const any=list=>list[Math.floor(rnd()*list.length)]
  const spot=()=>[left+3+(w-6)*rnd(),top+3+(w-6)*rnd()]
  // Tussocks stand in small companies, most of them a pace in from a kerb.
  const pinks=warm?[0xf08f8a,0xf6b48a,0xe8707c,0xffe0c4]:[0xf38fb4,0xc79af0,0xff9f9a,0xe9dcff]
  for(let i=0,made=0;i<1500&&made<(warm?56:46);i++){
    const [x,z]=spot(),d=margin(x,z),many=2+Math.floor(3*rnd()),hue=any(pinks)
    if(d<.4||d>2.6||read(x,z,0)<.3)continue
    let here=0
    for(let k=0;k<many;k++){
      const a=rnd()*tau,r=k*.2*(.8+.5*rnd())
      here+=+plant(warm?'thrift':'seapink',x+r*Math.sin(a),z+r*Math.cos(a),.1,.32,(.8+.5*rnd())*(k?.85:1.1),hue,.01)
    }
    made+=+!!here
  }
  if(warm){
    for(let i=0,made=0;i<2600&&made<64;i++){
      const [x,z]=spot()
      if(read(x,z,2)<.7)continue
      made+=+plant('copperleaf',x,z,.14,.5,.95+.6*rnd(),any([0xffffff,0xffe2c8,0xe8c6c0]),.012)
    }
    const autumn=[0xd8412a,0xe8672a,0xf0a044,0xb52a2c,0xe88634]
    for(const [x,z,s=1] of trees)for(let k=0;k<11;k++){
      const a=rnd()*tau,r=(.8+3*Math.sqrt(rnd()))*s
      plant('fallen',x+r*Math.sin(a),z+r*Math.cos(a),.05,.12,.8+.5*rnd(),any(autumn),0,.2)
    }
    return
  }
  const pearls=[0xffc9b8,0xffe6cf,0xd9c6ff,0xffb3bd,0xc4efe6]
  for(let i=0,made=0;i<2600&&made<72;i++){
    const [x,z]=spot()
    if(read(x,z,2)<.45)continue
    made+=+plant('shells',x,z,.1,.4,.85+.7*rnd(),any(pearls),.004,.3)
  }
  const flesh=[0xff7f95,0xff9e7a,0xc48bff,0x7fd8ff,0xffc07a]
  for(let i=0,made=0;i<2600&&made<30;i++){
    const [x,z]=spot(),hue=any(flesh)
    if(read(x,z,2)<.3&&rnd()<.75)continue
    let here=0
    for(let k=0;k<3;k++){
      const a=rnd()*tau,r=k*.17
      here+=+plant('anemone',x+r*Math.sin(a),z+r*Math.cos(a),.12,.45,(.85+.6*rnd())*(k?.8:1.1),hue,.012)
    }
    made+=+!!here
  }
}

// The voice of each lawn, handed to the blades that Vesper grows as well.
const voices=[{
  habit:[.085,.05,1,0],deal:[1,.37,.7,.05],sods:[0x26402c,0x5d8a40,0x8a3a22],
  crest:[.6,.7,.27],light:1.7,sky:[.56,.53,.5],dew:[1.4,1.15,.8],petals:[[.95,.55,.58],[.98,.86,.72]],heart:[1,.93,.84]
},{
  habit:[.1,.26,0,.12],deal:[1,.37,.4,.16],sods:[0x17484a,0x3a8a72,0x6a6aa8],
  crest:[.42,.78,.74],light:1.5,sky:[.4,.55,.66],dew:[1.1,1.5,1.7],petals:[[.98,.5,.72],[.72,.62,1]],heart:[1,.86,.94]
}]
// A clipped blade is one short triangle and stands close to the next. A ribbon
// of sea-grass has a fold in it and room around it.
const weaves=[()=>[[weave(116,61461,false,{span:1.5,wide:.0085,flowers:3,puff:[.022,.2]}),90],
  [weave(34,61462,false,{span:1.5,wide:.0175,flowers:2,puff:[.024,.22]}),230]],
()=>[[weave(50,61463,true,{span:1.5,wide:.0105,flowers:3,puff:[.021,.075]}),90],
  [weave(20,61464,false,{span:1.5,wide:.019,flowers:2,puff:[.023,.085]}),230]]]
export const reach=[[5,12.5],[3.8,8.5]]

export function commons({city,close,soil,free,roots,accent,lampAt},{marks,keep}){
  const {id}=city,{position,field,lamp,columns,x:left,z:top,w}=soil,cell=w/(columns-1)
  // The shore of the street between the corners of the ground, so that the
  // turf ends on the line the paving draws.
  const between=(read,x,z)=>{
    const u=clamp((x-left)/cell,0,columns-1.001),v=clamp((z-top)/cell,0,columns-1.001),i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,k=j*columns+i
    return (read(k)*(1-a)+read(k+1)*a)*(1-b)+(read(k+columns)*(1-a)+read(k+columns+1)*a)*b
  }
  const margin=(x,z)=>between(k=>field[k],x,z),height=(x,z)=>between(k=>position.getY(k),x,z)
  const inside=o=>Math.hypot(o.x-city.x,o.z-city.z)<city.r+3
  const solids=obstacles.filter(o=>inside(o)&&founded(o))
  // Four roots leave every bole, and the first of them names the tree.
  const trees=roots.filter((_,i)=>i%4===0).map(([x,z])=>[x,z])
  const mown=marks.filter(inside),clear=(x,z,r)=>free(x,z,r)&&!mown.some(p=>Math.hypot(p.x-x,p.z-z)<r+.9)
  const survey=soil.survey.value=commonSurvey({id,x:left,z:top,w,margin,solids,trees,marks:mown,keep})
  const shade=new Float32Array(position.count).fill(1)
  for(let i=0;i<shade.length;i++){
    const u=Math.min(survey.image.width-1,Math.floor((position.getX(i)-left)/step)),v=Math.min(survey.image.width-1,Math.floor((position.getZ(i)-top)/step))
    shade[i]=1-.6*survey.image.data[4*(v*survey.image.width+u)+3]/255
  }
  const relief=groundRelief(position,{getX:i=>field[i]},lamp,shade,columns)
  // Each plant is noted as it is sown, for whoever has to keep clear of it.
  const plants=beds(close,{table,place:city.name}),sown=[]
  sow({id,survey,margin,free:clear,keep,trees},(...hand)=>{sown.push(hand);plants.add(...hand)})
  plants.build()
  const voice=voices[id-1],{light}=voice,tint=rgb(accent),pair=([x,y,z])=>new T.Color(x,y,z),turf=joint(close)
  turf.name=city.name+' · turf'
  Object.assign(turf.userData,{survey,sown,margin})
  const lay=carpet(turf,{relief,survey,height,field:survey.plot,span:1.5,name:city.name,weaves:weaves[id-1](),reach,
    tones:voice.sods.map(rgb),voice:{plot:new T.Vector4(left,top,w,w),habit:new T.Vector4(...voice.habit),deal:new T.Vector4(...voice.deal),
      crest:pair(voice.crest),lamp:tint.multiplyScalar(light),sky:pair(voice.sky),dew:pair(voice.dew),petals:voice.petals.map(pair),heart:pair(voice.heart)}})
  // The turf sleeps with the older tufts, before the streets around it do.
  return (t,camera,near,reduced)=>{
    turf.visible=near
    if(near)lay(t,camera,reduced)
  }
}
