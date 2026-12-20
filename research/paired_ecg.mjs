import {createInterface} from 'node:readline'
import {writeFileSync} from 'node:fs'
import {morphology} from '../dist/methods.js'
import {rateReference,targetWindow,pairedReference} from '../dist/verification.js'
import {avg,sd} from '../dist/spectral.js'

const methods=['beat','spectral']
const condition=()=>({segments:0,invalid:0,ref:0,beat:[],spectral:[],common:[],rejected:0})
const all=condition(),subjects=new Map()
for await(const line of createInterface({input:process.stdin})){
  const {record,ppg,ekg}=JSON.parse(line)
  if(!subjects.has(record))subjects.set(record,condition())
  const lists=[all,subjects.get(record)]
  lists.forEach(d=>d.segments++)
  if(!ppg||!ekg){lists.forEach(d=>d.invalid++);continue}
  const csv='time_s,ecg'+String.fromCharCode(10)+ekg.map((v,i)=>(i/125)+','+v).join(String.fromCharCode(10))
  const {ref}=rateReference(csv)
  const targets=Array.from({length:6},(_,i)=>targetWindow(ref,i*10))
  lists.forEach(d=>d.ref+=targets.filter(t=>t.reference!=null).length)
  const r={x:Float64Array.from(ppg),fs:125,id:'bidmc',kind:'bidmc'},m=morphology(r)
  if(m.reason||!ref.length){lists.forEach(d=>d.rejected++);continue}
  const p=pairedReference(r,m,csv)
  for(const w of p.windows)for(const d of lists){
    if(w.delta!=null)d.beat.push(w.delta)
    if(w.reviewDelta!=null)d.spectral.push(w.reviewDelta)
    if(w.delta!=null&&w.reviewDelta!=null)d.common.push([Math.abs(w.delta),Math.abs(w.reviewDelta)])
  }
}
const summary=x=>({n:x.length,mae:x.length?avg(x.map(Math.abs)):null,bias:x.length?avg(x):null,within5:x.filter(v=>Math.abs(v)<=5).length})
const result={records:subjects.size,minutes:all.segments,invalid:all.invalid,withoutPairs:all.rejected,total:all.segments*6,eligible:all.ref}
for(const k of methods){
  const per=[...subjects.values()].map(d=>summary(d[k])).filter(x=>x.n)
  result[k]={...summary(all[k]),records:per.length,macroMAE:avg(per.map(v=>v.mae))}
}
result.shared={n:all.common.length,mae:methods.map((_,i)=>avg(all.common.map(r=>r[i])))}
if(result.minutes!==424||result.records!==53||!result.beat.n)throw Error('Incomplete BIDMC')
console.log(result)
writeFileSync(new URL('../dist/ecg-audit.js',import.meta.url),'// Pimentel et al., BIDMC 1.0.0, ODC-By. Data and limitations in research/STUDIO.md.\nexport const ecgAudit='+JSON.stringify(result)+'\n')
