import {celestialFrame} from './starfield.js'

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
vec3 heavens(vec3 ray){
  float altitude=asin(clamp(ray.y,-1.,1.));
  float azimuth=abs(ray.y)>.99999?0.:atan(ray.x,-ray.z);
  vec2 st=vec2(.5+azimuth/6.283185,.523+altitude*.427);
  st.y=clamp(st.y,.005,.996);
  // The edge of the painted lilac planet crosses the panorama seam.
  // Reflect its limb and graduate the overlap into the adjacent stars.
  float mirror=smoothstep(.79,.875,st.x);
  vec2 derivX=dFdx(st),derivY=dFdy(st);
  derivX.x-=floor(derivX.x+.5);
  derivY.x-=floor(derivY.x+.5);
  vec3 space=textureGrad(panorama,st,derivX,derivY).rgb;
  if(mirror>0.){
    vec2 flip=vec2(-1.,1.);
    space=mix(space,textureGrad(panorama,vec2(1.-st.x,st.y),derivX*flip,derivY*flip).rgb,mirror);
  }
  // The top row of the panorama would stretch into spokes at the pole.
  space=mix(space,vec3(.006,.005,.034),smoothstep(.918,.996,st.y));
  float shore=sunlight(ray);
  float warm=clamp(.47*west+.74*shore,0.,1.);
  vec3 air=nacre(ray);
  space*=mix(vec3(.735,.83,1.12),vec3(.58,1.11,1.),warm);
  space=mix(space,vec3(.017,.111,.157)+.33*space,warm*.61);
  space=mix(space,air,(1.-smoothstep(-.115,.211,ray.y))*(.57+.26*warm));
  space+=vec3(.042,.021,.053)*exp(-abs(ray.y)*10.);
  float d=dot(ray,giantPole);
  if(d>.69){
    vec2 q=giantFace(ray);
    float radius=length(q);
    vec3 day=normalize(vec3(.72,-.48,.49));
    // In the planet's tilted frame the disc has unit radius. Intersect
    // the view with the ring plane, then trace sunlight past the globe.
    vec3 point=vec3(q,-ringSlope*q.y);
    float ring=length(point);
    float aa=clamp(fwidth(ring),.002,.12);
    float mask=ringDust(ring,aa);
    vec3 belt=vec3(0.);
    if(mask>0.){
      float striation=.45+.15*cos(43.*ring)*(1.-smoothstep(.035,.097,aa));
      striation+=.141*sin(104.*ring)*(1.-smoothstep(.014,.047,aa));
      striation+=.17*cos(223.*ring)*(1.-smoothstep(.004,.021,aa));
      belt=mix(vec3(.61,.325,.384),vec3(1.32,.72,.388),striation)*(.33+striation);
      float clearance=length(point-day*min(0.,dot(point,day)));
      belt*=mix(vec3(.32,.39,.72),vec3(1.),smoothstep(.89-aa,1.09+aa,clearance));
      mask*=mix(.46,.64,smoothstep(-.31,.31,point.z));
    }
    space+=vec3(.127,.082,.043)*exp(-7.*abs(radius-1.));
    if(radius<1.008){
      vec3 n=vec3(q,sqrt(max(0.,1.-radius*radius)));
      vec2 land=vec2(atan(n.x,max(.001,n.z))*.227+.0027*clock,n.y*.68);
      vec3 plume=texture2D(weather,land*.76).rgb-.5;
      vec3 wisps=texture2D(weather,land*vec2(1.47,3.)+.107*plume.rg).rgb-.5;
      float a=q.y+.072*n.z+.04*plume.r+.031*plume.b+.022*wisps.g+.008*wisps.b;
      float detail=.5+.161*cos(42.*a)+.085*sin(106.*a)+.198*cos(a*14.+sin(q.x*5.))+.175*wisps.r;
      vec3 col=mix(vec3(.131,.121,.275),vec3(.96,.558,.34),smoothstep(.03,.94,detail));
      col=mix(col,vec3(.189,.256,.409),.41*smoothstep(.28,.59,q.y));
      // Only rays that cross the rings on their way to the sun lose light.
      float path=-(ringSlope*n.y+n.z)/(ringSlope*day.y+day.z);
      float shade=smoothstep(.0,.08,path)*ringDust(length(n+path*day),.045);
      float noon=dot(n,day);
      col*=vec3(.25,.29,.48)+max(0.,noon)*(1.-.48*shade);
      vec3 rim=mix(vec3(.23,.27,.69),vec3(.87,.39,.19),smoothstep(-.45,.39,noon));
      col+=rim*pow(1.-n.z,2.);
      col=mix(col,air,.29*(1.-smoothstep(.06,.41,ray.y)));
      float cover=1.-smoothstep(.995,1.005,radius);
      space=mix(space,col,cover);
      if(point.z<0.)mask*=1.-cover;
    }
    space=mix(space,belt,mask);
    float dawn=length(q-vec2(.033,-1.248));
    space+=vec3(1.14,.46,.15)*(.136/(dawn+.12)+1.91*(1.-smoothstep(.072,.087,dawn)))*smoothstep(.69,.91,d);
  }
  // Light from the windows settles into a permanent veil across the north.
  // Use a world direction so the same strands are visible through glass
  // and in the sea as Nyx travels between the islands.
  if(aurora>.001&&ray.y>0.03){
    float k=ray.x*4.+ray.z*1.64;
    float fold=sin(k*1.67+clock*.13)+.42*sin(k*4.07-clock*.26);
    float band=ray.y-.356-.051*fold;
    vec3 threads=texture2D(weather,vec2(k*.73+band*.77+clock*.017,band*.21+.04*sin(k))).rgb;
    float light=smoothstep(-.03,.027,band)*(1.-smoothstep(.02,.32,band));
    vec3 silk=mix(vec3(.073,.884,.71),vec3(.7,.17,.94),smoothstep(.027,.235,band));
    float hem=abs(band+.021*threads.g-.018);
    vec3 curtain=light*silk*(.062+.38*threads.r*threads.r+.073*threads.b);
    curtain+=vec3(.063,.156,.107)*(1.-smoothstep(.002,.031,hem))*(.31+threads.g);
    space+=aurora*curtain*(.59-.41*ray.z);
    // The last lanterns make a little moon. The unlit side still catches
    // the blue of the sea. This function also shades the reflected sky.
    if(secondMoon>0.&&dot(ray,moonPole)>.937){
      vec3 tangent=normalize(cross(moonPole,vec3(0.,1.,0.)));
      vec2 xy=vec2(dot(ray,tangent),dot(ray,cross(tangent,moonPole)))*12.7;
      float radius=length(xy);
      vec3 color=space+vec3(.36,.24,.43)*exp(-1.46*abs(radius-1.));
      if(radius<1.02){
        vec3 n=vec3(xy,sqrt(max(0.,1.-dot(xy,xy))));
        vec2 uv=n.xy*.23+.017*clock*vec2(.21,0.);
        float dust=texture2D(weather,uv).b+.46*texture2D(weather,uv*4.3).r;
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
  }
  // At train height the viewer sees farther down the curve of the sea.
  // The lower atmosphere and ocean share the same scattering color.
  return mix(air,space,smoothstep(-.29,.022,ray.y));
}
`
