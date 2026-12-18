import * as T from 'three'
import cloudURL from '../assets/dawn.png'
import {mesh} from './art.js'
import {globe} from './world.js'
import {horizonProjection} from './firmament.js'

export function cloudBanks(scene){
  const map=new T.TextureLoader().load(cloudURL)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=2
  // Deep, staggered arcs beyond the mountains. Foreshortening along each
  // arc is geometric and the sun lights the inner edges of the western bank.
  const layer=(distance,arcs)=>{
    const pos=[],uv=[],tint=[],ind=[]
    for(const [degrees,width,base,height,flip,warm] of arcs){
      const n=40,i0=pos.length/3
      for(let j=0;j<=n;j++){
        const u=j/n
        const a=T.MathUtils.degToRad(degrees+width*(u-.5))
        const r=distance-11*Math.sin(Math.PI*u)
        for(let k=0;k<=1;k++){
          pos.push(Math.sin(a)*r,base+height*k,r*Math.cos(a))
          uv.push(flip?1-u:u,k)
          tint.push(warm)
        }
        if(j){
          const i=i0+j*2
          ind.push(i-2,i-1,i,i-1,i+1,i)
        }
      }
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geo.setAttribute('sunset',new T.Float32BufferAttribute(tint,1))
    geo.setIndex(ind)
    const mat=new T.ShaderMaterial({
      uniforms:{image:{value:map}},transparent:true,side:T.DoubleSide,depthWrite:false,
      vertexShader:`
        varying vec2 local;
        varying float glow;
        attribute float sunset;
        void main(){
          glow=sunset;local=uv;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          ${horizonProjection}
        }`,
      fragmentShader:`
        varying vec2 local;
        varying float glow;
        uniform sampler2D image;
        void main(){
          vec4 fleck=texture2D(image,local);
          vec3 twilight=vec3(.029,.017,.082)+fleck.rgb*vec3(.245,.269,.56);
          vec3 dawn=vec3(.068,.029,.057)+fleck.rgb*vec3(1.154,.986,.933);
          vec3 tone=mix(twilight,dawn,glow);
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
