import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {mesh,joint,sweep,halo,rgb,random} from './art.js'
import {v,tau} from './motion.js'
import {comb} from './groom.js'
import {strand} from './tethers.js'
import {spline} from './forms.js'

const {clamp,smoothstep:smooth,lerp}=T.MathUtils
export const links=10
const knots=links+1
// The brush as it was carved: down out of the vent, back, then up over itself.
const path=[v(),v(.034,-.107,-.32),v(.059,-.063,-.651),v(.02,.113,-.909),
  v(-.07,.405,-1.043),v(-.17,.707,-1.114),v(-.212,.927,-1.235),v(-.281,.979,-1.401),
  v(-.382,.936,-1.563)]
const girth=[.104,.218,.336,.382,.348,.247,.147,.071,.001]
const width=t=>{const f=t*(girth.length-1),i=Math.min(Math.floor(f),girth.length-2);return lerp(girth[i],girth[i+1],f-i)}

// One smooth curve through the knots, with a cross section that turns along
// it. The shader below evaluates the same lines for every hair. Knots carry
// how plump the brush is there in w.
const first=new T.Vector4(),after=new T.Vector4(),back=v(),across=v(),upward=v()
const place=(a,b,c,d,u)=>.5*(2*b+u*(c-a+u*(2*a-5*b+4*c-d+u*(3*(b-c)+d-a))))
const slope=(a,b,c,d,u)=>.5*(c-a+u*(2*(2*a-5*b+4*c-d)+3*u*(3*(b-c)+d-a)))
export function along(spine,side,t,at,turn){
  const f=clamp(t,0,1)*links,i=Math.min(Math.floor(f),links-1),u=f-i
  const b=spine[i],c=spine[i+1]
  const a=i?spine[i-1]:first.copy(b).multiplyScalar(2).sub(c)
  const d=i<links-1?spine[i+2]:after.copy(c).multiplyScalar(2).sub(b)
  at.set(place(a.x,b.x,c.x,d.x,u),place(a.y,b.y,c.y,d.y,u),place(a.z,b.z,c.z,d.z,u))
  if(turn){
    back.set(-slope(a.x,b.x,c.x,d.x,u),-slope(a.y,b.y,c.y,d.y,u),-slope(a.z,b.z,c.z,d.z,u)).normalize()
    across.lerpVectors(side[i],side[i+1],u)
    across.addScaledVector(back,-back.dot(across)).normalize()
    turn.makeBasis(across,upward.crossVectors(back,across),back)
  }
  return at
}
const bendShader=`
uniform vec4 spine[${knots}];
uniform vec3 side[${knots}];
uniform vec4 breeze;
void tailFrame(float t,out vec4 at,out mat3 turn){
  float f=clamp(t,0.,1.)*${links}.;
  int i=int(min(floor(f),${links-1}.));
  float u=f-float(i);
  vec4 b=spine[i],c=spine[i+1];
  vec4 a=i>0?spine[max(i-1,0)]:2.*b-c;
  vec4 d=i<${links-1}?spine[min(i+2,${links})]:2.*c-b;
  vec4 q=2.*a-5.*b+4.*c-d,r=3.*(b-c)+d-a;
  at=.5*(2.*b+u*(c-a+u*(q+u*r)));
  vec3 back=-normalize((c-a+u*(2.*q+3.*u*r)).xyz);
  vec3 across=mix(side[i],side[i+1],u);
  across=normalize(across-back*dot(back,across));
  turn=mat3(across,cross(back,across),back);
}
`
// Each hair leans on the air going by, and its tip never quite stops moving.
const ruffle=`
  if(uv.x>.5){
    float wave=breeze.w+uv.y*9.+position.x*7.;
    transformed+=(breeze.xyz*(.55+.45*sin(wave))
      +vec3(sin(wave*.83),cos(wave*.61),sin(wave*.47+1.7))*.0055)*(.35+uv.y);
  }`

