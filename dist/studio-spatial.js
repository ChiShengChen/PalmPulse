// Each sector comes from extract()'s centroid partition, without anatomical inference.
import {avg,sd,median,tau} from './spectral.js'
import {uniform,pos,band,spectrum,analyze,robust,clamp} from './rppg.js'
import {coupling} from './spatial.js'
import {windowScore} from './physio.js'
import {channelCandidates,chooseChannel} from './channel-features.js'
import {rgbResults} from './rgb-results.js'
import {reviewInputs} from './window-review.js'

const five=f=>Array.from({length:5},(_,i)=>f(i))
export function demonstration(template){
  const frames=[]
  for(let i=0;i<=1200;i++){
    const time=i/30,flicker=time>=20&&time<30,slip=time>=13&&time<=16
    const ph=tau*74/60*time
    const zones=Float64Array.from(template.zones,(v,k)=>{
      const z=Math.floor(k/3),u=ph+[0,.23,-.17,.18,-.24][z]
      const noise=slip&&z===1?.029*Math.sin(17*time)+.019*Math.cos(11*time):0
      return (v||[182,128,112][k%3])*(1+[.21,1,.32][k%3]*(noise+.008*(Math.sin(u)+.18*Math.sin(2*u)))+.0004*Math.cos((k+3.2)*time))
    })
    frames.push({...template,time,zones,bg:flicker?.007*Math.sin(ph):0,bgLight:4+(flicker?.015*Math.sin(ph):.0002*Math.sin(3*time))})
  }
  return {frames,simulation:true,duration:40,fs:30,target:{site:'palm'}}
}
export function slices(movie){
  const clips=[]
  for(let start=0;start+10<=movie.duration+.00001;start+=10){
    const frames=movie.frames.filter(f=>f.time>=start&&f.time<start+10)
    const score=windowScore(frames)
    const veto=!movie.simulation&&!movie.bpm
    const status=!score.bpm?score.status:veto?'recording':'ok'
    clips.push({start,frames,score:{...score,bpm:veto?null:score.bpm,status},approx:!!movie.offline||frames.some(f=>f.approx)})
  }
  return clips
}
export function inspectSlice(clip){
  const {frames,score,approx}=clip,n=frames.length
  const fs=(n-1)/(frames.at(-1)?.time-frames[0]?.time)
  if(n<90||!Number.isFinite(fs)||fs<9||fs>120||frames.some((f,i)=>i&&f.time-frames[i-1].time>.6))
    return {zones:five(()=>null),bg:null,fs:null}
  const full=analyze(frames,10,false)
  const bg=frames.filter(f=>Number.isFinite(f.bgLight)).length>=n*.9?
    band(uniform(frames,n,f=>f.bgLight),fs):null
  const valid=score.bpm&&full.bpm
  const zones=five(i=>{
    if(frames.filter(f=>f.weights[i]>=60).length<n*.9)return null
    const rgb=[0,1,2].map(c=>uniform(frames,n,f=>f.weights[i]>=60?f.zones[3*i+c]:NaN))
    const raw=band(pos(rgb,fs),fs)
    if(sd(raw)<.000043)return null
    const signal=robust(raw),p=spectrum(signal,fs)
    const agrees=!!valid&&Math.abs(p.bpm-score.bpm)<=5&&p.fraction>.14
    const cp=agrees&&!approx&&fs>=20?coupling(signal,full.signal,fs,score.bpm/60):null
    const phase=cp?.coherence>=.7&&cp?.plv>=.8?cp.phase:null
    const base=median(frames.map(f=>f.weights[i]))
    const unstable=sd(frames.map(f=>f.weights[i]))>base*.18
    return {signal,raw,agrees,phase:unstable?null:phase,unstable,bpm:valid&&agrees?p.bpm:null,
      support:p.fraction,coupling:cp,quality:agrees&&!unstable?p.fraction:0}
  })
  // Each leave-one-out test reruns the original POS rejection policy.
  const removed=valid?five(i=>{
    if(!zones[i])return null
    const run=analyze(frames.map(f=>{const w=Array.from(f.weights);w[i]=0;return {...f,weights:w}}),10,false)
    return {bpm:run.bpm,delta:run.bpm==null?null:run.bpm-score.bpm,code:run.code||'ok'}
  }):[]
  const best=zones.map((z,i)=>[z?.quality||0,i]).sort((a,b)=>b[0]-a[0])[0]
  return {zones,bg,fs,removed,best:best[0]?best[1]:null}
}
export function dropColor(record,start){
  const {channels}=reviewInputs(record,start)
  if(!channels||channels.length!==3)return []
  const model=rgbResults.models.rgbHR
  return [-1,0,1,2].map(i=>{
    const r=chooseChannel(channelCandidates(channels.map((v,j)=>i===j?null:v)),model)
    return {drop:i,channel:r.channel,score:r.score,bpm:r.score>=model.threshold?r.candidate:null}
  })
}
export function assessScene(recent){
  if(!recent.length)return {reason:'waiting',seconds:0}
  const f=recent.at(-1),t=f.time
  const samples=recent.filter(x=>t-x.time<=2.4)
  const enough=samples.length>=13&&t-samples[0].time>=1.95
  const jitter=samples.slice(1).map((x,i)=>Math.hypot((x.cx-samples[i].cx)/x.W,(x.cy-samples[i].cy)/x.H))
  const bg=samples.map(x=>x.bgLight).filter(Number.isFinite)
  const exposure=samples.map(x=>x.light)
  const posErr=Math.max(Math.abs(f.cx/f.W-.5),Math.abs(f.cy/f.H-.5))
  const best=five(i=>{
    const sizes=samples.map(x=>x.weights[i])
    return {i,score:Math.min(1,avg(sizes)/500)/(1+10*sd(sizes)/(avg(sizes)||1))}
  }).sort((a,b)=>b.score-a.score)[0]
  const reason=f.light<27?'dark':f.light>225||f.clipped>.22?'bright':
    f.cover<.12?'small':f.cover>.94||bg.length<samples.length*.6?'reference':
    posErr>.23?'center':!enough?'waiting':
    samples.some((x,i)=>i&&x.time-samples[i-1].time>.5)||Math.max(...jitter)>.04||sd(samples.map(x=>x.cover))>.04?'motion':
    samples.some(x=>x.cover<.12||x.cover>.94||x.light<27||x.light>225||x.clipped>.22||Math.abs(x.cx/x.W-.5)>.23||Math.abs(x.cy/x.H-.5)>.23)?'waiting':
    sd(exposure)/Math.max(1,avg(exposure))>.032||sd(bg)>.032?'light':best.score<.25?'small':'ready'
  return {reason,cover:f.cover,brightness:f.light,best:best.score>=.25?best.i:null,
    seconds:clamp(t-samples[0].time,0,2)}
}
