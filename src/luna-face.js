import * as T from 'three'
import {v} from './motion.js'
import {joint,mesh,sweep,rgb,random} from './art.js'
import {latitudes} from './groom.js'
import {spring,wander} from './springs.js'
import {skinTone} from './luna-body.js'

const {smoothstep:smooth,clamp,damp,lerp}=T.MathUtils

// Sample the surface in local coordinates, so tiny features stay seated in
// the lit crescent even after changes to its horns or the cheek contour.
function faceDepth(geometry){
  const ray=new T.Ray(v(),v(0,0,-1)),hit=v(),near=[]
  const points=geometry.attributes.position,ids=geometry.index.array,at=k=>v().fromBufferAttribute(points,ids[k])
  for(let j=0;j<ids.length;j+=3){
    const i=ids[j],k=ids[j+1],l=ids[j+2],x0=points.getX(i),x1=points.getX(k),x2=points.getX(l),y0=points.getY(i),y1=points.getY(k),y2=points.getY(l)
    const left=Math.min(x0,x1,x2),low=Math.min(y0,y1,y2),high=Math.max(y0,y1,y2)
    if(left>0||Math.max(points.getZ(i),points.getZ(k),points.getZ(l))<0||high<-.13||low>.13)continue
    near.push([at(j),at(j+1),at(j+2),left,Math.max(x0,x1,x2),low,high])
  }
  return (x,y)=>{
    let depth=-1
    ray.origin.set(x,y,1)
    for(const [a,b,c,x0,x1,y0,y1] of near){
      if(x<x0||x>x1||y<y0||y>y1)continue
      if(ray.intersectTriangle(a,b,c,false,hit))depth=Math.max(depth,hit.z)
    }
    return depth
  }
}

// How each sound shapes her mouth: width, drop of the jaw, roundness.
const sounds={a:[1,.95,.12],e:[1.14,.56,0],i:[1.16,.4,0],y:[1.12,.36,0],o:[.6,.86,.95],u:[.46,.54,.9],w:[.42,.42,.85],
  m:[.86,0,0],b:[.86,0,0],p:[.8,0,0],f:[.95,.14,0],v:[.95,.16,0],' ':[.92,.1,0],',':[.94,0,0],'.':[1,0,0],'?':[.95,.05,0],'!':[1.05,.3,0]}
const consonant=[.94,.27,.08],pace=14.5
export function mouthAt(line,age){
  // Read along the line at the speed she speaks it. A line with no text
  // still gets a believable babble.
  const babble='la na o me la wa ye no la mi ',text=line||babble,i=line?Math.floor(age*pace):Math.floor(age*pace)%babble.length
  return i>=text.length?null:sounds[text[i].toLowerCase()]||consonant
}

