import * as T from 'three'
import {express} from './express.js'
import {guideways,railwayStructure} from './railway.js'
import {overgrowth,nightPanels} from './townscape.js'
import {leadingLights} from './seamarks.js'
import {beam} from './structure.js'
import {shops} from './places.js'
import {doorway,highStreet,platform} from './shopfront.js'
import {tradeSigns} from './tradesigns.js'
import {v,tau,damp,obstacles} from './motion.js'
import {elevation,tide} from './land.js'
import {staticHalo,batcher,joint,geo,random} from './art.js'
import './joinery.js'
import {resident} from './citizens.js'
import {neighbourhood,lamplight,strollingHome} from './dwellings.js'
import {gait} from './gait.js'
import {spring} from './springs.js'
import {plume,puff,valve} from './plume.js'
import {beamOfLight} from './archipelago.js'

const brass=0xc28549,lead=0x352736,ivory=0xeecba5,honey=0xffcc78,teal=0x204c64
// Little narrow houses, with a curved mansard, a glazed shop and lamps.
export function townhouse(g,color,roof,detailed,block=batcher(g)){
  // A street can choose the lamp behind each window, or leave a room dark.
  const {put,flush,lamplit=()=>honey}=block
  const glow=(type,x,y,z,w,h,d)=>put(type,honey,x,y,z,w,h,d,0,0,0,true)
  put('stucco',color,0,2.48,0,3.46,4.96,2.87)
  for(const y of [.11,2.52,4.91]){
    put('walnut',lead,0,y,0,3.73,.174,3.08)
    put('gilt',brass,0,y+.092,0,3.78,.059,3.15)
  }
  for(const i of [-1,1])for(const j of [-1,1]){
    put('pole',ivory,i*1.704,2.5,j*1.41,.103,4.97,.103)
    for(let k=0;k<4;k++)put('gilt',brass,i*1.704,.82+1.18*k,j*1.41,.216,.112,.217)
  }
  for(const s of [-1,1]){
    for(let i=0;i<3;i++){
      const a=[.815,1.121,.63][i]
      put('slate',roof,s*[1.68,1.229,.578][i],[5.317,6.18,6.945][i],0,[1.31,1.071,1.54][i],.237,3.52,0,0,-s*a)
      for(const z of [1.769,-1.769])put('gilt',brass,s*[1.68,1.229,.578][i],[5.317,6.18,6.945][i],z,[1.31,1.071,1.54][i],.109,.076,0,0,-s*a)
    }
    put('giltPost',brass,s*1.26,6.34,-.74,.183,2.41,.183)
    for(const y of [7.14,7.55])put('post',lead,s*1.26,y,-.74,.237,.137,.237)
  }
  put('facing',color,0,4.94,0,3.96,2.47,2.92)
  put('walnut',lead,0,7.368,0,.184,.148,3.566)
  put('bud',brass,0,7.49,0,.143,.21,.143)
  const window=(x,y,z,turn,w,h,arch=1)=>{
    const f=Math.cos(turn),r=Math.sin(turn)
    const pane=(type,col,dx,dy,dz,a,b,c,on=false,rx=0,rz=0)=>put(type,col,x+dx*f+dz*r,y+dy,z-dx*r+dz*f,a,b,c,rx,turn,rz,on)
    pane('walnut',lead,0,0,0,w+.158,h+.148,.144)
    const lamp=lamplit(x,y,z)
    pane('pane',lamp,0,0,.066,w,h,.057,true)
    if(arch){
      // The head is a leaf of glass on the same plane as the pane, held by a
      // moulding with a keystone.
      pane('fan',lamp,0,h*.5,.066,w*.476,w*.468,.057,true)
      pane('arch',lead,0,h*.5,.03,w*.476,w*.468,.21)
      pane('gilt',brass,0,h*.5+w*.522,.09,w*.115,w*.13,.12)
    }
    if(detailed){
      // Warm panes are broken up by transoms, interior shades and side drapes.
      for(const s of [-1,1]){
        pane('cube',0x733341,s*w*.445,0,.117,.114,h,.039)
        pane('cube',0x835148,s*w*.264,.084*arch,.135,.027,h,.029)
        pane('cube',0x714343,0,s*h*.256,.134,w,.036,.039)
        // A little lantern hangs from the transom in each light.
        pane('bud',0xffdda6,s*w*.155,h*.156,.109,.057,.077,.029,true)
        pane('cube',lead,s*w*.155,h*.156+.17,.109,.009,.19,.012);pane('cube',0x835148,s*w*.155,h*.156+.075,.112,.07,.026,.05)
        pane('gem',0x835148,s*w*.155,h*.156-.088,.112,.02,.028,.02)
      }
    }
    pane('walnut',lead,0,.129*arch,.117,.051,h+w*.41*arch,.069)
    pane('walnut',lead,0,h*(.2+.2*arch),.121,w+.06,.067,.077)
    pane('lime',ivory,0,-h*.55,.092,w+.226,.115,.211)
    if(detailed&&y>3&&y<5){
      pane('cube',0x765244,0,-h*.61,.21,w+.041,.24,.341)
      for(let i=0;i<10;i++){
        const u=(i*.096-.43)*w
        pane('frond',i%2?0x3c6447:0x468652,u,-h*.36,.31,.12,.17,.14,false,.25,.5*Math.sin(i*2.3))
        pane('frond',i%2?0x4f8a5a:0x356a52,u+.03,-h*.5,.4,.11,.16,.13,false,-.3,Math.PI+.5*Math.sin(i*3.1))
        pane('bloom',i%3?0xf797b4:0xeacaff,u,-h*.32+.065*Math.sin(i*2),.36,.095,.095,.09,false,-.2,i)
        if(i%2)pane('bloom',i%3?0xffc2d0:0xd9a6f2,u-.05,-h*.47+.04*Math.sin(i*5),.415,.07,.07,.07,false,0,i*2)
      }
    }
  }
  for(const s of [-1,1]){
    for(const y of [1.09,3.526]){
      window(.924*s,y,1.459,0,1.132,1.24)
      window(.924*s,y,-1.459,Math.PI,.93,1.19)
      window(1.74*s,y,.017,s*Math.PI/2,1.26,1.23)
    }
  }
  window(0,5.767,1.476,0,.926,.967)
  // A square casement lights the attic from the back.
  window(0,5.734,-1.476,Math.PI,.78,.88,0)
  for(let i=-5;i<=5;i++){
    const c=i%2?(block.stripe??0xb43442):ivory
    put('printed',c,i*.331,2.313,1.84,.331,.093,1.125,.365)
    put('awning',c,i*.331,2.018,2.335,.165,.237,.075)
  }
  put('walnut',lead,0,2.083,2.32,3.638,.072,.079)
  for(const s of [-1,1]){
    beam(put,'gilt',brass,v(s*1.687,1.704,1.412),v(s*1.687,2.083,2.32),.053)
  }
  if(detailed){
    for(const s of [-1,1]){
      put('giltPost',brass,s*1.45,6.269,.612,.124,1.945,.124)
      put('post',lead,s*1.45,7.236,.612,.168,.123,.168)
      for(let k=0;k<14;k++){
        const y=1.1+.293*k
        for(const e of [-1,1]){
          put('frond',k%2?0x356344:0x3e784c,1.77*s+e*.07,y-.06*e,1.53,.12,.17,.13,-.25,e*.35,Math.PI+e*.5+.5*Math.sin(2*k))
          put('frond',e>0?0x4f8a5a:0x2f6048,1.815*s,y+.05*e,1.42+e*.05,.12,.17,.13,-.25,s*Math.PI/2,Math.PI+e*.5+.4*Math.sin(3*k))
        }
        if(k%3===1)for(let j=0;j<3;j++)put('bloom',[0xd284ba,0xf0aecb,0xc48ae0][j],1.77*s+.1*Math.sin(j*2.1+k),y+.076+.09*Math.cos(j*2.1+k),1.6,.085,.085,.08,-.1,.3*s,j+k)
      }
    }
    put('walnut',lead,0,2.65,1.812,2.08,.118,.88)
    for(let j=-5;j<=5;j++)put('copper',brass,j*.2,2.981,2.243,.021,.656,.023)
    put('gilt',brass,0,3.28,2.24,2.14,.055,.069)
    for(const s of [-1,1]){
      put('copper',brass,1.54*s,1.07,2.13,.042,2.215,.042)
      put('gilt',brass,1.54*s,1.62,2.187,.068,.079,.227)
      put('gilt',brass,1.54*s,.043,1.765,.118,.121,.849)
      put('gilt',brass,.98*s,3.28,1.841,.057,.066,.847)
      beam(put,'gilt',brass,v(.894*s,2.25,1.411),v(.894*s,2.61,2.174),.073)
      glow('orb',1.55*s,1.62,2.28,.126,.179,.126)
      staticHalo(g,1.55*s,1.62,2.32,1.32,0xffaf52,.74)
    }
  }
  flush()
}

