import {workspace} from './workspace.js'
import {foundationUI} from './foundation-ui.js'
import {study,report,snapshot,baseline,readHistory,stiffness} from './study.js'
import {download} from './media.js'
import {example,examples,cameraInput,parseRecording,signalCSV} from './atlas.js'
import {comparison} from './atlas-bench.js'

const get=name=>document.getElementById('mx'+name)
const fmt=(v,p=1,u='')=>Number.isFinite(v)?v.toFixed(p)+u:'—'
const mint='#5de6cb',blue='#97bfff',gold='#ffc178',lilac='#cdacff',muted='#8194ac'
const names={'BUT-finger-0':'BUT · 手指靜止','BUT-finger-1':'BUT · 手指動作',
  'BUT-ear-0':'BUT · 耳部靜止','BUT-ear-1':'BUT · 耳部動作',wang:'王氏合成壓力波',load:'合成三階負載',double:'合成雙峰波',single:'合成單峰波',artifact:'合成雜訊',
  finger:'本次指尖',video:'影片取樣',import:'匯入檔案'}
const label=id=>names[id]||id
const errors={
  clock:'時間戳不連續或取樣不穩。請檢查取樣率、重複時間與缺幀。',
  quality:'找不到穩定且與來源相符的脈波。請固定手指、調整曝光或更換資料。',
  format:'無法讀取。請選擇 12 MB 以內的指尖 JSON 或 10–120 秒波形 CSV。下方列有格式。',
  beats:'一致的完整心搏不足。請延長量測、減少移動，或更換範例。'}
const metrics={crest:'上升時間',fall:'下降時間',width:'半高寬',notch:'切跡時間',
  delay:'D − S',ri:'RI',notchDepth:'切跡深度',sys:'切跡前面積',dia:'切跡後面積',
  b_a:'b/a',c_a:'c/a',d_a:'d/a',e_a:'e/a',agi:'AGI'}
const card=(head,html,cls='')=>`<section class="mx-card ${cls}"><h2>${head}</h2>${html}</section>`
const note=s=>`<p>${s}</p>`
const tag=(c,t)=>`<span class="mx-key"><i style="background:${c}"></i>${t}</span>`
const table=(cols,rows)=>`<div class="mx-scroll"><table><thead><tr>${cols.map(c=>'<th>'+c+'</th>').join('')}</tr></thead><tbody>${rows.map(row=>'<tr>'+row.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`
const stats=rows=>rows.map(([term,v,u])=>`<div><dt>${term}</dt><dd>${v} <small>${u||''}</small></dd></div>`).join('')
const pair=(a,b)=>`<div class="mx-pair">${a}${b}</div>`
const value=(key,v)=>fmt(v,['agi','b_a','c_a','d_a','e_a'].includes(key)?3:1,['ri','notchDepth'].includes(key)?'%':['crest','fall','width','notch','delay','sys','dia'].includes(key)?' ms':'')
const labeled=(name,v)=>`<span>${name}</span> <b>${v}</b>`
const footer=(a,b)=>`<div class="mx-axis"><span>${a}</span><span>${b}</span></div>`

