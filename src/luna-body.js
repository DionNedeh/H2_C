import * as T from 'three'
import {v,tau} from './motion.js'
import {joint,mesh,halo,rgb,batcher} from './art.js'
import {latitudes} from './groom.js'
import {localLights} from './lamplight.js'

const smooth=T.MathUtils.smoothstep
// Two circular arcs share their endpoints. Roll an elliptical section
// between them so the inner curve stays smooth even at the fullest cheek.
const low=v(.207,-.14,0),high=v(.082,.239,0)
function moonShell(){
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

// One bend for everything she is made of. The horns curl, drag, sweep and
// twist about the cheek her face sits on, and the skin, the eyes, the crown
// and the star all go through the same few lines, so nothing can come unstuck.
//   x curl   both horns close (+) or open (-)       y lag   both follow a turn
//   z sweep  both trail in front of or behind her   w twist one each way
const root=low.clone().lerp(high,.5),chord=high.clone().sub(low).normalize()
const open=v(chord.y,-chord.x,0),cheek=.27
export const bend=new T.Vector4(0,0,0,0)
export function bendMoon(p,by=bend){
  const dx=p.x-root.x,dy=p.y-root.y
  const w=dx*chord.x+dy*chord.y,b=dx*open.x+dy*open.y+cheek
  const turn=by.x*w+4*by.y*w*w,c=Math.cos(turn),s=Math.sin(turn)
  const along=w*(1-turn*turn/6)-b*s,out=.5*by.x*w*w+4/3*by.y*w*w*w+b*c
  const a=by.w*w,z=p.z+by.z*(w*w+.5*b*b)
  const x=out*Math.cos(a)-z*Math.sin(a)-cheek
  p.set(root.x+along*chord.x+x*open.x,root.y+along*chord.y+x*open.y,out*Math.sin(a)+z*Math.cos(a))
  return p
}
const f=n=>{const s=n.toFixed(5);return s.includes('.')?s:s+'.'}
export const bendShader=`
  uniform vec4 moonBend;
  void bendMoon(inout vec3 p,inout vec3 n){
    const vec2 chord=vec2(${f(chord.x)},${f(chord.y)}),open=vec2(${f(open.x)},${f(open.y)}),root=vec2(${f(root.x)},${f(root.y)});
    float w=dot(p.xy-root,chord),b=dot(p.xy-root,open)+${f(cheek)};
    float turn=moonBend.x*w+4.*moonBend.y*w*w,c=cos(turn),s=sin(turn);
    float along=w*(1.-turn*turn/6.)-b*s,outward=.5*moonBend.x*w*w+4./3.*moonBend.y*w*w*w+b*c;
    float a=moonBend.w*w,z=p.z+moonBend.z*(w*w+.5*b*b),ca=cos(a),sa=sin(a);
    p.xy=root+along*chord+(outward*ca-z*sa-${f(cheek)})*open;p.z=outward*sa+z*ca;
    vec2 m=vec2(dot(n.xy,chord),dot(n.xy,open));
    m-=n.z*moonBend.z*vec2(2.*w,b);
    m=vec2(m.x*c-m.y*s,m.x*s+m.y*c);
    n=vec3(m.x*chord+(m.y*ca-n.z*sa)*open,m.y*sa+n.z*ca);
  }`
// The moods of her light, shared by every material she wears.
export const glowUniforms={moonBend:{value:bend},moonTime:{value:0},moonBlush:{value:0},moonGlow:{value:0}}
// Her joints are packed into one skinned draw before the first frame. After
// skinning each vertex is in her own frame, which is where the bend works.
export function flexible(material,key,paint){
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,glowUniforms)
    shader.vertexShader=bendShader+(paint?'\nvarying vec4 moonRest;varying vec3 moonX,moonY;\n':'\n')+shader.vertexShader
      .replace('#include <defaultnormal_vertex>',`
        #ifdef USE_SKINNING
          vec3 moonAt=(joint*vec4(position,1.)).xyz;
          bendMoon(moonAt,objectNormal);
        #endif
        #include <defaultnormal_vertex>`)
      .replace('#include <project_vertex>',`
        ${paint?'moonRest=vec4(position,step(-.5,uv.x));moonX=normalMatrix*vec3(1.,0.,0.);moonY=normalMatrix*vec3(0.,1.,0.);':''}
        #ifdef USE_SKINNING
          vec3 moonUp=vec3(0.,0.,1.);
          bendMoon(transformed,moonUp);
        #endif
        #include <project_vertex>`)
    if(!material.isMeshBasicMaterial)localLights(shader)
    paint?.(shader)
  }
  material.customProgramCacheKey=()=>'luna-'+key
  return material
}

