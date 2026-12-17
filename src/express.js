import * as T from 'three'
import {mesh,texture,random} from './art.js'
import {tau} from './motion.js'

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
export function express(){
  const {roof,finish}=carriageLivery(),axles=spokes()
  const wheels=[]
  function trim(g,i,put){
    const shell=mesh(g,roof,finish)
    shell.receiveShadow=true
    wheels.push(axles(g))
    // End vestibules and bellows between cars.
    for(const side of [-1,1]){
      const front=side===1
      const cap=i===0&&front,tail=i===4&&!front
      if(!cap&&!tail){
        put('walnut',dark,0,1.136,side*1.583,.644,1.123,.124)
        put('pane',0xffbf7e,0,1.307,side*1.652,.422,.469,.023,0,0,0,true)
        put('gilt',brass,0,1.307,side*1.672,.021,.49,.017)
        put('casing',0x32273c,0,.581,side*1.71,.784,.132,.38)
        for(const s of [-1,1])put('copper',brass,s*.287,1.141,side*1.654,.023,1.098,.023)
      }
      put('casing',dark,0,.383,side*1.62,.866,.166,.222)
      put('enamel',dark,0,.409,side*1.765,.122,.241,.122,Math.PI*.5)
      for(const s of [-1,1]){
        put('giltPost',brass,.542*s,.504,1.618*side,.117,.156,.117,Math.PI*.5)
        put('enamel',dark,.542*s,.504,1.712*side,.135,.067,.135,Math.PI*.5)
        if(cap||tail){
          put('gilt',brass,s*.592,1.19,1.558*side,.099,1.222,.091)
          put('bud',tail?0xff6471:0xffec99,s*.59,.762,1.633*side,.074,.085,.072,0,0,0,true)
        }
      }
      put('casing',0x902e4e,side*.761,.598,0,.035,.186,3.069)
      put('gilt',brass,side*.786,.669,0,.037,.025,3.123)
      put('gilt',brass,side*.79,.521,0,.039,.019,3.08)
      for(let k=-7;k<=7;k++){
        const z=k*.195
        put('gem',k%5?brass:edge,.803*side,.596,z,.021,k%5?.027:.069,k%5?.044:.093)
        put('bud',brass,.797*side,1.89,z,.016,.021,.021)
      }
      for(let k=-1;k<=1;k++){
        const z=.97*k
        for(const s of [-1,1]){
          put('gilt',brass,.789*side,1.277,z+s*.345,.041,.832,.027)
          put('gilt',brass,.797*side,1.477,z+s*.199,.03,.492,.021,.746*s)
        }
        put('gilt',brass,.792*side,.844,z,.065,.049,.735)
        put('gilt',brass,.794*side,1.681,z,.068,.042,.742)
        put('gem',edge,.809*side,1.573,z,.022,.078,.049)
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
          for(const s of [-1,1])put('gilt',edge,0,2.447,k*.777,.319,.01,.012,0,.674*s)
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
          const h=x>.32?2.335:2.366
          put('giltPost',brass,x*side,h,0,.034,2.713,.034,Math.PI*.5)
          for(let j=-2;j<=2;j++)put('enamel',blue,x*side,h,.584*j,.049,.064,.049,Math.PI*.5)
        }
        put('gilt',brass,.317*side,1.076,1.603,.739,.033,.041,0,0,side*.357)
      }
      for(let j=0;j<8;j++){
        const a=j*tau/8
        put('gem',edge,.29*Math.cos(a),1.1+.29*Math.sin(a),1.628,.057,.02,.037,0,0,a)
      }
    }
  }
  let last=null,total=0
  function spin(u,length){
    if(u===last)return
    if(last!==null)total+=((u-last+1.5)%1-.5)*length/.262
    last=u
    for(const move of wheels)move(total)
  }
  return {trim,spin}
}
