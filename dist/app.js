import {captureHome,beginGuidance,endGuidance,recordGuidance,recordProgress,finishedTake} from './palm-capture.js'
import {makeStudio,studioRoutes} from './studio.js'
import {cameraCoach} from './coach.js'
import {clipInspector} from './clip-review.js'
import {setupLanguage,translate} from './i18n.js'
import {harmonicUI} from './harmonics-ui.js'
import {fingerUI} from './contact-ui.js'
import {ppgUI} from './ppg-ui.js'
import {syncUI} from './sync-ui.js'
import {region,sites,pixelBox} from './sites.js'
import {pickSite,siteBars} from './site-ui.js'
import {experience} from './experience.js'
import {experienceUI} from './experience-ui.js'
import {labUI} from './lab-ui.js'
import {methodUI} from './method-ui.js'
import {windowScore} from './physio.js'
import {pulseNote} from './interpret.js'
import {presenter} from './readout.js'
import {createLive} from './live.js'
import {pigmentUI} from './pigment-view.js'
import {icon} from './icons.js'
import {$,clock,demoData,renderPair,renderWave,renderMini,report,limits} from './visuals.js'
import {clamp, analyze} from './rppg.js'
import {download,csvString,loadVideo,scan,sampler,release,mimeType} from './media.js'