const craters=[[-.207,.092,.022],[-.175,.127,.011],[-.04,-.181,.025],[.017,-.189,.011],[-.144,-.194,.014],[-.094,-.139,.017],[-.009,-.213,.009],[-.118,.165,.015],[-.095,.179,.008],[.058,-.187,.012]]
// A second, finer set that only shows when she is close.
const pocks=[[-.063,-.2,.007],[.104,-.17,.0085],[-.176,-.16,.0075],[-.06,.196,.0095],[-.018,.214,.0065],[-.19,.151,.0065],[-.11,-.176,.0065],[.139,-.163,.006],[-.222,.052,.0085],[.028,.226,.006]]
export const skinTone=(x,y)=>{
  const warmth=.29+.47*smooth(y,-.22,.155)+.24*smooth(x,-.15,.08)
  return rgb(0xf38a39).lerp(rgb(0xfff2a8),warmth).lerp(rgb(0xfff5d1),.52*smooth(x,.034,.156))
}
function moonstone(){
  const gold=new T.MeshStandardMaterial({vertexColors:true,emissive:0xff902c,emissiveIntensity:.10,roughness:.45})
  const dots=[...craters,...pocks]
  return flexible(gold,'skin',shader=>{
    shader.fragmentShader=`
      uniform float moonTime,moonBlush,moonGlow;
      varying vec4 moonRest;varying vec3 moonX,moonY;
      const vec3 dents[${dots.length}]=vec3[${dots.length}](${dots.map(d=>'vec3('+d.map(f)+')')});
    `+shader.fragmentShader
      .replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        // Shallow bowls with a raised lip. Shaded per pixel, so they stay
        // round and catch the lamps however close the camera comes.
        vec2 slope=vec2(0.);
        float bowl=0.,shine=0.;
        for(int i=0;i<${dots.length};i++){
          vec2 d=(moonRest.xy-dents[i].xy)/dents[i].z;
          float r=length(d);
          if(r>1.7)continue;
          float inside=1.-smoothstep(.72,1.,r),lip=1.-smoothstep(0.,.42,abs(r-1.08));
          slope+=d/max(r,.05)*(1.25*inside*r-.95*lip*sign(r-1.08));
          bowl+=inside;shine+=lip;
          // A slow glint travels round the rim of each one in turn.
          shine+=1.6*inside*pow(max(0.,sin(moonTime*.8+float(i)*2.4)),18.)*smoothstep(.55,1.,dot(d,vec2(cos(moonTime*1.3+float(i)),sin(moonTime*1.3+float(i)))));
        }
        slope*=moonRest.w;bowl*=moonRest.w;shine*=moonRest.w;
        normal=normalize(normal-.62*(moonX*slope.x+moonY*slope.y));`)
      .replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        float facing=max(0.,dot(normalize(vViewPosition),normal)),edge=pow(1.-facing,2.);
        float along=dot(moonRest.xy-vec2(${f(root.x)},${f(root.y)}),vec2(${f(chord.x)},${f(chord.y)}))*moonRest.w;
        vec2 cheekA=(moonRest.xy-vec2(-.219,-.026))/vec2(.026,.021),cheekB=(moonRest.xy-vec2(-.056,-.026))/vec2(.026,.021);
        float flush=(exp(-dot(cheekA,cheekA))+exp(-dot(cheekB,cheekB)))*moonRest.w*step(0.,moonRest.z);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.24,.3),flush*moonBlush*.62);
        // Soft seas, seen only as a change of warmth.
        float sea=sin(moonRest.x*31.+2.*sin(moonRest.y*17.))*sin(moonRest.y*27.-1.3)*moonRest.w;
        diffuseColor.rgb*=1.-.055*smoothstep(.1,.8,sea);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.9,.68,.6),clamp(bowl,0.,1.)*.5);
        totalEmissiveRadiance+=diffuseColor.rgb*(.62+.1*moonGlow);
        // Amber above, a breath of the night's lilac underneath.
        totalEmissiveRadiance+=mix(vec3(.62,.3,.95),vec3(1.,.63,.24),smoothstep(-.75,.25,normal.y))*edge*(.62+.3*moonGlow);
        // The points are thin enough for her light to come through.
        totalEmissiveRadiance+=vec3(1.,.58,.2)*.17*smoothstep(.09,.21,abs(along));
        float veil=pow(max(0.,cos(4.6*(moonRest.y+.55*moonRest.x)-moonTime*.62)),30.);
        totalEmissiveRadiance+=vec3(1.,.9,.72)*(.085*veil+.05*shine)*moonRest.w;`)
  })
}
export function crescentSkin(body){
  const skin=moonShell(),{position,color}=skin.attributes
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i),c=skinTone(x,y)
    for(const [cx,cy,r] of craters){
      const d=Math.hypot(cx-x,cy-y)/r
      c.lerp(rgb(0xc05938),.36*(1-smooth(d,.48,1)))
      c.lerp(rgb(0xffefac),.5*(1-smooth(Math.abs(d-1),0,.42)))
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
  const gold=moonstone()
  mesh(body,skin,gold)
  return {skin,gold}
}

