import * as T from 'three'
import {tau} from './motion.js'
import {geo,rgb} from './art.js'
import {localLights} from './lamplight.js'
import {canopyLight} from './canopy.js'
import {stirSource,intoLeaf,windy,lensFade,glade} from './wind.js'

// Every plant here is one small mesh with its stem, leaves and flowers in it,
// so a whole bed of them moves as one thing in the wind and costs one draw.
// Beside its colour each corner carries three weights: how far it gives, how
// much light of its own it has, and how much of the planting's tint it takes.
// A plant that opens also knows where each corner rests while it is shut.
export function sprout(folds=false){
  const pos=[],color=[],sway=[],shut=[],index=[]
  const c=new T.Color()
  const g={
    dot(x,y,z,tone,give=0,gleam=0,dye=0,rest=null){
      c.copy(tone);pos.push(x,y,z);color.push(c.r,c.g,c.b);sway.push(give,gleam,dye)
      if(folds)shut.push(...(rest??[x,y,z]))
      return pos.length/3-1
    },
    // A corner may close a row to a point. The faces that leaves flat are
    // left out.
    face(...ids){
      for(let i=1;i<ids.length-1;i++){
        const [a,b,d]=[ids[0],ids[i],ids[i+1]]
        if(a!==b&&b!==d&&d!==a)index.push(a,b,d)
      }
    },
    // Rows of corners, joined to the row before.
    weave(rows,ring=false){
      for(let j=1;j<rows.length;j++){
        const a=rows[j-1],b=rows[j],n=a.length
        for(let i=ring?0:1;i<n;i++){
          const h=(i+n-1)%n
          g.face(a[h],b[h],a[i]);g.face(a[i],b[h],b[i])
        }
      }
    },
    build(smooth=true){
      const it=new T.BufferGeometry()
      it.setAttribute('position',new T.Float32BufferAttribute(pos,3))
      it.setAttribute('color',new T.Float32BufferAttribute(color,3))
      it.setAttribute('sway',new T.Float32BufferAttribute(sway,3))
      if(folds)it.setAttribute('shut',new T.Float32BufferAttribute(shut,3))
      it.setIndex(index)
      if(smooth)it.computeVertexNormals()
      return it
    }
  }
  return g
}
export const mixed=(a,b,t)=>rgb(a).lerp(rgb(b),t)
// How far a point of a stem gives, by its height. The foot stands still.
export const give=h=>Math.max(0,h)**1.45

// A thin stalk of three sides through a list of points.
export function stalk(g,points,r,low,high,sides=3){
  const rows=points.map(([x,y,z],j)=>Array.from({length:sides},(_,i)=>{
    const a=tau*i/sides,t=j/(points.length-1),w=r*(1-.55*t)
    return g.dot(x+w*Math.sin(a),y,z+w*Math.cos(a),mixed(low,high,t),give(y))
  }))
  g.weave(rows,true)
}
// A leaf with a fold along its rib: root, reach, width and how it arches.
export function leaf(g,[x,y,z],turn,reach,width,rise,droop,low,high,rows=3,dye=0){
  const s=Math.sin(turn),k=Math.cos(turn),lines=[]
  for(let j=0;j<=rows;j++){
    const t=j/rows,w=width*Math.sin(Math.PI*(.12+.88*t)**.8),d=reach*t,h=y+rise*t-droop*t*t
    if(j===rows){
      const tip=g.dot(x+d*s,h,z+d*k,rgb(high),give(Math.max(h,y*.6)),0,dye)
      lines.push([tip,tip,tip])
      break
    }
    lines.push([-1,0,1].map(u=>g.dot(x+d*s+u*w*k,h+(u?.32*w:0),z+d*k-u*w*s,
      mixed(low,high,t*(u?1:.7)),give(Math.max(h,y*.6)),0,dye)))
  }
  g.weave(lines)
}

// The little five-petalled flowers that fill every bed. The stalk hangs from
// the flower, long enough to reach any soil below it.
function bloom(near){
  const g=sprout(),stem=0x3c775c
  if(near)stalk(g,[[0,-.4,0],[.012,-.18,.006],[0,-.006,0]],.0085,0x2a5a4b,stem)
  else{
    const a=g.dot(-.007,-.4,0,rgb(stem)),b=g.dot(.007,-.4,0,rgb(stem)),c=g.dot(0,0,0,rgb(stem),.3)
    g.face(a,b,c)
  }
  for(let k=0;k<5;k++){
    const a=tau*k/5,s=Math.sin(a),c=Math.cos(a)
    const at=(d,w,h,tone,f)=>g.dot(d*s+w*c,h,d*c-w*s,tone,.3+.1*f,.07*f,1)
    const heart=at(.012,0,.004,mixed(0xffffff,0x6a3a6a,.45),0)
    const l=at(.066,-.043,.019,rgb(0xe9dcee),.6),r=at(.066,.043,.019,rgb(0xe9dcee),.6)
    if(near)g.face(heart,l,at(.106,-.026,.013,rgb(0xffffff),1),at(.118,0,.021,rgb(0xffffff),1),at(.106,.026,.013,rgb(0xffffff),1),r)
    else g.face(heart,l,at(.116,0,.016,rgb(0xffffff),1),r)
  }
  const n=near?6:3,tip=g.dot(0,.041,0,rgb(0xfff0c4),.36,1),ring=[]
  for(let i=0;i<n;i++)ring.push(g.dot(.026*Math.sin(i*tau/n),.013,.026*Math.cos(i*tau/n),rgb(0xffb45e),.34,.9))
  for(let i=0;i<n;i++)g.face(ring[i],ring[(i+1)%n],tip)
  return g.build()
}

