import * as T from 'three'
import {mesh,texture,random,shadow,staticShadow} from './art.js'
import {tau} from './motion.js'
import {polish} from './roomlight.js'

// Illustrated props for the counter close-up.
function ledger(){
  const rand=random(92)
  const map=texture(768,c=>{
    // Reserve the bottom strip for the cut edges of the page block.
    for(let j=0;j<32;j++){
      c.fillStyle=['#a26447','#e5b978','#ffe3aa','#f9d18e'][j%4]
      c.fillRect(0,480+j,768,1)
    }
    for(let side=0;side<2;side++){
      c.save();c.translate(side*384,0);c.scale(.75,.9375)
      page(c,side)
      const shade=c.createLinearGradient(0,0,512,0)
      for(const [at,color] of [[0,'#48223b96'],[.12,'#73383e00'],[.47,'#fff3ca24'],[1,'#79303b0d']])
        shade.addColorStop(side?at:1-at,color)
      c.fillStyle=shade;c.fillRect(0,0,512,512)
      c.restore()
    }
  },512)
  map.anisotropy=4
  return map
  function page(c,side){
    const n=512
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
    c.fillStyle='#642933';c.fillText(side?'Night Post':'House ledger',n/2,88)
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
      c.fillText(side?['✧','✦','☾'][i%3]:String(4+Math.floor(rand()*846)),396,y)
    }
    if(!side)return
    c.save();c.translate(415,398);c.rotate(-.371)
    c.lineWidth=6;c.strokeStyle='#a53f2c';c.fillStyle='#aa4931'
    for(const r of [57,43]){c.beginPath();c.arc(0,0,r,0,tau);c.stroke()}
    c.beginPath();c.arc(0,0,36,0,tau)
    c.arc(13,-8,27,tau,0,true);c.fill()
    c.restore()
  }
}

// Both leaves rise out of the spine and curl down along the fore-edge.
// Duplicate the perimeter for sharp paper edges and continuous page lines.
function openBook(){
  const p=[],uv=[],index=[],cols=32,rows=6
  const at=(i,j)=>j*(cols+1)+i
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const u=i/cols,v=j/rows,w=Math.abs(2*u-1)
    const crown=(1-Math.exp(-w*8))*(.057-.036*w)
    p.push((u-.5)*.788,.021+crown+.011*w*v**4,(v-.5)*.584)
    uv.push(u,1-v*480/512)
    if(!i||!j)continue
    const k=at(i,j),b=at(i,j-1)
    index.push(b-1,k-1,b,b,k-1,k)
  }
  function edge(n,point){
    for(let i=0;i<=n;i++){
      const k=p.length/3,a=3*point(i)
      p.push(p[a],p[a+1],p[a+2],p[a],-.001,p[a+2])
      uv.push(i/n,31/512,i/n,1/512)
      if(i)index.push(k-2,k-1,k,k,k-1,k+1)
    }
  }
  edge(cols,i=>at(cols-i,0));edge(rows,i=>at(0,i))
  edge(cols,i=>at(i,rows));edge(rows,i=>at(cols,rows-i))
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(index);g.computeVertexNormals()
  return g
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

function serviceBell(root,put){
  const metal=polish(new T.MeshStandardMaterial({color:0xf9bc63,metalness:.37,roughness:.229}),.9,1)
  const x=.771,z=-2.973
  const profile=[[.003,.058],[.129,.061],[.149,.068],[.152,.073],[.144,.086],[.138,.089],[.135,.114],[.131,.128],
    [.119,.146],[.099,.165],[.073,.179],[.051,.186],[.024,.19],[.002,.19]]
  mesh(root,new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),32),metal,x,.875,z)
  put('enamel',0x401f33,x,.904,z,.166,.06,.164)
  put('giltPost',0xdd9953,x,.926,z,.169,.012,.168)
  put('post',0x6e3635,x,1.078,z,.016,.042,.017)
  put('bud',0xf9bc63,x,1.104,z,.05,.018,.048)
  put('ring',0x713746,x,.99,z,.136,.136,.141,tau/4)
  staticShadow(root,x,.865,z,.492,.492,.88)
}

export function desktop(root,batch){
  const top=mesh(root,new T.PlaneGeometry(4.537,1.215),polish(new T.MeshStandardMaterial({map:inlay(),roughness:.41}),.9),0,.874,-3.2)
  top.rotation.x=-tau/4;top.receiveShadow=true
  const book=mesh(root,openBook(),new T.MeshLambertMaterial({map:ledger()}),-.241,.9,-3.072)
  book.name='Counter · open ledger'
  book.rotation.y=.184;book.updateMatrix()
  const bind=batch.inFrame(book.matrix)
  bind('binding',0x632336,0,-.013,0,.854,.026,.647)
  for(const x of [-.398,.398])for(const z of [-.3,.3])
    bind('gilt',0xffcf75,x,.001,z,.055,.008,.045)
  bind('printed',0xc44353,0,.001,.327,.031,.008,.093)
  bind('gem',0xfab862,0,.002,.377,.022,.01,.024)
  shadow(root,-.241,.865,-3.072,1.18,.93,.76).rotation.set(-tau/4,book.rotation.y,0,'YXZ')
  // A capped pen lies on a felt rest between the ledger and service bell.
  const pen=batch.inFrame(new T.Matrix4().makeRotationY(-.29).setPosition(.373,.874,-3.134))
  pen('binding',0x294355,0,.009,0,.126,.018,.521)
  pen('enamel',0x124552,0,.04,0,.022,.412,.022,tau/4)
  pen('giltPost',0xe9a550,0,.04,-.146,.026,.151,.026,tau/4)
  pen('gilt',0xffcd86,0,.066,-.139,.012,.009,.139)
  for(const z of [-.046,.162,.207])pen('giltPost',0xffc771,0,.04,z,.023,.014,.023,tau/4)
  staticShadow(root,-1.28,.866,-3.218,1.161,.97,.721)
  staticShadow(root,1.317,.866,-3.238,.97,.773,.801)
  bindings(batch)
  serviceBell(root,batch.put)
}
