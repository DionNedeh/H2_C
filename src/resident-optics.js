import * as T from 'three'
import {localLights} from './lamplight.js'
import {mesh,rgb} from './art.js'
import {v,tau} from './motion.js'
import {latitudes,profile} from './groom.js'

// Concentric rings, from the rear leather cushion up to the gold lip.
// The outside layer is machined brass over dark leather and a rubber seal.
const rim=[
  [-.109,.004,0x24182c],[-.106,.082,0x381d27],[-.092,.112,0x784741],
  [-.074,.129,0x71333b],[-.055,.131,0x47263a],[-.052,.135,0x966544],
  [-.049,.136,0xe5a668],[-.043,.136,0xd39556],[-.04,.132,0x713c2c],
  [-.036,.131,0x3a1c29],[-.024,.132,0x673c3d],[-.021,.136,0x824438],
  [-.017,.138,0xe9af62],[-.011,.139,0xffdb90],[0,.139,0xbf7641],
  [.006,.136,0xffde93],[.011,.132,0xffebc5],[.011,.126,0xc98947],
  [.009,.121,0x8c452a],[.006,.119,0x462336],[.004,.112,0x120d2c]
]
const optics=new T.MeshStandardMaterial({vertexColors:true,roughness:.236,metalness:.19})
optics.name='Swimmer lenses'
// Reflect broad swathes of the night sky and two high windows in the
// convex glass. The glints follow the viewing angle as the otter nods.
optics.onBeforeCompile=shader=>{
  localLights(shader)
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 gleam=reflect(-normalize(vViewPosition),normal);
    float cloud=1.-smoothstep(.005,.17,abs(gleam.y-.64-.12*gleam.x));
    float sunset=1.-smoothstep(.001,.053,abs(gleam.y-.514-.1*gleam.x));
    float pane=1.-smoothstep(.27,.65,abs(gleam.x+.13));
    float edge=1.-max(0.,dot(normal,normalize(vViewPosition)));
    outgoingLight+=vec3(.051,.154,.237)*cloud+pane*sunset*vec3(.4,.64,.92);
    outgoingLight+=vec3(.047,.129,.14)+vec3(.133,.24,.408)*edge*edge;
    #include <opaque_fragment>`)
}
optics.customProgramCacheKey=()=>'otter-glass'
const leather=0x693340,brass=0xe1a55c,stitch=0xffdeac
const radius=.119
const dome=r=>.008+.034*(1-r*r/(radius*radius))

// The leather never crosses the forehead. It follows the skull from
// hinge to hinge around the back, with piping and stitches in that frame.
function leatherStrap(head,skull,detail,{line,skin,enamel}){
  const path=(a,j,rise=0)=>{
    const y=.29+.046*Math.cos(a)+j
    const [w,rear,fore]=profile(skull,y)
    const f=Math.cos(a)
    return [(w+rise+.014)*Math.sin(a),y,((f<0?rear:fore)+rise+.014)*f]
  }
  const arc=t=>1.007+(tau-2.014)*t
  const surface=latitudes(detail?41:17,8,(t,a)=>{
    const r=Math.sin(a)*.006
    return [v(...path(arc(t),.037*Math.cos(a),r)),rgb(leather).multiplyScalar(.82+r*32)]
  })
  mesh(head,surface,skin)
  const count=detail?40:17
  for(const s of [-1,1]){
    const points=Array.from({length:count+1},(_,i)=>path(arc(i/count),s*.035,.004))
    line(head,points,points.map(()=>.0045),0x3b1928,1,skin,count)
    if(detail)for(let j=0;j<count;j++){
      const marks=[.19,.5,.81].map(k=>path(arc((j+k)/count),s*.022,.008))
      line(head,marks,[.001,.0023,.001],stitch,1,skin,3)
    }
    if(detail){
      const a=Math.PI+s*.224
      const loop=[-.039,-.034,0,.034,.039].map(j=>path(a,j,.014))
      line(head,loop,[.006,.009,.01,.009,.006],brass,1,enamel,7)
    }
  }
}

// Lens axis, metalwork, hinge and bridge are measured in the same local
// frame. The lens mounts high enough to leave the animated brows clear.
export function goggles(head,skull,detail,tools){
  const {line,bead,skin,enamel,luminous}=tools
  leatherStrap(head,skull,detail,tools)
  const bridge=[]
  for(const s of [-1,1]){
    const center=v(.161*s,.356,.252)
    const axis=new T.Quaternion().setFromEuler(new T.Euler(-.612,.263*s,0,'YXZ'))
    const place=(x,y,z)=>v(x,y,z).applyQuaternion(axis).add(center)
    const at=(x,y,z)=>place(x,y,z).toArray()
    const rings=detail?rim:rim.filter((_,i)=>[0,3,10,13,16,19,20].includes(i))
    const housing=latitudes(rings.length-1,detail?44:21,(t,a)=>{
      const [depth,r,col]=rings[Math.round(t*(rings.length-1))]
      return [place(Math.sin(a)*r,-Math.cos(a)*r,depth),rgb(col)]
    })
    mesh(head,housing,enamel)
    const lens=latitudes(detail?10:6,detail?38:21,(t,a)=>{
      const r=radius*(1-t),x=r*Math.sin(a),y=-r*Math.cos(a)
      const col=rgb(0x14162e).lerp(rgb(0x25426a),.5+y/.238)
      col.lerp(rgb(0x45839d),.87*(1-t)**7).lerp(rgb(0x94518c),.39*Math.max(0,-y/radius))
      return [place(x,y,dome(r)),col]
    })
    mesh(head,lens,optics)
    const socket=at(-s*.131,.001,.003)
    bridge.push(socket)
    bead(head,brass,...socket,.014,.018,.014,enamel)
    const end=at(s*.13,.001,-.023)
    line(head,[end,[s*.307,.338,.185],[s*.325,.319,.164],[s*.321,.302,.113]],
      [.021,.024,.018,.012],brass,.84,enamel)
    bead(head,brass,s*.306,.335,.183,.031,.034,.033,enamel)
    bead(head,0x482444,s*.313,.336,.211,.016,.016,.012,skin)
    if(!detail)continue
    for(let i=0;i<10;i++){
      const a=tau*(i+.5)/10
      const stud=at(.129*Math.cos(a),.129*Math.sin(a),.011)
      bead(head,stitch,...stud,.0058,.0058,.0058,enamel)
    }
    // Anchor the hairline reflected strokes to the surface of the dome.
    const window=(x,y)=>at(x,y,dome(Math.hypot(x,y))+.002)
    const arc=[[-.101,.031],[-.074,.068],[-.028,.092],[.029,.093],[.063,.078]]
    line(head,arc.map(p=>window(...p)),[.0001,.0027,.0036,.002,.0001],0xe3f6ff,1,luminous,16)
    for(const [x,y,w] of [[-.079,.031,.008],[.044,-.072,.004],[.068,-.047,.0027],[.087,-.021,.0018]]){
      bead(head,0xc4f5ff,...window(x,y),w,w,w,luminous)
    }
  }
  const [left,right]=bridge
  line(head,[left,[-.022,.374,.319],[0,.38,.325],[.022,.374,.319],right],
    [.013,.008,.011,.008,.013],brass,1,enamel,14)
}
