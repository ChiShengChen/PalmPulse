import {avg,sd,zscore,tau,vec,median,corr} from './spectral.js'
import {clamp} from './rppg.js'
import {dynamics} from './dynamics.js'
const list=(n,fn)=>Array.from({length:n},(_,j)=>fn(j))
// Morlet w0=6. Smooth products (not ratios) over time and neighbouring log scales.
export function coherence(x,y,fs,lo=.55,hi=3.2,rows=18,cols=144){
  if(!x||x.length!==y?.length||!Number.isFinite(fs)||fs<hi*2.2||!(hi>lo&&lo>0)||x.length/fs<6||
     !x.every(Number.isFinite)||!y.every(Number.isFinite)||sd(x)<1e-9||sd(y)<1e-9)return null
  const a=zscore(x),b=zscore(y),duration=x.length/fs
  const hz=list(rows,i=>hi*Math.pow(lo/hi,i/(rows-1)))
  const p=hz.map(f=>{
    const scale=6/(tau*f),length=Math.ceil(3.5*scale*fs)
    const weight=vec(2*length+1,i=>Math.exp(-.5*((i-length)/fs/scale)**2)/(fs*scale))
    const re=weight.map((w,i)=>w*Math.cos(tau*f*(i-length)/fs))
    const im=weight.map((w,i)=>-w*Math.sin(tau*f*(i-length)/fs))
    const raw=list(cols,i=>{
      const center=Math.round((a.length-1)*i/(cols-1))
      let u=0,v=0,k=0,l=0
      for(let j=Math.max(-length,-center);j<=Math.min(length,a.length-1-center);j++){
        const r=re[j+length],s=im[j+length],m=a[center+j],n=b[center+j]
        u+=r*m;v+=s*m;k+=r*n;l+=s*n
      }
      return [u*u+v*v,k*k+l*l,u*k+v*l,v*k-u*l]
    })
    const sigma=scale*(cols-1)/duration
    return raw.map((_,i)=>{
      const res=[0,0,0,0]
      let w=0
      for(let j=Math.max(0,i-Math.ceil(3*sigma));j<=Math.min(cols-1,i+Math.ceil(3*sigma));j++){
        const h=Math.exp(-.5*((j-i)/sigma)**2)
        for(let k=0;k<4;k++)res[k]+=raw[j][k]*h
        w+=h
      }
      return res.map(v=>v/w)
    })
  })
  const grid=hz.map((f,k)=>list(cols,i=>{
    if(Math.min(i,cols-1-i)*duration/(cols-1)<Math.SQRT2*6/(tau*f))return null
    const s=[0,0,0,0]
    let n=0
    for(let j=0;j<rows;j++)if(Math.abs(Math.log2(hz[j]/f))<=.3){
      n++
      for(let m=0;m<4;m++)s[m]+=p[j][i][m]
    }
    const [u,v,r,t]=s
    return Math.min(u,v)<n*.00005?null:clamp((r*r+t*t)/(u*v),0,1)
  }))
  return {hz,grid,duration}
}
export function reviewState(m,r){
  const peaks=[],omit=[]
  let last=null
  for(const b of m?.beats||[]){
    if(last&&b.ordinal>last.ordinal+1){
      const l=Math.round(last.peakEnd*r.fs)+1,h=Math.round(b.peakStart*r.fs)-1
      if(l<=h)omit.push([l,h])
    }
    last=b
    for(const s of [b.peakStart,b.peakEnd]){
      const sample=Math.round(s*r.fs)
      if(Number.isFinite(sample)&&sample>=0&&sample<r.x.length&&!peaks.includes(sample))peaks.push(sample)
    }
  }
  return {peaks:peaks.sort((a,b)=>a-b),omit,log:[]}
}
export function revise(state,edit,r){
  const s={peaks:state.peaks.slice(),omit:state.omit.map(a=>a.slice()),log:state.log.concat(edit)}
  const {type,x,y,at}=edit
  if(type==='exclude'){
    if(![x,y].every(v=>Number.isInteger(v)&&v>=0&&v<r.x.length)||x===y)throw Error('range')
    s.omit.push([Math.min(x,y),Math.max(x,y)])
  }else{
    if(!['move','remove','add'].includes(type))throw Error('edit')
    if(type!=='add'){
      if(!s.peaks.includes(at))throw Error('peak')
      s.peaks.splice(s.peaks.indexOf(at),1)
    }
    if(type!=='remove'){
      if(!Number.isInteger(x)||x<0||x>=r.x.length||s.peaks.some(v=>Math.abs(v-x)<r.fs*.25))throw Error('range')
      s.peaks.push(x);s.peaks.sort((a,b)=>a-b)
    }
  }
  return s
}
export function editedSummary(s,r){
  const omit=s.omit.concat((r.missing||[]).map(q=>q.map(v=>v*r.fs)))
  const pairs=[]
  let run=[],longest=[]
  for(let i=1;i<s.peaks.length;i++){
    const a=s.peaks[i-1],b=s.peaks[i],ms=(b-a)*1000/r.fs
    if(omit.some(([l,h])=>a<=h&&b>=l)||ms<250||ms>2500){run=[];continue}
    const v={a:a/r.fs,b:b/r.fs,rate:60000/ms,ms}
    pairs.push(v);run.push(ms)
    if(run.length>longest.length)longest=run
  }
  return {pairs,count:pairs.length,bpm:pairs.length>=4?median(pairs.map(p=>p.rate)):null,
    dynamics:dynamics(r.approx?[]:longest.slice(0,2000))}
}
export function eventAverage(pairs,events,from=5,to=10){
  const grid=list((from+to)*2+1,i=>i*.5-from)
  const trials=[]
  for(const t of events){
    const values=grid.map(s=>pairs.find(v=>v.a<=s+t&&s+t<v.b)?.rate??null)
    const base=values.slice(0,from*2).filter(Number.isFinite)
    if(base.length<from*1.6||values.slice(from*2,from*2+to*2).filter(Number.isFinite).length<to*1.6)continue
    const mean=avg(base)
    trials.push({t,baseline:mean,row:values.map(v=>v==null?null:v-mean)})
  }
  const mean=grid.map((_,i)=>{
    const a=trials.map(v=>v.row[i]).filter(Number.isFinite)
    return a.length?avg(a):null
  })
  return {trials,grid,mean}
}
export function agreementByWindow(r,m,review){
  const rows=[]
  const duration=r.x.length/r.fs
  for(let s=0;s+10<=duration+.0001;s+=10){
    const cycles=m.beats.filter(b=>b.peakStart>=s&&b.peakEnd<s+10)
    const beats=cycles.length>=4&&cycles.reduce((a,b)=>a+b.interval,0)>=4500?60000/median(cycles.map(v=>v.interval)):null
    const w=review?.windows[s/10]
    const spectral=w?.bpm??null
    rows.push({s,beats,spectral,delta:beats!=null&&spectral!=null?spectral-beats:null,status:w?.reason||(!w?'unavailable':'ok')})
  }
  return rows
}
export function controlValues(rows,key){
  const out=[]
  for(let i=0;i<rows.length;i++){
    const x=rows[i][key],hist=rows.slice(Math.max(i-20,0),i).map(r=>r[key]).filter(Number.isFinite)
    if(!Number.isFinite(x))continue
    const m=hist.length>=5?median(hist):null
    const mad=m==null?null:median(hist.map(v=>Math.abs(v-m)))*1.4826
    const width=mad>0?mad*3:null
    out.push({when:rows[i].when,context:rows[i].condition,x,m,lo:width?m-width:null,hi:width?m+width:null,flag:width?Math.abs(x-m)>width:null})
  }
  return out
}
export function resample(arr,count){
  if(!arr?.length||count<1)return []
  return list(count,i=>{
    const t=i*(arr.length-1)/Math.max(1,count-1),k=Math.floor(t),w=t-k
    return arr[k]*(1-w)+(arr[k+1]??arr[k])*w
  })
}
// Make each estimate before observing its target. Later visits never change earlier predictions.
export function personalTrend(points){
  const a=points.map((p,i)=>{
    const history=points.slice(Math.max(0,i-20),i)
    const baseline=history.length>=5?median(history.map(v=>v.x)):null
    const similar=history.filter(v=>v.context===p.context)
    const center=similar.length>=3?median(similar.map(v=>v.x)):null
    const weight=similar.length/(similar.length+5)
    const estimate=baseline==null?null:center==null?baseline:baseline+weight*(center-baseline)
    return {...p,estimate,baseline}
  })
  const seen=a.filter(v=>v.estimate!=null)
  const loss=key=>seen.length>=3?avg(seen.map(v=>Math.abs(v.x-v[key]))):null
  return {points:a,n:seen.length,mae:loss('estimate'),reference:loss('baseline')}
}
