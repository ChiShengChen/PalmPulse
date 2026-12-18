import {fingerSamples} from './harmonics.js'
import {fingerCamera} from './contact-camera.js'
import {contactSeconds,fingerCSV} from './contact.js'
import {download} from './media.js'
import {contactReplay} from './contact-replay.js'
import {fingerRecord} from './contact-study.js'
import {colorLimit,colorWarning} from './contact-color.js'
import {trend,showReading} from './live-chart.js'
import {History} from './live-analysis.js'
import {experienceUI} from './experience-ui.js'
import {presenter} from './readout.js'
import {pulseNote} from './interpret.js'
import {translate,localize} from './i18n.js'
import {$,mint} from './visuals.js'

const status={
  opening:['正在開啟後鏡頭','請允許相機權限，等待預覽出現。'],
  lighting:['正在開啟補光燈','請讓閃光燈保持露出。'],
  waiting:['等待指腹覆蓋','指腹輕貼後鏡頭，讓整個預覽變紅。'],
  uncovered:['沒有完整覆蓋','輕貼正確的鏡頭。若看得到周圍，請換另一顆。'],
  dark:['光線太暗','確認燈光能照到指腹，或移到更明亮的地方。'],
  clipped:['通道曝光不足或飽和','輕移指腹，避開直射光。也可停止後改用環境光。'],
  motion:['亮度變動過大','輕放指腹，保持壓力穩定。正在重新取樣。'],
  gap:['影格不連續','請保持畫面開啟，正在重新取樣。'],
  slow:['幀率過低','請關閉其他使用相機的程式，或停止後更換鏡頭。'],
  settling:['調整曝光中','請固定手機和手指。'],
  collect:['正在擷取脈波','已偵測到覆蓋，請放鬆手指，維持不動。'],
  weak:['尚未找到穩定脈波','放輕指腹壓力，保持光線穩定。'],
  flicker:['可能有光源閃爍','多個通道同步變亮變暗。請避開閃爍的光源。'],
  ok:['已偵測到脈波','目前為暫估值。請保持不動，等候量測完成。'],
  colorOnly:['已保留色彩資料','相機已關閉。脈波未通過品質檢查，可查看色差或重新量測。'],
  done:['量測完成','已關閉相機，可移開手指。']
}
const errors={
  noCamera:'找不到可用的後鏡頭。請用手機瀏覽器開啟，或選擇其他後鏡頭。',
  denied:'相機權限未開啟。請在網站設定允許使用相機，或用手機瀏覽器直接開啟。',
  noLight:'無法確認這顆鏡頭可開燈，已關閉相機。可換另一顆後鏡頭，或在明亮處使用環境光。',
  lightLost:'補光燈已熄滅，已停止量測。請稍後再試或改用環境光。',
  interrupted:'無法取得連續影像，已停止量測。請確認相機未被占用，再試一次。',
  unsupported:'無法存取相機。請用手機瀏覽器直接開啟 HTTPS 線上版。',
  timeout:'已達 30 秒上限，未取得穩定讀值。相機已關閉，請移開手指，稍後再試。',
  timeoutLong:'已達 90 秒上限，未取得連續的 60 秒讀值。相機已關閉。',
  suspended:'畫面已切換，相機已關閉。請重新開始量測。',
  stopped:'量測已取消，相機已關閉。'
}
const lampText={
  on:'補光燈已開啟',off:'環境光',
  unconfirmed:'請確認補光燈已亮'
}
const text=(id,value)=>{
  const el=$(id)
  if(el.textContent!==translate(value))el.textContent=value
}

function trace(canvas,values,full){
  const w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(3,devicePixelRatio||1)
  if(!w||!h)return
  if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){
    canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)
  }
  const ctx=canvas.getContext('2d')
  ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h)
  const divisions=full?15:6
  ctx.beginPath()
  for(let i=1;i<divisions;i++){const x=w*i/divisions;ctx.moveTo(x,0);ctx.lineTo(x,h)}
  for(let i=1;i<6;i++){const y=h*i/6;ctx.moveTo(0,y);ctx.lineTo(w,y)}
  ctx.lineWidth=1;ctx.strokeStyle='#1b2d3e';ctx.stroke()
  if(values.length<2)return
  const extent=Math.max(.1,...values.map(Math.abs))
  ctx.beginPath()
  const n=Math.max(values.length-1,full?1:180)
  for(let i=0;i<values.length;i++){
    const x=w*(1-(values.length-1-i)/n),y=h*(.5-.41*values[i]/extent)
    if(!i)ctx.moveTo(x,y)
    else ctx.lineTo(x,y)
  }
  ctx.strokeStyle=mint;ctx.lineJoin='round';ctx.lineWidth=2;ctx.stroke()
}

