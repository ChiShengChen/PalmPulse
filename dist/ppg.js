// Optical waveform viewer. Fiducial labels are authored ONLY on the reference.
// No finding is mapped to ECG, disease, or an instrument-specific S–T scale.
import {sample,band,spectrum,clamp} from './rppg.js'
import {zscore,median,vec,sd,corr} from './spectral.js'
import {peakSeries} from './physio.js'

const steps=200
const duration=4
export const landmarks=[
  {key:'O',name:'脈波起點',en:'Onset',at:0,detail:'上升段開始的位置，從這裡算一拍。'},
  {key:'S',name:'收縮峰',en:'Systolic peak',at:20,detail:'這一拍的最高點。從起點到這裡是上升段。'},
  {key:'N',name:'重搏切跡',en:'Dicrotic notch',at:43,detail:'主峰之後的小凹口。取樣與濾波都可能讓它變得不明顯。'},
  {key:'D',name:'舒張峰',en:'Diastolic peak',at:55,detail:'切跡後的小峰。有時只看得到緩坡或轉折。'}
]
export const examples=[
  {id:'filtered',name:'濾波前後',caption:'同一段訊號',text:'橘線經過 PalmPulse 的 0.68–3.15 Hz 濾波器。兩條線都是 75 BPM，但橘線的切跡變得不明顯。'},
  {id:'shallow',name:'切跡變淺',caption:'觀察兩峰之間',text:'看 N 和 D 之間。橘線只有輕微起伏，兩個峰比較難分開。'},
  {id:'broad',name:'主峰變寬',caption:'比較半高寬',text:'在相對振幅 0.5 處比較主峰左右兩側的距離。橘線維持在半高以上的時間較長。'},
  {id:'fast',name:'脈率變快',caption:'75 與 120 BPM',text:'同樣 4 秒，青線完成 5 拍，橘線完成 8 拍。切到單拍後兩條線會重合，因為它們使用相同的形狀。'}
]

// Shape-preserving cubic interpolation of illustrative knots. The zero slopes
// at extrema keep the four labelled landmarks exactly on the drawn wave.
function template(knots){
  const slopes=knots.slice(1).map(([x,y],i)=>(y-knots[i][1])/(x-knots[i][0]))
  const tangent=knots.map((_,i)=>{
    const a=slopes[i-1],b=slopes[i]
    return a*b>0?2*a*b/(a+b):0
  })
  return vec(steps+1,k=>{
    const t=100*k/steps
    let i=0
    while(t>knots[i+1][0])i++
    const [x,y]=knots[i],[u,v]=knots[i+1],w=u-x,f=(t-x)/w
    return y+(v-y)*f*f*(3-2*f)+w*f*(1-f)*((1-f)*tangent[i]-f*tangent[i+1])
  })
}
function normalize(x){
  let min=Infinity,max=-Infinity
  for(const v of x){min=Math.min(min,v);max=Math.max(max,v)}
  if(!(max-min>1e-10)||!Number.isFinite(max-min))return null
  return Float64Array.from(x,v=>(v-min)/(max-min))
}
function trace(shape,n,period){
  return vec(n,i=>sample(shape,steps*(i%period)/period))
}
function section(x,lo,hi){
  return normalize(vec(steps+1,k=>sample(x,lo+k*(hi-lo)/steps)))
}
function trough(x,lo,hi){
  let min=lo
  for(let k=lo+1;k<hi;k++)if(x[k]<x[min])min=k
  return min
}
export function illustrations(){
  const clear=template([[0,0],[5,.13],[12,.78],[20,1],[29,.73],[37,.39],[43,.27],[55,.48],[71,.22],[90,.035],[100,0]])
  const shallow=template([[0,0],[5,.13],[12,.78],[20,1],[29,.73],[37,.53],[43,.45],[55,.48],[71,.22],[90,.035],[100,0]])
  const broad=template([[0,0],[6,.14],[15,.77],[29,1],[40,.81],[52,.32],[62,.43],[77,.17],[92,.025],[100,0]])
  const fs=100,period=80
  const filtered=band(trace(clear,fs*20+1,period),fs)
  const start=trough(filtered,fs*8-period/2,fs*8+period/2)
  const example=(id,name,profile,bpm=75)=>({id,name,kind:'illustration',demo:true,bpm,profile,fs,start:0,
    signal:trace(profile,fs*duration+1,fs*60/bpm)})
  return [example('clear','雙峰示意',clear),
    {...example('filtered','濾波後',section(filtered,start,start+period)),signal:filtered.slice(fs*8,fs*12+1)},
    example('shallow','淺切跡',shallow),example('broad','寬主峰',broad),example('fast','快速脈波',clear,120)]
}

