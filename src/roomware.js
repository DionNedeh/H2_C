import * as T from 'three'
import {fixed} from './rendering.js'
import {localLights} from './lamplight.js'
import {geo,rgb,shareVertices} from './art.js'
import {roomGlow,roomState} from './roomlight.js'

// A room holds hundreds of small things. Bake them into one mesh per kind of
// surface, so a whole trade can be dressed for the price of three draws. The
// put() below takes the same arguments as batcher's, and knows the same names,
// so a bottle or a lantern can be hung here with the function that made it.
const ring=(tube,sides,steps)=>new T.TorusGeometry(1,tube,sides,steps)
const shapes={
  cube:geo.cube,gem:geo.gem,leaf:geo.leaf,rock:geo.rock,
  bud:new T.SphereGeometry(1,8,6),orb:new T.SphereGeometry(1,14,10),dome:new T.SphereGeometry(1,14,6,0,Math.PI*2,0,Math.PI/2),
  post:shareVertices(new T.CylinderGeometry(1,1,1,12)),pole:shareVertices(new T.CylinderGeometry(1,1,1,6)),
  cone:shareVertices(new T.ConeGeometry(1,1,12)),spike:shareVertices(new T.ConeGeometry(1,1,7)),
  taper:shareVertices(new T.CylinderGeometry(.62,1,1,12)),
  ring:ring(.022,4,30),hoop:ring(.055,5,22),band:ring(.12,5,18),arc:new T.TorusGeometry(1,.05,5,14,Math.PI),
  sail:new T.PlaneGeometry(1,1,3,3),disc:new T.CircleGeometry(1,24)
}
let pottery=false
function pots(){
  if(pottery)return
  pottery=true
  const lathe=(rows,sides=12)=>new T.LatheGeometry(rows.map(row=>new T.Vector2(...row)),sides)
  // The tea service again with a quarter of the triangles, for what hangs
  // under the ceiling or stands behind the counter.
  Object.assign(shapes,{
    vial:lathe([[.02,.016],[.72,.106],[.931,.429],[1.02,1.249],[.856,1.92],[.423,2.22],[.423,2.69],[.53,2.8],[.356,2.923]]),
    saucer:lathe([[.01,.01],[.9,.02],[1.45,.2],[1.41,.238],[.9,.12],[.01,.113]]),
    china:lathe([[.01,.114],[.5,.15],[.42,.28],[.829,.518],[.973,.961],[1.01,1.32],[.92,1.31],[.9,.93],[.55,.44],[.01,.389]]),
    flask:lathe([[.01,0],[.5,.03],[.88,.3],[1,.74],[.84,1.2],[.45,1.6],[.24,1.86],[.22,2.4],[.3,2.46]]),
    bell:lathe([[.02,.0],[.2,-.03],[.36,-.16],[.44,-.5],[.62,-.86],[.95,-1.05],[1,-1.12],[.86,-1.1]]),
    globe:lathe([[.02,-1],[.5,-.87],[.87,-.5],[1,0],[.87,.5],[.52,.85],[.27,.97],[.24,1.14],[.33,1.2]]),
    urn:lathe([[.02,0],[.52,0],[.56,.07],[.3,.16],[.32,.24],[.72,.44],[.95,.78],[1,1.12],[.9,1.5],[.62,1.76],[.54,1.84],[.66,1.93],[.6,1.98],[.02,1.99]]),
    loaf:lathe([[.02,-1],[.34,-.93],[.72,-.7],[.95,-.3],[1,.06],[.9,.46],[.66,.78],[.3,.95],[.02,1]],10),
    sack:lathe([[.02,0],[.8,.02],[1,.3],[.98,.8],[.74,1.22],[.36,1.44],[.3,1.5],[.52,1.68],[.44,1.7],[.02,1.52]])
  })
}
// Shape and coat for each finish that a batcher offers.
const metal=[0,1,.8],wood=[0,0,.42],glaze=[0,0,.9],matte=[0,0,0],shut={
  giltPost:['post',metal],gilt:['cube',metal],copper:['pole',metal],walnut:['cube',wood],veneer:['pole',wood],
  enamel:['post',glaze],casing:['cube',glaze],ceramic:['bud',glaze],lustre:['orb',glaze],binding:['cube',[0,0,.5]],
  printed:['cube',matte],glassware:['vial',glaze],tea:['china',glaze],saucerRim:['saucer',glaze],lime:['cube',matte]
}
const coats={metal,wood,glaze,matte,satin:[0,0,.25]}

