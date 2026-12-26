import * as T from 'three'
import {MeshRows} from './mesh-data.js'
import {fixed} from './rendering.js'
import {tau} from './motion.js'
import {tile} from './harbor-atlas.js'

// One static indexed mesh per sector. Materials are baked at construction
// time so distant windows don't need real point lights or shadow passes.
const swatches=new Map()
function tint(hex){
  if(!swatches.has(hex))swatches.set(hex,new T.Color(hex))
  return swatches.get(hex)
}
const white=0xffffff
export const polar=(x,y,z,r,a)=>[x+r*Math.sin(a),y,z+r*Math.cos(a)]

// Walls that Nyx walks past ask for a survey. Each corner of a block then also
// knows the width and height of its face in metres, the number of the house
// with the side it is on, and the way that side looks.
export function masonry(parent,material,heading=0,host=null,surveyed=false){
  // Moving sets supply ordinary arrays for their own extra attributes.
  // A static sector and all its branches can stage directly in typed rows.
  const {coords=new MeshRows(3),colors=new MeshRows(3),uv=new MeshRows(2),indices=new MeshRows(3,Uint32Array)}=host??{}
  // A bridge is modeled along its local X axis. Bake that transform into
  // the adjoining settlement's vertex buffer, avoiding a draw per span.
  const local=host?new T.Vector3():null
  const lots=surveyed?new MeshRows(4):null,unmarked=[0,0,0,0]
  let lot=unmarked
  function branch(node,rotation){
    node.updateMatrix()
    return masonry(node,material,rotation,{coords,colors,uv,indices})
  }
  function light(a){
    return .81+.25*Math.cos(a+heading+2.29)+.09*Math.cos(a+heading-.6)
  }
  function face(a,b,c,d,id=0,hue=white,low=1,high=low,u0=0,u1=1,v0=0,v1=1){
    const vertex=coords.length/3
    const ink=tint(hue),s=id===tile.white?.08:.23
    const left=(id%4+.5)*.25,top=1-(Math.floor(id/4)+.5)*.25
    function add(p,k,u,v){
      if(local){
        local.fromArray(p).applyMatrix4(parent.matrix)
        coords.push(local.x,local.y,local.z)
      }else coords.push(p[0],p[1],p[2])
      colors.push(ink.r*k,ink.g*k,ink.b*k)
      uv.push(left+(u-.5)*s,top+(v-.5)*s)
      if(lots)lots.push(lot[0],lot[1],lot[2],lot[3])
    }
    add(a,low,u0,v0);add(b,low,u1,v0);add(c,high,u1,v1)
    indices.push(vertex,vertex+1,vertex+2)
    if(d){
      add(d,high,u0,v1)
      indices.push(vertex+2,vertex+3,vertex)
    }
  }
  // Heights in each lathe profile are relative to y. Set the last radius
  // to zero to close a roof without a degenerate second triangle per panel.
  function turn(x,y,z,profile,n,id=0,hue=white,power=1,period=1,yaw=0){
    const low=profile[0][1],rise=profile.at(-1)[1]-low
    for(let i=0;i<n;i++){
      const a=yaw+i*tau/n,b=yaw+(i+1)*tau/n
      const shade=light((a+b)*.5)*power
      const u=(i%period)/period
      for(let j=1;j<profile.length;j++){
        const [r0,h0,k0=1]=profile[j-1],[r1,h1,k1=1]=profile[j]
        const v0=rise?(h0-low)/rise:0,v1=rise?(h1-low)/rise:1
        face(polar(x,y+h0,z,r0,a),polar(x,y+h0,z,r0,b),polar(x,y+h1,z,r1,b),r1?polar(x,y+h1,z,r1,a):null,
          id,hue,shade*k0,shade*k1,u,u+1/period,v0,v1)
      }
    }
  }
  function drum(x,y,z,r,h,n,id=0,hue=white,power=1,period=1){
    turn(x,y,z,[[r,0,.78],[r,h]],n,id,hue,power,period)
  }
  function platform(x,y,z,r,h,n,side,top,id=0){
    drum(x,y,z,r,h,n,id,side)
    for(let i=0;i<n;i++){
      face(polar(x,y+h,z,r,i*tau/n),polar(x,y+h,z,r,(i+1)*tau/n),[x,y+h,z],null,tile.white,top,.82,1.09)
    }
  }
  function corners(x,y,z,w,d,a){
    const px=Math.cos(a),pz=Math.sin(a)
    return [[-1,1],[1,1],[1,-1],[-1,-1]].map(([u,v])=>
      [x+(u*w*px+v*d*pz)*.5,y,z+(v*d*px-u*w*pz)*.5])
  }
  function block(x,y,z,w,h,d,a,id=0,hue=white,top=hue,power=1,front=0){
    const lo=corners(x,y,z,w,d,a),hi=corners(x,y+h,z,w,d,a)
    for(let i=0;i<4;i++){
      const next=(i+1)%4
      const shade=light(a+i*Math.PI/2)*power
      if(lots)lot=[i%2?d:w,h,i+(i?0:4*front)+.98*((Math.abs(x*.173+z*.2351))%1),a+i*Math.PI/2]
      face(lo[i],lo[next],hi[next],hi[i],id,hue,shade*.69,shade*1.11)
    }
    lot=unmarked
    face(...hi,tile.white,top,.82)
  }
  // Three near roof profiles vary the skyline with hipped roofs,
  // flared steeples and tidy blue mansards. The last two use
  // continuous UVs so the copper ribs meet across the change of pitch.
  function roof(x,y,z,w,h,d,a,hue,style=0){
    const profiles=[
      [[1,0],[.529,1]],
      [[1,0],[.753,.18],[.104,1.27]],
      [[1,0],[.846,.61],[.429,.97]]
    ]
    const profile=profiles[style]
    let last=corners(x,y,z,w,d,a)
    for(let k=1;k<profile.length;k++){
      const [scale,lift]=profile[k],v0=profile[k-1][1],high=profile.at(-1)[1]
      const ridge=corners(x,y+h*lift,z,w*scale,d*scale*.84,a)
      for(let i=0;i<4;i++){
        const next=(i+1)%4,p=light(a+i*Math.PI/2)
        face(last[i],last[next],ridge[next],ridge[i],tile.shingles,hue,
          p*(.63+v0*.94),p*(.63+lift*.94),0,1,v0/high,lift/high)
      }
      last=ridge
    }
    face(...last,tile.white,style===1?0xf1b864:0x4e527a)
      return y+h*profile.at(-1)[1]
  }
  function flush(name){
    if(!indices.length)return
    const geometry=new T.BufferGeometry()
    const attr=(rows,width)=>new T.BufferAttribute(rows instanceof MeshRows?rows.take():new Float32Array(rows),width)
    const count=coords.length/3
    geometry.setAttribute('position',attr(coords,3))
    geometry.setAttribute('color',attr(colors,3))
    geometry.setAttribute('uv',attr(uv,2))
    if(lots)geometry.setAttribute('lot',attr(lots,4))
    // Every corner belongs to a triangle. Three reserves index 65535.
    if(indices instanceof MeshRows)geometry.setIndex(new T.BufferAttribute(indices.take(count>65535?Uint32Array:Uint16Array),1))
    else{
      geometry.setIndex(indices)
      coords.length=colors.length=uv.length=indices.length=0
    }
    geometry.computeBoundingSphere()
    const mesh=new T.Mesh(geometry,material)
    mesh.name=name
    parent.add(fixed(mesh))
    return mesh
  }
  return {face,turn,drum,platform,block,roof,flush,branch}
}

