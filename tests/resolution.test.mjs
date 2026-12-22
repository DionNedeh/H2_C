import test from 'node:test'
import assert from 'node:assert/strict'
import {resolution} from '../src/resolution.js'

const rows=(...view)=>{const {height,scale}=resolution(...view);return Math.round(height*scale)}

test('High fills every pixel of the screen and limits only the scene',()=>{
  for(const [w,h,screen] of [[1366,768,1],[1536,864,1.25],[1280,720,1.5],[2560,1440,1],[3840,2160,1],[1920,1080,2],[390,844,3]]){
    const {width,height,scale,dense}=resolution(w,h,screen,true)
    assert.deepEqual([width,height],[Math.round(w*screen),Math.round(h*screen)])
    assert.ok(dense&&scale>0&&scale<=1)
    // 1440p is the largest picture drawn in full.
    assert.ok(width*height*scale*scale<=2560*1440+1,w+' by '+h)
  }
})

test('a scene that is almost full size is drawn at full size',()=>{
  assert.equal(resolution(1920,1080,1,true).scale,1)
  assert.equal(resolution(2560,1440,1,true).scale,1)
  // Just below 91% of the screen's own pixels it is reduced instead.
  const limit=Math.sqrt(3200000)/.91
  assert.equal(resolution(limit-2,limit-2,1,true).scale,1)
  assert.ok(resolution(limit+2,limit+2,1,true).scale<.911)
  assert.equal(rows(3840,2160,1,true),1342)
  // Dense phone screens stop at 1.65 pixels to a point.
  assert.ok(Math.abs(resolution(390,844,3,true).scale-.55)<1e-12)
})

test('Light keeps its smaller canvas and leaves the enlargement to the browser',()=>{
  assert.deepEqual(resolution(1280,720,1,false),{width:1280,height:720,scale:1,dense:true})
  const {width,height,scale,dense}=resolution(1920,1080,2,false)
  assert.ok(width*height<=1050000*1.002&&!dense)
  assert.equal(scale,1)
  assert.ok(Math.abs(width/height-16/9)<.002)
})

test('fractional display scaling rounds to the pixels a browser gives the canvas',()=>{
  // The products are 1706.25, 1708.75 and 676.5.
  assert.equal(resolution(1365,768,1.25,true).width,1706)
  assert.equal(resolution(1367,768,1.25,true).width,1709)
  assert.equal(resolution(1366,451,1.5,true).height,677)
  const {width,height}=resolution(1,0,1,true)
  assert.deepEqual([width,height],[1,1])
})
