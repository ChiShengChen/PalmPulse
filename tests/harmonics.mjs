import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {fingerHarmonics,fingerSamples,harmonicCSV,harmonicDemo,harmonics,readHarmonics,videoHarmonics} from '../dist/harmonics.js'
import {avg,sd,tau} from '../dist/spectral.js'
import {translate} from '../dist/i18n.js'

const close=(a,b,tolerance)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<tolerance,[a,b,tolerance])
const make=(fs=400,optical=false,bpm=75,jitter=0)=>{
  const frames=Array.from({length:15*fs+1},(_,i)=>{
    const time=(i+(i&&i<15*fs?jitter*Math.sin(i*17):0))/fs,a=tau*bpm*time/60
    const value=100+(optical?-1:1)*(14*Math.cos(a)+5*Math.cos(2*a)+3*Math.cos(3*a-Math.PI)+
      (fs>=30?2*Math.cos(5*a-Math.PI/2):0)+(fs>80?.75*Math.cos(11*a):0))
    return {time,value}
  })
  return frames
}
const pressure=make()
const report=harmonics(pressure,{kind:'pressure'})
assert.equal(report.reason,null)
assert.equal(report.orders.length,11)
assert.equal(report.unit,'mmHg')
close(report.dc_mean,100,.01)
close(report.bpm,75,.01)
for(const [n,cn] of [[1,14],[2,5],[3,3],[5,2],[11,.75]])close(report.orders[n-1].cn_pct,cn,.02)
// Phase differences with the fundamental remove the peak-based time origin.
close(report.orders[4].pn_deg-5*report.orders[0].pn_deg,90,.1)
close(report.orders[2].pn_deg-3*report.orders[0].pn_deg,180,.1)
assert.ok(report.orders[2].phase_sd_deg<10)
const demo=harmonicDemo()
assert.equal(demo.kind,'synthetic')
const cli=JSON.parse(execFileSync(process.execPath,['offline/harmonics.mjs','--demo'],{encoding:'utf8'}))
assert.deepEqual(cli,{source:'demo',...demo})
assert.equal(demo.native_hz,400)
assert.equal(demo.beats.length,14)
for(const row of demo.orders){
  const ratios=demo.beats.map(b=>100*b.terms[row.n-1].amplitude/b.a0)
  close(row.cn_pct,avg(ratios),1e-10)
  close(row.wcv_pct,100*sd(ratios)*Math.sqrt(14/13)/avg(ratios),1e-9)
}

const optical=make(30,true)
const frames=optical.map(({time,value})=>({time,rgb:[255,value,18]}))
const recording={code:'ok',frames,channel:'G',bpm:75,approx:false,signal:[1,0,-1]}
const finger=fingerHarmonics(recording)
assert.equal(finger.unit,'camera level')
assert.equal(finger.channel,'G')
assert.equal(finger.orders.filter(t=>t.cn_pct!==null).length,8)
close(finger.orders[4].cn_pct,2,.04)
close(finger.orders[4].pn_deg-5*finger.orders[0].pn_deg,90,.2)
assert.ok(finger.orders.slice(8).every(t=>t.reason==='sampling'&&t.cn_pct===null&&t.pn_deg===null&&t.wcv_pct===null))
const slow=harmonics(make(15,true),{kind:'optical'})
assert.equal(slow.orders.filter(t=>t.cn_pct!==null).length,4)
const fast=harmonics(make(30,true,120),{kind:'optical'})
assert.equal(fast.orders.filter(t=>t.cn_pct!==null).length,5)
const jitter=harmonics(make(30,true,75,.13),{kind:'optical'})
close(jitter.orders[4].cn_pct,2,.05)
const approx=fingerHarmonics({...recording,approx:true})
assert.ok(approx.orders.every(t=>t.pn_deg===null&&t.phase_sd_deg===null))
assert.ok(approx.beats.every(b=>b.terms.every(t=>t.phase_deg===null)))
assert.equal(fingerHarmonics({...recording,code:'weak'}).reason,'quality')
assert.equal(fingerHarmonics({...recording,bpm:120}).reason,'quality')
const prior={source:'fingertip_camera_ppg',status:'ok',channel:'G',estimated_bpm:75,approximate_timing:false,
  channels:{columns:['time_s','red','green','blue'],samples:fingerSamples(frames)}}
assert.deepEqual(readHarmonics(JSON.stringify({...prior,ppg:[123],harmonics:{bpm:87}})),finger)
assert.equal(readHarmonics(JSON.stringify({...prior,status:'weak'})).reason,'quality')
assert.equal(readHarmonics(JSON.stringify({...prior,channel:'R'})).reason,'baseline')
assert.equal(readHarmonics(JSON.stringify({...prior,channel:'other'})).reason,'quality')
const video={bpm:75,target:{site:'forehead'},frames:frames.map(f=>({time:f.time,weights:[61,61,61,0,0],zones:[...f.rgb,...f.rgb,...f.rgb]}))}
const remote=videoHarmonics(video)
close(remote.orders[4].cn_pct,2,.04)
assert.equal(remote.site,'forehead')
assert.equal(videoHarmonics({...video,offline:true}).reason,'grid')
video.frames[0].weights[0]=0
assert.equal(videoHarmonics(video).reason,'zones')
const csv=harmonicCSV(finger,'fingertip').split('\r\n')
assert.equal(csv.length,1+11*finger.beats.length)
assert.ok(csv.every(line=>line.split(',').length===csv[0].split(',').length))
assert.ok(csv[11].endsWith('sampling'))
const pressureCSV='time_s,pressure_mmhg\n'+pressure.map(p=>[p.time,p.value].join(',')).join('\n')
assert.deepEqual(readHarmonics(pressureCSV),report)
assert.equal(readHarmonics('time_s,ppg\n0,1').reason,'filtered')
for(const s of ['{}','{','time_s,pressure_mmhg\n0,','wrong\n0,1','time_s,pressure_mmhg\n0,1,2']){
  assert.equal(readHarmonics(s).reason,'format')
}
const check=(samples,why)=>{
  const bad=harmonics(samples,{kind:'pressure'})
  assert.equal(bad.reason,why)
  assert.deepEqual(bad.orders,[])
}
check(pressure.map(s=>({...s,value:100})),'quality')
check(pressure.map(s=>({...s,value:s.value-100})),'baseline')
check(pressure.slice(0,400),'length')
check(make(9),'rate')
check(pressure.filter((s,i)=>i<500||i>800),'timestamps')
check([pressure[0],...pressure],'timestamps')
check(make(12,false,150),'beats')
const ui=readFileSync(new URL('../dist/harmonics-ui.js',import.meta.url),'utf8')
for(const [,literal] of ui.matchAll(/'([^'\n]*[\p{Script=Han}][^'\n]*)'/gu))assert.doesNotMatch(translate(literal,'en'),/\p{Script=Han}/u)
console.log('Wang harmonics · C1–C11, timing, WCV, phase, optical polarity, video, imports, quality gates and exports passed')
