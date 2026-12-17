import * as T from 'three'
import {v,tau} from './motion.js'
import {random,rgb,geo,texture,mesh,halo,lit,taper,tube} from './art.js'

const blue=0x273457,stone=0xbb918b,copper=0xc68054,ink=0x342337,light=0xffcc8e
// Tiny stepped districts give the skyline a human scale beneath the domes.
export function harbor({scene,put,glow,foliage,updates}){
  const rnd=random(661)
  const roof=new T.ConeGeometry(1,1,4)
  roof.rotateY(Math.PI/4)
  geo.roof=roof
  function district(x,y,z,r){
    const palette=[0x986671,0xb2827d,0x504369,0xbd8775,0x806685]
    for(let j=0;j<28;j++){
      const a=tau*j/28,dx=Math.sin(a),dz=Math.cos(a)
      const w=1.7+rnd()*1.21,h=1.41+Math.floor(rnd()*4)*1.32
      const bx=x+dx*r,bz=z+dz*r
      put('cube',palette[j%5],bx,y+h/2,bz,w,h,2.92,0,a)
      put('cube',stone,bx,y+h,bz,w+.14,.17,3.12,0,a)
      put('roof',j%4?blue:0x874555,bx,y+h+.82,bz,w*.77,1.58,2.43,0,a)
      put('cube',ink,bx+.256*w,y+h+1.01,bz,.22,1.47,.23)
      for(let b=0;b<2;b++){
        const side=b?1:-1
        for(let q=.65;q<h;q+=1.25){
          if(rnd()<.21)continue
          glow('cube',rnd()<.68?0xffc37a:0xff9671,bx+dx*1.48+dz*w*.223*side,y+q,bz+dz*1.48-dx*w*.223*side,.32,.59,.073,0,a)
        }
      }
      if(!(j%4))put('bud',0x344a55,bx+dx*1.61,y+.57,bz+dz*1.61,.83,1.51,.87)
    }
  }
  function balcony(x,y,z,r,h){
    for(const k of [.06,.36,.68,.98]){
      put('post',0x654056,x,y+h*k,z,r*1.15,.144,r*1.15)
      glow('post',0xffd29b,x,y+h*k+.071,z,r*1.136,.031,r*1.136)
      put('ring',copper,x,y+h*k+.37,z,r*1.139,r*1.139,r*.87,1.57)
      for(let j=0;j<35;j++){
        const a=tau*j/35
        put('pole',0x8f635b,x+Math.sin(a)*r*1.13,y+h*k+.208,z+Math.cos(a)*r*1.13,.013,.313,.013)
      }
    }
    for(let j=0;j<9;j++){
      const a=j*tau/9,dx=Math.sin(a),dz=Math.cos(a)
      for(let w=.15;w<.98;w+=.21){
        const center=y+h*w
        const X=x+dx*(r+.06),Z=z+dz*(r+.06)
        put('cube',ink,X,center,Z,.027,h*.117,.025,0,a)
        put('cube',ink,X,center+.093,Z,r*.2,.025,.025,0,a)
        put('cube',stone,X,center-h*.053,Z,r*.26,.063,.113,0,a)
      }
      if(j%2===1)foliage.vine(x+dx*r*1.15,y+h*.69,z+dz*r*1.15,a,.58)
    }
  }
  function lighthouse(x,y,z){
    const h=10
    taper(scene,0xf5c8aa,x,y+h*.5,z,1.01,1.96,h)
    for(let i=0;i<6;i++){
      const r=1.95-i*.161,a=i*1.06
      taper(scene,i%2?copper:stone,x,y+i*1.67,z,r+.08,r+.1,.146)
      put('cube',ink,x+r*Math.sin(a),y+i*1.67+.98,z+r*Math.cos(a),.33,.89,.061,0,a)
    }
    taper(scene,blue,x,y+h,z,1.96,1.117,.85)
    glow('post',0xffb867,x,y+h+.36,z,1.961,.109,1.961)
    taper(scene,lit(0xffdc88),x,y+h+1.32,z,1.06,1.06,1.81)
    for(let i=0;i<12;i++){
      const a=i*tau/12
      put('pole',ink,x+1.15*Math.sin(a),y+h+1.33,z+1.15*Math.cos(a),.063,1.93,.063)
    }
    taper(scene,copper,x,y+h+3.1,z,.04,1.69,1.87)
    put('pole',copper,x,y+h+4,z,.041,1.51,.041)
    glow('bud',light,x,y+h+4.72,z,.14)
    const flare=halo(scene,x,y+h+1.43,z,9,0xff9c4f)
    const beam=mesh(scene,new T.ConeGeometry(3.9,26,28,1,true).translate(0,-13,0).rotateX(-Math.PI/2),
      new T.ShaderMaterial({
        transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
        vertexShader:`varying float power;void main(){power=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader:`varying float power;void main(){gl_FragColor=vec4(1.,.62,.275,.109*power*power);}`
      }),x,y+h+1.33,z)
    updates.push(t=>{beam.rotation.y=t*.44;flare.material.opacity=.51+.33*Math.cos(t*.88)})
  }
  // Handrail lamps, florist's crates and a suspended bell on the upper pier.
  function details(){
    for(const [x,y,z] of [[6.95,2,-29.2],[-.15,2,-31.8],[21.8,6,-61],[-20,3,-58],[30,1,-15.6]]){
      put('post',ink,x,y+1.18,z,.048,2.36,.048)
      for(const h of [.19,1.97,2.67])put('post',copper,x,y+h,z,.176,.107,.176)
      glow('post',0xffcd82,x,y+2.32,z,.162,.62,.162)
      put('spike',copper,x,y+2.81,z,.262,.297,.262)
      halo(scene,x,y+2.32,z,2.34,0xff9746,.71)
    }
    for(const [x,y,z] of [[-17.82,3,-48.48],[-14.36,3,-48.5],[-21,3,-56],[18.52,6,-58.3]]){
      for(let i=0;i<3;i++){
        const ox=x+(i-1)*.34,h=.23+(i%2)*.156
        put('cube',0x8a4b42,ox,y+h,z,.319,h*2,.428)
        for(let j=0;j<3;j++)put('cube',0x582938,ox,y+j*h,z,.34,.038,.439)
        put('bud',i%2?0xff865e:0xfecc54,ox,y+h*2,z,.162,.176,.164)
      }
    }
    const rotator=new T.Group()
    scene.add(rotator)
    rotator.position.set(17,9.9,-65)
    taper(rotator,copper,0,-.53,0,.19,.463,.76)
    taper(rotator,0xffc779,0,-.91,0,.46,.552,.134)
    mesh(rotator,'orb',0x94452c,0,-1.11,0,.164)
    updates.push(t=>{rotator.rotation.z=.26*Math.sin(t*2.34)})
  }
  return {district,balcony,lighthouse,details}
}
