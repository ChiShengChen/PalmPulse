import {words,fmt,safe,colors,traces,scatter} from './studio-plots.js'
import {btn,bar,card,note,row,axis,metric,table,legend,opt,range} from './studio-view.js'
import {investigate,baselineProfile} from './studio-math.js'
import {readHistory,snapshot} from './study.js'
import {avg} from './spectral.js'

const t=words
export function modelView(d){
  if(!d.stats)return note(t('採用的完整心搏不足。請切換到 BIDMC 或可用的量測。','Too few accepted beats. Select BIDMC or a usable recording.'))
  const count=Math.floor(d.r.x.length/d.r.fs/10+.00001)
  const k=Math.max(0,Math.min(Math.floor(d.m.beats[d.beat].start/10),count-1))
  if(!d.ai||d.ai.segment!==k*10)d.ai=investigate(d.r,d.m,k*10,d.network)
  const {signals,mask,mod,network,rank}=d.ai
  const short=t('不足 18 個採用拍。請用較長紀錄。','Requires at least 18 retained beats.')
  const ae=d.stats.auto(),chosen=ae?.rows[d.beat]
  const auto=card('Autoencoder · 101 → 4 → 101',ae?(
    row('#'+d.m.beats[d.beat].ordinal+' · '+chosen.set,btn('worst',t('檢視最大殘差','Largest test error')))+
    legend([t('原始形狀','Original'),t('重建','Decoded')])+
    traces('Local autoencoder',[[d.m.beats[d.beat].shape,colors[0]],[chosen.decoded,colors[1],2,true]])+
    axis('0%', '100%')+
    metric([[t('測試拍數','Test beats'),ae.n],['RMSE',fmt(ae.error,4)],[t('平均拍基準','Mean baseline'),fmt(ae.baseline,4)]])+
    note(t('每段獨立訓練，依時間取前 60% 心搏，隔一拍再測試。殘差只表示形狀偏離。','Local fit on the first 60% of beats. One beat separates training and test. Residuals describe shape differences only.'))):note(short))
  const hh=card('Neural HHSA · Morlet',mod.rows.length?(
    legend([t('導引波','Guide'),'Neural HHSA','Morlet'])+
    traces('HHSA',[[mod.original,colors[0]],[mod.rows[1].signal,colors[1]],[mod.rows[2].signal,colors[2]]])+axis('0 s','6 s')+
    table([t('方法','Method'),t('載波 Hz','Carrier Hz'),t('調變 Hz','AM Hz'),'NRMSE'],mod.rows.map(v=>[v.name,fmt(v.carrier,2),fmt(v.mod,2),fmt(v.error,3)]))+
    note(t('取開頭最多 60 秒。誤差表示單一成分重建的差距。','First 60 s at most. Errors compare single-component reconstructions.'))):note(t('需要連續可靠的時間戳。','Continuous reliable timing required.')))
  const sep=card(t('訊號分離','Signal separation')+' · '+k*10+'–'+(k+1)*10+' s',signals.length?(
    legend(signals.map(x=>x.name))+
    traces('Separation',signals.map((v,i)=>[v.signal,colors[i]]))+
    table(['Rank '+rank,'BPM',t('頻帶占比','Band power')],signals.map(x=>[x.name,fmt(x.peak),fmt(x.fraction*100)+'%']))+
    note(t('以標準化 RGB 分離。各方法取頻帶最集中的候選。秩不足時隱藏 ICA。','Standardized RGB. Highest spectral concentration per method. ICA requires full rank.'))):
    note(t('需要三個可用色彩通道與穩定時戳。可選 BUT 手指範例。','Requires three usable color channels and stable timing. Try the BUT finger sample.')))
  const cf=card(t('移除單一通道','Leave one color out'),(mask.length?
    table([t('移除','Removed'),t('所選','Selected'),'SQI','BPM'],mask.map(a=>[a.drop<0?t('完整','Full'):'RGB'[a.drop],a.channel||'—',fmt(a.score,3),fmt(a.bpm)])):note(t('適用接觸式 RGB。','Requires contact RGB.')))+
    note(t('重新評估剩餘通道與拒判，結果只供檢查，不取代正式讀值。影片可在分區圖逐區移除。','Recomputes scores and vetoes without one color. Diagnostic only. On video, use region removal.'))+btn('explore',t('分區移除','Region removal')))
  const networkCard=card('PaPaGei-S · 512 D',(network?
    table(['s',t('前段 cosine','Prev. cosine'),t('最接近','Closest'),'cosine'],network.matches.map((v,i)=>[
      btn('second:'+i*10,v.start_s+'–'+v.end_s,i===k),fmt(v.previous,3),v.nearest.id+' · '+v.nearest.start_s+'s',fmt(v.nearest.cosine,3)])):
    note(t('BIDMC 已內建特徵。自有訊號可在方法頁載入作者權重，計算後回到本頁。','BIDMC features are included. Use the methods view to load original weights for your own signal, then return.')))+btn('papagei',t('查看特徵與權重','Features and weights')))
  return `<div class="ps-guide">${row(t('共同游標','Shared cursor')+' · #'+d.m.beats[d.beat].ordinal,fmt(d.m.beats[d.beat].start,2)+' s')}${range('psBeat',0,d.m.beats.length-1,d.beat)}</div>
    <div class="ps-duo">${auto+hh+sep+cf+networkCard+
      card(t('檢查估計範圍','Check uncertainty'),note(t('目前只有 BUT RGB 的留出區間實驗。個人量測尚無校準區間。','Intervals were evaluated on BUT RGB only. Individual devices remain uncalibrated.'))+btn('study:validation',t('校準與實測','Calibration and results')))}</div>`
}
export function readRows(){
  try{return readHistory(localStorage)}catch{return []}
}
export function memoryRow(d,when=Date.now()){
  if(!d.s||!d.stats||!d.device.match(/^[A-Za-z0-9_-]{1,18}$/)||d.r.attribution||d.r.synthetic)return null
  const v=snapshot(d.r,d.s,when,{device:d.device,rest:d.condition==='rest',exercise:d.condition==='after'})
  return v&&{...v,side:d.side,condition:d.condition}
}
export function profile(d){
  const rows=readRows()
  const current=memoryRow(d,d.saved||Date.now())||rows.at(-1)
  return {rows,current,data:current?baselineProfile(current,rows,d.days,d.filter,current.when):null}
}
export function historyView(d){
  const {rows,current,data}=profile(d)
  const allowed=!!memoryRow(d)
  const choices=[['rest',t('靜息','Rest')],['morning',t('早晨','Morning')],['evening',t('晚間','Evening')],['before',t('運動前','Pre-exercise')],['after',t('運動後','Post-exercise')]]
  const options=card(t('儲存量測摘要','Save a summary'),
    `<label>${t('裝置代碼','Device ID')}<input id="psDevice" value="${safe(d.device)}" maxlength="18" placeholder="phone_1" pattern="[a-zA-Z0-9_-]+"></label><div class="ps-twin">
      <label>${t('側別','Side')}<select id="psSide">${opt([['na',t('未指定','Unspecified')],['left',t('左手','Left')],['right',t('右手','Right')]],d.side)}</select></label>
      <label>${t('情境','Condition')}<select id="psCondition">${opt(choices,d.condition)}</select></label></div>`+
      note(t('僅在此瀏覽器保存最近 100 筆摘要，與脈波方法頁共用。清除瀏覽器資料會失去紀錄。','The last 100 summaries stay in this browser and are shared with Methods. Clearing site data removes them.'))+
      (allowed?'':note(t('請用自己的量測和英文或數字裝置代碼，範例不納入紀錄。','Use your own signal and an alphanumeric device ID. Samples are excluded.')))+
      '<div class="ps-switch">'+btn('save',d.saved?t('已儲存','Saved'):t('儲存本次','Save recording'),!!d.saved,d.saved||!allowed?'disabled':'')+
      btn('backup',t('匯出紀錄','Export history'),false,!rows.length?'disabled':'')+
      (rows.length?btn('clear',d.confirm?t('確認清除全部','Confirm clear all'):t('清除全部','Clear all')):'')+'</div>')
  const base=card(t('個人波形基準','Personal template'),
    bar([7,30,90].map(v=>[String(v),v+t(' 天',' d')]),String(d.days),'days')+
    `<label>${t('篩選情境','Filter conditions')}<select id="psFilter">${opt([['all',t('全部','All')],...choices],d.filter)}</select></label>`+
    (current?row(allowed?t('目前量測','Current recording'):t('最近一筆紀錄','Last saved record'),safe(current.device)+' · '+fmt(current.bpm)+' BPM'):'')+
    (data?.summary?legend([t('當前','Current'),t('歷史中位','History median'),t('10–90 百分位','10th–90th pct')])+
      traces('Template',[[current.shape,colors[0],2.6],[data.summary[1],colors[1]],[data.summary[0],colors[2],1,true],[data.summary[2],colors[2],1,true]])+
      axis('0%','100%')+metric([[t('歷史筆數','Previous'),data.n],['RMSE',fmt(data.drift,4)]]):
      note(t('需至少三筆更早的可比紀錄。已找到 ','Requires three comparable earlier records. Found ')+(data?.n||0)))+
    note(t('依裝置、訊號類型、取樣條件與側別配對，當前紀錄不參與基準。','Device, modality, acquisition settings and side are matched. The current record is excluded.')))
  let charts=''
  if(data){
    const trends=data.shift.map(v=>[(v.when-current.when)/86400000,v.drift])
    const view=scatter('Template drift',[{points:trends,color:colors[0]}],[],-1,true)
    charts+=card(t('形狀漂移與重測','Shape drift and repeatability'),
      (view?view.html+axis(t('距本次天數','Relative day'),t('波形 RMSE','Shape RMSE')):'')+
      metric([[t('重測對數','Retest pairs'),data.repeat.n],['MAE · BPM',fmt(data.repeat.mae,2)]])+
      note(t('計入同側、同情境且間隔不超過 30 分鐘的相鄰歷史紀錄。','Adjacent prior records within 30 minutes on the same side and under matching conditions.')))
    const names=[t('左 / 右','Left / right'),t('早 / 晚','AM / PM'),t('運動前 / 後','Pre / post')]
    charts+=card(t('情境中位數','Condition medians'),table(['A / B','n','A','B','B − A'],data.contrasts.map((v,i)=>[names[i],v.n1+' / '+v.n2,fmt(v.x),fmt(v.y),fmt(v.x&&v.y?v.y-v.x:null)]))+
      note(t('單位 BPM，兩組可有不同筆數。比較時「篩選情境」可選全部。','BPM. Group sizes can differ. Select All to compare conditions.')))
  }
  return '<div class="ps-duo">'+options+base+charts+'</div>'
}
