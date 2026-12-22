import * as T from 'three'
import {random,joint} from './art.js'
import {tau} from './motion.js'
import {globe,seaLevel} from './world.js'
import {harborMaterial,tile} from './harbor-atlas.js'
import {headland,hangingGardens} from './harbor-terraces.js'
import {masonry,polar,signalLights} from './harbor-mesh.js'

const night=0x343355,brass=0xe5a366,pearl=0xd9a998,gold=0xffc077,cream=0xffe0ac
const pi=Math.PI
// Longitude, orbital distance, harbour radius, quay elevation and skyline.
// Leave a channel for the outlying rocks, promenades and lanterns as well as
// the central quays. The two courts stand higher on the curve of the ocean
// to preserve their original silhouette beyond Brasswick and Pearlveil.
const capitals=[
  [-32,105,13.2,2.4,'beacon'],[-5,91,16.9,3.7,'belfry'],[22,104,14.3,6.2,'orrery'],
  [49,96,12.9,3.8,'beacon'],[82,174,16.3,9.17,'court'],[115,90,14.1,2.2,'belfry'],
  [145,108,17.2,4.8,'orrery'],[179,173,13.6,5.58,'court'],[211,109,15.7,6.4,'beacon']
]
function anchor([degree,d,r,h,landmark],far=false){
  const a=degree*pi/180
  const x=globe.x+Math.sin(a)*d,z=globe.z+Math.cos(a)*d
  const sea=seaLevel(x,z)
  // A horizontal masonry quay must clear the sea on its uphill side.
  const y=seaLevel(x-r*Math.sin(a),z-r*Math.cos(a))+h
  return {x,y,z,r,a,sea,far,landmark}
}

