// Installation is optional. Cache only the static release after an explicit click.
;(()=>{
  if(!isSecureContext||!('serviceWorker' in navigator)||location.protocol==='file:')return
  const button=document.getElementById('wsInstall'),hint=document.getElementById('installHint')
  let install=null
  button.hidden=false
  window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();install=event})
  button.onclick=async()=>{
    hint.hidden=false
    button.disabled=true
    hint.textContent='正在儲存離線版，只快取程式與內建範例。'
    try{
      const reg=await navigator.serviceWorker.register('./offline-worker.js',{scope:'./',updateViaCache:'none'})
      const active=reg.installing||reg.waiting||reg.active
      if(!active)throw Error('worker')
      if(active.state!=='activated')await new Promise((ok,no)=>{
        const settle=()=>{
          if(active.state==='activated')ok()
          if(active.state==='redundant')no()
        }
        active.addEventListener('statechange',settle);settle()
      })
      hint.textContent='離線版已就緒。可從瀏覽器選單加入主畫面，iPhone 請使用分享選單。權重與個人資料不在快取中。'
      if(install){
        const prompt=install;install=null
        await prompt.prompt().catch(()=>{})
      }
    }catch{
      hint.textContent='無法儲存離線版。請確認儲存空間與網路，或使用單檔版。'
    }finally{button.disabled=false}
  }
})()
