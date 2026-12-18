import * as T from 'three'
import {random} from './art.js'
import {tau} from './motion.js'
import {polar} from './harbor-mesh.js'
import {tile} from './harbor-atlas.js'
import {seaLevel} from './world.js'

const dark=0x372845,copper=0xd88d55,brass=0xe3a160,light=0xffd799,stone=0xffd8ba

// All the off-shore foliage reuses the garden's leaf and wisteria texture.
// Group the intersecting sprays by harbor to keep off-camera islands cheap.
export function hangingGardens(parent,material,seed){
  const pos=[],colors=[],uv=[],indices=[],rand=random(361*seed+839)
  function spray(id,x,y,z,w,h,a,hue,shade=1,lean=0){
    const c=new T.Color(hue)
    const dx=Math.cos(a)*w*.5,dz=-Math.sin(a)*w*.5
    const u=(id%2)*.5,v=id<2?.5:0
    const j=pos.length/3
    for(const side of [-1,1]){
      for(const s of [-1,1]){
        const edge=side>0?1:0
        pos.push(x+dx*s+Math.sin(a)*lean*edge,y+edge*h,z+dz*s+Math.cos(a)*lean*edge)
        const k=shade*(side>0?1.1:.57)
        colors.push(c.r*k,c.g*k,c.b*k)
        uv.push(u+(s<0?.012:.488),v+(side<0?.012:.488))
      }
    }
    indices.push(j,j+1,j+2,j+2,j+1,j+3)
  }
  function spill(x,y,z,a,width,h){
    const hue=rand()<.41?0xff9bdb:0xe5c6ff
    spray(1,x,y-h*.192,z,width*1.67,h*.38,a,0x9da9d9,.68,-.28)
    const dx=.192*Math.sin(a),dz=.192*Math.cos(a)
    spray(0,x+dx,y-h,z+dz,width*1.41,h,a+.078,hue,1.81,-.172)
    if(rand()<.76)spray(0,x+dx+width*.298*Math.cos(a),y-h*.76,z+dz-width*.298*Math.sin(a),width*1.17,h*.76,a-.41,hue,1.78,-.124)
  }
  function pot(x,y,z,a,w){
    spray(1,x,y,z,w*1.29,w*.68,a,0x97bfea,.71,.26)
    spray(rand()>.37?2:3,x,y,z,w,w*.82,a+.44,0xffccf8,1.23,.16)
  }
  function canopy(x,y,z,k){
    const color=rand()<.4?0xffb4ed:0xdbc3ff
    for(let i=0;i<9;i++){
      const a=i*2.39,p=polar(x,y,z,(i===0?0:.84)*k,a)
      const w=k*(1.24+.86*rand()),h=k*(.9+rand()*.96)
      const H=y+(i===0?1.19:.44+rand()*.53)*k
      spray(1,p[0],H,p[2],w,h,a,0xb3bbec,.83,.44)
      if(i%3!==0)spray(0,p[0],H-.319*k,p[2],w*1.22,h*1.195,a-.36,color,1.74,-.34)
    }
  }
  function flush(){
    if(!indices.length||!material)return
    const geom=new T.BufferGeometry()
    geom.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geom.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geom.setIndex(indices)
    pos.length=colors.length=uv.length=indices.length=0
    const mesh=new T.Mesh(geom,material)
    mesh.name='Wisteria and terrace gardens'
    parent.add(mesh)
  }
  return {spill,pot,canopy,flush}
}

// Calculate the actual waterline on each side of a settlement, since a
// single quay can span several metres of the planet's curvature.
function localTide(city,x,z){
  const s=Math.sin(city.a),c=Math.cos(city.a)
  return seaLevel(city.x-x*c-z*s,city.z+x*s-z*c)-city.y
}

