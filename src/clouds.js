import * as T from 'three'
import cloudURL from '../assets/dawn.png'
import {mesh} from './art.js'
import {globe} from './world.js'
import {horizonProjection} from './firmament.js'

export function cloudBanks(scene){
  const map=new T.TextureLoader().load(cloudURL)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=2
  const aurora=scene.userData.firmament?.common?.aurora??{value:0}
  // Deep, staggered arcs beyond the mountains. Foreshortening along each
  // arc is geometric and the sun lights the inner edges of the western bank.
  const layer=(distance,arcs)=>{
    const pos=[],uv=[],tint=[],ind=[]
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
    geo.setIndex(ind)
    const mat=new T.ShaderMaterial({
      uniforms:{image:{value:map},aurora},transparent:true,side:T.DoubleSide,depthWrite:false,
      vertexShader:`
        varying vec2 local;
        varying float glow,backlight,north;
        attribute float sunset;
        void main(){
          vec3 eye=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;
          vec3 ray=normalize(eye);
          float west=dot(ray,normalize(vec3(-1.,.06,-.25)));
          backlight=smoothstep(.81,.997,west);
          glow=mix(sunset,smoothstep(.23,.91,west),.36);
          north=smoothstep(.36,.96,-ray.z);
          local=uv;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          ${horizonProjection}
        }`,
      fragmentShader:`
        varying vec2 local;
        varying float glow,backlight,north;
        uniform sampler2D image;
        uniform float aurora;
        void main(){
          vec4 fleck=texture2D(image,local);
          vec3 twilight=vec3(.029,.017,.082)+fleck.rgb*vec3(.245,.269,.56);
          vec3 dawn=vec3(.068,.029,.057)+fleck.rgb*vec3(1.154,.986,.933);
          vec3 tone=mix(twilight,dawn,glow);
          // Preserve the painted rolls of shadow below the sunlit rims.
          float rim=smoothstep(.39,.94,fleck.r)*smoothstep(.29,.79,local.y);
          tone*=.82+.18*smoothstep(.15,.56,local.y);
          tone+=rim*(vec3(.46,.21,.065)*backlight+vec3(.041,.199,.184)*north*aurora);
          float edge=min(local.x,1.-local.x);
          float mask=smoothstep(.002,.075,edge)*smoothstep(.01,.183,local.y);
          gl_FragColor=vec4(tone,fleck.a*mask*(.59+glow*.36));
          #include <colorspace_fragment>
        }`
    })
    mat.forceSinglePass=true
    const bank=mesh(scene,geo,mat,globe.x,0,globe.z)
    bank.renderOrder=distance>300?-18:-17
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
  return time=>{
    rear.rotation.y=.013*Math.sin(time*.019)
    mid.rotation.y=.023*Math.sin(time*.029+.62)
  }
}