// Crumpled silk around a dark heart. The stalk arches, the head looks up.
function poppy(near){
  const g=sprout(),top=[.03,.49,.02]
  if(near){
    stalk(g,[[0,-.06,0],[-.018,.17,.012],[.016,.36,-.006],top],.0125,0x2f5a3a,0x6c8a4c)
    for(const [a,l] of [[.4,.24],[3.3,.2],[1.9,.15]])leaf(g,[0,.012,0],a,l,.036,.2,.12,0x2c5a45,0x6fae78,3)
  }else{
    const a=g.dot(-.012,-.06,0,rgb(0x385e41)),b=g.dot(.012,-.06,0,rgb(0x385e41)),c=g.dot(...top,rgb(0x5a7c48),give(.49))
    g.face(a,b,c)
  }
  const [x,y,z]=top,petals=near?6:4
  for(let k=0;k<petals;k++){
    const inner=near&&k%2,a=k*tau/petals+(inner?.22:0),s=Math.sin(a),c=Math.cos(a),wide=inner?.075:.098
    const rows=(near?[[.012,.16,0],[.075,.86,.05],[.128,1,.085+(inner?.026:0)]]:[[.012,.2,0],[.124,1,.07]])
      .map(([d,w,h],j)=>(near?[-1,0,1]:[-1,1]).map(u=>{
        const ruffle=near&&j===2?.013*Math.sin(u*4+k*2.3):0,e=j/(near?2:1)
        return g.dot(x+(d-.012*u*u)*s+u*w*wide*c,y+h*(inner?1.18:1)+.03*u*u*e+ruffle,z+(d-.012*u*u)*c-u*w*wide*s,
          mixed(0x7a0f26,k%2?0xff6a3e:0xf23a45,.2+.8*e),give(.5+h),.05*e,.6)
      }))
    g.weave(rows)
  }
  const n=near?7:3,tip=g.dot(x,y+.062,z,rgb(0x59704a),give(.55)),ring=[]
  for(let i=0;i<n;i++){
    const a=i*tau/n
    ring.push(g.dot(x+.03*Math.sin(a),y+.022,z+.03*Math.cos(a),rgb(0x2c0d1f),give(.5)))
  }
  for(let i=0;i<n;i++)g.face(ring[i],ring[(i+1)%n],tip)
  if(near)for(let i=0;i<9;i++){
    // Gold dust stands around the heart on hairs too thin to draw.
    const a=i*tau/9+.2,u=x+.047*Math.sin(a),w=z+.047*Math.cos(a),b=.0095,gold=rgb(0xffc94a)
    g.face(g.dot(u-b,y+.043,w,gold,give(.53),1),g.dot(u+b,y+.043,w,gold,give(.53),1),g.dot(u,y+.06,w+b*.5,gold,give(.55),1))
  }
  return g.build()
}

// Fronds wait curled and let go as somebody comes near. Shut, each is a
// crook: a straight stalk with its tip wound in like a snail.
function fern(){
  const g=sprout(true),fronds=6,steps=9
  for(let k=0;k<fronds;k++){
    const a=k*2.4+.3*Math.sin(k*5),s=Math.sin(a),c=Math.cos(a),l=.66+.2*Math.sin(k*3.1),up=.5+.14*Math.cos(k*2)
    const open=t=>[l*(t*.86+.14*t*t),up*Math.sin(Math.min(2.05,t*2.1))*.94]
    const curl=t=>{
      if(t<.4)return [l*t*.3,up*t*1.6]
      const u=(t-.4)/.6,r=.13*l*(1-.72*u),b=u*5
      return [l*.12+.13*l-r*Math.cos(b),up*.64+r*Math.sin(b)]
    }
    const place=([d,h],w,lift=0)=>[d*s+w*c,h+lift,d*c-w*s]
    let last
    for(let j=0;j<=steps;j++){
      const t=j/steps,p=open(t),q=curl(t),w=.012*(1-.8*t),tone=mixed(0x2a5a44,0x8fd9a4,.12+.75*t)
      const line=[-1,1].map(u=>g.dot(...place(p,u*w),tone,give(p[1])*.9,0,.3,place(q,u*w)))
      if(last)g.weave([last,line])
      last=line
      if(!j||j===steps)continue
      // One leaflet to a side at each step, longest a third of the way up.
      // They sweep forward, with a sliver of light between one and the next.
      const span=.27*l*Math.sin(Math.PI*(.12+.84*t)**.75),next=Math.min(1,t+.74/steps),ahead=open(next),shut=curl(Math.min(1,t+.5/steps))
      for(const u of [-1,1]){
        const pale=mixed(0x3f8a68,0xb4efb6,.2+.7*t),deep=mixed(0x1d4d42,0x4d9d7e,t)
        const root=g.dot(...place(p,u*w),deep,give(p[1])*.9,0,.3,place(q,u*w))
        const rib=g.dot(...place(ahead,u*w,.004),deep,give(ahead[1])*.9,0,.3,place(shut,u*w))
        const tip=g.dot(...place([ahead[0]+.1*span,ahead[1]],u*(w+span),-.2*span),pale,give(p[1]),.03,.3,
          place([(q[0]+shut[0])/2,(q[1]+shut[1])/2],u*(w+span*.2)))
        g.face(root,tip,rib)
      }
    }
  }
  return g.build()
}