export function headland(m,city,green,glow,seed){
  const {r,far}=city
  const rand=random(seed*911+5936)
  const n=far?13:29,levels=[]
  for(let i=0;i<n;i++){
    const a=i*tau/n,shape=.94+.061*Math.sin(a*3+seed)+.046*Math.cos(a*7)
    const pier=r*(.037+shape+.047*rand())
    const out=pier*(1.08+rand()*.23)
    const rocks=polar(0,0,0,out,a+(.5-rand())*.07)
    const water=localTide(city,rocks[0],rocks[2])
    rocks[1]=water+rand()*1.17-.13
    const head=polar(0,-.433-.31*rand(),0,pier,a)
    const drop=Math.max(.17,head[1]-rocks[1])
    const shelf=polar(0,head[1]-(.27+.38*rand())*drop,0,
      pier*(.981+.126*rand()),a+.056*(.5-rand()))
    const deck=polar(0,-.218,0,pier+.167,a)
    const edge=[deck[0],0,deck[2]]
    levels.push([polar(0,water-5,0,out+1.78,a),rocks,shelf,head,deck,edge])
    if(far||Math.cos(a)<-.44)continue
    if(rand()>.21)green.spill(edge[0],.27,edge[2],a,1.51+rand()*1.87,1.26+rand()*2.81)
    green.pot(edge[0],-.24,edge[2],a,1.19+rand()*.98)
    if(i%2){
      const [x,,z]=polar(0,0,0,pier-.058,a)
      m.drum(x,0,z,.071,.663,4,0,dark)
      m.turn(x,.61,z,[[.132,0],[.157,.281],[0,.385]],5,0,light,1.87)
      glow(x,.81,z,1.45,0xffb560,.96)
    }
    if(rand()>.24){
      const [x,,z]=polar(0,0,0,pier*(1.09+rand()*.18),a-.11)
      const ht=-water*(.28+rand()*.62)
      outcrop(m,green,x,localTide(city,x,z),z,1.08+rand()*1.473,ht,rand)
    }
  }
  for(let i=0;i<n;i++){
    const a=levels[i],b=levels[(i+1)%n],shade=.75+rand()*.36
    for(let j=0;j<3;j++){
      const [k,h]=[[.52,.74],[.76,1.32],[1.28,.89]][j]
      m.face(a[j],b[j],b[j+1],a[j+1],tile.cliffs,0xf3f0ff,shade*k,shade*h,i%2,1-i%2)
    }
    m.face(a[3],b[3],b[4],a[4],tile.panel,0xe1b5bc,.67,.92)
    m.face(a[4],b[4],b[5],a[5],0,copper,.86,1.51)
    m.face(a[5],b[5],[0,0,0],null,0,0x7e5c71,1,.48)
  }
  if(!far)marina(m,green,glow,city,seed)
}

function outcrop(m,green,x,y,z,w,h,rand){
  const n=7,foot=[],ledge=[]
  for(let i=0;i<n;i++){
    const a=i*tau/n
    foot.push(polar(x,y-1.34,z,w*(1.09+rand()*.43),a))
    ledge.push(polar(x-w*.13,y+h*(.63+.35*rand()),z-w*.37,w*(.47+rand()*.36),a))
  }
  for(let i=0;i<n;i++){
    const j=(i+1)%n
    m.face(foot[i],foot[j],ledge[j],ledge[i],tile.cliffs,0xffdbff,.53,.79+.68*rand(),i%2,1-i%2)
    m.face(ledge[i],ledge[j],[x,y+h,z-w*.22],null,0,0x465368,.47,1.33)
  }
  green.pot(x,y+h*.687,z,rand()-.5,w*.945)
}