const turning=`
  mat3 about(vec3 a,float angle){
    float c=cos(angle),s=sin(angle);vec3 k=a*(1.-c);
    return mat3(k.x*a.x+c,k.x*a.y+s*a.z,k.x*a.z-s*a.y,k.y*a.x-s*a.z,k.y*a.y+c,k.y*a.z+s*a.x,
      k.z*a.x+s*a.y,k.z*a.y-s*a.x,k.z*a.z+c);
  }`
// The paint, metal, glaze and glow of everything baked here. Polished parts
// mirror the fire, the lamps and the window from where they really stand.
function dress(material,{hinged=false,clear=false}={}){
  material.onBeforeCompile=shader=>{
    localLights(shader)
    Object.assign(shader.uniforms,roomState)
    shader.vertexShader=(hinged?'attribute vec4 hinge,drive;uniform float time,sway;'+turning:'')+
      'attribute vec3 coat;varying vec3 vCoat,inRoom;\n'+shader.vertexShader
        .replace('#include <beginnormal_vertex>',`
          #include <beginnormal_vertex>
          ${hinged?`
          float rate=length(drive.xyz),swell=1.;
          mat3 lean=mat3(1.);
          if(drive.w>=10.)swell+=(drive.w-10.)*sin(time*rate+hinge.w);
          else if(rate>0.)lean=about(drive.xyz/rate,drive.w==0.?time*rate+hinge.w:drive.w*sway*sin(time*rate+hinge.w));
          objectNormal=lean*objectNormal;`:''}`)
        .replace('#include <begin_vertex>',`
          #include <begin_vertex>
          vCoat=coat;
          ${hinged?`
          transformed=hinge.xyz+swell*(lean*(transformed-hinge.xyz));
          // Draw a hanging thing up to its hook when the lens comes under it.
          if(drive.w>0.&&drive.w<10.){
            vec3 hook=(modelMatrix*vec4(hinge.xyz,1.)).xyz;
            float close=1.-smoothstep(1.2,2.1,distance(cameraPosition.xz,hook.xz));
            close*=smoothstep(2.9,3.7,cameraPosition.y);
            transformed=mix(transformed,hinge.xyz,close);
          }`:''}
          inRoom=(modelMatrix*vec4(transformed,1.)).xyz;`)
    shader.fragmentShader='varying vec3 vCoat,inRoom;\n'+roomGlow+shader.fragmentShader
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(.88,.27,vCoat.z);')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=.42*vCoat.y;')
      .replace('#include <opaque_fragment>',`
        vec3 away=normalize(vViewPosition);
        float facing=clamp(abs(dot(normal,away)),0.,1.),edge=pow(1.-facing,3.);
        vec3 bounce=inverseTransformDirection(reflect(-away,normal),viewMatrix);
        vec3 mirrored=indoors(inRoom,bounce);
        outgoingLight+=mirrored*mix(vec3(.05+.5*edge),diffuseColor.rgb*(.62+.5*edge),vCoat.y)*vCoat.z;
        outgoingLight+=diffuseColor.rgb*edge*(1.-vCoat.z)*.16;
        outgoingLight=mix(outgoingLight,diffuseColor.rgb*max(1.,vCoat.x),min(1.,vCoat.x));
        ${clear?`
        // Blown glass is thin in the middle and gathers colour at the rim.
        diffuseColor.a=clamp(.1+.62*edge+.5*max(mirrored.r,mirrored.b)*vCoat.z,0.,.92);
        outgoingLight=diffuseColor.rgb*(.3+.9*edge)+mirrored*(.25+.9*edge)+outgoingLight*.25;`:''}
        #include <opaque_fragment>`)
  }
  material.customProgramCacheKey=()=>'roomware'+(hinged?'-hinged':'')+(clear?'-clear':'')
  return material
}
const surfaces={}
function surface(kind){
  if(surfaces[kind])return surfaces[kind]
  const hinged=kind.startsWith('hung'),clear=kind.endsWith('glass')
  return surfaces[kind]=dress(new T.MeshStandardMaterial({vertexColors:true,transparent:clear,depthWrite:!clear,
    side:clear?T.FrontSide:T.DoubleSide}),{hinged,clear})
}