// Peaks screen intervals only. The median profile uses unwarped, consecutive
// valley-to-valley slices. These local minima are not anatomical fiducials.
export function profileFromSignal(data,detector=data.signal){
  const {signal:x,fs,bpm}=data
  const fail=reason=>({...data,reason,profile:null,count:0})
  if(!Number.isFinite(bpm)||bpm<=0||!Number.isFinite(fs)||fs<9||!x||x.length<fs*duration+1||
     x.length!==detector?.length||!x.every(Number.isFinite)||!detector.every(Number.isFinite))
    return fail(data.reason||'沒有通過品質檢查的連續訊號。')
  const {beats}=peakSeries(zscore(detector),fs,bpm)
  const valleys=beats.slice(1).map((b,i)=>b.ok?trough(x,beats[i].index,b.index):null)
  const cycles=[],period=60*fs/bpm,noiseFloor=.25*sd(x)
  for(let i=1;i<valleys.length;i++){
    const a=valleys[i-1],b=valleys[i]
    if(a==null||b==null||b-a<6||Math.abs((b-a)/period-1)>.35)continue
    const peak=beats[i].index
    if(peak<=a||peak>=b||x[peak]-Math.max(x[a],x[b])<noiseFloor)continue
    const wave=section(x,a,b)
    if(wave)cycles.push(wave)
  }
  if(cycles.length<5)return fail('找不到 5 拍可供比較的完整波形。請延長錄製時間或減少晃動。')
  const profile=normalize(vec(steps+1,k=>median(cycles.map(c=>c[k]))))
  if(!profile)return fail('無法建立代表波形。')
  const reliable=cycles.filter(c=>corr(c,profile)>=.7)
  if(reliable.length<5||reliable.length<cycles.length*.6)return fail('各拍形狀差異過大。請確認取樣範圍及光線穩定。')
  return {...data,reason:'',count:reliable.length,profile:normalize(vec(steps+1,k=>median(reliable.map(c=>c[k]))))}
}

export function features(profile){
  const k=profile.indexOf(Math.max(...profile)),n=profile.length-1
  function crossing(step){
    let a=k
    while(a>=0&&a<=n&&profile[a]>.5)a+=step
    if(a<0||a>n)return null
    const b=a-step
    return b+step*(profile[b]-.5)/(profile[b]-profile[a])
  }
  const left=crossing(-1),right=crossing(1)
  return {peak:100*k/n,width:left==null||right==null?null:100*(right-left)/n}
}

export function compareWaves(pair,mode,offset=0){
  const beat=mode==='beat'
  const limits=pair.filter(t=>t.profile&&t.kind!=='illustration').map(t=>(t.signal.length-1)/t.fs-duration)
  const maxOffset=limits.length?Math.max(0,Math.floor(Math.min(...limits)*100)/100):0
  offset=beat?0:clamp(offset,0,maxOffset)
  const curves=pair.map(t=>{
    if(!t.profile)return null
    if(beat)return t.profile
    const from=t.kind==='illustration'?0:offset
    return normalize(vec(2001,i=>sample(t.signal,(from+i/500)*t.fs)))
  })
  const r=beat&&curves.every(Boolean)?clamp(corr(...curves),-1,1):null
  return {mode,offset,maxOffset,curves,r,metrics:pair.map(t=>t.profile?features(t.profile):null)}
}

