import * as T from 'three'
import {fixed} from './rendering.js'
import {tau,v} from './motion.js'
import {foundry,castMetal,cogOutline,placed,strut,matte,polished,patina,lampLit,engine} from './clockwork.js'
import {turned} from './turnery.js'

const gold=0xf0b45c,ivory=0xffe5ae,copper=0xb5623a,half=Math.PI/2
// Below the dials runs a toothed track. A fox of polished brass has chased
// a little moon around it since the clock was built, and on every hour they
// go once round the tower while twelve chimes answer them. While the minute
// is missing they can only rock where they were left.
export const track={r:3.56,y:5.93}
const run=.27,first=.03,apart=.018

// Everything the figures do follows from the minute hand. `minute` is its
// angle, which grows by one turn an hour.
export function paradeAt(minute,working,out){
  const hours=minute/tau,whole=Math.floor(hours),f=hours-whole
  out.lap=working?T.MathUtils.smootherstep(f,0,run):0
  out.march=(working?out.lap:0)*tau
  // The moon draws ahead as they set off and lets the fox come near again
  // just before the end. It has never once been caught.
  const chase=working?Math.sin(Math.PI*Math.min(1,f/run)):0
  out.lead=.44+.3*chase*(1-.6*chase*T.MathUtils.smoothstep(f,run*.55,run*.95))
  out.pace=working&&f<run?chase:0
  out.ring=working?(f-first)/apart:-1
  return out
}

function fox(cast){
  // The figures face along +X, the way they run, on the outside of the ring.
  const part=(shape,tint,grade,limb,...at)=>cast.limb(cast.add(shape,tint,grade,placed(...at)),limb)
  const rust=0xd9702f,cream=0xffdba6
  part(new T.IcosahedronGeometry(1,1),rust,polished,1,-.02,.5,0,0,.36,.17,.15,0,.12)
  part(new T.IcosahedronGeometry(1,1),cream,polished,1,.13,.45,0,0,.2,.13,.12)
  part(new T.ConeGeometry(.13,.3,6).rotateZ(-half),rust,polished,1,.47,.66,0,0,1,1,.85)
  part(new T.IcosahedronGeometry(1,1),rust,polished,1,.37,.67,0,0,.13,.13,.13)
  part(new T.ConeGeometry(.075,.16,5).rotateZ(-half),cream,polished,1,.5,.63,0)
  part(new T.OctahedronGeometry(1),0x331e39,matte,1,.625,.66,0,0,.025)
  for(const s of [-1,1]){
    part(new T.ConeGeometry(.05,.17,4),rust,polished,1,.33,.84,s*.075,0,1,1,.7,0,.12)
    part(new T.OctahedronGeometry(1),ivory,lampLit,1,.45,.71,s*.082,0,.02)
    for(const [x,limb] of [[.2,2],[-.24,3]])
      part(new T.CylinderGeometry(.04,.022,.38,5).translate(0,-.19,0),limb===2?0x7a3320:rust,polished,limb,x,.45,s*.08)
  }
  // The brush streams out behind in three swells, pale at the tip.
  for(const [x,y,r,l,tint] of [[-.42,.57,.085,.17,rust],[-.6,.64,.12,.2,rust],[-.8,.7,.085,.17,cream]])
    part(new T.IcosahedronGeometry(1,1),tint,polished,4,x,y,0,0,l,r,r,0,-.3)
}
function moon(cast){
  const arc=new T.Shape()
  arc.absarc(0,0,.34,-half*1.15,half*1.15,false)
  arc.absarc(.13*-1,0,.29,half*1.02,-half*1.02,true)
  const crescent=new T.ExtrudeGeometry(arc,{depth:.11,curveSegments:9,bevelThickness:.02,bevelSize:.02,bevelSegments:1}).translate(-.05,0,-.055)
  cast.limb(cast.add(crescent,0xffe2a0,lampLit,placed(0,.62,0,0,1,1,1,0,.16)),5)
  for(const s of [-1,1])cast.limb(cast.add(new T.OctahedronGeometry(1),0x4a2a48,matte,placed(.17,.68,s*.082,0,.028,.034,.014)),5)
  cast.limb(cast.add(new T.CylinderGeometry(.014,.014,.34,4),gold,polished,placed(.02,.16,0)),5)
  // Three stars trail from it on a wire, just out of the fox's reach.
  for(const [x,y,s] of [[-.32,.5,.07],[-.5,.62,.052],[-.64,.52,.04]])
    cast.limb(cast.add(new T.OctahedronGeometry(1),0xffefb8,lampLit,placed(x,y,0,0,s*.6,s*1.3,s*.6)),5)
}

