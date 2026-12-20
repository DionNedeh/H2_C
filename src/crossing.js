import {Vector3,CatmullRomCurve3,MathUtils} from 'three'
import {rail,here} from './land.js'
import {cities,spot,islandAt} from './isles.js'

const {smoothstep,smootherstep,clamp}=MathUtils
const origin=rail.getPointAt(0),boarding=here(11.8,-58.65)
export const roofHeight=2.396
// The car centres, rail ties and Nyx's soles all use this arc-length survey.
// The switch starts tangent to the loop. The tail of the train stays on
// the original line until its final axle has passed through the switch.
// Keep the whole locomotive on the same rails while boarding. The two
// turnouts peel away to opposite sides before climbing above the loop.
export const switchDistance=4.4
const toe=rail.getPointAt(switchDistance/rail.getLength())
const lead=toe.clone().addScaledVector(rail.getTangentAt(switchDistance/rail.getLength()),1.1)
const bends=[
  [[21.5,11.66,-55],[26.9,14.26,-48.3],[32,17.55,-43],[38,17.45,-38],[46,11,-30],[55,8.6,-20],[70,7.98,-8],[76,7.98,-4]],
  [[21.7,11.56,-59.25],[28.9,14.76,-57.95],[33,16.7,-63],[29,13,-72],[21,9.6,-81],[10,8.6,-93],[2,8.4,-104],[0,8.4,-109]]
]
export const branches=cities.map((city,i)=>{
  const stop=spot(city,...city.roof)
  stop.y+=4.88
  const line=new CatmullRomCurve3([toe,lead,...bends[i].map(p=>new Vector3(...p)),stop])
  line.arcLengthDivisions=420
  const length=switchDistance+line.getLength(),end=line.getTangentAt(1)
  function at(d,out=new Vector3()){
    if(d<=switchDistance)return rail.getPointAt((1+d/rail.getLength())%1,out)
    if(d>length)return out.copy(stop).addScaledVector(end,d-length)
    return line.getPointAt((d-switchDistance)/(length-switchDistance),out)
  }
  return {city,stop,at,length,duration:1.6+length/13.6,step:spot(city,...city.station)}
})

export function depart(s,city,returning){
  const line=branches[city.id-1]
  const from=returning?line.step:boarding
  const trip=s.quest.trip
  if(returning){
    const walk=.45+s.p.distanceTo(from)*.23
    s.quest.trip={phase:'approach',time:-walk,wait:walk,walk,start:s.p.clone()}
  }else if(!trip)return false
  Object.assign(s.quest.trip,{line,returning,metres:returning?line.length:0})
  // The inn moves, so its marker has no fixed doorstep of its own.
  const pin=s.visits.pin,goal=pin?.door||pin?.p||s.quest.inn
  if(pin&&islandAt(goal.x,goal.z)===(returning?city:null))s.visits.pin=null
  s.visits.speaking=null
  s.luna.chat=null;s.luna.guide=s.luna.voice=0
  s.aim=null;s.vel.set(0,0,0);s.sprint=s.bank=0
  return true
}
const target=new Vector3(),along=new Vector3()
function face(s,dir,dt){
  const a=Math.atan2(dir.x,dir.z)-s.yaw
  s.yaw+=Math.atan2(Math.sin(a),Math.cos(a))*(1-Math.exp(-dt*9))
}
export function intercity(s,dt,signal){
  const q=s.quest,r=q.trip,{line,returning,time}=r
  if(time<0){
    const f=smootherstep(time,-r.wait,0)
    target.lerpVectors(r.start,line.step,f)
    face(s,along.subVectors(line.stop,line.step),dt)
  }else{
    const hop=1.59,duration=line.duration,elapsed=time-hop
    const out=elapsed>=duration
    if(elapsed>=0&&!out){
      r.phase='cruise'
      const ramp=1.6,t=Math.min(elapsed,duration-elapsed)
      const dist=t<ramp?t*t*t/(ramp*ramp)*(1-.5*t/ramp):t-ramp*.5
      r.metres=(returning!==(elapsed>duration*.5))?line.length-13.6*dist:13.6*dist
      line.at(r.metres,target)
      line.at(r.metres+.18,along).sub(target)
      face(s,along.multiplyScalar(returning?-1:1),dt)
      target.y+=roofHeight
      s.transfer=0;s.ground=true
    }else{
      const t=out?elapsed-duration:time
      const remote=out!==returning
      r.phase=out?'exit':'board'
      r.metres=remote?line.length:0
      const foot=remote?line.step:boarding,roof=remote?line.stop:origin
      const f=clamp((t-.16)/1.26,0,1),u=out?1-f:f,lift=Math.sin(Math.PI*f)
      target.lerpVectors(foot,roof,smootherstep(u,.42,1))
      target.y=MathUtils.lerp(foot.y,roof.y+roofHeight,smootherstep(u,0,1))+2.88*lift*lift
      face(s,along.subVectors(roof,foot).multiplyScalar(out?-1:1),dt)
      if(t<.16)s.impact=.54*Math.sin(Math.PI*t/.16)
      const flying=f>0&&f<1
      s.transfer=flying?(out?-1:1)*lift:0
      if(flying&&s.ground)signal('jump')
      if(!flying&&!s.ground){s.impact=.58;signal('land')}
      s.ground=!flying
      if(out&&t>=hop){
        q.trip=null
        q.parked=returning?null:line
        const angle=remote?Math.atan2(line.city.x-foot.x,line.city.z-foot.z):Math.PI*.18
        s.restore(foot.x,foot.z,angle)
        signal('place',s.floor.name)
        signal('arrive',remote?line.city.name:'Vesper')
        return true
      }
    }
  }
  s.vel.subVectors(target,s.p).divideScalar(dt);s.p.copy(target)
  return true
}
