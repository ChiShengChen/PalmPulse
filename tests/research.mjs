import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import {vec,tau,avg,psd,wavelets,hilbertMaps,stft} from '../dist/spectral.js'
import {pulses,windowScore} from '../dist/physio.js'
import {coupling,tracker} from '../dist/spatial.js'
import {simulate,analyzeStudy,csvRows} from '../dist/research.js'
import {extract} from '../dist/rppg.js'
import {model} from '../dist/gains.js'
import {results,transfer} from '../dist/benchmark.js'
const fs=30,sin=Math.sin,peak=x=>x.indexOf(Math.max(...x))
function near(x,t,d){assert.ok(Math.abs(x-t)<=d, x+' not within '+d+' of '+t)}
const x=vec(60*fs,i=>(1+.3*sin(tau*.2*i/fs))*sin(tau*1.25*i/fs))
for(const seconds of [0,10]){
  const s=psd(x,fs,seconds)
  near(peak(s.power)*s.df,1.25,.015)
  near(s.power.reduce((a,b)=>a+b)*s.df,.5225,.02)
}
const {cwt,sync}=wavelets(x,fs),{hhsa,hht}=hilbertMaps(x,fs)
for(const m of [cwt,sync,hht,stft(x,fs).out])near(.4+peak(m.map(avg))*.05,1.25,.051)
const row=peak(hhsa.map(m=>Math.max(...m)))
near(row*.01,.20,.011)
near(.4+peak(hhsa[row])*.05,1.25,.051)
assert.ok(model.holdoutLoss<model.unitGainHoldoutLoss)
console.log('PSD, STFT, CWT, SST, HHT and two-layer HHSA recovered 1.25 Hz / 0.20 Hz AM')

const a=vec(330*fs,i=>sin(tau*1.25*i/fs)),b=a.map((_,i)=>sin(tau*1.25*(i-2)/fs))
const pair=coupling(b,a,fs,1.25)
near(pair.phase,-30,.05);near(pair.coherence,1,.001);near(pair.plv,1,.001);near(pair.lag,2000/fs,.01)
const am=vec(a.length,i=>sin(tau*.22*i/fs))
const v=vec(a.length,i=>(1+.24*am[i])*sin(tau*1.25*i/fs+.15*am[i]+.08*sin(tau*.09*i/fs)))
const slow=pulses(v,fs,75,am)
near(slow.resp.rpm,13.2,.4)
for(const key of ['rmssd','sdnn','sd1','sd2','entropy','dfa','lf','hf'])assert.ok(Number.isFinite(slow.prv[key]),key)
assert.ok(slow.prv.hf>slow.prv.lf)
assert.equal(pulses(v,fs,75,am,false).prv,null)
assert.equal(pulses(x,fs,75).prv.lf,null)
assert.equal(pulses(x.slice(0,360),fs,75).prv,null)
assert.equal(pulses(x.slice(0,360),fs,75).resp.rpm,null)
console.log('Spatial phase, lag, 330 s PRV, LF/HF power, respiration, and low-quality gates passed')

const size=100,px=new Uint8ClampedArray(size*size*4),moved=px.slice()
for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=4*(size*y+x)
  px.set(x>15&&x<85&&y>10&&y<90?[182,116+((x*359+y*617+x*y*29)%41),95,255]:[30,30,30,255],i)
}
moved.set(px.subarray(0,px.length-8),8)
const tr=tracker(),points=[[.3,.5],[.6,.5]]
tr.follow(px,size,size,points,.06)
const step=tr.follow(moved,size,size,points,.06)
assert.ok(step.ok);near(step.points[0][0],32/99,1e-6)
assert.equal(tr.follow(new Uint8ClampedArray(px.length),size,size,points,.06).ok,false)
const template=extract(px,size,size,0),frames=simulate(template,55)
const study=analyzeStudy(frames,'demo')
near(study.bpm,74,1)
assert.equal(study.accepted,study.series.length)
assert.ok(study.spatial.points.length>100)
assert.ok(study.graph.count>0&&Number.isFinite(study.graph.rmse))
assert.ok(study.chosen.interval[0]<=study.chosen.interval[1])
assert.ok(study.pulse.prv)
for(const name of ['POS','CHROM','PCA','FastICA','Neural ICA','NMF','NLMS']){
  const m=study.sources.methods[name]
  assert.ok(m?.length&&Number.isFinite(m[0].peak),name)
  assert.ok(m[0].signal.every(Number.isFinite))
}
for(const table of ['windows','beats','spatial','sources']){
  const csv=csvRows(study,table)
  assert.ok(csv.split('\n').length>2&&!/NaN|Infinity|undefined/.test(csv))
}
const picked=analyzeStudy(frames,'demo',true,2)
near(picked.range.start,4,.01);assert.equal(picked.pulse.prv,null)
const fixed=frames.slice(0,450).map(({time})=>({...template,time}))
assert.equal(windowScore(fixed).status,'flat')
assert.equal(analyzeStudy(fixed).accepted,0)
assert.equal(analyzeStudy(frames.slice(0,40)).accepted,0)
assert.deepEqual(transfer,JSON.parse(readFileSync('research/transfer-results.json','utf8')))
assert.equal(windowScore(frames.slice(0,360).map(f=>({...f,repeated:true}))).status,'repeated')
assert.deepEqual(results,JSON.parse(readFileSync('research/bidmc-results.json','utf8')))
console.log('ROI translation and occlusion, per-zone signals, source separation, graph reconstruction, exports and rejection passed')
