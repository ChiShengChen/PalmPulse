import {translate} from './i18n.js'
import {stats,MAX_GAP} from './live-analysis.js'

const fmt=x=>(Math.abs(x)<.005?0:x).toFixed(2)
export function showReading(x,difference=false){
  if(!Number.isFinite(x))return '—'
  return (difference&&x>=.005?'+':'')+fmt(x)
}
export function trend(canvas,rows,view,channel,period,color,active){
  const s=stats(rows,view,channel)
  const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(3,window.devicePixelRatio||1)
  if(!w||!h)return s
  const pw=Math.round(w*dpr),ph=Math.round(h*dpr)
  if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph}
  const g=canvas.getContext('2d')
  g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h)
  g.font='12px Arial,sans-serif'
  const x0=Math.max(39,6+Math.ceil(g.measureText(s.lo.toFixed(1)).width),6+Math.ceil(g.measureText(s.hi.toFixed(1)).width))
  const x1=w-8,top=9,bottom=h-23,width=x1-x0,height=bottom-top
  const end=rows.at(-1)?.t??0,start=end-period
  const x=t=>x0+(t-start)*width/period,y=v=>top+(s.hi-v)*height/(s.hi-s.lo)
  g.lineWidth=1;g.strokeStyle='#253440'
  g.fillStyle='#9aaec2';g.textAlign='right';g.textBaseline='middle'
  for(let i=0;i<=2;i++){
    const yy=top+i*height/2
    g.beginPath();g.moveTo(x0,yy);g.lineTo(x1,yy);g.stroke()
    if(s.count)g.fillText((s.hi-(s.hi-s.lo)*i/2).toFixed(1),x0-7,yy)
  }
  const steps=period===10?5:6
  g.textBaseline='bottom'
  for(let i=0;i<=steps;i++){
    const xx=x0+i*width/steps
    g.beginPath();g.setLineDash([3,4]);g.moveTo(xx,top);g.lineTo(xx,bottom);g.stroke()
    g.setLineDash([]);g.textAlign=!i?'left':i===steps?'right':'center'
    if(w<355&&i%2&&i!==steps)continue
    g.fillText(i===steps?(translate(active?'現在':'末端')):'−'+Math.round(period*(1-i/steps))+'s',xx,h-1)
  }
  if(!s.count){
    g.textAlign='center';g.textBaseline='middle';g.fillText(translate('等待有效樣本'),x0+width/2,top+height/2)
    return s
  }
  const grad=g.createLinearGradient(0,top,0,bottom)
  grad.addColorStop(0,color+'55');grad.addColorStop(1,color+'03')
  let segment=[]
  function flush(){
    if(!segment.length)return
    g.strokeStyle=color;g.lineWidth=2;g.lineJoin='round';g.lineCap='round'
    g.beginPath()
    for(let i=0;i<segment.length;i++){
      const [xx,yy]=segment[i]
      if(i===0)g.moveTo(xx,yy);else g.lineTo(xx,yy)
    }
    if(segment.length===1)g.lineTo(segment[0][0]+.12,segment[0][1])
    g.stroke()
    g.lineTo(segment.at(-1)[0],bottom);g.lineTo(segment[0][0],bottom);g.closePath()
    g.fillStyle=grad;g.fill();segment=[]
  }
  let previous=null
  for(const row of rows){
    const v=row[view][channel]
    if(v==null||previous!=null&&row.t-previous>MAX_GAP)flush()
    if(v!=null)segment.push([x(row.t),y(v)])
    previous=row.t
  }
  flush()
  const current=rows.at(-1)[view][channel]
  if(current!=null){
    for(const [r,tone] of [[7,color+'36'],[4,color],[1.7,'#fff']]){
      g.fillStyle=tone;g.beginPath();g.arc(x1,y(current),r,0,Math.PI*2);g.fill()
    }
  }
  return s
}
