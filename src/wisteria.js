import * as T from 'three'
import {rgb,random} from './art.js'
import {v,tau} from './motion.js'
import {canopyLight} from './canopy.js'
import {gustSource,intoLeaf,windy,lensFade} from './breeze.js'

// Wisteria opens from the branch down. Give the mature flowers a flared
// banner, two curled wings and a pale keel. The tip still holds closed buds.
function raceme(){
  const rnd=random(3749),points=[],colors=[],uv=[],indices=[]
  const pearl=rgb(0xffe6f1),honey=rgb(0xffbf68),sage=rgb(0x4c776b)
  const stems=Array.from({length:23},(_,i)=>{
    const t=i/22
    return v(.047*Math.sin(t*4),-t,.078*t*t)
  })
  function vertex(x,y,z,c,u=0,f=-1){
    points.push(x,y,z);colors.push(c.r,c.g,c.b);uv.push(u,f)
  }
  function strip(cols,rows,paint){
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const k=points.length/3,b=k-cols-1
      paint(2*i/cols-1,j/rows)
      if(i&&j)indices.push(b-1,k-1,b,b,k-1,k)
    }
  }
  // Each attachment coincides with a stem ring, including on the curved tip.
  for(const [i,p] of stems.entries()){
    const r=.013-.01*i/22
    for(let j=0;j<5;j++){
      const a=tau*j/5,k=i*5+j,b=i*5+(j+1)%5
      vertex(p.x+r*Math.sin(a),p.y,p.z+r*Math.cos(a),sage)
      if(i)indices.push(k-5,k,b-5,b-5,k,b)
    }
  }
  const tip=stems.at(-1),end=points.length/3
  vertex(tip.x,tip.y-.008,tip.z,sage)
  for(let i=0;i<5;i++)indices.push(end-5+i,end,end-5+(i+1)%5)
  for(let k=1;k<stems.length;k++){
    const t=k/22,base=stems[k],a=k*2.4,dx=Math.sin(a),dz=Math.cos(a)
    const scale=(1.04-.63*t*t)*(.89+.29*rnd())
    const tint=rgb(0x9352ce).lerp(rgb(0xff92ba),.52*t+.23*rnd())
    function place(side,drop,out,c,u,f){
      vertex(base.x+scale*(side*dz+out*dx),base.y-scale*drop,base.z+scale*(out*dz-side*dx),c,u,f)
    }
    if(k>17){
      // Two rings and a single vertex at each pole keep the buds watertight.
      const start=points.length/3
      place(0,0,0,sage)
      for(const h of [.32,.7])for(let i=0;i<5;i++){
        const b=i*tau/5,r=h<.5?.037:.032
        place(r*Math.sin(b),.132*h+.016*Math.cos(b),.082*h+r*Math.cos(b),tint.clone().lerp(pearl,h*.52))
      }
      place(0,.14,.079,pearl)
      for(let i=0;i<5;i++){
        const b=start+1+i,c=start+1+(i+1)%5
        indices.push(start,b,c,b,b+5,c,c,b+5,c+5,b+5,start+11,c+5)
      }
      continue
    }
    if(k<=3)strip(2,3,(u,f)=>{
      const span=.06+.94*Math.sin(3.04*f)
      const c=sage.clone().lerp(rgb(0xa6c58d),(.65-.43*Math.abs(u))*f)
      place(.057*u*span,.072*f*f-.035*span+.033*Math.abs(u)*span,.223*f,c)
    })
    const open=1-.64*T.MathUtils.smoothstep(t,.36,.91)
    strip(4,3,(u,f)=>{
      const fan=(.048+.059*open)*(.027+Math.sin(2.43*f))
      const notch=Math.max(0,1-2*Math.abs(u))*f**3
      const c=tint.clone().lerp(pearl,.61*f*f).multiplyScalar(.73+.34*f)
      place(fan*u,(.106-.088*open)*f+fan*.36*u*u+.021*notch,
        .148*f-.31*fan*u*u-.019*notch,c,u,f)
    })
    for(const side of [-1,1])strip(2,3,(u,f)=>{
      const roll=Math.sin(2.79*f),fold=.056+roll
      const c=tint.clone().lerp(pearl,.36*f+.16*u*u).multiplyScalar(.7+.4*f)
      place(side*(.036+.025*u)*fold,.002+.12*f+.018*fold*(1-u*u),
        .134*f-.026*u*roll,c,u,f)
    })
    strip(2,2,(u,f)=>{
      const fold=.05+Math.sin(2.74*f)
      place(.023*u*fold,.004+.158*f+.012*fold*(2-u*u),.158*f,honey.clone().lerp(pearl,f))
    })
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(indices);g.computeVertexNormals()
  return g
}

