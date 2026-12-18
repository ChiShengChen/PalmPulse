// The note supplies one numeric comparison, not a disease classifier.
// A manual S–T pair is a ruler on the filtered pulse waveform, not an ECG event.
import {siteFields,region} from './sites.js'
import {pulses} from './physio.js'
import {median} from './spectral.js'

export function rateComparison(bpm){
  const value=Number.isFinite(bpm)&&bpm>0?bpm:null
  return {bpm:value,referenceBpm:86,deltaBpm:value===null?null:value-86,
    thresholdBpm:100,over100:value===null?null:value>100}
}

export function experience(r,scope='segment'){
  const full=scope==='recording'
  const source=r.demo?'demo':r.source||'video'
  const signal=r.signal,fs=r.fs,start=r.range?.start??r.start??0
  const ok=!r.code&&Number.isFinite(r.bpm)&&r.bpm>0&&Number.isFinite(fs)&&fs>0&&
    Number.isFinite(start)&&signal?.length>1&&signal.every(Number.isFinite)&&(full||!!r.pulse)
  const estimated=!!(r.approx||r.offline)
  const gap=!!r.frameGap||(Array.isArray(r.frames)&&r.frames.some((f,i)=>i>0&&f.time-r.frames[i-1].time>=.115))
  const nativeRate=r.fps??fs
  const timing=ok&&!estimated&&!gap&&nativeRate>=23.5
  const pulse=ok&&(r.pulse||(timing&&signal.length/fs>=30?pulses(signal,fs,r.bpm,null,true):null))
  const pp=timing&&pulse?.prv?pulse.beats.filter(b=>b.ok&&Number.isFinite(b.ms)&&b.ms>0).map(b=>b.ms):[]
  return {
    source,scope,target:r.target||region(),available:!!ok,
    startS:ok?start:null,endS:ok?start+(signal.length-1)/fs:null,
    sampleCount:ok?signal.length:0,fs:ok?fs:null,stepMs:ok?1000/fs:null,
    timing:!ok?'unavailable':estimated?'estimated':gap?'gaps':nativeRate<23.5?'low_rate':'sample_grid',
    rate:rateComparison(ok?r.bpm:null),
    opticalPpi:{medianMs:pp.length?median(pp):null,count:pp.length},
    rrNote:{comparison:'> 10',unit:null,definition:null,status:'pending',evaluated:false},
    pulseST:{references:[300,400,500],unit:null,landmarks:null,status:'pending',evaluated:false,manual:null},
    notice:'中醫經驗筆記，僅作數值對照。光學脈波無法判讀心電圖 ST 段、R–R 間期或疾病風險。'
  }
}

// Sample indices are relative to the active signal, times to the original video.
// No interpolation, fabricated landmarks, or inference of the note's units.
export function manualPair(card,s,t){
  if(!card.available||!Number.isInteger(s)||!Number.isInteger(t)||s<0||t<=s||t>=card.sampleCount)return null
  return {method:'manual',sIndex:s,tIndex:t,sTimeS:card.startS+s/card.fs,
    tTimeS:card.startS+t/card.fs,durationMs:1000*(t-s)/card.fs,stepMs:card.stepMs,timing:card.timing}
}

export function experienceRow(card){
  const {source,scope,rate,opticalPpi,pulseST,timing}=card,pair=pulseST.manual
  return {source,scope,...siteFields(card.target),start_s:card.startS,end_s:card.endS,bpm:rate.bpm,reference_bpm:rate.referenceBpm,
    difference_bpm:rate.deltaBpm,over_100_bpm:rate.over100,ppi_median_ms:opticalPpi.medianMs,
    ppi_count:opticalPpi.count,rr_rule:'pending',st_rule:'pending',timing,sample_step_ms:card.stepMs,
    manual_s_s:pair?.sTimeS,manual_t_s:pair?.tTimeS,manual_st_ms:pair?.durationMs}
}
