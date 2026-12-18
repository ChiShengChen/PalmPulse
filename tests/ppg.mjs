import {strict as assert} from 'node:assert'
import {illustrations,landmarks,features,profileFromSignal,compareWaves,comparisonCSV,parsePPG,exampleCSV} from '../dist/ppg.js'
import {syncStudy,syncDemo} from '../dist/sync.js'
import {band} from '../dist/rppg.js'
import {vec} from '../dist/spectral.js'
import {chartPosition} from '../dist/ppg-chart.js'

const near=(x,y,eps=1e-6)=>assert.ok(Math.abs(x-y)<eps,x+' differs from '+y)
const [clear,filtered,shallow,wide,fast]=illustrations()
function normalized(v,n){
  assert.equal(v.length,n)
  near(Math.min(...v),0);near(Math.max(...v),1)
  assert.ok(v.every(Number.isFinite))
}
for(const t of [clear,filtered,shallow,wide,fast]){
  assert.equal(t.demo,true)
  normalized(t.profile,201)
}
for(const [i,l] of landmarks.entries()){
  const k=2*l.at,v=clear.profile
  assert.equal(i===0?k===0:i===2?v[k]<Math.min(v[k-1],v[k+1]):v[k]>Math.max(v[k-1],v[k+1]),true)
}
assert.ok(shallow.profile[86]>clear.profile[86])
assert.ok(features(wide.profile).width>features(clear.profile).width)
near(features([0,.25,1,.25,0]).width,100/3)
assert.equal(features([.6,1,.2]).width,null)
near(features(clear.profile).peak,20)
near(features(filtered.profile).peak,30)
const repeated=vec(2001,k=>clear.signal[k%400])
assert.deepEqual(band(repeated,100).slice(800,1201),filtered.signal)
const original=compareWaves([clear,filtered],'beat')
near(original.r,.67,.001)
near(compareWaves([filtered,clear],'beat').r,original.r)
near(compareWaves([clear,fast],'beat').r,1)
const time=compareWaves([clear,fast],'time',1.2)
assert.equal(time.offset,0)
assert.equal(time.r,null)
assert.deepEqual(time.curves.map(v=>{
  normalized(v,2001)
  return v.reduce((n,x,k)=>n+Number(x>=.8&&v[k-1]<.8),0)
}),[5,8])
assert.equal(chartPosition(490,10),0)
assert.equal(chartPosition(490,489),1)
near(chartPosition(490,32+(490-49)/2),.5)
console.log('PPG illustrations · fiducials, actual bandpass, peak, width, 75 vs 120 BPM and axis bounds passed')

const sample=exampleCSV(),data=parsePPG('\ufeff'+sample)
assert.equal(data.demo,true)
assert.equal(data.count,17)
assert.equal(data.bpm,75)
const ms=sample.split('\r\n').slice(1).map(s=>{
  const [t,x]=s.split(',').map(Number)
  return [Math.round(t*1000)+3100,25-5*x].join(',')
})
const inverted=parsePPG('time_ms,ppg\n'+ms.join('\n'),true)
assert.equal(inverted.kind,'csv_inverted')
assert.equal(inverted.demo,false)
near(inverted.start,3.1)
near(compareWaves([data,inverted],'beat').r,1)
near(compareWaves([clear,data],'beat').r,1,1e-5)
for(const fs of [25,125,500]){
  const csv=['time_s,ppg',...Array.from({length:12*fs},(_,k)=>k/fs+','+Math.cos(k/fs*2*Math.PI*1.5))].join('\n')
  const d=parsePPG(csv)
  near(d.bpm,90,.51)
  near(features(d.profile).peak,50,4)
}
assert.throws(()=>parsePPG('time,amplitude\n1,0'),/第一列/)
assert.throws(()=>parsePPG(sample.replace('0.01,','0.00,')),/遞增/)
assert.throws(()=>parsePPG(sample.replace('0.01,','0.014,')),/缺值/)
assert.throws(()=>parsePPG(sample.replace('0.01,','0.01,=1+2')),/數字/)
assert.throws(()=>parsePPG(sample.replace('0.01,','0.01,NaN')),/數字/)
assert.throws(()=>parsePPG(sample.slice(0,300)),/10–120/)
assert.throws(()=>parsePPG(sample.replace(/,[0-9.]+/g,',7')),/穩定/)
const pair=[clear,{...inverted,id:'csv_B'}],view=compareWaves(pair,'time',99)
near(view.offset,11)
const csv=comparisonCSV(pair,view).split('\r\n')
assert.equal(csv.length,2002)
assert.ok(csv[0].startsWith('elapsed_s,'))
assert.ok(csv.at(-1).startsWith('4,'))
assert.match(csv[1],/simulation,75,100.0000,,generated,0.00000,csv_B,csv_inverted,local,75,100.0000,17,csv,14.10000/)
const beat=comparisonCSV(pair,compareWaves(pair,'beat')).split('\r\n')
assert.equal(beat.length,202)
assert.ok(beat[0].startsWith('cycle_pct,')&&beat.at(-1).startsWith('100,'))
assert.ok([...beat,...csv].every(s=>!/(NaN|undefined|Infinity)/.test(s)&&s.split(',').length===19))
console.log('PPG CSV · seconds, milliseconds, polarity, 25–500 Hz, shape recovery, invalid input and export passed')