export function sculptor(root){
  pots()
  const blocks=new Map(),dummy=new T.Object3D(),dye=new T.Color()
  const nm=new T.Matrix3(),p=new T.Vector3()
  function add(name,color,x,y,z,a,b=a,c=a,rx=0,ry=0,rz=0,light=false,frame=null,motion=null,clear=false){
    const known=shut[name],shape=known?shapes[known[0]]:name?.isBufferGeometry?name:shapes[name]
    if(!shape)throw Error('Unknown ware: '+name)
    const coat=light?[light===true?1.15:light,0,0]:known?known[1]:matte
    const kind=(motion?'hung':'still')+(clear?' glass':'')
    if(!blocks.has(kind))blocks.set(kind,{position:[],normal:[],color:[],coat:[],hinge:[],drive:[],index:[]})
    const block=blocks.get(kind),base=block.position.length/3
    dummy.position.set(x,y,z);dummy.scale.set(a,b,c);dummy.rotation.set(rx,ry,rz,'YXZ');dummy.updateMatrix()
    if(frame)dummy.matrix.premultiply(frame)
    nm.getNormalMatrix(dummy.matrix)
    const {position,normal,color:tint}=shape.attributes
    dye.copy(rgb(color))
    for(let i=0;i<position.count;i++){
      p.fromBufferAttribute(position,i).applyMatrix4(dummy.matrix);block.position.push(p.x,p.y,p.z)
      p.fromBufferAttribute(normal,i).applyMatrix3(nm).normalize();block.normal.push(p.x,p.y,p.z)
      if(tint)block.color.push(dye.r*tint.getX(i),dye.g*tint.getY(i),dye.b*tint.getZ(i))
      else block.color.push(dye.r,dye.g,dye.b)
      block.coat.push(...coat)
      if(motion){block.hinge.push(...motion.hinge);block.drive.push(...motion.drive)}
    }
    const flip=dummy.matrix.determinant()<0
    const n=shape.index?shape.index.count:position.count
    for(let i=0;i<n;i+=3){
      const [q,r,s]=[0,flip?2:1,flip?1:2].map(k=>base+(shape.index?shape.index.getX(i+k):i+k))
      block.index.push(q,r,s)
    }
  }
  const pen=(frame,motion,clear)=>{
    const put=(name,color,x,y,z,a,b,c,rx,ry,rz,light)=>add(name,color,x,y,z,a,b,c,rx,ry,rz,light,frame,motion,clear)
    // The same pen, for clear glass, for something that swings from a point
    // or for a wheel that turns about one.
    put.glass=()=>pen(frame,motion,true)
    put.at=(x,y,z,angle=0,size=1)=>{
      const m=new T.Matrix4().makeRotationY(angle).scale(new T.Vector3(size,size,size)).setPosition(x,y,z)
      return pen(frame?m.premultiply(frame):m,motion,clear)
    }
    put.tilt=matrix=>pen(frame?matrix.clone().premultiply(frame):matrix,motion,clear)
    const about=(x,y,z,axis,rate,amount,phase)=>{
      const from=new T.Vector3(x,y,z),line=new T.Vector3(...axis)
      if(frame){from.applyMatrix4(frame);line.transformDirection(frame)}
      line.normalize().multiplyScalar(rate)
      return pen(frame,{hinge:[from.x,from.y,from.z,phase],drive:[line.x,line.y,line.z,amount]},clear)
    }
    put.swing=(x,y,z,{axis=[0,0,1],rate=1.3,amount=.05,phase=0}={})=>about(x,y,z,axis,rate,amount,phase)
    // Dough and sleepers rise and settle about the point they rest on.
    put.swell=(x,y,z,{rate=1,amount=.03,phase=0}={})=>about(x,y,z,[0,1,0],rate,10+amount,phase)
    // A negative rate turns the other way.
    put.spin=(x,y,z,{axis=[0,0,1],rate=.5,phase=0}={})=>about(x,y,z,axis.map(n=>n*Math.sign(rate)),Math.abs(rate),0,phase)
    return put
  }
  function flush(name=''){
    const made=[]
    for(const [kind,b] of blocks){
      const g=new T.BufferGeometry()
      for(const [key,size] of [['position',3],['normal',3],['color',3],['coat',3],['hinge',4],['drive',4]])
        if(b[key].length)g.setAttribute(key,new T.Float32BufferAttribute(b[key],size))
      g.setIndex(b.index)
      const m=new T.Mesh(g,surface(kind))
      m.name=(name+' '+kind).trim()
      if(kind.startsWith('hung')){
        // Everything stays within reach of its hook, whichever way it swings.
        g.computeBoundingSphere();g.boundingSphere.radius*=1.25
      }
      if(kind.endsWith('glass'))m.renderOrder=2
      else m.receiveShadow=true
      root.add(fixed(m));made.push(m)
    }
    blocks.clear()
    return made
  }
  return {put:pen(null,null,false),inFrame:frame=>pen(frame,null,false),flush,coats}
}