// Each island is built in local coordinates. Its front (+Z) faces the
// garden. We bake variations in the warm key light into the different faces.
function quarter(parent,material,lights,harbor,seed,updates,botanical,next){
  const {x:X,y:Y,z:Z,a,r,far,landmark}=harbor,heading=pi+a
  const root=joint(parent,X,Y,Z)
  root.rotation.y=heading
  const m=masonry(root,material,heading),rnd=random(51721+seed*61)
  const glow=(x,y,z,size,hue,energy)=>lights.add(
    X+x*Math.cos(heading)+z*Math.sin(heading),Y+y,
    Z-x*Math.sin(heading)+z*Math.cos(heading),size,hue,energy)
  const domeColor=[0xffedf4,0xb0fff2,0xffd5c1,0xd1e5ff][seed%4]

  const green=far?null:hangingGardens(root,botanical,seed)

  function villa(x,y,z,w,h,yaw){
    const d=w*(.69+rnd()*.24)
    const roofHue=[0xf9c8ff,0xdae5ff,0x96f9cf,0xff9390][Math.floor(rnd()*4)]
    const finish=Math.floor(4*rnd()),lift=w*(.36+rnd()*.34)
    const style=far?0:(finish+seed)%3
    m.block(x,y,z,w,h,d,yaw,tile.rose+finish,0xffffff,night,1.24)
    const ridge=m.roof(x,y+h,z,w*1.11,lift,d*1.2,yaw,roofHue,style)
    if(far){
      // A lamp at each door on the near side carries the town through the haze.
      if(Math.cos(yaw)>.5){
        const [gx,,gz]=polar(x,y,z,d*.56,yaw)
        glow(gx,y+h*.42,gz,2.2,0xffb066,1.05)
      }
      return
    }
    function at(u,v,s){
      return [x+Math.cos(yaw)*u+Math.sin(yaw)*s,y+v,z-Math.sin(yaw)*u+Math.cos(yaw)*s]
    }
    if(style===1){
      m.turn(x,ridge-.028,z,[[w*.058,0],[w*.056,w*.086],[0,w*.36]],5,0,brass,1.61)
      glow(x,ridge+w*.129,z,.92,cream,.34)
    }else{
      const q=polar(x,y+h,z,w*.31,yaw+1.51)
      m.block(...q,w*.115,w*.78,w*.121,yaw,tile.panel,0xffc2b7,brass)
      m.block(q[0],q[1]+w*.768,q[2],w*.161,w*.067,w*.163,yaw,0,brass,cream)
      // A recessed loft window and copper gable break the shingle pattern.
      const u=-w*.084,r=w*.162,lo=h+.248*lift,hi=h+.758*lift,peak=hi+.29*lift
      m.block(...at(u,lo,d*.298),r*1.9,hi-lo,d*.466,yaw,tile.lantern,0xffd380,brass,.93)
      m.block(...at(u,hi-.048,d*.322),r*2.09,.078,d*.456,yaw,0,brass,night)
      const left=at(u-r,hi,d*.531),right=at(u+r,hi,d*.531),top=at(u,peak,d*.531)
      m.face(left,right,top,null,0,0xe59e6c,.51,1.22)
      const back=at(u,peak,d*.083)
      m.face(left,top,back,at(u-r,hi,d*.083),0,0x473653)
      m.face(top,right,at(u+r,hi,d*.083),back,0,0x955266)
      glow(...at(u,hi-.181*lift,d*.517),r*2.16,gold,.52)
    }
    if(rnd()>.34){
      const [gx,,gz]=polar(x,y,z,d*.59,yaw)
      m.block(gx,y+h*.435,gz,w*.925,.13,d*.39,yaw,0,brass,0xffbc91)
      if(finish%2===0){
        // Striped cafe awnings cast a warm band over the promenade.
        const a=h*.432,b=a-.168*w
        for(const side of [-1,1]){
          const u=side*w*.429
          m.face(at(u,b-.016,d*.837),at(u,b-.015,d*.492),
            at(u,b-.115*w,d*.492),null,0,brass)
          m.face(at(u,b-.115*w,d*.492),at(u,b-.015,d*.492),
            at(u,b-.016,d*.837),null,0,brass)
        }
        m.block(...at(0,b-.027,d*.843),w*.923,.062,d*.037,yaw,0,brass,night)
        for(let i=0;i<9;i++){
          const l=(i/9-.5)*w*.912,r=l+w*.10134
          const p=at(l,b,d*.858),q=at(r,b,d*.858),hue=i%2?0xe68480:0xffd299
          m.face(p,q,at(r,a,d*.48),at(l,a,d*.48),0,hue,.82,1.29)
          m.face(p,at((l+r)*.5,b-w*.059,d*.858),q,null,0,hue,.66,.84)
        }
      }else{
        const [fx,,fz]=polar(x,y,z,d*.788,yaw)
        green.spill(fx,y+h*.482,fz,yaw,w*.578,h*.39)
      }
      glow(gx,y+h*.281,gz,w*.86,0xff9850,.33)
    }
  }

  function dome(x,y,z,r,h,n){
    // Broad eave, luminous drum, inlaid ribs and a copper finial.
    m.turn(x,y,z,[[r*.78,-.18],[r*1.07,0],[r*1.07,.13],[r,.2]],n,0,brass)
    m.turn(x,y+.2,z,[[r,0],[r*.935,h*.35],[r*.77,h*.64],[r*.49,h*.865],[r*.16,h],[0,h*1.01]],n,tile.dome,domeColor,1.51,2)
    m.turn(x,y+.2+h,z,[[r*.142,0],[r*.151,.237],[0,.274+r*.91]],6,0,brass,1.49)
    if(!far){
      m.turn(x,y+h+.349+r*.82,z,[[r*.075,0],[0,.24]],5,0,cream,2)
      glow(x,y+h+.442+r*.83,z,1.77,0xffb04e,.81)
    }
  }

  function tower(x,y,z,r,h,spire=false){
    if(far){
      // From beyond the curve, read groups of pale minarets, copper
      // cupolas and paired spires instead of rows of identical façades.
      const u=rnd(),chapel=!spire&&u<.43
      m.drum(x,y,z,r,h,6,chapel?tile.crown:tile.gallery,0xc8ccff,.96,2)
      if(chapel){
        m.turn(x,y+h,z,[[r*1.2,0],[r*1.05,r*.58],[r*.537,r*.92],[0,r*1.67]],6,tile.dome,domeColor,1.51,2)
      }else{
        m.turn(x,y+h,z,[[r*1.11,0],[r*.511,r*.98],[0,r*(1.87+u)]],6,tile.shingles,domeColor,1.32,2)
      }
      // A lamp at the tip of each lesser tower shows over the sea walls
      // of the two cities, where the doors below do not.
      if(!spire)glow(x,y+h+r*(chapel?1.67:1.87+u),z,1.7,0xffb04e,.8)
      return
    }
    const n=10
    m.drum(x,y,z,r,h*.669,n,tile.gallery,0xffecfe,1.11,2)
    m.turn(x,y+h*.669,z,[[r,0],[r*1.18,.22],[r*.878,.33]],n,0,pearl)
    m.drum(x,y+h*.669+.269,z,r*.897,h*.331-.216,n,tile.arcade,0xffdede,1.39)
    if(spire){
      m.turn(x,y+h,z,[[r*1.11,0],[r*.511,r*.98],[0,r*(1.87+rnd())]],n,tile.shingles,domeColor,1.32,2)
    }else dome(x,y+h,z,r,r*1.32,n)
    if(x+z>0)green.spill(x,y+h*.669+.29,z+r*1.21,-.11,r*1.66,h*.31)
    glow(x,y+h*.843,z+r*.98,r*1.75,0xff9645,.53)
  }
  // Inset, high-contrast pennants remain visible as the towers pass
  // in front of one another over the train's long sight lines.
  function pennant(x,y,z,hue){
    m.drum(x,y,z,.062,2.21,4,0,brass)
    m.turn(x,y+2.12,z,[[.04,0],[.159,.171],[0,.382]],5,0,gold,1.47)
    const p=[x,y+1.33,z],q=[x+.914,y+1.057,z+.24],s=[x+1.874,y+1.55,z-.087]
    const t=[x+.931,y+1.962,z+.24],u=[x,y+2.133,z]
    m.face(p,q,t,u,0,hue,.831,1.53)
    m.face(q,s,t,null,0,hue,.87,.96)
    m.face(p,u,t,q,0,hue,.81,.81)
    m.face(q,t,s,null,0,hue,.64,1.09)
    m.face([x,y+2.02,z+.014],[x+.931,y+1.862,z+.254],t,u,0,gold)
  }
  function observatory(x,y,z,width,h){
    const n=16
    m.drum(x,y,z,width,h,n,tile.arcade,0xffe8ea,1.52)
    m.turn(x,y+h,z,[[width,0],[width*1.16,.36],[width*1.16,.64],[width*.88,.76]],n,0,pearl)
    m.drum(x,y+h+.117,z,width*1.18,.105,n,0,cream,1.54)
    m.drum(x,y+h+.745,z,width*.87,1.169,n,tile.crown,0xfff5f3,1.34,2)
    dome(x,y+h+1.91,z,width*.93,width*.89,n)
    for(let i=-3;i<=3;i++){
      const p=i*tau/16
      const [u,,v]=polar(x,y,z,width*1.034,p)
      m.drum(u,y,v,.108,h,5,0,pearl,1.14)
      glow(u,y+h*.595,v,2.79,0xffbe74,.6)
      if(i%3===0)green.spill(...polar(x,y+h+.693,z,width*1.18,p),p,width*.613,1.69)
    }
  }
  function belfry(x,y,z,h){
    m.block(x,y,z,3.51,h,3.51,0,tile.gallery,0xffe6cb,brass,1.12)
    m.block(x,y+h-.051,z,4.18,.42,4.18,0,0,brass,brass)
    m.block(x,y+h+.365,z,3.81,3.77,3.81,0,tile.clock,0xffe6ce,night,1.67)
    m.block(x,y+h+4.07,z,4.38,.34,4.38,0,0,brass,night)
    m.drum(x,y+h+4.41,z,1.67,2.13,8,tile.arcade,0xffdbcb,1.63)
    for(const s of [-1,1]){
      m.drum(x+s*1.828,y+h+.37,z+1.873,.13,3.786,6,0,brass,1.23)
      m.turn(x+s*1.827,y+h+4.379,z+1.82,[[.246,0],[.143,1.14],[0,1.63]],5,0,gold)
      green.spill(x+s*1.474,y+h+.342,z+2.131,.083*s,1.127,1.693)
    }
    if(seed>3)dome(x,y+h+6.54,z,1.935,2.773,12)
    else{
      m.turn(x,y+h+6.54,z,[[2.27,0],[1.37,.89],[.63,2.71],[0,5.73]],8,tile.shingles,domeColor,1.43,2)
      pennant(x,y+h+11.526,z,0xb63254)
    }
    glow(x,y+h+2.23,z+2,4.49,0xff9853,.57)
  }
  function beacon(x,y,z,h){
    m.turn(x,y,z,[[2.19,0],[1.094,h]],12,tile.beacon,0xe2eaff,1.15,2)
    m.turn(x,y+h,z,[[1.173,0],[2.15,.71],[2.13,1.01],[1.15,1.09]],12,0,brass)
    m.drum(x,y+h+1.09,z,1.13,1.86,12,tile.lantern,0xffffef,2.85,2)
    for(let j=-3;j<=3;j++)m.drum(...polar(x,y+h+1.01,z,2,j*tau/12),.048,.66,4,0,night)
    m.drum(x,y+h+1.587,z,2.08,.081,12,0,gold)
    m.drum(x,y+h+2.816,z,1.19,.119,12,0,gold)
    m.turn(x,y+h+2.95,z,[[1.77,0],[.72,.76],[0,2.56]],12,tile.shingles,domeColor)
    glow(x,y+h+2.06,z+1.29,5.6,0xffbc71,1.32)
    const beam=beamOfLight(root,x,y+h+2,z)
    updates.push(t=>beam.rotation.y=t*.54+a*1.756)
  }
  function tree(x,y,z,scale){
    m.drum(x,y,z,.14*scale,1.23*scale,5,0,0x5b3646)
    green.canopy(x,y,z,scale)
  }

  headland(m,harbor,green,glow,seed)
  const lots=far?10:16
  for(let i=0;i<lots;i++){
    const p=(i+.5)*tau/lots
    const [x,,z]=polar(0,0,0,r*.79,p)
    if(!far&&Math.abs(Math.cos(p))<.25){
      // Leave the landing on both sides clear for the elevated line.
      if(Math.cos(p)<0)tower(x,0,z,1.12,4.67+1.12*rnd(),true)
      continue
    }
    const w=r*(tau/lots)*(.58+rnd()*.205)
    const h=(far?3.8:3.14)+rnd()*2.33
    if(!far&&rnd()<.26){
      tree(x,0,z,1.62)
      tree(x+Math.cos(p),0,z-Math.sin(p),1.21)
    }else villa(x,0,z,w,h,p)
  }
  const cx=r*(rnd()-.5)*.192,cz=-r*.103
  const level=far?2.02+rnd()*4.11:2.27+rnd()*2.74+(seed%4===0?1.99:0)
  m.platform(cx,0,cz,r*.584,level,far?11:20,0xffdcea,0x795378,tile.gallery)
  if(!far){
    m.drum(cx,level-.364,cz,r*.59,.171,20,0,cream,1.63)
    m.drum(cx,level-.146,cz,r*.61,.152,20,0,brass)
    for(let i=0;i<20;i++){
      const p=i*tau/20
      const [x,,z]=polar(cx,level,cz,r*.574,p)
      m.turn(x,level,z,[[.11,0],[.143,.613],[0,.811]],5,0,cream,1.66)
      if(Math.cos(p)>0){
        glow(x,level+.51,z,1.61,gold,.96)
        if(i%2)green.spill(...polar(cx,level+.06,cz,r*.621,p),p,r*.129,1.92)
      }
    }
  }
  if(far){
    for(let i=0;i<6;i++){
      const [x,,z]=polar(cx,level,cz,r*.39,i*tau/6)
      tower(x,level,z,1.04+rnd()*.63,2.93+6.08*rnd())
    }
    const h=6.439+rnd()*8.25
    if(seed%3===1){
      const w=r*.174
      m.drum(cx,level,cz,w,h,10,tile.gallery,0xeaddff,1.26,2)
      dome(cx,level+h,cz,w,w*.838,10)
    }else if(seed%3===0){
      const w=r*.231
      m.block(cx,level,cz,w,h*.84,w,0,tile.gallery,0xdedcff,night)
      for(const s of [-1,1])tower(cx+s*w*.501,level,cz,w*.325,h+2.73,true)
      m.turn(cx,level+h*.84,cz,[[w*.734,0],[w*.511,w*.63],[0,w*1.143]],8,tile.dome,domeColor,1.32,2)
    }else tower(cx,level,cz,r*.146,h*1.129,true)
  }else{
    for(let i=0;i<7;i++){
      const p=(i+.26)*tau/7
      const [x,,z]=polar(cx,level,cz,r*.438,p)
      const h=3.537+rnd()*5.607-Math.cos(p)*1.69
      if(i===0||i===5)villa(x,level,z,3.28,h,p)
      else if(i===6)tree(x,level,z,1.71)
      else tower(x,level,z,1.179+rnd()*.64,h,(i+seed)%3===1)
    }
    if(seed%2===0)pennant(...polar(cx,level,cz,r*.578,-1.49),0xeda868)
    if(landmark==='beacon')beacon(cx,level,cz,seed===8?13.05:10.46)
    else if(landmark==='belfry')belfry(cx,level,cz,6.46)
    else{
      const w=r*.229
      m.platform(cx,level,cz,w*1.24,2.04,16,0xfde3d2,0x754a5b,tile.crown)
      observatory(cx,level+2.04,cz,w,4.8)
      if(landmark==='orrery')orrery(root,cx,level+11.99+w*1.69,cz,updates,material)
    }
  }
  root.name='Harbor · '+(far?'far city':landmark)
  if(next)viaduct(root,material,lights,harbor,next,seed+1,updates,m,green)
  m.flush('Waterfront')
  green?.flush()
  return root
}

