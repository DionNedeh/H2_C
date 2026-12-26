import * as T from 'three'
import {queueRig} from './rig-batches.js'
import {mesh,joint,lit,halo,sweep,tube,random,rgb} from './art.js'
import {latitudes,batchRig} from './groom.js'
import {v,tau} from './motion.js'
import {localLights} from './lamplight.js'
import {weather} from './noise.js'
import {spring,wander} from './springs.js'
import {meltable} from './presence.js'

const smooth=T.MathUtils.smoothstep,lerp=T.MathUtils.lerp
// Rounder than a bud and a third of an orb, for paws, muzzles and eyes that
// are only ever a few centimetres across. The band is a slim ring likewise.
export const knob=new T.SphereGeometry(1,14,10),band=new T.TorusGeometry(1,.05,6,24)
const palettes={
  hare:[0xead4de,0xfff2d8,0xf69cba,0xffcb78],
  mouse:[0x985037,0xffdcad,0xbd434b,0xffb843],
  moth:[0x61315b,0xffbc86,0xf87537,0xffcf5b],
  bell:[0x716bd4,0xcdfff4,0xe590ff,0x8afffb],
  ray:[0x3659ae,0xffecfc,0x8858d4,0x62fee7]
}

// Ears, feelers, wings and skirts bend along their length in the vertex
// shader, before their joint moves them. Such a surface is flagged in its u
// coordinate and measured from root to tip in v, the only two spare numbers
// that survive when a rig is packed. Below two a surface is stiff.
export const strand=2,sail=4,skirt=6,glass=8,trimming=10
export function flag(g,kind,seed=0){
  const {uv}=g.attributes
  for(let i=0;i<uv.count;i++)uv.setX(i,kind+Math.min(.99,Math.max(0,seed)))
  return g
}
// Every kind sits on a whole number, so the shader asks halfway between them:
// a value carried across a triangle can come out a hair too small.
// lean: sideways and backward pull at the tip, fold, length of a strand.
// beat: phase, strength, squeeze of the skirt, which way a wing faces.
// mood: light within the skin, kind of marking.
const soften=`#include <beginnormal_vertex>
  vec3 softened=position;
  fabric=vec4(uv.x,uv.y,0.,0.);
  rest=position;
  if(uv.x>7.5){
  }else if(uv.x>5.5){
    // A pulse runs up the bell from its hem, and the hem flicks last.
    float hem=1.-uv.y;
    float squeeze=beat.z*(.5-.5*cos(beat.x-1.7*hem))*hem*sqrt(hem);
    softened.xz*=1.-.34*squeeze;
    softened.y-=.09*squeeze*hem;
    softened.xz+=lean.xy*hem*hem*.5;
  }else if(uv.x>3.5){
    // A wave leaves the shoulder and grows toward the tip of the wing.
    float f=uv.y,across=beat.w>.5?position.y:position.z;
    float turn=beat.x-2.5*f+(beat.w>.5?1.6:-2.1)*across,reach=beat.w>.5?.66:.83;
    float lift=beat.y*f*f*sin(turn);
    float along=beat.y*(2.*f*sin(turn)-2.5*f*f*cos(turn))*sign(position.x)/reach;
    float chord=beat.y*f*f*cos(turn)*(beat.w>.5?1.6:-2.1);
    if(beat.w>.5){
      softened.z+=lift;
      objectNormal.xy-=objectNormal.z*vec2(along,chord);
    }else{
      softened.y+=lift;
      objectNormal.xz-=objectNormal.y*vec2(along,chord);
    }
  }else if(uv.x>1.5){
    float k=uv.y,seed=(uv.x-2.)*6.2832,side=uv.x>2.5?1.:-1.;
    vec2 pull=lean.xy*k*k;
    pull.x+=side*lean.z*k*k*k;
    pull+=beat.y*k*vec2(sin(beat.x-3.4*k+seed),cos(.83*beat.x-2.9*k+1.7*seed));
    softened.xz+=pull;
    // Leaning over never makes a strand longer.
    softened.y-=sign(position.y)*.5*dot(pull,pull)/max(.12,lean.w);
  }`
