import {csvField} from './csv.js'
import {region,siteFields} from './sites.js'
import {experience,experienceRow,rateComparison} from './experience.js'
import {band,analyze,uniform,pos,robust,clamp} from './rppg.js'
import {tau,vec,avg,sd,median,psd,stft,wavelets,hilbertMaps} from './spectral.js'
import {windows,pulses} from './physio.js'
import {maps,coupling} from './spatial.js'
import {separate,maskedGraph} from './sources.js'
import {model} from './gains.js'

export function simulate(template,seconds=75){
  // Input is the feature grid of the illustrative palm. Modulate the measurements
  // before running the exact same extraction, quality, timing and mapping code.
  const out=[],fs=30,{W,H}=template
  for(let i=0;i<=seconds*fs;i++){
    const t=i/fs,breath=tau*.22*t,q=tau*74/60*t+.12*Math.sin(breath)+.32*Math.sin(tau*.057*t)
    const amp=1+.26*Math.sin(breath),base=1+.003*Math.cos(breath)+.001*Math.sin(.07*t)
    const zones=template.zones.map((v,j)=>{
      const u=q+.048*Math.floor(j/3),k=[.25,1,.43][j%3]
      return v*(base+.008*k*amp*(Math.sin(u)+.17*Math.cos(2*u))+.00048*Math.sin(t*(j+5.3)+j))
    })
    const map=template.map.slice(),green=template.green.slice()
    for(let j=0;j<map.length;j++){
      if(!Number.isFinite(map[j]))continue
      const x=j%W/W,y=Math.floor(j/W)/H,u=q+.52*(x-.5)+.85*(y-.5)
      const d=.008*(.9+.27*Math.cos(7*x+6*y)+.20*Math.sin(21*x-8*y))*amp*Math.sin(u)
      const noise=.0019*Math.cos(11*t+j*2.177)+.0015*Math.sin(5.7*t+.21*j)
      map[j]+=.69*d+noise;green[j]=Math.round(green[j]*(base+d+noise))
    }
    out.push({...template,time:t,map,green,zones,bg:.001*Math.sin(.9*t),bgLight:4+.001*Math.cos(.7*t),light:template.light*base})
  }
  return out
}
function longest(w){
  let current=null,best=null
  for(const entry of w){
    if(!entry.bpm){current=null;continue}
    if(!current)current={start:entry.start,end:entry.end}
    else current.end=entry.end
    if(!best||current.end-current.start>best.end-best.start)best={...current}
  }
  return best
}
export function analyzeStudy(frames,source='video',approx=false,pick=-1){
  const result=studyCore(frames,source,approx,pick)
  result.target=source==='demo'?{site:'palm',label:'手掌',roi:null}:frames[0]?.target||region()
  result.experience=experience(result)
  return result
}
function studyCore(frames,source,approx,pick){
  const series=windows(frames),valid=series.filter(r=>r.bpm),range=longest(series)
  const study={format:'PalmPulse 2',source,approx,series,accepted:valid.length,frames:frames.length,model,selected:pick,
    metadata:{version:'2.2.0',windowSeconds:12,stepSeconds:2,interval:'Nominal 95% single sinusoid, uncalibrated',
      units:{bpm:'beats/min',rpm:'breaths/min',ibi:'ms',lag:'ms',phase:'degrees',acdc:'percent',power:'ms^2 for PRV'},
      limits:'Research only. Optical indices are relative. No clinical validation or site-specific video benchmark.'},
    duration:frames.length?frames.at(-1).time-frames[0].time:0}
  if(!range)return study
  let chosen=pick>=0?series[pick]:valid.filter(a=>a.start>=range.start&&a.end<=range.end).reduce((a,b)=>a.sqi>b.sqi?a:b)
  if(!chosen?.bpm)return study
  if(pick>=0)Object.assign(range,{start:chosen.start,end:chosen.end})
  const slice=r=>frames.filter(f=>f.time>=r.start-1e-6&&f.time<=r.end+1e-6)
  const part=slice(range),n=part.length,fs=(n-1)/(range.end-range.start)
  const channels=[],color=[[],[],[]]
  for(let z=0;z<5;z++){
    if(part.filter(f=>f.weights[z]>=60).length<.9*n){channels.push(null);continue}
    const rgb=[0,1,2].map(k=>uniform(part,n,f=>f.weights[z]>=60?f.zones[z*3+k]:NaN))
    const row=band(pos(rgb,fs),fs)
    if(sd(row)<.000043){channels.push(null);continue}
    channels.push(robust(row))
    rgb.forEach((a,k)=>color[k].push(a))
  }
  const rows=channels.filter(Boolean)
  if(rows.length<3)return {...study,missing:'連續片段的有效分區不足，請選取較短的有效時間窗。'}
  const bpm=median(valid.filter(a=>a.start>=range.start&&a.end<=range.end).map(a=>a.bpm))
  const rgb=color.map(list=>vec(n,i=>avg(list.map(a=>a[i]))))
  const light=part.filter(f=>Number.isFinite(f.bgLight)).length>=n*.9?uniform(part,n,f=>f.bgLight):new Float64Array(n).fill(NaN)
  const motion=uniform(part,n,f=>Math.hypot(f.cx-part[0].cx,f.cy-part[0].cy))
  const x=avgSignal(rows,n)
  const frameGap=part.some((v,i)=>i&&v.time-part[i-1].time>=.115)
  const timing=!approx&&!frameGap
  const pulse=pulses(x,fs,bpm,rgb[1],timing)
  const pair=channels.map(a=>channels.map(b=>a&&b?coupling(a,b,fs,bpm/60):null))
  const view=slice(chosen),fps=(view.length-1)/(chosen.end-chosen.start)
  return {...study,range,fs,frameGap,bpm,pulse,chosen,pair,waves:channels.map(row=>row?Array.from(row):null),
    signal:Array.from(x),graph:maskedGraph(channels,fs),sources:separate(rgb,fs,x,light,motion),
    spatial:maps(view,fps,chosen.bpm),fft:psd(x,fs),welch:psd(x,fs,10),stft:stft(x,fs),
    wavelets:wavelets(x,fs),hilbert:hilbertMaps(x,fs),trained:hilbertMaps(x,fs,model.gains)}
}
function avgSignal(rows,n){return vec(n,i=>avg(rows.map(x=>x[i])))}
export function csvRows(study,which,display=v=>v){
  let data
  if(which==='experience')data=[experienceRow(study.experience)]
  else if(which==='windows')data=study.series.map(({interval,...r})=>{
    const rate=rateComparison(r.bpm)
    return {...r,low:interval?.[0],high:interval?.[1],difference_vs_86_bpm:rate.deltaBpm,over_100_bpm:rate.over100}
  })
  else if(which==='beats')data=study.pulse.beats.map(b=>({t_s:study.range.start+b.t,relative:b.amp,ibi_ms:b.ms,valid:+b.ok}))
  else if(which==='spatial')data=study.spatial.points
  else if(which==='sources'){
    const c=study.sources.channels
    const pairs=Object.entries(study.sources.methods).flatMap(([k,v])=>v.map(item=>[k+'_'+item.component,item.signal]))
    data=study.signal.map((v,i)=>Object.fromEntries([['time_s',study.range.start+i/study.fs],['pulse',v],['d1',study.pulse.d1[i]],['d2',study.pulse.d2[i]],...[...Object.entries(c),...pairs].map(([k,y])=>[k,y[i]])]))
  }
  if(!data?.length)return ''
  if(which!=='experience'&&study.target){
    const fields=siteFields(study.target)
    data=data.map(row=>({...fields,...row}))
  }
  const keys=Array.from(new Set(data.flatMap(Object.keys)))
  const fmt=v=>v==null?'':typeof v==='number'?(Number.isFinite(v)?Number(v.toFixed(7)):''):csvField(display(v))
  return [keys.join(','),...data.map(r=>keys.map(k=>fmt(r[k])).join(','))].join('\r\n')
}
