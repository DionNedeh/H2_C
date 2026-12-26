import * as T from 'three'
import {globe,seaMesh} from './world.js'
import {mesh,rgb} from './art.js'
import {v} from './motion.js'
import {tide,elevation,lotusPool as lotus,waterLevel} from './land.js'
import {brass,pearl} from './isles.js'
import {dusk} from './firmament.js'
import {apparentDepth,openWater,shoreWaves} from './shoals.js'
import {lakebed} from './lakebed.js'

// How many disturbances the water remembers, and for how many seconds each
// one can be seen. The shader reads the same expression.
export const waveCount=12
const waveLife='(1.1+1.5*min(drop.w,1.6))'
const lifetime=strength=>1.1+1.5*Math.min(strength,1.6)

const tau='6.283185'
const surface=dusk+shoreWaves+`
uniform vec3 planet;
uniform float live,sounding;
uniform vec3 walker[2];
uniform vec4 paws[4];
uniform vec4 drops[${waveCount}];
uniform vec4 stir,wader;
uniform vec4 ports[11];
uniform vec4 glints[8];
uniform vec3 lakeside;
uniform sampler2D image,shoals,bottom;
uniform mat4 mirrorView;
varying vec3 pos;

// Three repeatable numbers for a cell of the plane, without a texture.
vec3 chance(vec2 cell){
  vec3 q=fract(cell.xyx*vec3(.1031,.103,.0973));
  q+=dot(q,q.yxz+33.33);
  return fract((q.xxy+q.yzz)*q.zyx);
}
// One small facet to a cell tips to and fro, and catches the light for a
// moment each time. The moments are slow, so nothing flickers.
float facet(vec2 q){
  vec2 cell=floor(q);
  vec3 h=chance(cell);
  if(h.z<.74)return 0.;
  vec2 at=q-cell-.5-.44*(h.xy-.5);
  float tip=.5+.5*sin(clock*(.9+1.3*h.x)+${tau}*h.y);
  return (1.-smoothstep(.04,.27,length(at)))*tip*tip*tip*tip*tip*tip;
}
// The cells grow with distance, one size melting into the next.
float sparkle(vec2 p,float size){
  float level=log2(size),low=floor(level),f=level-low;
  return mix(facet(p/exp2(low)),facet(p/exp2(low+1.)),f);
}
// Drifting motes under the surface that shine where the water is disturbed.
vec3 plankton(vec2 q,float glow){
  vec3 sum=vec3(0.);
  for(int i=0;i<2;i++){
    vec2 u=i==0?q*4.3:mat2(.8,-.6,.6,.8)*q*7.1+3.7;
    vec2 cell=floor(u);
    vec3 h=chance(cell);
    vec2 at=u-cell-.5-.62*(h.xy-.5)-.09*vec2(sin(clock*.7+9.*h.z),cos(clock*.6+7.*h.x));
    float r=dot(at,at),pulse=.62+.38*sin(clock*(.8+h.y)+${tau}*h.z);
    float mote=exp(-r*170.)*1.15+.22*exp(-r*22.);
    sum+=mix(vec3(.04,.86,.78),vec3(.3,.46,1.),h.x*h.x)*mote*pulse*(.35+.65*h.y)*smoothstep(1.16-.7*glow,1.36-.7*glow,h.z+.12);
  }
  return sum;
}

// Project pools of window light and the lower shadows of the quays along
// the sightline. Only the major harbors need a strip in the water.
vec3 harborLight(vec3 base,vec2 p,vec2 sight,float distanceToEye,vec2 ripple,float fine){
  float fade=smoothstep(31.,66.,length(p-planet.xy));
  if(fade<.001)return base;
  vec3 water=base;
  for(int j=0;j<11;j++){
    vec4 port=ports[j];
    if(port.z<=0.)continue;
    vec2 delta=port.xy-p;
    // The longest contributor here is the 34 m quay shadow.
    float reach=port.z+34.;
    if(dot(delta,delta)>=reach*reach)continue;
    float footprint=length(delta)-port.z;
    // Spray and contact shade wrap around the foot of a seawall, even
    // when looking out to sea with the reflected windows behind us. The
    // swell climbs the stones and drops away along the wall in turn.
    if(footprint<4.){
      float climb=.26*sin(clock*1.05+.43*(p.x-p.y)+3.*ripple.y);
      float wash=abs(footprint+climb+.62*ripple.x+.25*ripple.y);
      float foam=1.-smoothstep(.12,1.05,wash);
      foam*=.42+1.1*smoothstep(-.12,.2,fine+.5*ripple.y);
      float lap=footprint-1.05-.5*climb;
      foam+=.5*(1.-smoothstep(.03,.2,abs(lap+.5*fine)))*smoothstep(-.1,.24,ripple.x+fine);
      float shallows=1.-smoothstep(.4,2.8,wash);
      water*=1.-.3*shallows*fade;
      water+=vec3(.15,.37,.38)*(shallows*.27+foam*(.3+.19*ripple.y))*fade;
    }
    float along=dot(sight,delta);
    float crossTrack=dot(vec2(-sight.y,sight.x),delta);
    float across=abs(crossTrack)/port.z;
    if(along<0.||along>62.||across>1.36)continue;
    float projected=fade*smoothstep(0.,5.,along)*(1.-smoothstep(56.,62.,along));
    // Wave faces turned away from the quay stay dark, which breaks each
    // column of lamplight into dashes.
    float waves=.2+.8*smoothstep(-.17,.2,ripple.x+.5*ripple.y+1.1*fine);
    float mass=(1.-smoothstep(.2,1.22,across))*(1.-smoothstep(.4,34.,footprint));
    water=mix(water,vec3(.039,.042,.122),mass*.72*projected);
    float at=crossTrack*.71+1.35*ripple.x+.4*ripple.y+1.3*fine;
    float lengthMask=1.-smoothstep(2.,31.+sin(at)*3.,footprint);
    float slot=.54+.24*sin(at*3.11)+.22*sin(at*5.3);
    float beam=1.3*pow(max(0.,slot),3.)*(1.-smoothstep(.56,1.12,across))*lengthMask;
    float pool=(1.-smoothstep(.25,1.15,across))*exp(-.085*max(footprint,0.))*(1.-smoothstep(26.,34.,footprint));
    vec3 tint=mix(vec3(.31,.42,.85),vec3(1.,.453,.109),port.w);
    // A cool quay keeps a faint sheen. Warm lamplight takes the place of
    // the sky on the faces it reaches, the wash at the foot of the wall
    // included, and its cores stop short of white where nothing grades the
    // picture afterwards. The pool stays low enough for dark water to part
    // the beams in a narrow channel seen from the quay above.
    float glow=min(.45*pool+beam,1.1)*(.35+.65*port.w)*projected*waves*(1.-smoothstep(76.,158.,distanceToEye));
    water=water*(1.-min(1.,1.5*port.w*glow))+tint*glow;
  }
  return water;
}
// One where the ground stands clear of the water.
float landAt(vec2 q){
  return 1.-smoothstep(-1.4,.4,textureLod(shoals,survey(q),0.).r);
}
void main(){
  vec2 p=pos.xz;
  vec3 eye=pos-cameraPosition;
  float distanceToEye=length(eye);
  vec3 ray=eye/distanceToEye;
  vec2 earth=p-planet.xy;
  float radius=length(earth);
  float slope=max(0.,radius-planet.z)/${globe.radius.toFixed(1)};
  vec2 horizontal=earth/max(1.,radius);
  vec3 zenith=normalize(vec3(horizontal.x*slope,1.,horizontal.y*slope));
  float horizon=max(0.,dot(-ray,zenith));
  float nearView=1.-smoothstep(9.,64.,distanceToEye);
  float closeUp=1.-smoothstep(6.,27.,distanceToEye);
  vec2 sight=ray.xz/max(.01,length(ray.xz)),beside=vec2(-sight.y,sight.x);
  // Swell, chop and the fine ripples a breath of wind raises. Each has its
  // own heading and spacing, so no repeat of the field ever shows, and the
  // crests of all three lie broadly across the wind from the sunset.
  vec2 drift=vec2(.011,.007)*clock;
  vec3 swell=texture2D(weather,p*vec2(.043,.012)+drift).rgb-.5;
  vec2 r1=texture2D(weather,mat2(.113,-.021,.041,.059)*p+.035*swell.bg-1.82*drift).gb-.5;
  vec2 r2=texture2D(weather,mat2(.345,.081,-.241,.115)*p+.039*r1+drift*3.3).gb-.5;
  vec2 r3=closeUp>.004?texture2D(weather,mat2(.55,-.41,.99,.23)*p+.11*r2-drift.yx*vec2(6.1,-4.3)).gb-.5:vec2(0.);
  // The wind crosses the lake in patches. Water it has left lies glassy.
  float gust=smoothstep(-.13,.15,swell.b+.4*swell.r);
  float ruffle=mix(.5,1.3,gust);
  vec2 bend=swell.bg*.026+ruffle*r1*(.015+.022*nearView);
  // The finest facets bend what lies below and catch the lamps. The sky is
  // too wide for them, and lies on the longer waves in smooth bands.
  vec2 chop=ruffle*(r2*.026*nearView+r3*.021*closeUp);
  float bank=0.,lamplit=0.,foam=0.,rings=0.,crests=0.,shine=0.;
  // How much of a depth of water there is to look at, from the very edge.
  float brim=1.;
  float offshore=14.,depth=${apparentDepth(14).toFixed(2)};
  vec3 deep=mix(vec3(.013,.017,.079),vec3(.098,.05,.142),west);
  vec2 alongX=dFdx(p),alongY=dFdy(p);
  bool still=true;
  if(radius<64.){
    vec4 ground=textureLod(shoals,survey(p),0.);
    // Past the coast the sea floor falls away for good.
    offshore=ground.r;
    depth=mix(ground.g,depth,smoothstep(57.,64.,radius));
    brim=smoothstep(-.04,.8,offshore);
    float graze=1.-smoothstep(.1,.3,horizon);
    vec2 pond=p-vec2(-4.5,2.);
    still=pos.y>-.1||dot(pond,pond)<=25.;
    if(graze>.001&&pos.y<-.1&&dot(pond,pond)>25.){
      // A ray leaving the water climbs as steeply as the view descends. If
      // it is still over land where it would be a metre up, the bank hides
      // the sky. A nearer sample deepens the shade close in and keeps it
      // under a narrow islet. The water below the sunset stays bright.
      float span=min((1.2+.6*r1.x+.7*r2.y)/max(.03,horizon),24.);
      bank=graze*(.6*landAt(p+sight*span*.4)+.4*landAt(p+sight*span))*(1.-.65*sunlight(ray));
      // A lantern on the bank hangs a broken thread of light below itself,
      // drawn out toward the eye past the point where a still lake would
      // mirror it. Only the lake within reach of those lanterns looks. Each
      // thread breaks to a rhythm of its own, unlike its neighbour's.
      vec2 lit=p-lakeside.xy;
      if(dot(lit,lit)<lakeside.z){
        for(int j=0;j<8;j++){
          vec4 lampAt=glints[j];
          if(lampAt.w<=0.)break;
          vec2 toLamp=lampAt.xz-p;
          float along=dot(sight,toLamp);
          if(along<.5||along>34.)continue;
          float across=dot(beside,toLamp)+(.9*r2.x+.55*r1.y+.5*r3.x)*(.1+.02*along);
          float thread=1.-smoothstep(.03,.06+.013*distanceToEye,abs(across));
          if(thread<=0.)continue;
          float u=along*horizon/lampAt.y;
          float rung=(17.+8.*fract(.37*lampAt.x))*u+1.7*lampAt.z+9.*r2.y+14.*r1.x;
          float dash=.3+.7*smoothstep(-.2,.5,.62*sin(rung-1.6*clock)+.38*sin(2.3*rung-2.9*clock));
          lamplit+=thread*dash*smoothstep(.08,.5,u)*(1.-smoothstep(1.,1.9,u));
        }
        lamplit=min(lamplit,1.)*graze;
      }
    }
    // Rings that keep pace with the feet of the Wandering Inn.
    for(int i=0;i<2;i++){
      vec3 origin=walker[i];
      vec2 away=p-origin.xz;
      float radiusMax=3.68;
      if(dot(away,away)>=radiusMax*radiusMax||abs(pos.y-origin.y)>=.67)continue;
      float dist=length(away);
      float ring=.5+.5*cos(13.*dist-clock*6.5+.38*swell.r);
      float amp=pow(ring,11.)*(1.-smoothstep(.11,radiusMax,dist))*(1.-smoothstep(.15,.67,abs(pos.y-origin.y)));
      rings+=.36*amp;crests+=.4*amp;
      bend+=away/max(.1,dist)*amp*.081;
    }
    for(int i=0;i<4;i++){
      vec4 paw=paws[i];
      float age=clock-paw.w;
      if(age>=.62)break;
      vec2 away=p-paw.xz;
      float reach=.12+1.84*age;
      if(dot(away,away)>(reach+.12)*(reach+.12)||abs(paw.y-pos.y)>.1)continue;
      float dist=length(away);
      float front=dist-reach+.036*r1.x;
      float crest=1.-smoothstep(.009,.071,abs(front));
      crest+=.38*(1.-smoothstep(.006,.049,abs(front+.147)));
      float amp=.69*crest*(1.-smoothstep(.03,.62,age));
      rings+=.62*amp;
      bend+=away/max(.1,dist)*amp*.095;
    }
    // Whatever has just touched the water sends out a short train of waves.
    // They pass through one another, so a line of footfalls makes a wake.
    vec2 from=p-stir.xy;
    if(dot(from,from)<stir.z){
      for(int i=0;i<${waveCount};i++){
        if(float(i)>=stir.w)break;
        vec4 drop=drops[i];
        vec2 away=p-drop.xy;
        float age=clock-drop.z,front=.1+1.02*age,far=front+.3;
        float d2=dot(away,away);
        if(d2>far*far)continue;
        float dist=sqrt(d2),x=dist-front+.05*r1.x,life=${waveLife};
        // The leading crest is the tallest, and calm closes in behind.
        float train=exp(-(x+.16)*(x+.16)*(5.+7./(.4+age)))*(1.-smoothstep(.1,1.,age/life))*drop.w/(.62+.55*dist);
        float lift=cos(17.*x);
        bend+=away/max(.06,dist)*sin(17.*x)*train*.2;
        crests+=max(0.,lift)*lift*train;
        shine+=train*.8;
      }
    }
    // Small waves come in one behind another, bend to the bank and break
    // into lace on the last metre of sand.
    if(!still&&offshore<3.4){
      float phase=surge(p,clock)+4.4*offshore+1.6*r1.x;
      float crest=.5+.5*cos(phase),near=1.-smoothstep(.35,3.4,offshore);
      bend+=ground.ba*sin(phase)*near*.052;
      if(closeUp>.004||nearView>.4){
        vec2 u=p*.41+.05*r2+.02*r3+.035*ground.ba*sin(phase-.8);
        float net=readLong(bottom,u,alongX*.41,alongY*.41).b;
        float curl=pow(crest,11.)*near*near;
        // Behind a crest the foam opens into a net and thins away.
        float trail=pow(.5+.5*cos(phase-.75),3.)*near*near*near;
        foam=curl*(.3+.95*net+.9*r3.x)+.75*trail*smoothstep(.16,.62,net);
        foam+=(1.-smoothstep(.02,.15+.15*crest,offshore+.12*r2.x))*(.34+.6*net);
      }else foam=.5*pow(crest,9.)*near*near+.4*(1.-smoothstep(.02,.3,offshore));
    }else foam=.42*(1.-smoothstep(-.02,.16,offshore+.1*r1.x));
    foam=clamp(foam,0.,1.);
    // Look through the surface at a bed that stays where it is. The view
    // bends as it goes in, and the water takes the red out of it first.
    float down=sqrt(1.-(1.-horizon*horizon)*.565);
    vec3 through=exp(-depth*(.55+.8/down)*vec3(1.55,.47,.37));
    vec3 veil=mix(mix(vec3(.007,.092,.125),vec3(.045,.165,.2),west),deep,smoothstep(.35,2.05,depth));
    vec3 murk=mix(vec3(.12,.11,.15),veil,1.-through.g);
    if(through.g>.05&&distanceToEye<sounding){
      vec2 q=p+depth*sight*min(1.1,sqrt(1.-down*down)/down)+(bend+chop)*(1.1+2.6*depth);
      vec3 grain=readAt(weather,q*.137,alongX*.137,alongY*.137).rgb;
      const mat2 turn=mat2(.291,.118,-.118,.291);
      vec4 lie=readLong(bottom,turn*q+.021*grain.gb,turn*alongX,turn*alongY);
      // Shingle gathers in drifts, thickest on the shelf along each bank.
      float drifts=smoothstep(.44,.6,grain.r+.13*(1.-smoothstep(.1,1.7,offshore))-.05*depth);
      float cobble=smoothstep(.04,.3,lie.g*drifts);
      vec3 sand=mix(vec3(.155,.132,.17),vec3(.37,.235,.21),west)*(.6+.46*lie.a*(1.-.7*drifts)+.5*(grain.g-.45));
      vec3 shingle=mix(vec3(.066,.07,.112),vec3(.27,.205,.23),lie.r);
      shingle=mix(shingle,vec3(.24,.118,.13),smoothstep(.42,.5,lie.r)*(1.-smoothstep(.56,.64,lie.r)))*(1.+.5*west);
      vec3 bed=mix(sand*(1.-.4*drifts*(1.-cobble)),shingle*(.3+.95*lie.g),cobble);
      // Weed grows on the slope below the shelf.
      bed=mix(bed,vec3(.016,.066,.052)*(.5+grain.r),.72*smoothstep(.53,.7,grain.b+.1*r1.y)*smoothstep(.16,.6,depth));
      float focus=smoothstep(.02,.26,depth)*(1.-smoothstep(.6,2.3,depth))*(1.-smoothstep(.3*sounding,.85*sounding,distanceToEye));
      if(focus>.01){
        // Two nets of light slide across each other, and only the places
        // where both are bright stay lit. It flows without repeating.
        const mat2 warp=mat2(.186,.067,-.067,.186),weft=mat2(-.079,.214,.214,.079);
        float net=readLong(bottom,warp*q+2.1*drift+.055*r1,warp*alongX,warp*alongY).b;
        net=min(net,readLong(bottom,weft*q-2.4*drift.yx-.055*r1.yx,weft*alongX,weft*alongY).b);
        bed+=(bed+vec3(.03,.035,.04))*mix(vec3(1.5,2.6,2.7),vec3(3.6,2.5,1.75),west)*(net*(1.2+1.6*net))*focus;
      }
      // A film of shade where the water is thinnest reads as soaked sand.
      deep=bed*through*(.3+.7*brim)+veil*(1.-through);
      deep=mix(deep,murk,smoothstep(.7*sounding,sounding,distanceToEye));
    }else deep=murk;
  }
  // Seen low across the water, slopes toward and away from the eye count
  // for far more than slopes to the side, and draw every light out long.
  vec2 lean=sight*dot(bend,sight)*1.45+beside*dot(bend,beside)*.62;
  vec2 fine=lean+sight*dot(chop,sight)*1.3+beside*dot(chop,beside)*.62;
  vec3 normal=normalize(zenith+vec3(fine.x,0.,fine.y));
  vec3 reflectedRay=reflect(ray,normal);
  // The reflection of the night sky lives at infinity. Fine detail is
  // damped at grazing angles, including the relatively calm western lake.
  lean=mix(lean,fine,.3);
  vec3 dir=normalize(mix(reflect(ray,zenith),reflect(ray,normalize(zenith+vec3(lean.x,0.,lean.y))),.44+.56*nearView));
  vec3 reflected=heavens(dir);
  if(bank>.001){
    // Dark planting by night, and warm sand below the low sun.
    vec3 shade=mix(mix(vec3(.016,.02,.036),vec3(.035,.022,.038),west),vec3(.2,.105,.08),.7*sunlight(ray));
    reflected=mix(reflected,shade,.7*bank);
  }
  if(live>.5&&radius<64.&&pos.y<-.1){
    vec4 projected=mirrorView*vec4(pos,1.);
    vec2 slip=vec2(dot(bend+chop,beside)*.13,dot(bend+chop,sight)*.27);
    vec2 uv=projected.xy/projected.w*.5+.5+slip;
    vec4 object=textureLod(image,clamp(uv,.001,.999),0.);
    // A second look a little farther along the ripple smears bright windows
    // downward, as moving water does.
    object=.62*object+.38*textureLod(image,clamp(uv+vec2(.25,1.)*slip+vec2(0.,.011),.001,.999),0.);
    float frame=min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y));
    // The image already carries its opacity in its colour. Glows can add up
    // to more than one, which must not take light away from the sky.
    float cover=.94*smoothstep(0.,.018,frame);
    reflected=reflected*(1.-min(object.a,1.)*cover)+object.rgb*cover;
  }
  float facing=max(0.,dot(-ray,normal));
  float fresnel=.055+.83*pow(1.-min(facing,1.),2.9);
  // Along the very edge the film of water is too thin to mirror much.
  fresnel*=.2+.8*brim;
  vec3 color=mix(deep,reflected,fresnel);
  float razor=clamp(swell.g+.61*r1.x+.57*r2.y,0.,1.);
  color+=vec3(.147,.276,.316)*pow(razor,6.)*(.17+.83*nearView);
  // Ruffled water catches more of the open sky than the glassy lanes.
  color+=mix(vec3(.026,.062,.112),vec3(.088,.06,.1),west)*(.35+.4*(1.-nearView)+.5*gust)*(.6+swell.r)*(1.-.7*bank)*(.25+.75*brim);
  color+=vec3(.89,.446,.136)*rings;
  color+=mix(vec3(.17,.35,.42),vec3(.52,.36,.33),west)*min(crests,1.4);
  color=color*(1.-min(1.,1.3*lamplit))+vec3(.95,.44,.12)*lamplit;
  color=mix(color,mix(vec3(.36,.55,.68),vec3(.83,.64,.66),west)*(.8+.5*r2.y),foam*(.78-.2*smoothstep(20.,60.,distanceToEye)));
  // Plankton wake around Nyx as he wades and wherever a wave passes.
  if(radius<64.){
    vec2 near=p-wader.xy;
    float glow=wader.z*(1.-smoothstep(.25,3.1+.9*wader.w,length(near)+1.3*r1.x))*(.62+.38*wader.w)+min(.85,.8*shine);
    glow*=smoothstep(.03,.4,offshore);
    if(glow>.01){
      vec2 q=p+.12*sight+bend*.7+vec2(.06,-.04)*clock;
      color+=plankton(q,glow)*(1.-.5*fresnel)*(1.-smoothstep(12.,34.,distanceToEye));
      color+=vec3(.0,.105,.112)*glow*glow*(.55+1.5*r2.x+r1.y);
    }
  }
  if(pos.y>.5){
    // The tide leaves the lotus pool here and lights the water round its foot.
    vec2 foot=p-vec2(${(lotus.x-1).toFixed(1)},${lotus.z.toFixed(1)});
    float reach=length(foot);
    color+=vec3(.045,.22,.28)*(.5+.6*razor)/(1.+3.*dot(foot,foot));
    // Rings run out from the climbing column. Over the rest of the pool the
    // rain falls upward, and each drop leaves a ring closing on itself.
    color+=vec3(.05,.2,.23)*pow(.5+.5*cos(11.*reach-3.4*clock+3.*r1.x),6.)*exp(-.95*reach);
    vec2 u=p*1.15,cell=floor(u);
    vec3 h=chance(cell);
    float turn=fract(clock*(.16+.1*h.x)+h.y),ring=.42*(1.-turn);
    vec2 at=u-cell-.5-.2*(h.xz-.5);
    color+=vec3(.12,.36,.4)*(1.-smoothstep(.0,.045,abs(length(at)-ring)))*smoothstep(0.,.4,turn)*(1.-smoothstep(.86,1.,turn));
  }
  color=harborLight(color,p,sight,distanceToEye,swell.rg+r1*.73+r2*.42,.7*r3.x+.3*r2.y);
  if(radius<53.){
    vec3 lights[4];
    lights[0]=vec3(-4.,.68,5.47);lights[1]=vec3(-1.1,.56,1.);
    lights[2]=vec3(24.,1.61,-14.);lights[3]=vec3(-36.,.94,-10.);
    for(int j=0;j<4;j++){
      vec3 from=lights[j]-pos;
      float square=dot(from,from),aim=dot(reflectedRay,from)*inversesqrt(square);
      // Below this the gleam is fainter than one step of the screen's colours.
      if(aim>.9)color+=vec3(1.58,.813,.263)*pow(aim,88.)/(1.+square*.16);
    }
  }
  float glimmer=dot(reflectedRay,normalize(vec3(-1.,.06,-.561)));
  color+=vec3(.92,.392,.12)*pow(max(glimmer,0.),172.)*(.19+.79*razor);
  // Sharp points of light lie thickest on the road to the low sun, and a
  // few answer the stars everywhere else.
  float road=max(0.,dot(sight,vec2(-.872,-.489)));
  float shimmer=(.03+.95*pow(road,70.)*(.35+.65*west))*(.12+1.1*gust*gust)*(1.-foam)*(1.-bank);
  if(shimmer>.02&&distanceToEye<190.)
    color+=mix(vec3(.8,.95,1.15),vec3(1.9,1.12,.58),smoothstep(.55,.95,road))*shimmer*
      sparkle(p,max(.05,distanceToEye*.0062/sqrt(max(horizon,.045))));
  float vapor=smoothstep(47.,161.,distanceToEye+.93*swell.b+4.2*swell.r)*.717;
  vapor+=(1.-vapor)*(1.-smoothstep(.001,.084,horizon))*.87;
  // At the very edge, meet the same lower air as the sky dome even from
  // the highest jump on the outer parapets.
  vapor=max(vapor,smoothstep(${(globe.reach-42).toFixed(1)},${(globe.reach-6).toFixed(1)},radius));
  color=mix(color,nacre(ray),vapor);
  gl_FragColor=vec4(color,1.);
  #include <colorspace_fragment>
}`
// The latest disturbances, newest first. The shader is told how many are
// still alive and a circle that holds them all, and looks no farther.
function disturbances(clock){
  const drops=Array.from({length:waveCount},()=>new T.Vector4(0,0,-99,0)),stir=new T.Vector4(0,0,0,0)
  function ripple(x,z,strength=1){
    if(!(strength>0)||!Number.isFinite(x+z))return
    const time=clock?.value??0,last=drops[0]
    // Two touches at one spot in the same moment make one wave.
    if(stir.w&&time-last.z<.05&&(last.x-x)**2+(last.y-z)**2<.04){
      last.w=Math.max(last.w,Math.min(strength,2.5))
      return
    }
    const drop=drops.pop()
    drops.unshift(drop.set(x,z,time,Math.min(strength,2.5)))
    stir.w=Math.min(waveCount,stir.w+1)
  }
  function settle(time){
    let live=0,x0=1e9,x1=-1e9,z0=1e9,z1=-1e9
    for(let i=0;i<stir.w;i++){
      const drop=drops[i],age=time-drop.z
      // A clock that has been set back leaves no waves from its future.
      if(age<0||age>lifetime(drop.w))continue
      drops[i]=drops[live];drops[live++]=drop
      const reach=.45+1.02*age
      x0=Math.min(x0,drop.x-reach);x1=Math.max(x1,drop.x+reach)
      z0=Math.min(z0,drop.y-reach);z1=Math.max(z1,drop.y+reach)
    }
    stir.set(live?(x0+x1)/2:0,live?(z0+z1)/2:0,live?((x1-x0)**2+(z1-z0)**2)/4:0,live)
  }
  return {drops,stir,ripple,settle}
}
// A planted paw has a fixed world-space anchor. Keep the latest impacts
// newest first so the shader can stop at the first expired wave.
function footfalls(paws,ripple,wader){
  let contacts=0,grounded=true
  function splash({x,z},time,strength){
    const level=waterLevel(x,z)
    if(elevation(x,z)>level)return
    const wave=paws.pop()
    paws.unshift(wave.set(x,level,z,time))
    ripple(x,z,strength)
  }
  return (p,m,time)=>{
    if(!m||m.reset){
      for(const paw of paws)paw.w=-1
      contacts=0;grounded=true
      return
    }
    const feet=m.feet
    const planted=(feet[0].planted?1:0)|(feet[1].planted?2:0)
    if(m.grounded&&p.y<=lotus.y+.08){
      if(!grounded)splash(p,time,1.25)
      else{
        const touch=planted&~contacts
        for(let i=0;i<2;i++)if(touch&(1<<i))splash(feet[i],time,.42+.5*wader.w)
      }
    }
    contacts=planted
    grounded=m.grounded
  }
}