// A viaduct links the piers, with a continuous masonry soffit rather than
// intersecting cylinders. The underside can be seen from the beach.
function viaduct(parent,material,lights,from,to,plan,updates,city,green){
  const far=from.far
  const dx=to.x-from.x,dz=to.z-from.z,len=Math.hypot(dx,dz)
  const a=-Math.atan2(dz,dx),u=dx/len,w=dz/len
  const x0=from.r*.84,x1=len-to.r*.84
  if(x1-x0<3)return
  const root=new T.Group()
  root.position.y=-from.y
  root.rotation.y=a-parent.rotation.y
  const m=city.branch(root,a)
  const spans=Math.max(2,Math.round((x1-x0)/(far?11:7.8)))
  const step=(x1-x0)/spans,r=step*.46
  const deck=x=>T.MathUtils.lerp(from.y,to.y,x/len)+(far?3.24:4.38)
  const width=far?.61:1.091
  function buttress(i){
    const x=x0+i*step,y=deck(x)
    const xp=from.x+x*u,zp=from.z+x*w
    const foot=seaLevel(xp,zp)-2.1,wide=step*.16
    m.block(x,foot,0,wide,y-foot,width*2.28,0,tile.panel,0xa79acd,0x704859)
    m.block(x,y-.86,0,wide*1.28,.441,width*2.66,0,0,pearl,brass)
    if(!far){
      // A stepped, flared foot meets the water. The outer parapet carries
      // the gas lamps to leave the center clear for passing carriages.
      const a=width*1.14
      m.turn(x,foot,0,[[a*1.49,0],[a*1.54,2.48],[a*1.46,2.65],[a*.93,3.39]],8,tile.panel,0xdfcfdf)
      m.drum(x,foot+2.54,0,a*1.54,.134,8,0,brass)
      m.block(x,y-1.17,0,wide*1.137,.254,width*2.472,0,0,0x8c596b,brass)
      const inset=y-1.152-(foot+3.047),front=-width*1.147
      if(inset>.98){
        const rise=(foot+3.021+y-1.152)*.5
        const loft=Math.min(1.35,inset*.29),radius=wide*.257
        m.face([x+radius,rise,front],[x,rise-loft,front],[x-radius,rise,front],[x,rise+loft,front],0,brass,.52,1.61)
        m.face([x+radius*.56,rise,front-.006],[x,rise-loft*.66,front-.006],
          [x-radius*.56,rise,front-.006],[x,rise+loft*.66,front-.006],0,cream,1.48,2)
      }
      const post=-width-.075
      m.block(x,y+.192,post,.403,.284,.341,0,0,night,brass)
      m.drum(x,y+.384,post,.084,.623,6,0,brass)
      m.drum(x,y+.858,post,.213,.122,8,0,brass)
      m.turn(x,y+.924,post,[[.189,0],[.215,.337],[0,.52]],6,0,cream,2.3)
      lights.add(xp-w*post,y+1.09,zp+u*post,2.17,gold,.938)
      if(i%4!==1){
        const p=new T.Vector3(x,y+.31,-width*1.39).applyMatrix4(root.matrix)
        green.spill(p.x,p.y,p.z,pi+root.rotation.y,1.585+(i%3)*.441,1.3+(i%4)*.492)
      }
    }
  }
  function contour(i,x){
    const angle=i*pi/(far?5:8),offset=x-r*Math.cos(angle)
    const top=deck(offset)
    return [offset,top,top-.35-r*.93*(1-Math.sin(angle))]
  }
  for(let i=0;i<=spans;i++)buttress(i)
  for(let i=0;i<spans;i++){
    const center=x0+step*(i+.5),height=deck(center)
    let last=contour(0,center)
    for(let k=1;k<=(far?5:8);k++){
      const next=contour(k,center)
      const [s,y0,b]=last,[t,y1,d]=next
      const a=[s,b,width],e=[s,b,-width],p=[t,d,width],q=[t,d,-width]
      const ashlar=k%2?0x9f869d:0xb59ca9
      m.face(a,p,[t,y1,width],[s,y0,width],0,ashlar,.48,1.36)
      m.face(q,e,[s,y0,-width],[t,y1,-width],0,ashlar,.52,1.14)
      m.face(e,q,p,a,0,0x4e3858)
      if(!far){
        // A fine golden line follows the stonework under the arches.
        for(const z of [-width-.013,width+.013]){
          const [l,h,g,f]=z>0?[s,t,b,d]:[t,s,d,b]
          m.face([l,g,z],[h,f,z],[h,f+.094,z],[l,g+.094,z],0,brass,1.47)
        }
      }
      last=next
    }
    // Match the deck slope over each span, even on the far side of the globe.
    const left=center-step*.5,right=center+step*.5,rail=width+.12
    for(const sign of [-1,1]){
      const [s,t]=sign>0?[left,right]:[right,left],z=sign*rail
      m.face([s,deck(s)-.126,z],[t,deck(t)-.126,z],[t,deck(t)+.311,z],[s,deck(s)+.311,z],0,0xc59b96)
      m.face([s,deck(s)-.126,sign*width],[t,deck(t)-.126,sign*width],
        [t,deck(t)-.126,z],[s,deck(s)-.126,z],0,night)
      m.face([s,deck(s)+.311,z],[t,deck(t)+.311,z],[t,deck(t)+.42,z],[s,deck(s)+.42,z],0,gold,1.84)
    }
    m.face([left,deck(left)+.42,rail],[right,deck(right)+.42,rail],
      [right,deck(right)+.42,-rail],[left,deck(left)+.42,-rail],0,0x98677a)
    if(!far){
      const z=-width-.039
      m.face([center+.136,height-.566,z],[center-.136,height-.566,z],
        [center-.302,height-.052,z],[center+.302,height-.052,z],0,brass,.81,1.76)
      lights.add(from.x+center*u,height+.42,from.z+center*w,1.02,0xffbd74,.65)
    }
  }

  if(!far&&plan%3===1&&x1-x0>11){
    parent.add(root)
    tram(root,material,updates,plan,x0+2.61,x1-2.61,deck)
  }
}

