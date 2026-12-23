import * as T from 'three'
import cloudURL from '../assets/dawn.png'
import {mesh} from './art.js'
import {globe} from './world.js'
import {weather} from './noise.js'
import {horizonProjection} from './firmament.js'

// The bearing of the dawn at the foot of the ringed planet.
const sunset=Math.atan2(-.962,-.258)
export function cloudBanks(scene){
  const map=new T.TextureLoader().load(cloudURL)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=2
  const {aurora={value:0},clock={value:0}}=scene.userData.firmament?.common??{}
  // Deep, staggered arcs beyond the mountains. Foreshortening along each
  // arc is geometric and the sun lights the inner edges of the western bank.
  const layer=(distance,arcs)=>{
    const pos=[],uv=[],tint=[],lean=[],ind=[]
    for(const [degrees,width,base,height,flip,warm] of arcs){
      const n=40,rows=4,i0=pos.length/3,phase=degrees*.37
      for(let j=0;j<=n;j++){
        const u=j/n
        const a=T.MathUtils.degToRad(degrees+width*(u-.5))
        const swell=Math.sin(Math.PI*u),roll=Math.sin(phase+8*u)
        const crown=height*(1+.114*roll+.071*Math.sin(19*u+phase))
        for(let k=0;k<=rows;k++){
          // Pull the dense middle of each bank forward. The lit tops
          // recede at different heights as the train crosses the sea.
          const v=k/rows,belly=4*v*(1-v)
          const r=distance-swell*(9+belly*(7+3*roll))
          pos.push(Math.sin(a)*r,base+crown*v,r*Math.cos(a))
          uv.push(flip?1-u:u,v)
          tint.push(warm)
          // Which way along the picture the sunset lies.
          lean.push((flip?-1:1)*Math.sin(sunset-a))
          if(j&&k){
            const i=i0+j*(rows+1)+k,prev=i-rows-1
            ind.push(prev-1,prev,i-1,prev,i,i-1)
          }
        }
      }
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geo.setAttribute('sunset',new T.Float32BufferAttribute(tint,1))
    geo.setAttribute('lean',new T.Float32BufferAttribute(lean,1))
    geo.setIndex(ind)
    const mat=new T.ShaderMaterial({
      uniforms:{image:{value:map},eddies:{value:weather()},aurora,clock,veil:{value:distance<250?.62:1}},transparent:true,side:T.DoubleSide,depthWrite:false,
      vertexShader:`
        varying vec2 local,sunward;
        varying float glow,backlight,north,bank;
        attribute float sunset,lean;
        void main(){
          vec3 eye=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;
          vec3 ray=normalize(eye);
          float west=dot(ray,normalize(vec3(-1.,.06,-.25)));
          backlight=smoothstep(.72,.997,west);
          glow=mix(sunset,smoothstep(.1,.91,west),.5);
          north=smoothstep(.36,.96,-ray.z);
          local=uv;
          // The sun stands on the horizon, under the banks. Away from it the
          // planets light them from above.
          sunward=mix(vec2(.3*lean,1.1),vec2(lean,-.34-.5*backlight),smoothstep(.15,.6,glow))*vec2(.016,.034);
          bank=position.x*.0031+position.z*.0043;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          ${horizonProjection}
        }`,
      fragmentShader:`
        varying vec2 local,sunward;
        varying float glow,backlight,north,bank;
        uniform sampler2D image,eddies;
        uniform float aurora,clock,veil;
        void main(){
          // The painted heads swell and fold where they stand.
          vec2 stir=texture2D(eddies,vec2(bank,local.y*.31-clock*.0011)).gb-.5;
          vec2 at=local+stir*vec2(.011,.05)*smoothstep(.1,.8,local.y);
          vec4 fleck=texture2D(image,at);
          // One soft look toward the light tells how much cloud stands in
          // its way: open edges shine, and the heart of a bank stays deep.
          float ahead=texture2D(image,at+sunward,3.5).a;
          float lining=fleck.a*smoothstep(.1,.72,1.-ahead);
          float form=dot(fleck.rgb,vec3(.3,.45,.25));
          vec3 twilight=vec3(.024,.013,.082)+fleck.rgb*(.42+.9*form)*vec3(.205,.185,.52);
          vec3 dawn=vec3(.062,.024,.06)+fleck.rgb*vec3(1.154,.93,.86);
          vec3 tone=mix(twilight,dawn,glow);
          // Preserve the painted rolls of shadow below the sunlit rims.
          float rim=smoothstep(.39,.94,fleck.r)*smoothstep(.29,.79,local.y);
          tone*=.74+.26*smoothstep(.12,.56,local.y);
          tone+=rim*(vec3(.4,.17,.05)*backlight+vec3(.041,.199,.184)*north*aurora);
          // Silver from the planets by night, molten gold beside the sun.
          tone+=lining*mix(vec3(.23,.22,.55),vec3(1.05,.5,.2),smoothstep(.12,.95,glow*.55+backlight*.6))*(.55+.45*form);
          // The last light, and the lamps of the cities, reach the bellies.
          float belly=smoothstep(.02,.16,local.y)*(1.-smoothstep(.16,.52,local.y))*(1.-.5*form);
          tone+=belly*mix(vec3(.05,.02,.055),vec3(.5,.13,.12),glow);
          float edge=min(local.x,1.-local.x);
          float mask=smoothstep(.002,.075,edge)*smoothstep(.01,.183,local.y);
          gl_FragColor=vec4(tone,fleck.a*mask*veil*(.68+glow*.29));
          #include <colorspace_fragment>
        }`
    })
    mat.forceSinglePass=true
    const bank=mesh(scene,geo,mat,globe.x,0,globe.z)
    bank.renderOrder=distance>300?-18:distance>250?-17:-16
    return bank
  }
  const rear=layer(312,[
    [-139,54,-14,67,0,.91],[-90,65,-7,59,1,.98],[-37,35,2,36,0,.27],
    [12,53,-11,62,0,.12],[67,39,-1,43,1,.07],[124,64,-8,65,1,.25],[176,41,3,32,0,.34]
  ])
  const mid=layer(274,[
    [-156,48,-5,49,1,.64],[-106,45,-8,33,0,.88],[-52,58,-1,37,1,.75],
    [-9,43,-8,40,1,.14],[47,68,-14,41,0,.03],[103,61,-3,36,0,.18],[157,35,-6,43,1,.32]
  ])
  // Low strips lie in the valleys, before the highest range and behind the
  // next, and travel fastest.
  const low=layer(238,[
    [-118,38,-13,15,0,.9],[-33,30,-12,13,1,.4],[26,34,-14,17,0,.1],
    [82,42,-13,16,1,.05],[131,30,-12,13,0,.14],[178,36,-14,16,1,.3]
  ])
  // Each layer keeps its own pace. They wander far, then come back.
  return time=>{
    rear.rotation.y=.07*Math.sin(time*.0071)
    mid.rotation.y=.13*Math.sin(time*.0108+.1)
    low.rotation.y=.19*Math.sin(time*.0134+.3)
  }
}
