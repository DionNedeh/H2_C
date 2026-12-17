// Shared with the view through portholes and the water surface. Directions
// are in world space, so the moons remain in the same part of the sky.
export const dusk=`
uniform sampler2D panorama,weather;
uniform float west,clock;

float sunlight(vec3 ray){
  return smoothstep(.23,.99,-ray.x-.115*ray.z);
}
vec3 nacre(vec3 ray){
  float warm=sunlight(ray);
  return mix(vec3(.168,.101,.35),vec3(.91,.397,.277),.15*west+.85*warm);
}
vec3 heavens(vec3 ray){
  float altitude=asin(clamp(ray.y,-1.,1.));
  vec2 st=vec2(.5+atan(ray.x,-ray.z)/6.283185,.523+altitude*.427);
  st.y=clamp(st.y,.005,.996);
  // The edge of the painted lilac planet crosses the panorama seam.
  // Reflect its limb and graduate the overlap into the adjacent stars.
  float mirror=smoothstep(.79,.875,st.x);
  vec2 derivX=dFdx(st),derivY=dFdy(st);
  derivX.x-=floor(derivX.x+.5);
  derivY.x-=floor(derivY.x+.5);
  vec3 space=textureGrad(panorama,st,derivX,derivY).rgb;
  if(mirror>0.)space=mix(space,textureGrad(panorama,vec2(1.-st.x,st.y),derivX,derivY).rgb,mirror);
  float shore=sunlight(ray);
  float warm=clamp(.47*west+.74*shore,0.,1.);
  vec3 air=nacre(ray);
  space*=mix(vec3(.735,.83,1.12),vec3(.58,1.11,1.),warm);
  space=mix(space,vec3(.017,.111,.157)+.33*space,warm*.61);
  space=mix(space,air,(1.-smoothstep(-.115,.211,ray.y))*(.57+.26*warm));
  space+=vec3(.042,.021,.053)*exp(-abs(ray.y)*10.);
  // Swirling bands curve around the globe and fore rings cast a soft shadow.
  vec3 center=normalize(vec3(-1.,.329,-.25));
  float d=dot(ray,center);
  if(d>.69){
    vec3 side=normalize(cross(center,vec3(0.,1.,0.)));
    vec2 p=vec2(dot(ray,side),dot(ray,cross(side,center)))/.213;
    float radius=length(p);
    vec2 q=mat2(.974,-.224,.224,.974)*p;
    float ring=length(q*vec2(1.,5.29));
    float aa=max(.002,fwidth(ring));
    float striation=.45+.141*sin(104.*ring)+.15*cos(43.*ring);
    striation+=.17*cos(223.*ring)*(1.-smoothstep(.004,.021,aa));
    float mask=smoothstep(1.09,1.19,ring)*(1.-smoothstep(2.22,2.275,ring));
    mask*=.063+.937*smoothstep(.017,.035+aa,abs(ring-1.824));
    mask*=.41+.59*smoothstep(.0,.014+aa,abs(ring-2.042));
    vec3 belt=mix(vec3(.61,.325,.384),vec3(1.32,.72,.388),striation)*(.33+striation);
    space+=belt*mask*.36;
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
      col*=.45+max(0.,dot(n,normalize(vec3(.81,-.23,.48))));
      col*=1.-mask*.115*smoothstep(-.1,.03,-q.y);
      col+=vec3(.68,.285,.162)*pow(1.-n.z,2.);
      col=mix(col,air,.29*(1.-smoothstep(.06,.41,ray.y)));
      space=mix(space,col,.94*(1.-smoothstep(.995,1.005,radius)));
      if(q.y<0.)space+=belt*mask*.6;
    }
    float dawn=length(p-vec2(.312,-1.209));
    space+=vec3(1.14,.46,.15)*(.136/(dawn+.12)+1.91*(1.-smoothstep(.072,.087,dawn)))*smoothstep(.69,.91,d);
  }
  // At train height the viewer sees farther down the curve of the sea.
  // The lower atmosphere and ocean share the same scattering color.
  return mix(air,space,smoothstep(-.29,.022,ray.y));
}
`
