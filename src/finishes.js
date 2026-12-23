import * as T from 'three'
import {localLights} from './lamplight.js'
import {finishes} from './art.js'
import {roomSheet,roomVertex,roomVaryings,roomFragment} from './window-rooms.js'
import giltURL from '../assets/gilt.png'

// The clock the candles, hearths and neighbours behind the windows keep.
export const hearth={value:0}

// Small noise for things too fine for the painted sheet: where plaster has
// worn through, how damp has climbed and how one stone differs from the next.
const grit=`
float speck(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float patchy(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(speck(i),speck(i+vec2(1.,0.)),f.x),mix(speck(i+vec2(0.,1.)),speck(i+1.),f.x),f.y);
}
// The sky an ornament sees: a peach horizon that is brightest in the west,
// violet overhead and dark ground with a little lamplight in it.
vec3 dusk(vec3 d){
  vec3 sky=mix(vec3(.56,.27,.4),vec3(.12,.09,.36),smoothstep(-.02,.46,d.y));
  sky+=vec3(.86,.44,.2)*exp(-d.y*d.y*30.)*(.42+.4*max(0.,-d.x));
  sky+=vec3(.7,.75,1.)*pow(max(0.,dot(d,vec3(-.45,.78,-.43))),24.)*.8;
  return mix(vec3(.16,.075,.09)*(1.+.8*d.y),sky,smoothstep(-.13,.05,d.y));
}
`
export function installFinishes(){
  if(finishes.enamel)return
  const atlas=new T.TextureLoader().load(giltURL)
  atlas.colorSpace=T.SRGBColorSpace
  atlas.anisotropy=4
  const recess=roomSheet()
  const mat=new T.MeshStandardMaterial({roughness:.77,metalness:0})
  const vary='varying vec2 localUV; varying vec2 faceSize; flat varying float surfaceKind;\n'+roomVaryings
  mat.onBeforeCompile=shader=>{
    localLights(shader)
    shader.uniforms.craft={value:atlas}
    shader.uniforms.recess={value:recess}
    shader.uniforms.hearth=hearth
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
      // A stone knows its place, so that no two towers wear the same courses.
      pane=vec3(0.);gaze=vec3(normal.x+2.*normal.z,0.,-1.);
      lodger=fract(dot(instanceMatrix[3].xz,vec2(.1737,.2351)));
      ${roomVertex}
    `)
    shader.fragmentShader=vary+'uniform sampler2D craft;\n'+grit+roomFragment+shader.fragmentShader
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
        // The reflection turned back out of the view, to look up the sky with.
        // Paper, plaster and stone are too dull to show it.
        vec3 mirrored=vec3(0.);
        if(surfaceKind!=0.&&surfaceKind!=2.&&surfaceKind!=7.&&surfaceKind!=8.&&surfaceKind!=13.)
          mirrored=dusk(normalize((vec4(reflectedSky,0.)*viewMatrix).xyz));
        // Every slope is measured here, outside the branches below. Some
        // drivers run a branch for every pixel if it measures one of its own.
        vec2 slant=gaze.xy/max(-gaze.z,.001);
        vec4 paneTo=vec4(dFdx(pane.xy),dFdy(pane.xy)),slantTo=vec4(dFdx(slant),dFdy(slant));
        vec4 across=vec4(dFdx(localUV),dFdy(localUV));
        vec2 grainy=abs(across.xy)+abs(across.zw);
        bool window=surfaceKind==6.||surfaceKind==10.||surfaceKind==11.;
        if(window){
          glass=roomLight(diffuseColor.rgb,mirrored,along,length(vViewPosition),paneTo,slantTo);
          if(surfaceKind!=10.)glass*=1.-.4*bevel;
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
          // Into how many folds a face lays the sheet, there and back again.
          vec2 folds=vec2(0.),spread=vec2(1.);
          if(surfaceKind<.5){
            vec2 repeatSize=max(vec2(.75),faceSize*vec2(.41,.47));
            folds=repeatSize;
          }else if(surfaceKind<1.5){
            // Three whole fish scales lap along a roof slope, mirrored on
            // their centre lines. The painted rows drift a little, so each
            // fold sits just inside and never shows a sliver of the next
            // scale. A course is as tall on every slope.
            if(faceSize.y>.5&&faceSize.x>1.5*faceSize.y){
              float scales=floor(faceSize.x/1.139+.5),fold=1.-mod(localUV.x*scales,2.);
              spread=vec2(.662*scales*sign(fold),min(1.,faceSize.y/1.72));
              apron=vec2(.173+.662*(1.-abs(fold)),localUV.y*spread.y);
            }
          }else if(surfaceKind==14.){
            folds=max(vec2(.75),faceSize*vec2(.41,.47));
          }else if(surfaceKind==13.){
            folds=vec2(floor(faceSize.x*2.6+.5)*2.,max(1.,faceSize.y*.47));
          }else{
            folds=clamp(faceSize*(surfaceKind==2.?vec2(.52,.86):vec2(.973)),.14,5.);
          }
          if(folds.x>0.){
            vec2 fold=1.-mod(localUV*folds,2.);
            apron=1.-abs(fold);spread=folds*sign(fold);
          }
          float tile=surfaceKind>=7.?3.:mod(surfaceKind,4.);
          if(surfaceKind==4.||surfaceKind==5.)tile=3.;
          if(surfaceKind>=13.)tile=0.;
          vec2 quadrant=vec2(mod(tile,2.),1.-floor(.5*tile));
          spread*=.488;
          vec3 grain=readLong(craft,.5*quadrant+.006+.488*apron,spread*across.xy,spread*across.zw).rgb;
          float lightness=dot(grain,vec3(.39,.47,.14));
          float away=length(vViewPosition);
          float soft=smoothstep(13.,48.,away);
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
            float engraved=readLong(craft,vec2(.505,0.)+leather,.462*across.xy,.462*across.zw).r;
            multiplier=vec3(.664+.46*band+.45*engraved);
            shine=vec3(.212,.117,.044)*(panel+.62*hairline);
            polished=.197;
          }else if(surfaceKind==7.){
            float warp=sin(localUV.x*178.)*sin(localUV.y*202.)*.048*(1.-smoothstep(4.,10.,away));
            multiplier=vec3(.941+warp+.283*(lightness-.4));
          }else if(surfaceKind==12.){
            // A dome laid with lapped scales, narrower toward the finial.
            vec2 q=vec2(localUV.x*34.,(1.-localUV.y)*30.);
            float row=floor(q.y);q.x+=.5*mod(row,2.);
            vec2 f=fract(q)-vec2(.5,.08);
            float round=length(f*vec2(1.04,.86)),w=30.*grainy.y+.02;
            float lip=smoothstep(.5-w,.5+w,round);
            // Past the edge of one scale lies the next, half a step along.
            vec2 id=lip>.5?vec2(floor(q.x-.5)+.5,row+1.):vec2(floor(q.x),row);
            float tone=speck(id),tilt=lip>.5?.12:f.y;
            float seen=1.-smoothstep(.25,.9,w);
            multiplier=vec3(1.18)+seen*(vec3(.62,.46,.5)*(tone-.5)+vec3(1.05)*(tilt-.3)-.42*smoothstep(.34,.5,round)*(1.-lip));
            multiplier*=mix(vec3(.88,.92,1.12),vec3(1.12,.98,1.04),speck(id+7.));
            shine=vec3(.42,.3,.2)*seen*(1.-smoothstep(.0,.05,abs(round-.46)))*(1.-lip)*.13;
            polished=.78;
          }else if(surfaceKind==13.){
            // Coursed stone round a tower. Whole blocks close each ring.
            float count=floor(faceSize.x*11.4+.5),rows=floor(faceSize.y/.29+.5);
            vec2 q=vec2(localUV.x*count,localUV.y*rows);
            float row=floor(q.y);q.x+=.5*mod(row,2.)+.21*speck(vec2(row,lodger));
            vec2 id=vec2(mod(floor(q.x),count),row),f=fract(q);
            float tone=speck(id+floor(lodger*90.));
            // Two short stones share a berth here and there.
            if(speck(id+31.)>.72){f.x=fract(f.x*2.);tone=fract(tone*7.3+step(.5,fract(q.x))*.37);}
            vec2 edge=min(f,1.-f)*vec2(faceSize.x*6.283/count,faceSize.y/rows);
            float joint=0.,gap=min(edge.x,edge.y);
            if(gap<.032)joint=1.-smoothstep(.006,.026,gap-.006*patchy(q*5.));
            float seen=1.-smoothstep(16.,42.,away);
            multiplier=vec3(.94)+(grain-vec3(.795,.62,.463))*.9;
            multiplier*=1.+seen*((tone-.5)*.46-.5*joint+.13*smoothstep(.72,.97,f.y)*(1.-joint));
            multiplier*=mix(vec3(1.),tone>.5?vec3(1.09,.97,.93):vec3(.93,.97,1.1),seen*.8);
            float damp=0.,up=localUV.y*faceSize.y;
            if(up<1.5)damp=1.-smoothstep(.1,1.5,up+.7*patchy(vec2(q.x*1.1,3.)));
            multiplier*=mix(vec3(1.),vec3(.54,.7,.62),damp*.8);
            multiplier*=.72+.28*smoothstep(0.,.5,localUV.y);
          }else if(surfaceKind==14.){
            // A town house, in metres from the foot of the wall. The wash
            // is oldest at the corners and by the street, and lets the
            // brick show where it has come away.
            multiplier=vec3(.91)+(grain-vec3(.795,.62,.463))*1.34;
            multiplier*=.764+.24*smoothstep(.0,.36,localUV.y);
            vec2 m=localUV*faceSize;
            float seen=1.-smoothstep(14.,40.,away),turn=min(m.x,faceSize.x-m.x);
            vec2 where=m+vec2(lodger*70.,faceSize.x*31.+gaze.x*9.);
            float age=.62*patchy(where*1.35)+.23*exp(-turn*2.7)+.2*exp(-m.y*1.5)-.12*smoothstep(.45,1.5,turn);
            // The two finer patches add .38 at most. Where that cannot reach
            // the first crack at .66, the wash is whole.
            if(age>.28)age+=.27*patchy(where*4.1)+.11*patchy(where*12.);
            float bare=smoothstep(.735,.752,age),lip=smoothstep(.69,.735,age)*(1.-bare);
            vec3 brick=vec3(0.);
            if(bare>0.){
              vec2 b=vec2(m.x/.235,m.y/.093);b.x+=.5*mod(floor(b.y),2.);
              vec2 f=fract(b),cut=min(f,1.-f)*vec2(.235,.093);
              float joint=1.-smoothstep(.004,.013,min(cut.x,cut.y));
              brick=mix(vec3(.36,.15,.13),vec3(.5,.24,.17),speck(floor(b)))*(.82+.3*speck(floor(b)+3.));
              brick=mix(brick,vec3(.44,.36,.36),joint);
            }
            vec3 wash=diffuseColor.rgb*multiplier;
            // Rain below the eaves and damp above the street.
            float rain=m.y>1.4?patchy(vec2(where.x*6.5,m.y*.42))*smoothstep(1.4,4.9,m.y):0.;
            wash*=1.-.27*rain*rain;
            wash*=1.+.09*(patchy(where*.62)-.5);
            wash*=1.-.24*lip+.1*smoothstep(.66,.69,age)*(1.-lip)*(1.-bare);
            wash=mix(wash,brick*(.58+.42*smoothstep(.75,.79,age)),bare*mix(.62,1.,seen));
            float damp=m.y<.62?1.-smoothstep(.02,.62,m.y+.4*patchy(vec2(where.x*2.3,1.))):0.;
            wash=mix(wash,wash*vec3(.45,.62,.5)+vec3(.006,.014,.009),damp*.75);
            // A frieze of the moon's eight ages runs under the eaves, in
            // round tiles a painter set into the wash.
            vec2 tileAt=vec2(m.x-.5*faceSize.x,localUV.y*4.96-4.555);
            float k=floor(tileAt.x/.31+.5),r=length(vec2(tileAt.x-k*.31,tileAt.y)),px=faceSize.x*grainy.x;
            if(r<.13&&turn>.2){
              float side=mod(k+80.,8.)-4.;
              float moon=1.-smoothstep(.064-px,.064+px,r);
              float dark=1.-smoothstep(.066-px,.066+px,length(vec2(tileAt.x-k*.31-side*.034,tileAt.y)));
              if(side==0.)dark=1.;if(abs(side)==4.)dark=0.;
              vec3 glaze=mix(vec3(.05,.1,.26),vec3(.9,.78,.55),moon*(1.-dark));
              glaze=mix(glaze,vec3(.62,.36,.15),smoothstep(.086-px,.086+px,r));
              float inset=1.-smoothstep(.104-px,.104+px,r);
              wash=mix(wash,glaze,inset*seen);
              shine+=mirrored*.2*inset*seen;
            }
            diffuseColor.rgb=wash;
            multiplier=vec3(1.);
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
          // Gilt takes the dusk in its own colour, glaze lays it on top.
          bool gilt=surfaceKind==3.;
          vec3 lacquer=gilt?diffuseColor.rgb*(.5+.5*lightness):vec3(.055+.42*pow(1.-along,4.));
          shine+=mirrored*lacquer*polished*polished*(gilt?.62:.9);
        }
      `)
      // Window recesses and bottles supply their entire outgoing radiance.
      // Skip the unused BRDF and shadow taps but keep the shared colour
      // conversion, fog and dithering at the end of the physical shader.
      .replace('#include <alphamap_fragment>',`
        vec3 finishedColor=glass;
        if(!window&&surfaceKind!=8.){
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
