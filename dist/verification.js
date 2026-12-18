import {rgbClips,rgbSource,monitorHR,monitorSource} from './reference-clips.js'
import {reviewWindows} from './window-review.js'
import {avg,median,sd} from './spectral.js'
import {parseRecording} from './atlas.js'
import {morphology} from './methods.js'
import {harmonicsPlus} from './compare.js'

export const vocabulary=['slow','fast','smooth','rough','taut','surging','fine','intermittent','irregular','floating','deep','other','uncertain']
const code=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,32}$/.test(x)
export function rating(row){
  return code(row.record)&&code(row.rater)&&vocabulary.includes(row.label)&&
    ['left','right','na'].includes(row.side)&&['cun','guan','chi','na'].includes(row.site)&&
    ['light','middle','deep','na'].includes(row.level)&&
    ['optical','pressure','blind','demo'].includes(row.modality)
}
export function adjudicate(rows){
  if(!Array.isArray(rows)||rows.length>5000||rows.some(r=>!r||!rating(r)))throw Error('labels')
  const byCase=new Map(),pairs=new Map()
  for(const r of rows){
    const id=[r.record,r.side,r.site,r.level,r.modality].join('/')
    if(!byCase.has(id))byCase.set(id,new Map())
    const batch=byCase.get(id)
    if(batch.has(r.rater)||batch.size>=30)throw Error('duplicate')
    batch.set(r.rater,r.label)
  }
  for(const batch of byCase.values()){
    const who=[...batch.keys()].sort()
    for(let i=0;i<who.length;i++)for(let j=0;j<i;j++){
      const key=who[j]+' / '+who[i]
      if(!pairs.has(key))pairs.set(key,[])
      pairs.get(key).push([batch.get(who[j]),batch.get(who[i])])
    }
  }
  const scores=Array.from(pairs,([pair,choices])=>{
    const n=choices.length
    const count=(label,i)=>choices.filter(r=>r[i]===label).length
    const expected=vocabulary.reduce((p,v)=>p+count(v,0)*count(v,1),0)/(n*n)
    const agree=choices.filter(r=>r[0]===r[1]).length/n
    return {pair,n,agree,kappa:n>=2&&expected<1?(agree-expected)/(1-expected):null}
  })
  return {cases:byCase.size,ratings:rows.length,pairs:scores}
}
export function rateReference(text,offset=0){
  if(text.length>12000000||!Number.isFinite(offset)||Math.abs(offset)>3600)throw Error('timing')
  const [head,...lines]=text.trim().split(/\r?\n/)
  if(!['time_s,bpm','r_peak_s','time_s,ecg'].includes(head)||lines.length<3||lines.length>121000)throw Error('header')
  const rows=lines.map(line=>line.split(',').map(v=>v.trim()?Number(v):NaN))
  if(rows.some((a,i)=>a.length!==(head==='r_peak_s'?1:2)||a.some(v=>!Number.isFinite(v)||Math.abs(v)>1e9)||i&&rows[i-1][0]>=a[0]))throw Error('format')
  let ref=rows.map(v=>[v[0]-offset,v[1]]),type='bpm'
  let events=null
  if(head==='time_s,bpm'){
    if(ref.some(v=>v[1]<20||v[1]>260))throw Error('range')
  }else{
    let times=ref.map(a=>a[0])
    type='peaks'
    if(head==='time_s,ecg'){
      type='auto'
      const fs=(times.length-1)/(times.at(-1)-times[0])
      if(fs<99.9||fs>1001||times.some((t,i)=>i&&Math.abs((t-times[i-1])*fs-1)>.08))throw Error('rate')
      const w=Math.round(fs*.08),energy=ref.map((v,i)=>i?(v[1]-ref[i-1][1])**2:0)
      let sum=0
      const envelope=energy.map((v,i)=>{sum+=v-(energy[i-w]||0);return sum})
      const threshold=median(envelope)+.7*sd(envelope)
      const picks=[]
      for(let i=w;i<envelope.length-1;i++){
        if(envelope[i]<threshold||envelope[i]<envelope[i-1]||envelope[i]<=envelope[i+1])continue
        if(i-picks.at(-1)<.28*fs){
          if(envelope[i]>envelope[picks.at(-1)])picks.pop()
          else continue
        }
        picks.push(i)
      }
      times=picks.map(i=>times[i-Math.floor(w/2)])
    }
    events=times
    ref=times.slice(1).map((t,i)=>[t,60/(t-times[i]),times[i]]).filter(v=>v[1]>=25&&v[1]<=220)
  }
  return {ref,type,events}
}

