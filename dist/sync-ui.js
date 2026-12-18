import {contactGroups,contactSync,quadrantNote} from './contact-study.js'
import {colorCanvas,bestColor} from './contact-color.js'
import {localize,translate} from './i18n.js'
import {$,canvas} from './visuals.js'
import {icon} from './icons.js'
import {loadVideo,release,download,once} from './media.js'
import {syncStudy,syncRanges,syncDemo,syncCSV,orient} from './sync.js'
import {syncEditor} from './sync-editor.js'
import {drawBoxes,drawPlot,showMetrics,schematic} from './sync-view.js'
import {scanGroups,streamGroups,rollingGroups} from './sync-media.js'

const sources={fingertip:'指尖四區',simulation:'合成示範',video:'本機影片',camera:'相機取樣'}
export function syncUI(getClip){
  const editor=syncEditor(),slider=$('syncPos'),range=$('syncRange'),base=$('syncBase')
  const plot=$('syncPlot'),still=$('syncStill'),actions=$('syncActions')
  let current=null,study=null,view=null,stack=false,session=null,facing='user'
  const span=()=>+$('syncSpan').value
  function message(text=''){
    $('syncMessage').textContent=text;$('syncMessage').hidden=!text
  }
  function redraw(cursor){
    if($('syncPage').hidden||!view)return
    slider.style.setProperty('--p',100*slider.valueAsNumber/(Number(slider.max)||1)+'%')
    const from=view.start+slider.valueAsNumber
    $('syncSeconds').textContent=from.toFixed(2)+' – '+Math.min(view.end,from+span()).toFixed(2)+' s'
    drawPlot(view,stack,slider.valueAsNumber,span(),cursor)
  }
  function shown(){
    if(!study)return
    view=orient(study,base.value)
    showMetrics(view);redraw()
  }
  function bounds(reset){
    const max=Math.max(0,study.end-study.start-span())
    slider.max=max;slider.disabled=max===0
    if(reset)slider.value=current.source==='camera'?max:Math.max(0,max*.36)
    else if(+slider.value>max)slider.value=max
  }
  function measure(){
    const interval=current.ranges[+range.value||0]
    const data=current.groups.map(g=>g.slice(interval.lo,interval.hi))
    study=current.source==='fingertip'?contactSync(data,current.channel,current.estimated):syncStudy(data,current.source,current.estimated)
    study.sampling=current.sampling||(current.source==='camera'?(current.estimated?'playback':'callback'):'generated')
    bounds(true);shown()
  }
  base.onchange=shown;range.onchange=measure
  $('syncSpan').onchange=()=>{bounds(false);redraw()}
  slider.oninput=()=>redraw()
  plot.onpointermove=e=>redraw(e.clientX-plot.getBoundingClientRect().left)
  plot.onpointerleave=()=>redraw()
  window.addEventListener('palmpulse-language',()=>redraw())
  new ResizeObserver(()=>redraw()).observe(plot)
  for(const name of ['syncOverlay','syncStack'])$(name).onclick=()=>{
    stack=name==='syncStack'
    $('syncOverlay').setAttribute('aria-pressed',String(!stack))
    $('syncStack').setAttribute('aria-pressed',String(stack))
    redraw()
  }
  function header(){
    $('syncSetup').hidden=!session||session.showing
    $('syncResults').hidden=!$('syncSetup').hidden
    actions.hidden=!$('syncSetup').hidden
    const running=session?.showing
    $('syncReset').hidden=running||current?.source==='simulation'
    $('syncReuse').hidden=running||!getClip()
    $('syncUpload').hidden=!!running
    $('syncCamera').innerHTML=running?icon('pause')+'停止取樣':icon('video')+'即時相機'
    $('syncSource').textContent=session?(session.showing?'即時 · 近 12 秒':session.camera?'相機預覽':'本機影片'):sources[current?.source]||'合成示範'
    $('syncEdit').hidden=!current?.file&&!running
  }
  function install(data){
    const continuing=data.source==='camera'&&session?.showing
    current=data
    if(data.source!=='fingertip')message()
    const demo=data.source==='simulation',camera=data.source==='camera'
    current.ranges=syncRanges(data.groups)
    if(camera)current.ranges.length=1
    if(!continuing){
      base.replaceChildren()
      data.groups.forEach((g,i)=>base.append(new Option('ABCD'[i]+' · '+g[0].target.label,'ABCD'[i])))
      range.replaceChildren()
      current.ranges.forEach((w,i)=>range.append(new Option(i?w.start.toFixed(1)+' – '+w.end.toFixed(1)+' s':camera?'近 12 秒':data.source==='fingertip'?'全段':'全片',i)))
      range.disabled=camera
    }
    if(camera)session.showing=true
    $('syncPairTitle').textContent=data.source==='fingertip'?'指尖分區比較':'部位間比較'
    $('syncArt').hidden=!demo
    still.hidden=demo
    $('syncMapTitle').textContent=data.source==='fingertip'?'指尖四區':demo?'取樣位置示意':camera?'相機取樣影格':'影片取樣位置'
    if(!demo)drawBoxes(still,data.frame,data.groups.map(g=>g[0].target))
    else still.width=1
    // Retain only the rendered preview, not a second full-size frame.
    delete current.frame
    header();measure()
  }
  function demo(){
    dispose();message()
    install({source:'simulation',groups:syncDemo(),estimated:false})
  }
  function dispose(){
    const prev=session
    session=null
    if(prev){
      prev.abort.abort();prev.stop?.()
      clearInterval(prev.timer);clearInterval(prev.preview)
      if(prev.stream)prev.stream.getTracks().forEach(t=>t.stop())
      if(prev.video)release(prev.video)
      editor.close()
    }
    header()
  }
  function fail(job,err){
    if(job!==session)return
    dispose();message(err.message||'無法分析。請改用 MP4 影片。')
  }
  function busy(text,value){
    $('syncEditor').hidden=true;$('syncProgress').hidden=false
    $('syncStage').textContent=text
    if(value==null)$('syncPercent').removeAttribute('value')
    else $('syncPercent').value=value
  }
  function edit(job,targets){
    if(job!==session)return
    const v=job.video
    $('syncEditor').hidden=false;$('syncProgress').hidden=true
    $('syncRun').textContent=job.camera?'開始即時比較':'開始同步分析'
    $('syncFlip').hidden=!job.camera
    editor.open(v,targets)
    if(job.camera)job.preview=setInterval(editor.redraw,125)
    header()
  }
  async function prepare(file,camera=false,targets=null,duration=0){
    if(!file&&!camera)return
    dispose();message()
    const job=session={camera,file,abort:new AbortController(),showing:false}
    header();busy(camera?'正在開啟相機…':'正在讀取影片…')
    const signal=job.abort.signal
    try{
      if(camera){
        if(!navigator.mediaDevices?.getUserMedia)throw Error('目前無法開啟相機，請先拍攝再匯入影片。')
        const stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:facing},frameRate:{ideal:30},width:{ideal:1280},height:{ideal:720}}})
        if(job!==session){stream.getTracks().forEach(t=>t.stop());return}
        job.stream=stream
        const v=job.video=document.createElement('video')
        v.muted=v.playsInline=true;v.srcObject=stream
        stream.getVideoTracks()[0].onended=()=>fail(job,Error('相機連線中斷。'))
        await v.play()
        if(v.readyState<2)await once(v,'loadeddata',signal)
      }else{
        const info=await loadVideo(file,signal,duration)
        if(job!==session){release(info.video);return}
        Object.assign(job,info)
        // The first presentation timestamp can be later than video time 0.
        // Wait for a decoded poster inside the movie before drawing the boxes.
        const decoded=once(job.video,'seeked',signal,7000)
        job.video.currentTime=.5
        await decoded
      }
      edit(job,targets)
    }catch(err){fail(job,camera?Error('相機無法啟動。請檢查權限，或先拍攝再匯入影片。'):err)}
  }
  function live(job,targets){
    const append=rollingGroups(targets)
    let advance=performance.now()
    job.timer=setInterval(()=>{
      if(session===job&&performance.now()-advance>7000)fail(job,Error('相機影格中斷，已停止取樣。'))
    },1000)
    job.stop=streamGroups(job.video,targets,(row,t,estimated)=>{
      if(session!==job)return
      advance=performance.now()
      const {groups,span}=append(row,t)
      if(span<11.8){
        if(!job.showing)busy('正在同步取樣　'+Math.floor(span)+' / 12 秒',100*span/12)
        return
      }
      if(groups)install({groups,source:'camera',estimated,frame:job.video})
    },err=>fail(job,err))
  }
  $('syncRun').onclick=async()=>{
    const job=session
    if(!job||job.running)return
    try{
      const targets=editor.targets()
      job.running=true;clearInterval(job.preview)
      const v=job.video
      editor.close();busy('準備同步取樣…',0)
      if(job.camera){live(job,targets);return}
      const frame=canvas(1000,Math.round(v.videoHeight*1000/v.videoWidth))
      frame.getContext('2d').drawImage(v,0,0,frame.width,frame.height)
      $('syncVideo').replaceChildren(v)
      const first=once(v,'seeked',job.abort.signal,7000)
      v.currentTime=0
      await first
      if(job!==session)return
      const data=await scanGroups(v,targets,job.duration,job.abort.signal,(t,d,approx)=>{
        if(session===job)busy((approx?'逐格定位取樣':'同步讀取 '+targets.length+' 區')+'　'+t.toFixed(1)+' / '+d.toFixed(1)+' 秒',100*t/d)
      })
      if(session!==job)return
      dispose()
      install({...data,source:'video',file:job.file,duration:job.duration,frame})
      if(job.trimmed)message('已分析影片的前 6 分鐘。')
    }catch(err){
      if(!job.abort.signal.aborted)fail(job,err)
    }
  }
  $('syncEdit').onclick=()=>{
    const t=current.groups.map(g=>g[0].target)
    if(session?.showing){
      const job=session
      job.stop();clearInterval(job.timer)
      job.running=job.showing=false;edit(job,t)
    }else prepare(current.file,false,t,current.duration)
  }
  $('syncCamera').onclick=()=>session?.showing?dispose():prepare(null,true)
  $('syncFlip').onclick=()=>{facing=facing==='user'?'environment':'user';prepare(null,true)}
  $('syncCancel').onclick=dispose
  $('syncReset').onclick=demo
  $('syncReuse').onclick=()=>{
    const clip=getClip()
    if(clip)prepare(clip.file,false,null,clip.duration)
  }
  $('syncUpload').onclick=()=>{$('syncFile').value='';$('syncFile').click()}
  $('syncFile').onchange=e=>prepare(e.target.files[0])
  $('syncSave').onclick=()=>{
    if(!view)return
    const kind=$('syncFormat').value,json=kind==='json'
    const blob=new Blob([json?JSON.stringify(view,localize):'\ufeff'+syncCSV(view,kind,translate)],{type:json?'application/json':'text/csv;charset=utf-8'})
    download(blob,'PalmPulse-'+view.source+'-'+kind+'-'+Date.now()+(json?'.json':'.csv'))
  }
  schematic()
  return {
    open(record){
      if(record){
        dispose();message(quadrantNote)
        install({source:'fingertip',groups:contactGroups(record),channel:record.channel,estimated:record.approx,
          sampling:record.approx?'playback':'callback',frame:colorCanvas(bestColor(record.colors))})
      }else if(!current)demo()
      else{header();redraw()}
    },
    clearFinger(){
      if(current?.source!=='fingertip')return
      current=study=view=null;still.width=plot.width=1;message()
    },
    snapshot:()=>view,
    close:dispose,
    importVideo:file=>prepare(file),
    suspend(){
      if(!session)return
      dispose();message('已因頁面切入背景停止取樣。')
    }
  }
}
