// Relative coordinates in a tracked skin silhouette. No anatomical classifier.
import {avg,median,sd,tau,vec} from './spectral.js'
import {band,clamp,uniform} from './rppg.js'
import {coupling} from './spatial.js'
import {quality} from './checks.js'
const seq=(n,f)=>Array.from({length:n},(_,i)=>f(i))
const spokes=72
const dir=seq(spokes,i=>[Math.cos(tau*i/spokes),Math.sin(tau*i/spokes)])
export function palmGeometry(frame,base=null){
  const {mask,W:w,H:h}=frame
  if(!mask?.length||frame.cover<.055||!w||!h||mask.length!==w*h||!Number.isFinite(frame.cx)||!Number.isFinite(frame.cy))return null
  // Chamfer distance from the edge. Prefer the central plateau over isolated peaks.
  const d=Float32Array.from(mask,v=>v?100:0)
  for(let pass=0;pass<2;pass++){
    const s=pass?-1:1
    for(let j=0;j<d.length;j++){
      const i=pass?d.length-1-j:j
      if(!mask[i])continue
      if(i<w||i>=w*(h-1)||i%w===0||i%w===w-1){d[i]=1;continue}
      d[i]=Math.min(d[i],d[i-s]+1,d[i-w*s]+1,d[i-w*s-1]+1.414,d[i-w*s+1]+1.414)
    }
  }
  const r=Math.max(...d)
  if(r<2.8)return null
  let x=0,y=0,mass=0
  for(let i=0;i<d.length;i++)if(d[i]>=.78*r){
    const v=(d[i]-.78*r)**2/(1+((i%w-frame.cx)**2+(Math.floor(i/w)-frame.cy)**2)/(r*r))
    x+=i%w*v;y+=Math.floor(i/w)*v;mass+=v
  }
  x/=mass;y/=mass
  const rays=dir.map(([u,v])=>{
    let k=0
    for(;k<2.95*r;k+=.5){
      const a=Math.round(x+k*u),b=Math.round(y+k*v)
      if(a<0||a>=w||b<0||b>=h||!mask[b*w+a])break
    }
    return k/r
  })
  let rot=0,loss=0
  if(base){
    loss=Infinity
    for(let i=-9;i<=9;i++){
      let e=0
      for(let j=0;j<spokes;j++)e+=Math.min(.5,Math.abs(base.rays[j]-rays[(j+i+spokes)%spokes]))
      e=e/spokes+.002*Math.abs(i)
      if(e<loss){loss=e;rot=tau*i/spokes}
    }
  }
  const tips=[]
  for(const [,i] of rays.map((v,i)=>[v,i]).sort((a,b)=>b[0]-a[0])){
    if(rays[i]<1.38||tips.length===5)break
    const [u,v]=dir[i]
    if(-Math.sin(rot)*u+Math.cos(rot)*v>.57)continue
    const at=k=>rays[(k+spokes)%spokes]
    if(rays[i]-Math.max(Math.min(at(i-4),at(i-3)),Math.min(at(i+4),at(i+3)))<.19)continue
    if(tips.some(p=>Math.min(Math.abs(i-p.i),spokes-Math.abs(i-p.i))<5))continue
    tips.push({i,x:x+(rays[i]*r-.6)*u,y:y+(rays[i]*r-.6)*v})
  }
  const tracking=!base||loss<.22&&r/base.r>.64&&r/base.r<1.5
  return {x,y,r,rot,tips,rays,loss,tracking}
}
export function projectCell(p,u,v){
  const a=p.r*1.2,b=Math.cos(p.rot),c=Math.sin(p.rot)
  return [p.x+a*(u*b-v*c),p.y+a*(u*c+v*b)]
}
// Sparse optical flow on downsampled green blocks, with a small displacement prior.
// The spatial gradients reject flat and one-dimensional patches.
export function flow(a,b){
  if(!a||!b||a.W!==b.W||a.H!==b.H||b.time<=a.time||b.time-a.time>.45)return []
  const {W:w,H:h}=a,field=[]
  const g=(f,x,y)=>f.green[y*w+x]/256
  for(let y=3;y<h-3;y+=3)for(let x=3;x<w-3;x+=3){
    if(!a.mask[y*w+x])continue
    let xx=0,xy=0,yy=0
    for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){
      const dx=g(a,x+i+1,y+j)-g(a,x+i-1,y+j)
      const dy=g(a,x+i,y+j+1)-g(a,x+i,y+j-1)
      xx+=dx*dx;yy+=dy*dy;xy+=dx*dy
    }
    if((xx*yy-xy*xy)/(xx+yy+1)<25)continue
    let best=Infinity,next=Infinity,dx=0,dy=0
    for(let v=-3;v<=3;v++)for(let u=-3;u<=3;u++){
      if(x+u<2||x+u>=w-2||y+v<2||y+v>=h-2)continue
      let loss=.15*(u*u+v*v)
      for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++)loss+=Math.min(35,Math.abs(g(b,x+u+i,y+v+j)-g(a,x+i,y+j)))
      if(loss<best){next=best;best=loss;dx=u;dy=v}
      else if(loss<next)next=loss
    }
    if(best<225&&next-best>4)field.push({x,y,dx,dy})
  }
  return field
}
function chroma(f,x,y,demo){
  const X=Math.floor(x),Y=Math.floor(y)
  let sum=0,w=0
  for(const j of [0,1])for(const i of [0,1]){
    const u=X+i,v=Y+j
    if(u<0||u>=f.W||v<0||v>=f.H)continue
    const k=u+v*f.W,z=f.zoneIndex[k]-1
    if(z<0||!Number.isFinite(f.map[k]))continue
    const q=(1-Math.abs(x-u))*(1-Math.abs(y-v))
    const rgb=f.zones
    const value=demo?Math.log(2*rgb[3*z+1]/(rgb[3*z]+rgb[3*z+2]))+.0014*Math.sin(tau*74/60*f.time+.09*(x+y)):f.map[k]
    sum+=q*value;w+=q
  }
  return w>=.6?sum/w:NaN
}
export function fieldReview(clip,n=8,demo=false,track=true){
  const {frames,score}=clip
  if(!frames.length||![8,16].includes(n))return null
  const ref=palmGeometry(frames[Math.floor(frames.length/2)])||palmGeometry(frames[0])
  if(!ref)return null
  const poses=frames.map(f=>palmGeometry(f,ref))
  const seen=poses.filter(p=>p?.tracking).length/frames.length
  const last=frames.length-1,span=frames[last].time-frames[0].time,fs=last/span
  const support=score.bpm&&seen>=.88&&fs>=9&&fs<121&&frames.every((f,i)=>Number.isFinite(f.time)&&(!i||f.time>frames[i-1].time&&f.time-frames[i-1].time<=.45))
  const cell=(j,p=ref)=>projectCell(p,2*((j%n+.5)/n)-1,2*((Math.floor(j/n)+.5)/n)-1)
  const data={n,ref,poses,seen,fs,track,cells:[],scale:0,physical:Math.round(2.4*ref.r),valid:!!support}
  if(!support)return {...data,reason:!score.bpm?'quality':seen<.88?'tracking':'clock'}
  const traces=[]
  for(let k=0;k<n*n;k++){
    const rows=[]
    for(let i=0;i<frames.length;i++){
      const p=poses[i]
      if(!p?.tracking)continue
      const [x,y]=cell(k,track?p:ref)
      const value=chroma(frames[i],x,y,demo)
      if(Number.isFinite(value))rows.push({time:frames[i].time,value})
    }
    if(rows.length<frames.length*.90||rows.some((v,i)=>i&&v.time-rows[i-1].time>.35)||
       rows[0].time-frames[0].time>.14||frames[last].time-rows.at(-1).time>.14)continue
    const a=rows[0].time,b=rows.at(-1).time
    if(a>frames[0].time)rows.unshift({...rows[0],time:frames[0].time})
    if(b<frames[last].time)rows.push({...rows.at(-1),time:frames[last].time})
    const y=band(uniform(rows,last+1,f=>f.value),fs)
    if(sd(y)<.00001)continue
    traces.push({k,y})
  }
  if(traces.length<4)return {...data,valid:false,reason:'cells',usable:traces.length}
  const common=vec(last+1,i=>avg(traces.map(t=>t.y[i])))
  data.common=common
  // Locked, contact-trained periodicity review. It cannot override the POS decision.
  if(!clip.approx&&fs>=24.9&&span>=9.9&&frames.every((f,i)=>!f.approx&&(!i||f.time-frames[i-1].time<=.08))){
    const resampled=uniform(frames.map((f,i)=>({time:f.time,x:common[i]})),300,f=>f.x)
    data.review=quality(resampled)
  }
  const hz=score.bpm/60
  for(const {k,y} of traces){
    let a=0,b=0
    for(let i=0;i<y.length;i++){a+=y[i]*Math.cos(tau*i/fs*hz);b+=y[i]*Math.sin(tau*i/fs*hz)}
    const amp=2*Math.hypot(a,b)/y.length
    const cp=coupling(y,common,fs,hz)
    const phase=fs>=20&&!clip.approx&&cp.coherence>=.7&&cp.plv>=.8?cp.phase:null
    data.cells[k]={k,y,amp,phase,coherence:cp.coherence}
  }
  data.scale=traces.map(v=>data.cells[v.k].amp).sort((a,b)=>a-b)[Math.floor(.95*traces.length)]||1
  return data
}
export function pathCells(n,start,end){
  const x=start%n,y=Math.floor(start/n),a=end%n-x,b=Math.floor(end/n)-y
  const m=Math.max(Math.abs(a),Math.abs(b),1)
  return seq(m+1,i=>Math.round(y+b*i/m)*n+Math.round(x+a*i/m))
}
export function nextCapture(state,score,seconds,cap,adaptive){
  const pass=Number.isFinite(score?.bpm)&&score.bpm>0&&score.sqi>=65&&score.agree>=3
  const stable=pass&&(!state.rates.length||Math.abs(median(state.rates)-score.bpm)<=3)
  const rates=pass?(stable?state.rates:[]).concat(score.bpm).slice(-4):[]
  const ready=seconds>=16&&rates.length>=3
  return {rates,ready,stop:seconds>=cap||adaptive&&ready,extended:!!adaptive&&!ready&&seconds>=20&&seconds<cap,
    remaining:Math.max(0,Math.min(cap-seconds,adaptive?Math.max(16-seconds,2*(3-rates.length)):cap-seconds))}
}
