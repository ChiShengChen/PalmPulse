// Rerun the original multi-zone POS estimator on fixed video-time windows.
// A local success never undoes a rejected recording.
import {windowScore} from './physio.js'
import {rateReference,targetWindow} from './verification.js'
import {avg} from './spectral.js'
import {contactReference,contactWindow} from './trial-reference.js'

export function clipWindows(r){
  if(!r?.frames?.length||r.demo)return null
  const approximate=!!r.offline||r.frames.some(f=>f.approx)
  const total=Math.floor((r.duration+1e-6)/10),windows=[]
  for(let i=0;i<total;i++){
    const start=i*10,end=start+10
    const frames=r.frames.filter(f=>f.time>=start&&f.time<end)
    const scored=frames.length>=90?windowScore(frames):null
    const status=!scored?'sparse':scored.status!=='ok'?scored.status:!r.bpm?'recording':'ok'
    const reason=!scored?'影格不足，請使用較高幀率的原片。':status==='recording'?r.reason:scored.reason
    windows.push({start,end,frames:frames.length,agree:scored?.agree??null,status,reason,
      bpm:status==='ok'?scored.bpm:null})
  }
  return {total,site:r.target?.site||'auto',approximate,unused:Math.max(0,r.duration-10*total),
    accepted:windows.filter(w=>w.bpm!=null).length,windows}
}
export function clipPair(data,text,offset){
  if(data.approximate)throw Error('timing')
  const ppg=/^\uFEFF?time_s,ppg\r?\n/.test(text)
  const {ref,type}=ppg?contactReference(text,offset):rateReference(text,offset)
  if(!ref.some(v=>{const t=ppg?v.time:v[0];return t>=0&&t<data.total*10}))throw Error('overlap')
  const windows=data.windows.map(w=>{
    const t=ppg?contactWindow(ref,w.start):targetWindow(ref,w.start)
    return {...w,reference:t.reference,referenceStatus:t.status||'ok',
      delta:w.bpm!=null&&t.reference!=null?w.bpm-t.reference:null}
  })
  const values=windows.map(w=>w.delta).filter(Number.isFinite)
  return {...data,windows,type,offset,eligible:windows.filter(w=>w.reference!=null).length,
    paired:values.length,mae:values.length?avg(values.map(Math.abs)):null}
}
export function clipCSV(data){
  const header='site,start_s,end_s,frames,approximate,agree_zones,status,pos_bpm,reference_type,offset_s,reference_status,reference_bpm,delta_bpm'
  return [header,...data.windows.map(w=>[data.site,w.start,w.end,w.frames,+data.approximate,w.agree,w.status,
    w.bpm,data.type,data.offset,w.referenceStatus,w.reference,w.delta].join(','))].join('\r\n')
}

export function clipInspector(get,jump,download){
  const area=get('clipReview'),bar=get('clipSegments'),out=get('clipStatus')
  const input=get('clipCSV'),field=get('clipOffset'),alert=get('clipAlert')
  let recording=null,raw=null,paired=null,index=0,seq=0
  const fmt=v=>Number.isFinite(v)?v.toFixed(1):'—'
  function paint(){
    const d=paired||raw
    if(!d)return
    const w=d.windows[index]
    for(const [i,b] of Array.from(bar.children).entries())b.setAttribute('aria-pressed',String(i===index))
    get('clipClear').hidden=!paired;get('clipExport').disabled=!d.total
    field.disabled=get('clipAdd').disabled=d.approximate||!d.total
    get('clipSubtitle').hidden=d.approximate
    const lines=['通過段數 '+d.accepted+' / '+d.total+(d.unused>=.05?' · 尾段未納入 '+fmt(d.unused)+' s':'')]
    if(w){
      lines.push(w.start+'–'+w.end+' s · '+w.frames+' frames · POS '+fmt(w.bpm)+' BPM')
      if(w.reason)lines.push(w.reason)
      if(paired){
        lines.push('參考 '+fmt(w.reference)+' BPM · Δ '+fmt(w.delta)+' BPM')
        lines.push('有效參考 '+d.eligible+' / '+d.total+' · 配對成功 '+d.paired+' · MAE '+fmt(d.mae)+' BPM')
      }
    }
    if(d.approximate)lines.push('使用估計時間，已停用同步配對。')
    out.replaceChildren(...lines.map(v=>{const p=document.createElement('p');p.textContent=v;return p}))
  }
  function load(){
    if(!recording||raw)return
    raw=clipWindows(recording)
    if(!raw)return
    bar.replaceChildren(...raw.windows.map((w,i)=>{
      const b=document.createElement('button')
      b.type='button';b.className=w.bpm?'rv-ok':'rv-low'
      b.innerHTML='<small>'+w.start+'–'+w.end+' s</small><b>'+fmt(w.bpm)+'</b><span>'+(w.bpm?'BPM':'未通過')+'</span>'
      b.onclick=()=>{index=i;jump(w.start+5);paint()}
      return b
    }))
    paint()
  }
  area.ontoggle=()=>{if(area.open)load()}
  get('clipAdd').onclick=()=>{input.value='';input.click()}
  field.oninput=get('clipClear').onclick=()=>{seq++;paired=null;alert.hidden=true;paint()}
  input.onchange=async()=>{
    const id=++seq,file=input.files[0],offset=field.valueAsNumber
    if(!file||!raw)return
    paired=null;alert.hidden=true;paint()
    try{
      if(file.size>12000000)throw Error('size')
      const text=await file.text()
      if(id!==seq)return
      paired=clipPair(raw,text,offset)
    }catch{
      if(id!==seq)return
      alert.textContent='未能載入。請檢查欄名、時間對齊、有效拍數或重複代碼。'
      alert.hidden=false
    }
    paint()
  }
  get('clipExport').onclick=()=>download(new Blob([clipCSV(paired||raw)],{type:'text/csv;charset=utf-8'}),'PalmPulse-POS-windows.csv')
  return r=>{
    seq++;raw=null;paired=null;index=0;field.value='0';input.value=''
    alert.hidden=true;area.open=false;bar.replaceChildren();out.replaceChildren()
    recording=r.demo?null:r
    area.hidden=!recording?.frames?.length
  }
}
