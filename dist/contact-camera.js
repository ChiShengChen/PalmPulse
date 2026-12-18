import {captureFeatures,colorSamples,cropSize} from './contact-color.js'
import {contactSeconds,contactLimit,contactSession,fingerFrame,fingerAnalysis} from './contact.js'

function supportsLamp(capability){
  return capability===true||Array.isArray(capability)&&capability.includes(true)
}
function stopTracks(stream,disable=false){
  for(const track of stream?.getTracks()||[]){
    // The off request is best effort. Never wait on a hung vendor API to
    // release the source, especially on pagehide or a late permission grant.
    if(disable&&track.kind==='video'){
      try{Promise.resolve(track.applyConstraints({advanced:[{torch:false}]})).catch(()=>{})}catch{}
    }
    track.stop()
  }
}
async function enableLight(track,active){
  const caps=track.getCapabilities?.()||{}
  if(!track.applyConstraints||('torch' in caps&&!supportsLamp(caps.torch)))return null
  for(const options of [{advanced:[{torch:true}]},{torch:true}]){
    if(!active())return null
    try{
      await track.applyConstraints(options)
      if(!active())return null
      const state=track.getSettings?.().torch
      if(state===true)return 'on'
      if(state===undefined&&supportsLamp(caps.torch))return 'unconfirmed'
    }catch{/* Try the alternate constraint syntax while the track is live. */}
  }
  return null
}

// A complete optical segment may be useful even if no pulse survives
// the quality gates. Never salvage a cancellation, interruption or gap.
export function finishContact(samples,duration,approx,reading=null){
  if(!samples.length||samples.at(-1).time-samples[0].time<duration)return null
  const colors=colorSamples(samples)
  if(!reading&&!colors.some(c=>c.row.a[0]!=null||c.row.b[0]!=null))return null
  const r=reading||fingerAnalysis(samples)
  const frames=samples.map(({time,color,...f})=>({...f,time:time-samples[0].time}))
  return {...r,done:true,rgb:samples.at(-1).rgb,frames,colors,approx}
}

// One capture per explicit button press. This controller owns both the
// stream and its deadline. A new capture never inherits a previous stream.
export function fingerCamera({video,media,deviceId,torch,state,devices,update,finish,extended=false}){
  // Longer sessions are only available with the torch off.
  const duration=extended&&!torch?60:contactSeconds,limit=duration===60?90:contactLimit
  const capture=contactSession(duration),addFeatures=captureFeatures()
  let active=true,stream,track,callback,deadline,stalled,gap,lamp='off'
  let lastTime=-Infinity,lastDraw=-Infinity,cutoff=Infinity,checkLight=0,lastCode
  const vfc=typeof video.requestVideoFrameCallback==='function'
  const size=cropSize
  const area=document.createElement('canvas')
  area.width=area.height=size
  const ctx=area.getContext('2d',{willReadFrequently:true,alpha:false})
  function stop(code='stopped',result){
    if(!active)return
    active=false
    clearTimeout(deadline);clearTimeout(stalled);clearTimeout(gap)
    if(callback!=null){
      if(vfc)video.cancelVideoFrameCallback?.(callback)
      else cancelAnimationFrame(callback)
    }
    if(track){track.onended=null;track.onmute=null}
    stopTracks(stream,torch)
    video.pause();video.srcObject=null
    if(code==='timeout'){
      result=finishContact(capture.frames(),duration,!vfc)
      if(result)code='done'
    }
    finish(code,result,lamp)
  }
  function queue(){
    if(!active)return
    callback=vfc?video.requestVideoFrameCallback(tick):requestAnimationFrame(tick)
  }
  function tick(now,metadata){
    if(!active)return
    if(performance.now()>=cutoff)return stop('timeout')
    try{
      const t=metadata?.mediaTime??video.currentTime
      if(video.readyState>=2&&video.videoWidth&&video.videoHeight&&Number.isFinite(t)&&t-lastTime>=.024){
        if(now>=checkLight){
          if(lamp==='on'&&track.getSettings?.().torch===false)return stop('lightLost')
          checkLight=now+500
        }
        clearTimeout(stalled);clearTimeout(gap)
        gap=setTimeout(()=>{
          if(!active)return
          const empty=capture.push({code:'gap'})
          lastCode='gap'
          update(empty,[],Math.ceil((cutoff-performance.now())/1000),lamp)
        },450)
        stalled=setTimeout(()=>stop('interrupted'),3000)
        lastTime=t
        const w=video.videoWidth,h=video.videoHeight
        ctx.drawImage(video,w*.1,h*.1,w*.8,h*.8,0,0,size,size)
        const pixels=ctx.getImageData(0,0,size,size).data
        const frame=fingerFrame(pixels,size,t),reading=capture.push(frame)
        if(!vfc)reading.audit=null
        const samples=capture.frames()
        if(samples.length){
          addFeatures(frame,pixels,samples.length===1)
          reading.rgb=frame.rgb
        }
        if(reading.done)return stop('done',finishContact(samples,duration,!vfc,reading))
        if(now-lastDraw>=95||reading.code!==lastCode){
          lastDraw=now;lastCode=reading.code
          update(reading,capture.preview(),Math.ceil((cutoff-performance.now())/1000),lamp,colorSamples(samples).map(s=>s.row))
        }
      }
      queue()
    }catch{stop('interrupted')}
  }
  async function start(){
    if(!media?.getUserMedia)return stop('unsupported')
    const request={width:{ideal:640},height:{ideal:480},frameRate:{ideal:30}}
    if(deviceId)request.deviceId={exact:deviceId}
    else request.facingMode={exact:'environment'}
    try{
      const input=await media.getUserMedia({video:request,audio:false})
      if(!active){stopTracks(input);return}
      stream=input;track=stream.getVideoTracks()[0]
      if(!track||track.readyState==='ended')return stop('noCamera')
      const settings=track.getSettings?.()||{}
      if(media.enumerateDevices){
        // Remember labels in this view only. No device IDs leave the page.
        media.enumerateDevices().then(list=>devices(list.filter(d=>d.kind==='videoinput'&&d.deviceId),settings.deviceId)).catch(()=>{})
      }
      if(settings.facingMode==='user')return stop('noCamera')
      cutoff=performance.now()+limit*1000
      deadline=setTimeout(()=>stop('timeout'),limit*1000)
      stalled=setTimeout(()=>stop('interrupted'),7000)
      track.onended=()=>stop('interrupted')
      track.onmute=()=>{if(lastTime!==-Infinity)stop('interrupted')}
      video.muted=true;video.playsInline=true;video.srcObject=stream
      await video.play()
      if(!active)return
      if(torch){
        state('lighting')
        lamp=await enableLight(track,()=>active)
        if(!active)return
        if(!lamp)return stop('noLight')
      }
      state('waiting',lamp)
      queue()
    }catch(error){
      if(!active)return
      if(['NotAllowedError','SecurityError'].includes(error.name))stop('denied')
      else if(['OverconstrainedError','NotFoundError'].includes(error.name))stop('noCamera')
      else stop('interrupted')
    }
  }
  return {start,stop}
}
