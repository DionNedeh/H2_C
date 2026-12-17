// A shop's door, sloping awning and sign extend past the circular obstacle
// used for walking. Intersect them in the local frame of the building, so
// turning quickly towards a wall never sends the camera through the fascia.
function box(x,y,z,dx,dy,dz,w,lo,hi,back,front){
  let near=0,far=Infinity
  if(Math.abs(dx)<1e-7){
    if(Math.abs(x)>w)return Infinity
  }else{
    const a=(-w-x)/dx,b=(w-x)/dx
    near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b))
  }
  if(Math.abs(dy)<1e-7){
    if(y<lo||y>hi)return Infinity
  }else{
    const a=(lo-y)/dy,b=(hi-y)/dy
    near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b))
  }
  if(Math.abs(dz)<1e-7){
    if(z<back||z>front)return Infinity
  }else{
    const a=(back-z)/dz,b=(front-z)/dz
    near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b))
  }
  // A camera pivot resting just inside a padded corner can still retreat.
  if(near===0&&far<.52)return Infinity
  return near<=far?near:Infinity
}
export function facadeDistance(target,offset,building){
  const {x,y,z,angle,scale=1,stretch=scale}=building
  const a=Math.cos(angle),b=Math.sin(angle)
  const px=((target.x-x)*a-(target.z-z)*b)/scale,pz=((target.x-x)*b+(target.z-z)*a)/scale
  const py=(target.y-y)/stretch
  const dx=(offset.x*a-offset.z*b)/scale,dz=(offset.x*b+offset.z*a)/scale,dy=offset.y/stretch
  return Math.min(
    box(px,py,pz,dx,dy,dz,1.964,-.28,5.11,-1.679,1.779),
    box(px,py,pz,dx,dy,dz,.816,-.14,2.05,1.6,2.063),
    box(px,py,pz,dx,dy,dz,1.994,1.658,2.946,1.39,2.576),
    box(px,py,pz,dx,dy,dz,2.22,4.82,6.12,-1.93,1.93),
    box(px,py,pz,dx,dy,dz,1.59,6.1,7.52,-1.93,1.93)
  )
}

export function cameraRange(target,offset,requested,obstacles,walkers){
  let limit=requested
  const flat=offset.x*offset.x+offset.z*offset.z
  for(const o of obstacles){
    if(o.koiOnly)continue
    const x=o.x-target.x,z=o.z-target.z
    const radius=o.r+.222
    if(Math.abs(x)>limit+radius+1||Math.abs(z)>limit+radius+1)continue
    if(o.facade){
      limit=Math.min(limit,facadeDistance(target,offset,o.facade))
      continue
    }
    const dot=x*offset.x+z*offset.z
    if(dot<=0||flat<1e-6)continue
    const across=radius*radius*flat-(x*offset.z-z*offset.x)**2
    if(across<0)continue
    const hit=(dot-Math.sqrt(across))/flat
    if(hit>limit||hit<-.03)continue
    const y=target.y+hit*offset.y
    if(y<o.y-.14||y>o.y+o.h+.16)continue
    limit=Math.min(limit,hit)
  }
  for(const house of walkers){
    if(Math.abs(house.x-target.x)>limit+4||Math.abs(house.z-target.z)>limit+4)continue
    limit=Math.min(limit,facadeDistance(target,offset,house))
  }
  return Math.max(.39,limit===requested?requested:limit-.044)
}
