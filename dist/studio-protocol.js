import {parseRecording} from './atlas.js'
import {morphology} from './methods.js'
import {pairedReference} from './verification.js'
import {clipPair,clipWindows} from './clip-review.js'
import {agreement} from './studio-math.js'
import {csvField} from './csv.js'
import {compareClip} from './trial.js'

export function parsePlan(text){
  if(!text||text.length>1500)throw Error('plan')
  let time=0
  const steps=text.trim().split(/\r?\n/).map(line=>{
    const [label,raw,...extra]=line.split(',').map(s=>s.trim())
    const seconds=Number(raw)
    if(!label||label.length>45||extra.length||!Number.isInteger(seconds)||seconds<1||seconds>1800)throw Error('plan')
    const start=time
    time+=seconds
    return {start,end:time,label}
  })
  if(steps.length>20||time>3600)throw Error('plan')
  return steps
}
export function phaseAt(steps,t){
  return steps.find(row=>t>=row.start&&t<row.end)||null
}
export function matchFiles(files){
  const base=new Map(),refs=new Map()
  for(const file of files){
    const key=file.name.toLowerCase(),ref=key.endsWith('.ref.csv')
    if(!/\.(mp4|m4v|mov|webm|csv|json)$/i.test(key))throw Error('format')
    const stem=key.replace(ref?/\.ref\.csv$/:/\.[^.]+$/,'')
    const map=ref?refs:base
    if(!stem||map.has(stem))throw Error('duplicate')
    map.set(stem,file)
  }
  if(base.size>40||[...refs.keys()].some(k=>!base.has(k)))throw Error('match')
  return [...base].map(([id,file])=>({id,file,reference:refs.get(id)}))
}
// Anchor pairs are clock readings (optical=0 and one optional shared marker).
// The reference is always mapped into the optical clock. Never maximize agreement.
export function alignClock(text,offset,optical=null,reference=null){
  if(!Number.isFinite(offset)||Math.abs(offset)>3600)throw Error('offset')
  if(optical==null&&reference==null)return {text,offset,scale:1}
  const scale=(reference-offset)/optical
  if(!(optical>0)||!Number.isFinite(reference)||!Number.isFinite(scale)||scale<.95||scale>1.05)throw Error('drift')
  const [header,...lines]=text.trim().split(/\r?\n/)
  const mapped=lines.map(line=>{
    const [t,...v]=line.split(',')
    if(!t.trim()||!Number.isFinite(+t))throw Error('time')
    return [(+t-offset)/scale,...v].join(',')
  })
  return {offset:0,scale,text:[header,...mapped].join('\n')}
}
export function measurePairs(windows,key='bpm'){
  return agreement(windows.map(w=>[w.reference,w[key]]))
}
export function auditWave(r,ref,offset=0){
  const m=morphology(r)
  if(m.reason)throw Error(m.reason)
  if(!ref)return {bpm:m.bpm,source:r.kind,windows:[],status:'unpaired'}
  const p=pairedReference(r,m,ref,offset)
  if(!p.windows)throw Error('reference')
  return {bpm:m.bpm,source:r.kind,windows:p.windows,status:p.n?'ok':'no_pairs'}
}
export function auditMovie(r,ref,offset=0){
  const windows=clipWindows(r)
  if(!windows)throw Error('video')
  const p=ref?clipPair(windows,ref,offset):windows
  const trials=ref?compareClip(r).map((w,i)=>({...w,reference:p.windows[i].reference,referenceStatus:p.windows[i].referenceStatus})):[]
  return {bpm:r.bpm,source:'video',site:p.site,type:p.type,trials,status:!r.bpm?r.code||'rejected':!ref?'unpaired':p.paired?'ok':'no_pairs',
    windows:p.windows,approximate:p.approximate}
}
export async function runFile(item,signal,target,offset,progress,media){
  const {file,reference}=item
  if(reference?.size>12e6||!Number.isFinite(offset))throw Error('format')
  const text=reference?(await reference.text()).replace(/^\uFEFF/,''):null
  if(reference&&!text?.trim())throw Error('reference')
  if(signal.aborted)throw Error('cancel')
  if(/\.(csv|json)$/i.test(file.name)){
    if(file.size>12e6)throw Error('size')
    const r=parseRecording(await file.text())
    return auditWave(r,text,offset)
  }
  const {loadVideo,release,scan}=media
  const {video,duration,trimmed}=await loadVideo(file,signal)
  try{
    const r=await scan(video,duration,signal,progress,target,false)
    return {...auditMovie(r,text,offset),trimmed,target}
  }finally{release(video)}
}
export function pairedCSV(runs){
  const lines=['record,source,status,offset_s,clock_scale,start_s,end_s,gate,primary_bpm,review_bpm,reference_bpm,error_bpm,review_error_bpm,subject,device']
  for(const r of runs)for(const w of r.windows.length?r.windows:[{}]){
    const id=String(r.id).replace(/[\r\n]/g,' ').replace(/^\s*[=+@-]/,"'$&")
    lines.push([id,r.source,r.status,r.offset,r.scale??1,w.start,w.end,w.status,w.bpm,w.reviewBpm,w.reference,w.delta,w.reviewDelta,r.subject,r.device].map(csvField).join(','))
  }
  return lines.join('\r\n')
}
export function pooled(runs){
  const windows=runs.flatMap(r=>r.windows)
  const shared=windows.filter(r=>[r.reference,r.bpm,r.reviewBpm].every(Number.isFinite))
  return {total:windows.length,eligible:windows.filter(w=>Number.isFinite(w.reference)).length,
    primary:measurePairs(windows),review:measurePairs(windows,'reviewBpm'),
    commonPrimary:measurePairs(shared),commonReview:measurePairs(shared,'reviewBpm')}
}
