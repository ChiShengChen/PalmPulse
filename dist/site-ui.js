import {sites,region,pixelBox} from './sites.js'
import {clamp} from './rppg.js'
import {$,canvas} from './visuals.js'
import {icon} from './icons.js'

function options(menu){
  for(const [key,[name]] of Object.entries(sites))menu.append(new Option(name,key))
}

// The two views share a recording. A change to an existing clip is provisional
// until re-analysis finishes, so cancelling never re-labels the previous data.
export function siteBars(onEdit){
  let pending=region(),applied=null
  const bars=['pulseSite','labSite'].map(id=>{
    const bar=$(id)
    bar.innerHTML='<label>'+icon('focus')+'取樣部位<select aria-label="脈波取樣部位"></select></label><p></p><button class="site-action"></button>'
    const menu=bar.querySelector('select'),button=bar.querySelector('button')
    options(menu)
    menu.onchange=()=>{
      const next=region(menu.value)
      if(applied){render();onEdit(next)}
      else{pending=next;render()}
    }
    button.onclick=()=>onEdit(pending)
    return {menu,button,help:bar.querySelector('p')}
  })
  function render(){
    for(const {menu,button,help} of bars){
      menu.value=pending.site
      help.textContent=applied?(applied.roi?'虛線框為脈波取樣範圍。重新分析前請先匯出標記。':sites.auto[2]):
        pending.roi?sites[pending.site][2]+' 匯入後可調整位置。':'可拍攝額頭、臉頰、手指、手腕等部位。示範為合成手掌。'
      button.innerHTML=icon('expand')+(applied?'調整選區':'匯入並框選')
    }
  }
  render()
  return {get:()=>pending,show:r=>{applied=r.demo?null:r.target;pending=applied||region();render()}}
}

export function pickSite(source,initial,action='開始分析'){
  const box=$('pickSite'),menu=$('chooseSite'),view=$('pickCanvas'),go=$('applySite')
  const W=source.videoWidth,H=source.videoHeight
  if(!W||!H||box.open)return Promise.resolve(null)
  if(!menu.options.length)options(menu)
  const scale=960/Math.max(W,H)
  const base=canvas(Math.round(W*scale),Math.round(H*scale))
  base.getContext('2d').drawImage(source,0,0,base.width,base.height)
  const w=view.width=base.width,h=view.height=base.height,g=view.getContext('2d')
  const sw=$('siteWidth'),sh=$('siteHeight')
  let site=initial.site,roi=initial.roi?.slice()||null,done=null,drag=null
  go.textContent=action
  function paint(){
    menu.value=site
    $('siteGuide').textContent=sites[site][2]
    $('siteSizes').hidden=!roi
    $('defaultSite').disabled=!roi
    $('siteMove').textContent=roi?'拖曳框內移動，在框外重畫':'在影像上拖曳可切換為自由框選'
    g.drawImage(base,0,0)
    const [,,pw,ph]=pixelBox({roi},W,H)
    $('sitePixels').textContent=pw+' × '+ph+' px'
    const small=roi&&Math.min(pw,ph)<32
    go.disabled=!!small
    $('siteWarn').textContent=small?'框選範圍太小，寬、高都需至少 32 像素。':''
    if(!roi)return
    const [x,y,r,b]=pixelBox({roi},w,h)
    const color=small?'#ffbf77':'#55f6ce'
    g.fillStyle='rgba(3,9,17,.60)'
    g.beginPath();g.rect(0,0,w,h);g.rect(x,y,r,b);g.fill('evenodd')
    g.strokeStyle=color;g.lineWidth=3;g.strokeRect(x,y,r,b)
    const d=Math.min(24,r/3,b/3)
    for(const i of [0,1])for(const j of [0,1]){
      const a=x+i*r,t=y+j*b
      g.beginPath();g.moveTo(a+d*(1-i*2),t);g.lineTo(a,t);g.lineTo(a,t+d*(1-j*2));g.lineWidth=7;g.stroke()
    }
    for(const [slider,out,v] of [[sw,'siteW',roi[2]],[sh,'siteH',roi[3]]]){
      slider.value=Math.round(v*100)
      slider.style.setProperty('--p',slider.value+'%')
      $(out).textContent=slider.value+'%'
    }
  }
  function resize(i,slider){
    const center=roi[i]+roi[i+2]/2,v=slider.valueAsNumber/100
    roi[i+2]=v;roi[i]=clamp(center-v/2,0,1-v)
    paint()
  }
  function move(x,y){
    roi[0]=clamp(x,0,1-roi[2]);roi[1]=clamp(y,0,1-roi[3]);paint()
  }
  function point(e){
    const b=view.getBoundingClientRect()
    return [clamp((e.clientX-b.left)/b.width,0,1),clamp((e.clientY-b.top)/b.height,0,1)]
  }
  function reset(){
    site=menu.value;roi=region(site).roi;paint()
  }
  menu.onchange=$('defaultSite').onclick=reset
  sw.oninput=()=>resize(0,sw);sh.oninput=()=>resize(1,sh)
  view.onpointerdown=e=>{
    if(e.button!==0||drag)return
    const [x,y]=point(e),automatic=!roi
    if(!roi){site='custom';roi=region(site).roi;move(x-roi[2]/2,y-roi[3]/2)}
    const [a,b,r,s]=roi
    drag={x,y,a,b,id:e.pointerId,inside:!automatic&&x>=a&&y>=b&&x<=a+r&&y<=b+s}
    view.setPointerCapture(e.pointerId)
  }
  view.onpointermove=e=>{
    if(!drag||drag.id!==e.pointerId)return
    const [x,y]=point(e),p=drag
    if(p.inside)return move(p.a+x-p.x,p.b+y-p.y)
    roi=[Math.min(x,p.x),Math.min(y,p.y),Math.abs(x-p.x),Math.abs(y-p.y)]
    paint()
  }
  view.onlostpointercapture=()=>{drag=null}
  view.onkeydown=e=>{
    if(!roi)return
    const v=e.shiftKey ? .05 : .005
    const step={ArrowLeft:[-v,0],ArrowRight:[v,0],ArrowUp:[0,-v],ArrowDown:[0,v]}[e.key]
    if(step){e.preventDefault();e.stopPropagation();move(roi[0]+step[0],roi[1]+step[1])}
  }
  go.onclick=()=>{done=region(site,roi);box.close()}
  paint()
  return new Promise(resolve=>{
    box.addEventListener('close',()=>{
      // Release the frozen frame and all handlers that close over it.
      view.width=base.width=1
      view.onpointerdown=view.onpointermove=view.onlostpointercapture=view.onkeydown=null
      menu.onchange=$('defaultSite').onclick=sw.oninput=sh.oninput=go.onclick=null
      resolve(done)
    },{once:true})
    box.showModal()
  })
}
