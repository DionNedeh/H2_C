import * as T from 'three'
import {random,mesh,rgb} from './art.js'
import {tau} from './motion.js'
import {elevation,shore} from './land.js'

// Field blades share a wind field. Anchor the root and bend only the upper
// half of each blade. The band nearest a path stays short and thin.
export function meadow(scene,roadAt){
  const rnd=random(8701),pos=[],tint=[],bend=[]
  const clock={value:0}
  function vertex(x,y,z,col,f){
    pos.push(x,y,z);tint.push(col.r,col.g,col.b);bend.push(f)
  }
  for(let i=0;i<8600;i++){
    const x=rnd()*82-34,z=rnd()*87-70,d=roadAt(x,z),base=elevation(x,z)
    if(base<-.08||shore(x,z)>.923||d<.06||d>3&&rnd()<.52)continue
    const height=(.107+rnd()*.353)*Math.min(1,d+.32)
    const tip=rgb(0x418778).lerp(rgb(0xa3bb66),.5+.42*Math.sin(x*3+z*1.23))
    if(rnd()<.16)tip.set(0xb185be)
    const low=rgb(0x153846)
    for(let j=0;j<8;j++){
      const a=rnd()*tau,c=Math.cos(a),s=Math.sin(a),h=height*(.6+.63*rnd())
      const aX=x+.213*c,aZ=z+.213*s,y=base-.035,w=.015+rnd()*.019
      vertex(aX+w*s,y,aZ-w*c,low,0);vertex(aX-w*s,y,aZ+w*c,low,0)
      vertex(aX+h*.48*c,y+h,aZ+h*.48*s,tip,h)
    }
  }
  const field=new T.BufferGeometry()
  field.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  field.setAttribute('color',new T.Float32BufferAttribute(tint,3))
  field.setAttribute('bend',new T.Float32BufferAttribute(bend,1))
  const blades=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true})
  blades.onBeforeCompile=shader=>{
    shader.uniforms.wind=clock
    shader.vertexShader='attribute float bend;uniform float wind;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float phase=wind*1.82+position.x*1.41+position.z*.85;
      transformed.x+=bend*(.14*sin(phase)+.12*sin(phase*.53));
    `)
  }
  mesh(scene,field,blades)
  // Flutter individual blossom petals below the wisteria.
  const g=new T.PlaneGeometry(1,1,3,3),p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i)
    p.setXYZ(i,x*(1-2.3*y*y),1.84*y,.72*x*x+.46*y*y)
  }
  g.computeVertexNormals()
  const m=new T.MeshBasicMaterial({side:T.DoubleSide,color:0xffb0dc})
  m.onBeforeCompile=shader=>{
    shader.uniforms.wind=clock
    shader.vertexShader='uniform float wind;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float phase=instanceMatrix[3].z+wind*1.87;
      float h=1.-fract(wind*.107+instanceMatrix[3].x*.689);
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
  petals.frustumCulled=false;scene.add(petals)
  return t=>clock.value=t
}
