import * as T from 'three'
import {tau} from './motion.js'
import {batcher,random,mesh,joint,lit,halo,staticHalo,staticShadow,texture,geo} from './art.js'
import {furniture,stationKeys} from './places.js'
import {patterns} from './visits.js'
import {frame} from './parlour.js'
import {cup,teapot,turned} from './porcelain.js'
import {vapour} from './roomlife.js'
import {sculptor} from './roomware.js'
import {shake} from './craft.js'
import {burning,roomState} from './roomlight.js'
import {spring} from './springs.js'
export {cup}

const pi=Math.PI,brass=0xb87546,gold=0xffc671,cream=0xffe1b8,navy=0x33253e,wood=0x6e3531
const herbs=[0xf488a3,0x9a6dc8,0x63bcf3],glass=[0xffb063,0xeb94ff,0x6af0ec],cogs=[0xf4bc69,0xb4d5ef,0xd27858]

const {clamp,smoothstep}=T.MathUtils
function steam(g,x,y,z,col=0xfff5d7){
  const air=vapour(g,Math.round(900+x*100+z*10))
  air.steam(x,y,z,.95,.42,col,12)
  air.flush('Bench · steam')
}
export function bottle(put,x,y,z,r,color,potion=false){
  geo.vial??=turned([[.021,.016],[.49,.016],[.72,.106],[.931,.429],[1,.812],
    [1.023,1.249],[.954,1.686],[.856,1.92],[.536,2.16],[.423,2.22],[.423,2.69],[.527,2.749],[.535,2.867],[.356,2.923]])
  put('glassware',color,x,y,z,r,r,r,0,0,0,potion)
  for(const h of [.76,1.36])put('giltPost',gold,x,y+r*h,z,r*1.047,r*.053,r*1.047)
  put('giltPost',gold,x,y+r*2.82,z,r*.535,r*.26,r*.533)
  put('copper',brass,x,y+r*3.12,z,r*.339,r*.459,r*.337)
  put('enamel',cream,x,y+r*1.08,z,r*1.046,r*.492,r*1.046)
  put('gem',navy,x,y+r*1.09,z+r*1.056,r*.137,r*.174,r*.074)
  put('bud',0xfffdcf,x-r*.337,y+r*1.754,z+r*.783,r*.117,r*.209,r*.064,0,0,-.435,true)
}
export function pastry(put,x,y,z,r,frosting){
  put('post',0xae542f,x,y+r*.427,z,r*.91,r*.848,r*.916)
  put('bud',frosting,x,y+r*.798,z,r,r*.52,r)
  for(let i=0;i<4;i++){
    const a=i*1.571
    put('bud',cream,x+r*.61*Math.cos(a),y+r*1.15,z+r*.61*Math.sin(a),r*.214,r*.176,r*.214)
  }
  for(let i=0;i<8;i++){
    const f=tau*i/8
    put('bud',i%2?cream:0xfdd076,x+r*.858*Math.cos(f),y+r*(.91-.097*(i%2)),z+r*.858*Math.sin(f),.132*r,.191*r,.132*r)
  }
  put('ceramic',0xc93244,x,y+r*1.404,z,r*.251)
  put('pole',0x62915b,x+r*.123,y+r*1.73,z,.012,r*.42,.012,0,0,-.45)
}
// Liquid falls as a twisted rope, thinner as it gathers speed. `span` runs
// the head and the tail of the pour from the lip down to the cup.
function stream(g,color){
  const shape=new T.CylinderGeometry(1,.62,1,10,18,true).translate(0,-.5,0)
  const uniforms={time:roomState.time,span:{value:new T.Vector2()},dye:{value:new T.Color(color)}}
  const m=mesh(g,shape,new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      uniform float time;varying vec2 st;varying float rim;
      void main(){
        vec3 p=position;float u=-p.y;
        p.xz*=1.+.22*sin(u*17.-time*26.)+.5*smoothstep(.9,1.,u);
        p.x+=.35*sin(u*6.-time*9.)*u;
        st=vec2(uv.x,u);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        rim=1.-abs(dot(normalize(normalMatrix*normal),normalize(-mv.xyz)));
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      uniform float time;uniform vec2 span;uniform vec3 dye;varying vec2 st;varying float rim;
      void main(){
        if(st.y>span.x||st.y<span.y)discard;
        float twist=.5+.5*sin(st.x*12.566+st.y*14.-time*22.);
        gl_FragColor=vec4(dye*(.55+.5*twist)+vec3(.7,.55,.4)*pow(twist,6.)*.7+dye*rim*.6,.9-.35*rim);
        #include <colorspace_fragment>
      }`}),0,0,0,.024,1,.024)
  m.visible=false
  return {m,uniforms}
}
function kettle({put,g,tick},dyed){
  // The pot stands on a hob of its own, so that it can be lifted and poured.
  const pot=joint(g),own=batcher(pot)
  teapot(own.put,dyed?0x77a7b9:0xd17744);own.flush()
  steam(pot,-.717,.783,0)
  cup(put,.577,.011,.335,.142,0xf1d7bc);cup(put,-.425,.01,.558,.107)
  const {m,uniforms}=stream(g,dyed?0xd98a4c:0xb5622e),lid=spring(9,.4)
  const ring=mesh(g,new T.RingGeometry(.5,1,28),new T.MeshBasicMaterial({color:0xffd9a0,transparent:true,depthWrite:false,blending:T.AdditiveBlending}),-.425,.16,.558,.001)
  ring.rotation.x=-pi/2;ring.visible=false
  tick.push((t,dialog,variant,beat)=>{
    // Up, over the small cup, tip, and gently home again.
    const a=beat.hit,up=smoothstep(a,0,.4)*(1-smoothstep(a,1.75,2.4)),tip=smoothstep(a,.32,.7)*(1-smoothstep(a,1.45,1.85))
    const boil=dialog?.kind==='time'?1-clamp(Math.abs(dialog.needle-dialog.center)/.4,0,1):0
    const rattle=lid(boil,beat.dt)
    pot.position.set(.42*up,.5*up+.006*rattle*Math.abs(Math.sin(t*31)),.558*up)
    pot.rotation.set(0,0,.62*tip+.012*rattle*Math.sin(t*37))
    m.visible=a>.62&&a<1.72
    if(m.visible){
      // The lip of the spout in the frame of the bench, after the tilt.
      const c=Math.cos(pot.rotation.z),q=Math.sin(pot.rotation.z),x=-.746,y=.745
      m.position.set(pot.position.x+x*c-y*q,pot.position.y+x*q+y*c,.558)
      m.scale.y=Math.max(.02,m.position.y-.13)
      uniforms.span.value.set(smoothstep(a,.62,.84),smoothstep(a,1.42,1.68))
    }
    const wave=(a-.84)/1.2,round=(wave*2.6)%1
    ring.visible=wave>0&&wave<1
    if(ring.visible){ring.scale.setScalar(.03+.068*round);ring.material.opacity=.8*(1-round)}
  })
}
function cakes({put}){
  // Turned spindle runs through all three trays and the carrying loop.
  put('giltPost',brass,0,.496,0,.029,.962,.029)
  put('giltPost',gold,0,.026,0,.241,.059,.241)
  for(const [i,r,y] of [[0,.73,.084],[1,.531,.491],[2,.291,.871]]){
    put('giltPost',gold,0,y,0,r,.062,r)
    put('post',cream,0,y+.031,0,r-.019,.041,r-.019)
    put('giltPost',brass,0,y-.043,0,.078,.075,.078)
    for(let j=0;j<8-i*3;j++){
      const a=j*tau/(8-i*3),w=r-.154
      pastry(put,w*Math.cos(a),y+.06,w*Math.sin(a),.131,[0xf49297,0xffd99d,0xe3a1d6][(j+i)%3])
    }
  }
  put('hoop',gold,0,1.05,0,.094,.094,.321)
}
function apiary({put}){
  for(let i=-1;i<=1;i++){
    const x=.437*i,z=i===0?.257:-.153
    put('orb',i%2?0xde8133:0xffbb29,x,.271,z,.247,.271,.247,0,0,0,true)
    put('post',0x833843,x,.539,z,.214,.067,.21)
    put('giltPost',gold,x,.464,z,.181,.052,.181)
    put('post',cream,x,.294,z,.248,.133,.248)
    put('bud',navy,x,.289,z+.237,.068,.039,.038)
    for(const side of [-1,1])put('bud',0xfff5cb,x+.038*side,.344,z+.239,.031,.055,.019,0,0,-side*.46)
    put('bud',0xfff7d7,x-.089,.381,z+.201,.033,.037,.018,0,0,0,true)
  }
  // Rest the dipper on a jar lid and in a little fork, clear of the labels.
  for(let i=0;i<6;i++)put('giltPost',brass,-.214+i*.06,.676,.234,.102,.045,.102,0,0,-pi/2)
  put('giltPost',gold,.182,.676,.234,.024,.871,.023,0,0,-pi/2)
  put('post',wood,.487,.315,.234,.031,.63,.031)
  put('giltPost',gold,.487,.03,.234,.11,.06,.11)
  put('giltPost',brass,.487,.628,.234,.078,.063,.078)
  put('bud',wood,.593,.676,.234,.084,.051,.051)
}
function knead({put,g,tick}){
  put('cube',0xb66a3d,0,.047,0,1.34,.092,.928,0,.135)
  put('orb',cream,-.076,.164,.076,.517,.104,.303)
  const pin=joint(g,0,.275,.163),roll=batcher(pin)
  pin.rotation.order='YXZ';pin.rotation.y=.263
  roll.put('post',wood,0,0,0,.042,1.322,.039,0,0,pi/2)
  roll.put('post',0xc27341,0,0,0,.103,.91,.103,0,0,pi/2)
  for(const s of [-1,1])roll.put('post',0x8a4a2f,s*.4,0,0,.105,.03,.105,0,0,pi/2)
  roll.flush()
  tick.push((t,dialog,variant,beat)=>{
    // Two long strokes over the dough and one short one for luck.
    const a=clamp((beat.hit-.45)/1.5,0,1),push=Math.sin(a*tau*2)*(1-a)*.24
    pin.position.set(-push*.26,.275+.02*Math.sin(a*pi),.163-push)
    pin.rotation.x=push/.103
  })
  put('bud',0xfae9b6,-.526,.339,-.39,.213,.357,.219)
  put('post',0xca3c40,-.525,.584,-.385,.164,.066,.157)
  put('bud',cream,-.526,.7,-.39,.197,.12,.11)
  for(let i=0;i<33;i++)put('leaf',cream,.61*Math.sin(i*6.86),.097,.371*Math.cos(i*2.97),.023,.013,.029)
}
// Tongues of fire standing in a row, each a soft drop that leans over at
// the tip. One mesh, torn by the same draught as the fire in the hearth.
function blaze(){
  const drop=new T.LatheGeometry([[.02,0],[.075,.05],[.1,.16],[.088,.29],[.05,.45],[.002,.62]].map(p=>new T.Vector2(...p)),9)
  const count=drop.attributes.position.count,position=[],color=[],index=[],low=new T.Color(0xffb440),high=new T.Color(0xf24a14),c=new T.Color()
  for(let i=0;i<11;i++){
    const x=(i-5)*.078,z=.05*Math.cos(i*2.4),tall=.62+.34*Math.sin(i*1.9+1)-.03*Math.abs(i-5),wide=.85+.25*Math.cos(i*3.1),from=position.length/3
    for(let k=0;k<count;k++){
      const y=drop.attributes.position.getY(k),u=y/.62
      position.push(x+wide*drop.attributes.position.getX(k)+.07*Math.sin(i*2.7)*u*u,y*tall,z+wide*.7*drop.attributes.position.getZ(k))
      c.copy(low).lerp(high,smoothstep(u,.15,1));color.push(c.r,c.g,c.b)
    }
    for(let k=0;k<drop.index.count;k++)index.push(from+drop.index.getX(k))
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3));g.setAttribute('color',new T.Float32BufferAttribute(color,3));g.setIndex(index)
  return g
}
function oven({put,g,tick}){
  put('walnut',wood,0,.297,-.038,1.312,.594,.81)
  put('orb',wood,0,.563,-.038,.657,.585,.414)
  put('bud',navy,0,.47,.337,.497,.453,.093)
  put('cube',navy,0,.244,.389,.994,.398,.056)
  for(let i=-6;i<=6;i++){
    const a=i*pi/13
    put('cube',i%2?0xb9523c:0xcc7645,.584*Math.sin(a),.464+.566*Math.cos(a),.391,.128,.202,.195,0,0,-a)
  }
  for(const s of [-1,1])for(let n=0;n<3;n++)put('gilt',brass,s*.584,.133+n*.154,.391,.186,.13,.192)
  put('enamel',navy,.324,1.116,-.129,.173,.607,.173)
  put('giltPost',gold,.324,1.39,-.129,.203,.098,.2)
  put('gilt',brass,0,.105,.497,1,.147,.396)
  put('cube',0xff7f39,0,.198,.491,.938,.044,.227,0,0,0,true)
  const fire=halo(g,0,.472,.557,1.596,0xff7121,.53)
  const flames=joint(g,0,.215,.47),tongues=mesh(flames,blaze(),burning(new T.MeshBasicMaterial({vertexColors:true,
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,blending:T.AdditiveBlending})))
  tongues.name='Oven · flames'
  // A round loaf waits on the peel, deep in the arch.
  const peel=joint(g,0,.255,.32),tray=batcher(peel)
  tray.put('walnut',0xa86a42,0,-.024,.02,.34,.022,.36);tray.put('veneer',0xa86a42,0,-.024,.42,.022,.5,.026,pi/2)
  tray.put('bud',0xc67b38,0,.05,0,.15,.095,.14);for(const a of [-.4,.4])tray.put('bud',0xffdf9f,a*.12,.128,0,.014,.022,.09,0,a)
  tray.flush()
  const out=spring(9,.62)
  tick.push((t,dialog,variant,beat)=>{
    const ready=dialog?.kind==='time'?1-clamp(Math.abs(dialog.needle-dialog.center)/.3,0,1):0
    const show=out(beat.hit<3.2?1:0,beat.dt)
    peel.position.set(0,.255+.03*show,.32+.52*show)
    peel.rotation.x=-.12*show
    fire.scale.setScalar(1.596*(1+.45*ready))
    fire.material.opacity=.61+.198*Math.sin(12*t)
    flames.scale.y=(1+.35*ready)*(1+.07*Math.sin(t*9)+.05*Math.sin(t*14.3+1))
  })
}
function sugar({put},icing){
  put('orb',icing?0xf27e95:0xb5dbdf,0,.253,0,.554,.19,.552)
  put('giltPost',gold,0,.058,0,.243,.124,.243)
  put('enamel',navy,0,.389,0,.521,.074,.521)
  put('giltPost',gold,0,.413,0,.542,.061,.541)
  put('post',cream,0,.459,0,.508,.033,.505)
  if(icing){
    put('bud',0xffc5d5,0,.468,0,.529,.216,.531)
    for(let i=0;i<14;i++)put('bud',0xfcf4e2,.311*Math.cos(i*1.66),.567+i*.011,.301*Math.sin(i*1.66),.094,.055,.067)
    put('post',wood,.366,.794,.073,.026,.992,.027,0,0,-.78)
    put('orb',0xffb5c5,.607,1.039,.066,.139,.197,.055,0,0,-.78)
  }else{
    for(const [n,r,h] of [[12,.361,.546],[6,.194,.551],[1,0,.55],[7,.224,.687],[1,0,.69],[3,.12,.818]])
      for(let i=0;i<n;i++){
        const a=tau*i/n+h*9
        put('cube',i%3?0xfffbe7:0xffdd98,r*Math.cos(a),h,r*Math.sin(a),.156,.15,.156,.13*Math.sin(a),-a,.1*Math.cos(a))
      }
    for(let i=0;i<3;i++)put('cube',cream,-.22+.192*i,.094,.643,.179,.18,.18,0,i*.31)
  }
}
export function wheel(g,x,y,z,r,n,col){
  const node=joint(g,x,y,z),{put,flush}=batcher(node)
  node.scale.setScalar(r)
  put('post',col,0,0,0,.84,.154,.842,pi/2)
  put('enamel',navy,0,0,.043,.631,.094,.63,pi/2)
  put('post',col,0,0,.099,.23,.116,.232,pi/2)
  put('post',cream,0,0,.145,.086,.054,.084,pi/2)
  for(let i=0;i<n;i++){
    const a=i*tau/n
    put('cube',col,.864*Math.cos(a),.864*Math.sin(a),0,.281,3.37/n,.121,0,0,a)
  }
  for(let j=0;j<3;j++)put('cube',col,0,0,.088,.081,1.277,.047,0,0,j*pi/3)
  flush()
  return node
}
function gearPress({g,put,tick}){
  put('walnut',wood,0,.154,0,1.32,.241,.519)
  for(const s of [-1,1])put('giltPost',brass,s*.498,.742,-.142,.068,1.011,.069)
  put('cube',navy,0,1.241,-.146,1.23,.094,.186)
  put('giltPost',gold,0,1.39,-.146,.046,.243,.046)
  put('giltPost',gold,0,1.5,-.146,.043,.597,.043,0,0,pi/2)
  put('giltPost',brass,0,.741,-.142,.053,1.008,.053)
  for(const s of [-1,0,1])put('giltPost',gold,s*.452,s?.559:.931,-.014,.038,.349,.038,pi/2)
  const gears=cogs.map((color,i)=>wheel(g,(i-1)*.452,i%2?.931:.559,.133,i%2?.366:.267,i%2?12:9,color))
  let spun=0
  const extra=spring(2.2,1)
  tick.push((t,dialog,variant,beat)=>{
    // The right wheel lets the whole train run away for a moment.
    spun+=beat.dt*extra(beat.hit<.9&&beat.hit>.4?11:0,beat.dt)
    gears.forEach((m,i)=>m.rotation.z=(i%2?-.75:1)*(t*.74+spun))
  })
}
function clock({g,put,tick}){
  put('enamel',navy,0,.65,0,.587,.251,.59,pi/2)
  put('post',cream,0,.65,.122,.541,.044,.541,pi/2,0,0,true)
  put('hoop',gold,0,.65,.14,.579,.579,.821)
  for(let j=0;j<60;j++){
    if(j%5===0)continue
    const a=j*tau/60
    put('gilt',brass,.504*Math.sin(a),.65+.504*Math.cos(a),.148,.012,.046,.012,0,0,-a)
  }
  for(let j=0;j<12;j++){
    const a=j*tau/12
    put('gem',navy,.46*Math.sin(a),.65+.46*Math.cos(a),.168,.032,.076,.031,0,0,-a)
  }
  for(const side of [-1,1])put('bud',brass,side*.266,.106,0,.114,.111,.138)
  const hour=joint(g,0,.65,.174),minute=joint(g,0,.65,.207)
  mesh(hour,'gem',navy,0,.123,0,.055,.201,.019)
  mesh(minute,'gem',0x9d2432,0,.184,0,.033,.263,.019)
  put('orb',gold,0,.65,.24,.049)
  // Both hands have weight. They swing past the hour and come back to it,
  // and take the short way round when the clock is let go.
  const near=(goal,from)=>goal+tau*Math.round((from-goal)/tau),short=spring(15,.42),long=spring(12,.5)
  let first=true
  tick.push((t,dialog,variant,beat)=>{
    const setting=dialog?.kind==='dial'
    hour.rotation.z=short(near(setting?-dialog.hour*tau/12:-1-t*.027,short.value),beat.dt,first)
    minute.rotation.z=long(near(setting?0:-t*.324,long.value),beat.dt,first)
    first=false
  })
}
function pendant({g,put,tick}){
  for(const s of [-1,1]){
    put('giltPost',brass,s*.485,.671,0,.058,1.342,.058)
    put('giltPost',gold,s*.485,.132,0,.081,.137,.081)
    put('orb',gold,s*.485,1.41,0,.092)
  }
  put('walnut',wood,0,1.312,0,1.28,.151,.37)
  put('walnut',wood,0,.052,0,1.394,.101,.456)
  const arm=joint(g,0,1.269,.043)
  mesh(arm,'post',brass,0,-.442,0,.021,.884,.019)
  mesh(arm,'orb',gold,0,-.919,0,.162,.162,.085)
  mesh(arm,'hoop',cream,0,-.919,.072,.113,.112,.182)
  tick.push((t,dialog)=>arm.rotation.z=dialog?.target==='back'?.69*(.5-dialog.needle):.345*Math.sin(t*3.14))
}

function flowers({put}){
  put('walnut',wood,0,.043,0,1.393,.086,.78)
  put('cube',cream,0,.102,0,1.208,.037,.72)
  for(const s of [-1,1]){
    put('giltPost',gold,s*.666,.287,0,.037,.574,.037)
    put('bud',brass,s*.666,.562,0,.099,.05,.067)
  }
  put('gilt',brass,0,.459,-.273,1.314,.086,.223)
  for(let i=-1;i<=1;i++){
    const x=i*.376,h=.588+.209*Math.cos(i*3)
    put('bud',0x517251,x-.095,.291,.084,.058,.161,.077,.2,0,.79)
    put('bud',0x8bbb62,x+.096,.239,.096,.071,.18,.055,.2,0,-.94)
    put('pole',0x4b8863,x,h*.5,.082,.022,h,.021)
    for(let k=0;k<8;k++){
      const a=k*tau/8
      put('bud',herbs[i+1],x+.108*Math.cos(a),h+.108*Math.sin(a),.084,.113,.066,.057,-.4,0,a)
    }
    put('bud',gold,x,h,.141,.083,.083,.056,0,0,0,true)
  }
}
function cauldron({put,g,tick}){
  // Keep the bowl below the brew. The old solid sphere poked through its surface.
  put('orb',navy,0,.379,0,.569,.321,.569)
  put('enamel',navy,0,.544,0,.49,.167,.49)
  put('giltPost',gold,0,.624,0,.508,.076,.508)
  put('enamel',navy,0,.687,0,.513,.05,.513)
  // The brew turns with the spoon and goes gold as the moment comes near.
  const uniforms={time:roomState.time,turned:{value:0},heat:{value:0}}
  const brew=mesh(g,new T.CircleGeometry(.482,40),new T.ShaderMaterial({uniforms,
    vertexShader:'varying vec2 at;void main(){at=position.xy/.482;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`
      uniform float time,turned,heat;varying vec2 at;
      void main(){
        float r=length(at),a=atan(at.y,at.x)+turned*(1.4-r)+1.9*r;
        float arm=.5+.5*sin(a*3.+r*9.-time*.8),fine=.5+.5*sin(a*7.-r*19.+time*1.7);
        vec3 calm=mix(vec3(.04,.36,.34),vec3(.36,1.02,.86),arm*arm),hot=mix(vec3(.62,.2,.03),vec3(1.5,.98,.34),arm*arm);
        vec3 c=mix(calm,hot,heat)*(.72+.4*fine)+vec3(.8,1.,.9)*pow(arm*fine,7.)*.6;
        c+=mix(vec3(.3,.8,.7),vec3(1.2,.7,.2),heat)*smoothstep(.8,1.,r)*.5;
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`}),0,.742,0)
  brew.rotation.x=-pi/2
  const spoon=joint(g,0,.74,0),handle=batcher(spoon)
  handle.put('veneer',0x9a5a3a,.2,.3,0,.022,.78,.022,0,0,-.32);handle.put('bud',gold,.325,.68,0,.04);handle.flush()
  const heat=spring(7,1),pace=spring(3,1)
  for(const s of [-1,1]){
    put('hoop',gold,s*.539,.491,0,.149,.156,.487)
    put('copper',brass,s*.321,.141,0,.076,.272,.076,0,0,-s*.29)
  }
  staticHalo(g,0,.788,.1,1.806,0x64d9ff,.73)
  const bubbles=Array.from({length:8},(_,i)=>mesh(g,'bud',lit(i%2?0x7affda:0xfadcff),.391*Math.sin(i*2),0,.247*Math.cos(i),.05))
  tick.push((t,dialog,variant,beat)=>{
    const near=dialog?.kind==='time'?1-clamp(Math.abs(dialog.needle-dialog.center)/.34,0,1):beat.hit<2.6?1:0
    uniforms.heat.value=heat(near,beat.dt)
    const by=beat.dt*pace(dialog?.kind==='time'?2.6:beat.hit<2.6?5.2:.35,beat.dt)
    spoon.rotation.y-=by;uniforms.turned.value+=by*.35
  })
  tick.push(t=>bubbles.forEach((m,i)=>{
    const f=(i*.125+t*.716)%1
    m.position.y=.746+f*(.714+.275*Math.sin(i))
    m.scale.setScalar(.046*(1-f*f))
  }))
}
function vials({put}){
  for(const s of [-1,1])put('gilt',brass,s*.692,.434,-.2,.086,.868,.113)
  for(const y of [.088,.731])put('walnut',wood,0,y,-.184,1.443,.1,.442)
  for(let i=0;i<3;i++)bottle(put,(i-1)*.455,.138,-.159,.158,herbs[i],true)
  for(let i=0;i<5;i++)bottle(put,(i-2)*.247,.788,-.154,.109,herbs[i%3])
}
function shard({put,g}){
  // Clear crystal around a warm heart, grown up in a cluster.
  const model=sculptor(g),ware=model.put,clear=ware.glass()
  for(let i=0;i<3;i++){
    const x=(i-1)*.391,h=i%2?.761:.55
    put('giltPost',gold,x,.117,0,.178,.226,.178)
    clear('gem',glass[i],x,h,0,.19,h-.089,.156,0,.35+.8*i,0,.34)
    ware('gem',glass[i],x,h-.03,0,.082,h-.24,.07,0,.9*i,0,.42)
    for(let k=0;k<4;k++){
      const a=k*tau/4+.7+i,tall=.11+.05*Math.cos(k*3+i)
      clear('gem',glass[(i+(k&1))%3],x+.13*Math.sin(a),.25+tall*.7,.13*Math.cos(a),.045,tall,.04,.34*Math.cos(a),a,-.34*Math.sin(a),.4)
    }
    for(const s of [-1,1])put('gem',cream,x+s*.116,h,0,.018,.234,.031,0,0,s*.286)
    put('hoop',brass,x,.409,0,.207,.207,.298,pi/2+.31)
  }
  model.flush('Bench · crystal')
}
function wick({put,g,tick}){
  for(const x of [-.431,0,.431]){
    const h=x===0?.661:.31
    put('giltPost',brass,x,.059,0,.188,.118,.188)
    put('giltPost',gold,x,h*.498,0,.055,h,.055)
    put('bud',brass,x,h,0,.133,.08,.131)
    put('post',cream,x,h+.165,0,.097,.284,.097)
    for(let j=0;j<5;j++){
      const a=tau*j/5+4*x,length=.028+.025*Math.cos(j*7+x*5)
      put('bud',cream,x+.091*Math.sin(a),h+.306-length,.091*Math.cos(a),.026,length+.009,.024)
    }
    put('pole',navy,x,h+.312,0,.016,.105,.016)
    const flame=mesh(g,'bud',lit(0xffa642),x,h+.47,0,.069,.171,.07)
    const flare=halo(g,x,h+.421,.044,1.389,0xff7d22,.74)
    put('bud',0xfff4b0,x,h+.422,.04,.051,.09,.044,0,0,0,true)
    tick.push((t,dialog,variant,beat)=>{
      const leap=1+1.1*Math.exp(-1.7*beat.hit)*(x?.5:1)
      flame.rotation.z=.271*Math.sin(t*7+13*x)
      flame.scale.y=(.181+.022*Math.sin(t*16+x*9))*leap
      flare.scale.setScalar(1.389*leap)
      flare.material.opacity=.73+.173*Math.sin(t*11+x*3)
    })
  }
  // Two sparks that meet over the middle wick exactly on the moment.
  const pair=[0xffc85a,0x9fe4ff].map(c=>halo(g,0,1.36,.05,.42,c,1)),show=spring(9,1)
  tick.push((t,dialog,variant,beat)=>{
    const k=show(dialog?.kind==='time'?1:0,beat.dt)
    pair.forEach((m,i)=>{
      m.visible=k>.02
      if(!m.visible||!dialog)return
      const off=(dialog.needle-dialog.center)*1.05*(i?-1:1)
      m.position.set(off,1.3+.09*Math.cos(off*4)+.02*Math.sin(t*5+i),.05+off*.3)
      m.scale.setScalar(k*(.34+.3*Math.exp(-90*off*off)+.03*Math.sin(t*13+i*2)))
    })
  })
}
export function lantern(put,x,y,z,r,color){
  for(const end of [.15,2.33])put('giltPost',gold,x,y+r*end,z,r*.942,r*.253,r*.942)
  put('bud',color,x,y+r*1.251,z,r*.901,r*1.205,r*.898,0,0,0,true)
  for(let j=0;j<6;j++){
    const a=j*tau/6
    put('copper',brass,x+r*.878*Math.sin(a),y+r*1.231,z+r*.878*Math.cos(a),r*.068,r*2.109,r*.071)
  }
  put('spike',brass,x,y+r*2.847,z,r*1.129,r*.932,r*1.121)
  put('hoop',gold,x,y+r*3.432,z,.249*r,.267*r,.72*r)
}
function casing({put}){
  lantern(put,0,0,0,.338,glass[0])
  for(const s of [-1,1]){
    lantern(put,s*.534,0,.137,.188,glass[s===1?1:2])
    put('bud',cream,s*.344,.663,.277,.067,.271,.03,0,0,-s*.86)
    put('bud',cream,s*.344,.347,.264,.064,.205,.029,0,0,s*.796)
  }
}
function folio({put,g,tick}){
  // One leaf turns over whenever the right volume has been found.
  const leaf=joint(g,0,.63,.02),page=mesh(leaf,new T.PlaneGeometry(.56,.7,10,1).translate(.28,0,0).rotateX(-pi/2),
    new T.MeshLambertMaterial({color:0xffeccb,side:T.DoubleSide,emissive:0x3a2a1c}))
  const flat=page.geometry.attributes.position.clone()
  leaf.rotation.x=.52;leaf.visible=false
  tick.push((t,dialog,variant,beat)=>{
    const a=clamp((beat.hit-.35)/1.1,0,1)
    leaf.visible=a>0&&a<1
    if(!leaf.visible)return
    const u=a*a*(3-2*a),p=page.geometry.attributes.position
    for(let i=0;i<p.count;i++){
      // The free edge lags behind the spine, as paper does.
      const x=flat.getX(i),turn=.32+(pi-.64)*clamp(u*1.35-.35*(x/.56),0,1)
      p.setXY(i,x*Math.cos(turn),x*Math.sin(turn))
    }
    p.needsUpdate=true
  })
  put('giltPost',brass,0,.216,0,.067,.432,.066)
  put('post',wood,0,.071,0,.369,.142,.369)
  for(const side of [-1,1]){
    put('cube',0x823c4e,.29*side,.521,0,.641,.096,.819,.52,0,.32*side)
    put('cube',cream,.29*side,.594,.035,.577,.107,.72,.52,0,.32*side)
    for(let j=0;j<8;j++){
      const z=j*.068-.202
      put('cube',j===0?brass:navy,.29*side,.667-.57*z,z+.035,.44-j%4*.037,.007,.019,.52,0,.32*side)
    }
  }
  put('cube',0xd73640,0,.52,.203,.041,.045,.674,.51)
  for(let i=-1;i<=1;i++){
    put('cube',[0x34825d,0x386197,0x8a496a][i+1],i*.042,.129+i*.092,.451,.67,.082,.317,0,.16*i)
    put('gilt',gold,i*.042,.129+i*.092,.612,.418,.022,.022,0,.16*i)
  }
}
function ink({put,g,tick}){
  for(let i=-1;i<=1;i++){
    const x=i*.435,y=i===0?.293:.2,col=[0xffbc48,0xe9daff,0x5b89ef][i+1]
    put('bud',navy,x,.19,0,y*.878,y*.764,y*.881)
    put('post',col,x,.177,0,y*.899,.082,y*.899)
    put('giltPost',gold,x,.19+y*.67,0,y*.596,.096,y*.596)
    put('post',col,x,.248+y*.67,0,y*.488,.043,y*.486,0,0,0,true)
  }
  const pen=joint(g,-.005,.28,0),feather=batcher(pen),lift=spring(8,.6)
  feather.put('copper',gold,.214,.541,0,.018,1.15,.018,0,0,-.382)
  for(let i=0;i<13;i++){
    const a=i/12
    for(const s of [-1,1])feather.put('bud',i%2?cream:0xfb9b93,.169+.232*a+s*.066,.427+.571*a,.016,.041,.204-.079*a,.033,0,0,-.382-s*.692)
  }
  feather.flush()
  tick.push((t,dialog,variant,beat)=>{
    // Out of the pot and scribbling in the air while an ink is being chosen.
    const k=lift(dialog&&beat.here?1:0,beat.dt)
    pen.position.set(-.005+k*(.06*Math.sin(t*5.1)+.05*Math.sin(t*1.3)),.28+k*(.3+.035*Math.sin(t*10.2)),k*(.18+.03*Math.cos(t*5.1)))
    pen.rotation.set(.12*k*Math.sin(t*5.1+1),0,k*(.1+.09*Math.sin(t*5.1)))
  })
}
function skyChart({put,g,tick}){
  // Draw only when a page turns or a star is traced. All five bookshops
  // share this stand, but each order needs its own constellation.
  const map=texture(512,()=>{}),c=map.image.getContext('2d')
  let lastPage=-1,lastCount=-1
  tick.push((t,dialog,page)=>{
    const count=dialog?.kind==='trace'?dialog.index:0
    if(lastPage===page&&lastCount===count)return
    lastPage=page;lastCount=count
    c.save()
    const n=map.image.width
    c.fillStyle='#191644';c.fillRect(0,0,n,n)
    c.translate(n/2,n/2)
    const rand=random(613)
    for(let j=0;j<600;j++){
      c.fillStyle=j%2?'#a593d6':'#fbefc7'
      c.fillRect(-256+rand()*512,-256+rand()*512,rand()*4,rand()*4)
    }
    c.strokeStyle='#b98775';c.lineWidth=2
    for(const r of [236,229,211,159,111]){
      c.beginPath();c.arc(0,0,r,0,tau);c.stroke()
    }
    for(let i=0;i<60;i++){
      c.rotate(tau/60);c.fillStyle='#ffce8b'
      c.fillRect(-1,-229,2,9+i%5*2)
    }
    const path=patterns[page].map((note,i)=>[(i-2)*77,64*(1-note)])
    c.strokeStyle=['#ffd88b','#efe4ff','#80deff'][page];c.lineWidth=4
    c.beginPath()
    for(const [x,y] of path)c.lineTo(x,y)
    c.stroke()
    for(const [i,[x,y]] of path.entries()){
      c.save();c.translate(x,y)
      c.shadowColor=c.strokeStyle;c.shadowBlur=16
      c.fillStyle=i<count?'#80ffe8':c.strokeStyle
      c.beginPath()
      for(let k=0;k<8;k++){
        c.lineTo(0,k%2?7:21);c.rotate(pi/4)
      }
      c.fill();c.restore()
    }
    c.restore()
    map.needsUpdate=true
  })
  put('walnut',wood,0,.627,0,1.24,1.243,.174,-.267)
  mesh(g,new T.PlaneGeometry(1.149,1.149),new T.MeshBasicMaterial({map}),0,.656,.09).rotation.x=-.267
  for(const s of [-1,1])put('giltPost',gold,0,.651+s*.551,.11-s*.152,.047,1.255,.045,0,0,pi/2)
}
function tins({put}){
  for(let i=-1;i<=1;i++){
    const x=i*.443,h=i===0?.626:.464,c=[0xe04e66,0x329284,0xf5d79c][i+1]
    put('post',c,x,h*.5,0,.187,h,.187)
    for(const y of [.047,h-.047])put('giltPost',gold,x,y,0,.197,.047,.198)
    put('gem',cream,x,h*.533,.18,.084,.13,.019)
    put('enamel',navy,x,h,0,.169,.029,.168)
    for(let j=-2;j<=2;j++){
      put('bud',j%2?0x5bab64:0x9abc58,x+j*.057,h+.071,0,.052,.166,.058,.233*j,0,-j*.518)
      put('bud',c,x+j*.052,h+.115,-.036,.067)
    }
  }
  cup(put,0,.012,.521,.163)
}

const stations={
  inn:[kettle,cakes,apiary],bakery:[knead,oven,ctx=>sugar(ctx,true)],
  clockworks:[gearPress,clock,pendant],apothecary:[flowers,cauldron,vials],
  lanterns:[shard,wick,casing],library:[folio,ink,skyChart],
  teahouse:[tins,ctx=>kettle(ctx,true),ctx=>sugar(ctx,false)]
}
const turns=[pi/2,-pi/2,.57]

export function benches(root,batch){
  // Nyx leans over these tables, so their edges are turned finer than a post.
  geo.salver??=new T.CylinderGeometry(1,1,1,44)
  stationKeys.forEach((key,i)=>{
    const {x,z}=furniture[key],put=frame(batch,x,0,z,turns[i])
    staticShadow(root,x,.002,z,2.83,2.72,.77)
    for(const [y,r,h,col,kind='post'] of [[.067,.664,.126,wood,'board'],[.148,.596,.062,brass,'salverRim'],[.374,.243,.409,navy],
      [.416,.257,.071,gold],[.613,.426,.133,brass],[.751,.962,.174,wood,'board'],[.841,.989,.063,gold,'salverRim'],[.891,.968,.043,navy,'salver']]){
      put(kind,col,0,y,0,r,h,r)
    }
    for(let j=0;j<12;j++){
      const a=j*tau/12,u=Math.sin(a),b=Math.cos(a)
      put('bud',brass,u*.443,.404,b*.443,.074,.379,.065,.279,a)
      put('gem',cream,u*.96,.745,b*.96,.056,.053,.039,0,a,0,true)
    }
    put('ring',gold,0,.918,0,.866,.866,.27,pi/2)
  })
}

export function workshops(root,trade){
  const ticks=[[],[],[]]
  const stands=stationKeys.map((key,i)=>{
    const {x,z}=furniture[key],g=joint(root,x,.925,z),batch=batcher(g)
    g.rotation.y=turns[i]
    stations[trade][i]({put:batch.put,g,tick:ticks[i]})
    batch.flush()
    return g
  })
  const bounce=stands.map(()=>({hit:Infinity,miss:Infinity,dt:0,here:false}))
  return (t,dialog,occluded,variant,beat)=>{
    stands.forEach((stand,i)=>{
      const mine=bounce[i],key=stationKeys[i]
      mine.dt=beat.dt;mine.here=dialog?.target===key
      mine.hit=beat.station===key?beat.hit:Infinity;mine.miss=beat.wrongAt===key?beat.miss:Infinity
      for(const update of ticks[i])update(t,mine.here?dialog:null,variant,mine)
      // The bench takes the weight of what lands on it, and shakes its head
      // at a mistake. Both die away within a second.
      const land=mine.hit-.52,dip=land>0&&land<2?Math.exp(-6*land)*Math.cos(land*19):0,no=shake(mine.miss,4,22)
      stand.scale.set(1+.035*dip,1-.07*dip,1+.035*dip)
      stand.rotation.z=.04*no
      stand.visible=!occluded(stand.position,.899,2.47)
    })
  }
}
