import * as T from 'three'
import {v,tau} from './motion.js'
import {here} from './land.js'
import {mesh,texture,batcher,joint,halo,lit,sweep,tube} from './art.js'
import {clock,shell,prisms} from './almanac.js'
import {spot,wards} from './isles.js'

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
function cog(g,x,y,z,r,count,col){
  const wheel=joint(g,x,y,z),{put,flush}=batcher(wheel)
  put('hoop',col,0,0,0,r,r,2.15)
  put('ring',ivory,0,0,.051,r*.86,r*.86,1)
  put('giltPost',col,0,0,0,.185*r,.28,.185*r,half)
  for(let i=0;i<count;i++){
    const a=tau*i/count,dx=Math.sin(a),dy=Math.cos(a)
    put('gilt',col,dx*r*1.06,dy*r*1.06,0,.21*r,.19*r,.179,0,0,-a)
    if(!(i%3))put('gilt',col,dx*r*.52,dy*r*.52,0,.081*r,.98*r,.094,0,0,-a)
    else put('bud',gold,dx*r*.973,dy*r*.973,.092,.044)
  }
  flush()
  return wheel
}
export function clocktower({city,main,far,put,metal,roof,lamps,solid,updates}){
  const {x,y,z}=clock,g=joint(main,x,y,z)
  g.name='Brasswick · The engine of tomorrow'
  solid(x,y-1,z,2.32,22)
  for(const [h,r,l,col,type] of [
    [-.55,2.47,1.94,roof,'enamel'],[.36,2.59,.21,gold,'giltPost'],
    [1.02,2.28,1.14,0x8b4651,'limestone'],[1.64,2.35,.17,metal,'giltPost'],
    [3.71,1.69,4.35,ink,'enamel'],[5.9,2.43,.42,metal,'giltPost'],
    [8.94,2.1,5.85,roof,'enamel'],[11.9,2.88,.27,metal,'giltPost'],
    [12.31,2.38,.62,0xa14a50,'limestone'],[12.67,2.62,.16,ivory,'giltPost'],
    [14.1,1.9,2.81,0xad544c,'enamel'],[15.56,2.16,.26,gold,'giltPost']
  ])far(type,col,x,y+h,z,r,l,r)
  far('lustre',roof,x,y+15.63,z,2.14,2.71,2.14)
  far('copper',metal,x,y+18.94,z,.091,2.86,.091)
  far('gem',ivory,x,y+20.43,z,.39,.82,.39,0,0,0,true)
  lamps.light(x,y+20.43,z,6.8,0xffb64c)
  for(let j=0;j<16;j++){
    const a=tau*j/16,u=Math.sin(a),w=Math.cos(a)
    far('copper',metal,x+u*2.07,y+3.76,z+w*2.07,.11,4.22,.11)
    far('pane',0xffcc8a,x+u*1.91,y+14.16,z+w*1.91,.462,2.41,.14,0,a)
    if(j%2===0)far('ring',metal,x,y+15.66,z,2.16,2.74,1.87,0,a*.5)
    for(const level of [.57,1.51,5.69,12.5]){
      put('gem',gold,x+u*2.28,y+level,z+w*2.28,.119,.167,.116,0,a)
    }
  }
  const hands=[]
  for(let k=0;k<4;k++){
    const a=k*half,dir=v(Math.sin(a),0,Math.cos(a))
    const side=joint(g,dir.x*2.171,8.984,dir.z*2.171)
    side.rotation.y=a
    // Recess the dial in a solid drum with a spindle through both hands.
    mesh(side,'post',roof,0,0,-.313,2.177,.716,2.177).rotation.x=half
    mesh(side,'post',metal,0,0,.125,.092,.248,.092).rotation.x=half
    const face=mesh(side,new T.CircleGeometry(2.255,64),dial())
    face.position.z=.055
    mesh(side,'hoop',gold,0,0,0,2.294,2.294,2.03)
    for(let j=0;j<2;j++){
      const pivot=joint(side,0,0,.099+j*.071)
      const length=j?1.93:1.32
      mesh(pivot,'gem',lit(j?ivory:0xf6a25f),0,.412*length,0,.093,length*.605,.033)
      mesh(pivot,'ring',lit(0xffd385),0,length*.68,0,.141,.141,.54)
      hands.push({pivot,j})
    }
    mesh(side,'bud',gold,0,0,.231,.153)
    const frame=joint(g,dir.x*1.86,3.66,dir.z*1.86);frame.rotation.y=a
    // Half the works are visible through the open sides.
    if(k%2===1){
      for(const [u,h] of [[0,.66],[.48,-.89]]){
        mesh(frame,'post',ink,u,h,-.18,.124,.652,.124).rotation.x=half
        mesh(frame,'post',gold,u,h,.152,.089,.102,.089).rotation.x=half
      }
      const big=cog(frame,0,.66,0,.961,18,metal),small=cog(frame,.48,-.89,.05,.56,12,0xe8a249)
      updates.push((t,cam,s)=>{
        const tick=s.voyage.stage>=5?t:Math.sin(t*2)*.21
        big.rotation.z=.52*tick;small.rotation.z=-.78*tick+.21
      })
    }else{
      mesh(frame,'cube',metal,0,2.019,.066,.322,.369,.263)
      mesh(frame,'post',ink,0,1.95,.071,.126,.413,.126).rotation.x=half
      const pendulum=joint(frame,0,1.95,.071)
      mesh(pendulum,'post',gold,0,-1.43,0,.049,2.81,.049)
      mesh(pendulum,'orb',metal,0,-2.72,0,.489,.489,.19)
      mesh(pendulum,'ring',lit(ivory),0,-2.72,.139,.37,.37,1)
      updates.push(t=>pendulum.rotation.z=.31*Math.sin(t*2.47))
    }
  }
  const orbit=joint(g,0,18.93,0)
  orbit.rotation.z=.53
  for(let k=0;k<2;k++)mesh(orbit,'ring',lit(ivory),0,0,0,2.54+k*.53,2.54+k*.53,1.03).rotation.x=half
  mesh(orbit,'orb',0xe77962,0,0,2.52,.49)
  mesh(orbit,'orb',lit(0xffdb91),-3.08,0,0,.24)
  updates.push((t,cam,s)=>{
    const age=s.voyage.stage>=5?t:Math.sin(t*.93)*.6
    for(const {pivot,j} of hands)pivot.rotation.z=j?.19-age*.143:-.523-age*.0119
    orbit.rotation.y=t*.31
  })
  // Windmills on the headlands, with half-furled striped sails.
  for(const [u,w] of [[22,-20],[-11,28]]){
    const h=spot(city,u,w)
    solid(h.x,h.y-.4,h.z,1.54,12.4)
    far('limestone',0xc37656,h.x,h.y+3.9,h.z,1.42,8.91,1.42)
    for(const high of [.2,1.4,5.2,7.67])far('giltPost',metal,h.x,h.y+high,h.z,1.571,.137,1.571)
    far('giltPost',metal,h.x,h.y+8.042,h.z,1.791,.137,1.791)
    far('spike',roof,h.x,h.y+9.79,h.z,1.761,3.5,1.761)
    const frame=joint(main,h.x,h.y+7,h.z);frame.rotation.y=Math.atan2(-u,-w)
    mesh(frame,'post',ink,0,0,1.651,.185,1.248,.185).rotation.x=half
    mesh(frame,'post',metal,0,0,1.419,.363,.244,.363).rotation.x=half
    mesh(frame,'post',gold,0,0,2.127,.267,.172,.267).rotation.x=half
    const hub=joint(frame,0,0,2.24),b=batcher(hub)
    for(let i=0;i<4;i++){
      const a=i*half
      const axis=new T.Matrix4().makeRotationZ(a)
      const sail=b.inFrame(axis)
      sail('walnut',ink,0,2.3,0,.103,4.66,.113)
      for(let j=0;j<9;j++)sail('printed',j%4?ivory:0xe35043,.436,1.57+j*.357,-.157,.958,.357,.084,0,.34)
      sail('gilt',gold,.879,3,-.311,.061,3.243,.069)
      for(const level of [1.409,3,4.585])sail('walnut',ink,.44,level,-.155,1,.061,.117,0,.34)
    }
    b.put('lustre',gold,0,0,.12,.31)
    b.flush();updates.push(t=>hub.rotation.z=t*.34)
  }
}