// The little beads of reflected light on stone vary slowly and independently.
// They are world-sized, so no resizing hook or minimum screen footprint is needed.
export function signalLights(parent,updates){
  const position=[],colors=[],offset=[],indices=[]
  function add(x,y,z,r,hue=0xffac56,energy=.71){
    const k=position.length/3,c=tint(hue)
    for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      position.push(x,y,z);colors.push(c.r*energy,c.g*energy,c.b*energy)
      offset.push(u,v,r)
    }
    indices.push(k,k+1,k+2,k+2,k+3,k)
  }
  function flush(){
    const geom=new T.BufferGeometry()
    geom.setAttribute('position',new T.Float32BufferAttribute(position,3))
    geom.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    geom.setAttribute('offset',new T.Float32BufferAttribute(offset,3))
    geom.setIndex(indices)
    position.length=colors.length=offset.length=indices.length=0
    const time={value:0}
    const mat=new T.ShaderMaterial({
      uniforms:{time},transparent:true,depthWrite:false,vertexColors:true,blending:T.AdditiveBlending,
      vertexShader:`
        uniform float time;
        attribute vec3 offset;
        varying vec3 tint;
        varying vec2 corner;
        void main(){
          vec4 view=modelViewMatrix*vec4(position,1.);
          corner=offset.xy;
          float d=length(view.xyz);
          float shimmer=.92+.08*cos(1.7*time+position.x*7.+position.z);
          tint=color*shimmer*(1.-smoothstep(63.,196.,d));
          view.xy+=corner*offset.z;
          view.z+=.15;
          gl_Position=projectionMatrix*view;
        }`,
      fragmentShader:`
        varying vec3 tint;
        varying vec2 corner;
        void main(){
          float d=dot(corner,corner);
          float halo=max(0.,1.-d);
          float opacity=halo*halo/(1.+d*15.);
          gl_FragColor=vec4(tint,opacity);
          #include <colorspace_fragment>
        }`
    })
    const mesh=new T.Mesh(geom,mat)
    mesh.name='Vesper • waterfront lights'
    parent.add(fixed(mesh))
    updates.push(t=>time.value=t)
  }
  return {add,flush}
}
