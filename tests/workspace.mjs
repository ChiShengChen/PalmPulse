import assert from 'node:assert/strict'
import {example} from '../dist/atlas.js'
import {study,report,snapshot,timeline,readHistory} from '../dist/study.js'
import {quality,despike,cameraQuality,latestQuality} from '../dist/checks.js'
import {intervalDemo,dynamics,intervalCSV,consecutive} from '../dist/dynamics.js'
import {samplePatch,fields,referenceLUT} from '../dist/pigment.js'
import {validation} from '../dist/validation.js'
import {external} from '../dist/external-results.js'
import {pairedReference,adjudicate} from '../dist/verification.js'
import {fields30} from '../dist/field-results.js'

const series=(n,f)=>Array.from({length:n},(_,i)=>f(i))
const x=series(300,i=>Math.sin(2*Math.PI*1.2*i/30))
assert.equal(quality(x.slice(1)),null)
assert.equal(quality(x.map(()=>0)),null)
assert.ok(Math.abs(quality(x).bpm-72)<2)
const frames=series(301,i=>({time:i/30,rgb:[180-x[i%300],140,100]}))
assert.ok(cameraQuality(frames,'R'))
assert.equal(cameraQuality(frames.slice(0,260),'R'),null)
frames[72].approx=true
assert.equal(cameraQuality(frames,'R'),null)
x[100]=70
assert.ok(Math.abs(despike(x,30).clean[100])<2)
assert.equal(x[100],70)
assert.equal(validation.excluded,48)
assert.equal(validation.held.total,1176)
assert.equal(validation.held.cutoffs[1].n,42)
assert.equal(validation.held.cutoffs[2].mae,null)
assert.equal(external.dalia.subjects,15)
assert.equal(external.wesad.subjects,15)
assert.ok(fields30.morlet || Object.keys(fields30).length===4)

const d=intervalDemo()
assert.equal(d.n,512)
assert.ok(d.sd1>0&&d.sd2>0&&d.rqa.rr>0&&d.rqa.rr<1)
assert.ok(d.lyapunov.fit.slope>0&&d.dfa.alpha1.slope>0&&d.mse[0].value>0)
assert.deepEqual(intervalCSV('ibi_ms\n'+d.intervals.join('\n')),d)
assert.throws(()=>intervalCSV('ibi_ms\n'+d.intervals.slice(1,50).join('\n')+'\n0'))
assert.throws(()=>intervalCSV('rr_ms\n'+d.intervals.join('\n')))
assert.equal(dynamics(d.intervals.slice(0,20)).rqa,undefined)
assert.equal(dynamics(d.intervals.slice(0,62)).dfa,undefined)
assert.equal(dynamics(d.intervals.slice(0,254)).lyapunov,undefined)
assert.equal(dynamics(Array(512).fill(800)).rqa,undefined)

const r=example('double'),s=study(r),p=s.profile()
assert.equal(report(r,s).version,2)
assert.equal(p.modulation.rows.length,3)
for(const m of p.modulation.rows)assert.ok(Math.abs(m.carrier-1.25)<.08&&Number.isFinite(m.error))
assert.equal(latestQuality({...r,approx:true}),null)
assert.deepEqual(consecutive(s.m,{...r,approx:true}),[])
const hz='time_s,bpm\n'+series(60,i=>i+',75').join('\n')
const hr=pairedReference(r,s.m,hz)
assert.equal(hr.n,6)
assert.ok(hr.mae<1)
assert.throws(()=>pairedReference(r,s.m,hz,70))
assert.throws(()=>pairedReference(r,s.m,hz+'\n59,80'))
const peaks='r_peak_s\n'+series(75,i=>i*.8).join('\n')
assert.ok(pairedReference(r,s.m,peaks).mae<1)
const ecg='time_s,ecg\n'+series(7500,i=>i/125+','+(i%100===20?3:0)).join('\n')
assert.ok(pairedReference(r,s.m,ecg).mae<1)
const pressure='time_s,pressure_mmhg\n'+Array.from(r.x,(v,i)=>i/r.fs+','+(95+13*v)).join('\n')
assert.ok(pairedReference(r,s.m,pressure).rows.length>=3)
assert.throws(()=>pairedReference(r,s.m,pressure,1))
const votes=['slow','fast','slow','fast'].map((label,i)=>({rater:i<2?'A':'B',record:'R'+i%2,
  side:'right',site:'cun',level:'light',label,modality:'optical'}))
assert.equal(adjudicate(votes).pairs[0].kappa,1)
assert.throws(()=>adjudicate([...votes,votes[0]]))
votes[2].label='fast';votes[3].label='slow'
assert.equal(adjudicate(votes).pairs[0].kappa,-1)
votes[3].level='deep'
assert.equal(adjudicate(votes).pairs[0].kappa,null)
assert.throws(()=>adjudicate([{...votes[0],record:'<tag>'}]))

const now=Date.now()
assert.equal(snapshot(r,s),null)
const row=snapshot({...r,id:'import'},s,now,{device:'D1',sleep:4,rest:true})
const history=series(10,i=>({...row,bpm:54+i,when:now-86400000*(i+1)}))
const stored=readHistory({getItem:()=>JSON.stringify([...history,{when:Infinity}])})
const week=timeline(row,stored,7,'rest',now)
assert.equal(week.matching.length,7)
assert.ok(week.shifts.includes('bpm')&&week.similar.length===3)
assert.equal(timeline(row,stored,30,'sleep',now).matching.length,10)
assert.equal(timeline(row,stored,30,'exercise',now).matching.length,0)
assert.equal(timeline({...row,key:'D2'},stored).matching.length,0)

const patch=(v)=>Uint8ClampedArray.from(series(400,()=>[v,v,v,255]).flat())
const neutral=v=>samplePatch(patch(v),20,20,[.5,.5],.4)
const lut=referenceLUT(neutral(40),neutral(228))
assert.equal(neutral(255),null)
assert.equal(referenceLUT(neutral(90),neutral(98)),null)
for(const [v,ref] of [[40,.03],[228,.9]]){
  const a=fields(patch(v),20,20,false,null,lut)
  assert.ok(a.count===400&&a.ei[0]===0&&Math.abs(a.light[0]-ref)<1e-6)
}
console.log('Workspace · reference, quality, nonlinear metrics, history, agreement, colour and transfer passed')
