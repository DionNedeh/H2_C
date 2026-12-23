import {BufferGeometry,Color,DataTexture,DoubleSide,Float32BufferAttribute,InstancedMesh,LinearFilter,LinearMipMapLinearFilter,MathUtils,
  Matrix4,MeshLambertMaterial,RedFormat,RepeatWrapping,RGBAFormat,Vector3,Vector4} from 'three'
import {localLights} from './lamplight.js'
import {geo,random} from './art.js'
import {tau} from './motion.js'
import {gustSource,intoLeaf,windy,lensFade} from './wind.js'

// In a jump the camera can pass right through the flowers. Open a narrow,
// feathered sightline to the shoulders without moving the boom. Both the sun
// and the Koi Leap still see the complete tree, as does the view beyond Nyx.
const ray={value:new Vector4(0,0,1,0)},target=new Vector3()
// The last scene of the story is watched from inside the tree beside the
// pavilion. Its crown ends within seven metres of the lens and the next trees
// stand beyond nine, so for that one shot whatever hangs nearer gives way.
export const clearing={near:6,far:7.5},parted={value:0}
export function aimThroughBranches(t,camera,player){
  const panel=player.voyage?.panel
  parted.value=panel?.kind==='finale'&&panel.index>=3?1:0
  target.copy(player.p)
  target.y+=1.15
  target.applyMatrix4(camera.matrixWorldInverse).negate()
  const range=target.length()
  target.normalize()
  ray.value.set(target.x,target.y,target.z,Math.max(0,range-.38))
}
export function canopyLight(shader){
  localLights(shader)
  shader.uniforms.branchView=ray
  shader.uniforms.parted=parted
  shader.fragmentShader='uniform vec4 branchView;uniform float parted;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
    #include <clipping_planes_fragment>
    if (parted > .5) {
      float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
      if (smoothstep(${clearing.near.toFixed(1)},${clearing.far.toFixed(1)},length(vViewPosition))<=grain) discard;
    }
    float depthOnRay=dot(vViewPosition,branchView.xyz);
    if (depthOnRay < branchView.w) {
      vec3 offset=vViewPosition-depthOnRay*branchView.xyz;
      float width=0.82+0.33*min(1.0,depthOnRay*.4);
      float coverage=max(smoothstep(width*.68,width,length(offset)),
                         smoothstep(branchView.w-.5,branchView.w,depthOnRay));
      float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
      if (coverage<=grain) discard;
    }
  `)
}

// One page of overlapping leaves covers every crown. Each leaf pales from
// stem to tip and shades the ones beneath it. Mipmaps let the page settle
// into the plain colour of the mass as a tree recedes.
let page
export function leafPage(){
  if(page)return page
  const rnd=random(5417),size=128,tone=new Float32Array(size*size).fill(.3),ease=MathUtils.smoothstep
  for(let n=0;n<150;n++){
    const cx=rnd()*size,cy=rnd()*size,a=rnd()*1.6,l=(.085+.06*rnd())*size,w=l*(.4+.2*rnd())
    // Neighbours share a little of their tone, so the mass keeps soft clumps.
    const light=.78+.44*rnd()+.09*(Math.sin(tau*(cx+cy)/size+1.3)+Math.sin(tau*(2*cx-cy)/size+4))
    const ax=Math.cos(a),ay=Math.sin(a),reach=Math.ceil(l*1.4)
    for(let j=-reach;j<=reach;j++)for(let i=-reach;i<=reach;i++){
      const x=Math.floor(cx)+i,y=Math.floor(cy)+j,dx=x+.5-cx,dy=y+.5-cy
      const s=(dx*ax+dy*ay)/l,q=((dy*ax-dx*ay)/w)**2,at=(y&size-1)*size+(x&size-1)
      // The shade reaches a little past the tip.
      const t=(s-.18)/1.18
      if(Math.abs(t)<1)tone[at]*=.72+.28*ease(q/(1-t*t)/(1-.45*t),.5,1.6)
      if(Math.abs(s)<1)tone[at]+=(light*(.725+.275*s)*(.84+.16*ease(q,0,.06))-tone[at])*(1-ease(q/(1-s*s)/(1-.45*s),.72,1))
    }
  }
  // The average leaf leaves a crown's colour as it was.
  const mean=tone.reduce((a,b)=>a+b)/tone.length
  page=new DataTexture(Uint8Array.from(tone,v=>Math.min(255,102*v/mean)),size,size,RedFormat)
  page.magFilter=LinearFilter;page.minFilter=LinearMipMapLinearFilter
  page.wrapS=page.wrapT=RepeatWrapping
  page.generateMipmaps=page.needsUpdate=true
  return page
}

// A crown is a plain ellipsoid. Spread the page over it from the belly, so
// the side seen from the paths keeps whole leaves. That spread would pinch
// them into pleats round the top, so the cap takes a second layer laid
// flat from above, and the two dissolve into each other on the shoulder.
// Edge-on the leaves would smear into streaks, so they fade where the mass
// turns away from the eye. Shade the mass from its lit top to its
// underside, and let a lamp hung beneath warm the leaves above it.
export function leafMass(tip,lamp=0){
  const material=new MeshLambertMaterial(),tint={value:new Color(tip)},glow={value:new Color(lamp)}
  material.onBeforeCompile=shader=>{
    canopyLight(shader)
    Object.assign(shader.uniforms,{leafPage:{value:leafPage()},leafTip:tint,leafLamp:glow})
    shader.vertexShader='varying vec3 leafAt; varying vec2 leafBed;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      mat4 leafFrame=mat4(1.);
      #ifdef USE_INSTANCING
        leafFrame=instanceMatrix;
      #endif
      leafAt=vec3(position.xz*(.85*length(leafFrame[0].xyz)),position.y);
      leafBed=fract(leafFrame[3].xz*.37);
    `)
    shader.fragmentShader='uniform sampler2D leafPage; uniform vec3 leafTip,leafLamp; varying vec3 leafAt; varying vec2 leafBed;\n'+
      shader.fragmentShader.replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      float sky=dot(normal,viewMatrix[1].xyz),lit=smoothstep(-.4,.7,sky);
      float leaf=2.5*mix(texture2D(leafPage,leafAt.xy*pow(1.01-leafAt.z,-.75)+leafBed).r,
                         texture2D(leafPage,leafAt.xy*1.3+leafBed+.5).r,smoothstep(.3,.55,leafAt.z));
      float face=.55*smoothstep(.15,.5,dot(normal,normalize(vViewPosition)));
      diffuseColor.rgb*=mix(.7,1.1,lit)*mix(1.,leaf,face);
      totalEmissiveRadiance+=leafTip*(.07*face*(.5+.5*lit)*smoothstep(1.,1.6,leaf))+leafLamp*diffuseColor.rgb*(.5*sky*min(sky,0.));
    `)
  }
  return material
}

// The mass alone would show as a smooth ball against the sky. Sprigs of
// leaves stand out from it on all sides, each a picture on a small bent card.
// Red is the light on a leaf, green tells the leaves apart, blue is the rib.
let sprigs
export function sprigPicture(){
  if(sprigs)return sprigs
  const rnd=random(90127),size=256,data=new Uint8Array(size*size*4),ease=MathUtils.smoothstep
  function leaf(cx,cy,a,l,w,light,tone){
    const ax=Math.cos(a),ay=Math.sin(a),reach=Math.ceil(l*1.15)
    for(let y=Math.max(0,Math.floor(cy-reach));y<Math.min(size,cy+reach);y++)for(let x=Math.max(0,Math.floor(cx-reach));x<Math.min(size,cx+reach);x++){
      const dx=x+.5-cx,dy=y+.5-cy,s=(dx*ax+dy*ay)/l,q=(dy*ax-dx*ay)/w
      if(Math.abs(s)>=1)continue
      // A pointed oval, widest below the middle.
      const span=(1-s*s)*(1-.38*s)/(1.02),d=Math.abs(q)/Math.max(.02,span),cover=1-ease(d,.86,1.06)
      if(cover<=0)continue
      const k=4*(y*size+x),rib=1-ease(Math.abs(q),.02,.13),veins=.5+.5*Math.cos(19*(s-.55*Math.abs(q)))
      const shade=light*(.66+.3*s+.12*(q>0?1:-1)*(1-d))*(.93+.1*veins)*(1-.2*ease(d,.6,1))
      data[k]=data[k]*(1-cover)+255*MathUtils.clamp(shade,0,1)*cover
      data[k+1]=data[k+1]*(1-cover)+255*tone*cover
      data[k+2]=data[k+2]*(1-cover)+255*rib*cover
      data[k+3]=Math.max(data[k+3],255*cover)
    }
  }
  // Sprays of paired leaflets reach out from the middle, the lower first.
  for(let ring=0;ring<2;ring++)for(let n=0;n<(ring?6:9);n++){
    const a=tau*(n+.7*rnd()+ring*.5)/(ring?6:9),long=(ring?.27:.4)*(.86+.2*rnd())*size,bend=(rnd()-.5)*.8,tone=rnd()
    for(let j=1;j<=6;j++){
      const t=j/6,b=a+bend*t*t,x=size/2+long*t*Math.cos(b),y=size/2+long*t*Math.sin(b),l=(.062-.018*Math.abs(t-.55))*size
      const light=(ring?.74:.5)+.26*t+.08*rnd()
      for(const side of j===6?[0]:[-1,1])
        leaf(x+l*.72*Math.cos(b+side*.95),y+l*.72*Math.sin(b+side*.95),b+side*.95,l,l*.44,light,.15+.7*tone+.15*rnd())
    }
  }
  sprigs=new DataTexture(data,size,size,RGBAFormat)
  sprigs.magFilter=LinearFilter;sprigs.minFilter=LinearMipMapLinearFilter
  sprigs.anisotropy=2
  sprigs.generateMipmaps=sprigs.needsUpdate=true
  return sprigs
}
// Cards set round a ball like shingles, their free ends lifted from it.
const puffs=[]
export function puff(near=true){
  if(puffs[+near])return puffs[+near]
  const pos=[],normal=[],uv=[],sway=[],index=[],cards=near?13:6
  const n=new Vector3(),u=new Vector3(),w=new Vector3(),p=new Vector3()
  for(let k=0;k<cards;k++){
    // One card caps the crown, a ring stands round its girth and the rest hang.
    const top=k===0,low=near?k>6:k>3,a=k*2.4+.4,h=top?.96:low?-.52+.16*Math.sin(k*1.9):.3+.12*Math.sin(k*2.7),r=Math.sqrt(1-h*h)
    n.set(r*Math.sin(a),h,r*Math.cos(a))
    u.set(Math.cos(a),0,-Math.sin(a))
    w.crossVectors(n,u).normalize()
    // Lift the free end out of the surface so it shows against the sky.
    if(!top)w.multiplyScalar(-.72).addScaledVector(n,.69).normalize()
    const half=near?(top?.98:.8):1.02,first=pos.length/3,columns=near&&top?3:2,turn=k*1.9
    for(let j=0;j<2;j++)for(let i=0;i<columns;i++){
      const x=2*i/(columns-1)-1,y=2*j-1
      p.copy(n).multiplyScalar(top?.86:.68).addScaledVector(u,x*half).addScaledVector(w,(y+(top?0:.52))*half)
      p.addScaledVector(n,-.2*x*x)
      pos.push(p.x,p.y,p.z)
      const q=n.clone().multiplyScalar(.8).addScaledVector(u,x*.5).addScaledVector(w,y*.4).normalize()
      normal.push(q.x,q.y,q.z)
      const c=Math.cos(turn),s=Math.sin(turn),m=k%2?-1:1
      uv.push(.5+.5*(m*x*c-y*s)*.99,.5+.5*(m*x*s+y*c)*.99)
      sway.push(top?.3:.35+.5*j)
    }
    for(let i=1;i<columns;i++){
      const b=first+i,d=b+columns
      index.push(b-1,b,d-1,d-1,b,d)
    }
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(pos,3))
  g.setAttribute('normal',new Float32BufferAttribute(normal,3))
  g.setAttribute('uv',new Float32BufferAttribute(uv,2))
  g.setAttribute('sway',new Float32BufferAttribute(sway,1))
  g.setIndex(index)
  return puffs[+near]=g
}
export function sprigLeaves(tip,lamp=0){
  const material=new MeshLambertMaterial({side:DoubleSide,alphaToCoverage:true,alphaTest:.46})
  const tint={value:new Color(tip)},glow={value:new Color(lamp)}
  material.customProgramCacheKey=()=>'sprigs'
  material.onBeforeCompile=shader=>{
    canopyLight(shader)
    windy(shader)
    lensFade(shader,.5,1.7)
    Object.assign(shader.uniforms,{sprigs:{value:sprigPicture()},leafTip:tint,leafLamp:glow})
    shader.vertexShader='attribute float sway;varying vec2 leafUV;varying float skyward,hue;\n'+gustSource+intoLeaf+shader.vertexShader
      .replace('#include <begin_vertex>',`
        #include <begin_vertex>
        leafUV=uv;
        vec3 rootAt=instanceMatrix[3].xyz;
        hue=fract(dot(rootAt,vec3(1.37,2.11,1.73)));
        // The crowns answer a gust a moment after the grass below them.
        vec2 blown=breeze(rootAt.xz,rootAt.y*.35);
        float rustle=sin(gale.x*4.3+dot(position,vec3(5.,3.,4.))+hue*40.);
        vec3 shove=vec3(blown.x,.3*blown.x*rustle,blown.y)*(.55*sway);
        shove+=vec3(.012,.022,.012)*rustle*sway*(.5+gustAt(rootAt.xz)*2.);
        transformed+=intoLeaf(instanceMatrix,shove);
        // Shade the whole crown by where it faces, not each card by its own.
        skyward=normalize((instanceMatrix*vec4(normal,0.)).xyz).y;
      `)
    shader.fragmentShader='uniform sampler2D sprigs;uniform vec3 leafTip,leafLamp;varying vec2 leafUV;varying float skyward,hue;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`
        vec4 sprig=texture2D(sprigs,leafUV);
        // Far leaves are averaged thin. Give them back their cover.
        float texels=max(length(dFdx(leafUV)),length(dFdy(leafUV)))*256.;
        diffuseColor.a=sprig.a*(1.+.3*log2(max(texels,1.)));
      `)
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        float leafLight=.42+1.5*sprig.r;
        diffuseColor.rgb*=leafLight*mix(vec3(.86,.96,1.12),vec3(1.2,1.04,.9),sprig.g);
        diffuseColor.rgb=mix(diffuseColor.rgb,leafTip*(.35+.5*sprig.r),(.1+.24*sprig.g)*smoothstep(-.3,.9,skyward));
        diffuseColor.rgb+=diffuseColor.rgb*sprig.b*.24;
        diffuseColor.rgb*=mix(.5,1.16,smoothstep(-.75,.75,skyward));
      `)
      // A card has two faces but the crown has one outside.
      .replace('#include <normal_fragment_begin>',`
        vec3 normal=normalize(vNormal),nonPerturbedNormal=normal;
        float faceDirection=gl_FrontFacing?1.:-1.;
      `)
      .replace('#include <opaque_fragment>',`
        vec3 toEye=normalize(vViewPosition);
        float hem=1.-min(1.,abs(dot(normal,toEye)));
        #if NUM_DIR_LIGHTS > 0
          vec3 sunward=directionalLights[0].direction;
          // Low light behind a crown glows through its outermost leaves.
          float behind=pow(max(0.,-dot(toEye,sunward)),3.);
          outgoingLight+=diffuseColor.rgb*directionalLights[0].color*(.3*behind*hem+.08*max(0.,-dot(normal,sunward)));
        #endif
        outgoingLight+=(leafTip*.055+diffuseColor.rgb*.5)*pow(hem,2.6)*smoothstep(-.35,.75,skyward)*(.4+sprig.r);
        outgoingLight+=diffuseColor.rgb*vec3(.2,.19,.32);
        outgoingLight+=leafLamp*diffuseColor.rgb*(.55*(1.-smoothstep(-.8,.1,skyward)));
        #include <opaque_fragment>
      `)
  }
  return material
}

