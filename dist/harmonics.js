// Per-cycle Fourier analysis following Chang & Wang (2015).
// The optical version uses frame intensity, not an estimate of blood pressure.
import {band,uniform,spectrum} from './rppg.js'
import {peakSeries} from './physio.js'
import {avg,median,sd,tau,zscore} from './spectral.js'

const maxOrder=11, minCycles=5, maxRows=120001
const degrees=360/tau
const orders=Array.from({length:maxOrder},(_,i)=>i+1)
const recipe={
  version:1,method:'Per-beat Fourier series, Chang & Wang, doi:10.3109/03091902.2015.1016190 (adapted)',
  amplitude:'Cn (%) = 100 * mean(An/A0). WCV (%) = sample SD / mean * 100.',
  phase:'cos(2 pi n t/T - Pn), filtered peak to peak, circular mean and SD in degrees',
  sampling:'Native timestamps, >=3 samples per harmonic period, >=5 and >=60% usable beats',
  scope:'Exploratory waveform descriptors only. No diagnostic interpretation or clinical calibration.'
}

// Fit DC + cos/sin pairs jointly on actual sample times. On an evenly
// sampled period this reduces to the ordinary DFT with a factor of two
// for the positive-frequency amplitudes. Never count interpolated frames.
function fit(samples,from,to,start,period,order,optical){
  const m=1+2*order
  const gram=Array.from({length:m},()=>new Float64Array(m+1))
  const x=new Float64Array(m+1)
  x[0]=1
  for(let i=from;i<to;i++){
    const {time,value}=samples[i],a=tau*(time-start)/period
    for(let n=1;n<=order;n++){
      x[2*n-1]=Math.cos(n*a)
      x[2*n]=Math.sin(n*a)
    }
    x[m]=value
    for(let j=0;j<m;j++)for(let k=j;k<=m;k++)gram[j][k]+=x[j]*x[k]
  }
  // Symmetric elimination. Withhold an ill-conditioned cycle.
  for(let j=0;j<m;j++){
    const row=gram[j],pivot=row[j]
    if(!(pivot>(to-from)*1e-6))return null
    for(let k=j+1;k<m;k++)for(let a=k;a<=m;a++)gram[k][a]-=row[k]*row[a]/pivot
  }
  for(let j=m-1;j>=0;j--){
    const row=gram[j]
    let v=row[m]
    for(let k=j+1;k<m;k++)v-=row[k]*x[k]
    x[j]=v/row[j]
  }
  const dc=x[0],polarity=optical?-1:1
  if(!(dc>0))return null
  const terms=[]
  for(let n=1;n<=order;n++){
    const c=polarity*x[2*n-1],s=polarity*x[2*n]
    const amplitude=Math.hypot(c,s)
    terms.push({n,amplitude,cn_pct:100*amplitude/dc,phase_deg:amplitude>dc*1e-8?degrees*Math.atan2(s,c):null})
  }
  return {a0:dc,terms}
}

function circular(angles){
  const c=avg(angles.map(a=>Math.cos(a/degrees))),s=avg(angles.map(a=>Math.sin(a/degrees)))
  const length=Math.min(1,Math.hypot(c,s))
  if(length<.25)return {}
  return {pn_deg:degrees*Math.atan2(s,c),phase_sd_deg:degrees*Math.sqrt(-2*Math.log(length)),
    pn_arithmetic_deg:avg(angles)}
}
function summarize(beats,n,approx){
  const terms=beats.map(b=>b.terms[n-1]).filter(Boolean)
  const row={n,beats:terms.length,cn_pct:null,wcv_pct:null,pn_deg:null,pn_arithmetic_deg:null,phase_sd_deg:null,reason:null}
  if(terms.length<Math.max(minCycles,.6*beats.length))return {...row,reason:'sampling'}
  const v=terms.map(t=>t.cn_pct),mean=avg(v)
  row.cn_pct=mean
  if(mean<1e-6)return {...row,reason:'negligible'}
  row.wcv_pct=100*sd(v)*Math.sqrt(v.length/(v.length-1))/mean
  const phase=terms.map(t=>t.phase_deg).filter(Number.isFinite)
  if(!approx&&phase.length>=Math.max(minCycles,.8*terms.length))Object.assign(row,circular(phase))
  if(row.pn_deg===null)row.reason=approx?'clock':'phase'
  return row
}