// Honey-coloured rings spread from every foot that stands in the shallows.
// Six feet share one draw. A ring fades by its colour, as its light adds up.
function footRings(scene){
  const rings=new T.InstancedMesh(new T.RingGeometry(.972,1.012,44),new T.MeshBasicMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending}),12)
  const pose=new T.Object3D(),tint=new T.Color()
  pose.rotation.x=-Math.PI/2
  rings.name='Vesper · rings under the walking houses'
  rings.instanceMatrix.setUsage(T.DynamicDrawUsage);rings.frustumCulled=false
  for(let i=0;i<12;i++)rings.setColorAt(i,tint.set(0))
  rings.instanceColor.setUsage(T.DynamicDrawUsage)
  rings.count=0
  scene.add(rings)
  return {
    clear(){rings.count=0},
    lay(p,x,z,radius,light){
      pose.position.set(p.x+x,p.y,p.z+z);pose.scale.set(radius,radius,1);pose.updateMatrix()
      rings.setMatrixAt(rings.count,pose.matrix);rings.setColorAt(rings.count++,tint.set(honey).multiplyScalar(light))
      rings.instanceMatrix.needsUpdate=rings.instanceColor.needsUpdate=true
    }
  }
}
function walker({scene,mist,rings},color,scale,offset,main){
  const group=joint(scene),house=joint(group)
  group.scale.setScalar(scale)
  const {put,flush}=batcher(house),lamplit=lamplight(31+offset)
  townhouse(house,color,offset===1?0x524380:teal,main,{put,flush(){},lamplit})
  const stack=strollingHome(put,{color,roof:offset===1?0x524380:teal,lamplit,main,seed:offset})
  const shell={r:2.09*scale,h:11.4*scale,koiOnly:true,x:0,y:-30,z:0}
  if(!main)obstacles.push(shell)
  const facade={x:0,y:-30,z:0,angle:0,scale}
  scene.userData.movingFacades.push(facade)
  scene.userData.reflectors.push(group)
  const keeper=main?resident(house,'owl',0,2.67,1.94,.88,{who:'Orla'}):null
  if(main){
    doorway(put,0x754158)
    const seal=tradeSigns(house)
    seal.add('inn');seal.finish()
  }
  put('walnut',lead,0,-.11,0,3.62,.32,3.19)
  put('gilt',brass,0,-.268,0,3.41,.077,3)
  for(const s of [-1,1]){
    put('giltPost',brass,s*.927,-.292,0,.311,.207,.311)
    put('enamel',lead,s*.927,-.39,0,.225,.312,.225,0,0,Math.PI/2)
    // Through-bolted side plates, with a glowing centre on each crank.
    put('giltPost',brass,s*1.09,-.39,0,.177,.062,.177,0,0,Math.PI/2)
    put('bud',honey,s*1.134,-.39,0,.034,.073,.073,0,0,0,true)
    for(const end of [-1,1]){
      beam(put,'gilt',brass,v(s*.927,-.412,0),v(s*1.589,-.241,end*1.291),.087,.124)
      put('gilt',brass,1.79*s,-.118,end*1.476,.086,.303,.252)
    }
    put('casing',teal,1.813*s,-.125,0,.045,.204,2.775)
    for(let i=-3;i<=3;i++)put('gilt',brass,1.841*s,-.125,.382*i,.034,.111,.111,.785)
  }
  for(let i=-3;i<=3;i++){
    put('spike',brass,i*.455,-.38,1.21,.164,.38,.158,Math.PI)
    put('bud',honey,i*.455,-.56,1.21,.065,.095,.067,0,0,0,true)
  }
  flush()
  const invitation=main?foldingSteps(group):null
  const machine=gait(group,house,{tint:offset===1?0x72456c:offset===2?0x218079:teal,main}),{legs}=machine
  group.traverse(o=>{o.layers.enable(2);if(o.isMesh&&!o.material.transparent&&!o.material.isMeshBasicMaterial)o.castShadow=true})
  const temp=v(),hip=v(),normal=v(),toe=v(),pot=v(),stepTo=v()
  // The floor drops a little as each foot takes the weight and springs back.
  const dip=spring(8.5,.3),sway=spring(4.6,.42),smoke=valve()
  const down=[true,true]
  group.rotation.y=1.7
  let stride=0,last=0,stance=0
  return (t,camera,player)=>{
    const q=player.quest,move=!main||q.walking
    const x=main?q.inn.x:-32-10*offset+4*Math.cos(t*.18+offset)
    const z=main?q.inn.z:-21-10*offset+Math.sin(t*.18+offset)*7
    const dt=Math.min(.08,t-last);last=t
    const before=stride
    stride=damp(stride,move?1:0,6,dt)
    sway.kick((stride-before)*.36)
    const phase=(main?q.steps/5.8:t*.31+offset)*tau
    group.position.set(x,Math.max(elevation(x,z),tide),z)
    if(!main){shell.x=x;shell.y=group.position.y;shell.z=z}
    const look=main&&!move?Math.atan2(player.p.x-x,player.p.z-z):q.direction
    const a=look-group.rotation.y
    group.rotation.y=main?group.rotation.y+Math.atan2(Math.sin(a),Math.cos(a))*(1-Math.exp(-dt*4)):Math.atan2(-4*Math.sin(t*.18+offset),7*Math.cos(t*.18+offset))
    const resting=main&&q.stage==='open'
    const h=resting?1.67:3.66
    // Keep the floor, doorway, shell and leg bearings on the same frame.
    stance=damp(stance||h,h,3,dt)
    const lift=stance+.117*stride*Math.cos(phase*2)+dip(0,dt)
    house.position.y=lift
    house.rotation.z=.039*stride*Math.sin(phase)
    // It leans into the first step and rocks back over its heels at the last.
    house.rotation.x=T.MathUtils.clamp(sway(0,dt),-.06,.06)+.012*stride*Math.sin(phase*2+.7)
    facade.x=x;facade.z=z;facade.y=group.position.y+lift*scale;facade.angle=group.rotation.y
    keeper?.(t,player,0,q.stage==='choose')
    invitation?.(house.position.y,!move,Math.hypot(x-player.p.x,z-player.p.z),dt)
    toe.set(0,0,.74*scale).applyQuaternion(group.quaternion)
    for(let i=0;i<2;i++){
      const leg=legs[i],{s,foot,knee}=leg
      const phaseU=((phase/tau+i*.5)%1)
      const flight=phaseU<.5?Math.sin(phaseU*2*Math.PI):0
      const dz=(phaseU<.5?2*ease(phaseU*2)-1:3-4*phaseU)*1.45*stride
      hip.set(s*.927,-.39,0).applyQuaternion(house.quaternion).add(house.position)
      const pad=stepTo.set(s*.99,0,dz).applyQuaternion(group.quaternion).multiplyScalar(scale)
      const ground=elevation(x+pad.x,z+pad.z),wet=ground<=tide
      const grade=Math.max(tide,ground)
      const front=Math.max(tide,elevation(x+pad.x+toe.x,z+pad.z+toe.z))
      foot.position.set(s*.99,(grade-group.position.y)/scale+flight*.99*stride,dz)
      foot.rotation.x=T.MathUtils.clamp(Math.atan2(grade-front,.74*scale),-.43,.43)+flight*.36*stride
      // Two equal brass links, the joint always folding toward the rear.
      const diff=temp.subVectors(hip,foot.position)
      const bend=Math.sqrt(Math.max(0,2.18**2-diff.lengthSq()*.25))
      knee.position.lerpVectors(hip,foot.position,.5)
      knee.position.addScaledVector(normal.set(0,diff.z,-diff.y).normalize(),bend)
      machine.pose(leg,hip,knee.position,foot.position,flight,stride)
      const landed=flight<.08
      if(landed&&!down[i]&&stride>.3){
        dip.kick(-.62*stride);machine.knock(.5*stride)
        if(wet){
          const X=x+pad.x,Z=z+pad.z
          pot.set(X,grade+.05,Z)
          for(let k=0;k<9;k++)mist?.emit(puff.splash,pot,Math.sin(k*2.4)*1.5*scale,2.5*scale+.2*(k%3),Math.cos(k*2.4)*1.5*scale,.7)
          // The lake keeps real rings of its own when it knows how. It holds
          // only a few, so a house across the bay leaves them to nearer feet,
          // and it already watches the feet of the inn by itself.
          if(!main&&Math.abs(X-player.p.x)<70&&Math.abs(Z-player.p.z)<70)scene.userData.ripple?.(X,Z,1.5*scale)
        }
      }
      down[i]=landed
      if(wet&&stride>.015&&flight<.972)for(let k=0;k<2;k++){
        const u=(phaseU+.5+k*.5)%1
        pot.copy(group.position).setY(grade+.035*scale)
        rings.lay(pot,pad.x,pad.z,(1.96*u+.14)*scale,(1-u)*stride*(1-flight)*.8)
      }
      if(main)scene.userData.steps[i].copy(foot.position).applyQuaternion(group.quaternion).add(group.position)
    }
    machine.hang(t,dt,.05*stride*Math.sin(phase*2))
    if(mist){
      pot.copy(stack).applyQuaternion(house.quaternion).add(house.position).multiplyScalar(scale).applyQuaternion(group.quaternion).add(group.position)
      for(let n=smoke(main?3.2:1.8,dt);n>0;n--)mist.emit(puff.smoke,pot,.1,.75,.05,.35)
    }
  }
}
// Telescope a little gangway from the inn's front door when a visitor approaches.
function foldingSteps(parent){
  const steps=joint(parent,0,0,1.93),{put,flush}=batcher(steps)
  // Rails, stringers and treads share the unfolding frame. The landing
  // shoes meet the ground at full extension regardless of the inn's lift.
  for(const side of [-1,1]){
    const x=side*.54
    beam(put,'gilt',brass,v(x,.235,0),v(x,-.645,1.216),.067,.048)
    beam(put,'walnut',lead,v(x,-.036,0),v(x,-.916,1.216),.114,.096)
    put('giltPost',brass,x,-.926,1.216,.096,.081,.089)
    put('giltPost',brass,x,.011,0,.076,.143,.076,0,0,Math.PI/2)
  }
  for(let i=0;i<9;i++){
    const z=.152*i,y=-.11*i
    put('walnut',lead,0,y,z,1.12,.088,.184)
    put('cube',0xa53147,0,y+.047,z,.781,.02,.177)
    put('gilt',brass,0,y-.013,z+.084,1.141,.084,.036)
    for(const side of [-1,1]){
      put('bud',honey,side*.513,y+.053,z+.065,.041,.027,.041,0,0,0,true)
      put('copper',brass,side*.54,y+.112,z,.029,.288,.029)
    }
  }
  flush()
  let slide=0
  return (h,open,distance,dt)=>{
    slide=damp(slide,open&&distance<7.1?1:0,5,dt)
    steps.visible=slide>.025
    steps.position.y=h+.096
    steps.position.z=1.71+.41*slide
    const run=slide*T.MathUtils.clamp((distance-2.55)/1.22,.07,1)
    const reach=steps.position.z+run*1.216
    const x=parent.position.x+reach*Math.sin(parent.rotation.y)
    const z=parent.position.z+reach*Math.cos(parent.rotation.y)
    const rise=parent.position.y+steps.position.y-Math.max(tide,elevation(x,z))
    steps.scale.set(1,Math.max(.15,rise+.018)*slide/.9665,run)
  }
}
function ease(t){return t*t*(3-2*t)}
function railway(context){
  const {scene,updates,mist}=context
  platform(scene,updates)
  railwayStructure(context)
  overgrowth(context)
  leadingLights(context)
  const loop=guideways[0],lamps=[0xffcc78,0xffd796,0xffb870,0xffc48a]
  const cars=[],coach=express()
  for(let i=0;i<5;i++){
    const g=joint(scene),{put,flush}=batcher(g)
    g.name=`Skytrain · ${i?'carriage '+i:'engine'}`
    put('cube',0x532a4b,0,.49,0,1.51,.51,3.18)
    put('casing',i?0x833348:teal,0,1.178,0,1.47,1.29,3.096)
    put('gilt',brass,0,1.883,0,1.58,.14,3.32)
    put('enamel',teal,0,1.974,0,.803,3.3,.38,Math.PI/2)
    // Gilded roof ribs flank a non-slip passenger step above the axle.
    for(const z of [-1.59,-1.34,1.34,1.59]){
      put('ring',brass,0,1.974,z,.811,.391,1.46)
    }
    if(i===1){
      put('walnut',0x733848,0,2.342,0,.792,.052,2.17)
      for(const side of [-1,1]){
        put('gilt',brass,.397*side,2.359,0,.045,.044,2.22)
        put('cube',honey,.294*side,2.372,0,.013,.012,2.09,0,0,0,true)
      }
      for(const z of [-.935,.935])put('gem',honey,0,2.382,z,.223,.022,.092,0,0,0,true)
    }
    for(const side of [-1,1]){
      put('gilt',brass,side*.762,.749,0,.054,.056,3.087)
      put('cube',honey,side*.768,1.806,0,.051,.025,3.074,0,0,0,true)
      for(const z of [-1.449,-.481,.481,1.449]){
        put('copper',brass,side*.766,1.27,z,.047,1.15,.047)
        put('gem',ivory,side*.795,1.394,z,.044,.144,.085)
      }
      for(let k=-1;k<=1;k++){
        put('coachPane',lamps[(i*3+k+side+8)%4],side*.745,1.26,.97*k,.068,.82,.689,0,0,0,true)
        put('walnut',lead,side*.784,1.24,.97*k,.029,.817,.032)
        put('gilt',brass,side*.786,1.436,.97*k,.034,.035,.728)
        for(const j of [-1,1]){
          put('cube',0x933944,side*.779,1.561,.97*k+j*.279,.024,.267,.145,0,0,0)
          put('bud',ivory,side*.801,.863,.97*k+j*.279,.04,.037,.037)
        }
        put('giltPost',brass,side*.69,.391,.95*k,.262,.15,.262,0,0,Math.PI/2)
        put('post',lead,side*.768,.391,.95*k,.175,.038,.175,0,0,Math.PI/2)
        put('post',honey,side*.796,.391,.95*k,.068,.047,.068,0,0,Math.PI/2,true)
      }
    }
    if(!i){
      put('post',lead,0,2.28,1,.179,1.57,.179)
      put('giltPost',brass,0,3.01,1,.304,.224,.304)
      put('orb',honey,0,1.1,1.59,.23,.235,.124,0,0,0,true)
      staticHalo(g,0,1.1,1.71,2.96,0xffb04c)
      // The headlamp throws a cone down the line, short enough to stay
      // clear of the platform the train is drawing up to.
      beamOfLight(g,0,1.1,1.66).scale.set(.34,.34,.3)
      for(let j=0;j<4;j++)put('giltPost',brass,0,2.381+.152*j,1,.196,.032,.196)
      put('bud',brass,0,2.34,-.934,.371,.312,.311)
      put('hoop',brass,0,1.1,1.595,.35,.35,.896)
      for(const side of [-1,1])put('post',honey,side*.599,1.63,1.574,.069,.106,.069,Math.PI/2,0,0,true)
    }
    coach.trim(g,i,put)
    flush();cars.push(g)
  }
  const place=coach.couple(scene,cars)
  const funnel=v(),was=v(),way=v(),spot=v(),stream=valve(),grind=valve()
  let speed=0,last=0,wheel=0
  updates.push((t,camera,s)=>{
    const trip=s.quest.trip
    const branch=trip?.line&&trip.phase!=='approach'?trip.line:s.quest.parked
    const metres=trip?.line&&branch?trip.metres:branch?.length
    place(branch??loop,branch?metres:s.quest.engine*loop.length-3.46)
    // Steam is let go where the funnel is now, at the pace the engine has
    // now. A journey that starts elsewhere is a jump and leaves no trail.
    const dt=Math.min(.08,t-last);last=t
    if(!mist||dt<=0)return
    const engine=cars[0]
    way.subVectors(engine.position,was);was.copy(engine.position)
    const pace=way.length()/dt
    if(pace>70){speed=0;return}
    const braking=speed-pace;speed=damp(speed,pace,5,dt)
    way.set(0,0,1).applyQuaternion(engine.quaternion)
    funnel.set(0,3.22,1).applyQuaternion(engine.quaternion).add(engine.position)
    for(let n=stream(6+1.5*Math.min(speed,9),dt);n>0;n--)
      mist.emit(puff.steam,funnel,way.x*speed*.42,2.2+.42*speed,way.z*speed*.42,.5)
    // Brakes bite on all four corners of the locomotive.
    if(braking>.5&&pace>.4)for(let n=grind(46,dt);n>0;n--){
      wheel=(wheel+1)%4
      spot.set(wheel<2?-.69:.69,.15,wheel%2?-.95:.95).applyQuaternion(engine.quaternion).add(engine.position)
      mist.emit(puff.spark,spot,way.x*speed*.35,.9,way.z*speed*.35,2.1)
    }
  })
}
// The attic wall follows the kinks of the mansard and stays inside its
// slates. One sheet of limewash crosses it without folding back.
function atticWall(){
  const face=new T.Shape([[-.5,0],[-.3535,.2915],[-.2555,.683],[0,1],[.2555,.683],[.3535,.2915],[.5,0]].map(p=>new T.Vector2(...p)))
  const wall=new T.ExtrudeGeometry(face,{depth:1,bevelEnabled:false}).translate(0,0,-.5)
  const {position,normal,uv}=wall.attributes
  for(let i=0;i<uv.count;i++)uv.setXY(i,.615*(.5+(Math.abs(normal.getZ(i))>.5?position.getX(i):position.getZ(i))),position.getY(i))
  return wall
}
geo.gable=atticWall()
export function town(context){
  const {scene,updates,solid,foliage,put,glow,lamp}=context
  // Everything in town that puffs, sparks or splashes shares these points.
  const mist=context.mist=plume(scene),rings=context.rings=footRings(scene)
  updates.push(t=>{mist.tick(t);rings.clear()},walker(context,0xaf3544,1,0,true),walker(context,0x72456c,.69,1,false),walker(context,0x218079,.65,2,false))
  const rnd=random(947)
  // Fixed houses share the island's own draw calls, so that a leaf on a wall
  // and a leaf on a tower are one batch. Keep each walking house in its frame.
  const facades={inFrame:frame=>(type,col,x,y,z,a,b,c,rx,ry,rz,light)=>put(type,col,x,y,z,a,b,c,rx,ry,rz,light,frame)}
  const street=highStreet(scene,updates)
  const homes=neighbourhood(scene,updates,facades,context.air),built=[]
  for(const [i,shop] of shops.entries()){
    const {x,z,angle}=shop
    const y=elevation(x,z),g=new T.Object3D()
    g.position.set(x,y-.12,z);g.rotation.y=angle;g.scale.set(.97,.971+rnd()*.276,.97);g.updateMatrix()
    const color=[0x88506b,0xb05951,0x547285,0xb08268][Math.floor(rnd()*4)],roof=rnd()>.46?teal:0x453864
    const lamplit=lamplight(i)
    townhouse(g,color,roof,false,{put:facades.inFrame(g.matrix),flush:()=>{},lamplit})
    homes.dress(shop,i,g,{color,roof,lamplit});built.push(g)
    street.hang(shop,g,facades.inFrame(g.matrix),foliage)
    solid(x,y-.54,z,2,7.34*g.scale.y+.46,{x,y:y-.12,z,angle,scale:.97,stretch:g.scale.y})
    // Anchor trailing flowers at the eave, not in the air past the awning.
    const corner=v(-1.63,4.92,1.57).applyMatrix4(g.matrix)
    foliage.vine(corner.x,corner.y,corner.z,angle,.72)
    const bed=v(-2.03,0,1.68).applyMatrix4(g.matrix)
    foliage.bush(bed.x,elevation(bed.x,bed.z),bed.z,.82)
    const light=v(2.04,0,1.62).applyMatrix4(g.matrix)
    lamp(light.x,elevation(light.x,light.z),light.z,.84)
  }
  street.finish()
  // Low upholstered seats and a brass floor-to-ceiling library at the orrery.
  for(let i=0;i<7;i++){
    const a=i*.435+.11,x=7.6+Math.sin(a)*3.18,z=-1.2+Math.cos(a)*3.18
    solid(x,0,z,.56,3.5)
    put('walnut',0x392638,x,1.78,z,1.436,3.57,.24,0,a)
    // Finish the street-side arc of the orrery library. End stiles hide
    // the mitres and tie the crown into the canopy above each case.
    const dx=Math.sin(a),dz=Math.cos(a)
    put('casing',teal,x+.149*dx,1.821,z+.149*dz,1.429,3.473,.082,0,a)
    put('gilt',brass,x+.196*dx,1.841,z+.196*dz,.663,.663,.031,0,a,.785)
    put('casing',teal,x+.219*dx,1.841,z+.219*dz,.597,.597,.034,0,a,.785)
    put('gem',honey,x+.244*dx,1.841,z+.244*dz,.094,.269,.055,0,a)
    nightPanels(put,x,z,a,i)
    for(const s of [-1,1]){
      put('walnut',lead,x+.712*s*dz,1.797,z-.712*s*dx,.107,3.684,.538,0,a)
      put('gilt',brass,x+.712*s*dz+.271*dx,1.797,z-.712*s*dx+.271*dz,.036,3.585,.035,0,a)
    }
    for(const h of [.119,3.574])put('walnut',lead,x,h,z,1.541,.224,.571,0,a)
    put('gilt',brass,x,3.693,z,1.543,.058,.583,0,a)
    beam(put,'gilt',brass,v(x,3.627,z),v(x-.321*dx,3.971,z-.321*dz),.123)
    for(let j=0;j<5;j++){
      const h=.37+j*.666
      put('gilt',brass,x,h,z,1.41,.051,.49,0,a)
      glow('cube',honey,x-.219*Math.sin(a),h-.042,z-.219*Math.cos(a),1.31,.023,.035,0,a)
      for(let k=-4;k<=4;k++){
        const height=.28+.29*rnd()
        const u=x+.141*k*dz-.158*dx,w=z-.141*k*dx-.158*dz
        put('binding',[0xc78057,0x285569,0x87507c,0xa34145][Math.floor(rnd()*4)],u,h+height/2,w,.13,height,.26,0,a)
        if((k+j)%3===0){
          put('gilt',brass,u-.131*dx,h+height*.71,w-.131*dz,.116,.021,.009,0,a)
          put('gem',ivory,u-.134*dx,h+height*.42,w-.134*dz,.032,.052,.009,0,a)
        }
      }
    }
  }
  for(const s of [-1,1]){
    put('printed',0x705575,7.6+s*1.73,.362,-1.2,.743,.736,2.239)
    put('printed',0x60486c,7.6+s*2,.781,-1.2,.279,.793,2.227)
    put('walnut',lead,7.6+s*1.73,.096,-1.2,.783,.209,2.27)
    put('gilt',brass,7.6+s*1.73,.198,-1.2,.794,.033,2.279)
    for(let i=-1;i<=1;i++){
      const z=-1.2+i*.721
      solid(7.6+s*1.73,-.04,z,.414,1.224)
      put('printed',i?0xa46c89:0xc38298,7.6+s*1.608,.738,z,.55,.122,.69)
      put('bud',i?0xa16b94:0x855589,7.6+s*1.88,1.035,z,.157,.331,.396,0,0,-s*.253)
      put('bud',brass,7.6+s*1.729,1.039,z,.023,.041,.041)
      put('gilt',brass,7.6+s*1.334,.416,z,.033,.562,.039)
    }
  }
  solid(7.6,0,-1.2,1.02,2.25)
  put('giltPost',brass,7.6,.53,-1.2,.216,1.06,.216)
  for(const h of [.075,.917]){
    put('enamel',teal,7.6,h,-1.2,.569,.161,.569)
    put('giltPost',brass,7.6,h+.056,-1.2,.601,.036,.601)
  }
  put('post',0x534053,7.6,1.067,-1.2,1.07,.119,1.07)
  glow('post',honey,7.6,1.121,-1.2,1.082,.043,1.082)
  put('enamel',teal,7.6,1.135,-1.2,1.025,.047,1.025)
  for(let i=0;i<24;i++){
    const a=tau*i/24
    put('gem',i%3?brass:honey,7.6+.832*Math.sin(a),1.161,-1.2+.832*Math.cos(a),.045,.014,i%3?.083:.185,0,a)
  }
  railway(context)
  homes.finish(built)
}
