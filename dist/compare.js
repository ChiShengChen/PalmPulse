// Fit on alternate accepted beats. The other beats never enter the optimizer.
import {template} from './methods.js'
import {avg,median,vec,corr,tau,sd,zscore} from './spectral.js'
import {clamp} from './rppg.js'
import {interp} from './physio.js'

const line=(n,f)=>Array.from({length:n},(_,i)=>f(i))
const rmse=(a,b)=>Math.sqrt(avg(a.map((x,i)=>(x-b[i])**2)))
function pulseFit(target,count,gamma){
  // Each basis has a positive height, a mode and a local width in cycle units.
  const p=count===2?[.95,.21,.1,.36,.57,.13]:[.9,.17,.08,.34,.34,.09,.31,.6,.12]
  const basis=(i,j)=>{
    const a=p[j],c=p[j+1],w=p[j+2],x=i/100
    return gamma?x===0?0:a*Math.exp((c/w)**2*(Math.log(x/c)+1-x/c)):a*Math.exp(-.5*((x-c)/w)**2)
  }
  const predict=()=>line(101,i=>basis(i,0)+basis(i,3)+(count===3?basis(i,6):0))
  let loss=rmse(target,predict())
  for(let step=.08;step>.0007;step/=2){
    for(let turn=0;turn<7;turn++){
      let changed=false
      for(let j=0;j<p.length;j++){
        const k=j%3,old=p[j]
        let value=old
        for(const sign of [-1,1]){
          const lo=k===1&&j>2?p[j-3]+.04:[0,.05,.025][k]
          const hi=k===1&&j+3<p.length?p[j+3]-.04:[1.35,.94,.35][k]
          p[j]=clamp(old+step*sign*[2,.7,.5][k],lo,hi)
          const v=rmse(target,predict())
          if(v<loss){loss=v;value=p[j];changed=true}
        }
        p[j]=value
      }
      if(!changed)break
    }
  }
  return {name:(gamma?'Gamma ':'Gaussian ')+'×'+count,curve:predict(),
    parts:line(count,j=>line(101,i=>basis(i,j*3))),
    params:line(count,j=>({amplitude:p[j*3],mode:p[j*3+1],width:p[j*3+2]}))}
}

function terms(shape,n){
  const a=shape.slice(0,-1)
  return line(n,k=>{
    const angle=tau*(k+1)/a.length
    const re=2*avg(a.map((v,i)=>v*Math.cos(i*angle)))
    const im=-2*avg(a.map((v,i)=>v*Math.sin(i*angle)))
    return {re,im,amp:Math.hypot(re,im),phase:Math.atan2(im,re)}
  })
}
export function decomposition(beats){
  const train=template(beats.filter((_,i)=>!(i%2))),test=template(beats.filter((_,i)=>i%2))
  const n=Math.min(5,...beats.map(b=>Math.floor(b.size/3)))
  const harmonics=terms(train,n),dc=avg(train.slice(0,-1))
  const curve=line(101,i=>harmonics.reduce((s,h,j)=>s+h.amp*Math.cos((j+1)*tau*i/100+h.phase),dc))
  const fits=[{name:'Fourier ×'+n,curve,parts:[]},pulseFit(train,2,false),pulseFit(train,3,false),pulseFit(train,3,true)]
  for(const f of fits){
    f.fit=rmse(f.curve,train);f.error=rmse(f.curve,test);f.corr=corr(f.curve,test)
  }
  return {train,test,fits:fits.sort((a,b)=>a.error-b.error)}
}

export function harmonicsPlus(m,source){
  const n=Math.min(11,...m.beats.map(b=>Math.floor(b.size/3)))
  const all=m.beats.map(b=>terms(b.shape,n)),ratio=all.map(row=>row.map(t=>t.amp/row[0].amp))
  const power=line(n,k=>avg(all.map(r=>r[k].amp**2))),total=power.reduce((a,b)=>a+b,0)
  const rows=line(n,k=>{
    const angles=all.map(r=>r[k].phase-(k+1)*r[0].phase)
    const re=avg(angles.map(Math.cos)),im=avg(angles.map(Math.sin))
    const phase=source.approx||Math.hypot(re,im)<.3||power[k]<power[0]*1e-4?null:Math.atan2(im,re)*360/tau
    const a=ratio.map(r=>r[k]),w=source.wang?.[k]
    return {order:k+1,ratio:median(a),cv:100*sd(a)/avg(a),phase,power:100*power[k]/total,
      cn:w?.cn_pct??null,wcv:w?.wcv_pct??null}
  })
  const pairs=[]
  if(!source.approx&&all.length>=24){
    for(let i=1;i<=n/2;i++)for(let j=i;j+i<=n;j++){
      if(Math.min(power[i-1],power[j-1],power[i+j-1])<power[0]*1e-4)continue
      let re=0,im=0,u=0,v=0
      for(const r of all){
        const a=r[i-1],b=r[j-1],c=r[i+j-1]
        const x=a.re*b.re-a.im*b.im,y=a.re*b.im+a.im*b.re
        re+=x*c.re+y*c.im;im+=y*c.re-x*c.im;u+=x*x+y*y;v+=c.amp**2
      }
      pairs.push({i,j,bispectrum:Math.hypot(re,im)/all.length,b2:Math.min(1,(re*re+im*im)/(u*v))})
    }
  }
  const entropy=-rows.reduce((h,r)=>h+(r.power?r.power/100*Math.log2(r.power/100):0),0)
  return {rows,ratio,entropy,pairs:pairs.sort((a,b)=>b.b2-a.b2)}
}