// A cap with pale dots and lit gills on a stout foot.
function mushroom(){
  const g=sprout(),n=8
  const ring=(r,y,tone,gleam,dye=0,x=0)=>Array.from({length:n},(_,i)=>{
    const a=tau*i/n
    return g.dot(x+r*Math.sin(a),y,r*Math.cos(a),tone(i),.05*Math.max(0,y),gleam,dye)
  })
  const foot=()=>rgb(0xcfc0d8),pale=()=>rgb(0xf6e6f2)
  g.weave([ring(.17,-.1,foot,.02),ring(.1,.5,pale,.3,0,.03)],true)
  const top=0xffffff,rim=ring(.46,.42,()=>rgb(0xe8c9e8),.2,1,.03)
  // The gills glow under the cap.
  g.weave([ring(.09,.5,()=>rgb(0xffffff),.95,.6,.03),rim],true)
  const cap=[rim,ring(.44,.53,()=>rgb(0xcfa9d4),.1,1,.03),ring(.25,.7,i=>rgb(i%3?0xe3c4e8:top),.14,1,.03)]
  g.weave(cap,true)
  const crown=g.dot(.03,.78,0,rgb(0xffffff),.04,.2,1),last=cap.at(-1)
  for(let i=0;i<n;i++)g.face(last[i],last[(i+1)%n],crown)
  for(let i=0;i<5;i++){
    // Raised dots, one flat diamond each.
    const a=i*2.4+.4,r=.1+.075*i,w=.04-.003*i,s=Math.sin(a),c=Math.cos(a),dots=rgb(0xfffbea)
    // They sit on the cap, which is flat at the top and falls off steeply.
    const lie=q=>q<.25?.78-.32*q:.7-.9*(q-.25)
    const at=(d,e)=>g.dot(.03+(r+d)*s+e*c,lie(Math.hypot(r+d,e))+.014,(r+d)*c-e*s,dots,.04,.42)
    g.face(at(-w,0),at(0,-w),at(w,0),at(0,w))
  }
  return g.build()
}

// A leaning spire with bells down one side, big at the foot and shut above.
function spire(){
  const g=sprout(),lean=y=>.07*y*y,height=1
  stalk(g,[[0,-.06,0],[.012,.42,.01],[lean(1),height,0]],.018,0x315f47,0x86a873)
  for(let k=0;k<5;k++)leaf(g,[0,.02,0],k*2.4,.27-.012*k,.066,.18,.15,0x28564a,0x6cab80,2)
  const bells=11
  for(let i=0;i<bells;i++){
    const t=i/(bells-1),y=.36+.6*t,a=(i%2?1:-1)*(.55+.4*Math.sin(i*2.3))+.2,size=.1-.064*t
    const s=Math.sin(a),c=Math.cos(a),n=5,x=lean(y),pale=rgb(0xfff2fb)
    // Each hangs by its neck, with its mouth down and out.
    const axis=[s*.55,-.83,c*.55],side=[c,0,-s],out=[.83*s,.55,.83*c]
    const circle=(d,r,tone,gleam)=>Array.from({length:n},(_,j)=>{
      const b=j*tau/n,u=r*Math.cos(b),w=r*Math.sin(b)
      return g.dot(x+.012*s+axis[0]*d+side[0]*u+out[0]*w,y+axis[1]*d+out[1]*w,.012*c+axis[2]*d+side[2]*u+out[2]*w,tone,give(y)*1.05,gleam,1)
    })
    const rows=[circle(0,size*.16,mixed(0x7ca06a,0xffffff,.4),0),circle(size*.8,size*.5,rgb(0xe4d2e6),.03)]
    if(t<.55)rows.push(circle(size*1.5,size*.74,pale,.1))
    g.weave(rows,true)
  }
  return g.build()
}

