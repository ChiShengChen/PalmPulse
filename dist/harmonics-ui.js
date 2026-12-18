import {readHarmonics,harmonicDemo,harmonicCSV,videoHarmonics} from './harmonics.js'
import {download} from './media.js'
import {tau} from './spectral.js'

const el=id=>document.getElementById('ha'+id)
const write=(id,value)=>{el(id).textContent=value}
const fmt=(n,places=2,suffix='')=>Number.isFinite(n)?n.toFixed(places)+suffix:'—'
const asPct=n=>fmt(n,n>0&&n<.1?4:n<1?3:2)
const names=['心包經','肝經','腎經','脾經','肺經','胃經','膽經','膀胱經','大腸經','三焦經','小腸經','心經']
const sourceNames={fingertip:'本次指尖',video:'影片取樣',fingertip_json:'指尖檔案',pressure_csv:'壓力檔案',demo:'合成壓力示範',file:'匯入檔案'}
const errors={
  quality:'找不到穩定且與原量測相符的脈率。無法分拍，請重新量測或換一份資料。',
  format:'請匯入含逐幀 RGB 的 PalmPulse 指尖 JSON 或原始壓力 CSV。',
  filtered:'這份 PPG CSV 已經濾波，無法還原原始基線。請匯入指尖量測頁匯出的 JSON。',
  length:'請選 8–120 秒的連續資料，最多 120001 筆。',
  rate:'取樣率需介於 12 和 1000 Hz。',
  size:'檔案超過 8 MB。',
  baseline:'缺少有效基線。壓力需保留原始正值，光學通道需避免過曝或過暗。',
  timestamps:'時間須以秒遞增，且不可有長時間中斷。',
  beats:'可用的完整拍數不足。請穩定取樣，確認曝光與時間戳後再試。',
  grid:'這段影片使用近似的逐格定位，無法驗證原始取樣率。請改用指尖量測。',
  zones:'影片中持續可用的分區不足三區。請重新取景或改用指尖量測。'
}

function label(n){
  const mode=el('Mapping').value
  if(mode==='none'||mode==='legacy'&&n===11)return ''
  return names[mode==='legacy'&&!n?11:n]
}
function svgPart(svg,tag,attributes){
  const child=document.createElementNS('http://www.w3.org/2000/svg',tag)
  for(const [key,value] of Object.entries(attributes))child.setAttribute(key,value)
  svg.append(child)
}
function path(svg,values,className,beats=null){
  let d='',move=true
  for(let i=0;i<values.length;i++){
    const y=values[i]
    if(y===null){move=true;continue}
    if(i&&beats&&beats[i].index!==beats[i-1].index+1)move=true
    d+=(move?'M':'L')+(6+i*408/(values.length-1)).toFixed(2)+' '+y.toFixed(2)
    move=false
  }
  svgPart(svg,'path',{d,class:className})
}
function trend(beats,n,index){
  const svg=el('Trend')
  svg.replaceChildren()
  const data=beats.map(b=>b.terms[n-1]?.cn_pct??null)
  const good=data.filter(Number.isFinite),min=Math.min(...good),max=Math.max(...good)
  const scale=Math.max(max-min,max*.001,1e-9),center=(max+min)/2
  write('Range',asPct(min)+' – '+asPct(max)+' %')
  write('From','#'+beats[0].index)
  write('Until','#'+beats.at(-1).index)
  const y=data.map(v=>v===null?null:48-71*(v-center)/scale)
  path(svg,y,'ha-line',beats)
  for(const [i,v] of y.entries())if(v!==null){
    svgPart(svg,'circle',{cx:6+408*i/(y.length-1),cy:v,r:index===i?5:2.4,class:index===i?'ha-marker':'ha-dot'})
  }
}
function waveform(beat,n,rows){
  const svg=el('Wave')
  svg.replaceChildren()
  const terms=beat.terms.filter(t=>t.phase_deg!==null&&rows[t.n-1].cn_pct!==null)
  const angle=(t,x)=>t.cn_pct*Math.cos(tau*(t.n*x-t.phase_deg/360))
  const build=f=>Array.from({length:181},(_,i)=>f(i/180))
  const sum=build(x=>terms.reduce((v,t)=>v+angle(t,x),0))
  const selected=build(x=>angle(beat.terms[n-1],x))
  const max=Math.max(...sum.map(Math.abs),...selected.map(Math.abs),1e-9)
  const y=v=>62.5-54*v/max
  path(svg,[62.5,62.5],'ha-zero')
  path(svg,sum.map(y),'ha-total')
  path(svg,selected.map(y),'ha-line')
  write('Term','C'+n+' · '+fmt(n/beat.period_s,2,' Hz'))
}