setupLanguage()
const updateClip=clipInspector($,t=>{pause();seek(t)},download)
const pulseCard=experienceUI($('pulseExperience'))
const explainPulse=presenter('pulseNote','pulse')
const palm=new Image(),demo=demoData()
let result=demo,source=palm,pos=12,span=8,playing=false,frame=0,last=0,zoomId='raw'
let action=null,recording=null,stream=null,camId=0,facing='environment',exporting=null,toastTimer
let lastClip=null,askForBox=false,cameraTarget
const bars=siteBars(target=>{
  if(lastClip)importClip(lastClip.file,null,target)
  else{askForBox=true;choose('file')}
})
const mime=mimeType()
const realtime=createLive({palm})
let pigmentMode=false
const colors=pigmentUI({notify:tell,palm,getFrame:()=>{
  if(result.demo||source.readyState<2||source.seeking)return null
  pair()
  return {el:$('raw'),time:clock(pos)}
}})
$('jumpExperience').onclick=()=>{
  pause()
  const target=$('pulseExperience')
  target.scrollIntoView({block:'center'})
  target.querySelector('.ex-save').focus({preventScroll:true})
}
const sync=syncUI(()=>lastClip)
$('goSync').onclick=()=>changeView('sync')
// Send one accepted contact recording to each view on first visit. A later
// explicit file, camera or demo selection belongs to that view until reloaded.
let labFinger=null
const pendingFinger=new Set()
function useFinger(mode){
  pendingFinger.add(mode)
  window.scrollTo(0,0)
  changeView(mode)
}
const finger=fingerUI(useFinger,record=>{
  pendingFinger.clear()
  studio?.fingerChanged(record)
  if(record){
    for(const mode of ['live','pigment','sync','lab','ppg','harmonics','methods'])pendingFinger.add(mode)
    setText('fingerSummary',Math.round(record.seconds)+' s · '+(record.bpm?record.bpm+' BPM · '+record.channel:'僅色彩資料'))
  }else{
    if(labFinger){labFinger=null;lab.clear()}
    harmonic.clear('fingertip');methods.clear('finger')
    colors.clearFinger();realtime.clearFinger();sync.clearFinger();ppg.clearFinger()
    setText('fingerSummary','')
  }
})
const ppg=ppgUI(()=>result,()=>sync.snapshot(),()=>{askForBox=true;choose('file')},()=>changeView('sync'),finger.snapshot)
$('tryFinger').onclick=$('goFinger').onclick=()=>{changeView('finger');window.scrollTo(0,0)}
$('fingerBack').onclick=()=>{changeView('pulse');window.scrollTo(0,0)}
const harmonic=harmonicUI(finger.snapshot,()=>result,()=>$('goFinger').click())
let preferVideo=false
function openHarmonics(record){
  preferVideo=!!record&&!record.demo&&record.source!=='fingertip'
  if(preferVideo)pendingFinger.delete('harmonics')
  if(record?.source==='fingertip')pendingFinger.add('harmonics')
  window.scrollTo(0,0)
  changeView('harmonics')
}
$('goHarmonics').onclick=()=>openHarmonics(result)
$('labHarmonics').onclick=()=>openHarmonics(labFinger||result)
$('goPpg').onclick=()=>changeView('ppg')
const lab=labUI(palm,()=>labFinger||result)
$('labFile').onclick=()=>choose('file')
$('labCamera').onclick=()=>{openBox('capture');prepareCamera()}
$('labReset').onclick=()=>{
  if(labFinger){labFinger=null;lab.clear();lab.open()}
  else $('reset').click()
}
$('goLab').onclick=()=>changeView('lab')
const methods=methodUI(finger.snapshot,()=>result,()=>$('goFinger').click())
const studio=makeStudio({palm,video:()=>result,source:()=>source,finger:finger.snapshot,methods,change:changeView,seek,pos:()=>pos,target:bars.get})
function openMethods(r){
  if(r?.source==='fingertip')pendingFinger.add('methods')
  else if(r&&!r.demo){pendingFinger.delete('methods');methods.preferVideo()}
  window.scrollTo(0,0);changeView('methods')
}
$('goMethods').onclick=()=>openMethods(result)
$('openWorkshop').onclick=()=>{
  openMethods(result)
  methods.select('quality')
}
$('fingerReview').onclick=()=>{
  useFinger('methods')
  methods.select('quality')
}
$('labMethods').onclick=()=>openMethods(labFinger||result)
$('haMethods').onclick=()=>{
  const chosen=harmonic.selection()
  if(chosen.source==='demo'){pendingFinger.delete('methods');methods.showExample('wang')}
  if(chosen.original!=null){
    pendingFinger.delete('methods');methods.loadText(chosen.original)
  }
  openMethods(chosen.source==='fingertip'?finger.snapshot():chosen.source==='video'?result:null)
}
const titles={methods:'脈波方法比較',harmonics:'王唯工諧波分析',pulse:'多部位脈波',finger:'指尖量測',sync:'同步比較',ppg:'PPG 波形比較',lab:'生醫訊號分析',live:'即時紅黑色素',pigment:'紅黑色素分析'}
const currentMode=()=>Object.hasOwn(titles,location.hash.slice(1))||studioRoutes.includes(location.hash.slice(1))?location.hash.slice(1):'pulse'
function setMode(mode){
  pause()
  const live=mode==='live'
  pigmentMode=mode==='pigment'
  if(!live)realtime.close()
  if(mode!=='sync')sync.close()
  if(mode!=='finger')finger.close()
  if(mode!=='methods')methods.pause()
  for(const id of Object.keys(titles)){
    $('go'+id[0].toUpperCase()+id.slice(1)).setAttribute('aria-pressed',String(mode===id||(mode==='finger'||mode==='harmonics'||mode==='methods')&&id==='pulse'))
    $(id+'Page').hidden=$(id+'Help').hidden=mode!==id
  }
  studio.open(mode)
  if(studioRoutes.includes(mode)){$('fingerLink').hidden=true;setText('dropText','放開以匯入資料');return}
  setText('dropText',mode==='methods'?'放開以匯入指尖 JSON 或波形 CSV':mode==='harmonics'?'放開以匯入指尖 JSON 或壓力 CSV':mode==='ppg'?'放開以匯入 PPG CSV 或影片':pigmentMode?'放開以匯入照片':'放開以匯入影片')
  document.title='PalmPulse · '+titles[mode]
  const contact=pendingFinger.delete(mode)?finger.snapshot():null
  $('fingerLink').hidden=!finger.snapshot()||mode==='finger'||mode==='pulse'
  if(mode==='ppg'){ppg.open();if(contact)ppg.showFinger()}
  else if(mode==='methods')methods.open(contact)
  else if(mode==='harmonics'){harmonic.open(contact,preferVideo);preferVideo=false}
  else if(mode==='finger')finger.draw()
  else if(mode==='sync')sync.open(contact)
  else if(mode==='lab'){if(contact)labFinger=contact;lab.open()}
  else if(live)realtime.open(contact)
  else if(pigmentMode)colors.open(contact)
  else draw()
}
function changeView(mode){
  try{history.replaceState(null,'','#'+mode)}catch{location.hash=mode}
  setMode(mode)
}
$('fingerReturn').onclick=$('goFinger').onclick
$('fingerLoad').onclick=()=>useFinger(currentMode())
$('goLive').onclick=()=>changeView('live')
$('goPigment').onclick=()=>changeView('pigment')
$('goPulse').onclick=()=>changeView('pulse')
$('photoOpen').onclick=()=>choose('photoInput')
$('photoCamera').onclick=()=>{openBox('capture');prepareCamera()}
const dialog=()=>document.querySelector('dialog[open]')
const setText=(id,value)=>{$(id).textContent=value}
function tell(message){
  setText('toast',message);$('toast').hidden=false
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,3800)
}
function paintRange(el){el.style.setProperty('--p',(el.valueAsNumber/Number(el.max))*100+'%')}
function pair(){
  if(result.demo?!palm.naturalWidth:source.readyState<2)return
  renderPair(source,result,pos,$('opacity').valueAsNumber/100)
  if($('zoom').open){
    const c=$(zoomId),big=$('large')
    if(big.width!==c.width||big.height!==c.height){big.width=c.width;big.height=c.height}
    big.getContext('2d').drawImage(c,0,0)
  }
}
function draw(){
  const time=clock(pos)
  for(const id of ['current','zoomTime'])setText(id,time)
  for(const id of ['seek','zoomSeek']){
    const el=$(id)
    el.value=pos;paintRange(el);el.setAttribute('aria-valuetext',time)
  }
  renderWave(result,pos,span);renderMini(result,pos);pair()
}
function updatePlay(){
  for(const id of ['play','zoomPlay']){
    const label=playing?'暫停':'播放'
    $(id).innerHTML=icon(playing?'pause':'play')
    $(id).setAttribute('aria-label',label);$(id).title=label+' (空白鍵)'
  }
}
function pause(){
  playing=false;cancelAnimationFrame(frame)
  if(!result.demo)source.pause()
  updatePlay()
}
function seek(t){
  pos=clamp(t,0,result.duration)
  if(!result.demo && Math.abs(source.currentTime-pos)>.0001)source.currentTime=pos
  if(playing)last=performance.now()
  draw()
}
function tick(now){
  if(!playing)return
  const next=result.demo?pos+(now-last)*Number($('speed').value)/1000:source.currentTime
  last=now;pos=clamp(next,0,result.duration)
  draw()
  if(next>=result.duration||source.ended)pause()
  else frame=requestAnimationFrame(tick)
}
async function toggle(){
  if(playing){pause();return}
  if(pos>=result.duration-.04)seek(0)
  if(!result.demo){
    source.playbackRate=Number($('speed').value)
    try{await source.play()}catch{tell('無法播放這個檔案，請嘗試其他影片。');return}
  }
  playing=true;last=performance.now();updatePlay()
  cancelAnimationFrame(frame);frame=requestAnimationFrame(tick)
}
function show(r,s){
  pause()
  if(!result.demo && source!==s)release(source)
  harmonic.clear('video');methods.clear('video')
  labFinger=null;pendingFinger.delete('lab');lab.clear();source=s;result=r;bars.show(r)
  if(r.demo)lastClip=null
  const card=experience(r,'recording')
  pulseCard(card,r.signal)
  updateClip(r)
  explainPulse({...pulseNote(r),target:r.target,experience:card})
  if(!$('labPage').hidden)lab.open()
  if(!$('ppgPage').hidden)ppg.open()
  document.body.toggleAttribute('data-demo',!!r.demo)
  $('reset').hidden=!!r.demo
  setText('source',r.demo?'手掌示範':'本機影片 · '+r.target.label)
  setText('rate',r.bpm?Math.round(r.bpm):'—')
  setText('frequency',r.bpm?(r.bpm/60).toFixed(2):'—')
  setText('fps',Number(r.fs.toFixed(1)))
  setText('grade',r.quality)
  $('quality').className=r.quality==='良好'?'':r.quality==='普通'?'fair':'weak'
  $('noMap').hidden=!!r.bpm
  $('tryFinger').hidden=!!r.bpm||!!r.demo
  $('opacity').disabled=!r.bpm
  setText('desc',!r.zones?'無可用波形':('一二三四五'[r.zones-1]+'區合成 · 相對值'))
  for(const id of ['seek','zoomSeek'])$(id).max=r.duration
  setText('duration',clock(r.duration))
  if(!r.demo){
    s.addEventListener('seeked',()=>{if(source===s)pair()})
    s.addEventListener('ended',()=>{if(source===s&&playing){pos=result.duration;draw();pause()}})
  }
  $('speed').value='1'
  $('opacity').value=80;$('opacity').dispatchEvent(new Event('input'))
  seek(r.demo?12:r.duration*.5);studio.newVideo();captureHome(r)
}
function setWindow(value){
  span=value
  for(const b of document.querySelectorAll('[data-span]'))b.setAttribute('aria-pressed',String(+b.dataset.span===value))
  renderWave(result,pos,span)
}
function openBox(id){
  if(id!=='zoom')pause()
  $(id).showModal()
}
function closeBox(box){
  if(box===$('capture'))endCamera()
  if(box===$('busy')){action?.abort();action=null}
  if(box===$('exportbox')&&exporting)finishExport(false)
  box.close()
}
for(const box of document.querySelectorAll('dialog')){
  box.addEventListener('cancel',e=>{e.preventDefault();closeBox(box)})
  box.addEventListener('click',e=>{
    if(e.target!==box)return
    const r=box.getBoundingClientRect()
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeBox(box)
  })
}
for(const el of document.querySelectorAll('[data-close]'))el.onclick=()=>closeBox(el.closest('dialog'))
$('help').onclick=()=>{finger.close();openBox('helpbox')}
$('reset').onclick=()=>{$('file').value=$('take').value='';show(demo,palm);setWindow(8)}
$('play').onclick=$('zoomPlay').onclick=toggle
$('seek').oninput=$('zoomSeek').oninput=e=>seek(e.target.valueAsNumber)
$('speed').onchange=()=>{if(!result.demo)source.playbackRate=Number($('speed').value)}
$('opacity').oninput=()=>{paintRange($('opacity'));setText('amount',$('opacity').value+'%');pair()}
for(const el of document.querySelectorAll('[data-span]'))el.onclick=()=>setWindow(+el.dataset.span)
for(const el of document.querySelectorAll('[data-zoom]'))el.onclick=()=>{
  zoomId=el.dataset.zoom==='original'?'raw':'overlay'
  setText('zoomTitle',zoomId==='raw'?'原始影像':'脈動放大')
  openBox('zoom');draw()
}
let plotDrag
function movePlot(e){
  if(!plotDrag||plotDrag.id!==e.pointerId)return
  const {a,b,left,width}=plotDrag
  seek(a+(b-a)*clamp((e.clientX-left)/width,0,1))
}
$('plot').onpointerdown=e=>{
  if(e.button!==0)return
  const [a,b]=limits(result,pos,span),r=$('plot').getBoundingClientRect()
  plotDrag={a,b,left:r.left+5,width:r.width-10,id:e.pointerId}
  $('plot').setPointerCapture(e.pointerId);movePlot(e)
}
$('plot').onpointermove=movePlot
$('plot').onlostpointercapture=()=>plotDrag=null
document.addEventListener('keydown',e=>{
  if(!$('pulsePage').hidden&&e.target.closest?.('.experience'))return
  if($('pulsePage').hidden||e.ctrlKey||e.metaKey||e.altKey||dialog()&&dialog()!==$('zoom')||['INPUT','SELECT'].includes(e.target.tagName))return
  if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();toggle()}
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();seek(pos+(e.key==='ArrowRight'?1:-1))}
})
const redraw=()=>{renderWave(result,pos,span);renderMini(result,pos)}
new ResizeObserver(redraw).observe($('plot'))
window.addEventListener('resize',redraw)