// A thin arching stem with three bells that nod in the least breath of air.
function harebell(){
  const g=sprout()
  for(let k=0;k<3;k++){
    const a=k*2.1+.5,s=Math.sin(a),c=Math.cos(a),h=.62-.11*k,o=.2+.05*k
    const at=t=>[o*t*t*s,h*(1.18*t-.2*t*t*t),o*t*t*c]
    stalk(g,[0,.5,.9,1.05].map((t,i)=>{
      const p=at(Math.min(1,t));if(t>1){p[0]+=.035*s;p[1]-=.035;p[2]+=.035*c}
      if(!i)p[1]=-.05
      return p
    }),.0085,0x2f5e50,0x78a58a)
    const [x,y,z]=at(1),n=5,size=.112-.012*k,u0=x+.04*s,w0=z+.04*c
    const circle=(d,r,tone,gleam,wave=0)=>Array.from({length:2*n},(_,j)=>{
      const b=j*tau/(2*n),q=r*(1+wave*(j%2?-.2:.16))
      return g.dot(u0+q*Math.sin(b)+.3*d*s,y-.035-d+(wave&&j%2?.016:0),w0+q*Math.cos(b)+.3*d*c,tone,give(y)*1.5+.35*d,gleam,1)
    })
    g.weave([circle(0,size*.2,rgb(0x9fc59a),0),circle(size*.4,size*.66,rgb(0xe0dcf8),.06),circle(size*1.42,size*1.02,rgb(0xffffff),.16,1)],true)
    {
      // A lit clapper hangs out of the mouth.
      const v=[0,1,2].map(i=>g.dot(u0+.012*Math.sin(i*tau/3)+.42*size*s,y-.035-size*1.1,w0+.012*Math.cos(i*tau/3)+.42*size*c,rgb(0xffe7a8),give(y)*1.6,1))
      g.face(...v,g.dot(u0+.5*size*s,y-.035-size*1.72,w0+.5*size*c,rgb(0xffd27c),give(y)*1.7,1))
    }
  }
  for(let k=0;k<5;k++)leaf(g,[0,.01,0],k*2.4+1,.2,.026,.12,.1,0x2b5b50,0x7ab795,2)
  return g.build()
}

// Wide moonlit trumpets, twisted shut by day and for strangers.
function moonflower(){
  const g=sprout(true),n=15
  for(let k=0;k<7;k++)leaf(g,[0,.02,0],k*2.4,.36-.012*k,.115,.13,.12,0x1f4c50,0x64a896,2)
  for(let k=0;k<3;k++){
    const a=k*2.25+.3,s=Math.sin(a),c=Math.cos(a),h=.42-.07*k,o=.17+.03*k,x=o*s,z=o*c
    stalk(g,[[.02*s,0,.02*c],[x*.6,h*.62,z*.6],[x,h,z]],.011,0x2c5b55,0x7fb79f)
    const size=.24-.03*k,tip=[x+.05*s,h+.13,z+.05*c]
    const axis=new T.Vector3(.42*s,.9,.42*c).normalize(),side=new T.Vector3(c,0,-s),up=side.clone().cross(axis)
    const rows=[[.0,.14,.05],[.42,.24,.12],[.72,.62,.3],[.8,1.06,.6]].map(([d,r,e],j,all)=>
      Array.from({length:n},(_,i)=>{
        const b=i*tau/n,star=j===all.length-1?1+.13*Math.cos(5*b):1,q=r*size*star*.62
        // Shut, the trumpet is a furled umbrella with a twist in it.
        const f=e*size*.3*(j===all.length-1?.12:1),w=b+1.7*e,l=size*(d+.55*e)
        const fold=(m,t,len)=>[x+axis.x*len+m*(side.x*Math.cos(t)+up.x*Math.sin(t)),h+axis.y*len+m*(side.y*Math.cos(t)+up.y*Math.sin(t)),
          z+axis.z*len+m*(side.z*Math.cos(t)+up.z*Math.sin(t))]
        const tone=j?mixed(0xcfe0ff,0xffffff,Math.max(0,Math.cos(5*b))*.8+.2):rgb(0x9ecbb4)
        return g.dot(...fold(q,b,size*d),tone,give(h)*.9+.03*j,j?.16+.16*Math.max(0,Math.cos(5*b)):0,1,fold(f,w,l))
      }))
    g.weave(rows,true)
    for(let i=0;i<3;i++){
      const b=i*tau/3,u=.014
      const v=[0,1,2].map(q=>g.dot(x+axis.x*size*.5+u*Math.sin(b+q*2.1),h+axis.y*size*.5,z+axis.z*size*.5+u*Math.cos(b+q*2.1),rgb(0xffe39a),give(h),.9,0,[x+axis.x*size*.3,h+axis.y*size*.3,z+axis.z*size*.3]))
      g.face(...v,g.dot(x+axis.x*size*.84+.035*Math.sin(b),h+axis.y*size*.84,z+axis.z*size*.84+.035*Math.cos(b),rgb(0xfff4c9),give(h),1,0,[x+axis.x*size*.4,h+axis.y*size*.4,z+axis.z*size*.4]))
    }
  }
  return g.build()
}

