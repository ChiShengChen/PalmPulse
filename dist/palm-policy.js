import {auditBins} from './palm-audit.js'
import {avg} from './spectral.js'
import {pooled} from './studio-protocol.js'

export function decision({cut=12,ref='target',site='all',motion='all',tol=5,cost=4,fold='all'}={}){
  if(!Number.isInteger(cut)||cut<0||cut>19||!['target','qrs'].includes(ref)||![3,5,10].includes(tol)||!(cost>=0&&cost<=100))throw Error('policy')
  const i=ref==='target'?7:11,j=i+1+[3,5,10].indexOf(tol)
  const rows=auditBins.filter(r=>(site==='all'||site===r[0])&&(motion==='all'||+motion===r[1])&&(fold==='all'||+fold===r[2]))
  const sum=(a,k)=>a.reduce((s,r)=>s+r[k],0)
  const total=sum(rows,4)
  function stats(set){
    const n=sum(set,4),ok=sum(set,j),bad=n-ok,missing=total-n
    return {n,ok,bad,missing,mae:n?sum(set,i)/n:null,hit:n?ok/n:null,
      score:n?sum(set,6)/n:null,loss:total?(cost*bad+missing)/total:null}
  }
  const details=x=>stats(rows.filter(r=>r[3]>=x))
  const points=Array.from({length:10},(_,k)=>{
    const a=stats(rows.filter(r=>Math.floor(r[3]/2)===k))
    return {k,n:a.n,mean:a.score,rate:a.hit}
  })
  return {total,base:details(14),trial:details(cut),conflict:sum(rows.filter(r=>r[3]===-1),4),
    weak:sum(rows.filter(r=>r[3]===-2),4),refMismatch:sum(rows,5),points,
    curve:Array.from({length:20},(_,k)=>details(k))}
}
export function manifest(text){
  const [line,...records]=text.replace(/^\uFEFF/,'').trim().split(/\r?\n/)
  const extraFields=line==='record,subject,device,offset_s,condition,tone'
  if((!extraFields&&line!=='record,subject,device,offset_s')||records.length<1||records.length>40)throw Error('manifest')
  const known=new Map()
  for(const row of records){
    const [name,subject,device,offset,...extra]=row.split(',').map(x=>x.trim())
    if(extra.length!==(extraFields?2:0)||extra.some(x=>! /^[a-zA-Z0-9_][a-zA-Z0-9_-]{0,27}$/.test(x))||!name||known.has(name.toLowerCase())||!offset||!Number.isFinite(+offset)||Math.abs(+offset)>3600||
       ![subject,device].every(s=>s&&/^[a-zA-Z0-9_][a-zA-Z0-9_-]{0,27}$/.test(s)))throw Error('manifest')
    known.set(name.toLowerCase(),{subject,device,offset:+offset,...(extraFields?{condition:extra[0],tone:extra[1]}:{})})
  }
  return known
}
export function groups(runs){
  const split=(a,f)=>{
    const rows=new Map()
    for(const row of a){
      const k=f(row)
      if(!rows.has(k))rows.set(k,[])
      rows.get(k).push(row)
    }
    return Array.from(rows,([key,rows])=>({key,rows}))
  }
  const summarize=rows=>{
    const info=pooled(rows)
    const subjects=split(rows.filter(r=>r.subject),r=>r.subject)
    const per=subjects.map(s=>pooled(s.rows).primary.mae).filter(Number.isFinite)
    const rejected=rows.filter(r=>r.status!=='ok').length
    const uncertainty=[]
    let seed=147
    if(per.length>=4)for(let t=0;t<1000;t++){
      const draw=per.map(()=>{seed=(1664525*seed+1013904223)>>>0;return per[Math.floor(seed*per.length/4294967296)]})
      uncertainty.push(avg(draw))
    }
    uncertainty.sort((a,b)=>a-b)
    return {files:rows.length,rejected,complete:rows.length-rejected,subjects:subjects.length,measured:per.length,
      macro:per.length?avg(per):null,ci:uncertainty.length?[uncertainty[24],uncertainty[974]]:null,
      total:info.total,eligible:info.eligible,n:info.primary.n,mae:info.primary.mae,within5:info.primary.within5,
      common:info.commonPrimary.n,shared:[info.commonPrimary.mae,info.commonReview.mae]}
  }
  const byDevice=split(runs,r=>(r.device||'—')+' · '+r.source).map(x=>({device:x.key,...summarize(x.rows)}))
  const bySubject=split(runs.filter(r=>r.subject),r=>r.subject).map(x=>({subject:x.key,...summarize(x.rows)}))
  const devices=split(runs.filter(r=>r.device&&r.subject),r=>r.device)
  const paired=[]
  for(let i=0;i<devices.length;i++)for(let j=i+1;j<devices.length;j++){
    const a=devices[i],b=devices[j]
    const subjects=split(a.rows,r=>r.subject)
    const dif=subjects.map(x=>{
      const same=b.rows.filter(r=>r.subject===x.key)
      const v=pooled(x.rows).primary.mae,w=pooled(same).primary.mae
      return w!=null&&v!=null?w-v:null
    }).filter(Number.isFinite)
    if(dif.length)paired.push({a:a.key,b:b.key,n:dif.length,diff:avg(dif)})
  }
  return {byDevice,bySubject,paired,overall:summarize(runs)}
}
// Device comparison is descriptive. Never fit a model or select thresholds using these records.
export function deviceSplit(runs,device){
  const eligible=runs.filter(r=>r.subject&&r.device)
  const test=eligible.filter(r=>r.device===device)
  const ids=new Set(test.map(r=>r.subject))
  const rest=eligible.filter(r=>r.device!==device&&!ids.has(r.subject))
  if(!test.length)return null
  return {device,held:groups(test).overall,other:groups(rest).overall,
    sharedExcluded:eligible.length-test.length-rest.length,noId:runs.length-eligible.length}
}