export function harmonicUI(getFinger,getVideo,measure){
  let report=null,source='',order=1,request=0
  const slider=el('Beat')
  const visible=()=>report.orders.filter(x=>x.cn_pct!==null)
  function detail(){
    const summary=report.orders[order-1],beats=report.beats
    write('Name',['C'+order,label(order)].filter(Boolean).join(' · '))
    write('Ratio',asPct(summary.cn_pct)+'%')
    write('CV',fmt(summary.wcv_pct,1,'%'))
    write('Angle',fmt(summary.pn_deg,1,'°'))
    write('SD',fmt(summary.phase_sd_deg,1,'°'))
    el('Prev').disabled=order===1
    el('Next').disabled=order===visible().length
    for(const row of el('Rows').children)row.setAttribute('aria-pressed',String(+row.dataset.order===order))
    const index=+slider.value,b=beats[index],term=b.terms[order-1]
    slider.style.setProperty('--p',100*index/(beats.length-1)+'%')
    trend(beats,order,index)
    write('Point','#'+b.index+' · '+fmt(b.start_s,2,' s')+' · '+(term?asPct(term.cn_pct)+'%':'—'))
    const show=term?.phase_deg!=null
    el('WaveBlock').hidden=!show
    if(show)waveform(b,order,report.orders)
    else el('Wave').replaceChildren()
    const notes=[]
    if(!term)notes.push('此拍取樣不足。請拖曳至另一拍。')
    if(report.approximate_timing)notes.push('時間戳為近似值，不顯示相位與單拍重建。')
    else if(summary.reason==='phase')notes.push('相位分散或有效拍不足，不顯示平均相位。')
    else if(summary.reason==='negligible'||term&&term.phase_deg===null)notes.push('振幅接近零，相位無法確定。')
    if(summary.wcv_pct>=50)notes.push('此階逐拍波動大，可能受雜訊干擾。')
    if(show)notes.push('兩線共用振幅尺度，已扣除基線。')
    write('DetailNote',notes.join(' '))
  }
  function select(n,focus=false){
    order=n
    if(!report.beats[+slider.value].terms[n-1])slider.value=report.beats.findIndex(b=>b.terms[n-1])
    detail()
    if(focus&&matchMedia('(max-width: 840px)').matches)el('Detail').scrollIntoView({block:'nearest'})
  }
  function profile(){
    const {orders,beats}=report,rows=el('Rows')
    rows.replaceChildren()
    write('DCLabel',['C0',label(0),'基線 A0'].filter(Boolean).join(' · '))
    write('DC',fmt(report.dc_mean,2)+' '+(report.kind==='optical'?'亮度':'mmHg'))
    const available=visible(),max=Math.max(...available.map(x=>x.cn_pct),1e-9)
    for(const row of orders){
      const button=document.createElement('button')
      button.className='ha-row'
      button.dataset.order=row.n
      button.disabled=row.cn_pct===null
      const add=(tag,str)=>{
        const child=document.createElement(tag)
        child.textContent=str
        button.append(child)
        return child
      }
      const name=add('span','C'+row.n)
      const meridian=document.createElement('small')
      meridian.textContent=label(row.n)
      name.append(meridian)
      const bar=add('span','')
      const fill=document.createElement('i')
      fill.style.width=(row.cn_pct||0)/max*100+'%'
      bar.append(fill)
      add('b',asPct(row.cn_pct))
      add('span',fmt(row.wcv_pct,1))
      button.onclick=()=>select(row.n,true)
      rows.append(button)
    }
    write('Count','C1 – C'+available.length)
    write('Sampling',available.length<orders.length?'點選各階查看細節。取樣不足的階次顯示「—」，不代表振幅為零。':'點選各階查看逐拍變化。高階成分較容易受到雜訊干擾。')
    write('Beats',beats.length+' / '+report.candidates)
    write('Bpm',fmt(report.bpm,1,' BPM'))
    write('Fs',fmt(report.native_hz,1,' Hz'))
    select(order)
  }
  let original=null
  function display(kind,r,text=null){
    original=text
    request++
    source=kind;report=r
    write('Source',sourceNames[kind]+(r.channel?' · '+r.channel:''))
    el('Source').classList.toggle('ha-demo',kind==='demo')
    el('Demo').hidden=kind==='demo'
    write('Context',kind==='demo'?'這是 75 BPM 的合成波形，未使用你的量測。可選指尖量測或匯入舊資料。':
      kind==='pressure_csv'?'依檔案的壓力與時間欄位計算，無法核實感測器校準。僅供研究。':
      kind==='file'?'資料只在本機處理。':
      '光學振幅比受照明與曝光影響，不能當作橈動脈壓力或用於中醫診斷。')
    el('Result').hidden=!!r.reason
    el('Error').hidden=!r.reason
    write('Error',errors[r.reason]||'')
    el('Guide').open=!!r.reason
    if(r.reason)return
    slider.max=r.beats.length-1
    slider.value=Math.floor(r.beats.length/2)
    order=1
    profile()
  }
  function video(){
    display('video',videoHarmonics(getVideo()))
  }
  function open(contact,preferVideo=false){
    el('Video').hidden=!!getVideo().demo
    if(contact)display('fingertip',contact.harmonics)
    else if(preferVideo&&!el('Video').hidden)video()
    else if(!report){
      const current=getFinger()
      if(current)display('fingertip',current.harmonics)
      else if(!el('Video').hidden)video()
      else display('demo',harmonicDemo())
    }
  }
  function clear(kind){
    if(kind!==source)return
    source='';report=null;request++
    el('Rows').replaceChildren()
    el('Trend').replaceChildren()
    el('Wave').replaceChildren()
    el('Result').hidden=true
  }
  async function importFile(file){
    if(!file)return
    const token=++request
    if(file.size>8000000)return display('file',{reason:'size'})
    try{
      const input=await file.text()
      if(token!==request)return
      const r=readHarmonics(input)
      display(r.kind==='pressure'?'pressure_csv':r.kind==='optical'?'fingertip_json':'file',r,input)
    }catch{if(token===request)display('file',{reason:'format'})}
  }
  function save(csv){
    if(!report||report.reason)return
    const content=csv?harmonicCSV(report,source):JSON.stringify({source,...report},null,2)
    download(new Blob([content],{type:csv?'text/csv;charset=utf-8':'application/json'}),
      'PalmPulse-Harmonics-'+source+'-'+Date.now()+(csv?'.csv':'.json'))
  }
  el('Mapping').onchange=profile
  el('Prev').onclick=()=>select(order-1)
  el('Next').onclick=()=>select(order+1)
  el('Back').onclick=()=>el('Spectrum').scrollIntoView({block:'start'})
  el('Demo').onclick=()=>display('demo',harmonicDemo())
  el('Measure').onclick=measure
  el('Video').onclick=video
  el('Import').onclick=()=>el('File').click()
  el('File').onchange=e=>{importFile(e.target.files[0]);e.target.value=''}
  el('CSV').onclick=()=>save(true)
  el('JSON').onclick=()=>save(false)
  slider.oninput=detail
  el('Trend').onclick=event=>{
    const box=el('Trend').getBoundingClientRect()
    slider.value=Math.round(((event.clientX-box.left)*420/box.width-6)/408*(report.beats.length-1))
    detail()
  }
  return {open,importFile,clear,selection:()=>({source,original})}
}