// The silhouettes he chooses, as pairs of angles for every link in degrees:
// how far it climbs, and how far it leans to his left. Physics does the rest.
const shapes={
  idle: [[-20,-7,15,40,60,69,64,44,12,-16],[-13,-20,-25,-25,-18,-9,-3,-9,-22,-36]],
  walk: [[-12,2,24,50,70,80,78,56,20,-18],[-8,-13,-17,-17,-12,-4,3,2,-8,-20]],
  run:  [[-15,-8,10,32,50,58,52,32,2,-26],[-10,-17,-21,-18,-9,3,10,8,-3,-18]],
  dash: [[-16,-10,4,20,36,42,36,18,-6,-28],[-9,-15,-17,-12,-2,9,14,10,-3,-18]],
  aim:  [[-14,-10,-4,4,12,20,26,26,18,4],[-14,-24,-32,-36,-34,-28,-20,-10,4,18]],
  rise: [[-26,-32,-32,-27,-20,-12,-6,0,6,12],[-6,-8,-8,-6,-3,0,3,4,2,-2]],
  apex: [[-6,6,20,34,46,54,54,44,24,2],[-7,-11,-14,-13,-9,-3,2,2,-4,-12]],
  fall: [[14,32,48,60,68,72,72,66,54,38],[-9,-14,-16,-13,-7,0,5,5,0,-6]],
  glide:[[2,4,8,14,21,26,25,17,4,-10],[-4,-6,-6,-3,2,6,8,6,1,-6]],
  surf: [[-8,2,18,38,55,64,60,42,14,-10],[-16,-24,-28,-24,-14,-2,8,10,4,-6]],
  roof: [[-6,2,14,26,34,34,26,14,2,-8],[-8,-13,-15,-12,-5,3,8,8,3,-4]],
  hush: [[-32,-36,-33,-26,-18,-10,-4,0,4,6],[-10,-15,-18,-18,-15,-10,-4,2,8,12]],
  // Tucked under the paws and round the knees while he is a ball.
  ball: [[-26,-48,-72,-98,-127,-158,-189,-220,-250,-276],[-4,-7,-8,-6,-2,2,6,8,8,6]]
}
for(const key of Object.keys(shapes))shapes[key]=shapes[key].map(list=>Float64Array.from(list,x=>x*Math.PI/180))