// The little funiculars slow to a stop at each quay. Both the position
// and pitch are derived from the span, so they sit directly on its rails.
function tram(parent,material,updates,plan,from,to,deck){
  const root=joint(parent),m=masonry(root,material)
  const enamel=plan===4?0x12556a:0x772348
  for(const s of [-1,1])m.block(0,-.017,s*.561,4.46,.122,.154,0,0,brass,night)
  m.block(0,.049,0,4.84,.187,1.46,0,0,night,brass)
  m.block(0,.218,0,4.61,.456,1.56,0,0,enamel,brass)
  m.block(0,.667,0,4.66,.083,1.593,0,0,brass,brass)
  for(let i=0;i<4;i++)m.block((i-1.5)*1.117,.749,0,1.117,.857,1.53,0,tile.lantern,0xffd7ac,brass,1.62)
  m.block(0,1.593,0,4.938,.164,1.931,0,0,brass,night)
  m.roof(0,1.744,0,4.79,.438,1.81,0,0x8bc4cd)
  m.turn(.82,2.108,0,[[.244,0],[.157,.44],[.225,.491],[.001,.523]],6,0,brass)
  for(const x of [-2.381,2.381])m.turn(x,.43,0,[[.102,0],[.154,.182],[0,.245]],6,0,cream,2.14)
  m.flush('Twilight funicular')
  root.rotation.z=Math.atan2(deck(to)-deck(from),to-from)
  updates.push(t=>{
    const k=.5-.5*Math.cos(t*.278+plan*1.35)
    const x=T.MathUtils.lerp(from,to,k*k*(3-2*k))
    root.position.set(x,deck(x)+.421,0)
  })
}