export function comparisonCSV(pair,view){
  const beat=view.mode==='beat'
  if(!view.curves.every(Boolean))throw Error('需兩條可用波形。')
  const row=t=>[t.id,t.kind,t.demo?'simulation':'local',t.bpm,t.fs.toFixed(4),t.count??'',t.timing||'generated',
    beat?'':((t.start||0)+(t.kind==='illustration'?0:view.offset)).toFixed(5)]
  const fields=['id','type','source','bpm','fs_hz','beats_used','timing','start_s']
  const lines=[[beat?'cycle_pct':'elapsed_s','a_relative','b_relative',...['a','b'].flatMap(c=>fields.map(f=>c+'_'+f))].join(',')]
  const suffix=pair.flatMap(row).join(',')
  const [a,b]=view.curves
  for(let i=0;i<a.length;i++)lines.push([(beat?100*i/(a.length-1):i/500),a[i].toFixed(6),b[i].toFixed(6),suffix].join(','))
  return lines.join('\r\n')
}

// Intentionally narrow schema. No evaluation of formulas, user-controlled HTML
// or arbitrary labels in the exported CSV. Keep the signal polarity explicit.
export function parsePPG(text,invert=false){
  const lines=text.trim().split(/\r?\n/)
  const match=/^time_(s|ms)\s*,\s*(ppg|ppg_demo)$/i.exec(lines.shift()?.trim())
  if(!match)throw Error('第一列請用 time_s,ppg 或 time_ms,ppg。')
  const scale=match[1].toLowerCase()==='ms'?1000:1,demo=match[2].toLowerCase()==='ppg_demo'
  const n=lines.length
  if(n<2||n>60001)throw Error('請選擇 10–120 秒、25–500 Hz 的 PPG 訊號。')
  const time=new Float64Array(n),input=new Float64Array(n)
  const numeric=/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i
  for(let i=0;i<n;i++){
    const fields=lines[i].split(',').map(s=>s.trim())
    if(fields.length!==2||!fields.every(s=>numeric.test(s)&&Number.isFinite(+s)))throw Error('第 '+(i+2)+' 列需有時間和振幅兩個數字。')
    time[i]=Number(fields[0])/scale;input[i]=Number(fields[1])*(invert?-1:1)
    if(i&&time[i]<=time[i-1])throw Error('時間必須逐筆遞增，不能有重複或倒序。')
  }
  const start=time[0],span=time[n-1]-start,fs=(n-1)/span
  if(span+1/fs<9.999||span>120.001||fs<24.99||fs>500.01)throw Error('請選擇 10–120 秒、25–500 Hz 的 PPG 訊號。')
  if(time.some((t,i)=>i&&Math.abs((t-time[i-1])*fs-1)>.25))throw Error('時間間隔不均或有缺值，請先均勻取樣。')
  let j=0
  const signal=vec(n,i=>{
    const t=start+i/fs
    while(j<n-2&&time[j+1]<t)j++
    return sample(input,j+(t-time[j])/(time[j+1]-time[j]))
  })
  const detector=band(zscore(signal),fs),p=spectrum(detector,fs)
  if(!Number.isFinite(p.fraction)||sd(detector)<1e-8||p.fraction<.24||p.ratio<1.55)
    throw Error('找不到穩定的脈動主頻，請確認振幅欄與訊號品質。')
  const data=profileFromSignal({signal,fs,bpm:p.bpm,kind:invert?'csv_inverted':'csv',start,timing:'csv',demo},detector)
  if(!data.profile)throw Error(data.reason)
  return data
}
export function exampleCSV(){
  const [t]=illustrations(),rows=['time_s,ppg_demo']
  for(let i=0;i<=15*t.fs;i++)rows.push((i/t.fs).toFixed(2)+','+t.signal[i%(t.signal.length-1)].toFixed(6))
  return rows.join('\r\n')
}
