import {avg,sd,median,corr,zscore,vec,analytic,emd,fft} from './spectral.js'
import {model} from './gains.js'
import {cycle,smooth,decimate} from './methods.js'
import {reviewWindows} from './window-review.js'
import {despike,latestQuality} from './checks.js'
import {band} from './rppg.js'
import {consecutive,dynamics} from './dynamics.js'

const rms=x=>Math.sqrt(avg(x.map(v=>v*v)))
const scale=(y,x)=>avg(y.map((a,i)=>a*x[i]))/Math.max(1e-14,avg(y.map(a=>a*a)))
const trace=(x,n=300)=>Array.from({length:Math.min(n,x.length)},(_,i)=>x[Math.round(i*(x.length-1)/(Math.min(n,x.length)-1))])
// Three native-rate reconstructions. The default detector must also see the event.
export function audit(r,m){
  const {clean,count}=despike(r.x,r.fs)
  const levels=[.008,.012,.016].map(s=>smooth(clean,s*r.fs))
  const beats=m.beats.map(b=>{
    const i=Math.round(b.start*r.fs)
    const views=levels.map(x=>cycle(x,i,i+b.size,r.fs,!r.approx))
    const spread=a=>Math.max(...a)-Math.min(...a)
    const ok=!!b.d&&views.every(v=>v?.d)&&['n','d'].every(k=>
      spread([b,...views].map(v=>v[k]))<=Math.max(1,.03*r.fs))
    const apg=ok&&!!b.apg&&views.every(v=>v.apg)&&b.apg.points.every((p,k)=>
      spread([p,...views.map(v=>v.apg.points[k])])<=Math.max(1,.03*r.fs))
    return {ordinal:b.ordinal,ok,apg,ri:ok?median(views.map(v=>v.ri)):null,
      agi:apg?median(views.map(v=>v.apg.agi)):null}
  })
  const valid=beats.filter(b=>b.ok),full=beats.filter(b=>b.apg)
  const enough=a=>a.length>=Math.max(4,.4*beats.length)
  const len=Math.min(clean.length,Math.round(6*r.fs))
  const signal=band(zscore(clean),r.fs)
  return {review:reviewWindows(r),score:latestQuality(r),despiked:count,beats,valid:valid.length,full:full.length,
    ri:enough(valid)?median(valid.map(b=>b.ri)):null,agi:enough(full)?median(full.map(b=>b.agi)):null,
    raw:trace(zscore(r.x.slice(0,len))),clean:trace(zscore(signal.slice(0,len)))}
}

function morlet(x,fs,hz){
  const n=2**Math.ceil(Math.log2(x.length+fs*10)),off=Math.floor((n-x.length)/2)
  const y=vec(n,i=>{
    const k=Math.abs(i-off)%(2*x.length-2)
    return x[k<x.length?k:2*x.length-2-k]
  })
  const v=new Float64Array(n)
  fft(y,v)
  for(let k=0;k<n;k++){
    const f=Math.min(k,n-k)*fs/n
    const w=Math.exp(-.5*(6*(f/hz-1))**2)
    y[k]*=w;v[k]*=w
  }
  fft(y,v,true)
  return y.slice(off,off+x.length)
}
function matchMode(modes,hz,fs){
  const candidates=modes.map(y=>{
    const h=analytic(y,fs)
    const weight=avg(h.hz.map((f,k)=>Math.exp(-.5*((f-hz)/.19)**2)*h.a[k]**2))
    return {y,weight,h}
  }).sort((a,b)=>b.weight-a.weight)
  return candidates[0]?.weight>1e-12?candidates[0]:null
}
function describe(name,x,mode,fs,gain){
  if(!mode)return {name,reason:'mode'}
  const {y,h}=mode
  const trim=v=>v.slice(fs,v.length-fs)
  const k=scale(y,x),recon=y.map(v=>v*k),a=trim(h.a),hz=trim(h.hz)
  const threshold=.1*median(a)
  const valid=Array.from(hz).filter((v,i)=>a[i]>threshold&&v>.4&&v<3.5)
  const env=emd(h.a,4,gain).map(v=>analytic(v,fs))
  const bandEnergy=env.map(z=>avg(trim(z.hz).map((v,i)=>v>=.08&&v<=.55?z.a[i+fs]**2:0)))
  const best=Math.max(...bandEnergy,0)
  const second=best>1e-9?env[bandEnergy.indexOf(best)]:null
  const ampFloor=.05*avg(a)
  const modulation=second?Array.from(trim(second.hz)).filter((v,i)=>v>=.08&&v<=.55&&second.a[i+fs]>ampFloor):[]
  const halfway=Math.floor(hz.length/2)
  const reliable=modulation.length>=Math.max(4*fs,.35*hz.length)
  return {name,carrier:valid.length>hz.length*.6?median(valid):null,am:sd(a)/Math.max(1e-10,avg(a)),
    fm:valid.length>hz.length*.6?sd(valid):null,mod:reliable?median(modulation):null,
    drift:Math.abs(median(hz.slice(0,halfway))-median(hz.slice(halfway))),
    error:rms(trim(x.map((v,i)=>v-recon[i])))/Math.max(1e-9,rms(trim(x))),
    correlation:corr(trim(x),trim(recon)),signal:trace(recon.slice(0,fs*6)),
    envelope:trace(a),frequency:trace(hz.map(v=>Math.max(0,Math.min(4,v)))),
    second:reliable?trace(trim(second.hz).map(v=>Math.max(0,Math.min(1,v)))):[]}
}
export function modulation(r,m){
  if(r.approx||r.missing?.length)return {rows:[],reason:'timing'}
  const fs=Math.min(30,Math.floor(r.fs)),n=Math.min(r.x.length,Math.round(60*r.fs))
  const span=m.guide.slice(0,n)
  const x=zscore(decimate(span,r.fs,fs)),f=m.bpm/60
  const rows=[[1,1],model.gains].map(([a,b],i)=>
    describe(i?'Neural HHSA':'HHSA',x,matchMode(emd(x,5,a),f,fs),fs,b))
  const y=morlet(x,fs,f)
  rows.push(describe('Morlet',x,{y,h:analytic(y,fs)},fs,1))
  return {seconds:x.length/fs,fs,rows,original:trace(x.slice(0,fs*6))}
}
export function researchProfile(r,m){
  return {audit:audit(r,m),dynamics:dynamics(consecutive(m,r)),modulation:modulation(r,m)}
}