// Thin copper rings pass one another above the observatory. The motion is
// slow enough that their silhouette reads cleanly even from the garden.
function orrery(root,x,y,z,updates,material){
  const g=joint(root,x,y,z),m=masonry(g,material)
  for(let j=0;j<3;j++){
    const radius=2.61-j*.37
    const point=(a,r)=>{
      const dx=r*Math.cos(a),dy=r*Math.sin(a),tilt=(j-1)*.92
      return [dx*Math.cos(tilt),dy,dx*Math.sin(tilt)]
    }
    for(let k=0;k<36;k++){
      const a=k*tau/36,b=(k+1)*tau/36
      const p=point(a,radius),q=point(b,radius),r=point(b,radius-.086),s=point(a,radius-.086)
      m.face(p,q,r,s,0,gold,2.14);m.face(s,r,q,p,0,gold,1.9)
    }
    m.turn(...point(j*pi*.79,radius),[[.08,-.219],[.236,0],[0,.262]],6,0,cream,2)
  }
  m.turn(0,0,0,[[.1,-.57],[.576,0],[0,.57]],8,0,0xffbd84,2.49)
  m.flush('Solar model')
  updates.push(t=>g.rotation.set(.245*Math.cos(.451*t),.35*t+x,.65))
}

let beamMaterial,beamGeometry
export function beamOfLight(parent,x,y,z){
  beamGeometry??=new T.CylinderGeometry(.42,3.82,27,22,1,true).translate(0,-13.5,0).rotateX(-Math.PI/2)
  beamMaterial??=new T.ShaderMaterial({
    depthWrite:false,transparent:true,blending:T.AdditiveBlending,
    vertexShader:`
      varying float glow;
      varying float strength;
      void main(){
        vec4 point=modelViewMatrix*vec4(position,1.);
        glow=max(0.,dot(normalize(normalMatrix*normal),normalize(-point.xyz)));
        strength=uv.y*(1.-smoothstep(74.,166.,length(point.xyz)));
        gl_Position=projectionMatrix*point;
      }`,
    fragmentShader:`
      varying float glow;
      varying float strength;
      void main(){
        gl_FragColor=vec4(1.,.569,.265,.316*glow*glow*strength*strength);
        #include <colorspace_fragment>
      }`
  })
  const beam=new T.Mesh(beamGeometry,beamMaterial)
  beam.position.set(x,y,z)
  parent.add(beam)
  return beam
}

