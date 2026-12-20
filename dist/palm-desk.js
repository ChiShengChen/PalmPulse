import {words,fmt,safe,colors,traces} from './studio-plots.js'
import {action,choices,select6,num6,grid6,canvas6,ctx6,line6,relative6} from './palm-plots.js'
import {row,axis,note,metric,legend,table} from './studio-view.js'
import {reviewState,revise,editedSummary,eventAverage} from './palm-math.js'
import {policyView,policyPaint,disagreement,cohortView,controlPanel} from './palm-evidence.js'
import {decision,groups,deviceSplit} from './palm-policy.js'
import {annotationCSV,annotations} from './palm-link.js'
import {neuroPane} from './palm-neuro.js'
import {htmlReport} from './palm-report.js'
import {example,examples,parseRecording} from './atlas.js'
import {intervalCSV,intervalDemo} from './dynamics.js'
import {morphology} from './methods.js'
import {clamp} from './rppg.js'
import {avg} from './spectral.js'
import {download} from './media.js'

const t=words,$=id=>document.getElementById(id)
const tabs=()=>[['beats',t('逐拍','Beats')],['edit',t('校閱峰值','Edit peaks')],['compare',t('雙訊號','Compare')],['events',t('事件反應','Responses')],['complex',t('複雜度','Dynamics')],['layout',t('自訂圖表','My charts')]]
const tracks=()=>({raw:t('原始訊號','Raw signal'),guide:t('濾波波形','Filtered pulse'),slope:t('一階差分 / 秒','First difference / s'),rate:t('校閱脈率 · BPM','Reviewed rate · BPM'),resp:t('呼吸通道','Respiration')})
const layoutKey='palmpulse.layout.v6'
const config=()=>({cut:12,ref:'target',tol:5,site:'all',fold:'all',motion:'all',cost:4})
const presets=()=>({
  breath:t('準備,20\n','Settle,20\n')+Array(6).fill(t('吸氣,4\n呼氣,6','Inhale,4\nExhale,6')).join('\n')+t('\n恢復,20','\nRecovery,20'),
  posture:t('坐姿,30\n改變姿勢,10\n站姿,30\n坐姿,30','Seated,30\nTransition,10\nStanding,30\nSeated,30'),
  exercise:t('靜止,30\n活動,30\n恢復一,30\n恢復二,30','Rest,30\nActivity,30\nRecovery 1,30\nRecovery 2,30')
})
const disabled=v=>v?'disabled':''
function controls(d){
  const locked=!!d.exp.steps.length
  return grid6(t('流程範本','Protocol presets'),'<div class="ps-switch">'+
    [['breath',t('節律呼吸 · 4/6 s','Paced breathing · 4/6 s')],['posture',t('姿勢變化','Posture')],['exercise',t('活動與恢復','Activity & recovery')]].map(([k,l])=>action('preset:'+k,l,false,disabled(locked))).join('')+'</div>'+
    note(locked?t('流程執行後，請先重設才能改用範本。','Reset the protocol before applying another preset.'):t('套用後可調整秒數。請只記錄適合自己的活動。','Adjust durations as needed. Record familiar activities only.'))+
    row(action('planCSV',t('流程標記 CSV','Plan events CSV'),false,disabled(!d.exp.marks.length)),action('desk:events',t('查看事件反應','Open responses'))))
}
export function createDesk(d,render,go,nearest,save,message,view){
  let tab=tabs().some(([name])=>name===view)?view:'beats'
  let policy=config(),hold='',control='bpm',generation=0,order=['raw','guide','rate'],duration=6,pan=0,pointer=.5
  let stack,index,tool='move',other,second,series,seriesType,events,filter,stats,cache,dragKey,summary
  const neuro=neuroPane(d,save)
  const csv=(name,text)=>save(name,text,'text/csv;charset=utf-8')
  const ready=()=>d.stats&&d.m?.beats?.length
  function reset(){
    generation++;neuro.reset()
    stack=[];index=0;pan=0;pointer=.5;events=[];filter='';other=null;second=null;series=null;stats=cache=null
  }
  function get(){
    if(!stack.length)stack=[reviewState(d.m,d.r)]
    if(stack[index]!==cache){cache=stack[index];stats=editedSummary(cache,d.r)}
    return cache
  }
  function changeState(q){
    d.message=''
    if(!ready())return
    const s=revise(get(),q,d.r)
    stack.length=index+1;stack.push(s);index++
    if(stack.length>121){stack.splice(1,1);index--}
    render()
  }
  function pick(r){
    const m=r?.x?morphology(r):null
    if(!m?.beats?.length)throw Error('signal')
    other=r;second=m
  }
  function openFile(k){
    const input=document.createElement('input'),g=++generation
    input.type='file';input.accept=k==='secondary'?'.csv,.json':'.csv,.tsv'
    input.onchange=async()=>{
      const f=input.files[0]
      if(!f)return
      try{
        if(f.size>(['brainFile','extraECG'].includes(k)?24e6:12e6))throw Error('size')
        const x=(await f.text()).replace(/^\uFEFF/,'')
        if(g!==generation)return
        if(k==='secondary')pick(parseRecording(x))
        else if(k==='ibiFile'){series=intervalCSV(x);seriesType='file'}
        else if(k==='eventsFile'){events=annotations(x);filter=''}
        else neuro.load(k,x)
        d.message='';render()
      }catch(e){if(g===generation)message(e)}
    }
    input.click()
  }
  function extent(){
    const total=Math.min((d.r.x.length-1)/d.r.fs,tab==='compare'?(other.x.length-1)/other.fs:Infinity)
    const width=Math.min(total,duration)
    pan=clamp(pan,0,total-width)
    return {width,limit:total-width,at:pan+pointer*width,end:pan+width}
  }
  function toolbar(){
    const {limit,at,end}=extent()
    return '<div class="pc-tools">'+row(choices('zoom',[3,6,12,24].map(n=>[n,n+' s']),duration),'<output id="pcPointer">'+fmt(at,3)+' s</output>')+
      '<input type="range" id="pcPan" min="0" max="'+limit+'" step="0.01" value="'+pan+'" aria-label="'+t('平移','Pan')+'" '+disabled(limit===0)+'>'+axis(fmt(pan,2)+' s',fmt(end,2)+' s')+'</div>'
  }
  function edit(){
    const s=get()
    return grid6(t('峰值校閱','Peak editor'),metric([[t('原始 BPM','Original BPM'),fmt(d.m.bpm)],[t('校閱 BPM','Reviewed BPM'),fmt(stats.bpm)],[t('有效間期','Usable IBI'),stats.count],[t('修訂','Edits'),s.log.length]])+
      choices('tool',[['move',t('拖移','Move')],['add',t('補峰','Add')],['remove',t('刪峰','Remove')],['exclude',t('劃掉區段','Exclude range')]],tool)+
      canvas6('pcEditor','Filtered pulse with peak markers',880,324)+toolbar()+
      '<div class="ps-switch">'+action('undo',t('復原','Undo'),false,disabled(!index))+action('redo',t('重做','Redo'),false,disabled(index>=stack.length-1))+
      action('resetEdits',t('回到原始','Original'))+action('audit',t('校閱歷程','Edit log')+' JSON')+
      action('ibiOut',t('連續間期','Longest run')+' CSV',false,disabled(!stats.dynamics.n))+'</div>'+
      note(t('點綠線附近左右拖移，或選補峰後點波形。排除時拖曳一段，橘區不會跨接。編輯影響間期、事件、複雜度和報告。原始形態與模型維持不變。','Drag near a green marker, tap to add or remove, or drag to exclude. Orange gaps break interval runs. Edits affect intervals, responses, dynamics and reports. Shape and model results stay original.'))+
      (s.log.length?'<details><summary>'+t('最近修訂','Recent changes')+'</summary>'+table([t('操作','Action'),'s','s'],s.log.slice(-16).map(v=>[v.type,fmt((v.at??v.x)/d.r.fs,3),fmt(v.y!=null?v.y/d.r.fs:v.at!=null&&v.x!=null?v.x/d.r.fs:null,3)]))+'</details>':''))
  }
  function compare(){
    if(!other)pick(example(d.r.id==='BIDMC02'?'BIDMC01':'BIDMC02'))
    const names=[...(other.id==='import'?[['import',t('已匯入','Imported')]]:[]),...examples.map(k=>[k,/^(BUT|BIDMC)/.test(k)?k:t('模擬 · ','Demo · ')+k])]
    const label=(name,r,m)=>grid6(name+' · '+safe(r.id),row(fmt(m.bpm,2)+' BPM',fmt(r.fs)+' Hz')+
      canvas6('pcTrack'+name,name,620,250)+axis('0',fmt(extent().width)+' s')+
      metric([[t('半高寬 ms','Width ms'),fmt(m.metrics.width.value)],[t('上升 ms','Rise ms'),fmt(m.metrics.crest.value)]])+
      note(r.attribution?safe(r.attribution):r.synthetic||r.kind==='synthetic'?t('模擬','Simulation'):t('本機','Local')))
    const delta=second.bpm-d.m.bpm
    return grid6(t('兩次量測 · 左右手或前後比較','Two recordings · hands or pre/post'),
      row(select6('other','B',names,other.id),action('secondary',t('匯入 B','Import B')+' · CSV / JSON'))+
      row(t('原始 B − A','Original B − A'),(delta>0?'+':'')+fmt(delta,2)+' BPM')+toolbar()+
      note(t('A 使用上方訊號，B 預設為公開範例。游標表示各段起點後的相同秒數，兩段未必同步。','A is selected above. B defaults to a public sample. Linked cursors show elapsed time from each start. Clocks may differ.')))+
      '<div class="ps-duo">'+label('A',d.r,d.m)+label('B',other,second)+'</div>'+
      grid6(t('平均波形疊圖','Mean shapes'),legend(['A','B'])+traces('A + B',[[d.m.mean,colors[0]],[second.mean,colors[1]]])+axis('0%','100%'))
  }
  function layout(){
    const opts=Object.entries(tracks()).filter(([k])=>k!=='resp'||d.r.resp)
    const active=opts.filter(([k])=>order.includes(k))
    if(!active.length)order.push('raw')
    return grid6(t('同步波形','Linked tracks'),'<div class="ps-switch">'+opts.map(([k,label])=>action('show:'+k,label,order.includes(k))).join('')+'</div>'+toolbar()+
      row(action('favorite',t('儲存偏好','Save layout')),action('restore',t('套用偏好','Load layout')))+
      note(t('拖放面板或使用上下鍵按鈕調整順序。偏好只儲存圖表種類、順序和時間跨度。','Drag panels or use the arrow buttons. Only chart choices, order and time span are saved.')))+
      order.filter(k=>opts.some(([id])=>id===k)).map(k=>'<div draggable="true" data-track="'+k+'">'+grid6(tracks()[k],
        row('<output id="pcValue'+k+'"></output>','<span>'+action('up:'+k,'↑',false,'aria-label="Move up"')+action('down:'+k,'↓',false,'aria-label="Move down"')+'</span>')+
        canvas6('pcTrack'+k,tracks()[k],940,185))+'</div>').join('')
  }
  function drawStack(preview=null){
    const {width,end,at}=extent(),s=get()
    const lines=[[pointer,'#fff']]
    const seriesOf=(x,r)=>x.slice(Math.round(pan*r.fs),Math.round(end*r.fs)+1)
    const position=v=>(v/d.r.fs-pan)/width
    const samples=v=>clamp(Math.round(v*d.r.fs),0,d.r.x.length-1)
    $('pcPointer').textContent=fmt(at,3)+' s'
    if(tab==='edit'){
      const marks=s.peaks.filter(v=>v>=samples(pan)&&v<=samples(end))
      const omit=s.omit.concat(d.r.missing?.map(q=>q.map(samples))||[])
      if(preview&&tool==='exclude')omit.push([preview.start,preview.x])
      line6('pcEditor',[{values:seriesOf(d.m.guide,d.r),color:colors[1]}],{
        lines:lines.concat(marks.map(v=>[position(v),preview?.at===v?colors[2]:colors[0]])),
        shade:omit.map(q=>q.map(position)),dec:3})
    }else if(tab==='compare'){
      line6('pcTrackA',[{values:seriesOf(d.m.guide,d.r)}],{lines,dec:3})
      line6('pcTrackB',[{values:seriesOf(second.guide,other),color:colors[1]}],{lines,dec:3})
    }else{
      for(const k of order){
        if(!$('pcTrack'+k))continue
        const a=seriesOf(k==='resp'?d.r.resp:k==='raw'?d.r.x:d.m.guide,d.r)
        const x=k==='rate'?Array.from({length:401},(_,i)=>{
          const u=pan+width*i/400
          return stats.pairs.find(v=>v.a<=u&&u<v.b)?.rate??null
        }):k==='slope'?a.slice(1).map((v,i)=>(v-a[i])*d.r.fs):a
        $('pcValue'+k).textContent=fmt(x[Math.round(pointer*(x.length-1))],k==='rate'?1:4)
        line6('pcTrack'+k,[{values:x,color:colors[Object.keys(tracks()).indexOf(k)]}],{lines,dec:3})
      }
    }
  }
  function wireStack(){
    drawStack()
    for(const c of document.querySelectorAll('#pcDesk canvas')){
      let drag=null
      const pickAt=e=>{
        pointer=relative6(e,c)[0]
        return Math.round(extent().at*d.r.fs)
      }
      c.tabIndex=0
      c.onpointerdown=e=>{
        const start=pickAt(e)
        const near=get().peaks.filter(v=>Math.abs(v-start)<Math.min(.22,extent().width*22/c.getBoundingClientRect().width)*d.r.fs)
        const at=near.sort((a,b)=>Math.abs(a-start)-Math.abs(b-start))[0]
        drag={at,start,x:start}
        c.setPointerCapture(e.pointerId)
        drawStack(drag)
      }
      c.onpointermove=e=>{if(drag){drag.x=pickAt(e);drawStack(drag)}}
      c.onpointercancel=()=>{drag=null;drawStack()}
      c.onpointerup=e=>{
        if(!drag)return
        const {at,start}=drag,x=pickAt(e)
        drag=null
        if(tab!=='edit'){drawStack();return}
        try{
          if(tool==='add')changeState({type:tool,x})
          else if(tool==='exclude')changeState({type:tool,x:start,y:x})
          else if(at!=null&&(tool==='remove'||x!==at))changeState(tool==='remove'?{type:tool,at}:{type:tool,at,x})
          else drawStack()
        }catch(e){message(e)}
      }
      c.onkeydown=e=>{
        if(['ArrowLeft','ArrowRight'].includes(e.key)){
          e.preventDefault();pointer=clamp(pointer+(e.key==='ArrowRight'?1:-1)/d.r.fs/extent().width,0,1);drawStack()
        }
      }
    }
    for(const box of document.querySelectorAll('[data-track]')){
      box.ondragstart=e=>{dragKey=box.dataset.track;e.dataTransfer.setData('text/plain',dragKey)}
      box.ondragover=e=>e.preventDefault()
      box.ondrop=e=>{
        if(!order.includes(dragKey))return
        e.stopPropagation();e.preventDefault()
        sort(dragKey,order.indexOf(box.dataset.track));dragKey=null;render()
      }
      box.ondragend=()=>{dragKey=null}
    }
  }
  function sort(k,to){
    if(to<0||to>=order.length||!order.includes(k))return
    order.splice(order.indexOf(k),1);order.splice(to,0,k)
  }
function responses(){
    const valid=events.filter(v=>!filter||v.label===filter)
    summary=eventAverage(stats.pairs,valid.map(v=>v.time))
    const s=summary
    const post=values=>{const y=values.slice(10,30).filter(Number.isFinite);return y.length?avg(y):null}
    const options=[['',t('全部事件','All events')],...Array.from(new Set(events.map(v=>v.label)),v=>[v,v])]
    return grid6(t('事件標記','Annotations'),'<div class="pc-fields">'+num6('eventTime',fmt(extent().at,2),t('時間 s','Time s'),0,d.r.x.length/d.r.fs,.01)+
      '<label>'+t('標籤','Label')+'<input id="pcTag" maxlength="48" value="E1"></label>'+action('addMarker',t('加入事件','Add marker'))+'</div>'+
      '<div class="ps-switch">'+action('eventsFile',t('匯入標記','Import markers')+' CSV / TSV')+action('takeMarkers',t('本次錄影標記','Recording markers'),false,disabled(d.r.id!=='video'||d.take==null))+
      action('eventsOut',t('匯出標記','Export events')+' CSV',false,disabled(!events.length))+action('popEvent',t('移除最後一筆','Remove last'),false,disabled(!events.length))+'</div>'+
      note(t('事件相對於本段訊號起點，可讀取 NeuroAtlas 的 onset,duration,end,label 或 events.tsv。匯入會替換本段標記。','Onsets are relative to this signal. Import replaces markers. Accepts NeuroAtlas onset,duration,end,label or events.tsv.'))+
      (events.length?row(select6('eventFilter',t('事件','Event'),options,filter),s.trials.length+' / '+valid.length+' '+t('有效','usable'))+
        note(valid.slice(0,20).map(v=>safe(v.label)+' '+fmt(v.time,2)+' s').join(' · ')):''))+
      grid6(t('事件前後 · Δ BPM','Event response · Δ BPM'),note(t('每次事件以先前 5 秒為基準，疊合後 10 秒。前後各須涵蓋至少 80% 時點。重疊事件僅供描述。','Each trial subtracts its own 5 s baseline. Follow-up lasts 10 s. At least 80% coverage on both sides. Overlapping events are descriptive.'))+
        (s.trials.length?row(t('平均變化','Mean change'),fmt(post(s.mean),2)+' BPM')+
        canvas6('pcEvents','Event-aligned rate changes',820,280)+axis('−5 s','0　/　+10 s')+
        table([t('起點 s','Onset s'),t('基準','Pre'),t('後段','Post'),'Δ BPM'],s.trials.slice(0,60).map(v=>[fmt(v.t),fmt(v.baseline),fmt(v.baseline+post(v.row)),fmt(post(v.row))]))+
        action('responseJSON',t('匯出所有反應','Export all responses')+' JSON'):
        note(t('尚無完整的事件窗，請在有足夠前後訊號的位置加上標記。','Add a marker with adequate signal before and after the event.'))))
  }
  function complexity(){
    const v=series||stats.dynamics
    return grid6(t('間期來源','Interval series'),'<div class="ps-switch">'+action('useEdits',t('已校閱','Reviewed'),!series)+
      action('ibiFile',t('載入 ibi_ms','Open ibi_ms'),!!series&&seriesType==='file')+action('demoIbi',t('長序列模擬','Long demo'),!!series&&seriesType==='demo')+'</div>'+
      row(series?(seriesType==='file'?t('外部間期','External IBI'):t('模擬間期','Simulated IBI')):t('最長連續間期','Longest continuous run'),v.n+' IBI · '+fmt(v.seconds)+' s')+
      note(t('不跨接缺口，略過近似時間。遞迴圖至少 32 拍，DFA 至少 64 拍，熵每尺度至少 100 點，變異或匹配不足會留白。','No bridging of gaps or approximate timing. Recurrence needs 32 intervals, DFA 64, entropy 100 per scale. Low variation or support leaves gaps.'))+
      metric([['SD1 · ms',fmt(v.sd1,2)],['SD2 · ms',fmt(v.sd2,2)],['DFA α₁',fmt(v.dfa?.alpha1?.slope,2)],['DFA α₂',fmt(v.dfa?.alpha2?.slope,2)]]))+
      '<div class="ps-duo">'+grid6(t('遞迴圖','Recurrence plot'),v.rqa?canvas6('pcRec','Recurrence plot',640,640)+axis('1',v.n+' IBI')+
        row('RR '+fmt(100*v.rqa.rr,2)+'%','DET '+fmt(100*v.rqa.det,2)+'%'):note('—'))+
      '<div class="pc-col">'+grid6(t('去趨勢波動分析','Detrended fluctuation analysis'),v.dfa?canvas6('pcDFA','DFA log-log',660,280)+axis('ln n →','ln F(n) ↑'):note('—'))+
      grid6(t('多尺度熵','Multiscale entropy'),v.mse?.length?canvas6('pcMSE','Multiscale entropy',660,246)+axis(t('尺度 →','Scale →'),'SampEn ↑')+
      table([t('尺度','Scale'),t('匹配','Matches'),'SampEn'],v.mse.map(y=>[y.scale,y.pairs,fmt(y.value,3)])):note('—'))+'</div></div>'
  }
  function paintDynamics(){
    const v=series||stats.dynamics
    if(v.rqa){
      const g=ctx6('pcRec'),{size,dots}=v.rqa,k=g.canvas.width/size
      g.fillStyle=colors[0];dots.forEach(i=>g.fillRect(i%size*k,Math.floor(i/size)*k,k+1,k+1))
    }
    if(v.dfa?.points.length){
      const x=v.dfa.points.map(p=>Math.log(p[0]))
      line6('pcDFA',[{x:x.map(v=>(v-x[0])/(x.at(-1)-x[0]||1)),values:v.dfa.points.map(p=>Math.log(p[1])),dots:true}])
    }
    if(v.mse?.length)line6('pcMSE',[{values:v.mse.map(y=>y.value),dots:true,color:colors[1]}],{dec:2})
  }
  function build(old){
    if(d.mode==='records')return old+controlPanel(d,control).html
    if(d.mode==='research'){
      if(d.study==='link')return neuro.build()
      if(d.study==='policy')return policyView(policy)
      if(d.study==='models')return old+disagreement(d)
      if(d.study==='experiment')return controls(d)+old
      if(d.study==='batch')return old+cohortView(d.runs,hold)
      return old
    }
    const nav=choices('desk',tabs(),tab)
    if(tab==='beats'||!ready())return nav+old
    get()
    return nav+({edit,compare,events:responses,complex:complexity,layout}[tab])()
  }
  function wire(){
    if(d.mode==='records'){
      const {pts}=controlPanel(d,control)
      if(pts.length)line6('pcControl',['x','m','lo','hi','estimate'].map((k,i)=>({values:pts.map(v=>v[k]),dots:i===0||i===4,dash:i>1,color:colors[i===4?3:Math.min(i,2)]})),{dec:2})
    }else if(d.mode==='research'){
      if(d.study==='link')neuro.wire()
      if(d.study==='policy')policyPaint(policy)
    }else if(ready()){
      if(tab==='complex')paintDynamics()
      if(tab==='events'&&summary?.trials.length)line6('pcEvents',summary.trials.slice(0,40).map(v=>({values:v.row,color:'#86c1ff43',width:2})).concat([{values:summary.mean,width:5,color:colors[0]}]),{zero:true,lines:[[1/3,colors[2]]]})
      if(['edit','compare','layout'].includes(tab))wireStack()
    }
  }
  function change(k,v,keep=false){
    d.message=''
    const el=$('p6-'+k)
    if(el?.type==='number'&&(!String(v).trim()||!Number.isFinite(+v)||+v<+el.min||+v>+el.max))throw Error('range')
    if(k==='pcPan')pan=+v
    else if(k==='pcThreshold')policy.cut=+v
    else if(k==='eventTime')return
    else if(k==='eventFilter')filter=v
    else if(k==='hold')hold=v
    else if(k==='other'){pick(example(v));pan=0}
    else if(Object.hasOwn(policy,k))policy[k]=['cost','tol'].includes(k)?+v:v
    else neuro.change(k,v)
    render(keep?k:'')
  }
  function click(k,arg){
    d.message=''
    if(k==='report'){
      const s=get()
      return save('Pulse-6.0.html',htmlReport(d,s,stats,events.filter(v=>!filter||v.label===filter)),'text/html;charset=utf-8')
    }
    if(['secondary','ibiFile','eventsFile','brainFile','brainMarkers','extraECG'].includes(k))return openFile(k)
    if(k==='desk'){
      tab=arg
      if(tab==='edit'&&ready())pan=Math.max(0,d.m.beats[d.beat].peakStart-duration*.35)
      if(d.mode!=='analysis')return go('analysis')
    }
    else if(k==='segment')nearest(+arg+5)
    else if(k==='zoom'){
      const before=extent().at
      duration=+arg;pan=Math.max(0,before-duration*pointer)
    }
    else if(k==='tool')tool=arg
    else if(k==='undo')index=Math.max(0,index-1)
    else if(k==='redo')index=Math.min(stack.length-1,index+1)
    else if(k==='resetEdits')index=0
    else if(k==='audit')return save('review.json',{version:'6.0',id:d.r.id,fs:d.r.fs,origin_s:d.r.origin||0,approx:!!d.r.approx,source:d.r.attribution,units:'sample index',review:get(),pairs:stats.pairs})
    else if(k==='ibiOut')return csv('intervals.csv',['ibi_ms',...stats.dynamics.intervals].join('\r\n'))
    else if(k==='demoIbi'){series=intervalDemo();seriesType='demo'}
    else if(k==='useEdits')series=null
    else if(k==='preset'){
      if(!d.exp.steps.length)d.exp.text=presets()[arg]
    }
    else if(k==='planCSV')return csv('protocol.csv',annotationCSV(d.exp.marks.map(v=>({time:v.plan_s,label:v.label}))))
    else if(k==='takeMarkers'){
      events=d.exp.marks.filter(v=>v.take===d.take&&v.video_s!=null).map(v=>({time:v.video_s-(d.r.origin||0),label:v.label})).filter(v=>v.time>=0&&v.time<=d.r.x.length/d.r.fs)
      filter=''
    }
    else if(k==='eventsOut')return csv('events.csv',annotationCSV(events))
    else if(k==='responseJSON')return save('responses.json',{source:d.r.id,label:filter,trials:summary})
    else if(k==='popEvent'){events.pop();filter=''}
    else if(k==='addMarker'){
      const a=$('p6-eventTime'),label=$('pcTag').value.trim()
      if(!a.value||!Number.isFinite(+a.value)||+a.value<0||+a.value>d.r.x.length/d.r.fs||!label||events.length>=5000)throw Error('events')
      events.push({time:+a.value,label});filter=''
    }
    else if(k==='up'||k==='down')sort(arg,order.indexOf(arg)+(k==='up'?-1:1))
    else if(k==='show'){
      if(!order.includes(arg))order.push(arg)
      else if(order.length>1)order=order.filter(s=>s!==arg)
    }
    else if(k==='favorite'){
      try{localStorage.setItem(layoutKey,JSON.stringify({order,duration}));d.message=t('已儲存圖表偏好','Layout saved')}catch{throw Error('storage')}
    }
    else if(k==='restore'){
      try{
        const s=JSON.parse(localStorage.getItem(layoutKey))
        if(!s){d.message=t('尚未儲存圖表偏好','No saved layout yet');return render()}
        if(!Array.isArray(s.order)||!s.order.length||s.order.some(x=>typeof x!=='string'||!Object.hasOwn(tracks(),x))||![3,6,12,24].includes(s.duration))throw Error('invalid')
        order=[...new Set(s.order)];duration=s.duration
      }catch{throw Error('storage')}
    }
    else if(k==='control')control=arg
    else if(k==='policyJSON')return save('threshold.json',{source:'BUT PPG 2.0.0 · CC BY 4.0 · doi:10.13026/tn53-8153',policy,summary:decision(policy)})
    else if(k==='resetPolicy')policy=config()
    else if(k==='cohortJSON')return save('devices.json',{...groups(d.runs),split:deviceSplit(d.runs,hold)})
    else if(k==='manifest')return download(new Blob(['record,subject,device,offset_s\r\nA01,S01,phone_1,0\r\nB01,S01,phone_2,0'],{type:'text/csv'}),'manifest.csv')
    else neuro.click(k)
    render()
  }
  return {reset,build,wire,click,change}
}