export function harmonics(samples,{kind,channel=null,approx=false,expected=null,accepted=true}={}){
  const optical=kind==='optical'
  const report={...recipe,kind,channel,approximate_timing:approx,unit:optical?'camera level':'mmHg',
    polarity:optical?'Intensity DC, inverted AC':'Pressure DC and AC',samples:samples.length,
    duration_s:null,native_hz:null,bpm:null,dc_mean:null,candidates:0,beats:[],orders:[],reason:null}
  const fail=reason=>({...report,reason})
  if(!accepted)return fail('quality')
  if(!optical&&kind!=='pressure'&&kind!=='synthetic')return fail('format')
  if(samples.length<2||samples.length>maxRows)return fail('length')
  const gaps=[]
  for(let i=0;i<samples.length;i++){
    const {time,value}=samples[i]
    if(!Number.isFinite(time)||!Number.isFinite(value)||value<=0||value>(optical?255:1000))return fail('baseline')
    if(i){
      const gap=time-samples[i-1].time
      if(!(gap>0))return fail('timestamps')
      gaps.push(gap)
    }
  }
  const t0=samples[0].time,duration=samples.at(-1).time-t0,fs=gaps.length/duration
  report.duration_s=duration
  if(!Number.isFinite(duration)||duration<7.99||duration>120.001)return fail('length')
  report.native_hz=fs
  if(fs<11.95||fs>1001)return fail('rate')
  const step=median(gaps)
  if(step*fs<.65||step*fs>1.35||gaps.some(d=>d>.32))return fail('timestamps')
  const raw=uniform(samples,samples.length,f=>f.value)
  const level=avg(raw)
  if(optical&&(level<5||level>250))return fail('baseline')
  // Filtering is confined to the timing guide. All coefficients use samples.
  const guide=band(raw.map(v=>optical?level-v:v-level),fs)
  const scale=sd(guide),p=spectrum(guide,fs)
  if(scale<level*(optical ? .00032 : 1e-5)||p.fraction<.32||p.ratio<1.55||
     (expected!==null&&Math.abs(expected-p.bpm)>6))return fail('quality')
  const {beats:peaks}=peakSeries(zscore(guide),fs,p.bpm)
  const candidates=peaks.length-1,usable=[]
  report.candidates=Math.max(0,candidates)
  let from=0
  for(let i=1;i<peaks.length;i++){
    if(!peaks[i].ok)continue
    const start=t0+peaks[i-1].t,end=t0+peaks[i].t,period=end-start
    while(from<samples.length&&samples[from].time<start)from++
    let to=from,maxGap=0,clipped=false
    while(to<samples.length&&samples[to].time<end){
      const value=samples[to].value
      if(optical&&(value<5||value>250))clipped=true
      maxGap=Math.max(maxGap,gaps[to-1]||0,gaps[to]||0)
      to++
    }
    if(clipped||maxGap>2.4*step||to-from<6)continue
    // Keep a margin below native Nyquist, locally and across the record.
    const order=Math.min(maxOrder,Math.floor(Math.min(to-from,period*fs,period/step)/3+.001),
      Math.floor(period/(2*maxGap)+.001))
    if(order<1)continue
    const fitted=fit(samples,from,to,start,period,order,optical)
    if(!fitted||fitted.terms[0].amplitude<scale*.22||fitted.terms[0].amplitude>scale*4||
       Math.abs(fitted.a0-level)>.3*level)continue
    if(approx)for(const term of fitted.terms)term.phase_deg=null
    usable.push({index:i,start_s:start,period_s:period,native_samples:to-from,...fitted})
  }
  const covered=usable.reduce((s,b)=>s+b.period_s,0)
  if(usable.length<Math.max(minCycles,.6*candidates)||covered<.6*duration)return fail('beats')
  report.beats=usable
  report.dc_mean=avg(usable.map(b=>b.a0))
  report.bpm=60/median(usable.map(b=>b.period_s))
  report.orders=orders.map(n=>summarize(usable,n,approx))
  return report
}

