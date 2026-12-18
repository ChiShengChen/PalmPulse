import {landmarks} from './ppg.js'
import {clamp,sample} from './rppg.js'

const inks=['#54e8cc','#ffba7b']
export function context(c){
  const w=c.clientWidth,h=c.clientHeight,d=Math.min(devicePixelRatio||1,3)
  if(!w||!h)return null
  if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){
    c.width=Math.round(w*d);c.height=Math.round(h*d)
  }
  const g=c.getContext('2d')
  g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,w,h)
  g.lineCap=g.lineJoin='round'
  return {g,w,h}
}
export function line(g,x,y,u,v,color,dash=[]){
  g.beginPath();g.moveTo(x,y);g.lineTo(u,v)
  g.strokeStyle=color;g.lineWidth=1;g.setLineDash(dash);g.stroke();g.setLineDash([])
}
export function dot(g,x,y,r,fill,stroke,width=1){
  g.beginPath();g.arc(x,y,r,0,Math.PI*2)
  g.fillStyle=fill;g.fill()
  if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke()}
}
function wave(g,curve,i,X,Y,mini){
  const n=curve.length-1
  g.beginPath()
  for(let k=0;k<=n;k++)g.lineTo(X(k/n),Y(curve[k]))
  g.strokeStyle=inks[i];g.lineWidth=mini?1.55:2.65
  if(i)g.setLineDash(mini?[3,3]:[7,5])
  g.stroke();g.setLineDash([])
  if(!i&&!mini){
    g.lineTo(X(1),Y(0));g.lineTo(X(0),Y(0));g.closePath()
    const fade=g.createLinearGradient(0,Y(1),0,Y(0))
    fade.addColorStop(0,'#39debf35');fade.addColorStop(1,'#3ae3c602')
    g.fillStyle=fade;g.fill()
  }
}
export function thumbnail(c,curves){
  const ctx=context(c)
  if(!ctx)return
  const {g,w,h}=ctx
  curves.forEach((v,i)=>wave(g,v,i,x=>2+x*(w-4),y=>h-4-y*(h-9),true))
}

const left=32,right=17
export const chartPosition=(width,x)=>clamp((x-left)/(width-right-left),0,1)
export function drawComparison(c,view,cursor,reference){
  const ctx=context(c)
  if(!ctx)return
  const {g,w,h}=ctx,beat=view.mode==='beat',top=reference>=0?49:21,bottom=h-31
  const X=t=>left+(w-right-left)*t,Y=v=>bottom-v*(bottom-top)
  g.font='12px Arial, sans-serif';g.textBaseline='middle'
  for(let i=0;i<=4;i++){
    const y=Y(i/4)
    g.fillStyle='#a0b3c7';g.textAlign='right'
    if(i%2===0)g.fillText((i/4).toFixed(1),left-9,y)
    line(g,left,y,w-right,y,i===2?'#4d6577':'#2a3949',i%2?[3,5]:[])
    const x=X(i/4)
    g.textAlign='center';g.fillText(beat?i*25+'%':i+' s',x,bottom+21)
    line(g,x,top,x,bottom,'#293848')
  }
  view.curves.forEach((v,i)=>{if(v)wave(g,v,i,X,Y,false)})
  const px=X(cursor)
  line(g,px,top-5,px,bottom,'#d7e6f3a0',[3,4])
  view.curves.forEach((v,i)=>{
    if(!v)return
    dot(g,px,Y(sample(v,cursor*(v.length-1))),5,inks[i],'#0e1823',2)
  })
  if(reference<0)return
  const curve=view.curves[reference],ink=inks[reference]
  landmarks.forEach(({at},i)=>{
    const x=X(at/100),y=Y(sample(curve,at/100*(curve.length-1))),selected=Math.abs(cursor-at/100)<.0001
    const sign=i===2?1:-1,y2=y+sign*(w<400?23:29)
    line(g,x,y,x,y2,ink)
    if(selected)dot(g,x,y,11,ink+'38')
    dot(g,x,y,4,ink,'#0e1923',1.4)
    dot(g,x,y2,11,selected?ink:'#0c1d27',ink,1.4)
    g.fillStyle=selected?'#071a1e':ink;g.textAlign='center';g.font='bold 13px Arial'
    g.fillText(landmarks[i].key,x,y2+.8)
  })
}