const varyings='varying vec4 fabric; varying vec3 rest;\n'
function supple(shader,u){
  Object.assign(shader.uniforms,u)
  shader.vertexShader='uniform vec4 lean,beat;\n'+varyings+shader.vertexShader
    .replace('#include <beginnormal_vertex>',soften)
    .replace('#include <begin_vertex>','#include <begin_vertex>\n  transformed=softened;')
}
// Markings are drawn per pixel on the wing's own plan, so an eyespot stays
// round and a vein stays thin however close the camera comes.
const markings=`#include <color_fragment>
  float coat=1.,glint=0.;
  vec3 ember=vec3(0.),lamp=vec3(0.);
  if(fabric.x>9.5)coat=.25;
  else if(fabric.x>7.5){lamp=diffuseColor.rgb;diffuseColor.rgb=vec3(0.);coat=0.;}
  else{
    vec3 bend=abs(normalize(cross(dFdx(rest),dFdy(rest))+vec3(1e-12)))+1e-4;
    float nap=mix(texture2D(pelt,rest.xy*vec2(2.7,.62)).r,texture2D(pelt,rest.zy*vec2(2.7,.62)).r,smoothstep(.4,.6,bend.x/(bend.x+bend.z)));
    float tuft=mix(texture2D(pelt,rest.xy*vec2(6.1,1.7)).r,texture2D(pelt,rest.zy*vec2(6.1,1.7)).r,smoothstep(.4,.6,bend.x/(bend.x+bend.z)));
    if(fabric.x>5.5){
      // Light gathers along the ribs of the bell and in beads at its hem.
      float a=atan(rest.x,rest.z),rib=pow(max(0.,.5+.5*cos(12.*a)),7.),hem=(fabric.y-.09)*17.;
      float drop=pow(max(0.,.5+.5*cos(24.*a)),6.)*exp(-hem*hem);
      float wave=pow(max(0.,.5+.5*cos(beat.x-1.7*(1.-fabric.y)-1.2)),5.);
      ember=shine*(rib*(.1+.34*wave)*(1.-.4*fabric.y)+1.1*drop+.16*wave*nap);
      diffuseColor.rgb*=.86+.28*nap;
    }else if(fabric.x>3.5&&motif<.5){
      // Sailfin and ribbon ray: a tide chart between dark ribs, with a
      // string of lamps that light in turn from the shoulder to the tip.
      float f=fabric.y,rib=sin(f*23.+rest.z*9.+2.*nap);
      diffuseColor.rgb*=.8+.26*nap+.1*rib;
      float edge=smoothstep(.0,.075,abs(rest.x)*.0+min(f,1.-f));
      float cell=fract(f*9.),lead=mix(.3,.035,f)-.48*f*f;
      float spot=length(vec2((cell-.5)*.1,rest.z-lead+.045));
      float bulb=(1.-smoothstep(.012,.02,spot));
      float turn=pow(max(0.,.5+.5*cos(beat.x*.5-floor(f*9.)*.72)),4.);
      vec2 chart=vec2(f*7.3,rest.z*8.+f*3.4);
      vec2 star=fract(chart)-.5;
      float mote=fract(sin(dot(floor(chart),vec2(12.99,78.23)))*4375.5);
      float speck=(1.-smoothstep(.03,.12,length(star+.3*(mote-.5))))*step(.52,mote);
      float line=1.-smoothstep(.0,.05,abs(rib-.97));
      ember=shine*(bulb*(.55+1.1*turn)+speck*(.35+.5*mote)+.12*line);
      coat=edge;
    }else if(fabric.x>3.5){
      // Cinder moth: last autumn's leaf, veined, scalloped and still warm.
      vec2 q=vec2(abs(rest.x)/.66,rest.y);
      vec2 d=(q-vec2(.655,.264))/vec2(.171,.11);
      float r=length(d),aa=max(fwidth(r),.02),a=atan(q.y+.06,q.x+.07);
      float vein=1.-smoothstep(.02,.05+fwidth(a)*2.,abs(fract(a*4.3+.05*sin(q.x*21.))-.5)*.4);
      float fork=1.-smoothstep(.02,.06,abs(fract(q.x*5.2+.7*sin(a*9.))-.5)*.5);
      diffuseColor.rgb*=.74+.5*nap;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.095,.021,.043),.62*vein+.2*fork);
      if(fabric.x>4.5){
        // The hind wing: one broad ember eye in a scalloped lobe.
        d=(vec2(abs(rest.x),rest.y)-vec2(.33,-.094))/.098;r=length(d);aa=max(fwidth(r),.02);
      }
      float hem=smoothstep(.86,.97,fabric.y+.03*cos(a*37.));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.93,.64,.31),.8*hem);
      float ring=1.-smoothstep(1.26-aa,1.26+aa,r);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.055,.012,.05),ring);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.47,.07),(1.-smoothstep(1.-aa,1.+aa,r)));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.045,.01,.06),(1.-smoothstep(.72-aa,.72+aa,r)));
      float heart=1.-smoothstep(.34-aa,.34+aa,length(d-vec2(-.13,.16)));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.87,.52),heart);
      float spark=smoothstep(.5,.85,nap)*(1.-ring);
      ember=vec3(1.,.36,.06)*(.5*spark*(.5+.5*sin(beat.x*.41+rest.y*19.+rest.x*7.))+.42*ring*step(.72,r)*step(r,1.)+.8*heart);
    }else{
      // Fur: broad soft clumps with fine strands drawn down their length.
      diffuseColor.rgb*=.72+.36*nap+.26*tuft;
      glint=smoothstep(.5,.8,tuft)*.05;
    }
  }`
const oneSided=T.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0','1.0')
export function skin(kind,accent,u,fibres=false){
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:fibres?.82:.62,side:T.DoubleSide})
  m.name=(fibres?'Guard hairs · ':'Coat · ')+kind
  // A clump seen from behind keeps the light of the skin it grows from.
  if(fibres)m.onBeforeCompile=shader=>{
    localLights(shader);supple(shader,u)
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',oneSided)
  }
  else m.onBeforeCompile=shader=>{
    localLights(shader)
    supple(shader,u)
    shader.fragmentShader='uniform sampler2D pelt; uniform vec4 beat; uniform vec3 shine; uniform float motif,mood;\n'+varyings+shader.fragmentShader
      .replace('#include <color_fragment>',markings)
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        totalEmissiveRadiance+=ember*(.62+.6*mood)+lamp;`)
      .replace('#include <opaque_fragment>',`
        // Light caught in the down along the outline, and a warm glow that
        // shows through thin ears and wings while the creature is content.
        float velvet=1.-abs(dot(normalize(vViewPosition),normal));
        outgoingLight+=(vec3(.22,.13,.39)+.16*mood*shine)*velvet*velvet*velvet*coat+glint*diffuseColor.rgb*3.;
        #include <opaque_fragment>`)
  }
  return meltable(m)
}

// Eyes, buttons and brass join the coat as well, each with its colour painted
// on, so that a whole animal is one draw and its down a second.
export function oneCloth(root,coat){
  root.traverse(o=>{
    const m=o.material
    if(!o.isMesh||m===coat||o.userData.fibres)return
    const g=o.geometry.clone(),n=g.attributes.position.count,{r,g:green,b}=m.color
    const color=new Float32Array(n*3)
    for(let i=0;i<color.length;i+=3){color[i]=r;color[i+1]=green;color[i+2]=b}
    g.setAttribute('color',new T.BufferAttribute(color,3))
    if(!g.index)g.setIndex(Array.from({length:n},(_,i)=>i))
    o.geometry=flag(g,m.isMeshBasicMaterial?glass:trimming)
    o.material=coat
  })
}

