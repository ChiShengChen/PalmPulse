import {reviewUI} from './review-ui.js'
import {rgbResults} from './rgb-results.js'
import {windowCSV} from './window-review.js'
import {validation} from './validation.js'
import {external} from './external-results.js'
import {snapshot,timeline} from './study.js'
import {intervalCSV,intervalDemo} from './dynamics.js'
import {adjudicate,pairedReference,compareExample,referenceExample,vocabulary} from './verification.js'

const green='#60ead0',blue='#98bfff',gold='#ffbe7e',violet='#c5a6ff'
const button=(action,title,on=false,disabled=false)=>'<button type="button" data-ws="'+action+'" aria-pressed="'+on+'" '+(disabled?'disabled':'')+'>'+title+'</button>'
const bar=s=>'<div class="ws-bar">'+s+'</div>'
const wide=(label,value)=>'<div><small>'+label+'</small><strong>'+value+'</strong></div>'
const select=(id,options,selected)=>'<select id="'+id+'">'+options.map(([k,l])=>'<option value="'+k+'" '+(selected===k?'selected':'')+'>'+l+'</option>').join('')+'</select>'
const time=t=>new Date(t).toISOString().slice(0,16).replace('T',' ')+' UTC'
const idPattern=/^[a-zA-Z0-9_-]{1,32}$/
const langLabels=['遲','數脈','滑','澀','弦','洪','細','代脈','結脈','浮','沉','其他','未確定']
function scatter(x){
  const a=Math.min(...x)-5,b=Math.max(...x)+5,scale=v=>22+176*(v-a)/(b-a)
  return '<svg class="ws-square" viewBox="0 0 220 220"><path d="M22 22V198H198M22 198L198 22" stroke="#42617c" fill="none"/>'+
    x.slice(1).map((v,i)=>'<circle cx="'+scale(x[i])+'" cy="'+(220-scale(v))+'" r="2.5" fill="'+green+'" opacity=".68"/>').join('')+
    '<text x="4" y="15">IBI n+1</text><text x="154" y="214">IBI n</text><text x="22" y="214">'+Math.round(a)+'</text><text x="188" y="17">'+Math.round(b)+'</text></svg>'
}
function recurrence(q){
  const n=q.size
  return '<svg class="ws-square" viewBox="0 0 '+n+' '+n+'" shape-rendering="crispEdges"><path fill="'+blue+'" d="'+
    q.dots.map(k=>'M'+(k%n)+' '+(n-1-Math.floor(k/n))+'h1v1h-1Z').join('')+'"/></svg>'
}
function radar(current,row){
  const a=current.ratios,b=row?.ratios
  if(!b||Math.min(a.length,b.length)<3)return ''
  const n=Math.min(a.length,b.length)
  const pos=(i,v)=>[128+83*v*Math.sin(i*2*Math.PI/n),114-83*v*Math.cos(i*2*Math.PI/n)]
  const line=(v,c)=>'<polygon stroke-width="1.7" fill="'+c+'" fill-opacity=".10" stroke="'+c+'" points="'+
    a.slice(0,n).map((_,i)=>pos(i,v(i)).join(',')).join(' ')+'"/>'
  const path=(z,c)=>line(i=>z[i]/Math.max(.00001,a[i],b[i]),c)
  return '<svg class="ws-radar" viewBox="0 0 256 228">'+line(()=>1,'#456183')+line(()=>.5,'#456183')+
    path(b,blue)+path(a,green)+a.slice(0,n).map((_,i)=>{
      const [x,y]=pos(i,1.20)
      return '<text text-anchor="middle" x="'+x+'" y="'+(y+4)+'">A'+(i+2)+'</text>'
    }).join('')+'</svg>'
}