// Only overhead foliage opens a sightline: the crowns, and with them Vesper's
// twigs or a city's hanging shards. Other batches keep the standard matte
// surface. Dress a canopy before its scenery is packed, since every level
// of detail copies the material it finds.
const branch=new MeshLambertMaterial()
branch.onBeforeCompile=canopyLight
export function dressCanopy(batches,tip,lamp,loose='twig'){
  const crown=leafMass(tip,lamp)
  let leaves
  // The sprigs join the last parent in the list, where a city keeps what
  // sleeps from afar. They are added to it here, so take the list first.
  const home=batches.at(-1)?.parent
  for(const o of [...batches]){
    if(o.geometry===geo.crown){
      o.material=crown
      leaves??=sprigLeaves(tip,lamp)
      const shell=new InstancedMesh(puff(),leaves,o.count),m=new Matrix4(),c=new Color()
      for(let i=0;i<o.count;i++){
        o.getMatrixAt(i,m);shell.setMatrixAt(i,m)
        o.getColorAt(i,c);shell.setColorAt(i,c)
      }
      shell.name='Crown sprigs'
      shell.userData.detailPlan=[()=>puff(false),20,Infinity]
      shell.receiveShadow=true
      shell.renderOrder=5
      home.add(shell)
    }else if(o.geometry===geo[loose]&&o.material.isMeshLambertMaterial)o.material=branch
  }
}
