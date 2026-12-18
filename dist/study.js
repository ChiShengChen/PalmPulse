import {researchProfile} from './signal-audit.js'
import {morphology,rateStudy} from './methods.js'
import {decomposition,harmonicsPlus,coupling,loading} from './compare.js'
import {neighbours,sourcesStudy} from './embedding.js'
import {corr,median} from './spectral.js'

export function study(r){
  const m=morphology(r)
  if(m.reason)return {m,reason:m.reason}
  const cache={}
  const read=(name,create)=>cache[name]??=create()
  return {m,
    profile:()=>read('profile',()=>researchProfile(r,m)),
    rates:()=>read('rates',()=>rateStudy(r,m)),
    fit:()=>read('fit',()=>decomposition(m.beats)),
    spectral:()=>read('spectral',()=>harmonicsPlus(m,r)),
    breathing:()=>read('breathing',()=>coupling(m,r)),
    features:()=>read('features',()=>({...neighbours(m,r),mean:m.mean})),
    sources:()=>read('sources',()=>sourcesStudy(m,r)),
    levels:()=>read('levels',()=>loading(m,r))}
}
export function stiffness(delayMs,cm){
  return Number.isFinite(cm)&&cm>=60&&cm<=240&&delayMs>0?10*cm/delayMs:null
}
export function report(r,s,cm){
  if(s.reason)return {reason:s.reason}
  const {m}=s
  return {version:2,advanced:s.profile(),source:r.id,modality:r.kind,site:r.site,channel:r.channel,lamp:r.lamp,
    fs:r.fs,seconds:r.x.length/r.fs,approximate:!!r.approx,reference_bpm:r.hr,reference_breaths_per_min:r.rr,
    annotated_breath_samples:r.annotations,attribution:r.attribution,
    notice:'Research descriptors only. No clinical interpretation. Withheld values are null.',
    bpm:m.bpm,accepted:m.beats.length,candidates:m.candidates,metrics:m.metrics,
    si_m_s:stiffness(m.metrics.delay.value,cm),variability:m.variability,
    accepted_beats:m.beats.map(({ordinal,start,ms,crest,width,ri,delay,apg})=>
      ({ordinal,start_s:start,ms,crest_ms:crest,width_ms:width,ri_pct:ri??null,delay_ms:delay??null,agi:apg?.agi??null})),
    normalized:{median:m.mean,p10:m.low,p90:m.high},sampling:s.rates(),pairedFits:s.fit(),
    harmonics:s.spectral(),respiration:s.breathing(),levels:s.levels(),embeddings:s.features(),separation:s.sources()}
}
const fields=['bpm','crest','width','correlation','a2','a3','entropy']
export function snapshot(r,s,when=Date.now(),context={}){
  if(s.reason||!['finger','video','import'].includes(r.id))return null
  const {m}=s,h=s.spectral()
  const device=/^[A-Za-z0-9_-]{1,18}$/.test(context.device||'')?context.device:''
  return {when,device,context:{sleep:context.sleep>=0&&context.sleep<=24&&Number.isFinite(context.sleep)?context.sleep:null,
    caffeine:!!context.caffeine,exercise:!!context.exercise,rest:!!context.rest},
    shape:m.mean.map(v=>+v.toFixed(4)),ratios:h.rows.slice(1,7).map(v=>v.ratio),
    key:[r.kind,r.site,r.lamp,r.channel,Math.round(r.fs),r.approx?'approx':'timed',h.rows.length,...(device?[device]:[])].join('/'),
    bpm:m.bpm,crest:m.metrics.crest.value,width:m.metrics.width.value,correlation:m.variability.similarity,
    a2:h.rows[1]?.ratio??null,a3:h.rows[2]?.ratio??null,entropy:h.entropy}
}
export function readHistory(store){
  const data=JSON.parse(store.getItem('palmpulse.methods.v1')||'[]')
  if(!Array.isArray(data))throw Error('storage')
  return data.filter(a=>a&&typeof a.key==='string'&&a.key.length<125&&Number.isFinite(a.when)&&a.when>0&&a.when<1e13&&
    fields.every(k=>Number.isFinite(a[k])||a[k]===null)&&
    (!a.shape||Array.isArray(a.shape)&&a.shape.length===101&&a.shape.every(Number.isFinite))&&
    (!a.ratios||Array.isArray(a.ratios)&&a.ratios.length<=6&&a.ratios.every(Number.isFinite))).slice(-100)
}
export function baseline(current,rows){
  const matching=current?rows.filter(v=>v.key===current.key):[]
  const metrics=fields.map(k=>{
    const values=matching.map(r=>r[k]).filter(Number.isFinite)
    const med=values.length>=3?median(values):null
    const mad=med==null?null:median(values.map(v=>Math.abs(v-med)))
    const value=current?.[k]??null
    return {key:k,value,med,mad,z:mad>1e-7&&value!=null?(value-med)/(mad*1.4826):null}
  })
  return {matching,metrics}
}

export function timeline(current,rows,days=30,filter='all',now=Date.now()){
  const subset=rows.filter(r=>r.when<=now&&r.when>=now-days*86400000&&
    (filter==='all'||(filter==='sleep'?r.context?.sleep!=null&&r.context.sleep<6:r.context?.[filter]===true)))
    .sort((a,b)=>a.when-b.when)
  const model=baseline(current,subset),similar=model.matching.filter(r=>r.shape&&current?.shape)
    .map(r=>({when:r.when,correlation:corr(current.shape,r.shape)})).sort((a,b)=>b.correlation-a.correlation)
  const shifts=model.metrics.filter(v=>v.z!=null&&Math.abs(v.z)>=3&&model.matching.length>=7).map(v=>v.key)
  return {...model,shifts,similar:similar.slice(0,3)}
}
