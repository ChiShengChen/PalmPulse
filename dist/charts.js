import {translate} from './i18n.js'
// Canvas plots use physical units for axes; colour is scaled within each panel.
import {clamp} from './rppg.js'
const mint='#56e6cd'
const fonts='system-ui, sans-serif'
const stops=[[12,24,43],[32,51,100],[51,91,172],[37,172,198],[90,228,203],[250,214,120],[255,123,87]]
function color(t){
  const x=clamp(t,0,.999999)*(stops.length-1),i=Math.floor(x),f=x-i
  return 'rgb('+stops[i].map((a,j)=>Math.round(a*(1-f)+stops[i+1][j]*f)).join(',')+')'
}
function fit(c){
  const r=window.devicePixelRatio||1,w=c.clientWidth,h=c.clientHeight
  c.width=Math.floor(w*r);c.height=Math.floor(h*r)
  const g=c.getContext('2d');g.scale(r,r);g.fillStyle='#0b141f';g.fillRect(0,0,w,h)
  g.font='12px '+fonts;g.lineWidth=1;g.textBaseline='middle'
  return {g,w,h}
}
function extent(x,margin=0){
  let lo=Infinity,hi=-Infinity
  for(const v of x)if(Number.isFinite(v)){lo=Math.min(lo,v);hi=Math.max(hi,v)}
  if(!Number.isFinite(lo))return [0,1]
  const pad=hi===lo?1:(hi-lo)*margin
  return [lo-pad,hi+pad]
}
const fmt=n=>!Number.isFinite(n)?'—':Number(n.toFixed(Math.abs(n)<1?3:2)).toString()
function axes(c,x,y,unit){
  const {g,w,h}=fit(c),l=49,b=h-27,t=15,r=w-17
  const xp=v=>l+(r-l)*(v-x[0])/(x[1]-x[0]||1),yp=v=>b-(b-t)*(v-y[0])/(y[1]-y[0]||1)
  g.fillStyle='#92a7ba';g.strokeStyle='#22313f';g.textAlign='right'
  for(let j=0;j<=4;j++){
    const p=t+(b-t)*j/4
    g.fillText(fmt(y[1]+(y[0]-y[1])*j/4),l-9,p,39)
    g.beginPath();g.moveTo(l,p);g.lineTo(r,p);g.stroke()
  }
  const num=w<380?3:5
  for(let j=0;j<=num;j++){
    const p=l+(r-l)*j/num
    g.textAlign=j===num?'right':j===0?'left':'center'
    g.fillText(fmt(x[0]+(x[1]-x[0])*j/num)+(j===num?' '+unit:''),p,b+15,70)
  }
  const hover=fn=>{
    c.onpointermove=c.onpointerdown=e=>{
      const u=clamp((e.offsetX-l)/(r-l),0,1),v=clamp((b-e.offsetY)/(b-t),0,1)
      c.nextElementSibling.textContent=fn(u,v)
    }
  }
  return {g,l,t,r,b,xp,yp,hover}
}
export function line(c,series,x,unit='s',tint=mint,limits=null,marks=[]){
  const y=limits||extent(series,.11)
  const {g,l,t,r,b,xp,yp,hover}=axes(c,x,y,unit),n=series.length
  const xAt=i=>l+i*(r-l)/Math.max(1,n-1)
  g.strokeStyle=tint;g.lineJoin='round';g.lineWidth=1.8;g.beginPath()
  let move=true
  for(let i=0;i<n;i++){
    const v=series[i]
    if(!Number.isFinite(v)){move=true;continue}
    if(move)g.moveTo(xAt(i),yp(v));else g.lineTo(xAt(i),yp(v))
    move=false
  }
  g.stroke()
  if(n<110){
    g.fillStyle=tint
    series.forEach((v,i)=>{if(Number.isFinite(v)){g.beginPath();g.arc(xAt(i),yp(v),2.7,0,Math.PI*2);g.fill()}})
  }
  if(marks.length)for(const m of marks){
    if(m.index>=n)continue
    g.fillStyle=m.ok?'#e6fff6':'#ffad7c';g.beginPath();g.arc(xAt(m.index),yp(series[m.index]),3,0,Math.PI*2);g.fill()
  }
  hover(u=>{const k=Math.round(u*(n-1));return fmt(x[0]+(x[1]-x[0])*k/Math.max(1,n-1))+' '+unit+'　'+fmt(series[k])})
}
export function heat(c,grid,x,y,unit='s',labels=false){
  const {g,l,t,r,b,hover}=axes(c,x,y,unit),cols=grid[0].length,rows=grid.length
  const peak=extent(grid.flat())[1]||1
  const z=document.createElement('canvas');z.width=cols;z.height=rows
  const h=z.getContext('2d')
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const v=grid[j][i]
    h.fillStyle=v==null?'#141c26':color(labels?v:Math.max(0,1+Math.log10(v/peak+1e-10)/3.5))
    h.fillRect(i,rows-1-j,1,1)
  }
  g.imageSmoothingEnabled=!labels;g.drawImage(z,l,t,r-l,b-t)
  if(labels){
    g.textAlign='center';g.font='600 13px '+fonts
    grid.forEach((row,j)=>row.forEach((v,i)=>{
      g.fillStyle=v>.55?'#0c1a2a':'#ffffff'
      g.fillText(v==null?'—':v.toFixed(2),l+(i+.5)*(r-l)/cols,b-(j+.5)*(b-t)/rows)
    }))
  }
  hover((u,v)=>{
    const p=grid[Math.min(rows-1,Math.floor(v*rows))][Math.min(cols-1,Math.floor(u*cols))]
    return fmt(x[0]+(x[1]-x[0])*u)+' '+unit+'　'+fmt(y[0]+(y[1]-y[0])*v)+(labels?'':' Hz')+'　'+(p==null?'—':labels?fmt(p):fmt(p/peak*100)+'%')
  })
}
export function spatial(c,grid,key,unit){
  const {g,w,h}=fit(c),{width:W,height:H,points}=grid
  const values=points.map(p=>p[key]).filter(Number.isFinite).sort((a,b)=>a-b)
  const low=values[Math.floor(.03*values.length)],high=values[Math.floor(.97*values.length)]
  if(!values.length){g.fillStyle='#abbdd0';g.textAlign='center';g.fillText(translate('無有效區塊'),w/2,h/2);return}
  let [a,b]=['plv','coherence','coverage'].includes(key)?[0,1]:high>low?[low,high]:extent(values)
  if(key==='phase'||key==='lag'){b=Math.max(Math.abs(a),Math.abs(b),.01);a=-b}
  const size=Math.min((w-24)/W,(h-58)/H),left=(w-size*W)/2,top=(h-size*H-37)/2
  const store=new Map()
  for(const p of points){
    if(!Number.isFinite(p[key]))continue
    g.fillStyle=color((p[key]-a)/(b-a));store.set(p.y*W+p.x,p[key])
    g.fillRect(left+p.x*size,top+p.y*size,size+.18,size+.18)
  }
  for(let i=0;i<w-48;i++){g.fillStyle=color(i/(w-48));g.fillRect(i+24,h-32,1,5)}
  g.fillStyle='#acbed0';g.fillText(fmt(a),24,h-13);g.textAlign='right';g.fillText(fmt(b),w-24,h-13)
  g.textAlign='center';g.fillText(translate(unit),w/2,h-13)
  c.onpointermove=c.onpointerdown=e=>{
    const x=Math.floor((e.offsetX-left)/size),y=Math.floor((e.offsetY-top)/size)
    c.nextElementSibling.textContent=x<0||x>=W||!store.has(y*W+x)?'無有效訊號':'('+x+', '+y+')　'+fmt(store.get(y*W+x))+' '+unit
  }
}
export function scatter(c,pairs){
  const limits=extent(pairs.flat(),.16),{g,xp,yp,l,t,r,b}=axes(c,limits,limits,'ms')
  g.strokeStyle='#365476';g.setLineDash([5,6]);g.beginPath();g.moveTo(l,b);g.lineTo(r,t);g.stroke()
  g.fillStyle='#50ebcdbb'
  for(const [x,y] of pairs){g.beginPath();g.arc(xp(x),yp(y),3,0,Math.PI*2);g.fill()}
}
