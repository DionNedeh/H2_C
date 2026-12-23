import * as T from 'three'
import {mesh,texture,random} from './art.js'
import {tau} from './motion.js'
import {roofHeight} from './crossing.js'
import {localLights} from './lamplight.js'

const brass=0xcf8e50,edge=0xf7d59b,blue=0x144063,dark=0x272235
// A single etched roof skin, shared by all carriages. The two halves
// read the right way up from opposite sides of the line.
function carriageLivery(){
  const rnd=random(6492)
  const map=texture(1024,(c,n)=>{
    // Deep blue at the eaves, brighter along the curved shoulder.
    const enamel=c.createLinearGradient(0,0,0,n)
    for(const [t,col] of [[0,'#0b172d'],[.16,'#235575'],[.5,'#102d4b'],[.84,'#235575'],[1,'#0b172d']]){
      enamel.addColorStop(t,col)
    }
    c.fillStyle=enamel;c.fillRect(0,0,n,n)
    for(let i=0;i<18000;i++){
      c.fillStyle=rnd()>.45?'#c3eeff16':'#1a124d2d'
      c.fillRect(n*rnd(),n*rnd(),rnd()*10,1+rnd())
    }
    const star=(x,y,s)=>{
      c.beginPath()
      for(let k=0;k<8;k++){
        const a=tau*k/8,r=k%2?s*.26:s
        c.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r)
      }
      c.closePath();c.fill()
    }
    for(let side=0;side<2;side++){
      c.save();if(side){c.translate(n,n);c.rotate(Math.PI)}
      c.translate(n,n*.5);c.rotate(Math.PI)
      const grad=c.createLinearGradient(0,0,0,470)
      grad.addColorStop(0,'#b06c46');grad.addColorStop(.26,'#fff6bc')
      grad.addColorStop(.47,'#d09459');grad.addColorStop(.64,'#ffcf81');grad.addColorStop(1,'#7e4a45')
      c.fillStyle=c.strokeStyle=grad
      for(const [y,w] of [[18,13],[36,3],[272,3],[282,1],[332,4],[413,2],[418,4]])c.fillRect(0,y,n,w)
      // Overlapping scallops at the eave, with the screw heads centred
      // above the points. Use the same 16 bays on both sides.
      for(let j=0;j<16;j++){
        const x=32+64*j
        star(x,307,j%2?8:14)
        c.lineWidth=3
        c.beginPath();c.arc(x,365,7,0,tau);c.stroke()
        c.beginPath();c.arc(x,365,2,0,tau);c.fill()
        c.beginPath();c.moveTo(x-32,419)
        c.quadraticCurveTo(x-23,466,x,479);c.quadraticCurveTo(x+23,466,x+32,419)
        c.fillStyle=j%2?'#722943':'#923448';c.fill();c.stroke()
        c.fillStyle=grad;star(x,442,10)
      }
      c.textAlign='center';c.textBaseline='middle'
      c.shadowColor='#090e24';c.shadowBlur=6;c.shadowOffsetY=6
      // Keep the name clear of the boarding step, which covers the
      // first 178 pixels of the crown on the passenger coach.
      c.font='bold 46px Georgia';c.fillText('V E S P E R',512,205)
      c.font='21px Georgia';c.fillText('✦    M I D N I G H T    ✦',512,248)
      c.shadowColor='transparent'
      for(const side of [-1,1]){
        c.save();c.translate(512,158);c.scale(side,1)
        c.beginPath();c.moveTo(495,-85);c.bezierCurveTo(246,-81,382,26,216,-6)
        c.bezierCurveTo(304,-10,268,-81,228,-51);c.stroke()
        c.beginPath();c.moveTo(495,85);c.bezierCurveTo(329,90,358,15,172,53);c.stroke()
        for(let j=0;j<7;j++){
          const x=215+j*23,y=52+28*Math.cos(j*.64+2.1)
          c.beginPath();c.ellipse(x,y,16,5,-.7+.23*j,0,tau);c.fill()
        }
        star(227,-56,19);star(321,-54,12);star(428,3,32)
        c.restore()
      }
      // Register the painted seams to the four raised hoops.
      for(const z of [-1.59,-1.34,1.34,1.59]){
        const x=n*(.5+z/3.287)
        c.fillStyle='#0b0e2285';c.fillRect(x-13,0,26,513)
        c.fillStyle=grad
        c.fillRect(x-6,0,12,513)
        c.fillStyle='#ffe0a7';c.fillRect(x-5,0,2,513);c.fillStyle=grad
      }
      c.restore()
    }
  })
  map.anisotropy=4
  const roof=new T.PlaneGeometry(1,1,1,40),p=roof.attributes.position
  for(let i=0;i<p.count;i++){
    const a=p.getY(i)*Math.PI
    p.setXYZ(i,-.813*Math.sin(a),1.974+.387*Math.cos(a),-3.287*p.getX(i))
  }
  roof.computeVertexNormals()
  const finish=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.002,metalness:.23,roughness:.32,side:T.DoubleSide})
  finish.onBeforeCompile=localLights
  return {roof,finish}
}

