import {words,fmt,colors,traces} from './studio-plots.js'
import {btn,card,note,row,axis,table,legend,range,metric} from './studio-view.js'
import {demonstration,slices,inspectSlice} from './studio-spatial.js'
import {extract,clamp} from './rppg.js'
import {pixelBox} from './sites.js'
import {tau} from './spectral.js'

const t=words
const names=()=>t(['中央','左上','右上','左下','右下'],['Center','Upper left','Upper right','Lower left','Lower right'])
const descriptions={
  ok:['通過','Accepted'],motion:['位移','Motion'],light:['光線干擾','Flicker'],sparse:['影格不足','Sparse frames'],repeated:['影格重複','Repeated frames'],
  unstable:['波形不穩','Unstable'],reference:['缺背景','No background'],flat:['弱訊號','Low signal'],dark:['過暗','Dark'],region:['取樣不足','Too little skin'],
  recording:['全片未通過','Clip rejected'],short:['片段不足','Short clip'],local:['局部不一致','Local mismatch']
}
export const reason=key=>t(...(descriptions[key]||descriptions.unstable))
export function reviewMap(movie,palm,source){
  let r=movie
  if(movie.demo){
    if(!palm.naturalWidth)return null
    const c=document.createElement('canvas');c.width=c.height=200
    const g=c.getContext('2d',{willReadFrequently:true})
    g.drawImage(palm,0,0,200,200)
    r=demonstration(extract(g.getImageData(0,0,200,200).data,200,200,0))
  }
  if(!r?.frames?.length)return null
  const items=slices(r),cache=new Map()
  if(r.simulation)items.forEach((v,i)=>cache.set(i,inspectSlice(v)))
  return {r,source,items,index:0,zone:0,moment:5,cache,play:false}
}
function detail(a){
  if(!a.cache.has(a.index))a.cache.set(a.index,inspectSlice(a.items[a.index]))
  return a.cache.get(a.index)
}
export function mapMarkup(a,advanced){
  if(!a?.items.length)return note(t('請載入至少十秒的影片。','Load ten seconds of video or more.'))
  const clip=a.items[a.index],{zones,bg,fs,removed,best}=detail(a)
  const {score,start}=clip
  const z=zones[a.zone],valid=score.bpm!=null
  const phase=valid&&zones.filter(v=>v?.phase!=null).length>=2
  a.phase=phase
  const headline=valid&&zones.some(x=>x&&(!x.agrees||x.unstable))?'local':score.status
  const selected=names()[a.zone]
  const quality=v=>!v?t('不足','Sparse'):!valid?'—':v.unstable?t('位移','Shift'):v.agrees?fmt(v.bpm):t('不一致','Mismatch')
  const strips=a.items.map(({start,score},i)=>{
    const local=a.cache.get(i)?.zones.some(v=>v&&(!v.agrees||v.unstable))
    const status=score.bpm&&local?'local':score.status
    return btn('part:'+i,`<small>${start}–${start+10} s</small><b data-state="${status}">${reason(status)}</b>`,i===a.index)
  }).join('')
  const bgWave=bg?Array.from(bg):null
  const raw=z?Array.from(z.raw):null
  const max=Math.max(.0002,...(raw||[]).map(Math.abs),...(bgWave||[]).map(Math.abs))
  const map=card(t('五區訊號地圖','Five-region map'),
    row(a.r.simulation?t('模擬手掌 · 40 秒','Simulated palm · 40 s'):t('本機影片','Local video')+' · '+fmt(a.r.duration)+' s',
      score.bpm?fmt(score.bpm)+' BPM':reason(score.status))+
    '<div class="ps-segments">'+strips+'</div>'+
    `<div class="ps-map"><div class="ps-image"><canvas width="560" height="560" id="psHand" role="img" aria-label="${t('畫面取樣區','Sampled regions')}"></canvas></div><div class="ps-sectors">${zones.map((v,i)=>btn('zone:'+i,`<span><i>${i+1}</i> ${names()[i]}</span><strong>${quality(v)}</strong>`,a.zone===i)).join('')}</div></div>`+
    row(t('畫面座標 · BPM','Image coordinates · BPM'),best==null?'':btn('zone:'+best,t('建議區域 · ','Strongest · ')+names()[best]))+
    `<div class="ps-cursor">${range('psMoment',start,start+9.95,Math.min(start+9.95,a.moment),.05)}<output id="psTime">${fmt(a.moment,2)} s</output></div>`+
    '<div class="ps-switch">'+(phase?btn('animate',a.play?t('暫停相位','Pause phase'):t('播放相位','Play phase'),a.play):'')+
    (a.r.simulation?btn('camera',t('拍攝影片','Record video')):btn('frame',t('回到原片','Original frame')))+btn('movie',t('匯入影片','Import video'))+'</div>'+
    note(t('取樣區隨畫面膚色中心移動。分區代表影像位置，沒有辨識解剖標誌。','Regions follow the skin centroid in the image. Labels describe image positions only.')))
  const wave=card(selected+' · '+reason(headline),
    legend([t('相對 POS','Relative POS'),t('背景亮度 · 對數','Log background')])+
    `<div id="psMapPlot">${traces('Region / background',[[raw,colors[0]],[bgWave,colors[1],1.5,true]],(a.moment-start)/10,175,[-max,max])}</div>`+axis(start+' s',start+10+' s')+
    metric([[t('片段品質','Clip quality'),valid?score.sqi+' / 100':'—'],[t('同頻區域','Agreeing'),valid?zones.filter(v=>v?.agrees&&!v.unstable).length+' / 5':'—'],
      [t('區域主頻能量','Peak power'),z&&valid?fmt(z.support*100,0)+'%':'—']])+
    (valid?'':note(t('重拍建議','To retry')+' · '+(score.status==='light'?t('改用穩定光源，保留一圈背景。','Use a steady light and leave a border of background.'):
      score.status==='region'||score.status==='reference'?t('調整選區，讓手掌和背景同時入鏡。','Adjust framing to include skin and background.'):
      t('固定手腕與鏡頭，連續錄製 20–30 秒。','Support the wrist and camera for 20–30 seconds.'))))+
    note(!bg?t('本段缺少背景亮度對照。','Background reference unavailable.'):!valid?
      t('拒判原因','Reason')+' · '+reason(score.status)+' · '+t('不顯示分區脈率。','Regional rates withheld.'):
      t('每個區域和背景共用同一時間軸。','All regions and the background use a shared clock.'))+
    (phase?row(t('相對合成波的相位','Phase vs. combined'),z?.phase==null?'—':fmt(z.phase)+'°')+
      note(t('動畫以 0.25 倍速顯示估計相位，底圖停在游標。每格約 ','Phase at 0.25× on a still frame. Approx. ')+fmt(1000/fs)+' ms'+t('。不可推算血流方向或速度。','. No inference about blood flow direction or speed.')):
      note(t('時間戳、幀率或區域一致性不足時停用相位動畫。','Phase requires stable timing, frame rate and region agreement.')))+
    (advanced&&removed?.length?'<h3>'+t('移除單區後重算','Leave one region out')+'</h3>'+
      table([t('移除','Omit'),'POS · BPM','Δ BPM'],removed.map((v,i)=>[names()[i],fmt(v?.bpm),fmt(v?.delta)]))+
      note(t('每次移除一區並重跑原始判定。破折號代表未通過或缺值。','Each row reruns the original checks without one region. Dashes indicate rejection or unavailable values.')):''))
  return '<div class="ps-duo">'+map+wave+'</div>'
}
export function paintMap(a,cycle=null){
  const canvas=document.getElementById('psHand')
  if(!canvas||!a?.items.length)return
  const source=a.source,w=source.videoWidth||source.naturalWidth,h=source.videoHeight||source.naturalHeight
  if(!w||!h||source.seeking)return
  const ctx=canvas.getContext('2d'),rect=pixelBox(a.r.target,w,h)
  const scale=560/Math.max(rect[2],rect[3]),width=rect[2]*scale,height=rect[3]*scale
  const X=(560-width)/2,Y=(560-height)/2
  ctx.fillStyle='#09141c';ctx.fillRect(0,0,560,560);ctx.drawImage(source,...rect,X,Y,width,height)
  const clip=a.items[a.index],{zones}=detail(a)
  const f=clip.frames.reduce((p,v)=>!p||Math.abs(v.time-a.moment)<Math.abs(p.time-a.moment)?v:p,null)
  if(!f?.zoneIndex)return
  const [dx,dy]=[width/f.W,height/f.H]
  const centers=zones.map(()=>[0,0,0])
  a.overlay={X,Y,width,height,f,centers}
  ctx.fillStyle='#09141c50';ctx.fillRect(X,Y,width,height)
  for(let k=0;k<f.zoneIndex.length;k++){
    const i=f.zoneIndex[k]-1
    if(i<0)continue
    const x=X+k%f.W*dx,y=Y+Math.floor(k/f.W)*dy,c=centers[i],zone=zones[i]
    c[0]+=x+dx/2;c[1]+=y+dy/2;c[2]++
    ctx.globalAlpha=cycle!=null&&zone?.phase!=null ? .35+.28*Math.cos(cycle+zone.phase*Math.PI/180) : a.zone===i ? .53 : .15
    ctx.fillStyle=zone?.agrees?'#4deadd':'#ffb855'
    ctx.fillRect(x,y,dx+.15,dy+.15)
  }
  ctx.globalAlpha=1;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 28px sans-serif'
  centers.forEach(([sx,sy,n],i)=>{
    if(!n)return
    const x=sx/n,y=sy/n
    ctx.beginPath();ctx.arc(x,y,23,0,tau)
    ctx.fillStyle='#0a1621';ctx.fill();ctx.lineWidth=i===a.zone?6:2
    ctx.strokeStyle=i===a.zone?'#fff':zones[i]?.agrees?'#54e8cc':'#ffd590';ctx.stroke()
    ctx.fillStyle='#fff';ctx.fillText(String(i+1),x,y+1)
  })
}
export function pickZone(a,x,y){
  if(!a.overlay)return -1
  const {X,Y,width,height,f,centers}=a.overlay
  const badge=centers.findIndex(([sx,sy,n])=>n&&Math.hypot(sx/n-x*560,sy/n-y*560)<23)
  if(badge!==-1)return badge
  const col=Math.floor((x*560-X)/width*f.W),line=Math.floor((y*560-Y)/height*f.H)
  return col<0||line<0||col>=f.W||line>=f.H?-1:f.zoneIndex[line*f.W+col]-1
}
