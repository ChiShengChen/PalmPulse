import {rgbResults} from './rgb-results.js'
import {referenceExample} from './verification.js'
import {windowTraces} from './window-review.js'

const labels={timing:'時間戳不穩或缺幀',rate:'幀率不足',flat:'訊號變化不足',
  conflict:'通道之間的主頻不一致',channels:'可用通道少於兩個',score:'未達複核門檻',
  few:'參考筆數不足',span:'參考涵蓋不足七秒',gap:'參考時間中斷',beats:'完整拍距不足',paired:'配對成功'}
const colors=['#ff9894','#5ce2bd','#85bfff']
const cohorts=[['all','全部部位'],['finger','手指全部'],['finger0','手指靜止'],['finger1','手指動作'],
  ['ear','耳部全部'],['ear0','耳部靜止'],['ear1','耳部動作'],['concordant','兩參考差距 ≤ 5 BPM'],['discordant','兩參考差距 > 5 BPM']]
const methods=[['R','R · 4.0'],['G','G'],['B','B'],['maxV4','RGB · 最高舊分數'],['rgbHR','RGB · HR'],['rgbQRS','RGB · QRS']]
const scope='同時顯示的通道峰值只供檢查。此處的複核不會改寫主脈率或恢復被拒判的量測。'
const title='十秒分段複核'
const status=row=>row.pass?'通過複核':labels[row.reason]||'未通過'