export function wisteria(scene){
  const roots=[]
  function drape(points,scale,index){
    const branch=new T.CatmullRomCurve3(points)
    for(const f of [.46,.68,.88]){
      const p=branch.getPoint(f)
      const size=scale*(.82+.35*Math.cos(f*18+index))
      roots.push(new T.Matrix4().makeRotationY(index+f*7).scale(v(scale,size,scale)).setPosition(p))
    }
  }
  function bloom(){
    const silk=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,emissive:0x261023})
    silk.onBeforeCompile=shader=>{
      canopyLight(shader)
      windy(shader)
      lensFade(shader,.45,1.4)
      shader.vertexShader='varying vec2 silkUV;\n'+gustSource+intoLeaf+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        silkUV=uv;
        vec2 root=instanceMatrix[3].xz;
        // A tassel hangs from its branch and swings like a rope: the tip
        // follows late, and lifts a little as it goes out.
        vec2 blown=breeze(root,-position.y*1.5+instanceMatrix[3].y*.2);
        float swing=position.y*position.y;
        vec3 shove=vec3(blown.x,.4*length(blown),blown.y)*swing*length(instanceMatrix[1].xyz);
        // Single flowers tremble on their stalks.
        shove+=.006*sin(air.x*vec3(6.1,7.3,5.7)+position.y*31.+position.zxy*40.)*(.3+2.*gustAt(root));
        transformed+=intoLeaf(instanceMatrix,shove);
        float blush=.5+.5*sin(dot(root,vec2(2.36,1.29)));
        vColor.rgb*=mix(vec3(.81,.94,1.17),vec3(1.19,1.,.92),blush);
      `)
      shader.fragmentShader='varying vec2 silkUV;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        float rim=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
        float tip=smoothstep(.48,1.,silkUV.y);
        float vein=1.-smoothstep(.012,.084+fwidth(silkUV.x),abs(silkUV.x));
        float close=1.-smoothstep(4.,12.,length(vViewPosition));
        outgoingLight+=diffuseColor.rgb*(.11+.36*rim*rim+.19*tip);
        outgoingLight+=vec3(.096,.054,.067)*vein*tip*close;
        #include <opaque_fragment>
      `)
    }
    const bunches=new T.InstancedMesh(raceme(),silk,roots.length)
    bunches.name='Wisteria · pearl drops'
    roots.forEach((m,i)=>bunches.setMatrixAt(i,m))
    bunches.receiveShadow=true
    bunches.computeBoundingSphere()
    bunches.boundingSphere.radius+=.7
    bunches.instanceMatrix.setUsage(T.DynamicDrawUsage)
    bunches.geometry.computeBoundingBox()
    const bounds=roots.map(m=>bunches.geometry.boundingBox.clone().applyMatrix4(m).expandByScalar(.7))
    const view=new T.Frustum(),clip=new T.Matrix4(),slots=roots.slice()
    scene.add(bunches)
    return (t,camera)=>{
      bunches.visible=bunches.boundingSphere.distanceToPoint(camera.position)<42
      if(!bunches.visible)return
      view.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
      let n=0,changed=false
      for(let i=0;i<roots.length;i++){
        if(!view.intersectsBox(bounds[i]))continue
        if(slots[n]!==roots[i]){
          slots[n]=roots[i];bunches.setMatrixAt(n,roots[i]);changed=true
        }
        n++
      }
      bunches.count=n
      if(changed)bunches.instanceMatrix.needsUpdate=true
    }
  }
  return {drape,bloom}
}