export function workspace({get,fmt,card,note,plot,footer,pair,table,tag,saveFile,refresh,go}){
  const inspector=reviewUI({fmt,card,note,plot,footer,pair,table,tag,wide,bar,button,select})
  let segment=0,group='all',axis='published',rgbCut=1,offsetDraft=0
  let r=null,s=null,mode='',compare=null,loaded=null,error='',example=false,sequence=0
  let target=0,cut=1,context={},days=30,filter='all',chosen=null
  let annotations=[],editor={},pending='',clear=false
  const aux=get('Aux')
  const pct=x=>fmt(x==null?null:100*x,1,'%')
  function reset(source,analysis,bundled=false){
    segment=0;offsetDraft=0;sequence++;r=source;s=analysis;compare=null;loaded=null;example=false;error=''
    if(bundled&&r&&s&&!s.reason&&referenceExample(r))compare=compareExample(r,s.m)
    context={};editor={};chosen=null;target=0;pending='';clear=false
  }
  function review(){
    const d=s.profile().audit,q=d.score,m=s.m
    const mini='<div class="ws-metrics">'+wide('採用比例',pct(m.beats.length/m.candidates))+
      wide('修正尖峰',d.despiked)+wide('十秒複核分數',q?fmt(100*q.score,0)+' / 100':'—')+'</div>'
    const guidance=q?(q.pass?'通過探索門檻，仍請核對波形。':
      '分數偏低。請檢查接觸、動作、光線和漏拍，穩定後重測。'):
      '複核需要穩定時鐘及至少十秒、25 Hz 以上的光學訊號。'
    const guide=card('量測品質',mini+note(guidance)+
      (q?table(['最近十秒','數值'],[
        ['前後段脈率差',fmt(q.drift,1,' BPM')],['相鄰週期相關',fmt(q.periodic,3)],
        ['振幅穩定度',pct(q.stability)] ]):'')+
      note('模型用 BUT 手機紅色通道訓練，評估十秒頻譜估值與 ECG 相差不超過 5 BPM 的可能性。分數只供研究，其他通道、裝置與主脈率讀值未校準。')+
      bar(button('bench','看拒判率與誤差')),'ws-emphasis')
    const clean=card('波形複核','<div class="mx-legend">'+tag(blue,'原始訊號')+tag(green,'適應性去尖峰與帶通')+'</div>'+
      plot([[d.raw,blue,1.3],[d.clean,green]],{h:160})+footer('0 s','6 s')+
      note('上圖只比較前六秒的標準化波形，保留原始輸入。指尖量測請在相同光線下放鬆手指，避免移動或加壓。')+
      bar(button('reference','接上參考訊號')+button('measure','重新量測')))
    const marker=card('特徵點穩定性',
      table(['特徵','原始可見拍數','三尺度一致','複核中位數'],[
      ['RI',m.metrics.ri.n,d.valid,fmt(d.ri,1,'%')],['APG · AGI',m.metrics.agi.n,d.full,fmt(d.agi,3)]])+
      '<div class="ws-ticks">'+d.beats.map(b=>'<i style="background:'+(b.apg?green:b.ok?blue:'#37475c')+'"></i>').join('')+'</div>'+
      '<div class="mx-legend">'+tag(green,'APG + RI')+tag(blue,'RI')+tag('#54647a','未通過')+'</div>'+
      note('對每拍用 8、12、16 ms 平滑。原始和三個尺度的切跡、次峰及導數極值需在 30 ms 或一格內一致。RI 至少 50 Hz，APG 至少 100 Hz。這項測試衡量穩定性，缺值保留空白。'))
    return inspector.panel(r,d.review,segment,compare)+pair(guide,clean)+marker
  }

  function dynamic(){
    const a=example?intervalDemo():loaded||s.profile().dynamics
    const top=card('連續脈搏間期',
      bar(button('source','本段波形',!example&&!loaded)+button('long','合成 512 拍距',example)+
        button('intervals','載入拍距 CSV',!!loaded&&!example)+button('exportDynamics','JSON'))+
      note((example?'合成對照':loaded?'獨立匯入的拍距':'本段最長連續序列')+' · n = '+a.n+' · '+fmt(a.seconds,1,' s'))+
      (a.n>1?plot([[a.intervals,green,1.5]],{h:92,w:820,strip:true})+footer('1 · ms',String(a.n)):'')+
      note('只分析連續資料，不跨過漏拍。可匯入單欄 ibi_ms，依時間排列 12–2,000 個連續間期。外部與合成資料只影響這頁和專用匯出。'))
    const need=n=>note('至少需要的間期數 '+n+' · 尚缺 '+Math.max(0,n-a.n))
    const p=card('Poincaré',a.n<12?need(12):scatter(a.intervals)+
      note('SD1 '+fmt(a.sd1,2,' ms')+' · SD2 '+fmt(a.sd2,2,' ms')))
    const q=a.rqa
    const rec=card('遞迴圖 · RQA',q?recurrence(q)+note('RR '+pct(q.rr)+' · DET '+pct(q.det)+' · Lmax '+q.longest):
      a.n>=32?note('缺少變化'):need(32))
    const entropy=card('多尺度樣本熵',
      a.mse?.length?table(['尺度','m = 2','m = 3','SampEn'],a.mse.map(v=>[v.scale,v.pairs,v.extensions,fmt(v.value,3)]))+
      note('每個尺度至少 100 筆。容差為原序列標準差的 0.2 倍，配對不足不顯示。'):need(100))
    const d=a.dfa
    const fractal=card('分形與發散',table(['估計量','最少拍距','數值','R²'],[
      ['DFA α1',64,fmt(d?.alpha1?.slope,3),fmt(d?.alpha1?.r2,2)],
      ['DFA α2',256,fmt(d?.alpha2?.slope,3),fmt(d?.alpha2?.r2,2)],
      ['Higuchi FD',64,fmt(a.hfd?.slope,3),fmt(a.hfd?.r2,2)],
      ['Lyapunov · λ',256,fmt(a.lyapunov?.fit?.slope,3),fmt(a.lyapunov?.fit?.r2,2)]])+
      (a.lyapunov?plot([[a.lyapunov.series.map(v=>v[1]),gold]],{h:94})+footer('0','8 · log d'):'')+
      note('λ 為相鄰軌跡在第 1–5 拍的平均對數距離斜率，單位為每拍。短期正斜率無法證明混沌。間期來自脈波，會受峰值定位與取樣率影響。'))
    return top+pair(p,rec)+pair(entropy,fractal)
  }
  function modulationView(){
    const d=s.profile().modulation,c=s.breathing()
    if(!d.rows.length)return card('AM / FM',note('時鐘不穩或缺幀，暫停調變分析。'))
    const row=d.rows[target]
    const controls=bar(d.rows.map((v,i)=>button('mod'+i,v.name,i===target)).join(''))
    const main=card('脈波重建',controls+
      (row.signal?plot([[d.original,blue,1.45],[row.signal,green]],{h:150})+footer('0 s','6 s')+
      '<div class="mx-legend">'+tag(blue,'帶通訊號')+tag(green,row.name)+'</div>':note('找不到合適模態'))+
      note('分析前段最多 60 秒。Neural HHSA 使用合成資料學得的兩個篩分增益。Morlet 以本段估計脈率為中心。重建誤差只衡量單一分量保留多少帶通訊號。'))
    const line=(v,color,label)=>v?.length?'<div class="ws-wave">'+label+plot([[v,color,1.6]],{strip:true,h:66})+'</div>':''
    const mod=card('振幅與瞬時頻率',
      line(row.envelope,green,'AM')+line(row.frequency,blue,'FM · Hz')+line(row.second,violet,'二階瞬時頻率 · Hz')+
      footer('1 s',fmt(d.seconds-1,1,' s'))+note('二階頻率來自振幅包絡再次分解。兩端各略去一秒，低能量或週期不足時留白。'))
    const results=card('方法穩定性',table(['方法','載波 Hz','AM CV','FM SD','調變 Hz','Δ Hz','NRMSE','r'],
      d.rows.map(v=>[v.name,fmt(v.carrier,3),pct(v.am),fmt(v.fm,3),fmt(v.mod,3),fmt(v.drift,3),fmt(v.error,3),fmt(v.correlation,3)]))+
      note('Δ Hz 是前後半段瞬時頻率中位數之差的絕對值。三種方法共用同一段波形。'))
    const coupling=card('心肺調變與相位耦合',
      c?table(['訊號','每分鐘調變次數','能量比例'],c.rows.map(v=>[v.key,fmt(v.bpm),pct(v.q)]))+
        (c.pairs.length?table(['配對','PLV','n'],c.pairs.map(v=>[v.a+' · '+v.b,fmt(v.plv,3),v.n])):'')+
        note('PLV 描述分窗相位一致性。只有 RESP 是獨立呼吸通道，AM、DC 與 IBI 均由同段脈波推得。'):
        note('需至少 45 秒、穩定時鐘和足夠的有效拍數。'))
    return pair(main,mod)+results+coupling
  }

  function referenceBlock(){
    const p=compare
    const rows=!p?'':p.type==='pressure'?
      table(['n','Aₙ/A₁','P · Aₙ/A₁','Cₙ %','P · Cₙ %','WCV %','P · WCV %'],p.rows.map(v=>[v.order,...[v.ratio,v.other,v.cn,v.otherCn,v.wcv,v.otherWcv].map(y=>fmt(y,3))]))+
      note('P 代表橈動脈壓力。僅保留實測基線時才有 Cₙ 與 WCV。光學與壓力的基線及單位不同，請勿套用同一參考範圍。'):
      inspector.paired(p,r)
    const available=referenceExample(r)
    const sample=available?inspector.refButton(r)+button('sampleCSV','範例參考 CSV'):''
    const inputs='<label>起始偏移秒數 <input id="wsOffset" type="number" step=".01" min="-3600" max="3600" value="'+offsetDraft+'"></label>'
    return card('同步對照',
      (mode==='report'?'':bar(sample+inputs+button('referenceFile','載入參考 CSV')+
        (p?button('clearRef','移除對照')+button('refJSON','JSON'):''))+
        note('偏移為脈波開始時的參考時鐘秒數，請先用同步事件決定。載入與目前訊號同時量測的參考資料。')+
        note('time_s,bpm · r_peak_s · time_s,ecg (100–1,000 Hz) · time_s,pressure_mmhg'))+
      (p?note('已套用偏移 '+fmt(p.offset,2,' s')):'')+rows)
  }
  function ratingBlock(){
    const summary=adjudicate(annotations)
    const draft=(key,label)=>'<label>'+label+'<input autocomplete="off" id="wr'+key+'" maxlength="32" value="'+
      (idPattern.test(editor[key]||'')?editor[key]:'')+'"></label>'
    const pick=(key,label,options)=>'<label>'+label+select('wr'+key,options,editor[key])+'</label>'
    const na=['na','未指定']
    return card('脈象標註與一致性',
      note('使用匿名代碼。每次為同一段、同一側、同一部位與按壓層級標記一個主要脈象。請先獨立判讀，再匯入其他評閱者的檔案。')+
      '<div class="ws-editor">'+draft('record','紀錄代碼')+draft('rater','評閱代碼')+
      pick('side','側別',[na,['left','左'],['right','右']])+
      pick('site','位置',[na,['cun','寸'],['guan','關'],['chi','尺']])+
      pick('level','按壓層級',[na,['light','輕'],['middle','中等'],['deep','重']])+
      pick('label','主要脈象',[['uncertain',langLabels.at(-1)],...vocabulary.slice(0,-1).map((k,i)=>[k,langLabels[i]])])+'</div>'+
      bar(button('labelAdd','加入標註')+button('labelImport','合併標註 JSON')+
      button('labelSave','匯出標註',false,!annotations.length)+button('labelClear',clear?'確認清空':'清空標註',false,!annotations.length))+
      note('標註暫存在這個分頁，重新整理前請匯出。請用英數字、底線或短橫線作為代碼。')+
      note('紀錄組數 '+summary.cases+' · 標註數 '+summary.ratings)+
      (summary.pairs.length?table(['評閱者','n','一致率','Cohen κ'],summary.pairs.map(v=>[v.pair,v.n,pct(v.agree),fmt(v.kappa,3)])):'')+
      note('至少兩個共同案例且類別有變化時才報 κ。這裡衡量評閱一致性，不會診斷疾病或判定臟腑功能。'))
  }
  function bench(){
    const groups=[['BUT PPG',validation.held],['手指靜止',validation.finger0],['手指動作',validation.finger1],
      ['耳部靜止',validation.ear0],['耳部動作',validation.ear1],
      ['BIDMC',validation.BIDMC],['PPG-DaLiA',external.dalia],['WESAD',external.wesad]].filter(v=>v[1])
    const range=(interval,scale=1,d=2)=>interval?'<small class="ws-range">'+interval.map(v=>fmt(v*scale,d)).join('–')+'</small>':''
    const tableRows=groups.map(([name,z])=>{
      const v=z.cutoffs[cut],coverage=100*v.n/z.total
      return [name,v.acceptedIDs+' / '+z.subjects,v.n+' / '+z.total,'<span>'+fmt(coverage,1,'%')+'</span><div class="net-track"><div style="width:'+coverage+'%;background:'+green+'"></div></div>'+range(v.coverage95,100,1),fmt(v.mae,2)+range(v.mae95),fmt(z.rawMAE,2)]
    })
    const stats=card('跨資料集驗證',bar(button('rgb','RGB 實測')+['0.50','0.70','0.85'].map((x,i)=>button('cut'+i,'SQI ≥ '+x,cut===i)).join('')+
      button('benchmark','下載完整結果'))+
      '<div class="ws-large">'+table(['資料來源','IDs','通過數','通過率','MAE ↓','未篩選 MAE'],tableRows)+'</div>'+
      '<div class="ws-narrow">'+tableRows.map(([name,ids,kept,coverage,mae,raw])=>
        '<article><header><b>'+name+'</b><span>IDs '+ids+'</span></header><div><span>通過數</span> '+kept+'</div>'+
        '<dl><div><dt>通過率</dt><dd>'+coverage+'</dd></div><div><dt>MAE ↓</dt><dd>'+mae+'</dd></div>'+
        '<div><dt>未篩選 MAE</dt><dd>'+raw+'</dd></div></dl></article>').join('')+'</div>'+
      note('IDs 為至少通過一段的人數／總人數。小字為依受試者重抽 2,000 次的 95% 區間。誤差只計通過的片段，少於兩人通過時不列區間。')+
      note('固定模型與十秒頻譜估計，單位 BPM。未篩選欄只包含能估頻的片段，通過率以所有符合資料格式的視窗為分母。品質門檻調高時，請同時檢查剩下幾段。')+
      note('BUT 手機波形已由資料提供者處理，未經過本 App 的相機流程。3,888 段中 48 段格式不符，模型以 26 個 ID 訓練，12 個 ID 留作比較。0.70 為看過結果後選的探索門檻。')+
      note('腕部資料每分鐘取前十秒。PPG-DaLiA 使用資料集提供的心電峰，WESAD 使用自動心電峰。各資料集的參考與動作情境不同。')+
      bar(button('model','比較十種表示方法')))
    const calibration=card('手機分數校準',table(['分數區間','n','預估','實測'],
      validation.held.bins.map((v,i)=>[['0–.50','.50–.70','.70–.85','.85–.95','.95–1'][i],v.n,pct(v.expected),pct(v.observed)]))+
      note('實測為與 ECG 相差不超過 5 BPM 的比例。空白表示此區間沒有資料。')+
      note('Brier · '+fmt(validation.held.brier,4)))
    const references=card('外部資料與匯入',
      note('選上方 BUT 範例可直接切換手指、耳部、靜止與動作波形。公開結果僅涵蓋表中資料。')+
      table(['資料集','另備資料'],[['CapnoBase','*_8min.mat'],['PulseDB','Subj_Wins · MAT'],['PURE','camera.csv + JSON'],['UBFC-rPPG','camera.csv + ground_truth.txt']])+
      note('請依資料提供者授權取得原始檔，使用離線套件的研究工具。')+
      note('<code>python research/external.py --help</code>'))
    const contextNames=['基線期','壓力任務','娛樂任務','冥想期']
    const wrist=card('WESAD · 量測情境',
      table(['實驗階段','通過數','MAE ↓','未篩選 MAE'],contextNames.map((name,i)=>{
        const z=external.wesad.contexts[i+1],v=z.cutoffs[cut]
        return [name,v.n+' / '+z.total,fmt(v.mae,2)+range(v.mae95),fmt(z.rawMAE,2)]
      }))+note('僅列全程屬於同一實驗階段的視窗。此處比較量測誤差，無法由此辨識個人情緒。'))
    return stats+pair(calibration,wrist)+references
  }

  function historyControls(disabled){
    const mark=(id,title)=>'<label><input id="wc'+id+'" type="checkbox" '+(context[id]?'checked ':'')+(disabled?'disabled':'')+'>'+title+'</label>'
    return '<div class="ws-inputs"><label>裝置代碼<input id="wcdevice" maxlength="18" placeholder="P1" value="'+(context.device||'')+'" '+(disabled?'disabled':'')+'></label>'+
      '<label>睡眠時數<input id="wcsleep" type="number" min="0" max="24" step=".5" value="'+(context.sleep??'')+'" '+(disabled?'disabled':'')+'></label>'+
      mark('rest','靜息')+mark('caffeine','有喝咖啡')+mark('exercise','運動後')+'</div>'
  }
  function current(){return snapshot(r,s,Date.now(),context)}
  function trends(rows,saved){
    const v=current()
    if(!v)return ''
    const history=timeline(v,rows.filter(z=>z.when!==saved),days,filter)
    const list=history.matching,prev=list.filter(z=>z.ratios&&z.shape)
    const ref=prev.find(z=>z.when===chosen)||prev.at(-1)
    const controls=bar([7,30,90].map(n=>button('days'+n,n+' 天',days===n)).join('')+
      select('wsFilter',[['all','全部情境'],['sleep','睡眠少於六小時'],['caffeine','有喝咖啡'],['exercise','運動後'],['rest','靜息']],filter))
    const u=card('個人時間軸',controls+note('符合條件的紀錄 '+list.length)+
      (list.length>1?plot([[list.map(z=>z.bpm),green]],{h:100})+footer(time(list[0].when).slice(0,10),time(list.at(-1).when).slice(0,10)):'')+
      note('偏離基準的特徵 · '+(history.shifts.join(', ')||'—'))+
      note('依日數及情境篩選。至少七筆可比紀錄且 MAD 非零時才提示絕對穩健 z 分數達 3 的特徵。此為變化提示，不能判定健康狀態。')+
      (history.similar.length?table(['最相似紀錄','r'],history.similar.map(a=>[time(a.when),fmt(a.correlation,4)])):''))
    const compare=card('跨日諧波與波形',ref?
      bar(select('wsWhen',prev.slice().reverse().map(z=>[String(z.when),time(z.when)]),String(ref.when)))+
      '<div class="mx-legend">'+tag(green,'本次')+tag(blue,'選取紀錄')+'</div>'+
      plot([[ref.shape,blue],[v.shape,green]],{h:116})+radar(v,ref)+
      note('雷達圖每軸分別以兩筆 Aₙ/A₁ 的較大值縮放，至少三軸才繪圖。')+
      table(['n','本次','選取紀錄'],v.ratios.map((z,i)=>[i+2,fmt(z,3),fmt(ref.ratios[i],3)])):
      note('先在相同裝置與設定儲存一筆摘要，下一次就能比較。'))
    return pair(u,compare)
  }
  function reportView(){
    const {audit:a,dynamics:d,modulation:u}=s.profile(),m=s.m,h=s.spectral()
    const rows=h.rows.map(v=>[v.order,fmt(v.ratio,3),fmt(v.cn,3),fmt(v.wcv,2),fmt(v.phase)])
    const t=card('PalmPulse 4.1 · 脈波研究報告',
      note(r.id+' · '+fmt(r.fs,2,' Hz')+' · '+fmt(r.x.length/r.fs,1,' s')+' · '+time(Date.now()))+
      (r.attribution?note(r.attribution):'')+
      (r.kind==='synthetic'||['wang','load'].includes(r.id)?note('合成示範資料'):'')+
      bar(button('print','列印或另存 PDF')+button('exportReport','完整 JSON'))+
      plot([[m.mean,green]],{band:[m.low,m.high],h:120,w:620})+
      table(['指標','結果'],[
        ['穩定切跡',a.valid+' / '+m.beats.length],['RI',fmt(a.ri,1,'%')],['AGI',fmt(a.agi,3)],
        ['上升時間',fmt(m.metrics.crest.value,1,' ms')],['半高寬',fmt(m.metrics.width.value,1,' ms')],
        ['IBI · n',d.n],['SD1 / SD2',fmt(d.sd1)+' / '+fmt(d.sd2)+' ms'],['SampEn',fmt(d.mse?.[0]?.value,3)],
        ['DFA α1 / α2',fmt(d.dfa?.alpha1?.slope,3)+' / '+fmt(d.dfa?.alpha2?.slope,3)],
        ['十秒複核分數',a.score?fmt(a.score.score*100,0)+' / 100':'—']])+
      note('結果限研究與教學。空白項目表示未達取樣或訊號門檻。不得據此推斷疾病、血壓或器官功能。'))
    const model=card('諧波與調變摘要',table(['n','Aₙ/A₁','Cₙ %','WCV %','φ°'],rows)+
      table(['方法','Hz','AM CV','NRMSE'],u.rows.map(v=>[v.name,fmt(v.carrier,3),pct(v.am),fmt(v.error,3)]))+
      (s.breathing()?table(['呼吸調變','/ min'],s.breathing().rows.map(v=>[v.key,fmt(v.bpm)])):'')+
      note('僅列本次波形，專用拍距、個人歷史與評閱者標註分別匯出。'))
    const review=a.review
    const inspected=review?.total?card(titleText(review),table(['s','通道','SQI','複核頻率','狀態'],
      review.windows.map(w=>[w.start+'–'+w.end,w.channel||'—',fmt(w.score,3),fmt(w.bpm,1),
        w.pass?'通過複核':'未通過']))+note('複核頻率不會改寫主脈率。')+
        (r.standardRGB?note(rgbResults.source):'')):''
    return pair(t,model)+inspected+(compare?referenceBlock():'')
  }
  function titleText(d){
    return '十秒分段複核 · '+d.model+' · '+d.kept+' / '+d.total
  }
  const views={quality:review,rgb:()=>inspector.benchmark(group,rgbCut,axis),dynamics:dynamic,modulation:modulationView,reference:()=>referenceBlock()+ratingBlock(),bench,report:reportView}
  function view(k){
    mode=k
    return (error?'<p class="ws-alert" role="alert">'+error+'</p>':'')+views[k]()
  }
  const contextRead=()=>{
    const el=k=>document.getElementById('wc'+k)
    if(el('device')&&!el('device').disabled){
      context={device:el('device').value.replace(/[^a-zA-Z0-9_-]/g,'').slice(0,18),sleep:el('sleep').value===''?null:el('sleep').valueAsNumber,
        rest:el('rest').checked,caffeine:el('caffeine').checked,exercise:el('exercise').checked}
    }
    return context
  }
  function remember(){
    contextRead()
    const fields=['rater','record','side','site','level','label']
    if(document.getElementById('wrrater'))editor=Object.fromEntries(fields.map(key=>[key,document.getElementById('wr'+key).value]))
  }
  function selectChange(e){
    const {id,value}=e.target
    if(id==='rvGroup'){group=value}
    else if(id==='wsOffset'){
      const valid=Number.isFinite(e.target.valueAsNumber)&&Math.abs(e.target.valueAsNumber)<=3600
      if(valid)offsetDraft=e.target.valueAsNumber
      if(compare&&(!valid||compare.offset!==offsetDraft)){
        compare=null;error='偏移已變更，請重新載入參考檔。';refresh()
      }
      return
    }
    else if(id==='wsFilter'){filter=value;chosen=null}
    else if(id==='wsWhen')chosen=+value
    else if(id==='wcdevice'){contextRead()}
    else return
    refresh()
  }
  function click(b){
    const k=b.dataset.ws
    if(!k)return
    remember();error=''
    if(k==='print')return window.print()
    if(k==='exportReport')return get('JSON').click()
    if(k==='measure')return get('Measure').click()
    if(k==='model')return go('foundation')
    if(['bench','reference','quality','rgb'].includes(k))return go(k)
    if(k.startsWith('segment'))segment=+k.slice(7)
    if(k==='builtIn'){
      sequence++;pending='';offsetDraft=0
      compare=compareExample(r,s.m)
      return go('reference')
    }
    if(k==='sampleCSV')return saveFile('Reference-'+r.id,referenceExample(r).csv)
    if(k==='windowsCSV')return saveFile('Windows-'+r.id,windowCSV(s.profile().audit.review,compare))
    if(k==='rgbExport')return saveFile('RGB',rgbResults)
    if(k.startsWith('rgbCut'))rgbCut=+k.slice(6)
    if(k==='published'||k==='qrs')axis=k
    if(k==='source'||k==='long'){example=k==='long';loaded=null}
    if(k.startsWith('days')){days=+k.slice(4);chosen=null}
    if(k.startsWith('mod'))target=+k.slice(3)
    if(k.startsWith('cut'))cut=+k.slice(3)
    if(k==='exportDynamics')return saveFile('Dynamics',{source:example?'synthetic512':loaded?'external':r.id,
      ...example?intervalDemo():loaded||s.profile().dynamics})
    if(k==='clearRef'){sequence++;pending='';compare=null;offsetDraft=0}
    if(k==='refJSON'&&compare)return saveFile('Paired',compare)
    if(k==='benchmark')return saveFile('Transfer',{...validation,...external})
    if(['referenceFile','intervals','labelImport'].includes(k)){
      pending=k;aux.value='';aux.click();return
    }
    if(k==='labelSave')return saveFile('Labels',{version:1,ratings:annotations,summary:adjudicate(annotations)})
    if(k==='labelClear'){
      if(clear)annotations=[]
      clear=!clear
    }else clear=false
    if(k==='labelAdd'){
      const row={...editor,modality:['finger','video','import'].includes(r.id)?(r.kind==='pressure'?'pressure':'optical'):'demo',
        features:{bpm:s.m.bpm,width:s.m.metrics.width.value,area:s.m.metrics.area.value,slope:s.m.metrics.riseSlope.value,
          roughness:s.m.metrics.roughness.value,variability:s.m.variability,levels:s.levels(),harmonics:s.spectral().rows}}
      try{
        const next=[...annotations,row]
        adjudicate(next);annotations=next;editor.rater='';editor.label='uncertain'
      }catch{error='請檢查代碼。同一評閱者不能重複標記相同條件。'}
    }
    refresh()
  }
  aux.onchange=async()=>{
    const file=aux.files[0],type=pending,token=++sequence
    if(!file||!type)return
    const offset=document.getElementById('wsOffset')?.valueAsNumber
    pending=''
    try{
      if(file.size>12000000)throw Error('size')
      const text=await file.text()
      if(token!==sequence)return
      if(type==='intervals'){loaded=intervalCSV(text);example=false}
      if(type==='referenceFile'){
        compare=pairedReference(r,s.m,text,offset)
        offsetDraft=offset
      }
      if(type==='labelImport'){
        const next=[...annotations,...JSON.parse(text).ratings]
        adjudicate(next);annotations=next
      }
      error=''
    }catch{
      if(token!==sequence)return
      if(type==='referenceFile')compare=null
      error='未能載入。請檢查欄名、時間對齊、有效拍數或重複代碼。'
    }
    refresh()
  }
  return {reset,view,click,historyControls,trends,contextRead,remember,selectChange,reference:()=>compare,
    leave:()=>{remember();error='';clear=false}}
}
