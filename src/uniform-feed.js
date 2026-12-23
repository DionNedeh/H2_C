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
  const page={lights,picture:-1,version:0,data:new Float64Array(lights.length*size).fill(NaN)},lamp=list[0].id==='color'
  let changed=false
  const dark=row=>page.data[row]===0&&page.data[row+1]===0&&page.data[row+2]===0
  function put(at,n){
    if(page.data[at]===n)return
    page.data[at]=n;changed=true
  }
  page.read=picture=>{
    page.picture=picture;changed=false
    for(let i=0,row=0;i<lights.length;i++,row+=size)for(const {id,n,at} of list){
      const v=lights[i][id]
      // A lamp of no colour adds nothing, wherever it stands. The shader does
      // not even look. So its place need not follow the eye until it is lit,
      // and in Light most of them never are.
      if(lamp&&at&&dark(row)&&!Number.isNaN(page.data[row+at]))continue
      if(n===1)put(row+at,v)
      else if(v.isColor){put(row+at,v.r);put(row+at+1,v.g);put(row+at+2,v.b)}
      else{put(row+at,v.x);put(row+at+1,v.y);if(n===3)put(row+at+2,v.z)}
    }
    if(changed)page.version++
  }
  return page
}

// A matrix that is sent only when it changed. The places of the camera are
// the same for every program of a picture, so they are compared once.
const round=[new Float32Array(9),new Float32Array(16)]
class Matrix{
  constructor(addr,wide){
    this.addr=addr;this.wide=wide
    this.size=wide?16:9
    this.last=new Float64Array(this.size).fill(NaN)
    this.of=null;this.picture=-1
  }
  setValue(gl,{elements:e}){
    const {last,size}=this
    let i=0
    while(i<size&&last[i]===e[i])i++
    if(i===size)return
    const part=round[this.wide?1:0]
    for(;i<size;i++)last[i]=e[i]
    for(i=0;i<size;i++)part[i]=last[i]
    if(this.wide)gl.uniformMatrix4fv(this.addr,false,part)
    else gl.uniformMatrix3fv(this.addr,false,part)
  }
  setOnce(gl,matrix,picture){
    if(this.of===matrix&&this.picture===picture)return
    this.of=matrix;this.picture=picture
    this.setValue(gl,matrix)
  }
}
// Three compares single numbers, vectors and matrices, but never a list of
// them. The air alone went to every material of every picture.
const parts={0x1406:1,0x8b50:2,0x8b51:3,0x8b52:4,0x8b5c:16}
// Each make of list has a loop of its own. Where one loop reads several, every
// number it looks at is made on the heap first. Worse, the engine turns each
// matrix that passes into the slower kind, and from then on every write to it
// makes garbage as well.
function sameMatrices(last,list){
  let same=true
  for(let i=0,at=0;at<last.length;i++){
    const {elements}=list[i]
    for(let k=0;k<16;k++,at++)if(last[at]!==elements[k]){last[at]=elements[k];same=false}
  }
  return same
}
function sameFloats(last,list){
  let same=true
  for(let i=0;i<last.length;i++)if(last[i]!==list[i]){last[i]=list[i];same=false}
  return same
}
function sameNumbers(last,list){
  if(typeof list[0]!=='number')return false
  let same=true
  for(let i=0;i<last.length;i++)if(last[i]!==list[i]){last[i]=list[i];same=false}
  return same
}
// These two are the same for a whole picture.
const steady=new Set(['air','directionalShadowMatrix'])
function listRow(u,pictures){
  const wide=parts[u.type],send=u.setValue,once=steady.has(u.id)
  if(!wide||!u.size)return
  const last=new Float64Array(wide*u.size).fill(NaN)
  let of=null,picture=-1
  u.setValue=(gl,list)=>{
    if(once){
      if(of===list&&picture===pictures.frame)return
      of=list;picture=pictures.frame
    }
    const same=list instanceof Float32Array?sameFloats(last,list):list[0]?.isMatrix4?sameMatrices(last,list):sameNumbers(last,list)
    if(!same)send.call(u,gl,list)
  }
}
const tuned=(uniforms,name,wide)=>{
  const {addr}=uniforms.map[name]??{}
  return addr?new Matrix(addr,wide):null
}
// Stands in for Three's own list. The matrices are set for every draw or for
// every change of program, so skip the search by name.
class Uniforms{
  constructor(plain,pictures){
    this.pictures=pictures
    this.seq=plain.seq;this.map=plain.map
    this.view=tuned(plain,'modelViewMatrix',true);this.place=tuned(plain,'modelMatrix',true)
    this.normal=tuned(plain,'normalMatrix',false)
    this.bind=tuned(plain,'bindMatrix',true);this.loose=tuned(plain,'bindMatrixInverse',true)
    this.lens=tuned(plain,'projectionMatrix',true);this.eye=tuned(plain,'viewMatrix',true)
  }
  setValue(gl,name,value,textures){
    if(name==='modelViewMatrix')this.view?.setValue(gl,value)
    else if(name==='normalMatrix')this.normal?.setValue(gl,value)
    else if(name==='modelMatrix')this.place?.setValue(gl,value)
    else if(name==='bindMatrix')this.bind?.setValue(gl,value)
    else if(name==='bindMatrixInverse')this.loose?.setValue(gl,value)
    else if(name==='projectionMatrix')this.lens?.setOnce(gl,value,this.pictures.frame)
    else if(name==='viewMatrix')this.eye?.setOnce(gl,value,this.pictures.frame)
    else{
      const u=this.map[name]
      if(u!==undefined)u.setValue(gl,value,textures)
    }
  }
  setOptional(gl,object,name){
    const value=object[name]
    if(value!==undefined)this.setValue(gl,name,value)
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
    const at=Int32Array.from(slots,s=>s.at),wide=Uint8Array.from(slots,s=>s.n),addr=slots.map(s=>s.addr)
    const sent=new Float64Array(Math.max(...slots.map(s=>s.at+s.n))).fill(NaN)
    let page=null,version=-1
    u.setValue=(gl,lights)=>{
      const now=pageFor(lights,layout)
      if(page===now&&version===now.version)return
      page=now;version=now.version
      const {data}=now
      for(let i=0;i<at.length;i++){
        const k=at[i],n=wide[i],x=data[k],y=n>1?data[k+1]:0,z=n>2?data[k+2]:0
        if(sent[k]===x&&(n<2||sent[k+1]===y)&&(n<3||sent[k+2]===z))continue
        sent[k]=x
        if(n===1){gl.uniform1f(addr[i],x);continue}
        sent[k+1]=y
        if(n===2){gl.uniform2f(addr[i],x,y);continue}
        sent[k+2]=z
        gl.uniform3f(addr[i],x,y,z)
      }
    }
  }
  function tune(uniforms){
    if(!uniforms.map||!uniforms.seq)return uniforms
    for(const u of uniforms.seq){
      const layout=layouts.get(u.id)
      if(layout&&u.seq)lampRows(u,layout)
      else if(u.size)listRow(u,drawn)
    }
    return new Uniforms(uniforms,drawn)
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
        const uniforms=tune(ask.call(program))
        program.getUniforms=()=>uniforms
        return uniforms
      }
    }
  }
}
