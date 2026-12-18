import {avg,sd,median,zscore,vec,psd,analytic,tau} from './spectral.js'
import {band,spectrum,clamp,analyze} from './rppg.js'
const sum=x=>x.reduce((a,b)=>a+b,0)
const rms=x=>Math.sqrt(avg(x.map(v=>v*v)))
export function interp(times,x,t){
  let a=0,b=times.length-1
  while(b-a>1){const m=(a+b)>>1;if(times[m]<=t)a=m;else b=m}
  const f=clamp((t-times[a])/(times[b]-times[a]||1),0,1)
  return x[a]*(1-f)+x[b]*f
}
// Uniform prior, sine and cosine regression, unknown residual variance.
// Use only two effective observations per second to temper serial correlation.
export function posterior(x,fs){
  const y=zscore(x),n=x.length,p=[],neff=Math.min(n,2*n/fs)
  let max=-Infinity
  for(let j=0;j<=270;j++){
    const w=tau*(45+.5*j)/(60*fs),a=Math.cos(w),b=Math.sin(w)
    let c=1,s=0,cc=0,cs=0,cy=0,sy=0
    for(const v of y){cc+=c*c;cs+=c*s;cy+=c*v;sy+=s*v;const z=c;c=c*a-s*b;s=s*a+z*b}
    const ss=n-cc,r2=(ss*cy**2+cc*sy**2-2*cs*cy*sy)/((cc*ss-cs*cs)*n+1e-12)
    const l=-.5*neff*Math.log(Math.max(1e-5,1-r2))
    max=Math.max(max,l);p.push(l)
  }
  const mass=p.map(v=>Math.exp(v-max)),total=sum(mass)
  let v=0,lo=null,hi=null
  for(let i=0;i<mass.length;i++){
    v+=mass[i]/total
    if(v>=.025&&lo===null)lo=45+i*.5
    if(v>=.975&&hi===null)hi=45+i*.5
  }
  return [lo,hi]
}
export function windowScore(frames){
  const duration=frames.length?frames.at(-1).time-frames[0].time:0
  const r=analyze(frames,duration,false)
  if(frames.filter(f=>f.repeated).length>.4*frames.length){
    r.bpm=null;r.code='repeated';r.reason='重複影格過多。請使用幀率較高的原始影片。'
  }
  const {fraction=0,ratio=0,agree=0,early,late}=r.stats||{}
  const jitter=r.motion?.jitter??null
  const usable=!!r.bpm,energy=fraction?10*Math.log10(fraction/Math.max(1e-9,1-fraction)):null
  const sqi=usable?Math.round(100*(.32*fraction+.25*agree/5+.16*clamp(Math.log(ratio)/2,0,1)+
    .15*clamp(1-Math.abs(early-late)/20,0,1)+.12*clamp(1-jitter/.023,0,1))):0
  const light=frames.map(f=>f.light),lum=avg(light)
  return {start:frames[0]?.time||0,end:frames.at(-1)?.time||0,bpm:r.bpm,status:r.code||'ok',reason:r.reason,
    sqi,snr:energy,agree,peakRatio:ratio,jitter,shift:r.motion?.shift??null,lightCV:lum?sd(light)/lum:null,
    area:avg(frames.map(f=>f.cover)),consistency:early?Math.abs(early-late):null,
    interval:usable?posterior(r.signal,r.fs):null}
}
export function windows(frames){
  if(!frames.length)return []
  const last=frames.at(-1).time,start=frames[0].time,span=last-start
  if(span<=12.1)return [windowScore(frames)]
  const list=[]
  for(let t=start;;t+=2){
    const left=Math.min(t,last-12)
    list.push(windowScore(frames.filter(f=>f.time>=left-1e-5&&f.time<=left+12.00001)))
    if(t>=last-12-.04)break
  }
  return list
}
function derivative(x,fs){
  return vec(x.length,i=>(x[Math.min(x.length-1,i+1)]-x[Math.max(0,i-1)])*fs/(i&&i<x.length-1?2:1))
}
function sampleEntropy(a){
  const tol=sd(a)*.2
  if(!tol)return null
  let b=0,c=0
  for(let i=0;i<a.length-2;i++)for(let j=i+1;j<a.length-2;j++){
    if(Math.abs(a[i]-a[j])>tol||Math.abs(a[i+1]-a[j+1])>tol)continue
    b++;if(Math.abs(a[i+2]-a[j+2])<=tol)c++
  }
  return c&&b?-Math.log(c/b):null
}
function dfa(x){
  const mean=avg(x),ls=[],lf=[]
  let total=0
  const y=x.map(v=>total+=v-mean)
  for(let n=4;n<=x.length/4;n=Math.ceil(n*1.5)){
    let ss=0,count=0
    for(let i=0;i+n<=x.length;i+=n){
      const m=avg(y.slice(i,i+n)),center=(n-1)/2
      let slope=0
      for(let j=0;j<n;j++)slope+=(j-center)*(y[i+j]-m)
      slope/=n*(n*n-1)/12
      for(let j=0;j<n;j++){ss+=(y[i+j]-m-slope*(j-center))**2;count++}
    }
    if(ss>0){ls.push(Math.log(n));lf.push(.5*Math.log(ss/count))}
  }
  if(ls.length<4)return null
  const m=avg(ls)
  return sum(ls.map((x,i)=>(x-m)*lf[i]))/sum(ls.map(x=>(x-m)**2))
}
function variability(ibi){
  const diffs=ibi.slice(1).map((d,i)=>d-ibi[i])
  const out={rmssd:rms(diffs),sdnn:sd(ibi)*Math.sqrt(ibi.length/(ibi.length-1)),pnn50:avg(diffs.map(v=>+(Math.abs(v)>50)))*100,
    sd1:sd(diffs)/Math.SQRT2,sd2:sd(ibi.slice(1).map((v,i)=>v+ibi[i]))/Math.SQRT2,
    entropy:ibi.length>=100?sampleEntropy(ibi):null,dfa:ibi.length>=100?dfa(ibi):null,lf:null,hf:null,lfHf:null}
  if(sum(ibi)>=300000){
    let t=0
    const times=ibi.map(ms=>t+=ms/1000),v=vec(Math.floor(4*(t-times[0])),i=>interp(times,ibi,times[0]+i/4))
    const {df,power}=psd(v,4,120,.5)
    const integrate=(a,b)=>sum(power.map((p,j)=>j*df>=a&&j*df<b?p*df:0))
    out.lf=integrate(.04,.15);out.hf=integrate(.15,.4);out.lfHf=out.hf>0?out.lf/out.hf:null
  }
  return out
}
// Independent amplitude, pulse interval and low-frequency intensity cues.
// Require agreement instead of labelling an arbitrary LF maximum respiration.
function respir(x,fs,times,ibi,baseline){
  const estimates=[]
  function candidate(a,rate,source,minSD){
    if(a.length<rate*40||sd(a)<minSD)return
    const {df,power}=psd(zscore(a),rate,0,.6)
    const vals=power.map((v,i)=>i*df>=.10&&i*df<=.50?v:0),k=vals.indexOf(Math.max(...vals))
    const concentration=sum(vals.slice(k-2,k+3))/(sum(vals)+1e-10)
    if(concentration>.35)estimates.push({source,rpm:k*df*60,concentration})
  }
  if(x.length/fs>=45){
    candidate(analytic(x,fs).a,fs,'AM',.02)
    if(baseline?.length===x.length)candidate(baseline,fs,'DC',1e-7)
    if(ibi.length>=30&&times.length===ibi.length+1){
      const t=times.slice(1)
      candidate(vec(Math.floor((t.at(-1)-t[0])*4),j=>interp(t,ibi,t[0]+j/4)),4,'IBI',3)
    }
  }
  const group=estimates.map(a=>estimates.filter(b=>Math.abs(a.rpm-b.rpm)<=2)).sort((a,b)=>b.length-a.length)[0]||[]
  return {rpm:group.length>1?avg(group.map(a=>a.rpm)):null,estimates}
}
// x is already standardized. Reuse the same peak and interval checks for waveform comparison.
export function peakSeries(x,fs,bpm){
  const beats=[]
  const refractory=.54*60/bpm*fs
  for(let i=1;i<x.length-1;i++){
    if(x[i]<.28||x[i-1]>=x[i]||x[i+1]>x[i])continue
    const t=(i+clamp(.5*(x[i-1]-x[i+1])/(x[i-1]-2*x[i]+x[i+1]||1),-.5,.5))/fs
    if(beats.length&&i-beats.at(-1).index<refractory){
      if(x[i]<=beats.at(-1).amp)continue
      beats.pop()
    }
    beats.push({index:i,t,amp:x[i],ms:null,ok:false})
  }
  const period=60000/bpm,all=beats.slice(1).map((b,j)=>(b.t-beats[j].t)*1000)
  let longest=[],run=[],valid=0
  for(let i=1;i<beats.length;i++){
    const cur=beats[i],ms=all[i-1],m=median(all.slice(Math.max(0,i-4),i+3))
    cur.ms=ms;cur.ok=ms>300&&ms<1500&&Math.abs(ms-m)<.25*m&&Math.abs(ms-period)<.42*period
    if(cur.ok){run.push(ms);valid++;if(run.length>longest.length)longest=run}
    else run=[]
  }
  return {beats,all,valid,longest}
}
export function pulses(input,fs,bpm,baseline=null,timing=true){
  const x=zscore(input),d1=derivative(x,fs),d2=derivative(d1,fs)
  const {beats,all,valid,longest}=peakSeries(x,fs,bpm)
  const ratio=valid/Math.max(1,all.length),good=timing&&fs>=23.5&&ratio>=.9&&longest.length>=25&&x.length/fs>=30
  const reason=!timing||fs<23.5?'請提供原始時間戳、有效取樣率至少 24 Hz 且無明顯缺格的影片。':x.length/fs<30?'逐搏統計至少需 30 秒。':!good?'連續有效間期不足或異常間期過多。':''
  const prv=good?variability(longest):null
  const resp=respir(x,fs,beats.map(b=>b.t),good&&valid===all.length?all:[],baseline)
  return {beats,d1:Array.from(d1),d2:Array.from(d2),ratio,reason,prv,resp,valid,longest:longest.length}
}
// Signal-only entry point. No assumption that a contact PPG passed the image gates.
export function contactSegment(data,fs){
  const x=band(Float64Array.from(data),fs),p=spectrum(x,fs)
  const usable=sd(x)>1e-8&&p.fraction>=.24&&p.ratio>=1.55
  const out=usable?pulses(x,fs,p.bpm,Float64Array.from(data)):null
  return {bpm:usable?p.bpm:null,fraction:p.fraction,rpm:out?.resp.rpm??null,
    beats:out?.beats.map(b=>b.t)||[],prv:out?.prv||null}
}
