import {extract,dimensions,analyze} from './rppg.js'
import {region,pixelBox,sceneReference,siteFields,batchFrame} from './sites.js'
import {canvas} from './visuals.js'

export function mimeType(){
  if(!window.MediaRecorder)return ''
  return ['video/mp4;codecs=avc1.42E01F','video/webm;codecs=vp9','video/webm;codecs=vp8','video/mp4','video/webm'].find(type=>MediaRecorder.isTypeSupported(type))||''
}
export function release(video){
  if(!video)return
  video.pause()
  video.srcObject?.getTracks().forEach(t=>t.stop())
  video.srcObject=null
  if(video.src?.startsWith('blob:'))URL.revokeObjectURL(video.src)
  video.removeAttribute('src');video.load();video.remove()
}
export function once(video,event,signal,ms=14000){
  return new Promise((resolve,reject)=>{
    if(signal.aborted){reject(new DOMException('Cancelled','AbortError'));return}
    const timeout=setTimeout(()=>stop('影片讀取逾時。請換用解析度較低的 MP4 影片。'),ms)
    const success=()=>stop(),cancel=()=>stop('取消'),error=()=>stop('瀏覽器無法解碼這部影片。請改用 H.264 MP4 或 WebM。')
    function stop(message){
      clearTimeout(timeout);video.removeEventListener(event,success);video.removeEventListener('error',error)
      signal.removeEventListener('abort',cancel)
      if(message)reject(new Error(message));else resolve()
    }
    video.addEventListener(event,success);video.addEventListener('error',error)
    signal.addEventListener('abort',cancel)
  })
}
export async function loadVideo(file,signal,recordedDuration=0){
  const video=document.createElement('video')
  video.muted=true;video.playsInline=true;video.defaultMuted=true;video.preload='auto'
  try{
    const ready=once(video,'loadeddata',signal)
    video.src=URL.createObjectURL(file)
    await ready
    if(!video.videoWidth||!video.videoHeight)throw Error('這個檔案沒有可讀取的影像。')
    if(!Number.isFinite(video.duration)){
      // Some MediaRecorder WebM files do not write the duration in the header.
      try{
        const end=once(video,'seeked',signal,4000)
        video.currentTime=1e7
        await end
        const back=once(video,'seeked',signal,5000);video.currentTime=0;await back
      }catch(err){
        if(!recordedDuration||signal.aborted)throw err
        video.currentTime=0
      }
    }
    const duration=Number.isFinite(video.duration)?video.duration:recordedDuration
    if(!duration||duration<9.95)throw Error('影片不足 10 秒。請使用 20–30 秒的皮膚清楚入鏡的影片。')
    return {video,duration:Math.min(duration,360),trimmed:duration>360.05}
  }catch(err){release(video);throw err}
}
// Asynchronous frame sampling. Use actual video timestamps even if the browser
// skips frames. The signal processor resamples RGB and local values afterwards.
// Crop the original pixels first. A small site must not be mixed with another
// visible patch or with the surrounding scene during grid downsampling.
export function patchReader(video,rect){
  const [w,h]=dimensions(rect[2],rect[3])
  const g=canvas(w,h).getContext('2d',{willReadFrequently:true,alpha:false})
  return t=>{
    g.drawImage(video,...rect,0,0,w,h)
    const px=g.getImageData(0,0,w,h).data
    return {px,frame:extract(px,w,h,t)}
  }
}
function frameReader(video,target){
  const W=video.videoWidth,H=video.videoHeight,box=pixelBox(target,W,H)
  if(target.roi&&Math.min(box[2],box[3])<32)throw Error('選區太小。請放大到寬、高均至少 32 像素。')
  const local=patchReader(video,box),scene=target.roi?patchReader(video,[0,0,W,H]):null
  return t=>{
    const data=local(t)
    if(scene)sceneReference(data.frame,scene(t).frame,target)
    return data
  }
}
export function sampler(video,firstAtZero=false,rolling=false,target=region(),withMap=true){
  const getFrame=frameReader(video,target)
  let request=0,stopped=false,first=null,last=-1
  const frames=[],vfc=typeof video.requestVideoFrameCallback==='function'
  function read(t){
    if(first===null)first=t
    const time=t-(firstAtZero?first:0)
    if(time-last<.025||(!rolling&&time>360.02)||!video.videoWidth||video.readyState<2)return
    const {frame}=getFrame(time)
    if(!vfc)frame.approx=true
    frames.push(withMap?frame:batchFrame(frame));last=time
    if(rolling)while(frames.length&&frames[0].time<time-13)frames.shift()
  }
  function tick(now,info){
    if(stopped)return
    read(info?.mediaTime??video.currentTime)
    request=vfc?video.requestVideoFrameCallback(tick):requestAnimationFrame(tick)
  }
  tick()
  return {frames,stop(){
    stopped=true
    if(vfc)video.cancelVideoFrameCallback(request);else cancelAnimationFrame(request)
  }}
}
export async function scan(video,duration,signal,progress,target=region(),withMap=true){
  const capture=sampler(video,false,false,target,withMap)
  let timer,cancel,prev=0,lastAdvance=performance.now(),offline=false
  try{
    video.playbackRate=1
    await video.play()
    await new Promise((resolve,reject)=>{
      cancel=()=>reject(new Error('已取消'))
      signal.addEventListener('abort',cancel,{once:true})
      timer=setInterval(()=>{
        if(signal.aborted){cancel();return}
        const t=video.currentTime
        if(t>prev+.02){lastAdvance=performance.now();prev=t}
        progress(t,duration)
        // WebViews and remote/low-power browsers may throttle frame callbacks.
        // Retry by presentation time, rather than interpreting a partial trace.
        if(t>1.7&&capture.frames.length/t<11){offline=true;resolve()}
        else if(video.ended||t>=duration-.016)resolve()
        else if(video.error||performance.now()-lastAdvance>11000)reject(Error('影片停止解碼。請保持頁面開啟，或改用不同格式。'))
      },90)
    })
  }finally{
    if(cancel)signal.removeEventListener('abort',cancel)
    clearInterval(timer);capture.stop();video.pause();video.playbackRate=1
  }
  if(signal.aborted)throw new Error('已取消')
  const result=offline?null:analyze(capture.frames,duration,withMap)
  if(result && !['sparse','short'].includes(result.code))return result
  capture.frames.length=0
  return seekScan(video,duration,signal,progress,target,withMap)
}
// Fallback for slow rendering. Seek to a fixed 15 Hz schedule and wait for
// decoded pixels before reading. This is an analysis grid, not source fps.
async function seekScan(video,duration,signal,progress,target,withMap){
  const getFrame=frameReader(video,target)
  const frames=[]
  let repeat=0,prior=null
  const count=Math.floor(duration*15)
  for(let i=0;i<count;i++){
    if(signal.aborted)throw Error('已取消')
    const t=(i+.1)/15
    if(Math.abs(video.currentTime-t)>.0005||video.seeking){
      const settled=once(video,'seeked',signal,7000)
      video.currentTime=t
      await settled
    }
    const {frame,px}=getFrame(t)
    let same=false
    if(prior){
      same=true
      for(let j=1;j<px.length;j+=4)if(px[j]!==prior[j]){same=false;break}
      if(same)repeat++
    }
    prior=px
    frames.push({...withMap?frame:batchFrame(frame),repeated:same})
    if(i%3===0)progress(t,duration,true)
  }
  const result=analyze(frames,duration,withMap)
  if(repeat>count*.4 && result.bpm){
    result.bpm=null;result.quality='不足';result.code='repeated'
    result.reason='重複影格過多。請使用幀率較高的原始影片。'
  }
  result.offline=true
  return result
}
export function csvString(r){
  const fields=siteFields(r.target)
  const rows=['time_s,relative_pos,estimated_bpm,peak_hz,analysis_fps,source,quality,status,'+Object.keys(fields).join(',')]
  const suffix=[r.bpm??'',r.bpm?(r.bpm/60).toFixed(5):'',r.fs.toFixed(3),r.demo?'simulation':'local_video',r.quality,r.code||'ok',...Object.values(fields)].join(',')
  for(let i=0;i<r.signal.length;i++){
    const time=r.start+(r.fs?i/r.fs:0)
    rows.push(time.toFixed(5)+','+(r.zones?r.signal[i].toFixed(7):'')+','+suffix)
  }
  return '\ufeff'+rows.join('\r\n')
}
export function download(blob,name){
  if(!blob)throw Error('無法建立檔案。')
  const url=URL.createObjectURL(blob),link=document.createElement('a')
  link.download=name;link.href=url;document.body.append(link);link.click();link.remove()
  setTimeout(()=>URL.revokeObjectURL(url),60000)
}
