import assert from 'node:assert/strict'
import test from 'node:test'
import {readdirSync,readFileSync} from 'node:fs'
import * as T from 'three'
import {dusk} from '../src/firmament.js'
import {roomFragment} from '../src/window-rooms.js'
import {sweep} from '../src/art.js'
import {comb} from '../src/groom.js'
import {fixed,releaseDraws} from '../src/rendering.js'
import {groundSteps,tileGround} from '../src/visibility.js'

const source=name=>readFileSync(new URL('../src/'+name,import.meta.url),'utf8')

// The braces that open at `from` and everything between them.
function block(text,from){
  const start=text.indexOf('{',from)
  let depth=0,i=start
  do{depth+=text[i]==='{';depth-=text[i]==='}';i++}while(depth)
  return text.slice(start,i)
}

test('no see-through sheet is drawn twice, once for each side',()=>{
  // Three draws a blended double-sided material as back faces, then front
  // faces, and looks its program up again before each of them. Only the
  // shader material asks for one pass by itself.
  for(const file of readdirSync(new URL('../src',import.meta.url))){
    if(!file.endsWith('.js'))continue
    const text=source(file)
    for(const {index} of text.matchAll(/new T\.Mesh(?:Basic|Lambert|Standard|Physical)Material\(\{/g)){
      const options=block(text,index)
      if(!/transparent:true/.test(options)||!/side:T\.DoubleSide/.test(options))continue
      assert.match(options,/forceSinglePass:true/,file+': '+options.slice(0,90))
    }
  }
})

test('the sky and the rooms behind windows measure no slope inside a branch',()=>{
  const slope=/\b(?:dFdx|dFdy|fwidth|texture2D|texture)\s*\(/
  const calm=dusk.replace('vec3 heavens(vec3 ray){return heavens(ray,dFdx(ray),dFdy(ray));}','')
  assert.notEqual(calm,dusk)
  assert.doesNotMatch(calm,slope)
  assert.doesNotMatch(roomFragment,slope)
  const deep=source('sky.js'),body=block(deep,deep.indexOf('vec3 deepSky(vec3 ray,vec3 space)'))
  assert.doesNotMatch(body.slice(body.indexOf('if(')),slope)
  // Water on the ground hands its own slopes over.
  assert.match(source('terrain.js'),/heavens\(ray,vec3\(/)
  const walls=source('finishes.js'),kinds=walls.slice(walls.indexOf('if(window){'),walls.indexOf(".replace('#include <alphamap_fragment>'"))
  assert.doesNotMatch(kinds,/\b(?:dFdx|dFdy|fwidth)\s*\(/)
})

test('a retired renderer lets go of textures that only a shader ever saw',()=>{
  const seen=new T.DataTexture(new Uint8Array(4),1,1),target=new T.WebGLRenderTarget(4,4).texture
  target.isRenderTargetTexture=true
  const mesh=fixed(new T.Mesh(new T.BufferGeometry(),new T.MeshBasicMaterial())),gone=[]
  seen.addEventListener('dispose',()=>gone.push('seen'))
  target.addEventListener('dispose',()=>gone.push('target'))
  const kept=new WeakMap([[mesh.material,{uniforms:{survey:{value:seen},image:{value:target},plain:{value:1}}}]])
  releaseDraws({properties:{get:m=>kept.get(m)??{}}})
  assert.deepEqual(gone,['seen'])
})

test('tubes and hair are the same to the last bit however they are written',()=>{
  const points=[[0,0,0],[.3,.9,.1],[.2,1.7,-.4],[-.5,2.2,.3]].map(p=>new T.Vector3(...p)),radii=[.2,.34,.12,.02]
  const tube=sweep(points,radii,.7,9,14,(t,a)=>new T.Color(t,.5,Math.abs(Math.sin(a))))
  // Written out the long way, a vector for every step.
  const curve=new T.CatmullRomCurve3(points),wanted=[]
  let axis=new T.Vector3(1,0,0)
  for(let i=0;i<=14;i++){
    const t=i/14,f=t*3,k=Math.floor(f),radius=T.MathUtils.lerp(radii[k],radii[Math.min(k+1,3)],f-k),along=curve.getTangent(t)
    const side=along.clone().cross(axis).normalize()
    axis=side.clone().cross(along).normalize()
    for(let j=0;j<9;j++){
      const a=Math.PI*2*j/9
      wanted.push(...curve.getPoint(t).addScaledVector(axis,radius*Math.cos(a)).addScaledVector(side,radius*.7*Math.sin(a)).toArray())
    }
  }
  assert.deepEqual(tube.attributes.position.array,new Float32Array(wanted))
  assert.equal(tube.attributes.color.count,tube.attributes.position.count)
  // Bald patches leave no hair and no empty room at the end of a buffer.
  const skin=new T.Mesh(tube),coat=comb(skin,300,41,(d,p)=>{d.set(0,-1,.2);return p.y<1?0:.05}).geometry.attributes
  assert.ok(coat.position.count>60&&coat.position.count<900)
  assert.equal(coat.position.count%3,0)
  for(const name of ['normal','color','uv'])assert.equal(coat[name].count,coat.position.count)
  for(let i=0;i<coat.position.count;i++)assert.ok(coat.position.getY(i)>.85&&Math.abs(Math.hypot(coat.normal.getX(i),coat.normal.getY(i),coat.normal.getZ(i))-1)<1e-5)
})

test('each patch of ground is laid at the level its distance asks for',()=>{
  const land=new T.PlaneGeometry(200,200,200,200).rotateX(-Math.PI/2),root=new T.Group(),mesh=new T.Mesh(land)
  root.add(mesh)
  const cull=tileGround(mesh,201,{mask:new Uint8Array(land.attributes.position.count),height:-9})
  const eye=new T.PerspectiveCamera(70,1.7,.1,400)
  eye.position.set(0,3,90);eye.lookAt(0,0,-90);eye.updateMatrixWorld();cull(0,eye)
  const drawn=()=>root.children.filter(o=>o.visible).reduce((n,o)=>n+o.geometry.drawRange.count/3,0)
  const both=drawn()
  assert.ok(both>4000&&both<80000)
  // From high above everything is far away, and four squares become one.
  eye.position.set(0,groundSteps[0][1]*6,0);eye.lookAt(0,0,-.01);eye.updateMatrixWorld();cull(0,eye)
  assert.ok(drawn()<26000,String(drawn()))
})
