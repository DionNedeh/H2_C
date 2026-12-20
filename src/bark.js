import {BufferGeometry,Uint16BufferAttribute} from 'three'

const sides=16,steps=18,limb=sides*(steps+1)

// The first sweep is the trunk. On roots and boughs keep every bend in
// the spine, skipping alternate sides around each ring. Retain the final
// sector at full resolution so the bark's UV seam stays the same width.
function distantIndex(g){
  const ids=Array.from(g.index.array.subarray(0,sides*steps*6))
  for(let base=limb;base<g.attributes.position.count;base+=limb){
    for(let row=base;row<base+sides*steps;row+=sides){
      for(let j=0;j<sides;){
        const next=j+(j<sides-2?2:1)
        const a=row+j,b=row+next%sides
        ids.push(a,b,a+sides,b,b+sides,a+sides)
        j=next
      }
    }
  }
  return new Uint16BufferAttribute(ids,1)
}

export function barkDetail(){
  const trees=[],indices=new Map()
  function add(mesh){
    const near=mesh.geometry,far=new BufferGeometry(),count=near.attributes.position.count
    if(!indices.has(count))indices.set(count,distantIndex(near))
    far.setIndex(indices.get(count))
    for(const [key,attr] of Object.entries(near.attributes))far.setAttribute(key,attr)
    near.computeBoundingSphere()
    far.boundingSphere=near.boundingSphere
    trees.push({mesh,near,far})
  }
  function update(t,camera){
    for(const {mesh,near,far} of trees){
      // The sweeps are baked in world coordinates. Measure from the
      // nearest edge of the tree, keeping four metres of hysteresis.
      const d=near.boundingSphere.distanceToPoint(camera.position)
      mesh.geometry=d>(mesh.geometry===near?42:38)?far:near
    }
  }
  return {sides,steps,add,update}
}
