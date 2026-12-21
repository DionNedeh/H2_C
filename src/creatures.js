import * as T from 'three'
import {v,tau} from './motion.js'
import {moonlight} from './moonlight.js'
import {postcards} from './luna.js'
import {joint,mesh,halo,staticHalo,lit,sweep,rgb,batcher} from './art.js'
import {batchRig,latitudes} from './groom.js'

const smooth=T.MathUtils.smoothstep
// Sample the surface in local coordinates, so tiny features stay seated in
// the lit crescent even after changes to its horns or the cheek contour.
function faceDepth(geometry){
  const ray=new T.Ray(v(),v(0,0,-1)),hit=v(),a=v(),b=v(),c=v()
  const points=geometry.attributes.position,ids=geometry.index.array
  return (x,y)=>{
    let depth=-1
    ray.origin.set(x,y,1)
    for(let j=0;j<ids.length;j+=3){
      a.fromBufferAttribute(points,ids[j]);b.fromBufferAttribute(points,ids[j+1]);c.fromBufferAttribute(points,ids[j+2])
      if(ray.intersectTriangle(a,b,c,false,hit))depth=Math.max(depth,hit.z)
    }
    return depth
  }
}
// Two circular arcs share their endpoints. Roll an elliptical section
// between them so the inner curve stays smooth even at the fullest cheek.
function moonShell(){
  const low=v(.207,-.14,0),high=v(.082,.239,0)
  const middle=low.clone().lerp(high,.5),half=low.distanceTo(high)/2
  const axis=v(low.y-high.y,high.x-low.x,0).normalize(),angle=Math.atan2(axis.y,axis.x)
  function arc(offset){
    const center=middle.clone().addScaledVector(axis,offset)
    const radius=Math.hypot(half,offset),sweep=Math.atan2(half,-offset)
    return t=>{
      const a=angle+sweep*(1-2*t)
      return v(center.x+radius*Math.cos(a),center.y+radius*Math.sin(a),0)
    }
  }
  const outside=arc(.158),inside=arc(-.045)
  return latitudes(92,64,(t,a)=>{
    const p=inside(t),q=outside(t),height=.49*p.distanceTo(q)
    p.lerp(q,.5+.5*Math.cos(a)).z=height*Math.sin(a)
    return [p,rgb(0xffffff)]
  })
}
function crescent(body){
  const skin=moonShell()
  const {position,color}=skin.attributes
  const craters=[[-.207,.092,.022],[-.175,.127,.011],[-.04,-.181,.025],[.017,-.189,.011],[-.144,-.194,.014],[-.094,-.139,.017],[-.009,-.213,.009],[-.118,.165,.015],[-.095,.179,.008],[.058,-.187,.012]]
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
    const warmth=.29+.47*smooth(y,-.22,.155)+.24*smooth(x,-.15,.08)
    const c=rgb(0xf38a39).lerp(rgb(0xfff2a8),warmth).lerp(rgb(0xfff5d1),.52*smooth(x,.034,.156))
    for(const [cx,cy,r] of craters){
      const d=Math.hypot(cx-x,cy-y)/r
      c.lerp(rgb(0xc05938),.44*(1-smooth(d,.48,1)))
      c.lerp(rgb(0xffefac),.6*(1-smooth(Math.abs(d-1),0,.42)))
    }
    if(z>0)for(const side of [-1,1]){
      const blush=Math.exp(-(((y+.022)/.022)**2+((x+.134-side*.078)/.024)**2))
      c.lerp(rgb(0xf64d6c),blush*.95)
      if(blush>.06){
        const dx=x+.134-side*.078,dy=y+.024
        const fleck=Math.min(Math.hypot(dx,dy+.005),Math.hypot(dx+.014,dy-.003),Math.hypot(dx-.014,dy-.003))
        c.lerp(rgb(0xffdfae),.84*(1-smooth(fleck,.003,.008)))
      }
    }
    color.setXYZ(i,c.r,c.g,c.b)
  }
  const gold=new T.MeshStandardMaterial({vertexColors:true,emissive:0xff902c,emissiveIntensity:.10,roughness:.45})
  gold.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      float edge=pow(1.-max(0.,dot(normalize(vViewPosition),normal)),2.);
      totalEmissiveRadiance+=vColor.rgb*.64+vec3(1.,.63,.24)*edge;
    `)
  }
  mesh(body,skin,gold)
  const depth=faceDepth(skin),ink=new T.MeshBasicMaterial({vertexColors:true})
  const eyes=[],brows=[]
  // Cache the tangent at rest. Carry moving features along this plane
  // instead of letting a raised brow lift away from the crescent.
  function seat(x,y,offset){
    const z=depth(x,y)+offset,part=joint(body,x,y,z)
    const dx=(depth(x+.008,y)-depth(x-.008,y))/.016
    const dy=(depth(x,y+.008)-depth(x,y-.008))/.016
    const yaw=-Math.atan(dx)
    part.rotation.set(Math.atan(dy*Math.cos(yaw)),yaw,0,'YXZ')
    return {part,lift:h=>part.position.set(x,y+h,z+h*dy)}
  }
  // Fit each eye to its own tangent plane. Scaling the whole socket for
  // blinks keeps the glints, painted iris and flick of the lashes together.
  for(const sign of [-1,1]){
    const x=-.135+sign*.048,y=.023
    const {part:eye}=seat(x,y,.0015)
    eye.name=sign<0?'Luna left eye':'Luna right eye'
    eyes.push(eye)
    const lens=(cx,cy,cz,w,h,d,base,shade=base)=>{
      const top=rgb(base),bottom=rgb(shade)
      mesh(eye,latitudes(13,21,(t,a)=>{
        const r=Math.sin(Math.PI*t)
        return [v(cx+w*r*Math.sin(a),cy-h*Math.cos(Math.PI*t),cz+d*r*Math.cos(a)),
          bottom.clone().lerp(top,smooth(t,.08,.68))]
      }),ink)
    }
    lens(0,.002,0,.033,.044,.012,0x311332,0x98464b)
    lens(0,-.001,.003,.0315,.0405,.013,0xffe2cf,0xfffae7)
    lens(-sign*.003,0,.009,.026,.038,.012,0x301549,0xbe70e4)
    lens(-sign*.003,.004,.014,.020,.029,.011,0x1a0e26,0x431542)
    lens(-.006-sign*.003,.017,.023,.007,.009,.003,0xffffff)
    lens(.009,-.018,.021,.004,.004,.002,0xffddff)
    for(let i=0;i<2;i++){
      const h=.011+i*.01
      mesh(eye,sweep([v(.019*sign,h,.007),v(.033*sign,h+.005,0),v((.045-i*.003)*sign,h+.017,-.002)],
        [.004,.003,.0002],1,6,8,()=>rgb(0x321229)),ink)
    }
    const brow=seat(x,.084,.003)
    brow.part.name=sign<0?'Luna left brow':'Luna right brow'
    mesh(brow.part,sweep([v(-.022*sign,-.001,-.002),v(-.012*sign,.008,-.001),v(.005*sign,.009,-.002),v(.022*sign,-.007,-.002)],
      [.0004,.0056,.006,.0003],1,8,13,()=>rgb(0x702927)),ink)
    brows.push(brow)
  }
  const {part:jaw,lift:moveJaw}=seat(-.135,-.047,.003)
  jaw.name='Luna smile'
  mesh(jaw,latitudes(19,28,(t,a)=>{
    const r=Math.sin(Math.PI*t),x=r*Math.sin(a),y=-Math.cos(Math.PI*t)
    const tone=rgb(0x451029).lerp(rgb(0xff7368),1-smooth(y+.44*x*x,-.43,-.25))
    return [v(.034*x*(1+.16*y),.021*y+.011*x*x,.006*r*Math.cos(a)-.005*x*x),tone]
  }),ink)
  const smile=[]
  for(let i=0;i<7;i++){
    const u=i/3-1,x=-.135+.036*u,y=-.047+.012*u*u
    smile.push(v(x,y,depth(x,y)+.003))
  }
  mesh(body,sweep(smile,[.001,.004,.004,.004,.004,.004,.001],1,7,16,()=>rgb(0x732531)),ink)
  const star=joint(body,.096,.072,.012)
  for(let i=0;i<2;i++)mesh(star,'gem',lit(0xffefad),0,0,0,.009,.052-i*.012,.012).rotation.z=i*Math.PI/2
  mesh(star,'gem',lit(0xffefad),0,0,0,.014)
  batchRig(body)
  staticHalo(star,0,0,0,.29,0xffc255,.62)
  return {eyes,brows,jaw,moveJaw,star}
}

// A tiny character that follows with inertia instead of inheriting the camera transform.
export function moon(scene,nyx){
  const g=joint(scene,1.17,1.64,9.97),body=joint(g)
  g.name='Crescent';body.name='Crescent face'
  const {eyes,brows,jaw,moveJaw,star}=crescent(body)
  const crown=joint(body,-.086,.31,0),enamel=batcher(crown)
  crown.name='Luna diadem'
  for(let i=0;i<6;i++){
    const a=i*tau/6
    const x=.107*Math.sin(a),z=.078*Math.cos(a)
    enamel.put('bud',i%2?0xffd492:0xa2f9f6,x,.036,z,.018)
    enamel.put('gem',0xf9b762,x,.014,z,.018,.034,.014,0,a)
    enamel.put('gem',0xb46676,x*1.10,.012,z*1.13,.011,.014,.007,0,a)
  }
  enamel.put('hoop',0xffc462,0,0,0,.107,.078,.124,Math.PI/2)
  enamel.flush()
  const aura=halo(g,0,0,0,1.59,0xffb750,.53)
  const gems=[]
  for(let i=0;i<3;i++){
    const gem=mesh(body,'gem',lit(0xffdb70),0,0,0,.034,.068,.034)
    gem.name='Luna echo '+(i+1)
    gems.push(gem)
  }
  const d=v(),target=v(),free=v(),overPalm=v(),tipView=v(),aimView=v(),towards=v()
  const effects=moonlight(scene,nyx?.chest)
  const {damp,lerp}=T.MathUtils
  let room,wasHidden=false,talk=0,lead=0,glide=0,sleep=0,joy=0,flight=0
  return (t,dt,p,camera,goal)=>{
    const l=p.luna,opening=smooth(p.title||0,.01,.98)
    crown.visible=l.postcards.size===postcards.length
    if(crown.visible){
      crown.rotation.set(.12,.57*t,.16,'ZXY')
      crown.position.y=.31+.008*Math.cos(t*2.7)
    }
    const panel=p.voyage?.panel,actor=panel?.lines?.[panel.index]?.[0]
    const speaking=actor?actor==='Luna':l.voice>0&&l.speaker==='Luna'
    g.visible=!p.portrait
    const riding=!!(p.ride||p.quest.trip)
    const close=(!!l.chat||actor==='Luna'||actor==='Nyx')&&!p.room&&!riding
    talk=damp(talk,close?1:0,6.5,dt)
    flight=damp(flight,riding?1:0,9,dt)
    glide=damp(glide,l.gliding?1:0,l.gliding?9:15,dt)
    sleep=damp(sleep,l.nap?1:0,l.nap?2:10,dt)
    joy=damp(joy,l.cheer>0?1:0,11,dt)
    lead=damp(lead,goal?1:0,7,dt)
    d.copy(camera.position).sub(p.p).setY(0).normalize()
    const width=(p.room?-1.03:1.13)+talk*.15
    const bounce=.092*Math.sin(t*2.81)+.086*joy*Math.sin(12*t)+.04*flight*Math.sin(t*5.3)
    target.set(width*d.z,1.67+bounce+.34*flight+.47*glide-.36*sleep,-width*d.x)
      .add(p.p).addScaledVector(d,-.47+talk*1.37)
    if(goal)towards.copy(goal).sub(p.p).setY(0).normalize()
    target.addScaledVector(towards,lead*(p.room?.72:1.45))
    target.y+=lead*.33+joy*.185
    // A high swish can otherwise cover the companion's face. Compare their
    // projections at the same depth and let the orbit rise gently over it.
    if(!p.room&&nyx?.tailTip){
      tipView.copy(nyx.tailTip).applyMatrix4(camera.matrixWorldInverse)
      aimView.copy(target).applyMatrix4(camera.matrixWorldInverse)
      if(tipView.z<-.25&&aimView.z<tipView.z){
        const depth=aimView.z/tipView.z
        const dx=aimView.x-.132-tipView.x*depth
        const dy=aimView.y-tipView.y*depth
        const near=(1-smooth(Math.abs(dx),.22,.79))*(1-smooth(Math.abs(dy),.48,.97))
        target.y+=near*T.MathUtils.clamp(.62-dy,0,.676)
      }
    }
    // The opening crescent floats directly over the animated palm. Blend to
    // an independently smoothed shoulder orbit once control passes to Nyx.
    const reset=room!==p.room||wasHidden||free.distanceToSquared(target)>25
    if(reset)free.copy(target)
    room=p.room;wasHidden=!g.visible
    free.lerp(target,1-Math.exp(-dt*(riding?10.7:5.1+5*(p.sprint||0))))
    g.position.copy(free)
    if(nyx&&opening>0){
      overPalm.copy(nyx.hand)
      overPalm.y+=.296+.031*Math.sin(2.81*t)
      g.position.lerp(overPalm,opening)
    }
    l.look=g.position
    nyx?.moonLight?.copy(g.position).applyMatrix4(camera.matrixWorldInverse)
    const scale=1-.115*opening+.41*talk+.088*glide
    const stretch=joy*.061*Math.sin(12*t)
    body.scale.set(scale*(1-stretch),scale*(1+stretch),scale)
    body.lookAt(camera.position)
    const age=actor?panel.time:l.age
    const syllable=speaking?Math.max(0,Math.sin(21*age)+.44*Math.cos(13*age))*
      (actor?1:Math.min(1,l.voice*4))*(1-smooth(age,2.3,3.3)):0
    body.rotateZ(.114*Math.sin(t*1.71)+.066*(p.bank||0)-.26*talk+.54*sleep+.34*joy*Math.sin(8*t)-.19*flight)
    body.rotateY(.066*Math.sin(t*1.45)-.12*talk-.045*opening+.14*lead)
    body.rotateX(.18*sleep+.072*syllable+.18*glide)
    const blink=1-.955*Math.pow(Math.max(0,Math.sin(t*1.56)),127)
    const wink=joy*Math.max(0,1-Math.abs(l.cheer-.53)*9)
    for(let i=0;i<eyes.length;i++){
      eyes[i].scale.y=Math.max(.055,lerp(blink,.06,sleep)-(i?wink:0))
      brows[i].lift(.006*joy+.004*syllable-.012*sleep+.006*talk*(i?1:-1))
      brows[i].part.rotation.z=(i?1:-1)*(.14*joy-.29*sleep+.15*flight)
    }
    const open=lerp(.13,.92,opening)+.56*syllable+.56*joy+.36*flight+.23*glide
    jaw.scale.y=Math.min(1.13,open)
    moveJaw(.001-.009*jaw.scale.y)
    jaw.scale.x=1-.47*sleep-.14*flight
    star.rotation.z=.67*t+lead*.82+2.4*joy
    star.scale.setScalar(.84+.16*Math.sin(3.12*t)+lead*.32+joy*.41)
    star.position.y=.070+.012*Math.cos(2.26*t)
    aura.material.opacity=.42+.06*Math.cos(t*2.81)+(p.aim?.21:0)+lead*.16+glide*.22
    gems.forEach((m,i)=>{
      const ringing=p.quest.stage==='music'&&(l.echo>=0?l.echo===i:p.quest.beat===i)
      m.visible=ringing||p.finished||joy>.18
      if(!m.visible)return
      // Keep the notes in Luna's frame as she grows and tips during a
      // reply. Clear the diadem even at the lowest point of the orbit.
      const a=3*t+i*tau/3,r=(ringing?.069:.032)/scale
      m.position.set(Math.cos(a)*.32,(crown.visible?.404:.27)+1.9*r+.051*(1+Math.sin(a)),.12*Math.sin(a))
      m.scale.set(r,1.9*r,r)
    })
    effects(t,dt,p,g,goal,glide,reset)
  }
}
export {whales} from './skywhales.js'
