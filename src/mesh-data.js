import * as T from 'three'

// Fixed-width rows for static geometry whose size is only known after the
// last face. Keep the growing lists in the target format, except where a
// later calculation still needs doubles. Hand off only the occupied rows.
export class MeshRows{
  constructor(width,Type=Float32Array){
    this.width=width
    this.Type=Type
    this.length=0
    this.data=null
  }
  next(){
    const i=this.length,n=this.width
    if(!this.data||i===this.data.length){
      const next=new this.Type(i?2*i:128*n)
      if(i)next.set(this.data)
      this.data=next
    }
    this.length+=n
    return i
  }
  push(x,y,z,w){
    const i=this.next(),n=this.width
    this.data[i]=x
    if(n>1)this.data[i+1]=y
    if(n>2)this.data[i+2]=z
    if(n>3)this.data[i+3]=w
  }
  take(Type=this.Type){
    const data=this.data,n=this.length
    this.length=0;this.data=null
    if(!data)return new Type(0)
    if(Type===this.Type)return data.length===n?data:data.slice(0,n)
    return new Type(data.subarray(0,n))
  }
}

// Staging a spray never needs to keep a Matrix4 or a Color alive. Give
// the draw its own tightly sized arrays when the bed is complete.
export function plantRows(){
  const matrices=new MeshRows(16),colors=new MeshRows(3)
  return {
    get length(){return colors.length/3},
    set length(n){matrices.length=n*16;colors.length=n*3},
    add(matrix,color){
      const at=matrices.next()
      matrix.toArray(matrices.data,at)
      colors.push(color.r,color.g,color.b)
    },
    draw(shape,material){
      const mesh=new T.InstancedMesh(shape,material,this.length),tints=colors.take()
      if(mesh.count){
        mesh.instanceMatrix.array.set(matrices.data.subarray(0,matrices.length))
        mesh.instanceColor=new T.InstancedBufferAttribute(tints,3)
      }
      matrices.length=0;matrices.data=null
      return mesh
    }
  }
}
