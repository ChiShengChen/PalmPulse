import {spec} from './encoder-spec.js'
import {libraryVectors} from './encoder-demo.js'
import {attribution} from './atlas.js'

const cache=new Map()
export function exampleVectors(r){
  if(r?.kind!=='bidmc'||!Object.hasOwn(libraryVectors,r.id))return null
  if(!cache.has(r.id)){
    const bytes=Uint8Array.from(atob(libraryVectors[r.id]),s=>s.charCodeAt(0))
    const v=new Float32Array(bytes.buffer)
    cache.set(r.id,Array.from({length:6},(_,i)=>v.subarray(i*512,i*512+512)))
  }
  return cache.get(r.id)
}
function cosine(x,y){
  let xy=0,xx=0,yy=0
  for(let i=0;i<x.length;i++){xy+=x[i]*y[i];xx+=x[i]*x[i];yy+=y[i]*y[i]}
  return Math.min(1,Math.max(-1,xy/Math.sqrt(xx*yy)))
}
export function summarizeVectors(r,computed=null){
  const original=exampleVectors(r),rows=computed||original
  if(!rows)return null
  const matches=rows.map((x,i)=>{
    const similarities=[]
    for(const id of Object.keys(libraryVectors)){
      if(r.id===id)continue
      const bank=exampleVectors({kind:'bidmc',id})
      bank.forEach((v,k)=>similarities.push({id,start_s:k*10,cosine:cosine(x,v)}))
    }
    similarities.sort((a,b)=>b.cosine-a.cosine)
    return {start_s:i*10,end_s:i*10+10,previous:i?cosine(x,rows[i-1]):null,nearest:similarities[0]}
  })
  const diff=computed&&original?Math.max(...computed.map((v,j)=>
    Math.max(...v.map((y,k)=>Math.abs(y-original[j][k]))))):null
  return {model:'PaPaGei-S',protocol:spec.protocol,weights_sha256:spec.sha,reference:attribution,
    source:r.id,attribution:r.attribution,mode:computed?'on_device':'bundled',input_hz:r.fs,segment_seconds:10,
    dimensions:512,unused_seconds:Math.max(0,r.x.length/r.fs-rows.length*10),max_abs_diff:diff,
    matches,embeddings:rows.map(v=>Array.from(v))}
}
export function vectorCSV(report){
  const header=['start_s','end_s',...Array.from({length:512},(_,i)=>'f'+i)]
  return [header,...report.embeddings.map((v,i)=>[i*10,i*10+10,...v])].map(x=>x.join(',')).join('\n')
    +'\n# PaPaGei-S '+report.protocol+' '+report.mode+' '+report.weights_sha256+
    (report.attribution?'\n# '+report.attribution:'')
}