const s=syncStudy(syncDemo(),'simulation')
for(const t of s.tracks){
  const input={...t,fs:s.fs,start:s.start}
  const copy=t.signal.slice()
  const study=profileFromSignal(input)
  assert.deepEqual(t.signal,copy)
  assert.ok(study.count>=30)
  normalized(study.profile,201)
  const missing=profileFromSignal({...input,bpm:null,reason:'訊號不足'})
  const fail=compareWaves([study,missing],'beat')
  assert.equal(fail.r,null)
  assert.equal(fail.metrics[1],null)
  assert.equal(fail.curves[1],null)
  assert.throws(()=>comparisonCSV([study,missing],fail),/兩條/)
  for(const signal of [null,Array(300).fill(2),[...copy,NaN],copy.slice(0,130)]){
    assert.equal(profileFromSignal({...input,signal}).profile,null)
  }
}
console.log('PPG median beats · synchronized regions, unchanged inputs, absent, sparse and rejected signals passed')

const {ecgShape,letters,intervals}=await import('../dist/ppg-anatomy.js')
const heart=letters.filter(p=>!p.optical),optical=letters.filter(p=>p.optical)
assert.equal(heart.map(p=>p.key).join(''),'PQRST')
assert.equal(optical.map(p=>p.key).join(''),'OSND')
const [P,Q,R,S,T]=heart.map(p=>p.at)
assert.ok(P<Q&&Q<R&&R<S&&S<T)
for(const [i,p] of heart.entries()){
  const sign=i%2?-1:1
  const v=sign*ecgShape(p.at)
  assert.ok(v>0&&v>sign*ecgShape(p.at+.001)&&v>sign*ecgShape(p.at-.001))
}
for(let i=-500;i<=500;i++)near(ecgShape(i/500),ecgShape(i/500+1))
const [pr,qrs,st,qt,rr,pat]=intervals
assert.ok(intervals.every(it=>it.b>it.a))
assert.ok(pr.a<P&&pr.b===qrs.a&&qrs.a<Q&&qrs.b>S)
assert.equal(st.a,qrs.b)
assert.ok(st.b<T)
near(ecgShape(st.a),0);near(ecgShape(st.b),0)
assert.ok(qt.a===qrs.a&&qt.b>T)
near(rr.a,R);near(rr.b,R+1)
assert.ok(pat.cross&&pat.a===R&&pat.b===optical[0].at)
optical.forEach((p,i)=>near(p.at-pat.b,landmarks[i].at/100))
console.log('ECG teaching strip · PQRST extrema, optical OSND, PR, QRS, J to T onset, QT, R–R and PAT endpoints passed')
