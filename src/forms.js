import * as T from 'three'

// Thousands of shapes are made while somebody waits for the title. These do
// the dearest parts of that work on plain numbers. Every step and its order
// are Three's own, so the shapes come out the same to the last bit.

const {prototype}=T.BufferGeometry,plainNormals=prototype.computeVertexNormals
const simple=a=>a?.array instanceof Float32Array&&a.itemSize===3&&!a.normalized&&!a.isInterleavedBufferAttribute
// Three makes a whole new ball or torus in its default size before it copies
// another one over it. Copy it into an empty form.
prototype.clone=function(){
  const form=new T.BufferGeometry()
  form.type=this.type
  if(this.parameters)form.parameters={...this.parameters}
  return form.copy(this)
}
// The typed lists copy their numbers twice on the way.
const lists=T.BufferAttribute.prototype,plainClone=lists.clone
const typed=new Set([T.BufferAttribute,T.Float32BufferAttribute,T.Uint16BufferAttribute,T.Uint32BufferAttribute])
lists.clone=function(data){
  if(!typed.has(this.constructor))return plainClone.call(this,data)
  const copy=new T.BufferAttribute(this.array.slice(),this.itemSize,this.normalized)
  copy.name=this.name;copy.usage=this.usage;copy.gpuType=this.gpuType
  return copy
}
const plainMove=lists.applyMatrix4,plainTurn=lists.applyNormalMatrix
lists.applyMatrix4=function(m){
  if(!simple(this))return plainMove.call(this,m)
  const p=this.array,[a,b,c,d,e,f,g,h,i,j,k,l,q,r,s,t]=m.elements
  for(let n=0;n<p.length;n+=3){
    const x=p[n],y=p[n+1],z=p[n+2],w=1/(d*x+h*y+l*z+t)
    p[n]=(a*x+e*y+i*z+q)*w;p[n+1]=(b*x+f*y+j*z+r)*w;p[n+2]=(c*x+g*y+k*z+s)*w
  }
  return this
}
lists.applyNormalMatrix=function(m){
  if(!simple(this))return plainTurn.call(this,m)
  const p=this.array,[a,b,c,d,e,f,g,h,i]=m.elements
  for(let n=0;n<p.length;n+=3){
    const u=p[n],v=p[n+1],w=p[n+2],x=a*u+d*v+g*w,y=b*u+e*v+h*w,z=c*u+f*v+i*w,k=1/(Math.sqrt(x*x+y*y+z*z)||1)
    p[n]=x*k;p[n+1]=y*k;p[n+2]=z*k
  }
  return this
}
prototype.computeVertexNormals=function(){
  const {position,normal:old}=this.attributes,ids=this.index?.array
  if(!ids||!simple(position)||old&&!simple(old))return plainNormals.call(this)
  const p=position.array,attribute=old??new T.BufferAttribute(new Float32Array(position.count*3),3),n=attribute.array
  if(old)n.fill(0);else this.setAttribute('normal',attribute)
  for(let i=0;i<ids.length;i+=3){
    const a=3*ids[i],b=3*ids[i+1],c=3*ids[i+2]
    const bx=p[b],by=p[b+1],bz=p[b+2]
    const ux=p[c]-bx,uy=p[c+1]-by,uz=p[c+2]-bz,wx=p[a]-bx,wy=p[a+1]-by,wz=p[a+2]-bz
    const x=uy*wz-uz*wy,y=uz*wx-ux*wz,z=ux*wy-uy*wx
    // A triangle may name a corner twice. It still counts once there.
    const ax=n[a]+x,ay=n[a+1]+y,az=n[a+2]+z,dx=n[b]+x,dy=n[b+1]+y,dz=n[b+2]+z,ex=n[c]+x,ey=n[c+1]+y,ez=n[c+2]+z
    n[a]=ax;n[a+1]=ay;n[a+2]=az
    n[b]=dx;n[b+1]=dy;n[b+2]=dz
    n[c]=ex;n[c+1]=ey;n[c+2]=ez
  }
  for(let i=0;i<n.length;i+=3){
    const x=n[i],y=n[i+1],z=n[i+2],f=1/(Math.sqrt(x*x+y*y+z*z)||1)
    n[i]=x*f;n[i+1]=y*f;n[i+2]=z*f
  }
  attribute.needsUpdate=true
}

// An open CatmullRomCurve3 that is asked about many more places than it has
// points. The cubic of each stretch is worked out once. The points must stay
// where they are.
const spare=new T.Vector3(),before=new T.Vector3(),after=new T.Vector3()
export function spline(points){
  const last=points.length-1,cubics=new Float64Array(12*last)
  for(let i=0;i<last;i++){
    // Three keeps both ends it makes up in one vector. A line of two points
    // has its far end on either side.
    const p1=points[i],p2=points[i+1]
    let p0=points[i-1],p3=points[i+2]
    if(!i)p0=spare.subVectors(points[0],points[1]).add(points[0])
    if(i+2>last)p3=spare.subVectors(points[last],points[last-1]).add(points[last])
    let a=Math.pow(p0.distanceToSquared(p1),.25),b=Math.pow(p1.distanceToSquared(p2),.25),c=Math.pow(p2.distanceToSquared(p3),.25)
    if(b<1e-4)b=1
    if(a<1e-4)a=b
    if(c<1e-4)c=b
    for(let k=0;k<3;k++){
      const x0=p0.getComponent(k),x1=p1.getComponent(k),x2=p2.getComponent(k),x3=p3.getComponent(k)
      let t1=(x1-x0)/a-(x2-x0)/(a+b)+(x2-x1)/b,t2=(x2-x1)/b-(x3-x1)/(b+c)+(x3-x2)/c
      t1*=b;t2*=b
      cubics.set([x1,t1,-3*x1+3*x2-2*t1-t2,2*x1-2*x2+t1+t2],12*i+4*k)
    }
  }
  function getPoint(t,out=new T.Vector3()){
    const p=last*t
    let i=Math.floor(p),w=p-i
    if(w===0&&i===last){i=last-1;w=1}
    const o=12*i,c=cubics,w2=w*w,w3=w2*w
    return out.set(c[o]+c[o+1]*w+c[o+2]*w2+c[o+3]*w3,c[o+4]+c[o+5]*w+c[o+6]*w2+c[o+7]*w3,c[o+8]+c[o+9]*w+c[o+10]*w2+c[o+11]*w3)
  }
  function getTangent(t,out=new T.Vector3()){
    getPoint(Math.max(0,t-.0001),before);getPoint(Math.min(1,t+.0001),after)
    return out.copy(after).sub(before).normalize()
  }
  return {getPoint,getTangent}
}
