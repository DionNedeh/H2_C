import * as T from 'three'
import {mergeFixed} from './rendering.js'
import {v,tau} from './motion.js'
import {mesh,halo,staticHalo,glowTexture,spill,geo,random,rgb,staticShadow,batcher,texture} from './art.js'
import {frame} from './parlour.js'
import {desktop} from './desktop.js'
import {bottle,cup,lantern,pastry} from './workshop.js'
import {burning,roomState,weathered} from './roomlight.js'
import {vapour} from './roomlife.js'

const pi=Math.PI
const gold=0xf0ba69,brass=0xb8754c,cream=0xffdda0,walnut=0x79413e,cherry=0x994d43,ebony=0x362030,fern=0x408765
const spines=[0x435776,0x795181,0xc87543,0x914850,0x42766e,0x6b2c4b]
const blossoms=[0xe594af,0xe99575,0xb399fc,0xfadce7]

// The instance color dyes the same carved surface across the wall panels,
// display cabinets and book covers. Do not texture emissive lamp geometry.
let carving,bronze
export function finish(group){
  if(!carving){
    const rand=random(481)
    const map=texture(256,(c,n)=>{
      c.fillStyle='#f8f5f2';c.fillRect(0,0,n,n)
      for(let i=0;i<343;i++){
        const y=rand()*n
        c.strokeStyle=rand()>.47?'#863a2520':'#ffffff7f'
        c.beginPath();c.moveTo(0,y)
        c.bezierCurveTo(93,y-24*rand(),171,y+10*rand(),n,y)
        c.lineWidth=rand()*1.6;c.stroke()
      }
      for(let i=0;i<8;i++){
        c.lineWidth=2;c.strokeStyle='rgba(73,27,35,'+(.079-.009*i)+')'
        c.strokeRect(i,i,n-2*i,n-2*i)
      }
      c.lineWidth=2;c.strokeStyle='#fff8cd68';c.strokeRect(4,4,n-8,n-8)
    })
    carving=new T.MeshLambertMaterial({map})
    bronze=new T.MeshStandardMaterial({metalness:.112,roughness:.48})
  }
  for(const m of group.children){
    if(!m.isInstancedMesh||!m.material.isMeshLambertMaterial)continue
    if(m.geometry===geo.cube)m.material=carving
    if([geo.pole,geo.post,geo.hoop,geo.kettle,geo.china,geo.spout].includes(m.geometry))m.material=bronze
  }
}

function rosette(put,x,y,z,r,col){
  for(let i=0;i<7;i++){
    const a=i*tau/7
    put('bud',col,x+.61*r*Math.sin(a),y+.61*r*Math.cos(a),z,.321*r,.612*r,.175*r,-.43,0,-a)
    put('leaf',0xffdac0,x+.42*r*Math.sin(a),y+.42*r*Math.cos(a),z+.15*r,.079*r,.336*r,.073*r,-.43,0,-a)
  }
  put('bud',cream,x,y,z+.146*r,.34*r,.34*r,.29*r,0,0,0,true)
}

