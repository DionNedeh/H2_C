import * as T from 'three'
import {random,geo} from './art.js'
import {tide,shore} from './land.js'
import {globe,seaLevel} from './world.js'
import {weather} from './noise.js'
import {tau} from './motion.js'

// Flat, worn stepping stones just above the tide. The same contact ring
// follows the turned edges of the slabs and the reefs along the coast.
function slab(){
  const rings=[[.981,-1],[1,-.347],[.886,-.047],[.724,.054],[.053,.147]]
  const p=[],indices=[]
  for(let i=0;i<14;i++){
    const a=tau*i/14,r=.954+.076*Math.sin(2*a)+.049*Math.cos(5*a)
    for(const [w,h] of rings)p.push(Math.cos(a)*w*r,h+.046*Math.sin(3*a),Math.sin(a)*w*r)
    const base=i*rings.length,next=(i+1)%14*rings.length
    for(let j=1;j<rings.length;j++){
      const u=base+j,n=next+j
      indices.push(u-1,u,n-1,n-1,u,n)
    }
  }
  for(let j=1;j<13;j++)indices.push(4,(j+2)*5-1,(j+1)*5-1)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setIndex(indices);g.computeVertexNormals()
  return g
}
export function tidepools({scene,put,glow}){
  geo.ford??=slab()
  const rnd=random(31411),rings=[],clock={value:0}
  function ford(x,z,angle,i){
    const w=.62+.1*rnd(),d=.53+.06*rnd()
    const color=[0x8c7893,0x746781,0x6a677f,0x867694][i%4]
    put('ford',color,x,tide+.061,z,w,.223,d,0,angle)
    rings.push([x,z,w,d,angle])
    if(i%4===0){
      // Seat the brass below even the low side of the uneven stone.
      put('giltPost',0xce9466,x,tide+.085,z,.153,.05,.153)
      put('enamel',0x29425e,x,tide+.111,z,.127,.011,.127)
      put('gem',0xffd995,x,tide+.124,z,.041,.016,.119,0,angle,0,true)
      put('gem',0xffcd77,x,tide+.126,z,.096,.016,.033,0,angle,0,true)
      for(let j=0;j<4;j++){
        const a=angle+(j+.5)*tau/4
        put('gem',0xffe7bd,x+.088*Math.sin(a),tide+.118,z+.088*Math.cos(a),.012,.009,.019,0,a,0,true)
      }
    }
  }
  // Broken skerries stand beyond the wading limit, below the harbors.
  // Preserve the open path to the sunset and the walking inn's berths.
  for(let i=0;i<32;i++){
    const a=(i+.57*rnd())*tau/32
    const dx=Math.sin(a),dz=Math.cos(a)
    if(dx<-.59&&dz<.31&&dz>-.61)continue
    const spread=2.2+rnd()*3.3,d=61.7+2.87*rnd()
    const h=.321+1.27*rnd()
    for(let j=0;j<10;j++){
      const lateral=spread*(rnd()-.5)*2.6
      const x=globe.x+dx*(d+2*rnd())+dz*lateral
      const z=globe.z+dz*(d+2*rnd())-dx*lateral
      if(shore(x,z)<1.047)continue
      const y=seaLevel(x,z),r=.451+1.87*rnd(),height=h*(.261+.66*rnd())*(1-.48*Math.abs(lateral/spread))
      put('rock',j%3?0x595679:0x344562,x,y-.111,z,r,height,r*.786,.1,a,.128)
      if(j%2===1)rings.push([x,z,r*.963,r*.797,a])
      if(height>.67){
        for(let k=0;k<5;k++){
          const f=k*2.4,dist=.19*r*k/5
          const xx=x+Math.sin(f)*dist,zz=z+Math.cos(f)*dist
          put('leaf',k%2?0x2b5865:0x336465,xx,y+height*.87,zz,.109,.337,.095,.79,f)
          if(k===1)glow('bud',0xffbca1,xx,y+height+.216,zz,.048,.093,.052)
        }
      }
    }
  }
  // Rim stones of a pond stand in still water at its own level.
  function ring(x,z,w,d,angle,level){
    rings.push([x,z,w,d,angle,level])
  }
  function build(){
    // The batch is sized here. A ring laid any later would never be drawn.
    Object.freeze(rings)
    const g=new T.PlaneGeometry(3.22,3.22)
    const m=new T.ShaderMaterial({
      uniforms:{clock,eddy:{value:weather()}},depthWrite:false,transparent:true,blending:T.AdditiveBlending,
      vertexShader:`
        varying vec2 xy;
        varying float seed;
        void main(){
          xy=position.xy;
          seed=instanceMatrix[3].x+instanceMatrix[3].z;
          gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec2 xy;
        varying float seed;
        uniform float clock;
        uniform sampler2D eddy;
        void main(){
          vec3 n=texture2D(eddy,xy*.23+seed*.01+clock*vec2(.006,.009)).rgb;
          float r=length(xy)+.115*(n.r-.5)+.032*(n.g-.5);
          float detail=1.-smoothstep(.012,.082,fwidth(r));
          float crest=mix(.246,pow(.5+.5*cos(r*42.-clock*3.1+seed),5.),detail);
          float foam=1.-smoothstep(.026,.21,abs(r-.961));
          float trail=(1.-smoothstep(.965,1.525,r))*smoothstep(.816,.939,r);
          float fringe=1.-smoothstep(.007,.047,abs(r-.992+.046*(n.b-.5)));
          float lace=fringe*detail*smoothstep(.19,.78,n.g);
          float alpha=(.15*foam+trail*(.219*crest+.046))*(.52+.94*n.b)+.31*lace;
          gl_FragColor=vec4(mix(vec3(.427,.701,.869),vec3(.86,.98,.98),lace),alpha);
          #include <colorspace_fragment>
        }`
    })
    const obj=new T.InstancedMesh(g,m,rings.length),tmp=new T.Object3D()
    const up=new T.Vector3(0,1,0),normal=new T.Vector3(),tilt=new T.Quaternion()
    rings.forEach(([x,z,w,h,angle,level],i)=>{
      tmp.position.set(x,(level??seaLevel(x,z))+.014,z)
      tmp.rotation.set(-Math.PI/2,angle,0,'YXZ')
      // Follow the tangent of the curved sea so the landward arc of a
      // large skerry's wake never disappears beneath the surface.
      const dx=x-globe.x,dz=z-globe.z,r=Math.hypot(dx,dz)
      if(r>globe.coast){
        const slope=(r-globe.coast)/(r*globe.radius)
        normal.set(dx*slope,1,dz*slope).normalize()
        tmp.quaternion.premultiply(tilt.setFromUnitVectors(up,normal))
      }
      tmp.scale.set(w,h,1);tmp.updateMatrix()
      obj.setMatrixAt(i,tmp.matrix)
    })
    scene.add(obj)
    return t=>clock.value=t
  }
  return {ford,ring,build}
}
