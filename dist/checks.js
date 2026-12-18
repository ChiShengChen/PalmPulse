// Ten seconds at 30 Hz. Keep this independent of the original camera estimator.
import {band,spectrum,uniform,clamp} from './rppg.js'
import {avg,sd,median,corr,zscore,vec} from './spectral.js'
import {validation} from './validation.js'

export function despike(x,fs){
  const radius=Math.max(2,Math.round(.08*fs)),floor=sd(x)*.15
  let count=0
  const clean=vec(x.length,i=>{
    if(i<radius||i>=x.length-radius)return x[i]
    const w=x.slice(i-radius,i+radius+1),m=median(w)
    const limit=Math.max(floor,5*1.4826*median(w.map(v=>Math.abs(v-m))))
    if(Math.abs(x[i]-m)<=limit)return x[i]
    count++
    return m
  })
  return {clean,count}
}

export function assess(x){
  if(x.length!==300||!x.every(Number.isFinite)||sd(x)<1e-8)return null
  const {clean,count}=despike(zscore(x),30)
  // Remove slow illumination drift and winsorize the residual by local noise.
  const residual=vec(300,i=>clean[i]-avg(clean.slice(Math.max(0,i-17),i+18)))
  const med=median(residual),scale=1.4826*median(residual.map(v=>Math.abs(v-med)))
  if(scale<1e-7)return null
  const y=band(residual.map(v=>clamp((v-med)/scale,-4,4)),30)
  const p=spectrum(y,30),lag=Math.round(1800/p.bpm)
  const periodic=corr(y.slice(0,-lag),y.slice(lag))
  const parts=[y.slice(0,180),y.slice(120)].map(z=>spectrum(z,30))
  const drift=Math.abs(parts[0].bpm-parts[1].bpm)
  const levels=[0,60,120,180,240].map(k=>sd(y.slice(k,k+60)))
  const stability=Math.min(...levels)/Math.max(...levels,1e-8)
  const features=[p.fraction,Math.log1p(Math.min(100,p.ratio)),periodic,Math.min(1,drift/20),
    stability,Math.min(...parts.map(v=>v.fraction)),Math.min(1,count/10)]
  if(!features.every(Number.isFinite))return null
  return {bpm:p.bpm,features,periodic,drift,stability,count,filtered:y}
}
export function quality(x){
  const a=assess(x)
  if(!a)return null
  const {center,scale,weights,bias,threshold}=validation.model
  const linear=a.features.reduce((v,f,i)=>v+weights[i]*(f-center[i])/scale[i],bias)
  const score=1/(1+Math.exp(-linear))
  return {bpm:a.bpm,score,pass:score>=threshold,periodic:a.periodic,drift:a.drift,
    stability:a.stability,changed:a.count,window_s:10,model:'BUT-R-v1'}
}
export function latestQuality(r){
  const n=Math.round(10*r.fs)
  if(!r.x||r.fs<24.99||r.x.length<n||r.approx||r.missing?.length||r.kind==='pressure')return null
  const offset=r.x.length-n
  const x=vec(300,i=>{
    const k=i*r.fs/30,a=offset+Math.floor(k)
    return r.x[a]+(k%1)*((r.x[a+1]??r.x[a])-r.x[a])
  })
  return quality(x)
}
export function cameraQuality(frames,channel){
  const k='RGB'.indexOf(channel)
  if(k<0||frames.length<250)return null
  const end=frames.at(-1).time
  const tail=frames.filter(f=>f.time>=end-10)
  if(tail.length<250||end-tail[0].time<9.94||tail.some((f,i)=>f.approx||i&&f.time-tail[i-1].time>.08))return null
  return quality(uniform(tail,301,f=>-f.rgb[k]).slice(-300))
}
