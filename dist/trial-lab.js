import {words,fmt,safe} from './studio-plots.js'
import {btn,bar,card,metric,note,opt,row,table} from './studio-view.js'
import {evidence7} from './trial-evidence.js'
import {trialRows,summarizeTrial,trialCSV,pairedTrial} from './trial-stats.js'
import {createJournal} from './trial-journal.js'
const t=words
const percentage=x=>Number.isFinite(x)?fmt(x*100)+'%':'—'
const points=x=>Number.isFinite(x)?(x>0?'+':'')+fmt(x,1)+' pp':'—'
const methods=()=>[
  ['video_v6',t('6.0 · 全片把關','6.0 · clip veto')],
  ['local6',t('6.0 · 僅分窗','6.0 · windows')],
  ['center',t('中央區 POS','Center POS')],
  ['pooled',t('合併 RGB','Pooled RGB')]
]
const reasons=()=>({ok:t('通過','Accepted'),light:t('光線','Flicker'),motion:t('位移','Motion'),framing:t('背景不足','Tight framing'),
  timing:t('時間戳','Timing'),sparse:t('影格不足','Sparse'),dark:t('過暗','Dark'),flat:t('訊號太弱','Flat'),region:t('區域太小','Small area'),
  reference:t('缺參考背景','No background'),repeated:t('重複影格','Repeats'),drift:t('前後不穩','Drift'),weak:t('頻譜太弱','Weak spectrum'),disagree:t('區域分歧','Disagreement')})