// Use the engine's arc length for the drive wheels. They coast with the
// train and come to rest without spinning under a stationary carriage.
function spokes(){
  const g=new T.BoxGeometry(),m=new T.MeshStandardMaterial({metalness:.47,roughness:.37})
  m.onBeforeCompile=localLights
  const axis=new T.Object3D(),color=new T.Color()
  return (group,engine)=>{
    const wheels=new T.InstancedMesh(g,m,engine?48:24)
    wheels.name=engine?'Locomotive · coupling rods':'Carriage · spokes'
    wheels.instanceMatrix.setUsage(T.DynamicDrawUsage)
    wheels.boundingSphere=new T.Sphere(new T.Vector3(0,.391,0),1.41)
    group.add(wheels)
    let n=0,paint=true
    function part(tint,x,y,z,w,h,d,roll){
      axis.position.set(x,y,z)
      axis.scale.set(w,h,d)
      axis.rotation.x=roll
      axis.updateMatrix()
      if(paint)wheels.setColorAt(n,color.set(tint))
      wheels.setMatrixAt(n++,axis.matrix)
    }
    return angle=>{
      n=0
      for(const side of [-1,1]){
        // Quarter the locomotive's cranks. The three pins on each side
        // carry one horizontal rod, whether coasting forward or in reverse.
        const a=angle+(side<0?Math.PI/2:0)
        const y=.116*Math.cos(a),z=.116*Math.sin(a)
        for(let k=-1;k<=1;k++){
          for(let j=0;j<4;j++)part(0xe8b274,side*.788,.391,.95*k,.019,.313,.018,a+j*Math.PI/4)
          if(!engine)continue
          part(0xa34938,side*.796,.391-y,.95*k-z,.023,.058,.161,a)
          part(brass,side*.807,.391+y,.95*k+z,.051,.065,.065,a)
          part(edge,side*.833,.391+y,.95*k+z,.006,.031,.031,a+Math.PI/4)
        }
        if(engine){
          part(0x94414a,side*.825,.391+y,z,.009,.052,1.907,0)
          for(const lip of [-1,1])part(edge,side*.827,.391+y+.022*lip,z,.009,.009,1.885,0)
        }
      }
      paint=false
      wheels.instanceMatrix.needsUpdate=true
    }
  }
}
// One flexible gangway per coupling. The two end frames are taken directly
// from their coaches, so the outside of a bend can open as the inside folds.
function gangways(scene,cars){
  const section=[[-.31,.33],[.31,.33],[.399,.57],[.399,1.603],
    [.301,1.749],[0,1.817],[-.301,1.749],[-.399,1.603],[-.399,.57]]
  const steps=12,sides=section.length,stride=sides*(steps+1)
  const coords=new T.BufferAttribute(new Float32Array(3*stride*(cars.length-1)),3)
  coords.setUsage(T.DynamicDrawUsage)
  const indices=[],colors=[],profile=[],tint=new T.Color()
  for(let k=0;k<=steps;k++){
    const band=k===1||k===steps-1,outer=k%2===1
    const pigment=band?0xc48656:outer?0x644660:0x251c36
    for(const [x,y] of section){
      const scale=outer?1.116:1
      profile.push(new T.Vector3(x*scale,1+(y-1)*scale,0))
      tint.set(pigment).multiplyScalar(.38+.39*y)
      colors.push(tint.r,tint.g,tint.b)
    }
  }
  for(let i=0;i<cars.length-1;i++)for(let k=0;k<steps;k++)for(let j=0;j<sides;j++){
    const p=i*stride+k*sides,q=p+j,r=p+(j+1)%sides
    indices.push(q,q+sides,r,r,q+sides,r+sides)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',coords)
  g.setAttribute('color',new T.Float32BufferAttribute(Array(cars.length-1).fill(colors).flat(),3))
  g.setIndex(indices)
  g.boundingSphere=new T.Sphere(new T.Vector3(),12)
  const m=mesh(scene,g,new T.MeshBasicMaterial({vertexColors:true}))
  m.name='Midnight express · concertina connections'
  const a=new T.Vector3(),b=new T.Vector3()
  return ()=>{
    g.boundingSphere.center.copy(cars[2].position)
    for(let i=1;i<cars.length;i++)for(let j=0;j<stride;j++){
      a.copy(profile[j]).setZ(-1.536).applyMatrix4(cars[i-1].matrix)
      b.copy(profile[j]).setZ(1.536).applyMatrix4(cars[i].matrix)
      a.lerp(b,Math.floor(j/sides)/steps)
      coords.setXYZ((i-1)*stride+j,a.x,a.y,a.z)
    }
    coords.needsUpdate=true
  }
}

function spacing(route,midpoint){
  if(route.city?.id!==2)return 3.46
  // Unfold the sleeves progressively through Pearlveil's double bend.
  // Allow for the second turn before the first has fully straightened.
  const ease=(a,b)=>T.MathUtils.smoothstep(midpoint,a,b)
  return 3.46+.13*ease(.4,1.73)+.89*ease(1.73,6.17)-.51*ease(10.1,16)-.51*ease(17,24)
}

// The chord through the two outer axles defines both the coach's pitch
// and the passenger's support plane. Use the same frame in both directions.
const frontAxle=new T.Vector3(),rearAxle=new T.Vector3(),up=new T.Vector3(0,1,0)
const basis=new T.Matrix4()
function coachFrame(line,d){
  line.at(d+.95,frontAxle);line.at(d-.95,rearAxle)
  return basis.lookAt(frontAxle,rearAxle,up)
}

// The journey simulation measures roof height vertically. Tilt the
// interpolated render pose about the axle, retaining its sub-frame motion.
export function seatPassenger(position,normal,line,d){
  normal.setFromMatrixColumn(coachFrame(line,d),1)
  position.addScaledVector(up,-roofHeight).addScaledVector(normal,roofHeight)
}

// Car 1 carries the player. It follows the exact journey survey while the
// other cars take up slack outwards from it. The separating plane bisects
// the rolling axes. Check the full cornice as well as the low chassis.
export function consist(scene,cars,wheels=[]){
  const join=gangways(scene,cars)
  const axis=new T.Vector3(),a=new T.Vector3()
  const travelled=[],angles=cars.map(()=>0)
  let lastRoute,lastStation
  function project(matrix,column){
    const m=matrix.elements
    return axis.x*m[column]+axis.y*m[column+1]+axis.z*m[column+2]
  }
  function reach(matrix,side){
    const pitch=side*project(matrix,4)
    return .836*Math.abs(project(matrix,0))+1.668*Math.abs(project(matrix,8))+
      Math.max(.22*pitch,2.426*pitch)
  }
  function pose(line,d,car){
    line.at(d,car.position)
    car.quaternion.setFromRotationMatrix(coachFrame(line,d))
    car.updateMatrix()
  }
  function axle(i,d,route){
    if(lastRoute===route){
      let delta=d-travelled[i]
      if(route.closed)delta-=Math.round(delta/route.length)*route.length
      angles[i]+=delta/.262
    }
    travelled[i]=d
    wheels[i]?.(angles[i])
  }
  return (route,station)=>{
    if(route===lastRoute&&lastStation===station)return
    pose(route,station,cars[1])
    axle(1,station,route)
    for(let i=0;i<cars.length;i++){
      if(i===1)continue
      const side=i===0?1:-1,prior=i+side,base=cars[prior].matrix,car=cars[i]
      let d=travelled[prior]+side*spacing(route,travelled[prior]+side*1.73)
      // Extend just enough to clear both corners. A fixed iteration bound
      // keeps even the short reverse bend on the north line inexpensive.
      for(let j=0;j<6;j++){
        pose(route,d,car)
        axis.setFromMatrixColumn(base,2).add(a.setFromMatrixColumn(car.matrix,2)).normalize()
        const gap=side*(project(car.matrix,12)-project(base,12))-reach(base,side)-reach(car.matrix,-side)
        if(gap>=.018||j===5)break
        d+=side*(.019-gap)
      }
      axle(i,d,route)
    }
    join()
    lastRoute=route;lastStation=station
  }
}

function footboard(put){
  // Seat the tread just under the soles on the passenger's support plane.
  // Leave the illuminated diamonds at the ends of the step uncovered.
  for(let k=-3;k<=3;k++){
    const z=k*.232
    put('walnut',k%2?0x96503a:0x854138,0,roofHeight-.018,z,.383,.029,.219)
    for(const s of [-1,1]){
      put('gem',edge,.158*s,roofHeight-.004,z,.012,.003,.014)
      put('gem',brass,.23*s,2.37,z,.027,.018,.051)
    }
  }
  for(const s of [-1,1]){
    put('gilt',brass,0,2.379,.817*s,.536,.024,.027)
    // Wrap the corners down to the sloping roof instead of leaving
    // the outer edge of the flat step suspended over the curve.
    for(const z of [-.924,.924]){
      put('casing',blue,.41*s,2.321,z,.154,.058,.106,0,0,-s*.29)
      put('gilt',brass,.364*s,2.369,z,.108,.032,.086)
      put('bud',edge,.364*s,2.386,z,.021,.009,.021)
    }
  }
}

function skylight(put,z){
  put('giltPost',brass,0,2.351,z,.304,.059,.304)
  put('ceramic',0x60b5b1,0,2.381,z,.262,.071,.262)
  // The first two latitudes of the glass give the pitch of each bar.
  // The outer shoe turns down into the brass seat beside the lens.
  for(let j=0;j<8;j++){
    const yaw=tau*j/8,c=Math.cos(yaw),s=-Math.sin(yaw)
    const a=yaw+Math.PI/8
    put('gem',j%2?edge:dark,.282*Math.cos(a),2.382,z-.282*Math.sin(a),.021,.013,.034,0,a)
    put('gilt',edge,c*.065,2.447,z+s*.065,.136,.012,.014,0,yaw,-.078)
    put('gilt',edge,c*.176,2.427,z+s*.176,.113,.014,.014,0,yaw,-.276)
    put('gilt',brass,c*.246,2.397,z+s*.246,.062,.018,.023,0,yaw,-.778)
  }
  put('bud',edge,0,2.45,z,.047,.025,.047)
}

function steamFittings(put){
  // Two different pipe lengths share one chest, with open whistle
  // mouths facing back towards Nyx and flanged feet on the casing.
  put('casing',blue,0,2.369,-.088,.529,.092,.232)
  put('gilt',brass,0,2.415,-.088,.537,.026,.241)
  for(const s of [-1,1]){
    const x=.132*s,h=s<0?.263:.396
    put('giltPost',brass,x,2.445,-.088,.08,.044,.08)
    put('copper',edge,x,2.462+h/2,-.088,.055,h,.055)
    put('enamel',dark,x,2.518,-.088,.058,.043,.058)
    put('giltPost',brass,x,2.462+h,-.088,.067,.027,.067)
    put('gem',edge,x,2.48+h,-.088,.049,.052,.049)
    put('gilt',brass,s*.396,2.383,-.088,.325,.041,.059,0,0,-s*.154)
  }
  // A slotted spark guard follows the circular opening of the chimney.
  for(let k=-3;k<=3;k++){
    const x=.062*k
    put('gilt',brass,x,3.136,1,.014,.017,2*Math.sqrt(.261**2-x*x))
  }
}

// What hangs between the wheels, and the plough that clears the line. All
// of it keeps inside the coach's swept outline and clear of the rods.
function chassis(put,i){
  for(const side of [-1,1]){
    for(const z of [-1.24,-.475,.475,1.24]){
      const inner=Math.abs(z)<1
      if(i){
        // Lockers for tools and lamp oil, with a hasp apiece.
        put('casing',inner?blue:0x532a4b,side*.772,.4,z,.052,.2,inner?.34:.2)
        put('gilt',brass,side*.792,.465,z,.02,.018,inner?.35:.21);put('gem',edge,side*.8,.4,z,.012,.03,.022)
      }
      // Leaf springs, each strip shorter than the one above.
      for(let k=0;k<3;k++)put('gilt',k?brass:edge,side*.765,.545-k*.018,z<0?-.95:.95,.03,.014,.42-k*.12)
    }
    // A brake pipe runs the length of the coach and dips at each hose.
    put('copper',0x9a6450,side*.62,.215,0,.024,3.02,.024,Math.PI/2)
    // Lacquered panels under the windows, ruled in gold leaf.
    for(let k=-1;k<=1;k++){
      const z=.97*k
      for(const y of [.785,.822])put('gilt',edge,side*.7365,y,z,.012,.006,.6)
      put('gem',edge,side*.742,.803,z,.01,.02,.05)
    }
    for(const z of [-1.5,1.5])put('gilt',edge,side*.739,1.27,z,.012,1.0,.012)
  }
  for(let k=-1;k<=1;k++)put('copper',dark,0,.2,.95*k,.035,1.2,.035,0,0,Math.PI/2)
  if(i)return
  for(let k=-4;k<=4;k++)
    put('gilt',k%2?brass:edge,k*.12,.262,1.655-.012*Math.abs(k),.03,.2,.03,-.42)
  put('gilt',brass,0,.185,1.685,1.04,.03,.035)
  // Two bright cylinders drive the rods, with a cap at each end.
  for(const side of [-1,1]){
    put('giltPost',brass,side*.66,.44,1.36,.1,.36,.1,Math.PI/2)
    for(const z of [1.19,1.36,1.53])put('giltPost',edge,side*.66,.44,z,.112,.03,.112,Math.PI/2)
  }
}

// The face the train shows to everyone on a platform: panels picked out in
// gold round the headlamp, a red buffer beam, and a crescent on the brow.
function prow(put){
  const z=1.552
  for(const s of [-1,1]){
    put('gilt',brass,s*.695,1.09,z,.05,.96,.03);put('gilt',edge,s*.655,1.09,z+.006,.012,.9,.02)
    put('casing',0x833348,s*.525,1.42,z,.2,.2,.024);put('casing',0x833348,s*.525,.8,z,.2,.24,.024)
    for(let k=0;k<4;k++)put('gilt',brass,s*.525,1.355+k*.043,z+.018,.17,.018,.03,.5)
    put('gem',edge,s*.525,.8,z+.018,.045,.085,.016)
    for(const y of [.67,.93])put('gilt',edge,s*.525,y,z+.01,.2,.012,.016)
    // Sprung buffers.
    put('giltPost',brass,s*.46,.56,1.66,.062,.13,.062,Math.PI/2);put('enamel',dark,s*.46,.56,1.735,.105,.026,.105,Math.PI/2)
    put('giltPost',edge,s*.46,.56,1.75,.05,.012,.05,Math.PI/2)
    // Stars trail away on both sides of the moon.
    for(const [x,y,w] of [[.27,2.12,.045],[.42,2.05,.03],[.55,1.97,.022]])put('gem',edge,s*x,y,1.656,w,w*1.3,.012)
  }
  put('casing',0x9c3242,0,.56,1.575,1.42,.15,.07);for(const y of [.487,.633])put('gilt',brass,0,y,1.58,1.44,.016,.076)
  put('gilt',brass,0,1.575,z,1.44,.045,.034)
  put('giltArch',brass,0,1.974,1.64,.735,.33,.06)
  put('disc',0xffe2a6,0,2.12,1.652,.12,.02,.12,Math.PI/2);put('shade',blue,.052,2.14,1.656,.103,.022,.103,Math.PI/2)
}

export function express(){
  const {roof,finish}=carriageLivery(),axles=spokes()
  const wheels=[]
  function trim(g,i,put){
    const shell=mesh(g,roof,finish)
    shell.receiveShadow=true
    wheels.push(axles(g,i===0))
    // Fixed collars seat the flexible folds. Only the two outer bumpers
    // project beyond the wooden end wall.
    for(const side of [-1,1]){
      const front=side===1
      const cap=i===0&&front,tail=i===4&&!front
      if(!cap&&!tail){
        put('walnut',dark,0,1.108,side*1.553,.873,1.39,.087)
        for(const s of [-1,1])put('copper',brass,s*.433,1.124,side*1.585,.029,1.373,.029)
      }else{
        put('casing',dark,0,.383,side*1.62,.866,.166,.222)
        put('enamel',dark,0,.409,side*1.765,.122,.241,.122,Math.PI*.5)
      }
      for(const s of [-1,1]){
        if(cap||tail){
          put('giltPost',brass,.542*s,.504,1.618*side,.117,.156,.117,Math.PI*.5)
          put('enamel',dark,.542*s,.504,1.712*side,.135,.067,.135,Math.PI*.5)
          put('gilt',brass,s*.592,1.19,1.558*side,.099,1.222,.091)
          put('bud',tail?0xff6471:0xffec99,s*.59,.762,1.633*side,.074,.085,.072,0,0,0,true)
        }
      }
      // The lower lip clears the full throw of the crank pins.
      put('casing',0x902e4e,side*.761,.64,0,.035,.14,3.069)
      put('gilt',brass,side*.786,.706,0,.037,.025,3.123)
      put('gilt',brass,side*.79,.574,0,.039,.019,3.08)
      for(let k=-7;k<=7;k++){
        const z=k*.195
        put('gem',k%5?brass:edge,.784*side,.638,z,.021,k%5?.027:.059,k%5?.044:.093)
        put('gem',brass,.79*side,1.89,z,.019,.025,.025)
      }
      for(let k=-1;k<=1;k++){
        const z=.97*k
        for(const s of [-1,1]){
          put('gilt',brass,.789*side,1.277,z+s*.345,.041,.832,.027)
          // The two branches rise from the centre mullion to the corners.
          put('gilt',brass,.798*side,1.479,z+s*.173,.03,.516,.021,.745*s)
        }
        put('gilt',brass,.792*side,.844,z,.065,.049,.735)
        put('gilt',brass,.794*side,1.681,z,.068,.042,.742)
        put('gem',edge,.806*side,1.292,z,.022,.078,.049)
        put('gem',edge,.806*side,1.573,z,.022,.078,.049)
      }
    }
    chassis(put,i)
    if(i===1)footboard(put)
    if(i>1)for(const z of [-.777,0,.777])skylight(put,z)
    if(i===0){
      steamFittings(put);prow(put)
      for(const y of [2.317,2.762,2.845,2.934,3.113])put('giltPost',brass,0,y,1,y>2.9?.315:.225,.033,y>2.9?.315:.225)
      put('enamel',dark,0,3.125,1,.251,.018,.251)
      put('giltPost',brass,0,2.371,-.934,.391,.094,.391)
      put('enamel',blue,0,2.423,-.934,.366,.055,.366)
      put('giltPost',edge,0,2.657,-.934,.118,.055,.118)
      put('bud',0xffce7e,0,2.705,-.934,.066,.071,.066,0,0,0,true)
      for(const side of [-1,1]){
        for(const x of [.317,.398]){
          const h=x>.32?2.335:2.362
          put('giltPost',brass,x*side,h,0,.034,2.713,.034,Math.PI*.5)
          for(let j=-2;j<=2;j++)put('enamel',blue,x*side,h,.584*j,.049,.064,.049,Math.PI*.5)
        }
        put('gilt',brass,.317*side,1.076,1.603,.739,.033,.041,0,0,side*.357)
      }
      // The star points are set into a dark sunburst behind the headlamp.
      put('enamel',blue,0,1.1,1.575,.353,.09,.353,Math.PI*.5)
      put('giltPost',brass,0,1.1,1.617,.244,.048,.244,Math.PI*.5)
      for(let j=0;j<8;j++){
        const a=j*tau/8
        put('gem',edge,.29*Math.cos(a),1.1+.29*Math.sin(a),1.628,.057,.02,.037,0,0,a)
      }
    }else if(i===4){
      // The return journey reveals this end of the consist. Match the
      // engine's compass with a smaller red guard lamp and a brass fan.
      put('giltPost',brass,0,1.214,-1.566,.264,.086,.264,Math.PI*.5)
      put('enamel',blue,0,1.214,-1.609,.228,.053,.228,Math.PI*.5)
      put('bud',0xff6471,0,1.214,-1.636,.126,.126,.072,0,0,0,true)
      for(const s of [-1,1]){
        put('gilt',brass,.364*s,1.214,-1.568,.463,.054,.069)
        for(const t of [-1,1])put('gilt',edge,.353*s,1.389+t*.095,-1.564,.437,.029,.068,0,0,.347*s)
      }
    }
  }
  return {trim,couple:(scene,cars)=>consist(scene,cars,wheels)}
}
