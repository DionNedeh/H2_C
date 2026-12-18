import * as T from 'three'
import {archipelago,beamOfLight} from './archipelago.js'
import {tau} from './motion.js'
import {elevation} from './land.js'
import {random,texture,mesh,halo,lit,joint,shadow} from './art.js'
import {lanterns,bellFrame} from './vesper.js'

const blue=0x273457,stone=0xbb918b,copper=0xc68054,ink=0x342337,light=0xffcc8e
const pi=Math.PI

// The lighthouse is seen at paw height as well as from the train. Lay the
// masonry in courses, with staggered joints and a blue enamel navigation band.
function limewash(){
  const rand=random(31284)
  const map=texture(512,(c,n)=>{
    c.fillStyle='#866375';c.fillRect(0,0,n,n)
    const rows=36,columns=19
    for(let i=0;i<rows;i++){
      const h=n/rows,y=i*h
      for(let j=-1;j<columns;j++){
        const w=n/columns,x=w*j+w*.5*(i%2)
        const warm=174+Math.floor(rand()*42)
        c.fillStyle='rgb('+(warm+29)+','+(warm+9)+','+warm+')'
        c.fillRect(x+.77,y+1,w-.62,h-.78)
        c.fillStyle='#fff9ce53';c.fillRect(x+.68,y+.65,w-.68,1.05)
      }
    }
    for(let i=0;i<1680;i++){
      c.fillStyle=rand()>.5?'#37173513':'#ffe7b927'
      c.fillRect(rand()*n,rand()*n,rand()*4+1,rand()*1.82+.45)
    }
    for(const i of [1,4]){
      const y=n*i/6
      c.fillStyle='#223861';c.fillRect(0,y+3,n,25)
      c.fillStyle='#da9b54';c.fillRect(0,y+25,n,2)
      for(let j=0;j<32;j++){
        const x=(j+.5)*16
        c.fillStyle='#f7c27f';c.beginPath();c.moveTo(x,7+y)
        c.lineTo(x-3,15+y);c.lineTo(x,22+y);c.lineTo(x+3,15+y);c.fill()
      }
    }
    // Feather accumulated grime out from each projecting belt course.
    for(let i=0;i<6;i++){
      const y=n*i/6,g=c.createLinearGradient(0,y,0,y+19)
      g.addColorStop(0,'#47234498');g.addColorStop(1,'#83395100')
      c.fillStyle=g;c.fillRect(0,y,n,19)
    }
  })
  map.anisotropy=4
  return new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.065,roughness:.83})
}
function lathe(parent,x,y,z,hue,profile,segments=24){
  const curve=profile.map(([r,h])=>new T.Vector2(r,h))
  return mesh(parent,new T.LatheGeometry(curve,segments),hue,x,y,z)
}

