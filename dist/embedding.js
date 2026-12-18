import {model} from './gains.js'
import {encoder} from './contrast.js'
import {avg,median,zscore,hilbertMaps} from './spectral.js'
import {separate} from './sources.js'
import {example,examples} from './atlas.js'
import {morphology} from './methods.js'

const list=(n,f)=>Array.from({length:n},(_,i)=>f(i))
const distance=(a,b)=>Math.sqrt(a.reduce((s,x,i)=>s+(x-b[i])**2,0))
const norm=v=>v.map(x=>x/(Math.hypot(...v)||1))
const down=(x,n)=>list(n+1,i=>{
  const u=i*(x.length-1)/n,j=Math.floor(u)
  return x[j]+(u-j)*((x[j+1]??x[j])-x[j])
})

// Undecimated circular Haar filters, modulus, averaging and a second layer.
export function scattering(shape){
  const x=down(shape,64).slice(0,-1)
  function transform(a,k){
    const h=2**k
    return a.map((_,i)=>{
      let s=0
      for(let j=0;j<h;j++)s+=a[(i+j)%64]-a[(i+j+h)%64]
      return Math.abs(s)/(2*h)
    })
  }
  const out=[]
  for(let i=0;i<5;i++){
    const first=transform(x,i)
    out.push(avg(first))
    for(let j=i+1;j<5;j++)out.push(avg(transform(first,j)))
  }
  return norm(out)
}
export function contrast(shape){
  const dense=(x,w)=>list(w[0].length,k=>x.reduce((s,v,j)=>s+v*w[j][k],0))
  const hidden=dense(down(shape,32).map(v=>v-.35),encoder.weights[0]).map(Math.tanh)
  return norm(dense(hidden,encoder.weights[1]))
}

// Small, deterministic full-batch UMAP. Local k-NN memberships, fuzzy union,
// exact all-pairs cross-entropy with a=b=1 and a variance floor for ties.
export function project(features){
  const n=features.length,k=Math.min(8,n-1)
  const graph=features.map((x,i)=>{
    const near=features.map((v,j)=>({d:distance(x,v),j})).filter(p=>p.j!==i).sort((a,b)=>a.d-b.d).slice(0,k)
    const rho=near[0].d
    let lo=1e-6,hi=4
    for(let it=0;it<20;it++){
      const mid=(lo+hi)/2
      if(near.reduce((s,p)=>s+Math.exp((rho-p.d)/mid),0)<Math.log2(k))lo=mid
      else hi=mid
    }
    const row=new Float64Array(n)
    for(const p of near)row[p.j]=Math.exp((rho-p.d)/hi)
    return row
  })
  const points=list(n,i=>[Math.cos(i*2.39996)*1.3,Math.sin(i*2.39996)*1.3])
  for(let step=0;step<220;step++){
    const grad=list(n,()=>[0,0])
    for(let i=0;i<n;i++)for(let j=0;j<i;j++){
      const w=graph[i][j]+graph[j][i]-graph[i][j]*graph[j][i]
      const dx=points[i][0]-points[j][0],dy=points[i][1]-points[j][1]
      const d=dx*dx+dy*dy+.001,scale=2*(w-1/(1+d))/d
      grad[i][0]+=scale*dx;grad[i][1]+=scale*dy
      grad[j][0]-=scale*dx;grad[j][1]-=scale*dy
    }
    for(let i=0;i<n;i++)for(let j=0;j<2;j++)
      points[i][j]-=(.22-.19*step/220)*Math.max(-4,Math.min(4,grad[i][j]))
  }
  return points
}
function clusters(x){
  // Cluster the embedding itself, not the two display coordinates.
  const centers=[x[0]]
  while(centers.length<3){
    const nearest=x.map(v=>Math.min(...centers.map(c=>distance(v,c))))
    centers.push(x[nearest.indexOf(Math.max(...nearest))])
  }
  let labels
  for(let t=0;t<12;t++){
    labels=x.map(v=>{
      const d=centers.map(c=>distance(v,c))
      return d.indexOf(Math.min(...d))
    })
    for(let j=0;j<3;j++){
      const members=x.filter((_,i)=>labels[i]===j)
      if(members.length)centers[j]=centers[j].map((_,i)=>avg(members.map(v=>v[i])))
    }
  }
  return labels
}

let refs
export function neighbours(m,r){
  if(!refs)refs=examples.filter(id=>!['load','artifact'].includes(id)).map(id=>({id,m:morphology(example(id))})).filter(a=>!a.m.reason)
  const others=refs.filter(a=>a.id!==r.id)
  const methods=[['Waveform',x=>norm(zscore(x))],['Haar',scattering],['InfoNCE',contrast]]
  const matches=methods.map(([name,method])=>{
    const y=method(m.mean)
    const v=others.map(a=>({id:a.id,shape:a.m.mean,score:1-.5*distance(y,method(a.m.mean))**2}))
    return {name,nearest:v.sort((a,b)=>b.score-a.score)[0]}
  })
  const rows=[{id:r.id,m},...others].flatMap(({id,m},index)=>{
    const size=Math.min(index?8:20,m.beats.length)
    return list(size,j=>{
      const beat=m.beats[Math.floor(j*m.beats.length/size)]
      return {id,beat:beat.ordinal,selected:!index,v:contrast(beat.shape)}
    })
  })
  const x=rows.map(a=>a.v),points=project(x),labels=clusters(x)
  const current=m.beats.map(b=>({beat:b.ordinal,distance:distance(contrast(m.mean),contrast(b.shape))}))
  const center=median(current.map(a=>a.distance)),mad=median(current.map(a=>Math.abs(a.distance-center)))
  return {matches,points:rows.map((a,i)=>({...a,xy:points[i],label:labels[i]})),
    outliers:current.filter(a=>a.distance>center+Math.max(.05,4.45*mad)),hits:encoder.hits,holdout:encoder.holdout}
}

export function sourcesStudy(m,r){
  const center=Math.floor(r.x.length/2),span=Math.floor(Math.min(8*r.fs,2048,center))
  const portion=x=>x.slice(center-span,center+span)
  const x=zscore(portion(m.guide))
  const hhsa=[[1,1],model.gains].map((g,i)=>{
    const map=hilbertMaps(x,r.fs,g)
    let max=0,total=0,carrier=null,mod=null
    map.hhsa.forEach((row,k)=>row.forEach((v,j)=>{
      if(k<5||k>50)return
      total+=v
      if(v>max){max=v;mod=k/100;carrier=map.lo+.05*j}
    }))
    return {name:i?'Neural HHSA':'HHSA',carrier,mod,peak:total>0?100*max/total:null}
  })
  let ica=[]
  if(r.rgb&&r.rgb.every(a=>a.filter(v=>v<2||v>253).length<.02*a.length)){
    const {methods,rank}=separate(r.rgb.map(portion),r.fs,x,null,null,'RAW')
    if(rank===3)ica=['FastICA','Neural ICA'].flatMap(name=>{
      const top=methods[name]?.[0]
      return top?[{name,bpm:top.peak,share:top.fraction*100,corr:Math.abs(top.corr)}]:[]
    })
  }
  return {hhsa,ica,seconds:span*2/r.fs}
}
