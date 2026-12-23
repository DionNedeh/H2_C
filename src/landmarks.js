import * as T from 'three'
import {mergeFixed} from './rendering.js'
import {v,tau} from './motion.js'
import {here} from './land.js'
import {mesh,texture,batcher,joint,lit,geo,rgb} from './art.js'
import {clock} from './almanac.js'
import {wards} from './isles.js'
import {clockDrive,clockworks,towerCase,windmills,clockflowers} from './brasswick.js'
import {parade} from './parade.js'
import {pointHands} from './clockwork.js'

const gold=0xf7bd64,ivory=0xffe5ae,ink=0x331e39
const half=Math.PI/2

// A street surveyor's brass rose marks each place Luna can send a
// postcard from. Its plane follows the terrace and stays below Nyx.
export function wardSeals({city,put,close,updates,lamps,metal,accent}){
  for(const {id,p} of wards.filter(w=>w.city===city)){
    const {x,y,z}=p
    const slope=(u,w)=>here(x+u,z+w).y
    const up=v(slope(-.25,0)-slope(.25,0),.5,slope(0,-.25)-slope(0,.25)).normalize()
    const axis=new T.Quaternion().setFromUnitVectors(v(0,1,0),up)
    const base=new T.Matrix4().makeRotationFromQuaternion(axis).setPosition(x,y+.032,z)
    put('enamel',ink,0,0,0,.672,.055,.672,0,0,0,false,base)
    for(const r of [.482,.614,.671])put('ring',metal,0,.036,0,r,r,.79,half,0,0,false,base)
    for(let i=0;i<16;i++){
      const a=i*tau/16,h=i%4?.066:.132
      put('gem',i%2?accent:gold,.512*Math.sin(a),.047,.512*Math.cos(a),.023,.014,h,0,a,0,i%4===0,base)
    }
    for(let i=0;i<3;i++)put('gem',gold,0,.049,0,.043,.024,.321,0,i*Math.PI/3,0,true,base)
    lamps.pool(x,y,z,1.92,1.92,.35,accent)
    const sign=joint(close,x,y+1,z)
    const t=batcher(sign)
    t.put('gilt',metal,0,0,0,.465,.302,.048)
    t.put('cube',ivory,0,0,0,.439,.279,.053,0,0,0,true)
    for(const k of [-1,1])for(const side of [-1,1])
      t.put('cube',0xb65b45,.106*k,.04,.028*side,.27,.015,.008,0,0,k*.67)
    t.put('bud',0xca574e,0,-.043,0,.052)
    t.flush()
    updates.push((time,cam,s)=>{
      const d=p.distanceToSquared(s.p)
      sign.visible=d<10**2&&d>1.85**2&&!s.voyage.run&&!s.visits.post&&!s.luna.chat&&!s.luna.postcards.has(id)
      if(!sign.visible)return
      sign.rotation.set(.24*Math.cos(time),time*.91,.117)
      sign.position.y=y+.87+.117*Math.sin(time*2.67+id)
      sign.scale.setScalar(T.MathUtils.smoothstep(d,1.85**2,2.73**2)*(1-T.MathUtils.smoothstep(d,8**2,10**2)))
    })
  }
}
// Hand-painted astronomical enamel face, shared by the station and tower.
let porcelain
export function dial(){
  if(porcelain)return porcelain
  const map=texture(512,(c,n)=>{
    c.translate(n/2,n/2)
    const grad=c.createRadialGradient(0,0,5,0,0,252)
    grad.addColorStop(0,'#61345c');grad.addColorStop(.54,'#253352');grad.addColorStop(.81,'#3f274f');grad.addColorStop(1,'#140d26')
    c.fillStyle=grad;c.fillRect(-256,-256,512,512)
    function circle(x,y,r,col,w=1){
      c.beginPath();c.arc(x,y,r,0,tau);c.strokeStyle=col;c.lineWidth=w;c.stroke()
    }
    for(const r of [44,56,117,132,144,214,225,244,249])circle(0,0,r,'#f3b46c',r===214?5:2)
    c.textAlign='center';c.textBaseline='middle'
    for(let i=0;i<60;i++){
      c.save();c.rotate(i*tau/60)
      c.fillStyle=i%5?'#dd9763':'#fff2b9'
      c.fillRect(i%5?-1.5:-3,-243,i%5?3:6,i%5?11:22)
      if(!(i%5)){
        circle(0,-83,34,'#d1886855',4)
        c.fillStyle='#ffc571';c.font='italic 22px Georgia';c.fillText('✧',0,-84)
        c.font='bold 37px Georgia';c.shadowColor='#ffac44';c.shadowBlur=7
        c.fillStyle='#fff3d4'
        c.fillText(['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'][i/5],0,-180)
      }
      c.restore()
    }
    c.fillStyle='#ffd195';c.font='43px Georgia';c.fillText('☼',0,0)
  })
  porcelain=new T.MeshBasicMaterial({map})
  return porcelain
}
export function clocktower(ctx){
  const {main,far,put,metal,roof,lamps,solid,updates}=ctx
  const {x,y,z}=clock,g=joint(main,x,y,z)
  g.name='Brasswick · The engine of tomorrow'
  solid(x,y-1,z,2.56,22)
  for(const [h,r,l,col,type] of [
    [-.55,2.47,1.94,roof,'enamel'],[.36,2.59,.21,gold,'giltPost'],
    [1.02,2.28,1.14,0x8b4651,'limestone'],[1.64,2.35,.17,metal,'giltPost'],
    [3.71,1.69,4.35,ink,'enamel'],[5.9,2.43,.42,metal,'giltPost'],
    [11.9,2.88,.27,metal,'giltPost'],
    [12.31,2.38,.62,0xa14a50,'limestone'],[12.67,2.62,.16,ivory,'giltPost'],
    [14.1,1.9,2.81,0xad544c,'enamel'],[15.56,2.16,.26,gold,'giltPost']
  ])far(type,col,x,y+h,z,r,l,r)
  far('lustre',roof,x,y+15.63,z,2.14,2.71,2.14)
  far('copper',metal,x,y+18.94,z,.091,2.86,.091)
  far('gem',ivory,x,y+20.43,z,.39,.82,.39,0,0,0,true)
  lamps.light(x,y+20.43,z,6.8,0xffb64c)
  for(let j=0;j<16;j++){
    const a=tau*j/16,u=Math.sin(a),w=Math.cos(a)
    far('pane',0xffcc8a,x+u*1.91,y+14.16,z+w*1.91,.462,2.41,.14,0,a)
    if(j%2===0)far('ring',metal,x,y+15.66,z,2.16,2.74,1.87,0,a*.5)
    for(const level of [.57,1.51,5.69,12.5]){
      put('gem',gold,x+u*2.28,y+level,z+w*2.28,.119,.167,.116,0,a)
    }
  }
  towerCase(ctx,clock)
  clockworks(ctx,g)
  const hands=[],plates=[],porcelainFace=new T.CircleGeometry(2.255,64)
  const needles=new T.InstancedMesh(geo.gem,lit(0xffffff),8)
  const rings=new T.InstancedMesh(geo.ring,lit(0xffd385),8)
  g.add(needles,rings)
  for(const draw of [needles,rings]){
    draw.boundingSphere=new T.Sphere(v(0,8.984,0),4)
    draw.instanceMatrix.setUsage(T.DynamicDrawUsage)
  }
  for(let k=0;k<4;k++){
    const a=k*half,dir=v(Math.sin(a),0,Math.cos(a))
    const side=joint(g,dir.x*2.57,8.984,dir.z*2.57)
    side.rotation.y=a
    // Recess the dial in a solid drum with a spindle through both hands.
    mesh(side,'post',roof,0,0,-.313,2.177,.716,2.177).rotation.x=half
    mesh(side,'post',metal,0,0,.125,.092,.248,.092).rotation.x=half
    const face=mesh(side,porcelainFace,dial())
    face.position.z=.055
    mesh(side,'hoop',gold,0,0,0,2.294,2.294,2.03)
    for(let i=0;i<12;i++){
      const b=i*tau/12,r=2.294*Math.sin(b)
      put('gem',i%3?ivory:0xffa865,x+dir.x*2.665+dir.z*r,y+8.984+2.294*Math.cos(b),
        z+dir.z*2.665-dir.x*r,.056,i%3?.072:.143,.053,0,a,-b,true)
    }
    mesh(side,'bud',gold,0,0,.231,.153)
    side.updateMatrix()
    plates.push(...side.children)
    for(let j=0;j<2;j++){
      const length=j?1.93:1.32
      const anchor=new T.Matrix4().makeTranslation(0,0,.099+j*.071).premultiply(side.matrix)
      const needle=new T.Matrix4().makeScale(.093,length*.605,.033).setPosition(0,.412*length,0)
      const ring=new T.Matrix4().makeScale(.141,.141,.54).setPosition(0,length*.68,0)
      needles.setColorAt(hands.length,rgb(j?ivory:0xf6a25f))
      hands.push({anchor,needle,ring,j})
    }
  }
  mergeFixed(g,plates)
  const pivot=new T.Matrix4(),part=new T.Matrix4()
  const orbit=joint(g,0,18.93,0),drive=clockDrive(.93,.6)
  const figures=parade(main,clock),wheels=clockDrive(2,.21)
  orbit.rotation.z=.53
  for(let k=0;k<2;k++)mesh(orbit,'ring',lit(ivory),0,0,0,2.54+k*.53,2.54+k*.53,1.03).rotation.x=half
  mesh(orbit,'orb',0xe77962,0,0,2.52,.49)
  mesh(orbit,'orb',lit(0xffdb91),-3.08,0,0,.24)
  updates.push((t,cam,s)=>{
    const minute=drive(t,s.voyage.stage)*.143
    // XII is where the minute hand has turned back its first small lean. The
    // hands of the flower clock and the figures below the dials go by it too.
    pointHands(minute-.19)
    figures(t,minute-.19,s.voyage.stage>=5,wheels(t,s.voyage.stage))
    for(let i=0;i<hands.length;i++){
      const {anchor,needle,ring,j}=hands[i]
      pivot.makeRotationZ(j?.19-minute:-.523-minute/12).premultiply(anchor)
      needles.setMatrixAt(i,part.multiplyMatrices(pivot,needle))
      rings.setMatrixAt(i,part.multiplyMatrices(pivot,ring))
    }
    needles.instanceMatrix.needsUpdate=rings.instanceMatrix.needsUpdate=true
    orbit.rotation.y=t*.31
  })
  windmills(ctx)
  clockflowers(ctx)
}

export {nacreCourt} from './pearlveil.js'