export function nacreCourt({main,far,put,metal,roof,lamps,solid,updates}){
  const {x,y,z}=shell,root=joint(main,x,y,z)
  root.name='Pearlveil · The nursery'
  solid(x,y-.7,z,2.75,5.77)
  far('limestone',0x626aa6,x,y-.28,z,2.79,1.38,2.79)
  far('enamel',roof,x,y+.514,z,2.453,.408,2.453)
  for(const r of [2.82,2.48,2.14])far('giltPost',metal,x,y+1.82-r*.5,z,r,.14,r)
  far('enamel',0x36bcbe,x,y+.77,z,2.43,.14,2.43)
  const rim=0x96ffef
  const pearl=joint(root,0,3.23,0)
  const pearlSkin=new T.MeshStandardMaterial({color:0x95ebe1,roughness:.21,metalness:.24,emissive:0x493279})
  pearlSkin.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float nacre=1.-max(dot(normal,normalize(vViewPosition)),0.);
      outgoingLight+=.48*pow(nacre,.85)*(.5+.5*cos(nacre*8.+vec3(.9,2.8,4.4)));
      outgoingLight+=vec3(.14,.73,.64)*pow(nacre,3.);
      #include <opaque_fragment>`)
  }
  mesh(pearl,'orb',pearlSkin,0,0,0,1.44)
  const glow=halo(pearl,0,0,0,8,0x53ffea,.33)
  for(let i=0;i<2;i++)mesh(pearl,'ring',lit(i?rim:ivory),0,0,0,2.01+i*.28,2.01+i*.28,.55).rotation.set(1.03,i*1.5,.4)
  const fans=[]
  for(let k=0;k<18;k++){
    const a=k*tau/18,side=joint(root)
    side.rotation.y=a
    const hinge=joint(side,0,.57,1.35)
    const long=1.56+.6*Math.cos(a+Math.PI)
    mesh(hinge,'orb',k%2?0xb778d5:0x74bdd3,0,long,0,.693,long,.18)
    mesh(hinge,'orb',0xffdfeb,0,long,.087,.326,long,.101)
    mesh(hinge,'gem',lit(rim),0,long*2,.058,.094,.24,.093)
    fans.push(hinge)
  }
  // The blue ribs bend over the pool like the skeleton of a floating whale.
  const ribMat=new T.MeshStandardMaterial({color:0xa5cac7,metalness:.39,roughness:.29})
  for(let k=0;k<6;k++){
    const a=tau*k/6,dx=Math.sin(a),dz=Math.cos(a)
    const foot=v(x+5.66*dx,y,z+5.66*dz),floor=here(foot.x,foot.z).y
    foot.y=floor
    const outside=(r,h)=>v(x+dx*r,y+h,z+dz*r)
    const path=[foot,outside(5.65,3.7),outside(5.31,6.41),outside(3.28,8.81),outside(.48,9.65)]
    mesh(main,sweep(path,[.37,.169,.24,.127,.095],.83,10,22),ribMat)
    solid(foot.x,floor-.5,foot.z,.366,7.33)
    far('enamel',roof,foot.x,floor+.36,foot.z,.58,.94,.58)
    put('giltPost',metal,foot.x,floor+.86,foot.z,.63,.083,.63)
    tube(main,path.map(o=>o.clone().add(v(.14*dx,0,.14*dz))),.026,lit(rim),26,5)
    const chain=outside(3.28,7.31)
    far('lustre',metal,chain.x,y+8.81,chain.z,.174,.186,.174)
    far('copper',metal,chain.x,chain.y,chain.z,.026,3.074,.026)
    far('giltPost',metal,chain.x,chain.y-1.192,chain.z,.116,.124,.116)
    far('gem',rim,chain.x,chain.y-1.48,chain.z,.194,.489,.194,0,0,0,true)
  }
  far('lustre',0x6d5ab3,x,y+9.95,z,1.27,.71,1.27)
  far('gem',rim,x,y+11.83,z,.65,1.87,.65,0,0,0,true)
  lamps.light(x,y+11.7,z,5.66,rim,.59)
  const beamTint=[0xffb986,0x72fff0,0xd3abff]
  const nodes=prisms.map(({p,target},i)=>{
    const {x,y,z}=p
    solid(x,y-.22,z,.62,2.46)
    far('limestone',0x69589e,x,y+.62,z,.538,1.76,.538)
    for(const h of [.13,.37,1.21,1.51])put('giltPost',metal,x,y+h,z,.629,.051,.629)
    const axis=joint(main,x,y+2.11,z)
    mesh(axis,'ring',gold,0,0,0,.778,.778,1.38)
    mesh(axis,'gem',lit(beamTint[i]),0,0,0,.361,.688,.361)
    const dir=v(shell.x-x,0,shell.z-z),range=dir.length()
    const ray=mesh(axis,'post',new T.MeshBasicMaterial({color:beamTint[i],transparent:true,blending:T.AdditiveBlending,depthWrite:false}),0,0,0,.042,1,.042)
    return {axis,ray,i,target,angle:Math.atan2(dir.x,dir.z),range}
  })
  let last=0
  updates.push((t,cam,s)=>{
    const dt=t-last;last=t
    const v=s.voyage,opened=v.stage>=10
    pearl.position.y=T.MathUtils.damp(pearl.position.y,(opened?5.05:3.23)+.18*Math.sin(1.737*t),3,dt)
    pearl.rotation.y=t*.42
    glow.material.opacity=.28+.08*Math.sin(t*2.3)+(opened?.27:0)
    for(const [k,fan] of fans.entries())fan.rotation.x=(opened?1.12:.37)+.18*Math.cos(k*tau/18)+.044*Math.sin(t*1.74+k)
    for(const {axis,ray,i,target,angle,range} of nodes){
      const shift=v.prisms[i]-target
      const a=angle+shift*half-axis.rotation.y
      axis.rotation.y+=Math.atan2(Math.sin(a),Math.cos(a))*(1-Math.exp(-11*dt))
      ray.visible=v.stage>=7
      const dy=pearl.position.y+y-axis.position.y,span=shift?2.42:range
      ray.scale.y=Math.hypot(dy*span/range,span)
      ray.rotation.x=Math.atan2(range,dy)
      ray.position.set(0,dy*span/(2*range),span*.5)
      ray.material.opacity=(shift?.33:.79)*(.882+.11*Math.sin(t*3+i))
    }
  })
}
