import * as T from 'three'
import {mesh,texture,joint,tube,sweep,random,lit} from './art.js'
import {v,tau} from './motion.js'

function brocade(){
  const map=texture(512,(c,n)=>{
    c.fillStyle='#32233f';c.fillRect(0,0,n,n)
    const rnd=random(120)
    for(let i=0;i<47000;i++){
      c.fillStyle=rnd()<.5?'#fcdfed16':'#0e0d3250'
      c.fillRect(rnd()*n,rnd()*n,2,1)
    }
    c.strokeStyle='#816182';c.fillStyle='#614468';c.lineWidth=3
    for(let i=0;i<4;i++)for(let j=0;j<4;j++){
      c.save();c.translate(64+i*128,64+j*128);c.rotate(Math.PI*(j+i))
      for(let k=0;k<2;k++){
        c.scale(-1,1)
        c.beginPath();c.moveTo(0,61);c.bezierCurveTo(0,6,55,2,21,-24)
        c.bezierCurveTo(2,-39,27,-63,43,-38);c.bezierCurveTo(49,-25,30,-19,30,-36);c.stroke()
        for(let m=0;m<3;m++){
          c.beginPath();c.moveTo(19,44-m*12);c.quadraticCurveTo(49,50-m*11,54,29-m*17)
          c.quadraticCurveTo(32,23-m*11,19,44-m*12);c.fill()
        }
      }
      c.beginPath();c.moveTo(0,-55);c.lineTo(10,-8);c.lineTo(0,11);c.lineTo(-10,-8);c.closePath();c.fill()
      c.restore()
    }
  })
  map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(1.5,1.36);map.anisotropy=8
  return new T.MeshStandardMaterial({map,roughness:.79,side:T.DoubleSide,bumpMap:map,bumpScale:.0012})
}
export function tailoring(body,metal){
  const cloth=brocade(),tails=[],trim=0xac7982
  mesh(body,'orb',cloth,0,.889,0,.261,.358,.192)
  const doublet=mesh(body,new T.CylinderGeometry(.23,.224,.519,24),0x241a34,0,.811,0,1,1,.836)
  mesh(body,'post',0x160f24,0,.674,0,.243,.054,.202)
  const collar=mesh(body,new T.CylinderGeometry(.315,.216,.173,36,1,true,.55,tau-1.1),cloth,0,1.138,0,1,1,.91)
  collar.rotation.x=.12
  for(let i=0;i<5;i++)for(const s of [-1,1]){
    const x=s*.063,y=.566+i*.122,z=.194
    mesh(body,'orb',metal,x,y,z,.025,.025,.012)
    mesh(body,'gem',0x514161,x,y,z+.012,.01,.018,.005)
    mesh(body,'bud',lit(0xffddc4),x-.008,y+.01,z+.014,.004)
  }
  for(const s of [-1,1]){
    const side=joint(body,s*.122,.772,0)
    const cols=26,rows=15,verts=[],uv=[],indices=[]
    function point(u,f){
      const angle=.418+u*2.662+f*f*(1-u)*.28
      const bottom=.56-.134*Math.max(0,Math.cos(angle+.27))-.126*Math.cos(angle)**4
      const width=.222+.192*f**1.63+.019*f*f*Math.sin(18*u)
      return v(s*(width*Math.sin(angle)-.122),-bottom*f,width*.906*Math.cos(angle)-.085*f*f)
    }
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const k=verts.length/3
      verts.push(...point(i/cols,j/rows).toArray());uv.push(i/cols,1-j/rows)
      if(i*j)indices.push(k-cols-2,k-1,k,k-cols-2,k,k-cols-1)
    }
    const geometry=new T.BufferGeometry()
    geometry.setIndex(indices)
    geometry.setAttribute('position',new T.Float32BufferAttribute(verts,3))
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geometry.computeVertexNormals()
    mesh(side,geometry,cloth)
    for(const f of [.952,1])tube(side,Array.from({length:27},(_,i)=>point(i/26,f)),.0045,trim,38,5)
    for(const u of [0,1])tube(side,Array.from({length:9},(_,i)=>point(u,i/8)),.005,trim)
    const lapel=mesh(body,sweep([v(.06*s,.71,.184),v(.131*s,.891,.15),v(.184*s,1.071,.114),v(.265*s,1.236,.057)],[.043,.068,.089,.052],.41),cloth)
    tube(body,[v(s*.24,1.24,.133),v(s*.151,1.065,.174),v(s*.105,.914,.184),v(s*.074,.762,.198)],.006,trim)
    for(let i=0;i<4;i++){
      const y=1.034-i*.08
      tube(body,[v(s*.124,y,.174),v(s*.186,y+.004,.141),v(s*.212,y+.026,.092)],.008,0x997285,8)
    }
    tube(body,[v(s*.091,1.09,-.174),v(s*.186,.943,-.14),v(s*.149,.796,-.145)],.006,trim)
    tails.push(side)
  }
  mesh(body,'hoop',metal,0,1,-.194,.083)
  mesh(body,'gem',lit(0xffdb93),0,1,-.198,.044,.079,.027)
  mesh(body,'gem',lit(0xffdb93),0,1,-.198,.071,.025,.027)
  return {tails,cloth}
}
