import * as T from 'three'
import {random,rgb} from './art.js'
import {tau,v,flat} from './motion.js'
import {globe,seaLevel} from './world.js'
import {harborAtlas,tile} from './harbor-atlas.js'
import {masonry} from './harbor-mesh.js'
import {pointScale} from './rendering.js'
import {calm} from './comfort.js'

// Everything that moves at the edge of the world: ships under lantern-lit
// sails, skiffs that cross between the quays, balloons above the airship
// lanes, and once in a while a few slow fireworks over one of the far towns.

const night=0x343355,brass=0xe5a366,gold=0xffc077,cream=0xffe0ac

// The outer towns keep their painted fronts. On top of the paint their windows
// breathe, warm light gathers at the waterline, a thin haze lies on the sea in
// front of them and whatever faces the planet in the west catches its glow.
const clock={value:0}
let stone
export function horizonMaterial(){
  if(stone)return stone
  stone=new T.MeshBasicMaterial({map:harborAtlas(),vertexColors:true})
  stone.onBeforeCompile=shader=>{
    shader.uniforms.clock=clock
    shader.vertexShader='varying vec3 spot;\n'+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
      vec4 stand=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        stand=instanceMatrix*stand;
      #endif
      spot=(modelMatrix*stand).xyz;`)
    shader.fragmentShader='uniform float clock; varying vec3 spot;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      // Only lit panes are both bright and amber in the atlas.
      float pane=smoothstep(.45,.85,diffuseColor.r)*smoothstep(.16,.42,diffuseColor.r-diffuseColor.b);
      #include <color_fragment>
      vec3 room=floor(spot*vec3(.62,.48,.62));
      float lot=fract(sin(dot(room,vec3(12.99,78.23,37.72)))*43758.55);
      float breath=.93+.11*sin(clock*(.5+lot)+lot*41.);
      // One room in nine puts out its lamp for a while.
      float asleep=step(lot,.11)*smoothstep(-.2,.5,sin(clock*.09+lot*700.));
      diffuseColor.rgb*=mix(1.,(1.14*breath)*(1.-.62*asleep),pane);
      vec2 off=spot.xz-vec2(${globe.x.toFixed(1)},${globe.z.toFixed(1)});
      float beyond=max(0.,length(off)-${globe.coast.toFixed(1)});
      float high=max(0.,spot.y${(-seaLevel(globe.x,globe.z)).toFixed(2).replace(/^(?=\d)/,'+')}+beyond*beyond/${(2*globe.radius).toFixed(1)});
      vec3 face=normalize(cross(dFdx(spot),dFdy(spot))+vec3(1e-6));
      diffuseColor.rgb+=diffuseColor.rgb*vec3(.62,.27,.3)*max(0.,-face.x-.18)*(1.-pane)*smoothstep(0.,5.,high);
      diffuseColor.rgb+=vec3(.24,.085,.03)*exp(-high*.62)*(.8+.2*sin(clock*.8+spot.x*.4));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.3,.19,.4),.34*exp(-high*.3)*smoothstep(30.,140.,beyond+30.));`)
  }
  return stone
}

