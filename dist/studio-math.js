import {avg,sd,median,corr,vec,tau,analytic} from './spectral.js'
import {quantile} from './methods.js'
import {project} from './embedding.js'
import {modulation} from './signal-audit.js'
import {summarizeVectors} from './foundation-data.js'
import {separate} from './sources.js'
import {zscore} from './spectral.js'
import {reviewInputs} from './window-review.js'
import {dropColor} from './studio-spatial.js'

const seq=(n,f)=>Array.from({length:n},(_,i)=>f(i))
const dot=(x,y)=>x.reduce((s,v,j)=>s+v*y[j],0)
const rmse=(x,y)=>Math.sqrt(avg(x.map((v,j)=>(v-y[j])**2)))
const center=x=>seq(x[0].length,j=>avg(x.map(row=>row[j])))
export function agreement(pairs){
  const clean=pairs.filter(p=>p&&p.length===2&&p.every(Number.isFinite))
  const xy=clean.map(([x,y])=>[(x+y)/2,y-x])
  const d=xy.map(a=>a[1]),n=d.length,bias=n?avg(d):null
  const sigma=n>=2?sd(d)*Math.sqrt(n/(n-1)):null
  return {n,xy,bias,mae:n?avg(d.map(Math.abs)):null,rmse:n?Math.sqrt(avg(d.map(v=>v*v))):null,
    within5:d.filter(v=>Math.abs(v)<=5).length,limits:n>=3?[bias-1.96*sigma,bias+1.96*sigma]:null}
}
export function pca(x){
  const mu=center(x)
  const a=x.map(row=>row.map((v,j)=>v-mu[j]))
  const total=a.reduce((s,r)=>s+dot(r,r),0)
  const xy=x.map(()=>[]),variance=[]
  for(let c=0;c<2;c++){
    let v=mu.map((_,j)=>Math.cos((j+.5)*(c+1)*Math.PI/mu.length))
    for(let k=0;k<30;k++){
      const w=mu.map(()=>0)
      for(const r of a){
        const weight=dot(v,r)
        for(let j=0;j<r.length;j++)w[j]+=weight*r[j]
      }
      const mag=Math.hypot(...w)
      v=w.map(t=>mag>1e-12?t/mag:0)
    }
    let sum=0
    a.forEach((row,i)=>{
      const score=dot(row,v);sum+=score*score;xy[i].push(score)
      for(let j=0;j<row.length;j++)row[j]-=v[j]*score
    })
    variance.push(total>1e-10?sum/total:0)
  }
  return {xy,variance}
}
export function encodeBeats(beats){
  // Chronological, record-specific fit. A withheld beat separates fit and review.
  // Tied 101 -> 4 -> 101 tanh autoencoder, train-only centering/scaling.
  if(beats.length<18)return null
  const split=Math.floor(beats.length*.6)
  const train=beats.slice(0,split).map(b=>b.shape),mu=center(train)
  const scale=Math.max(.012,Math.sqrt(avg(train.map(v=>rmse(v,mu)**2))))
  const z=train.map(x=>x.map((v,j)=>(v-mu[j])/scale))
  const W=seq(4,i=>mu.map((x,j)=>.064*Math.sin(1.31*(i+1)*(j+1))+.025*Math.cos((i+1)*j*.07)))
  const forward=x=>{
    const h=W.map(w=>Math.tanh(dot(w,x)/3))
    const y=mu.map((_,j)=>h.reduce((s,v,k)=>s+3*W[k][j]*v,0))
    return {h,y}
  }
  for(let epoch=0;epoch<60;epoch++){
    const g=W.map(w=>w.map(()=>0))
    for(const x of z){
      const {h,y}=forward(x),e=y.map((v,j)=>v-x[j])
      for(let k=0;k<W.length;k++){
        const dh=dot(W[k],e)*(1-h[k]**2)
        for(let j=0;j<mu.length;j++)g[k][j]+=dh*x[j]+3*h[k]*e[j]
      }
    }
    W.forEach((w,k)=>w.forEach((v,j)=>{w[j]=v-.018*(g[k][j]/train.length+.01*v)}))
  }
  const rows=beats.map(({shape},i)=>{
    const {y,h}=forward(shape.map((v,j)=>(v-mu[j])/scale))
    const decoded=y.map((v,j)=>v*scale+mu[j])
    return {i,decoded,embedding:h,error:rmse(shape,decoded),baseline:rmse(shape,mu),set:i<split?'train':i===split?'gap':'test'}
  })
  const test=rows.slice(split+1)
  return {split,rows,n:test.length,baseline:avg(test.map(r=>r.baseline)),error:avg(test.map(r=>r.error)),
    worst:test.slice().sort((a,b)=>b.error-a.error)[0].i}
}
export function beatData(r,m){
  if(!m?.beats?.length||m.reason)return null
  const x=m.beats.map(b=>b.shape)
  const centered=x.map(row=>{const a=avg(row),z=row.map(v=>v-a),norm=Math.hypot(...z)||1;return z.map(v=>v/norm)})
  const similarity=centered.map(a=>centered.map(b=>Math.min(1,dot(a,b))))
  const coord=pca(x),a=analytic(m.guide,r.fs)
  const orbit=m.beats.map(b=>seq(81,j=>{
    const k=Math.min(a.a.length-1,Math.round((b.start+b.ms*j/80000)*r.fs))
    return [m.guide[k],a.a[k]*Math.sin(a.phase[k])]
  }))
  const harmonics=m.beats.map(b=>{
    const h=seq(11,j=>{
      const k=j+1
      if(r.approx||r.missing?.length||k*3>b.size)return null
      let re=0,im=0
      for(let i=0;i<100;i++){
        const angle=tau*k*i/100
        re+=b.shape[i]*Math.cos(angle);im+=b.shape[i]*Math.sin(angle)
      }
      return re*re+im*im
    })
    return h
  })
  const maxOrder=Math.min(...harmonics.map(h=>h.filter(Number.isFinite).length))
  const power=harmonics.map(h=>{
    const row=h.slice(0,maxOrder),sum=row.reduce((a,b)=>a+b,0)
    return row.map(v=>100*v/(sum||1))
  })
  let graph,ae
  return {x,coord,orbit,similarity,maxOrder,power,
    umap:()=>graph??=project(centered),auto:()=>ae??=encodeBeats(m.beats)}
}
export function investigate(r,m,start=0,precomputed=null){
  // Camera RGB is useful for separation, but the BUT selector below stays
  // restricted to contact inputs so its scores are never assigned to video.
  const input=reviewInputs(r.id==='video'&&r.rgb?{...r,standardRGB:r.rgb}:r,start)
  const rgb=input.channels
  // Standardized archive traces have no recoverable DC. Use linear ICA on
  // centered input with an explicit unit synthetic DC, never derive EI/MI here.
  let signals=[],rank=0
  if(rgb?.length===3&&rgb.every(v=>v&&sd(v)>1e-8)){
    const a=rgb.map(v=>zscore(v).map(t=>100+t))
    const out=separate(a,30,zscore(rgb[1]),null,null,'G')
    rank=out.rank
    signals=['G','PCA','FastICA','Neural ICA'].flatMap(name=>{
      const y=out.methods[name]?.[0]
      return y?[{name,peak:y.peak,fraction:y.fraction,signal:y.signal}]:[]
    })
  }
  return {signals,rank,mask:dropColor(r,start),mod:modulation(r,m),
    network:precomputed||summarizeVectors(r),segment:start}
}
export function baselineProfile(current,rows,days,context='all',now=current.when){
  const same=rows.filter(a=>a.when<now&&a.when>=now-days*86400000&&a.key===current.key&&current.shape?.length===101&&a.shape?.length===101&&
    (context==='all'||a.condition===context||a.context?.[context]===true))
    .sort((a,b)=>a.when-b.when)
  const group=same.filter(a=>(current.side||'na')===(a.side||'na'))
  const summary=group.length<3?null:[.1,.5,.9].map(q=>seq(101,j=>quantile(group.map(a=>a.shape[j]),q)))
  const shift=summary?group.map(a=>({when:a.when,bpm:a.bpm,drift:rmse(a.shape,summary[1])})):[]
  const pairs=[]
  for(let i=1;i<group.length;i++){
    const a=group[i-1],b=group[i]
    if(b.when-a.when>0&&b.when-a.when<=1800000&&a.condition===b.condition&&a.side===b.side)
      pairs.push([a.bpm,b.bpm])
  }
  function contrast(field,l,r){
    const source=field==='side'?same:group,one=source.filter(a=>a[field]===l),two=source.filter(a=>a[field]===r)
    return {field,l,r,n1:one.length,n2:two.length,x:one.length?median(one.map(v=>v.bpm)):null,y:two.length?median(two.map(v=>v.bpm)):null}
  }
  return {n:group.length,same:same.length,summary,drift:summary?rmse(current.shape,summary[1]):null,shift,repeat:agreement(pairs),
    contrasts:[contrast('side','left','right'),contrast('condition','morning','evening'),contrast('condition','before','after')]}
}