// Reeds stand in the shallows with velvet heads.
function reed(){
  const g=sprout(),blades=9
  for(let k=0;k<blades;k++){
    const a=k*2.4+.4*Math.sin(k),s=Math.sin(a),c=Math.cos(a),d=.03+.016*k,h=.72+.42*Math.abs(Math.sin(k*1.7)),bow=.1+.3*Math.abs(Math.cos(k*2.3))
    const rows=[0,.5].map(t=>[-1,1].map(u=>{
      const w=.017*(1-.55*t),r=d+bow*t*t
      return g.dot(r*s+u*w*c,h*t-.16*(1-t),r*c-u*w*s,mixed(0x1d463f,0x86b98a,t),give(h*t)*.62,0,.25)
    }))
    g.weave(rows)
    const e=d+bow,tip=g.dot(e*s,h*(1-.12*bow),e*c,rgb(0xc4dba0),give(h)*.62,.05,.25)
    g.face(rows.at(-1)[0],tip,rows.at(-1)[1])
  }
  for(let k=0;k<3;k++){
    const a=k*1.9+.8,x=.07*Math.sin(a),z=.07*Math.cos(a),h=.98+.16*Math.sin(k*2.7),q=1.5
    stalk(g,[[x,-.16,z],[x*q,h,z*q]],.008,0x3a5a3f,0xa5a66d)
    const n=5,circle=(y,r,tone)=>Array.from({length:n},(_,i)=>g.dot(x*q+r*Math.sin(i*tau/n),y,z*q+r*Math.cos(i*tau/n),rgb(tone),give(y)*.62,.03))
    g.weave([circle(h,.007,0x5a2d20),circle(h+.02,.026,0x6d3a25),circle(h+.2,.026,0x8a4c2c),circle(h+.225,.006,0xb98a56)],true)
  }
  return g.build()
}

// A clock of light on a hollow stem. The wind takes its seeds one by one.
function seedhead(){
  const g=sprout(),h=.52,x=.03
  stalk(g,[[0,-.05,0],[-.008,.26,0],[x,h,0]],.0085,0x47684a,0xa4bb86)
  for(let k=0;k<4;k++)leaf(g,[0,.01,0],k*2.4+.5,.17,.03,.055,.05,0x2c5a45,0x6da876,2)
  const count=24
  for(let i=0;i<count;i++){
    const y=1-2*(i+.5)/count,r=Math.sqrt(1-y*y),a=i*2.4,d=.098,dx=r*Math.sin(a),dz=r*Math.cos(a)
    const w=.022,s=Math.cos(a),c=-Math.sin(a)
    const heart=g.dot(x,h+.01,0,rgb(0xbfae7a),give(h)*1.1,.2),tone=rgb(0xf3f4ff)
    // A hair with a little star of down on its end.
    const at=(u,v)=>g.dot(x+d*dx+u*s-v*y*dx,h+.01+d*y+v*r,d*dz+u*c-v*y*dz,tone,give(h+.1*y)*1.15,.55,.5)
    g.face(heart,at(-.0035,0),at(.0035,0))
    g.face(at(-w,-w*.55),at(w,-w*.55),at(0,w))
    g.face(at(-w,w*.55),at(0,-w),at(w,w*.55))
  }
  return g.build()
}

// Ivy climbs a bole. The mat is bent round a trunk of radius one, and is
// scaled to the one it grows on. Its leaves lap like tiles, small and pale at
// the growing tips and dark where they have hung longest.
function ivy(){
  const g=sprout(),count=40
  for(let i=0;i<count;i++){
    const t=(i+.5)/count,strand=i%3-1,y=t*2.6-.08+.05*Math.sin(i*4.1)
    const wander=.42*Math.sin(t*6.1+strand*1.9)+strand*.36*(1-.45*t)+.1*Math.sin(i*2.7),size=(.35-.13*t)*(.8+.4*Math.sin(i*1.9)**2)
    const out=1.04-.09*y,s=Math.sin(wander),c=Math.cos(wander),tilt=.75*Math.sin(i*3.7)
    // Five points to a leaf, and a fold along the rib. The mat is stretched
    // up the trunk, so each is laid down flatter.
    const at=(u,v,lift,tone)=>{
      const p=u*Math.cos(tilt)-v*Math.sin(tilt),q=u*Math.sin(tilt)+v*Math.cos(tilt)
      return g.dot((out+lift)*s+p*size*c,y+q*size*.46,(out+lift)*c-p*size*s,tone,.1*lift+.01,0,.4)
    }
    const age=1-t+.3*Math.sin(i*5.1),deep=mixed(0x4c8f63,0x143229,Math.min(1,Math.max(0,age))),pale=mixed(0x8ec787,0x2c6a50,Math.min(1,Math.max(0,age)))
    const heart=at(0,.1,.12,mixed(0xb9dc9c,0x5d9b77,Math.min(1,Math.max(0,age))))
    const rim=[[0,.42,.02,deep],[-.52,.4,.03,pale],[-.58,-.2,.05,pale],[-.2,-.3,.08,deep],[0,-.86,.17,pale],
      [.2,-.3,.08,deep],[.58,-.2,.05,pale],[.52,.4,.03,pale]].map(p=>at(...p))
    rim.forEach((a,k)=>g.face(a,rim[(k+1)%rim.length],heart))
  }
  return g.build()
}

