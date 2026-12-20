// Descriptive sensitivity checks decided after the primary evaluation.
// Accept a private test output, emit no participant IDs or per-record values.
import {readFileSync} from 'node:fs'
import {metrics,pairedTrial} from '../dist/trial-stats.js'
const input=JSON.parse(readFileSync(process.argv[2]))
const sample=input.filter(w=>Number.isFinite(w.reference))
const people=[...new Set(sample.map(w=>w.subject))]
if(people.length<4||people.includes(null)||people.includes(undefined))throw Error('Participants required')
const byPerson=people.map(k=>sample.filter(w=>w.subject===k))
const mean=x=>x.reduce((s,v)=>s+v,0)/x.length
const range=x=>[Math.min(...x),Math.max(...x)]
const results={}
for(const key of ['video_v6','local6','center','pooled']){
  const delta=r=>pairedTrial(r,key,0).delta
  const change=byPerson.map(delta)
  const leaveOut=people.map(k=>delta(sample.filter(w=>w.subject!==k)))
  const a=metrics(sample,key),b=metrics(sample,'v7')
  const changeInLoss=cost=>(b.withheld-a.withheld+cost*(b.bad-a.bad))/a.eligible
  results[key]={
    participantMeanChangePP:mean(change),
    leaveOneOutRangePP:range(leaveOut),
    improved:change.filter(v=>v>0).length,
    tied:change.filter(v=>v===0).length,
    worse:change.filter(v=>v<0).length,
    breakEvenCost:b.bad===a.bad?null:(a.withheld-b.withheld)/(b.bad-a.bad),
    changeInLoss:Object.fromEntries([1,2,3,4,5].map(k=>[k,changeInLoss(k)]))
  }
}
const report={participants:people.length,eligiblePerPerson:range(byPerson.map(r=>r.length)),
  coverageByParticipant:people.length/new Set(input.map(w=>w.subject)).size,results}
console.log(JSON.stringify(report,(_,v)=>typeof v==='number'?+v.toFixed(6):v,2))