export function fingerUI(navigate,changed){
  const replay=contactReplay()
  const card=experienceUI($('fingerExperience')),explain=presenter('fingerNote','fingertip')
  const zoneButtons=document.querySelectorAll('#fingerColors [data-zone]')
  const caution=$('fingerCautionText').textContent
  let rows=[],zone='a',duration=contactSeconds
  text('fingerColorLimit',colorLimit)
  function drawColors(){
    $('fingerQuick').hidden=!rows.length
    if(!rows.length){
      text('fingerIndex','');text('fingerColorStatus','')
      text('fingerEI','—');text('fingerMI','—')
      $('fingerColors').hidden=true
      return
    }
    $('fingerColors').hidden=false
    const last=rows.at(-1),period=completed?duration:Math.min(15,duration)
    const part=completed?rows:rows.filter(row=>row.t>=last.t-period)
    for(const [i,id,color] of [[0,'E','#ff8296'],[1,'M','#f4b373']]){
      text('finger'+id+'I',showReading(last[zone][i],zone==='diff'))
      trend($('fingerTrend'+id),part,zone,i,period,color,!completed)
    }
    const label=zone==='a'?'A':zone==='b'?'B':'A−B'
    $('fingerIndex').classList.toggle('warn',last[zone][0]==null)
    text('fingerIndex',last[zone][0]==null?'色彩取樣不足':
      label+' · EI '+showReading(last[zone][0])+' · MI '+showReading(last[zone][1]))
    const n=rows.filter(row=>row[zone][0]!=null).length
    $('fingerColorStatus').classList.toggle('warn',last[zone][0]==null)
    text('fingerColorStatus',last[zone][0]==null?colorWarning:
      'A 左側 · B 右側 · 有效樣本 '+n+' / '+rows.length)
  }
  function selectZone(key){
    zone=key
    for(const b of zoneButtons)b.setAttribute('aria-pressed',String(b.dataset.zone===zone))
    drawColors()
  }
  for(const b of zoneButtons)b.onclick=()=>selectZone(b.dataset.zone)
  const page=$('fingerPage'),video=$('fingerFeed'),selector=$('fingerDevice'),canvas=$('fingerTrace')
  let camera=null,completed=null,values=[],epoch=0
  function state(name,lamp){
    const [title,detail]=status[name]
    text('fingerState',title);text('fingerTip',detail)
    $('fingerLamp').hidden=!lamp
    text('fingerLampState',lampText[lamp]||'')
  }
  function draw(){
    if(page.hidden)return
    trace(canvas,values,!!completed)
    drawColors()
  }
  window.addEventListener('palmpulse-language',draw)
  new ResizeObserver(draw).observe(canvas)
  function display(r={},series=[],left=null,lamp,colors=[]){
    values=series;rows=colors
    text('fingerRaw',r.rgb?r.rgb.map((v,k)=>'RGB'[k]+' '+Math.round(v)).join('  '):'')
    if(r.code)state(r.done?(r.bpm?'done':'colorOnly'):r.code,r.done?null:lamp)
    if(r.seconds>=duration&&!r.done&&r.code==='weak')
      text('fingerTip','正持續檢查最新片段。請保持輕觸。')
    const metric=r.quality==='good'?'良好':r.quality==='fair'?'普通':['weak','slow','clipped','flicker'].includes(r.code)?'不足':'—'
    text('fingerRateLabel',r.bpm&&!r.done?'暫估脈率':'脈率估計')
    text('fingerRate',r.bpm?String(Math.round(r.bpm)):'—')
    text('fingerChannel',r.channel||'—')
    text('fingerFps',r.fps&&r.seconds>.25?r.fps.toFixed(1)+' fps':'—')
    text('fingerQuality',metric)
    $('fingerQuality').dataset.level=metric==='不足'?'weak':''
    const q=r.audit,box=$('fingerAudit')
    $('fingerReview').hidden=!(r.done&&r.bpm)
    box.hidden=!q
    box.textContent=q?'十秒複核分數 '+Math.round(q.score*100)+' / 100 · '+(q.pass?'已達探索門檻':'請穩定手指再測')+' · 分數非個人準確率':''
    $('fingerProgress').max=duration
    $('fingerProgress').value=Math.min(duration,r.seconds||0)
    text('fingerTime',Math.min(duration,Math.floor(r.seconds||0))+' / '+duration+' s')
    text('fingerSpan',r.done?duration+' s':series.length?'6 s':'')
    $('fingerEmpty').hidden=!!series.length
    text('fingerEmpty',r.done&&!r.bpm?'訊號不足':'等待指尖訊號')
    if(left!==null)text('fingerStopText','停止量測 · 自動停止倒數 '+Math.max(0,left)+' s')
    draw()
  }
  function controls(error){
    const busy=!!camera,done=!!completed
    page.dataset.state=done?'done':busy?'active':'idle'
    $('fingerSession').hidden=!busy&&!done
    $('fingerIntro').hidden=busy||done
    $('fingerStart').hidden=$('fingerAmbient').hidden=$('fingerLong').hidden=busy||done
    $('fingerCSV').disabled=$('fingerCompare').disabled=$('fingerSync').disabled=!completed?.bpm
    $('fingerTools').hidden=$('fingerNote').hidden=$('fingerColorCSV').hidden=!done
    text('fingerCautionText',busy&&duration===60?'環境光長時量測，補光燈關閉。相機最多開啟 90 秒，如感不適請立即停止。':caution)
    $('fingerAgain').hidden=$('fingerExports').hidden=!done
    $('fingerStop').hidden=!busy
    $('fingerCaution').hidden=done
    $('fingerHint').hidden=done
    $('fingerDeviceChoice').hidden=busy||done||selector.options.length<2
    $('fingerError').hidden=!error
    text('fingerError',errors[error]||'')
  }
  function start(torch,extended=false){
    if(camera||page.hidden||document.hidden)return
    const id=++epoch
    duration=extended?60:contactSeconds
    completed=null;display();selectZone('a')
    state('opening')
    text('fingerStopText','停止並關閉相機')
    camera=fingerCamera({video,media:navigator.mediaDevices,deviceId:selector.value,torch,extended,state,update:display,
      devices(list,selected){
        if(id!==epoch)return
        const choices=list.filter(d=>d.deviceId===selected||!/front|user facing|facetime|前置|前鏡/i.test(d.label))
        selector.replaceChildren()
        selector.add(new Option('自動選擇後鏡頭',''))
        if(choices.length>1)for(const [i,d] of choices.entries())selector.add(new Option(d.label||'Camera '+(i+1),d.deviceId))
        if(choices.length>1&&selected)selector.value=selected
        if(!camera)$('fingerDeviceChoice').hidden=!!completed||selector.options.length<2
      },
      finish(code,r,lamp){
        if(id!==epoch)return
        camera=null
        if(code==='done'){
          completed=fingerRecord(r,lamp);replay.set(r.bpm?completed:null)
          const stats=r.stats&&{...r.stats,early:+r.stats.early.toFixed(1),late:+r.stats.late.toFixed(1)}
          const note=pulseNote({...r,code:r.bpm?null:r.code,zones:stats?.zones??0,stats,span:r.seconds,fs:r.fps,
            reason:status.colorOnly[1],quality:!r.bpm?'不足':r.quality==='good'?'良好':'普通'})
          explain({...note,source:'指尖量測',experience:completed.experience})
          card(completed.experience,r.signal)
          controls();display(r,r.signal,null,lamp,r.colors.map(c=>c.row));changed(completed)
        }else{
          controls(extended&&code==='timeout'?'timeoutLong':code);display()
        }
      }
    })
    controls()
    camera.start()
  }
  $('fingerStart').onclick=()=>start(true)
  $('fingerAmbient').onclick=()=>start(false)
  $('fingerLong').onclick=()=>start(false,true)
  $('fingerStop').onclick=()=>camera?.stop()
  $('fingerAgain').onclick=()=>{
    completed=null;duration=contactSeconds;card(null);replay.set(null);changed(null);display();controls()
    window.scrollTo(0,0)
  }
  for(const button of page.querySelectorAll('[data-finger]')){
    button.onclick=()=>{if(completed)navigate(button.dataset.finger)}
  }
  $('fingerColorCSV').onclick=()=>{
    if(!completed)return
    const history=new History()
    for(const row of rows)history.push(row)
    download(new Blob([history.csv('fingertip')],{type:'text/csv;charset=utf-8'}),'PalmPulse-Fingertip-color-'+Date.now()+'.csv')
  }
  function save(asCSV){
    if(!completed)return
    const {bpm,fs,signal,channel,quality,fps,lamp}=completed
    const content=asCSV?fingerCSV(completed):JSON.stringify({
      source:'fingertip_camera_ppg',status:completed.code,estimated_bpm:bpm,quality:quality??null,channel,torch:lamp,
      ten_second_review:completed.audit??null,camera_fps:+fps.toFixed(2),resampled_hz:fs??null,ppg:Array.from(signal,v=>+v.toFixed(7)),
      approximate_timing:completed.approx,frame_gap:completed.frameGap,harmonics:completed.harmonics,experience:completed.experience,
      optical:{indices:['EI','MI'],notice:colorLimit,samples:rows},
      channels:{columns:['time_s','red','green','blue'],samples:fingerSamples(completed.frames)}
    },localize)
    download(new Blob([content],{type:asCSV?'text/csv;charset=utf-8':'application/json'}),
      'PalmPulse-Fingertip-'+Date.now()+(asCSV?'.csv':'.json'))
  }
  $('fingerCSV').onclick=()=>save(true)
  $('fingerJSON').onclick=()=>save(false)
  const close=()=>{replay.pause();camera?.stop('suspended')}
  document.addEventListener('freeze',close)
  return {close,draw,snapshot:()=>completed}
}
