import {strict as assert} from 'node:assert'
import {experience,manualPair,rateComparison} from '../dist/experience.js'
import {csvRows,analyzeStudy} from '../dist/research.js'

for(const [bpm,diff,over] of [[74,-12,false],[86,0,false],[100,14,false],[100.25,14.25,true],[110,24,true]]){
  const r=rateComparison(bpm)
  assert.equal(r.deltaBpm,diff);assert.equal(r.over100,over)
  assert.equal(r.referenceBpm,86)
}
for(const x of [null,0,-4,undefined,NaN,Infinity,'108']){
  const r=rateComparison(x)
  assert.equal(r.over100,null);assert.equal(r.deltaBpm,null)
}
const sample={demo:true,start:0,fs:30,bpm:74,signal:Float64Array.from({length:901},(_,i)=>Math.sin(i*2*Math.PI*74/1800))},demo=experience(sample,'recording')
assert.equal(demo.source,'demo')
assert.equal(demo.rate.deltaBpm,-12)
assert.equal(demo.pulseST.manual,null)
assert.equal(demo.pulseST.evaluated,false)
assert.equal(demo.rrNote.evaluated,false)
assert.equal(demo.pulseST.unit,null)
assert.deepEqual(demo.pulseST.references,[300,400,500])
assert.equal(manualPair(demo,0,9).durationMs,300)
assert.equal(manualPair(demo,10,22).durationMs,400)
assert.equal(manualPair(demo,75,90).durationMs,500)
for(const [a,b] of [[20,15],[11,11],[-1,8],[1,901],[0,2.1],[NaN,7],[0,null]]){
  assert.equal(manualPair(demo,a,b),null)
}
const segment={range:{start:18,end:48},source:'video',bpm:100,signal:sample.signal,fs:30,
  pulse:{prv:{rmssd:8},beats:[{ok:false,ms:199},{ok:true,ms:801},{ok:true,ms:820}]}}
const card=experience(segment)
assert.equal(card.source,'video');assert.equal(card.opticalPpi.medianMs,810.5)
assert.equal(card.rrNote.evaluated,false)
card.pulseST.manual=manualPair(card,9,21)
assert.equal(card.pulseST.manual.sTimeS,18.3)
assert.equal(card.pulseST.manual.tTimeS,18.7)
assert.equal(card.pulseST.manual.durationMs,400)
assert.equal(card.pulseST.evaluated,false)
assert.equal(experience(segment).pulseST.manual,null)
assert.match(csvRows({experience:card},'experience'),/18.3,18.7,400/)
for(const variant of [{approx:true},{frameGap:true},{fs:15},{pulse:{beats:segment.pulse.beats,prv:null}}]){
  const sparse=experience({...segment,...variant})
  assert.equal(sparse.opticalPpi.medianMs,null)
  assert.equal(sparse.rrNote.evaluated,false)
}
for(const variant of [{bpm:null},{code:'light'},{pulse:null},{fs:0},{signal:[]},{signal:[1,NaN]}]){
  const failed=experience({...segment,...variant})
  assert.equal(failed.available,false)
  assert.equal(failed.rate.over100,null)
  assert.equal(manualPair(failed,3,7),null)
}
const none=analyzeStudy([], 'video')
assert.equal(none.experience.available,false)
assert.equal(none.experience.rate.bpm,null)
assert.equal(none.experience.pulseST.manual,null)
assert.ok(!/undefined|Infinity|NaN/.test(csvRows(none,'experience')))
assert.match(csvRows({series:[{bpm:null},{bpm:100},{bpm:100.5}]},'windows'),/,14,false\r\n.*14.5,true$/)
console.log('Experience card · reference, strict threshold, manual sample timing, rejection, scope and CSV passed')
