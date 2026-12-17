import * as T from 'three'
import {mesh,texture,random,joint,shadow} from './art.js'
import {tau} from './motion.js'

// Illustrated props for the counter close-up.
function ledger(){
  const rand=random(92)
  const map=texture(512,(c,n)=>{
    const wash=c.createRadialGradient(234,256,11,252,256,360)
    wash.addColorStop(0,'#f6d8a3');wash.addColorStop(.7,'#e7b873');wash.addColorStop(1,'#a75432')
    c.fillStyle=wash;c.fillRect(0,0,n,n)
    for(let i=0;i<3400;i++){
      c.fillStyle=i%2?'#54203817':'#ffc39673'
      c.fillRect(n*rand(),n*rand(),rand()*8,rand()*2)
    }
    c.strokeStyle='#73373c';c.lineWidth=3
    for(const k of [17,24])c.strokeRect(k,k,n-2*k,n-2*k)
    for(let i=0;i<4;i++){
      c.save();c.translate(41,41)
      c.beginPath();c.arc(0,0,19,0,tau);c.stroke()
      c.fillStyle='#a84931'
      c.beginPath();c.moveTo(0,-19);c.quadraticCurveTo(3,-2,17,0);c.quadraticCurveTo(3,3,0,18)
      c.quadraticCurveTo(-4,3,-16,0);c.quadraticCurveTo(-4,-2,0,-19);c.fill()
      c.restore();c.translate(n,0);c.rotate(tau/4)
    }
    c.font='italic bold 39px Georgia,serif';c.textAlign='center'
    c.fillStyle='#642933';c.fillText('House ledger',n/2,88)
    c.fillRect(88,101,335,2)
    for(let i=0;i<8;i++){
      const y=149+i*39
      c.fillStyle='#86362897';c.fillRect(53,y+4,402,1)
      c.beginPath();c.moveTo(60,y)
      for(let x=60;x<310;x+=9){
        if(rand()<.17){c.moveTo(x+9,y);continue}
        c.bezierCurveTo(x+9,y-25*rand(),x+13,y-23*rand(),x+9,y+6*rand())
      }
      c.stroke()
      c.fillStyle='#632f37';c.font='italic 24px Georgia,serif'
      c.fillText(String(4+Math.floor(rand()*846)),396,y)
    }
    c.save();c.translate(415,398);c.rotate(-.371)
    c.lineWidth=6;c.strokeStyle='#a53f2c';c.fillStyle='#aa4931'
    for(const r of [57,43]){c.beginPath();c.arc(0,0,r,0,tau);c.stroke()}
    c.beginPath();c.arc(0,0,36,0,tau)
    c.arc(13,-8,27,tau,0,true);c.fill()
    c.restore()
  })
  map.anisotropy=4
  return map
}

function inlay(){
  const rand=random(187)
  const wood=texture(1024,(c,n)=>{
    const wash=c.createLinearGradient(0,0,0,n)
    wash.addColorStop(0,'#6e2725');wash.addColorStop(.5,'#b95d34');wash.addColorStop(1,'#863824')
    c.fillStyle=wash;c.fillRect(0,0,n,n)
    for(let i=0;i<500;i++){
      const y=rand()*n
      c.strokeStyle=rand()>.47?'#42162735':'#ffc77b3b';c.lineWidth=rand()*6
      c.beginPath();c.moveTo(0,y)
      c.bezierCurveTo(227,y+rand()*68,334,y-75*rand(),612,y+rand()*51)
      c.quadraticCurveTo(755,y-90*rand(),n,y+16*rand())
      c.stroke()
    }
    c.strokeStyle='#ffce83'
    for(const d of [9,16,40]){
      c.lineWidth=2;c.strokeRect(d*.4,d,n-d*.8,n-d*2)
    }
    for(let x=0;x<n;x+=12)for(const y of [29,n-29]){
      c.fillStyle=x%24?'#bf6737':'#ebc071'
      c.beginPath();c.moveTo(x,y-9);c.lineTo(x+5,y);c.lineTo(x,y+9);c.lineTo(x-5,y);c.fill()
    }
  })
  wood.anisotropy=4
  return wood
}

