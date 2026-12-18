// Local descriptions for measured image features. No medical reference ranges.
const num=(v,d=2)=>Number.isFinite(v)?+v.toFixed(d):null
const pct=value=>Math.round(value*100)+'%'
const fmt=value=>value==null?'—':(value>0?'+':'')+value.toFixed(2)
const caution='結果只反映影像訊號。光線、移動與相機處理均會影響數值，無法換算成血流量、血氧或色素濃度。'
function note(source,title,detail,metrics,flag='ok'){
  return {source,title,detail,flag,metrics,caution}
}
export function pulseNote(r){
  if(r.demo)return note('合成示範','這是示範波形','可拍攝額頭、臉頰、手掌等部位。匯入至少 10 秒的影片，檢查五區訊號與背景閃爍。',{},'demo')
  const origin=r.target?.label?'本機影片 · '+r.target.label:'本機影片'
  const m={seconds:num(r.span),fps:num(r.fs),zones:r.zones,quality:r.quality,status:r.code||'ok',bpm:null}
  if(!r.bpm||r.code)return note(origin,'訊號不足，未提供脈率',r.reason||'請固定相機和取樣部位，並在穩定的光線下重拍。',m,'warn')
  const {agree,early,late}=r.stats
  Object.assign(m,{bpm:r.bpm,agree,early_bpm:early,late_bpm:late,hz:num(r.bpm/60,4)})
  const detail='前段 '+early+'、後段 '+late+' BPM。'+agree+' / '+r.zones+' 個有效區域支持主頻。'+
    (r.quality==='良好'?'各區與兩段的頻率一致性通過檢查。':'訊號較弱或一致性有限，建議在均勻光線下重拍比對。')
  return note(origin,'估計脈率 '+r.bpm+' BPM',detail,m,r.quality==='良好'?'ok':'attention')
}
function contrast(v,up,down,name){
  return Math.abs(v)<.05?name+'差低於 0.05':(v>0?up:down)+' '+Math.abs(v).toFixed(2)
}
export function photoNote(s,source,points,radius,mask,w,h){
  const m={width:w,height:h,points:points.map(pt=>pt.map(x=>num(x,6))),radius,skin_mask:mask,
    valid_a:num(s.a.fraction,4),valid_b:num(s.b.fraction,4),delta_ei:null,delta_mi:null}
  if(!s.ok||s.overlap)return note(source,'無法比較兩區',s.notice||'請將 A 和 B 分開，再選取受光接近的皮膚。',m,'warn')
  Object.assign(m,{delta_ei:num(s.ei,5),delta_mi:num(s.mi,5),log2_luma_ratio:num(s.light,5),
    a_ei:num(s.a.ei,5),a_mi:num(s.a.mi,5),b_ei:num(s.b.ei,5),b_mi:num(s.b.mi,5)})
  const quality='有效像素 A '+pct(s.a.fraction)+'、B '+pct(s.b.fraction)+'。'
  if(s.notice)return note(source,'兩區受光不一致',s.notice+quality,m,'attention')
  const detail='相較於 B，A 的'+contrast(s.ei,'泛紅指數高','泛紅指數低','泛紅指數')+'，'+
    contrast(s.mi,'暗度指數高','暗度指數低','暗度指數')+'。'+quality
  return note(source,'兩區相對色差',detail,m)
}
function median(list){
  list.sort((x,y)=>x-y)
  return (list[Math.floor((list.length-1)/2)]+list[Math.floor(list.length/2)])/2
}
export function seriesNote(rows,view,source,period,stale=false){
  const first=rows[0],last=rows.at(-1)
  const span=last?last.t-first.t:0
  const valid=rows.filter(r=>r[view].every(Number.isFinite))
  const fraction=valid.length/Math.max(1,rows.length)
  const scope={a:'A 區',b:'B 區',diff:'A − B'}[view]
  const m={view,window_s:period,span_s:num(span),samples:rows.length,valid:valid.length,
    start_s:num(first?.t),end_s:num(last?.t),ei_change:null,mi_change:null}
  if(!last||stale||span<3)return note(source,'等待連續影格','保持鏡頭和取樣部位固定，累積至少 3 秒後比較時間窗開頭和尾端的中位數。',m,'wait')
  if(!last[view].every(Number.isFinite)||fraction<.8||valid.some((r,i)=>i&&r.t-valid[i-1].t>.75))
    return note(source,'暫不判讀波動','有效樣本 '+pct(fraction)+'。請確認選區、亮度與取樣是否連續。',m,'warn')
  if(view==='diff'&&valid.some(r=>r.state==='lighting'))
    return note(source,'亮度差可能干擾結果','這段期間兩區的受光有落差。請避開反光和陰影後清除紀錄，重新取樣。',m,'attention')
  const early=valid.filter(r=>r.t<=first.t+span*.2)
  const late=valid.filter(r=>r.t>=last.t-span*.2)
  if(Math.min(early.length,late.length)<3)return note(source,'兩端的資料不足','請再持續取樣，直到開頭與尾端各有 3 筆以上有效讀值。',m,'wait')
  const [e,d]=[0,1].map(i=>num(median(late.map(r=>r[view][i]))-median(early.map(r=>r[view][i]))))
  Object.assign(m,{ei_change:e,mi_change:d,points:last.points,radius:last.radius,skin_mask:last.mask})
  return note(source,scope+' · 最近 '+span.toFixed(1)+' 秒','尾端與開頭各 20% 的中位數相比，泛紅變化 '+fmt(e)+'，暗度變化 '+fmt(d)+'。有效樣本 '+pct(fraction)+'。',m)
}