// Short, broad clumps rather than single hairs. They take the colour and the
// light of the skin beneath, so they break up its outline without speckling.
export function fluff(part,count,seed,flow,material){
  const rnd=random(seed),{position,normal,color,uv}=part.geometry.attributes,ids=part.geometry.index.array
  const at=v(),n=v(),d=v(),q=v(),side=v(),tip=v(),tint=v(),areas=new Float64Array(ids.length/3)
  const points=new Float32Array(count*9),directions=new Float32Array(count*9)
  const tints=new Float32Array(count*9),coords=new Float32Array(count*6)
  let area=0
  for(let i=0;i<ids.length;i+=3){
    at.fromBufferAttribute(position,ids[i])
    q.fromBufferAttribute(position,ids[i+1]).sub(at);d.fromBufferAttribute(position,ids[i+2]).sub(at)
    area+=q.cross(d).length()
    areas[i/3]=area
  }
  function mix(attr,out,i,a,b){
    out.fromBufferAttribute(attr,ids[i]).multiplyScalar(1-a-b)
      .addScaledVector(q.fromBufferAttribute(attr,ids[i+1]),a).addScaledVector(q.fromBufferAttribute(attr,ids[i+2]),b)
  }
  let face=0,used=0
  for(let k=0;k<count;k++){
    const w=(k+rnd())*area/count
    while(face<areas.length-1&&areas[face]<w)face++
    let a=rnd(),b=rnd()
    if(a+b>1){a=1-a;b=1-b}
    const i=3*face
    mix(position,at,i,a,b);mix(normal,n,i,a,b);n.normalize();mix(color,tint,i,a,b)
    const length=flow(d,at)*(.62+.7*rnd())
    if(!length)continue
    d.addScaledVector(n,-d.dot(n)).normalize()
    side.crossVectors(n,d)
    d.addScaledVector(n,.34+.3*rnd()).addScaledVector(side,(rnd()-.5)*.5).normalize()
    const wide=length*(.17+.1*rnd())
    tip.copy(at).addScaledVector(d,length)
    at.addScaledVector(n,-.004)
    const {x,y}=q.set(uv.getX(ids[i]),uv.getY(ids[i])*(1-a-b)+uv.getY(ids[i+1])*a+uv.getY(ids[i+2])*b,0)
    for(let j=0;j<3;j++,used++){
      const p=j===2?tip:at,s=j===2?0:2*j-1,k=j===2?1.12:.98,o=used*3
      points[o]=p.x+side.x*wide*s;points[o+1]=p.y+side.y*wide*s;points[o+2]=p.z+side.z*wide*s
      n.toArray(directions,o)
      tints[o]=tint.x*k;tints[o+1]=tint.y*k;tints[o+2]=tint.z*k
      coords[used*2]=x;coords[used*2+1]=y
    }
  }
  // The flow can leave bare patches. Keep just the triangles it grew.
  const g=new T.BufferGeometry()
  for(const [name,data,width] of [['position',points,3],['normal',directions,3],['color',tints,3],['uv',coords,2]])
    g.setAttribute(name,new T.BufferAttribute(used===3*count?data:data.slice(0,used*width),width))
  const layer=mesh(part,g,material)
  layer.userData.fibres=true
  return layer
}

export function plump(rows,sides,w,h,d,base,high,shape=null){
  return latitudes(rows,sides,(f,a)=>{
    const b=Math.PI*(f-.5),u=Math.cos(b)
    const tint=rgb(base).lerp(rgb(high),smooth(Math.sin(b)+Math.cos(a)*.55,-.61,.93))
    const p=v(w*u*Math.sin(a),h*Math.sin(b),d*u*Math.cos(a))
    shape?.(p,tint)
    return [p,tint]
  })
}

// One continuous fur rim and recessed pink lining. The centre line starts
// vertical, opens out, then curls back a little without approaching the face.
function pollenEar(ear,side,base,trim,cream,coat,guard){
  const shell=latitudes(26,24,(f,a)=>{
    const t=.5-.5*Math.cos(Math.PI*f),r=Math.sin(Math.PI*f)
    const u=Math.sin(a),front=Math.cos(a)
    const curl=.128*smooth(t,.034,.78)-.039*smooth(t,.77,1)
    const fold=(1-smooth(Math.abs(u),.47,.763))*smooth(front,.1,.67)
      *smooth(t,.085,.24)*(1-smooth(t,.837,.965))
    const color=rgb(base).lerp(rgb(cream),.2+.53*t)
      .lerp(rgb(trim).lerp(rgb(0xb64b79),.65*(1-t)),fold)
      // A dusting of pollen gathers on the tips, as it does on a petal.
      .lerp(rgb(0xffc766),.5*smooth(t,.8,1)*(1-fold))
    const x=side*curl+.121*r*(.83+.3*t)*u
    return [v(x,.702*t-.029,r*(.078*front-.043*fold)+.046*t*t-.021*r),color]
  })
  fluff(mesh(ear,flag(shell,strand,side<0?.25:.75),coat),360,side+654,(d,p)=>{
    d.set(side*.24,1,-.17)
    return p.z>.012?.012:.034
  },guard)
}

function wings(body,kind,s,base,trim,accent,coat){
  const wing=joint(body,s*.168,.02,-.051)
  const moth=kind==='moth'
  const membrane=latitudes(moth?30:32,moth?22:20,(f,a)=>{
    const t=Math.sin(Math.PI*f),w=Math.cos(a),k=Math.sin(a)
    const ridge=.54+.46*Math.cos(f*26+2.83*w)
    const shade=rgb(base).lerp(rgb(trim),.36+.4*ridge+.18*f).lerp(rgb(accent),Math.pow(Math.abs(w),12))
    const u=f*(moth?.66:.83)
    const p=moth?v(u*s,.33*f+.293*t*w,.059*k*t-.164*f-.052*f*w):
      v(u*s,.03*k*(1-f)+.151*f*f,.475*(1-f)**.69*w-.48*f*f)
    if(!moth){
      const stripe=Math.cos(f*23+2.6*w)
      shade.lerp(rgb(0x372569),.54*smooth(stripe,.18,.94))
        .lerp(rgb(accent),.73*smooth(Math.abs(w),.76,.97))
    }
    return [p,shade]
  })
  mesh(wing,flag(membrane,sail),coat)
  if(moth){
    // The hind wing swings on a hinge of its own and follows a little late.
    const hind=joint(wing,s*.06,-.06,-.03)
    const lobe=latitudes(20,18,(f,a)=>{
      const t=Math.sin(Math.PI*f)**.8,w=Math.cos(a),k=Math.sin(a)
      const p=v(s*.52*f,-.13*f+.185*t*w-.04*Math.sin(f*9)*(w<0?1:0)*f,.034*k*t-.02*f)
      const c=rgb(trim).lerp(rgb(0xffb05c),.5*smooth(f,.6,1)).lerp(rgb(base),.5*(1-smooth(f,0,.35)))
        .lerp(rgb(0xffedc7),.6*smooth(Math.abs(w),.93,1))
      return [p,c]
    })
    mesh(hind,flag(lobe,sail,.7),coat)
    wing.hind=hind
  }else{
    for(let i=0;i<7;i++){
      const u=i/8
      const h=.03*(1-u)*Math.sqrt(1-(.29/.475)**2)+.151*u*u
      mesh(wing,'bud',lit(accent),s*.83*u,h,.29*(1-u)**.69-.48*u*u,.026,.013,.037)
    }
  }
  return wing
}

