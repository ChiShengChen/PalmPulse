import {localize} from './i18n.js'
import {icon} from './icons.js'
import {download} from './media.js'
import {manualPair} from './experience.js'

const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v))
const fmt=(n,k=1)=>Number.isFinite(n)?String(+n.toFixed(k)):'—'
const mint='#57e7cc',gold='#ffc47f'
const pad=16

// One card per signal view. The sample grid belongs to that view only.
export function experienceUI(el){
  el.classList.add('experience','panel')
  el.setAttribute('aria-label','脈波經驗對照')
  el.innerHTML=`
    <div class="ex-head"><h2><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M5 3h13a1 1 0 0 1 1 1v17H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2M4 19a2 2 0 0 1 2-2h13M7 10h2l1.5-3 2.5 6 1.5-3H16"/></svg>脈波經驗對照</h2>
      <span class="ex-source"></span>
      <button class="ex-save">${icon('download')}匯出卡片</button>
    </div>
    <div class="ex-columns">
      <div class="ex-list">
        <div class="ex-block">
          <div class="ex-row"><b class="ex-label">脈率</b><span class="ex-state"></span></div>
          <div class="ex-reading"><strong></strong><span>BPM</span><span class="ex-diff"></span></div>
        </div>
        <div class="ex-block">
          <div class="ex-row"><b>光學脈峰間距</b><span class="ex-ppi"></span></div>
          <p>筆記 RR &gt; 10 的算法與單位待確認，暫不判讀。</p>
        </div>
        <div class="ex-block">
          <div class="ex-row"><b>脈波 S–T 筆記</b><span class="ex-refs">300 ／ 400 ／ 500</span></div>
          <p>原儀器的標點和單位待確認，暫不分級。</p>
        </div>
      </div>
      <div class="ex-trace">
        <div class="ex-row ex-top"><b>S–T 間距</b><span class="ex-manual">手動標記</span><strong class="ex-dt">— ms</strong>
          <button class="ex-clear" aria-label="清除 S、T 標記">${icon('reset')}重設</button></div>
        <div class="ex-empty">訊號不足，無法標記。請選取有效片段或重新拍攝。</div>
        <div class="ex-work">
          <canvas role="slider" tabindex="0" aria-label="脈波時間尺，左右鍵移動，按 Enter 依序標記 S 和 T" aria-orientation="horizontal"></canvas>
          <div class="ex-nav">
            <button class="ex-prev" aria-label="上一段脈波">${icon('down')}</button>
            <input type="range" aria-label="移動脈波時間尺" min="0" step="1" value="0">
            <button class="ex-next" aria-label="下一段脈波">${icon('down')}</button>
          </div>
          <div class="ex-row ex-hints"><span class="ex-position" aria-live="polite"></span><span class="ex-step"></span></div>
        </div>
      </div>
    </div>
    <details><summary>中醫經驗筆記 · 僅供觀察，無法判定疾病風險</summary>
      <p>86 BPM 是筆記參考值。僅在脈率嚴格大於 100 BPM 時標示超過，活動與情緒都可能影響脈率。此處未判定是否處於靜息狀態。</p>
      <p>光學間距取自通過逐搏品質檢查的相鄰脈峰。影像沒有心電圖 R 波，無法直接套用 RR 規則。手動 S–T 只量取濾波後波形上兩點的時間差，濾波、掉格和重取樣都可能影響結果。</p>
      <p>這些數值無法判定心律不整、心肌梗塞、血栓、情緒或甲狀腺疾病。全片與選取時段的波形各自標記。更換影片或分析區間前，請先匯出要保留的紀錄。</p>
    </details>`
  const get=q=>el.querySelector(q)
  const canvas=get('canvas'),slider=get('input'),prev=get('.ex-prev'),next=get('.ex-next')
  const clear=get('.ex-clear'),status=get('.ex-position'),duration=get('.ex-dt')
  let card=null,signal=null,first=0,width=0,s=null,cursor=null
  const time=i=>card.startS+i/card.fs
  const stamp=i=>time(i).toFixed(3)+' s'
  const message=()=>{
    const pair=card.pulseST.manual
    if(pair)return 'S  '+stamp(pair.sIndex)+'　T  '+stamp(pair.tIndex)
    if(s!==null)return 'S  '+stamp(s)+'　請在右側點選 T'
    return '在同一拍上依序點選 S、T 兩點'
  }
  function paint(){
    if(!card?.available||!canvas.clientWidth)return
    const w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(devicePixelRatio||1,3)
    canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)
    const g=canvas.getContext('2d')
    g.scale(d,d)
    const series=signal.slice(first,first+width+1)
    const min=Math.min(...series),max=Math.max(...series),pair=card.pulseST.manual
    const x=i=>pad+(w-pad*2)*(i-first)/width
    const y=i=>h-30-(h-65)*(signal[i]-min)/(max-min||1)
    const last=first+width,divs=w<440?3:6
    g.strokeStyle='#1d3041';g.fillStyle='#8ea8bc';g.font='12px system-ui'
    for(let j=0;j<=divs;j++){
      const i=first+width*j/divs,u=x(i)
      g.beginPath();g.moveTo(u,26);g.lineTo(u,h-22);g.stroke()
      g.textAlign=!j?'left':j===divs?'right':'center'
      g.fillText(fmt(time(i),2)+(j===divs?' s':''),u,h-6)
    }
    if(pair){
      const l=x(pair.sIndex),r=x(pair.tIndex)
      g.fillStyle='rgba(91,206,210,.12)';g.fillRect(l,24,r-l,h-46)
      g.strokeStyle='#93d2da';g.beginPath();g.moveTo(l,16);g.lineTo(r,16);g.stroke()
    }
    g.beginPath()
    for(let i=first;i<=last;i++)i===first?g.moveTo(x(i),y(i)):g.lineTo(x(i),y(i))
    g.lineJoin='round';g.strokeStyle=mint;g.lineWidth=2;g.stroke()
    const fill=g.createLinearGradient(0,28,0,h-23)
    fill.addColorStop(0,'rgba(84,232,204,.19)');fill.addColorStop(1,'rgba(84,232,204,.01)')
    g.lineTo(x(last),h-22);g.lineTo(x(first),h-22);g.closePath();g.fillStyle=fill;g.fill()
    for(let i=first;i<=last;i++){
      g.fillStyle='#83ead8';g.beginPath();g.arc(x(i),y(i),1.6,0,2*Math.PI);g.fill()
    }
    if(cursor!==null&&!pair){
      g.strokeStyle='#7996b1';g.lineWidth=1;g.setLineDash([3,3])
      g.beginPath();g.moveTo(x(cursor),26);g.lineTo(x(cursor),h-22);g.stroke();g.setLineDash([])
      g.fillStyle='#e1f0fa';g.beginPath();g.arc(x(cursor),y(cursor),3,0,Math.PI*2);g.fill()
    }
    for(const [k,i,color] of [['S',s,mint],['T',pair?.tIndex,gold]]){
      if(i==null)continue
      const u=x(i),v=y(i)
      g.strokeStyle=color;g.lineWidth=1.5;g.beginPath();g.moveTo(u,24);g.lineTo(u,h-22);g.stroke()
      g.fillStyle=color;g.beginPath();g.arc(u,v,5,0,2*Math.PI);g.fill()
      // Keep adjacent labels readable even if the marks are one sample apart.
      const near=pair&&x(pair.tIndex)-x(pair.sIndex)<25
      const dx=near?(k==='S'?-11:11):0
      g.beginPath();g.arc(clamp(u+dx,11,w-11),15,10,0,2*Math.PI);g.fill()
      g.fillStyle='#0a1921';g.font='bold 13px system-ui';g.textAlign='center'
      g.fillText(k,clamp(u+dx,11,w-11),19)
    }
    canvas.setAttribute('aria-valuemin',first)
    canvas.setAttribute('aria-valuemax',last)
    canvas.setAttribute('aria-valuenow',cursor??first)
    canvas.setAttribute('aria-valuetext',stamp(cursor??first))
  }
  function refresh(error=''){
    const pair=card.pulseST.manual
    clear.disabled=s===null
    slider.disabled=!!pair
    prev.disabled=!!pair||first===0
    next.disabled=!!pair||first>=Number(slider.max)
    slider.value=first
    slider.style.setProperty('--p',(first/Math.max(1,Number(slider.max))*100)+'%')
    slider.setAttribute('aria-valuetext',stamp(first))
    status.textContent=error||message()
    duration.textContent=pair?'約 '+Math.round(pair.durationMs)+' ms':'— ms'
    paint()
  }
  function move(to){
    if(!card?.available||card.pulseST.manual)return
    first=clamp(to,0,Number(slider.max))
    if(s!==null&&(s<first||s>=first+width))s=null
    cursor=null;refresh()
  }
  function mark(index){
    if(!card?.available||card.pulseST.manual)return
    if(s===null){
      if(index===first+width)return refresh('請在末格之前標 S，為 T 留出位置。')
      s=index
    }else{
      const measured=manualPair(card,s,index)
      if(!measured)return refresh('T 必須晚於 S，請在 S 的右側點選。')
      card.pulseST.manual=measured
    }
    cursor=null;refresh()
  }
  const indexAt=e=>{
    const box=canvas.getBoundingClientRect()
    return first+Math.round(width*clamp((e.clientX-box.left-pad)/(box.width-2*pad),0,1))
  }
  canvas.onclick=e=>mark(indexAt(e))
  canvas.onpointermove=e=>{
    if(card?.available&&!card.pulseST.manual&&e.pointerType==='mouse'){
      cursor=indexAt(e);paint()
    }
  }
  canvas.onpointerleave=()=>{cursor=null;paint()}
  canvas.onkeydown=e=>{
    if(!card?.available||card.pulseST.manual)return
    if(!['ArrowRight','ArrowLeft','Enter',' ','Home','End'].includes(e.key))return
    e.stopPropagation();e.preventDefault()
    const i=cursor??s??first
    if(e.key==='Enter'||e.key===' '){mark(i);return}
    cursor=clamp(e.key==='Home'?first:e.key==='End'?first+width:i+(e.key==='ArrowRight'?1:-1),first,first+width)
    paint()
  }
  slider.oninput=()=>move(slider.valueAsNumber)
  prev.onclick=()=>move(first-Math.round(width/2))
  next.onclick=()=>move(first+Math.round(width/2))
  clear.onclick=()=>{s=cursor=null;card.pulseST.manual=null;refresh()}
  get('.ex-save').onclick=()=>{
    if(!card)return
    const data=JSON.stringify({application:'PalmPulse',version:'2.2.0',experience:card},localize,2)
    download(new Blob([data],{type:'application/json'}),'PalmPulse-'+card.source+'-'+card.scope+'-notes.json')
  }
  new ResizeObserver(paint).observe(canvas)
  return function update(record,values){
    card=record;signal=values;s=cursor=null;first=0
    if(!card){el.hidden=true;return}
    el.hidden=false
    const full=card.scope==='recording',rate=card.rate,a=rate.deltaBpm
    get('.ex-refs').textContent=card.pulseST.references.join(' ／ ')
    get('.ex-source').textContent=(card.source==='fingertip'?'接觸式 PPG':card.source==='demo'?'合成示範':'本機影片')+' · '+(full?(card.source==='fingertip'?'全段':'全片'):'分析區間')+' · '+card.target.label
    get('.ex-label').textContent=card.source==='fingertip'?'脈率估計':full?'全片脈率':'區間脈率中位數'
    get('.ex-reading strong').textContent=fmt(rate.bpm,2)
    get('.ex-diff').textContent=a===null?'筆記參考 86 BPM':a===0?'與筆記參考值 86 相同':'較參考值 86 '+(a>0?'高 ':'低 ')+fmt(Math.abs(a),2)+' BPM'
    get('.ex-state').textContent=rate.over100===null?'未判讀':rate.over100?'超過 100 BPM':'未超過 100 BPM'
    get('.ex-state').classList.toggle('above',rate.over100===true)
    get('.ex-ppi').textContent=card.opticalPpi.count?'中位數 '+fmt(card.opticalPpi.medianMs,0)+' ms':!card.available?'未判讀':card.timing!=='sample_grid'?'時間精度不足':card.sampleCount/card.fs<30?'需至少 30 秒':'有效間期不足'
    get('.ex-empty').hidden=card.available
    get('.ex-work').hidden=!card.available
    clear.hidden=!card.available;duration.textContent='— ms'
    if(!card.available)return
    width=Math.max(1,Math.min(card.sampleCount-1,Math.round(card.fs*2.4)))
    slider.max=card.sampleCount-1-width
    const timing={estimated:'估算時間 · ',gaps:'有缺格 · ',low_rate:'低取樣率 · '}
    get('.ex-step').textContent=(timing[card.timing]||'')+'每格 '+fmt(card.stepMs)+' ms'
    refresh()
  }
}
