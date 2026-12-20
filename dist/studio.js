import {words,fmt,safe,exportFigure} from './studio-plots.js'
import {btn,bar,opt,note,beatView,evidenceView} from './studio-view.js'
import {modelView,historyView,memoryRow} from './studio-models.js'
import {reviewMap,mapMarkup,paintMap,pickZone} from './studio-map.js'
import {newExperiment,elapsed,toggleTimer,clockText,stamp,experimentView,pairingView} from './studio-experiment.js'
import {matchFiles,alignClock,auditWave,auditMovie,runFile,pairedCSV,pooled} from './studio-protocol.js'
import {beatData} from './studio-math.js'
import {study,readHistory} from './study.js'
import {example,examples,parseRecording,cameraInput} from './atlas.js'
import {referenceExample} from './verification.js'
import {download,loadVideo,release,scan} from './media.js'
import {clamp,analyze} from './rppg.js'

import {fieldPanel} from './palm-area.js'
import {manifest} from './palm-policy.js'
import {createTrialLab} from './trial-lab.js'
import {createDesk} from './palm-desk.js'
import {action} from './palm-plots.js'

export const studioRoutes=['explore','analysis','research','records']
const t=words,el=id=>document.getElementById(id)
const key='palmpulse.methods.v1'
const save=(file,body,type='application/json')=>download(new Blob([type==='application/json'?JSON.stringify(body,null,2):body],{type}),file==='manifest.csv'?file:'PalmPulse-'+file)
const names=()=>t(['量測','探索','分析','研究','我的紀錄'],['Measure','Explore','Analyze','Research','Records'])
const sections=()=>[['models',t('AI 模型','Models')],['trial',t('7.0 比較','7.0 Trials')],['validation',t('公開驗證','Benchmarks')],['pair',t('同步驗證','Pair')],['experiment',t('實驗流程','Protocol')],['batch',t('批次比較','Batch')],['policy',t('門檻試算','Threshold lab')],['link',t('腦心連動','NeuroAtlas')]]
const percent=(node,event)=>{
  const rect=node.getBoundingClientRect()
  return [clamp((event.clientX-rect.left)/rect.width,0,1),clamp((event.clientY-rect.top)/rect.height,0,1)]
}
function sourceNames(api,d){
  return [...(!api.video().demo?[['video',t('目前影片','Current video')]]:[]),
    ...(api.finger()?[['finger',t('目前指尖','Current finger')]]:[]),
    ...(d.imported?[['import',t('匯入波形','Local signal')]]:[]),
    ...examples.map(id=>[id,id.startsWith('BIDMC')||id.startsWith('BUT')?id:t('模擬 · ','Demo · ')+id])]
}
function sourceBar(api,d){
  const r=d.r
  const desc=r?.x?fmt(r.x.length/r.fs)+' s · '+fmt(r.fs)+' Hz · '+(d.stats?fmt(d.m.bpm)+' BPM':t('未採用','Withheld')):''
  const movie=r.id==='video',source=movie?t('影像區域平均 G','Video · regional mean G'):r.attribution?(r.kind==='bidmc'?'PhysioNet · BIDMC · ODC-By 1.0':'BUT PPG · CC BY 4.0'):(r.synthetic||examples.includes(r.id))?t('模擬','Simulated'):t('本機','On device')
  return `<div class="ps-source"><label>${t('訊號','Signal')} <select id="psSignal">${opt(sourceNames(api,d),r.id)}</select></label>${btn('import',t('匯入 CSV / JSON','Import CSV / JSON'))}<span>${source} · ${desc}</span></div>`+
    (r.excerpt?note(t('逐拍分析採用通過檢查的局部一分鐘。時間相對片段起點，原片起點為 ','Beat analysis uses a one-minute excerpt, with times relative to its start in the original video at ')+fmt(r.origin,2)+' s'):'')+
    (r.reason||!d.stats?note(t('訊號或時間戳不符合逐拍分析條件。可改用其他訊號，或在探索中查看影片分區。','Signal or timing unsuitable for beat analysis. Select another signal or inspect the video in Explore.')):'')+
    (movie&&d.mode==='research'&&d.study==='pair'?note(t('同步驗證使用完整影片的原始 POS 估計。','Pairing uses the original full-video POS estimator.')):'')
}
export function makeStudio(api){
  const root=el('studioPage'),params=new URLSearchParams(location.search)
  let map=null,area=null,raf=0,watch=null,version=0,clock=0
  const d={mode:'pulse',advanced:true,study:'models',beat:0,chart:'carpet',layout:'pca',yaw:-18,tilt:35,
    cut:14,ref:'target',side:'na',device:'phone_1',condition:'rest',days:30,filter:'all',saved:0,
    exp:newExperiment(),Offset:'0',Optical:'',Reference:'',BatchOffset:'0',take:null,reference:null,
    pair:null,runs:[],progress:'',message:'',task:null}
  const view=params.get('view')
  if(sections().some(([name])=>name===view))d.study=view
  if(['carpet','waterfall','shape','river','orbit','matrix'].includes(view))d.chart=view
  const tabs=['psMeasure','goExplore','goAnalysis','goResearch','goRecords']
  const modes=['pulse',...studioRoutes]
  const go=mode=>{api.change(mode);window.scrollTo(0,0)}
  const trial=createTrialLab(d,render,go,save,api)
  const desk=createDesk(d,render,go,nearest,save,message,view)
  const visible=()=>studioRoutes.includes(d.mode)
  function assign(r,network=null){
    ++version;desk.reset();trial.reset()
    if(r.id==='import')d.imported=r
    d.r=r;d.s=r.reason?null:study(r);d.m=d.s?.m;d.stats=beatData(r,d.m)
    Object.assign(d,{beat:0,ai:null,network,saved:0,confirm:false,reference:null,pair:null,Offset:'0',Optical:'',Reference:'',message:''})
  }
  function input(id,focus=api.pos()){
    if(id==='import')return d.imported
    if(id==='video'||id==='finger'){
      const x=id==='video'?api.video():api.finger()
      if(id==='video'&&x.bpm&&x.duration>120&&!x.offline){
        // Recheck the full minute around the cursor before studying its shape.
        const t=clamp(Math.floor(focus/10)*10-30,0,x.duration-60)
        const frames=x.frames.filter(f=>f.time>=t&&f.time<t+60)
        const minute=analyze(frames,60,false)
        return {...cameraInput(minute,true),id,origin:frames[0]?.time??t,excerpt:true}
      }
      return {...cameraInput(x,id==='video'),id,origin:id==='video'?x.frames?.[0]?.time||0:0}
    }
    return example(examples.includes(id)?id:'BIDMC01')
  }
  function choose(id,focus=api.pos()){
    assign(input(id,focus))
    if(id==='video')nearest(focus-(d.r.origin||0))
  }
  function nearest(seconds){
    if(!d.stats)return
    const dist=i=>Math.abs(d.m.beats[i].start-seconds)
    d.beat=d.m.beats.reduce((k,_,i)=>dist(i)<dist(k)?i:k,0)
  }
  function stopAnimation(){
    cancelAnimationFrame(raf)
    if(map)map.play=false
  }
  function drawMap(){
    if(d.mode!=='explore'||!map||!map.items.length)return
    const v=map.source
    if(!map.r.simulation&&Math.abs(v.currentTime-map.moment)>.025)v.currentTime=map.moment
    paintMap(map)
    if(map.play&&map.phase){
      const start=performance.now(),rate=map.items[map.index].score.bpm
      const draw=now=>{
        if(!map?.play||document.hidden||d.mode!=='explore')return
        paintMap(map,(now-start)*rate*Math.PI/120000)
        raf=requestAnimationFrame(draw)
      }
      raf=requestAnimationFrame(draw)
    }
  }
  function initMap(){
    if(map)return
    map=reviewMap(api.video(),api.palm,api.source())
    area=map?fieldPanel(map,render,stopAnimation):null
    if(!map||map.r.simulation||!map.items.length)return
    const k=clamp(Math.floor(api.pos()/10),0,map.items.length-1)
    map.index=k;map.moment=clamp(api.pos(),10*k,10*k+9.95)
    watch=()=>{if(d.mode==='explore'&&map){paintMap(map);area?.mark()}}
    map.source.addEventListener('seeked',watch)
  }
  function render(keep=''){
    if(!visible())return
    cancelAnimationFrame(raf)
    area?.pause()
    if(!d.r)choose(params.get('sample'))
    const title=names()[modes.indexOf(d.mode)]
    document.title='PalmPulse · '+title
    const research=d.mode==='research'
    const signal=d.mode==='analysis'||d.mode==='records'||research&&['pair','models','link'].includes(d.study)
    let content
    if(d.mode==='explore'){
      initMap()
      content=mapMarkup(map,d.advanced)+(map&&!map.r.simulation?'<div class="ps-switch">'+btn('videoAnalysis',t('分析本片','Analyze clip'))+btn('videoPair',t('配對參考','Pair reference'))+'</div>':'')
      if(area)content+='<div id="pcArea">'+area.build()+'</div>'
    }else if(d.mode==='analysis'){
      content=beatView(d)+'<div class="ps-switch">'+btn('models',t('AI 模型','Models'))+btn('methods',t('其他方法','Other methods'))+btn('records',t('個人基準','Baseline'))+'</div>'
    }else if(research){
      content=d.study==='trial'?trial.build():d.study==='validation'?evidenceView(d):d.study==='models'?modelView(d):d.study==='experiment'?experimentView(d):['batch','pair'].includes(d.study)?pairingView(d,d.study==='batch'):''
    }else content=historyView(d)
    if(d.mode!=='explore')content='<div id="pcDesk">'+desk.build(content)+'</div>'
    const markup=`<div class="ps-title"><h1>${title}<small>7.0</small></h1><div>${signal&&d.stats?btn('json','JSON'):''}${signal&&d.stats?action('report',t('雙語報告','Bilingual report')):''}${btn('print',t('列印 / PDF','Print / PDF'))}</div></div>
      ${trial.banner()}${research?bar(sections(),d.study,'study'):''}${signal?sourceBar(api,d):''}
      <output id="psMsg" role="status">${safe(d.message)}</output>${content}
      <p class="ps-note ps-bottom">${t('研究與教學用途。運算在本機完成，請勿作為醫療判斷依據。','For research and education. Processed on this device. Not for medical decisions.')}</p>`
    const staging=document.createElement('template')
    staging.innerHTML=markup
    const next=staging.content
    for(const section of next.querySelectorAll('.ps-card')){
      if(section.querySelector('svg.pp5-plot'))section.querySelector('h2')?.insertAdjacentHTML('beforeend',btn('svg','SVG',false,'class="ps-svg"'))
    }
    for(const range of next.querySelectorAll('input[type=range]'))progressBar(range)
    if(keep&&el(keep)&&next.querySelector('#'+keep)){
      // Keep the focused control and all its parents attached for native dragging.
      let node=el(keep),fresh=next.querySelector('#'+keep)
      while(node!==root){
        const parent=node.parentNode,sibling=fresh.parentNode
        while(node.previousSibling)node.previousSibling.remove()
        while(node.nextSibling)node.nextSibling.remove()
        while(fresh.previousSibling)parent.prepend(fresh.previousSibling)
        while(fresh.nextSibling)parent.append(fresh.nextSibling)
        node=parent;fresh=sibling
      }
    }else root.replaceChildren(next)
    if(d.mode==='explore'){drawMap();area?.wire()}
    else desk.wire()
    if(keep&&el(keep)?.type==='range')el(keep).focus({preventScroll:true})
  }
  function open(mode){
    if(d.mode!==mode){stopAnimation();area?.pause();d.confirm=false;d.message='';d.reset=false;d.task?.abort()}
    d.mode=mode
    root.hidden=el('studioHelp').hidden=!visible()
    document.body.toggleAttribute('data-studio',visible())
    tabs.forEach((id,i)=>el(id).setAttribute('aria-pressed',String(i===(visible()?modes.indexOf(mode):0))))
    if(visible())render()
  }
  function level(full){
    d.advanced=full
    document.body.toggleAttribute('data-simple',!full)
    el('psSimple').setAttribute('aria-pressed',String(!full))
    el('psAdvanced').setAttribute('aria-pressed',String(full))
    render()
  }
  tabs.forEach((id,i)=>el(id).onclick=()=>go(modes[i]))
  el('psFromPulse').onclick=()=>go('explore')
  el('psFromFinger').onclick=()=>{choose('finger');go('analysis')}
  el('psFromMethods').onclick=()=>{
    const r=api.methods.currentRecord()
    if(r){assign(r,api.methods.network());go('analysis')}
  }
  el('psSimple').onclick=()=>level(false);el('psAdvanced').onclick=()=>level(true)
  el('psMark').onclick=()=>{
    const v=stamp(d.exp,d.exp.label)
    el('psMark').textContent=t('標記事件','Mark event')+' · '+v.label+' '+fmt(v.video_s,2)+' s'
  }
  function refreshClock(){
    const e=d.exp
    if(e.at!==null&&elapsed(e)>=e.steps.at(-1).end){
      e.elapsed=e.steps.at(-1).end;e.at=null;clearInterval(clock)
      if(d.mode==='research'&&d.study==='experiment')render()
    }
    if(el('psClock'))el('psClock').textContent=clockText(e)
  }
  function message(e){
    const reason=e?.message||''
    const options={manifest:t('請核對 manifest.csv 的欄名、檔名、代碼與偏移量。','Check the manifest header, codes, file stems and offsets.'),
      range:t('請選有效區段，峰與峰需至少相距 250 ms。','Select a valid region. Peaks must be 250 ms apart.'),
      plan:t('請檢查流程的名稱、秒數與總長。','Check stage names, seconds and duration.'),
      storage:t('無法讀寫本機紀錄。請查看瀏覽器設定。','Local storage unavailable. Check browser settings.'),
      match:t('最多 40 份，參考檔案需有同名量測檔。','Up to 40 recordings. Match reference file names.'),
      duplicate:t('請移除重複的檔名。','Remove duplicate file names.'),
      drift:t('第二事件時間須成對，比例需在 0.95–1.05。','Use both second-event times and a scale of 0.95–1.05.'),
      timing:t('時間戳不足以同步比較。','Timing is insufficient for pairing.'),
      overlap:t('兩個訊號沒有重疊。請確認偏移量。','No overlap. Check your offset.')}
    d.message=options[reason]||t('未能處理，請檢查檔案、訊號品質與同步參數。','Could not process. Check format, signal quality and timing.')
    render()
  }
function pair(){
    d.pair=null
    if(!d.reference||!d.Offset.trim())throw Error('offset')
    const args=alignClock(d.reference.text,+d.Offset,d.Optical===''?null:+d.Optical,d.Reference===''?null:+d.Reference)
    const run=d.r.id==='video'?auditMovie(api.video(),args.text,args.offset):auditWave(d.r,args.text,args.offset)
    d.pair={...run,id:d.r.id,offset:+d.Offset,scale:args.scale,reference:d.reference.name}
  }
  async function processBatch(list){
    const meta=list.filter(f=>f.name.toLowerCase()==='manifest.csv')
    if(meta.length>1||meta[0]?.size>40000)throw Error('manifest')
    const codes=meta.length?manifest(await meta[0].text()):null
    const items=matchFiles(list.filter(f=>f!==meta[0])),target=api.target(),offset=+d.BatchOffset
    if(codes&&(codes.size!==items.length||items.some(v=>!codes.has(v.id))))throw Error('manifest')
    if(!d.BatchOffset.trim()||Math.abs(offset)>3600||!Number.isFinite(offset))throw Error('offset')
    if(d.task)return
    trial.reset();d.runs=[];d.task=new AbortController()
    const {signal}=d.task
    const progress=value=>{d.progress=value;if(el('psProgress'))el('psProgress').textContent=value}
    try{
      for(const item of items){
        if(signal.aborted)break
        const status=(d.runs.length+1)+' / '+items.length+' · '+item.file.name
        progress(status);render()
        const spec=codes?.get(item.id),lag=spec?.offset??offset
        let r
        try{
          r=await runFile(item,signal,target,lag,(pos,total)=>progress(status+' · '+fmt(100*pos/total,0)+'%'),{loadVideo,release,scan})
        }catch(e){
          if(signal.aborted)break
          const status=/^[a-z_]{1,28}$/.test(e.message)?e.message:'error'
          r={status,windows:[],source:'—'}
        }
        if(!signal.aborted)d.runs.push({...r,id:item.id,offset:lag,...spec})
        await new Promise(resolve=>setTimeout(resolve,0))
      }
      progress((signal.aborted?t('已停止','Stopped'):t('已完成','Complete'))+' · '+d.runs.length+' / '+items.length)
    }finally{d.task=null;render()}
  }
  function files(action,dropped=null){
    const batch=action==='batchFiles',file=document.createElement('input'),token=version
    file.type='file';file.multiple=batch;file.accept=batch?'.mp4,.mov,.webm,.m4v,.csv,.json':action==='refFile'?'.csv':'.csv,.json'
    file.onchange=async()=>{
      const list=dropped||file.files,input=list[0]
      if(!input)return
      try{
        if(batch)return await processBatch([...list])
        if(input.size>12e6)throw Error('size')
        const text=(await input.text()).replace(/^\uFEFF/,'')
        if(version!==token)return
        if(action==='refFile'){d.reference={name:input.name,text};pair()}
        else{
          const r=parseRecording(text)
          if(r.reason)throw Error(r.reason)
          assign(r)
        }
        render()
      }catch(e){message(e)}
    }
    if(dropped)file.onchange()
    else file.click()
  }
  function history(action){
    try{
      const rows=readHistory(localStorage)
      if(action==='save'){
        const entry=memoryRow(d)
        if(!entry||d.saved)return
        localStorage.setItem(key,JSON.stringify([...rows,entry].slice(-100)))
        d.saved=entry.when
      }else if(action==='backup')save('history.json',rows)
      else if(d.confirm){localStorage.removeItem(key);d.confirm=false;d.saved=0}
      else d.confirm=true
    }catch{throw Error('storage')}
  }
  function execute(button){
    const [action,arg]=button.dataset.do.split(':')
    const e=d.exp
    if(action!=='clear')d.confirm=false
    if(action!=='resetPlan')d.reset=false
    d.message=''
    trial.observe(button.dataset.do)
    if(action==='vload'){
      d.study='batch';render()
      return files('batchFiles')
    }
    if(action==='vsrc'||action==='vview'||action==='vstate'||action==='vjson'||action==='vtemplate'||action==='vcsv'||action==='journal'){
      if(d.study!=='trial'&&action==='vsrc')d.task?.abort()
      return trial.click(action,arg)
    }
    if(action==='study'){
      if(d.study!==arg)d.task?.abort()
      if(d.study==='trial'&&arg==='pair'&&!api.video().demo&&d.r.id!=='video')choose('video')
      d.study=arg
    }
    else if(action==='models'){d.study='models';return go('research')}
    else if(action==='ref')d.ref=arg
    else if(action==='chart')d.chart=arg
    else if(action==='projection')d.layout=arg
    else if(action==='beat')d.beat=+arg
    else if(action==='prev'||action==='next')d.beat=clamp(d.beat+(action==='prev'?-1:1),0,d.m.beats.length-1)
    else if(action==='second')nearest(+arg+.5)
    else if(action==='worst')d.beat=d.stats.auto().worst
    else if(action==='zone')map.zone=+arg
    else if(action==='part'){stopAnimation();map.index=+arg;map.moment=10*map.index+5}
    else if(action==='animate')map.play=!map.play
    else if(action==='videoAnalysis'||action==='videoPair'){
      const moment=map.moment
      if(d.r.id!=='video'||d.r.excerpt)choose('video',moment)
      nearest(moment-(d.r.origin||0))
      if(action==='videoPair')d.study='pair'
      return go(action==='videoPair'?'research':'analysis')
    }else if(action==='explore'||action==='records')return go(action)
    else if(action==='jump'||action==='frame'||action==='marker'){
      const pos=action==='frame'?map.moment:action==='jump'?d.m.beats[d.beat].start+(d.r.origin||0):+arg
      go('pulse');api.seek(pos);return
    }else if(action==='camera'||action==='movie'){go('pulse');el(action==='camera'?'camera':'upload').click();return}
    else if(action==='methods'||action==='papagei'){
      go('methods')
      if(api.methods.currentRecord()!==d.r){
        if(d.r.id==='import'||d.r.excerpt)api.methods.useRecord(d.r)
        else api.methods.showExample(d.r.id)
      }
      api.methods.select(action==='papagei'?'foundation':'shape')
      return
    }else if(action==='days')d.days=+arg
    else if(['save','backup','clear'].includes(action))history(action)
    else if(action==='timer'){
      toggleTimer(e);clearInterval(clock)
      if(e.at!==null)clock=setInterval(refreshClock,150)
    }else if(action==='stamp')stamp(e,e.label)
    else if(action==='events')return save('events.json',{stages:e.steps,marks:e.marks,duration_s:elapsed(e)})
    else if(action==='resetPlan'){
      if(!d.reset)d.reset=true
      else{clearInterval(clock);d.exp={...newExperiment(),text:e.text};d.reset=false;d.take=null}
    }else if(['batchFiles','import','refFile'].includes(action))return files(action)
    else if(action==='cancel')d.task?.abort()
    else if(action==='again')pair()
    else if(action==='exampleRef'){
      const ex=referenceExample(d.r)
      d.reference={name:d.r.id+' · '+ex.kind,text:ex.csv}
      pair()
    }else if(action==='pairCSV'||action==='pairJSON'){
      const runs=d.study==='batch'?d.runs:[d.pair]
      if(action==='pairCSV')return save('pairs.csv',pairedCSV(runs),'text/csv;charset=utf-8')
      return save('pairs.json',{runs,summary:pooled(runs)})
    }else if(action==='svg'){
      const node=button.closest('.ps-card'),svg=node.querySelector('svg.pp5-plot')
      const title=node.querySelector('h2').firstChild.textContent
      const v=d.mode==='explore'?(map.r.simulation?'Demo ':'Video ')+fmt(map.moment,2)+' s · ROI '+(map.zone+1):
        d.mode==='research'&&d.study==='validation'?'BUT · '+d.ref:d.mode==='research'&&d.study==='batch'?'Batch':d.r.id
      const axes=[...node.querySelectorAll('.ps-row')].map(x=>x.innerText.replace(/\s+/g,' ')).join(' · ')
      return save('figure.svg',exportFigure(svg,title,v+' · '+axes),'image/svg+xml')
    }else if(action==='json'){
      const {r,stats:s,m}=d
      return save('analysis.json',{version:'7.0',id:r.id,kind:r.kind,source:r.attribution||null,fs:r.fs,origin_s:r.origin||0,approx:!!r.approx,bpm:m.bpm,
        beat_index:d.beat,beats:m.beats.map(b=>({ordinal:b.ordinal,start_s:b.start,duration_ms:b.ms,shape:Array.from(b.shape)})),
        pca:s.coord,umap:d.layout==='umap'?s.umap():null,harmonics_pct:s.power,
        autoencoder:d.ai?s.auto():null,models:d.ai||null})
    }else if(action==='print')return window.print()
    render()
  }
  root.onclick=event=>{
    const b6=event.target.closest('[data-six]')
    if(b6){
      trial.observe(b6.dataset.six)
      try{const args=b6.dataset.six.split(':');if(b6.closest('#pcArea'))area.click(...args);else desk.click(...args)}
      catch(e){message(e)}
      return
    }
    const button=event.target.closest('[data-do]')
    if(button){try{execute(button)}catch(e){message(e);console.warn('PalmPulse',e.message)}return}
    const node=event.target.closest('#psSeekPlot,#psHand,#psMapPlot,#psFigure')
    if(!node)return
    const [x,y]=percent(node,event)
    if(node.id==='psHand'){
      const i=pickZone(map,x,y)
      if(i<0)return
      map.zone=i
    }else if(node.id==='psMapPlot')map.moment=10*map.index+clamp((480*x-7)/466*10,0,9.95)
    else if(node.id==='psSeekPlot')nearest(clamp((480*x-7)/466,0,1)*d.r.x.length/d.r.fs)
    else if(d.chart==='shape'&&d.targets?.length){
      const dist=v=>Math.hypot(x-v.x,(y-v.y)*245/480)
      d.beat=d.targets.reduce((a,b)=>dist(a)<=dist(b)?a:b).j
    }else if(['matrix','carpet','river'].includes(d.chart))d.beat=Math.min(d.m.beats.length-1,Math.floor((d.chart==='river'?x:y)*d.m.beats.length))
    else return
    render()
  }
  let drag=null
  root.onpointerdown=e=>{
    if(d.chart==='waterfall'&&e.target.closest('#psFigure')){
      drag={x:e.clientX,y:e.clientY,yaw:d.yaw,tilt:d.tilt}
      root.setPointerCapture(e.pointerId)
    }
  }
  root.onpointermove=e=>{
    if(!drag)return
    d.yaw=clamp(Math.round(drag.yaw+(e.clientX-drag.x)*.24),-32,32)
    d.tilt=clamp(Math.round(drag.tilt+(drag.y-e.clientY)*.2),20,50)
    render()
  }
  root.onlostpointercapture=root.onpointerup=root.onpointercancel=()=>{drag=null}
  // Preserve the actual slider node throughout pointer drags and keyboard input.
  function progressBar(input){
    input.style.setProperty('--p',100*(input.value-input.min)/Math.max(.001,input.max-input.min)+'%')
  }
  root.oninput=e=>{
    const {id,value}=e.target
    if(id==='psPlan'){d.exp.text=value;return}
    if(id==='psLabel'){d.exp.label=value;return}
    if(id==='psDevice'){
      d.device=value;d.saved=0
      const save=root.querySelector('[data-do="save"]')
      if(save)save.disabled=!memoryRow(d)
      return
    }
    if(['psOffset','psOptical','psReference','psBatchOffset'].includes(id)){
      d[id.slice(2)]=value
      if(id!=='psBatchOffset'&&d.pair){d.pair=null;render(id)}
      return
    }
    if(id==='pcThreshold'||id==='pcPan'){desk.change(id,+value,true);return}
    const field={psBeat:'beat',psYaw:'yaw',psTilt:'tilt',psCut:'cut'}[id]
    if(field)d[field]=+value
    else if(id==='psMoment')map.moment=+value
    else return
    progressBar(e.target)
    render(id)
  }
  root.onchange=e=>{
    const {id,value}=e.target
    if(id==='v7Baseline')return trial.click('vbaseline',value)
    if(e.target.dataset.sixInput){try{desk.change(e.target.dataset.sixInput,value)}catch(e){message(e)}return}
    if(id==='psSignal')choose(value)
    else if(['psFilter','psCondition','psSide'].includes(id)){
      d[id.slice(2).toLowerCase()]=value
      if(id!=='psFilter')d.saved=0
    }else if(id==='psDevice'){render(id);return}
    else return
    render()
  }
  window.addEventListener('palmpulse-trial',()=>{trial.selectSource('public');go('research')})
  window.addEventListener('palmpulse-language',()=>render())
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden)return
    area?.pause()
    if(map?.play){stopAnimation();render()}
    d.task?.abort()
  })
  window.addEventListener('pagehide',()=>{stopAnimation();area?.pause();d.task?.abort()})
  return {open,drop(filesList){
      const list=[...filesList]
      if(!list.length)return true
      if(list.length>1||d.mode==='research'&&d.study==='batch'){
        d.study='batch';go('research');files('batchFiles',list);return true
      }
      if(/\.ref\.csv$/i.test(list[0].name)){
        d.study='pair';go('research');files('refFile',list);return true
      }
      if(/\.(csv|json)$/i.test(list[0].name)){go('analysis');files('import',list);return true}
      go('pulse')
      return false
    },image:()=>{if(d.mode==='explore')render()},
    newVideo(){
      trial.reset();stopAnimation()
      if(watch)map.source.removeEventListener('seeked',watch)
      area?.pause();area=map=watch=null;d.take=null
      if(!api.video().demo||d.r?.id==='video')choose(api.video().demo?'BIDMC01':'video')
      if(visible())render()
    },
    fingerChanged(r){
      if(r||d.r?.id==='finger')choose(r?'finger':'BIDMC01')
      if(visible())render()
    },
    recordStart(){
      const e=d.exp
      e.take++;e.recordAt=performance.now()
      if(e.steps.length||e.marks.length)stamp(e,'START',e.recordAt)
      el('psMark').hidden=false;el('psMark').textContent=t('標記事件','Mark event')
    },
    recordStop(){
      const e=d.exp
      if(e.recordAt!==null&&e.marks.some(v=>v.take===e.take))stamp(e,'STOP')
      e.recordAt=null;el('psMark').hidden=true
    },
    attachTake(ok){d.take=ok?d.exp.take:null}
  }
}
