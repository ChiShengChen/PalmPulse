import {fieldReview,flow,pathCells,projectCell} from './palm-field.js'
import {coherence} from './palm-math.js'
import {words,fmt,colors} from './studio-plots.js'
import {note,row,axis,metric} from './studio-view.js'
import {action,choices,canvas6,grid6,ctx6,shade6,matrix6,line6,scale6,relative6} from './palm-plots.js'
import {clamp} from './rppg.js'
import {paintMap,reason} from './studio-map.js'
import {retake} from './palm-capture.js'
const t=words,$=id=>document.getElementById(id)
export function fieldPanel(a,render,stopPhase){
  let n=16,track=true,view='surface',rotation=.43,pitch=.56,id=-1,trackData,pair,band,flowMode=true
  let line=[n*n/2+2,n*n/2+n-3],path,drag=null,playing=false,run=0,stamp=0
  const current=()=>a.items[a.index]
  const getTime=()=>clamp((a.moment-current().start)/10,0,1)
  function init(){
    if(id===a.index)return
    id=a.index;pair=''
    trackData=fieldReview(current(),n,!!a.r.simulation,track)
  }
  function build(){
    if(!a.items.length)return ''
    init()
    const c=current(),d=trackData
    const start=c.start
    const retry=action('retake',t('重測這段','Repeat segment')+' · '+start+'–'+(start+10)+' s')
    if(!d?.valid){
      const why=!c.score.bpm?reason(c.score.status):!d?t('找不到完整的掌心輪廓，請保留一圈背景。','No usable central contour. Leave a border around your palm.'):
        d.reason==='tracking'?t('輪廓追蹤率低於 88%','Contour tracking below 88%')+' · '+fmt(100*d.seen,0)+'%':
        d.reason==='cells'?t('有效色度區塊不足四格','Fewer than four supported chroma cells')+' · '+d.usable:
        t('影格時間不連續或幀率不符。請使用原始影片。','Timestamp gap or unsupported frame rate. Use the original video.')
      return grid6(t('掌面檢查','Palm check'),note(why)+note(t('已隱藏本段的振幅、相位與相干圖。','Regional estimates withheld for this window.'))+retry)
    }
    const review=d.review
    path=pathCells(n,...line)
    const cells=d.cells,valid=cells.filter(v=>v!=null),phases=valid.filter(v=>v.phase!==null)
    const chosen=line.map(k=>cells[k])
    const key=line.join('/')
    if(pair!==key){
      pair=key
      band=chosen.every(Boolean)&&line[0]!==line[1]&&!c.approx?coherence(chosen[0].y,chosen[1].y,d.fs):null
    }
    const xy=k=>[k%n+1,Math.floor(k/n)+1].join(',')
    return `<div id="pcSpatial" class="ps-duo">${grid6(t('掌面座標','Palm coordinates'),
      row(choices('cells',[[8,'8 × 8'],[16,'16 × 16']],n),action('track',track?t('跟隨手掌','Tracking'):t('固定畫面','Fixed frame'),track))+
      choices('field',[['surface',t('3D 脈動','3D pulse')],['amp',t('振幅','Amplitude')],['phase',t('相位','Phase')],['flow',t('光流','Flow')]],view)+
      canvas6('pcSurface','Palm surface',700,420)+
      (view==='flow'?note(t('以綠光紋理做稀疏區塊匹配。箭頭表示影像位移，淡點表示靜止。','Sparse green-channel block matching. Arrows show optical motion. Faint dots are stationary.')):
        view==='phase'?scale6('−180°','+180°'):scale6('0',fmt(d.scale*1000,2)+' × 10⁻³'))+
      (view==='surface'?note(t('拖曳調整視角。高度為當下相對色度，顏色為主頻振幅。','Drag to rotate. Height shows relative chroma and color shows amplitude at the pulse frequency.')):'')+
      metric([[t('追蹤','Tracked'),fmt(100*d.seen,0)+'%'],[t('有效格','Cells'),valid.length+'/'+n*n],[t('可用相位','Phases'),phases.length]])+
      row(action('playField',playing?t('暫停','Pause'):t('同步回放','Play linked views'),playing),'<output id="pcMoment"></output>')+
      `<input type="range" id="pcScrub" aria-label="${t('時間','Time')}" min="0" max="995" value="${Math.round(getTime()*1000)}">`+
      note((a.r.simulation?t('合成空間訊號。','Simulated field. '):'')+t('以掌心和外輪廓校正。原生寬約 ','Aligned by palm center and contour. Approx. native width ')+d.physical+t(' 格，細網格可能插值。不可推論血流方向。',' blocks. Fine cells may be interpolated. No blood-flow direction inferred.'))+retry)}
      ${grid6(t('路徑與時頻','Path and frequency'),
        '<div class="pc-path">'+canvas6('pcTiles','Select A and B',320,320)+'<div>'+row('A · '+xy(line[0]),'B · '+xy(line[1]))+
        note(t('在色塊上按住 A，拖到 B。或連點兩格。','Drag A to B or tap two cells.'))+
        action('flowLayer',t('顯示關鍵點','Landmarks'),flowMode)+note(t('中心、輪廓尖點與取樣格會投影到上方影片。','Center, contour tips and grid are projected on the source above.'))+'</div></div>'+
        row(t('時空圖 · A → B','Space–time · A → B'),t('相對色度','Relative chroma'))+canvas6('pcPath','Space by time',690,170)+axis(start+' s',start+10+' s')+
        row(t('小波相干 · A × B','Wavelet coherence · A × B'),'3.2 → 0.55 Hz')+
        (band?canvas6('pcWavelets','Morlet coherence',690,186)+scale6('0','1')+note(t('暗格排除邊緣或低能量。相干度可能來自共同動作或光源。','Dark cells mask edges or low power. Common movement and illumination can raise coherence.')):
         note(t('選兩個不同且有資料的格子。時間不可靠時停用相干圖。','Select two distinct sampled cells. Requires reliable timing.'))))}
    </div>`+grid6(t('同步回放 · 掌面平均波形','Linked playback · field mean'),
      row('POS · '+fmt(c.score.bpm)+' BPM',t('複核','Review')+' · '+(review?.pass?fmt(review.bpm)+' BPM':'—')+' · '+t('分數','Score')+' '+fmt(review?.score,2))+
      canvas6('pcReplay','Mean chroma trace',1100,174)+axis(start+' s',(start+10)+' s')+
      note(t('點波形可跳至對應影格。複核對十秒平均色度使用接觸資料訓練的 BUT-R-v1，只供探索，不修改原始估計。','Tap the trace to seek. The exploratory BUT-R-v1 check uses the ten-second mean chroma waveform. Trained on contact data. Original estimates stay unchanged.')))
  }
  function frame(){
    const a0=current().frames
    let k=0
    for(let i=1;i<a0.length;i++)if(Math.abs(a0[i].time-a.moment)<Math.abs(a0[k].time-a.moment))k=i
    return k
  }
  function mark(){
    if(!flowMode||!a.overlay||!trackData?.valid||!$('psHand')||a.source.seeking)return
    const p=trackData.poses[frame()]
    if(!p?.tracking)return
    const g=$('psHand').getContext('2d'),{X,Y,width,height,f}=a.overlay
    const xy=(x,y)=>[X+(x+.5)*width/f.W,Y+(y+.5)*height/f.H]
    g.save();g.lineWidth=2;g.strokeStyle='#ffdc87';g.fillStyle='#ffdc87'
    for(const v of p.tips){g.beginPath();g.arc(...xy(v.x,v.y),6,0,Math.PI*2);g.fill()}
    g.beginPath();g.arc(...xy(p.x,p.y),8,0,Math.PI*2);g.stroke()
    const pt=track?p:trackData.ref
    g.beginPath()
    for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]])g.lineTo(...xy(...projectCell(pt,x,y)))
    g.closePath();g.stroke()
    g.beginPath();for(const k of line)g.lineTo(...xy(...projectCell(pt,(2*(k%n)+1)/n-1,(2*Math.floor(k/n)+1)/n-1)))
    g.stroke();g.restore()
  }
  function fieldDraw(){
    const g=ctx6('pcSurface'),d=trackData
    if(!g||!d?.valid)return
    const {cells,scale}=d,u=getTime(),k=frame()
    const heat=v=>!v?null:view==='phase'?v.phase==null?null:.5+v.phase/360:v.amp/scale
    function tiles(ctx){
      const w=ctx.canvas.width,h=ctx.canvas.height
      for(let i=0;i<n*n;i++){
        ctx.fillStyle=shade6(heat(cells[i]))
        ctx.fillRect(i%n*w/n,Math.floor(i/n)*h/n,w/n-1,h/n-1)
      }
    }
    const b=ctx6('pcTiles')
    tiles(b)
    b.strokeStyle='#fcfcff';b.lineWidth=3;b.beginPath()
    const point=i=>[(i%n+.5)*320/n,(Math.floor(i/n)+.5)*320/n]
    for(const i of line)b.lineTo(...point(i))
    b.stroke()
    line.forEach((k,i)=>{
      const [x,y]=point(k)
      b.fillStyle='#08182a';b.beginPath();b.arc(x,y,11,0,Math.PI*2);b.fill()
      b.textAlign='center';b.fillStyle='#fff';b.font='16px system-ui';b.fillText(i?'B':'A',x,y+5)
    })
    if(view==='surface'){
      const mesh=[]
      const coord=v=>{
        const x=((v.k%n+.5)/n-.5)*450,y=((Math.floor(v.k/n)+.5)/n-.5)*450
        const z=clamp(v.y[Math.round(u*(v.y.length-1))]/scale,-1.8,1.8)
        const depth=x*Math.sin(rotation)+y*Math.cos(rotation)
        const mag=980/(1070-depth*.54)
        return {x:350+(x*Math.cos(rotation)-y*Math.sin(rotation))*mag,y:196+(depth*pitch-z*54)*mag,depth}
      }
      for(let y=0;y<n-1;y++)for(let x=0;x<n-1;x++){
        const i=y*n+x,vs=[cells[i],cells[i+1],cells[i+1+n],cells[i+n]]
        if(vs.some(v=>!v))continue
        const pts=vs.map(coord)
        mesh.push({pts,z:pts.reduce((s,v)=>s+v.depth,0),amp:vs.reduce((s,v)=>s+v.amp,0)/(4*scale)})
      }
      g.lineWidth=1.6;g.strokeStyle='#09182788'
      for(const {pts,amp} of mesh.sort((a,b)=>a.z-b.z)){
        g.fillStyle=shade6(amp);g.beginPath();for(const v of pts)g.lineTo(v.x,v.y)
        g.closePath();g.fill();g.stroke()
      }
    }else if(view==='flow'){
      const frames=current().frames,b=frames[k],a0=frames[Math.max(0,k-Math.round(d.fs*.2))]
      const w=700/b.W,h=420/b.H
      b.mask.forEach((v,i)=>{if(v){g.fillStyle='#22405a';g.fillRect(i%b.W*w,Math.floor(i/b.W)*h,w,h)}})
      const vectors=flow(a0,b)
      for(const v of vectors){
        const x=(v.x+.5)*w,y=(v.y+.5)*h,dx=w*v.dx,dy=h*v.dy
        g.fillStyle='#7adac9';g.fillRect(x-2,y-2,4,4)
        if(!dx&&!dy)continue
        g.save();g.translate(x,y);g.rotate(Math.atan2(dy,dx));g.strokeStyle='#ffcf7e';g.lineWidth=3
        const r=Math.hypot(dx,dy)
        g.beginPath();g.moveTo(0,0);g.lineTo(r,0);g.lineTo(r-7,5);g.moveTo(r,0);g.lineTo(r-7,-5);g.stroke();g.restore()
      }
      g.fillStyle='#fff';g.fillText(vectors.length+' · Δ '+fmt((b.time-a0.time)*1000,0)+' ms',12,28)
    }else{
      g.save();g.translate(140,0);g.scale(.6,1);tiles(g);g.restore()
      if(view==='phase'&&!cells.some(v=>v?.phase!=null)){g.fillStyle='#fff';g.fillText(t('相位資料不足','Phase unavailable'),240,210)}
    }
    matrix6('pcPath',path.map(k=>cells[k]?Array.from(cells[k].y,v=>.5+.26*v/scale):[null]),u)
    if(band)matrix6('pcWavelets',band.grid,u)
    line6('pcReplay',[{values:d.common}],{lines:[[u,'#fff']],dec:4})
    $('pcMoment').textContent=fmt(a.moment,2)+' s'
    $('pcScrub').value=Math.min(995,u*1000);$('pcScrub').style.setProperty('--p',u*100+'%')
    mark()
  }
  function scrub(value){
    a.moment=current().start+clamp(value,0,9.95)
    if(!a.r.simulation&&!a.source.seeking)a.source.currentTime=a.moment
    if($('psMoment')){$('psMoment').value=a.moment;$('psMoment').style.setProperty('--p',getTime()*100+'%')}
    if($('psTime'))$('psTime').textContent=fmt(a.moment,2)+' s'
    const cursor=document.querySelector('#psMapPlot svg path:last-of-type')
    if(cursor){
      const x=7+466*getTime()
      cursor.setAttribute('d','M'+x+' 3L'+x+' 172')
      const point=cursor.nextElementSibling
      if(point)point.style.display='none'
    }
    paintMap(a);fieldDraw()
  }
  function pause(){
    playing=false;cancelAnimationFrame(run)
    const b=document.querySelector('[data-six="playField"]')
    if(b){b.textContent=t('同步回放','Play linked views');b.setAttribute('aria-pressed','false')}
  }
  function start(){
    if(playing){pause();return}
    stopPhase()
    if(getTime()>=.994)scrub(0)
    playing=true;stamp=performance.now()-getTime()*10000
    const b=document.querySelector('[data-six="playField"]')
    b.textContent=t('暫停','Pause');b.setAttribute('aria-pressed','true')
    let prev=0
    function tick(now){
      if(!playing||!$('pcSurface')||document.hidden){pause();return}
      if(now-prev>45){scrub((now-stamp)/1000);prev=now}
      if(now-stamp>=9950){pause();return}
      run=requestAnimationFrame(tick)
    }
    run=requestAnimationFrame(tick)
  }
  function wire(){
    if(!$('pcSurface'))return
    const points=$('pcTiles'),surface=$('pcSurface')
    const pos=e=>{
      const [u,v]=relative6(e,points)
      return Math.min(n-1,Math.floor(v*n))*n+Math.min(n-1,Math.floor(u*n))
    }
    points.onpointerdown=e=>{pause();points.setPointerCapture(e.pointerId);drag=pos(e)}
    points.onpointercancel=()=>{drag=null}
    points.onpointerup=e=>{
      if(drag==null)return
      const k=pos(e)
      line=drag===k?[line[1],k]:[drag,k];drag=null;render()
    }
    if(view==='surface'){
      surface.onpointerdown=e=>{surface.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,rotation,pitch]}
      surface.onpointermove=e=>{
        if(!Array.isArray(drag))return
        rotation=drag[2]+(e.clientX-drag[0])*.012;pitch=clamp(drag[3]+(drag[1]-e.clientY)*.005,.12,.63)
        fieldDraw()
      }
      surface.onpointercancel=surface.onpointerup=()=>{drag=null}
    }
    $('pcScrub').oninput=e=>{pause();scrub(+e.target.value/100)}
    for(const id of ['pcPath','pcWavelets','pcReplay'])if($(id))$(id).onclick=e=>{pause();scrub(relative6(e)[0]*10)}
    fieldDraw()
  }
  function click(k,arg){
    if(k==='playField'){start();return}
    pause()
    if(k==='cells'){n=+arg;line=[n*n/2+2,n*n/2+n-3];id=-1}
    else if(k==='field')view=arg
    else if(k==='track'){track=!track;id=-1}
    else if(k==='flowLayer')flowMode=!flowMode
    else if(k==='retake'){
      const c=current()
      retake(t('重測 ','Repeat ')+c.start+'–'+(c.start+10)+' s · '+(c.score.bpm?fmt(c.score.bpm)+' BPM':c.score.status))
      return
    }
    render()
  }
  return {build,wire,click,pause,mark}
}