function plot(data,{marks=[],h=162,band=null,w=420,strip=false}={}){
  const all=data.map(d=>d[0]).concat(band||[])
  let min=Infinity,max=-Infinity
  for(const a of all)for(const v of a){min=Math.min(v,min);max=Math.max(v,max)}
  const pad=strip?3:25
  const X=t=>+(9+(w-18)*t).toFixed(2)
  const Y=v=>+(h-pad-(h-2*pad)*(v-min)/(max-min||1)).toFixed(2)
  const path=v=>Array.from(v,(z,i)=>X(i/(v.length-1))+','+Y(z))
  let s=`<svg aria-hidden="true" class="mx-plot" viewBox="0 0 ${w} ${h}" ${strip?'preserveAspectRatio="none"':''}>`
  for(let i=0;i<=8;i++)s+=`<path d="M${X(i/8)} 4V${h-4}" stroke="#263646" stroke-dasharray="2 4"/>`
  if(band)s+=`<polygon points="${path(band[0]).concat(path(band[1]).reverse()).join(' ')}" fill="${mint}" opacity=".16"/>`
  for(const [v,c,width=2.3,dash=''] of data)s+=`<polyline points="${path(v).join(' ')}" fill="none" stroke="${c}" stroke-width="${width}" stroke-dasharray="${dash}" stroke-linejoin="round" stroke-linecap="round"/>`
  for(const [t,v,name,c,below] of marks){
    const x=X(t),y=Y(v),dy=below?19:-10
    s+=`<circle cx="${x}" cy="${y}" r="4" stroke="#0c1925" stroke-width="1.5" fill="${c}"/><text x="${x}" y="${y+dy}" text-anchor="middle" fill="${c}" font-size="13" font-weight="700">${name}</text>`
  }
  return s+'</svg>'
}
function metricTable(m,keys){
  return table(['指標','中位數','IQR','n'],keys.map(k=>{
    const item=m.metrics[k]
    return [metrics[k],value(k,item.value),value(k,item.iqr),item.n]
  }))
}
function shapeView(m,r){
  const b=m.representative,marks=[]
  for(const [i,name,c] of [[0,'O',mint],[b.s,'S',gold],[m.metrics.ri.value!=null?b.n:null,'N',blue],[m.metrics.ri.value!=null?b.d:null,'D',lilac],[b.size,'O′',mint]]){
    if(i!=null)marks.push([i/b.size,b.shape[Math.round(100*i/b.size)],name,c,name==='N'])
  }
  const view=plot([[m.mean,muted,1.5,'4 4'],[b.shape,mint]],{marks,band:[m.low,m.high],h:184})
  const legend=tag(mint,'代表拍 #'+b.ordinal)+tag(muted,'中位與第 10–90 百分位')
  const detail=tag(mint,'O 起點')+tag(gold,'S 收縮峰')+tag(blue,'N 切跡')+tag(lilac,'D 舒張峰')
  const apg=m.metrics.agi.value!=null?b.apg:null
  let apgPlot=''
  if(apg){
    const points=apg.points.map((k,i)=>[k/b.size,apg.curve[k],'abcde'[i],i%2?gold:blue,i%2])
    apgPlot=plot([[apg.curve,blue]],{marks:points,h:132})+footer('0 ms',fmt(b.ms,0,' ms'))
  }else apgPlot=note('需至少 100 Hz、可靠時鐘、切跡及依序可辨的五個極值。')
  const wave=card('單拍標記與變異',
    '<div class="mx-legend">'+legend+'</div>'+view+footer('0 ms',fmt(b.ms,0,' ms'))+
    '<div class="mx-legend">'+detail+'</div>'+
    (marks.length<5?note('未穩定辨識 N、D。需要精確時間、至少 50 Hz 與可重複的回升。')+'<button class="plain" data-example="double">用合成雙峰波查看全部標記 →</button>':'')+
    note('依起點對齊、週期正規化。陰影反映拍間差異，標記取自單拍。'))
  const derivative=card('加速度脈波 · APG',apgPlot+
    metricTable(m,['b_a','c_a','d_a','e_a','agi'])+note('AGI = (b − c − d − e) / a，僅描述二階導數形態。'))
  const readings=card('時距、反射與面積',metricTable(m,['crest','fall','width','notch','delay','ri','notchDepth','sys','dia'])+
    note('RI 為 D 與 S 的相對峰高比。面積依峰高正規化。n 是可用拍數，少於 4 拍或 40% 時隱藏統計量。')+
    `<div class="mx-height"><label for="mxHeight">身高 (cm)</label><input id="mxHeight" type="number" min="60" max="240" step="0.1" placeholder="—"><b id="mxSI">SI —</b></div>`+
    note('SI = 身高（公尺）÷ D 與 S 的時間差（秒）。身高只用於本次試算。'))
  return pair('<div>'+wave+derivative+'</div>',readings)+
    card('逐拍穩定度',`<dl class="mx-small">${stats([['波形相關',fmt(m.variability.similarity,3)],['波形標準差',fmt(m.variability.shapeSD,2,'%')],['振幅變異係數',fmt(m.variability.amplitudeCV,2,'%')],['間期變異係數',fmt(m.variability.intervalCV,2,'%')]])}</dl>`)
}