function busy(title,message){
  openBox('busy');setText('busyTitle',title);setText('status',message)
  $('preview').replaceChildren();$('meter').hidden=false;$('progress').style.width='0%'
  $('retry').hidden=true;setText('dismiss','取消')
}
function errorBox(message){
  setText('busyTitle','這次無法分析');setText('status',message)
  $('meter').hidden=true;$('preview').replaceChildren();$('retry').hidden=false;setText('dismiss','關閉')
}
async function importClip(file,recorded=null,requested=null){
  if(!file)return
  action?.abort();action=new AbortController()
  const {signal}=action
  busy('正在讀取影片','影片只在瀏覽器內處理。')
  let v
  try{
    const previous=lastClip?.file===file?lastClip.duration:0
    const {video,duration,trimmed}=await loadVideo(file,signal,recorded?.duration||previous)
    v=video
    if(signal.aborted){release(v);return}
    let target=recorded?.target||requested||bars.get()
    if(!recorded&&(requested||target.roi)){
      setText('busyTitle','確認脈波取樣位置')
      target=await pickSite(video,target)
      if(signal.aborted){release(v);return}
      if(!target){release(v);closeBox($('busy'));return}
    }
    $('preview').append(video)
    setText('busyTitle','正在分析影片 · '+target.label)
    let r
    if(recorded&&recorded.frames.length>=duration*9&&Math.abs((recorded.frames.at(-1)?.time||0)-duration)<.55){
      setText('status','正在比對五區訊號…')
      $('progress').style.width='90%'
      await new Promise(resolve=>setTimeout(resolve,50))
      if(signal.aborted){release(v);return}
      r=analyze(recorded.frames,duration)
    }else{
      r=await scan(video,duration,signal,(t,d,offline)=>{
        $('progress').style.width=clamp(100*t/d,0,100)+'%'
        setText('status',(offline?'逐格取樣中，':trimmed?'僅分析前 6 分鐘。':'')+'已處理 '+Math.floor(t)+' / '+Math.ceil(d)+' 秒，請保持頁面開啟。')
      },target)
    }
    if(signal.aborted){release(v);return}
    lastClip={file,duration}
    video.remove();$('busy').close();action=null
    finishedTake(recorded);show(r,video);studio.attachTake(!!recorded)
    if(trimmed)tell('已分析影片前 6 分鐘。')
  }catch(err){
    if(v)release(v)
    if(!signal.aborted)errorBox(err.message||'無法讀取影片，請改用 MP4 檔案。')
  }
}
function choose(id){
  if(id!=='file')askForBox=false
  pause();$(id).value='';$(id).click()
}
$('upload').onclick=()=>choose('file')
$('retry').onclick=()=>{closeBox($('busy'));choose('file')}
$('file').oncancel=()=>{askForBox=false}
$('file').onchange=$('take').onchange=e=>{
  const selected=bars.get()
  const target=askForBox?(selected.roi?selected:region('custom')):null
  askForBox=false
  importClip(e.target.files[0],null,target)
}
let enter=0
document.addEventListener('dragenter',e=>{if(dialog()||!$('fingerPage').hidden||!e.dataTransfer.types.includes('Files'))return;e.preventDefault();enter++;$('drop').hidden=false})
document.addEventListener('dragover',e=>e.preventDefault())
document.addEventListener('dragleave',()=>{enter=Math.max(enter-1,0);if(!enter)$('drop').hidden=true})
document.addEventListener('drop',e=>{
  e.preventDefault();enter=0;$('drop').hidden=true
  if(!$('fingerPage').hidden)return
  const file=e.dataTransfer.files[0]
  if(!dialog()&&!$('studioPage').hidden&&studio.drop(e.dataTransfer.files))return
  if(!dialog()&&!$('methodsPage').hidden)return methods.importFile(file)
  if(!dialog()&&!$('harmonicsPage').hidden)return harmonic.importFile(file)
  if(!dialog()&&!$('ppgPage').hidden&&/\.csv$/i.test(file?.name))return ppg.importCSV(file)
  if(!dialog())(!$('syncPage').hidden?sync.importVideo:!$('livePage').hidden?realtime.importVideo:pigmentMode?colors.importPhoto:importClip)(file)
})

