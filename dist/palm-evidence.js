import {decision,groups,deviceSplit} from './palm-policy.js'
import {controlValues,personalTrend,agreementByWindow} from './palm-math.js'
import {profile} from './studio-models.js'
import {reviewWindows} from './window-review.js'
import {words,fmt,colors,safe} from './studio-plots.js'
import {row,note,table,metric,legend,axis} from './studio-view.js'
import {action,choices,select6,num6,canvas6,line6,grid6} from './palm-plots.js'

const t=words
const share=x=>x==null?'—':fmt(x*100)+'%'
export function policyView(p){
  const s=decision(p),{trial:a,base:b}=s
  const n=a.n-b.n
  const ink=[colors[0],colors[2],'#455c78']
  const parts=(v,label)=>row(label+' · '+v.n+' / '+s.total,[v.ok,v.bad,v.missing].join(' / '))+
    '<div class="pc-slices">'+[v.ok,v.bad,v.missing].map((x,i)=>'<i style="width:'+x/Math.max(1,s.total)*100+'%;background:'+ink[i]+'"></i>').join('')+'</div>'
  return grid6(t('門檻試算 · 手機接觸式 RGB','Threshold lab · contact RGB'),
    '<div class="pc-fields">'+
    select6('ref',t('參考','Reference'),[['target',t('發布心率','Published HR')],['qrs',t('ECG 標記','ECG QRS')]],p.ref)+
    select6('tol',t('容許誤差','Tolerance'),[3,5,10].map(n=>[n,'±'+n+' BPM']),p.tol)+
    select6('site',t('部位','Site'),[['all',t('全部','All')],['finger',t('手指','Finger')],['ear',t('耳部','Ear')]],p.site)+
    select6('motion',t('動作','Motion'),[['all',t('全部','All')],['0',t('靜止','Rest')],['1',t('其他條件','Other conditions')]],p.motion)+
    select6('fold',t('受試者','Participants'),[['all',t('全部 12 人','All 12 IDs')],['0',t('校準組 6 人','Calibration · 6')],['1',t('檢查組 6 人','Check · 6')]],p.fold)+
    num6('cost',p.cost,t('超標代價 · 拒判 = 1','Miss cost · abstain = 1'),0,100,.5)+'</div>'+
    row(t('試算門檻','Trial cutoff')+' · '+fmt(p.cut/20,2),s.total+t(' 個十秒窗',' windows'))+
    `<input type="range" min="0" max="19" value="${p.cut}" id="pcThreshold" style="--p:${p.cut/19*100}%" aria-label="${t('試算門檻','Trial cutoff')}">`+
    '<div class="ps-legend">'+[t('範圍內','Within'),t('超標','Miss'),t('未回報','Withheld')].map((x,i)=>'<span><i style="background:'+ink[i]+'"></i>'+x+'</span>').join('')+'</div>'+
    parts(b,t('現行','Default')+' · 0.70')+parts(a,t('試算','Trial')+' · '+fmt(p.cut/20,2))+
    metric([[t('回報變化','Δ kept'),n],[t('範圍內變化','Δ within'),a.ok-b.ok],[t('超標變化','Δ misses'),a.bad-b.bad],['MAE',fmt(a.mae,2)+' BPM']])+
    note(t('試算不影響量測。誤差只計回報的片段。分數再低也會保留通道不足和候選衝突的拒判。','Simulation only. MAE uses reported windows. Channel and conflict vetoes remain active.'))+
    row(action('policyJSON',t('匯出試算','Export trial')+' · JSON'),action('resetPolicy',t('重設','Reset'))))+
    '<div class="ps-duo">'+grid6(t('代價與拒判來源','Cost and abstentions'),
      row(t('每窗平均代價','Loss per window'),fmt(b.loss,3)+' → '+fmt(a.loss,3))+canvas6('pcCost','Decision loss',660,245)+axis('0.00','0.95')+
      note(t('綠線為各門檻的平均代價，橘線標示試算門檻。超標次數乘以代價，加上拒判數，除以總窗數。','Mean cost across thresholds. Orange marks your cutoff. Misses × cost plus abstentions, divided by all windows.'))+
      table([t('拒判原因','Reason'),'n'],[[t('低於門檻','Below cutoff'),a.missing-s.conflict-s.weak],[t('候選衝突','Conflict'),s.conflict],[t('通道不足','Channels'),s.weak]])+
      note(t('兩種參考相差超過 5 BPM 的窗數為 ','Reference differences over 5 BPM · ')+s.refMismatch))+
    grid6(t('分數與實際命中率','Score vs. observed agreement'),
      legend([t('容許範圍內比例','Observed fraction'),t('分數','Score')])+canvas6('pcReliability','Score reliability',660,245)+axis('0.0','1.0')+
      table([t('分數組','Score bin'),'n',t('平均分數','Mean'),t('命中率','Within')],s.points.filter(r=>r.n).map(r=>[fmt(r.k/10,1)+'–'+fmt((r.k+1)/10,1),r.n,fmt(r.mean,2),share(r.rate)]))+
      note(t('這是分組實測，分數未校準成個人機率。分數圖使用所有未被硬性排除的候選。','Descriptive bins for every candidate surviving vetoes. Scores are not personal probabilities.')))+'</div>'+
    note('Nemcova et al. · BUT PPG 2.0.0 · doi:10.13026/tn53-8153 · CC BY 4.0 · '+t('沿用 5.0 留出組，不能推算手掌準確度。','Reused holdout. Palm accuracy remains untested.'))
}
export function policyPaint(p){
  const s=decision(p)
  line6('pcCost',[{values:s.curve.map(v=>v.loss)}],{lines:[[p.cut/19,colors[2]]],dec:2})
  line6('pcReliability',[{values:s.points.map(v=>v.rate),dots:true},{values:s.points.map(v=>v.mean),dash:true}],{low:0,high:1})
}
export function disagreement(d){
  if(!d.stats)return ''
  const rows=agreementByWindow(d.r,d.m,reviewWindows(d.r))
  if(!rows.length)return ''
  return grid6(t('方法分歧 · 十秒窗','Method disagreement · 10 s'),
    '<div class="pc-ribbon">'+rows.map((v,i)=>action('segment:'+v.s,
      '<small>'+v.s+' s</small><b style="color:'+(v.delta==null?'#9fb0c5':Math.abs(v.delta)>5?colors[2]:colors[0])+'">'+fmt(v.delta)+'</b>',Math.floor(d.m.beats[d.beat].start/10)===i)).join('')+'</div>'+
    note(t('色格為複核減逐拍的 BPM。橘色表示相差超過 5 BPM，缺值不補零。點選可切換模型段落。','Review minus beat estimate in BPM. Orange indicates a difference over 5 BPM. Tap a window to inspect it.'))+
    '<details><summary>'+t('查閱各窗','Review all windows')+'</summary>'+table(['s',t('逐拍','Beat'),t('複核','Review'),'Δ BPM',t('狀態','Gate')],rows.map(v=>[v.s,fmt(v.beats),fmt(v.spectral),fmt(v.delta),safe(v.status)]))+'</details>')
}
export function cohortView(runs,device){
  const intro=note(t('可同時選 manifest.csv，逐列指定檔名主幹、匿名受試者、裝置和參考偏移秒數。請使用代碼。','Optionally include manifest.csv with the file stem, pseudonymous subject, device and reference offset in seconds. Use codes only.'))+
    row('<code>record,subject,device,offset_s</code>',action('manifest',t('下載範本','Template')))
  if(!runs.length)return grid6(t('跨裝置與受試者','Devices and participants'),intro)
  const s=groups(runs)
  const devices=[...new Set(runs.map(r=>r.device).filter(Boolean))]
  const split=deviceSplit(runs,device)
  const hold=devices.length>1?'<div class="pc-fields">'+select6('hold',t('留出裝置','Hold out device'),[['',t('選擇裝置','Choose device')],...devices.map(s=>[s,s])],split?.device||'')+'</div>'+
    (split?table([t('組別','Group'),t('人數','IDs'),t('通過 / 參考','Kept / ref'),'MAE','Macro MAE'],[split.held,split.other].map((v,i)=>[i?t('其餘','Other'):safe(device),v.measured+' / '+v.subjects,v.n+' / '+v.eligible,fmt(v.mae,2),fmt(v.macro,2)]))+
    note(t('其餘裝置已排除留出組受試者的所有紀錄。固定演算法，未重新訓練。排除的重疊紀錄數為 ','Other devices exclude every participant on the held device. Fixed estimators, no retraining. Shared files excluded · ')+split.sharedExcluded):''):''
  const lines=(rows,key)=>table([t('組別','Group'),t('檔案','Files'),t('未配對','Unpaired'),t('通過 / 參考','Kept / ref'),'MAE',t('人數','IDs'),t('逐人 MAE','Macro MAE'),'95% CI'],
    rows.map(v=>[safe(v[key]),v.files,v.rejected,v.n+' / '+v.eligible,fmt(v.mae,2),v.measured+' / '+v.subjects,fmt(v.macro,2),v.ci?v.ci.map(x=>fmt(x,2)).join('–'):'—']))
  return grid6(t('跨裝置與受試者','Devices and participants'),intro+lines(s.byDevice,'device')+
    (s.paired.length?table(['A','B',t('共同人數','Shared IDs'),'B − A · MAE'],s.paired.map(v=>[safe(v.a),safe(v.b),v.n,fmt(v.diff,2)])):'')+
    (s.bySubject.length?'<details><summary>'+t('逐人檢查','Participant details')+'</summary>'+lines(s.bySubject,'subject')+'</details>':'')+
    note(t('各人按自己的可用窗計算 MAE 後等權平均。至少四人才按人重抽 1,000 次。共同受試者可能在不同時間量測。','Macro MAE gives each evaluable ID equal weight. Percentile intervals use 1,000 participant resamples for ≥4 IDs. Matched IDs may have different recording times.'))+
    hold+action('cohortJSON',t('匯出彙總','Export summary')+' · JSON'))
}
export function controlPanel(d,key){
  const {rows,current}=profile(d)
  const cluster=current?rows.filter(v=>v.key===current.key&&(v.side||'na')===(current.side||'na')&&
    (d.filter==='all'||v.condition===d.filter)&&v.when>=current.when-864e5*d.days&&v.when<current.when).concat(current).sort((a,b)=>a.when-b.when):[]
  const pred=personalTrend(controlValues(cluster,key)),pts=pred.points,z=pts.at(-1)
  return {pts,html:grid6(t('個人管制圖','Personal control chart'),
    choices('control',[['bpm','BPM'],['width',t('半高寬','Width')],['crest',t('上升時間','Rise')],['a2','H2/H1']],key)+
    (z?row(t('最新可用值','Last available')+' · '+fmt(z.x,2),z.flag==null?'—':z.flag?t('超出歷史帶','Outside band'):t('歷史帶內','Within band'))+
      legend([t('實測','Observed'),t('歷史中位','Prior median'),t('上下界','Limits'),t('情境估計','Context estimate')])+
      canvas6('pcControl','Control chart',700,232)+axis(t('依量測順序','Session order'),pts.length+t(' 筆',' records'))+
      metric([[t('本次事前估計','Prior estimate'),fmt(z.estimate,2)],[t('逐次測試','Past-only tests'),pred.n],[t('情境 MAE','Context MAE'),fmt(pred.mae,2)],[t('中位數 MAE','Median MAE'),fmt(pred.reference,2)]]):'')+
    note(t('相同情境累積三筆後，依筆數將估計值從歷史中位數調向情境中位數。每次只使用更早的紀錄，至少三次預測才報告誤差。','From three prior matching sessions, the estimate blends the context median with the prior median. Errors use at least three past-only predictions.'))+
    note(t('取當時之前最多 20 筆可比資料。至少 5 筆且變化足夠才畫歷史中位數 ±3 個穩健標準差。僅描述個人變化。','Up to 20 prior matched measurements. The band uses median ±3 scaled MAD after five variable records. Descriptive only.')))}
}