function garland(put,x,y,z,rnd,width=2.71){
  for(let j=-8;j<=8;j++){
    const i=j/8,k=x+i*width*.51,h=y+i*i*.217
    put('leaf',j%2?0x234d47:0x173f38,k,h,z,.21,.116,.182,0,rnd(),rnd()-.5)
    put('leaf',j%2?0x478153:0x5c9c66,k,h-.128*rnd(),z+.067,.062,.187,.073,-.6,0,1.38*rnd()-.69)
    if(j%2===0){
      const length=2+Math.floor(8*rnd())
      for(let n=0;n<length;n++){
        const u=n/length,side=n%2?1:-1
        const X=k+.072*side+.032*Math.sin(.49*n),Y=h-.077*n
        put('leaf',n%3?fern:0x74a756,X,Y,z+.19,.06,.128,.063,.4,0,.64*side)
        put('bud',n%3?0xd397dc:0x9365b3,X-.099*side,Y-.11,z+.231,.082-.044*u,.109-.054*u,.088-.038*u,.322,0,.43*side)
        if(n%2===1)put('leaf',0xf6bee0,X-.099*side,Y-.149,z+.281,.043-.019*u,.067-.031*u,.05-.025*u,.371,0,.433*side)
      }
    }else put('bud',0xffab56,k,h-.114,z+.193,.036,.043,.035,0,0,0,true)
  }
}
function counter(root,batch,lamps){
  const put=frame(batch,0,0,-3.2)
  staticShadow(root,0,.007,-3.21,6.14,2.31,.9)
  put('walnut',ebony,0,.428,0,4.24,.763,1.08)
  for(const [y,h,col] of [[.068,.122,brass],[.188,.091,walnut],[.681,.052,gold],[.777,.13,cherry],[.855,.032,gold]]){
    put(col===walnut||col===cherry?'walnut':'gilt',col,0,y,0,y>.7?4.61:4.4,h,y>.7?1.26:1.153)
  }
  for(let i=-3;i<=3;i++){
    const x=i*.576
    put('gilt',brass,x,.445,.546,.527,.414,.048)
    put('walnut',walnut,x,.445,.569,.474,.384,.046)
    put('walnut',ebony,x,.445,.58,.413,.311,.036)
    put('casing',i%2?0x623545:0x355065,x,.442,.604,.157,.157,.024,0,0,pi/4)
    put('bud',brass,x,.442,.616,.083,.094,.022)
    put('gem',cream,x,.442,.633,.061,.103,.029)
    for(const side of [-1,1]){
      put('leaf',gold,x+.126*side,.448,.612,.039,.074,.02,0,0,-side*.79)
      put('bud',brass,x+.179*side,.324,.61,.019)
    }
  }
  put('giltPost',gold,0,.167,.684,.032,4.29,.032,0,0,pi/2)
  for(const x of [-2.04,-.91,.91,2.04])put('copper',brass,x,.172,.595,.021,.215,.023,pi/2)
  for(const s of [-1,1]){
    put('giltPost',gold,2.192*s,.414,0,.134,.797,.468)
    put('giltPost',brass,2.192*s,.173,0,.162,.163,.491)
    put('enamel',ebony,1.944*s,.917,0,.168,.087,.166)
    put('giltPost',gold,1.944*s,1.104,0,.045,.334,.042)
    for(const h of [.962,1.19])put('giltPost',brass,1.944*s,h,0,.066,.038,.066)
    put('bud',gold,1.944*s,1.267,0,.119,.068,.117)
    put('post',cream,1.944*s,1.452,0,.074,.314,.074)
    for(let j=0;j<4;j++){
      const a=2.41*j+s,len=.035+.058*Math.cos(a)**2
      put('leaf',0xffedca,1.944*s+.07*Math.sin(a),1.594-len*.5,.07*Math.cos(a),.017,len*.64,.018)
    }
    put('pole',ebony,1.944*s,1.631,0,.009,.062,.009)
    put('bud',0xffde8b,1.944*s,1.714,0,.053,.126,.056,0,0,0,true)
    put('bud',0xff9d42,1.944*s,1.662,0,.061,.063,.061,0,0,0,true)
    staticHalo(root,1.944*s,1.741,-3.2,1.44,0xff9f32,.76)
    lamps.push(Object.assign(v(1.944*s,1.819,-3.15),{color:0xffb876,power:4.65}))
  }
  desktop(root,batch)
  put('walnut',walnut,-1.287,.932,-.046,.677,.118,.678)
  put('walnut',ebony,-1.287,1.091,-.144,.575,.312,.359)
  put('gilt',brass,-1.287,1.044,.198,.572,.117,.337,.332)
  put('gilt',brass,-1.287,1.273,-.083,.594,.169,.171)
  put('walnut',ebony,-1.287,1.276,.009,.429,.116,.027)
  put('gilt',brass,-1.287,.929,.303,.488,.077,.023)
  put('walnut',ebony,-1.287,.929,.316,.446,.052,.019)
  put('copper',gold,-1.287,.929,.353,.012,.202,.013,0,0,pi/2)
  for(const s of [-1,1]){
    put('copper',brass,-1.287+s*.091,.929,.332,.015,.054,.017,pi/2)
    put('giltPost',gold,-1.287+s*.303,1.218,-.094,.099,.079,.099,0,0,pi/2)
    put('enamel',ebony,-1.287+s*.349,1.218,-.094,.067,.031,.068,0,0,pi/2)
    put('gem',cream,-1.287+s*.258,1.271,.011,.027,.041,.014)
  }
  for(let j=-2;j<=2;j++){
    put('gem',cream,-1.287+j*.081,1.271,.033,.018,.038,.019,0,0,0,true)
    for(let k=0;k<3;k++){
      const x=-1.287+j*.096,y=1.154-k*.033,z=.081+k*.099
      put('copper',gold,x,y,z,.012,.062,.012,.332)
      put('enamel',ebony,x,y+.028,z+.009,.035,.027,.035,.332)
      put('post',cream,x,y+.042,z+.013,.03,.006,.03,.332)
      put('gem',walnut,x,y+.046,z+.016,.008,.005,.014,.332,0,0)
    }
  }
}

