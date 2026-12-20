// All counts and paired differences use a single, explicit reference denominator.
const ok=Number.isFinite
const ratio=(n,d)=>d?n/d:null
const abs=Math.abs
export const candidates=['video_v6','local6','center','pooled','v7']
export function metrics(rows,key){
  let n=0,hit=0,eligible=0,error=0,sum=0,sq=0
  for(const w of rows){
    if(!ok(w.reference))continue
    eligible++
    if(!ok(w[key]))continue
    const d=w[key]-w.reference
    n++;hit+=abs(d)<=5?1:0;sum+=d;error+=abs(d);sq+=d*d
  }
  return {total:rows.length,eligible,accepted:n,hit,bad:n-hit,withheld:eligible-n,
    coverage:ratio(n,eligible),yield:ratio(hit,eligible),mae:ratio(error,n),bias:ratio(sum,n),
    rmse:n?Math.sqrt(sq/n):null,loss:ratio(eligible-n+4*(n-hit),eligible)}
}
export function pairedTrial(rows,key='video_v6',replicates=2000){
  const eligible=rows.filter(w=>ok(w.reference))
  const shared=eligible.filter(w=>ok(w[key])&&ok(w.v7))
  const a=metrics(rows,key),b=metrics(rows,'v7')
  const groups=new Map(),reasons=new Map()
  for(const w of eligible){
    if(w.subject){
      const bucket=groups.get(w.subject)||[0,0]
      bucket[0]++
      const hit=k=>Number(ok(w[k])&&abs(w[k]-w.reference)<=5)
      bucket[1]+=hit('v7')-hit(key)
      groups.set(w.subject,bucket)
    }
    if(!ok(w.v7))reasons.set(w.status,(reasons.get(w.status)||0)+1)
  }
  const values=Array.from(groups.values())
  const complete=eligible.every(w=>w.subject)
  const draws=[]
  if(complete&&values.length>=4){
    let seed=20261220
    for(let i=0;i<replicates;i++){
      let n=0,d=0
      for(let j=0;j<values.length;j++){
        seed=(Math.imul(1664525,seed)+1013904223)>>>0
        const [total,hits]=values[Math.floor(seed/4294967296*values.length)]
        n+=total;d+=hits
      }
      draws.push(100*d/n)
    }
    draws.sort((x,y)=>x-y)
  }
  const interval=draws.length?[draws[Math.floor(draws.length*.025)],draws[Math.ceil(draws.length*.975)-1]]:null
  return {key,a,b,subjectCount:complete?values.length:null,common:{n:shared.length,
    a:metrics(shared,key).mae,b:metrics(shared,'v7').mae},delta:a.eligible?100*(b.hit-a.hit)/a.eligible:null,
    interval,reasons:Object.fromEntries(Array.from(reasons).sort((x,y)=>y[1]-x[1])),
    extra:eligible.filter(w=>ok(w.v7)&&!ok(w[key])).length,
    lost:eligible.filter(w=>!ok(w.v7)&&ok(w[key])).length}
}
export function summarizeTrial(rows){
  const all=Object.fromEntries(candidates.map(k=>[k,metrics(rows,k)]))
  const pairs=Object.fromEntries(candidates.slice(0,-1).map(k=>[k,pairedTrial(rows,k)]))
  return {all,pairs}
}
// Return only metrics and pseudonyms. No file names, ECG, camera data or wall clocks.
export function trialRows(runs){
  return runs.flatMap((r,i)=>(r.trials||[]).map(w=>({...w,subject:r.subject||null,
    device:r.device||'—',condition:r.condition||'—',tone:r.tone||'—',site:r.site||'auto',
    record:i+1,offset:r.offset??0,scale:r.scale??1,type:r.type||'—'})))
}
export function trialCSV(rows){
  const keys=['record','subject','device','condition','tone','site','offset','scale','type','start','end','reference','referenceStatus',
    'clipGate','gate6','video_v6','local6','center','pooled','v7','status','support','quality']
  const field=x=>typeof x==='number'?(ok(x)?String(x):''):'"'+String(x??'').replace(/^\s*[=+@-]/,"'$&").replace(/"/g,'""').replace(/[\r\n]+/g,' ')+'"'
  return [keys.join(','),...rows.map(w=>keys.map(k=>field(w[k])).join(','))].join('\r\n')
}
