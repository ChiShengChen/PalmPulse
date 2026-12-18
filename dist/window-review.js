// Secondary evidence only. Never replace a primary readout or override a rejection.
import {channelCandidates,chooseChannel} from './channel-features.js'
import {rgbResults} from './rgb-results.js'
import {quality,assess} from './checks.js'
import {decimate} from './methods.js'
import {vec,sd} from './spectral.js'

const windowS=10
export function reviewInputs(r,start){
  const fs=r.fs,first=Math.round(start*fs),end=Math.round((start+windowS)*fs)
  if(r.approx||r.missing?.length)return {reason:'timing'}
  if(fs<24.99||fs>500.1||end>r.x.length)return {reason:'rate'}
  const channels=r.standardRGB||(r.kind==='optical'&&r.site==='finger'&&r.id!=='video'?r.rgb:null)
  const sample=(channel,device)=>{
    const raw=channel.slice(first,end)
    if(device&&(raw.filter(v=>v<5||v>=251).length>.05*raw.length||sd(raw)<.025))return null
    // The same pulse polarity as the primary fingertip trace.
    const x=device?raw.map(v=>-v):raw
    if(x.length===300)return x
    if(x.length>300)return decimate(x,x.length/10,30)
    return vec(300,i=>{
      const t=i*fs/30,k=Math.min(x.length-1,Math.floor(t))
      return x[k]+(t-k)*((x[k+1]??x[k])-x[k])
    })
  }
  return {channels:channels?channels.map(values=>sample(values,!r.standardRGB)):[sample(r.x,false)]}
}

export function windowTraces(r,start){
  const {channels}=reviewInputs(r,start)
  return channels?.map(x=>x&&assess(x)?.filtered||null)??[]
}

export function reviewWindows(r){
  if(!r?.x||r.kind==='pressure'||!(r.fs>0))return null
  const rgb=!!r.standardRGB||!!(r.kind==='optical'&&r.site==='finger'&&r.id!=='video'&&r.rgb)
  const model=rgb?rgbResults.models.rgbHR:null,cut=model?.threshold??.7
  const windows=[],span=r.x.length/r.fs
  for(let start=0;Math.round((start+windowS)*r.fs)<=r.x.length;start+=windowS){
    const {channels,reason}=reviewInputs(r,start)
    const row={start,end:start+windowS,pass:false,bpm:null,reason,score:null,channel:null,rows:[]}
    if(channels){
      if(rgb){
        const chosen=chooseChannel(channelCandidates(channels),model)
        row.rows=chosen.rows
        row.channel=chosen.channel
        row.score=chosen.score
        row.reason=chosen.reason||(chosen.score<cut?'score':null)
        if(!row.reason)row.bpm=chosen.candidate
      }else{
        const q=quality(channels[0])
        row.reason=q?(q.pass?null:'score'):'flat'
        row.channel=r.channel||'PPG'
        row.score=q?.score??null
        row.rows=[q?{channel:row.channel,bpm:q.bpm,score:q.score}:null]
        if(q?.pass)row.bpm=q.bpm
      }
      row.pass=row.bpm!==null
    }
    windows.push(row)
  }
  return {model:rgb?'BUT-RGB-HR-v1':'BUT-R-v1',cut,window_s:windowS,
    total:windows.length,kept:windows.filter(w=>w.pass).length,
    unused_s:Math.max(0,span-windows.length*windowS),windows,
    notice:'Independent spectral review. Channel peaks are candidates only. No camera calibration.'}
}

export function windowCSV(review,paired){
  const header='start_s,end_s,model,cut,pass,reason,channel,score,review_bpm,beat_bpm,reference_bpm,beat_minus_reference,review_minus_reference,reference_status'
  return [header,...review.windows.map(w=>{
    const other=paired?.windows?.find(v=>v.start===w.start)
    return [w.start,w.end,review.model,review.cut,+w.pass,w.reason,w.channel,w.score,w.bpm,
      other?.bpm,other?.reference,other?.delta,other?.reviewDelta,other?.status].join(',')
  })].join('\r\n')
}
