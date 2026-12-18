// Contact PPG uses the light transmitted through a fingertip. A covered
// lens has neither a background reference nor normal skin-tone pixels.
import {cameraQuality} from './checks.js'
import {band,clamp,uniform} from './rppg.js'
import {avg,sd,corr,psd} from './spectral.js'

export const contactSeconds=15
export const contactLimit=30
const rate=30
const quadrants=[0,1,2,3]
const channels=[1,0,2]
const blank=code=>({code,bpm:null,seconds:0,fps:0,channel:null,signal:[]})

// Four fixed subfields across the central crop. Record means and clipping
// fractions only. Do not change the averaging mask as the pulse varies.
export function fingerFrame(pixels,size,time){
  const n=size*size,zone=new Float64Array(12),valid=new Float64Array(12)
  let red=0
  for(let y=0,i=0;y<size;y++)for(let x=0;x<size;x++,i+=4){
    const j=3*((y>=size/2?2:0)+(x>=size/2?1:0))
    const r=pixels[i],g=pixels[i+1],b=pixels[i+2]
    if(r>42&&r>g*1.12+3&&r>b*1.13+3)red++
    for(let k=0;k<3;k++){
      const v=pixels[i+k]
      zone[j+k]+=v
      if(v>=5&&v<251)valid[j+k]++
    }
  }
  for(let i=0;i<12;i++){zone[i]*=4/n;valid[i]*=4/n}
  const rgb=[0,1,2].map(k=>avg(quadrants.map(j=>zone[3*j+k])))
  let code=null
  if(Math.max(...rgb)<45)code='dark'
  else if(rgb[1]>234&&rgb[0]>247)code='clipped'
  else if(red/n<.82)code='uncovered'
  else if(!channels.some(k=>quadrants.filter(j=>valid[j*3+k]>.42).length>=2))code='clipped'
  return {time,zone,valid,rgb,code}
}

// A Hann spectrum over a wider band prevents out-of-range oscillations
// from being reported as the closest in-range pulse.
function peak(signal){
  const {df,power}=psd(signal,rate,0,5)
  const margin=Math.max(.09,1.4*rate/signal.length)
  let best=0,sum=0,main=0,other=0
  for(let i=Math.ceil(.45/df);i<power.length;i++){
    sum+=power[i]
    if(power[i]>power[best]||best===0)best=i
  }
  for(let i=Math.ceil(.45/df);i<power.length;i++){
    if(Math.abs(i-best)*df<=margin)main+=power[i]
    else other=Math.max(other,power[i])
  }
  const a=power[best-1]||0,b=power[best],c=power[best+1]||0
  const shift=clamp(.5*(a-c)/(a-2*b+c||1),-.5,.5)
  return {bpm:60*(best+shift)*df,fraction:main/(sum+1e-16),ratio:b/(other+1e-16)}
}

function channelData(frames,k){
  const indices=quadrants.map(j=>3*j+k).filter(j=>avg(frames.map(f=>f.valid[j]))>.5)
  if(indices.length<2)return null
  const n=1+Math.round(rate*(frames.at(-1).time-frames[0].time))
  const raw=uniform(frames,n,f=>-avg(indices.map(j=>f.zone[j])))
  const level=-avg(raw)
  if(level<5||level>250)return null
  const step=sd(raw.slice(1).map((v,i)=>v-raw[i]))
  const signal=band(raw,rate)
  const scale=sd(signal)
  if(scale<.025||scale<level*.00032||scale>level*.15||scale<step*.4)return null
  return {indices,signal,scale,level,channel:'RGB'[k]}
}
function scoreChannel(frames,k){
  const data=channelData(frames,k)
  if(!data)return null
  const {indices,signal,level,scale}=data
  const p=peak(signal),beats=p.bpm
  if(beats<44.85||beats>180.15||p.fraction<.42||p.ratio<1.9)return null
  const width=Math.round(signal.length*.59)
  const parts=[signal.slice(0,width),signal.slice(-width)]
  const peaks=parts.map(peak)
  if(parts.some((part,i)=>{
    const q=peaks[i]
    return Math.abs(q.bpm-beats)>Math.max(6,beats*.065)||q.fraction<.37||sd(part)<scale*.38
  }))return null
  // Periodicity, recent energy and spatial agreement are independent gates.
  const lag=Math.round(60*rate/beats)
  const periodic=corr(signal.slice(0,-lag),signal.slice(lag))
  const tail=sd(signal.slice(-2*rate))
  if(periodic<.42||tail<scale*.23||tail>scale*2.4)return null
  if(signal.length<contactSeconds*rate&&(periodic<.52||p.fraction<.51))return null
  let agree=0
  for(const j of indices){
    const local=band(uniform(frames,signal.length,f=>-f.zone[j]),rate)
    if(sd(local)>scale*.12&&corr(local,signal)>.56)agree++
  }
  if(agree<2)return null
  const score=.46*p.fraction+.34*periodic+.12*(agree/indices.length)+.08*Math.min(1,scale/level*180)
  return {stats:{score,agree,zones:indices.length,fraction:p.fraction,ratio:p.ratio,early:peaks[0].bpm,late:peaks[1].bpm},score,bpm:clamp(beats,45,180),signal,relative:scale/level,channel:data.channel}
}

