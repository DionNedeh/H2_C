import * as T from 'three'
import {mergeFixed,pointScale} from './rendering.js'
import {v,tau} from './motion.js'
import {joint,mesh,staticHalo,texture,staticShadow,random,batcher,rgb} from './art.js'
import parlourURL from '../assets/parlour.png'

const gold=0xeab169,brass=0xb56a39,oak=0x703837,ebony=0x341d30,cream=0xffdea2
const pi=Math.PI
const rugRadius=3.09,rugCenter=1.07
export const frame=(batch,x,y,z,angle=0)=>{
  const matrix=new T.Matrix4().makeRotationY(angle)
  matrix.setPosition(x,y,z)
  return batch.inFrame(matrix)
}

export function loadFabrics(){
  const atlas=new T.TextureLoader().load(parlourURL)
  atlas.colorSpace=T.SRGBColorSpace
  return ()=>{
    const maps={}
    for(const [id,x,y] of [['rug',0,1],['glass',1,1],['silk',0,0],['sky',1,0]]){
      const map=atlas.clone()
      map.offset.set(x*.5+.006,y*.524+.006)
      map.repeat.set(.488,y?.464:.512)
      map.anisotropy=4
      maps[id]=map
    }
    return maps
  }
}

// Inlaid border and bookmatched grain cut from the same curved strokes.
function walnut(){
  const rand=random(37)
  const map=texture(1024,(c,n)=>{
    c.fillStyle='#2d1820';c.fillRect(0,0,n,n)
    const h=n/24
    for(let row=0;row<24;row++)for(let j=-1;j<4;j++){
      const x=(j+(row*5%7)/7)*n/4,y=row*h
      c.save()
      c.beginPath();c.rect(x+1,y+1,n/4-2,h-2);c.clip()
      c.fillStyle='hsl('+(10+10*rand())+' 38% '+(28+7*rand())+'%)'
      c.fillRect(x,y,n/4,h)
      const knot=x+45+145*rand(),cy=y+h*.5
      for(let i=-2;i<35;i++){
        const dy=y+i*h/32
        c.beginPath();c.moveTo(x,dy)
        c.bezierCurveTo(knot-36,dy+rand()*4,knot-36,dy,knot,dy+5*Math.sin((dy-cy)*.16))
        c.bezierCurveTo(knot+52,dy,knot+35,dy+rand()*3,x+n/4,dy)
        c.strokeStyle=rand()>.44?'#30142524':'#ffbf7621'
        c.lineWidth=.25+rand();c.stroke()
      }
      c.fillStyle='#ffc47754';c.fillRect(x+1,y+1,n/4,1.2)
      c.restore()
    }
    for(const margin of [66,68,92,95]){
      c.strokeStyle=margin<92?'#ba7c46':'#eac38b';c.lineWidth=1.4
      c.strokeRect(margin,margin,n-margin*2,n-margin*2)
    }
    for(let k=0;k<4;k++){
      for(let i=0;i<36;i++){
        const x=80+i*24
        c.fillStyle=i%2?'#d9a56e':'#392138'
        c.beginPath();c.moveTo(x,71);c.lineTo(x+10,80);c.lineTo(x,89);c.lineTo(x-10,80);c.fill()
      }
      c.translate(n,0);c.rotate(pi/2)
    }
    // A narrow contact shadow for the rug, including the Light preset.
    const scale=n/14.06,half=rugRadius*scale
    c.shadowBlur=12;c.shadowColor='#210e1ddd';c.fillStyle='#301623'
    c.fillRect(n/2-half+1,n/2+scale*rugCenter-half+1,2*half-2,2*half-2)
  })
  map.anisotropy=8
  return map
}

