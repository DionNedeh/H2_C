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
uniform sampler2D panorama,weather;
uniform float west,clock,aurora,secondMoon;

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
  // Light from the windows settles into a permanent veil across the north.
  // Use a world direction so the same strands are visible through glass
  // and in the sea as Nyx travels between the islands.
  if(aurora>.001&&ray.y>0.03){
    float k=ray.x*4.+ray.z*1.64;
    float fold=sin(k*1.67+clock*.13)+.42*sin(k*4.07-clock*.26);
    float band=ray.y-.356-.051*fold;
    float threads=texture2D(weather,vec2(k*.73+band*.77+clock*.017,band*.21+.04*sin(k))).r;
    float light=smoothstep(-.03,.027,band)*(1.-smoothstep(.02,.32,band));
    vec3 silk=mix(vec3(.073,.884,.71),vec3(.7,.17,.94),smoothstep(.027,.235,band));
    space+=aurora*light*silk*(.083+.4*threads*threads)*(.59-.41*ray.z);
    // The last lanterns make a little moon. The unlit side still catches
    // the blue of the sea. This function also shades the reflected sky.
    vec3 pole=normalize(vec3(-.397,.426,-1.));
    if(secondMoon>0.&&dot(ray,pole)>.937){
      vec3 tangent=normalize(cross(pole,vec3(0.,1.,0.)));
      vec2 xy=vec2(dot(ray,tangent),dot(ray,cross(tangent,pole)))*12.7;
      float radius=length(xy);
      vec3 color=space+vec3(.36,.24,.43)*exp(-1.46*abs(radius-1.));
      if(radius<1.02){
        vec3 n=vec3(xy,sqrt(max(0.,1.-dot(xy,xy))));
        vec2 uv=n.xy*.23+.017*clock*vec2(.21,0.);
        float dust=texture2D(weather,uv).b+.46*texture2D(weather,uv*4.3).r;
        float phase=smoothstep(.022,.104,dot(n,normalize(vec3(-.96,.26,-.43))));
        vec3 disc=mix(vec3(.146,.171,.42),vec3(1.51,1.18,.81),phase)*(.66+.55*dust);
        disc+=pow(1.-n.z,3.)*vec3(.32,.68,.91);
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