function casework(put,width,height,rnd){
  put('walnut',0x261628,0,height*.5,0,width,height,.166)
  for(const side of [-1,1]){
    const x=side*(width*.5-.049)
    put('walnut',walnut,x,height*.5,.261,.108,height,.524)
    put('copper',brass,x,height*.5,.53,.044,height,.046)
    for(const y of [.34,1.16,height-.381,height])put('giltPost',gold,x,y,.535,.068,.103,.071)
  }
  for(let i=0;i<4;i++){
    const x=(i-1.5)*width/4.5
    put('walnut',walnut,x,.43,.286,width*.216,.698,.392)
    put('gilt',brass,x,.418,.473,width*.186,.591,.057)
    put('walnut',ebony,x,.418,.507,width*.159,.525,.046)
    // Recess the paper slips into a brass holder. The drop pulls grip
    // the drawer face below each label, well behind the shelf noses.
    put('gilt',gold,x,.525,.534,width*.116,.124,.028)
    put('cube',cream,x,.525,.55,width*.1,.092,.013)
    for(let j=0;j<2;j++)put('cube',walnut,x,.541-.031*j,.558,width*(.069-.016*j),.009,.006)
    put('gilt',brass,x,.325,.541,.133,.133,.033,0,0,pi/4)
    put('bud',gold,x,.35,.573,.048,.043,.046)
    put('gem',gold,x,.293,.582,.041,.069,.029)
  }
  for(let i=0;i<6;i++){
    const y=.837+i*(height-.839)/5
    put('walnut',walnut,0,y,.347,width,.104,.596)
    put('gilt',brass,0,y+.039,.648,width,.031,.047)
    put('cube',0xffb85d,0,y-.056,.517,width-.126,.027,.026,0,0,0,true)
  }
  put('walnut',ebony,0,height+.07,.253,width+.141,.112,.758)
  put('gilt',gold,0,height+.147,.255,width+.096,.038,.74)
  garland(put,0,height+.123,.543,rnd,width*.911)
}

