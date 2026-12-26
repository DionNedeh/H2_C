import * as T from 'three'
import {canopyLight} from './canopy.js'
import {MeshRows} from './mesh-data.js'
import {fixed} from './rendering.js'
import {weather} from './noise.js'
import {rgb} from './art.js'

// Pearlveil is grown instead of built. Everything still in the city that has
// a shell, an arm or a frond is drawn here, in one surface for solid things
// and one for whatever is cut from a lacy page. The hour of the tide and the
// place where Nyx stands are shared by both, and by the light around them.
export const current={tide:{value:0},visitor:{value:new T.Vector3(0,-99,0)}}

// Mother-of-pearl is a stack of clear plates. Light returns from the top and
// the bottom of each, and the two waves agree on a different colour as the
// view tips. `layer` is the thickness in wavelengths of red. Real plates are
// uneven enough to wash out the yellows, which leaves rose, lilac and aqua.
export const film=`
  vec3 nacreFilm(float facing,float layer){
    float path=layer*sqrt(1.-.41*(1.-facing*facing));
    return vec3(.8,.74,.9)+vec3(.2,.17,.1)*cos(6.2832*(path*vec3(1.,1.06,1.25)+vec3(0.,.46,.7)));
  }
`

// Weeds and arms lean on a slow swell, more the higher they stand above
// their root (or hang below it). An arm that is shy folds towards the root
// as Nyx comes near. Distances are in metres, and a mesh that uses this
// stands at the origin, so its vertices are already in the world.
const sway=`
  float reachUp=abs(position.y-root.y);
  if(root.w>0.){
    float swell=tide*1.05+root.x*.83+root.z*1.17-reachUp*1.35;
    float bow=root.w*reachUp*(.55+.45*min(reachUp,1.6));
    transformed.x+=bow*(.17*sin(swell)+.06*sin(2.17*swell+root.z));
    transformed.z+=bow*(.13*cos(.81*swell)+.05*sin(1.73*swell+root.x));
  }
  if(craft.z>0.){
    float shy=craft.z*(1.-smoothstep(1.05,2.9,distance(visitor,root.xyz)));
    transformed.xz=mix(transformed.xz,root.xz,.68*shy);
    transformed.y=mix(transformed.y,root.y,.4*shy);
  }
`
function stir(shader){
  shader.uniforms.tide=current.tide
  shader.uniforms.visitor=current.visitor
  shader.vertexShader='attribute vec4 craft,root; uniform float tide; uniform vec3 visitor; varying vec4 vCraft; varying vec3 reefAt;\n'+
    shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vCraft=craft;reefAt=position;
      ${sway}
    `)
}

// craft.x is how much of the surface is pearl, or below zero how much is
// gilt. craft.y is its own light, craft.z its shyness and craft.w a phase.
export function reefSkin(){
  const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.52,metalness:.04})
  material.customProgramCacheKey=()=>'reef'
  material.onBeforeCompile=shader=>{
    canopyLight(shader)
    stir(shader)
    shader.uniforms.eddy={value:weather()}
    shader.fragmentShader='uniform sampler2D eddy; uniform float tide; varying vec4 vCraft; varying vec3 reefAt;\n'+film+shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        // Sand, sponge and stone are never one colour from close by.
        float speck=texture2D(eddy,reefAt.xz*1.31+reefAt.y*vec2(.83,1.17)).g-.5;
        diffuseColor.rgb*=1.+.9*speck*(1.-.7*abs(vCraft.x))*(1.-smoothstep(6.,19.,length(vViewPosition)));
      `)
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        float pearly=max(0.,vCraft.x),gilt=max(0.,-vCraft.x);
        roughnessFactor=mix(roughnessFactor,.27,max(pearly,gilt));
      `)
      .replace('#include <metalnessmap_fragment>',`
        #include <metalnessmap_fragment>
        metalnessFactor=mix(metalnessFactor,.34,gilt);
      `)
      .replace('#include <opaque_fragment>',`
        vec3 eye=normalize(vViewPosition);
        float facing=min(1.,abs(dot(normal,eye)));
        if(pearly>.01){
          vec3 grain=texture2D(eddy,reefAt.xz*.07+reefAt.y*vec2(.05,.09)).rgb;
          float lines=sin(reefAt.y*34.+9.*grain.g)*(1.-smoothstep(5.,17.,length(vViewPosition)));
          vec3 sheen=nacreFilm(facing,1.1+1.25*grain.g+.4*grain.b+.02*lines);
          float rim=pow(1.-facing,2.4);
          // Pearl keeps the light that falls on it for a moment, so even
          // the side in shade glows faintly from within.
          vec3 shellLight=outgoingLight*(.3+.92*sheen*sheen)+diffuseColor.rgb*sheen*(.13+.1*facing)+sheen*(.03+.27*rim);
          outgoingLight=mix(outgoingLight,shellLight*(1.+.05*lines),pearly);
        }
        if(gilt>.01){
          float lift=clamp(.5+.5*dot(reflect(-eye,normal),viewMatrix[1].xyz),0.,1.);
          vec3 polish=mix(vec3(.25,.14,.42),vec3(1.12,.8,.5),lift)*(.05+.44*pow(lift,6.)+.14*pow(1.-facing,3.));
          outgoingLight+=gilt*(polish+diffuseColor.rgb*.09);
        }
        outgoingLight+=diffuseColor.rgb*vCraft.y*(.9+.1*sin(1.3*tide+vCraft.w));
        #include <opaque_fragment>
      `)
  }
  return material
}

// The page keeps its cut shape in blue, the tone of the tissue in red and
// the polyps in green. Far away the holes close before the threads thin out,
// so a fan settles into its silhouette.
export function laceSkin(page){
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,alphaToCoverage:true})
  material.customProgramCacheKey=()=>'lace'
  material.onBeforeCompile=shader=>{
    canopyLight(shader)
    stir(shader)
    shader.uniforms.page={value:page}
    shader.vertexShader='varying vec2 pageAt;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npageAt=uv;')
    shader.fragmentShader='uniform sampler2D page; uniform float tide; varying vec4 vCraft; varying vec3 reefAt; varying vec2 pageAt;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        vec3 weave=texture2D(page,pageAt).rgb;
        float away=length(vViewPosition);
        float cut=mix(.5,.22,smoothstep(3.,12.,away)),feather=max(.5*fwidth(weave.b),.03);
        diffuseColor.a=smoothstep(cut-feather,cut+feather,weave.b);
        if(diffuseColor.a<.03)discard;
        float tissue=weave.r/max(weave.b,.05);
        diffuseColor.rgb*=.34+.86*tissue;
      `)
      .replace('#include <opaque_fragment>',`
        // Thin tissue lets through what falls on its other face. Light runs
        // from the stem to the tips in one slow wave for each colony.
        float thrill=.5+.5*sin(1.1*tide+vCraft.w-2.6*reefAt.y);
        outgoingLight+=diffuseColor.rgb*(.13+vCraft.y*(.2+.34*thrill));
        outgoingLight+=mix(vColor.rgb,vec3(1.,.94,.84),.34)*weave.g*vCraft.y*(.62+.85*thrill);
        #include <opaque_fragment>
      `)
  }
  return material
}