const views=()=>[['all',t('三視角','All views')],['front',t('正面','Front')],['left',t('左側','Left')],['right',t('右側','Right')]]
const states=()=>[['all',t('兩種狀態','Both states')],['before',t('運動前','Before exercise')],['after',t('運動後','After exercise')]]
const select=(id,label,items,value)=>'<label>'+label+'<select id="'+id+'">'+opt(items,value)+'</select></label>'
const count=(m)=>m.hit+' / '+m.eligible
const candidate=()=>t('7.0 · 空間共識','7.0 · spatial consensus')
function meter(name,m){
  const counts=[m.hit,m.bad,m.withheld]
  const words=[t('誤差 ≤5','Within 5'),t('誤差 >5','Outside 5'),t('未回報','Withheld')]
  return '<div class="v7-meter">'+row(name,'<b>'+percentage(m.yield)+'</b>')+
    '<div class="v7-bar" aria-hidden="true">'+counts.map(n=>'<i style="width:'+(m.eligible?100*n/m.eligible:0)+'%"></i>').join('')+'</div>'+
    '<div class="v7-labels">'+counts.map((n,i)=>'<span><i></i>'+words[i]+' <b>'+n+'</b></span>').join('')+'</div></div>'
}
function comparison(summary,baseline){
  const p=summary.pairs[baseline],{a,b,common}=p
  const name=methods().find(v=>v[0]===baseline)[1]
  const ci=p.interval?p.interval.map(x=>fmt(x)).join(' … ')+' pp':'—'
  const entries=Object.entries(p.reasons)
  return '<div class="ps-duo">'+card(t('有回報且誤差 ≤5 BPM','Reported within 5 BPM'),
    note(t('每條長棒代表所有參考有效的 10 秒窗。未回報也計入分母。','Each bar covers every 10 s window with a valid reference, including withheld estimates.'))+
    meter(name,a)+meter(candidate(),b)+
    '<div class="v7-delta">'+row(t('命中率差 · 7.0 減對照','Yield change · 7.0 minus comparator'),'<strong>'+points(p.delta)+'</strong>')+
    row(t('受試者重抽 95% 區間','95% participant bootstrap'),ci)+'</div>'+
    note(p.interval?t('同一人多段影片一起重抽 2,000 次。區間若包含 0，改善仍不確定。','2,000 draws keep each participant’s recordings together. Intervals crossing zero leave the direction uncertain.'):
      t('需至少 4 位有參考值的受試者，且每窗都有受試者代碼才估計區間。','Intervals need four or more participants with references and complete participant codes.')))+
    card(t('同一批片段比較','Matched windows'),metric([[t('共同回報','Both reported'),common.n],
      [t('新增','Gained'),p.extra],[t('失去','Lost'),p.lost]])+
      table([t('指標','Metric'),name,'7.0'],[
        [t('共同窗 MAE','Shared MAE'),fmt(common.a,2),fmt(common.b,2)],
        [t('回報率','Coverage'),percentage(a.coverage),percentage(b.coverage)],
        [t('各自 MAE','Own MAE'),fmt(a.mae,2),fmt(b.mae,2)],
        ['RMSE',fmt(a.rmse,2),fmt(b.rmse,2)],
        [t('平均偏差','Mean bias'),fmt(a.bias,2),fmt(b.bias,2)],
        [t('每窗代價','Loss per window'),fmt(a.loss,3),fmt(b.loss,3)]])+
      note(t('誤差以 BPM 計。各自 MAE 僅計該方法有回報的窗。代價試算每次未回報記 1，誤差超過 5 記 4，除以可評估窗數。','Errors in BPM. Own MAE uses each method’s reported windows. Loss counts one per omission and four per error above 5, divided by eligible windows.')))+
    '</div>'+card(t('拒判原因與空間對照','Withholding and spatial controls'),
      (entries.length?'<div class="v7-chips">'+entries.map(([k,n])=>'<span>'+safe(reasons()[k]||k)+' <b>'+n+'</b></span>').join('')+'</div>':'')+
      table([t('方法','Method'),t('命中 / 可評估','Hits / eligible'),t('回報率','Coverage'),'MAE · BPM'],
        [...methods(),['v7',candidate()]].map(([key,label])=>{
          const m=summary.all[key]
          return [label,count(m),percentage(m.coverage),fmt(m.mae,2)]
        }))+
      note(t('上列拒判次數只計 7.0。全片把關會讓整段未通過的影片停止回報。其餘方法逐窗研究，中央區和合併 RGB 與 7.0 使用相同的時間與干擾檢查。','Withholding counts refer to 7.0. The clip veto suppresses all windows of a failed video. Other methods operate on individual windows. Center and pooled controls use the 7.0 temporal and interference checks.')))
}
const template='record,subject,device,offset_s,condition,tone\r\nA,S01,PhoneA,0,rest,unknown\r\nB,S01,PhoneB,0,rest,unknown\r\n'
function instructions(){
  return card(t('加入自己的手掌影片','Add your own palm recordings'),
    '<ol class="v7-steps"><li>'+t('保持手腕穩定，掌緣保留背景。同時錄下 30 秒影片和獨立的 ECG 或接觸式脈波。記下共同事件時間。','Steady the wrist with background visible. Capture 30 s of video plus independent ECG or contact PPG. Note a shared time marker.')+
    '</li><li>'+t('例如用 A.mp4 搭配 A.ref.csv。參考必須來自同一次量測。','Pair A.mp4 with A.ref.csv from the same recording.')+
    '<code>time_s,bpm · r_peak_s · time_s,ecg · time_s,ppg</code></li><li>'+
    t('批次可加 manifest.csv。offset_s 代表影片起點的參考秒數。condition 和 tone 可填 unknown，膚色僅限自報或事先標記。','Optionally add manifest.csv. offset_s is reference time at video zero. Use unknown for missing condition or tone. Only use volunteered or pre-annotated groups.')+
    '</li></ol><div class="ps-switch">'+btn('vload',t('選擇影片與參考檔','Choose videos & references'))+
    btn('vtemplate',t('範本 CSV','Manifest CSV'))+btn('study:pair',t('單筆時鐘校正','Single clock alignment'))+'</div>'+
    note(t('沿用目前的影片選區。最多 40 組，依序在本機解碼。時間戳只能估算時停止配對。可在「同步驗證」用兩個事件校正時鐘。','Uses the current video ROI. Decodes up to 40 pairs locally in sequence. Estimated timestamps disable pairing. Use Pair for two-event clock correction.')))
}
function caveat(){
  return '<div class="v7-warn">'+t('臉部影片整體測試與 6.0 全片把關相比，7.0 多命中 14 窗，也多出 7 次大於 5 BPM 的誤差，未通過預設代價檢查。手掌準確度仍待同步驗證。','These are face videos. Against the 6.0 clip veto, the full test gained 14 hits and added 7 errors over 5 BPM, failing the preset loss check. Accuracy on palm video remains unverified.')+'</div>'
}
const sources=()=>[['public',t('公開實測','Public study')],['batch',t('本機批次','Local batch')],['pair',t('單筆配對','Single pair')],['log',t('操作測試','Usability')]]
const fields=()=>[['device',t('裝置','Device')],['condition',t('拍攝條件','Condition')],['tone',t('自報膚色分組','Reported tone group')],['site',t('部位','Site')]]
function subgroups(rows){
  const sections=[]
  for(const [key,title] of fields()){
    const labels=Array.from(new Set(rows.map(r=>r[key]))).filter(k=>k!=='—'&&k!=='unknown')
    if(!labels.length)continue
    const data=labels.map(k=>{
      const list=rows.filter(w=>w[key]===k)
      const m=pairedTrial(list,'video_v6',0)
      return [safe(k),m.subjectCount??'—',count(m.a),count(m.b),fmt(m.b.mae,2)]
    })
    sections.push(table([title,t('人數','People'),'6.0','7.0','7.0 MAE'],data))
  }
  if(!sections.length)return ''
  return card(t('分組命中 / 可評估','Group hits / eligible'),note(t('分組只列已知標籤。不同組可能包含同一人，光線與裝置也可能不同。','Only known labels are listed. Groups may share participants, and lighting and device may differ.'))+sections.join(''))
}
export function createTrialLab(d,render,go,save,api){
  const state={source:'public',view:'all',state:'all',baseline:'video_v6'}
  const journal=createJournal(go,render,save,d,state,api)
  let computed=null
  function report(){
    const pub=state.source==='public'
    if(pub)return {summary:evidence7[state.view+'_'+state.state]}
    const runs=state.source==='batch'?d.runs:(d.pair?[d.pair]:[])
    if(computed?.last===runs.at(-1)&&computed?.length===runs.length&&computed?.source===state.source)return computed
    const rows=trialRows(runs)
    computed={source:state.source,length:runs.length,last:runs.at(-1),rows,summary:summarizeTrial(rows),groups:subgroups(rows)}
    return computed
  }
  function build(){
    const home='<div class="v7">'+bar(sources(),state.source,'vsrc')
    if(state.source==='log')return home+journal.panel()+'</div>'
    const pub=state.source==='public',single=state.source==='pair'
    const {summary,rows,groups}=report()
    const p=summary.pairs[state.baseline]
    const control=select('v7Baseline',t('比較對象','Comparator'),methods(),state.baseline)
    const run=pub?'<div class="v7-intro"><div><b>MCD-rPPG</b> · '+t('臉部影片 · 16 位留出受試者','Face video · 16 held-out participants')+
      '</div><span>'+t('同步接觸式 PPG','Synchronized contact PPG')+'</span></div>'+
      '<div class="v7-filters">'+bar(views(),state.view,'vview')+bar(states(),state.state,'vstate')+'</div>':
      note(t('僅納入已同步的影片。波形檔與無法配對的影片保留在原本的匯入清單。此頁只做研究比較，量測頁仍使用 6.0。','Only synchronized videos enter this comparison. Waveforms and failed files remain in the import list. The measurement page keeps the 6.0 estimator.'))+
      (single?'<div class="ps-switch">'+btn('study:pair',t('前往單筆配對','Open Pair'))+'</div>':
        '<div class="ps-switch">'+btn('vload',t('選擇影片與參考檔','Choose videos & references'))+btn('study:batch',t('批次結果','Batch results'))+'</div>')
    if(!pub&&!rows.length)return home+instructions()+note(single?t('先在量測頁載入影片，再到同步驗證匯入參考。','Load a video under Measure, then add the reference in Pair.'):t('批次處理完成後，從批次頁點選「7.0 比較」。','After processing, choose 7.0 comparison on the Batch page.'))+'</div>'
    const noRef=!p.a.eligible
    const header=card(pub?t('跨相機驗證','Cross-camera study'):t('本機影片分析','Local video analysis'),
      run+'<div class="v7-head">'+metric([[t('總窗數','Windows'),p.a.total],[t('參考有效','Eligible'),p.a.eligible],
      [t('排除參考','Excluded'),p.a.total-p.a.eligible],[t('有效人數','Contributors'),p.subjectCount??'—']])+control+'</div>'+
      (pub?caveat():noRef?note(t('沒有有效參考窗，請檢查時鐘偏移與訊號品質。','No eligible windows. Check clock alignment and signal quality.')):''))
    const footer=pub?card(t('這些數據能回答什麼？','What do these results cover?'),
      note(t('每部影片取前 30 秒。三種相機分別對應正面、左側和右側，無法把角度和裝置效果分開。整體 288 窗中有 223 窗通過接觸式參考檢查，來自 14 人。','First 30 s of each video. Each view used a different camera, so angle and device effects are inseparable. Of 288 windows, 223 from 14 people had usable contact references.'))+
      note(t('手掌另有一筆大魚際區域均值，1,951 筆樣本的實測取樣率從 12.8 到 25.0 Hz。缺少獨立參考，無法計算心率誤差。','A separate thenar trace has 1,951 ROI samples at 12.8–25.0 Hz across windows. There is no independent rate reference.'))+
      note('MCD-rPPG · Egorov et al. (2025) · DOI 10.1145/3746027.3758255 · CC BY 4.0 · '+t('重新計算彙總。','Recomputed aggregates.'))+
      note('Thenar rPPG Heart Rate Dataset 2026 · capruxel · CC BY-NC 4.0')):groups
    return home+header+(noRef?'':comparison(summary,state.baseline))+
      '<div class="ps-switch">'+btn('vjson',t('匯出彙總 JSON','Export summary JSON'))+(pub?btn('vsrc:batch',t('用自己的影片比較','Compare my videos')):btn('vcsv',t('逐窗 CSV','Window CSV')))+'</div>'+
      footer+(!pub?instructions():'')+'</div>'
  }
  function selectSource(name){
    state.source=name
    if(name!=='batch'&&name!=='pair')computed=null
    d.study='trial'
  }
  function click(action,arg){
    if(action==='journal')return journal.action(arg)
    if(action==='vsrc')selectSource(arg)
    if(action==='vview')state.view=arg
    if(action==='vstate')state.state=arg
    if(action==='vbaseline')state.baseline=arg
    if(action==='vtemplate')return save('manifest.csv',template,'text/csv;charset=utf-8')
    if(action==='vcsv')return save('windows-7.csv',trialCSV(report().rows),'text/csv;charset=utf-8')
    if(action==='vjson'){
      const pub=state.source==='public'
      return save('validation-7.json',{version:'7.0',source:pub?'MCD-rPPG • face • CC BY 4.0 • Egorov et al 2025 • DOI 10.1145/3746027.3758255':state.source,
        selection:pub?{view:state.view,state:state.state}:null,comparator:state.baseline,window_s:10,threshold_bpm:5,
        costs:{withheld:1,miss:4},summary:report().summary})
    }
    render()
  }
  return {build,click,selectSource,banner:journal.banner,observe:journal.observe,reset(){computed=null}}
}
