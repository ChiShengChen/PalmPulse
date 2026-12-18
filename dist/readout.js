import {locale,localize,translate} from './i18n.js'
import {download} from './media.js'
import {icon} from './icons.js'

export function presenter(id,mode){
  const el=document.getElementById(id)
  const title=el.querySelector('h3'),desc=el.querySelector('p')
  const txt=el.querySelector('.saveText'),json=el.querySelector('.saveJSON')
  let current
  function save(asJSON){
    if(!current)return
    const r=current,time=new Date()
    const value=asJSON?JSON.stringify({application:'PalmPulse',mode,exported_at:time.toISOString(),...r},localize,2):
      ['PalmPulse　影像判讀',r.source+'　'+time.toLocaleString(locale()),'',r.title,r.detail,'',r.caution].map(v=>translate(v)).join('\r\n')
    const type=asJSON?'application/json':'text/plain;charset=utf-8'
    download(new Blob([value],{type}),'PalmPulse-'+mode+'-'+time.getTime()+(asJSON?'.json':'.txt'))
  }
  txt.onclick=()=>save(false);json.onclick=()=>save(true)
  txt.innerHTML=icon('download')+'判讀文字'
  return r=>{
    current=r
    if(el.dataset.flag!==r.flag)el.dataset.flag=r.flag
    const demo=r.source.includes('模擬')||r.source.includes('合成')
    const heading=(demo&&r.flag!=='demo'?'示範 · ':'')+r.title
    if(title.textContent!==translate(heading))title.textContent=heading
    if(desc.textContent!==translate(r.detail))desc.textContent=r.detail
    txt.disabled=json.disabled=r.flag==='wait'||r.flag==='demo'
  }
}
