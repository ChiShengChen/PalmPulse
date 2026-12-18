import assert from 'node:assert/strict'
import {example,parseRecording,signalCSV,cameraInput} from '../dist/atlas.js'
import {morphology,rateStudy,decimate} from '../dist/methods.js'
import {study,report,baseline,snapshot,stiffness,readHistory} from '../dist/study.js'
import {comparison} from '../dist/atlas-bench.js'
import {scattering,contrast} from '../dist/embedding.js'
import {sd,tau,vec} from '../dist/spectral.js'
import {harmonicDemo} from '../dist/harmonics.js'

const near=(v,t,e)=>assert.ok(Number.isFinite(v)&&Math.abs(v-t)<e,v+' near '+t)
const r=example('double'),s=study(r),m=s.m
near(m.bpm,75,.1)
assert.ok(m.beats.length>=69)
const b=m.representative
assert.ok(0<b.s&&b.s<b.n&&b.n<b.d&&b.d<b.size)
assert.ok(b.apg.points.every((v,i,p)=>!i||v>p[i-1]))
near(m.metrics.ri.value,39,3)
near(stiffness(300,180),6,.01)
assert.equal(stiffness(null,180),null)
assert.equal(stiffness(300,0),null)
assert.equal(morphology(example('single')).metrics.ri.value,null)
assert.ok(morphology(example('artifact')).reason)
assert.ok(morphology({...r,x:r.x.map(()=>1)}).reason)
assert.ok(morphology({...r,expected:112}).reason)
const slow=rateStudy(r,m)
assert.deepEqual(slow.map(a=>a.hz),[125,60,30,15])
for(const a of slow){
  near(a.bpm,75,1.5)
  if(a.hz<100)assert.equal(a.agi,null)
  if(a.hz<50)assert.equal(a.ri,null)
}
assert.throws(()=>decimate(r.x,125,250))
assert.ok(sd(decimate(vec(7500,i=>Math.sin(2*Math.PI*33*i/125)),125,30).slice(10,-10))<.01)
const rough=study({...r,approx:true})
assert.equal(rough.m.metrics.ri.value,null)
assert.equal(rough.breathing(),null)
assert.ok(rough.spectral().rows.every(row=>row.phase===null))
assert.equal(rough.spectral().pairs.length,0)
assert.equal(s.fit().fits.length,4)
assert.ok(s.fit().fits.every(f=>Number.isFinite(f.error)&&f.parts.length<=3))
assert.ok(s.fit().fits[0].error<.05)
assert.ok(s.spectral().pairs.every(v=>v.b2>=0&&v.b2<=1))
near(s.spectral().rows.reduce((v,k)=>v+k.power,0),100,.001)
assert.ok(s.spectral().rows.every(h=>h.cn==null))
assert.ok(s.spectral().pairs.length>=3)
assert.equal(s.breathing().rows[0].bpm,15)
assert.ok(s.breathing().pairs.some(p=>p.plv>.9))
const raw=example('wang')
assert.deepEqual(raw.wang,harmonicDemo().orders)
const wang=study(raw)
near(wang.m.bpm,75,.2)
assert.ok(wang.spectral().rows[0].cn>0)
const levels=study(parseRecording(signalCSV(example('load')))).levels()
assert.deepEqual(levels.map(v=>v.kpa),[2,4,6])
assert.ok(levels[1].amp>levels[0].amp&&levels[1].amp>levels[2].amp)
assert.equal(scattering(m.mean).length,15)
assert.equal(contrast(m.mean).length,8)
const points=s.features().points
assert.ok(points.length>=40&&points.every(p=>p.xy.every(Number.isFinite)&&p.label>=0&&p.label<=2))
assert.deepEqual(points,study(r).features().points)
assert.deepEqual(s.sources().ica,[])
assert.equal(s.sources().hhsa.length,2)
assert.equal(snapshot(r,s),null)

for(const [id,hr,rr] of [['BIDMC01',94,23],['BIDMC02',91,16],['BIDMC03',76,17]]){
  const source=example(id)
  assert.equal(source.hr,hr)
  assert.equal(source.rr,rr)
  assert.equal(source.x.length,7500)
  assert.equal(source.resp.length,7500)
  assert.match(source.attribution,/ODC-By/)
  const rates=rateStudy(source)
  assert.equal(rates.length,4)
  for(const row of rates)near(row.bpm,hr,3)
  const copy=parseRecording(signalCSV(source))
  assert.ok(copy.attribution)
  near(morphology(copy).bpm,rates[0].bpm,.01)
}
assert.equal(comparison.records,53)
assert.equal(comparison.windows,424)
assert.equal(comparison.fits.reduce((a,b)=>a+b.lowest,0),comparison.rates[0].accepted)
for(const row of comparison.rates){
  assert.ok(row.bpm.mae<1&&row.bpm.n>=370)
  if(row.hz<50)assert.equal(row.ri.n,0)
}
for(const input of ['','{','[]','time_s,ppg\n0,0','time_s,ppg\n1,=cmd','bad\n0,1',
  signalCSV(r).replace('0.0080000,','0.0000000,')])assert.ok(parseRecording(input).reason)
assert.equal(cameraInput(null).reason,'quality')
assert.equal(cameraInput({code:'weak',frames:[]}).reason,'quality')
const frames=Array.from({length:600},(_,i)=>{
  const t=i/30
  return {time:t,rgb:[120+Math.cos(tau*t*.7),82-4*Math.sin(tau*t*1.35),30+Math.sin(tau*t*.25)]}
})
const opt={code:'ok',bpm:81,frames,channel:'G',lamp:'off'}
const data=cameraInput(opt),o=study(data)
near(o.m.bpm,81,.8)
assert.equal(o.sources().ica.length,2)
assert.equal(o.spectral().rows[0].cn,data.wang[0].cn_pct)
const dropped=cameraInput({...opt,frames:frames.filter((f,i)=>i<320||i>323)})
const partial=morphology(dropped)
assert.ok(!partial.reason&&dropped.missing.length===1)
assert.ok(partial.beats.every(b=>b.start+b.ms/1000<=319/30||b.start>=324/30))
assert.ok(cameraInput({...opt,frames:frames.filter((f,i)=>i<300||i>315)}).reason)
const json={source:'fingertip_camera_ppg',status:'ok',estimated_bpm:81,channel:'G',torch:'off',
  approximate_timing:false,channels:{columns:['time_s','red','green','blue'],samples:frames.map(f=>[f.time,...f.rgb])}}
const past=parseRecording(JSON.stringify(json))
near(morphology(past).bpm,o.m.bpm,.01)
assert.equal(parseRecording(JSON.stringify({...json,status:'weak'})).reason,'quality')
assert.deepEqual(snapshot(data,o,1),snapshot(past,study(past),1))
const now=snapshot(data,o)
const rows=[77,79,81].map(bpm=>({...now,bpm}))
const stats=baseline(now,[...rows,{...now,key:'unknown'}])
assert.equal(stats.matching.length,3)
assert.equal(stats.metrics[0].med,79)
assert.equal(baseline(now,rows.slice(0,2)).metrics[0].med,null)
assert.deepEqual(readHistory({getItem:()=>JSON.stringify([...rows,{key:'bad'}])}),rows)
const out=report(r,s,170)
assert.ok(out.si_m_s>0&&!out.rgb&&!out.guide)
assert.equal(out.embeddings.matches.length,3)
assert.doesNotMatch(JSON.stringify(out),/NaN|Infinity/)
console.log('Pulse methods · real excerpts, gating, anti-aliasing, fits, respiration, embeddings, loading, camera and local summaries passed')