// One continuous piece of cloth, including a rounded bound edge and
// two rows of knotted fringe. Keep the pile below the projected glass.
function wovenRug(){
  const p=[],uv=[],color=[],index=[]
  function stitch(x,y,h,shade){
    p.push(x,y,h)
    uv.push(.5+x/(2*rugRadius),.5+T.MathUtils.clamp(y/rugRadius,-1,1)*.5)
    color.push(shade,shade,shade)
  }
  const corners=[[-1,-1],[1,-1],[1,1],[-1,1]]
  for(const [margin,h,shade] of [[0,.002,.42],[.016,.011,1.31],[.038,.01,1],[.054,.008,.78],[.08,.009,1]]){
    const r=rugRadius-margin,base=p.length/3
    for(const [x,y] of corners)stitch(x*r,y*r,h,shade)
    if(base)for(let i=0;i<4;i++){
      const k=base+i,j=base+(i+1)%4
      index.push(k-4,j-4,k,k,j-4,j)
    }
  }
  const k=p.length/3-4
  index.push(k,k+1,k+2,k,k+2,k+3)
  for(const side of [-1,1])for(let i=-46;i<=46;i++){
    const x=i*.066,tip=rugRadius+.078+.017*Math.cos(i*2.7)
    const base=p.length/3
    for(const [y,w,h,c] of [[rugRadius-.012,.013,.003,.69],[rugRadius+.019,.01,.007,1.64],[tip,.026,.002,1.11]]){
      stitch(x-side*w,side*y,h,c);stitch(x+side*w,side*y,h,.79*c)
      const j=p.length/3-2
      if(j>base)index.push(j-2,j-1,j,j,j-1,j+1)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('color',new T.Float32BufferAttribute(color,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(index);g.computeVertexNormals()
  return g
}

// Pinch pleats at the tiebacks. Gold braid is dyed into the velvet.
function drapery(side){
  const geometry=new T.PlaneGeometry(1,1,72,54)
  const p=geometry.attributes.position,colors=[]
  for(let i=0;i<p.count;i++){
    const u=p.getX(i)+.5,t=.5-p.getY(i),a=tau*(u*5+.085*Math.sin(t*5))
    const tie=Math.exp(-68*(t-.63)**2)
    const folds=.5+.5*Math.sin(a)
    // Draw the inner edge aside for the minute hand's complete orbit.
    // Leave the supporting rail, outer edge and tieback in place.
    const gather=t<.62?.439*Math.sin(pi*t/.62)**2:0
    const x=2.45-.72*Math.exp(-12*t*t)+.185*tie+(u-.5)*(1.03-.59*tie+.4*Math.cos(6*t))+gather*(1-u)
    const y=6.09-5.99*t+.089*t**6*Math.cos(a)
    const z=-6.43+.135*Math.cos(a)*(1-.51*tie)+.16*Math.cos(8*t)
    p.setXYZ(i,side*x,y,z)
    const hem=t>.95&&t<.98||u<.025||u>.975||Math.abs(t-.63)<.023
    const c=rgb(hem?gold:0xffffff).multiplyScalar(.54+.46*folds)
    colors.push(c.r,c.g,c.b)
  }
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geometry.computeVertexNormals()
  return geometry
}

function lunette(root,batch,maps){
  const {put}=batch,y=3.5,z=-6.734
  const disc=new T.CircleGeometry(2.185,80)
  const glass=new T.MeshBasicMaterial({map:maps.glass,color:rgb(0xffffff).multiplyScalar(1.72)})
  mesh(root,disc,glass,0,y,z)
  for(const [r,c,d] of [[2.29,ebony,-.03],[2.127,gold,.057],[2.328,brass,.092],[1.98,gold,.08],[1.28,gold,.12],[.71,cream,.131]]){
    put(r===2.29?'hoop':'ring',c,0,y,z+d,r,r,2.3,0,0,0,c===cream)
  }
  for(let i=0;i<60;i++){
    const a=i*tau/60,x=Math.sin(a),h=Math.cos(a),major=i%5===0
    put('gem',major?cream:gold,2.237*x,y+2.237*h,z+.164,major?.079:.031,major?.138:.08,.042,0,0,-a,major)
    if(major){
      put('gem',gold,1.86*x,y+1.86*h,z+.14,.06,.19,.046,0,0,-a)
      put('bud',0xffd477,1.73*x,y+1.73*h,z+.152,.035,.035,.035,0,0,0,true)
    }
  }
  // Mount the pierced hands on separate levels of the same axle.
  put('giltPost',brass,0,y,z+.276,.084,.554,.084,pi/2)
  const satellite=joint(root,0,y,z+.304),minute=joint(root,0,y,z+.542)
  mesh(satellite,'orb',brass,0,0,0,.184,.184,.12)
  mesh(minute,'bud',new T.MeshBasicMaterial({color:cream}),0,0,.04,.074)
  for(const [arm,r,name] of [[satellite,1.28,'hour'],[minute,1.98,'minute']]){
    arm.name='Lunette · '+name
    const hand=new T.Shape()
    hand.moveTo(0,-.34)
    const points=[[.075,-.25],[.032,-.13],[.032,.48*r],[.096,.61*r],[.028,.77*r],[.028,r]]
    for(const [x,h] of points)hand.lineTo(x,h)
    for(const [x,h] of points.reverse())hand.lineTo(-x,h)
    hand.closePath()
    const eye=new T.Path()
    eye.moveTo(0,.547*r);eye.lineTo(-.041,.61*r);eye.lineTo(0,.688*r);eye.lineTo(.041,.61*r);eye.closePath()
    hand.holes.push(eye)
    const brasswork=new T.ExtrudeGeometry(hand,{depth:.027,bevelThickness:.006,bevelSize:.005,bevelSegments:1})
    mesh(arm,brasswork.translate(0,0,-.0135),gold)
    mesh(arm,'orb',0x704ba6,0,r,0,.128)
    mesh(arm,'ring',cream,0,r,0,.195,.195,.81).rotation.x=.413
    staticHalo(arm,0,r,.121,.7,0xff8cfd,.47)
  }
  staticHalo(root,0,y,z+.6,7,0x5792ff,.24)
  // Diluted reflection travelling out across the boards below the glass.
  const pool=mesh(root,new T.CircleGeometry(1,64),new T.MeshBasicMaterial({
    transparent:true,map:maps.glass,opacity:.14,depthWrite:false,blending:T.AdditiveBlending
  }),.45,.016,-1.61,2.49,5.19,1)
  pool.rotation.set(-pi/2,-.001,-.218)
  return t=>{
    satellite.rotation.z=.95-t*.049
    minute.rotation.z=-1.38+t*.143
    pool.material.opacity=.12+.027*Math.sin(t*.8)
  }
}

function timber(batch){
  for(let j=0;j<4;j++){
    const put=frame(batch,-7*Math.sin(j*pi/2),0,-7*Math.cos(j*pi/2),j*pi/2)
    put('walnut',ebony,0,.61,0,14,1.22,.155)
    for(const y of [.102,1.19,5.83,6.21]){
      put('walnut',oak,0,y,.09,14,.17,.23)
      put('gilt',gold,0,y+.07,.21,14,.032,.039)
    }
    for(let i=-6;i<=6;i++){
      put('walnut',oak,i,.624,.096,.903,.786,.061)
      put('gilt',brass,i,.624,.14,.704,.571,.041)
      put('walnut',ebony,i,.624,.166,.65,.53,.045)
      put('gem',gold,i,.624,.201,.074,.145,.034)
      put('gilt',gold,i,6.05,.13,.118,.115,.059,0,0,.785)
    }
    for(const x of [-6.7,-3.39,3.39,6.7]){
      put('enamel',ebony,x,3.17,.17,.209,6.34,.199)
      for(const y of [.34,1.14,4.9,5.04,5.54,6]){
        put('post',y===5.54?oak:brass,x,y,.17,.261,.093,.258)
        put('giltPost',gold,x,y+.069,.17,.228,.049,.229)
      }
      put('copper',brass,x,3,.37,.036,3.57,.026)
    }
  }
  for(const z of [-6.62,-3.35,0,3.35,6.62]){
    batch.put('walnut',oak,0,6.205,z,13.98,.432,.25)
    batch.put('gilt',brass,0,5.99,z,13.98,.044,.181)
    for(const side of [-1,1]){
      for(let i=0;i<9;i++){
        const a=pi/18*(i+.5)
        const x=(4.59+2.13*Math.cos(a))*side,y=3.99+2*Math.sin(a)
        batch.put('walnut',oak,x,y,z,.259,.422,.243,0,0,side*a)
        batch.put('gilt',brass,x-.112*Math.cos(a)*side,y-.112*Math.sin(a),z,.042,.413,.257,0,0,side*a)
      }
      batch.put('copper',brass,side*5.9,5.79,z,.044,.71,.044)
      batch.put('bud',gold,side*5.9,5.58,z,.075)
    }
  }
}

function transom(root,batch,maps){
  const put=frame(batch,0,0,7,pi)
  put('walnut',ebony,0,1.49,.19,2.84,2.98,.36)
  put('bud',ebony,0,2.97,.185,1.59,1.58,.182)
  const arch=mesh(root,new T.CircleGeometry(1.25,48,0,pi),new T.MeshBasicMaterial({map:maps.sky}),0,2.98,6.595)
  arch.rotation.y=pi
  for(const r of [1.38,1.215]){
    const curve=new T.TorusGeometry(r,r>1.36?.113:.036,8,40,pi)
    mesh(root,curve,gold,0,2.98,6.57)
  }
  for(let i=1;i<8;i++){
    const a=i*pi/8
    put('copper',brass,.613*Math.cos(a),2.98+.613*Math.sin(a),.46,.019,1.23,.019,0,0,a-pi/2)
  }
  for(const s of [-1,1]){
    const x=s*.625
    put('walnut',oak,x,1.5,.331,1.206,2.92,.096)
    put('giltPost',gold,s*1.378,1.51,.391,.103,3.02,.116)
    put('gilt',gold,x,1.078,.39,.955,1.62,.038)
    put('walnut',ebony,x,1.078,.41,.856,1.511,.037)
    put('gem',brass,x,1.078,.454,.318,.55,.041)
    put('gem',gold,x,1.078,.488,.198,.361,.03)
    put('gem',cream,x,1.078,.521,.061,.119,.03,0,0,0,true)
    put('enamel',ebony,x,2.46,.392,.38,.069,.38,pi/2)
    put('hoop',gold,x,2.46,.43,.351,.351,.622)
    for(let i=0;i<8;i++){
      const a=i*tau/8
      put('gem',gold,x+.153*Math.cos(a),2.46+.153*Math.sin(a),.431,.062,.155,.039,0,0,a-pi/2)
    }
    put('bud',cream,x,2.46,.472,.069,.069,.058,0,0,0,true)
    put('gilt',brass,s*.173,1.066,.443,.136,.34,.05)
    put('casing',ebony,s*.173,1.066,.471,.096,.283,.018)
    put('bud',gold,s*.173,1.123,.533,.074,.074,.091)
    put('gem',gold,s*.173,.998,.484,.023,.048,.012)
    for(const y of [.21,1.99,2.87]){
      put('gilt',brass,x,y,.41,1.146,.069,.074)
      put('copper',gold,s*1.219,y,.426,.031,.154,.031)
      put('bud',cream,s*1.091,y,.473,.047)
    }
  }
  put('cube',cream,0,.037,.468,2.52,.044,.206,0,0,0,true)
  put('cube',0xffbd64,0,1.49,.38,.018,2.98,.016,0,0,0,true)
  for(const s of [-1,1]){
    const x=s*2.34
    put('copper',gold,x,3.42,.387,.025,2.26,.019)
    put('copper',brass,x,4.52,.2,.044,.486,.056,pi/2)
    put('bud',gold,x,4.53,.457,.078)
    put('gem',cream,x,2.38,.387,.121,.279,.121,0,0,0,true)
    for(const y of [2.08,2.67])put('giltPost',brass,x,y,.387,.137,.106,.137)
    put('spike',gold,x,2.84,.387,.178,.314,.178)
    put('gem',gold,x,1.852,.387,.069,.333,.069)
    staticHalo(root,x,2.37,6.55,2.52,0xff9a38,.63)
  }
}

function lights(root,batch,lamps){
  function sconce(x,z,angle,dye){
    const put=frame(batch,x,0,z,angle),y=2.66
    put('bud',brass,0,y,.453,.2,.33,.142)
    put('copper',gold,0,y-.228,.527,.044,.33,.045,pi/2)
    put('giltPost',brass,0,y-.175,.68,.139,.165,.139)
    for(const h of [-.084,.27]){
      put('giltPost',gold,0,y+h,.68,.164,.049,.163)
      put('bud',brass,0,y+h*1.48,.68,.093,.072,.091)
    }
    put('orb',dye,0,y+.1,.68,.147,.229,.147,0,0,0,true)
    put('spike',brass,0,y+.384,.68,.193,.203,.193)
    put('bud',gold,0,y+.51,.68,.044)
    for(let i=0;i<4;i++){
      const a=i*tau/4
      put('copper',gold,.116*Math.cos(a),y+.1,.68+.116*Math.sin(a),.014,.344,.014)
    }
    const p=v(x+.943*Math.sin(angle),y+.1,z+.943*Math.cos(angle))
    staticHalo(root,...p.toArray(),2.36,dye,.69)
    lamps.push(Object.assign(p,{color:dye,power:6.7}))
  }
  for(const s of [-1,1]){
    sconce(3.39*s,-7,0,0xffb966)
    sconce(7*s,-3.39,-pi/2*s,0xc39bff)
    sconce(7*s,3.39,-pi/2*s,0xffb25c)
    sconce(3.39*s,7,pi,0xffbb69)
  }
}

function chandlery(root){
  const chain=joint(root,0,5.37,0),wheel=joint(chain)
  const {put,flush}=batcher(wheel)
  put('giltPost',brass,0,.71,0,.076,1.47,.076)
  put('bud',gold,0,0,0,.276,.225,.276)
  put('gem',0xffcd88,0,-.274,0,.126,.251,.127,0,0,0,true)
  for(const r of [.66,1.63,1.75])put('ring',gold,0,0,0,r,r,1.5,pi/2)
  for(let i=0;i<12;i++){
    const a=tau*i/12,x=Math.sin(a),z=Math.cos(a)
    put('copper',brass,x*.875,.01,z*.875,.022,1.788,.021,pi/2,a)
    put('gem',gold,x*.7,-.132,z*.7,.038,.159,.038)
    put('bud',brass,x*1.63,0,z*1.63,.114,.114,.114)
    if(i%2===0){
      put('post',cream,x*1.63,.214,z*1.63,.056,.304,.056)
      put('bud',0xffb448,x*1.63,.419,z*1.63,.059,.117,.059,0,0,0,true)
      put('bud',0xffffcb,x*1.63,.397,z*1.63,.064,.057,.067,0,0,0,true)
      staticHalo(wheel,x*1.63,.443,z*1.63,1.181,0xff9a43,.74)
    }else{
      put('copper',gold,x*1.63,-.155,z*1.63,.016,.281,.017)
      put('gem',i===3?0xff99df:0x96c7ff,x*1.63,-.313,z*1.63,.093,.174,.093,0,0,0,true)
      put('ring',brass,x*1.63,-.317,z*1.63,.209,.209,.58,.35,a,.25)
      put('copper',gold,x*.815,.552,z*.815,.018,1.99,.018,-.976,a)
    }
  }
  flush()
  return (t,camera)=>{
    chain.visible=camera.position.y<4.15||Math.hypot(camera.position.x,camera.position.z)>2.41
    wheel.rotation.y=t*.078
  }
}

function atmosphere(root){
  const rand=random(9427),geometry=new T.BufferGeometry(),count=279
  const seed=new Float32Array(count*3),colors=new Float32Array(count*3)
  for(let i=0;i<count;i++){
    seed.set([12*rand()-6,rand()*5.91,rand()*12-6],3*i)
    rgb([0xffcf73,0xe592ff,0xffead7][i%3]).toArray(colors,i*3)
  }
  geometry.setAttribute('position',new T.BufferAttribute(seed,3))
  geometry.setAttribute('color',new T.BufferAttribute(colors,3))
  const sparks=new T.Points(geometry,new T.ShaderMaterial({
    uniforms:{time:{value:0},pointScale},transparent:true,depthWrite:false,blending:T.AdditiveBlending,vertexColors:true,
    vertexShader:`
      uniform float time,pointScale;
      varying vec3 tint;
      void main(){
        float a=time*.62+position.x*13.+position.z;
        vec3 pos=position+.32*vec3(cos(a*.83),sin(a),cos(a*.46));
        vec4 mv=modelViewMatrix*vec4(pos,1.);
        tint=color*(.14+.69*pow(.5+.5*sin(a*3.27),3.));
        gl_Position=projectionMatrix*mv;
        gl_PointSize=pointScale*clamp((18.+9.*cos(a*4.))/(-mv.z),1.,12.);
      }`,
    fragmentShader:`
      varying vec3 tint;
      void main(){
        float d=length(gl_PointCoord-.5);
        gl_FragColor=vec4(tint,1.-smoothstep(.02,.49,d));
        #include <colorspace_fragment>
      }`
  }))
  root.add(sparks)
  return t=>sparks.material.uniforms.time.value=t
}

export function parlour(root,maps,lamps){
  const batch=batcher(root),{put}=batch
  const floor=mesh(root,new T.PlaneGeometry(14.06,14.06),new T.MeshStandardMaterial({map:walnut(),roughness:.51}))
  floor.rotation.x=-pi/2;floor.receiveShadow=true
  const carpet=mesh(root,wovenRug(),new T.MeshLambertMaterial({map:maps.rug,vertexColors:true}),0,0,rugCenter)
  carpet.name='Parlour · woven rug'
  carpet.rotation.x=-pi/2;carpet.receiveShadow=true
  const silk=new T.MeshLambertMaterial({map:maps.silk})
  const plane=new T.PlaneGeometry(7.01,6.41)
  for(let j=0;j<4;j++){
    const a=j*pi/2,s=Math.sin(a),c=Math.cos(a)
    for(const side of [-1,1]){
      const panel=mesh(root,plane,silk,-7*s+3.5*side*c,3.2,-7*c-3.5*side*s)
      panel.rotation.y=a
    }
    staticShadow(root,-6.8*s,.001,-6.8*c,j%2?3:18,j%2?18:3,.81)
  }
  put('walnut',ebony,0,6.44,0,14,.1,14)
  timber(batch)
  transom(root,batch,maps)
  lights(root,batch,lamps)
  const velvet=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
  for(const side of [-1,1]){
    mesh(root,drapery(side),velvet).name='Lunette · curtain'
    put('giltPost',gold,2.67*side,2.32,-6.38,.331,.094,.322)
    put('copper',gold,2.49*side,2.043,-6.142,.029,.537,.03)
    put('spike',oak,2.49*side,1.683,-6.142,.098,.352,.097)
    put('giltPost',gold,2.49*side,1.777,-6.142,.052,.084,.052)
    for(let j=-2;j<=2;j++)put('gem',cream,2.49*side+j*.028,1.61,-6.063,.014,.14,.012)
  }
  put('giltPost',brass,0,6.081,-6.31,.079,6.626,.079,0,0,pi/2)
  for(const side of [-1,1]){
    put('bud',gold,3.177*side,6.081,-6.313,.126)
    put('copper',brass,3.177*side,6.081,-6.589,.052,.609,.052,pi/2)
  }
  mergeFixed(root,root.children.filter(o=>o.material===silk||o.material===velvet))
  const orbit=lunette(root,batch,maps),sparkle=atmosphere(root),chandelier=chandlery(root)
  batch.flush()
  // Keep the roof from extinguishing the animated key light.
  for(const child of root.children)if(child.isInstancedMesh)child.castShadow=false
  return (t,camera,palette)=>{
    velvet.color.set(palette.velvet)
    silk.color.set(palette.wall)
    carpet.material.color.set(palette.rug)
    orbit(t);sparkle(t);chandelier(t,camera)
  }
}
