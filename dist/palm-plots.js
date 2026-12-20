import {words,fmt,safe,colors} from './studio-plots.js'
import {clamp} from './rppg.js'
const t=words
export const action=(k,v,on=false,opts='')=>`<button type="button" data-six="${k}" ${on?'aria-pressed="true"':''} ${opts}>${v}</button>`
export const choices=(name,items,key)=>'<div class="ps-switch">'+items.map(([k,v])=>action(name+':'+k,v,k===key)).join('')+'</div>'
export const select6=(id,label,items,selected)=>`<label>${label}<select data-six-input="${id}" id="p6-${id}">${items.map(([k,v])=>`<option value="${safe(k)}" ${String(k)===String(selected)?'selected':''}>${safe(v)}</option>`).join('')}</select></label>`
export const num6=(k,v,label,min,max,step=.1)=>`<label>${label}<input id="p6-${k}" data-six-input="${k}" type="number" min="${min}" max="${max}" step="${step}" value="${safe(v)}"></label>`
export const grid6=(title,body,cls='')=>`<section class="ps-card ${cls}"><h2>${title}</h2>${body}</section>`
export const canvas6=(name,title,w=740,h=420)=>`<canvas width="${w}" height="${h}" id="${name}" class="pc-canvas" role="img" aria-label="${safe(title)}"></canvas>`
export function ctx6(id){
  const c=document.getElementById(id)
  if(!c)return null
  const g=c.getContext('2d')
  g.fillStyle='#091623';g.fillRect(0,0,c.width,c.height)
  g.font='20px system-ui';g.lineWidth=2;g.lineJoin='round'
  return g
}
export function shade6(v){
  if(!Number.isFinite(v))return '#14202e'
  const pts=[[39,47,99],[33,111,168],[31,180,172],[140,224,178],[255,207,114]]
  const q=clamp(v,0,1)*4,k=Math.min(3,Math.floor(q))
  return 'rgb('+pts[k].map((a,j)=>Math.round(a+(pts[k+1][j]-a)*(q-k))).join(',')+')'
}
export function matrix6(id,rows,u=null){
  const g=ctx6(id)
  if(!g||!rows?.length)return
  const {width:w,height:h}=g.canvas
  rows.forEach((row,i)=>row.forEach((v,j)=>{
    g.fillStyle=shade6(v)
    g.fillRect(j*w/row.length,i*h/rows.length,w/row.length+1,h/rows.length+1)
  }))
  if(u!=null){
    g.strokeStyle='#fff';g.lineWidth=3;g.beginPath();g.moveTo(u*w,0);g.lineTo(u*w,h);g.stroke()
  }
}
export function line6(id,rows,options={}){
  const g=ctx6(id)
  if(!g)return
  const {width:w,height:h}=g.canvas
  const vals=rows.flatMap(v=>Array.from(v.values)).filter(Number.isFinite)
  if(!vals.length)return
  const low=options.low??vals.reduce((a,b)=>Math.min(a,b),Infinity)
  const high=options.high??vals.reduce((a,b)=>Math.max(a,b),-Infinity)
  const Y=v=>high===low?h*.5:18+(h-36)*(high-v)/(high-low)
  const X=i=>w*clamp(i,0,1)
  g.save()
  for(const [l,r] of options.shade||[]){
    g.fillStyle='#e68d6944';g.fillRect(X(l),0,X(r)-X(l),h)
  }
  g.strokeStyle='#25394c'
  for(let i=1;i<5;i++){g.beginPath();g.moveTo(0,i*h/5);g.lineTo(w,i*h/5);g.stroke()}
  if(options.zero&&low<0&&high>0){g.strokeStyle='#9cb0c4';g.beginPath();g.moveTo(0,Y(0));g.lineTo(w,Y(0));g.stroke()}
  rows.forEach(({values,color,width=3,dash=false,dots=false,x},k)=>{
    g.lineWidth=width;g.strokeStyle=g.fillStyle=color||colors[k%colors.length];g.setLineDash(dash?[10,6]:[])
    g.beginPath()
    let gap=true
    values.forEach((v,i)=>{
      if(!Number.isFinite(v)){gap=true;return}
      const px=X(x?x[i]:i/Math.max(1,values.length-1))
      if(gap)g.moveTo(px,Y(v))
      else g.lineTo(px,Y(v))
      if(dots||values.length===1)g.fillRect(px-4,Y(v)-4,8,8)
      gap=false
    })
    g.stroke()
  })
  g.setLineDash([])
  for(const [u,color] of options.lines||[]){
    g.strokeStyle=color;g.lineWidth=2;g.beginPath();g.moveTo(X(u),0);g.lineTo(X(u),h);g.stroke()
  }
  if(options.labels!==false){
    g.fillStyle='#d9e9f6';g.font='20px system-ui'
    g.fillText(fmt(high,options.dec??1),9,24)
    g.fillText(fmt(low,options.dec??1),9,h-8)
  }
  g.restore()
}
export function scale6(left,right){
  return `<div class="pc-scale"><span>${left}</span><i></i><span>${right}</span></div>`
}
export function relative6(event,el=event.target){
  const rect=el.getBoundingClientRect()
  return [clamp((event.clientX-rect.left)/rect.width,0,1),clamp((event.clientY-rect.top)/rect.height,0,1)]
}
