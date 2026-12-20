import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {starField} from '../src/starfield.js'

test('background stars keep the same bearings and cover the polar cap',()=>{
  const a=starField(),b=starField()
  for(const field of ['dots','lines']){
    assert.deepEqual(a[field].attributes.position.array,b[field].attributes.position.array)
  }
  const {position,magnitude}=a.dots.attributes,p=new Vector3()
  assert.deepEqual(magnitude.array,b.dots.attributes.magnitude.array)
  assert.equal(position.count,magnitude.count)
  const quadrants=new Set()
  for(let i=0;i<position.count;i++){
    p.fromBufferAttribute(position,i).normalize()
    assert.ok(p.y>0&&magnitude.getX(i)>0&&magnitude.getX(i)<=1)
    if(p.y>.976)quadrants.add(Math.sign(p.x)+','+Math.sign(p.z))
  }
  assert.equal(quadrants.size,4)
})

test('stars clear both planets, dim behind the rings and leave the final moon free of chart lines',()=>{
  const {dots,lines}=starField(),ray=new Vector3()
  const giant=new Vector3(-1,.329,-.25).normalize(),moon=new Vector3(-.397,.426,-1).normalize()
  const east=new Vector3().crossVectors(giant,new Vector3(0,1,0)).normalize()
  const up=new Vector3().crossVectors(east,giant)
  let throughDust=0
  function check(p,brightness){
    if(p.z>0){
      const x=Math.atan2(p.x,p.z)/.814,y=(Math.asin(p.y)-.522)/.52
      assert.ok(Math.hypot(x,y)>=1)
    }
    if(p.dot(giant)<0)return
    const u=p.dot(east)/.213,v=p.dot(up)/.213
    assert.ok(Math.hypot(u,v)>1)
    // Project into the inclined ellipse independently of the shader frame.
    const r=Math.hypot(.974*u+.224*v,5.29*(.974*v-.224*u))
    if(r>1.19&&r<2.22){
      assert.ok(brightness<.12)
      throughDust++
    }
  }
  const {position,magnitude}=dots.attributes
  for(let i=0;i<position.count;i++)check(ray.fromBufferAttribute(position,i).normalize(),magnitude.getX(i))
  assert.ok(throughDust>0)
  const chart=lines.attributes.position,a=new Vector3(),b=new Vector3()
  assert.ok(chart.count>0&&chart.count%2===0)
  for(let i=0;i<chart.count;i+=2){
    a.fromBufferAttribute(chart,i)
    b.fromBufferAttribute(chart,i+1)
    for(let j=0;j<=8;j++){
      ray.lerpVectors(a,b,j/8).normalize()
      check(ray,1)
      assert.ok(ray.dot(moon)<.9969)
    }
  }
})