// Things that hang from a bough on a thread. A paper lantern is lit from
// inside, a charm turns its glass moon and stars to the light. Both share a
// bough, so they are one shape, and the charm hangs a hand's breadth along.
function hanging(){
  const g=sprout(),n=9,cord=rgb(0x8d6b52),side=.34
  const thread=(x,length)=>g.face(g.dot(x-.004,.03,0,cord),g.dot(x+.004,.03,0,cord),g.dot(x+.004,-length,0,cord,give(length)),g.dot(x-.004,-length,0,cord,give(length)))
  thread(0,.52)
  const y=-.52,rows=[]
  for(let j=0;j<=4;j++){
    const t=j/4,r=.055+.115*Math.sin(Math.PI*(.08+.84*t)),h=y-.3*t
    rows.push(Array.from({length:2*n},(_,i)=>{
      // Bamboo ribs stand a little proud and darker than the paper.
      const a=i*tau/(2*n),rib=i%2?1:.74,q=r*(i%2?1:1.05)
      return g.dot(q*Math.sin(a),h,q*Math.cos(a),mixed(0xffd9a0,0xffffff,.4).multiplyScalar(rib),give(-h),(.34+.5*Math.sin(Math.PI*t))*rib,1)
    }))
  }
  g.weave(rows,true)
  for(const h of [y+.012,y-.3]){
    const hoop=(q,k)=>Array.from({length:n},(_,i)=>g.dot(q*Math.sin(i*tau/n),h-k,q*Math.cos(i*tau/n),rgb(0xc98a4b),give(-h),.05))
    g.weave([hoop(.06,0),hoop(.064,.02)],true)
  }
  for(let i=0;i<4;i++){
    const a=i*tau/4,s=Math.sin(a)*.012,c=Math.cos(a)*.012,red=rgb(0xd9587c)
    g.face(g.dot(s*.4,y-.31,c*.4,red,.75),g.dot(s-.006,y-.5,c,red,1.25),g.dot(s+.006,y-.5,c,red,1.25))
  }
  // A gilt crescent, thick in the middle, with a lit edge.
  thread(side,.3)
  const moon=[],m=9
  for(let i=0;i<=m;i++){
    const a=.75+(tau-1.5)*i/m,t=Math.sin(Math.PI*i/m),x=.1*Math.sin(a),z=.018*t,h=-.4+.1*Math.cos(a),k=.055*t
    const u=x*(1-k/.1),w=h+(-.4-h)*k/.1
    moon.push([g.dot(side+x,h,0,rgb(0xffe3ad),give(-h),.55),g.dot(side+(x+u)/2,(h+w)/2,z,rgb(0xe9b96a),give(-h),.12),
      g.dot(side+u,w,0,rgb(0xffd891),give(-h),.4),g.dot(side+(x+u)/2,(h+w)/2,-z,rgb(0xe9b96a),give(-h),.12)])
  }
  g.weave(moon,true)
  for(let k=0;k<3;k++){
    // Glass drops and a star swing under it, each on its own thread.
    const x=side+(k-1)*.07,h=-.62-.11*(k%2)-.05*k,size=k===1?.05:.03,tone=[0x8fd6ff,0xffe9a8,0xe79bff][k]
    g.face(g.dot(side+(k-1)*.05,-.49,0,rgb(0x9d8266),.55),g.dot(x-.002,h,0,rgb(0x9d8266),give(-h)),g.dot(x+.002,h,0,rgb(0x9d8266),give(-h)))
    if(k===1){
      const rim=Array.from({length:10},(_,i)=>{
        const a=i*tau/10,r=size*(i%2?.44:1)
        return g.dot(x+r*Math.sin(a),h+r*Math.cos(a),0,rgb(tone),give(-h)*1.3,.5)
      })
      const heart=g.dot(x,h,.014,rgb(tone),give(-h)*1.3,.9)
      for(let i=0;i<10;i++)g.face(rim[i],heart,rim[(i+1)%10])
    }else{
      const top=g.dot(x,h+size*1.5,0,rgb(0xffffff),give(-h),.3),foot=g.dot(x,h-size,0,rgb(tone),give(-h)*1.3,.6)
      const belt=[0,1,2,3].map(i=>g.dot(x+size*.55*Math.sin(i*tau/4),h,size*.55*Math.cos(i*tau/4),rgb(tone),give(-h)*1.2,.35))
      for(let i=0;i<4;i++){g.face(belt[i],belt[(i+1)%4],top);g.face(belt[(i+1)%4],belt[i],foot)}
    }
  }
  return g.build()
}

// A lighter raceme than the pearl drops, to hang between them and overlap.
// The oldest flowers at the top are open and violet. Down the stem they turn
// to rose, and end in pale buds that have still to open.
function tassel(){
  const g=sprout(),rows=21
  g.face(g.dot(-.006,.05,0,rgb(0x4c776b)),g.dot(.006,.05,0,rgb(0x4c776b)),g.dot(0,-.8,0,rgb(0x6b9a7c),give(.8)))
  for(let j=0;j<rows;j++){
    const t=(j+.5)/rows,y=-t,wide=.165*Math.sin(Math.PI*(.2+.8*t)**.7)**.8+.012,many=t>.86?1:t>.6?2:3
    for(let k=0;k<many;k++){
      const a=j*2.4+k*tau/many,s=Math.sin(a),c=Math.cos(a),q=wide*(.8+.3*Math.sin(j*3.1+k)),w=.04*(1-.45*t),hue=t+.16*Math.sin(j*5+k*2)
      const deep=mixed(0x44249c,0xa948c4,Math.min(1,Math.max(0,hue*1.3))),pale=mixed(0x8462e6,0xe58fdc,Math.min(1,Math.max(0,hue*1.15)))
      // Two petals to a flower, a banner that flares out and a lip below.
      const root=g.dot(.02*s,y+.02,.02*c,deep,give(t)),l=g.dot(q*s+w*c,y+.012,q*c-w*s,pale,give(t)+.02,.06),r=g.dot(q*s-w*c,y+.012,q*c+w*s,pale,give(t)+.02,.06)
      const lip=g.dot((q+.03)*s,y-.05,(q+.03)*c,mixed(0xb9a0ff,0xffc6e2,t),give(t)+.03,.12)
      g.face(root,l,lip);g.face(root,lip,r)
    }
  }
  return g.build()
}

