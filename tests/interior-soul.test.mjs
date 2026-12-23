import test from 'node:test'
import assert from 'node:assert/strict'
import {ShaderChunk} from 'three'
import {steadyRelief} from '../src/lamplight.js'

// A waistcoat seen exactly edge-on once turned a third of the room white.
// Run the body of the bump function on plain arrays, with the vector maths
// spelled out, for a face without any area on screen and for a common one.
test('a bumped face seen edge-on keeps its normal and never leaves the number line',()=>{
  const code=ShaderChunk.bumpmap_pars_fragment
  assert.equal(steadyRelief(code),code,'the repair applies once')
  const body=code.slice(code.indexOf('vec3 perturbNormalArb('))
  assert.ok(!/normalize\s*\(/.test(body),'no unguarded normalize is left')
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
  const [,tiny]=body.match(/max\(dot\(vSigmaX,vSigmaX\),([\de.-]+)\)/)
  const [,least]=body.match(/return size>([\de.-]+)\?bent\*inversesqrt\(size\):surf_norm;/)
  assert.ok(Number(tiny)>0&&Number(least)>0)
  function bend(dx,dy,n,slope){
    const unit=a=>a.map(x=>x/Math.sqrt(Math.max(dot(a,a),Number(tiny))))
    const sx=unit(dx),sy=unit(dy),r1=cross(sy,n),r2=cross(n,sx),det=dot(sx,r1)
    const bent=n.map((x,i)=>Math.abs(det)*x-Math.sign(det)*(slope[0]*r1[i]+slope[1]*r2[i]))
    const size=dot(bent,bent)
    return size>Number(least)?bent.map(x=>x/Math.sqrt(size)):n
  }
  const n=[0,0,1]
  for(const [dx,dy] of [[[0,0,0],[0,0,0]],[[.01,0,0],[0,0,0]],[[0,0,.02],[0,0,.01]],[[.01,0,.2],[.01,0,.2]]])
    assert.deepEqual(bend(dx,dy,n,[.4,-.2]),n)
  const usual=bend([.01,0,0],[0,.01,0],n,[.1,0])
  assert.ok(Math.abs(Math.hypot(...usual)-1)<1e-9&&usual[0]<0&&usual[2]>.9)
})