export function waters(scene,common){
  const mirror=new T.PerspectiveCamera()
  const reflection=new T.WebGLRenderTarget(512,320,{type:T.HalfFloatType,samples:4,resolveDepthBuffer:false})
  mirror.layers.set(2)
  const view=new T.Matrix4(),enabled={value:0},legs=[v(800),v(800)]
  const {drops,stir,ripple,settle}=disturbances(common.clock)
  // Nyx's place on the plan, how far he is in the water and how fast he goes.
  const wader={value:new T.Vector4(0,0,0,0)}
  const paws=Array.from({length:4},()=>new T.Vector4(0,0,0,-1)),step=footfalls(paws,ripple,wader.value)
  const ports=Array.from({length:11},()=>new T.Vector4(0,0,0,0))
  const glints=Array.from({length:8},()=>new T.Vector4(0,0,0,0)),lakeside=v()
  const shoals={value:openWater()}
  // How far off the bed can be made out. Light looks half as far.
  const sounding={value:52}
  const uniforms={...common,image:{value:reflection.texture},mirrorView:{value:view},live:enabled,walker:{value:legs},paws:{value:paws},
    drops:{value:drops},stir:{value:stir},wader,sounding,bottom:{value:lakebed()},
    ports:{value:ports},glints:{value:glints},lakeside:{value:lakeside},planet:{value:v(globe.x,globe.z,globe.coast)},shoals}
  const material=new T.ShaderMaterial({
    uniforms,vertexShader:`varying vec3 pos;void main(){
      pos=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);}`,
    fragmentShader:surface
  })
  // Let opaque coastline and buildings reject the expensive reflection
  // shader before it runs. Water still writes depth before the sky (16).
  const lagoon=mesh(scene,new T.CircleGeometry(lotus.r,72),material,lotus.x,lotus.y,lotus.z)
  lagoon.rotation.x=-Math.PI/2
  lagoon.renderOrder=9
  mesh(scene,seaMesh(),material).renderOrder=10
  scene.userData.steps=legs
  // Anything that touches the water may call this with its place on the plan
  // and a strength: about .5 for a paw, 1 for a leap and 2 for a house.
  scene.userData.ripple=ripple
  // What floats on the water shares its clock, its light and its swimmer.
  scene.userData.lake={wader,shoals,clock:common.clock,west:common.west}
  const dir=v(),clear=rgb(0),frustum=new T.Frustum(),bounds=new T.Box3()
  function walkersInView(){
    const walkers=scene.userData.movingFacades
    if(!walkers?.length)return true
    for(const house of walkers){
      // The facade anchor follows the floor, including the inn's kneeling
      // pose. An unplaced walker starts below the lake. Keep the pass if
      // any anchor is missing or hasn't been updated yet.
      if(!house)return true
      const {x,y,z,scale}=house
      if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(z)||
        !Number.isFinite(scale)||scale<=0||y<tide)return true
      // Enclose the 7.7 m roof plus roll, and leave room for the swinging
      // knees below the floor. The 5 m radius spans the extended gangway,
      // corner lamps and expanding foot rings at every heading.
      const r=5*scale
      bounds.min.set(x-r,tide-2.5*scale,z-r)
      bounds.max.set(x+r,y+9*scale,z+r)
      if(frustum.intersectsBox(bounds))return true
    }
    return false
  }
  const walkers=scene.userData.reflectors=[]
  scene.userData.releaseReflection=()=>reflection.dispose()
  function reflected(o){
    if(!o.visible)return false
    if(o.layers.test(mirror.layers)&&o.material?.visible){
      if(o.isSprite&&(!o.frustumCulled||frustum.intersectsSprite(o)))return true
      if((o.isMesh||o.isLine||o.isPoints)&&o.count!==0&&(!o.frustumCulled||frustum.intersectsObject(o)))return true
    }
    return o.children.some(reflected)
  }
  // Limit the reflected scene to walking houses. Their actual leg positions
  // feed the small capillary waves whether or not a reflection is requested.
  scene.userData.reflect=(renderer,camera,p,high,drawMirror)=>{
    enabled.value=0
    if(!high||p.x>2||p.z< -57||p.z>3)return
    camera.getWorldDirection(dir)
    mirror.position.copy(camera.position);mirror.position.y=2*tide-camera.position.y
    dir.y=-dir.y
    mirror.up.set(0,-1,0)
    mirror.lookAt(dir.add(mirror.position))
    mirror.projectionMatrix.copy(camera.projectionMatrix)
    mirror.updateMatrixWorld()
    view.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
    frustum.setFromProjectionMatrix(view)
    if(!walkersInView()||walkers.length&&!walkers.some(reflected))return
    renderer.getClearColor(clear)
    const alpha=renderer.getClearAlpha(),shadow=renderer.shadowMap.autoUpdate
    const target=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),mip=renderer.getActiveMipmapLevel()
    try{
      renderer.shadowMap.autoUpdate=false
      renderer.setRenderTarget(reflection);renderer.setClearColor(0,0)
      if(drawMirror)drawMirror(renderer,mirror)
      else renderer.render(scene.parent||scene,mirror)
    }finally{
      renderer.shadowMap.autoUpdate=shadow
      renderer.setRenderTarget(target,face,mip)
      renderer.setClearColor(clear,alpha)
    }
    enabled.value=1
  }
  // The eight lanterns standing nearest the western lake, spaced apart, each
  // with its height above the water. A circle round them bounds their reach.
  function lakeLamps(){
    const wet=(x,z)=>elevation(x,z)<tide-.02,banks=[],chosen=[]
    for(const l of scene.userData.lanterns||[]){
      if(l.x>-6||l.z>-5||l.z< -50)continue
      let reach=6
      for(let a=0;a<16&&reach>.5;a++)for(let d=.5;d<reach;d+=.5)
        if(wet(l.x+d*Math.sin(a*Math.PI/8),l.z+d*Math.cos(a*Math.PI/8))){reach=d;break}
      if(reach<6)banks.push({l,reach})
    }
    banks.sort((a,b)=>a.reach-b.reach)
    for(const {l} of banks)if(chosen.length<8&&chosen.every(o=>o.distanceTo(l)>4))chosen.push(l)
    if(!chosen.length)return
    const centre=chosen.reduce((sum,l)=>sum.add(l),v()).divideScalar(chosen.length)
    chosen.forEach((l,i)=>glints[i].set(l.x,l.y-tide,l.z,1))
    lakeside.set(centre.x,centre.z,(Math.max(...chosen.map(l=>Math.hypot(l.x-centre.x,l.z-centre.z)))+18)**2)
  }
  // The inn sets its feet down one after the other. A foot that has just
  // come down through the surface makes the heaviest wave on the lake.
  const lifted=[false,false]
  function strides(){
    for(let i=0;i<2;i++){
      const {x,y,z}=legs[i],up=y>tide+.24
      if(lifted[i]&&!up&&y<tide+.2&&y>tide-.3&&elevation(x,z)<tide)ripple(x,z,2)
      lifted[i]=up||lifted[i]&&y>=tide+.2
    }
  }
  let surveyed=false,last=0,lastX=0,lastZ=0
  function wade(p,m,time){
    const dt=Math.min(.1,Math.max(0,time-last)),w=wader.value
    last=time
    const wet=!!m&&p.y<waterLevel(p.x,p.z)+.12&&elevation(p.x,p.z)<waterLevel(p.x,p.z)
    // A jump through a door or across the map is not a stroke.
    const step=Math.hypot(p.x-lastX,p.z-lastZ),speed=dt>0&&step<1?step/dt:0
    lastX=p.x;lastZ=p.z
    w.x=p.x;w.y=p.z
    w.z=T.MathUtils.damp(w.z,wet?1:0,wet?5:1.6,dt)
    w.w=T.MathUtils.damp(w.w,wet?Math.min(1,speed/5):0,3,dt)
  }
  return (p,stride)=>{
    if(!surveyed){
      surveyed=true
      lakeLamps()
      if(scene.userData.shoals)shoals.value=scene.userData.shoals.map
      const near=(scene.userData.harbors||[]).filter(o=>!o.far)
      near.slice(0,ports.length).forEach((o,i)=>{
        // The two playable quays flare out below their walkable rims.
        const radius=o===brass||o===pearl?o.r+1.65:o.r
        const warmth=o===brass?.9:o===pearl?.12:i%4===1?.72:.9
        ports[i].set(o.x,o.z,radius,warmth)
      })
    }
    const time=common.clock.value
    sounding.value=scene.userData.reduced?26:52
    step(p,stride,time)
    wade(p,stride,time)
    strides()
    settle(time)
  }
}