function fitView(m,fit,index){
  const f=fit.fits[index]
  const rows=fit.fits.map((a,j)=>[`<button data-fit="${j}" aria-pressed="${index===j}">${a.name}</button>`,fmt(a.fit,4),fmt(a.error,4),fmt(a.corr,4)])
  const traces=f.parts.map((v,j)=>[v,[blue,lilac,'#ec96ad'][j],1.6])
  const header=tag(mint,'保留拍')+tag(gold,'重建')+(traces.length?tag(blue,'分量'):'')
  return pair(card('同一段波形，四種模型',
    table(['選擇模型','擬合','保留','r'],rows)+note('按採用順序，奇數拍的中位波形用於擬合，偶數拍用於測試。兩欄都是峰高正規化 RMSE，越低越接近。')+
    note('依測試誤差排序。相鄰心搏互有關聯，結果只衡量這段訊號的形狀重現性。')),
    card(f.name,`<div class="mx-legend">${header}</div>`+plot([...traces,[fit.test,mint],[f.curve,gold,2.3,'5 4']],{h:196})+footer('0%','100%')+
      (f.params?table(['分量','峰位','振幅','寬度'],f.params.map((p,j)=>['P'+(j+1),fmt(p.mode*100,1,'%'),fmt(p.amplitude,3),fmt(p.width*100,1,'%')])):'')))+
      card('BIDMC · 125 Hz · '+comparison.fits[0].n+' / '+comparison.windows,
        table(['方法','擬合','保留','r','最低誤差段數'],comparison.fits.map(f=>[f.name,fmt(f.fit,4),fmt(f.error,4),fmt(f.corr,4),f.lowest]))+
        note('在原生 125 Hz 通過檢查的各段分別重做以上比較。先取各紀錄的平均，再等權平均。最後一欄統計各模型測試誤差最低的段數。'))+
      card('如何選方法',table(['方法','能回答的問題','主要限制'],[
        ['PPG / APG','起點、峰與切跡在哪裡','導數對雜訊敏感'],
        ['Fourier','多少諧波可重現形狀','階數受取樣率限制'],
        ['Gaussian PDA','對稱分量能否解釋峰形','多組參數可接近同一波形'],
        ['Gamma PDA','偏斜分量如何匹配長尾','無法定位反射血管'],
        ['HHSA / ICA','調變與多色通道分離','可能混入曝光與運動'],
        ['Haar / InfoNCE','哪筆範例形狀接近','相似性取決於特徵']]))
}

