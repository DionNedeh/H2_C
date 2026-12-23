import * as T from 'three'
import {mesh,texture,random} from './art.js'
import {tau} from './motion.js'
import {luminousMap} from './lamplight.js'
import {film} from './nacre.js'

// Both distances are negative inside a cut. The fine wire sits beside a
// half-round strip of metal, both let into the same dark channel. The
// plaza drawings extend these distances before the surface is shaded.
export function inlaidStone(shader){
  shader.fragmentShader=`
    vec2 roadInlay(float d){
      float metal=min(abs(d+.13)-.027,abs(d+.218)-.011);
      return vec2(metal,abs(d+.167)-.093);
    }
  `+shader.fragmentShader.replace('#include <color_fragment>',`
    // Filter the colour at screen resolution, keeping a separate, smooth
    // height profile for the normal. A polished strip spans slate joints.
    float feather=clamp(.55*fwidth(cuts.x),.009,.14);
    float foil=1.-smoothstep(-feather,feather,cuts.x);
    float seat=1.-smoothstep(-.02-feather,.02+feather,cuts.y);
    float relief=.23*(1.-smoothstep(-.019,.014,cuts.x))-.087*(1.-smoothstep(-.02,.02,cuts.y));
    diffuseColor.rgb=mix(diffuseColor.rgb*(1.-.57*seat),alloy,foil);
    totalEmissiveRadiance+=alloy*foil*gleam;
    #include <color_fragment>
  `)
}

