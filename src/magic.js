import * as T from 'three'
import {prepareDraws,showBranch,pointScale} from './rendering.js'
import {v,natural,surface,clamp} from './motion.js'
import {mesh,random,rgb,joint} from './art.js'
import {fish,stream,stringOfLights} from './koi.js'
import {leapGuide} from './aim.js'
import {blended,recipes,sparkPool} from './fx.js'
import {ribbonSet} from './trails.js'
import {footwork,groundNormal} from './footwork.js'
import {signatures} from './signatures.js'
import {calm} from './comfort.js'

// Trail marks are in distance order. As the inn follows the guide,
// find the first light ahead without revisiting the entire walk.
function firstLight(keys,travel){
  let lo=0,hi=keys.length
  while(lo<hi){
    const mid=(lo+hi)>>1
    if(keys[mid].s>=travel)hi=mid
    else lo=mid+1
  }
  return lo===keys.length?0:lo
}

function echoes(scene){
  const group=joint(scene),fry=Array.from({length:4},(_,i)=>fish(group,.41+.039*i))
  const bodies=group.children.slice(),sizes=bodies.map(o=>o.scale.x)
  const {points:strand,place:pos,t:clock}=stringOfLights(scene)
  scene.add(strand)
  const a=v(),b=v()
  let previous=null,head=null,count=0,uploaded=0
  // The path can keep growing for several frames between draws.
  pos.onUpload(()=>{uploaded=count})
  // `swim` is how far the first of them has come, there and back again without
  // end, and the others follow it. `end` is the place behind Nyx they keep to,
  // `late` how much of the way there they still have to make up. They swim it,
  // because one frame that throws them across the garden reads as a fault.
  let swim=0,end=0,late=0,following=null,path=null,size=0
  return (t,dt,q,p)=>{
    clock.value=t
    const guiding=['lead','docking'].includes(q.stage)
    const wanted=guiding?q.road:q.school
    if(previous!==wanted||head!==wanted.keys[0]){
      uploaded=count=0;previous=wanted;head=wanted.keys[0]
    }
    const start=guiding?firstLight(wanted.keys,q.travel):0
    if(count!==wanted.keys.length){
      for(;count<wanted.keys.length;count++){
        const mark=wanted.keys[count].p
        pos.setXYZ(count,mark.x,Math.max(mark.y,-.12)+.112,mark.z)
      }
      pos.clearUpdateRanges()
      pos.addUpdateRange(uploaded*3,(count-uploaded)*3)
      pos.needsUpdate=true
    }
    strand.geometry.setDrawRange(start,count-start)
    strand.visible=guiding||q.stage==='shoal'
    // From one path to another there is no water to swim through. They fold
    // away where they are and open again on the new one.
    if(path!==wanted){
      size-=dt/.3
      if(!path||size<=0){path=wanted;size=swim=end=late=0;following=null}
    }
    const leaving=path!==wanted,shown=q.stage!=='intro'&&path.length>=.01
    showBranch(scene,group,shown)
    if(!shown){size=0;return}
    if(!leaving)size=Math.min(1,size+dt/.45)
    const from=path.keys[0].s,span=2*(path.length-from),tail=path.keys.at(-1)
    const follow=!leaving&&(guiding||q.stage==='shoal')
    if(follow){
      // The trail grows a step at a time. Count the piece Nyx has begun, so
      // that they glide after him instead of hopping from mark to mark. The
      // picture may show him a moment short of a mark he has just laid.
      let begun=0
      if(q.stage!=='docking'){
        a.subVectors(p,tail.p);if(guiding)a.y=0
        begun=Math.min(.28,a.length())
        const back=path.keys.at(-2)
        if(back&&begun<.15&&a.dot(b.subVectors(tail.p,back.p))<0)begun=-begun
      }
      const place=Math.max(from,path.length-1.24+begun)
      if(following===false){late=T.MathUtils.euclideanModulo(place-swim,span);end=place}
      else if(following)late+=Math.max(0,place-end-dt*16-.12)
      late-=Math.min(dt*18,late*(1-Math.exp(-2.6*dt)))
      if(late<.001)late=0
      // Never backwards, though he may turn round before the next mark.
      end=Math.max(end,place);swim=end-late
    }else swim+=dt*5.3
    following=follow
    for(let i=0;i<fry.length;i++){
      let u=swim-i*.79
      // On a trail too short for all of them they wait where it begins.
      if(follow&&!late)u=Math.max(from,u)
      u=T.MathUtils.euclideanModulo(u-from,span)
      const reverse=2*u>span,d=from+(reverse?span-u:u)
      path.at(d,a);path.at(d+(reverse?-.29:.29),b)
      b.sub(a)
      if(b.lengthSq()<.001)b.set(.3,0,-1)
      a.y=Math.max(a.y,-.1)+.84+Math.sin(t*3+i)*.196
      a.x+=.42*Math.sin(i*2.41+t*1.59);a.z+=.25*Math.cos(i*2.34+t*1.96)
      fry[i](a,b.normalize(),t+i)
      bodies[i].scale.setScalar(sizes[i]*Math.max(.001,size*size*(3-2*size)))
    }
  }
}
function motes(scene){
  const rnd=random(89),n=1350,points=new T.BufferGeometry(),data=new Float32Array(n*3),colors=new Float32Array(n*3)
  for(let i=0;i<n;i++){
    data.set([rnd()*64-28,rnd()*15-1,18-rnd()*91],3*i)
    colors.set(rgb([0xffd06b,0xff90eb,0x67cdff,0xffefff][i%4]).toArray(),3*i)
  }
  points.setAttribute('position',new T.BufferAttribute(data,3))
  points.setAttribute('color',new T.BufferAttribute(colors,3))
  const clock={value:0},fox={value:new T.Vector2()},lift={value:0}
  const m=new T.ShaderMaterial({
    uniforms:{clock,fox,lift,pointScale},vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`uniform float clock,lift,pointScale;uniform vec2 fox;varying vec3 tint;
    void main(){
      vec2 d=mod(position.xz-fox+vec2(32.,45.5),vec2(64.,91.))-vec2(32.,45.5);
      vec2 edge=1.-smoothstep(vec2(24.,36.),vec2(32.,45.5),abs(d));
      tint=color*edge.x*edge.y;vec3 p=vec3(fox.x+d.x,position.y+lift,fox.y+d.y);
      p.x+=sin(position.y*4.+clock*.72);p.y+=.63*cos(clock+position.x);
      vec4 mv=modelViewMatrix*vec4(p,1.);
      gl_PointSize=pointScale*clamp(98./-mv.z,2.,28.)*(.69+.31*sin(position.z*4.+clock*2.));
      tint*=.15+.85*smoothstep(1.,4.,gl_PointSize);
      gl_Position=projectionMatrix*mv;
    }`,
    fragmentShader:`varying vec3 tint;void main(){
      vec2 d=abs(gl_PointCoord-.5);float a=max(0.,1.-length(d)*2.);
      gl_FragColor=vec4(tint*1.5,pow(a,3.)+a*(1.-smoothstep(0.,.05,min(d.x,d.y))));
      #include <colorspace_fragment>
    }`
  })
  // The field repeats around Nyx and rises to the terraces of the two
  // cities. Each mote keeps its place in the world, and dims to nothing
  // before it steps across to the far side. One drawn too small to show
  // its rays would be a lone bright pixel over open water, so it dims too.
  const air=new T.Points(points,m)
  air.frustumCulled=false
  scene.add(air)
  return (t,p)=>{
    clock.value=t;fox.value.set(p.x,p.z)
    lift.value=3.2*Math.max(T.MathUtils.smoothstep(p.x,58,87),T.MathUtils.smoothstep(-p.z,92,117))
  }
}
// The shade beneath him. Close to the ground it hugs each paw and the brush
// behind them. As he rises it spreads, softens and gathers into one pool
// that still tells the player where he will come down.
function contactShade(scene){
  const uniforms={paws:{value:new T.Vector4()},lift:{value:0},weight:{value:0},tread:{value:new T.Vector2()},ink:{value:rgb(0x110c29)}}
  const shade=mesh(scene,new T.PlaneGeometry(3.4,3.4).rotateX(-Math.PI/2),new T.ShaderMaterial({uniforms,...blended,
    vertexShader:`varying vec2 st;void main(){
      st=position.xz;vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;
      vec4 n=projectionMatrix*vec4(mv.xy,mv.z+.05,1.);gl_Position.z=n.z/n.w*gl_Position.w;
    }`,
    fragmentShader:`uniform vec4 paws;uniform vec2 tread;uniform float lift,weight;uniform vec3 ink;varying vec2 st;
    float blot(vec2 q){return exp(-dot(q,q));}
    void main(){
      float wide=1.+.3*lift;
      float body=blot(st/vec2(.55,.5)/wide),brush=blot((st+vec2(0.,.45*(1.-.35*min(1.,lift))))/vec2(.27,.34)/wide);
      float a=max(body*.8,brush*.55)+.26*body*brush;
      a+=.5*tread.x*blot((st-paws.xy)/vec2(.105,.15))+.5*tread.y*blot((st-paws.zw)/vec2(.105,.15));
      a=min(a,.92)*weight*(1.-smoothstep(1.3,1.68,length(st)));
      if(a<.004)discard;
      gl_FragColor=vec4(ink,1.);
      #include <colorspace_fragment>
      gl_FragColor=vec4(gl_FragColor.rgb*a,a);
    }`}))
  shade.name='Contact shade'
  const n=v(),turn=new T.Quaternion(),level=v(0,1,0)
  return s=>{
    const {p}=s,floor=surface(p),roof=s.quest.trip&&s.ground&&p.y>10
    shade.visible=!!floor||!!roof
    if(!shade.visible)return
    const y=roof?p.y-.028:Math.max(floor.p.y,-.12)+.05,high=Math.max(0,p.y-y+.05)
    shade.position.set(p.x,y,p.z)
    if(roof||floor.p.y<-.12)n.copy(level);else groundNormal(p.x,p.z,n)
    shade.quaternion.setFromUnitVectors(level,n).multiply(turn.setFromAxisAngle(level,s.yaw))
    uniforms.lift.value=Math.min(4,high)
    uniforms.weight.value=roof?.78:.94*Math.exp(-high*.24)*(1-T.MathUtils.smoothstep(high,4.5,8))
    const feet=s.stride?.feet
    if(!feet||roof||s.ride){uniforms.tread.value.set(0,0);return}
    for(let i=0;i<2;i++){
      const {spread=0,stride=0,raise=0}=feet[i],side=i*2-1
      uniforms.paws.value.setComponent(2*i,side*(.151+spread)).setComponent(2*i+1,stride)
      uniforms.tread.value.setComponent(i,clamp(1-(raise+high)*7,0,1))
    }
  }
}

