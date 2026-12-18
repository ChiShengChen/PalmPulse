import {cropSize,fingerPoints,fingerRadius,colorReader,colorLimit,colorWarning} from './contact-color.js'
import {translate} from './i18n.js'
import {region,pixelBox} from './sites.js'
import {pickSite} from './site-ui.js'
import {tracker} from './spatial.js'
import {windowScore} from './physio.js'
import {sampler} from './media.js'
import {seriesNote} from './interpret.js'
import {presenter} from './readout.js'
import {$,canvas} from './visuals.js'
import {icon} from './icons.js'
import {clamp} from './rppg.js'
import {fields,choosePoints,paintField,area} from './pigment.js'
import {download,release,once} from './media.js'
import {History,TARGET_HZ,demoSource,demoFrame,sampleFrame,warnings} from './live-analysis.js'
import {trend,showReading} from './live-chart.js'

const put=(id,value)=>{if($(id).textContent!==String(translate(value)))$(id).textContent=value}
const pressed=(el,on)=>el.setAttribute('aria-pressed',String(on))
const two=n=>String(n).padStart(2,'0')
const elapsed=t=>two(Math.floor(t/60))+':'+two(Math.floor(t)%60)
const demoPoints=()=>[[.655,.18],[.5,.55]]
const markerColors=['#57f1d7','#f3f7ff']
const modes={fingertip:'指尖量測回顧',demo:'模擬訊號',video:'本機影片',camera:'即時相機'}
const startCapture=facing=>navigator.mediaDevices.getUserMedia({
  audio:false,video:{facingMode:{ideal:facing},width:{ideal:960},height:{ideal:720},frameRate:{ideal:30}}
})