function shelf(put,x,y,z,trade,row,rnd,dials){
  const color=spines[Math.floor(rnd()*6)]
  if(trade==='library'||trade==='inn'&&row===2){
    for(let j=-1;j<=1;j++){
      const h=.37+rnd()*.212,X=x+.169*j
      put('binding',spines[Math.floor(rnd()*6)],X,y+h*.5,z,.15,h,.273)
      put('gilt',gold,X,y+.064,z+.136,.14,.028,.012)
      put('gilt',gold,X,y+h-.058,z+.136,.139,.018,.013)
      put('casing',ebony,X,y+h*.618,z+.138,.106,.134,.012)
      put('gem',gold,X,y+h*.618,z+.146,.031,.058,.012)
    }
  }else if(trade==='apothecary'||trade==='inn'&&row%2===1){
    for(const side of [-1,1])bottle(put,x+side*.124,y,z,.093+.024*rnd(),[0x4bbbb1,0x8cc9ff,0xf278ac,0xbb71ff][Math.floor(rnd()*4)],rnd()>.63)
  }else if(trade==='bakery'||trade==='inn'){
    put('post',cream,x,y+.021,z,.216,.042,.218)
    pastry(put,x,y+.044,z,.181,[0xe691a9,0xffcc8b,0xd46c4f][Math.floor(rnd()*3)])
  }else if(trade==='lanterns'){
    lantern(put,x,y,z,.12+.036*rnd(),[0xffbd63,0x98ebfd,0xe1a2ff][Math.floor(rnd()*3)])
  }else if(trade==='teahouse'){
    if(row%2===1)cup(put,x,y,z,.146,color)
    else{
      put('ceramic',color,x,y+.217,z,.189,.214,.183)
      put('giltPost',gold,x,y+.42,z,.117,.044,.121)
      put('bud',brass,x,y+.487,z,.043)
      put('hoop',gold,x,y+.317,z,.209,.216,.452)
    }
  }else{
    put('casing',color,x,y+.2085,z,.339,.417,.182)
    put('bud',color,x,y+.392,z,.179,.177,.093)
    put('post',cream,x,y+.343,z+.084,.14,.039,.14,pi/2)
    put('hoop',gold,x,y+.343,z+.107,.14,.14,.316)
    // The hands are fitted later, since every clock in the shop has to agree.
    dials.push([x,y+.343,z+.111,.118])
    put('gilt',gold,x,y+.343,z+.137,.033,.033,.021,0,0,pi/4)
    put('bud',brass,x,y+.116,z+.115,.039)
  }
}
const cabinets=[[-5.048,-6.88,0,2.55,4.65],[5.048,-6.88,0,2.55,4.65],[6.873,0,-pi/2,5.224,4.47]]
export function stock(root,trade){
  const batch=batcher(root),rnd=random(8534+trade.length),clocks=[]
  for(const [x,z,a,w,h] of cabinets){
    const at=new T.Matrix4().makeRotationY(a).setPosition(x,0,z),dials=[]
    const put=frame(batch,x,0,z,a)
    for(let i=0;i<5;i++){
      const y=.889+i*(h-.839)/5
      const n=Math.floor((w-.15)/.498)
      for(let j=0;j<n;j++){
        // The narrowest end slot on the wide case still admits a pair
        // of stoppered bottles and leaves a reveal at each stile.
        const x=(j-(n-1)*.5)*.499,z=.337+rnd()*.076
        if((j===0||j===n-1)&&rnd()<.35){
          put('bud',spines[i],x,y+.154,z,.174,.154,.163)
          put('giltPost',gold,x,y+.296,z,.132,.054,.13)
          for(let k=-1;k<=1;k++){
            put('leaf',fern,x+k*.083,y+.409,z,.074,.157,.075,.047*k,0,-k*.513)
            rosette(put,x+k*.091,y+.512-.087*Math.abs(k),z+.136,.075,blossoms[(i+j)%4])
          }
        }else shelf(put,x,y,z,trade,i,rnd,dials)
      }
    }
    for(const [x,y,z,r] of dials)clocks.push({frame:at,x,y,z,r})
  }
  batch.flush()
  finish(root)
  for(const child of root.children)if(child.isInstancedMesh)child.castShadow=false
  return clocks
}

// Two overlapping tongues rise from each coal. Encode two offsets per
// vertex so the tips can bend out of phase while the roots stay in place.
function firelight(root){
  const points=[],colors=[],indices=[],sway=[],rise=[],rnd=random(762)
  for(let i=-7;i<=7;i++)for(const inner of [false,true]){
    const height=(.36+.372*rnd())*(inner?.56:1),phase=2.39*i+(inner?.53:0)
    const lean=.12*(rnd()-.5)
    const foot=rgb(inner?0xfffbad:0xffbc41),tip=rgb(inner?0xff9932:0xff4218)
    const sides=7
    for(let row=0;row<=5;row++){
      const t=row/5,r=[.066,.111,.094,.062,.03,.004][row]*(inner?.72:1)
      const c=foot.clone().lerp(tip,t)
      for(let k=0;k<sides;k++){
        const a=tau*k/sides,j=points.length/3
        points.push(.116*i+lean*t+r*Math.sin(a),height*t,(inner?.075:0)+.73*r*Math.cos(a))
        colors.push(c.r,c.g,c.b)
        const x=.074*t*t,y=.17*height*t
        sway.push(x*Math.cos(phase),y*Math.sin(phase),0)
        rise.push(-x*Math.sin(phase),y*Math.cos(phase),0)
        if(!row)continue
        const n=k===sides-1?j-sides+1:j+1
        indices.push(j-sides,n-sides,j,j,n-sides,n)
      }
    }
    const tipIndex=points.length/3-sides
    for(let k=1;k<sides-1;k++)indices.push(tipIndex,tipIndex+k,tipIndex+k+1)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setIndex(indices)
  g.morphTargetsRelative=true
  g.morphAttributes.position=[sway,rise].map(values=>new T.Float32BufferAttribute(values,3))
  const fire=mesh(root,g,burning(new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,
    side:T.DoubleSide,forceSinglePass:true,blending:T.AdditiveBlending})),-6.396,.282,0)
  fire.name='Hearth · flames'
  fire.rotation.y=pi/2
  return fire
}

