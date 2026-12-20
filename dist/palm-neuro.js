import {words,fmt,colors,safe} from './studio-plots.js'
import {axis,note,row,legend} from './studio-view.js'
import {action,select6,num6,canvas6,line6,grid6,matrix6,relative6,scale6} from './palm-plots.js'
import {signalTable,linkDemo,linkedEpoch,linkCSV,annotationCSV,annotations} from './palm-link.js'
import {clamp} from './rppg.js'

const t=words,$=id=>document.getElementById(id)
export function neuroPane(d,save){
  let source=null,extra=null,events=[],ep=null,pointer=0
  let form,paired=false
  function reset(){
    form={channel:0,band:'alpha',start:0,offset:0,ppm:0}
    source=ep=extra=null;events=[];pointer=0;paired=false
  }
  reset()
  function load(k,text){
    if(k==='brainMarkers'){events=annotations(text);return}
    if(k==='extraECG'){
      const a=signalTable(text)
      if(!a.ecg||source.demo||source.ecg)throw Error('format')
      extra=a
      return
    }
    const a=k==='linkDemo'?linkDemo():signalTable(text)
    if(!a.eeg.length)throw Error('format')
    reset();source=a
    if(a.ppg)form.start=a.start
    if(a.demo)events=[{time:5,label:'DEMO A'},{time:15,label:'DEMO B'}]
  }
  const out=(name,text)=>save(name,text,'text/csv;charset=utf-8')
  function markers(){
    return events.map(v=>({...v,time:(v.time-form.offset)/(1+form.ppm/1e6),
      duration:v.duration==null?null:v.duration/(1+form.ppm/1e6)}))
  }
  function click(k){
    if(k==='linkDemo')load(k)
    if(k==='unlink')reset()
    if(k==='pairSelected')paired=true
    if(k==='removeECG')extra=null
    if(k==='nextEpoch')form.start=Math.min(ep.limit-8,ep.start+4)
    if(k==='prevEpoch')form.start=Math.max(ep.begin,ep.start-4)
    if(k==='linkOut')out('NeuroAtlas-'+(source.demo?'demo-':'')+'epoch.csv',linkCSV(ep))
    if(k==='markerOut'){
      const set=markers().filter(v=>v.time>=ep.start&&v.time<=ep.end)
      out('NeuroAtlas-events.csv',annotationCSV(set.map(v=>({...v,time:v.time-ep.start}))))
    }
  }
  function change(k,v){
    form[k]=k==='band'?v:+v
  }
  function build(){
    ep=null
    const start=grid6(t('NeuroAtlas · 同步訊號','NeuroAtlas · linked signals'),
      '<div class="ps-switch">'+action('brainFile',t('載入 EEG · CSV','Open EEG · CSV'))+action('linkDemo',t('模擬三訊號','Try simulation'),!!source?.demo)+
      (source?action('unlink',t('清除同步','Clear signals')):'')+'</div>'+
      note(t('例：time_s,C3,C4,PULSE,ECG。可省略 ECG。省略 PULSE 時才會使用上方的逐拍訊號，請確認是同一次量測。時間戳須等距，EEG 以 μV 輸入。','Use evenly spaced time_s,C3,C4,PULSE,ECG with EEG in μV. ECG is optional. With no PULSE column, confirm the selected pulse is from the same recording.'))+
      (source?'<strong class="pc-mode">'+(source.demo?t('模擬 · 內建三訊號，與上方量測無關','Simulation · all channels independent of the selected recording'):source.ppg?t('使用檔案內 PULSE','Using PULSE from file'):t('上方訊號 · ','Selected pulse · ')+safe(d.r.id))+' · '+fmt(source.fs,2)+' Hz</strong>':''))
    if(!source)return start
    if(!source.ppg&&!paired){
      const local=['finger','video','import'].includes(d.r.id)&&d.r.x&&d.r.kind!=='pressure'&&!d.r.synthetic&&!d.r.attribution
      return start+grid6(t('確認訊號配對','Confirm pulse source'),local?
        action('pairSelected',t('與上方脈波為同次量測，開始同步','Same recording as selected pulse · Link')):
        note(t('請先在上方匯入同次量測的脈波，再載入 EEG。公開範例不會與外部 EEG 混用。','First select the corresponding local pulse, then load the EEG. Built-in pulse examples cannot be paired with external EEG.')))
    }
    const config='<div class="pc-fields">'+select6('channel',t('導程','EEG'),source.eeg.map((v,i)=>[i,v.name]),form.channel)+
      select6('band',t('頻帶','Band'),[['theta','θ · 4–8 Hz'],['alpha','α · 8–13 Hz'],['beta','β · 13–28 Hz']],form.band)+
      num6('start',fmt(form.start,3),t('起點 s','Start s'),-1e10,1e10,.001)+num6('offset',form.offset,t('偏移 s','Offset s'),-3600,3600,.001)+
      num6('ppm',form.ppm,t('漂移 ppm','Drift ppm'),-5000,5000,1)+'</div>'+
      note('t EEG = t PPG × (1 + ppm / 10⁶) + '+t('偏移。事件與額外 ECG 使用 EEG 的時鐘。','offset. Events and a separate ECG use the EEG clock.'))+
      '<div class="ps-switch">'+(!source.demo?action('brainMarkers',t('事件 CSV / TSV','Events CSV / TSV')):'')+
      (!source.ecg?(extra?action('removeECG',t('移除 ECG','Remove ECG')):action('extraECG',t('加上 ECG · CSV','Add ECG · CSV'))):'')+'</div>'
    try{ep=linkedEpoch(source,d.r,form.channel,form.band,form.start,form.offset,form.ppm,extra)}catch{
      return start+grid6(t('同步設定','Synchronization'),config+note(t('無可用交集。請檢查時鐘、取樣率、缺口或改用較低頻帶。至少需 8 秒重疊。','Check clocks, gaps and sample rate, or select a lower band. At least eight overlapping seconds required.')))
    }
    form.start=ep.start
    const shown=markers().filter(v=>v.time>=ep.start&&v.time<=ep.end)
    const body=config+row(action('prevEpoch','−4 s'),action('nextEpoch','+4 s'))+row('<output id="pcLinkedTime"></output>',fmt(ep.start,2)+' – '+fmt(ep.end,2)+' s')+
      (shown.length?note(t('事件','Events')+' · '+shown.slice(0,15).map(v=>safe(v.label)+' '+fmt(v.time,2)+' s').join(' / ')):'')+
      legend(['EEG','PPG',t('事件','Events'),'ECG',t('候選 R 峰','R candidates')])+
      [[safe(ep.channel)+' · μV','pcEEG'],['PPG · a.u.','pcPPG'],...(ep.ekg?[[t('ECG · 候選 R 峰 ','ECG · candidate R peaks ')+ep.peaks.length,'pcECG']]:[]),
        [t('頻帶 RMS','Band RMS')+' · μV','pcRMS']].map(([label,id])=>'<small>'+label+'</small>'+canvas6(id,label,1080,154)).join('')+
      axis(fmt(ep.start,2)+' s',fmt(ep.end,2)+' s')+
      '<div class="ps-switch">'+action('linkOut',t('匯出本窗','Export epoch')+' · CSV')+(shown.length?action('markerOut',t('窗內事件','Relative events')+' · CSV'):'')+'</div>'
    return start+grid6(t('同步檢視','Linked tracks'),body)+grid6(t('EEG 振幅與 PPG · 小波相干','EEG envelope × PPG · wavelet coherence'),
      (ep.C?axis('3.2 Hz',t('時間 →','Time →'))+canvas6('pcBrainMap','Wavelet coherence',860,296)+axis('0.55 Hz',fmt(ep.end-ep.start,2)+' s')+scale6('0','1'):note(t('訊號變化不足','Insufficient variation')))+
      note(t('顏色代表局部相干，深灰為邊界或訊號不足。共同動作、心搏干擾及時間偏移都會影響結果，不能推論因果。','Color shows local coherence. Edges and weak support are masked. Motion, cardiac artifact and clock errors can contribute. No causal inference.')))
  }
  function paint(){
    const duration=ep.end-ep.start
    const lines=markers().filter(v=>v.time>=ep.start&&v.time<=ep.end).map(v=>[(v.time-ep.start)/duration,colors[2]])
    lines.push([pointer,'#fff'])
    $('pcLinkedTime').textContent=fmt(ep.start+duration*pointer,3)+' s'
    line6('pcEEG',[{values:ep.eeg}],{lines})
    line6('pcPPG',[{values:ep.opt,color:colors[1]}],{lines,dec:3})
    if(ep.ekg)line6('pcECG',[{values:ep.ekg,color:colors[3]}],{lines:lines.concat(ep.peaks.map(s=>[s/duration,colors[4]]))})
    line6('pcRMS',[{values:ep.envelope}],{lines})
    if(ep.C)matrix6('pcBrainMap',ep.C.grid,pointer)
  }
  function wire(){
    if(!ep)return
    paint()
    for(const el of document.querySelectorAll('#pcDesk canvas')){
      el.onpointerdown=e=>{pointer=relative6(e)[0];paint()}
      el.onpointermove=e=>{if(e.buttons)el.onpointerdown(e)}
      el.tabIndex=0;el.onkeydown=e=>{
        if(!['ArrowLeft','ArrowRight'].includes(e.key))return
        pointer=clamp(pointer+(e.key==='ArrowLeft'?-.01:.01),0,1);paint()
      }
    }
  }
  return {build,wire,reset,change,load,click}
}