// Parts that turn or wave carry their hinge with them, so a whole ship with
// three propellers and its streamers stays one draw.
//   hinge.xyz  centre, hinge.w  0 still, 1 spins about z, 2 streams astern
let moving
function rigging(){
  if(moving)return moving
  const base=horizonMaterial()
  moving=base.clone()
  moving.onBeforeCompile=shader=>{
    base.onBeforeCompile(shader)
    shader.vertexShader='uniform float clock; attribute vec4 hinge;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      if(hinge.w>1.5){
        float l=max(0.,hinge.z-position.z);
        transformed.y+=.13*l*sin(3.1*clock-1.5*l+hinge.x*5.);
        transformed.x+=.1*l*sin(2.3*clock-1.1*l+hinge.y*3.);
      }else if(hinge.w>.5){
        float a=-3.04*clock*(1.+.35*step(.1,abs(hinge.x))),c=cos(a),s=sin(a);
        vec2 q=position.xy-hinge.xy;
        transformed.xy=hinge.xy+vec2(q.x*c-q.y*s,q.x*s+q.y*c);
      }`)
  }
  return moving
}
function workshop(parent,material){
  const store={coords:[],colors:[],uv:[],indices:[]},hinges=[],m=masonry(parent,material,0,store)
  return {m,
    hinge(x,y,z,kind,build){
      const from=store.coords.length/3
      build(m)
      for(let i=from;i<store.coords.length/3;i++)hinges.push([i,x,y,z,kind])
    },
    flush(name){
      const count=store.coords.length/3,part=m.flush(name),data=new Float32Array(count*4)
      for(const [i,...h] of hinges)data.set(h,i*4)
      part.geometry.setAttribute('hinge',new T.BufferAttribute(data,4))
      return part
    }}
}
const twoSided=(m,points,hue,a=1,b=a)=>{
  const back=[...points].reverse()
  m.face(points[0],points[1],points[2],points[3]??null,0,hue,a,b);m.face(back[0],back[1],back[2],back[3]??null,0,hue,b,a)
}

// Rudder screw, two engine pods on struts, a string of lamps from bow to stern
// and streamers that trail from the fins.
export function airshipRigging(parent,speed){
  const shop=workshop(parent,rigging()),{m}=shop,red=speed>0?0xb84059:0x26768c
  const screw=(x,y,z,size)=>shop.hinge(x,y,z,1,()=>{
    m.block(x,y-.108*size,z-.0,.214*size,.216*size,.3*size,0,0,brass,gold)
    for(let j=0;j<4;j++){
      const a=j*tau/4,point=(r,p,d)=>[x+Math.cos(p)*r*size,y+Math.sin(p)*r*size,z+d*size]
      twoSided(m,[point(.1,a,0),point(.98,a-.24,-.08),point(1.27,a-.04,0),point(.88,a+.2,.08)],brass,1.1,1.5)
    }
    m.turn(x,y,z-.2*size,[[.16*size,-.13*size],[0,.13*size]],5,0,gold,1.5)
  })
  m.block(0,-.108,-6.1,.214,.216,1.293,0,0,brass,gold)
  screw(0,0,-6.72,1)
  for(const s of [-1,1]){
    const x=s*2.72,y=-1.56,z=-1.5
    // Pods hang from the suspension strap and lean a little outward.
    m.block(x,y-.24,z,.46,.48,1.62,0,0,red,brass,1.1)
    m.block(x,y-.17,z+.88,.3,.34,.2,0,0,brass,gold,1.4)
    twoSided(m,[[s*1.62,-1.02,z+.4],[x,y+.16,z+.3],[x,y+.16,z-.3],[s*1.62,-1.02,z-.4]],brass,.8)
    screw(x,y,z-.98,.66)
    m.turn(x,y+.1,z+1.02,[[.05,-.12],[.13,0],[0,.15]],5,0,cream,2.6)
    // Triangular pennants along the shoulder.
    for(let i=0;i<7;i++){
      const a=3.5-i*1.05,b=a-.62,h=z=>-.92-.035*z*z*.6,w=z=>s*(2.02-.028*z*z)
      twoSided(m,[[w(a),h(a),a],[w(b),h(b),b],[w((a+b)/2)*1.03,h((a+b)/2)-.52,(a+b)/2]],[0xffd49a,0xf6869a,0x8fd6dc][i%3],.95,1.3)
    }
    const from=[0,s*2.36,-6.34]
    shop.hinge(0,s*2.36,-6.34,2,()=>{
      for(let i=0;i<7;i++){
        const z=i*.52,w=.17*(1-i/8),n=.17*(1-(i+1)/8)
        const p=[from[0],from[1]-w,from[2]-z],q=[from[0],from[1]-n,from[2]-z-.52],r=[from[0],from[1]+n,from[2]-z-.52],t=[from[0],from[1]+w,from[2]-z]
        twoSided(m,[p,q,r,t],i%2?gold:red,1.1)
      }
    })
  }
  // Lamps beneath the keel swing from one gallery to the next.
  for(let i=0;i<11;i++){
    const f=i/10,z=4.7-9.4*f,sag=-2.1-.5*Math.sin(f*Math.PI)-.16*Math.abs(Math.sin(f*Math.PI*5))
    if(Math.abs(z)<2.75)continue
    m.turn(0,sag,z,[[.035,-.17],[.13,0],[0,.18]],5,0,i%2?0xffd28e:0xffa66b,2.4)
  }
  return shop.flush('Brass propeller')
}

// ---- Ships -----------------------------------------------------------------
// One clinker hull with a raised stern and two ribbed sails. A lamp swings
// inside the foot of each, so the silk is brightest there and cools as it
// climbs. Forward is +z.
function shipShape(){
  const store={coords:[],colors:[],uv:[],indices:[]},holder=new T.Group(),m=masonry(holder,null,0,store)
  const ribs=[[-2.9,.62,1.32,.35],[-2.1,.98,.92,.05],[-.8,1.16,.62,-.16],[.7,1.1,.62,-.18],[2,.74,.86,-.04],[3.1,.1,1.5,.62]]
  for(let i=1;i<ribs.length;i++)for(const s of [-1,1]){
    const [z0,w0,h0,k0]=ribs[i-1],[z1,w1,h1,k1]=ribs[i]
    const side=(a,b,hue,lo,hi)=>m.face(...(s>0?[a[0],b[0],b[1],a[1]]:[b[0],a[0],a[1],b[1]]),0,hue,lo,hi)
    const at=(w,h,z)=>[s*w,h,z],mid=(h,k)=>k+(h-k)*.55
    side([at(w0*.5,k0-.3,z0),at(w0*.95,mid(h0,k0),z0)],[at(w1*.5,k1-.3,z1),at(w1*.95,mid(h1,k1),z1)],0x4d2c49,.75,1)
    side([at(w0*.95,mid(h0,k0),z0),at(w0,h0,z0)],[at(w1*.95,mid(h1,k1),z1),at(w1,h1,z1)],0x9a4a58,1,1.25)
    side([at(w0,h0,z0),at(w0*1.03,h0+.1,z0)],[at(w1,h1,z1),at(w1*1.03,h1+.1,z1)],gold,1.5)
    if(s>0)m.face([w0,h0-.06,z0],[-w0,h0-.06,z0],[-w1,h1-.06,z1],[w1,h1-.06,z1],0,0xa9745f,.7)
  }
  m.face([-.62,1.32,-2.9],[.62,1.32,-2.9],[.5,.05,-2.9],[-.5,.05,-2.9],0,0x7c3c50,1.1)
  m.block(0,1.02,-2.15,1.24,.74,1.05,0,tile.lantern,0xffd59b,night,1.5)
  m.roof(0,1.76,-2.15,1.5,.42,1.4,0,0x8bd0d6)
  m.turn(0,2.18,-2.9,[[.05,-.1],[.17,.06],[0,.3]],5,0,cream,2.6)
  m.turn(0,1.66,3.12,[[.04,-.1],[.13,.05],[0,.24]],5,0,cream,2.6)
  function sail(z,base,h,wide,hue){
    m.drum(0,.5,z,.075,base+h+.35-.5,5,0,0x6b4150)
    const rows=4,cols=3,point=(i,j)=>{
      const f=i/rows,u=j/cols*2-1,w=wide*(1-.42*f)*(1+.1*Math.sin(f*Math.PI))
      // Each batten holds the silk back, and it bellies between them.
      return [u*w,base+h*f+.08*Math.abs(u)*(1-f),z+.16+.62*(1-u*u)*(1-.35*f)+.1*f]
    }
    for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
      const q=[point(i,j),point(i,j+1),point(i+1,j+1),point(i+1,j)],lit=(f,k)=>(1.66-.92*f)*(1-.2*Math.abs((k+.5)/cols*2-1))
      const tone=i%2?hue:0xffe2b8
      m.face(...q,0,tone,lit(i/rows,j),lit((i+1)/rows,j))
      m.face(q[1],q[0],q[3],q[2],0,tone,lit(i/rows,j)*.94,lit((i+1)/rows,j)*.94)
    }
    for(let i=0;i<=rows;i+=1){
      const a=point(i,0),b=point(i,cols)
      // The battens are as thin as the silk.
      twoSided(m,[[a[0]*1.03,a[1]-.05,a[2]+.03],[b[0]*1.03,b[1]-.05,b[2]+.03],[b[0]*1.03,b[1]+.03,b[2]+.03],[a[0]*1.03,a[1]+.03,a[2]+.03]],0x8d525a,1.2)
    }
    twoSided(m,[[0,base+h+.34,z],[0,base+h+.06,z],[0,base+h+.14,z-.82],[0,base+h+.24,z-.8]],0xf0647e,1.2)
  }
  sail(.95,1.3,3.7,1.5,0xffb07c);sail(-.9,1.35,2.75,1.15,0xffbd90)
  const part=m.flush('ship')
  return part.geometry
}
function balloonShape(){
  const store={coords:[],colors:[],uv:[],indices:[]},m=masonry(new T.Group(),null,0,store)
  // Panels of silk around a burner that glows up through the mouth.
  m.turn(0,0,0,[[.42,0,1.9],[1,.8,1.7],[1.8,2.05,1.36],[2.05,3.2,1.14],[1.7,4.45,.96],[.8,5.28,.88],[0,5.5,.86]],12,tile.dome,0xffffff,1.35,2)
  m.drum(0,-.06,0,.45,.09,8,0,brass,1.4)
  for(let i=0;i<4;i++){const a=(i+.5)*tau/4;m.drum(.36*Math.sin(a),-1.12,.36*Math.cos(a),.022,1.1,3,0,brass)}
  m.turn(0,-1.72,0,[[.36,0],[.47,.5],[.5,.56]],8,0,0x9a5a48,1.1)
  m.drum(0,-1.2,0,.53,.08,8,0,gold,1.4)
  m.turn(0,-.62,0,[[.05,0],[.13,.14],[0,.42]],5,0,0xfff0b8,2.8)
  for(let i=0;i<5;i++){const a=i*tau/5;m.turn(.53*Math.sin(a),-1.46,.53*Math.cos(a),[[.075,-.05],[0,.09]],4,0,cream,2.2)}
  return m.flush('balloon').geometry
}

// Closed courses in the open channels, surveyed clear of every quay, viaduct,
// rock and mooring: bearing, half its span, distance out, half its depth.
export const lanes=[
  [260,33,90,5.5,2,1],[304,36,74,6,1,1],[38,24,131,7,2,1],[349,20,128,4,1,1],[116,18,131,7,1,1],[228,36,74,4,1,1],[248,24,104,4,1,1],
  [28,18,71,4,2,.52],[140,9,74,4,2,.5],[100,6,71,4,1,.46],[204,9,134,4,1,.62],[220,6,134,4,1,.62]
]
const course=(lane,f,to)=>{
  const bearing=lane[0],wide=lane[1],out=lane[2],deep=lane[3]
  const a=(bearing+wide*Math.sin(f))*Math.PI/180,r=out+deep*Math.cos(f)
  const x=globe.x+r*Math.sin(a),z=globe.z+r*Math.cos(a)
  return to.set(x,seaLevel(x,z),z)
}
export function fleet(){
  const rnd=random(30871),ships=[]
  for(const lane of lanes){
    // Whoever shares a course sails it the same way round, evenly spaced.
    const start=rnd(),way=rnd()<.5?-1:1,size=lane[5],speed=size<.8?.95:1.35
    for(let i=0;i<lane[4];i++)ships.push({lane,size,phase:tau*(i/lane[4]+start),way,
      // Most of a lap is spent on its long sides, at walking pace.
      rate:speed/(lane[1]*Math.PI/180*lane[2]),seed:rnd()*40})
  }
  return ships
}
export const sailing=(ship,t,to)=>course(ship.lane,ship.phase+ship.way*ship.rate*t,to)

// Half of the horizon is always behind the camera. A wide cone, so that
// nothing can be caught appearing at the edge of a broad screen.
function ahead(p,camera){
  if(!camera)return true
  const e=camera.matrixWorld.elements,x=p.x-e[12],y=p.y-e[13],z=p.z-e[14]
  return -(x*e[8]+y*e[9]+z*e[10])>.2*Math.sqrt(x*x+y*y+z*z)-9
}
const hues=[0xffffff,0xffe3ee,0xe6f4ff,0xfff0d2]
// The bow of a skiff that passes close to a quay cuts real waves into the
// lake. One every few feet joins up into a wake.
export const cutwater={range:44,every:1.1}
function shipping(group,updates){
  const ships=fleet(),hulls=new T.InstancedMesh(shipShape(),horizonMaterial(),ships.length)
  const p=v(),q=v(),pose=new T.Object3D()
  hulls.name='Horizon · sails';hulls.frustumCulled=false
  ships.forEach((ship,i)=>hulls.setColorAt(i,ship.silk=rgb(hues[i%4])))
  // The wake and the lamplight on the water are one long card behind each.
  const card=new T.PlaneGeometry(1,1,1,8).rotateX(-Math.PI/2)
  const wakes=new T.InstancedMesh(card,new T.ShaderMaterial({
    uniforms:{clock},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 at; varying float far; varying float lot;
      void main(){
        at=vec2(position.x*2.,.5-position.z);
        vec4 view=modelViewMatrix*instanceMatrix*vec4(position,1.);
        far=exp(-pow(length(view.xyz)*.0073,2.));lot=instanceMatrix[3].x;
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`uniform float clock; varying vec2 at; varying float far; varying float lot;
      void main(){
        float k=at.y,x=abs(at.x);
        float vee=(x-.12-.7*k)*9.,core=(k-.28)*5.2;
        float arm=exp(-vee*vee)*(1.-k)*(1.-k)*smoothstep(.2,.36,k);
        float churn=exp(-x*x*60.)*smoothstep(.3,.42,k)*pow(max(0.,1.-k),3.);
        float lap=.6+.4*sin(k*58.-clock*2.6+x*5.+lot);
        float glow=exp(-core*core-x*x*7.)*(.6+.4*sin(k*92.+clock*1.7+x*13.));
        vec3 c=vec3(.5,.62,.8)*(arm*.6+churn*.5)*lap+vec3(1.,.5,.2)*glow*.62;
        gl_FragColor=vec4(c*far,1.);
        #include <colorspace_fragment>
      }`
  }),ships.length)
  wakes.name='Horizon · wakes';wakes.frustumCulled=false;wakes.renderOrder=11
  group.add(hulls,wakes)
  updates.push((t,camera)=>{
    let n=0
    ships.forEach((ship,i)=>{
      sailing(ship,t,p)
      if(!ahead(p,camera))return
      sailing(ship,t+.8,q)
      const yaw=Math.atan2(q.x-p.x,q.z-p.z),swell=t*.8+ship.seed,s=ship.size
      // The sea falls away with distance, so a ship stands square to it.
      const out=flat(p,globe)-globe.coast,slope=Math.max(0,out)/globe.radius
      pose.position.set(p.x,p.y+.07*Math.sin(swell)*s-.12*s,p.z)
      pose.rotation.set(.045*Math.sin(swell*1.1+1),yaw,.05*Math.sin(swell*.8)+.035,'YXZ')
      pose.scale.setScalar(s*1.16);pose.updateMatrix();hulls.setMatrixAt(n,pose.matrix);hulls.setColorAt(n,ship.silk)
      const beat=Math.floor(t/cutwater.every+ship.seed)
      if(beat!==ship.beat&&camera&&p.distanceToSquared(camera.position)<cutwater.range**2)
        group.parent?.userData.ripple?.(p.x+Math.sin(yaw)*2.1*s,p.z+Math.cos(yaw)*2.1*s,.8+s)
      ship.beat=beat
      pose.position.set(p.x-Math.sin(yaw)*3.4*s,p.y+.1,p.z-Math.cos(yaw)*3.4*s)
      const radial=Math.atan2(p.x-globe.x,p.z-globe.z)
      pose.rotation.set(slope*Math.cos(radial-yaw),yaw,-slope*Math.sin(radial-yaw),'YXZ')
      pose.scale.set(6.4*s,1,15*s);pose.updateMatrix();wakes.setMatrixAt(n++,pose.matrix)
    })
    hulls.count=wakes.count=n;hulls.visible=wakes.visible=n>0
    hulls.instanceMatrix.needsUpdate=hulls.instanceColor.needsUpdate=wakes.instanceMatrix.needsUpdate=true
  })
}

// Balloons keep above the airship lanes and sway about a mooring of air.
export const moorings=[[252,112,39],[284,126,42],[322,118,40],[12,124,41],[62,138,43],[206,140,42]]
function balloons(group,updates){
  const most=moorings.length,silk=new T.InstancedMesh(balloonShape(),horizonMaterial(),most),pose=new T.Object3D()
  silk.name='Horizon · balloons';silk.frustumCulled=false
  const tints=moorings.map((_,i)=>rgb([0xffc4d6,0xfff0c8,0xc4f0ec,0xffd0a6,0xdcd0ff][i%5]))
  tints.forEach((c,i)=>silk.setColorAt(i,c))
  group.add(silk)
  updates.push((t,camera)=>{
    let n=0
    moorings.forEach(([bearing,out,high],i)=>{
      const a=(bearing+9*Math.sin(t*.011+i*2.1))*Math.PI/180,r=out+6*Math.cos(t*.014+i)
      pose.position.set(globe.x+r*Math.sin(a),high+1.5*Math.sin(t*.11+i*1.7),globe.z+r*Math.cos(a))
      if(!ahead(pose.position,camera))return
      pose.rotation.set(.035*Math.sin(t*.4+i),t*.04+i,.04*Math.sin(t*.31+i*2))
      pose.scale.setScalar(1.05+.12*(i%3));pose.updateMatrix();silk.setMatrixAt(n,pose.matrix);silk.setColorAt(n++,tints[i])
    })
    silk.count=n;silk.visible=n>0
    silk.instanceMatrix.needsUpdate=silk.instanceColor.needsUpdate=true
  })
}

// ---- Fireworks -------------------------------------------------------------
// Three shells to a show, half a minute or more apart. Each climbs on a thread
// of sparks, opens without a flash and hangs a long time as it falls. The whole
// show is worked out from the time, so it needs no memory of its own.
export const shows={every:47,lasts:13}
function fireworks(group,updates,towns){
  const rnd=random(66103),shells=3,each=130,count=shells*each
  const seed=new Float32Array(count*3),kind=new Float32Array(count*2)
  for(let i=0;i<count;i++){
    // Even points on a sphere, so that a burst is round from every side.
    const k=i%each,y=1-2*(k+.5)/each,a=k*2.399963+Math.floor(i/each),r=Math.sqrt(1-y*y)
    seed.set([r*Math.sin(a),y,r*Math.cos(a)],i*3)
    kind.set([Math.floor(i/each),rnd()],i*2)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(seed,3))
  g.setAttribute('kind',new T.BufferAttribute(kind,2))
  const age={value:0},site={value:v()},show={value:0},power={value:1}
  const sky=new T.Points(g,new T.ShaderMaterial({
    uniforms:{age,site,show,power,pointScale},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`uniform float age,show,power,pointScale; uniform vec3 site; attribute vec2 kind; varying vec4 glow;
      float lot(float n){return fract(sin(n*127.1+show*311.7)*43758.55);}
      void main(){
        float shell=kind.x,start=shell*2.7+.5*lot(shell),t=age-start;
        vec3 fuse=site+vec3((lot(shell+3.)-.5)*16.,20.+9.*lot(shell+7.),(lot(shell+5.)-.5)*16.);
        float climb=2.1,late=.012*kind.y*60.;
        vec3 p;float life;
        if(t<climb){
          // A few sparks trail behind the rising shell. The others wait.
          float k=clamp((t-late)/climb,0.,1.);
          p=mix(site,fuse,1.-(1.-k)*(1.-k));
          life=step(kind.y,.16)*smoothstep(0.,.1,k)*.7*(1.-smoothstep(.8,1.,t/climb));
        }else{
          float q=t-climb,size=6.5+3.5*lot(shell+11.);
          float open=1.-exp(-1.9*q);
          p=fuse+position*size*open*(.82+.3*kind.y)-vec3(0.,.42*q*q+.3*q,0.);
          life=smoothstep(0.,.28,q)*pow(max(0.,1.-q/(4.4+1.6*kind.y)),1.5)*(.72+.28*sin(q*7.+kind.y*50.));
        }
        vec4 view=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*view;
        gl_PointSize=pointScale*clamp(620./max(1.,-view.z),1.6,9.)*(.7+.6*kind.y);
        float hue=lot(shell+17.);
        vec3 c=hue<.34?vec3(1.,.62,.3):hue<.67?vec3(1.,.45,.68):vec3(.45,.85,1.);
        glow=vec4(mix(c,vec3(1.,.9,.7),.5*exp(-1.4*max(0.,t-climb))),life*.8*power);
      }`,
    fragmentShader:`varying vec4 glow;
      void main(){
        float r=length(gl_PointCoord-.5)*2.;
        gl_FragColor=vec4(glow.rgb,glow.a*max(0.,1.-r)*max(0.,1.-r));
        #include <colorspace_fragment>
      }`
  }))
  sky.name='Horizon · fireworks';sky.frustumCulled=false;sky.visible=false
  group.add(sky)
  updates.push(t=>{
    // A calm show opens and falls at half the pace, in softer colours.
    const mild=calm(),n=Math.floor(t/shows.every),into=(t-n*shows.every)*(mild?.5:1)
    sky.visible=n>0&&into<shows.lasts
    if(!sky.visible)return
    const town=towns[(n*5+2)%towns.length]
    site.value.set(town.x,town.y+4,town.z);age.value=into;show.value=n%97;power.value=mild?.55:1
  })
}

export function horizonLife(group,updates,towns){
  updates.push(t=>clock.value=t%6283.2)
  shipping(group,updates);balloons(group,updates);fireworks(group,updates,towns)
}