export function magic(scene){
  // Sparks and ribbons follow Nyx indoors as well, where the town is taken
  // down, so they live one level up whenever there is one.
  const world=scene.parent??scene
  const lines=new Map(),leaving=new Set(),school=echoes(scene),dust=motes(scene),shade=contactShade(scene),guide=leapGuide(scene)
  const sparks=sparkPool(world),ribbons=ribbonSet(world)
  const steps=footwork(sparks,ribbons),rewards=signatures(sparks)
  const tone=rgb(0),tint=rgb(0),white=rgb(0xffffff)
  let place=null,previous=null,ridden=null,stage=null
  const front=v()
  // Some eyes cannot bear more than three wide flashes in a second. These are
  // the seconds since the last three wide bursts. Another one in the same
  // breath is part of the same flash, and a fourth in a second stays small.
  const wide=[1,1,1],small=24
  // A breath of light in any colour, for the moments the game itself calls out.
  function burst(p,n=30,color=0xffd66f,force=3){
    const {rand,brush}=sparks
    if(n>small&&Math.min(...wide)>.05){
      const oldest=Math.max(...wide)
      if(oldest<1)n=small
      else wide[wide.indexOf(oldest)]=0
    }
    tone.set(color);tint.copy(tone).lerp(white,.6)
    for(let i=0;i<Math.min(n,160);i++){
      sparks.plain(i%3?tone:tint,i%3===1?tint:tone)
      const a=rand()*6.2832,h=rand(),out=force*(.28+.5*rand())
      const kind=recipes[['mote','glint','comet','mote','shard','mote','bubble'][i%7]]
      brush.delay=.09*rand();brush.scale=1+.05*force
      sparks.put(kind,p.x+.14*Math.sin(a),p.y+.1*h,p.z+.14*Math.cos(a),out*Math.sin(a)*(1-.5*h),force*(.12+.62*h),out*Math.cos(a)*(1-.5*h))
    }
  }
  // Going through a door leaves the sparks of the other side behind.
  function enter(room){
    if(place===room)return
    place=room;sparks.clear();ribbons.clear();steps.reset()
  }
  function finish(dt){
    for(let i=0;i<wide.length;i++)wide[i]+=dt
    ribbons.show();sparks.show()
  }
  function update(t,dt,s){
    enter(null)
    dust(t,s.p)
    guide(t,dt,s)
    const riding=s.ride?.line??null
    const active=s.ride?.cast&&!s.links.includes(riding)?[...s.links,riding]:s.links
    for(const line of active){
      if(!lines.has(line)){
        const path=stream(scene,line.curve,line===natural)
        prepareDraws(path.g)
        lines.set(line,path)
        if(s.ride?.cast&&line===riding)path.unroll()
      }
      lines.get(line).update(t,dt,riding===line?s.ride:null)
    }
    for(const [line,path] of lines)if(!active.includes(line)){
      lines.delete(line)
      // A leap that ends in the open comes undone. One that was woven over
      // by a newer path is simply gone.
      if(line===ridden&&riding!==line&&line!==previous)leaving.add(path)
      else{scene.remove(path.g);path.dispose()}
    }
    for(const path of leaving){
      path.update(t,dt,null)
      if(path.dissolve(dt)){leaving.delete(path);scene.remove(path.g);path.dispose()}
    }
    // The last stitch of a new shortcut sends one wave of light along it.
    const newest=s.links.at(-1)??null
    if(previous&&newest!==previous&&newest===ridden)lines.get(newest)?.chime()
    previous=newest
    ridden=riding??ridden
    school(t,dt,s.quest,s.p)
    shade(s)
    sparks.step(dt,s.p);ribbons.step(dt)
    steps.update(t,dt,s,fx)
    rewards.update(dt,s,fx.eye)
    finish(dt)
  }
  // A room keeps its floor clean. Only landings and rewards show there.
  function indoors(t,dt,s){
    enter(s.room)
    if(!stage||Object.getPrototypeOf(stage)!==s)stage=Object.create(s)
    // While someone's portrait fills the view, celebrate in front of them.
    stage.p=s.p
    if(s.portrait&&fx.eye){
      fx.eye.getWorldDirection(front)
      stage.p=front.multiplyScalar(3.1).add(fx.eye.position);stage.p.y=Math.max(0,stage.p.y-1.35)
    }
    sparks.step(dt,stage.p);ribbons.step(dt)
    rewards.update(dt,stage,fx.eye)
    finish(dt)
  }
  // `tail` and `eye` are the tip of Nyx's brush and the camera, handed over
  // once by the game. `calm` follows the steady view.
  const fx={update,indoors,burst,sparks,ribbons,rewards,tail:null,eye:null,steady:false,get calm(){return fx.steady||calm()}}
  return fx
}