function marina(m,green,glow,city,seed){
  const r=city.r,a=.43*Math.cos(seed*4.28)
  const sin=Math.sin(a),cos=Math.cos(a)
  const point=(u,h,d)=>[u*cos+d*sin,h,d*cos-u*sin]
  const block=(u,h,d,w,height,depth,id,hue,top,power)=>m.block(...point(u,h,d),w,height,depth,a,id,hue,top,power)
  // A promenade cuts into the rocks, then descends to an arcaded landing.
  const facade=r*1.196,wharf=facade+2.07
  const [x,,z]=point(0,0,wharf)
  const y=localTide(city,x,z)+.73
  const left=-r*.581,end=r*.504
  const steps=Math.max(4,Math.ceil(-y/.357)),run=.318*steps
  const along=left+run,span=end-along
  block((left+end)*.5,y-.594,wharf-1.75,end-left,.59,3.93,tile.panel,stone,0xb3715e)
  block((left+end)*.5,y-.24,wharf+.17,end-left,.113,.179,0,brass,light)
  block((along+end)*.5,y-.11,facade-3.11,span,Math.max(.71,-y+.252),6.23,tile.quay,0xfffbf4,0x946676)
  // Capped arches and ornate lanterns set into the seaward side.
  const bays=Math.max(3,Math.round(span/2.49))
  const b=span/bays
  for(let i=0;i<bays;i++){
    const u=along+i*b,d=facade+.039
    const id=i===Math.floor(bays*.5)?tile.arcade:tile.quay
    m.face(point(u,y,d),point(u+b,y,d),point(u+b,.01,d),point(u,.01,d),id,0xfff4dd,.93,1.25)
    block(u,y,d+.092,.196,.214-y,.279,0,0xbe8892,brass)
    if(y<-2.1){
      block(u,y*.46,d+.102,.31,.093,.349,0,brass,light)
      block(u,y,d+.102,.29,.26,.333,0,0x644351,brass)
    }
    m.drum(...point(u,.188,d+.187),.058,.637,4,0,dark)
    green.pot(...point(u+b*.5,.13,d),a,b*.638)
    if(i%2)green.spill(...point(u,.24,d+.226),a,1.371,.69-y*.34)
    else glow(...point(u+b*.5,y*.439,d+.27),b*1.16,0xff9740,.387)
  }
  m.drum(...point(end,.188,facade+.226),.058,.637,4,0,dark)
  block((along+end)*.5,.148,facade+.077,span+.14,.136,.46,0,brass,light)
  block((along+end)*.5,.788,facade+.226,span+.11,.069,.086,0,brass,light)
  block((along+end)*.5,-.223,facade+.11,span+.29,.096,.44,0,0x734345,brass)
  // A visible flight of stone steps, each tread joining the one below it.
  block(left-.45,y-.091,facade-2.17,.92,-y+.092,7.086,tile.cliffs,0xe2ccdc,stone)
  green.spill(...point(left-.479,.132,facade+1.454),a,1.21,1.01-y*.39)
  const incline=facade+1.361
  function rail(height,depth,width,hue){
    m.face(point(left,height,depth),point(along,y+height,depth),point(along,y+height+width,depth),
      point(left,height+width,depth),0,hue,.59,1.31)
  }
  rail(-.458,incline,.268,0x58364c)
  rail(-.238,incline+.01,.083,brass)
  rail(.684,incline+.01,.086,brass)
  for(let i=0;i<steps;i++){
    const u=left+i*.318,top=y*i/steps
    const v=u+.159
    block(v,y-.079,facade+.78,.319,top-y+.084,1.238,tile.panel,0xffe6da,stone)
    if(i%3===0||i===steps-1){
      const foot=top+.452/steps*y
      m.drum(...point(v,foot-.119,incline),.052,.899,4,0,dark)
      m.turn(...point(v,foot+.718,incline),[[.088,0],[.106,.16],[0,.291]],5,0,light,1.54)
      glow(...point(v,foot+.883,incline),1.07,0xff9e51,.66)
    }
  }
  // Return the sloping rail into the landing on both levels.
  for(const [u,h] of [[left,0],[along,y]]){
    m.drum(...point(u,h-.166,incline),.077,1.016,6,0,dark)
    m.drum(...point(u,h+.724,incline),.116,.105,6,0,brass)
    block(u,h-.138,facade+.824,.176,.224,1.219,0,dark,brass)
  }
  for(let i=0;i<=7;i++){
    const u=left+(end-left)*i/7
    m.drum(...point(u,y-2.74,wharf+.19),.121,3.296,6,0,dark)
    m.drum(...point(u,y+.319,wharf+.19),.155,.129,6,0,copper)
  }
  // A shallow skiff tied to the landing, with a folded orange sail.
  const boat=wharf+1.461,center=end*.54
  const [bx,,bz]=point(center,0,boat)
  const line=localTide(city,bx,bz)
  const radius=2.03
  for(const side of [-1,1]){
    const endU=center+side*radius
    const A=point(endU,line+.719,boat),B=point(center,line+.523,boat+.729)
    const C=point(center,line-.22,boat+.31),D=point(endU-side*.659,line-.17,boat)
    const E=point(center,line+.523,boat-.716)
    const front=side<0?[D,C,B,A]:[C,D,A,B]
    m.face(...front,0,0x874956)
    m.face(A,...(side<0?[B,E]:[E,B]),null,0,0xaa794e)
    const mast=point(center,line+2.971,boat)
    const shot=point(center+side*1.31,line+1.095,boat)
    const clew=point(center,line+.844,boat)
    m.face(...(side<0?[shot,clew,mast]:[clew,shot,mast]),null,0,side<0?0xff854a:0xffdea4,.73,1.43)
  }
  m.drum(...point(center,line+.392,boat),.049,2.952,5,0,dark)
  m.face(point(center,line+3.008,boat),point(center+.79,line+3.02,boat),point(center,line+3.337,boat),null,0,0xf95b49,.62,1.92)
  block(center,line+.912,boat,2.62,.055,.071,0,dark,light)
  glow(...point(center,line+1.03,boat),1.28,light,.86)
}
