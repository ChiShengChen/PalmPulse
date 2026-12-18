// Pulses are detected on a band-limited guide. All morphology uses the
// native-rate trace, never the guide or the 101-point registration grid.
import {band,spectrum,clamp} from './rppg.js'
import {peakSeries} from './physio.js'
import {avg,median,sd,tau,vec,corr,zscore} from './spectral.js'

const series=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
const sample=(x,p)=>x[Math.floor(p)]+(p%1)*((x[Math.ceil(p)]??x.at(-1))-x[Math.floor(p)])
const best=(x,a,b,dir=1)=>{
  let k=a
  for(let i=a+1;i<=b;i++)if(dir*x[i]>dir*x[k])k=i
  return k
}
export function quantile(values,p){
  if(!values.length)return null
  return sample(Array.from(values).sort((a,b)=>a-b),p*(values.length-1))
}
export function template(beats,p=.5){
  return series(101,i=>quantile(beats.map(b=>b.shape[i]),p))
}
export function smooth(x,sigma){
  const n=Math.ceil(sigma*3),w=vec(2*n+1,k=>Math.exp(-.5*((k-n)/sigma)**2))
  const sum=w.reduce((a,b)=>a+b,0)
  return vec(x.length,i=>{
    let y=0
    for(let j=-n;j<=n;j++)y+=x[clamp(i+j,0,x.length-1)]*w[j+n]
    return y/sum
  })
}

// Hann-windowed sinc at 90% of target Nyquist. No upsampling.
export function decimate(x,fs,hz){
  if(hz>fs||hz<12)throw Error('rate')
  if(hz===fs)return x
  const q=.90*hz/fs,r=Math.ceil(6/q)
  return vec(Math.floor((x.length-1)*hz/fs)+1,i=>{
    const t=i*fs/hz
    let y=0,sum=0
    for(let j=Math.ceil(t-r);j<=t+r;j++){
      const a=Math.PI*q*(j-t),w=(a===0?1:Math.sin(a)/a)*(1+Math.cos(Math.PI*(j-t)/r))
      y+=w*x[j<0?-j:j>=x.length?2*x.length-j-2:j];sum+=w
    }
    return y/sum
  })
}
function turning(x,a,b,dir){
  const points=[]
  for(let i=Math.max(1,a);i<=Math.min(x.length-2,b);i++)
    if(dir*x[i]>dir*x[i-1]&&dir*x[i]>=dir*x[i+1])points.push(i)
  return points
}
function acceleration(y,s,n,fs){
  const h=Math.max(2,Math.round(fs*.018)),end=y.length-1
  const v=smooth(y,fs*.018),z=Array.from(v,(_,i)=>
    (v[Math.max(0,i-h)]+v[Math.min(end,i+h)]-2*v[i])*(fs/h)**2)
  const hi=turning(z,h,end-h,1),lo=turning(z,h,end-h,-1)
  const a=hi.filter(i=>i<s&&z[i]>0).sort((i,j)=>z[j]-z[i])[0]
  const b=lo.filter(i=>i>a&&i<=s+h&&z[i]<0).sort((i,j)=>z[i]-z[j])[0]
  if(b===undefined)return null
  const c=hi.find(i=>i>b+h&&i<n)
  const d=lo.find(i=>i>c+h&&i<n)
  const e=hi.find(i=>i>d+h&&Math.abs(i-n)<.085*fs&&z[i]>0)
  if(e===undefined||Math.min(z[c]-z[d],z[e]-z[d],z[c]-z[b])<.035*z[a])return null
  const ratios=[b,c,d,e].map(i=>z[i]/z[a])
  return {curve:z,points:[a,b,c,d,e],ratios,agi:ratios[0]-ratios[1]-ratios[2]-ratios[3]}
}
export function cycle(x,start,end,fs,precise){
  const size=end-start,ms=1000/fs
  const y=vec(size+1,i=>x[start+i]-x[start]-(x[end]-x[start])*i/size)
  const s=best(y,1,size-1),amp=y[s]
  if(!(amp>0)||s<.045*fs||s>.75*size||size<7)return null
  for(let i=0;i<=size;i++)y[i]/=amp
  const left=y.findIndex(v=>v>=.5),right=y.findIndex((v,i)=>i>s&&v<.5)
  if(right<0||Math.min(...y)<-.35)return null
  const crossing=i=>i-1+(.5-y[i-1])/(y[i]-y[i-1])
  const area=(a,b)=>(y.slice(a,b).reduce((v,w)=>v+w,0)+(y[b]-y[a])*.5)*ms
  const shape=series(101,i=>sample(y,i*size/100))
  const beat={start:start/fs,ms:size*ms,size,amp,base:x[start],shape,
    crest:s*ms,fall:(size-s)*ms,width:(crossing(right)-crossing(left))*ms,
    riseSlope:1/(s/fs),area:area(0,size),s,n:null,d:null,apg:null,
    roughness:Math.sqrt(avg(shape.slice(1,-1).map((v,i)=>(shape[i]-2*v+shape[i+2])**2)))}
  if(!precise||fs<49.99)return beat
  // A shoulder alone is not a visible notch. Require a reversal with
  // appreciable prominence on both sides and a resolved later maximum.
  for(const n of turning(y,s+Math.ceil(.065*fs),Math.floor(.8*size),-1)){
    const d=turning(y,n+Math.ceil(.035*fs),Math.floor(.92*size),1)[0]
    if(d===undefined||y[d]-y[n]<.022||y[d]<.08||y[n]<0||y[d]>.98||d-s>.58*fs)continue
    Object.assign(beat,{n,d,notch:n*ms,notchDepth:100*(1-y[n]),delay:(d-s)*ms,
      ri:100*y[d],sys:area(0,n),dia:area(n,size),apg:fs>=99.99?acceleration(y,s,n,fs):null})
    break
  }
  return beat
}

