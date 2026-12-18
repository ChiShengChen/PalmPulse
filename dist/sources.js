import {vec,avg,sd,zscore,corr} from './spectral.js'
import {band,spectrum,clamp} from './rppg.js'
const dot=(a,b)=>a.reduce((t,v,i)=>t+v*b[i],0)
const eye=n=>Array.from({length:n},(_,j)=>vec(n,i=>+(i===j)))
const multiply=(w,x)=>w.map(row=>vec(x[0].length,k=>row.reduce((s,v,i)=>s+v*x[i][k],0)))
// Symmetric Jacobi eigensolver for the small RGB and polar matrices.
function eigen(a){
  const n=a.length,v=eye(n)
  for(let k=0;k<60;k++){
    let top=0,p=0,q=1
    for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)if(Math.abs(a[i][j])>top){p=i;q=j;top=Math.abs(a[i][j])}
    if(top<1e-14)break
    const t=.5*Math.atan2(2*a[p][q],a[q][q]-a[p][p]),c=Math.cos(t),s=Math.sin(t)
    for(const r of a){const y=r[p];r[p]=c*y-s*r[q];r[q]=s*y+c*r[q]}
    for(const m of [a,v])for(let j=0;j<n;j++){const y=m[p][j];m[p][j]=c*y-s*m[q][j];m[q][j]=s*y+c*m[q][j]}
  }
  return v.map((r,i)=>({v:r,d:Math.max(0,a[i][i])})).sort((a,b)=>b.d-a.d)
}
function whiten(x,divide=x[0].length){
  const rows=eigen(x.map(a=>x.map(b=>dot(a,b)/divide)))
  const weights=rows.map(r=>r.v.map(w=>w/Math.sqrt(Math.max(r.d,1e-12))))
  const polar=weights.map((_,i)=>vec(x.length,j=>rows.reduce((s,r,k)=>s+r.v[i]*weights[k][j],0)))
  return {values:rows.map(a=>a.d),z:multiply(polar,x),pcs:multiply(rows.map(r=>r.v),x)}
}
// IntegralICA v1.1. Recorded diverse synthetic mixture weights from the user's
// neural-ica-operator results/summary.json at d42fcb1. No clinical labels.
const coef=[0.9336089317972555,0.6746123877927765,0.7864217251489514,-0.16307889766992625]
export function ica(z,learned=false){
  const n=z[0].length,slopes=[.25,.5,1,2]
  let w=eye(z.length)
  for(let step=0;step<(learned?4:30);step++){
    const g=multiply(w,z).map((y,i)=>{
      let meanPrime=0
      for(let j=0;j<n;j++){
        if(!learned){y[j]=Math.tanh(y[j]);meanPrime+=1-y[j]**2;continue}
        let a=0
        for(let k=0;k<4;k++){
          const h=Math.tanh(y[j]*slopes[k])
          a+=h*coef[k];meanPrime+=coef[k]*slopes[k]*(1-h*h)
        }
        y[j]=a
      }
      return z.map((row,k)=>(dot(y,row)-meanPrime*w[i][k])/n)
    })
    w=whiten(g,1).z
  }
  return multiply(w,z)
}
function nmf(x){
  const n=x[0].length,eps=1e-9
  const data=x.map(r=>{const m=r.reduce((a,b)=>Math.min(a,b));return r.map(t=>t-m+eps)})
  const a=[[.8,.3],[.4,.9],[.65,.18]],h=[data[0].slice(),data[1].slice()]
  for(let it=0;it<32;it++){
    let f=multiply(a,h)
    for(let k=0;k<2;k++)for(let j=0;j<n;j++){
      let num=0,den=eps
      for(let i=0;i<3;i++){num+=a[i][k]*data[i][j];den+=a[i][k]*f[i][j]}
      h[k][j]*=num/den
    }
    f=multiply(a,h)
    for(let i=0;i<3;i++)for(let k=0;k<2;k++)a[i][k]*=dot(data[i],h[k])/(eps+dot(f[i],h[k]))
  }
  return h
}
export function components(raw,fs){
  const dcLevel=avg(raw),n=raw.length,rad=Math.round(fs*2)
  const x=raw.map(v=>v/dcLevel-1)
  const sum=new Float64Array(n+1)
  for(let i=0;i<n;i++)sum[i+1]=sum[i]+x[i]
  const DC=vec(n,i=>{const l=Math.max(i-rad,0),h=Math.min(n,i+rad+1);return (sum[h]-sum[l])/(h-l)})
  const AC=band(x.slice(),fs)
  return {DC,AC,Residual:x.map((v,i)=>v-DC[i]-AC[i])}
}
export function separate(rgb,fs,reference,light,motion,referenceLabel='POS',channel=1){
  const [r,g,b]=rgb.map(row=>{const dc=avg(row);return row.map(t=>t/dc-1)})
  const x=[r,g,b],n=r.length,w=whiten(x),rank=w.values.filter(v=>v>Math.max(1e-11,w.values[0]*1e-7)).length
  const u=band(r.map((v,i)=>3*v-2*g[i]),fs),v=band(r.map((y,i)=>1.5*y+g[i]-1.5*b[i]),fs)
  const alpha=sd(u)/(sd(v)+1e-9),chrom=u.map((y,i)=>y-alpha*v[i])
  const methods={}
  function add(label,rows,filtered=false){
    const choices=rows.map((row,i)=>{
      const data=filtered?row:band(row.slice(),fs)
      if(sd(data)<1e-9)return null
      const y=zscore(data),p=spectrum(y,fs)
      return {component:i+1,peak:p.bpm,fraction:p.fraction,corr:corr(y,reference),signal:Array.from(y)}
    }).filter(Boolean)
    if(choices.length)methods[label]=choices.sort((a,b)=>b.fraction-a.fraction)
  }
  add(referenceLabel,[reference],true);add('CHROM',[chrom],true);add('PCA',w.pcs.slice(0,rank))
  if(rank===3){add('FastICA',ica(w.z));add('Neural ICA',ica(w.z,true))}
  add('NMF',nmf(x))
  // NLMS against separately measured background and centroid displacement.
  const conf=[light,motion].filter(c=>c&&c.every(Number.isFinite)&&sd(c)>1e-9).map(zscore)
  if(conf.length){
    const weights=conf.map(()=>0),residual=zscore(g)
    for(let i=0;i<n;i++){
      const obs=conf.map(z=>z[i])
      residual[i]-=dot(obs,weights)
      for(let j=0;j<obs.length;j++)weights[j]+=.04*obs[j]*residual[i]/(.1+dot(obs,obs))
    }
    add('NLMS',[residual])
  }
  const ei=rgb[0].map((rr,i)=>100*Math.log10(((rr+14.025)/(rgb[1][i]+14.025))**2.4))
  const mi=rgb[0].map(rr=>-240*Math.log10((rr+14.025)/269.025))
  const channels={R:rgb[0],G:rgb[1],B:rgb[2],EI:ei,MI:mi,...components(rgb[channel],fs)}
  if(motion)channels.Motion=motion
  if(light?.every(Number.isFinite))channels.Background=light
  return {methods,rank,channels:Object.fromEntries(Object.entries(channels).map(([k,a])=>[k,Array.from(a)]))}
}
// A masked node is predicted using only its neighbours, with a shared
// one-hop graph convolution over temporal features. Target is never an input.
export function maskedGraph(waves,fs){
  if(waves.length!==5||waves.some(r=>!r))return null
  const n=waves[0].length,cut=Math.floor(.65*n),gap=Math.ceil(2*fs)
  const neighbors=[[1,2,3,4],[0,2,3],[0,1,4],[0,1,4],[0,2,3]]
  const z=waves.map(x=>{const train=x.slice(0,cut),m=avg(train),s=sd(train)||1;return x.map(v=>clamp((v-m)/s,-5,5))})
  const lag=Math.max(1,Math.round(fs*.1)),features=neighbors.map(g=>vec(n,i=>avg(g.map(k=>z[k][i]))))
  const hidden=6,W=Array.from({length:hidden},(_,k)=>vec(3,j=>.4*Math.sin(2.41*k+j))),a=vec(hidden,i=>.1*Math.cos(i))
  let loss=0,baseline=0,count=0
  for(let epoch=0;epoch<=10;epoch++){
    const test=epoch===10
    for(let i=test?cut+gap:lag;i<(test?n:cut)-lag;i+=test?1:Math.max(1,Math.floor(cut/450))){
      for(let j=0;j<5;j++){
        const x=[features[j][i-lag],features[j][i],features[j][i+lag]],h=W.map(row=>Math.tanh(dot(row,x)))
        const err=dot(a,h)-z[j][i]
        if(test){loss+=err*err;baseline+=(x[1]-z[j][i])**2;count++;continue}
        for(let k=0;k<hidden;k++){
          const g=.004*err*a[k]*(1-h[k]**2)
          for(let m=0;m<3;m++)W[k][m]-=g*x[m]
          a[k]-=.004*err*h[k]
        }
      }
    }
  }
  return count?{trainEnd:cut/fs,validationStart:(cut+gap)/fs,rmse:Math.sqrt(loss/count),meanRMSE:Math.sqrt(baseline/count),count}:null
}