function liner(parent,material,updates,polarAngle,radius,altitude,hue,speed){
  // A ribbed silk sky packet follows the shipping lane between two cities.
  const g=joint(parent),hull=masonry(g,material)
  const red=speed>0?0xb84059:0x26768c
  // Stitch the silk panels along the keel, shading the lower half deep
  // indigo and picking out the two suspension straps with copper.
  const stations=[[.068,-5.72],[.854,-4.68],[1.568,-3.47],[1.889,-2.29],
    [1.919,-2.13],[2.147,.27],[2.094,2.18],[2.083,2.34],[1.557,3.86],[.85,4.74],[0,5.011]]
  function rib([r,z],a){return [r*Math.sin(a),-r*Math.cos(a),z]}
  for(let i=0;i<16;i++){
    const a=i*tau/16,b=(i+1)*tau/16,u=(i%4)*.25
    const k=1.52-.76*Math.cos((a+b)*.5)
    for(let j=1;j<stations.length;j++){
      const low=stations[j-1],high=stations[j],strap=j===4||j===7
      hull.face(rib(low,a),rib(low,b),rib(high,b),high[0]?rib(high,a):null,
        strap?0:tile.dome,strap?brass:hue,k,k,u,u+.25,(low[1]+5.72)/10.731,(high[1]+5.72)/10.731)
    }
  }
  function double(points,hue){
    hull.face(...points,0,hue,.59,1.39)
    hull.face(...points.reverse(),0,hue,.59,1.39)
  }
  for(const side of [-1,1]){
    // Enamel swallowtail fins and the curved prow of the passenger cabin.
    const a=[0,.23*side,-5.33],b=[0,2.39*side,-6.376],c=[0,2.15*side,-4.98],d=[0,1.51*side,-3.19]
    double([a,b,c,d],red)
    double([b,[0,2.491*side,-6.476],[0,2.264*side,-4.913],c],gold)
    double([a,[2.3*side,.186,-5.972],[2.67*side,.161,-4.75],[0,0,-2.17]],red)
    const p=[-.78,-3.33,side*2.511],q=[.78,-3.33,side*2.511]
    double([p,q,[.49,-3.854,side*1.629],[-.49,-3.854,side*1.629]],0x795065)
    double([[.77*side,-3.31,2.51],[.77*side,-3.31,-2.51],
      [.49*side,-3.854,-1.634],[.49*side,-3.854,1.634]],red)
    for(const z of [-1.989,1.989])hull.drum(side*.638,-2.51,z,.052,1.352,5,0,brass)
    for(const z of [-1.121,0,1.121])hull.drum(side*.705,-3.39,z,.051,.942,5,0,brass)
    hull.block(0,-3.146,side*2.487,.226,.128,.349,0,0,red,brass)
    hull.turn(0,-3.104,side*2.72,[[.15,0],[.26,.28],[0,.42]],6,0,cream,3)
  }
  hull.block(0,-3.42,0,1.39,1.01,4.92,0,tile.lantern,0xffe1ae,brass,2)
  hull.block(0,-3.484,0,1.56,.147,5.11,0,0,brass,night)
  hull.block(0,-2.54,0,1.62,.212,5.173,0,0,brass,brass)
  hull.block(0,-3.921,0,.977,.092,3.27,0,0,brass,night)
  hull.turn(0,-4.236,0,[[.14,0],[.27,.309],[0,.412]],6,0,cream,2.4)
  hull.turn(0,-.186,5,[[.09,0],[.197,.184],[0,.381]],6,0,cream,2.4)
  hull.flush('Silk packet')
  const rotor=joint(g,0,0,-6.66),prop=masonry(rotor,material)
  prop.block(0,-.108,.56,.214,.216,1.293,0,0,brass,gold)
  for(let j=0;j<3;j++){
    const a=j*tau/3
    const point=(r,p)=>[Math.cos(p)*r,Math.sin(p)*r,0]
    const blade=[point(.11,a),point(1.03,a-.26),point(1.26,a-.07),point(.9,a+.13)]
    prop.face(...blade,0,brass)
    prop.face(...blade.reverse(),0,brass)
  }
  prop.flush('Brass propeller')
  updates.push(t=>{
    rotor.rotation.z=-3.04*t
    const a=polarAngle+t*speed
    g.position.set(globe.x+radius*Math.sin(a),altitude+.73*Math.sin(t*.36+a),globe.z+radius*Math.cos(a))
    g.rotation.set(.049*Math.sin(t*.48),a+Math.sign(speed)*pi/2,.083*Math.sin(t*.253),'YXZ')
  })
}