function hearth(root,batch,lamps,rnd){
  const corner=frame(batch,-6.886,0,0,pi/2)
  corner('cube',ebony,0,1.373,0,3.47,2.698,.267)
  corner('cube',0x260f1e,0,.948,.214,2.168,1.65,.216)
  for(const s of [-1,1]){
    for(let j=0;j<7;j++){
      const y=.198+j*.315
      corner('lime',j%2?0x7a4142:0x854949,s*1.44,y,.373,.748,.281,.469)
      corner('giltPost',j%2?brass:gold,s*1.14,.23+j*.282,.636,.083,.285,.082)
      corner('casing',j%2?0x356066:0x6b3546,s*1.44,y,.61,.187,.187,.042,0,0,pi/4)
      corner('gem',gold,s*1.44,y,.629,.049,.083,.025)
    }
    corner('post',gold,s*1.73,1.067,.611,.099,1.943,.1)
    corner('post',brass,s*1.73,.157,.611,.147,.23,.144)
    corner('post',brass,s*1.73,1.958,.611,.147,.231,.144)
  }
  // Set the mantel behind the workbench. A stepped lintel and a row
  // of firebricks cover the formerly open seam above the coals.
  for(const [y,w,h,col] of [[.085,3.88,.17,ebony],[2.01,2.22,.26,walnut],[2.219,3.71,.179,walnut],
    [2.331,3.849,.06,gold],[2.422,3.969,.121,ebony]])corner('cube',col,0,y,.361,w,h,.706)
  for(let i=-3;i<=3;i++)
    corner('lime',i%2?0x743336:0x9f4f42,i*.302,1.797,.38,.294,.205,.456)
  for(let i=-4;i<=4;i++){
    corner('gem',brass,i*.222,2.013,.718,.081,.114,.024)
    corner('pole',ebony,i*.236,.407,.693,.029,.483,.032)
    corner('bud',gold,i*.236,.649,.693,.035)
  }
  corner('pole',brass,0,.503,.712,.022,2.201,.024,0,0,pi/2)
  for(let i=-9;i<=9;i++){
    corner('rock',i%2?0x381526:0xfc602a,.093*i,.278,.506,.141,.129,.135,rnd(),rnd(),rnd(),i%2===0)
  }
  // Three logs across the coals, the top one burnt nearly through.
  for(const [x,y,z,length,turn,lean] of [[-.1,.35,.46,1.25,.16,.03],[.16,.36,.57,1.1,-.22,-.04],[.02,.47,.5,.86,.05,.1]]){
    corner('veneer',0x5a342c,x,y,z,.062,length,.062,0,turn,pi/2+lean)
    for(const s of [-1,1])corner('bud',0xff8a3a,x+s*length*.5*Math.cos(turn),y+s*length*.5*Math.sin(lean),z-s*length*.5*Math.sin(turn),.05,.05,.05,0,0,0,true)
  }
  garland(corner,0,2.491,.443,rnd,3.44)
  const fire=firelight(root)
  const air=vapour(root,771)
  air.embers(-6.36,.42,0,1.7,1.25,30)
  air.dust(0xffecd2,120)
  air.flush('Parlour · air')
  const glow=spill(halo(root,-6.067,.718,0,4.26,0xff7426,.94),1.1)
  const lamp=Object.assign(v(-5.937,1.44,.013),{color:0xff883e,power:7})
  lamps.push(lamp)
  return t=>{
    const flicker=.84+.137*Math.sin(14*t)+.082*Math.cos(8.27*t)
    const wave=8.27*t+.51*Math.sin(5.73*t)
    fire.morphTargetInfluences[0]=Math.sin(wave)
    fire.morphTargetInfluences[1]=Math.cos(wave)
    lamp.power=8.02*flicker
    glow.material.opacity=flicker
  }
}

