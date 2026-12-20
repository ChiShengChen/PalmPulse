import {words,fmt,safe} from './studio-plots.js'
import {btn,card,note,row,metric,table,agreementPlot} from './studio-view.js'
import {pooled,parsePlan,phaseAt} from './studio-protocol.js'
import {referenceExample} from './verification.js'

const t=words
export function newExperiment(){
  return {text:t('靜坐,30\n量測,30\n恢復,30','Rest,30\nRecord,30\nRecovery,30'),steps:[],marks:[],elapsed:0,at:null,recordAt:null,take:0,label:''}
}
export function elapsed(e,now=performance.now()){
  return e.elapsed+(e.at===null?0:(now-e.at)/1000)
}
export function toggleTimer(e,now=performance.now()){
  if(e.at!==null){
    e.elapsed=elapsed(e,now);e.at=null
  }else{
    if(!e.steps.length)e.steps=parsePlan(e.text)
    if(e.elapsed>=e.steps.at(-1).end)return
    e.at=now
  }
}
export function stamp(e,label,now=performance.now()){
  const entry={label:label.trim().slice(0,50)||'E'+(e.marks.length+1),plan_s:elapsed(e,now),
    take:e.recordAt===null?null:e.take,video_s:e.recordAt===null?null:(now-e.recordAt)/1000,utc:new Date().toISOString()}
  e.marks.push(entry)
  return entry
}
export function clockText(e){
  const sec=elapsed(e),phase=phaseAt(e.steps,sec)
  return (phase?phase.label+' · '+fmt(phase.end-sec,1)+' s':e.steps.length?t('已完成','Finished'):t('待命','Ready'))+'  /  '+fmt(sec,1)+' s'
}
export function experimentView(d){
  const e=d.exp,running=e.at!==null,done=e.steps.length&&e.elapsed>=e.steps.at(-1).end
  return '<div class="ps-grid">'+card(t('量測流程','Protocol'),
    note(t('每行填寫名稱和秒數，以半形逗號分隔。上限 20 階段、每段 1–1800 秒，總長一小時。','Name and duration in seconds, separated by a comma. Up to 20 stages of 1–1800 s and one hour total.'))+
    `<textarea id="psPlan" aria-label="Protocol" rows="4" maxlength="1500" ${e.steps.length?'readonly':''}>${safe(e.text)}</textarea>
    <output id="psClock">${safe(clockText(e))}</output><div class="ps-switch">`+
      btn('timer',running?t('暫停','Pause'):e.steps.length?t('繼續','Resume'):t('開始','Start'),running,done?'disabled':'')+
      btn('resetPlan',d.reset?t('確認重設','Confirm reset'):t('重設','Reset'))+btn('camera',t('開啟相機','Open camera'))+'</div>'+
    (e.steps.length?table([t('階段','Stage'),'s'],e.steps.map(v=>[safe(v.label),v.start+'–'+v.end])):'')+
    note(t('流程可在切換分頁時繼續。關閉網頁前請匯出事件。','The clock continues across app views. Export events before closing the page.')))+
    card(t('事件標記','Event log'),`<label>${t('事件名稱','Event name')}<input id="psLabel" maxlength="50" value="${safe(e.label)}" placeholder="E1"></label>`+
    '<div class="ps-switch">'+btn('stamp',t('標記事件','Mark event'))+btn('events',t('匯出事件','Export events')+' · JSON')+'</div>'+
    table([t('事件','Event'),t('流程 s','Plan s'),t('錄影','Take'),t('影片 s','Video s')],e.marks.map(v=>[safe(v.label),fmt(v.plan_s,2),v.take??'—',
      v.video_s!=null&&d.take===v.take?btn('marker:'+v.video_s,fmt(v.video_s,2)):fmt(v.video_s,2)]))+
    note(t('影片時間從瀏覽器開始錄製起算。暫停流程不會暫停錄影，事件時間不是硬體同步。','Video time starts with browser recording and continues while the plan is paused. Event timing is software based.')))+
    '</div>'
}
function summaries(runs){
  if(!runs.length)return ''
  const p=pooled(runs),rate=v=>p.eligible?fmt(100*v.n/p.eligible)+'%':'—'
  const a=t('主方法','Primary'),b=t('複核','Review')
  return card(t('同一批資料比較','Paired comparison'),
    metric([[t('總窗數','Windows'),p.total],[t('有參考值','With reference'),p.eligible],[t('共同通過','Shared'),p.commonPrimary.n]])+
    table([t('方法','Method'),'n',t('覆蓋率','Coverage'),'MAE','RMSE','Bias','≤5 BPM'],[[a,p.primary],[b,p.review],[a+' ∩',p.commonPrimary],[b+' ∩',p.commonReview]].map(([label,x])=>[label,x.n,rate(x),fmt(x.mae,2),fmt(x.rmse,2),fmt(x.bias,2),x.within5]))+
    note(t('∩ 僅比較兩法共同通過的十秒窗。每窗等重，未按受試者加權。影片用 POS、波形用逐拍法，混合來源時請分組解讀。','∩ uses the same accepted 10 s windows. Each window counts once. Videos use POS and waveforms use beat timing. Review different sources separately.')))+
    '<div class="ps-grid">'+[p.primary,p.review].map((x,i)=>agreementPlot(x,'Bland–Altman · '+(i?b:a),t('每點為一窗，同人多窗可能相關。','One point per window. Repeated windows may be correlated.'))).join('')+'</div>'
}
export function pairingView(d,batch=false){
  const ex=referenceExample(d.r),runs=batch?d.runs:d.pair?[d.pair]:[]
  const num=(key,label)=>`<label>${label}<input type="number" step="any" id="ps${key}" value="${safe(d[key])}"></label>`
  const fields=batch?note(t('選取最多 40 份短片或波形。A.mp4、B.csv 可各配 A.ref.csv、B.ref.csv。使用同一個時間偏移和目前影片取樣框，依序在本機運算。','Select up to 40 recordings. Pair A.mp4 and B.csv with A.ref.csv and B.ref.csv. Files use the same offset and video ROI and run sequentially on device.'))+
    num('BatchOffset',t('共同偏移 s','Common offset s'))+'<div class="ps-switch">'+btn('batchFiles',t('選取檔案並執行','Select files and run'),false,d.task?'disabled':'')+(d.task?btn('cancel',t('停止','Stop')):'')+'</div><output id="psProgress" aria-live="polite">'+safe(d.progress)+'</output>':
    note(t('起點偏移為光學 0 秒對應的參考時間。若有第二個共同事件，可自動估算線性時鐘漂移（±5% 內）。不以最小誤差搜尋時間。','Offset is reference time at optical zero. An optional second shared event automatically corrects linear drift within ±5%. No tuning to minimize errors.'))+
    '<div class="ps-fields">'+num('Offset',t('起點偏移 s','Offset s'))+num('Optical',t('事件二 · 光學 s','Second · optical s'))+num('Reference',t('事件二 · 參考 s','Second · reference s'))+'</div><div class="ps-switch">'+
    (ex?btn('exampleRef',t('內建同步參考','Paired example')+' · '+ex.kind):'')+btn('refFile',t('匯入參考 CSV','Reference CSV'))+(d.reference?btn('again',t('重新計算','Recompute')):'')+'</div>'+
    (d.reference?note(safe(d.reference.name)+(d.pair?' · ×'+fmt(d.pair.scale,6):'')):'')
  const result=batch?table([t('檔名','File'),t('狀態','Status'),'BPM','n','MAE'],runs.map(r=>[safe(r.id),safe(r.status)+(r.trimmed?' · trimmed':'')+(r.approximate?' · ≈':''),fmt(r.bpm),pooled([r]).primary.n,fmt(pooled([r]).primary.mae,2)])):
    d.pair?table(['s',t('狀態','Status'),t('參考','Reference'),'BPM','Δ',t('複核','Review'),'Δ'],d.pair.windows.map(w=>[w.start+'–'+w.end,safe(w.status),fmt(w.reference),fmt(w.bpm),fmt(w.delta),fmt(w.reviewBpm),fmt(w.reviewDelta)])):''
  return card(batch?t('批次處理','Batch processing'):t('同步驗證','Reference alignment'),fields+
    note(t('參考欄位可用','Reference headers')+' · time_s,bpm / r_peak_s / time_s,ecg · '+t('影片另可用','Videos also accept')+' time_s,ppg')+
    (runs.length?'<div class="ps-switch">'+btn('pairCSV','CSV')+btn('pairJSON','JSON')+(runs.some(r=>r.trials?.length)?btn('vsrc:'+(batch?'batch':'pair'),t('7.0 比較','7.0 comparison')):'')+'</div>'+result:''))+
    summaries(runs)
}
