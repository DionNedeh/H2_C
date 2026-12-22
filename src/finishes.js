import * as T from 'three'
import {localLights} from './lamplight.js'
import {texture,random,finishes} from './art.js'
import giltURL from '../assets/gilt.png'

// Sixteen tiny hand-painted recesses. The window frame stays at the wall
// while the silhouettes behind it shift a little with the view direction.
function windowAlcoves(){
  const rnd=random(5419)
  return texture(768,c=>{
    c.scale(.75,.75)
    for(let j=0;j<4;j++)for(let i=0;i<4;i++){
      const n=j*4+i
      c.save();c.translate(256*i,256*j)
      c.beginPath();c.rect(0,0,256,256);c.clip()
      const glow=c.createRadialGradient(119,156,32,119,156,201)
      glow.addColorStop(0,'#fff7c8');glow.addColorStop(.5,'#ffbe78');glow.addColorStop(1,'#cb6d55')
      c.fillStyle=glow;c.fillRect(0,0,256,256)
      c.fillStyle='#8e494a77'
      if(n%3!==2){
        for(const h of [76,144,212]){
          c.fillRect(0,h,256,7)
          for(let k=0;k<16;k++){
            if(rnd()<.32)continue
            const height=12+rnd()*39,x=15*k+rnd()*5
            c.fillRect(x,h-height,10+rnd()*4,height)
          }
        }
      }else{
        c.lineWidth=8;c.strokeStyle='#8e494a88'
        c.beginPath();c.arc(117,95,62,0,Math.PI*2);c.stroke()
        c.beginPath();c.moveTo(146,79);c.lineTo(118,95);c.lineTo(112,43);c.stroke()
      }
      c.fillStyle='#613449ab'
      for(let k=0;k<2;k++){
        const x=rnd()*164+42,y=204
        c.fillRect(x-21,211,42,45)
        for(let l=0;l<11;l++){
          const angle=2.42*l
          c.beginPath();c.ellipse(x+Math.cos(angle)*22,y+Math.sin(angle)*13,6,22,angle+1.1,0,Math.PI*2);c.fill()
        }
      }
      for(const sign of [-1,1]){
        c.save();c.translate(sign===-1?256:0,0);c.scale(sign,1)
        const width=39+rnd()*50
        c.beginPath();c.moveTo(0,0);c.lineTo(width,0)
        c.bezierCurveTo(width-6,77,42,121,25,153);c.quadraticCurveTo(51,213,61,256)
        c.lineTo(0,256);c.fillStyle=n%2?'#7f3145c7':'#5b3556d7';c.fill()
        c.clip()
        for(let f=0;f<6;f++){
          c.beginPath();c.moveTo(14*f,0);c.lineTo(4*f,154);c.lineTo(11*f,256)
          c.lineWidth=6;c.strokeStyle='#f99d7757';c.stroke()
        }
        c.fillStyle='#f5bb74';c.fillRect(0,151,67,7)
        c.restore()
      }
      const chain=76+102*rnd(),height=57+67*rnd()
      c.fillStyle='#835144';c.fillRect(chain-1,0,2,height)
      c.shadowColor='#ffef9b';c.shadowBlur=31
      c.fillStyle='#fff9c3'
      c.beginPath();c.arc(chain,height,15,0,Math.PI*2);c.fill()
      c.shadowBlur=0;c.fillStyle='#a6694a'
      c.beginPath();c.moveTo(chain-21,height-3);c.lineTo(chain,height-22)
      c.lineTo(chain+21,height-3);c.fill()
      c.strokeStyle='#6a304977';c.lineWidth=15;c.strokeRect(0,0,256,256)
      c.restore()
    }
  })
}
export function installFinishes(){
  if(finishes.enamel)return
  const atlas=new T.TextureLoader().load(giltURL)
  atlas.colorSpace=T.SRGBColorSpace
  atlas.anisotropy=4
  const recess=windowAlcoves()
  const mat=new T.MeshStandardMaterial({roughness:.77,metalness:0})
  const vary='varying vec2 localUV; varying vec2 faceSize; flat varying float surfaceKind, paneCell;\n'
  mat.onBeforeCompile=shader=>{
    localLights(shader)
    shader.uniforms.craft={value:atlas}
    shader.uniforms.recess={value:recess}
    shader.vertexShader=vary+'attribute float finishId;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      surfaceKind=finishId;
      vec3 dims=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      vec3 axis=abs(normal);
      faceSize=axis.y>.97?dims.xz:(axis.z>.68?dims.xy:dims.zy);
      localUV=uv;
      if(finishId==1.&&axis.y>.98){
        localUV=vec2(uv.y,instanceMatrix[0].y>0.?uv.x:1.-uv.x);
        faceSize=faceSize.yx;
      }
      if(finishId==2.&&faceSize.y>faceSize.x){
        faceSize=faceSize.yx; localUV=localUV.yx;
      }
      paneCell=floor(16.*fract(dot(instanceMatrix[3].xz,vec2(1.737,2.351))+.642*instanceMatrix[3].y));
    `)
    shader.fragmentShader=vary+'uniform sampler2D craft,recess;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        float polished=0.;
        vec3 shine=vec3(0.);
        vec3 glass=vec3(0.);
        vec3 eye=normalize(vViewPosition);
        vec3 forwardNormal=normalize(vNormal);
        float along=min(1.,abs(dot(eye,forwardNormal)));
        vec3 reflectedSky=reflect(-eye,forwardNormal);
        vec2 edgeDist=min(localUV,1.-localUV)*faceSize;
        float border=min(edgeDist.x,edgeDist.y);
        float bevel=1.-smoothstep(.001,.023,border);
        vec2 apron=localUV;
        if(surfaceKind==6.){
          vec2 shift=vec2(dot(eye,dFdx(vViewPosition))/max(.0001,length(dFdx(vViewPosition))),eye.y)*.058;
          vec2 cell=vec2(mod(paneCell,4.),floor(paneCell*.25));
          vec2 lookup=(cell+.02+.96*clamp(localUV+shift,0.,1.))*.25;
          glass=texture2D(recess,lookup).rgb;
          glass*=.87+.24*sin(paneCell*7.245)+.26*along;
          glass+=vec3(.11,.083,.142)*(1.-along);
          glass*=1.-.25*bevel;
        }else if(surfaceKind==8.){
          float meniscus=1.-smoothstep(.525,.541,localUV.y);
          float bands=.5+.5*sin(reflectedSky.y*19.+.6*reflectedSky.x);
          float bright=pow(1.-along,3.1);
          float caustic=pow(max(0.,dot(reflectedSky,normalize(vec3(-.543,.382,.867)))),29.);
          float gleam=pow(max(0.,dot(reflectedSky,normalize(vec3(.449,.531,.72)))),19.);
          float pool=.52+.42*sin(6.283*localUV.y);
          glass=diffuseColor.rgb*(.113+meniscus*(.349+pool*.461)+.093*bands);
          glass+=vec3(.093,.115,.154)*(.26+bands*bright)+vec3(.58,.76,1.)*(.7*bright+caustic);
          glass+=vec3(1.,.75,.39)*(gleam*.95+.08*pool);
          glass+=diffuseColor.rgb*(1.-smoothstep(.001,.016,abs(localUV.y-.53)))*.879;
        }else{
          if(surfaceKind<.5){
            vec2 repeatSize=max(vec2(.75),faceSize*vec2(.41,.47));
            apron=1.-abs(1.-mod(localUV*repeatSize,2.));
          }else if(surfaceKind<1.5){
            // Three whole fish scales lap along a roof slope, mirrored on
            // their centre lines. The painted rows drift a little, so each
            // fold sits just inside and never shows a sliver of the next
            // scale. A course is as tall on every slope.
            if(faceSize.y>.5&&faceSize.x>1.5*faceSize.y)
              apron=vec2(.173+.662*(1.-abs(1.-mod(localUV.x*floor(faceSize.x/1.139+.5),2.))),localUV.y*min(1.,faceSize.y/1.72));
          }else{
            vec2 pitch=surfaceKind==2.?vec2(.52,.86):vec2(.973);
            apron=1.-abs(1.-mod(localUV*clamp(faceSize*pitch,.14,5.),2.));
          }
          float tile=surfaceKind>=7.?3.:mod(surfaceKind,4.);
          if(surfaceKind==4.||surfaceKind==5.)tile=3.;
          vec2 quadrant=vec2(mod(tile,2.),1.-floor(.5*tile));
          vec3 grain=texture2D(craft,.5*quadrant+.006+.488*apron).rgb;
          float lightness=dot(grain,vec3(.39,.47,.14));
          float soft=smoothstep(13.,48.,length(vViewPosition));
          vec3 multiplier;
          if(surfaceKind==0.){
            multiplier=vec3(.91)+(grain-vec3(.795,.62,.463))*1.34;
            multiplier*=.764+.24*smoothstep(.0,.36,localUV.y);
          }else if(surfaceKind==1.){
            multiplier=.22+grain*vec3(5.67,4.02,2.93);
            multiplier*=.84+.17*localUV.y;
            polished=.39;
          }else if(surfaceKind==2.){
            multiplier=.39+grain*vec3(2.16,4.76,7.12);
            multiplier*=.81+.19*smoothstep(.0,.051,border);
          }else if(surfaceKind==3.){
            multiplier=vec3(.446,.351,.297)+grain*vec3(1.66,2.47,4.54);
            polished=.86;
          }else if(surfaceKind==9.){
            float band=smoothstep(.026,.18,border);
            float panel=1.-smoothstep(.001,.006,abs(border-.016));
            float hairline=1.-smoothstep(.001,.003,abs(border-.025));
            vec2 leather=.018+.462*localUV;
            float engraved=texture2D(craft,vec2(.505,0.)+leather).r;
            multiplier=vec3(.664+.46*band+.45*engraved);
            shine=vec3(.212,.117,.044)*(panel+.62*hairline);
            polished=.197;
          }else if(surfaceKind==7.){
            float warp=sin(localUV.x*178.)*sin(localUV.y*202.)*.048*(1.-smoothstep(4.,10.,length(vViewPosition)));
            multiplier=vec3(.941+warp+.283*(lightness-.4));
          }else{
            multiplier=vec3(.955+.275*(lightness-.36));
            if(surfaceKind==5.)multiplier+=.116*pow(1.-along,3.);
            polished=surfaceKind==4.?.59:.73;
          }
          diffuseColor.rgb*=mix(clamp(multiplier,.23,1.84),vec3(1.),soft*.85);
          float reflection=clamp(.5+.5*reflectedSky.y,0.,1.);
          float flash=.013+pow(reflection,9.)*.154+pow(1.-along,4.)*.097;
          vec3 metalTint=mix(vec3(.34,.22,.67),vec3(.98,.714,.45),reflection);
          shine+=metalTint*(polished*flash+.026*bevel)*(.53+.78*lightness);
          shine+=vec3(.29,.18,.134)*polished*bevel*.123;
        }
      `)
      // Window recesses and bottles supply their entire outgoing radiance.
      // Skip the unused BRDF and shadow taps but keep the shared colour
      // conversion, fog and dithering at the end of the physical shader.
      .replace('#include <alphamap_fragment>',`
        vec3 finishedColor=glass;
        if(surfaceKind!=6.&&surfaceKind!=8.){
        #include <alphamap_fragment>
      `)
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor-=polished*.393;
      `)
      .replace('#include <metalnessmap_fragment>',`
        #include <metalnessmap_fragment>
        metalnessFactor+=polished*.324;
      `)
      .replace('#include <opaque_fragment>',`
          finishedColor=outgoingLight+shine;
        }
        vec3 outgoingLight=finishedColor;
        #include <opaque_fragment>
      `)
  }
  finishes.enamel=mat
}
