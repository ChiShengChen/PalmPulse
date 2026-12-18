// All nonlinear metrics operate on consecutive pulse intervals, in ms.
// Do not close a gap by concatenating accepted subsequences.
import {avg,sd,median} from './spectral.js'
const seq=(n,f)=>Array.from({length:n},(_,i)=>f(i))
const variance=x=>sd(x)**2*x.length/(x.length-1)
function fit(points){
  if(points.length<3)return null
  const mx=avg(points.map(x=>x[0])),my=avg(points.map(x=>x[1]))
  let xx=0,yy=0,xy=0
  for(const [a,b] of points){xx+=(a-mx)**2;yy+=(b-my)**2;xy+=(a-mx)*(b-my)}
  return xx>1e-14?{slope:xy/xx,r2:yy>1e-14?xy**2/xx/yy:null,n:points.length}:null
}
function dfa(x){
  const m=avg(x)
  let sum=0
  const walk=x.map(v=>sum+=v-m),points=[]
  for(const n of [4,5,6,8,10,12,16,20,24,32,40,48,64]){
    const blocks=Math.floor(x.length/n)
    if(blocks<4)break
    let energy=0
    for(let i=0;i<blocks;i++){
      const y=walk.slice(i*n,(i+1)*n),center=(n-1)/2
      const a=fit(y.map((v,k)=>[k,v])).slope,b=avg(y)-center*a
      energy+=y.reduce((s,v,k)=>s+(v-b-a*k)**2,0)
    }
    if(energy>1e-12)points.push([n,Math.sqrt(energy/(n*blocks))])
  }
  const log=p=>fit(p.map(([n,y])=>[Math.log(n),Math.log(y)]))
  return {points,alpha1:x.length>=64?log(points.filter(v=>v[0]<=16)):null,
    alpha2:x.length>=256?log(points.filter(v=>v[0]>=16)):null}
}
function higuchi(x){
  const n=x.length,points=[]
  for(let k=1;k<=10;k++){
    let len=0
    for(let m=0;m<k;m++){
      const count=Math.floor((n-1-m)/k)
      let l=0
      for(let i=m+k;i<n;i+=k)l+=Math.abs(x[i]-x[i-k])
      len+=l*(n-1)/(count*k*k)
    }
    if(len>0)points.push([Math.log(1/k),Math.log(len/k)])
  }
  return fit(points)
}
function entropy(x,tolerance){
  let a=0,b=0
  for(let i=0;i<x.length-2;i++)for(let j=0;j<i;j++){
    if(Math.abs(x[i]-x[j])>tolerance||Math.abs(x[i+1]-x[j+1])>tolerance)continue
    b++
    if(Math.abs(x[i+2]-x[j+2])<=tolerance)a++
  }
  return {pairs:b,extensions:a,value:b>=10&&a>=3?-Math.log(a/b):null}
}
function recurrence(z){
  const n=z.length-1,size=Math.min(128,n),map=new Uint8Array(size*size)
  let hits=0,eligible=0,diagonal=0,longest=0
  const mark=(a,b)=>{map[Math.floor(a*size/n)*size+Math.floor(b*size/n)]=1}
  for(let d=2;d<n;d++){
    let run=0
    for(let i=0;i<n-d;i++){
      eligible++
      if(Math.hypot(z[i]-z[i+d],z[i+1]-z[i+1+d])>.35){run=0;continue}
      run++;hits++
      if(run>=2)diagonal+=run===2?2:1
      longest=Math.max(longest,run)
      mark(i,i+d);mark(i+d,i)
    }
  }
  return {size,dots:Array.from(map,(v,i)=>v?i:-1).filter(i=>i>=0),rr:hits/eligible,
    det:hits>=10?diagonal/hits:null,longest,pairs:hits}
}
// Rosenstein-style short divergence curve. A positive slope alone cannot establish chaos.
function divergence(z){
  const n=z.length-10,curve=new Float64Array(9)
  let count=0
  const distance=(i,j)=>Math.hypot(z[i]-z[j],z[i+1]-z[j+1],z[i+2]-z[j+2])
  for(let i=0;i<n;i++){
    let k=-1,best=Infinity
    for(let j=0;j<n;j++){
      if(Math.abs(i-j)<10)continue
      const d=distance(i,j)
      if(d>1e-6&&d<best){best=d;k=j}
    }
    if(k<0)continue
    const values=seq(9,t=>distance(i+t,k+t))
    if(values.some(d=>d<1e-6))continue
    count++
    for(let j=0;j<9;j++)curve[j]+=Math.log(values[j])
  }
  if(count<100)return null
  const series=Array.from(curve,(v,j)=>[j,v/count])
  return {count,series,fit:fit(series.slice(1,6))}
}
export function dynamics(intervals){
  const x=Array.from(intervals),n=x.length
  if(n>2000||x.some(v=>!Number.isFinite(v)||v<250||v>2500))throw Error('intervals')
  const result={n,seconds:x.reduce((a,b)=>a+b,0)/1000,intervals:x}
  if(n<12)return result
  const a=x.slice(0,-1),b=x.slice(1)
  result.sd1=Math.sqrt(variance(a.map((v,i)=>v-b[i]))/2)
  result.sd2=Math.sqrt(variance(a.map((v,i)=>v+b[i]))/2)
  const m=avg(x),s=sd(x)
  if(s<1e-5||n<32)return result
  const z=x.map(v=>(v-m)/s)
  result.rqa=recurrence(z)
  if(n>=64){result.dfa=dfa(x);result.hfd=higuchi(x)}
  result.mse=[]
  for(let k=1;k<=5;k++){
    const count=Math.floor(n/k)
    if(count<100)break
    const coarse=seq(count,i=>avg(x.slice(i*k,i*k+k)))
    result.mse.push({scale:k,...entropy(coarse,.2*s)})
  }
  if(n>=256)result.lyapunov=divergence(z)
  return result
}
export function consecutive(m,r){
  if(r.approx)return []
  let best=[],run=[],prev=null
  for(const b of m.beats){
    if(!prev||b.ordinal!==prev.ordinal+1||Math.abs(b.start-prev.start-prev.ms/1000)>.01)run=[]
    if(b.interval<250||b.interval>2500){prev=null;continue}
    run.push(b.interval)
    if(run.length>best.length)best=run
    prev=b
  }
  return best
}
export function intervalCSV(text){
  if(text.length>100000)throw Error('size')
  const [header,...rows]=text.trim().split(/\r?\n/)
  if(header.trim()!=='ibi_ms'||rows.length<12||rows.length>2000||rows.some(v=>!/^[0-9]+(\.[0-9]+)?$/.test(v.trim())))throw Error('format')
  return dynamics(rows.map(Number))
}
export function intervalDemo(){
  let seed=412,m=0
  const x=seq(512,i=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    m=.72*m+32*(seed/4294967296-.5)
    return 800+36*Math.sin(1.13*i)+m+20*Math.sin(.058*i)
  })
  return dynamics(x)
}
