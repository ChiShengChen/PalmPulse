import {locale} from './i18n.js'
import {clamp} from './rppg.js'

export const words=(zh,en)=>locale()==='en'?en:zh
export const fmt=(n,k=1)=>Number.isFinite(n)?n.toFixed(k):'—'
export const safe=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
export const colors=['#50e1c4','#84bfff','#ffc178','#d6a9ff','#ff8e9a','#83dba2','#89a0ee','#ffb4da','#b5d577','#59cedc','#da846a']
const mint=colors[0],blue=colors[1],gold=colors[2],grid='#284052'
const seq=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
const path=(points,color=mint,width=1.8,attr='')=>'<path d="M'+points.map(([x,y])=>fmt(x,2)+' '+fmt(y,2)).join('L')+'" stroke="'+color+'" stroke-width="'+width+'" fill="none" stroke-linejoin="round" stroke-linecap="round" '+attr+'/>'
const frame=(title,body,h=200,w=480)=>'<svg class="pp5-plot" role="img" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+w+' '+h+'" aria-label="'+safe(title)+'"><title>'+safe(title)+'</title><rect width="'+w+'" height="'+h+'" fill="#0a1621" rx="10"/>'+body+'</svg>'
const guides=(h,n=4)=>seq(n-1,i=>path([[0,(i+1)*h/n],[480,(i+1)*h/n]],grid,1)+path([[(i+1)*480/n,0],[(i+1)*480/n,h]],grid,1)).join('')
const dot=(x,y,r,c,attr='')=>'<circle cx="'+fmt(x,2)+'" cy="'+fmt(y,2)+'" r="'+r+'" fill="'+c+'" '+attr+'/>'
const label=(x,y,value,anchor='start',fill='#bed2e4')=>'<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'" fill="'+fill+'" font-size="17" font-family="sans-serif">'+safe(value)+'</text>'
const extent=a=>{let lo=Infinity,hi=-Infinity;for(const x of a)if(Number.isFinite(x)){lo=Math.min(lo,x);hi=Math.max(hi,x)}
  return lo===Infinity?[0,1]:hi-lo<1e-8?[lo-.1,hi+.1]:[lo,hi]}
