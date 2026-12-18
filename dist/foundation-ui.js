import {eligibility} from './foundation.js'
import {summarizeVectors,vectorCSV} from './foundation-data.js'
import {spec} from './encoder-spec.js'
import {probes} from './probe-results.js'
import {fields30} from './field-results.js'

const info={
  weights:'權重不符。請選用原始 papagei_s.pt，檔案大小與 SHA-256 都必須相符。',
  rate:'需要 25–500 Hz 且至少有完整十秒的波形。',
  modality:'此模型用於光學脈波。請改選 BIDMC 或指尖 PPG。',
  timing:'取樣時鐘不穩或有缺幀。請穩定重測或使用連續取樣的 PPG。',
  flat:'有片段缺少有效變化，未輸出特徵。',
  crypto:'此瀏覽器無法驗證權重。請用支援 Web Crypto 的瀏覽器開啟。',
  failed:'無法啟動本機推論。請檢查瀏覽器是否支援背景運算。'
}
const labels={ratios:'A₂/A₁ + CV',HHSA:'HHSA',neural:'Neural HHSA',Morlet:'Morlet',mean:'訓練集均值',shape:'單拍形態',Haar:'Haar',InfoNCE:'InfoNCE',Welch:'Welch', 'PaPaGei-S':'PaPaGei-S'}
const accent='#63e9ce',sky='#a5c5ff',orange='#ffb97c'
const button=(key,name,active=false)=>`<button type="button" data-net="${key}" aria-pressed="${active}">${name}</button>`
function heat(rows,index){
  const max=Math.max(1e-9,...rows.map(x=>Math.max(...x.map(Math.abs))))
  // Each column encodes one feature. All windows share a symmetric scale.
  let svg=`<svg class="net-heat" viewBox="0 0 512 ${rows.length*18}" preserveAspectRatio="none" aria-hidden="true">`
  rows.forEach((row,i)=>{
    const bins=Array(34).fill('')
    row.forEach((v,k)=>{
      const b=(v<0?0:17)+Math.min(16,Math.round(16*Math.sqrt(Math.abs(v)/max)))
      bins[b]+='M'+k+' '+(i*18)+'h1v16h-1z'
    })
    bins.forEach((d,k)=>{
      if(d)svg+=`<path fill="${k<17?sky:orange}" opacity="${.1+.9*(k%17)/16}" d="${d}"/>`
    })
  })
  return svg+`<rect x="1" y="${index*18+1}" width="510" height="14" fill="none" stroke="${accent}" stroke-width="1.6"/></svg>`
}
export function foundationUI({get,card,fmt,note,tag,table,plot,footer,pair,saveFile,refresh}){
  let input=null,data=null,weights=null,worker=null,progress='',error='',selected=0,rate=0,target='hr'
  const fileInput=get('Weights')
  function stop(){
    worker?.terminate();worker=null;progress=''
  }
  function reset(r){
    stop();input=r;selected=0;error=''
    data=r?summarizeVectors(r):null
  }
  function fail(code){
    stop()
    if(code==='weights')weights=null
    error=Object.hasOwn(info,code)?code:'failed'
    refresh()
  }
  function run(){
    if(!weights||!input||worker||eligibility(input))return
    if(weights.size!==spec.size)return fail('weights')
    try{
      error='';progress='驗證權重中'
      const task=new Worker('./foundation-worker.js',{type:'module'})
      worker=task
      task.onmessage=({data:payload})=>{
        if(worker!==task)return
        if(payload.error)return fail(payload.error)
        if(payload.rows){
          data=summarizeVectors(input,payload.rows);stop();refresh()
        }else{
          progress=payload.done+' / '+payload.total
          const p=get('Progress')
          if(p)p.textContent=progress
        }
      }
      task.onerror=()=>{if(worker===task)fail('failed')}
      task.postMessage({x:input.x,fs:input.fs,file:weights})
      refresh()
    }catch{fail('failed')}
  }
  fileInput.onchange=()=>{
    const selectedFile=fileInput.files[0]
    fileInput.value=''
    if(!selectedFile||!input)return
    stop();weights=selectedFile
    if(weights.size!==spec.size)return fail('weights')
    run()
  }
  function tools(){
    const reason=eligibility(input)
    const status=data?.mode==='on_device'?'裝置推論完成':data?'內建結果':'尚未運算'
    const actions=worker?button('cancel','取消運算'):reason?'':weights?
      button('run','執行推論')+button('unload','卸載權重'):
      button('load','載入本機權重')
    const text=data?.mode==='bundled'?'這段範例已用原始權重算好。可載入權重重算，核對兩者的差異。':
      '每十秒輸出一個 512 維向量。訊號與權重只在此裝置處理，關閉分頁即釋放。'
    return `<div class="mx-card net-intro"><div class="net-bar"><h2>PaPaGei-S <span class="net-status">${status}</span></h2>
      <div class="net-group">${worker?'<span id="mxProgress" role="status">'+progress+'</span>':''}${actions}</div></div>
      ${reason||error?'<p class="net-warn" role="alert">'+info[error||reason]+'</p>':''}
      ${note(text)}
      <details><summary>如何使用自己的脈波</summary>
      ${note('先完成指尖量測或匯入 PPG。從作者的 Zenodo 頁面取得 papagei_s.pt，再按「載入本機權重」。不會自動下載。')}
      <p>Arvind Pillai · ${get('ModelSource').innerHTML} · 23.3 MB<br>https://doi.org/10.5281/zenodo.13983110</p>
      <p>SHA-256 · <code>${spec.sha}</code></p></details></div>`
  }
  function windows(){
    if(!data)return ''
    const row=data.matches[selected],close=row.nearest
    const indices=data.matches.map((item,i)=>button('seg'+i,item.start_s+'–'+item.end_s,i===selected)).join('')
    const a=Math.round(input.fs*row.start_s),b=Math.round(input.fs*row.end_s)
    const segment=input.x.slice(a,b),stride=Math.max(1,Math.floor(segment.length/900))
    const trace=plot([[segment.filter((_,i)=>i%stride===0),accent,1.8]],{h:122})
    const preview=card('十秒波形',`<div class="net-group net-windows" aria-label="選擇秒數">${indices}</div>`+
      trace+footer(row.start_s+' s',row.end_s+' s')+
      table(['比較對象','時段','cos θ'],[
        ['上一時段',selected?(row.start_s-10)+'–'+row.start_s+' s':'—',fmt(row.previous,4)],
        [close.id,close.start_s+'–'+(close.start_s+10)+' s',fmt(close.cosine,4)]
      ])+note('顯示其他內建紀錄中最相似的十秒。餘弦相似度只描述向量方向，無法推論健康狀況。'))
    const features=card('特徵熱圖 · '+data.embeddings.length+' × 512',
      `<div class="mx-legend">${tag(sky,'負值')}${tag(orange,'正值')}${tag(accent,'選取時段')}</div>`+
      heat(data.embeddings,selected)+footer('1','512')+
      note('每列為十秒，每欄為一個特徵。顏色深淺依本段的絕對值縮放，不同紀錄的深淺不可直接相比。')+
      (data.unused_seconds>.01?note('未滿十秒的尾段已略過 · '+fmt(data.unused_seconds,2,' s')):'')+
      (data.max_abs_diff!=null?note('與內建結果的最大絕對差 · '+data.max_abs_diff.toExponential(2)):'')+
      `<div class="net-group">${button('csv','特徵 CSV')+button('json','特徵 JSON')}</div>`)
    return pair(preview,features)
  }
  function benchmark(){
    const r=probes.rates[rate],pulse=target==='hr'
    const switchers=`<div class="net-bar">
      <div class="net-group">${button('hr','監護器心率',pulse)+button('respiration','呼吸次數',!pulse)}</div>
      <div class="net-group">${button('native','125 Hz',!rate)+button('phone','30 Hz',!!rate)}</div></div>`
    const methods=Object.entries(rate?{...r.models,...fields30}:r.models).map(([id,scores])=>({id,...scores[target]})).sort((a,b)=>a.mae[0]-b.mae[0])
    const max=Math.max(...methods.map(v=>v.mae[0]))
    const rows=methods.map(v=>[
      `<span class="net-name">${labels[v.id]}</span><div class="net-track"><div style="width:${100*v.mae[0]/max}%;background:${v.id==='PaPaGei-S'?orange:accent}"></div></div>`,
      fmt(v.mae[0],2),fmt(v.mae[1],2)+'–'+fmt(v.mae[2],2),v.id==='Welch'?'ref':(v.minusWelch[0]>0?'+':'')+fmt(v.minusWelch[0],2)
    ])
    const delta=r.models['PaPaGei-S'][target].minusWelch
    return card('跨受試者比較 · BIDMC',
      switchers+
      note('配對片段 '+probes.n+' / '+probes.total+' · '+probes.groups+' 位受試者 · '+(pulse?'BPM':'次／分'))+
      table(['特徵','MAE ↓','95% CI','Δ Welch'],rows)+
      (rate?note('30 Hz 增列諧波形態、兩種 HHSA 與 Morlet。A₂/A₁ 僅表示波形，不等於王氏 C₂。'):'')+
      note('PaPaGei-S − Welch · 95% CI ['+fmt(delta[1],2)+', '+fmt(delta[2],2)+']')+
      (pulse?note('直接偵測脈峰的誤差 '+fmt(r.direct_hr_mae,3,' BPM')+' · 脈率顯示仍使用直接偵測。'):
        note('與 Welch 相較，配對區間包含零，無法確定這批資料上有改善。'))+
      note('這是固定的完整資料集測試，與上方選取片段無關。每次保留一人的全部紀錄，使用其他人的資料訓練相同設定的嶺迴歸。誤差先依人平均，信賴區間以受試者重抽樣。')+
      note('單拍特徵會消除週期長度。Welch 與 PaPaGei-S 則使用連續訊號。30 Hz 是監護器資料降採樣，未驗證手機實拍準確度。')+
      `<div class="net-group">${button('benchmark','完整比較 JSON')}</div>`)
  }
  function click(b){
    const key=b.dataset.net
    if(!key)return
    if(key==='load')return fileInput.click()
    if(key==='run')return run()
    if(key==='cancel'){stop();weights=null}
    if(key==='unload'){weights=null;reset(input)}
    if(key==='native'||key==='phone')rate=Number(key==='phone')
    if(key==='hr'||key==='respiration')target=key
    if(key.startsWith('seg'))selected=Number(key.slice(3))
    if(key==='benchmark')return saveFile('BIDMC-Probes',{...probes,additional30Hz:fields30})
    if(key==='csv'&&data)return saveFile('PaPaGei-S-'+input.id,vectorCSV(data))
    if(key==='json'&&data)return saveFile('PaPaGei-S-'+input.id,data)
    refresh()
    get('Content').querySelector('[data-net="'+key+'"]')?.focus({preventScroll:true})
  }
  function pause(){if(worker){stop();weights=null}}
  return {view:()=>tools()+windows()+benchmark(),click,reset,pause,result:()=>data}
}
