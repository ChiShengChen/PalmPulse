import {morphology,rateStudy} from './methods.js'
import {decomposition,harmonicsPlus,coupling,loading} from './compare.js'
import {neighbours,sourcesStudy} from './embedding.js'
import {median} from './spectral.js'

export function study(r){
  const m=morphology(r)
  if(m.reason)return {m,reason:m.reason}
  const cache={}
  const read=(name,create)=>cache[name]??=create()
  return {m,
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
  return {version:1,source:r.id,modality:r.kind,site:r.site,channel:r.channel,lamp:r.lamp,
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
export function snapshot(r,s,when=Date.now()){
  if(s.reason||!['finger','video','import'].includes(r.id))return null
  const {m}=s,h=s.spectral()
  return {when,key:[r.kind,r.site,r.lamp,r.channel,Math.round(r.fs),r.approx?'approx':'timed',h.rows.length].join('/'),
    bpm:m.bpm,crest:m.metrics.crest.value,width:m.metrics.width.value,correlation:m.variability.similarity,
    a2:h.rows[1]?.ratio??null,a3:h.rows[2]?.ratio??null,entropy:h.entropy}
}
export function readHistory(store){
  const data=JSON.parse(store.getItem('palmpulse.methods.v1')||'[]')
  if(!Array.isArray(data))throw Error('storage')
  return data.filter(a=>a&&typeof a.key==='string'&&a.key.length<125&&Number.isFinite(a.when)&&a.when>0&&a.when<1e13&&
    fields.every(k=>Number.isFinite(a[k])||a[k]===null)).slice(-100)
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