// A dark, glossy eye with a lit iris that can glance about on its own, and a
// second pair of lids, pressed into two happy arcs.
export function gaze(head,s,x,h,z,k,iris,deep){
  const eye=joint(head,s*x,h,z),look=joint(eye),beam=joint(head,s*x,h+.004,z+.034*k)
  eye.rotation.y=beam.rotation.y=s*.29
  mesh(eye,knob,0x1b112e,0,0,0,.062*k,.079*k,.036*k)
  mesh(look,'bud',lit(deep),0,-.004*k,.012*k,.05*k,.063*k,.027*k)
  mesh(look,'bud',lit(iris),0,-.025*k,.0175*k,.036*k,.034*k,.0225*k)
  mesh(look,'bud',lit(0x140a22),0,.005*k,.0205*k,.028*k,.041*k,.0215*k)
  mesh(eye,'bud',lit(0xfffbeb),-.018*k,.03*k,.033*k,.0185*k,.021*k,.012*k)
  mesh(eye,'bud',lit(0xfff0d8),.021*k,-.031*k,.03*k,.0085*k)
  tube(beam,[v(-.05*k,-.022*k,-.012*k),v(-.028*k,.014*k,0),v(0,.027*k,.003*k),v(.028*k,.014*k,0),v(.05*k,-.022*k,-.012*k)],.0098*k,0x241632,12,5)
  beam.scale.setScalar(.001)
  return {eye,look,beam}
}