function ratesView(m,r,rates){
  const grid=table(['Hz','BPM','上升 ms','半寬 ms','RI %','AGI'],rates.map(v=>
    [fmt(v.hz,1),fmt(v.bpm),fmt(v.crest),fmt(v.width),fmt(v.ri),fmt(v.agi,3)]))
  const ref=r.hr?labeled('參考脈率',fmt(r.hr,0,' BPM'))+' · '+labeled('絕對差',fmt(Math.abs(m.bpm-r.hr),2,' BPM')):''
  const item=v=>fmt(v.mae,2)+(v.n?' <small>('+v.n+')</small>':'')
  const test=table(['Hz','採用段數','BPM','上升 ms','半寬 ms','RI pp'],
    comparison.rates.map(v=>[v.hz,v.accepted,item(v.bpm),...[v.crest,v.width,v.ri].map(a=>v.hz===125?'ref':item(a))]))
  return card('本次訊號 · 降採樣',note(ref)+grid+
    note('先抗混疊，再從原始訊號分別降採樣並重新找峰。僅列原生與可降低的頻率。低幀率不補點推算 APG。'))+
    card('BIDMC · '+comparison.records+' × 8 × 60 s',test+
    note('括號為有效配對段數。先算每筆紀錄的平均絕對誤差，再等權平均。脈率對照監護器心率，形態對照同段 125 Hz 結果。RI 單位為百分點。')+
    note('原生 125 Hz 通過 RI 條件的段數 '+comparison.rates[0].ri.n+' / '+comparison.windows+' · APG '+comparison.rates[0].agi.n+' / '+comparison.windows)+
    note('完整資料離線計算，內建三段只作互動示範。這是接觸式監護器的降採樣測試，未模擬相機曝光、缺幀或動作。'))
}
function frequencyView(m,r,h,c,order){
  const columns=['n','Aₙ/A₁','Δφ °','能量 %','Cₙ %','WCV %']
  const rows=h.rows.map((v,j)=>[`<button aria-pressed="${j===order}" data-order="${j}">H${j+1}</button>`,
    fmt(v.ratio,3),fmt(v.phase),fmt(v.power,2),fmt(v.cn,3),fmt(v.wcv,2)])
  const detail=h.rows[order],values=h.ratio.map(a=>a[order])
  const heat=h.ratio.map((a,i)=>a.map((v,j)=>`<rect x="${i}" y="${j}" width="1.03" height="1.03" fill="${j===order?gold:mint}" opacity="${Math.min(1,Math.sqrt(v)).toFixed(3)}"/>`).join('')).join('')
  const tile=`<svg class="mx-heat" aria-hidden="true" viewBox="0 0 ${h.ratio.length} ${h.rows.length}" preserveAspectRatio="none">${heat}</svg>`
  const spectrum=card('諧波比例與相位',table(columns,rows)+
    note('點選階次查看趨勢。形狀頻譜以基頻正規化，Δφ = φₙ − nφ₁。王氏 Cₙ 與 WCV 僅在原始光強或壓力基線可用時顯示。'))
  const trend=card('H'+(order+1)+' / H1 · '+labeled('變異係數',fmt(detail.cv,2,'%')),
    plot([[values,gold]],{h:116})+footer('#1','#'+values.length)+tile+footer('H1 → H'+h.rows.length,labeled('頻譜熵',fmt(h.entropy,2,' bit')))+
    note('橫向是採用拍，縱向是諧波階次。亮度表示振幅比，橘色標出所選階次。'))
  const phase=card('雙頻譜與雙相干',
    (h.pairs.length?table(['i + j','|B|','b²'],h.pairs.slice(0,5).map(p=>[p.i+' + '+p.j,fmt(p.bispectrum,5),fmt(p.b2,3)])):
      note('至少需 24 個可靠心搏及足夠的諧波能量。'))+
    note('跨拍檢查 i、j 與 i+j 的相位關係。固定的非正弦波也能產生高雙相干，無法據此推論因果。'))
  const breaths=card('呼吸調變與相位一致性',
    (c?table(['來源','次／分','峰值占比'],c.rows.map(a=>[a.key,fmt(a.bpm),fmt(a.q,3)]))+
     (c.pairs.length?table(['配對','PLV','視窗數'],c.pairs.map(p=>[p.a+' × '+p.b,fmt(p.plv,3),p.n])):note('未找到穩定且頻率一致的配對。'))+
     (r.rr?note(labeled('呼吸參考',fmt(r.rr,1,' / min'))):''):
     note('需要 45 秒以上、時鐘可靠且連續的資料。手機請使用 60 秒環境光模式。'))+
    note('AM、DC 和 IBI 分別為振幅、基線與脈搏間期。沒有 RESP 時只比較脈波內的代理訊號。PLV 使用不重疊的 10 秒窗，短紀錄可能高估一致性。'))
  return pair(spectrum,'<div>'+trend+phase+'</div>')+breaths
}
function aiView(a,s,index){
  const xy=a.points.map(p=>p.xy),colors=[mint,gold,lilac]
  const scale=(k,len)=>{
    const axis=xy.map(p=>p[k]),lo=Math.min(...axis),hi=Math.max(...axis)
    return v=>12+(v-lo)*len/(hi-lo||1)
  }
  const x=scale(0,396),y=scale(1,190)
  const dots=a.points.slice().reverse().map(p=>`<circle cx="${x(p.xy[0])}" cy="${y(p.xy[1])}" r="${p.selected?4.6:3.5}" fill="${colors[p.label]}" opacity="${p.selected?1:.52}" stroke="${p.selected?'#f2fffd':'none'}"><title>${label(p.id)} · #${p.beat}</title></circle>`).join('')
  const map=card('UMAP · k-means',`<svg class="mx-plot" viewBox="0 0 420 214">${dots}</svg>`+
    '<div class="mx-legend">'+colors.map((c,i)=>tag(c,'K'+(i+1)+' · '+a.points.filter(p=>p.label===i).length)).join('')+'</div>'+
    note('白框為目前心搏，其餘為內建參考拍。以八維向量分三群，二維位置僅供視覺探索。')+
    note(labeled('偏離本段模板的拍數',a.outliers.length)+' '+a.outliers.slice(0,8).map(b=>'#'+b.beat).join(' ')))
  const rows=a.matches.map((v,j)=>[`<button data-match="${j}" aria-pressed="${j===index}">${v.name}</button>`,label(v.nearest.id),fmt(v.nearest.score,3)])
  const search=card('相似波形搜尋',table(['特徵','最近範例','cos θ'],rows)+
    plot([[a.matches[index].nearest.shape,gold,2,'4 4'],[a.mean,mint]],{h:142})+
    '<div class="mx-legend">'+tag(mint,'目前波形')+tag(gold,label(a.matches[index].nearest.id))+'</div>'+
    note('比較標準化波形、二階 Haar 散射與合成資料訓練的對比編碼器。各方法的分數尺度不同，相似性不具診斷意義。'))
  const mod=card('調變頻譜',table(['方法','FM Hz','AM Hz','峰值 %'],s.hhsa.map(row=>[row.name,fmt(row.carrier,2),fmt(row.mod,2),fmt(row.peak,2)]))+
    note(labeled('中央片段',fmt(s.seconds,1,' s')))+note('兩種 HHSA 使用相同訊號，列出最強調變格點。學習式版本只以合成調變訓練。'))
  const ica=card('多通道分離',
    (s.ica.length?table(['方法','BPM','峰值 %','|r|'],s.ica.map(row=>[row.name,fmt(row.bpm),fmt(row.share),fmt(row.corr,3)])):
     note('FastICA 與 Neural ICA 需要三個未飽和、線性獨立的 RGB 通道。單通道資料不做分離。'))+
    note('顯示頻譜最集中的分量與原脈波的絕對相關。'))
  return pair(search,map)+pair(mod,ica)+card('模型來源',
    note('InfoNCE 使用合成脈波訓練。PaPaGei-S 分頁可檢視十秒特徵與跨受試者比較。')+
    '<button id="mxToModel" class="plain">PaPaGei-S →</button>')
}