export function makeTail(body){
  const root=joint(body,0,.674,-.157)
  const lock=(t,a)=>Math.cos(6*a-4.3*t)+.72*Math.sin(11*a-6.53*t)
  const colors=(t,a)=>{
    const ridge=lock(t,a),tip=t+.041*ridge
    return rgb(0x21192a).lerp(rgb(0x4b3853),t)
      .lerp(rgb(0x9824ea),smooth(tip,.561,.808))
      .lerp(rgb(0xef82ff),smooth(tip,.748,.952))
      .multiplyScalar(.89+.104*ridge+.085*Math.sin(a*8-t*11)+.082*Math.sin(5*a+t*7))
  }
  const coat=new T.MeshStandardMaterial({vertexColors:true,roughness:.91})
  const fibres=coat.clone();fibres.side=T.DoubleSide
  const geometry=sweep(path,girth,1.04,48,56,colors)
  const spine=spline(path)
  const {position,uv}=geometry.attributes,spinePoint=v(),delta=v()
  for(let i=0;i<position.count;i++){
    const t=uv.getY(i),a=tau*uv.getX(i)
    spine.getPoint(t,spinePoint)
    delta.fromBufferAttribute(position,i).sub(spinePoint)
    const amount=.033+.035*smooth(t,.46,.82)
    delta.multiplyScalar(1+amount*lock(t,a)).add(spinePoint)
    position.setXYZ(i,delta.x,delta.y,delta.z)
  }
  geometry.computeVertexNormals()
  // Break up the edge of the luminous brush with curved locks. Parameterize
  // them along the same backbone as the guard hairs and their shadow pass.
  const brush=[geometry]
  function curl(start,points,widths){
    const lock=sweep(points,widths,.8,10,16,(t,a)=>colors(start+(1-start)*t,a))
    const {uv,position}=lock.attributes
    for(let i=0;i<uv.count;i++){
      const t=start+(1-start)*uv.getY(i)
      uv.setY(i,t)
      // Gather them towards the backbone. A sharp curl fans them out again.
      spine.getPoint(t,spinePoint)
      delta.fromBufferAttribute(position,i).sub(spinePoint).multiplyScalar(.76).add(spinePoint)
      position.setXYZ(i,delta.x,delta.y,delta.z)
    }
    brush.push(lock)
  }
  curl(.66,[v(-.169,.701,-1.123),v(-.213,.929,-1.218),v(-.266,1.037,-1.342),
    v(-.336,1.082,-1.511),v(-.389,1.041,-1.608)],[.06,.084,.048,.017,.001])
  curl(.64,[v(-.211,.697,-1.124),v(-.313,.848,-1.218),v(-.397,.917,-1.357),
    v(-.487,.922,-1.507),v(-.526,.874,-1.564)],[.066,.081,.052,.022,.001])
  curl(.69,[v(-.143,.747,-1.143),v(-.118,.896,-1.264),v(-.178,1.013,-1.429),
    v(-.231,1.041,-1.538),v(-.258,1.017,-1.635)],[.072,.061,.04,.013,.001])
  const tail=mesh(root,mergeGeometries(brush),coat)
  const tangents=Array.from({length:64},(_,i)=>spine.getTangent(i/63))
  const layer=comb(tail,28100,844,(d,p,t)=>{
    d.copy(tangents[Math.floor(t*63)])
    const wind=smooth(t,.43,.81)
    d.x+=wind*.266*Math.sin(27*p.x-4*t)
    d.y+=wind*.183*Math.sin(33*p.z+8*t)
    return (.089+.031*Math.sin(t*9))*(1-.38*smooth(t,.76,1))
  },fibres)
  const lengths=[]
  // Lay the finished brush out straight. Every corner keeps its place in the
  // cross section it belongs to, and the shader puts that section anywhere.
  {
    const slices=400,across=[v(1,0,0)],turn=new T.Quaternion()
    for(let i=1;i<=slices;i++)across.push(across[i-1].clone().applyQuaternion(
      turn.setFromUnitVectors(spine.getTangent((i-1)/slices),spine.getTangent(i/slices))))
    const x=v(),y=v(),z=v(),n=v()
    for(const {geometry:{attributes:{position,normal,uv}}} of [tail,layer]){
      for(let i=0;i<position.count;i++){
        const t=uv.getY(i)
        spine.getTangent(t,z).negate()
        x.copy(across[Math.round(t*slices)]).addScaledVector(z,-z.dot(across[Math.round(t*slices)])).normalize()
        y.crossVectors(z,x)
        delta.fromBufferAttribute(position,i).sub(spine.getPoint(t,spinePoint))
        position.setXYZ(i,delta.dot(x),delta.dot(y),delta.dot(z))
        n.fromBufferAttribute(normal,i)
        normal.setXYZ(i,n.dot(x),n.dot(y),n.dot(z))
      }
    }
    for(let i=0;i<links;i++)lengths.push(spine.getPoint((i+1)/links).distanceTo(spine.getPoint(i/links)))
  }
  // Mark the loose end of every hair for the wind.
  const ends=layer.geometry.attributes.uv
  for(let i=0;i<ends.count;i++)ends.setX(i,i%3===2?1:0)
  // One hair in forty towards the end is moonstruck, like dust in a beam.
  const tints=layer.geometry.attributes.color,spark=random(1207)
  for(let i=0;i<ends.count;i+=3){
    const u=ends.getY(i)
    if(spark()>.025*smooth(u,.3,.62)*(u<.95?1:.3))continue
    for(let k=1;k<3;k++)tints.setXYZ(i+k,k+.35,.95*k,k+.7)
  }

  const uniforms={
    spine:{value:Array.from({length:knots},()=>new T.Vector4(0,0,0,1))},
    side:{value:Array.from({length:knots},()=>v(1,0,0))},
    breeze:{value:new T.Vector4()}
  }
  const deform=hair=>shader=>{
    Object.assign(shader.uniforms,uniforms)
    shader.vertexShader=bendShader+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec4 tailAt;mat3 tailTurn;
      tailFrame(uv.y,tailAt,tailTurn);
      transformed=tailAt.xyz+tailTurn*vec3(position.xy*tailAt.w,position.z);
      ${hair?ruffle:''}
    `).replace('#include <beginnormal_vertex>',`
      #include <beginnormal_vertex>
      vec4 seamAt;mat3 seamTurn;
      tailFrame(uv.y,seamAt,seamTurn);
      objectNormal=seamTurn*objectNormal;
    `)
  }
  tail.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
  tail.customDepthMaterial.onBeforeCompile=deform(false)
  for(const m of [tail,layer]){
    m.userData.dynamic=true
    m.frustumCulled=false
    const bend=deform(m===layer)
    m.material.onBeforeCompile=shader=>{
      bend(shader)
      shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        totalEmissiveRadiance+=vColor.rgb*smoothstep(.31,.83,vColor.b)*1.42;
      `)
    }
  }
  const glow=halo(root,-.283,.855,-1.17,1.14,0xcc50ff,.55)

  // The base is muscle, the tip is nearly all air and fur.
  const firm=u=>120+700*(1-u)**2
  const chain=strand(lengths,{
    firm,calm:u=>2*(.8-.22*u)*Math.sqrt(firm(u)),air:u=>3+7*u,heavy:u=>1.6+2*u,
    loose:u=>.05+.4*u,bend:u=>.42+.36*u*u,
    radius:u=>width((u*(links-1)+1)/links),
    // The locks stand a little proud of the brush, and further at the tip.
    pile:u=>.035+.035*u})
  const {spine:{value:knot},side:{value:edge}}=uniforms
  const climb=new Float64Array(links),sideways=new Float64Array(links)
  const inverse=new T.Matrix4(),turn=new T.Quaternion(),before=v(),next=v(),tip=v(),gust=v(),point=v()
  function toward(name,amount){
    if(!(amount>0))return
    const [up,out]=shapes[name],f=Math.min(amount,1)
    for(let i=0;i<links;i++){climb[i]+=(up[i]-climb[i])*f;sideways[i]+=(out[i]-sideways[i])*f}
  }
  function start(name){climb.set(shapes[name][0]);sideways.set(shapes[name][1])}
  // Turn the angles into the directions the links would like to take.
  function direct(){
    for(let i=0;i<links;i++){
      const c=Math.cos(sideways[i])
      chain.aim[i].set(Math.sin(sideways[i]),c*Math.sin(climb[i]),-c*Math.cos(climb[i]))
    }
  }
  function update(dt,t,origin,frame,{reset=false,solids,floor,wind,plump,tense=0,hold=.25}){
    if(reset){
      // Droop to where it will hang before anyone sees it.
      chain.reset(origin,frame)
      for(let i=0;i<5;i++)chain.step(origin,frame,.1,{solids,floor,tense})
      for(const s of chain.speed)s.set(0,0,0)
    }
    chain.step(origin,frame,dt,{wind,solids,floor,tense,hold})
    root.updateWorldMatrix(false,false)
    inverse.copy(root.matrixWorld).invert()
    for(let i=0;i<knots;i++){
      point.copy(chain.points[i]).applyMatrix4(inverse)
      knot[i].set(point.x,point.y,point.z,plump?plump(i/links):1)
    }
    // Carry the cross section along the curve without twisting it.
    before.set(knot[1].x-knot[0].x,knot[1].y-knot[0].y,knot[1].z-knot[0].z).normalize()
    edge[0].set(1,0,0).addScaledVector(before,-before.x).normalize()
    for(let i=1;i<knots;i++){
      const a=knot[i-1],b=knot[Math.min(i+1,links)]
      next.set(b.x-a.x,b.y-a.y,b.z-a.z).normalize()
      edge[i].copy(edge[i-1]).applyQuaternion(turn.setFromUnitVectors(before,next))
      before.copy(next)
    }
    // Hairs stream against the brush's own speed through the air.
    gust.copy(chain.speed[6]).negate()
    if(wind)gust.add(wind)
    const lean=.05*Math.tanh(gust.length()*.12)
    gust.transformDirection(inverse).multiplyScalar(lean)
    uniforms.breeze.value.set(gust.x,gust.y,gust.z,t*2.6)
    along(knot,edge,.86,glow.position)
    tip.copy(glow.position).applyMatrix4(root.matrixWorld)
  }
  return {root,glow,tip,chain,climb,sideways,start,toward,direct,update,uniforms,width}
}
export {shapes}
