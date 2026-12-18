// The contact camera sees one covered lens. Keep its original frame clock,
// measured channel and polarity. There is no background or moving skin mask.
import {fingerHarmonics} from './harmonics.js'
import {fingerAnalysis} from './contact.js'
import {tileCount} from './contact-color.js'
import {syncStudy} from './sync.js'
import {experience} from './experience.js'
import {avg,sd,corr,psd,stft,wavelets,hilbertMaps} from './spectral.js'
import {band,uniform,robust,spectrum} from './rppg.js'
import {posterior,pulses} from './physio.js'
import {separate,maskedGraph,components} from './sources.js'
import {maps,coupling} from './spatial.js'
import {model} from './gains.js'

const weak='此區曝光或脈波品質不足。'
export const quadrantNote='A–D 是同一指尖的四個畫面分區。只能比較影像波動，無法測得不同身體部位的傳遞時間。'
const quality=r=>r.quality==='good'?'良好':'普通'
const target={site:'finger',label:'指尖量測',roi:null}
const gaps=frames=>frames.some((f,i)=>i&&f.time-frames[i-1].time>=.115)
export function fingerRecord(r,lamp){
  const record={...r,source:'fingertip',target,lamp,frameGap:gaps(r.frames)}
  record.harmonics=fingerHarmonics(record)
  record.experience=experience({...record,code:r.bpm?null:r.code},'recording')
  return record
}
export function contactGroups(record){
  const k=record.channel?'RGB'.indexOf(record.channel):-1
  return ['指尖左上','指尖右上','指尖左下','指尖右下'].map((label,i)=>{
    const target={site:'finger',label,roi:[(i%2)/2,Math.floor(i/2)/2,.5,.5]},j=3*i+k
    return record.frames.map(f=>({time:f.time,target,level:k<0?null:f.zone[j],usable:k>=0&&f.valid[j]>.5}))
  })
}
function localPulse(frames,span){
  const n=frames.length,fs=(n-1)/span
  const fail={code:'weak',reason:weak,bpm:null,zones:1}
  if(frames.some(f=>!f.usable))return fail
  const raw=uniform(frames,n,f=>-f.level),y=band(raw.slice(),fs)
  if(sd(y)<Math.max(.025,-avg(raw)*.00032))return fail
  const p=spectrum(y,fs),half=Math.round(n*.59)
  if(p.fraction<.42||p.ratio<1.9||[y.slice(0,half),y.slice(-half)].some(v=>Math.abs(spectrum(v,fs).bpm-p.bpm)>6))return fail
  return {bpm:p.bpm,signal:robust(y),quality:p.fraction>.65?'良好':'普通',zones:1,reason:''}
}
export function contactSync(groups,channel,approx){
  const r=syncStudy(groups,'fingertip',approx,localPulse)
  return {...r,channel,notice:quadrantNote+' '+r.notice}
}

function score(frames,r){
  const k='RGB'.indexOf(r.channel),light=r.channel?frames.map(f=>f.rgb[k]):[]
  const a=r.stats
  return {start:frames[0].time,end:frames.at(-1).time,bpm:r.bpm,status:r.code,reason:r.bpm?'':weak,
    channel:r.channel,quality:r.bpm?quality(r):'不足',agree:a?.agree??0,sqi:a?Math.round(100*a.score):0,
    snr:a?10*Math.log10(a.fraction/Math.max(1e-9,1-a.fraction)):null,
    consistency:a?Math.abs(a.early-a.late):null,shift:null,lightCV:a?sd(light)/avg(light):null,
    interval:a?posterior(r.signal,r.fs):null}
}

// Four disjoint corner regions and the central square are derived from the
// actual 8 × 8 grid. Never reconstruct any missing channel from the pulse.
function regions(frames,k,fs){
  const w=tileCount
  const pixels=frames.map(f=>{
    const green=new Float32Array(w*w),map=new Float32Array(w*w)
    for(let i=0;i<map.length;i++){
      const v=f.grid[3*i+k]
      green[i]=256*v
      map[i]=v>0?-Math.log(v/255):NaN
    }
    return {time:f.time,green,map,W:w,H:w,cx:0,cy:0}
  })
  const waves=[[3,3],[0,0],[6,0],[0,6],[6,6]].map(([x,y])=>{
    const i=x+y*w
    const read=f=>(f.map[i]+f.map[i+1]+f.map[i+w]+f.map[i+w+1])/4
    if(pixels.some(f=>!Number.isFinite(read(f))))return null
    const y0=band(uniform(pixels,frames.length,read),fs)
    return sd(y0)>.00005?robust(y0):null
  })
  return {waves,pixels}
}