// The star in the hollow of the moon. Two long points, two short ones and a
// ring of tiny rays, cut like a gem so the light rolls over its faces.
export function heartStar(body,ink){
  const star=joint(body,.096,.072,.012)
  star.name='Luna star'
  const ray=(length,width,turn,tip,heart)=>{
    const m=mesh(star,latitudes(4,8,(t,a)=>{
      const r=Math.sin(Math.PI*t)**1.7
      return [v(width*r*Math.cos(a),-length*Math.cos(Math.PI*t),width*.9*r*Math.sin(a)),
        rgb(heart).lerp(rgb(tip),Math.abs(2*t-1))]
    }),ink)
    m.rotation.z=turn
  }
  ray(.054,.0105,0,0xffc864,0xfffbe0);ray(.042,.0105,Math.PI/2,0xffc864,0xfffbe0)
  ray(.023,.0068,Math.PI/4,0xffb155,0xffefb8);ray(.023,.0068,-Math.PI/4,0xffb155,0xffefb8)
  return star
}

// Six pearls and six flames on a gilt band, a gift for the last postcard.
export function diadem(body){
  const crown=joint(body,-.086,.31,0),enamel=batcher(crown),frame={value:crown.matrix}
  crown.name='Luna diadem'
  for(let i=0;i<6;i++){
    const a=i*tau/6,x=.107*Math.sin(a),z=.078*Math.cos(a)
    enamel.put('bud',i%2?0xffd492:0xa2f9f6,x,.036,z,.018)
    enamel.put('gem',0xf9b762,x,.014,z,.018,.034,.014,0,a)
    enamel.put('gem',0xb46676,x*1.10,.012,z*1.13,.011,.014,.007,0,a)
    // Seed pearls between the flames.
    const b=a+tau/12
    enamel.put('bud',0xfff1df,.108*Math.sin(b),.006,.079*Math.cos(b),.0085)
    enamel.put('bud',0xffc462,.112*Math.sin(b),-.008,.082*Math.cos(b),.0045)
  }
  enamel.put('hoop',0xffc462,0,0,0,.107,.078,.124,Math.PI/2)
  enamel.flush()
  const metal=new T.MeshStandardMaterial({roughness:.27,emissive:0xffffff,emissiveIntensity:0})
  metal.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,glowUniforms,{crownFrame:frame})
    shader.vertexShader=bendShader+'\nuniform mat4 crownFrame;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      vec4 set=crownFrame*instanceMatrix*vec4(transformed,1.);
      vec3 upward=vec3(0.,0.,1.);
      bendMoon(set.xyz,upward);
      vec4 mvPosition=modelViewMatrix*inverse(crownFrame)*set;
      gl_Position=projectionMatrix*mvPosition;`)
    localLights(shader)
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      float gleam=pow(1.-max(0.,dot(normalize(vViewPosition),normal)),2.4);
      totalEmissiveRadiance+=diffuseColor.rgb*.34+mix(vec3(.55,.8,1.),vec3(1.,.72,.86),.5+.5*normal.x)*gleam*.55;`)
  }
  metal.customProgramCacheKey=()=>'luna-crown'
  for(const piece of crown.children)piece.material=metal
  return crown
}
export const starGlow=body=>halo(body,.096,.072,.012,.29,0xffc255,.62)