// A camera stream only exists while the capture dialog is open.
let stopCoach=()=>{}
function stopStream(){
  stopCoach();endGuidance();studio.recordStop()
  camId++
  stream?.getTracks().forEach(t=>t.stop());stream=null
  $('feed').pause();$('feed').srcObject=null
}
function endCamera(){
  if(recording){
    const rec=recording;recording=null
    clearInterval(rec.timer);rec.sample.stop()
    if(rec.writer.state!=='inactive')rec.writer.stop()
  }
  stopStream()
}
function cameraFailure(message){
  endCamera()
  setText('camText',message+(pigmentMode?' 可直接匯入皮膚照片。':' 可用裝置相機錄影後匯入。'))
  for(const id of ['flip','record','framing','recordTime','feed'])$(id).hidden=true
  $('camUpload').hidden=false;$('native').hidden=false
}
function guideCamera(){
  const v=$('feed'),guide=$('framing')
  if(!cameraTarget||pigmentMode||!v.videoWidth||v.hidden){guide.hidden=true;return}
  const [x,y,width,height]=cameraTarget.roi||[.16,.12,.68,.76]
  const s=Math.min(v.clientWidth/v.videoWidth,v.clientHeight/v.videoHeight)
  const w=v.videoWidth*s,h=v.videoHeight*s
  guide.hidden=false
  Object.assign(guide.style,{left:v.offsetLeft+(v.clientWidth-w)/2+x*w+'px',top:v.offsetTop+(v.clientHeight-h)/2+y*h+'px',
    width:width*w+'px',height:height*h+'px',borderRadius:cameraTarget.roi?'5px':'40%'})
  setText('cameraSiteText',cameraTarget.label+' · 調整')
  if(!recording)setText('camText',sites[cameraTarget.site][2]+' 固定相機和取樣部位。')
}
new ResizeObserver(guideCamera).observe($('feed'))
$('cameraSite').onclick=async()=>{
  const id=camId
  if(recording||!stream)return
  const target=await pickSite($('feed'),cameraTarget,'套用選區')
  if(target&&camId===id){cameraTarget=target;guideCamera()}
}
async function prepareCamera(){
  endCamera()
  cameraTarget=bars.get()
  $('cameraSite').disabled=true
  setText('cameraSiteText',cameraTarget.label)
  $('captureOptions').hidden=pigmentMode
  $('cameraFinger').hidden=pigmentMode
  $('captureLimit').disabled=false;setText('capturePulse','等待脈動')
  const id=camId
  for(const k of ['flip','record','framing','recordTime','camUpload','native','feed'])$(k).hidden=true
  $('record').classList.remove('recording');$('record').disabled=false
  setText('captureTitle',pigmentMode?'拍攝照片':'拍攝脈波影片')
  setText('camUpload',pigmentMode?'匯入照片':'匯入影片')
  setText('recText',pigmentMode?'拍照並分析':'開始錄影');setText('camText','正在開啟相機…')
  if(!navigator.mediaDevices?.getUserMedia||(!pigmentMode&&!mime)){cameraFailure('此瀏覽器不支援直接拍攝。');return}
  try{
    const current=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:facing},width:{ideal:1280},height:{ideal:720},frameRate:{ideal:30}}})
    if(!current?.getVideoTracks().length)throw Error()
    if(id!==camId||!$('capture').open){current.getTracks().forEach(t=>t.stop());return}
    stream=current;$('feed').hidden=false;$('feed').srcObject=stream
    await $('feed').play()
    if(id!==camId)return
    $('framing').hidden=pigmentMode;$('record').hidden=false
    if(pigmentMode)setText('camText','兩處皮膚一起入鏡。使用均勻的柔光，避開反光與陰影。')
    else{
      $('cameraSite').disabled=false;guideCamera()
      beginGuidance(guideCamera)
      stopCoach=cameraCoach($('feed'),()=>cameraTarget,record,()=>id===camId&&!!stream&&!recording&&$('capture').open)
    }
    const devices=await navigator.mediaDevices.enumerateDevices().catch(()=>[])
    if(camId===id&&!recording)$('flip').hidden=devices.filter(d=>d.kind==='videoinput').length<2
  }catch(err){
    if(id===camId)cameraFailure(err.name==='NotAllowedError'?'相機權限未開啟，或此瀏覽器限制相機存取。':'無法啟動相機，請確認相機未被占用。')
  }
}
function record(){
  if(recording){stopRecording();return}
  if(!stream||!$('feed').videoWidth)return
  try{
    const [,,w,h]=pixelBox(cameraTarget,$('feed').videoWidth,$('feed').videoHeight)
    if(cameraTarget.roi&&Math.min(w,h)<32){setText('camText','選區太小，請點「調整」放大取樣範圍。');return}
    stopCoach()
    const writer=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:6000000})
    const rec={writer,target:cameraTarget,sample:sampler($('feed'),true,false,cameraTarget),chunks:[],start:performance.now()}
    rec.limit=Number($('captureLimit').value);rec.next=12
    $('captureLimit').disabled=$('cameraSite').disabled=true
    recording=rec
    writer.ondataavailable=e=>{if(e.data.size)rec.chunks.push(e.data)}
    writer.onerror=()=>{if(recording===rec)cameraFailure('錄影中斷。')}
    writer.onstop=()=>{
      if(rec!==recording)return
      recording=null;clearInterval(rec.timer);rec.sample.stop();stopStream()
      $('capture').close()
      importClip(new Blob(rec.chunks,{type:writer.mimeType||mime}),{duration:rec.duration,frames:rec.sample.frames,target:rec.target,retry:rec.retry})
    }
    writer.start(1000);studio.recordStart();recordGuidance(rec)
    $('cameraFinger').hidden=true
    $('record').classList.add('recording');$('flip').hidden=true;$('recordTime').hidden=false
    $('record').disabled=true;setText('recordTime','00:00');setText('recText','錄影中')
    setText('camText','請固定取樣部位，錄滿 10 秒即可停止。')
    rec.timer=setInterval(()=>{
      const t=(performance.now()-rec.start)/1000
      setText('recordTime',clock(t).slice(0,5)+' / '+clock(rec.limit).slice(0,5))
      if(t>=10.2){$('record').disabled=false;setText('recText','停止並分析');setText('camText','建議錄製 20–30 秒，維持取樣部位和光線穩定。')}
      let feedback=null
      if(t>=rec.next){
        const list=rec.sample.frames
        const r=windowScore(list.filter(f=>f.time>=(list.at(-1)?.time||0)-12))
        setText('capturePulse',r.bpm?r.bpm+' BPM · SQI '+r.sqi:'訊號不足')
        feedback=r;rec.next=t+2
      }
      if(recordProgress(rec,t,feedback))stopRecording()
    },120)
  }catch{cameraFailure('這部裝置不支援目前的錄影格式。')}
}
function stopRecording(){
  const rec=recording
  if(!rec||rec.writer.state==='inactive')return
  $('record').disabled=true;clearInterval(rec.timer);rec.sample.stop()
  rec.duration=(performance.now()-rec.start)/1000
  rec.writer.stop()
}
$('camera').onclick=()=>{openBox('capture');prepareCamera()}
$('cameraFinger').onclick=()=>{closeBox($('capture'));$('goFinger').click()}
$('record').onclick=()=>{
  if(!pigmentMode){record();return}
  if(!stream||!$('feed').videoWidth)return
  try{colors.capture($('feed'))}finally{closeBox($('capture'))}
}
$('flip').onclick=()=>{facing=facing==='environment'?'user':'environment';prepareCamera()}
$('camUpload').onclick=()=>{closeBox($('capture'));choose(pigmentMode?'photoInput':'file')}
$('native').onclick=()=>{closeBox($('capture'));choose(pigmentMode?'photoNative':'take')}

