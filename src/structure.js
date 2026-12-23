import {BufferGeometry,Color,Float32BufferAttribute} from 'three'

// The instance batcher uses YXZ rotation. Aim the long local Z axis at
// both sockets, even when a span changes pitch and heading together.
export function beam(put,type,color,a,b,width,depth=width,lap=.018){
  const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z
  const pitch=-Math.atan2(dy,Math.hypot(dx,dz)),yaw=Math.atan2(dx,dz)
  put(type,color,(a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2,
    width,depth,Math.hypot(dx,dy,dz)+2*lap,pitch,yaw)
}

// The same span for a round bar, whose long axis is its own local Y.
export function rod(put,type,color,a,b,radius,lap=.008){
  const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z
  put(type,color,(a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2,
    radius,Math.hypot(dx,dy,dz)+2*lap,radius,Math.PI/2-Math.atan2(dy,Math.hypot(dx,dz)),Math.atan2(dx,dz))
}

// Rectangular courses along a survey. Neighbouring bays use the very same
// vertices at their mitres. Separate faces keep the arrises sharp. Each
// row supplies the centre and a horizontal unit normal (nx,nz).
export function courses(rows,profiles,closed=false){
  const positions=[],colors=[],indices=[]
  const count=rows.length
  for(const [color,offset,width,bottom,top] of profiles){
    const {r,g,b}=new Color(color),lo=offset-width/2,hi=offset+width/2
    const corners=[[lo,bottom],[hi,bottom],[hi,top],[lo,top]]
    function vertex(row,k){
      const [lateral,h]=corners[k%4]
      positions.push(row.x+row.nx*lateral,row.y+h,row.z+row.nz*lateral)
      colors.push(r,g,b)
    }
    function quad(a,b,c,d){indices.push(a,b,c,a,c,d)}
    for(let k=0;k<4;k++){
      const start=positions.length/3
      for(let i=0;i<count;i++){
        vertex(rows[i],k);vertex(rows[i],k+1)
        if(i===count-1&&!closed)break
        const u=start+2*i,v=start+2*((i+1)%count)
        quad(u,u+1,v+1,v)
      }
    }
    if(!closed){
      const u=positions.length/3
      for(const row of [rows[0],rows[count-1]])for(let k=0;k<4;k++)vertex(row,k)
      quad(u+3,u+2,u+1,u);quad(u+4,u+5,u+6,u+7)
    }
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(positions,3))
  g.setAttribute('color',new Float32BufferAttribute(colors,3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}