export function traces(title,rows,cursor=null,h=160,domain=null){
  const use=rows.filter(([v])=>v?.length)
  if(!use.length)return ''
  const [lo,hi]=domain||extent(use.flatMap(([v])=>Array.from(v)))
  const y=v=>h-10-(h-20)*(v-lo)/(hi-lo)
  let body=guides(h)
  for(const [row,color,width,dashed] of use){
    const n=Math.min(row.length,900)
    const points=seq(n,i=>[7+466*i/Math.max(1,n-1),y(row[Math.round(i*(row.length-1)/Math.max(n-1,1))])])
    body+=path(points,color,width||2,dashed?'stroke-dasharray="5 5"':'')
  }
  if(cursor!=null){
    const x=7+466*clamp(cursor,0,1)
    body+=path([[x,3],[x,h-3]],gold,1.5)
    const row=use[0][0]
    body+=dot(x,y(row[Math.round(clamp(cursor,0,1)*(row.length-1))]),4,gold)
  }
  return frame(title,body,h)
}
function ramp(t){
  const k=clamp(t,0,1)*3,stops=[[12,27,45],[39,81,133],[37,184,181],[248,228,147]],j=Math.min(2,Math.floor(k))
  return 'rgb('+stops[j].map((v,i)=>Math.round(v+(stops[j+1][i]-v)*(k-j))).join(',')+')'
}
export function heat(title,matrix,index,square=false){
  const n=matrix.length,w=matrix[0].length,h=square?370:246,cols=Math.min(w,150),rows=Math.min(n,150)
  const dx=480/cols,dy=h/rows
  const vals=matrix.flatMap(r=>Array.from(r))
  const [lo,hi]=square?[Math.min(.97,extent(vals)[0]),1]:[-.1,1]
  let out=''
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const v=matrix[Math.round(j*(n-1)/Math.max(1,rows-1))][Math.round(i*(w-1)/Math.max(1,cols-1))]
    out+='<rect x="'+fmt(i*dx,2)+'" y="'+fmt(j*dy,2)+'" width="'+fmt(dx+.2,2)+'" height="'+fmt(dy+.2,2)+'" fill="'+ramp((v-lo)/(hi-lo))+'"/>'
  }
  const y=(index+.5)*h/n
  out+=path([[0,y],[480,y]],'#fff',1.4,'stroke-dasharray="5 4"')
  if(square)out+=path([[(index+.5)*480/n,0],[(index+.5)*480/n,h]],'#fff',1.4,'stroke-dasharray="5 4"')
  return {html:frame(title,out,h),lo,hi}
}
export function cascade(rows,index,rotation,tilt){
  const n=rows.length,rad=rotation*Math.PI/180,depth=tilt/100
  const order=seq(n,i=>i).filter(i=>n<=65||i%Math.ceil(n/65)===0||i===index)
  const paths=order.map(i=>{
    const z=(i/(n-1)-.5)*168
    const pts=rows[i].map((v,j)=>{
      const u=(j/100-.5)*354
      return [240+u*Math.cos(rad)-z*Math.sin(rad),180+(z*Math.cos(rad)+u*Math.sin(rad))*depth-88*v]
    })
    return {i,pts}
  })
  let out=''
  for(const {i,pts} of paths){
    const base=pts.concat([pts[0]])
    out+=path(base,i===index?gold:'#4fd5c0',i===index?3:1.1,'style="fill:#0c2736;fill-opacity:.76"')
  }
  out+=path(paths.find(p=>p.i===index).pts,gold,3)
  return frame(words('逐拍瀑布圖','Beat waterfall'),out,360)
}
export function orbit(title,orbits,index){
  const scale=Math.max(.1,...orbits.flat(2).map(Math.abs).slice(0,60000))
  const xy=p=>[240+131*p[0]/scale,142-131*p[1]/scale]
  let body=path([[1,142],[479,142]],grid,1)+path([[240,0],[240,284]],grid,1)
  for(let k=0;k<orbits.length;k+=Math.ceil(orbits.length/35))body+=path(orbits[k].map(xy),blue,1,'opacity=".27"')
  const active=orbits[index].map(xy)
  body+=path(active,mint,2.5)+dot(...active[0],5,gold)+label(471,132,'Re','end')+label(250,22,'Im')
  return frame(title,body,284)
}
export function river(power,index){
  const n=power.length,width=480/(n-1)
  let body=''
  const base=power.map(()=>201)
  for(let j=0;j<power[0].length;j++){
    const upper=base.map((y,i)=>y-power[i][j]*1.96)
    const points=upper.map((y,i)=>[i*width,y]).concat(base.map((y,i)=>[i*width,y]).reverse())
    body+='<polygon fill="'+colors[j]+'" points="'+points.map(p=>p.map(k=>fmt(k,2)).join(',')).join(' ')+'"/>'
    upper.forEach((y,i)=>{base[i]=y})
  }
  body+=path([[index*width,0],[index*width,206]],'#fff',2,'stroke-dasharray="5 3"')
  return frame(words('諧波能量占比','Harmonic energy share'),body,206)
}
export function scatter(title,series,lines=[],selected=-1,join=false){
  const all=series.flatMap(v=>v.points).filter(p=>p.every(Number.isFinite))
  if(!all.length)return null
  const [a,b]=extent(all.map(p=>p[0])),[c,d]=extent(all.map(p=>p[1]).concat(lines.map(x=>x.y)))
  const xy=([u,v])=>[68+395*(u-a)/(b-a),206-181*(v-c)/(d-c)]
  let out=''
  for(const f of [0,.5,1]){
    const [x,y]=xy([a+f*(b-a),c+f*(d-c)])
    out+=path([[60,y],[470,y]],grid,1)+path([[x,10],[x,214]],grid,1)
    out+=label(54,y+5,fmt(c+(d-c)*f,1),'end')+label(x,237,fmt(a+(b-a)*f,1),f===1?'end':f?'middle':'start')
  }
  for(const v of lines){
    const y=xy([a,v.y])[1]
    out+=path([[60,y],[470,y]],v.color,1.6,'stroke-dasharray="7 5"')
  }
  const points=[]
  series.forEach(({points:row,color},k)=>{
    const data=row.filter(p=>p.every(Number.isFinite)).map(xy)
    if(join&&data.length)out+=path(data,color,2)
    data.forEach(([x,y],j)=>{
      points.push({x:x/480,y:y/245,k,j})
      out+=dot(x,y,join?4:4.1,color,'opacity=".8"')
    })
    if(selected>=0&&data[selected])out+=dot(...data[selected],7,gold,'stroke="#fff" stroke-width="1.4"')
  })
  return {html:frame(title,out,245),points}
}
export function exportFigure(svg,title,subtitle){
  const [,,width,height]=svg.getAttribute('viewBox').split(' ').map(Number)
  return '<svg xmlns="http://www.w3.org/2000/svg" width="'+width*2+'" height="'+(height+100)*2+'" viewBox="0 0 '+width+' '+(height+100)+'"><rect width="100%" height="100%" fill="#0a1621"/>'+
    label(12,22,'PalmPulse 7.0   /   '+title,'start',mint)+'<g transform="translate(0 32)">'+svg.innerHTML+'</g>'+
    [0,1,2].map(i=>'<text font-family="sans-serif" fill="#bed2e4" x="10" font-size="12" y="'+(height+49+15*i)+'">'+safe(Array.from(subtitle).slice(i*37,i*37+37).join(''))+'</text>').join('')+'</svg>'
}
