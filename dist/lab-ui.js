import {localize,translate} from './i18n.js'
import {contactStudy} from './contact-study.js'
import {experienceUI} from './experience-ui.js'
import {$} from './visuals.js'
import {download} from './media.js'
import {extract} from './rppg.js'
import {analyzeStudy,simulate,csvRows} from './research.js'
import {heat,line,spatial,scatter} from './charts.js'
import {results,transfer} from './benchmark.js'

const names=['訊號總覽','空間分布','頻譜與時頻','逐搏與呼吸','訊號分離','品質與驗證']
const keys={acdc:['相對振幅','AC/DC %'],amplitude:['色度振幅','× 10⁻³'],coherence:['相干性','MSC'],phase:['相位差','°'],plv:['相位鎖定','PLV'],lag:['互相關延遲','ms'],variability:['振幅變異','CV %'],snr:['主頻能量比','dB'],motion:['逐格亮度變化','G 階']}
const aqua='#54e8cc',gold='#ffc081',blue='#80baff',pink='#ff8ca6'
const fmt=(x,d=1)=>Number.isFinite(x)?x.toFixed(d):'—'
const pct=x=>Number.isFinite(x)?fmt(100*x,0)+'%':'—'
const clock=t=>fmt(t,1)+' s'
const interval=r=>fmt(r.start,1)+' – '+clock(r.end)
const cols=['中心','左上','右上','左下','右下']
function make(parent,type,cl='',txt=''){
  const el=document.createElement(type)
  el.className=cl;el.textContent=txt;parent.append(el);return el
}
function launch(){return new Worker('./analysis-worker.js',{type:'module'})}
export function labUI(palm,getResult){
  const card=experienceUI($('labExperience'))
  const panels=$('labPanels'),pending=$('labPending'),view=$('labView'),selection=$('labWindow')
  let current=null,report=null,tab=0,worker=null,seq=0,paint=[],timer=null
  const tabs=names.map((name,i)=>{
    const b=make($('labTabs'),'button','',name),s=document.createElement('span')
    s.textContent='0'+(i+1);b.prepend(s);b.onclick=()=>{tab=i;render()}
    return b
  })
  const pane=(title,desc,style='',color=aqua)=>{
    const card=make(panels,'section','lab-pane '+style),head=make(card,'div','lab-brow')
    head.style.setProperty('--ink',color)
    make(head,'h2','',title);make(head,'small','',desc)
    return card
  }
  function plot(title,desc,draw,style='',height=195,color=aqua,hint=''){
    const card=pane(title,desc,style,color),c=make(card,'canvas')
    c.setAttribute('aria-label',title+' · '+desc)
    c.style.setProperty('--chart-h',height+'px')
    make(card,'output','',hint)
    paint.push(()=>draw(c))
  }
  function metrics(title,desc,fields,style='',color=aqua){
    const a=make(pane(title,desc,style,color),'div','lab-cells')
    for(const [k,v] of fields){
      const b=make(a,'div');make(b,'span','',k);make(b,'b','',v)
    }
  }
  function table(title,desc,head,rows,style='full',pick=false){
    const a=make(make(pane(title,desc,style),'div','lab-table'),'table'),tr=make(a,'tr')
    for(const h of head)make(tr,'th','',h)
    rows.forEach((row,i)=>{
      const b=make(a,'tr',pick&&!report.series[i].bpm?'off':'')
      row.forEach((v,j)=>{
        const d=make(b,'td')
        if(!j&&pick&&report.series[i].bpm){
          const btn=make(d,'button','',v);btn.onclick=()=>{tab=0;run(i)}
        }else d.textContent=v
      })
    })
  }
  const note=(s,w=false)=>make(panels,'div','lab-note'+(w?' warn':''),s)
  function tile(name,v,unit,desc,color){
    const el=make($('labStats'),'div','lab-stat')
    make(el,'b','',name);make(el,'strong','',v).style.color=color
    make(el,'span','',unit);make(el,'small','',desc)
  }
  function render(){
    if(!report||$('labPage').hidden)return
    const s=report,w=s.series,p=s.pulse,best=s.chosen,contact=s.source==='fingertip'
    $('labExperience').hidden=!!p&&tab!==0&&tab!==3
    paint=[];panels.replaceChildren();$('labStats').replaceChildren()
    tabs.forEach((b,i)=>{b.setAttribute('aria-pressed',String(i===tab));b.disabled=!p&&i!==5})
    tile(contact?'脈率估計':'脈率中位數',fmt(s.bpm,1),'BPM',p?'選取時段 '+interval(s.range):'未通過判讀',aqua)
    tile('訊號品質',fmt(best?.sqi,0),'/ 100',p?best.agree+' 區支持主頻 · SQI':'缺少可用訊號',blue)
    tile('有效時間窗',pct(s.accepted/w.length),'',s.accepted+' / '+w.length+' 個分析窗',gold)
    tile('呼吸估計',fmt(p?.resp.rpm,1),'次 / 分',p?.resp.rpm?'調變線索一致 · 研究值':'需 45 秒及兩個一致線索',pink)
    const mapChart=(k,style='third',h=263)=>{
      let [name,u]=keys[k]
      if(contact&&k==='motion')u=s.channel
      if(contact&&k==='amplitude')name='對數光強振幅'
      plot(name,u,c=>spatial(c,s.spatial,k,u),style,h,blue,'位置以取樣網格表示')
    }
    const timeline=()=>table('時間窗判讀','點選有效時間窗查看細節',['時段','BPM','SQI','主頻比 dB','支持區','位移 P90','亮度 CV','狀態'],
      w.map(a=>[interval(a),fmt(a.bpm),a.sqi,fmt(a.snr),a.agree,pct(a.shift),pct(a.lightCV),a.reason||'通過']),'full',true)
    const drawSeries=()=>plot('脈率隨時間變化','BPM · 窗中心時間',c=>line(c,w.map(a=>a.bpm),[(w[0].start+w[0].end)/2,(w.at(-1).start+w.at(-1).end)/2]),'',183)
    if(!p)note(s.missing||w.find(r=>r.reason)?.reason||'沒有可判讀的連續區段。請重新拍攝。',true)
    if(p){
      if(contact)note('指尖接觸式 PPG · '+s.channel+' · '+fmt(s.fps)+' fps → '+fmt(s.fs)+' Hz。'+
        '分區取自同一指尖，沒有背景或位移參考。重取樣不會提高時間解析度。'+
        (s.duration<30?'如需檢查逐搏變異與呼吸，請用環境光量測 60 秒。':''))
      const sec=s.range.end-s.range.start,fs=s.fs
      const axis=[s.range.start,s.range.end],tf=s.stft
      const showSpectrum=(title,r,style='')=>plot(title,r.count+' 段 · 功率 / Hz',c=>line(c,r.power,[0,r.df*(r.power.length-1)],'Hz',blue,[0,Math.max(...r.power)*1.1||1]),style,198,blue)
      const tfr=(title,m,style='',hhsa=false,st=false)=>plot(title,hhsa?'縱軸 AM · 橫軸 FM':'頻率 Hz · 時間 s',
        c=>heat(c,m,hhsa?[.4,3.4]:st?[axis[0]+tf.left,axis[0]+tf.right]:axis,hhsa?[0,.6]:[.4,3.4],hhsa?'Hz':'s'),style,220,blue,'顏色為圖內相對能量 · 動態範圍 35 dB')
      const trace=(title,y,u='相對值',color=aqua,style='',marks=[])=>{
        const n=Math.min(y.length,Math.round(12*fs))
        plot(title,u+' · 首 '+fmt(n/fs,0)+' 秒',c=>line(c,y.slice(0,n),[axis[0],axis[0]+(n-1)/fs],'s',color,null,marks),style,167,color)
      }
      if(tab===0){
        plot('脈動波形',(contact?'PPG '+s.channel+' · ':'五區 POS · ')+fmt(fs)+' Hz',c=>{
          const n=Math.min(s.signal.length,Math.round(12*fs))
          line(c,s.signal.slice(0,n),[axis[0],axis[0]+(n-1)/fs],'s',aqua,null,p.beats)
        },'wide',210,aqua,'前 12 秒 · 白點為有效脈峰，橙點為首拍或未採用的間期')
        mapChart('acdc','third',210)
        tfr('短時傅立葉頻譜',tf.out,'',false,true)
        showSpectrum('Welch 功率頻譜',s.welch)
        drawSeries()
        metrics('片段品質','空間圖採用 '+interval(best),[
          ['模型 95% 區間',best.interval.map(x=>fmt(x)).join(' – ')+' BPM'],['視窗主頻',fmt(best.bpm)+' BPM'],
          ['前後段差',fmt(best.consistency)+' BPM'],['主頻能量比',fmt(best.snr)+' dB'],
          ['有效區塊',s.spatial.points.length],['間期保留',pct(p.ratio)],['位移 P90',pct(best.shift)],['亮度 CV',pct(best.lightCV)]])
        note('此段共偵測 '+p.beats.length+' 個脈峰。'+(p.reason||'可查看逐搏間期。')+' SQI 是影像品質指標。單一週期模型的 95% 區間尚未校準。一般亮度的半合成測試僅涵蓋約 '+pct(transfer.conditions.normal.fraction_monitor_in_model_interval)+' 的參考值。')
      }
      if(tab===1){
        note('時間窗 '+interval(best)+'，主頻 '+fmt(best.bpm)+' BPM，延遲解析度 '+fmt(s.spatial.stepMs)+' ms。相位、相干性與延遲以其餘區塊的平均訊號為參考。色階以各圖的數值範圍顯示，深色空白表示證據不足。')
        for(const k of Object.keys(keys))mapChart(k)
        for(const [k,name] of [['coherence','區域相干性'],['plv','區域相位鎖定']])
          plot(name,'1 中心　2 左上　3 右上　4 左下　5 右下',c=>heat(c,s.pair.map(row=>row.map(u=>u?.[k])),[1,5],[1,5],'區',true),'',247)
        note('亮度變化可由移動、光源或訊號共同造成。相位與互相關時間差只代表波形的相對偏移，不能解讀為血流方向或傳導速度。')
      }
      if(tab===2){
        showSpectrum('FFT 頻譜',s.fft);showSpectrum('Welch 功率頻譜',s.welch)
        tfr('STFT',tf.out,'',false,true);tfr('Morlet 小波',s.wavelets.cwt)
        tfr('同步擠壓 SST',s.wavelets.sync);tfr('Hilbert–Huang 頻譜',s.hilbert.hht)
        tfr('雙層 HHSA',s.hilbert.hhsa,'',true);tfr('學習式 HHSA',s.trained.hhsa,'',true)
        note('學習式版本使用合成調幅資料擬合兩層篩分增益 '+s.model.gains.join(' / ')+'。兩張圖各自正規化。短片不易分辨慢調變，邊界與低振幅位置的瞬時頻率也較不穩定。')
        s.hilbert.modes.forEach((m,i)=>trace('IMF '+(i+1),m,'相對值',i%2?blue:aqua))
      }
      if(tab===3){
        const v=p.prv
        if(p.reason)note(p.reason+' 圖中脈峰可供檢查，已停用 PRV 指標。',true)
        metrics('脈率變異 PRV','連續有效 '+p.longest+' 個間期',[
          ['RMSSD',fmt(v?.rmssd)+' ms'],['SDNN',fmt(v?.sdnn)+' ms'],['pNN50',fmt(v?.pnn50)+' %'],['SD1',fmt(v?.sd1)+' ms'],['SD2',fmt(v?.sd2)+' ms'],['樣本熵',fmt(v?.entropy,3)],['DFA α',fmt(v?.dfa,3)],['有效間期',p.valid],['LF',fmt(v?.lf)+' ms²'],['HF',fmt(v?.hf)+' ms²'],['LF / HF',fmt(v?.lfHf,2)]])
        if(v&&(!Number.isFinite(v.lf)||!Number.isFinite(v.entropy)))note('樣本熵和 DFA 需至少 100 個連續間期。LF、HF 需連續有效間期合計至少 5 分鐘。')
        const points=[]
        p.beats.forEach((b,i)=>{if(b.ok&&p.beats[i-1]?.ok)points.push([p.beats[i-1].ms,b.ms])})
        if(points.length&&v)plot('Poincaré 圖','前一間期 × 下一間期 · ms',c=>scatter(c,points),'',236)
        else note('Poincaré 圖需要足夠的連續逐搏間期。樣本熵和 DFA 需至少 100 個連續間期。LF、HF 需連續有效間期合計至少 5 分鐘。')
        plot('逐搏間期','ms · 依脈峰順序',c=>line(c,p.beats.map(b=>b.ok?b.ms:null),[1,p.beats.length],'拍',pink),'',166,pink)
        metrics('呼吸調變','可用線索 · 次 / 分',[['振幅 AM','AM'],['基線 DC','DC'],['間期 IBI','IBI']].map(([label,k])=>[label,fmt(p.resp.estimates.find(e=>e.source===k)?.rpm)]).concat([['綜合估計',fmt(p.resp.rpm)]]),'',gold)
        trace('脈峰與波形',s.signal,contact?'PPG '+s.channel:'POS',aqua,'full',p.beats)
        trace('一階微分',p.d1,'相對值 / s',blue);trace('二階微分',p.d2,'相對值 / s²',gold)
        note('PRV 依光學脈峰估算，與 ECG 的 HRV 不可互換。微分取自濾波後的相對波形，無法據此推算動脈硬化。呼吸估計只保留互相接近的調變頻率。')
      }
      if(tab===4){
        const src=s.sources,graph=s.graph
        table('來源分離比較','依各方法分量的頻譜集中度選取候選值',['方法','分量','候選 BPM','主頻占比',contact?'與 PPG 相關':'與 POS 相關'],Object.entries(src.methods).map(([k,[r]])=>[k,r.component,fmt(r.peak),pct(r.fraction),fmt(r.corr,3)]))
        if(src.limited)note('RGB 通道有過曝或欠曝。保留原始通道均值和可用的脈波，略過多色分離。',true)
        else note('分量沒有生理標籤。ICA 極性與順序可改變，候選峰不會覆寫主判讀。'+(src.rank<3?'RGB 秩不足，略過 ICA。':'Neural ICA 採用四次更新，權重來自合成混合訊號。'))
        for(const [k,[r]] of Object.entries(src.methods))trace(k,r.signal,'分量 '+r.component,k==='Neural ICA'?gold:aqua)
        for(const [k,v] of Object.entries(src.channels))trace(k,v,'影像特徵',blue)
        if(graph)metrics('自監督圖卷積','遮住一區，用其他區重建。時間切分為同一片段內的探索性測試。',[['圖卷積 RMSE',fmt(graph.rmse,3)],['鄰區平均 RMSE',fmt(graph.meanRMSE,3)],['訓練至',clock(graph.trainEnd)],['評估起點',clock(graph.validationStart)]],'full')
        else note('圖卷積需要五個區域都有有效訊號。')
      }
    }
    if(tab===5){
      timeline()
      note('以下是獨立的 BIDMC 接觸式 PPG 基準，與本次影片無關。53 段紀錄，46 個識別碼，424 個互不重疊的一分鐘片段。未用真人皮膚影片驗證。')
      table('BIDMC 基準','僅驗證訊號處理',['目標','有效片段','覆蓋率','MAE','RMSE','受試者平均 MAE'],[['脈率 BPM',results.bpm],['呼吸 次 / 分',results.respiration]].map(([label,r])=>[label,r.n,pct(r.coverage),fmt(r.mae,2),fmt(r.rmse,2),fmt(r.subject_mae,2)]))
      table('覆蓋率與誤差','頻譜集中度門檻',['門檻','有效片段','覆蓋率','MAE · BPM'],results.accuracy_coverage.map(r=>[fmt(r.threshold,2),r.n,pct(r.coverage),fmt(r.mae,3)]))
      const cases={normal:'一般亮度',dim:'60% 亮度',low:'30% 亮度',dark:'9% 亮度',motion:'大幅位移',flicker:'全畫面閃光'}
      table('半合成影像壓力測試','接觸式波形調變固定手掌圖 · 每組 53 段',['條件','有效窗','MAE · BPM','區間涵蓋參考值'],Object.entries(transfer.conditions).map(([k,q])=>[cases[k],q.n,fmt(q.mae,2),pct(q.fraction_monitor_in_model_interval)]))
      note('模型區間尚未校準。一般亮度的半合成影像只有 '+pct(transfer.conditions.normal.fraction_monitor_in_model_interval)+' 的有效窗涵蓋監視器參考值。上述測試未使用真人手掌錄影。',true)
      note('自動 ECG 峰值對照的逐搏 F1 為 '+fmt(results.auto_ecg_check.beat_f1,3)+'。粗略逐搏 RMSSD 差異達 '+fmt(results.auto_ecg_check.raw_interval_rmssd_mae_ms)+' ms。參考峰未經人工校正，不可據此判定個人心律。',true)
    }
    $('labExport').querySelectorAll('option').forEach(o=>o.disabled=!p&&!['windows','json','experience'].includes(o.value))
    if($('labExport').selectedOptions[0]?.disabled)$('labExport').value='json'
    $('labExport').querySelector('[value=png]').disabled=!panels.querySelector('canvas')
    if($('labExport').selectedOptions[0]?.disabled)$('labExport').value='json'
    redraw()
  }
  function redraw(){if(!view.hidden&&!$('labPage').hidden)paint.forEach(draw=>draw())}
  window.addEventListener('palmpulse-language',redraw)
  window.addEventListener('resize',()=>{clearTimeout(timer);timer=setTimeout(redraw,120)})
  function saveCharts(){
    const charts=[...panels.querySelectorAll('canvas')]
    if(!charts.length)return
    const c=document.createElement('canvas');c.width=1600
    c.height=136+Math.ceil(charts.length/2)*480
    const g=c.getContext('2d')
    g.fillStyle='#09101b';g.fillRect(0,0,c.width,c.height)
    g.font='bold 34px sans-serif';g.fillStyle=aqua
    g.fillText('PalmPulse   /   '+translate(names[tab])+'   ·   '+$('labSource').textContent,32,50)
    g.font='23px sans-serif';g.fillStyle='#b6cae1'
    g.fillText(interval(report.range)+'   ·   '+fmt(report.bpm)+' '+translate('BPM    研究用相對訊號，未經臨床驗證'),32,94,c.width-64)
    charts.forEach((a,i)=>{
      const x=30+(i%2)*780,y=155+Math.floor(i/2)*480
      g.fillStyle='#ecf7ff';g.fillText(a.getAttribute('aria-label'),x,y,735)
      const scale=Math.min(740/a.width,395/a.height)
      g.drawImage(a,x,y+18,a.width*scale,a.height*scale)
    })
    c.toBlob(blob=>{if(blob)download(blob,'PalmPulse-'+report.source+'-'+tab+'.png')})
  }
  $('labDownload').onclick=()=>{
    const type=$('labExport').value
    if(type==='png')return saveCharts()
    const json=type==='json',content=json?JSON.stringify(report,localize):'\ufeff'+csvRows(report,type,translate)
    download(new Blob([content],{type:json?'application/json':'text/csv;charset=utf-8'}),'PalmPulse-'+report.source+'-'+type+(json?'.json':'.csv'))
  }
  selection.onchange=()=>run(Number(selection.value))
  async function run(pick=-1){
    const token=++seq
    worker?.terminate();worker=null
    const r=getResult(),contact=r.source==='fingertip'
    $('labSite').hidden=contact
    current=r;report=null;paint=[];card(null)
    $('labReset').hidden=!!r.demo
    $('labSource').textContent=contact?'指尖量測 · '+Math.round(r.seconds)+' s':r.demo?'手掌示範 · 75 秒':r.target.label+(r.offline?' · 15 Hz 重取樣':' · 本機影片')
    view.hidden=true;pending.hidden=false;pending.textContent='正在本機計算時間窗、空間分布與時頻圖…'
    const finish=data=>{
      if(token!==seq)return
      worker?.terminate();worker=null
      report=data;view.hidden=false;pending.hidden=true
      card(report.experience,report.signal)
      if(!report.pulse)tab=5
      selection.replaceChildren(new Option(contact?'全段指尖脈波':'自動 · 最長連續有效片段','-1'))
      data.series.forEach((w,i)=>{
        const opt=new Option(interval(w)+(w.bpm?' · '+w.bpm+' BPM':' · 訊號不足'),String(i))
        opt.disabled=!w.bpm;selection.append(opt)
      })
      selection.value=String(pick)
      render()
    }
    try{
      let template=null
      if(r.demo){
        await palm.decode()
        if(token!==seq)return
        const c=document.createElement('canvas');c.width=c.height=180
        const g=c.getContext('2d');g.drawImage(palm,0,0,180,180)
        template=extract(g.getImageData(0,0,180,180).data,180,180,0)
      }
      const fallback=()=>{
        if(token!==seq)return
        worker?.terminate();worker=null
        try{finish(contact?contactStudy(r.frames,r.approx,pick):analyzeStudy(template?simulate(template):r.frames,r.demo?'demo':'video',!!r.offline,pick))}
        catch{pending.hidden=false;pending.textContent='分析中斷，請改用較短的原始影片。'}
      }
      try{
        worker=launch();worker.onmessage=e=>finish(e.data);worker.onerror=fallback
        // Omit playback overlays and masks from the worker's structured clone.
        const frames=template?null:r.frames.map(({local,mask,dx,dy,...f})=>f)
        worker.postMessage({template,frames,contact,approx:contact?r.approx:!!r.offline,pick})
      }catch{fallback()}
    }catch{pending.textContent='無法讀取影像，請重新匯入影片。'}
  }
  return {open(){
    if(getResult()===current&&report){render();return}
    if(getResult()===current&&worker)return
    tab=0;run()
  },clear(){++seq;card(null);$('labSite').hidden=false;worker?.terminate();worker=null;report=current=null;paint=[];panels.replaceChildren()}}
}
