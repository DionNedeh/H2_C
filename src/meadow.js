import {tau} from './motion.js'
import * as T from 'three'
import {random,mesh,rgb} from './art.js'
import {elevation,shore} from './land.js'
import {tileSurface} from './visibility.js'

// Field blades share a wind field. Anchor the root and bend only the upper
// half of each blade. The band nearest a path stays short and thin.
export function meadow(scene,roadAt){
  const rnd=random(8701),pos=[],tint=[],bend=[],indices=[]
  const clock={value:0}
  function vertex(x,y,z,col,f){
    pos.push(x,y,z);tint.push(col.r,col.g,col.b);bend.push(f)
  }
  for(let i=0;i<8840;i++){
    const x=rnd()*82-34,z=rnd()*87-70,d=roadAt(x,z),base=elevation(x,z)
    if(base<-.08||shore(x,z)>.923||d<.06||d>3&&rnd()<.52)continue
    const height=(.109+rnd()*.315)*Math.min(1,d+.32)
    const tip=rgb(0x245769).lerp(rgb(0x90ab7e),.47+.42*Math.sin(x*2.714+z*1.23))
    if(rnd()<.16)tip.set(0x9471b6)
    const low=rgb(0x102939),shade=low.clone().lerp(tip,.32),sun=low.clone().lerp(tip,.62)
    const count=d<1.6?10:6
    for(let j=0;j<count;j++){
      const a=j*2.4+rnd()*.35,c=Math.cos(a),s=Math.sin(a),h=height*(.51+.867*rnd())
      const r=.021+.176*rnd(),aX=x+r*c,aZ=z+r*s,y=elevation(aX,aZ)-.035,w=.011+rnd()*.023
      const curl=(.19+.86*rnd())*h,lift=h*(.87+.26*rnd())
      const at=bend.length
      vertex(aX+w*s,y,aZ-w*c,low,0);vertex(aX-w*s,y,aZ+w*c,low,0)
      vertex(aX+.79*w*s+curl*.26*c,y+h*.681,aZ-.79*w*c+curl*.26*s,s>c?sun:shade,h*.29)
      vertex(aX-.79*w*s+curl*.26*c,y+h*.67,aZ+.79*w*c+curl*.26*s,s>c?shade:sun,h*.29)
      vertex(aX+curl*c,y+lift,aZ+curl*s,tip,h)
      indices.push(at,at+1,at+2,at+2,at+1,at+3,at+2,at+3,at+4)
    }
  }
  const field=new T.BufferGeometry()
  field.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  field.setAttribute('color',new T.Float32BufferAttribute(tint,3))
  field.setAttribute('bend',new T.Float32BufferAttribute(bend,1))
  field.setIndex(indices)
  const blades=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true})
  blades.onBeforeCompile=shader=>{
    shader.uniforms.wind=clock
    shader.vertexShader='attribute float bend;uniform float wind;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float phase=wind*1.82+position.x*1.41+position.z*.85;
      transformed.x+=bend*(.148*sin(phase)+.115*sin(phase*.53));
      transformed.z+=bend*.103*cos(phase*.758);
    `)
  }
  const cull=tileSurface(mesh(scene,field,blades),7,.24)
  // Flutter individual blossom petals below the wisteria.
  const g=new T.PlaneGeometry(1,1,3,3),p=g.attributes.position,colors=[]
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i)
    p.setXYZ(i,x*(1-2.3*y*y+.44*y),1.84*y,.88*x*x+.46*y*y)
    const tint=rgb(0xc676c1).lerp(rgb(0xffedde),.5+y).multiplyScalar(.91+.36*x*x)
    colors.push(tint.r,tint.g,tint.b)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.computeVertexNormals()
  const m=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true})
  m.onBeforeCompile=shader=>{
    shader.uniforms.wind=clock
    shader.vertexShader='uniform float wind;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float phase=instanceMatrix[3].z+wind*1.87;
      float h=1.-fract(wind*.107+instanceMatrix[3].x*.689);
      transformed*=smoothstep(0.,.058,h)*(1.-smoothstep(.89,1.,h));
      float pitch=1.3*sin(phase*1.54)+.61;
      transformed.yz=mat2(cos(pitch),sin(pitch),-sin(pitch),cos(pitch))*transformed.yz;
      transformed.xz=mat2(cos(phase),sin(phase),-sin(phase),cos(phase))*transformed.xz;
      transformed.x+=11.*sin(phase*.62);
      transformed.z+=6.*cos(phase);
      transformed.y+=h*125.;
    `)
  }
  const petals=new T.InstancedMesh(g,m,315),part=new T.Object3D()
  for(let i=0;i<315;i++){
    const x=10*rnd()-5,z=21*rnd()-11
    part.position.set(x,elevation(x,z)+.083,z);part.rotation.y=rnd()*tau;part.scale.setScalar(.023+rnd()*.022)
    part.updateMatrix();petals.setMatrixAt(i,part.matrix)
    petals.setColorAt(i,rgb(i%2?0xe8b8ff:0xffdbbc))
  }
  petals.computeBoundingSphere()
  petals.boundingSphere.radius+=5.74
  scene.add(petals)
  return (t,camera)=>{clock.value=t;cull(t,camera)}
}
