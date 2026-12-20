// Local raw contact PPG comparator, separate from the camera estimator.
// Preserve the recording clock and do not align by optimizing the result.
import {band,uniform,spectrum,robust} from './rppg.js'
import {median,sd} from './spectral.js'

export function contactReference(text,offset=0){
  const [header,...lines]=text.replace(/^\uFEFF/,'').trim().split(/\r?\n/)
  if(header!=='time_s,ppg'||lines.length<120||lines.length>300001||text.length>12000000)throw Error('format')
  if(!Number.isFinite(offset)||Math.abs(offset)>3600)throw Error('offset')
  let previous=-Infinity
  const ref=lines.map(line=>{
    const [t,p,...other]=line.split(',')
    if(other.length||!t?.trim()||!p?.trim()||!(+t>previous)||!(Math.abs(+t)<1e8)||!(Math.abs(+p)<1e9))throw Error('format')
    previous=+t
    return {time:previous-offset,p:+p}
  })
  return {type:'ppg',ref}
}
export function contactWindow(ref,start){
  const x=ref.filter(v=>v.time>=start&&v.time<start+10)
  const fail=status=>({status,reference:null})
  if(x.length<120||x.at(-1).time-x[0].time<9.55)return fail('span')
  if(x.some((v,i)=>i&&v.time-x[i-1].time>.3))return fail('gap')
  const n=Math.min(300,x.length),fs=(n-1)/(x.at(-1).time-x[0].time)
  const raw=band(uniform(x,n,v=>v.p),fs)
  if(sd(raw)<1e-9)return fail('flat')
  const y=robust(raw),s=spectrum(y,fs,42)
  const peaks=[]
  for(let i=1;i<n-1;i++){
    if(y[i]<.30||y[i]<=y[i-1]||y[i]<y[i+1])continue
    if(i-peaks.at(-1)<.3*fs){
      if(y[i]>y[peaks.at(-1)])peaks[peaks.length-1]=i
    }else peaks.push(i)
  }
  if(peaks.length<6||peaks.at(-1)-peaks[0]<7*fs)return fail('few')
  const bpm=60*fs/median(peaks.slice(1).map((x,i)=>x-peaks[i]))
  if(Math.abs(bpm-s.bpm)>6||s.fraction<.35)return fail('unstable')
  return {reference:s.bpm,status:null}
}
