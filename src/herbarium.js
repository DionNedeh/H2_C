import * as T from 'three'
import {localLights} from './lamplight.js'
import {canopyLight} from './canopy.js'
import {stirSource,intoLeaf,windy,lensFade} from './wind.js'
import {tau} from './motion.js'
import {random,rgb,geo} from './art.js'
import {weather,lichen} from './noise.js'
import {elevation} from './land.js'

// Build folded blades as small indexed surfaces. The center vein is a
// separate ridge of vertices and the margins curl back over the leaf.
function surface(nx,ny,paint){
  const pos=[],color=[],uv=[],indices=[]
  for(let y=0;y<=ny;y++)for(let x=0;x<=nx;x++){
    const u=x/nx,v=y/ny
    const [dx,dy,dz,c]=paint(u,v)
    pos.push(dx,dy,dz);color.push(c.r,c.g,c.b);uv.push(u,v)
    if(x&&y){
      const i=y*(nx+1)+x,j=i-nx-1
      indices.push(j-1,i-1,j,j,i-1,i)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('color',new T.Float32BufferAttribute(color,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(indices);g.computeVertexNormals()
  return g
}
function blade(){
  return surface(4,6,(u,t)=>{
    const v=2*u-1,f=Math.sin(t*Math.PI),w=.026+.966*Math.pow(f,.64)*(1.24-.44*t)
    const c=rgb(0x284457).lerp(rgb(0x9acdbe),t).multiplyScalar(.93-.18*v)
    if(!v)c.lerp(rgb(0xffe8bf),t*.41)
    if(Math.abs(v)>.92)c.lerp(rgb(0x969dee),.16)
    // A rolled lip catches the light on alternate sides as the leaf twists.
    const curl=.193*v*v*w+.083*v*t
    return [v*w*.248+.069*t*t,1.28*t-.89*t*t+curl+.027*t*Math.cos(t*10),t,c]
  })
}
// A shared trumpet for the flowers in both harbors. Every third column
// lands on a lobe, so a distant flower keeps its five-pointed silhouette.
function corolla(){
  const g=surface(15,3,(u,t)=>{
    const a=tau*u,lobe=Math.round(15*u)%3===1?0:1
    const r=.067+.62*t+.29*lobe*t*t+.19*Math.sin(t*Math.PI)
    const c=rgb(0x943852).lerp(rgb(0xffe49f),t)
    c.lerp(rgb(0xfffffc),t*(lobe*.65+.27))
    return [Math.sin(a)*r,t*(.71+.29*lobe*t),Math.cos(a)*r,c]
  })
  // Join the normals on either side of the seam in the rolled petals.
  const n=g.attributes.normal
  for(let i=0;i<n.count;i+=16){
    const side=new T.Vector3().fromBufferAttribute(n,i)
    side.add(new T.Vector3().fromBufferAttribute(n,i+15)).normalize()
    n.setXYZ(i,side.x,side.y,side.z)
    n.setXYZ(i+15,side.x,side.y,side.z)
  }
  return g
}
function petal(){
  return surface(6,7,(u,t)=>{
    const s=2*u-1,w=.013+Math.pow(Math.sin(t*Math.PI),.74)*(.76+.39*t)
    const c=rgb(0xee8147).lerp(rgb(0xffedf8),Math.sin(t*Math.PI*.73))
    if(!s)c.lerp(rgb(0xffffbf),.39)
    if(Math.abs(s)>.79)c.lerp(rgb(0xe76da7),.44)
    // Fold both sides of the bowl around the midrib, curling the tip back out.
    const cup=w*(.151*s*s+.05*Math.abs(s)+.033*s*t)
    return [.3*w*s+.032*t*t,.168*t+.716*t*t-.225*t**5+cup,t,c]
  })
}
function pad(){
  return surface(40,4,(u,v)=>{
    const a=u*(tau-.242)+.121,rib=.5+.5*Math.cos(10*tau*u)
    const r=(.003+v)*(.974+.035*rib+.018*Math.cos(a*7))
    const c=rgb(0x183249).lerp(rgb(0x68b684),v)
    if(v===1)c.lerp(rgb(0xc1e284),.34)
    c.lerp(rgb(0x74bbb8),.21*rib)
    const lift=r*(.017+.018*rib+.014*Math.sin(5*a))+.049*r**4
    return [r*Math.sin(a),lift,r*Math.cos(a),c]
  })
}
function plantSurface(kind,time){
  const m=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:kind==='pad'?.31:.53})
  const aquatic=kind==='lotus'||kind==='pad'
  m.customProgramCacheKey=()=>kind
  m.onBeforeCompile=shader=>{
    // The great leaves beside a path are as tall as Nyx. They open a line of
    // sight to him, and melt away from a lens that has backed into them.
    if(aquatic)localLights(shader)
    else{canopyLight(shader);windy(shader);lensFade(shader,.7,2.3)}
    shader.uniforms.gardenTime=time
    shader.uniforms.spots={value:weather()}
    shader.vertexShader='uniform float gardenTime; varying vec2 vein; varying float glint;\n'+(aquatic?'':stirSource+intoLeaf)+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vein=uv;
      vec3 pivot=instanceMatrix[3].xyz;
      float gust=gardenTime*1.42+pivot.x*.97+pivot.z*.624;
      glint=.5+.5*sin(gust);
      ${aquatic?`
        transformed.y+=.006*sin(gust)/max(.1,length(instanceMatrix[1].xyz));
        transformed.y+=.018*uv.y*sin(gust+uv.x);
      `:`
        float reach=length(instanceMatrix[2].xyz);
        vec2 blown=breeze(pivot.xz,uv.y*.6);
        vec3 shove=vec3(blown.x,.28*sin(gust*1.3)*length(blown),blown.y)*.75+stir(pivot,.8);
        transformed+=intoLeaf(instanceMatrix,shove*uv.y*uv.y*reach);
        transformed.y+=.03*uv.y*sin(gust*.76);
      `}
    `)
    shader.fragmentShader='uniform float gardenTime; varying vec2 vein; varying float glint; uniform sampler2D spots;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 leaf=vec2(abs(vein.x-.5)*2.,vein.y);
      float light=dot(normal,normalize(vViewPosition));
      float angle=pow(1.-clamp(abs(light),0.,1.),3.);
      vec3 speckle=texture2D(spots,vein*vec2(.84,.47)).rgb;
      float veinMask=leaf.y-.174*leaf.x-.039*leaf.x*leaf.x+.017*speckle.x;
      float ribs=.5+.5*cos(veinMask*79.);
      float fade=1.-smoothstep(6.,18.,length(vViewPosition));
      ${kind==='lotus'?`
        float flute=leaf.x*(1.+.32*leaf.y)+.059*speckle.g;
        float fibres=pow(.5+.5*cos(42.*flute),4.)*(1.-smoothstep(.038,.115,fwidth(flute)));
        float hem=smoothstep(.84,1.,leaf.x)*leaf.y;
        outgoingLight=outgoingLight*.69+diffuseColor.rgb*(.34+.43*angle+.21*(1.-leaf.y));
        outgoingLight+=vec3(.34,.122,.044)*pow(1.-leaf.y,2.);
        outgoingLight+=vec3(.117,.078,.086)*(fibres*.61+hem)*fade;
        outgoingLight*=.89+.18*speckle.r;
      `:kind==='pad'?`
        // Branches fan out from each of the ten raised radial ribs.
        float spoke=vein.x*10.;
        float width=fwidth(spoke);
        float delta=abs(fract(spoke+.5)-.5);
        float lines=1.-smoothstep(.012,.038+width*.5,delta);
        float ribsAt=leaf.y-.283*delta+.033*speckle.g;
        lines+=.45*pow(.5+.5*cos(64.*ribsAt),7.)*(1.-smoothstep(.019,.078,fwidth(ribsAt)));
        lines*=smoothstep(.13,.57,leaf.y)*(1.-smoothstep(.12,.47,width));
        outgoingLight+=diffuseColor.rgb*(.125+.249*angle+.42*lines*fade);
        outgoingLight+=vec3(.088,.119,.057)*smoothstep(.969,1.,leaf.y)*fade;
        outgoingLight*=.76+.445*speckle.r;
      `:`
        float width=min(.17,fwidth(leaf.x));
        float midrib=1.-smoothstep(.006,.022+width,leaf.x);
        float margin=smoothstep(.92,1.,leaf.x)*leaf.y;
        float ribFade=1.-smoothstep(.019,.065,fwidth(veinMask));
        outgoingLight+=diffuseColor.rgb*(.142+.471*angle);
        outgoingLight+=vec3(.071,.085,.055)*(midrib+pow(ribs,7.)*.52*ribFade)*leaf.y*fade;
        outgoingLight+=vec3(.082,.069,.134)*margin*fade;
        outgoingLight*=.765+.181*speckle.r+.096*ribs*fade*ribFade+.189*glint;
        #if NUM_DIR_LIGHTS > 0
          // Seen from below, the sun shows through and the veins stay dark.
          float through=max(0.,-dot(normal,directionalLights[0].direction));
          outgoingLight+=diffuseColor.rgb*vec3(.72,1.02,.62)*directionalLights[0].color*(through*(.3-.16*midrib-.07*pow(ribs,5.)*ribFade));
        #endif
        // A few drops of dew sit on the upper face and catch the light in turn.
        vec2 bead=vein*vec2(7.,13.),cell=floor(bead);
        float pick=fract(sin(dot(cell,vec2(12.99,78.23))+floor(vein.y*13.))*43758.5);
        vec2 off=fract(bead)-.5-.3*(vec2(pick,fract(pick*17.))-.5);
        float drop=(1.-smoothstep(.05,.14,length(off*vec2(1.,1.25))))*step(.8,pick)*(1.-smoothstep(2.5,7.,length(vViewPosition)));
        outgoingLight+=drop*(vec3(.1,.13,.17)+vec3(.75,.82,.95)*pow(max(0.,sin(gardenTime*.9+pick*40.+vein.x*9.)),9.));
      `}
      #include <opaque_fragment>
    `)
  }
  return m
}
export function botany(scene){
  const rnd=random(6017),time={value:0}
  const blades=[],pads=[],petals=[],flowers=[],dummy=new T.Object3D()
  function add(list,x,y,z,turn,pitch,roll,w,h,d,tint){
    dummy.position.set(x,y,z);dummy.rotation.set(pitch,turn,roll,'YXZ')
    dummy.scale.set(w,h,d);dummy.updateMatrix()
    list.push([dummy.matrix.clone(),rgb(tint)])
  }
  // The scattered rosettes below take their places from the shared stream.
  // A planting added elsewhere brings its own, so that none of them move.
  function rosette(x,y,z,s,chance=rnd){
    const a=chance()*tau,palette=[0x9cc1b9,0x82a2c5,0x99bb9f,0x9994dc,0xacbfba]
    const tint=palette[Math.floor(chance()*palette.length)]
    for(let i=0;i<9;i++){
      const f=i/9,d=(.69-.216*f+chance()*.186)*s
      add(blades,x,y-.019,z,a+2.4*i,-.067-.82*f,.173*(chance()-.5),
        d*(.703+chance()*.526),d,d,i%4?tint:0xdfdafb)
    }
  }
  function blossom(put,x,z,h,r,depth,turn,stem,hue,pollen){
    // Sample the soil under each stem, even on terraced flower beds.
    const floor=elevation(x,z),lean=.24+.14*Math.sin(3*turn)
    const y=floor+h
    put('leaf',stem,x,floor+h*.46,z,r*.33,h*.63,r*.21,0,turn)
    add(flowers,x,y,z,turn,lean,0,r,depth,r,hue)
    if(pollen){
      const offset=.54*depth*Math.sin(lean)
      put('gem',pollen,x+offset*Math.sin(turn),y+.54*depth*Math.cos(lean),z+offset*Math.cos(turn),
        r*.29,.5*depth,r*.29,lean,turn,0,true)
    }
  }
  function flushFlowers(close){
    // Flower heads share their city's visibility cutoff with the stems.
    const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
    material.onBeforeCompile=localLights
    const obj=new T.InstancedMesh(corolla(),material,flowers.length)
    flowers.forEach(([mat,col],i)=>{obj.setMatrixAt(i,mat);obj.setColorAt(i,col)})
    obj.receiveShadow=true
    obj.userData.flowers=true
    close.add(obj)
    flowers.length=0
  }
  function lotus(x,y,z,s,put){
    const a=rnd()*tau
    // The upper lagoon reflects cool moonlight. Pip's pond catches the
    // peach lamps. Seat both flowers on a calyx spanning the bobbing pad.
    const upper=y>0,tints=upper?[0xadc2fc,0xe2dcff,0xfff5ed]:[0xf59ed8,0xffceec,0xffe7cd]
    add(pads,x,y-.003,z,a,0,0,s*.566,s*.412,s*.53,upper?0x8ad8e4:0xafddca)
    if(rnd()<.74){
      const dx=x+.527*s*Math.sin(a),dz=z+.527*s*Math.cos(a)
      add(pads,dx,y-.008,dz,a+1,0,0,s*.296,s*.227,s*.311,0x82b9dc)
    }
    put('bud',0x496f63,x,y+.066*s,z,.114*s,.104*s,.114*s)
    for(let j=0;j<3;j++){
      const n=9-2*j
      for(let i=0;i<n;i++){
        const k=a+i*tau/n+j*.47,d=s*(.313-.053*j)*(.966+.092*rnd())
        add(petals,x+.043*s*Math.sin(k),y+.043*s+.033*j*s,z+.043*s*Math.cos(k),
          k,.28-.427*j+.086*rnd(),.127*rnd()-.066,d*1.28,d,d,tints[j])
      }
    }
    for(let i=0;i<9;i++){
      const k=i*tau/9,dx=s*Math.sin(k),dz=s*Math.cos(k)
      put('bud',0xffb154,x+.082*dx,y+.241*s,z+.082*dz,s*.012,s*.071,s*.012,.253,k,0,true)
      put('gem',i%2?0xffd585:0xffefc6,x+.099*dx,y+.306*s,z+.099*dz,s*.022,s*.027,s*.022,0,k,0,true)
    }
  }
  function build(roadAt){
    for(let k=0;k<326;k++){
      const x=78*rnd()-31,z=87*rnd()-68,y=elevation(x,z),dist=roadAt(x,z)
      if(y<-.062||dist<.39||dist>3.4)continue
      rosette(x,y,z,.43+.76*rnd())
    }
    for(const [list,g,type] of [[blades,blade(),'leaves'],[pads,pad(),'pad'],[petals,petal(),'lotus']]){
      const obj=new T.InstancedMesh(g,plantSurface(type,time),list.length)
      list.forEach(([mat,col],i)=>{obj.setMatrixAt(i,mat);obj.setColorAt(i,col)})
      obj.receiveShadow=true
      obj.userData.rosettes=type==='leaves'
      obj.userData.aquatic=type!=='leaves'
      scene.add(obj)
    }
    return t=>time.value=t
  }
  return {rosette,lotus,blossom,flushFlowers,build}
}

// Granite stepping stones and rocks, with moss in their crevices. The
// field is in world space, so neighboring stones don't repeat their
// veins and the tops light differently from wet edges.
// All three islands share the one surface and its compiled program.
// A boulder is cut with twelve flat faces. Weather has rounded it since: its
// light rolls over the edges, which are chipped and pale, and moss hangs over
// them. The slabs of the fords are worn in their shape already. Every face of
// a boulder lies equally far from its middle, which tells the two apart.
const stone=new T.MeshStandardMaterial({roughness:.734})
stone.onBeforeCompile=s=>{
  localLights(s)
  s.uniforms.field={value:weather()}
  const worn='varying vec3 granite,bulge,facet; varying float upward,cut,boulder;\n'
  s.vertexShader=worn+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    boulder=1.-smoothstep(.001,.003,abs(dot(normal,position)-.79465));
    cut=dot(normal,position)/max(.01,length(position));
    vec3 squash=vec3(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),
      dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz));
    bulge=normalize(normalMatrix*(mat3(instanceMatrix)*(position/squash)));
    facet=normalize(mat3(modelMatrix)*(mat3(instanceMatrix)*(normal/squash)));
    granite=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
    upward=(modelMatrix*instanceMatrix*vec4(normal,0.)).y/max(.0001,length(instanceMatrix[1].xyz));
  `)
  s.fragmentShader='uniform sampler2D field;\n'+worn+lichen+s.fragmentShader.replace('#include <map_fragment>',`
    vec2 tile=granite.xz+granite.y*vec2(.641,.47);
    // Seen from above, a steep face is so narrow that its grain would run
    // down it in long streaks. It is read along its own width instead.
    if(boulder>.5&&abs(facet.y)<.72)tile=vec2(dot(granite.xz,normalize(vec2(-facet.z,facet.x))),granite.y*1.1)+facet.xz*3.;
    vec4 fleck=texture2D(field,tile*.33);
    vec4 crag=texture2D(field,tile*.095+.027*fleck.r);
    float trace=sin(43.*crag.x+fleck.g*3.26+tile.x*7.);
    float seam=.5+.5*trace;
    float clarity=1.-smoothstep(7.,22.,length(vViewPosition));
    // Moss keeps to faces that look up, clear of the splash at the waterline.
    float rolled=mix(upward,dot(normalize(bulge),viewMatrix[1].xyz),.62*boulder);
    float moss=smoothstep(.534,.693,crag.r+.21*fleck.g+.075*boulder)*smoothstep(.09,.92,rolled)*smoothstep(-.04,.14,granite.y);
    // Towards an edge, where a face lies farther from the middle.
    float arris=boulder*(1.-smoothstep(.835,.915,cut+.05*(fleck.r-.5)+.03*(crag.b-.5)));
    float dry=smoothstep(-.116,.078,granite.y+.045*fleck.b+.05*clamp(upward,0.,1.));
    // Faces turned to the sky are paler than the flanks, even without the sun.
    diffuseColor.rgb*=(.4+.694*fleck.r+.36*crag.b+.3*mix(.5,seam,clarity))*(.8+.34*smoothstep(-.3,.9,upward));
    diffuseColor.rgb*=.64+.36*dry;
  `).replace('#include <color_fragment>',`
    #include <color_fragment>
    // Painted after the stone's own tint, so every rock grows the same green.
    vec4 tuft=texture2D(field,tile*1.9);
    // Fine cracks run through the bare stone, and lichen settles beside them.
    float crack=1.-smoothstep(.02,.02+.05*clarity+fwidth(trace),abs(trace-.31));
    diffuseColor.rgb*=1.-(.3-.2*boulder)*crack*clarity*dry;
    // Broken corners show the pale stone. Beds of slate run level through the
    // rest, and grit collects between them.
    float bed=texture2D(field,vec2(granite.y*1.27+.21*crag.r,.37)).r;
    diffuseColor.rgb*=1.+boulder*(.5*(bed-.5)*(1.-abs(upward))+.55*(tuft.r-.5)*clarity);
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.42,1.36,1.32)+.018,arris*(.35+.65*fleck.g)*(1.-moss));
    float coin=0.;
    if(clarity>0.)coin=lichen(tile*4.3,.6*(tuft.g-.5))*clarity*dry*(1.-moss);
    diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.26,.34,.32),vec3(.42,.36,.26),fleck.b),.46*coin);
    vec3 velvet=mix(vec3(.03,.085,.06),vec3(.15,.24,.1),clamp(1.6*tuft.r-.4+.3*fleck.b,0.,1.));
    diffuseColor.rgb=mix(diffuseColor.rgb,velvet*(.62+.7*fleck.g),moss*.8);
  `).replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    roughnessFactor*=.336+.531*dry+.136*crag.r;
  `).replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    if(boulder>.5){
      normal=normalize(mix(normal,normalize(bulge),.3+.45*arris));
      // Dents as deep as a paw.
      float relief=.3*crag.r+.1*fleck.r;
      vec3 alongX=dFdx(vViewPosition),alongY=dFdy(vViewPosition);
      vec3 u=cross(alongY,normal),w=cross(normal,alongX);
      float area=dot(alongX,u);
      vec3 tip=sign(area)*(dFdx(relief)*u+dFdy(relief)*w);
      normal=normalize(abs(area)*normal+tip*(1.-smoothstep(9.,26.,length(vViewPosition))));
    }
  `)
}
export function weatherStone(scene){
  for(const obj of scene.children){
    if(obj.isInstancedMesh&&(obj.geometry===geo.rock||obj.geometry===geo.ford)){
      obj.material=stone;obj.receiveShadow=true
    }
  }
}