function filename(ext){
  return 'PalmPulse-'+(result.demo?'demo-':'')+new Date().toISOString().slice(0,19).replace(/[:T]/g,'-')+'.'+ext
}
const renderReport=()=>report(result,pos,span,$('opacity').value)
$('export').onclick=()=>{
  $('fileOptions').hidden=false;$('movieProgress').hidden=true
  $('movie').hidden=!mime||!$('sheet').captureStream
  $('csv').disabled=!result.zones
  setText('format',mime.startsWith('video/mp4')?'MP4':'WebM')
  setText('exportNote',result.demo?'目前為模擬範例，匯出檔也會標示為模擬資料。':result.reason||'匯出檔案可能包含可辨識的影像或脈波資料，請妥善保管。')
  openBox('exportbox')
}
$('csv').onclick=()=>{
  download(new Blob([csvString({...result,quality:translate(result.quality)})],{type:'text/csv;charset=utf-8'}),filename('csv'))
  closeBox($('exportbox'))
}
$('png').onclick=()=>{
  renderReport().toBlob(blob=>{
    if(!blob){setText('exportNote','無法建立快照。');return}
    download(blob,filename('png'));closeBox($('exportbox'))
  },'image/png')
}
function finishExport(save){
  const rec=exporting
  if(!rec)return
  exporting=null
  clearTimeout(rec.request)
  if(!result.demo){source.pause();source.playbackRate=Number($('speed').value)}
  rec.save=save
  if(rec.writer?.state!=='inactive')rec.writer?.stop()
  rec.stream?.getTracks().forEach(t=>t.stop())
  seek(rec.position)
  $('movieProgress').hidden=true;$('fileOptions').hidden=false
}
$('movie').onclick=async()=>{
  if(exporting)return
  const rec={position:pos,chunks:[]};exporting=rec
  $('fileOptions').hidden=true;$('movieProgress').hidden=false
  $('movieBar').style.width='0%';setText('movieText','正在建立對照影片，請保持頁面開啟。')
  try{
    seek(0)
    if(!result.demo){
      source.playbackRate=1
      if(source.seeking)await new Promise(resolve=>{source.addEventListener('seeked',resolve,{once:true});setTimeout(resolve,2000)})
      if(rec!==exporting)return
      pair()
    }
    const paper=renderReport()
    const manual='CanvasCaptureMediaStreamTrack' in window&&'requestFrame' in CanvasCaptureMediaStreamTrack.prototype
    const output=paper.captureStream(manual?0:24);rec.stream=output
    const track=output.getVideoTracks()[0]
    const writer=new MediaRecorder(output,{mimeType:mime,videoBitsPerSecond:5200000})
    rec.writer=writer
    writer.ondataavailable=e=>{if(e.data.size)rec.chunks.push(e.data)}
    writer.onerror=()=>{if(rec===exporting){finishExport(false);setText('exportNote','影片匯出失敗。可改用 PNG 或 CSV。')}}
    writer.onstop=()=>{
      if(!rec.save)return
      if(!rec.chunks.length){setText('exportNote','沒有錄到影格，請改用快照。');return}
      download(new Blob(rec.chunks,{type:writer.mimeType||mime}),filename(mime.startsWith('video/mp4')?'mp4':'webm'))
      $('exportbox').close()
    }
    if(!result.demo)await source.play()
    if(rec!==exporting){if(!result.demo)source.pause();return}
    writer.start(500)
    const start=performance.now()
    // Schedule captures independently of compositor refresh. Some WebViews
    // throttle requestAnimationFrame even while video playback continues.
    let target=0
    function animate(){
      if(rec!==exporting)return
      const elapsed=performance.now()-start
      pos=clamp(result.demo?elapsed/1000:source.currentTime,0,result.duration)
      pair();renderReport()
      if(manual)track.requestFrame()
      $('movieBar').style.width=100*pos/result.duration+'%'
      setText('movieText','匯出中  '+Math.round(pos/result.duration*100)+'%　請保持頁面開啟。')
      if(pos>=result.duration-.01||source.ended){
        rec.request=setTimeout(()=>{if(exporting===rec)finishExport(true)},65)
        return
      }
      if(elapsed>result.duration*1000+10000){finishExport(false);setText('exportNote','播放中斷，未儲存影片。');return}
      target=Math.max(target+1,Math.floor(elapsed*24/1000)+1)
      rec.request=setTimeout(animate,Math.max(1,start+target*1000/24-performance.now()))
    }
    animate()
  }catch{
    finishExport(false)
    setText('exportNote','此裝置無法錄製對照影片。請使用 PNG 或 CSV。')
  }
}
window.addEventListener('pagehide',()=>{
  finger.close();sync.close();endCamera()
  if(exporting)finishExport(false)
  if(action)action.abort()
  pause()
})
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden)return
  finger.close()
  sync.suspend()
  if($('pickSite').open)$('pickSite').close()
  if($('capture').open)cameraFailure('畫面切換，已關閉相機。')
  if(exporting){finishExport(false);setText('exportNote','畫面切換，已取消影片匯出。')}
  if(action&&!action.signal.aborted){
    action.abort();errorBox('頁面已切換至背景，分析已停止。請重新匯入並保持畫面開啟。')
  }
  pause()
})
window.addEventListener('palmpulse-language',()=>captureHome(result))
show(demo,palm)
palm.onload=()=>{if(result.demo)draw();studio.image()}
palm.onerror=()=>tell('範例無法載入。仍可匯入影片。')
palm.src='palm.webp'

if(currentMode()!=='pulse')setMode(currentMode())
window.addEventListener('hashchange',()=>{
  if(!dialog())setMode(currentMode())
})