export function fingerAnalysis(frames){
  const end=frames.at(-1)
  if(!end)return blank('waiting')
  const seconds=end.time-frames[0].time
  const fps=seconds>0?(frames.length-1)/seconds:0
  const rejected=frames.find(f=>f.code)
  if(rejected)return blank(rejected.code)
  if(frames.some((f,i)=>!Number.isFinite(f.time)||i&&(f.time<=frames[i-1].time||f.time-frames[i-1].time>.32)))return blank('gap')
  const base={...blank('collect'),seconds,fps}
  if(seconds<7.99)return base
  if(fps<12)return {...base,code:'slow'}
  const ranked=channels.map(k=>scoreChannel(frames,k)).filter(Boolean).sort((a,b)=>b.score-a.score)
  const best=ranked[0]
  if(!best||ranked.some(x=>best.score-x.score<.12&&Math.abs(best.bpm-x.bpm)>8))return {...base,code:'weak'}
  // A nearly identical fractional change across unsaturated colours can
  // be exposure flicker. A single usable channel cannot test this.
  if(ranked.slice(1).some(x=>Math.abs(x.relative/best.relative-1)<.12&&corr(best.signal,x.signal)>.975))
    return {...base,code:'flicker'}
  const {channel,bpm,signal,score}=best
  return {...base,stats:best.stats,code:'ok',channel,bpm:Math.round(bpm*10)/10,signal,fs:rate,quality:score>.78?'good':'fair'}
}

// Preview only. No heart-rate number is derived from this short trace.
export function fingerPreview(frames,channel){
  if(frames.length<8||frames.at(-1).time-frames[0].time<.65)return []
  for(const k of channel?['RGB'.indexOf(channel),...channels]:channels){
    const trial=channelData(frames,k)
    if(trial)return trial.signal
  }
  return []
}

// Discard the entire interval on loss of contact, an exposure jump or a
// timestamp discontinuity. Never splice apart pulses across a missing span.
export function contactSession(duration=contactSeconds){
  let samples=[],previous,readyAt=0,lastCheck=-Infinity,reading=blank('waiting')
  function reset(code){
    previous=null;samples=[];lastCheck=-Infinity
    return reading=blank(code)
  }
  function push(frame){
    const t=frame.time
    if(frame.code)return reset(frame.code)
    if(!Number.isFinite(t))return reset('gap')
    if(previous){
      const dt=t-previous.time
      if(dt<=0||dt>.32)return reset('gap')
      if(frame.rgb.some((v,k)=>Math.abs(v-previous.rgb[k])>Math.max(9,.10*v)))return reset('motion')
    }else readyAt=t+1
    previous=frame
    if(t<readyAt)return reading=blank('settling')
    samples.push(frame)
    while(samples.length>1&&t-samples[1].time>=duration)samples.shift()
    const span=t-samples[0].time
    const due=span>=duration&&reading.seconds<duration
    if(t-lastCheck>=.75||due||span>=8&&reading.seconds<8){
      reading=fingerAnalysis(samples)
      if(reading.bpm)reading.audit=cameraQuality(samples,reading.channel)
      lastCheck=t
    }
    return {...reading,seconds:span,fps:span?(samples.length-1)/span:0,done:span>=duration&&reading.bpm!==null&&lastCheck===t}
  }
  return {push,frames:()=>samples,preview:()=>previous?fingerPreview(samples.filter(f=>f.time>=previous.time-6),reading.channel):[]}
}

export function fingerCSV(result){
  const lines=['time_s,ppg']
  for(let i=0;i<result.signal.length;i++)lines.push((i/result.fs).toFixed(6)+','+result.signal[i].toFixed(7))
  return lines.join('\r\n')
}