function artFrame(root,batch,x,y,z,a,width,map){
  const put=frame(batch,x,y,z,a)
  for(const [size,depth,col] of [[width+.29,.013,ebony],[width+.222,.053,gold],[width+.118,.092,walnut],[width+.066,.123,gold]]){
    put('cube',col,0,0,depth,size,size,.042)
  }
  const picture=mesh(root,new T.PlaneGeometry(width,width),new T.MeshBasicMaterial({map}),x+.162*Math.sin(a),y,z+.162*Math.cos(a))
  picture.rotation.y=a
  for(const sx of [-1,1])for(const sy of [-1,1])put('gem',cream,sx*(width*.5+.098),sy*(width*.5+.098),.118,.067,.128,.041,0,0,.79)
}

function fernery(put,rnd,sign){
  put('giltPost',brass,0,.062,.477,.343,.123,.341)
  put('orb',0x276579,0,.431,.462,.429,.42,.421)
  put('giltPost',gold,0,.703,.457,.347,.109,.35)
  for(const [r,y] of [[.343,.137],[.406,.31],[.437,.406],[.416,.536],[.394,.579]])put('ring',gold,0,y,.462,r,r,.391,pi/2)
  for(let k=-4;k<=4;k++){
    const a=k*pi/9
    put('gem',cream,.426*Math.sin(a),.468,.462+.426*Math.cos(a),.028,.074,.034,0,a)
  }
  for(let i=0;i<17;i++){
    const x=rnd()-.5,y=.975+rnd()*.531,z=.31+rnd()*.354
    put('leaf',i%3===0?0x3b9161:0x286248,x*.817,y,z,.103,.522,.161,.1,rnd()*pi,-x*1.49)
    if(i%3===1)rosette(put,x*.812,y+.177,.632,.139,blossoms[i%4])
  }
  for(let j=-4;j<=4;j++){
    const x=j*.103,y=1.025-.063*Math.cos(j*4),h=rnd()*.096
    put('bud',j%2?0x3e9766:0x276d58,x,.891,.676,.071,.326,.065,.823,0,-j*.29)
    put('pole',0x8abb6b,x,.917,.817,.007,.333,.008,.794,0,-j*.29)
    rosette(put,x,y+h,.83,.115,blossoms[(j+4)%4])
    put('bud',0xffb158,x,y+h,.866,.029,.029,.031,0,0,0,true)
  }
  put('copper',brass,sign*.055,1.707,.428,.042,2.101,.044,0,0,-.052*sign)
  for(let k=0;k<11;k++){
    const y=1.516+.123*k,x=sign*(.123+Math.sin(k*.739)*.154)
    put('leaf',k%2?fern:0x447751,x,y,.531,.207,.126,.113,0,.308,k)
    if(k%3===1)rosette(put,x,y+.048,.67,.104,blossoms[k%4])
  }
  put('bud',gold,sign*.117,2.75,.438,.074)
}

function seats(put){
  put('walnut',ebony,0,.29,.35,2.494,.29,.746)
  put('cube',0x8f4659,0,.778,.161,2.415,.894,.224,-.123)
  for(let i=-1;i<=1;i++){
    put('orb',0x9e4d64,i*.753,.494,.47,.509,.133,.413)
    put('orb',0x9d5369,i*.755,.987,.234,.478,.355,.168,-.134)
    put('bud',brass,i*.755,.945,.395,.042,.041,.025)
  }
  for(const s of [-1,1]){
    put('orb',0x603d67,s*1.172,.623,.466,.142,.259,.423)
    put('giltPost',gold,s*1.111,.167,.559,.055,.313,.055)
    put('cube',s<0?0x3d6972:0xde864d,s*.843,.871,.521,.517,.486,.201,.221,0,s*-.369)
    put('gem',cream,s*.843,.861,.635,.104,.152,.027,0,0,s*-.369)
  }
}

function compass(batch){
  const put=frame(batch,4.245,0,2.68)
  for(const r of [.724,.984,1.024])put('ring',r===.984?brass:gold,0,.009,0,r,r,.28,pi/2)
  for(let i=0;i<16;i++){
    const a=i*tau/16,u=Math.cos(a),v=Math.sin(a)
    put('gem',i%2?brass:gold,.861*u,.011,.861*v,.052,.131,.017,pi/2,pi/2-a)
    put('gem',i%2?walnut:ebony,.861*u,.026,.861*v,.024,.079,.009,pi/2,pi/2-a)
    if(i%2===0)put('gem',i%4?brass:gold,.338*u,.012,.338*v,.081,.319,.017,pi/2,pi/2-a)
  }
}