export function morphology(input){
  const {x,fs,expected,approx=false}=input
  const fail=reason=>({reason,fs,beats:[],metrics:{}})
  if(input.reason)return fail(input.reason)
  if(!(fs>=12&&fs<=500.1)||!x||x.length/fs<9.95||x.length/fs>120.1||
    !x.every(t=>Number.isFinite(t)&&Math.abs(t)<1e8))return fail('format')
  if(sd(x)<1e-8)return fail('quality')
  const guide=zscore(band(zscore(x),fs)),peak=spectrum(guide,fs,44)
  if(peak.fraction<.17||peak.ratio<1.2||expected&&Math.abs(peak.bpm-expected)>9)return fail('quality')
  const {beats:peaks,all}=peakSeries(guide,fs,peak.bpm)
  const signal=smooth(x,fs*.012)
  const feet=peaks.slice(1).map((p,i)=>best(signal,peaks[i].index,p.index,-1))
  const raw=[]
  for(let i=1;i<feet.length;i++){
    if(input.missing?.some(([a,b])=>a<feet[i]/fs&&b>feet[i-1]/fs))continue
    const length=(feet[i]-feet[i-1])/fs
    if(!peaks[i].ok||length*peak.bpm/60<.62||length*peak.bpm/60>1.4)continue
    const b=cycle(signal,feet[i-1],feet[i],fs,!approx)
    if(b)raw.push({...b,interval:peaks[i].ms,peakStart:peaks[i-1].t,peakEnd:peaks[i].t,ordinal:i})
  }
  if(raw.length<5)return fail('beats')
  const center=template(raw),scale=median(raw.map(b=>b.amp))
  const beats=raw.filter(b=>{
    b.corr=corr(center,b.shape)
    return b.corr>.80&&b.amp>.3*scale&&b.amp<3*scale
  })
  if(beats.length<5||beats.length<.55*(peaks.length-2)||beats.reduce((s,b)=>s+b.ms,0)<.45*x.length/fs*1000)return fail('beats')
  const metrics={}
  for(const key of ['crest','fall','width','riseSlope','amp','area','roughness','notch','notchDepth','delay','ri','sys','dia','b_a','c_a','d_a','e_a','agi']){
    const idx=['b_a','c_a','d_a','e_a'].indexOf(key)
    const values=beats.map(b=>idx>=0?b.apg?.ratios[idx]:key==='agi'?b.apg?.agi:b[key]).filter(Number.isFinite)
    const enough=values.length>=Math.max(4,.4*beats.length)
    metrics[key]={n:values.length,value:enough?median(values):null,
      iqr:enough?quantile(values,.75)-quantile(values,.25):null}
  }
  const apgOK=metrics.agi.value!==null,notchOK=metrics.ri.value!==null
  const representative=beats.filter(b=>apgOK?b.apg:notchOK?b.d:true).sort((a,b)=>b.corr-a.corr)[0]
  const mid=median(all),intervals=beats.map(b=>b.interval)
  const variability={amplitudeCV:100*sd(beats.map(b=>b.amp))/avg(beats.map(b=>b.amp)),
    shapeSD:100*avg(series(101,i=>sd(beats.map(b=>b.shape[i])))),
    similarity:median(beats.map(b=>b.corr)),intervalCV:100*sd(intervals)/avg(intervals),
    short:all.filter(t=>t<.8*mid).length,long:all.filter(t=>t>1.2*mid).length,intervals:all.length}
  return {fs,bpm:60000/median(intervals),guide,beats,candidates:peaks.length-2,representative,
    metrics,variability,mean:template(beats),low:template(beats,.1),high:template(beats,.9)}
}

export function rateStudy(input,base=morphology(input)){
  const {fs,x,approx}=input
  return [fs,...[60,30,15].filter(hz=>hz<fs-.05)].map(hz=>{
    const r=hz===fs?base:base.reason?base:morphology({x:decimate(x,fs,hz),fs:hz,approx,missing:input.missing})
    const m=r.metrics
    return {hz,bpm:r.bpm??null,n:r.beats.length,crest:m.crest?.value??null,
      width:m.width?.value??null,ri:m.ri?.value??null,agi:m.agi?.value??null}
  })
}
