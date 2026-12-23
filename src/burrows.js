import * as T from 'three'
import {random,rgb} from './art.js'
import {localLights} from './lamplight.js'
import {weather,lichen} from './noise.js'
import {tau} from './motion.js'

// The six pocket doors stand in the open, so Nyx sees them from behind as
// often as not. Each opens into a small turfed hill of its own, which has a
// round window at the back, a crooked chimney and something at its foot that
// belongs to the riddle on the door.
const half=Math.PI/2,gold=0xf9bd6a,vanilla=0xffe6ae
const {smoothstep,clamp}=T.MathUtils

// The surface of the hill in the frame of the door, which looks along +z.
// It runs from the foot, sunk into the ground, at t=0 to the crown at t=1.
export function slope(a,t,out=new T.Vector3()){
  const s=Math.sin(a),c=Math.cos(a),lean=t*half
  const lump=1+(1-t)*(.07*Math.sin(3*a+1)+.05*Math.sin(5*a-2))+.03*Math.sin(4*a+9*t)
  const wide=Math.cos(lean)**.72*lump
  return out.set(.88*wide*s,-.3+1.58*Math.sin(lean)**.92,-.2+wide*c*(c>0?.33:.66))
}
let hill
export function knoll(){
  if(hill)return hill
  const around=26,up=11,p=[],colors=[],index=[],at=new T.Vector3(),ink=new T.Color(),rnd=random(90217)
  const soil=rgb(0x4a3140),deep=rgb(0x274a3c),green=rgb(0x4f8052),tip=rgb(0x8aa65c)
  for(let j=0;j<=up;j++)for(let i=0;i<around;i++){
    const a=i*tau/around,t=j/up
    slope(a,t,at);p.push(at.x,at.y,at.z)
    // Turf hangs over the frame of the door and leaves bare earth below.
    const bare=clamp(smoothstep(Math.cos(a),.35,.8)*(1-smoothstep(at.y,.8,1.1))+1-smoothstep(at.y,-.12,.1),0,1)
    ink.copy(deep).lerp(green,smoothstep(at.y,.1,1)*.8+.2*rnd()).lerp(tip,.4*smoothstep(at.y,.9,1.3)*rnd()).lerp(soil,bare)
    colors.push(ink.r,ink.g,ink.b)
    if(j<up){
      const k=j*around+i,n=j*around+(i+1)%around
      index.push(k,n,k+around)
      if(j<up-1)index.push(n,n+around,k+around)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setIndex(index);g.computeVertexNormals()
  const turf=new T.MeshLambertMaterial({vertexColors:true})
  turf.onBeforeCompile=shader=>{
    localLights(shader)
    shader.uniforms.field={value:weather()}
    shader.vertexShader='varying vec3 sod;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nsod=(modelMatrix*vec4(position,1.)).xyz;')
    shader.fragmentShader='uniform sampler2D field;varying vec3 sod;\n'+lichen+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      // Combed grass, cushions of moss and a few daisies.
      vec2 lawn=sod.xz+sod.y*vec2(.53,-.41);
      vec4 comb=texture2D(field,vec2(dot(lawn,vec2(3.1,2.2)),sod.y*.9)),cushion=texture2D(field,lawn*.61);
      float grassy=smoothstep(.0,.05,diffuseColor.g-diffuseColor.r);
      diffuseColor.rgb*=mix(.62+.8*cushion.r,(.46+1.1*comb.r)*(.7+.6*cushion.r),grassy);
      float clear=1.-smoothstep(5.,13.,length(sod-cameraPosition));
      vec3 out_=abs(cross(dFdx(sod),dFdy(sod)));
      vec2 patch_=out_.y>max(out_.x,out_.z)?sod.xz:out_.x>out_.z?sod.zy:sod.xy;
      float daisy=lichen(patch_*15.,.2*(comb.g-.5))*clear*grassy*step(.56,cushion.b);
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.95,.84,.9),vec3(.95,.5,.72),step(.5,cushion.g)),daisy*.9);
    `)
  }
  return hill=[g,turf]
}

// Everything that sits on the hill. It goes into the batches of the door.
export function burrow(put,n){
  const rnd=random(5511+37*n),at=new T.Vector3()
  // Grass along the brow and in tufts over the back.
  for(let i=0;i<44;i++){
    const brow=i<16,a=brow?(i/15-.5)*2.6:half*.7+rnd()*(tau-half*1.4),t=brow?.5+.28*Math.cos((i/15-.5)*Math.PI)+.05*rnd():.12+.68*rnd()
    if(!brow&&Math.abs(a-Math.PI)<.42&&t<.6)continue
    slope(a,t,at)
    put('gem',[0x5f9158,0x3f7350,0x7da45c][i%3],at.x,at.y+.05,at.z,.013,.1+.06*rnd(),.008,.5*(rnd()-.5)+(brow?.5:-.25*Math.cos(a)),a,.7*(rnd()-.5))
  }
  // A round window, a hand above the grass, where a lamp is lit.
  const z=-.82,y=.52
  put('giltPost',0xc9874a,0,y,z+.06,.225,.16,.225,half)
  put('enamel',0x3a2140,0,y,z-.005,.195,.05,.195,half)
  put('pane',[0xffc47a,0xffb066,0xffd28e][n%3],0,y,z-.031,.262,.262,.02)
  put('gilt',gold,0,y,z-.044,.018,.36,.018);put('gilt',gold,0,y,z-.044,.36,.018,.018)
  put('walnut',0x71463c,0,y-.225,z-.05,.46,.035,.15)
  for(let i=0;i<7;i++)put('bud',[0xf78e96,0x4d8a5c,0xb29dff,0x3f7350][i%4],(i-3)*.062,y-.185+.02*(i%2),z-.07-.02*(i%3),.04,.045,.04)
  // The chimney leans, as everything does that was built by moonlight.
  const side=n%2?-1:1,lean=.16*side
  put('limestone',0xa98aa0,.36*side,1.17,-.42,.075,.44,.075,0,0,lean)
  put('giltPost',0xc9874a,.36*side-.036*side,1.39,-.42,.1,.045,.1,0,0,lean)
  put('copper',0x6b3d52,.36*side-.045*side,1.45,-.42,.055,.1,.055,0,0,lean)
  // Toadstools, which came with the hill.
  for(const [a,s] of [[2.5,1],[2.28,.66],[2.42,.45]]){
    slope(side*a,.13,at)
    const x=at.x*1.04,b=at.y
    put('enamel',vanilla,x,b+.07*s,at.z-.03,.022*s,.18*s,.022*s,0,0,-.12*side)
    put('bud',0xc8435a,x+.01*side,b+.16*s,at.z-.03,.085*s,.055*s,.085*s,0,0,-.12*side)
    for(let k=0;k<4;k++)put('bud',vanilla,x+.05*s*Math.sin(k*1.7),b+.196*s-.012*s*(k%2),at.z-.03+.05*s*Math.cos(k*1.7),.013*s,.01*s,.013*s)
  }
}

// A bowler hat: a round crown, a band and a curled brim.
function hat(put,x,y,z,r,tilt=0){
  put('bud',0x2a1c34,x,y+.3*r,z,r*.72,r*.74,r*.72,0,0,tilt)
  put('enamel',0x2a1c34,x,y+.02*r,z,r*1.12,r*.1,r*1.12,0,0,tilt)
  put('enamel',0x9d3f62,x,y+.17*r,z,r*.75,r*.17,r*.75,0,0,tilt)
}
// What each riddle left behind, in the order of the doors. All of it is
// smaller than Nyx's paw and stands in the lee of the hill.
export const left=[
  // A pocket watch that has just put its hat on.
  (put,x,y,z)=>{
    put('giltPost',gold,x,y+.17,z,.16,.06,.16,half-.24)
    put('enamel',vanilla,x,y+.177,z-.032,.134,.008,.134,half-.24)
    for(const [a,h] of [[-.5,.07],[.9,.1]])put('gilt',0x3a2140,x+.42*h*Math.sin(a),y+.18+.42*h*Math.cos(a),z-.042,.012,h,.008,.24,0,-a)
    put('copper',gold,x,y+.345,z+.04,.022,.05,.022)
    hat(put,x+.01,y+.375,z+.045,.1,.16)
    for(let i=0;i<9;i++)put('gem',gold,x-.1-.034*i,y+.03+.006*(i%2),z-.05-.03*Math.sin(i*.9),.02,.012,.014,0,i%2?half:0)
  },
  // A book with a ladder that climbs down into it.
  (put,x,y,z)=>{
    put('casing',0x7c3150,x,y+.035,z,.42,.03,.3,0,.3)
    put('enamel',0x7c3150,x,y+.05,z,.012,.03,.012)
    for(const s of [-1,1])put('casing',vanilla,x+s*.095,y+.066,z-s*.03,.185,.035,.27,0,.3,s*.07)
    for(const s of [-1,1])put('copper',0xb27c50,x+s*.05,y+.27,z+.02,.011,.44,.011,.32)
    for(let i=0;i<5;i++)put('copper',0xb27c50,x,y+.14+.075*i,z-.022+.026*i,.008,.11,.008,0,0,half)
  },
  // A table laid for two. One cup is still empty.
  (put,x,y,z)=>{
    put('enamel',vanilla,x,y+.21,z,.17,.022,.17);put('giltPost',gold,x,y+.2,z,.176,.012,.176)
    put('copper',0x8c5a43,x,y+.1,z,.018,.2,.018);put('enamel',0x5a3342,x,y+.012,z,.08,.024,.08)
    for(const s of [-1,1]){
      const [a,b]=s>0?[x-.22,z+.12]:[x+.1,z-.26]
      put('enamel',0x5a3342,a,y+.1,b,.075,.03,.075);put('copper',0x8c5a43,a,y+.05,b,.02,.1,.02)
      put('enamel',0xe9d5e6,x+.02*s,y+.226,z+.085*s,.05,.008,.05)
      put('enamel',s>0?0x7fc0b8:0xe28a9a,x+.02*s,y+.25,z+.085*s,.03,.045,.03)
    }
    put('bud',0x6d2f1d,x+.02,y+.271,z+.085,.026,.006,.026)
    put('bud',0x4d8a5c,x-.06,y+.255,z,.03,.04,.03);put('bud',0xf78e96,x-.06,y+.29,z,.022)
  },
  // A pot of paint, a brush that has shaken itself and three drops.
  (put,x,y,z)=>{
    put('giltPost',0xb9b2c9,x,y+.085,z,.1,.17,.1);put('giltPost',gold,x,y+.165,z,.106,.014,.106)
    put('enamel',0x2f9c96,x,y+.171,z,.09,.008,.09);put('bud',0x2f9c96,x-.07,y+.12,z-.074,.022,.06,.014)
    put('copper',0x9a5a3c,x+.2,y+.13,z-.05,.014,.34,.014,0,0,1.02);put('giltPost',gold,x+.08,y+.2,z-.05,.022,.05,.018,0,0,1.02)
    put('bud',0x2f9c96,x+.045,y+.222,z-.05,.05,.024,.022,0,0,-.55)
    for(const [i,h] of [.27,.36,.47].entries())put('bud',0x46c2b6,x-.02+.035*i,y+h,z+.02*(i%2),.018-.003*i,.026-.003*i,.018-.003*i)
  },
  // A polite crab, with a teaspoon long enough to stir the ocean.
  (put,x,y,z)=>{
    put('bud',0xf2795e,x,y+.09,z,.13,.075,.095)
    for(const s of [-1,1]){
      put('bud',0xffe6ae,x+.045*s,y+.185,z-.05,.022);put('bud',0x251834,x+.045*s,y+.187,z-.069,.01)
      put('copper',0xd35c4a,x+.045*s,y+.15,z-.04,.008,.06,.008)
      for(let k=0;k<3;k++)put('copper',0xd35c4a,x+.14*s,y+.05,z+.05*(k-1),.012,.12,.012,0,0,s*.8)
      put('gem',0xf2795e,x+.17*s,y+.13+.05*(s>0),z-.07,.06,.045,.035,0,s*.5,s*.6)
    }
    put('copper',0xd8c7dc,x+.2,y+.36,z-.075,.01,.62,.01,0,0,-.2);put('bud',0xd8c7dc,x+.268,y+.69,z-.075,.05,.075,.016,0,0,-.2)
  },
  // A shadow, back from its errand. It has a little hat.
  (put,x,y,z)=>{
    put('bud',0x1c1230,x,y+.13,z,.105,.17,.09);put('bud',0x1c1230,x,y+.32,z-.01,.1,.09,.085)
    for(const s of [-1,1]){put('gem',0x1c1230,x+.065*s,y+.41,z,.034,.085,.02,0,0,-.3*s);put('bud',0xffe6ae,x+.036*s,y+.325,z-.088,.013,.018,.008)}
    put('bud',0x1c1230,x+.13,y+.09,z+.06,.05,.05,.13,0,.7);hat(put,x+.01,y+.4,z-.01,.075,-.18)
  }
]
