import {patchReader,once} from './media.js'
import {checkBoxes} from './sync.js'
import {sceneReference} from './sites.js'

// Only keep the five colour summaries per box. All crops are read synchronously
// within one video callback, sharing the presentation time and background.
export function syncReader(video,targets){
  const W=video.videoWidth,H=video.videoHeight
  const scene=patchReader(video,[0,0,W,H])
  const local=checkBoxes(targets,W,H).map(box=>patchReader(video,box))
  const prev=[]
  return time=>{
    if(video.videoWidth!==W||video.videoHeight!==H)throw Error('影像尺寸已變更，請重新框選。')
    const ref=scene(time).frame
    return local.map((read,i)=>{
      const {frame,px}=read(time)
      const {mask,map,green,...data}=sceneReference(frame,ref,targets[i])
      if(prev[i]&&px.every((v,j)=>v===prev[i][j]))data.repeated=true
      prev[i]=px
      return data
    })
  }
}

// A callback owns one full row. A cancelled, missing or undersampled frame
// affects every column equally. No per-site clock, slicing or alignment.
export function streamGroups(video,targets,receive,fail){
  const read=syncReader(video,targets)
  const clock=typeof video.requestVideoFrameCallback==='function'
  let last=-Infinity,req,closed=false
  const stop=()=>{
    if(closed)return
    closed=true
    if(clock)video.cancelVideoFrameCallback(req)
    else cancelAnimationFrame(req)
  }
  function tick(now,info){
    if(closed)return
    const t=info?.mediaTime??video.currentTime
    if(t-last>=.025-1e-7&&video.readyState>=2){
      try{receive(read(t),t,!clock);last=t}
      catch(err){stop();fail(err);return}
    }
    if(!closed)req=clock?video.requestVideoFrameCallback(tick):requestAnimationFrame(tick)
  }
  tick()
  return stop
}

export async function scanGroups(video,targets,duration,signal,progress){
  let groups=targets.map(()=>[]),stop,timer,fallback=false,estimated=false
  let prev=0,advance=performance.now()
  const aborted=()=>{throw Error('已取消')}
  function add(row){row.forEach((frame,i)=>groups[i].push(frame))}
  try{
    if(signal.aborted)aborted()
    await video.play()
    if(signal.aborted)aborted()
    await new Promise((resolve,reject)=>{
      stop=streamGroups(video,targets,(row,t,approx)=>{
        if(t<=duration+.01){add(row);estimated=approx}
      },reject)
      timer=setInterval(()=>{
        if(signal.aborted)return reject(Error('已取消'))
        const t=video.currentTime
        if(t>prev+.02){prev=t;advance=performance.now()}
        progress(t,duration,false)
        if(video.error||performance.now()-advance>11000)return reject(Error('影片停止解碼，請使用可播放的 MP4。'))
        if(t>1.7&&groups[0].length/t<11){fallback=true;resolve()}
        if(video.ended||t>=duration-.016)resolve()
      },90)
    })
  }finally{stop?.();clearInterval(timer);video.pause()}
  if(signal.aborted)aborted()
  const f=groups[0]
  const native=typeof VideoFrame==='function'
  if(!fallback&&(!native||!estimated)&&f.length>=(native?23.5:9)*duration&&f.at(-1).time-f[0].time>=duration-.4&&!f.some((x,i)=>i&&x.time-f[i-1].time>=(native ? .115 : .6))){
    return {groups,estimated,sampling:estimated?'playback':'callback'}
  }
  // A slow compositor may drop most callbacks. Seek independently of playback.
  // Read decoded frame timestamps, never equate seek targets with actual PTS.
  const read=syncReader(video,targets),pts=[]
  let trusted=native,rate=native?30:15
  groups=targets.map(()=>[])
  for(let i=0;i<Math.floor(duration*rate);i++){
    if(signal.aborted)aborted()
    const t=(i+.25)/rate
    if(Math.abs(video.currentTime-t)>.0005||video.seeking){
      const ready=once(video,'seeked',signal,7000)
      video.currentTime=t
      await ready
    }
    if(trusted){
      let frame
      try{
        frame=new VideoFrame(video)
        const stamp=frame.timestamp/1e6
        if(!Number.isFinite(stamp)||stamp<0||Math.abs(stamp-t)>.25||stamp<pts.at(-1))trusted=false
        pts.push(stamp)
      }catch{trusted=false}finally{frame?.close()}
    }
    add(read(t))
    if(i%3===0)progress(t,duration,true)
  }
  if(trusted){
    // Several requests can reference a single decoded frame. Keep it once
    // for all sites or none. Repeated colours at distinct timestamps still
    // count towards each site's frozen-frame check.
    const indices=[]
    for(let i=0;i<pts.length;i++)if(!i||pts[i]>pts[i-1])indices.push(i)
    if(indices.length>=duration*9&&pts.at(-1)-pts[0]>=duration-.4){
      const unique=groups.map(g=>indices.map(i=>({...g[i],time:pts[i]})))
      return {groups:unique,estimated:false,sampling:'decoded'}
    }
  }
  // No frame clock. Reduce to 15 Hz to avoid duplicating 15–24 fps inputs.
  if(rate===30)groups=groups.map(g=>g.filter((_,i)=>i%2===0).map((f,i,list)=>({
    ...f,repeated:i>0&&f.zones.every((v,j)=>v===list[i-1].zones[j])
  })))
  return {groups,estimated:true,sampling:'seek'}
}

// The live view owns a bounded buffer. Publish a snapshot rather than mutating
// the previous result while the next 2 seconds of samples are collected.
export function rollingGroups(targets){
  const groups=targets.map(()=>[])
  let last=-Infinity
  return (row,t)=>{
    row.forEach((f,i)=>{
      const g=groups[i]
      g.push(f)
      while(g[0].time<t-12-1e-6)g.shift()
    })
    const span=t-groups[0][0].time
    if(span<11.8||t-last<1.98)return {span}
    last=t
    return {span,groups:groups.map(g=>g.slice())}
  }
}