// Somebody lives in the hollow knot of a tree. The eyes open when a friend
// is near, and blink.
function knot(){
  const g=sprout(true),n=13
  const ring=(r,z,tone,wave=0)=>Array.from({length:n},(_,i)=>{
    const a=i*tau/n,q=r*(1+wave*Math.sin(3*a+1))
    return g.dot(q*Math.sin(a),q*1.18*Math.cos(a),z,rgb(tone))
  })
  // The bark rolls out into a lip round the hollow. The bole is curved, so
  // the middle stands a little proud of it and the rim is well sunk in.
  g.weave([ring(1.4,-.5,0x2c1626,.07),ring(1.16,.1,0x6b3a48,.07),ring(.94,.16,0x8a5057,.05),ring(.76,.07,0x2a1220)],true)
  const last=ring(.76,.07,0x1a0b16),mid=g.dot(0,0,.06,rgb(0x07040c))
  for(let i=0;i<n;i++)g.face(last[(i+1)%n],last[i],mid)
  for(const u of [-1,1]){
    const eye=(r,tall,z,tone,dx=0,dy=0)=>{
      const x=u*.27+dx,y=.06+dy,rest=[x,y-.05,z],m=g.dot(x,y,z,rgb(tone),0,1.6,0,rest),rim=[]
      for(let i=0;i<8;i++){
        const a=i*tau/8,px=x+r*Math.sin(a),py=y+r*tall*Math.cos(a)
        rim.push(g.dot(px,py,z,rgb(tone),0,1.6,0,[px,y-.05-.02*Math.cos(a*2)*r,z]))
      }
      for(let i=0;i<8;i++)g.face(rim[(i+1)%8],rim[i],m)
    }
    eye(.21,1.15,.1,0xffd36b);eye(.1,1.5,.115,0x1a0a1c);eye(.04,1,.13,0xffffff,.05,.09)
  }
  return g.build()
}

// How each is made, how far off it keeps its full shape and how far off it
// can be seen at all. Most have a single shape and go to sleep sooner, as a
// second one would cost a draw for a handful of plants.
const kinds={bloom:{make:bloom,close:17,far:95},poppy:{make:poppy,close:19,far:110},fern:{make:fern,close:32,folds:true},
  mushroom:{make:mushroom,close:29},spire:{make:spire,close:38},reed:{make:reed,close:43},harebell:{make:harebell,close:28},
  moonflower:{make:moonflower,close:27,folds:true},seedhead:{make:seedhead,close:30},ivy:{make:ivy,close:32},
  tassel:{make:tassel,close:37},hanging:{make:hanging,close:55},knot:{make:knot,close:26,folds:true}}
export const flowerKinds=Object.keys(kinds)
const shapes=new Map()
export function shapeOf(kind,near=true){
  const key=kind+near
  if(!shapes.has(key))shapes.set(key,kinds[kind].make(near))
  return shapes.get(key)
}

// One material for all of them, and a second for the two that open. Light
// that falls on the far side of a petal shows through it.
const skins=[]
export function living(folds=false){
  if(skins[+folds])return skins[+folds]
  const m=skins[+folds]=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  m.customProgramCacheKey=()=>folds?'living, opens':'living'
  m.onBeforeCompile=shader=>{
    canopyLight(shader)
    windy(shader)
    lensFade(shader,.35,1.25)
    if(folds)shader.uniforms.glade=glade
    shader.vertexShader=`attribute vec3 sway;${folds?'attribute vec3 shut;uniform vec3 glade;':''}varying float gleam;\n`+stirSource+intoLeaf+shader.vertexShader
      .replace('#include <color_vertex>',`
        vColor=vec3(1.);
        #ifdef USE_INSTANCING_COLOR
          vColor=mix(vec3(1.),instanceColor.rgb,sway.z);
        #endif
        vColor*=color.rgb;
      `)
      .replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vec3 rootAt=instanceMatrix[3].xyz;
        float tall=length(instanceMatrix[1].xyz);
        gleam=sway.y;
        ${folds?`
          // A little of the opening differs from plant to plant.
          float shy=fract(dot(rootAt.xz,vec2(3.17,5.31)));
          float open=1.-smoothstep(2.2+1.3*shy,4.6+1.3*shy,distance(glade,rootAt));
          open=open*open*(3.-2.*open)*.94+.06;
          transformed=mix(shut,transformed,open);
          // Eyes are told from petals by their light. They blink.
          if(sway.y>1.4){
            open*=1.-smoothstep(.988,.996,sin(gale.x*.83+shy*40.));
            transformed=mix(shut,position,open);
            gleam=1.1*open;
          }
          gleam*=.35+.9*open;
        `:''}
        vec2 blown=breeze(rootAt.xz,.4*sway.x);
        transformed+=intoLeaf(instanceMatrix,(vec3(blown.x,0.,blown.y)*1.5+stir(rootAt,1.))*sway.x*tall);
      `)
    shader.fragmentShader='varying float gleam;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      #if NUM_DIR_LIGHTS > 0
        float through=max(0.,-dot(normal,directionalLights[0].direction));
        outgoingLight+=diffuseColor.rgb*directionalLights[0].color*(.2*through);
      #endif
      float hem=1.-abs(dot(normal,normalize(vViewPosition)));
      outgoingLight+=diffuseColor.rgb*vec3(.3,.3,.46)*(.35+.65*hem*hem);
      outgoingLight+=diffuseColor.rgb*gleam*1.25;
      #include <opaque_fragment>
    `)
  }
  return m
}