// A replay is a series of relative band-limited changes on fixed tiles.
// The original frame timestamps, rather than the slower colour sample rate,
// determine the filtering. Use one amplitude scale across the entire grid.
export function contactTiles({frames,channel,signal,fs}){
  const k='RGB'.indexOf(channel),side=tileCount
  const traces=Array.from({length:side*side},(_,j)=>{
    const i=3*j+k
    if(frames.some(f=>!Number.isFinite(f.grid[i])))return null
    const wave=band(uniform(frames,signal.length,f=>-Math.log(f.grid[i])),fs)
    return sd(wave)>.00005&&corr(wave,signal)>.5?wave:null
  })
  const scale=2*avg(traces.filter(Boolean).map(sd))||1
  return t=>{
    const i=Math.min(signal.length-1,Math.max(0,Math.round(t*fs)))
    return traces.map(y=>y?Math.max(-1,Math.min(1,y[i]/scale)):null)
  }
}

function sources(frames,r,rgb){
  const label='PPG '+r.channel
  // RGB mixtures require simultaneous headroom. A pulse can still be
  // measured on one channel when, for example, red clips under a torch.
  const usable=frames.every(f=>f.valid.every(v=>v>=.6)&&f.rgb[0]<250&&f.rgb[1]>=12)
  const k='RGB'.indexOf(r.channel)
  if(usable)return separate(rgb,r.fs,r.signal,null,null,label,k)
  const main={component:1,peak:r.bpm,fraction:r.stats.fraction,corr:1,signal:Array.from(r.signal)}
  const channels=Object.fromEntries(rgb.map((a,k)=>['RGB'[k],Array.from(a)]))
  for(const [key,wave] of Object.entries(components(rgb[k],r.fs)))channels[key]=Array.from(wave)
  return {methods:{[label]:[main]},channels,rank:null,limited:true}
}

// Quantized contact video can produce matching AM and IBI aliases even on
// a constant pulse. Require a directly measured, resolvable baseline change
// at the same frequency. Half of a camera level is a conservative guard,
// not a physiological threshold.
function contactRespiration(pulse,baseline,fs,validClock){
  const {estimates}=pulse.resp
  const dc=estimates.find(v=>v.source==='DC')
  const group=dc?estimates.filter(v=>Math.abs(v.rpm-dc.rpm)<=2):[]
  pulse.resp.rpm=null
  if(!validClock||group.length<2)return
  const mean=avg(baseline),omega=2*Math.PI*dc.rpm/(60*fs)
  let re=0,im=0
  for(let i=0;i<baseline.length;i++){
    const v=baseline[i]-mean
    re+=v*Math.cos(i*omega);im+=v*Math.sin(i*omega)
  }
  if(2*Math.hypot(re,im)/baseline.length>=.5)pulse.resp.rpm=avg(group.map(v=>v.rpm))
}

export function contactStudy(frames,approx=false,pick=-1){
  const first=frames[0].time,last=frames.at(-1).time,series=[]
  let chosen,part,r
  for(let t=first;;t+=2){
    const left=Math.max(first,Math.min(t,last-12))
    const segment=frames.filter(f=>f.time>=left-1e-5&&f.time<=left+12.00001)
    const reading=fingerAnalysis(segment),entry=score(segment,reading)
    if(pick===series.length){chosen=entry;part=segment;r=reading}
    series.push(entry)
    if(t>=last-12-.04)break
  }
  const study={format:'PalmPulse 2',source:'fingertip',target,approx,frames:frames.length,model,selected:pick,
    duration:last-first,series,accepted:series.filter(a=>a.bpm).length,
    metadata:{method:'Contact PPG',windowSeconds:12,stepSeconds:2,interval:'Nominal 95% single sinusoid, uncalibrated',
      limits:'Within-recording optical measurements only. No clinical validation. No background, displacement or inter-site transit time.'}}
  if(pick<0){part=frames;r=fingerAnalysis(part);chosen=score(part,r)}
  if(r)study.harmonics=fingerHarmonics({...r,frames:part,approx})
  if(!r?.bpm)return {...study,missing:weak,experience:experience(study)}
  const {signal:x,fs,fps,bpm,channel}=r,k='RGB'.indexOf(channel)
  const frameGap=gaps(part),timing=!approx&&!frameGap&&fps>=23.5
  const rgb=[0,1,2].map(j=>uniform(part,x.length,f=>f.rgb[j]))
  const pulse=pulses(x,fs,bpm,rgb[k],timing)
  contactRespiration(pulse,rgb[k],fs,!approx&&!frameGap)
  const {waves,pixels}=regions(part,k,fps)
  const pair=waves.map(a=>waves.map(b=>a&&b?coupling(a,b,fps,bpm/60):null))
  const spatial=maps(pixels,fps,bpm)
  if(!timing){
    for(const p of spatial.points)p.lag=null
    for(const p of pair.flat())if(p)p.lag=null
  }
  const report={...study,range:{start:chosen.start,end:chosen.end},chosen,bpm,fs,fps,channel,frameGap,pulse,
    signal:Array.from(x),pair,spatial,waves:waves.map(y=>y?Array.from(y):null),waveFs:fps,
    graph:maskedGraph(waves,fps),sources:sources(part,r,rgb),fft:psd(x,fs),welch:psd(x,fs,10),stft:stft(x,fs),
    wavelets:wavelets(x,fs),hilbert:hilbertMaps(x,fs),trained:hilbertMaps(x,fs,model.gains)}
  report.experience=experience(report)
  return report
}