const historyKey='palmpulse.methods.v1'
function historyView(r,s,saved,blocked,confirm,ws){
  const m=s.m,v=m.variability,a=m.metrics,levels=s.levels(),current=snapshot(r,s,Date.now(),ws.contextRead())
  const notes=[
    ['遲、數','脈搏週期',fmt(60000/m.bpm,0,' ms')],
    ['滑、澀','二階差分 RMS',fmt(a.roughness.value,4)],
    ['弦','上升時間與半高寬',fmt(a.crest.value,0)+' / '+fmt(a.width.value,0,' ms')],
    ['洪、細','振幅與正規化面積',fmt(a.amp.value,4)+' / '+fmt(a.area.value,0,' ms')],
    ['結、代、促','偏長與偏短間期',v.long+' / '+v.short],
    ['浮沉、虛實','穩定負載層級',levels.length||'—']]
  const tcm=card('脈象研究假說',
    note('以下是可研究的形態對照。未經辨證驗證，不自動判定脈象、疾病或體質。')+
    table(['傳統詞彙','候選特徵','本段'],notes)+
    note('長短間期以全部候選間期中位數的 ±20% 計數，可能是漏拍或誤峰。振幅受鏡頭與接觸影響，不可跨裝置比較。')+
    (levels.length?table(['kPa','振幅','n'],levels.map(l=>[l.kpa,fmt(l.amp,3),l.n])):
      note('浮沉與虛實需要實測壓力。含 load_kpa 的壓力檔需至少三個穩定層級，每級五拍。手機亮度無法代替按壓負載。')))
  let rows=[]
  try{rows=readHistory(localStorage)}catch{blocked=true}
  const prior=baseline(current,rows.filter(a=>a.when!==saved))
  const fields=['BPM','上升 ms','半寬 ms','r','A₂/A₁','A₃/A₁','頻譜熵']
  const buttons=`<div class="mx-actions"><button id="mxSave" class="btn" ${!current||saved||blocked?'disabled':''}>${saved?'已儲存':'儲存本次摘要'}</button><button id="mxHistory" class="plain" ${rows.length?'':'disabled'}>JSON (${rows.length})</button><button class="plain" id="mxDelete" ${rows.length?'':'disabled'}>${confirm?'確認清除全部':'清除紀錄'}</button></div>`
  const matches=prior.matching
  const history=card('個人基準與變化',
    note('按下儲存才會在這個瀏覽器保留摘要、情境和正規化單拍，最多一百筆。共用裝置請留意隱私。')+ws.historyControls(!current||saved||blocked)+buttons+
    (blocked?note('瀏覽器無法儲存，請使用 JSON 匯出。'):'')+
    (!current?note('內建範例不寫入歷史。請選自己的量測或匯入檔案。'):
      note(labeled('相符的過去紀錄',matches.length))+
      table(['特徵','本次','基準','z*'],prior.metrics.map((v,i)=>[fields[i],fmt(v.value,i>2?3:1),fmt(v.med,i>2?3:1),fmt(v.z,2)]))+
      (matches.length>1?plot([[matches.map(v=>v.bpm),mint]],{h:100})+footer(new Date(matches[0].when).toLocaleDateString(),'BPM · '+new Date(matches.at(-1).when).toLocaleDateString()):'')+
      note('依來源類型、部位、照明、通道、取樣率、時鐘和階數配對。至少三筆計算中位數，MAD 非零才顯示穩健 z 分數。匯入資料請自行確認量測條件相同。')))
  return pair(tcm,history)+ws.trends(rows,saved)
}
function saveFile(name,data){
  const csv=typeof data==='string'
  download(new Blob([csv?data:JSON.stringify(data,null,2)],{type:csv?'text/csv;charset=utf-8':'application/json'}),
    'PalmPulse-'+name+'-'+Date.now()+(csv?'.csv':'.json'))
}