function porthole(firmament,maps){
  if(!firmament)return new T.MeshBasicMaterial({map:maps.glass})
  const heavens=firmament.dusk||`
    uniform sampler2D panorama;
    vec3 heavens(vec3 ray){
      return texture2D(panorama,vec2(.5+atan(ray.x,-ray.z)/6.283185,
        clamp(.536+asin(clamp(ray.y,-1.,1.))*.448,.003,.998))).rgb;
    }`
  return new T.ShaderMaterial({
    uniforms:{...firmament.common,panorama:{value:firmament.map||firmament},west:{value:.32},...roomState},
    vertexShader:`
      varying vec3 ray;
      varying vec2 pane;
      void main(){
        vec4 pos=modelMatrix*vec4(position,1.);
        ray=pos.xyz-cameraPosition;
        pane=uv-.5;
        gl_Position=projectionMatrix*viewMatrix*pos;
      }`,
    fragmentShader:heavens+weathered+`
      varying vec3 ray;
      varying vec2 pane;
      void main(){
        float edge=smoothstep(.39,.5,length(pane));
        vec4 wet=onPane(pane);
        vec3 look=normalize(ray);
        look.xz+=wet.x*.13*normalize(vec2(-look.z,look.x)+1e-5);look.y+=wet.y*.13;
        // Orla's windows rise and fall with every step the inn takes.
        look.y+=walking*(.021*sin(time*1.8)+.012*sin(time*.9));
        look=normalize(look);
        vec3 color=heavens(look);
        color=color*1.51+vec3(.04,.072,.146)*(.24+edge);
        color=beyond(color,look,pane);
        color=mix(color,color*1.25+vec3(.05,.06,.1),wet.z);
        // Old glass: thicker at the rim, with one long gleam across it.
        float gleam=(1.-smoothstep(0.,.012,abs(pane.x+pane.y*.6+.17)))+.5*(1.-smoothstep(0.,.006,abs(pane.x+pane.y*.6+.125)));
        color+=vec3(.13,.13,.2)*gleam*(1.-edge)+vec3(.09,.075,.17)*edge;
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
  })
}

export function furnish(root,batch,maps,lamps,firmament){
  const rnd=random(15359)
  const window=porthole(firmament,maps)
  // The evening that comes through the round windows lies flat on the wall. A
  // glow that turned to face the lens would stand half behind the glass, and
  // the pane would cut it off in one straight line from top to bottom.
  const afterglow=new T.MeshBasicMaterial({map:glowTexture(),color:0x8653ee,opacity:.36,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
  counter(root,batch,lamps)
  compass(batch)
  for(const [x,z,a,width,h] of cabinets)casework(frame(batch,x,0,z,a),width,h,rnd)
  const flicker=hearth(root,batch,lamps,rnd)
  artFrame(root,batch,-6.937,3.944,0,pi/2,2.077,maps.sky)
  for(const s of [-1,1]){
    const x=4.946*s
    const end=frame(batch,x,0,6.898,pi)
    seats(end)
    garland(end,0,5.129,.459,rnd,2.72)
    artFrame(root,batch,x,3.241,6.925,pi,2.357,s===1?maps.glass:maps.sky)
    for(const z of [-4.94,4.94]){
      const side=frame(batch,6.865*s,0,z,-s*pi/2)
      fernery(side,rnd,s)
      garland(side,0,5.236,.342,rnd,2.53)
      // Round porthole and two nested brass rims.
      side('post',ebony,0,3.621,.143,1.199,.176,1.199,pi/2)
      side('hoop',brass,0,3.621,.237,1.157,1.157,1.273)
      side('ring',gold,0,3.621,.248,1.051,1.051,1.386)
      const view=mesh(root,new T.CircleGeometry(1.08,48),window,6.626*s,3.621,z)
      view.rotation.y=-s*pi/2
      for(let i=0;i<12;i++){
        const a=i*tau/12
        side('gem',i%3?gold:cream,1.123*Math.sin(a),3.621+1.123*Math.cos(a),.303,.034,i%3?.059:.133,.031,0,0,-a,i%3===0)
      }
      mesh(root,new T.PlaneGeometry(3.706,3.706),afterglow,6.46*s,3.61,z).rotation.y=-s*pi/2
    }
  }
  for(const material of [window,afterglow])mergeFixed(root,root.children.filter(o=>o.material===material))
  return flicker
}
