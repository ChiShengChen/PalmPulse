/* PaPaGei-S architecture reference, Nokia-Bell-Labs/papagei-foundation-model.
BSD 3-Clause License

Copyright (c) 2024, Device Research at Nokia Bell Labs

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this
   list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright notice,
   this list of conditions and the following disclaimer in the documentation
   and/or other materials provided with the distribution.

3. Neither the name of the copyright holder nor the names of its
   contributors may be used to endorse or promote products derived from
   this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
*/
// Inference-only ResNet1DMoE projection. One known record layout, no
// deserialization or execution of checkpoint code. See research/MODEL.md.
import {spec} from './encoder-spec.js'

export function eligibility(r){
  if(!r?.x||!['bidmc','optical','ppg','synthetic'].includes(r.kind))return 'modality'
  if(!Number.isFinite(r.fs)||r.fs<25-1e-6||r.fs>500.0001||r.x.length/r.fs<9.999999||r.x.length/r.fs>120.1)return 'rate'
  if(r.missing?.length||r.approx)return 'timing'
  return null
}
function resample(x,fs){
  if(Math.abs(fs-125)<1e-8)return x
  const q=Math.min(1,125/fs)*.96,radius=Math.ceil(8/q)
  const result=new Float64Array(Math.floor(x.length*125/fs+1e-5))
  for(let i=0;i<result.length;i++){
    const t=i*(fs/125)
    let y=0,w=0
    for(let k=Math.ceil(t-radius);k<=t+radius;k++){
      const d=t-k,a=q*Math.PI*d
      const v=(a===0?1:Math.sin(a)/a)*(1+Math.cos(Math.PI*d/radius))
      y+=x[k<0?-k:k>=x.length?2*x.length-k-2:k]*v;w+=v
    }
    result[i]=y/w
  }
  return result
}

// Direct form II transposed, steady-state initial conditions. Reflect
// the edges of every individual window as in scipy.signal.sosfiltfilt.
function zeroPhase(x,pad,filter){
  const n=x.length,y=new Float64Array(n+2*pad)
  y.set(x,pad)
  for(let j=0;j<pad;j++){
    y[j]=2*x[0]-x[pad-j]
    y[n+pad+j]=2*x[n-1]-x[n-2-j]
  }
  return filter(filter(y).reverse()).reverse().slice(pad,pad+n)
}
function bandpass(x){
  let level=x[0]
  for(const [b0,b1,b2,,a1,a2] of spec.sos){
    const dc=level*(b0+b1+b2)/(1+a1+a2)
    let u=dc-b0*level,v=b2*level-a2*dc
    level=dc
    for(let i=0;i<x.length;i++){
      const t=x[i],y=b0*t+u
      u=b1*t+v-a1*y;v=b2*t-a2*y;x[i]=y
    }
  }
  return x
}
function movingAverage(x){
  const out=new Float64Array(x.length)
  let sum=x[0]*6
  for(let i=0;i<x.length;i++){
    sum+=x[i]-x[Math.max(0,i-6)]
    out[i]=sum/6
  }
  return out
}
export function networkInput(x,fs){
  const reason=eligibility({kind:'ppg',x,fs})
  if(reason)throw Error(reason)
  const raw=resample(x,fs),rows=[]
  for(let t=0;t+1250<=raw.length;t+=1250){
    const segment=raw.slice(t,t+1250)
    const y=zeroPhase(zeroPhase(segment,27,bandpass),18,movingAverage)
    const mean=y.reduce((a,b)=>a+b,0)/1250
    const sd=Math.sqrt(y.reduce((a,b)=>a+(b-mean)**2,0)/1250)
    if(!Number.isFinite(sd)||sd<1e-8)throw Error('flat')
    rows.push(Float32Array.from(y,v=>(v-mean)/sd))
  }
  if(!rows.length)throw Error('rate')
  return rows
}

function conv(x,inC,outC,stride,w,b){
  const length=x.length/inC,n=Math.ceil(length/stride)
  const left=stride===1||length%2?1:0
  const step=length+2,padded=new Float32Array(step*inC)
  for(let i=0;i<inC;i++)padded.set(x.subarray(i*length,(i+1)*length),step*i+left)
  const y=new Float32Array(outC*n)
  let k=0
  for(let j=0;j<outC;j++){
    const first=j*n
    y.fill(b[j],first,first+n)
    for(let i=0;i<inC;i++){
      const w0=w[k++],w1=w[k++],w2=w[k++]
      for(let t=0,a=step*i;t<n;t++,a+=stride){
        y[first+t]+=w0*padded[a]+w1*padded[a+1]+w2*padded[a+2]
      }
    }
  }
  return y
}
function residual(x,y,inC,outC,stride){
  const n=x.length/inC,size=y.length/outC,offset=(outC-inC)/2
  for(let i=0;i<inC;i++){
    for(let t=0;t<size;t++){
      const a=i*n+t*stride
      y[(i+offset)*size+t]+=stride===1?x[a]:Math.max(x[a],2*t+1<n?x[a+1]:0)
    }
  }
  return y
}
export async function loadEncoder(data){
  if(!(data instanceof ArrayBuffer)||data.byteLength!==spec.size)throw Error('weights')
  if(!globalThis.crypto?.subtle)throw Error('crypto')
  const digest=await crypto.subtle.digest('SHA-256',data)
  const hash=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')
  if(hash!==spec.sha)throw Error('weights')
  const param=(i,n)=>new Float32Array(data,spec.offsets[i],n)
  function activate(x,channels,index){
    const a=param(index,channels),b=param(index+1,channels)
    const mu=param(index+2,channels),v=param(index+3,channels)
    const n=x.length/channels,out=new Float32Array(x.length)
    for(let i=0;i<channels;i++){
      const scale=a[i]/Math.sqrt(v[i]+1e-5)
      for(let t=i*n;t<(i+1)*n;t++)out[t]=Math.max(0,(x[t]-mu[i])*scale+b[i])
    }
    return out
  }
  function layer(x,c,d,stride,index){
    return conv(x,c,d,stride,param(index,c*d*3),param(index+1,d))
  }
  return input=>{
    if(input.length!==1250||!input.every(Number.isFinite))throw Error('flat')
    let x=activate(layer(input,1,32,1,0),32,2),c=32
    for(let i=0;i<18;i++){
      const k=7+14*i,d=i&&i%4===0?c*2:c,stride=1+i%2
      const y=layer(i?activate(x,c,k):x,c,d,stride,k+5)
      x=residual(x,layer(activate(y,d,k+7),d,d,1,k+12),c,d,stride)
      c=d
    }
    x=activate(x,512,259)
    const pool=new Float32Array(512),n=x.length/512
    for(let i=0;i<512;i++){
      let v=0
      for(let t=0;t<n;t++)v+=x[i*n+t]
      pool[i]=v/n
    }
    const w=param(264,512*512),out=param(265,512).slice()
    for(let i=0;i<512;i++){
      let sum=out[i]
      for(let j=0;j<512;j++)sum+=w[512*i+j]*pool[j]
      out[i]=sum
    }
    if(!out.every(Number.isFinite))throw Error('flat')
    return out
  }
}