// Each species has its own joints, eye close, ear or bell shape and gait.
// The same articulated little rays lead the nursery walk in Pearlveil.
export function familiar(scene,kind,size=1){
  const root=joint(scene),body=joint(root)
  root.name='Field guide · '+kind
  const [base,cream,trim,accent]=palettes[kind]
  const mammal=kind==='hare'||kind==='mouse',ray=kind==='ray',bell=kind==='bell',hare=kind==='hare',moth=kind==='moth'
  const lean=new T.Vector4(0,0,0,hare?.7:.4),beat=new T.Vector4(0,0,0,moth?1:0)
  const mood={value:0}
  const u={lean:{value:lean},beat:{value:beat},mood,motif:{value:moth?1:0},shine:{value:rgb(accent)},pelt:{value:weather()}}
  const coat=skin(kind,accent,u),guard=skin(kind,accent,u,true)
  const eyes=[],ears=[],sails=[],tails=[],paws=[],feelers=[],shoal=[],hands=[]
  let head=body,muzzle,hat
  root.scale.setScalar(size)
  const strands=(d,p)=>{d.set(.52*p.x,-.71,-.17);return .05}
  if(mammal){
    const trunk=plump(18,26,.276,.281,.32,base,cream,p=>{if(p.y<0)p.multiplyScalar(1+.07*Math.sin(-p.y*5))})
    fluff(mesh(body,trunk,coat,0,0,-.062),760,2691,strands,guard)
    fluff(mesh(body,plump(12,18,.182,.176,.1,cream,0xfffaf0),coat,0,-.095,.176),180,641,(d,p)=>{d.set(.3*p.x,-1,.1);return .046},guard)
    head=joint(body,0,.12,.045)
    fluff(mesh(head,plump(20,28,.318,.286,.262,base,cream,(p,c)=>{
      // Full cheeks, and a pale blaze up the brow.
      const cheek=Math.exp(-(((p.y+.1)/.1)**2))*smooth(p.z,-.05,.2)
      p.x*=1+.09*cheek;p.z*=1+.05*cheek
      c.lerp(rgb(cream),.55*cheek+.5*smooth(p.z,.12,.26)*(1-smooth(Math.abs(p.x),.02,.075)))
    }),coat,0,.077,.05),900,2691,(d,p)=>{
      if(p.z>.12&&p.y>-.08&&Math.abs(p.x)<.24)return 0
      d.set(.9*p.x,-.5,-.5);return p.y<-.02?.064:.043
    },guard)
    for(const sign of [-1,1]){
      // Hind foot, thigh and a small folded forepaw with stitched toes.
      const foot=joint(body,sign*.138,-.205,.06)
      mesh(foot,knob,cream,0,-.034,.052,.092,.062,.152)
      for(const i of [-1,0,1])mesh(foot,'bud',i?0xffc2b4:0xffb0a8,i*.045,-.028,.188-.01*Math.abs(i),.02,.021,.018)
      mesh(foot,plump(10,14,.118,.128,.156,base,cream),coat,sign*.052,.043,-.03)
      const arm=joint(body,sign*.206,.02,.13)
      mesh(arm,plump(10,12,.07,.122,.064,base,cream),coat,0,-.07,.006).rotation.z=sign*-.42
      mesh(arm,'bud',cream,-sign*.052,-.158,.036,.05,.045,.052)
      paws.push({foot,arm})
      const ear=hare?joint(head,sign*.149,.25,.006):joint(head,sign*.204,.24,-.071)
      ear.name='ear'+sign
      if(hare)pollenEar(ear,sign,base,trim,cream,coat,guard)
      else{
        const shell=latitudes(16,26,(f,a)=>{
          const r=Math.sin(Math.PI*f*.5),front=f<1?1:0
          const rim=smooth(r,.74,.9)
          const c=rgb(trim).lerp(rgb(0x7c2b3f),.5*(1-r)).lerp(rgb(base),rim).lerp(rgb(cream),.45*smooth(r,.94,1))
          return [v(.171*r*Math.sin(a),.158+.189*r*Math.cos(a),.052*(rim*(1-smooth(r,.93,1)))-.034*(1-r)*front),c]
        })
        mesh(ear,shell,coat)
        fluff(mesh(ear,plump(12,20,.17,.188,.03,base,0xb06a45),coat,0,.156,-.052),230,87+sign,(d,p)=>{d.set(p.x,p.y+.02,-.02);return p.z>.004?0:.036},guard)
      }
      ears.push(ear)
    }
    muzzle=joint(head,0,-.024,.282)
    for(const sign of [-1,1]){
      mesh(muzzle,knob,cream,sign*.047,0,0,.079,.064,.062)
      for(let i=0;i<3;i++)tube(muzzle,[v(sign*.082,.012-.018*i,.036),v(sign*.15,.03-.034*i,.03),v(sign*.226,.035-.047*i,-.008)],.0028,hare?0xffffff:0xffe9c6,5,3)
      mesh(muzzle,'bud',0x8a4a55,sign*.056,-.011,.0595,.0055)
      mesh(muzzle,'bud',0x8a4a55,sign*.078,.008,.05,.0055)
    }
    mesh(muzzle,'bud',hare?0xf08da0:0x47223c,0,.04,.058,.034,.026,.028)
    mesh(muzzle,'bud',lit(0xffe8ee),-.01,.053,.08,.009,.006,.005)
    mesh(muzzle,'cube',0xfffaf0,0,-.062,.041,.03,.034,.012)
    mesh(muzzle,'bud',0xb4566c,0,-.056,.034,.037,.026,.022)
    if(hare){
      const tail=joint(body,0,-.05,-.335)
      fluff(mesh(tail,plump(12,18,.132,.126,.134,cream,0xffffff),coat,0,0,-.03),300,71,(d,p)=>{d.set(p.x,p.y,-.12);return .075},guard)
      tails.push(tail)
      const spray=joint(head,.176,.322,.088)
      for(let j=0;j<5;j++){
        const a=tau*j/5
        mesh(spray,'bud',0xf793b0,.078*Math.cos(a),.072*Math.sin(a),0,.043,.069,.026).rotation.z=a+1.57
        mesh(spray,'bud',0xffd0dc,.056*Math.cos(a),.052*Math.sin(a),.016,.018,.036,.017).rotation.z=a+1.57
      }
      mesh(spray,'bud',lit(accent),0,0,.032,.041)
      // A ruff of fallen wisteria petals and a leaf tucked into it.
      for(let i=0;i<13;i++){
        const a=i*tau/13,p=mesh(body,'bud',[0xf793b0,0xffd3e0,0xc99cf2][i%3],.272*Math.sin(a),-.028+.014*Math.cos(a*2),-.012+.292*Math.cos(a),.07,.024,.088)
        p.rotation.set(.5,a,0,'YXZ')
      }
      mesh(body,'leaf',0x68a27f,.17,-.012,.262,.034,.012,.094).rotation.set(.35,.62,0,'YXZ')
    }else{
      hat=joint(head,0,.32,.055)
      mesh(hat,'post',0x312035,0,.052,0,.114,.166,.111)
      mesh(hat,'post',0x3b2539,0,-.026,0,.166,.022,.162)
      mesh(hat,band,accent,0,-.024,0,.163,.159,.18).rotation.x=Math.PI/2
      mesh(hat,'post',0x8b2d3f,0,.022,0,.118,.05,.115)
      mesh(hat,'post',accent,0,.055,0,.1175,.012,.1145)
      mesh(hat,'gem',lit(0xffe19a),0,.022,.115,.031,.043,.018)
      mesh(hat,'ring',accent,0,.135,0,.114,.111,.283).rotation.x=Math.PI/2
      mesh(hat,'leaf',0xffdcad,-.112,.07,.01,.012,.075,.03).rotation.set(-.35,0,.35)
      // Bow tie, two brass buttons and a winding key between the shoulders.
      for(const s of [-1,1])mesh(body,'spike',0xbd434b,s*.056,-.026,.296,.05,.086,.032).rotation.z=s*1.57
      mesh(body,'bud',accent,0,-.026,.316,.022)
      for(const y of [-.095,-.158])mesh(body,'bud',accent,0,y,.292+.18*(y+.095),.016,.016,.01)
      const key=joint(body,0,.035,-.36)
      mesh(key,'post',accent,0,0,.005,.019,.12,.019).rotation.x=Math.PI/2
      for(const s of [-1,1])mesh(key,band,accent,s*.054,0,-.062,.05,.041,.2)
      hands.push([key,1.1])
      // The tail rises from the rump in three lengths and carries the watch.
      const low=joint(body,0,-.14,-.28),mid=joint(low,.08,-.04,-.22),end=joint(mid,.13,.297,-.07)
      tube(low,[v(),v(.03,-.05,-.1),v(.08,-.04,-.22)],.017,accent,8,6)
      tube(mid,[v(),v(.05,.06,-.03),v(.1,.2,-.075),v(.13,.297,-.07)],.0155,accent,12,6)
      const watch=joint(end,.12,0,.12)
      tube(end,[v(),v(.045,.04,.03),v(.09,.035,.09),v(.12,0,.12)],.0135,accent,8,6)
      mesh(watch,band,accent,0,0,0,.094)
      mesh(watch,'post',0x4f2742,0,0,0,.09,.026,.09).rotation.x=Math.PI/2
      for(let i=0;i<12;i++){
        const a=i*tau/12
        mesh(watch,'gem',lit(accent),.097*Math.cos(a),.097*Math.sin(a),0,.018,.034,.023).rotation.z=a+1.57
        if(i%3===0)mesh(watch,'bud',lit(cream),.068*Math.cos(a),.068*Math.sin(a),.016,.006)
      }
      const minute=joint(watch,0,0,.021),hour=joint(watch,0,0,.018)
      mesh(minute,'cube',lit(cream),0,.027,0,.008,.06,.006)
      mesh(hour,'cube',lit(accent),0,.018,0,.011,.042,.006)
      mesh(watch,'bud',lit(cream),0,0,.024,.0115)
      hands.push([minute,-2.6],[hour,-.36])
      tails.push(low,mid,end)
    }
  }else{
    const shape=ray?(p,c)=>{
      // A flat keel that tapers into the tail, pale below and starry above.
      const back=smooth(-p.z,.05,.46)
      p.x*=1-.45*back;p.y*=1-.3*back
      c.copy(rgb(0x213f86)).lerp(rgb(base),smooth(p.y,-.05,.12)).lerp(rgb(cream),smooth(-p.y,-.012,.07))
      c.lerp(rgb(trim),.4*Math.max(0,Math.cos(p.z*19))*smooth(p.y,0,.1))
    }:moth?(p,c)=>{
      const ring=Math.sin(p.z*42)
      c.lerp(rgb(0x3b1a3d),.4*smooth(ring,.2,.8)*smooth(-p.z,-.02,.2))
    }:null
    const trunk=ray?plump(20,26,.308,.157,.459,base,cream,shape):plump(16,24,.3,.266,bell?.266:.31,base,moth?0x8e4d72:cream,shape)
    const torso=mesh(body,trunk,coat)
    if(moth){
      // A mane of ember down around the neck and a banded, furry tail.
      fluff(torso,520,311,(d,p)=>{d.set(p.x*.6,-.25,-.8);return p.z>.16?0:.07},guard)
      const abdomen=joint(body,0,-.035,-.23)
      fluff(mesh(abdomen,latitudes(14,18,(f,a)=>{
        const r=Math.sin(Math.PI*Math.min(1,f*.93+.07))**.7,band=Math.sin(f*17)
        return [v(.17*r*Math.sin(a),-.13*f+.16*r*Math.cos(a),-.42*f+.04),rgb(base).lerp(rgb(cream),.75*smooth(band,.1,.7))]
      }),coat),260,37,(d,p)=>{d.set(p.x*.4,-.2,-1);return .055},guard)
      tails.push(abdomen)
      for(let i=0;i<17;i++){
        const a=(i/16-.5)*4.4,p=mesh(body,'bud',i%2?cream:0xffe0b4,.262*Math.sin(a),.02+.222*Math.cos(a),.115+.02*(i%2),.047,.098,.034)
        p.rotation.set(-.35,0,-a,'YXZ')
      }
      for(const s of [-1,1])for(let i=0;i<3;i++){
        const leg=joint(body,s*(.1+.03*i),-.215,.15-.1*i)
        tube(leg,[v(),v(s*.05,-.07,.02),v(s*.035,-.15,.045)],.012,0x3b1a3d,6,5)
        paws.push({leg,s})
      }
    }
    head=joint(body,0,0,ray?.16:.05)
    const z=ray?-.04:.07
    mesh(head,plump(12,20,.274,.128,ray?.35:.18,cream,0xfffaf4),coat,0,-.061,z)
    if(bell){
      const cap=latitudes(20,60,(t,a)=>{
        const b=t*Math.PI*.5,r=(.43+.027*Math.cos(12*a))*Math.cos(b)
        const seam=(.5+.5*Math.cos(a*12))**5
        return [v(r*Math.sin(a),.08+.39*Math.sin(b)+.041*Math.sin(6*a)*(1-t)**7,r*Math.cos(a)),
          rgb(trim).lerp(rgb(accent),.19+.14*Math.sin(12*a)+.61*(1-t)**5)
            .lerp(rgb(cream),.49*seam+.36*t*t)]
      })
      mesh(body,flag(cap,skirt),coat)
      // A short inner frill shows under the hem as it opens.
      mesh(body,flag(latitudes(6,48,(t,a)=>{
        const r=.36-.05*t+.022*Math.sin(16*a)*(1-t)
        return [v(r*Math.sin(a),-.05+.17*t+.02*Math.sin(16*a)*(1-t),r*Math.cos(a)),rgb(0xffb8ef).lerp(rgb(cream),.7*(1-t))]
      }),skirt),coat)
      for(let i=0;i<8;i++){
        const a=tau*i/8,tail=joint(body,.231*Math.sin(a),-.095,.231*Math.cos(a))
        const h=.38+.14*Math.cos(i*2)
        const path=[v(),v(.045,-h*.42,0),v(-.063,-h*.74,.021),v(0,-h,.069)]
        mesh(tail,flag(sweep(path,[.042,.026,.031,.009],1,8,20,t=>rgb(trim).lerp(rgb(accent),t*t)),strand,i/8),coat)
        // Beads threaded on the feeler, so that they bend along with it.
        const bead=new T.CatmullRomCurve3(path)
        for(const f of i%2?[1]:[.4,.72,1]){
          const at=bead.getPoint(f),r=f===1?.037:.029
          mesh(tail,flag(latitudes(5,8,(t,b)=>{
            const k=r*Math.sin(t*Math.PI)
            return [v(at.x+k*Math.sin(b),at.y-r*Math.cos(t*Math.PI),at.z+k*Math.cos(b)),rgb(f===1?accent:cream).multiplyScalar(1.6)]
          }),strand,i/8),coat)
        }
        const uv=tail.children.slice(1).map(o=>o.geometry.attributes.uv),fs=i%2?[1]:[.4,.72,1]
        uv.forEach((uv,j)=>{for(let q=0;q<uv.count;q++)uv.setY(q,fs[j])})
        tails.push(tail)
      }
      // The little silver fish that shelter under the skirts.
      for(let i=0;i<5;i++){
        const fish=joint(body),tilt=joint(fish)
        mesh(tilt,'bud',lit(i%2?0xd6f7ff:0xfff1d4),0,0,0,.014,.022,.05)
        mesh(tilt,'spike',lit(0x9adcf0),0,0,-.058,.006,.036,.026).rotation.x=Math.PI/2
        shoal.push({fish,tilt,seed:i*2.399})
      }
    }else{
      for(const sign of [-1,1]){
        sails.push(wings(body,kind,sign,base,trim,accent,coat))
        const feeler=joint(head,sign*.128,.109,ray?-.055:.055),tip=v(sign*.069,ray?.026:.371,ray?.257:.115)
        if(ray){
          tube(feeler,[v(),v(.011*sign,.007,.161),tip],.014,accent,11,6)
          mesh(feeler,'bud',lit(accent),...tip.toArray(),.033)
        }else{
          // Two combs, like a fern, that sweep back as the moth moves off.
          const path=[v(),v(.03*sign,.21,.05),tip]
          mesh(feeler,flag(sweep(path,[.016,.012,.007],1,6,12,()=>rgb(accent)),strand,sign<0?.25:.75),coat)
          const line=new T.CatmullRomCurve3(path)
          for(let i=3;i<11;i++)for(const s of [-1,1]){
            const f=i/11,p=line.getPoint(f),l=.068*Math.sin(f*2.9)
            const barb=sweep([p,p.clone().add(v(s*l,l*.5,.012))],[.0055,.002],1,4,2,()=>rgb(0xffd98a))
            const {uv}=flag(barb,strand,sign<0?.25:.75).attributes
            for(let q=0;q<uv.count;q++)uv.setY(q,f)
            mesh(feeler,barb,coat)
          }
          mesh(feeler,'bud',lit(accent),...tip.toArray(),.02)
        }
        feelers.push(feeler)
      }
      if(ray){
        // A whip of six short lengths cut from one curve, with a lit barb.
        const path=new T.CatmullRomCurve3([v(),v(0,.057,-.235),v(.045,.05,-.52),v(.05,.11,-.7),v(.04,.193,-.875)]),n=6
        const slim=t=>.012+.063*(1-t)**1.7
        let at=joint(body,0,0,-.36)
        for(let i=0;i<n;i++){
          const from=path.getPointAt(i/n),part=t=>path.getPointAt((i+t)/n).sub(from),to=part(1)
          mesh(at,sweep([v(),part(.5),to],[slim(i/n),slim((i+.5)/n),slim((i+1)/n)],1,9,3,t=>rgb(base).lerp(rgb(trim),(i+t)/n*.8)),coat)
          mesh(at,knob,rgb(base).lerp(rgb(trim),(i+1)/n*.8).getHex(),...to.toArray(),slim((i+1)/n)*.98)
          tails.push(at)
          if(i<n-1)at=joint(at,...to.toArray())
          else{
            mesh(at,'gem',lit(accent),...to.toArray(),.056,.095,.055)
            mesh(at,'gem',lit(cream),to.x,to.y,to.z,.03,.05,.061)
          }
        }
        for(const s of [-1,1])for(let i=0;i<4;i++)
          mesh(body,'bud',lit(accent),s*(.1+.02*Math.sin(i*2)),.128-.018*i,.1-.13*i,.014,.007,.018)
      }
    }
  }
  const h=mammal?.077:bell?-.028:.016,z=mammal?.278:ray?.259:.223,k=mammal?.96:.84
  for(const sign of [-1,1]){
    eyes.push(gaze(head,sign,mammal?.128:.12,h,z,k,{hare:0xffa8d4,mouse:0xffb54a,moth:0xffc24a,bell:0x9efcff,ray:0x72ffee}[kind],
      {hare:0x8d3f7a,mouse:0x7a3524,moth:0x9a3f1c,bell:0x3e55b8,ray:0x2264a0}[kind]))
    mesh(head,'bud',0xff998a,.189*sign,h-.062,z-.044,.034,.018,.026)
    if(mammal)mesh(head,'bud',cream,.12*sign,h+.105,z-.03,.03,.013,.014).rotation.z=sign*-.2
  }
  if(!mammal)tube(head,[v(-.043,h-.028,z+.044),v(0,h-.051,z+.054),v(.043,h-.028,z+.044)],.008,0x302238,10,5)
  oneCloth(root,coat)
  batchRig(root)
  const hairs=[]
  queueRig(body,{height:.2,radius:1.9,hairs})
  const aura=halo(root,0,0,-.23,1.76,accent,.31)
  const crest=mesh(root,'gem',lit(0xffedac),0,mammal?1.28:.86,0,.049,.109,.038)

  // Everything that follows late: the head behind the gaze, the ears behind
  // the head and the tail behind the body.
  const follow={yaw:spring(9,.78),pitch:spring(9,.78),tilt:spring(6,.6),perk:spring(13,.5),flat:spring(9,.62),
    wag:spring(9,.35),drop:spring(12,.32),back:spring(8,.42),roll:spring(8,.42),squash:spring(17,.42),
    smile:spring(12,.8),joy:spring(15,1),glance:spring(20,.8),brow:spring(20,.8),light:spring(4,1),twist:spring(7,.36)}
  // It stands at its own height from the first frame.
  follow.squash(1,0,true)
  const seed=size*17+kind.length
  // `m` carries what the creature is doing and may be left out for a still
  // portrait: dt, look {yaw,pitch} to whatever it watches, shy, joy, hop
  // height, stretch, pitch, bank, its own speed and forward and side pulls.
  return {root,hairs,seed,startle(k=1){follow.squash.kick(2.6*k);follow.perk.kick(5*k)},
    pose(t,attention,known,m=null){
      const still=!m,dt=m?.dt??0,at=(name,goal)=>follow[name](goal,dt,still)
      const shy=m?.shy??0,joy=at('joy',m?.joy??0),look=m?.look,calm=1-Math.max(attention,shy)
      const idle=.055*Math.sin(t*2.91),breath=Math.sin(t*(2.1+1.5*shy))
      const hop=m?m.hop??0:.173*Math.max(0,Math.sin(t*5.31))**2*(1-attention)
      const lift=mammal?.326+hop:m?m.hop??0:.178*Math.sin(t*2.62)
      const wide=at('squash',(m?.stretch??1)+(mammal?.012:.02)*breath-.16*shy*(mammal?1:.3))
      body.position.y=lift-(mammal?.05*shy:0)
      body.scale.set(1/Math.sqrt(wide),wide,1/Math.sqrt(wide))
      if(mammal)body.position.y-=.26*(1-wide)
      body.rotation.set((m?.pitch??0)+(mammal?-.12*attention+(m?0:.29*hop):(m?.05:.144)*Math.sin(2.73*t+.6))+(mammal?.16*shy:0),
        body.rotation.y,(m?.bank??0)+idle*(m?.35:1)+(m?0:.13*attention*Math.cos(t*3.09)))
      // Look first with the eyes, then with the head. Every few seconds the
      // head tips over in wonder, further when somebody is close.
      const yaw=look?.yaw??.3*wander(t*.4,seed),pitch=look?.pitch??.16*wander(t*.33,seed+3)
      const tilt=wander(t*.31,seed+7)
      head.rotation.set(at('pitch',T.MathUtils.clamp(pitch,-.5,.5)*(mammal?.9:.4)+.1*shy),
        at('yaw',T.MathUtils.clamp(yaw,-.95,.95)*(mammal?.86:.5)),
        at('tilt',(m?.tilt??0)+(.13+.17*attention)*smooth(tilt,.15,.75)-(.13+.17*attention)*smooth(-tilt,.15,.75)))
      const happy=at('smile',smooth(joy,.2,.6)),dart=wander(t*.9,seed+11)
      const blink=1-.957*Math.max(0,Math.sin(t*1.98+.7*Math.sin(t*.37)))**97
      const x=at('glance',T.MathUtils.clamp(yaw*.02+.006*dart,-.013,.013)),y=at('brow',T.MathUtils.clamp(-pitch*.03,-.012,.014))
      for(const {eye,look:iris,beam} of eyes){
        eye.scale.set(1,Math.max(.001,blink*(1-happy)*(1+.1*attention+.06*shy)),1)
        iris.position.set(x,y,0)
        beam.scale.setScalar(Math.max(.001,happy))
      }
      mood.value=at('light',.35+.65*Math.max(attention,joy))
      const pull=at('back',T.MathUtils.clamp(-(m?.speed??0)*.11-(m?.surge??0)*.03,-.5,.5)),swing=at('roll',T.MathUtils.clamp(-(m?.turn??0)*.09,-.4,.4))
      const fall=at('drop',T.MathUtils.clamp((m?.rise??0)*-.16,-.5,.5))
      const perk=at('perk',attention+.6*joy-.4*shy),flat=at('flat',shy)
      if(mammal){
        for(let i=0;i<2;i++){
          const side=i?1:-1,ear=ears[i],{foot,arm}=paws[i]
          // Positive rotation tips an upright ear towards negative X. An ear
          // may droop out to its own side, but never leans over the face.
          const flick=.3*Math.max(0,wander(t*.8,seed+20+i)-.72)/.28
          const spread=hare?.095-.064*attention+.024*Math.sin(4*t+i)+.42*Math.max(0,flat)+.12*Math.abs(fall)+.2*flick
            :.394-.127*attention+.093*Math.sin(4*t+i)+.35*Math.max(0,flat)+.2*flick
          ear.rotation.set((hare?-.105*(hop/.173)*(1-attention)*(m?0:1)+.064*Math.cos(3*t+side):0)
            -.95*flat+.5*pull-fall*.55+.12*perk,ear.rotation.y,-side*Math.max(0,spread+side*swing*.3))
          foot.rotation.x=.9*Math.min(1,hop*5)*(m?1:0)+(m?.kick??0)
          arm.rotation.set(-.5*attention-.9*joy*(.7+.3*Math.sin(t*15+i*3))+.3*breath*.1-.5*shy,
            arm.rotation.y,-side*(.12*attention+.7*joy))
        }
        lean.set(.24*swing,.3*pull-.22*fall-.02*perk+.012*Math.sin(t*1.7),.05*(1-perk)+.06*Math.max(0,flat),hare?.7:.4)
        beat.set(t*2.3,.006,0,0)
        const sniff=1+.05*Math.max(0,Math.sin(t*17))*smooth(wander(t*.5,seed+31),-.1,.3)
        muzzle.scale.set(sniff,1/sniff,1);muzzle.position.y=-.024+.004*Math.sin(t*17)*(sniff-1)*20
        if(hat){hat.rotation.set(-.35*fall+.2*pull,0,-.35*swing);hat.position.y=.32+Math.max(0,fall)*.1}
      }else if(bell){
        const beatAt=t*3.05+(m?.push??0)
        lean.set(-.4*swing,.55*pull,0,.45)
        beat.set(beatAt,.05+.02*calm,.8+.35*attention+(m?.sneeze??0),0)
      }else if(ray){
        const phase=t*4.42
        beat.set(phase,.15+.05*attention,0,0)
        lean.set(0,0,0,.4)
      }else{
        const phase=t*10.42
        beat.set(phase,.06,0,1)
        lean.set(-.25*swing,.32*pull-.05*fall,.02,.38)
      }
      const flap=m?.flap??1,rest=m?.fold??0
      for(let i=0;i<2;i++)if(sails[i]){
        const side=i?1:-1
        sails[i].rotation.set(sails[i].rotation.x,
          side*(ray?.1*Math.cos(t*4.42)*flap:lerp(.28*Math.sin(t*10.42),.62,rest)),
          side*(ray?(.42*flap)*Math.sin(t*4.42)+.05:lerp(.18+.87*flap*Math.cos(t*10.42),.72+.52*Math.sin(t*1.7),rest)))
        if(sails[i].hind){
          sails[i].hind.rotation.z=side*lerp(.26*Math.cos(t*10.42-.9)*flap-.05,-.16+.1*Math.sin(t*1.7-.5),rest)
        }
        feelers[i].rotation.set(ray?.2*Math.sin(t*2.1+i)+.3*fall:.12*Math.sin(t*2.7+i*1.9)-.4*pull,
          ray?side*(.14*Math.sin(t*1.7+i*2)-.25*attention):0,feelers[i].rotation.z)
      }
      if(moth)for(const [i,{leg,s}] of paws.entries())leg.rotation.set(.5*(1-rest)*(1-attention)+.16*Math.sin(t*3+i*2),0,s*(.18+.1*Math.sin(t*2.3+i)))
      const wag=at('wag',.47*Math.sin(3.17*t)*(m?.35+.65*Math.max(attention,joy):1)),twist=at('twist',-(m?.turn??0)*.16)
      tails.forEach((tail,i)=>{
        if(bell){
          tail.rotation.set(.5*pull-.25*fall,tail.rotation.y,.2*Math.sin(3.05*t+i*1.122)+.3*swing)
        }else if(ray){
          const k=i/(tails.length-1)
          tail.rotation.set(.08*Math.sin(2.21*t-k*1.8)+.15*fall,
            .4*Math.sin(2.9*t-k*2.1)*(.2+.26*k)+twist*(.5+.5*k),tail.rotation.z)
        }else if(moth)tail.rotation.x=.16*Math.sin(t*10.42-1.1)*flap*(1-rest)-.2*pull
        else if(hare)tail.rotation.set(.2*fall,(wag+(joy>.1?.4*Math.sin(t*22)*joy:0))*.8,.3*twist)
        else{
          tail.rotation.set(.09*Math.sin(1.7*t-i*.8)-.4*fall*(i?1:.4),
            (i?.7:.4)*Math.sin(2.1*t-i*.9)*.5+wag*.3+twist*(1+i*.4),tail.rotation.z)
        }
      })
      for(const [hand,rate] of hands)hand.rotation.z=(t*rate+(m?.wound??0)*rate)%tau
      for(const {fish,tilt,seed:q} of shoal){
        // The whole school turns about whenever the bell sneezes.
        const a=(m?.swim??t*1.5)+q,r=.17+.07*Math.sin(t*1.3+q*3),out=1+(m?.sneeze??0)*1.5,way=m?.way??1
        fish.position.set(Math.sin(a)*r*out,-.3-.11*Math.sin(a*2+q)-.05*Math.sin(q*9),Math.cos(a)*r*out)
        fish.rotation.y=a+(way>0?1.57:-1.57)
        tilt.rotation.y=.35*Math.sin(t*13+q*5)
      }
      aura.position.y=body.position.y;aura.material.opacity=.19+.23*attention+.074*Math.cos(t*4.11)+.2*joy
      crest.visible=known&&attention>.35;crest.rotation.y=t*2.13
      crest.position.y=(mammal?1.28:.86)+.05*Math.sin(t*2.4)+.2*joy
    }}
}
