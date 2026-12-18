import {bestColor,colorCanvas,fingerPoints,colorLimit,colorWarning} from './contact-color.js'
import {csvField} from './csv.js'
import {locale,translate} from './i18n.js'
import {photoNote} from './interpret.js'
import {presenter} from './readout.js'
import {clamp} from './rppg.js'
import {samplePatch,referenceLUT,fields,choosePoints,compare,paintField} from './pigment.js'
import {canvas,$} from './visuals.js'
import {download} from './media.js'

const signed=x=>(x>=.05?'+':'')+(Math.abs(x)<.05?0:x).toFixed(1)
const names=['原始影像','紅斑指數  ΔEI','暗度指數  ΔMI']
const demoPoints=()=>[[.655,.18],[.521,.601]]
export function pigmentUI({notify,palm,getFrame}){
  const explainPhoto=presenter('photoNote','photo')
  let contact=null,cal={},lut=null
  const moment=$('photoMoment')
  const displays=['picOrig','picRed','picBrown'].map($)
  let images=[],rgba,f,points,summary,radius=.03,active=0,kind='',label='',version=0,drag=null,pending=0
  const text=(id,t)=>{$(id).textContent=t}
  function pick(i){
    active=i
    $('pickA').setAttribute('aria-pressed',String(i===0))
    $('pickB').setAttribute('aria-pressed',String(i===1))
    text('pickHint','點任一影像移動 '+(i?'B':'A')+'，或直接拖曳圓圈。')
  }
  function load(src,type,tag){
    const sw=src.videoWidth||src.naturalWidth||src.width,sh=src.videoHeight||src.naturalHeight||src.height
    if(!sw||!sh)return
    const scale=Math.min(1,1000/Math.max(sw,sh))
    const w=Math.round(sw*scale),h=Math.round(sh*scale)
    if(Math.min(w,h)<64){notify('影像太小或比例過長，請選擇清楚的皮膚近照。');return}
    const raw=canvas(w,h),g=raw.getContext('2d',{willReadFrequently:true})
    g.drawImage(src,0,0,w,h)
    const source=g.getImageData(0,0,w,h).data
    cancelAnimationFrame(pending);pending=0;drag=null
    version++;images=[raw,canvas(w,h),canvas(w,h)]
    rgba=source;kind=type;label=tag
    // Paint markers at display resolution without counting interpolated pixels.
    const scaleUI=kind==='fingertip'?8:1
    for(const d of displays){d.width=w*scaleUI;d.height=h*scaleUI}
    text('photoMode',tag);$('photoReset').hidden=kind==='demo'
    const finger=kind==='fingertip'
    if(!finger)contact=null
    $('photoFinger').hidden=!finger
    $('skinOnly').disabled=finger
    $('skinOnly').checked=!finger
    $('spotSize').min=finger?5:1
    cal={};lut=null
    $('wsCard').hidden=finger
    text('cardInfo','尚未校正')
    f=fields(rgba,w,h,!finger)
    reset()
  }
  function reset(){
    if(!f)return
    $('spotSize').value=kind==='fingertip'?10:3
    resize()
    points=kind==='fingertip'?fingerPoints():kind==='demo'?demoPoints():choosePoints(f,radius)
    pick(0);update(true)
  }
  function resize(){
    const s=$('spotSize')
    radius=s.valueAsNumber/100
    text('spotValue',s.value+'%')
    s.style.setProperty('--p',100*(s.valueAsNumber-s.min)/(10-s.min)+'%')
  }
  function draw(){
    if(!f)return
    const {w,h}=f
    for(let i=0;i<3;i++){
      const dest=displays[i],g=dest.getContext('2d')
      g.setTransform(dest.width/w,0,0,dest.height/h,0,0)
      g.clearRect(0,0,w,h);g.drawImage(images[i],0,0)
      const c=dest.getBoundingClientRect()
      const short=Math.min(w,h),factor=1/Math.max(.03,Math.min(c.width/w,c.height/h))
      const unit=clamp(factor,short/620,short/(contact?170:235))
      const r=radius*short
      for(const n of [1-active,active]){
        const x=points[n][0]*(w-1),y=points[n][1]*(h-1)
        const hue=n?'#f1f5ff':'#58f2db'
        g.save()
        g.beginPath();g.arc(x,y,r,0,2*Math.PI)
        g.lineWidth=4.4*unit;g.strokeStyle='#041325ac';g.stroke()
        g.lineWidth=2.1*unit;g.strokeStyle=hue;g.stroke()
        const a=x+r+8*unit>w-11*unit?x-r-7*unit:x+r+7*unit
        const b=clamp(y-r-6*unit,11*unit,h-11*unit)
        g.beginPath();g.arc(a,b,9.5*unit,0,2*Math.PI)
        g.fillStyle=hue;g.fill();g.lineWidth=1.1*unit;g.strokeStyle='#091820a8';g.stroke()
        g.fillStyle='#0b1d2a';g.textAlign='center';g.textBaseline='middle';g.font='bold '+12*unit+'px Arial';g.fillText(n?'B':'A',a,b+.4*unit)
        g.restore()
      }
    }
  }
  function update(repaint=false){
    if(!f)return
    const {w,h}=f
    summary=compare(f,points,radius)
    const {a,b,ei,mi}=summary
    const ok=summary.ok&&!summary.overlap
    const report=photoNote(summary,label,points,radius,$('skinOnly').checked,w,h)
    if(lut){
      report.detail=translate(report.detail)+' · '+translate('已套用雙點校正')
      report.metrics.two_point={linear_rgb_dark:cal.dark,linear_rgb_light:cal.white,targets:[.03,.9]}
    }
    if(contact){
      const help=$('photoFingerNote')
      help.textContent=summary.ok?colorLimit:colorWarning
      help.classList.toggle('warn',!summary.ok)
      if(!summary.ok)report.detail=colorWarning
      report.caution=colorLimit
    }
    explainPhoto(report)
    if(repaint){
      for(let j=0;j<2;j++){
        const ctx=images[j+1].getContext('2d'),map=ctx.createImageData(w,h)
        paintField(f,rgba,map.data,j,b);ctx.putImageData(map,0,0)
      }
    }
    draw()
    text('coverage','有效像素 '+Math.round(100*f.count/(w*h))+'%')
    text('scoreE',ok?signed(ei):'—');text('scoreM',ok?signed(mi):'—')
    text('noteE',!ok?'請調整選區':Math.abs(ei)<.05?'兩區顯示值相同':ei>0?'A 比 B 偏紅':'A 的紅度較低')
    text('noteM',!ok?'請調整選區':Math.abs(mi)<.05?'兩區顯示值相同':mi>0?'A 比 B 偏暗':'A 比 B 偏亮')
    $('photoCSV').disabled=$('photoPNG').disabled=!ok
    $('picOrig').setAttribute('aria-description','有效像素比例，A 區 '+Math.round(100*a.fraction)+'%，B 區 '+Math.round(100*b.fraction)+'%')
  }
  function schedule(){
    if(pending)return
    pending=requestAnimationFrame(()=>{pending=0;update(true)})
  }
  function move(x,y){
    points[active]=[clamp(x,0,1),clamp(y,0,1)]
    if(active===1)schedule();else update()
  }
  function local(event,el){
    const r=el.getBoundingClientRect(),scale=Math.min(r.width/f.w,r.height/f.h)
    const w=scale*f.w,h=scale*f.h
    return {x:(event.clientX-r.x-(r.width-w)/2)/w,y:(event.clientY-r.y-(r.height-h)/2)/h,w,h}
  }
  for(const el of displays){
    el.addEventListener('pointerdown',event=>{
      if(!f||event.button!==0||!event.isPrimary)return
      const {x,y,w,h}=local(event,el)
      if(x<0||x>1||y<0||y>1)return
      const distance=points.map(p=>Math.hypot((p[0]-x)*w,(p[1]-y)*h))
      const near=distance[0]<distance[1]?0:1
      if(distance[near]<=Math.max(10,radius*Math.min(w,h)))pick(near)
      el.setPointerCapture(event.pointerId);drag=event.pointerId;move(x,y)
    })
    el.addEventListener('pointermove',event=>{
      if(!f||drag!==event.pointerId)return
      const {x,y}=local(event,el);move(x,y)
    })
    el.addEventListener('lostpointercapture',event=>{if(drag===event.pointerId){drag=null;update(true)}})
    el.addEventListener('keydown',e=>{
      if(!points||!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))return
      e.preventDefault()
      const step=e.shiftKey ? .025 : .005
      const [x,y]=points[active]
      move(x+step*((e.key==='ArrowRight')-(e.key==='ArrowLeft')),y+step*((e.key==='ArrowDown')-(e.key==='ArrowUp')))
    })
  }
  function fromFrame(){
    const frame=getFrame()
    if(!frame){notify('請先在多部位脈波模式匯入影片，暫停後再擷取。');return}
    load(frame.el,'frame','影格 '+frame.time)
  }
  function demo(){
    if(palm.naturalWidth)load(palm,'demo','模擬範例')
    else palm.addEventListener('load',()=>{if(!kind)demo()},{once:true})
  }
  async function importPhoto(file){
    if(!file)return
    if(file.type&&(!file.type.startsWith('image/')||file.type==='image/svg+xml')){notify('請選擇 JPG、PNG 或其他瀏覽器可讀的照片。');return}
    const img=new Image(),url=URL.createObjectURL(file),id=++version
    try{
      img.src=url
      await img.decode()
      if(id===version)load(img,'photo','本機照片')
    }catch{
      if(id===version)notify('無法讀取這張照片，建議改用 JPG 或 PNG。')
    }finally{URL.revokeObjectURL(url)}
  }
  function filename(ext){return 'PalmPulse-color-'+kind+'-'+Date.now()+'.'+ext}
  function exportCSV(){
    update(true)
    if(!summary?.ok||summary.overlap)return
    const {a,b,ei,mi,notice}=summary
    const headers='source,source_label,width_px,height_px,mask_on,radius_fraction,ax_fraction,ay_fraction,bx_fraction,by_fraction,valid_a,valid_b,a_valid_ratio,b_valid_ratio,delta_ei,delta_mi,log2_luma_ratio,warning'+(lut?',dark_linear_r,dark_linear_g,dark_linear_b,light_linear_r,light_linear_g,light_linear_b':'')
    const row=[kind,label,f.w,f.h,Number($('skinOnly').checked),radius,...points.flat().map(v=>v.toFixed(6)),a.count,b.count,a.fraction.toFixed(5),b.fraction.toFixed(5),ei.toFixed(5),mi.toFixed(5),summary.light.toFixed(5),notice,...(lut?[...cal.dark,...cal.white]:[])]
    download(new Blob(['\ufeff'+headers+'\r\n'+row.map(v=>csvField(translate(v))).join(',')+'\r\n'],{type:'text/csv;charset=utf-8'}),filename('csv'))
  }
  function exportPNG(){
    update(true)
    if(!summary?.ok||summary.overlap)return
    const out=canvas(1600,996),g=out.getContext('2d')
    const say=(str,x,y,size,col='#f3f7fc',bold=false)=>{
      g.fillStyle=col;g.font=(bold?'bold ':'')+size+'px sans-serif';g.fillText(translate(str),x,y,y>=690&&y<820?482:out.width-44-x)
    }
    g.fillStyle='#0c141f';g.fillRect(0,0,out.width,out.height)
    say('PalmPulse',42,67,36,'#5beed5',true)
    say('紅黑色素分析   /   '+label,265,67,30)
    if(lut)say('已套用雙點校正',1110,67,24,'#5beed5')
    for(let i=0;i<3;i++){
      const d=displays[i],x=44+i*511,scale=Math.min(486/d.width,514/d.height)
      const w=d.width*scale,h=d.height*scale
      say(names[i],x,140,27)
      g.fillStyle='#070c12';g.fillRect(x,166,486,514)
      g.drawImage(d,x+(486-w)/2,166+(514-h)/2,w,h)
    }
    say('A 待測區   /   B 參考區',44,738,26,'#95ede0',true)
    say('取樣半徑為短邊的 '+$('spotSize').value+'%',44,792,24,'#afc1d4')
    say((locale()==='en'?'Redness ΔEI  ':'泛紅差  ')+signed(summary.ei),555,744,39,'#ff8e99',true)
    say((locale()==='en'?'Darkness ΔMI  ':'暗度差  ')+signed(summary.mi),1066,744,39,'#f2b786',true)
    say('色階 −25 至 +25，深紅較高',555,792,23,'#bdcee2')
    say('色階 −35 至 +35，深褐較高',1066,792,23,'#bdcee2')
    say(summary.notice||'以 B 區為零點，僅比較此圖內的相對色差。',44,877,27,summary.notice?'#f7b679':'#d4e2f3')
    say('陰影、光源與相機處理都會影響讀值。無法換算成血紅素或黑色素濃度，僅供研究參考。',44,943,25,'#9eb4c7')
    const name=filename('png')
    out.toBlob(blob=>blob?download(blob,name):notify('無法建立 PNG。'),'image/png')
  }
  $('pickA').onclick=()=>{pick(0);draw()}
  $('pickB').onclick=()=>{pick(1);draw()}
  function applyCard(key){
    if(!f||kind==='fingertip')return
    if(!key)cal={}
    else cal[key]=samplePatch(rgba,f.w,f.h,points[0],radius)
    lut=referenceLUT(cal.dark,cal.white)
    text('cardInfo',!key?'尚未校正':!cal[key]?'校正未套用。請選均勻、無反光且未過曝的中性區域。':
      lut?'已套用雙點校正':cal.dark&&cal.white?'明暗範圍不足，請重新取色。':
      cal.dark?'已記錄深色塊，還需亮色塊。':'已記錄亮色塊，還需深色塊。')
    f=fields(rgba,f.w,f.h,$('skinOnly').checked,null,lut)
    update(true)
  }
  $('cardDark').onclick=()=>applyCard('dark')
  $('cardWhite').onclick=()=>applyCard('white')
  $('cardReset').onclick=()=>applyCard()
  $('pickReset').onclick=reset
  $('spotSize').oninput=()=>{resize();schedule()}
  $('skinOnly').onchange=()=>{
    if(!f)return
    f=fields(rgba,f.w,f.h,$('skinOnly').checked,null,lut);update(true)
  }
  $('grabFrame').onclick=fromFrame
  $('photoReset').onclick=demo
  $('photoCSV').onclick=exportCSV
  $('photoPNG').onclick=exportPNG
  $('photoInput').onchange=$('photoNative').onchange=e=>{
    const file=e.target.files[0];e.target.value='';importPhoto(file)
  }
  new ResizeObserver(()=>{if(!$('pigmentPage').hidden)draw()}).observe(displays[0])
  function inspect(initial=false){
    if(!contact)return
    const sample=contact[moment.valueAsNumber],time=sample.row.t.toFixed(2)+' s'
    text('photoMomentLabel',time)
    moment.style.setProperty('--p',100*moment.valueAsNumber/Math.max(1,Number(moment.max))+'%')
    label='指尖量測 · '+time
    if(initial){load(colorCanvas(sample),'fingertip',label);return}
    rgba=sample.pixels
    text('photoMode',label)
    images[0].getContext('2d').putImageData(new ImageData(rgba,f.w,f.h),0,0)
    f=fields(rgba,f.w,f.h,false,f)
    update(true)
  }
  moment.oninput=()=>inspect()
  return {importPhoto,capture(video){load(video,'camera','相機照片')},clearFinger(){
    if(!contact)return
    cancelAnimationFrame(pending);pending=0;version++
    images=[];contact=f=rgba=summary=points=null;kind=label=''
    for(const d of displays)d.width=1
    $('photoFinger').hidden=true
  },open(record){
    $('grabFrame').hidden=!getFrame()
    if(record){
      contact=record.colors;moment.max=contact.length-1
      moment.value=contact.indexOf(bestColor(contact))
      inspect(true)
    }else if(!kind){if(getFrame())fromFrame();else demo()}else draw()
  }}
}