// The broad blades in the beds are one plain shape, stretched and leant. Give
// the large ones a taper, a rib with veins, a tip that bows over and a share
// in the wind. The same shape makes small petals too, which stay as they are.
let broad
function leafBlade(){
  if(broad)return broad
  const m=broad=new T.MeshLambertMaterial()
  m.customProgramCacheKey=()=>'leaf blades'
  m.onBeforeCompile=shader=>{
    localLights(shader);windy(shader);lensFade(shader,.7,2.3)
    shader.vertexShader='varying vec3 blade;\n'+stirSource+intoLeaf+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 rootAt=instanceMatrix[3].xyz;
      float tall=length(instanceMatrix[1].xyz),big=smoothstep(.1,.24,tall),t=.5+.5*position.y;
      blade=vec3(position.x,t,big);
      transformed.x*=1.+big*(.42-.84*t);
      transformed.z+=big*t*t*.3*tall/max(length(instanceMatrix[2].xyz),.01);
      vec2 blown=breeze(rootAt.xz,.5*t);
      transformed+=intoLeaf(instanceMatrix,(vec3(blown.x,0.,blown.y)*1.1+stir(rootAt,.8))*big*t*t*min(tall,.6));
    `)
    shader.fragmentShader='varying vec3 blade;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        float crisp=1.-smoothstep(.03,.12,fwidth(blade.y));
        float rib=1.-smoothstep(.03,.06+fwidth(blade.x),abs(blade.x));
        float vein=.5+.5*cos(62.*(blade.y-.22*abs(blade.x)));
        vec3 grown=diffuseColor.rgb*mix(.42,1.5,smoothstep(.05,.95,blade.y))*(1.-.24*vein*vein*crisp);
        grown=mix(grown,grown*1.3+vec3(.03,.055,.04),rib*(1.-.6*blade.y));
        diffuseColor.rgb=mix(diffuseColor.rgb,grown,blade.z);
      `)
      .replace('#include <opaque_fragment>',`
        #if NUM_DIR_LIGHTS > 0
          float through=max(0.,-dot(normal,directionalLights[0].direction));
          outgoingLight+=diffuseColor.rgb*directionalLights[0].color*(.17*through*blade.z*blade.y);
        #endif
        float hem=1.-min(1.,abs(dot(normal,normalize(vViewPosition))));
        outgoingLight+=diffuseColor.rgb*vec3(.55,.6,.85)*(blade.z*hem*hem*(.3+.7*blade.y));
        #include <opaque_fragment>
      `)
  }
  return m
}
export function leafBlades(scene){
  for(const o of scene.children)if(o.isInstancedMesh&&o.geometry===geo.leaf&&o.material.isMeshLambertMaterial){
    o.material=leafBlade();o.userData.sways=true
  }
}

// Plantings are noted as the garden is laid out and drawn together, a mesh to
// a kind. The scenery packer then keeps to what is in view. A city plants
// kinds of its own under its own name.
export function beds(parent,{table=kinds,place='Vesper'}={}){
  const lists=new Map(),dummy=new T.Object3D()
  function add(kind,x,y,z,size,turn=0,tint=0xffffff,pitch=0,roll=0,stretch=1){
    if(!lists.has(kind))lists.set(kind,[])
    dummy.position.set(x,y,z);dummy.rotation.set(pitch,turn,roll,'YXZ');dummy.scale.set(size,size*stretch,size)
    dummy.updateMatrix()
    lists.get(kind).push([dummy.matrix.clone(),rgb(tint)])
  }
  function build(){
    const drawn=[]
    for(const [kind,entries] of lists){
      const {close,far,folds,make}=table[kind]
      const m=new T.InstancedMesh(table===kinds?shapeOf(kind):make(),living(!!folds),entries.length)
      m.name=place+' · '+kind
      m.userData.detailPlan=[far&&(()=>shapeOf(kind,false)),close,far??close]
      m.userData.scattered=true
      entries.forEach(([matrix,c],i)=>{m.setMatrixAt(i,matrix);m.setColorAt(i,c)})
      m.receiveShadow=true
      // With the other foliage: after the solid things, before the ground.
      m.renderOrder=5
      parent.add(m);drawn.push(m)
    }
    lists.clear()
    return drawn
  }
  return {add,build,count:kind=>lists.get(kind)?.length??0}
}