// Same rounded source across live recording, JSON reanalysis and lab windows.
export function fingerSamples(frames){
  return frames.map(f=>[f.time,...f.rgb].map(v=>+v.toFixed(6)))
}
function opticalReport(rows,channel,bpm,approx,ok){
  const k=['R','G','B'].indexOf(channel)
  const accepted=ok&&k>=0&&Number.isFinite(bpm)&&bpm>=45&&bpm<=180
  const samples=rows.map(r=>({time:r[0],value:r[k+1]}))
  return harmonics(samples,{kind:'optical',channel:k<0?null:channel,expected:bpm,approx,accepted})
}
export function fingerHarmonics(record){
  return opticalReport(fingerSamples(record.frames),record.channel,record.bpm,!!record.approx,record.code==='ok')
}

export function readHarmonics(text){
  const input=text.trim()
  if(input.startsWith('{')){
    let o
    try{o=JSON.parse(input)}catch{return {reason:'format'}}
    const rows=o.channels?.samples
    if(o.source!=='fingertip_camera_ppg'||!Array.isArray(rows)||rows.length>maxRows||
       JSON.stringify(o.channels.columns)!=='["time_s","red","green","blue"]'||
       !rows.every(r=>Array.isArray(r)&&r.length===4&&r.every(Number.isFinite)))return {reason:'format'}
    return opticalReport(rows,o.channel,o.estimated_bpm,o.approximate_timing!==false,o.status==='ok')
  }
  const [header,...rows]=input.split(/\r?\n/)
  const fields=header.toLowerCase().replace(/\s/g,'')
  if(/^time_(s|ms),ppg(_demo)?$/.test(fields))return {reason:'filtered'}
  if(fields!=='time_s,pressure_mmhg')return {reason:'format'}
  if(rows.length>maxRows)return {reason:'length'}
  const samples=[]
  for(const line of rows){
    const pair=line.split(',')
    if(pair.length!==2||pair.some(v=>!v.trim()||!Number.isFinite(Number(v))))return {reason:'format'}
    samples.push({time:Number(pair[0]),value:Number(pair[1])})
  }
  return harmonics(samples,{kind:'pressure'})
}

export function harmonicDemoSamples(){
  // A 75 BPM synthetic pressure waveform with known harmonic content.
  const amplitudes=[16,9,5.4,3.2,2.4,1.7,1.1,.78,.54,.32,.22]
  const offsets=[0,.93,1.2,2.3,3.4,4.7,5.2,5.8,6.4,6.8,7.5]
  const samples=Array.from({length:4801},(_,i)=>{
    const time=i/400,a=tau*time*1.25,mod=Math.sin(tau*time/4)
    let value=94+1.3*mod
    for(let j=0;j<amplitudes.length;j++){
      value+=amplitudes[j]*(1+.035*mod)*Math.cos((j+1)*a-offsets[j])
    }
    return {time,value}
  })
  return samples
}
export function harmonicDemo(){
  return harmonics(harmonicDemoSamples(),{kind:'synthetic'})
}

// Optional non-contact input. Restrict to stable zones and require the raw
// green channel to reproduce the independently accepted POS pulse rate.
export function videoHarmonics(record){
  if(!record?.bpm||record.demo||!record.frames?.length)return {reason:'quality'}
  if(record.offline)return {reason:'grid'}
  const {frames,target}=record
  const zones=[0,1,2,3,4].filter(z=>frames.every(f=>f.weights[z]>=60))
  if(zones.length<3)return {reason:'zones'}
  const samples=frames.map(f=>({time:f.time,value:avg(zones.map(z=>f.zones[3*z+1]))}))
  const report=harmonics(samples,{kind:'optical',channel:'G',expected:record.bpm,approx:frames.some(f=>f.approx)})
  return {...report,site:target?.site,zone_indices:zones}
}

export function harmonicCSV(report,source){
  const header='source,modality,channel,unit,approximate_timing,native_hz,beat,start_s,period_s,samples,a0,order,amplitude,cn_pct,phase_deg,mean_cn_pct,wcv_pct,pn_deg,pn_arithmetic_deg,phase_sd_deg,order_status'
  const rows=[header]
  for(const b of report.beats)for(const row of report.orders){
    const x=b.terms[row.n-1]
    rows.push([source,report.kind,report.channel,report.unit,report.approximate_timing,report.native_hz,
      b.index,b.start_s,b.period_s,b.native_samples,b.a0,row.n,x?.amplitude,x?.cn_pct,x?.phase_deg,
      row.cn_pct,row.wcv_pct,row.pn_deg,row.pn_arithmetic_deg,row.phase_sd_deg,x?row.reason||'ok':'sampling'].join(','))
  }
  return rows.join('\r\n')
}
