import {anatomyUI} from './ppg-anatomy.js'
import {$} from './visuals.js'
import {download} from './media.js'
import {clamp,sample} from './rppg.js'
import {illustrations,examples,landmarks,profileFromSignal,compareWaves,parsePPG,exampleCSV,comparisonCSV} from './ppg.js'
import {drawComparison,chartPosition,thumbnail} from './ppg-chart.js'

const label=(el,content)=>{el.textContent=content}
const pressed=(el,state)=>el.setAttribute('aria-pressed',String(state))
const fmt=(x,d=1,s='')=>Number.isFinite(x)?+x.toFixed(d)+s:'—'
const csv=(text,stem)=>download(new Blob(['\ufeff'+text],{type:'text/csv;charset=utf-8'}),'PalmPulse-'+stem+'.csv')
function timing(r){
  if(r.demo)return 'generated'
  if(r.offline||r.approx)return 'estimated'
  if(r.frames?.some((f,i,a)=>i&&f.time-a[i-1].time>=.115))return 'gaps'
  return r.fs<23.5?'low_rate':'measured'
}
function sources(pulse,sync){
  const single={id:'pulse_'+pulse.target.site,name:(pulse.demo?'示範':'影片')+' · '+pulse.target.label,
    kind:'pulse',demo:!!pulse.demo,fs:pulse.fs,start:pulse.start,bpm:pulse.bpm,
    signal:pulse.signal,reason:pulse.reason,timing:timing(pulse)}
  const tracks=sync?.tracks.map(t=>({id:'sync_'+t.id+'_'+t.target.site,
    name:(sync.source==='simulation'?'示範':'同步')+' '+t.id+' · '+t.target.label,
    kind:'sync',demo:sync.source==='simulation',fs:sync.fs,start:sync.start,bpm:t.bpm,
    signal:t.signal,reason:t.reason,timing:sync.timing}))||[]
  return [single,...tracks]
}
function add(parent,type,content,css=''){
  const el=document.createElement(type)
  if(content)label(el,content)
  if(css)el.className=css
  parent.append(el)
  return el
}
export function ppgUI(getPulse,getSync,video,openSync,getFinger=()=>null){
  const chart=$('pgChart'),selects=[$('pgA'),$('pgB')],offset=$('pgOffset'),box=$('ppgImport')
  const demos=illustrations(),slots=[null,null]
  const diagram=anatomyUI($('pgAnatomy'),demos[0].profile)
  function compare(){
    $('pgCompare').scrollIntoView({block:'start'})
  }
  $('pgJump').onclick=compare
  $('pgTop').onclick=()=>window.scrollTo(0,0)
  const shapes=new Map(demos.map(t=>[t.id,t]))
  let available=new Map(),pair,view,reference,prevPulse=null,prevSync=null
  let mode='beat',cursor=.43,selected=['clear','filtered']
  function reveal(){
    if(chart.getBoundingClientRect().top<0)chart.closest('.pg-main').scrollIntoView({block:'start'})
  }
  const pointButtons=landmarks.map(point=>{
    const btn=add($('pgPoints'),'button')
    add(btn,'b',point.key)
    const text=add(btn,'span')
    add(text,'strong',point.name);add(text,'small',point.en);add(text,'span',point.detail)
    btn.onclick=()=>{
      if(!selected.includes('clear'))selected[0]='clear'
      mode='beat';cursor=point.at/100;update();reveal()
    }
    return btn
  })
  const cards=examples.map(example=>{
    const btn=add($('pgExamples'),'button'),c=add(btn,'canvas')
    c.setAttribute('aria-hidden','true')
    const text=add(btn,'span')
    add(text,'strong',example.name);add(text,'small',example.caption)
    btn.onclick=()=>{
      selected=['clear',example.id]
      mode=example.id==='fast'?'time':'beat'
      cursor=example.id==='broad' ? .29 : example.id==='fast' ? .5 : .43
      update();reveal()
    }
    return {c,btn,example}
  })
  function drawCards(){
    for(const {c,example} of cards){
      const two=[demos[0],shapes.get(example.id)]
      thumbnail(c,two.map(t=>example.id==='fast'?t.signal.slice(0,141):t.profile))
    }
  }
  function move(v){
    cursor=clamp(v,0,1)
    const beat=mode==='beat',scale=beat?100:4
    const at=(cursor*scale).toFixed(beat?1:2)+(beat?'%':' s')
    const title=(beat?'單拍進度 ':'經過時間 ')+at
    const values=view.curves.map((v,i)=>'AB'[i]+' '+(v?sample(v,cursor*(v.length-1)).toFixed(2):'—'))
    label($('pgRead'),title)
    const readout=$('pgValues')
    readout.replaceChildren()
    add(readout,'small','相對振幅')
    values.forEach((s,i)=>add(readout,'span',s,i?'pg-b':'pg-a'))
    chart.setAttribute('aria-valuemax',String(scale))
    chart.setAttribute('aria-valuenow',(cursor*scale).toFixed(2))
    chart.setAttribute('aria-valuetext',title+'，相對振幅 '+values.join('，'))
    pointButtons.forEach((btn,i)=>pressed(btn,reference>=0&&Math.abs(cursor-landmarks[i].at/100)<.0001))
    drawComparison(chart,view,cursor,reference)
  }
  function redraw(){
    if($('ppgPage').hidden||!view)return
    move(cursor);drawCards();diagram()
  }
  new ResizeObserver(redraw).observe(chart)
  function renderStats(){
    const target=$('pgStats')
    target.replaceChildren()
    const metric=(name,values)=>{
      const group=add(target,'div')
      add(group,'dt',name)
      const line=add(group,'dd')
      values.forEach((v,i)=>{
        if(i)add(line,'small',' / ')
        add(line,'span',v,values.length===1?'':i?'pg-b':'pg-a')
      })
    }
    if(mode==='beat'){
      metric('主峰位置',view.metrics.map(m=>fmt(m?.peak,1,'%')))
      metric('半高寬',view.metrics.map(m=>fmt(m?.width,1,'%')))
      metric('形狀相關 r',[view.r==null?'—':view.r.toFixed(3)])
    }else{
      metric('脈率 BPM',pair.map(t=>t.profile?fmt(t.bpm):'—'))
      metric('取樣率 Hz',pair.map(t=>fmt(t.fs)))
      metric('顯示長度',['4 秒'])
    }
  }
  function render(){
    const beat=mode==='beat'
    view=compareWaves(pair,mode,Number(offset.value))
    offset.max=view.maxOffset;offset.value=view.offset
    offset.style.setProperty('--p',100*view.offset/(view.maxOffset||1)+'%')
    $('pgWindow').hidden=beat||!view.maxOffset
    label($('pgFrom'),view.offset.toFixed(2)+' s')
    const missing=view.curves.map((v,i)=>v?'':'AB'[i]+' 區 · '+(pair[i].reason||'此段振幅沒有變化，請移動起點。')).filter(Boolean)
    $('pgAlert').hidden=!missing.length
    label($('pgAlert'),missing.join('　'))
    $('ppgSave').disabled=!!missing.length
    renderStats();move(cursor)
  }
  function update(){
    pair=selected.map((id,i)=>{
      const t=available.get(id)
      selects[i].value=id
      const hint=t.timing==='estimated'?' · 估算時間':t.timing==='gaps'?' · 有缺格':t.timing==='low_rate'?' · 低取樣率':''
      const meta=t.profile?fmt(t.bpm,1,' BPM')+(t.count?' · '+t.count+' 拍':'')+hint:'訊號不足'
      label($('pgInfo'+'AB'[i]),meta)
      return t
    })
    offset.value=0
    const beat=mode==='beat'
    pressed($('pgBeat'),beat);pressed($('pgTime'),!beat)
    const synthetic=pair.filter(t=>t.demo).length
    label($('ppgBadge'),['本機資料','含合成示意','合成示意'][synthetic])
    reference=beat?selected.indexOf('clear'):-1
    $('pgPoints').classList.toggle('pg-b',reference===1)
    label($('pgGuideHint'),reference<0?'點選下方任一位置，在單拍圖中載入雙峰示意。':'點選下方位置，對照 '+('AB'[reference])+' 線上的字母。')
    const example=selected[0]==='clear'&&examples.find(e=>e.id===selected[1])
    cards.forEach(({btn,example:e})=>pressed(btn,example===e))
    const extra=pair.some(t=>t.kind==='sync')?'同步資料取自上次選定的區間。':''
    const tip=example?example.text:beat?'每條曲線各自縮放至 0–1。比較主峰位置和寬度時，請同時留意取樣率與濾波差異。':'橫軸從各自的紀錄起點算起。波形僅供比較節奏，部位延遲請到「同步比較」查看。'
    label($('pgTip'),tip+extra)
    render()
  }
  function menu(records){
    available=new Map()
    const items=[['教學示意',demos],['目前取樣',records],['已匯入 CSV',slots.filter(Boolean)]]
    selects.forEach(select=>select.replaceChildren())
    for(const [name,group] of items){
      if(!group.length)continue
      const lists=selects.map(select=>{const g=add(select,'optgroup');g.label=name;return g})
      for(const t of group){
        available.set(t.id,t)
        lists.forEach(list=>list.append(new Option(t.name,t.id)))
      }
    }
    selected=selected.map((id,i)=>available.has(id)?id:demos[i].id)
    if(selected[0]===selected[1])selected[1]=selected[0]==='clear'?'filtered':'clear'
    update()
  }
  let records=[],prevFinger=null
  function open(){
    let focusData=false
    const pulse=getPulse(),sync=getSync(),finger=getFinger()
    if(pulse.signal!==prevPulse||sync!==prevSync||finger!==prevFinger){
      records=sources(pulse,sync).map(t=>profileFromSignal(t))
      if(pulse.signal!==prevPulse&&!pulse.demo){
        selected=['clear',records[0].id]
        focusData=true
      }
      else if(sync!==prevSync&&sync&&sync.source!=='simulation'&&sync.source!=='fingertip'){
        focusData=true
        const tracks=records.slice(1)
        selected=[tracks.find(t=>t.id.startsWith('sync_'+sync.base+'_')).id]
        selected.push(tracks.find(t=>t.id!==selected[0]).id)
      }
      if(finger)records.push(profileFromSignal({id:'finger',kind:'contact',name:'指尖量測 · 相機 PPG',
        signal:finger.signal,fs:finger.fs,bpm:finger.bpm,start:0,timing:finger.approx?'estimated':finger.frameGap?'gaps':finger.fps<23.5?'low_rate':'resampled'}))
      prevPulse=pulse.signal;prevSync=sync;prevFinger=finger
      menu(records)
    }
    redraw()
    if(focusData)compare()
  }
  for(const [i,select] of selects.entries())select.onchange=()=>{
    if(select.value===selected[1-i])selected[1-i]=selected[i]
    selected[i]=select.value;update()
  }
  $('pgBeat').onclick=()=>{mode='beat';cursor=.43;update()}
  $('pgTime').onclick=()=>{mode='time';cursor=.5;update()}
  offset.oninput=render
  function drag(event){
    const rect=chart.getBoundingClientRect()
    let pos=chartPosition(rect.width,event.clientX-rect.left)
    if(reference>=0){
      const close=landmarks.find(p=>Math.abs(pos-p.at/100)*(rect.width-49)<7)
      if(close)pos=close.at/100
    }
    move(pos)
  }
  chart.onpointerdown=e=>{if(e.button===0){chart.setPointerCapture(e.pointerId);drag(e)}}
  chart.onpointermove=e=>{if(chart.hasPointerCapture(e.pointerId))drag(e)}
  chart.onkeydown=e=>{
    const step=mode==='beat' ? .005 : .0025
    const choices={ArrowLeft:cursor-step,ArrowRight:cursor+step,ArrowDown:cursor-step,ArrowUp:cursor+step,Home:0,End:1}
    if(Object.hasOwn(choices,e.key)){e.preventDefault();move(choices[e.key])}
  }
  $('ppgSave').onclick=()=>csv(comparisonCSV(pair,view),'Compare-'+mode+'-'+Date.now())
  $('pgSample').onclick=()=>csv(exampleCSV(),'Synthetic-PPG')
  function showImport(){
    $('pgImportError').hidden=true
    $('pgForget').hidden=!slots.some(Boolean)
    $('pgSlot').value=slots[1]&&!slots[0]?'0':'1'
    $('pgInvert').checked=false
    box.showModal()
  }
  $('ppgLoad').onclick=showImport
  $('pgVideo').onclick=()=>{box.close();video()}
  $('pgSync').onclick=()=>{box.close();openSync()}
  $('pgChoose').onclick=()=>{$('pgFile').value='';$('pgFile').click()}
  $('pgForget').onclick=()=>{
    slots.fill(null);$('pgFile').value=''
    selected=['clear','filtered'];mode='beat';cursor=.43
    menu(records);box.close()
  }
  let loadId=0
  box.addEventListener('close',()=>{loadId++;$('pgChoose').disabled=false;$('pgFile').value=''})
  async function importFile(file){
    if(!file)return
    if(!box.open)showImport()
    const token=++loadId
    const slot=Number($('pgSlot').value),inverted=$('pgInvert').checked
    $('pgChoose').disabled=true
    try{
      if(file.size>4*1024*1024)throw Error('CSV 需小於 4 MB。')
      const text=await file.text()
      if(!box.open||token!==loadId)return
      const t=parsePPG(text,inverted)
      const letter='AB'[slot],id='csv_'+letter
      slots[slot]={...t,id,name:(t.demo?'示範 ':'')+'CSV '+letter+(inverted?' · 反向':'')}
      if(selected[1-slot]===id)selected[1-slot]='clear'
      selected[slot]=id
      menu(records);box.close();compare()
    }catch(err){
      if(!box.open||token!==loadId)return
      label($('pgImportError'),err.message||'讀取失敗，請確認 CSV 格式。')
      $('pgImportError').hidden=false
    }finally{if(token===loadId)$('pgChoose').disabled=false}
  }
  $('pgFile').onchange=()=>importFile($('pgFile').files[0])
  function showFinger(){
    if(!available.has('finger'))return
    selected=['clear','finger'];mode='beat';cursor=.43;update();compare()
  }
  return {open,importCSV:importFile,showFinger,clearFinger(){
    if(prevFinger||prevSync?.source==='fingertip')open()
  }}
}