export function parade(main,{x,y,z}){
  const cast=foundry(),at=(a,r,h)=>[r*Math.sin(a),h,r*Math.cos(a)]
  // The track is a brass ring with teeth on its edge, let into the shaft by
  // eight curved brackets.
  const ring=cogOutline(60,track.r+.24,.12),bore=new T.Path()
  bore.absarc(0,0,track.r-.26,0,tau,true);ring.holes.push(bore)
  cast.add(new T.ExtrudeGeometry(ring,{depth:.09,curveSegments:36,bevelEnabled:false}).rotateX(half),gold,polished,placed(0,track.y+.045,0))
  cast.add(turned([[-.05,track.r-.3,0xffffff],[.07,track.r-.3,0xffffff],[.07,track.r-.24]],36),copper,patina,placed(0,track.y,0))
  cast.add(turned([[-.2,track.r+.1,0xffffff],[-.05,track.r+.14]],36),0x187678,matte,placed(0,track.y,0))
  for(let i=0;i<8;i++){
    const a=(i+.5)*tau/8,s=Math.abs(Math.sin(a)),c=Math.abs(Math.cos(a)),square=Math.min(2.2/Math.max(s,c),2.45)
    cast.add(new T.BoxGeometry(1,1,1),gold,polished,strut(at(a,1.7,track.y-1.05),at(a,track.r-.05,track.y-.08),.09,.11))
    cast.add(new T.BoxGeometry(1,1,1),copper,patina,strut(at(a,square-.6,track.y-.12),at(a,track.r-.1,track.y-.08),.1,.09))
    cast.add(new T.OctahedronGeometry(1),ivory,lampLit,placed(...at(a,track.r+.02,track.y-.24),0,.05,.12,.05))
  }
  // Twelve tubes hang from the track, longer from hour to hour.
  for(let i=0;i<12;i++){
    const a=(i+.5)*tau/12+.02,l=.62+.055*i,[u,,w]=at(a,track.r-.12,0)
    const hang=(shape,tint,grade,h)=>cast.limb(cast.add(shape,tint,grade,placed(u,h,w)),10+i)
    hang(new T.CylinderGeometry(.052,.052,l,7),0xd99a4a,polished,track.y-.26-l/2)
    hang(new T.TorusGeometry(.053,.014,3,7).rotateX(half),copper,patina,track.y-.3)
    hang(new T.OctahedronGeometry(.07),gold,polished,track.y-.33-l)
    cast.limb(cast.add(new T.CylinderGeometry(.01,.01,.26,3),0x57332c,matte,placed(u,track.y-.13,w)),0)
  }
  // The escapement: a pair of pallets that lets one tooth by at each beat,
  // over the great wheel on either working face.
  for(const s of [-1,1]){
    const anchor=new T.Shape([[-.62,-.44],[-.5,-.5],[-.42,-.2],[-.16,-.02],[0,.02],[.16,-.02],[.42,-.2],[.5,-.5],[.62,-.44],[.56,-.08],[.24,.16],[.09,.24],[0,.3],[-.09,.24],[-.24,.16],[-.56,-.08]].map(q=>new T.Vector2(...q)))
    const pallets=new T.ExtrudeGeometry(anchor,{depth:.08,bevelEnabled:false}).translate(0,0,-.04).scale(1.12,1,1)
    // Mirrored on the far side, so both rock as one shaft would turn them.
    cast.limb(cast.add(pallets,0xd4dbe4,polished,new T.Matrix4().makeRotationY(half).setPosition(s*1.97,5.52,0)),6)
    cast.limb(cast.add(new T.CylinderGeometry(.09,.09,.16,8).rotateZ(half),gold,polished,placed(s*2.04,5.52,0)),6)
    cast.limb(cast.add(new T.OctahedronGeometry(1),0xd2443c,lampLit,placed(s*2.14,5.52,0,0,.03,.05,.05)),6)
    cast.add(new T.CylinderGeometry(.05,.05,.5,6).rotateZ(half),copper,patina,placed(s*1.8,5.52,0))
    // Behind the bright pair stands a ring gear that has gone green.
    const rim=cogOutline(36,1.44,.14),eye=new T.Path()
    eye.absarc(0,0,1.18,0,tau,true);rim.holes.push(eye)
    cast.limb(cast.add(new T.ExtrudeGeometry(rim,{depth:.07,curveSegments:20,bevelEnabled:false}).translate(0,0,-.035).rotateY(half),0x9a6a44,patina,placed(s*1.76,3.52,0)),7)
    for(let i=0;i<5;i++)
      cast.limb(cast.add(new T.BoxGeometry(.05,1.02,.07).translate(0,.7,0).rotateX(i*tau/5),0x9a6a44,patina,placed(s*1.76,3.52,0)),7)
  }
  fox(cast);moon(cast)
  const g=cast.shape(),m=new T.MeshStandardMaterial({vertexColors:true,roughness:.74,metalness:.04})
  const uniforms={paces:{value:new T.Vector4()},rocker:{value:0},ringing:{value:-1},gallop:{value:0},engine}
  m.onBeforeCompile=shader=>{
    castMetal(shader)
    Object.assign(shader.uniforms,uniforms)
    shader.vertexShader=`attribute float limb; uniform vec4 paces; uniform float rocker,ringing,gallop,engine; varying float struck;
      vec2 swing(vec2 p,float a){float c=cos(a),s=sin(a);return vec2(c*p.x-s*p.y,s*p.x+c*p.y);}
      vec3 pose(vec3 p,float place){
        if(limb<.5)return p;
        if(limb<5.5){
          // Legs reach and gather in turn, and the body rides over them.
          if(limb>1.5&&limb<3.5){
            vec2 hip=vec2(limb<2.5?.2:-.24,.45)*place;
            p.xy=hip+swing(p.xy-hip,.75*paces.z*sin(gallop+(limb<2.5?0.:2.3))+.12*(1.-paces.z)*(limb<2.5?1.:-1.));
          }
          if(limb>3.5&&limb<4.5){
            vec2 root=vec2(-.3,.52)*place;
            p.xy=root+swing(p.xy-root,.22*sin(gallop-1.2)*paces.z+.1*sin(gallop*.2)-.25*(1.-paces.z));
          }
          bool isMoon=limb>4.5;
          p*=isMoon?1.12:1.26;
          float lope=isMoon?.05*sin(gallop*.5+1.):.09*paces.z*max(0.,sin(gallop+.7)),pitch=isMoon?.09*sin(gallop*.5):.13*paces.z*cos(gallop+.7);
          p.xy=swing(p.xy,pitch)+vec2(0.,lope*place);
          // Set out along the ring. Local +X runs with the clock.
          p.y+=${(track.y+.05).toFixed(3)}*place;
          p.z+=${(track.r+.02).toFixed(3)}*place;
          float a=-paces.x-(isMoon?paces.y:0.);
          p.xz=swing(p.xz,a);
          return p;
        }
        if(limb<6.5){
          p.y-=5.52*place;p.zy=swing(p.zy,rocker);p.y+=5.52*place;
          return p;
        }
        if(limb<7.5){
          p.y-=3.52*place;p.zy=swing(p.zy,-engine*.42);p.y+=3.52*place;
          return p;
        }
        return p;
      }
    `+shader.vertexShader
      .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nobjectNormal=pose(objectNormal,0.);')
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        transformed=pose(transformed,1.);
        // A chime swells as it is struck and dies away over some seconds.
        struck=0.;
        if(limb>9.5&&ringing>=0.){
          float since=ringing-(limb-10.);
          struck=smoothstep(0.,.5,since)*exp(-.42*max(0.,since-.5));
        }
      `)
    shader.fragmentShader='varying float struck;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      outgoingLight+=struck*vec3(1.15,.62,.2)*(.4+.6*diffuseColor.rgb);
      #include <opaque_fragment>`)
  }
  const mesh=new T.Mesh(g,m)
  mesh.name='Brasswick · Fox and moon';mesh.receiveShadow=true
  mesh.position.set(x,y,z)
  g.boundingSphere=new T.Sphere(v(0,4.9,0),4.6)
  main.add(fixed(mesh))
  const state={lap:0,march:0,lead:0,pace:0,ring:-1}
  let last=0,feet=0
  return (t,minute,working,travel)=>{
    const dt=Math.min(.1,Math.max(0,t-last));last=t
    paradeAt(minute,working,state)
    // Stuck at five to, the pair tug at the same spot on the ring.
    const tug=working?0:.05*Math.sin(t*1.9)
    uniforms.paces.value.set(state.march+tug,state.lead,state.pace,0)
    feet+=dt*(2.4+9.5*state.pace)
    uniforms.gallop.value=feet%(tau*10)
    uniforms.ringing.value=state.ring
    engine.value=travel
    // Two beats a second and a quarter: rest on one pallet, then the other.
    const beat=Math.sin(t*2.47)
    uniforms.rocker.value=.105*Math.sign(beat)*Math.min(1,Math.abs(beat)*3.2)*(working?1:.35)
  }
}
