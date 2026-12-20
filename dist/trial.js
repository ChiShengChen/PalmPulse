// Validation only. Optical estimates never receive a reference or a participant ID.
import {analyze,band,clamp,pos,robust,spectrum,uniform} from './rppg.js'
import {median} from './spectral.js'

const abs=Math.abs
const rms=x=>Math.sqrt(x.reduce((s,v)=>s+v*v,0)/x.length)
const seq=(n,f)=>Array.from({length:n},(_,i)=>f(i))
const near=(a,b,d=5)=>abs(a-b)<=d
const limits={bg:.00035,bgLight:.002,cx:.065,cy:.065,cover:.002}

// Only regress small frame-to-frame disturbances. A narrowband confound
// at the final frequency still vetoes the output even after regression.
function controls(frames,fs){
  const refs=[]
  for(const [field,min] of Object.entries(limits)){
    if(frames.filter(f=>Number.isFinite(f[field])).length<.9*frames.length)continue
    const x=band(uniform(frames,frames.length,f=>f[field]),fs)
    if(rms(x)<min)continue
    const motion=field==='cx'||field==='cy'||field==='cover'
    const y=robust(x)
    refs.push({field,motion,y,spec:spectrum(y,fs,field==='bgLight'?22.5:45)})
  }
  return refs
}
function cleanMotion(x,refs){
  const y=x.slice()
  for(const r of refs){
    if(!r.motion)continue
    let xy=0,xx=0
    for(let i=0;i<x.length;i++){xy+=y[i]*r.y[i];xx+=r.y[i]**2}
    const beta=clamp(xy/(xx+.2*x.length),-.6,.6)
    for(let i=0;i<y.length;i++)y[i]-=beta*r.y[i]
  }
  return robust(y)
}
const templates=(frames,fs,refs)=>{
  const waves=[]
  for(let z=0;z<5;z++){
    if(frames.filter(f=>f.weights[z]>=60).length<.9*frames.length)continue
    const rgb=seq(3,c=>uniform(frames,frames.length,f=>f.weights[z]>=60?f.zones[3*z+c]:NaN))
    const y=band(pos(rgb,fs),fs)
    if(rms(y)<.000043)continue
    const raw=robust(y),clean=cleanMotion(raw,refs)
    waves.push({z,rgb,raw,clean,spec:spectrum(clean,fs)})
  }
  return waves
}

export function trialWindow(frames,base=null){
  const n=frames.length,span=(frames.at(-1)?.time||0)-(frames[0]?.time||0)
  const out={v7:null,center:null,pooled:null,support:0,quality:null,status:'timing'}
  const fail=status=>({...out,status})
  if(n<90||span<9.55||frames.some((f,i)=>!Number.isFinite(f.time)||f.approx||i&&f.time<=frames[i-1].time))return out
  if(frames.filter(f=>f.repeated).length>.4*n)return fail('repeated')
  const ref6=base||analyze(frames,span,false)
  // Reject masks covering >70% of the image for more than 12% of frames.
  // A smaller *automatic* mask still has to pass the original motion checks.
  if(frames.filter(f=>f.cover>.70).length>.12*n)return fail('framing')
  const check=ref6.code==='region'?analyze(frames,span,false,.03):ref6
  if(check.code&&check.code!=='unstable')return fail(check.code)
  const fs=(n-1)/span
  const refs=controls(frames,fs),waves=templates(frames,fs,refs)
  if(waves.length<3)return fail('flat')
  // Diagnostic comparators use the same pixels but discard spatial identity.
  const center=waves.find(v=>v.z===0)
  const rgb=seq(3,c=>Float64Array.from({length:n},(_,i)=>waves.reduce((s,w)=>s+w.rgb[c][i],0)/waves.length))
  const pool=cleanMotion(robust(band(pos(rgb,fs),fs)),refs)
  const pooledBpm=spectrum(pool,fs).bpm
  const evaluate=pulse=>{
    const spec=spectrum(pulse,fs),bpm=spec.bpm
    const early=spectrum(pulse.subarray(0,Math.round(n*.56)),fs)
    const late=spectrum(pulse.subarray(Math.round(n*.44)),fs)
    for(const {motion,spec:s,field} of refs){
      if(s.fraction>.24&&(near(s.bpm,bpm,3.5)||field==='bgLight'&&near(2*s.bpm,bpm,3.5)))
        return {spec,reason:motion?'motion':'light'}
    }
    if(spec.fraction<.265||spec.ratio<1.65)return {spec,reason:'weak'}
    if(!near(early.bpm,bpm,10)||!near(late.bpm,bpm,10))return {spec,reason:'drift'}
    return {spec,bpm}
  }
  out.pooled=evaluate(pool).bpm??null
  if(center)out.center=evaluate(center.clean).bpm??null
  // A clipped influence for each region and a pointwise median limit local slips.
  const weights=waves.map(w=>clamp(w.spec.fraction,.10,.48))
  const total=weights.reduce((s,v)=>s+v,0)
  const pulse=robust(Float64Array.from({length:n},(_,i)=>{
    const samples=waves.map(w=>w.clean[i])
    return .5*median(samples)+.5*samples.reduce((s,v,j)=>s+v*weights[j],0)/total
  }))
  const {spec,reason}=evaluate(pulse),bpm=spec.bpm
  const votes=waves.filter(w=>near(w.spec.bpm,bpm,6)&&w.spec.fraction>=.15)
  out.support=votes.length
  out.quality=spec.fraction
  if(reason)return fail(reason)
  if(votes.length<2||votes.length<3&&!near(pooledBpm,bpm,6))return fail('disagree')
  return {...out,v7:bpm,status:'ok'}
}

// video_v6 preserves the original recording-wide veto. local6 and v7
// evaluate nonoverlapping windows independently for a like-for-like control.
export function compareClip(movie){
  if(movie.demo||movie.offline||!movie.frames?.length||movie.frames.some(f=>f.approx))throw Error('timing')
  const rows=[]
  let i=0
  for(let start=0;start+10<=movie.duration+1e-6;start+=10){
    while(i<movie.frames.length&&movie.frames[i].time<start)i++
    const j=i
    while(i<movie.frames.length&&movie.frames[i].time<start+10)i++
    const frames=movie.frames.slice(j,i)
    const a=analyze(frames,10,false)
    const flag=frames.length<90?'sparse':frames.filter(f=>f.repeated).length>.4*frames.length?'repeated':a.code||'ok'
    const local6=flag==='ok'?a.bpm:null
    rows.push({start,end:start+10,local6,video_v6:movie.bpm?local6:null,gate6:flag,
      clipGate:movie.code||'ok',...trialWindow(frames,a)})
  }
  return rows
}