export function createLive({palm,requestCamera=startCapture}){
  const explainLive=presenter('liveNote','live')
  const history=new History(),tracking=tracker()
  let contact=null,prior=null,recalc=0
  let pulseFeed=null,lastPulse=-Infinity,lost=false,pulseTarget=region()
  $('liveSite').onclick=async()=>{
    if(!streamVideo||loading||source==='demo')return
    const id=epoch,resume=source==='video'&&running
    if(resume)freeze()
    const target=await pickSite(streamVideo,pulseTarget,'套用脈波選區')
    if(epoch!==id)return
    if(target){
      stopPulse();pulseTarget=target
      if(running)pulseFeed=sampler(streamVideo,false,true,pulseTarget)
      controls();paint()
    }
    if(resume)await toggle()
  }
  function stopPulse(){
    pulseFeed?.stop();pulseFeed=null;lastPulse=-Infinity
    put('streamPulse','—');put('streamInfo',source==='demo'?'色差示範，未估算脈率':'等待連續影格')
  }
  function updatePulse(){
    if(!pulseFeed)return
    const frames=pulseFeed.frames,t=frames.at(-1)?.time||0
    if(!frames.length||t-frames[0].time<11.8){put('streamInfo','取樣中 · '+Math.floor(t-(frames[0]?.time||0))+' / 12 秒');return}
    if(t-lastPulse<2)return
    const r=windowScore(frames.filter(f=>f.time>=t-12))
    put('streamPulse',r.bpm||'—');put('streamInfo',r.bpm?'近 12 秒 · SQI '+r.sqi:'訊號不足 · '+r.reason)
    lastPulse=t
  }
  $('followROI').onchange=()=>{resetSeries();put('trackStatus',$('followROI').checked?'等待追蹤':'固定座標')}
  const raw=canvas(2,2),read=raw.getContext('2d',{willReadFrequently:true})
  const screen=$('liveCanvas'),output=screen.getContext('2d')
  let opened=false,resumeDemo=false,source='',streamVideo=null,controller=null,epoch=0,facing='environment'
  let running=false,loading=false,timer=0,drag=null,channel='diff',layer=0,period=10
  let field=null,pixels=null,map=null,seed=null,points=null,radius=.035,mask=true,active=0
  let startTime=0,pauseAt=0,t0=null,lastTick=-Infinity,lastNew=0,ended=false
  let airTime=0,lastVideoSample=null,autoPosition=true,errorShown=false
  function state(message,style=''){
    put('liveQuality',message);$('liveState').className=style
  }
  function error(message=''){
    errorShown=!!message
    $('liveError').hidden=!message;put('liveErrMsg',message)
  }
  function select(i){
    active=i
    pressed($('liveA'),i===0);pressed($('liveB'),i===1)
  }
  function controls(){
    const camera=source==='camera'&&(running||loading)
    const label=loading?'正在啟動':running?'暫停':ended?'重播':'繼續'
    put('liveCameraText',camera?'關閉相機':'啟動相機')
    $('liveCamera').classList.toggle('stopStream',camera)
    $('liveFlip').hidden=!camera||loading
    $('liveSite').hidden=source==='demo'||!streamVideo||loading
    put('liveSiteText','脈波 · '+pulseTarget.label)
    $('liveDemo').hidden=source==='demo'&&!errorShown
    $('liveBadge').dataset.type=source
    put('liveSource',loading?'連線中':source==='camera'&&!running?'相機已關閉':modes[source]||'等待影像')
    put('liveImageTag',layer===1?'相對紅斑圖':layer===2?'相對暗度圖':source==='demo'?'模擬影像':source==='camera'?'相機畫面':'原始影像')
    $('liveImageTag').hidden=!field
    $('liveBlank').hidden=!!field
    $('livePause').hidden=$('liveClear').hidden=!!contact
    $('liveFinger').hidden=$('livePeriod15').hidden=!contact
    $('livePause').disabled=loading||!source||source==='camera'&&!running
    $('livePause').innerHTML=icon(running?'pause':'play')
    $('livePause').setAttribute('aria-label',source==='camera'?'暫停並關閉相機':label)
    $('livePause').title=source==='camera'?'暫停並關閉相機':label
    $('liveClear').disabled=loading||!history.size
    $('liveReset').disabled=!field
    $('liveCsv').disabled=!history.size
  }
  function graphs(){
    if(!opened)return
    const rows=history.window(period),r=rows.at(-1)
    const diff=channel==='diff',prefix=channel==='a'?'A 區':'B 區'
    put('liveEname',diff?'泛紅差':prefix+'泛紅')
    put('liveMname',diff?'暗度差':prefix+'暗度')
    put('liveEshort',diff?'ΔEI':'EI');put('liveMshort',diff?'ΔMI':'MI')
    const stale=running&&performance.now()-lastNew>1000
    const report=seriesNote(rows,channel,modes[source]||'未載入影像',period,stale)
    const dark=contact&&r?.state.startsWith('invalid')&&r[channel][0]==null
    if(contact){
      put('liveFingerNote',dark?colorWarning:colorLimit)
      $('liveFingerNote').classList.toggle('warn',!!dark)
      report.caution=colorLimit
      if(dark)report.detail=colorWarning
    }
    explainLive(report)
    const warning=dark?colorWarning:lost?'追蹤失敗，請重設選區。':warnings(r,channel)
    for(const [ch,key,tint]of [[0,'e','#ff8296'],[1,'m','#f4b373']]){
      const s=trend($(key+'Trend'),rows,channel,ch,period,tint,running&&!stale)
      put(key+'Amp',s.count<2?'—':showReading(s.span))
      put(key+'Range',s.count?'最低 '+showReading(s.min)+'　最高 '+showReading(s.max):'')
      put('live'+key.toUpperCase(),stale?'—':showReading(r?.[channel][ch],diff))
    }
    put('liveTime',elapsed(contact?Math.round(r?.t||0):r?.t||0))
    const hz=history.rate()
    put('liveRate',(stale||!hz?'—':hz.toFixed(1))+' Hz')
    $('liveClear').disabled=loading||!history.size
    $('liveCsv').disabled=!history.size
    if(loading)state('正在開啟影像…','paused')
    else if(!source)state('尚未取樣','paused')
    else if(!running&&warning&&r[channel][0]==null)state(warning,'warn')
    else if(contact)state('量測已結束，相機已關閉','paused')
    else if(!running)state(ended?'影片已結束':source==='camera'?'鏡頭已關閉，保留最後讀值':'已暫停','paused')
    else if(stale)state('等候新影格，請檢查影像來源。','warn')
    else if(drag!=null)state('調整選區中','paused')
    else if(!r)state('等待新樣本','paused')
    else if(warning)state(warning,'warn')
    else state(source==='demo'?'模擬訊號播放中':source==='camera'?'即時取樣中':'影片取樣中')
  }
  function paint(){
    if(!field||!points)return
    const {w,h}=field
    const raster=contact?read:output
    if(layer){
      const ref=area(field,points[1],radius)
      paintField(field,pixels.data,map.data,layer-1,ref)
      raster.putImageData(map,0,0)
      put('liveImageTag',!ref.ok?'請調整 B 區':layer===1?'相對紅斑圖':'相對暗度圖')
    }else raster.putImageData(pixels,0,0)
    output.setTransform(screen.width/w,0,0,screen.height/h,0,0)
    if(contact)output.drawImage(raw,0,0)
    const scale=Math.min(screen.clientWidth/w,screen.clientHeight/h)
    const unit=clamp(1/Math.max(scale,.01),Math.min(w,h)/560,Math.min(w,h)/155)
    if(pulseTarget.roi&&source!=='demo'){
      output.save()
      output.strokeStyle='#f8c475';output.lineWidth=1.8*unit;output.setLineDash([6*unit,3*unit])
      output.strokeRect(...pixelBox(pulseTarget,w,h));output.restore()
    }
    for(const i of [1-active,active]){
      const x=points[i][0]*(w-1),y=points[i][1]*(h-1),r=radius*Math.min(w,h)
      const c=markerColors[i]
      output.beginPath();output.arc(x,y,r,0,Math.PI*2)
      output.strokeStyle='#06141ddd';output.lineWidth=4*unit;output.stroke()
      output.strokeStyle=c;output.lineWidth=2*unit;output.stroke()
      const ax=clamp(x+(x+r+19*unit>w?-1:1)*(r+7*unit),10*unit,w-10*unit)
      const ay=clamp(y-r-5*unit,10*unit,h-10*unit)
      output.fillStyle=c;output.beginPath();output.arc(ax,ay,9.5*unit,0,Math.PI*2);output.fill()
      output.strokeStyle='#041420b2';output.lineWidth=1*unit;output.stroke()
      output.fillStyle='#0b1a2b';output.font='bold '+12*unit+'px Arial'
      output.textAlign='center';output.textBaseline='middle';output.fillText(i?'B':'A',ax,ay+.4*unit)
    }
  }
  function configure(w,h){
    if(w<1||h<1)return false
    const scale=Math.min(1,(source==='demo'?320:512)/Math.max(w,h))
    w=Math.round(scale*w);h=Math.round(scale*h)
    if(Math.min(w,h)<(contact?cropSize:88))throw Error('影像解析度太低，請換用較大的影片。')
    if(screen.width!==w||screen.height!==h||!pixels){
      screen.width=raw.width=w;screen.height=raw.height=h
      pixels=read.createImageData(w,h);map=output.createImageData(w,h)
      field=null;points=null;autoPosition=true
      history.clear();t0=null;tracking.reset()
    }
    return true
  }
  function measure(t,render=true){
    if(source==='demo')demoFrame(seed,pixels.data,t)
    else{
      if(!streamVideo||streamVideo.readyState<2||!configure(streamVideo.videoWidth,streamVideo.videoHeight))return
      read.drawImage(streamVideo,0,0,raw.width,raw.height)
      pixels=read.getImageData(0,0,raw.width,raw.height)
    }
    field=fields(pixels.data,raw.width,raw.height,mask,field)
    if(!points||autoPosition&&field.count>500){
      points=source==='demo'?demoPoints():choosePoints(field,radius)
      if(source==='demo'||points.every(pt=>area(field,pt,radius).ok))autoPosition=false
      if(autoPosition)points=[[.42,.45],[.58,.60]]
      if(!autoPosition&&history.size){history.clear();t0=null}
    }
    if(drag==null){
      const follow=$('followROI').checked&&source!=='demo'&&!autoPosition
      if(follow){
        const match=tracking.follow(pixels.data,raw.width,raw.height,points,radius)
        lost=!match.ok
        if(!lost)points=match.points
      }else lost=false
      put('trackStatus',!follow?'固定座標':lost?'追蹤中斷，請重設':'平移追蹤中')
      updatePulse()
      if(t0==null)t0=t
      const row=sampleFrame(field,points,radius,Math.max(0,t-t0),mask)
      if(lost){row.a=row.b=row.diff=[null,null];row.state='tracking'}
      history.push(row)
      lastNew=performance.now()
    }
    if(render){paint();graphs();if($('liveBlank').hidden===false)controls()}
  }
  function setControls(){
    $('liveMask').checked=mask
    $('liveMask').disabled=$('followROI').disabled=!!contact
    const slider=$('liveRadius')
    slider.min=contact?5:2;slider.value=radius*100
    put('liveSize',slider.value+'%')
    slider.style.setProperty('--p',(slider.valueAsNumber-slider.min)*100/(10-slider.min)+'%')
    for(const el of $('livePage').querySelectorAll('[data-period]'))pressed(el,Number(el.dataset.period)===period)
    for(const el of $('livePage').querySelectorAll('[data-view]'))pressed(el,el.dataset.view===channel)
  }
  function leaveContact(){
    if(!contact)return
    clearTimeout(recalc)
    contact=null
    mask=prior.mask;radius=prior.radius;channel=prior.channel;period=prior.period
    $('followROI').checked=prior.follow
    prior=null;setControls()
  }
  function review(record){
    begin('fingertip')
    prior={mask,radius,channel,period,follow:$('followROI').checked}
    contact=record.colors
    loading=lost=autoPosition=false
    channel='a';period=record.seconds<30?15:60
    mask=false;radius=fingerRadius;$('followROI').checked=false
    configure(cropSize,cropSize)
    screen.width=screen.height=cropSize*8
    pixels.data.set(contact.at(-1).pixels)
    field=fields(pixels.data,cropSize,cropSize,false)
    points=fingerPoints()
    for(const sample of contact)history.push(sample.row)
    put('trackStatus','固定座標')
    put('streamPulse',record.bpm??'—')
    put('streamInfo','指尖量測 · '+(record.channel||'訊號不足')+' · '+Math.round(record.seconds)+' s')
    setControls();controls();paint();graphs()
  }
  function recalculate(){
    if(!contact)return
    const measure=colorReader()
    history.clear()
    for(const sample of contact)history.push(measure(sample.pixels,sample.row.t,points,radius))
    graphs();controls()
  }
  function resetSeries(){
    tracking.reset();lost=false
    if(contact){
      paint();clearTimeout(recalc)
      if(drag==null)recalculate()
      else{
        state('調整選區中','paused')
        $('liveCsv').disabled=true
        recalc=setTimeout(recalculate,100)
      }
      return
    }
    history.clear();t0=null
    if(!running&&field&&points){
      t0=airTime
      history.push(sampleFrame(field,points,radius,0,mask))
    }
    paint();graphs()
  }
  function releaseSource(){
    stopPulse();tracking.reset()
    epoch++;clearTimeout(timer);running=loading=false
    controller?.abort();controller=null
    const v=streamVideo;streamVideo=null
    if(v){v.onerror=null;release(v)}
    drag=null
  }
  function freeze(finish=false){
    stopPulse()
    if(source==='camera'){
      if(loading&&!field)source=''
      releaseSource()
    }else{
      running=false;ended=finish;clearTimeout(timer)
      if(source==='video')streamVideo?.pause()
      pauseAt=airTime
    }
    controls();graphs()
  }
  function fail(message){
    releaseSource()
    source='';field=null;seed=null;points=null;pixels=null
    output.clearRect(0,0,screen.width,screen.height)
    history.clear();error(message);controls();graphs()
  }
  function begin(next){
    leaveContact();releaseSource();source=next;loading=true;ended=false;pulseTarget=region()
    field=seed=pixels=points=null
    output.clearRect(0,0,screen.width,screen.height);history.clear()
    error();t0=null;pauseAt=airTime=0;lastTick=-Infinity;lastNew=performance.now()
    lastVideoSample=null;autoPosition=true
    select(0);controls();graphs()
    return epoch
  }
  function loop(id){
    if(!running||id!==epoch||!opened)return
    const now=performance.now()
    try{
      airTime=source==='demo'?(now-startTime)/1000:streamVideo.currentTime
      const videoReady=source==='demo'||streamVideo.readyState>=2
      // Sample the stream clock, not the display refresh rate. Do not bridge
      // paused, stalled, duplicated or out-of-order time stamps.
      const frameNumber=source==='demo'?null:streamVideo.getVideoPlaybackQuality?.().totalVideoFrames
      const fresh=!frameNumber||lastVideoSample!==frameNumber
      if(videoReady&&fresh&&airTime-lastTick>=1/TARGET_HZ-.0004){
        lastTick=airTime;lastVideoSample=frameNumber
        measure(airTime)
      }else if(now-lastNew>1000){put('streamPulse','—');put('streamInfo','等待連續影格');lastPulse=-Infinity;graphs()}
      if(source==='video'&&streamVideo.ended){freeze(true);return}
    }catch(err){fail(err.message||'影像處理中斷，請重新選取來源。');return}
    const delta=Math.max(0,airTime-lastTick)*1000
    const delay=now-lastNew>1000?100:Math.max(12,Math.min(84,1000/TARGET_HZ-delta))
    timer=setTimeout(()=>loop(id),delay)
  }
  function run(id){
    if(id!==epoch||!opened)return
    running=true;loading=false;ended=false
    stopPulse()
    if(source!=='demo')pulseFeed=sampler(streamVideo,false,true,pulseTarget)
    lastNew=performance.now();controls();loop(id)
  }
  async function demo(){
    const id=begin('demo')
    try{
      if(!palm.naturalWidth)await palm.decode()
      if(id!==epoch)return
      configure(palm.naturalWidth,palm.naturalHeight)
      read.drawImage(palm,0,0,raw.width,raw.height)
      seed=demoSource(read.getImageData(0,0,raw.width,raw.height).data,raw.width,raw.height)
      // Pre-roll is explicitly synthetic and never mixed with measured input.
      for(let i=0;i<10*TARGET_HZ;i++)measure(i/TARGET_HZ,false)
      startTime=performance.now()-10000;run(id)
      if(matchMedia('(prefers-reduced-motion: reduce)').matches)freeze()
    }catch{if(id===epoch)fail('範例圖載入失敗。仍可啟動相機或匯入影片。')}
  }
  async function startMedia(file=null){
    const camera=!file,id=begin(camera?'camera':'video')
    const v=document.createElement('video')
    v.playsInline=true;v.muted=true;v.defaultMuted=true;v.preload='auto'
    v.className='streamInput';v.setAttribute('aria-hidden','true')
    document.body.append(v)
    streamVideo=v;controller=new AbortController()
    const {signal}=controller
    try{
      if(camera){
        const stream=await requestCamera(facing)
        if(id!==epoch||!opened){stream.getTracks().forEach(t=>t.stop());return}
        v.srcObject=stream
        const track=stream.getVideoTracks()[0]
        if(!track)throw Error()
        facing=track.getSettings?.().facingMode||facing
        track.onended=()=>{if(id===epoch){freeze();error('相機已中斷，請重新啟動。')}}
      }else{
        if(file.type&&!file.type.startsWith('video/'))throw Error('請選擇影片，照片可在紅黑色素頁面匯入。')
        v.src=URL.createObjectURL(file)
      }
      if(v.readyState<2)await once(v,'loadeddata',signal)
      if(id!==epoch)return
      if(!v.videoWidth)throw Error('未偵測到可用影像。')
      v.onerror=()=>{if(id===epoch)fail('影片無法解碼，請改用 H.264 MP4 或 WebM。')}
      await v.play()
      if(id!==epoch)return
      run(id)
    }catch(err){
      if(epoch!==id)return
      fail(camera?'無法開啟相機。請在瀏覽器允許相機權限，或匯入已拍攝的影片。':err.message||'無法讀取影片。')
    }
  }
  async function toggle(){
    if(loading)return
    if(running){freeze();return}
    if(!opened||!source||source==='camera'||contact)return
    const id=epoch
    if(source==='video'){
      if(ended){streamVideo.currentTime=0;history.clear();t0=null;lastTick=-Infinity;lastVideoSample=null}
      loading=true;controls()
      try{await streamVideo.play()}catch{if(epoch===id)fail('影片無法繼續播放。');return}
    }else startTime=performance.now()-pauseAt*1000
    run(id)
  }

  function buttons(attr,apply){
    const group=$('livePage').querySelectorAll('[data-'+attr+']')
    for(const button of group)button.onclick=()=>{
      for(const other of group)pressed(other,button===other)
      apply(button.dataset[attr])
    }
  }
  buttons('view',value=>{channel=value;graphs()})
  buttons('period',value=>{period=Number(value);graphs()})
  buttons('layer',value=>{layer=Number(value);controls();paint()})
  $('liveCamera').onclick=()=>{
    if(source==='camera'&&(running||loading))freeze()
    else startMedia()
  }
  $('liveFlip').onclick=()=>{
    facing=facing==='environment'?'user':'environment'
    startMedia()
  }
  $('liveDemo').onclick=demo
  $('liveUpload').onclick=()=>{$('liveFile').value='';$('liveFile').click()}
  function importVideo(file){if(file&&opened)startMedia(file)}
  $('liveFile').onchange=e=>importVideo(e.target.files[0])
  $('livePause').onclick=toggle
  $('liveClear').onclick=()=>{history.clear();t0=null;graphs()}
  $('liveCsv').onclick=()=>{
    if(!history.size)return
    download(new Blob([history.csv(source)],{type:'text/csv;charset=utf-8'}),'PalmPulse-live-'+source+'-'+Date.now()+'.csv')
  }
  $('liveA').onclick=()=>{select(0);paint()}
  $('liveB').onclick=()=>{select(1);paint()}
  $('liveRadius').oninput=()=>{
    radius=$('liveRadius').valueAsNumber/100
    put('liveSize',$('liveRadius').value+'%')
    setControls()
    resetSeries()
  }
  $('liveRadius').style.setProperty('--p','18.75%')
  $('liveMask').onchange=()=>{
    mask=$('liveMask').checked
    if(field)field=fields(pixels.data,raw.width,raw.height,mask,field)
    resetSeries()
  }
  $('liveReset').onclick=()=>{
    if(!field)return
    points=contact?fingerPoints():source==='demo'?demoPoints():choosePoints(field,radius)
    autoPosition=!contact&&source!=='demo'&&points.some(pt=>!area(field,pt,radius).ok)
    select(0);resetSeries()
  }
  function coords(e){
    const box=screen.getBoundingClientRect()
    const scale=Math.min(box.width/field.w,box.height/field.h)
    const x=.5+(e.clientX-box.left-box.width/2)/(scale*field.w)
    const y=.5+(e.clientY-box.top-box.height/2)/(scale*field.h)
    return {x,y,scale}
  }
  function move(x,y){
    if(!points)return
    autoPosition=false
    points[active]=[clamp(x,0,1),clamp(y,0,1)]
    resetSeries()
  }
  screen.onpointerdown=e=>{
    if(!field||!points||drag!=null||e.button!==0)return
    const {x,y,scale}=coords(e)
    if(x<0||x>1||y<0||y>1)return
    const distances=points.map(p=>Math.hypot((x-p[0])*field.w,(y-p[1])*field.h))
    const near=Math.min(...distances)
    const hitsCircle=near<=Math.max(14/scale,radius*Math.min(field.w,field.h))
    if(hitsCircle)select(distances.indexOf(near))
    drag=e.pointerId
    screen.setPointerCapture(drag)
    if(!hitsCircle)move(x,y)
    else paint()
  }
  screen.onpointermove=e=>{
    if(!field||drag!==e.pointerId)return
    const {x,y}=coords(e)
    move(x,y)
  }
  screen.onlostpointercapture=e=>{if(drag===e.pointerId){drag=null;if(contact){clearTimeout(recalc);recalculate()}else graphs()}}
  screen.onkeydown=e=>{
    const step=e.shiftKey ? .025 : .005
    const delta={ArrowUp:[0,-step],ArrowDown:[0,step],ArrowLeft:[-step,0],ArrowRight:[step,0]}[e.key]
    if(!points||!delta)return
    e.preventDefault()
    move(points[active][0]+delta[0],points[active][1]+delta[1])
  }
  window.addEventListener('palmpulse-language',graphs)
  const resize=new ResizeObserver(()=>{if(opened){paint();graphs()}})
  resize.observe(screen);resize.observe($('eTrend'))
  function suspend(){
    if(!opened)return
    if(loading){releaseSource();source='';controls();graphs()}
    else if(running)freeze()
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()})
  window.addEventListener('pagehide',suspend)
  return {
    clearFinger(){
      if(!contact)return
      leaveContact();releaseSource()
      source='';field=pixels=map=points=null;history.clear()
      screen.width=raw.width=1;controls()
    },
    open(record){
      if(record){opened=true;resumeDemo=false;review(record);return}
      if(opened)return
      opened=true
      if(!source&&!errorShown)demo()
      else if(resumeDemo&&source==='demo')toggle()
      else{controls();paint();graphs()}
      resumeDemo=false
    },
    close(){
      if(!opened)return
      resumeDemo=running&&source==='demo'
      suspend();opened=false
    },
    importVideo
  }
}
