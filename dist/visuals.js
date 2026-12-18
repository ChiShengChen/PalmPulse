import {translate} from './i18n.js'
import {pixelBox} from './sites.js'
import {clamp, sample, skin} from './rppg.js'
export const $=id=>document.getElementById(id)
const TAU=2*Math.PI
export const mint='#54e8cc'
const pad=n=>String(n).padStart(2,'0')
export function clock(t){
  const cs=Math.round(Math.max(0,t)*100)
  return pad(Math.floor(cs/6000))+':'+pad(Math.floor(cs/100)%60)+'.'+pad(cs%100)
}
export function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c}
function fit(c){
  const d=Math.min(devicePixelRatio||1,3)
  const w=c.clientWidth,h=c.clientHeight
  if(!w||!h)return null
  if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){c.width=Math.round(w*d);c.height=Math.round(h*d)}
  const g=c.getContext('2d');g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,w,h)
  return g
}
export function demoData(){
  const signal=new Float64Array(901),fs=30
  const p=(x,a,s)=>Math.exp(-((x-a)**2)/(2*s*s))
  for(let i=0;i<signal.length;i++){
    const t=i/fs,u=t*74/60+.032*Math.sin(t*2.47)+.015*Math.sin(t*4.31),v=u%1
    const cycle=Math.floor(u)
    const amp=1+.138*Math.sin(cycle*2.17)+.072*Math.cos(cycle*.93)
    const wave=2.5*p(v,.24,.097)+1.23*p(v,.53,.126)+.29*p(v,.76,.089)-.95
    signal[i]=amp*wave+.162*Math.sin(t*3)+.052*Math.cos(t*10)+.03*Math.sin(39*t)
  }
  return {demo:true,target:{site:'palm',label:'手掌',roi:null},bpm:74,quality:'良好',signal,duration:30,start:0,span:30,fs,zones:5}
}
// Deterministic procedural signal used exclusively for the labelled demo.
function noise(x,y,k){
  const hashed=(i,j)=>{const z=Math.sin(i*174.381+j*319.571+k*89.73)*47119.817;return z-Math.floor(z)-.5}
  const i=Math.floor(x),j=Math.floor(y)
  let p=x-i,q=y-j;p*=p*(3-2*p);q*=q*(3-2*q)
  return (hashed(i,j)*(1-p)+hashed(i+1,j)*p)*(1-q)+(hashed(i,j+1)*(1-p)+hashed(i+1,j+1)*p)*q
}
function seedDemo(source){
  const size=136,c=canvas(size,size),g=c.getContext('2d',{willReadFrequently:true})
  g.drawImage(source,0,0,size,size)
  const base=g.getImageData(0,0,size,size).data
  const field=new Float32Array(size*size*3)
  for(let i=0;i<size*size;i++){
    const x=(i%size)/size,y=Math.floor(i/size)/size
    const dx=x+.059*noise(6*x,6*y,3),dy=y+.063*noise(5*x,5*y,5)
    for(let k=0;k<3;k++)field[i*3+k]=1.44*noise(9*dx,9*dy,k+1)+1.21*noise(16*dx,16*dy,k+7)+.84*noise(25*dx,25*dy,k+12)+.41*noise(43*dx,43*dy,k+25)
  }
  const mask=canvas(900,900),context=mask.getContext('2d',{willReadFrequently:true})
  context.drawImage(source,0,0,900,900)
  const data=context.getImageData(0,0,900,900)
  for(let i=0;i<data.data.length;i+=4){
    data.data[i+3]=Math.round(255*clamp((data.data[i]-data.data[i+2]+1)/26,0,1))
  }
  context.putImageData(data,0,0)
  return {size,field,base,mask}
}
function color(data,j,v,weight){
  const m=clamp(Math.abs(v),0,1),cold=v<0
  const a=clamp(m*2.1,0,1),b=clamp((m-.45)*1.8,0,1)
  data[j]=cold?169-134*a-22*b:255
  data[j+1]=cold?229-57*a-86*b:227-57*a-94*b
  data[j+2]=cold?255:139-83*a-20*b
  data[j+3]=255*weight*clamp(m*1.85,0,.96)
}
const tmp=canvas(20,20),context=tmp.getContext('2d',{willReadFrequently:true})
const layer=canvas(900,900),brush=layer.getContext('2d')
let demo
function demoMap(source,t){
  demo??=seedDemo(source)
  const {size,field,mask}=demo
  if(tmp.width!==size||tmp.height!==size){tmp.width=tmp.height=size}
  const map=context.createImageData(size,size),phase=TAU*(t*74/60+.032*Math.sin(t*2.47))
  const a=Math.cos(phase),b=Math.sin(phase),c=.38*Math.sin(phase*.47+.4)
  for(let i=0;i<field.length/3;i++){
    const y=Math.floor(i/size)/size
    const fade=clamp((.975-y)*9,0,1)
    const v=1.12*(a*field[i*3]+b*field[i*3+1]+c*field[i*3+2])+.08*b+.06
    color(map.data,i*4,v,fade)
  }
  context.putImageData(map,0,0)
  brush.clearRect(0,0,900,900)
  brush.drawImage(tmp,0,0,900,900)
  brush.globalCompositeOperation='destination-in'
  brush.drawImage(mask,0,0)
  brush.globalCompositeOperation='source-over'
  return layer
}
function realMap(source,result,t){
  const {frames}=result
  let lo=0,hi=frames.length-1
  while(hi-lo>1){const j=(hi+lo)>>1;if(frames[j].time>t)hi=j;else lo=j}
  const f=frames[lo],h=frames[hi],a=clamp((t-f.time)/(h.time-f.time||1),0,1)
  const {W,H}=f,w=W*5,height=H*5
  if(tmp.width!==w||tmp.height!==height){tmp.width=w;tmp.height=height}
  context.drawImage(source,...pixelBox(result.target,source.width,source.height),0,0,w,height)
  const image=context.getImageData(0,0,w,height),data=image.data
  const values=f.local.map((v,i)=>v*(1-a)+h.local[i]*a)
  for(let y=0,k=0;y<height;y++)for(let x=0;x<w;x++,k+=4){
    if(!skin(data[k],data[k+1],data[k+2])||!(a<.5?f:h).mask[Math.floor(y/5)*W+Math.floor(x/5)]){data[k+3]=0;continue}
    const X=clamp((x-2)/5,0,W-1.001),Y=clamp((y-2)/5,0,H-1.001)
    const i=Math.floor(X),j=Math.floor(Y),p=X-i,q=Y-j,d=j*W+i
    const v=(1-q)*(values[d]*(1-p)+values[d+1]*p)+q*(values[d+W]*(1-p)+values[d+W+1]*p)
    color(data,k,v,1)
  }
  context.putImageData(image,0,0)
  return tmp
}
export function renderPair(source,result,t,opacity){
  const original=$('raw'),overlay=$('overlay')
  const scale=result.demo?1:Math.min(1,980/Math.max(source.videoWidth,source.videoHeight))
  const w=result.demo?900:Math.round(source.videoWidth*scale),h=result.demo?900:Math.round(source.videoHeight*scale)
  if(!w||!h)return
  if(original.width!==w||original.height!==h){
    original.width=overlay.width=w;original.height=overlay.height=h
  }
  const g=original.getContext('2d',{alpha:false}),o=overlay.getContext('2d',{alpha:false})
  g.drawImage(source,0,0,w,h);o.drawImage(original,0,0)
  if(result.bpm&&opacity){
    const map=result.demo?demoMap(source,t):realMap(original,result,t)
    o.globalAlpha=opacity
    o.drawImage(map,...pixelBox(result.target,w,h))
    o.globalAlpha=1
  }
  if(result.target?.roi){
    o.save();o.strokeStyle="#66efd6";o.lineWidth=Math.max(1.5,Math.max(w,h)/385)
    o.setLineDash([o.lineWidth*4,o.lineWidth*2]);o.strokeRect(...pixelBox(result.target,w,h));o.restore()
  }
}
export function limits(result,t,span){
  const length=Math.min(result.duration,span),start=clamp(t-length/2,0,result.duration-length)
  return [start,start+length]
}
function points(result,t){return sample(result.signal,(t-result.start)*result.fs)}
function trace(g,coords,base,h,tone,weight){
  if(coords.length<2)return
  const shape=()=>{
    g.beginPath();g.moveTo(...coords[0])
    for(let i=1;i<coords.length-1;i++){
      const [x,y]=coords[i],[a,b]=coords[i+1]
      g.quadraticCurveTo(x,y,(x+a)/2,(y+b)/2)
    }
    g.lineTo(...coords.at(-1))
  }
  if(tone===mint){
    const grad=g.createLinearGradient(0,base-h,0,base)
    grad.addColorStop(0,'#37e6cb3f');grad.addColorStop(1,'#37e6cb00')
    shape();g.lineTo(coords.at(-1)[0],base);g.lineTo(coords[0][0],base);g.closePath()
    g.fillStyle=grad;g.fill()
  }
  shape();g.lineWidth=weight;g.lineJoin='round';g.lineCap='round';g.strokeStyle=tone;g.stroke()
}
export function plotTrace(g,w,h,result,t,span,unit=1){
  const [a,b]=limits(result,t,span),length=b-a
  const small=w<520*unit,x0=5*unit,width=w-2*x0,y0=6*unit,base=h-25*unit
  const graphH=base-y0,mid=y0+graphH*.52,value=y=>mid-clamp(y,-1.85,2.25)*graphH*.22
  const xOf=u=>x0+width*(u-a)/length
  const cursor=xOf(t),y=value(points(result,t))
  g.save()
  g.font=(small?11.5:12.5)*unit+'px Arial, sans-serif';g.textBaseline='bottom';g.lineWidth=.8*unit
  for(let k=0;k<=4;k++){
    const yy=y0+graphH*k/4
    g.beginPath();g.moveTo(x0,yy);g.lineTo(w-x0,yy)
    g.strokeStyle=k===2?'#344656':'#23313f';g.stroke()
  }
  const step=span/(small?4:8)
  const x0tick=Math.ceil((a-.00001)/step)*step
  for(let u=x0tick;u<=b+.00001;u+=step){
    const x=xOf(u)
    g.beginPath();g.moveTo(x,y0);g.lineTo(x,base)
    g.strokeStyle='#2b3947';g.setLineDash([3*unit,4*unit]);g.stroke();g.setLineDash([])
    g.fillStyle='#91a3b8';g.textAlign=x<23*unit?'left':x>w-23*unit?'right':'center'
    g.fillText(+u.toFixed(1)+' s',x,h)
  }
  const partial=(left,right,tone,weight)=>{
    const n=Math.max(2,Math.ceil((right-left)*Math.max(45,result.fs*2)))
    const coords=[]
    for(let i=0;i<=n;i++){
      const now=left+(right-left)*i/n
      coords.push([xOf(now),value(points(result,now))])
    }
    trace(g,coords,base,graphH,tone,weight*unit)
  }
  partial(a,t,mint,small?2.1:2.6);partial(t,b,'#61758d',small?1.9:2.35)
  g.strokeStyle='#79efdcab';g.lineWidth=1.25*unit;g.beginPath();g.moveTo(cursor,0);g.lineTo(cursor,base+2*unit);g.stroke()
  for(const [radius,tint] of [[9,'#52f1d622'],[5.4,'#0b2830'],[4.4,mint],[2.35,'#eefffc']]){
    g.beginPath();g.arc(cursor,y,radius*unit,0,TAU);g.fillStyle=tint;g.fill()
  }
  g.restore()
}
export function renderWave(result,t,span){
  const c=$('wave'),g=fit(c)
  if(g)plotTrace(g,c.clientWidth,c.clientHeight,result,t,span)
}
export function renderMini(result,t){
  const c=$('mini'),g=fit(c)
  if(!g)return
  const w=c.clientWidth,h=c.clientHeight,start=clamp(t-1.75,0,result.duration-2.8)
  const coords=[]
  for(let i=0;i<=100;i++)coords.push([1+(w-2)*i/100,h*(.56-clamp(points(result,start+i*.028),-1.9,2.3)*.21)])
  trace(g,coords,h,h,result.bpm?mint:'#536478',1.75)
}
// Render a phone-friendly report without external fonts or remote assets.
export function report(result,t,span,opacity){
  const paper=$('sheet'),g=paper.getContext('2d',{alpha:false})
  const text=(s,x,y,size,style='#f4f8ff',bold=false,align='left')=>{
    g.font=(bold?'bold ':'')+size+'px sans-serif';g.fillStyle=style;g.textAlign=align;g.fillText(translate(s),x,y,align==='right'?500:x===687?185:1038-x)
  }
  g.fillStyle='#0e1823';g.fillRect(0,0,1080,1350)
  text('PalmPulse',45,70,34,mint,true);text('多部位脈波',45,146,53,'#f4f8ff',true)
  text((result.demo?'模擬範例':'影片分析')+'  ·  '+result.target.label,260,70,26,'#adbed1')
  text(result.bpm?Math.round(result.bpm)+' BPM':'訊號不足',1034,122,65,mint,true,'right')
  text('原始影像',45,222,28);text('脈動放大  ·  '+(result.bpm?opacity+'%':'無疊圖'),553,222,28)
  for(const [id,x]of [['raw',45],['overlay',553]]){
    const src=$(id),scale=Math.min(482/src.width,640/src.height)
    g.save();g.beginPath();g.roundRect(x,245,482,640,20);g.clip()
    g.fillStyle='#09121b';g.fillRect(x,245,482,640)
    const w=src.width*scale,h=src.height*scale
    g.drawImage(src,x+(482-w)/2,245+(640-h)/2,w,h)
    g.restore()
  }
  text('合成波形  ·  相對值',45,953,29,mint,true)
  text('藍  負偏移',687,953,26,'#63baff');text('橙  正偏移',881,953,26,'#ffab61')
  g.save();g.translate(45,980);plotTrace(g,990,192,result,t,span,1.8);g.restore()
  text('品質  '+result.quality,45,1235,28)
  text(clock(t)+'  /  '+clock(result.duration),1035,1235,28,'#ddebf6',false,'right')
  text('僅供研究參考。顏色表示相對變化，無法量測實際血流量或血氧。',45,1302,24,'#a3b4c8')
  return paper
}
