import * as T from 'three'
import {mesh,texture,random} from './art.js'
import {tau} from './motion.js'
import {roofHeight} from './crossing.js'

const brass=0xcf8e50,edge=0xf7d59b,blue=0x144063,dark=0x272235
// A single etched roof skin, shared by all carriages. The two halves
// read the right way up from opposite sides of the line.
function carriageLivery(){
  const rnd=random(6492)
  const map=texture(1024,(c,n)=>{
    c.fillStyle='#12324d';c.fillRect(0,0,n,n)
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
      for(let j=0;j<16;j++){
        const x=32+64*j
        star(x,307,j%2?8:14)
        c.beginPath();c.arc(x,365,6,0,tau);c.stroke()
        c.beginPath();c.arc(x,365,2,0,tau);c.fill()
      }
      c.textAlign='center';c.textBaseline='middle'
      c.shadowColor='#090e24';c.shadowBlur=6;c.shadowOffsetY=6
      c.font='bold 54px Georgia';c.fillText('V E S P E R',512,149)
      c.font='24px Georgia';c.fillText('✦    M I D N I G H T    ✦',512,211)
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
      for(const x of [16,85,939,1008]){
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
  return {roof,finish:new T.MeshStandardMaterial({map,metalness:.23,roughness:.32,side:T.DoubleSide})}
}

// Use the engine's arc length for the drive wheels. They coast with the
// train and come to rest without spinning under a stationary carriage.
function spokes(){
  const g=new T.BoxGeometry(.019,.313,.018),m=new T.MeshStandardMaterial({color:0xe8b274,metalness:.47,roughness:.37})
  const axis=new T.Object3D()
  return group=>{
    const wheels=new T.InstancedMesh(g,m,24)
    group.add(wheels)
    return angle=>{
      let n=0
      for(const side of [-1,1])for(let k=-1;k<=1;k++){
        axis.position.set(side*.788,.391,.95*k)
        for(let j=0;j<4;j++){
          axis.rotation.x=angle+j*Math.PI/4;axis.updateMatrix()
          wheels.setMatrixAt(n++,axis.matrix)
        }
      }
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

export function express(){
  const {roof,finish}=carriageLivery(),axles=spokes()
  const wheels=[]
  function trim(g,i,put){
    const shell=mesh(g,roof,finish)
    shell.receiveShadow=true
    wheels.push(axles(g))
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
      put('casing',0x902e4e,side*.761,.598,0,.035,.186,3.069)
      put('gilt',brass,side*.786,.669,0,.037,.025,3.123)
      put('gilt',brass,side*.79,.521,0,.039,.019,3.08)
      for(let k=-7;k<=7;k++){
        const z=k*.195
        put('gem',k%5?brass:edge,.784*side,.596,z,.021,k%5?.027:.069,k%5?.044:.093)
        put('bud',brass,.797*side,1.89,z,.016,.021,.021)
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
      if(i===1){
        for(const z of [-.924,.924]){
          put('gilt',brass,.364*side,2.369,z,.108,.032,.086)
          put('bud',edge,.364*side,2.39,z,.021,.009,.021)
        }
        for(let k=-3;k<=3;k++)put('gem',brass,.23*side,2.37,k*.232,.027,.018,.051)
      }else if(i&&side===1){
        // Shallow brass-rimmed skylights on the Pullman cars.
        for(let k=-1;k<=1;k++){
          put('giltPost',brass,0,2.351,k*.777,.304,.059,.304)
          put('ceramic',0x60b5b1,0,2.381,k*.777,.262,.071,.262)
          // Follow the dome down on both sides of its crown.
          for(const s of [-1,1])for(const a of [-.674,.674]){
            put('gilt',edge,.111*s*Math.cos(a),2.435,k*.777-.111*s*Math.sin(a),.226,.015,.017,0,a,-.15*s)
          }
          put('bud',edge,0,2.45,k*.777,.047,.025,.047)
        }
      }
    }
    if(i===0){
      for(const y of [2.317,2.762,2.845,2.934,3.113])put('giltPost',brass,0,y,1,y>2.9?.315:.225,.033,y>2.9?.315:.225)
      put('enamel',dark,0,3.128,1,.251,.018,.251)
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