function respiratoryPeak(y,fs,upper){
  if(sd(y)<1e-8)return null
  const x=zscore(y),s=Array.from(x,(v,i)=>v*(.5-.5*Math.cos(tau*i/(x.length-1))))
  const power=[]
  for(let bpm=6;bpm<=upper;bpm+=.5){
    const w=tau*bpm/(60*fs)
    let re=0,im=0
    for(let i=0;i<s.length;i++){re+=s[i]*Math.cos(i*w);im+=s[i]*Math.sin(i*w)}
    power.push(re*re+im*im)
  }
  const peak=Math.max(...power),index=power.indexOf(peak)
  const q=power.reduce((sum,v,j)=>sum+(Math.abs(j-index)<=2?v:0),0)/power.reduce((a,b)=>a+b,0)
  return q>.24?{bpm:6+index*.5,q}:null
}
export function coupling(m,r){
  const times=m.beats.map(b=>b.start),end=times.at(-1),span=end-times[0]
  if(r.approx||span<40||r.x.length/r.fs<44.95||times.some((t,i)=>i&&t-times[i-1]>3))return null
  const fs=4,len=Math.floor(fs*span),upper=Math.min(30,Math.floor(m.bpm*.4))
  const data=['amp','base','interval'].map(key=>{
    const values=m.beats.map(b=>b[key])
    return vec(len,i=>interp(times,values,times[0]+i/fs))
  })
  // Band-limit the native reference by box averaging before sampling at 4 Hz.
  if(r.resp)data.push(vec(len,i=>avg(r.resp.slice(Math.round(r.fs*(times[0]+i/fs)),Math.round(r.fs*(times[0]+(i+1)/fs))))))
  const peaks=data.map(x=>respiratoryPeak(x,fs,upper))
  const rows=data.map((x,i)=>({key:['AM','DC','IBI','RESP'][i],bpm:peaks[i]?.bpm??null,q:peaks[i]?.q??null}))
  const pairs=[]
  for(const i of (r.resp?[3]:[0,1]))for(let j=0;j<3;j++){
    if(!r.resp&&j<=i||!peaks[i]||!peaks[j]||Math.abs(peaks[i].bpm-peaks[j].bpm)>2)continue
    const w=tau*peaks[i].bpm/60/fs
    // Consistency of relative phase in disjoint ten-second windows.
    let c=0,s=0,n=0
    for(let a=0;a+40<=len;a+=40){
      const z=[i,j].map(k=>{
        const row=zscore(data[k].slice(a,a+40))
        return [avg(row.map((v,t)=>v*Math.cos(w*t))),avg(row.map((v,t)=>v*Math.sin(w*t)))]
      })
      if(z.some(v=>Math.hypot(...v)<.12))continue
      const d=Math.atan2(z[0][1],z[0][0])-Math.atan2(z[1][1],z[1][0])
      c+=Math.cos(d);s+=Math.sin(d);n++
    }
    if(n>=4)pairs.push({a:rows[i].key,b:rows[j].key,plv:Math.hypot(c,s)/n,n})
  }
  return {rows,pairs,external:!!r.resp}
}
export function loading(m,r){
  if(!r.load)return []
  const groups=new Map()
  for(const b of m.beats){
    const v=r.load.slice(Math.round(b.start*r.fs),Math.round(b.start*r.fs)+b.size)
    if(Math.max(...v)-Math.min(...v)>.2)continue
    const level=Math.round(median(v)*2)/2
    if(!groups.has(level))groups.set(level,[])
    groups.get(level).push(b.amp)
  }
  const rows=Array.from(groups,([k,v])=>({kpa:k,n:v.length,amp:median(v)})).filter(a=>a.n>=5)
  return rows.length>=3?rows.sort((a,b)=>a.kpa-b.kpa):[]
}
