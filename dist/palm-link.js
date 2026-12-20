import {tau,vec,avg,sd,median,corr} from './spectral.js'
import {coherence} from './palm-math.js'
import {csvField} from './csv.js'
import {rateReference} from './verification.js'

function fields(line,sep){
  const cells=[]
  let value='',quoted=false
  for(let i=0;i<line.length;i++){
    const c=line[i]
    if(c==='"'){
      if(quoted&&line[i+1]==='"'){value+=c;i++}
      else quoted=!quoted
    }else if(c===sep&&!quoted){cells.push(value.trim());value=''}
    else value+=c
  }
  if(quoted)throw Error('format')
  return cells.concat(value.trim())
}
export function signalTable(text){
  if(!text||text.length>24e6)throw Error('file')
  const [header,...rows]=text.replace(/^\uFEFF/,'').trim().split(/\r?\n/).filter(v=>v.trim()&&!v.trim().startsWith('#'))
  const sep=header.includes('\t')?'\t':header.includes(';')?';':','
  const names=fields(header,sep)
  const ti=names.findIndex(v=>/^(time|timestamp|seconds?|sec|t|時間)([\s_[(]*m?s[\])]?)?$/i.test(v))
  const factor=/ms/i.test(names[ti])?.001:1
  if(ti<0||names.length<2||names.length>130||rows.length>500000||rows.length<90||new Set(names.map(n=>n.toLowerCase())).size!==names.length||
    names.some(n=>!n||n.length>60||/^[\s=+@-]|[<>\r\n,;]/.test(n)))throw Error('format')
  if(rows.length*names.length>6500000)throw Error('size')
  const times=new Float64Array(rows.length)
  const columns=names.map(()=>new Float64Array(rows.length))
  rows.forEach((row,i)=>{
    const vals=fields(row,sep)
    if(vals.length!==names.length||vals.some(v=>v===''||!Number.isFinite(+v)||Math.abs(+v)>1e10))throw Error('format')
    vals.forEach((v,j)=>{columns[j][i]=+v})
    times[i]=columns[ti][i]*factor
  })
  const fs=(times.length-1)/(times.at(-1)-times[0])
  if(!(fs>=15.99&&fs<=4096.1)||times.some((v,i)=>i>0&&Math.abs((v-times[i-1])*fs-1)>.15))throw Error('timing')
  const eeg=[]
  let ppg=null,ecg=null
  columns.forEach((row,j)=>{
    if(ti===j)return
    if(/^(pulse|ppg|pleth)([_ (]|$)/i.test(names[j])){if(ppg)throw Error('duplicate');ppg=row}
    else if(/^(ecg|ekg)/i.test(names[j])){if(!ecg)ecg=row}
    else if(!/^(annotation|trig|resp|spo2|event|sample|index|status|emg|[lrhv]?eog|marker|hr|sync|temp|exg|gsr|phot[i]|stim|dc\d|ibi|[am][12]$|i{1,3}$)/i.test(names[j]))eeg.push({name:names[j],row})
  })
  return {eeg,ppg,ecg,fs,start:times[0],end:times.at(-1)}
}
export function annotations(text){
  const [header,...lines]=text.replace(/^\uFEFF/,'').trim().split(/\r?\n/)
  const sep=header.includes('\t')?'\t':',',columns=fields(header,sep)
  const ti=columns.indexOf('onset'),di=columns.indexOf('duration'),li=columns.findIndex(v=>v==='label'||v==='trial_type')
  if(ti<0||li<0||!lines.length||lines.length>5000)throw Error('events')
  return lines.map(line=>{
    const fields0=fields(line,sep),t=fields0[ti],label=fields0[li],duration=fields0[di]
    if(!label||label.length>200||!t||!Number.isFinite(+t)||duration&&(!Number.isFinite(+duration)||+duration<0))throw Error('events')
    return {time:+t,label,duration:duration?+duration:null}
  })
}
export function annotationCSV(events){
  return ['onset,duration,end,label',...events.map(v=>[v.time,v.duration,v.duration!=null?v.time+v.duration:null,
    String(v.label).replace(/[\r\n]/g,' ').replace(/^\s*[=+@-]/,"'$&")].map(csvField).join(','))].join('\r\n')
}
export function linkDemo(){
  const fs=125,n=fs*40
  const p=t=>tau*1.2*t+.12*Math.sin(tau*.16*t)
  const eeg=['F3','C3','C4','Pz'].map((name,j)=>({name,row:vec(n,i=>{
    const t=i/fs
    return 20*Math.sin(tau*10*t+j)*(1+.6*Math.cos(p(t)+j*.3)*(j===2?.15:1))+6*Math.sin(tau*(6+j*.3)*t)+3*Math.sin(tau*18.4*t)
  })}))
  return {fs,start:0,end:(n-1)/fs,eeg,demo:true,ppg:vec(n,i=>Math.sin(p(i/fs)-1)+.2*Math.sin(2*p(i/fs)-2)),
    ecg:vec(n,i=>{const v=i/fs*1.2%1;return Math.exp(-((v-.1)**2)/.0006)-.29*Math.exp(-((v-.14)**2)/.0009)+.15*Math.exp(-((v-.37)**2)/.006)})}
}
const valueAt=(x,f)=>{
  if(!x||f<-.001||f>x.length-1+.001)return null
  f=Math.max(0,Math.min(x.length-1,f))
  const k=Math.floor(f)
  return x[k]+((x[k+1]??x[k])-x[k])*(f-k)
}
export function linkedEpoch(source,r,channel,band,start,offset,ppm,extra=null){
  const c=source.eeg[channel],scale=1+ppm/1e6
  if(!c||Math.abs(ppm)>5000||Math.abs(offset)>3600||![start,offset,ppm].every(Number.isFinite))throw Error('timing')
  const [lo,hi]=({theta:[4,8],alpha:[8,13],beta:[13,28]})[band]
  const fs=source.fs
  if(fs<2.2*hi)throw Error('rate')
  if(!source.ppg&&(!r?.x||r.approx||r.missing?.length))throw Error('timing')
  // Work in optical seconds. The optional ECG sidecar uses the EEG clock.
  const origin=source.start,ecg=source.ecg||extra?.ecg
  const begin=Math.max((origin-offset)/scale,source.ppg?-Infinity:0,source.ecg||!extra?-Infinity:(extra.start-offset)/scale)
  const end=Math.min((source.end-offset)/scale,source.ppg?Infinity:(r.x.length-1)/r.fs,source.ecg||!extra?Infinity:(extra.end-offset)/scale)
  if(end-begin<7.99)throw Error('overlap')
  start=Math.max(begin,Math.min(start,end-8))
  const i0=Math.max(0,Math.ceil((start*scale+offset-origin)*fs-1e-5))
  const n=Math.min(Math.floor(12*fs*scale),Math.floor((end*scale+offset-origin)*fs+1.0001)-i0)
  if(n<7.9*fs*scale)throw Error('overlap')
  const eeg=c.row.slice(i0,i0+n),t0=(origin+i0/fs-offset)/scale
  const opt=source.ppg?source.ppg.slice(i0,i0+n):vec(n,k=>valueAt(r.x,(t0+k/fs/scale)*r.fs))
  const ekg=source.ecg?source.ecg.slice(i0,i0+n):extra?vec(n,k=>valueAt(ecg,(origin+(k+i0)/fs-extra.start)*extra.fs)):null
  const at=32,ns=Math.floor(n*at/fs/scale)
  // Hann-windowed sinc bandpass and short RMS, evaluated only for the current epoch.
  const L=Math.ceil(.32*fs)
  const taps=vec(2*L+1,j=>{
    const u=(j-L)/fs
    return (j===L?2*(hi-lo):(Math.sin(tau*hi*u)-Math.sin(tau*lo*u))/(Math.PI*u))*(.5+.5*Math.cos(Math.PI*(j-L)/L))/fs
  })
  const points=Math.ceil(n*96/fs/scale)
  const filtered=vec(points,k=>{
    const index=Math.round(k*fs*scale/96)
    let s=0
    for(let j=-L;j<=L;j++){
      const pos=index+j
      s+=taps[j+L]*eeg[pos<0?-pos:pos>=n?2*n-pos-2:pos]
    }
    return s
  })
  const envelope=vec(ns,j=>Math.sqrt(avg(filtered.slice(Math.max(0,j*3-9),j*3+10).map(x=>x*x))))
  const slow=vec(ns,j=>{
    const from=Math.floor(j*fs*scale/at),to=Math.max(from+1,Math.floor((j+1)*fs*scale/at))
    return avg(opt.slice(from,to))
  })
  const C=coherence(envelope,slow,at,.55,3.2,16)
  let peaks=[]
  if(ekg)try{peaks=rateReference('time_s,ecg\n'+Array.from(ekg,(v,i)=>i/fs/scale+','+v).join('\n')).events||[]}catch{/* ECG is still shown if automated detection is unavailable. */}
  return {fs:fs*scale,channel:c.name,band,start:t0,end:t0+(n-1)/fs/scale,begin,limit:end,eeg,ekg,opt,envelope,peaks,C}
}
export function linkCSV(epoch){
  const {eeg,ekg,opt,channel,start,fs}=epoch
  return [['time_s',channel,'PULSE',...(ekg?['ECG']:[])].map(csvField).join(','),...Array.from(eeg,(v,i)=>
    [(start+i/fs).toFixed(7),v,opt[i],...(ekg?[ekg[i]]:[])].join(','))].join('\r\n')
}