// Repeated enamel motifs on the three shores. All sizes read the same
// annulus of the atlas so the hairlines stay registered with the metal lip.
const designs=[
  ['#392651','#ad60b3','#593e91','#ffd2aa',10],
  ['#402642','#d25b33','#166474','#ffdc8b',12],
  ['#172e60','#55babd','#7653af','#afffed',18]
]
const jewels=[]
function gilding(region){
  if(jewels[region])return jewels[region]
  const [ink,light,shade,rim,count]=designs[region],rnd=random(870+region)
  const map=texture(768,(c,n)=>{
    c.translate(n/2,n/2)
    const grad=c.createRadialGradient(0,0,228,0,0,384)
    for(const [at,hue] of [[0,ink],[.33,shade],[.5,light],[.7,shade],[1,ink]])grad.addColorStop(at,hue)
    c.fillStyle=grad;c.fillRect(-384,-384,n,n)
    // The ground is engine-turned. Fine waves cross under the clear enamel
    // and catch the light in small lozenges.
    c.lineWidth=1.1
    for(let i=0;i<14;i++)for(const s of [-1,1]){
      c.beginPath()
      for(let j=0;j<=240;j++){
        const a=j*tau/240,r=242+9.2*i+4.6*s*Math.sin(a*count*3)
        c.lineTo(r*Math.cos(a),r*Math.sin(a))
      }
      c.strokeStyle=s>0?'#fff3d01f':'#150a2e38';c.stroke()
    }
    const ring=(x,y,r,tint,w)=>{
      c.beginPath();c.arc(x,y,r,0,tau);c.strokeStyle=tint;c.lineWidth=w;c.stroke()
    }
    for(let i=0;i<count;i++){
      c.save();c.rotate(i*tau/count)
      const w=378/count
      for(const side of [-1,1]){
        c.save();c.scale(side,1)
        // A three-lobed iris, a clockwork sun or the ribs of a scallop.
        for(let k=0;k<3;k++){
          c.beginPath();c.moveTo(0,-252)
          c.bezierCurveTo(w*(.4+k),-274,w*(.6+k),-313,w*(.34+k*.83),-356+k*9)
          c.bezierCurveTo(w*(.11+k*.38),-328,0,-302,0,-252)
          // Each petal is laid in thin washes, palest where it opens.
          const wash=c.createLinearGradient(0,-252,w*.5,-356)
          wash.addColorStop(0,ink);wash.addColorStop(.38,k%2?shade:light);wash.addColorStop(1,region===2?(k%2?'#c9a4ee':'#ffd3df'):light)
          c.fillStyle=wash;c.fill()
          c.strokeStyle=ink;c.lineWidth=5;c.stroke()
          c.strokeStyle=rim;c.lineWidth=1.7;c.stroke()
          c.beginPath();c.moveTo(w*.06,-262);c.quadraticCurveTo(w*(.34+k*.3),-300,w*(.3+k*.5),-338+k*6)
          c.strokeStyle='#fff6df66';c.lineWidth=1.3;c.stroke()
        }
        c.restore()
      }
      if(region===1)for(let k=0;k<12;k++){
        c.save();c.translate(0,-302);c.rotate(k*tau/12)
        c.fillStyle=rim;c.fillRect(-3,-27,6,10);c.restore()
      }
      ring(0,-302,19,ink,10);ring(0,-302,19,rim,3)
      c.beginPath()
      for(let j=0;j<8;j++){
        const a=j*tau/8,r=j%2?4:15
        c.lineTo(r*Math.cos(a),-302+r*Math.sin(a))
      }
      c.fillStyle='#ffe8bf';c.closePath();c.fill()
      if(region===2)for(const [r,x,y,tint] of [[11,0,0,'#c8a7dd'],[9.6,-.6,-.6,'#f1dcf0'],[6,-2,-2.4,'#fff6ee'],[2.2,-4,-4.6,'#ffffff']]){
        c.beginPath();c.arc(x,-302+y,r,0,tau);c.fillStyle=tint;c.fill()
      }
      for(let j=0;j<6;j++){
        c.rotate(tau/count/6)
        c.fillStyle=j===5?rim:'#e69a63'
        c.fillRect(-1.6,-377,3.2,j===5?15:7)
      }
      c.restore()
    }
    for(const r of [237,245,361,365,379])ring(0,0,r,rim,r===361?4:2)
    for(let i=0;i<6400;i++){
      c.fillStyle=i%2?'#fff2bf23':'#200c3923'
      c.fillRect(n*(rnd()-.5),n*(rnd()-.5),.7+rnd()*2,1.3)
    }
  })
  map.anisotropy=4
  const material=new T.MeshStandardMaterial({map,side:T.DoubleSide,roughness:.34,metalness:.32,
    emissiveMap:map,emissive:0xb9b1b9})
  // On the pearl shore the enamel is shell, and turns colour with the view.
  material.onBeforeCompile=region===2?shader=>{
    luminousMap(shader)
    shader.fragmentShader=film+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float facing=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
      vec3 sheen=nacreFilm(facing,1.7+.5*diffuseColor.g);
      outgoingLight*=.62+.68*sheen;
      outgoingLight+=diffuseColor.rgb*sheen*.42*pow(1.-facing,1.5);
      #include <opaque_fragment>`)
  }:luminousMap
  return jewels[region]=material
}

// Roll the rims over the concentric gold lines on the enamel. Scale only
// the radius so even the large pavilion soffits clear their backing plates.
let bezel
function rolledRims(){
  const profile=[[.61,0],[.618,.004],[.636,.004],[.65,0],[.93,0],[.948,.004],[.985,.004],[1,0]]
  const segments=96,g=new T.RingGeometry(.61,1,segments,profile.length-1)
  const {position,uv}=g.attributes
  for(const [j,[radius,lift]] of profile.entries())for(let i=0;i<=segments;i++){
    const a=tau*i/segments,x=radius*Math.cos(a),y=radius*Math.sin(a)
    const k=j*(segments+1)+i
    position.setXYZ(k,x,y,lift)
    uv.setXY(k,.5+x*.5,.5+y*.5)
  }
  g.computeVertexNormals()
  return g
}

export function medallion(parent,region,x,y,z,r){
  bezel??=rolledRims()
  const ring=mesh(parent,bezel,gilding(region),x,y,z,r,r,1)
  ring.rotation.x=-Math.PI/2
  ring.receiveShadow=true
  return ring
}