export function archipelago(scene,updates,leaves){
  const group=joint(scene),signals=signalLights(group,updates)
  group.name='The outer harbors'
  const material=harborMaterial()
  const botanical=new T.MeshBasicMaterial({map:leaves,alphaTest:.375,alphaToCoverage:true,side:T.DoubleSide,vertexColors:true})
  const near=capitals.map(c=>anchor(c))
  const far=[],rand=random(1071)
  for(let i=0;i<14;i++){
    const degree=-39+i*20+(rand()-.5)*6
    const behind=Math.abs(degree-82)<14||Math.abs(degree-179)<14
    // Stagger the next row so the two courts read against open water.
    const bearing=behind?(degree<120?93:189):degree
    far.push(anchor([bearing,behind?198+rand()*9:152+rand()*33,11+rand()*9,1.63+rand()*4.37,'far'],true))
  }
  const cities=[...near,...far]
  near.forEach((place,i)=>quarter(group,material,signals,place,i,updates,botanical,
    [3,4,6,7].includes(i)?null:near[i+1]))
  far.forEach((place,i)=>quarter(group,material,signals,place,i+near.length,updates,botanical,i%3===2?null:far[i+1]))
  liner(group,material,updates,.84,85,30.8,0xffb8ed,.017)
  liner(group,material,updates,3.04,119,29.1,0xffce88,-.023)
  signals.flush()
  return cities
}
