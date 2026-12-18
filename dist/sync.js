import {csvField} from './csv.js'
// One frame clock, one POS trace per site. Never align separately acquired videos.
import {region,pixelBox} from './sites.js'
import {analyze} from './rppg.js'
import {coupling} from './spatial.js'

export const ids='ABCD'
export const syncNotice='正值表示後者較晚。這是影像波形的相對延遲。逐行曝光、動作與光源可能造成相位偏移，無法據此推算生理傳遞時間或血壓。'
export function checkBoxes(targets,width,height){
  if(targets.length<2||targets.length>4)throw Error('請選擇 2 到 4 個部位。')
  const rects=[]
  for(const [i,t] of targets.entries()){
    if(!t.roi)throw Error('請為每個部位指定選區。')
    const [x,y,w,h]=pixelBox(region(t.site,t.roi),width,height)
    if(Math.min(w,h)<32)throw Error(ids[i]+' 區過小。寬、高都需至少 32 像素。')
    for(const [j,[u,v,r,s]] of rects.entries()){
      if(x<u+r&&u<x+w&&y<v+s&&v<y+h)throw Error(ids[j]+' 與 '+ids[i]+' 重疊。請分開兩個取樣框。')
    }
    rects.push([x,y,w,h])
  }
  return rects
}

function compare(a,b,fs,timing){
  const out={from:a.id,to:b.id,hz:null,coherence:null,plv:null,phaseDeg:null,
    corr:null,lagSamples:null,lagMs:null,segments:0,status:'ok',reason:''}
  const reject=(status,reason)=>({...out,status,reason})
  if(!a.bpm||!b.bpm)return reject('quality',[a,b].filter(v=>!v.bpm).map(v=>v.id).join('、')+' 區訊號不足')
  if(Math.abs(a.bpm-b.bpm)>4)return reject('frequency','主頻相差超過 4 BPM')
  out.hz=(a.bpm+b.bpm)/120
  // Remove filter end effects. X * conj(Y) has positive phase if Y lags X.
  // The spatial map correlates x[j+l] with y[j], hence the minus sign below.
  const trim=Math.round(.45*fs)
  const c=coupling(a.signal.slice(trim,-trim),b.signal.slice(trim,-trim),fs,out.hz,true)
  if(!(c.pieces>=3))return reject('short','有效頻譜分段不足')
  Object.assign(out,{coherence:c.coherence,plv:c.plv,corr:c.peak,segments:c.pieces})
  if(c.coherence<.65||c.plv<.7)return reject('weak','相干性或相位穩定度不足')
  out.phaseDeg=c.phase
  const lag=-Math.round(c.lag*fs/1000)||0
  if(c.peak<.55)return reject('shape','波形相關性不足')
  if(Math.abs(lag)>=c.bound||Math.abs(c.phase)>=90)return reject('boundary','延遲達搜尋界限')
  if(Math.abs(lag-fs*c.phase/(360*out.hz))>Math.max(1.5,.045*fs))return reject('disagree','相位與互相關結果不一致')
  if(timing==='gaps')return reject('gaps','時間軸有明顯缺格')
  out.lagSamples=lag
  if(timing!=='measured')return reject(timing,timing==='estimated'?'時間戳為估算，僅列格數':'取樣率不足，僅列格數')
  out.lagMs=1000*lag/fs
  return out
}

// Reverse the sign, never recompute a different cross-correlation on swapping reference.
export function orient(study,base='A'){
  if(!study.tracks.some(t=>t.id===base))throw Error('無此基準部位。')
  const flip=x=>x===null?null:-x||0
  const pairs=study.pairs.map(p=>p.to===base?{...p,from:p.to,to:p.from,
    phaseDeg:flip(p.phaseDeg),lagMs:flip(p.lagMs),lagSamples:flip(p.lagSamples)}:p)
  pairs.sort((a,b)=>Number(b.from===base)-Number(a.from===base)||a.to.localeCompare(b.to))
  return {...study,base,pairs}
}

