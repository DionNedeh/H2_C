import {celestialFrame} from './starfield.js'
import {reads} from './noise.js'

// From the outer quays a cloud bank can be 466 m away. Pack only the depth
// of the distant ranges and clouds into the last stretch of the 418 m
// frustum. The angular position, texture coordinates and parallax stay put.
export const horizonProjection=`
  if(gl_Position.w>388.){
    float depth=388.+.27*(gl_Position.w-388.);
    gl_Position.z+=projectionMatrix[3].z*(gl_Position.w/depth-1.);
  }
`

// Shared with the view through portholes and the water surface. Directions
// are in world space, so the moons remain in the same part of the sky.
export const dusk=`
${celestialFrame}
${reads}
uniform sampler2D panorama,weather;
uniform float west,clock,aurora,secondMoon;

float sunlight(vec3 ray){
  return smoothstep(.23,.99,-ray.x-.115*ray.z);
}
vec3 nacre(vec3 ray){
  float warm=sunlight(ray);
  return mix(vec3(.168,.101,.35),vec3(.91,.397,.277),.15*west+.85*warm);
}
// The same two gaps interrupt the bright rings and the shadow they cast.
float ringDust(float r,float blur){
  float dust=smoothstep(1.09-blur,1.19+blur,r)*(1.-smoothstep(2.22-blur,2.275+blur,r));
  dust*=.063+.937*smoothstep(.017,.035+blur,abs(r-1.824));
  return dust*(.41+.59*smoothstep(.0,.014+blur,abs(r-2.042)));
}
// How far the ray turns from one pixel to the next is handed in, and every
// slope below is worked out from that. A slope measured inside a branch makes
// some drivers run the branch for the whole screen, planet, moons and all.
// A puddle hands in one small turn for every pixel, since its breeze bends the
// ray faster than the picture does.
vec3 heavens(vec3 ray,vec3 rayX,vec3 rayY){
  float altitude=asin(clamp(ray.y,-1.,1.));
  float azimuth=abs(ray.y)>.99999?0.:atan(ray.x,-ray.z);
  vec2 st=vec2(.5+azimuth/6.283185,.523+altitude*.427);
  st.y=clamp(st.y,.005,.996);
  // The edge of the painted lilac planet crosses the panorama seam.
  // Reflect its limb and graduate the overlap into the adjacent stars.
  float mirror=smoothstep(.79,.875,st.x);
  float level=max(dot(ray.xz,ray.xz),1e-6);
  vec2 derivX=vec2((ray.x*rayX.z-ray.z*rayX.x)/level*.1591549,.427*rayX.y*inversesqrt(level));
  vec2 derivY=vec2((ray.x*rayY.z-ray.z*rayY.x)/level*.1591549,.427*rayY.y*inversesqrt(level));
  vec3 space=readAt(panorama,st,derivX,derivY).rgb;
  if(mirror>0.){
    vec2 flip=vec2(-1.,1.);
    space=mix(space,readAt(panorama,vec2(1.-st.x,st.y),derivX*flip,derivY*flip).rgb,mirror);
  }
  // The top row of the panorama would stretch into spokes at the pole.
  space=mix(space,vec3(.006,.005,.034),smoothstep(.918,.996,st.y));
  float shore=sunlight(ray);
  float warm=clamp(.47*west+.74*shore,0.,1.);
  vec3 air=nacre(ray);
  space*=mix(vec3(.735,.83,1.12),vec3(.58,1.11,1.),warm);
  // Blue hour above the sunset, clear and deep rather than grey.
  space=mix(space,vec3(.016,.062,.185)+.52*space,warm*.6);
  space=mix(space,air,(1.-smoothstep(-.115,.211,ray.y))*(.57+.26*warm));
  space+=vec3(.042,.021,.053)*exp(-abs(ray.y)*10.);
  float d=dot(ray,giantPole);
  if(d>.69){
    vec2 q=giantFace(ray),qX=giantFace(rayX),qY=giantFace(rayY);
    float radius=length(q);
    vec3 day=normalize(vec3(.74,-.42,.4));
    // In the planet's tilted frame the disc has unit radius. Intersect
    // the view with the ring plane, then trace sunlight past the globe.
    vec3 point=vec3(q,-ringSlope*q.y);
    float ring=length(point);
    float aa=clamp((abs(dot(point,vec3(qX,-ringSlope*qX.y)))+abs(dot(point,vec3(qY,-ringSlope*qY.y))))/max(ring,.01),.002,.12);
    float mask=ringDust(ring,aa);
    vec3 belt=vec3(0.);
    if(mask>0.){
      // Hundreds of ringlets. The weather field varies their weight, and each
      // finer set of them melts away where the rings run edge-on.
      float lane=readAt(weather,vec2(ring*1.31,.413),vec2(aa*1.31,0.),vec2(0.)).r;
      float grain=lane+.17*cos(61.*ring+6.*lane)*(1.-smoothstep(.03,.08,aa));
      grain+=.15*sin(149.*ring)*(1.-smoothstep(.011,.034,aa));
      grain+=.13*cos(331.*ring)*(1.-smoothstep(.004,.015,aa));
      float bright=.5+.5*smoothstep(1.2,1.5,ring)*(1.-.45*smoothstep(1.84,2.25,ring));
      belt=mix(vec3(.42,.2,.31),vec3(1.42,.82,.47),smoothstep(.2,.78,grain))*bright*(.34+1.02*grain);
      // The inner veil of blue dust that the bright rings rise out of.
      belt=mix(vec3(.24,.21,.46),belt,smoothstep(1.16,1.36,ring));
      // The globe throws a clean-edged shadow across the rings behind it.
      float clearance=length(point-day*min(0.,dot(point,day)));
      belt*=mix(vec3(.045,.05,.13),vec3(1.),smoothstep(.965-aa,1.035+aa,clearance));
      mask*=mix(.6,.86,smoothstep(-.31,.31,point.z))*(.52+.48*smoothstep(.2,.62,grain));
    }
    // Air round the globe, bright on the side of the day.
    float limb=dot(q,day.xy)/max(radius,.01);
    space+=mix(vec3(.03,.035,.1),vec3(.25,.125,.062),smoothstep(-.5,.8,limb))*exp(-9.*abs(radius-1.));
    if(radius<1.008){
      vec3 n=vec3(q,sqrt(max(0.,1.-radius*radius)));
      vec2 land=vec2(atan(n.x,max(.001,n.z))*.227+.0027*clock,n.y*.68);
      vec2 bend=vec2(.227/max(n.z,.06),.68),landX=qX*bend,landY=qY*bend;
      vec3 plume=readAt(weather,land*.76,landX*.76,landY*.76).rgb-.5;
      vec3 wisps=readAt(weather,land*vec2(1.47,3.)+.107*plume.rg,landX*vec2(1.47,3.),landY*vec2(1.47,3.)).rgb-.5;
      // One old storm rides between two belts and folds them round itself.
      vec2 eye=vec2(atan(n.x,max(.001,n.z))+.21,(n.y+.33)*2.5);
      float storm=exp(-15.*dot(eye,eye));
      float a=q.y+.072*n.z+.04*plume.r+.031*plume.b+.026*wisps.g+.012*wisps.b;
      a+=storm*(.075*sin(8.*eye.x+5.*eye.y)+.05);
      float detail=.5+.19*cos(42.*a)+.1*sin(106.*a)+.23*cos(a*14.+sin(q.x*5.))+.24*wisps.r;
      vec3 col=mix(vec3(.07,.042,.17),vec3(.46,.15,.23),smoothstep(.06,.5,detail));
      col=mix(col,vec3(1.1,.6,.3),smoothstep(.42,.9,detail));
      col=mix(col,vec3(1.1,.44,.22),storm*.72);
      // Cool lilac hoods over both poles.
      col=mix(col,vec3(.2,.2,.46)*(.7+.5*detail),.66*smoothstep(.45,.93,abs(q.y+.06)));
      // Only rays that cross the rings on their way to the sun lose light.
      float path=-(ringSlope*n.y+n.z)/(ringSlope*day.y+day.z);
      float shade=smoothstep(.0,.05,path)*ringDust(length(n+path*day),.022);
      float noon=dot(n,day);
      // A soft terminator: the last of the day reddens before it goes.
      float lit=smoothstep(-.13,.55,noon);
      vec3 sunshine=mix(vec3(1.05,.42,.3),vec3(1.2,1.12,1.02),smoothstep(.0,.5,noon))*lit;
      col*=vec3(.052,.062,.14)+sunshine*(1.-.66*shade);
      col*=.5+.5*n.z;
      vec3 rim=mix(vec3(.2,.2,.62),vec3(1.02,.47,.23),smoothstep(-.35,.45,noon));
      col+=rim*pow(1.-n.z,2.6)*(.35+.65*smoothstep(-.4,.3,noon));
      // The far side takes the colour of the sky it hangs in.
      col+=space*.26*(1.-lit);
      col=mix(col,air,.2*(1.-smoothstep(.06,.41,ray.y)));
      float cover=1.-smoothstep(.996,1.004,radius);
      space=mix(space,col,cover);
      if(point.z<0.)mask*=1.-cover;
    }
    space=mix(space,belt,min(mask,1.));
    // Three small moons keep to the plane of the rings.
    for(int i=0;i<3;i++){
      float n=float(i),turn=2.35+2.21*n+clock*(.0042-.0011*n),size=.047-.009*n;
      vec3 at=(2.52+.41*n)*vec3(cos(turn),sin(turn)*vec2(1.,-ringSlope)/sqrt(1.+ringSlope*ringSlope));
      vec2 disc=(q-at.xy)/size;
      float r=length(disc);
      if(r>1.3||at.z<0.&&radius<1.)continue;
      vec3 up=vec3(disc,sqrt(max(0.,1.-r*r)));
      vec3 pale=mix(vec3(.95,.72,.62),vec3(.6,.74,.98),n*.5);
      float dust=readAt(weather,disc*.13+n*.31,qX*.13/size,qY*.13/size).r;
      vec3 ball=pale*(.06+1.05*smoothstep(-.08,.7,dot(up,day)))*(.66+.55*dust);
      space=mix(space,ball,1.-smoothstep(1.-.09-aa,1.+aa,r));
    }
    float dawn=length(q-vec2(.033,-1.248));
    space+=vec3(1.14,.46,.15)*(.136/(dawn+.12)+1.91*(1.-smoothstep(.072,.087,dawn)))*smoothstep(.69,.91,d);
  }
  // Light from the windows settles into a permanent veil across the north.
  // Use a world direction so the same strands are visible through glass
  // and in the sea as Nyx travels between the islands.
  // Even at full sway the low hem cannot dip below
  // .345 - .056 * (1 + .42 + .17) - .021. Spare the waves near the horizon.
  if(aurora>.001&&ray.y>.23){
    // Two curtains hang from the same winding line, one behind the other.
    // The line itself wanders, and light runs along it like a breath.
    float k=ray.x*4.+ray.z*1.64;
    float fold=sin(k*1.67+clock*.071)+.42*sin(k*4.07-clock*.113)+.17*sin(k*9.3+clock*.19);
    float band=ray.y-.345-.056*fold;
    float back=ray.y-.47-.043*sin(k*2.3+1.7-clock*.06)-.02*sin(k*6.1+clock*.09);
    // Below the hem of both there is nothing, and nothing to read.
    if(max(band,back)>-.021){
      float breath=.72+.28*sin(k*1.13-clock*.21)+.16*sin(k*2.9+clock*.137);
      float kX=rayX.x*4.+rayX.z*1.64,kY=rayY.x*4.+rayY.z*1.64;
      vec3 threads=readAt(weather,vec2(k*.73+.05*fold+clock*.0047,band*.06+.04*sin(k)),vec2(.8*kX,.06*rayX.y),vec2(.8*kY,.06*rayY.y)).rgb;
      float rays=readAt(weather,vec2(k*2.9-clock*.0083+.11*threads.g,.31+band*.05),vec2(3.*kX,.05*rayX.y),vec2(3.*kY,.05*rayY.y)).r;
      float height=.2+.15*threads.b;
      float light=smoothstep(-.013,.02,band)*exp(-max(0.,band)/height*2.1)*(1.-smoothstep(.3,.52,band));
      vec3 silk=mix(vec3(.05,.93,.66),vec3(.22,.42,1.),smoothstep(.01,.13,band));
      silk=mix(silk,vec3(.83,.17,.83),smoothstep(.1,.3,band));
      vec3 curtain=light*silk*(.05+.95*smoothstep(.3,.78,rays)*(.3+threads.r));
      float hem=abs(band-.006-.011*threads.g);
      curtain+=vec3(.1,.33,.2)*(1.-smoothstep(.001,.024,hem))*(.25+.9*rays);
      curtain+=vec3(.16,.13,.5)*smoothstep(-.02,.03,back)*exp(-max(0.,back)*9.)*smoothstep(.34,.8,threads.b)*.42;
      space+=aurora*breath*curtain*(.59-.41*ray.z);
    }
  }
  // The last lanterns make a little moon. The unlit side still catches
  // the blue of the sea. This function also shades the reflected sky.
  if(aurora>.001&&ray.y>0.03&&secondMoon>0.&&dot(ray,moonPole)>.937){
    vec3 tangent=normalize(cross(moonPole,vec3(0.,1.,0.))),upright=cross(tangent,moonPole);
    vec2 xy=vec2(dot(ray,tangent),dot(ray,upright))*12.7;
    float radius=length(xy);
    vec3 color=space+vec3(.36,.24,.43)*exp(-1.46*abs(radius-1.));
    if(radius<1.02){
      vec3 n=vec3(xy,sqrt(max(0.,1.-dot(xy,xy))));
      vec2 uv=n.xy*.23+.017*clock*vec2(.21,0.);
      vec2 uvX=vec2(dot(rayX,tangent),dot(rayX,upright))*2.921,uvY=vec2(dot(rayY,tangent),dot(rayY,upright))*2.921;
      float dust=readAt(weather,uv,uvX,uvY).b+.46*readAt(weather,uv*4.3,uvX*4.3,uvY*4.3).r;
      float noon=dot(n,normalize(vec3(-.96,.26,-.43)));
      float phase=smoothstep(-.026,.143,noon+.059*(dust-.73));
      vec3 earthshine=vec3(.112,.146,.379)*(.66+.42*n.z-.17*n.y);
      vec3 day=vec3(1.73,1.32,.88)*(.54+.71*max(0.,noon));
      vec3 disc=mix(earthshine,day,phase)*(.66+.55*dust);
      disc+=pow(1.-n.z,3.)*mix(vec3(.32,.68,.91),vec3(1.,.78,.45),phase);
      color=mix(color,disc,1.-smoothstep(.991,1.008,radius));
    }
    space=mix(space,color,secondMoon);
  }
  // At train height the viewer sees farther down the curve of the sea.
  // The lower atmosphere and ocean share the same scattering color.
  return mix(air,space,smoothstep(-.29,.022,ray.y));
}
vec3 heavens(vec3 ray){return heavens(ray,dFdx(ray),dFdy(ray));}
`
