import * as T from 'three'

// The last pass: the drawn scene, its halation and the light in the air come
// together and take the colours of the evening. Each island leans its shade
// and its lamplight a little its own way, blended by where Nyx stands.
const tone=(shade,gleam,depths)=>({shade:new T.Vector3(...shade),gleam:new T.Vector3(...gleam),depths:new T.Vector3(...depths)})
const tones={
  vesper:tone([.93,.945,1.13],[1.035,1,.955],[.0008,.0006,.0028]),
  copper:tone([1.0,.94,1.05],[1.05,1,.93],[.0014,.0007,.0022]),
  reef:tone([.89,.995,1.09],[1.01,1.005,.975],[.0004,.001,.0026]),
  indoors:tone([1.0,.965,1.03],[1.03,1,.955],[.0012,.0007,.0014])
}
export function toneFor(uniforms,{copper=0,reef=0,inside=false}={}){
  for(const key in tones.vesper){
    const out=uniforms[key].value
    if(inside)out.copy(tones.indoors[key])
    else out.copy(tones.vesper[key]).lerp(tones.copper[key],copper).lerp(tones.reef[key],reef)
  }
  uniforms.frame.value=inside?.3:.4
}

export function gradeMaterial({image,bloom,haze}){
  return new T.ShaderMaterial({
    depthTest:false,depthWrite:false,
    uniforms:{dither:{value:false},image:{value:image},bloom:{value:bloom},haze:{value:haze},
      stretch:{value:false},imageSize:{value:new T.Vector2(1,1)},hazeSize:{value:new T.Vector2(1,1)},
      shade:{value:new T.Vector3(1,1,1)},gleam:{value:new T.Vector3(1,1,1)},depths:{value:new T.Vector3()},frame:{value:.4}},
    vertexShader:'varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`varying vec2 coord;uniform sampler2D image,bloom,haze;uniform bool dither,stretch;uniform vec2 imageSize,hazeSize;
    uniform vec3 shade,gleam,depths;uniform float frame;
    // A Catmull-Rom enlargement. Linear filtering folds its sixteen reads
    // into nine. It keeps more of the fine detail than the browser would.
    vec3 sharp(vec2 uv){
      vec2 p=uv*imageSize,c=floor(p-.5)+.5,f=p-c;
      vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f);
      vec2 w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2;
      vec2 a=(c-1.)/imageSize,b=(c+w2/w)/imageSize,d=(c+2.)/imageSize;
      vec3 sum=
        (texture2D(image,a).rgb*w0.x+texture2D(image,vec2(b.x,a.y)).rgb*w.x+texture2D(image,vec2(d.x,a.y)).rgb*w3.x)*w0.y+
        (texture2D(image,vec2(a.x,b.y)).rgb*w0.x+texture2D(image,b).rgb*w.x+texture2D(image,vec2(d.x,b.y)).rgb*w3.x)*w.y+
        (texture2D(image,vec2(a.x,d.y)).rgb*w0.x+texture2D(image,vec2(b.x,d.y)).rgb*w.x+texture2D(image,d).rgb*w3.x)*w3.y;
      // Stay within the four nearest pixels, so bright lamps gain no dark rings.
      ivec2 last=ivec2(imageSize)-1,q=clamp(ivec2(c-.5),ivec2(0),last),r=min(q+1,last);
      vec3 s=texelFetch(image,q,0).rgb,t=texelFetch(image,ivec2(r.x,q.y),0).rgb;
      vec3 u=texelFetch(image,ivec2(q.x,r.y),0).rgb,v=texelFetch(image,r,0).rgb;
      return clamp(sum,min(min(s,t),min(u,v)),max(max(s,t),max(u,v)));
    }
    vec3 airlight(vec2 uv){
      vec2 o=1./hazeSize,e=vec2(o.x,-o.y);
      return .25*(texture2D(haze,uv+o).rgb+texture2D(haze,uv-o).rgb+texture2D(haze,uv+e).rgb+texture2D(haze,uv-e).rgb);
    }
    // The curve of the picture. It never quite reaches one, so the brightest
    // lamp still has a colour and the paint round it a shape.
    vec3 develop(vec3 c){
      c=pow(c,vec3(1.15,1.13,1.11));
      return .98*(1.-exp(-1.27*c));
    }
    void main(){
      vec4 glow=texture2D(bloom,coord);
      vec3 c=stretch?sharp(coord):texture2D(image,coord).rgb;
      // The wide blur carries the brightness of the neighbourhood along in
      // its alpha. Leaning each pixel away from it opens up flat shadow and
      // gives the far streets some relief, without a halo one could see.
      float around=glow.a/max(.05,1.-glow.a),own=dot(c,vec3(.2126,.7152,.0722));
      c*=exp2(.15*clamp(log2((own+.03)/(around+.03)),-1.5,1.8));
      c+=glow.rgb+airlight(coord);
      vec2 v=(coord-.5)*vec2(1.,.92);
      c*=1.07-smoothstep(.27,.8,length(v))*frame;
      c=develop(max(c,vec3(0.)));
      float light=dot(c,vec3(.2126,.7152,.0722));
      c*=mix(shade,gleam,smoothstep(.015,.42,light));
      // Cream where a warm lamp would have burnt through to white. The cool
      // lamps of Pearlveil keep their own colour.
      c*=mix(vec3(1.),vec3(1.,.975,.9),smoothstep(.62,.97,light)*smoothstep(-.12,.08,c.r-c.b));
      c+=depths*(1.-smoothstep(0.,.2,light));
      gl_FragColor=vec4(min(c,vec3(1.)),1.);
      #include <colorspace_fragment>
      if(dither){
        float grain=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        gl_FragColor.rgb+=(grain-.5)/255.;
      }
    }`
  })
}
