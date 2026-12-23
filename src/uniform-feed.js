// Three hands every lamp to every shader program one number at a time. With
// eight lamps, a hundred programs and a name to look up for each number, that
// is half of all the values in a picture, and most of them have not changed.
// Lay the lamps out once per picture and let each program compare its copy.
//
// This leans on how Three 0.180 keeps its uniforms. Nothing here decides
// what is sent, only how it is compared, so a program that looks different
// simply stays as Three made it.
const lamps={
  pointLights:{color:3,position:3,distance:1,decay:1},
  directionalLights:{direction:3,color:3},
  directionalLightShadows:{shadowIntensity:1,shadowBias:1,shadowNormalBias:1,shadowRadius:1,shadowMapSize:2},
  hemisphereLights:{direction:3,skyColor:3,groundColor:3}
}
const layouts=new Map(Object.entries(lamps).map(([name,fields])=>{
  let size=0
  const list=Object.entries(fields).map(([id,n])=>({id,n,at:(size+=n)-n}))
  return [name,{list,size}]
}))

// All lamps of one kind as plain numbers. `version` moves on when one changes.
function sheet(lights,{list,size}){
  const page={lights,picture:-1,version:0,data:new Float64Array(lights.length*size).fill(NaN)}
  let changed=false
  function put(at,n){
    if(page.data[at]===n)return
    page.data[at]=n;changed=true
  }
  page.read=picture=>{
    page.picture=picture;changed=false
    for(let i=0,row=0;i<lights.length;i++,row+=size)for(const {id,n,at} of list){
      const v=lights[i][id]
      if(n===1)put(row+at,v)
      else if(v.isColor){put(row+at,v.r);put(row+at+1,v.g);put(row+at+2,v.b)}
      else{put(row+at,v.x);put(row+at+1,v.y);if(n===3)put(row+at+2,v.z)}
    }
    if(changed)page.version++
  }
  return page
}

const round=new Float32Array(16)
function matrix(u,size){
  const last=new Float64Array(size).fill(NaN),part=round.subarray(0,size)
  u.setValue=(gl,v)=>{
    const e=v.elements
    let i=0
    while(i<size&&last[i]===e[i])i++
    if(i===size)return
    for(;i<size;i++)last[i]=e[i]
    for(i=0;i<size;i++)part[i]=last[i]
    if(size===16)gl.uniformMatrix4fv(u.addr,false,part)
    else gl.uniformMatrix3fv(u.addr,false,part)
  }
}

export function uniformFeed(){
  // `drawn` counts pictures, the mirror's among them. Each has its own eye,
  // and the lamps stand where that eye sees them.
  let drawn=null,count=-1,newest=null
  const known=new WeakSet(),pages=new Map()
  function pageFor(lights,layout){
    let page=pages.get(lights)
    if(!page||page.data.length!==lights.length*layout.size)pages.set(lights,page=sheet(lights,layout))
    if(page.picture!==drawn.frame)page.read(drawn.frame)
    return page
  }
  function lampRows(u,layout){
    const slots=[]
    for(const row of u.seq)for(const field of row.seq??[]){
      const known=layout.list.find(f=>f.id===field.id)
      if(!known)return
      slots.push({at:row.id*layout.size+known.at,n:known.n,addr:field.addr})
    }
    if(!slots.length)return
    const sent=new Float64Array(Math.max(...slots.map(s=>s.at+s.n))).fill(NaN)
    let page=null,version=-1
    u.setValue=(gl,lights)=>{
      const now=pageFor(lights,layout)
      if(page===now&&version===now.version)return
      page=now;version=now.version
      const {data}=now
      for(let i=0;i<slots.length;i++){
        const {at,n,addr}=slots[i],x=data[at]
        if(n===1){
          if(sent[at]!==x){sent[at]=x;gl.uniform1f(addr,x)}
          continue
        }
        const y=data[at+1]
        if(n===2){
          if(sent[at]!==x||sent[at+1]!==y){sent[at]=x;sent[at+1]=y;gl.uniform2f(addr,x,y)}
          continue
        }
        const z=data[at+2]
        if(sent[at]!==x||sent[at+1]!==y||sent[at+2]!==z){
          sent[at]=x;sent[at+1]=y;sent[at+2]=z
          gl.uniform3f(addr,x,y,z)
        }
      }
    }
  }
  function tune(uniforms){
    const {map,seq}=uniforms
    if(!map||!seq)return
    for(const u of seq){
      const layout=layouts.get(u.id)
      if(layout&&u.seq)lampRows(u,layout)
    }
    const {modelViewMatrix:view,modelMatrix:place,normalMatrix:normal,projectionMatrix,viewMatrix}=map
    for(const u of [view,place,projectionMatrix,viewMatrix])if(u?.addr)matrix(u,16)
    if(normal?.addr)matrix(normal,9)
    // These three are set for every draw, so skip the search by name.
    const plain=uniforms.setValue
    uniforms.setValue=function(gl,name,value,textures){
      if(name==='modelViewMatrix')view?.setValue(gl,value)
      else if(name==='normalMatrix')normal?.setValue(gl,value)
      else if(name==='modelMatrix')place?.setValue(gl,value)
      else plain.call(uniforms,gl,name,value,textures)
    }
  }
  // Call before each picture. New programs are tuned when Three first asks
  // for their uniforms. Asking sooner would wait for the compiler.
  return renderer=>{
    const {programs,render}=renderer.info??{}
    if(!programs)return
    if(drawn!==render){drawn=render;pages.clear()}
    if(programs.length===count&&programs[count-1]===newest)return
    count=programs.length;newest=programs[count-1]
    for(const program of programs)if(!known.has(program)){
      known.add(program)
      const ask=program.getUniforms
      program.getUniforms=()=>{
        const uniforms=ask.call(program)
        program.getUniforms=ask
        tune(uniforms)
        return uniforms
      }
    }
  }
}
