import {palmGeometry,nextCapture} from './palm-field.js'
import {words,fmt} from './studio-plots.js'
import {pixelBox} from './sites.js'
const t=words,$=x=>document.getElementById(x)
let retry=null,previous=null
export function retake(part){
  retry=part
  $('camera').click()
}
export function captureHome(r){
  const home=$('pcHome')
  home.innerHTML=`<div class="pc-brand"><button data-pc="trial7">${t('驗證','Trials')} 7.0</button><div><strong>${t('手掌量測','Palm recording')}</strong><span>${r.demo?t('固定鏡頭，讓五指與一圈背景入鏡','Keep the camera still and leave a border around your hand'):t('影片已載入，點選時間窗檢查分區品質','Clip loaded. Inspect region quality by window.')}</span></div></div>
  <div class="pc-tasks"><button data-pc="camera">${t('智慧拍攝','Guided capture')}</button><button data-pc="goExplore">${t('掌面地圖','Palm maps')}</button><button data-pc="goAnalysis">${t('逐拍工作區','Beat desk')}</button><button data-pc="goResearch">${t('研究中心','Research')}</button></div>`
  if(!r.demo&&previous){
    const msg=document.createElement('p')
    msg.textContent=previous+' · '+t('獨立重測','Separate retake')+' · '+(r.bpm?fmt(r.bpm)+' BPM':t('未通過','Withheld'))
    home.append(msg)
  }
  home.onclick=e=>{const id=e.target.closest('button')?.dataset.pc;if(id==='trial7')window.dispatchEvent(new Event('palmpulse-trial'));else if(id)$(id).click()}
}
function ring(value,text){
  $('pcRing').style.setProperty('--v',Math.max(0,Math.min(100,value))+'%')
  $('pcRing').textContent=text
}
export function beginGuidance(resize){
  const root=$('pcPanel')
  root.hidden=false
  root.innerHTML=`<div class="pc-summary"><div id="pcRing" aria-hidden="true"></div><output id="pcAdvice"></output>
    <button id="pcFull" type="button" aria-pressed="false">${t('全螢幕','Full view')}</button></div>
    <div class="pc-checks"><label><input type="checkbox" id="pcSmart">${t('穩定即停 · 最快 16 秒','Adaptive · 16 s minimum')}</label>
    ${navigator.vibrate?'<label><input id="pcBuzz" type="checkbox">'+t('震動提示','Vibration')+'</label>':''}</div>`
  $('pcFull').onclick=()=>{
    const on=$('capture').classList.toggle('pc-full')
    $('pcFull').setAttribute('aria-pressed',on)
    $('pcFull').textContent=on?t('還原','Restore'):t('全螢幕','Full view')
    requestAnimationFrame(resize)
  }
  ring(0,'—')
  $('pcAdvice').textContent=t('等待影格','Waiting for frames')
  root.dataset.retry=retry||''
  retry=null
}
export function endGuidance(){
  $('pcPanel').hidden=true;$('capture').classList.remove('pc-full')
  $('pcOutline').hidden=true
}
export function alignment(f,v,target,state){
  if(!$('pcAdvice'))return
  const p=palmGeometry(f),c=$('pcOutline')
  const ratio=Math.min(v.clientWidth/v.videoWidth,v.clientHeight/v.videoHeight)
  const [x,y,w,h]=pixelBox(target,v.videoWidth,v.videoHeight)
  Object.assign(c.style,{width:w*ratio+'px',height:h*ratio+'px',left:v.offsetLeft+(v.clientWidth-ratio*v.videoWidth)/2+x*ratio+'px',top:v.offsetTop+(v.clientHeight-ratio*v.videoHeight)/2+y*ratio+'px'})
  c.hidden=false
  const g=c.getContext('2d')
  g.clearRect(0,0,c.width,c.height)
  if(p){
    const dot=(pt,r)=>{g.beginPath();g.arc((pt.x+.5)*c.width/f.W,(pt.y+.5)*c.height/f.H,r,0,2*Math.PI);g.fill()}
    g.fillStyle='#60f6d6';dot(p,6);p.tips.forEach(v=>dot(v,4))
    g.beginPath();g.arc((p.x+.5)*c.width/f.W,(p.y+.5)*c.height/f.H,p.r*c.width/f.W,0,Math.PI*2)
    g.strokeStyle='#bdfff3';g.lineWidth=2;g.stroke()
  }
  const value=state.reason==='ready'?100:state.reason==='waiting'?Math.round(50*state.seconds):0
  ring(value,value+'%')
  $('pcAdvice').textContent=($('pcPanel').dataset.retry||t('構圖穩定度','Framing'))+' · '+t('亮度 ','Light ')+Math.round(f.light)+'/255 · '+t('輪廓尖點 ','Tips ')+(p?.tips.length||0)
}
export function recordGuidance(rec){
  rec.auto=$('pcSmart')?.checked||false
  rec.feedback=$('pcBuzz')?.checked||false
  rec.retry=$('pcPanel').dataset.retry
  rec.status={rates:[]}
  for(const el of $('pcPanel').querySelectorAll('input'))el.disabled=true
  $('pcOutline').hidden=true
  ring(0,'SQI')
}
export function recordProgress(rec,seconds,score=null){
  if(score){
    rec.status=nextCapture(rec.status,score,seconds,rec.limit,rec.auto)
    ring(score.sqi,'SQI '+score.sqi)
    rec.tip=score.bpm?t('保持不動','Hold still'):score.status==='motion'?t('固定手腕','Support wrist'):score.status==='light'?t('穩定光源','Use steady light'):t('調整構圖','Check framing')
  }
  const remain=rec.auto?Math.max(0,Math.min(rec.limit-seconds,Math.max(16-seconds,(rec.next-seconds)+2*(2-rec.status.rates.length)))):rec.limit-seconds
  const label=rec.auto?(rec.status.extended?t('延長中','Extending'):t('最快剩餘','Earliest stop')):t('剩餘','Remaining')
  $('pcAdvice').textContent=(rec.tip||t('正在收集波形','Acquiring'))+' · '+label+' '+Math.max(0,Math.ceil(remain))+' s'
    +(rec.auto?' · '+rec.status.rates.length+'/3':'')
  if(rec.status.stop||seconds>=rec.limit){
    if(rec.feedback)navigator.vibrate?.([40,60,40])
    return true
  }
  return false
}
export function finishedTake(rec){previous=rec?.retry||null}
