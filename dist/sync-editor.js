import {$} from './visuals.js'
import {clamp} from './rppg.js'
import {region,sites,pixelBox} from './sites.js'
import {ids,checkBoxes} from './sync.js'
import {drawBoxes,inks} from './sync-view.js'

function evenly(n){
  return Array.from({length:n},(_,i)=>region('custom',[(i+.04)/n,.04,.92/n,.92]))
}
export function syncEditor(){
  const c=$('syncBoxes'),count=$('syncCount'),list=$('syncSites')
  let active=0,drag=null,boxes=[],source=null
  const width=$('syncWidth'),height=$('syncHeight')
  function draw(){
    if(!source)return
    const w=source.videoWidth,h=source.videoHeight
    drawBoxes(c,source,boxes,active)
    const selected=boxes[active]
    $('syncHint').textContent=sites[selected.site][2]
    for(const [i,el] of Array.from(list.children).entries()){
      el.setAttribute('aria-current',String(i===active))
      const [,,a,b]=pixelBox(boxes[i],w,h)
      el.querySelector('output').textContent=a+' × '+b+' px'
    }
    for(const [j,el,id] of [[2,width,'syncW'],[3,height,'syncH']]){
      const val=Math.round(selected.roi[j]*100)
      el.value=val;el.style.setProperty('--p',val+'%');$(id).textContent=val+'%'
    }
    let msg=''
    try{checkBoxes(boxes,w,h)}catch(e){msg=e.message}
    $('syncWarning').textContent=msg
    $('syncRun').disabled=!!msg
  }
  function build(){
    list.replaceChildren()
    boxes.forEach((target,i)=>{
      const line=document.createElement('div')
      line.style.setProperty('--ink',inks[i])
      line.innerHTML='<button aria-label="調整 '+ids[i]+' 區">'+ids[i]+'</button><select aria-label="'+ids[i]+' 區取樣部位"></select><output></output>'
      const menu=line.querySelector('select')
      for(const [key,[label,roi]] of Object.entries(sites))if(roi)menu.append(new Option(label,key))
      menu.value=target.site
      menu.onchange=()=>{active=i;boxes[i]=region(menu.value,target.roi);build()}
      line.onclick=()=>{active=i;draw()}
      list.append(line)
    })
    draw()
  }
  function arrange(){
    boxes=evenly(+count.value).map((target,i)=>region(boxes[i]?.site||'custom',target.roi))
    active=0;build()
  }
  $('syncEven').onclick=arrange
  count.onchange=()=>{
    const n=+count.value
    if(n<boxes.length){boxes.length=n;active=Math.min(active,n-1);build();return}
    // Split the largest existing region instead of discarding prior edits.
    while(boxes.length<n){
      const largest=boxes.reduce((a,b)=>a.roi[2]*a.roi[3]>=b.roi[2]*b.roi[3]?a:b)
      const r=largest.roi,k=r[2]>=r[3]?0:1
      const v=r[k+2];r[k+2]=v*.47
      const next=r.slice();next[k]+=v*.53
      boxes.push(region('custom',next))
    }
    active=n-1;build()
  }
  for(const [el,i] of [[width,0],[height,1]])el.oninput=()=>{
    const r=boxes[active].roi,size=el.valueAsNumber/100
    r[i]=clamp(r[i]+(r[i+2]-size)/2,0,1-size)
    r[i+2]=size;draw()
  }
  function pos(e){
    const b=c.getBoundingClientRect()
    return [clamp((e.clientX-b.left)/b.width,0,1),clamp((e.clientY-b.top)/b.height,0,1)]
  }
  c.onpointerdown=e=>{
    if(drag||e.button!==0)return
    const [x,y]=pos(e)
    const inside=({roi:[a,b,w,h]})=>x>=a&&y>=b&&x<=a+w&&y<=b+h
    const i=inside(boxes[active])?active:boxes.findIndex(inside)
    if(i>=0)active=i
    drag={id:e.pointerId,move:i>=0,x,y,r:boxes[active].roi.slice()}
    c.setPointerCapture(e.pointerId);draw()
  }
  c.onpointermove=e=>{
    if(!drag||e.pointerId!==drag.id)return
    const [x,y]=pos(e),p=drag,[a,b,w,h]=p.r
    boxes[active].roi=p.move?[clamp(a+x-p.x,0,1-w),clamp(b+y-p.y,0,1-h),w,h]:
      [Math.min(x,p.x),Math.min(y,p.y),Math.abs(x-p.x),Math.abs(y-p.y)]
    draw()
  }
  c.onlostpointercapture=()=>{drag=null}
  c.onkeydown=e=>{
    const k=e.shiftKey ? .05 : .005
    const step={ArrowLeft:[-k,0],ArrowRight:[k,0],ArrowUp:[0,-k],ArrowDown:[0,k]}[e.key]
    if(!step)return
    e.preventDefault()
    const r=boxes[active].roi
    for(let i=0;i<2;i++)r[i]=clamp(r[i]+step[i],0,1-r[i+2])
    draw()
  }
  return {
    open(video,targets){
      source=video;drag=null;active=0
      boxes=targets?targets.map(t=>region(t.site,t.roi)):evenly(+count.value)
      count.value=boxes.length;build()
    },
    redraw:()=>{if(source&&source.readyState>=2)drawBoxes(c,source,boxes,active)},
    targets(){
      checkBoxes(boxes,source.videoWidth,source.videoHeight)
      return boxes.map(t=>region(t.site,t.roi))
    },
    close(){source=drag=null;c.width=1}
  }
}