export function syncStudy(groups,source='video',estimated=false,analyzer=analyze){
  if(groups.length<2||groups.length>4)throw Error('需 2 到 4 個部位。')
  const first=groups[0],n=first.length
  if(n<2)throw Error('有效影格不足。')
  const start=first[0].time,end=first[n-1].time,span=end-start
  let gap=0
  for(let i=0;i<n;i++){
    const time=first[i].time
    if(!Number.isFinite(time)||i&&time<=first[i-1].time)throw Error('影格時間必須嚴格遞增。')
    if(i)gap=Math.max(gap,time-first[i-1].time)
  }
  const fs=(n-1)/span
  const timing=gap>=.115?'gaps':estimated?'estimated':fs<23.5?'low_rate':'measured'
  const tracks=groups.map((frames,i)=>{
    if(frames.length!==n||frames.some((v,k)=>v.time!==first[k].time))throw Error('各部位必須使用同一組影格時間。')
    const target=frames[0].target
    if(!target||frames.some(f=>f.target!==target&&(f.target?.site!==target.site||String(f.target.roi)!==String(target.roi))))throw Error('分析期間的選區有變動。')
    const r=analyzer(frames,span,false)
    if(frames.filter(f=>f.repeated).length>n*.4){
      r.bpm=null;r.code='repeated';r.reason='重複影格過多，請使用原始影片。'
    }
    return {id:ids[i],target,bpm:r.bpm,quality:r.bpm?r.quality:'不足',status:r.code||'ok',reason:r.reason,
      zones:r.zones,agree:r.stats?.agree??null,signal:r.bpm?Array.from(r.signal):null}
  })
  const pairs=[]
  for(let i=0;i<tracks.length;i++)for(let j=i+1;j<tracks.length;j++)pairs.push(compare(tracks[i],tracks[j],fs,timing))
  return {format:'PalmPulse Sync 1',source,base:'A',start,end,fs,n,timing,maxGapMs:1000*gap,stepMs:1000/fs,
    tracks,pairs,notice:syncNotice}
}

// Window ranges are cut once across all sites. The final window ends on the last frame.
export function syncRanges(groups){
  const frames=groups[0],n=frames.length,start=frames[0].time,end=frames[n-1].time
  const out=[{start,end,lo:0,hi:n}]
  if(end-start>12.1){
    let lo=0,hi=0
    for(let t=start;;t+=4){
      const left=Math.min(t,end-12)
      while(lo<n&&frames[lo].time<left-1e-5)lo++
      while(hi<n&&frames[hi].time<=left+12.00001)hi++
      out.push({lo,hi,start:frames[lo].time,end:frames[hi-1].time})
      if(t>=end-12-.05)break
    }
  }
  return out
}

export function syncCSV(s,mode='pairs',display=v=>v){
  const cell=v=>typeof v==='number'?+v.toFixed(7):csvField(display(v))
  const rows=[]
  if(mode==='waves'){
    rows.push(['time_s',...s.tracks.map(t=>t.id+'_'+t.target.site+(s.source==='fingertip'?'_contact_ppg_'+(s.channel||'unavailable'):'_relative_pos'))])
    for(let i=0;i<s.n;i++)rows.push([s.start+i/s.fs,...s.tracks.map(t=>t.signal?.[i])])
  }else{
    const fields=['id','site','x','y','width','height','bpm','quality','status']
    rows.push(['source','start_s','end_s','fs_hz','step_ms','timing','base',...fields.map(k=>'from_'+k),...fields.map(k=>'to_'+k),
      'hz','phase_lag_deg','lag_samples','lag_ms','coherence','plv','peak_corr','segments','status','reason'])
    function info(id){
      const t=s.tracks.find(t=>t.id===id)
      return [id,t.target.site,...(t.target.roi||[null,null,null,null]),t.bpm,t.quality,t.status]
    }
    for(const p of s.pairs)rows.push([s.source,s.start,s.end,s.fs,s.stepMs,s.timing,s.base,...info(p.from),...info(p.to),
      p.hz,p.phaseDeg,p.lagSamples,p.lagMs,p.coherence,p.plv,p.corr,p.segments,p.status,p.reason])
  }
  return rows.map(row=>row.map(cell).join(',')).join('\r\n')
}

// Illustrative traces use the same POS and quality checks as imported samples.
export function syncDemo(){
  return ['forehead','wrist','finger'].map((site,j)=>{
    const target={...region(site),roi:null},lag=[0,2,3][j]/30
    return Array.from({length:900},(_,k)=>{
      const time=k/30,t=time-lag,w=2*Math.PI*(1.25*t+.016*Math.sin(t*1.4))
      const pulse=(Math.sin(w)+.23*Math.sin(2*w-.45))*(1+.13*Math.sin(1.57*t+j*.6))+.09*Math.cos(t*(6+j*.48)+j)
      const zones=Array.from({length:5},(_,i)=>{
        const v=pulse+.035*Math.sin(k*.73+i+j)
        return [194+i+v,132+i+3.6*v,110+i+1.2*v]
      }).flat()
      return {time,target,W:36,H:24,cx:18,cy:12,light:130,cover:.64,bg:0,bgLight:4.3,weights:[440,500,600,700,800],zones}
    })
  })
}
