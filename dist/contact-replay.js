import {$} from './visuals.js'
import {icon} from './icons.js'
import {tileCount,cropSize} from './contact-color.js'
import {contactTiles} from './contact-study.js'

export function contactReplay(){
  const box=$('fingerReplay'),play=$('fingerPlay'),scrub=$('fingerScrub')
  const image=$('fingerSample').getContext('2d'),map=$('fingerMap').getContext('2d')
  const cell=map.canvas.width/tileCount
  let record=null,tiles=null,timer=null
  const time=i=>record.colors[i].row.t
  function show(i){
    if(!record||!box.open)return
    tiles??=contactTiles(record)
    const sample=record.colors[i]
    image.putImageData(new ImageData(sample.pixels,cropSize,cropSize),0,0)
    map.fillStyle='#0b141f';map.fillRect(0,0,map.canvas.width,map.canvas.height)
    tiles(time(i)).forEach((v,j)=>{
      if(v==null)return
      const x=j%tileCount*cell,y=Math.floor(j/tileCount)*cell
      map.fillStyle='#bac8cb';map.fillRect(x,y,cell-1,cell-1)
      map.fillStyle=v<0?'#1475ff':'#ff592e'
      map.globalAlpha=Math.abs(v);map.fillRect(x,y,cell-1,cell-1);map.globalAlpha=1
    })
    scrub.value=i
    scrub.style.setProperty('--p',100*i/Math.max(1,Number(scrub.max))+'%')
    $('fingerMoment').textContent=time(i).toFixed(2)+' s'
  }
  function pause(){
    if(timer===null)return
    clearTimeout(timer);timer=null
    play.innerHTML=icon('play');play.setAttribute('aria-label','播放')
  }
  play.onclick=()=>{
    if(timer!==null)return pause()
    if(!record)return
    play.innerHTML=icon('pause');play.setAttribute('aria-label','暫停')
    const n=record.colors.length
    let i=scrub.valueAsNumber===n-1?0:scrub.valueAsNumber
    const start=performance.now()-time(i)*1000
    function tick(){
      const t=performance.now()-start
      while(i+1<n&&time(i+1)*1000<=t)i++
      show(i)
      if(i===n-1)return pause()
      timer=setTimeout(tick,Math.max(1,time(i+1)*1000-t))
    }
    tick()
  }
  scrub.oninput=()=>{pause();show(scrub.valueAsNumber)}
  box.ontoggle=()=>box.open?show(scrub.valueAsNumber):pause()
  return {pause,set(data){
    pause()
    box.open=false;box.hidden=!data;record=data;tiles=null
    image.clearRect(0,0,cropSize,cropSize);map.clearRect(0,0,map.canvas.width,map.canvas.height)
    scrub.max=data?data.colors.length-1:1;scrub.value=0
  }}
}