// Weave surfaces into one mesh. A sample gives a point of the patch from two
// numbers between 0 and 1, and may tint it as it goes. The rest of a patch is
// told once: how pearly, how bright, how shy, where it is rooted and how far
// it sways. Small things carry a higher tier and are left out from afar.
const point=new T.Vector3(),ink=new T.Color(),coord=new T.Vector2()
export function loom(){
  // Keep positions and accumulated normals in doubles until the seams
  // are joined. Rounding a translated shell before this changes its light.
  const position=new MeshRows(3,Float64Array),normal=new MeshRows(3,Float64Array)
  const color=new MeshRows(3),craft=new MeshRows(4),root=new MeshRows(4),uv=new MeshRows(2)
  const index=new MeshRows(3,Uint32Array),tiers=new MeshRows(1,Uint8Array)
  const spot=new T.Vector3()
  function patch(nu,nv,sample,{frame=null,color:base=0xffffff,nacre=0,glow=0,shy=0,phase=0,at=null,sway=0,tier=0,closed=false,page=null,flat=false}={}){
    const start=position.length/3,row=nu+1,plain=rgb(base),bright=typeof glow==='function'
    if(at)spot.set(...at)
    else spot.set(0,0,0)
    if(frame&&at)spot.applyMatrix4(frame)
    for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
      const u=i/nu,v=j/nv
      ink.copy(plain)
      sample(u,v,point.set(0,0,0),ink,coord)
      if(frame)point.applyMatrix4(frame)
      position.push(point.x,point.y,point.z)
      normal.push(0,0,0)
      color.push(ink.r,ink.g,ink.b)
      craft.push(nacre,bright?glow(u,v):glow,shy,phase)
      root.push(spot.x,spot.y,spot.z,sway)
      if(flat)uv.push(coord.x,coord.y)
      else if(page)uv.push(page[0]+(page[2]-page[0])*u,page[1]+(page[3]-page[1])*v)
      else uv.push(u,v)
    }
    const points=position.data,normals=normal.data
    const lit=(k,x,y,z)=>{normals[k]+=x;normals[k+1]+=y;normals[k+2]+=z}
    const face=(k,l,m)=>{
      const p=3*k,q=3*l,r=3*m,x=points[p],y=points[p+1],z=points[p+2]
      const ax=points[q]-x,ay=points[q+1]-y,az=points[q+2]-z,bx=points[r]-x,by=points[r+1]-y,bz=points[r+2]-z
      const nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx
      if(nx*nx+ny*ny+nz*nz<1e-14)return
      index.push(k,l,m);tiers.push(tier)
      lit(p,nx,ny,nz);lit(q,nx,ny,nz);lit(r,nx,ny,nz)
    }
    for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){
      const k=start+j*row+i
      face(k,k+1,k+row);face(k+1,k+row+1,k+row)
    }
    for(let j=0;j<=nv;j++){
      if(closed){
        // The first and last columns are one edge and share its light.
        const k=3*(start+j*row),l=k+3*nu
        for(let n=0;n<3;n++)normals[k+n]=normals[l+n]=normals[k+n]+normals[l+n]
      }
      for(let i=0;i<=nu;i++){
        const k=3*(start+j*row+i),d=Math.hypot(normals[k],normals[k+1],normals[k+2])
        if(d)for(let n=0;n<3;n++)normals[k+n]/=d
        else normals[k+1]=1
      }
    }
  }
  // A disc laid over the page tells where on it each of its points lies.
  const disc=(nu,nv,sample,options)=>patch(nu,nv,sample,{...options,closed:true,flat:true})
  // Take over a finished surface, such as a sweep with its own colours.
  function adopt(g,{nacre=0,glow=0,shy=0,phase=0,at=[0,0,0],sway=0,tier=0}={}){
    const start=position.length/3,{position:p,normal:n,color:c}=g.attributes,[x,y,z]=at
    for(let i=0;i<p.count;i++){
      position.push(p.getX(i),p.getY(i),p.getZ(i))
      normal.push(n.getX(i),n.getY(i),n.getZ(i))
      if(c)color.push(c.getX(i),c.getY(i),c.getZ(i))
      else color.push(1,1,1)
      craft.push(nacre,glow,shy,phase)
      root.push(x,y,z,sway);uv.push(0,0)
    }
    for(let i=0;i<g.index.count;i+=3){
      index.push(start+g.index.getX(i),start+g.index.getX(i+1),start+g.index.getX(i+2))
      tiers.push(tier)
    }
  }
  function build(){
    const g=new T.BufferGeometry()
    for(const [name,rows] of Object.entries({position,normal,color,craft,root,uv}))
      g.setAttribute(name,new T.BufferAttribute(rows.take(Float32Array),rows.width))
    g.setIndex(new T.BufferAttribute(index.take(),1))
    g.userData.tiers=tiers.take()
    return g
  }
  return {patch,disc,adopt,build,get triangles(){return tiers.length}}
}

