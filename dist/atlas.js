import {phoneClips,validation} from './validation.js'
import {rgbClips} from './reference-clips.js'
import {clips} from './atlas-data.js'
import {harmonics,harmonicDemoSamples} from './harmonics.js'
import {uniform} from './rppg.js'
import {vec,tau,avg,median,sd} from './spectral.js'

export const attribution='Derived from Pimentel et al., BIDMC PPG and Respiration Dataset v1.0.0, PhysioNet https://physionet.org/content/bidmc/1.0.0/ doi:10.13026/C2208R. ODC-By 1.0 https://opendatacommons.org/licenses/by/1-0/. First 60 s of records 01–03, 12-bit rescaling, no demographics.'
export const examples=['BIDMC01','BIDMC02','BIDMC03','double','single','wang','load','artifact',...Object.keys(phoneClips)]
function unpack({min,max,data}){
  const raw=atob(data)
  return vec(7500,i=>{
    const k=3*(i>>1),mid=raw.charCodeAt(k+1)
    const code=i%2?(mid&15)*256+raw.charCodeAt(k+2):raw.charCodeAt(k)*16+(mid>>4)
    return min+code*(max-min)/4095
  })
}
export function example(id){
  if(Object.hasOwn(phoneClips,id)){
    const c=phoneClips[id],traces=rgbClips[id]
    return {id,kind:'ppg',site:c.site,channel:'R',motion:c.motion,fs:30,hr:c.hr,
      x:Float64Array.from(c.x),attribution:validation.source,
      standardRGB:[c.x,traces.g,traces.b].map(x=>Float64Array.from(x))}
  }
  const r=clips.find(c=>c.id===id)
  if(r)return {id,kind:'bidmc',x:unpack(r.ppg),fs:r.fs,resp:unpack(r.resp),hr:r.hr,
    rr:avg(r.breaths.map(v=>v.length)),annotations:r.breaths,attribution}
  if(!examples.includes(id))return {reason:'format'}
  if(id==='wang'){
    const rows=harmonicDemoSamples().map(({time,value})=>[time,value])
    return {...fromRows(rows,{id,kind:'pressure'}),hr:75,rr:15}
  }
  if(id==='load'){
    const ref=example('double')
    const rows=Array.from(ref.x,(v,i)=>{
      const level=Math.floor(i/2500)
      return [i/125,86+[20,25,18][level]*v,[2,4,6][level]]
    })
    return {...fromRows(rows,{id,kind:'pressure',extra:'load'}),hr:75}
  }
  const fs=125,resp=vec(60*fs,i=>Math.sin(tau*i/fs*.25))
  let seed=318
  const x=vec(resp.length,i=>{
    const t=i/fs,u=t*1.25%1,g=(c,w)=>Math.exp(-.5*((u-c)/w)**2)
    seed=(Math.imul(1664525,seed)+1013904223)>>>0
    if(id==='artifact')return (seed/4294967296-.5)*2
    return (id==='double'?.02:0)*resp[i]+(1+.10*resp[i])*(g(.19,.068)+
      (id==='double'?.44*g(.32,.044)+.39*g(.61,.108):.24*g(.32,.15)))
  })
  return {x,fs,id,kind:'synthetic',resp,hr:id==='artifact'?null:75,rr:15}
}
function fromRows(rows,info){
  if(!Array.isArray(rows)||rows.length<120||rows.length>60001)return {reason:'format'}
  const {kind,channel}=info,rgb=kind==='optical',k=rgb?['R','G','B'].indexOf(channel):0
  if(k<0||rows.some(r=>!Array.isArray(r)||r.length!==(rgb?4:info.extra?3:2)||
    r.some((v,j)=>!Number.isFinite(v)||Math.abs(v)>1e8||rgb&&j&&(v<0||v>255))||
    kind==='pressure'&&(r[1]<=0||r[1]>1000)||info.extra==='load'&&(r[2]<0||r[2]>1000)))return {reason:'format'}
  const gaps=rows.slice(1).map((r,i)=>r[0]-rows[i][0]),step=median(gaps),t=rows[0][0]
  const fs=gaps.length/(rows.at(-1)[0]-t)
  if(!(fs>=12&&fs<=500.1)||step*fs<.65||step*fs>1.35||gaps.some(g=>g<=0||g>.32))return {reason:'clock'}
  // Isolated camera stalls can invalidate individual beats. Never score a
  // registered pulse across a lost span, even when the global rate is stable.
  const missing=gaps.flatMap((g,i)=>g>2.4*step?[[rows[i][0]-t,rows[i+1][0]-t]]:[])
  if(missing.reduce((s,[a,b])=>s+b-a,0)>.1*(rows.at(-1)[0]-t))return {reason:'clock'}
  const frames=rows.map(r=>({time:r[0]-t,value:r[k+1],r}))
  const x=uniform(frames,frames.length,f=>rgb?-f.value:f.value)
  const approx=!!info.approx||sd(gaps)>.08*step
  const data={...info,fs,x,approx,missing}
  if(rgb)data.rgb=[1,2,3].map(j=>uniform(frames,frames.length,f=>f.r[j]))
  if(info.extra)data[info.extra]=uniform(frames,frames.length,f=>f.r[2])
  if(rgb||kind==='pressure'){
    const report=harmonics(frames,{kind,channel,approx,expected:info.expected})
    data.wang=report.orders
    // Harmonics use a stricter complete-cycle fit. A rejected fit leaves
    // Cn/WCV blank. Shape still has its own timing and coverage checks.
    if(rgb&&report.reason&&report.reason!=='beats')return {reason:'quality'}
  }
  return data
}
const lampMode=x=>['on','off','unconfirmed'].includes(x)?x:'unknown'
export function cameraInput(r,video=false){
  if(!r?.bpm||r.demo||r.offline||!r.frames?.length||!video&&r.code!=='ok')return {reason:'quality'}
  const zones=video?[0,1,2,3,4].filter(z=>r.frames.every(f=>f.weights?.[z]>=60)):[]
  if(video&&zones.length<3)return {reason:'quality'}
  const rows=r.frames.map(f=>[f.time,...(video?[0,1,2].map(j=>avg(zones.map(z=>f.zones[3*z+j]))):f.rgb)])
  return fromRows(rows,{id:video?'video':'finger',kind:'optical',channel:video?'G':r.channel,
    expected:r.bpm,approx:r.approx||r.frames.some(f=>f.approx),site:video?r.target?.site:'finger',lamp:lampMode(r.lamp)})
}
export function parseRecording(text){
  if(typeof text!=='string'||text.length>12e6)return {reason:'format'}
  const input=text.trim()
  if(input.startsWith('{')){
    let o
    try{o=JSON.parse(input)}catch{return {reason:'format'}}
    if(o.source!=='fingertip_camera_ppg'||JSON.stringify(o.channels?.columns)!=='["time_s","red","green","blue"]')return {reason:'format'}
    if(o.status!=='ok'||!Number.isFinite(o.estimated_bpm)||o.estimated_bpm<44||o.estimated_bpm>180)return {reason:'quality'}
    return fromRows(o.channels.samples,{id:'import',kind:'optical',site:'finger',lamp:lampMode(o.torch),
      channel:o.channel,expected:o.estimated_bpm,approx:o.approximate_timing!==false})
  }
  const [raw,...lines]=input.split(/\r?\n/),header=raw.replace(/\s/g,'').toLowerCase()
  if(!/^time_(s|ms),(ppg(_demo)?(,resp)?|pressure_mmhg(,load_kpa)?)$/.test(header)||lines.length>60001)return {reason:'format'}
  const credit=[attribution,validation.source].find(s=>lines.at(-1)==='# '+s)
  if(credit)lines.pop()
  const scale=header.startsWith('time_ms')?.001:1
  const rows=lines.map(s=>s.split(',').map((v,i)=>v.trim()?Number(v)*(i?1:scale):NaN))
  return fromRows(rows,{id:'import',kind:header.includes('pressure')?'pressure':'ppg',attribution:credit,synthetic:header.includes('ppg_demo'),
    extra:header.endsWith(',resp')?'resp':header.endsWith('load_kpa')?'load':null})
}
export function signalCSV(r){
  const last=r.resp||r.load,header='time_s,'+(r.kind==='pressure'?'pressure_mmhg':'ppg')+(r.resp?',resp':r.load?',load_kpa':'')
  const lines=Array.from(r.x,(v,i)=>[(i/r.fs).toFixed(7),v.toPrecision(9),...(last?[last[i].toPrecision(9)]:[])].join(','))
  if(r.attribution)lines.push('# '+r.attribution)
  return [header,...lines].join('\n')
}
