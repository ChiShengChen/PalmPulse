import assert from 'node:assert/strict'
import {toLinear,indices,area,compare,fields,paintField,choosePoints} from '../dist/pigment.js'
const approx=(x,y,eps=.00001)=>assert(Math.abs(x-y)<eps,x+' differs from '+y)
approx(toLinear(255),1);approx(toLinear(0),0);approx(toLinear(128),.2158605)
const w=160,h=100,points=[[.25,.5],[.75,.5]],radius=.08
function testFrame(left,right,mask=true){
  const data=new Uint8ClampedArray(w*h*4)
  for(let i=0;i<w*h;i++)data.set(i%w<w/2?left:right,4*i)
  return {f:fields(data,w,h,mask),data}
}
const normal=[190,144,121,255],red=[190,119,121,255],dark=[127,94,78,255]
const same=testFrame(normal,normal)
const zero=compare(same.f,points,radius)
assert(zero.ok);approx(zero.ei,0);approx(zero.mi,0)
const rosier=testFrame(red,normal)
const diff=compare(rosier.f,points,radius)
assert(diff.ei>0);approx(diff.mi,0)
const flip=compare(rosier.f,points.slice().reverse(),radius)
approx(diff.ei,-flip.ei)
const shade=testFrame(dark,normal)
const contrast=compare(shade.f,points,radius)
assert(contrast.mi>0&&contrast.notice.length)
const base=indices(.6,.38),reduced=indices(.3,.19)
approx(base[0],reduced[0]);approx(reduced[1]-base[1],100*Math.log10(2))
const clip=testFrame([255,123,99,255],normal,false)
assert(!compare(clip.f,points,radius).ok)
assert(!area(testFrame([0,0,0,255],normal,false).f,points[0],radius).ok)
assert(!area(testFrame([188,135,101,0],normal).f,points[0],radius).ok)
assert(!compare(testFrame([100,120,180,255],normal).f,points,radius).ok)
const p=choosePoints(same.f,.03)
assert(compare(same.f,p,.03).ok)
assert(compare(same.f,[points[0],points[0]],radius).notice)
const out=new Uint8ClampedArray(rosier.data.length)
paintField(rosier.f,rosier.data,out,0,diff.b)
assert(out[1]<out[(w-1)*4+1])
paintField(rosier.f,rosier.data,out,1,diff.b)
assert(out[1]===out[(w-1)*4+1])
console.log('PASS · same-colour zero, red/green separation, A/B reversal, shade, clipping, transparency, masking, selection and map direction')