export function lunaFace(body,skin,gold,ink){
  const depth=faceDepth(skin)
  // Cache the tangent and the curve of the cheek at rest. Carry moving
  // features along them instead of letting a brow lift off the crescent.
  function seat(name,x,y,offset){
    const z=depth(x,y)+offset,part=joint(body,x,y,z),e=.008
    part.name=name
    const l=depth(x-e,y),r=depth(x+e,y),d=depth(x,y-e),u=depth(x,y+e),m=depth(x,y)
    const dx=(r-l)/(2*e),dy=(u-d)/(2*e),yaw=-Math.atan(dx)
    const cy=clamp((u+d-2*m)/(e*e),-14,0)
    part.rotation.set(Math.atan(dy*Math.cos(yaw)),yaw,0,'YXZ')
    return {part,lift:h=>part.position.set(x,y+h,z+h*dy+.5*cy*h*h+Math.min(.0025,Math.abs(h)*.08))}
  }
  const paint=(parent,geometry,material=ink)=>mesh(parent,geometry,material)
  // A patch of paint that lies on a unit ball, `height` above it.
  const patch=(parent,cx,cy,w,h,height,tone,rows=7,sides=26,angle=0)=>{
    const g=latitudes(rows,sides,(t,a)=>{
      const r=t<.001?.001:t,ca=Math.cos(angle),sa=Math.sin(angle)
      const px=w*r*Math.sin(a),py=h*r*Math.cos(a),x=cx+px*ca-py*sa,y=cy+px*sa+py*ca
      return [v(x,y,Math.sqrt(Math.max(.02,1-x*x-y*y))+height),tone(r,Math.cos(a),a)]
    })
    return paint(parent,g)
  }
  const solid=c=>()=>rgb(c)

  const eyes=[],brows=[]
  for(const sign of [-1,1]){
    const {part:eye}=seat(sign<0?'Luna left eye':'Luna right eye',-.135+sign*.0485,.0225,.0012)
    // A real eyeball, flattened into the cheek. Gaze and lids turn inside
    // it, so the iris slides behind them and never leaves the surface.
    const ball=joint(eye)
    ball.scale.set(.0342,.0452,.0165)
    paint(ball,latitudes(10,28,(t,a)=>{
      const r=Math.sin(Math.PI*t),y=-Math.cos(Math.PI*t)
      return [v(1.075*r*Math.sin(a),1.05*y,.8*r*Math.cos(a)-.12),rgb(0xd98662).lerp(rgb(0x2b0f30),smooth(y,-.55,.35))]
    }))
    paint(ball,latitudes(14,30,(t,a)=>{
      const r=Math.sin(Math.PI*t),y=-Math.cos(Math.PI*t)
      return [v(r*Math.sin(a),y,r*Math.cos(a)),rgb(0xfff9ec).lerp(rgb(0xc9a2d8),.8*smooth(y,.42,.93)).lerp(rgb(0xffd9cf),.7*smooth(-y,.5,1))]
    }))
    const look=joint(ball)
    // Limbus, a jewelled iris lit from below, and a deep pupil.
    patch(look,0,-.02,.735,.83,.008,solid(0x25103a))
    patch(look,0,-.02,.69,.785,.016,(r,up,a)=>{
      const fleck=.5+.5*Math.sin(17*a+4*Math.sin(5*a))
      return rgb(0x3a1764).lerp(rgb(0xc67cf2),smooth(-up*r,-.35,.72)).lerp(rgb(0xffb7e4),.75*smooth(-up*r,.42,.95))
        .lerp(rgb(0xf3c4ff),.22*fleck*smooth(r,.45,.8)).multiplyScalar(1-.35*smooth(r,.86,1))
    },9,44)
    const pupil=joint(look)
    patch(pupil,0,.05,.42,.52,.025,(r,up)=>rgb(0x12061c).lerp(rgb(0x3d1550),.6*smooth(-up*r,.2,.95)))
    // The lamps stay put while the eye turns under them.
    const shine=joint(ball)
    patch(shine,-.2,.36,.22,.215,.036,solid(0xffffff),4,18)
    patch(shine,.28,-.38,.115,.1,.036,solid(0xffe4ff),3,14)
    patch(shine,.1,.5,.06,.055,.036,solid(0xfff4e0),2,10)
    // Four-pointed stars for the moments that deserve them.
    const twinkle=joint(ball,-.02,-.02,1.1)
    for(const turn of [0,Math.PI/2])paint(twinkle,latitudes(6,6,(t,a)=>{
      const r=Math.sin(Math.PI*t)**2.2
      return [v(.11*r*Math.cos(a),-.6*Math.cos(Math.PI*t),.05*r*Math.sin(a)),rgb(0xffffff)]
    })).rotation.z=turn
    twinkle.scale.setScalar(.0001)
    // Two lids like half shells. Their edge arches over the eye, crosses it
    // as a straight line and hangs under it, the way a real lid does.
    function lid(way,lash){
      const hinge=joint(ball),shell=latitudes(10,30,(t,a)=>{
        // Round against the clock, so that the skin is on the outside. Skin
        // has one side, and inside out a lid is not there to be seen.
        const r=Math.sin(Math.PI*.5*t),p=v(-1.075*r*Math.sin(a),1.075*r*Math.cos(a),-1.075*Math.cos(Math.PI*.5*t))
        return [p,skinTone(eye.position.x,eye.position.y+.03).lerp(rgb(0xf0905a),.34*smooth(t,.72,1))]
      })
      shell.attributes.uv.array.fill(-1)
      paint(hinge,shell,gold)
      const rim=[],width=[]
      for(let i=0;i<=12;i++){
        const a=(i/6-1)*Math.PI*.5
        rim.push(v(1.085*Math.sin(a),way*1.085*Math.cos(a),.02));width.push(lash*(.32+.68*Math.cos(a)**.6)*(1+.45*sign*Math.sin(a)))
      }
      paint(hinge,sweep(rim,width,2.2,6,26,()=>rgb(way>0?0x2b0f2a:0x93463f)))
      if(way>0)for(let i=0;i<3;i++){
        // The flick at the outer corner opens and closes with the lid.
        const a=sign*(1.02-.3*i),x=1.06*Math.sin(a),y=1.06*Math.cos(a),l=.42-.07*i
        paint(hinge,sweep([v(x,y,.03),v(x+sign*l*.55,y+l*.24,.02),v(x+sign*l,y+l*.72,-.2)],[.105,.07,.004],1.6,6,8,()=>rgb(0x2b0f2a)))
      }
      return hinge
    }
    eyes.push({eye,look,pupil,shine,twinkle,upper:lid(1,.095),lower:lid(-1,.03),sign,
      up:spring(62,.72),down:spring(58,.74),open:.86,shut:-.96})
    const brow=seat(sign<0?'Luna left brow':'Luna right brow',-.135+sign*.0485,.0865,.003)
    paint(brow.part,sweep([v(-.0245*sign,-.002,-.002),v(-.012*sign,.0075,-.001),v(.006*sign,.0085,-.0015),v(.0245*sign,-.0065,-.0035)],
      [.0008,.0062,.0066,.0006],.8,9,15,t=>rgb(0x5a1f26).lerp(rgb(0x8c3d2c),t)))
    brows.push({...brow,sign,height:spring(19,.5),turn:spring(17,.5)})
  }

  // The mouth: a jaw that drops, an upper lip that domes for an "oh", and a
  // line that bends from a grin to a pout along the top of both.
  const mouth=seat('Luna smile',-.135,-.0465,.0028),jaw=mouth.part
  const curveOf=(x,y)=>{
    // What is left of the cheek's curve once the seat has taken its tangent.
    const at=(a,b)=>depth(clamp(-.135+a,-.22,-.03),-.0465+b)
    const gx=(at(.008,0)-at(-.008,0))/.016,gy=(at(0,.008)-at(0,-.008))/.016
    return clamp(at(x,y)-at(0,0)-gx*x-gy*y,-.012,.002)
  }
  const inside=(way,height)=>latitudes(8,28,(t,a)=>{
    // `t` runs from the lip line to the far edge, `a` round both faces.
    const u=Math.sin(a),front=Math.cos(a)>=0,x=.034*u,edge=Math.max(0,1-u*u)**.58,y=way*height*edge*t
    const tongue=way<0?1-smooth(Math.hypot((x-.002)/.021,(y+height*1.02)/(height*.56)),.72,1):0
    const tone=rgb(0x2f0a22).lerp(rgb(0x7a1f3c),smooth(t,.3,1)).lerp(rgb(0xff7d74),tongue)
    return [v(x,y,(front?.0026*(1-.55*t*t):-.002)+curveOf(x,y*.8)),tone]
  })
  paint(jaw,inside(-1,.0345))
  const dome=joint(jaw);paint(dome,inside(1,.0135))
  const lips=seat('Luna lips',-.135,-.0465,.0042)
  const line=[],thick=[]
  for(let i=0;i<=12;i++){
    const u=i/6-1
    line.push(v(.0365*u,.0125*u*u,curveOf(.036*u,0)*.9));thick.push(.0012+.0032*Math.cos(u*1.2)**.5+(Math.abs(u)>.8?.0009:0))
  }
  paint(lips.part,sweep(line,thick,1,7,26,()=>rgb(0x6b1f2f)))
  // Dimples at the corners of a real grin.
  const dimples=[-1,1].map(s=>{
    const d=joint(lips.part,.0385*s,.0125,-.001)
    paint(d,sweep([v(-.001*s,.0062,0),v(.0036*s,.001,.0004),v(.0008*s,-.0056,0)],[.0004,.0021,.0004],1,6,9,()=>rgb(0x8c3034)))
    return d
  })

  const rnd=random(9127)
  let clock=0,next=1.4,blink=1,length=.17,again=false,wink=1,winked=false
  let gx=0,gy=0,sx=0,sy=0,wide=1,drop=.13,round=0,arc=1,heat=0
  // Everything above is still. This poses it once a frame from what her
  // flight and her feelings say.
  return (dt,flight,l,{speaking,age,text})=>{
    clock+=dt
    const {mood,opening,gaze}=flight,{joy,sleep,shy,think,awe,effort,sing,sly,drowsy}=mood
    // Eyes jump, then hold. Follow small drifts, leap to new things.
    const tx=clamp(gaze.x*1.35,-1,1),ty=clamp(gaze.y*1.35,-1,1),leap=Math.hypot(tx-sx,ty-sy)
    if(leap>.16){
      sx=tx;sy=ty
      if(leap>.75&&blink>=1&&rnd()<.55)blink=0
    }else{sx=damp(sx,tx,9,dt);sy=damp(sy,ty,9,dt)}
    gx=damp(gx,sx,34,dt);gy=damp(gy,sy,34,dt)
    next-=dt
    if(next<=0){
      blink=0
      length=shy>.5||think>.6?.3:.15+.05*rnd()
      again=!again&&rnd()<.22
      next=again?.24:1.3+3.4*rnd()*(1-.4*joy)
    }
    blink=Math.min(1,blink+dt/length)
    const closing=blink<1?smooth(blink,0,.32)*(1-smooth(blink,.46,1)):0
    // One cheeky wink at the end of every celebration, and now and then on
    // the palm.
    const cue=l.cheer>0&&l.cheer<.17&&joy>.5||opening>.9&&clock%8.6>6.2||flight.wink>0
    if(cue&&!winked)wink=0
    winked=cue;wink=Math.min(1,wink+dt/.55)
    const winking=smooth(wink,.05,.2)*(1-smooth(wink,.7,.95))
    // A yawn on the way to sleep.
    const yawn=drowsy>0&&sleep<.3?smooth(l.idle,15,15.7)*(1-smooth(l.idle,16.5,17.2)):0
    const beam=Math.max(flight.wiggle,flight.bliss,flight.act==='shoulder'?smooth(Math.sin(clock*.9),.35,.6):0)
    for(const e of eyes){
      const right=e.sign>0
      let top=.84+.17*awe+.1*joy-.5*drowsy-.34*shy-.36*sly-.3*effort-.12*think*(right?1.8:0)+.13*gy
      let low=-.97+.3*joy+.42*sly+.34*effort+.16*shy+.1*Math.max(0,gy)
      const smileShut=Math.max(beam,right?winking:0),shut=Math.max(closing,sleep,yawn)
      top=lerp(top,.47,smileShut);low=lerp(low,.47,smileShut)
      top=lerp(top,-.5,shut*(1-smileShut));low=lerp(low,-.54,shut*(1-smileShut))
      e.open=e.up(clamp(top,-.95,1),dt);e.shut=e.down(clamp(low,-1,.9),dt)
      const gap=Math.max(0,e.shut-e.open)/2
      e.upper.rotation.x=Math.acos(clamp(e.open+gap,-1,1))
      e.lower.rotation.x=-Math.acos(clamp(gap-e.shut,-1,1))
      e.look.rotation.set(-.33*gy,.36*gx,0)
      const dilate=1+.13*awe+.1*joy-.1*effort+.035*wander(.7*clock,3)
      e.pupil.scale.set(dilate,dilate,1)
      e.shine.position.set(.03*gx,.03*gy,0)
      const star=Math.max(.0001,smooth(Math.max(joy*(1-beam),awe*.8),.45,.95)*(.72+.16*Math.sin(9*clock+e.sign))*smooth(e.open-e.shut,.95,1.45))
      e.twinkle.scale.setScalar(star);e.twinkle.rotation.z=.35*Math.sin(2.2*clock)
    }
    const beat=speaking?Math.max(0,Math.sin(5.1*age))*Math.exp(-.28*age):0
    for(const b of brows){
      const right=b.sign>0
      const height=.0085*joy+.0135*awe-.0085*sleep-.004*drowsy-.006*effort+.0022*shy+think*(right?.0105:-.0035)+sly*(right?.009:-.0045)+.0045*beat+
        .009*yawn+.0035*gy-.0045*closing*(1-sleep)-.005*(right?winking:0)
      // Inner ends up for a tender line, down when she digs in.
      const turn=.13*joy+.3*effort-.44*shy-.3*sleep+think*(right?-.16:.2)+sly*(right?-.12:.3)-.12*awe
      b.lift(b.height(clamp(height,-.013,.0165),dt))
      b.part.rotation.z=b.sign*b.turn(turn,dt)
    }

    // The mouth. Speech first, then whatever she feels underneath it.
    const said=speaking?mouthAt(text,age):null
    const breath=.5+.5*Math.sin(clock*1.32)
    let w=1+.1*joy-.42*sleep-.24*shy-.16*think+.1*effort-.14*sly
    let h=.12+.68*joy+.3*awe+.72*opening-.05*shy+.06*effort+.12*flight.glide+.24*flight.flight-.06*sly
    let o=.75*awe+.12*sleep,smile=1+.25*joy-.55*sleep-.75*shy-1.1*effort-.35*think
    if(sleep>.05){h=lerp(h,.1+.14*breath,sleep);o=lerp(o,.75,sleep)}
    if(yawn>0){h=lerp(h,1.05,yawn);w=lerp(w,.66,yawn);o=lerp(o,.95,yawn)}
    if(sing>.05){h=lerp(h,.86,sing);w=lerp(w,.58,sing);o=lerp(o,.95,sing)}
    if(said){
      const quiet=text&&age*pace>text.length-3?.6:1
      w=lerp(w,said[0],.85);h=.1+said[1]*quiet*(1-.25*shy);o=said[2];smile=lerp(smile,.8+.25*joy,.7)
    }
    wide=damp(wide,w,24,dt);drop=damp(drop,h,said?34:15,dt);round=damp(round,o,22,dt);arc=damp(arc,smile,12,dt)
    const openness=smooth(drop,.06,.4)
    jaw.scale.set(wide,Math.max(.02,drop),1)
    // The dome hangs from the jaw. Undo the jaw's own height for it.
    dome.scale.set(1,Math.max(.02,round*(.35+.65*drop)*1.15)/Math.max(.02,drop),1)
    const domed=.0135*round*(.35+.65*drop)*1.15
    mouth.lift(-.0008-.004*drop+.004*round);lips.lift(-.0008-.004*drop+.004*round+.9*domed)
    const bow=lerp(arc,Math.max(.12,.42*arc),openness)*(1-round)-1.05*domed/.0125*round
    lips.part.scale.set(wide,Math.abs(bow)<.05?.05*Math.sign(bow||1):bow,1)
    lips.part.rotation.z=jaw.rotation.z=.16*sly*(1-openness)+.05*think
    for(const d of dimples){
      const grin=clamp(.35+.8*joy+.4*sly-round-sleep-.5*shy,0,1.1)
      d.scale.set(grin+.001,(grin+.001)*Math.sign(bow||1)/Math.max(.3,Math.abs(bow)),1)
    }
    heat=damp(heat,clamp(.9*shy+.55*joy+.35*sleep+.4*beam+.25*opening,0,1),shy>.2?2.2:3.4,dt)
    return heat
  }
}