export function targetWindow(ref,t){
  const target=ref.filter(([end,,begin])=>end>=t&&end<t+10&&(begin==null||begin>=t))
  const status=target.length<5?'few':
      target.at(-1)[0]-target[0][0]<7?'span':
      target.some((v,i)=>i&&v[0]-target[i-1][0]>=2.5)?'gap':null
  // Use the same median RR convention as the held-out QRS benchmark.
  const reference=status?null:target[0][2]==null?median(target.map(v=>v[1])):
    60/median(target.map(([end,,begin])=>end-begin))
  return {status,reference,refCount:target.length}
}

export function pairedReference(r,m,text,offset=0){
  if(text.length>12000000||!Number.isFinite(offset)||Math.abs(offset)>3600||r.approx||r.missing?.length)throw Error('timing')
  const [head,...lines]=text.trim().split(/\r?\n/)
  const span=r.x.length/r.fs
  if(head.startsWith('time_s,pressure_mmhg')){
    if(r.kind==='pressure')throw Error('source')
    const ref=parseRecording(text),mr=morphology(ref)
    if(mr.reason||ref.approx||ref.missing?.length||ref.kind!=='pressure')throw Error('pressure')
    const t0=Number(lines[0].split(',')[0])
    // Offset is reference time at the start of the optical series. Both
    // records must cover the same acquisition for baseline ratios.
    if(Math.abs(t0-offset)>.15||Math.abs(ref.x.length/ref.fs-span)>.15)throw Error('timing')
    const a=harmonicsPlus(m,r),b=harmonicsPlus(mr,ref)
    const shared=Math.min(a.rows.length,b.rows.length)
    return {type:'pressure',offset,bpm:mr.bpm,delta:m.bpm-mr.bpm,
      rows:a.rows.slice(0,shared).map((v,i)=>({order:i+1,ratio:v.ratio,other:b.rows[i].ratio,
        cn:v.cn,otherCn:b.rows[i].cn,wcv:v.wcv,otherWcv:b.rows[i].wcv}))}
  }
  const {ref,type,events}=rateReference(text,offset)
  if(!ref.some(([t])=>t>=0&&t<span))throw Error('overlap')
  const windows=[],review=reviewWindows(r)
  for(let t=0;Math.round((t+10)*r.fs)<=r.x.length;t+=10){
    const {status,reference,refCount}=targetWindow(ref,t)
    const beats=m.beats.filter(b=>b.peakStart>=t&&b.peakEnd<t+10)
    const bpm=beats.length>=4&&beats.reduce((s,b)=>s+b.interval,0)>=4500?60000/median(beats.map(v=>v.interval)):null
    const win=review?.windows[windows.length],candidate=win?.bpm??null
    windows.push({start:t,end:t+10,bpm,beats:beats.length,reference,refCount,
      status:status||(bpm==null?'beats':'paired'),delta:reference!=null&&bpm!=null?bpm-reference:null,
      reviewBpm:candidate,reviewStatus:win?.reason??(win?'pass':'unavailable'),
      reviewDelta:reference!=null&&candidate!=null?candidate-reference:null})
  }
  const eligible=windows.filter(v=>v.reference!=null).length
  function stats(field){
    const d=windows.map(v=>v[field]).filter(Number.isFinite),n=d.length
    return {n,coverage:eligible?n/eligible:null,within5:d.filter(v=>Math.abs(v)<=5).length,
      mae:n?avg(d.map(Math.abs)):null,bias:n?avg(d):null,rmse:n?Math.sqrt(avg(d.map(x=>x*x))):null}
  }
  return {type,offset,windows,total:windows.length,eligible,unused_s:Math.max(0,span-10*windows.length),
    ...stats('delta'),review:review?{model:review.model,cut:review.cut,...stats('reviewDelta')}:null,
    events:events?.filter(t=>t>=0&&t<span)??null}
}

// Only the embedded records have known contemporaneous references. Imported
// files never inherit a reference based on their name or on a matching rate.
export function referenceExample(r){
  if(r?.kind==='bidmc'&&Object.hasOwn(monitorHR,r.id)){
    const csv=['time_s,bpm',...monitorHR[r.id].flatMap((v,i)=>Number.isFinite(v)?[i+','+v]:[])].join('\n')
    return {csv,attribution:monitorSource,kind:'monitor'}
  }
  if(r?.standardRGB&&Object.hasOwn(rgbClips,r.id)){
    const csv=['r_peak_s',...rgbClips[r.id].qrsMs.map(t=>t/1000)].join('\n')
    return {csv,attribution:rgbSource,kind:'qrs'}
  }
  return null
}
export function compareExample(r,m){
  const ref=referenceExample(r)
  if(!ref)throw Error('example')
  return {...pairedReference(r,m,ref.csv,0),sample:r.id,attribution:ref.attribution}
}