export function reviewUI({fmt,card,note,plot,footer,pair,table,tag,wide,bar,button,select}){
  const sign=v=>Number.isFinite(v)?(v>0?'+':'')+fmt(v,2):'—'
  const pct=x=>fmt(x==null?null:100*x,1,'%')
  const stats=(a,b,c)=>'<div class="ws-metrics">'+a+b+c+'</div>'
  const item=(k,v,c)=>'<span class="rv-value" style="color:'+c+'">'+k+' '+v+'</span>'
  function refButton(r){
    const built=referenceExample(r)
    return built?button('builtIn',built.kind==='qrs'?'對照內建 ECG 標記':'對照內建監護器心率'):''
  }
  function panel(r,data,index,p){
    if(!data?.total)return ''
    const row=data.windows[index],multi=data.model.includes('RGB')
    const ref=p?.windows?.[index],traces=windowTraces(r,row.start)
    const cells=data.windows.map((w,i)=>'<button type="button" data-ws="segment'+i+'" aria-pressed="'+(i===index)+
      '" class="'+(w.pass?'rv-ok':'rv-low')+'"><small>'+w.start+'–'+w.end+' s</small><b>'+fmt(w.bpm,1)+
      '</b><span>'+(w.pass?'通過複核':'未通過')+'</span></button>').join('')
    const legend=card(multi?'RGB · 十秒分段複核':title,
      '<div class="rv-head"><b>'+data.kept+' / '+data.total+'</b> <span>通過段數</span><small>SQI ≥ '+fmt(data.cut,2)+'</small></div>'+
      (data.total>1?'<div class="rv-strip">'+cells+'</div>':'')+
      '<div class="rv-selected '+(row.pass?'rv-ok':'rv-low')+'"><b>'+status(row)+'</b><span>'+row.start+'–'+row.end+' s</span></div>'+
      (ref?stats(wide('參考',fmt(ref.reference)),wide('逐拍脈率',fmt(ref.bpm)),wide('複核頻率',fmt(row.bpm))):
        data.total===1?stats(wide('通道',row.pass?row.channel:'—'),wide('SQI',fmt(row.score,3)),wide('複核頻率',fmt(row.bpm))):'')+
      note(data.total>1?'選取任一完整十秒區間查看波形。數值單位為 BPM。':'脈率單位為 BPM。')+
      (r.id==='video'?note('此處使用影片的綠色通道。要查看五區合成結果，請回影片頁展開分段檢查。'):'')+
      (data.unused_s>=.05?note('尾段未納入 '+fmt(data.unused_s,2,' s')):'')+
      bar((p?.windows?button('reference','查看配對'):refButton(r)||button('reference','接上參考訊號'))+button('windowsCSV','分段 CSV')+button('rgb','RGB 實測')),'rv-overview')
    const events=p?.events?.filter(t=>t>=row.start&&t<row.end)
    const markers=events?.length?'<div class="rv-events" aria-hidden="true">'+events.map(t=>'<i style="left:'+((t-row.start)*10)+'%"></i>').join('')+'</div>':''
    const graphs=traces.map((x,i)=>{
      const q=row.rows[i],selected=row.pass&&q?.channel===row.channel
      const key=multi?'RGB'[i]:row.channel,c=multi?colors[i]:colors[1]
      return '<div class="rv-channel"><div>'+item(key,selected?'✓':'',c)+
        (q?'<span>'+fmt(q.bpm,1)+' BPM</span><span>SQI '+fmt(q.score,2)+'</span>':'<span>無有效訊號</span>')+
        '</div>'+(x?'<div class="rv-trace">'+plot([[x,c,1.65]],{w:460,h:64,strip:true})+markers+'</div>':'')+'</div>'
    }).join('')
    const details=card(multi?'各色通道的主頻':'分段主頻',graphs+footer(row.start+' s',row.end+' s')+
      (markers?'<div class="mx-legend">'+tag('#ffce81','ECG 標記事件')+'</div>':'')+
      note(multi?'各通道分別正規化，勾號標示通過的候選。相同的圖高不代表相同振幅。':'每段獨立檢查頻譜。分數反映研究模型的估計。')+
      note(scope)+(multi?note('此為 RGB · HR 模型。手機實際影像與不同裝置仍需另外驗證。'):''))
    return pair(legend,details)
  }

  function paired(p,r){
    const summary=v=>[v.n+' / '+p.eligible,fmt(v.mae,2),sign(v.bias),fmt(v.rmse,2),v.n?v.within5+' / '+v.n:'—']
    return (p.sample?note(p.type==='peaks'?'使用這一段的 ECG 標記。可回到分段複核查看標記位置。':'參考來自同段監護器每秒的心率。'):'')+
      stats(wide('完整時段',p.total),wide('有效參考',p.eligible),wide('逐拍配對',p.n))+
      table(['方法','配對／有效參考','MAE','Bias','RMSE','≤ 5 BPM'],[['逐拍脈率',...summary(p)],
        ...(p.review?[['複核頻率',...summary(p.review)]]:[])])+
      note('誤差只計雙方都有數值的時段，正值表示估計偏高。兩種方法採用的時段可能不同。')+
      '<div class="rv-list">'+p.windows.map(w=>'<div><div><b>'+w.start+'–'+w.end+' s</b><span class="'+
        (w.status==='paired'?'rv-ok':'rv-low')+'">'+labels[w.status]+'</span></div>'+
        '<div class="rv-row"><span>參考 <b>'+fmt(w.reference)+'</b></span><span>逐拍 <b>'+fmt(w.bpm)+'</b></span><span>複核 <b>'+
        fmt(w.reviewBpm)+'</b></span></div><div class="rv-row"><small>Δ BPM</small><small>'+sign(w.delta)+'</small><small>'+sign(w.reviewDelta)+'</small></div>'+
        (w.reviewStatus!=='pass'&&labels[w.reviewStatus]?'<small>'+labels[w.reviewStatus]+'</small>':'')+'</div>').join('')+'</div>'+
      (p.unused_s>=.05?note('尾段未納入 '+fmt(p.unused_s,2,' s')):'')+
      note(p.type==='auto'?'ECG 由斜率能量自動抓峰，未經人工覆核。':'僅配對參考與有效拍數充足的十秒窗。')+
      (p.attribution?note(p.attribution):'')+
      (r.kind!=='pressure'?bar(button('quality','查看分段波形')+button('windowsCSV','分段 CSV')):'')
  }

  function benchmark(group,cut,axis){
    const data=rgbResults.groups[group],audit=rgbResults.referenceAudit
    const range=x=>x?'['+x.map(v=>fmt(v,2)).join(', ')+']':'—'
    const cards=methods.map(([key,name])=>{
      const a=data.methods[key][cut],b=a[axis]
      const active=key==='rgbHR',c=active?'#63ebd1':'#93b4e8'
      return '<article class="'+(active?'rv-active':'')+'"><div class="rv-line"><b>'+name+'</b><span>'+a.n+' / '+data.total+' · '+pct(a.coverage)+'</span></div>'+
        '<div class="rv-track"><i style="background:'+c+';width:'+(100*a.coverage)+'%"></i></div>'+
        '<div class="rv-line"><span>MAE <b>'+fmt(b.mae,2)+'</b></span><small>'+range(b.mae95)+'</small></div>'+
        '<div class="rv-line"><small>IDs '+a.ids+' / '+data.ids+'</small><small>≤ 5 BPM · '+(a.n?b.within5+' / '+a.n:'—')+'</small></div></article>'
    }).join('')
    const top=card('手機 RGB · 通過率與誤差',
      bar('<label>資料分組 '+select('rvGroup',cohorts,group)+'</label>'+button('bench','四組資料比較'))+
      bar(button('published','資料集心率欄位',axis==='published')+button('qrs','ECG 標記重算',axis==='qrs'))+
      bar(['0.50','0.70','0.85','前 10%'].map((v,i)=>button('rgbCut'+i,(i===3?'':'≥ ')+v,cut===i)).join(''))+
      note('選擇參考只會重算誤差。模型、候選脈率和通過段數維持固定。')+
      (cut===3?note('共同可評分段數 '+data.common+' · 各方法各自選出最高分的一成，入選片段可能不同。'):'')+
      '<div class="rv-grid">'+cards+'</div>'+
      note('橫條表示通過段數除以全部時段。MAE 以 BPM 表示，括號為依受試者重抽的 95% 區間。少於兩位通過時不列區間。')+
      note('R、G、B 共用 4.0 紅色模型。最高舊分數採其中最高分。兩個 RGB 模型分別用原始心率欄位及 ECG 標記重算值訓練。')+
      note('此比較使用 BUT 的十秒手機波形，依受試者切分。26 人訓練，12 人留出。結果屬探索性，未測試本機相機的完整流程。')+
      bar(button('rgbExport','下載 RGB 統計')+button('quality','返回品質複核')))
    const paired=data.versus.R,delta=paired[axis]
    const shared=cut===1?card('RGB · HR 與 R 的配對比較',
      stats(wide('共同通過',paired.both),wide('只有 RGB',paired.onlyRGB),wide('只有 R',paired.onlyBaseline))+
      table(['RGB − R','差值','95%'],[['通過率差 · pp',sign(paired.coveragePP),range(paired.coveragePP95)],
        ['各自通過 MAE',sign(delta.conditionalDelta),range(delta.conditional95)],
        ['共同通過 MAE',sign(delta.sharedDelta),range(delta.shared95)]])+
      note('在相同受試者上重抽 2,000 次。誤差差值為負表示 RGB 較低。區間含零時，無法確定誤差有改善。')):''
    const difference=card('BUT PPG · 參考值核對',
      stats(wide('全資料',audit.full.total),wide('相差逾 5 BPM',audit.full.over5),wide('其中屬留出組',audit.held.over5))+
      note('在相差逾 5 BPM 的片段中，由原始 ECG 另行偵測的脈率與標記重算值相差不超過 5 BPM 的有 '+audit.discrepancy.autoWithin5QRS+' / '+audit.discrepancy.total+'。')+
      note('兩種心電分析共用同一筆 ECG。這項檢查無法確認光學與心電的對齊，原始心率欄位仍保留。'))
    return top+(shared?pair(shared,difference):difference)
  }
  return {panel,paired,benchmark,refButton}
}