export function methodUI(finger,video,measure){
  let id='',current=null,s=null,imported=null,prefer=false,request=0,tab='shape'
  let fit=0,match=0,order=1,height='',saved=0,blocked=false,confirm=false
  const input=get('Input'),content=get('Content')
  const query=new URL(location.href).searchParams
  let start=examples.includes(query.get('sample'))?query.get('sample'):''
  const route=query.get('view')
  if(route==='papagei')tab='foundation'
  else if(route==='report'||route==='rgb'||Array.from(get('Tabs').children).some(b=>b.dataset.view===route))tab=route
  function select(key){
    if(key!=='foundation')model.pause()
    ws.leave();tab=key;confirm=false;render()
  }
  const ws=workspace({get,fmt,card,note,plot,footer,pair,table,tag,saveFile,refresh:render,go:select})
  content.onchange=ws.selectChange
  get('Report').onclick=()=>{select('report');get('Content').scrollIntoView({block:'start'})}
  const model=foundationUI({get,card,fmt,note,tag,table,plot,footer,pair,saveFile,
    refresh:()=>{if(tab==='foundation')render()}})
  function options(){
    const list=[...(finger()?['finger']:[]),...(!video()?.demo&&video()?.frames?.length?['video']:[]),
      ...(imported?['import']:[]),...examples]
    input.replaceChildren(...list.map(k=>new Option(label(k),k)))
  }
  function render(){
    if(!s||s.reason)return
    const m=s.m
    for(const b of get('Tabs').children)b.setAttribute('aria-pressed',String(b.dataset.view===(tab==='rgb'?'bench':tab)))
    if(tab==='shape'){
      content.innerHTML=shapeView(m,current)
      const h=get('Height')
      h.value=height
      h.oninput=()=>{
        height=h.value
        get('SI').textContent='SI '+fmt(stiffness(m.metrics.delay.value,+height),2,' m/s')
      }
      h.oninput()
    }else if(tab==='fit')content.innerHTML=fitView(m,s.fit(),fit)
    else if(tab==='rates')content.innerHTML=ratesView(m,current,s.rates())
    else if(tab==='spectrum')content.innerHTML=frequencyView(m,current,s.spectral(),s.breathing(),order)
    else if(tab==='foundation')content.innerHTML=model.view()
    else if(tab==='ai')content.innerHTML=aiView(s.features(),s.sources(),match)
    else if(tab==='history')content.innerHTML=historyView(current,s,saved,blocked,confirm,ws)
    else content.innerHTML=ws.view(tab)
  }
  function show(key){
    ++request;id=key;input.value=id
    fit=match=saved=0;order=1;height='';blocked=confirm=false
    current=key==='import'?imported:key==='finger'?cameraInput(finger()):key==='video'?cameraInput(video(),true):example(key)
    const r=current
    s=study(r)
    model.reset(s.reason?null:r)
    ws.reset(r,s,request===1&&query.get('paired')==='1'&&query.get('sample')===key)
    get('Report').disabled=!!s.reason
    const m=s.m
    get('Error').hidden=!s.reason
    get('Result').hidden=get('JSON').disabled=!!s.reason
    get('CSV').disabled=!r.x
    get('Error').textContent=s.reason?errors[s.reason]||errors.format:''
    get('Info').textContent=[r.kind==='bidmc'?'PhysioNet · ODC-By 1.0 · PPG + RESP':label(id),
      r.channel,r.x?fmt(r.x.length/r.fs,1,' s'):null,r.x?fmt(r.fs,1,' Hz'):null,
      r.hr?'參考脈率 '+r.hr+' BPM':null,r.rr?'參考呼吸 '+r.rr+' / min':null,
      r.approx?'近似時間，已隱藏細部標記':null].filter(Boolean).join(' · ')
    content.replaceChildren();get('Stats').replaceChildren();get('Strip').replaceChildren()
    if(!s.reason){
      const x=r.x.slice(0,Math.round(r.fs*6)),stride=Math.max(1,Math.floor(x.length/700))
      get('Strip').innerHTML=plot([[x.filter((_,i)=>i%stride===0),mint,1.8]],{w:920,h:58,strip:true})+footer('0 s','6 s')
      get('Stats').innerHTML=stats([['逐拍脈率',fmt(m.bpm),'BPM'],['採用拍數',m.beats.length,'/ '+m.candidates],['上升時間',fmt(m.metrics.crest.value,0),'ms'],['切跡與次峰',m.metrics.ri.n,'/ '+m.beats.length]])
      render()
    }
  }
  function open(contact){
    options()
    const key=prefer?'video':contact?'finger':id||start||input.value
    start=''
    prefer=false
    if(!s||id!==key||contact)show(key)
    else{input.value=id;render()}
  }
  function clear(key){
    if(imported?.id===key)imported=null
    if(id!==key&&current?.id!==key)return
    id='';s=null;current=null;height='';request++
    model.reset(null)
    ws.reset(null,null);get('Report').disabled=true
    for(const k of ['Strip','Stats','Content','Info'])get(k).replaceChildren()
    get('Result').hidden=true
  }
  function loadText(text){
    imported=parseRecording(text);options();show('import')
  }
  async function importFile(file){
    if(!file)return
    const token=++request
    let text=''
    if(file.size<=12e6)try{text=await file.text()}catch{/* Render a format error. */}
    if(token===request)loadText(text)
  }
  get('Tabs').onclick=e=>{
    const b=e.target.closest('button[data-view]')
    if(b)select(b.dataset.view)
  }
  content.onclick=e=>{
    const button=e.target.closest('button')
    if(!button||!s||s.reason)return
    if(button.id==='mxToModel'){tab='foundation';render();get('Tabs').scrollIntoView();return}
    if(tab==='foundation')return model.click(button)
    if(button.dataset.ws)return ws.click(button)
    ws.remember()
    const d=button.dataset
    if(d.example)return show(d.example)
    if(d.fit!==undefined)fit=+d.fit
    if(d.order!==undefined)order=+d.order
    if(d.match!==undefined)match=+d.match
    if(['mxHistory','mxSave','mxDelete'].includes(button.id)){
      try{
        const rows=readHistory(localStorage)
        if(button.id==='mxHistory')return saveFile('History',rows)
        if(button.id==='mxSave'&&!saved){
          const row=snapshot(current,s,Date.now(),ws.contextRead())
          if(row){localStorage.setItem(historyKey,JSON.stringify([...rows,row].slice(-100)));saved=row.when}
          confirm=false
        }
        if(button.id==='mxDelete'){
          if(confirm){localStorage.removeItem(historyKey);saved=0}
          confirm=!confirm
        }
      }catch{blocked=true}
    }
    render()
    if(button.hasAttribute('data-order')||button.hasAttribute('data-match')||button.hasAttribute('data-fit'))
      content.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true})
  }
  input.onchange=()=>show(input.value)
  get('Measure').onclick=measure
  get('Import').onclick=()=>get('File').click()
  get('File').onchange=e=>{importFile(e.target.files[0]);e.target.value=''}
  get('JSON').onclick=()=>{
    if(s&&!s.reason)saveFile('Methods-'+id,{...report(current,s,+height),foundation:model.result(),referenceCheck:ws.reference(),context:ws.contextRead()})
  }
  get('CSV').onclick=()=>{if(current?.x)saveFile('Signal-'+id,signalCSV(current))}
  return {currentRecord:()=>current,network:()=>model.result(),useRecord:r=>{imported=r;options();show("import")},open,clear,select,pause:model.pause,importFile,loadText,showExample:key=>{options();show(key)},preferVideo:()=>{prefer=true}}
}