// Show the patches of a woven surface that a view can see. The large pieces
// come first in the index and stay as far as the street does, the small ones
// behind them go at their reach. A few spare triangles cost less than a
// call, so the narrowest gaps in the index are bridged until no more than
// `most` draws are left.
export function tiled(parent,geometry,material,{name,cell=9,reach={value:34},most=3}){
  const {position}=geometry.attributes,{tiers}=geometry.userData,ids=geometry.index.array,groups=new Map()
  for(let i=0;i<ids.length;i+=3){
    const k=ids[i],x=Math.floor(position.getX(k)/cell)+64,z=Math.floor(position.getZ(k)/cell)+64
    const key=tiers[i/3]*65536+x*256+(x%2?255-z:z)
    if(!groups.has(key))groups.set(key,[])
    groups.get(key).push(ids[i],ids[i+1],ids[i+2])
  }
  const p=new T.Vector3(),cells=[],draws=[]
  let cursor=0
  for(const key of [...groups.keys()].sort((m,n)=>m-n)){
    const list=groups.get(key),box=new T.Box3()
    ids.set(list,cursor)
    for(const id of list)box.expandByPoint(p.fromBufferAttribute(position,id))
    // Allow for the widest swing of a frond.
    cells.push({box:box.expandByScalar(.5),start:cursor,count:list.length,small:key>=65536})
    cursor+=list.length
  }
  geometry.computeBoundingSphere()
  for(let i=0;i<most;i++){
    const part=new T.BufferGeometry()
    for(const [key,attr] of Object.entries(geometry.attributes))part.setAttribute(key,attr)
    part.setIndex(geometry.index);part.boundingSphere=geometry.boundingSphere
    const draw=new T.Mesh(part,material)
    draw.name=name;draw.frustumCulled=false;draw.receiveShadow=material.isMeshStandardMaterial===true
    parent.add(fixed(draw))
    draws.push(draw)
  }
  const view=new T.Frustum(),clip=new T.Matrix4()
  const from=new Uint32Array(most+1),to=new Uint32Array(most+1)
  return camera=>{
    view.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    let n=0
    for(const c of cells){
      if(!view.intersectsBox(c.box)||c.small&&c.box.distanceToPoint(camera.position)>reach.value)continue
      const end=c.start+c.count
      if(n&&c.start===to[n-1]){to[n-1]=end;continue}
      from[n]=c.start;to[n++]=end
      if(n<=most)continue
      let k=1
      for(let i=2;i<n;i++)if(from[i]-to[i-1]<from[k]-to[k-1])k=i
      to[k-1]=to[k];n--
      for(let i=k;i<n;i++){from[i]=from[i+1];to[i]=to[i+1]}
    }
    for(let i=0;i<most;i++){
      const draw=draws[i]
      if(draw.visible=i<n)draw.geometry.setDrawRange(from[i],to[i]-from[i])
    }
  }
}