export function harbor({scene,put,glow,foliage,updates}){
  // Conform the wide contact shadow to the sloping ground at the tower.
  function groundShadow(x,y,z,w,d,opacity){
    const patch=shadow(scene,x,y,z,w,d,opacity)
    const plane=new T.PlaneGeometry(1,1,12,12)
    const p=plane.attributes.position
    for(let i=0;i<p.count;i++){
      const ground=elevation(x+w*p.getX(i),z-d*p.getY(i))
      p.setZ(i,ground-y+.007)
    }
    patch.geometry=plane
  }
  function balcony(x,y,z,r,h){
    for(const k of [.06,.36,.68,.98]){
      put('giltPost',0x654056,x,y+h*k,z,r*1.15,.144,r*1.15)
      glow('post',0xffd29b,x,y+h*k+.071,z,r*1.136,.031,r*1.136)
      put('ring',copper,x,y+h*k+.37,z,r*1.139,r*1.139,r*.87,1.57)
      for(let j=0;j<36;j++){
        const a=tau*j/36
        if(j%4===0){
          put('bud',copper,x+Math.sin(a)*r*1.13,y+h*k+.404,z+Math.cos(a)*r*1.13,.046,.067,.046)
          if(k>.1)put('gilt',0xa16a5d,x+Math.sin(a)*r*1.067,y+h*k-.214,z+Math.cos(a)*r*1.067,.113,.456,.101,.661,a)
        }
        put('pole',0x8f635b,x+Math.sin(a)*r*1.139,y+h*k+.216,z+Math.cos(a)*r*1.139,.017,.361,.017)
      }
    }
    for(let j=0;j<9;j++){
      const a=j*tau/9,dx=Math.sin(a),dz=Math.cos(a)
      for(let w=.15;w<.98;w+=.21){
        const center=y+h*w
        const X=x+dx*(r+.06),Z=z+dz*(r+.06)
        put('cube',ink,X,center,Z,.027,h*.117,.056,0,a)
        put('cube',ink,X,center+.093,Z,r*.2,.025,.056,0,a)
        put('gilt',stone,X,center-h*.053,Z,r*.26,.063,.113,0,a)
        if((j%3)===1&&w<.58){
          put('gilt',copper,X,center+h*.059,Z,r*.24,.032,.124,0,a)
          put('gem',light,X,center+h*.059+.077,Z,.051,.106,.046,.11,a)
        }
      }
      if(j%2===1)foliage.vine(x+dx*r*1.15,y+h*.69,z+dz*r*1.15,a,.58)
    }
  }
  function lighthouse(x,y,z){
    const h=10,top=y+h
    // A slight negative footing follows the slope at the base.
    const tower=mesh(scene,new T.CylinderGeometry(1.01,1.984,h+.21,36),limewash(),x,y+(h-.21)*.5,z)
    tower.castShadow=tower.receiveShadow=true
    put('limestone',0x967084,x,y-.371,z,2.034,.968,2.034)
    put('giltPost',copper,x,y+.109,z,2.049,.055,2.049)
    groundShadow(x,y,z,5.92,5.92,.56)
    for(let i=0;i<6;i++){
      const r=1.96-i*.158,a=1.03+i*1.074,H=y+i*h/6
      put('giltPost',i%2?copper:stone,x,H,z,r+.071,.146,r+.071)
      put('giltPost',blue,x,H+.092,z,r+.024,.036,r+.024)
      for(const angle of [a,a+pi]){
        const px=x+(r-.046)*Math.sin(angle),pz=z+(r-.046)*Math.cos(angle)
        put('cube',ink,px,H+.91,pz,.541,1.01,.127,-.094,angle)
        put('bud',ink,px-.026*Math.sin(angle),H+1.41,pz-.026*Math.cos(angle),.282,.239,.091,-.094,angle)
        const fx=px+.057*Math.sin(angle),fz=pz+.057*Math.cos(angle)
        glow('cube',i%2?0xffce89:0xffaa67,fx,H+.931,fz,.388,.83,.061,-.094,angle)
        glow('bud',light,px+.039*Math.sin(angle),H+1.314,pz+.039*Math.cos(angle),.194,.182,.064,-.094,angle)
        put('gilt',ink,fx+.044*Math.sin(angle),H+.953,fz+.044*Math.cos(angle),.033,.924,.047,-.094,angle)
        put('gilt',ink,fx+.041*Math.sin(angle),H+1.18,fz+.041*Math.cos(angle),.43,.042,.06,-.094,angle)
        put('gilt',copper,px+.141*Math.sin(angle),H+.433,pz+.141*Math.cos(angle),.593,.089,.197,0,angle)
      }
    }
    lathe(scene,x,top,z,blue,[[1.01,-.449],[1.177,-.11],[1.195,-.062],[1.619,.222],[1.889,.27],[1.938,.422],[.001,.428]],32)
    glow('post',0xffb867,x,top+.36,z,1.961,.109,1.961)
    for(const k of [.42,.93])put('ring',copper,x,top+k,z,1.861,1.861,1.413,pi/2)
    for(let i=0;i<24;i++){
      const a=i*tau/24,dx=Math.sin(a),dz=Math.cos(a)
      put('pole',copper,x+dx*1.862,top+.678,z+dz*1.862,.022,.532,.022)
      if(i%2)continue
      put('pole',ink,x+dx*1.15,top+1.33,z+dz*1.15,.063,1.93,.063)
      put('gilt',copper,x+dx*1.414,top-.043,z+dz*1.414,.064,1.25,.086,.899,a)
      put('bud',copper,x+dx*1.864,top+.946,z+dz*1.864,.063,.102,.063)
    }
    glow('post',0xffdc88,x,top+1.32,z,1.046,1.81,1.046)
    for(const dy of [.528,.745,1.934,2.164])put('giltPost',copper,x,top+dy,z,1.169,.039,1.169)
    lathe(scene,x,top,z,blue,[[.001,2.221],[1.76,2.237],[1.79,2.42],[1.38,2.53],[.829,2.856],[.44,3.31],[.168,3.97]],32)
    put('giltPost',copper,x,top+2.288,z,1.846,.126,1.846)
    put('pole',copper,x,top+4,z,.067,1.51,.067)
    glow('bud',light,x,top+4.72,z,.14)
    const optics=joint(scene,x,top+1.33,z)
    mesh(optics,'post',lit(0xfff9e1),0,0,1.121,.386,.426,.386).rotation.x=pi/2
    mesh(optics,'hoop',copper,0,0,1.348,.414)
    const flare=halo(optics,0,0,1.39,7.8,0xff9c4f)
    beamOfLight(optics,0,0,1.39)
    updates.push(t=>{optics.rotation.y=t*.44;flare.material.opacity=.48+.29*Math.cos(t*.88)})
  }
  // Handrail lamps, florist's crates and a suspended bell on the upper pier.
  function details(){
    bellFrame({put,glow})
    for(const [x,z] of lanterns){
      const y=elevation(x,z)
      put('post',ink,x,y+1.18,z,.048,2.36,.048)
      for(const h of [.19,1.97,2.67])put('giltPost',copper,x,y+h,z,.193,.107,.193)
      for(let i=0;i<6;i++){
        const a=i*tau/6,dx=Math.sin(a),dz=Math.cos(a)
        put('pole',ink,x+.162*dx,y+2.314,z+.162*dz,.011,.662,.011)
        put('gem',copper,x+.177*dx,y+2.371,z+.177*dz,.044,.123,.016,0,a)
      }
      put('giltPost',ink,x,y+.015,z,.224,.298,.224)
      put('bud',light,x,y+2.992,z,.06,.085,.06)
      for(const h of [.34,1.77])put('giltPost',copper,x,y+h,z,.082,.103,.082)
      put('giltPost',ink,x,y+2.658,z,.264,.048,.264)
      put('giltPost',copper,x,y+2.91,z,.087,.086,.087)
      glow('post',0xffcd82,x,y+2.32,z,.162,.62,.162)
      put('spike',copper,x,y+2.81,z,.262,.297,.262)
      halo(scene,x,y+2.32,z,2.34,0xff9746,.71)
    }
    for(const [x,z] of [[-17.64,-49.18],[-14.36,-49.18],[-21,-56],[18.52,-58.04]]){
      const y=elevation(x,z)-.021
      shadow(scene,x,y+.04,z,1.71,.98,.72)
      for(let i=0;i<3;i++){
        const ox=x+(i-1)*.34,h=.23+(i%2)*.156
        const foot=Math.min(y,elevation(ox-.16,z),elevation(ox+.16,z))-.066
        put('walnut',0x8a4b42,ox,(foot+y+2*h)/2,z,.319,y+2*h-foot,.428)
        for(let j=0;j<3;j++)put('walnut',0x582938,ox,y+j*h,z,.34,.038,.439)
        for(const s of [-1,1]){
          put('walnut',0xb77859,ox,y+h,z+s*.221,.029,h*1.89,.021,0,0,.332)
          put('gilt',copper,ox+s*.123,y+2*h,z,.021,.039,.441)
        }
        for(let j=0;j<4;j++){
          const X=ox+(j%2-.5)*.148,Y=y+h*2+.058,Z=z+(Math.floor(j/2)-.5)*.198
          put('bud',[0xff865e,0xffbc54,0xdb495c][i],X,Y,Z,.091,.083,.093)
          put('leaf',0x68a773,X+.033,Y+.072,Z,.061,.014,.033,.09,j,.354)
        }
      }
    }
    // Suspend the bell from the crown, clear of the orbiting rings below.
    const rotator=joint(scene,17,10.919,-65)
    put('pole',ink,17,11.123,-65,.054,.466,.054)
    put('giltPost',copper,17,10.919,-65,.079,.461,.079,Math.PI/2)
    put('giltPost',copper,17,11.288,-65,.182,.087,.182)
    put('bud',copper,17,11.413,-65,.118,.149,.118)
    mesh(rotator,'hoop',copper,0,-.041,0,.164)
    mesh(rotator,'post',copper,0,-.183,0,.116,.129,.116)
    mesh(rotator,'post',ink,0,-.241,0,.076,.167,.076)
    lathe(rotator,0,0,0,copper,[[.482,-1.028],[.546,-.953],[.512,-.883],[.382,-.813],[.337,-.673],[.25,-.27],[.173,-.172],[.004,-.16]])
    for(const y of [-.942,-.808,-.336])mesh(rotator,'ring',0xffc679,0,y,0,y<-.9?.553:y<-.6?.4:.286).rotation.x=pi/2
    const clapper=joint(rotator,0,-.273,0)
    mesh(clapper,'post',ink,0,-.398,0,.056,.79,.056)
    mesh(clapper,'orb',0x94452c,0,-.831,0,.164)
    updates.push(t=>{rotator.rotation.z=.26*Math.sin(t*2.34);clapper.rotation.z=-.241*Math.sin(t*2.34-.8)})
  }
  return {balcony,lighthouse,details,archipelago:()=>archipelago(scene,updates,foliage.map)}
}
