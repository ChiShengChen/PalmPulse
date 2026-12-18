import assert from 'node:assert/strict'
import {example,examples,parseRecording,signalCSV} from '../dist/atlas.js'
import {study,report} from '../dist/study.js'
import {channelCandidates,chooseChannel} from '../dist/channel-features.js'
import {rgbResults} from '../dist/rgb-results.js'
import {reviewWindows,windowCSV,windowTraces} from '../dist/window-review.js'
import {pairedReference,referenceExample,compareExample,rateReference,targetWindow} from '../dist/verification.js'
import {phoneClips} from '../dist/validation.js'
import {clipPair,clipWindows} from '../dist/clip-review.js'
const seq=(n,f)=>Array.from({length:n},(_,i)=>f(i))
const r=example('BUT-finger-0'),s=study(r),m=s.m,ev=reviewWindows(r)
const a=ev.windows[0]
assert.equal(ev.kept,1)
assert.equal(a.bpm,73.5)
assert.equal(a.channel,'G')
assert.equal(ev.model,'BUT-RGB-HR-v1')
assert.equal(a.rows.length,3)
assert.equal(windowTraces(r,0).length,3)
assert.ok(a.score>.85)
assert.deepEqual(reviewWindows({...r,hr:180,rr:0,expected:61}),ev)
assert.deepEqual(ev,report(r,s).advanced.audit.review)
assert.deepEqual(Array.from(r.x),phoneClips[r.id].x)
assert.equal(reviewWindows({...r,approx:true}).windows[0].reason,'timing')
assert.equal(reviewWindows({...r,missing:[[.4,.58]]}).kept,0)
assert.equal(reviewWindows({...r,fs:23}).windows[0].reason,'rate')
assert.equal(reviewWindows(example('wang')),null)
assert.equal(reviewWindows(example('BUT-ear-0')).windows[0].bpm,null)
assert.equal(reviewWindows({...r,standardRGB:[r.x,null,null].map(x=>x||new Float64Array(300))}).kept,0)
const wave=Float64Array.from(seq(300,i=>110+5*Math.sin(i*.25)))
const rgb={id:'finger',x:wave,kind:'optical',site:'finger',fs:30,rgb:[wave,wave,new Float64Array(300).fill(255)]}
assert.equal(reviewWindows(rgb).windows[0].rows[2],null)
assert.equal(reviewWindows({...rgb,id:'video'}).model,'BUT-R-v1')
assert.equal(reviewWindows({...rgb,rgb:[wave,new Float64Array(300),new Float64Array(300)]}).windows[0].reason,'channels')
const model=rgbResults.models.rgbHR
const c=channelCandidates([r.x,r.x,r.x])
c[1].bpm=120
assert.equal(chooseChannel(c,model).reason,'conflict')
assert.equal(chooseChannel([null,null,null],model).candidate,null)
assert.throws(()=>channelCandidates([r.x]))
const aux=examples.map(example).filter(x=>referenceExample(x))
assert.equal(aux.length,7)
for(const x of aux){
  const z=study(x)
  const result=compareExample(x,z.m)
  assert.equal(result.n,x.kind==='bidmc'?6:1)
  assert.equal(result.eligible,result.total)
  assert.equal(result.n,result.total)
  assert.equal(result.sample,x.id)
  assert.equal(referenceExample(parseRecording(signalCSV(x))),null)
  const lines=windowCSV(z.profile().audit.review,result).split('\r\n')
  assert.equal(lines.length,result.n+1)
  assert.ok(lines.every(v=>v.split(',').length===14&&!/undefined|NaN|Infinity/.test(v)))
}
const src=example('double'),base=study(src)
const series='time_s,bpm\n'+seq(60,i=>[i+7,75]).filter(([i])=>i<27||i>=37).join('\n')
const paired=pairedReference(src,base.m,series,7)
assert.equal(paired.n,5)
assert.equal(paired.eligible,5)
assert.equal(paired.windows[2].status,'few')
assert.equal(paired.windows[2].delta,null)
assert.equal(paired.within5,5)
assert.ok(paired.mae<.1)
assert.ok(windowCSV(base.profile().audit.review,paired).includes(',few'))
const none=pairedReference(src,base.m,'time_s,bpm\n0,75\n1,75\n2,75')
assert.equal(none.n,0)
assert.equal(none.mae,null)
assert.equal(none.coverage,null)
assert.equal(targetWindow([[0],[1],[2],[6],[7],[8]],0).status,'gap')
const alternating=rateReference('r_peak_s\n0\n0.8\n2.2\n3\n4.4\n5.2\n6.6\n7.4\n8.8')
assert.ok(Math.abs(targetWindow(alternating.ref,0).reference-60/1.1)<1e-9)
const split=rateReference('r_peak_s\n9.95\n10.75\n11.55\n12.35')
assert.equal(targetWindow(split.ref,10).refCount,2)
const damaged=pairedReference(src,{beats:[]},series,7)
assert.equal(damaged.n,0)
assert.equal(damaged.eligible,5)
assert.equal(damaged.windows[0].status,'beats')
assert.equal(damaged.coverage,0)
assert.equal(clipWindows({demo:true}),null)
assert.throws(()=>clipPair({approximate:true},series,0))
assert.equal(rgbResults.referenceAudit.full.over5,556)
assert.equal(rgbResults.referenceAudit.held.over5,158)
const held=rgbResults.groups.all
assert.equal(held.methods.R[1].n,42)
assert.equal(held.methods.rgbHR[1].n,95)
assert.equal(held.versus.R.both,40)
assert.equal(held.versus.R.onlyRGB,55)
assert.equal(held.versus.R.onlyBaseline,2)
assert.equal(held.methods.R[2].qrs.mae,null)
assert.ok(held.versus.R.coveragePP95[0]>0)
assert.ok(held.versus.R.published.conditional95[1]>0)
for(const group of Object.values(rgbResults.groups)){
  for(const methods of Object.values(group.methods)){
    assert.equal(methods[3].n,Math.floor(group.common/10))
    assert.ok(methods[0].n>=methods[1].n&&methods[1].n>=methods[2].n)
    for(const row of methods){
      assert.ok(row.n>=row.ids&&row.n<=group.total)
      assert.ok(row.qrs.within5<=row.n&&row.published.within5<=row.n)
      if(!row.n)assert.equal(row.published.mae,null)
    }
  }
}
console.log('RGB inference, reference pairing, coverage, rejection handling and matched comparison passed')
