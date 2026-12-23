import * as T from 'three'
import {v,tau} from './motion.js'
import {moonlight} from './moonlight.js'
import {postcards} from './luna.js'
import {joint,mesh} from './art.js'
import {batchRig} from './groom.js'
import {queueRig} from './rig-batches.js'
import {lunaFlight} from './luna-flight.js'
import {lunaFace} from './luna-face.js'
import {bend,bendMoon,crescentSkin,diadem,flexible,glowUniforms,heartStar,starGlow} from './luna-body.js'

const {damp,lerp}=T.MathUtils

// A tiny character with a will of her own. `luna-flight` decides where she
// is and how she feels, `luna-face` puts it on her face, and this file hangs
// the crescent between them.
export function moon(scene,nyx){
  const g=joint(scene,1.17,1.64,9.97)
  g.name='Crescent'
  // Stretch along any line in the world: turn to it, scale, turn back.
  const stretch=joint(g),level=joint(stretch),body=joint(level)
  stretch.name='Luna stretch';body.name='Crescent face'
  const ink=flexible(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),'ink')
  const {skin,gold}=crescentSkin(body)
  const express=lunaFace(body,skin,gold,ink),star=heartStar(body,ink)
  const gems=[]
  for(let i=0;i<3;i++){
    const note=joint(body)
    note.name='Luna echo '+(i+1)
    mesh(note,gemShape(),ink)
    gems.push(note)
  }
  batchRig(body)
  const crown=diadem(body),halo=starGlow(body)
  // Every joint above goes into one vertex buffer with two draws, skin and
  // ink. The bend then runs on finished positions in her own frame.
  queueRig(body,{height:0,radius:.8})
  const head=nyx?.root.getObjectByName('Nyx head')
  const gentle=!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  // The walking houses may be built after her, so look for them until found.
  const none=[]
  let outside=null
  const walkers=()=>(outside||=scene.children.find(o=>o.userData.movingFacades))?.userData.movingFacades||none
  const flight=lunaFlight({gentle,head,walkers})
  const effects=moonlight(scene,nyx?.chest,g)
  const along=v(0,1,0),seat=v()
  let spin=0,glow=0
  return (t,dt,p,camera,goal)=>{
    const l=p.luna,panel=p.voyage?.panel,actor=panel?.lines?.[panel.index]?.[0]
    g.visible=!p.portrait
    flight.step(dt,p,camera,goal,nyx?.tailTip,nyx?.hand)
    g.position.copy(flight.at)
    l.look=g.position
    nyx?.moonLight?.copy(g.position).applyMatrix4(camera.matrixWorldInverse)

    const {mood,scale}=flight
    stretch.quaternion.setFromUnitVectors(along,flight.axis);level.quaternion.copy(stretch.quaternion).invert()
    const thin=1/Math.sqrt(flight.stretch)
    stretch.scale.set(thin,flight.stretch,thin)
    body.quaternion.copy(flight.quaternion)
    body.scale.setScalar(scale*flight.breath)
    bend.set(flight.curl,flight.lag,flight.sweep,flight.twist)

    crown.visible=l.postcards.size===postcards.length
    if(crown.visible){
      crown.rotation.set(.12+.05*flight.sweep,.57*t+.4*flight.twist,.16,'ZXY')
      crown.position.y=.31+.008*Math.cos(t*2.7)+.012*Math.max(0,flight.stretch-1)
    }
    const speaking=actor?actor==='Luna':l.voice>0&&l.speaker==='Luna'
    const blush=express(dt,flight,l,{speaking,age:actor?panel.time:l.age,text:actor?panel.lines[panel.index][1]:l.line})
    glow=damp(glow,Math.min(1,mood.joy*.8+flight.lead*.45+flight.glide*.4+(p.aim?.5:0)+.5*mood.sing-.3*mood.sleep),6,dt)
    glowUniforms.moonTime.value=t;glowUniforms.moonBlush.value=blush;glowUniforms.moonGlow.value=glow
    // The star in her hollow is her heartbeat. It quickens with her.
    spin+=dt*(.67+2.4*mood.joy+1.1*flight.lead+.12*Math.min(12,flight.speed))
    star.rotation.set(.3*Math.sin(t*1.1),.55*Math.sin(t*.83)+.3*flight.twist,spin)
    star.scale.setScalar((.84+.13*Math.sin(3.12*t)*(1-.6*mood.sleep)+flight.lead*.3+mood.joy*.4)*lerp(1,.8,mood.sleep))
    star.position.y=.070+.012*Math.cos(2.26*t)
    halo.position.copy(bendMoon(seat.copy(star.position)))
    halo.scale.setScalar(.29*(1+.25*mood.joy+.12*Math.sin(3.12*t)))

    for(let i=0;i<gems.length;i++){
      const note=gems[i],ringing=p.quest.stage==='music'&&(l.echo>=0?l.echo===i:p.quest.beat===i),kept=ringing||p.finished
      note.visible=kept||flight.party>.02
      // They share one draw with her face, so a hidden note is folded away.
      if(!note.visible){note.scale.setScalar(1e-5);continue}
      // Keep the notes in Luna's frame as she grows and tips during a
      // reply. Clear the diadem even at the lowest point of the orbit.
      const a=3*t+i*tau/3,r=(ringing?.069:kept?.032:.032*flight.party)/scale
      note.position.set(Math.cos(a)*.32,(crown.visible?.404:.27)+1.9*r+.051*(1+Math.sin(a)),.12*Math.sin(a))
      note.rotation.y=2.4*t+i
      note.scale.set(r,1.9*r,r)
    }
    effects(t,dt,p,goal,flight,body,camera)
  }
}
function gemShape(){
  // An octahedron with a light top and an amber base.
  const g=new T.BufferGeometry(),p=[[1,0,0],[0,0,1],[-1,0,0],[0,0,-1]],place=[],color=[],index=[]
  const light=new T.Color(0xfff0bd),deep=new T.Color(0xffa53e),mid=new T.Color(0xffd873)
  for(let i=0;i<4;i++)for(const top of [1,-1]){
    const a=p[i],b=p[(i+1)%4],n=place.length/3,c=top>0?light:deep
    place.push(...a,...b,0,top,0)
    color.push(...mid.toArray(),...mid.toArray(),...c.toArray())
    top>0?index.push(n+1,n,n+2):index.push(n,n+1,n+2)
  }
  g.setAttribute('position',new T.Float32BufferAttribute(place,3))
  g.setAttribute('color',new T.Float32BufferAttribute(color,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(place.length/3*2),2))
  g.setIndex(index);g.computeVertexNormals()
  return g
}
export {whales} from './skywhales.js'