function bindings(batch){
  const {put}=batch
  for(let i=0;i<3;i++){
    const y=.941+i*.132,angle=.16*i-.213,col=[0x306670,0x723951,0xba6041][i]
    const x=1.317,z=-3.238
    const bind=(shape,tint,X,Y,Z,a,b,c,rx=0,rz=0)=>{
      put(shape,tint,x+X*Math.cos(angle)+Z*Math.sin(angle),y+Y,z-X*Math.sin(angle)+Z*Math.cos(angle),a,b,c,rx,angle,rz)
    }
    bind('cube',0xffd499,0,0,0,.591,.105,.438)
    for(const s of [-1,1])bind('binding',col,0,s*.057,0,.638,.017,.464)
    bind('enamel',col,0,0,.219,.065,.641,.059,0,tau/4)
    for(const X of [-.262,-.229,.229,.262])bind('giltPost',0xf8b965,X,0,.22,.068,.013,.061,0,tau/4)
    bind('cube',0x4a2730,0,0,.277,.287,.069,.014)
    bind('gilt',0xfab862,0,.024,.286,.251,.009,.009)
    bind('gilt',0xfab862,0,-.024,.286,.251,.009,.009)
    for(let k=-4;k<=4;k++)bind('cube',0xfed687,k*.022,0,.291,.009,.021+(k%2)*.007,.007)
    for(const X of [-.296,.296])for(const h of [-.02,.011,.029])bind('cube',0xbe804b,X,h,0,.003,.002,.398)
    if(i===2){
      for(const X of [-.266,.266])for(const Z of [-.19,.19]){
        bind('gilt',0xfab763,X,.068,Z,.082,.009,.063)
        bind('bud',0x5b2645,X,.077,Z,.012)
      }
      bind('hoop',0xffd582,0,.071,0,.144,.12,.124,tau/4)
      bind('gem',0xf8c870,0,.079,0,.059,.104,.016,tau/4)
    }
  }
}

function serviceBell(root){
  const metal=new T.MeshStandardMaterial({color:0xf9bc63,metalness:.37,roughness:.229})
  const base=joint(root,.771,.875,-2.973)
  const profile=[[.003,.058],[.129,.061],[.149,.068],[.152,.073],[.144,.086],[.138,.089],[.135,.114],[.131,.128],
    [.119,.146],[.099,.165],[.073,.179],[.051,.186],[.024,.19],[.002,.19]]
  mesh(base,new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),48),metal)
  mesh(base,'post',0x401f33,0,.031,0,.166,.059,.164)
  mesh(base,'ring',0xdd9953,0,.051,0,.166,.166,.327).rotation.x=tau/4
  mesh(base,'post',0x6e3635,0,.203,0,.016,.042,.017)
  mesh(base,'orb',metal,0,.229,0,.05,.018,.048)
  mesh(base,'ring',0x713746,0,.115,0,.136,.136,.141).rotation.x=tau/4
  shadow(base,0,0,0,.492,.492,.88)
}

export function desktop(root,batch){
  const top=mesh(root,new T.PlaneGeometry(4.537,1.215),new T.MeshStandardMaterial({map:inlay(),roughness:.41}),0,.874,-3.2)
  top.rotation.x=-tau/4;top.receiveShadow=true
  const book=joint(root,-.241,.9,-3.072)
  book.rotation.y=.184
  mesh(book,'cube',0x632336,0,-.009,0,.749,.028,.619)
  mesh(book,'cube',0xd8a96f,0,.016,0,.69,.033,.578)
  mesh(book,new T.PlaneGeometry(.69,.578),new T.MeshLambertMaterial({map:ledger()}),0,.035,0).rotation.x=-tau/4
  shadow(root,-1.28,.866,-3.218,1.161,.97,.721)
  shadow(root,1.317,.866,-3.238,.97,.773,.801)
  bindings(batch)
  serviceBell(root)
}
