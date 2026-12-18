import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {example} from '../dist/atlas.js'
import {eligibility,networkInput,loadEncoder} from '../dist/foundation.js'
import {summarizeVectors,vectorCSV} from '../dist/foundation-data.js'
import {probes} from '../dist/probe-results.js'
import {spec} from '../dist/encoder-spec.js'

const near=(x,y,e=1e-5)=>assert.ok(Number.isFinite(x)&&Math.abs(x-y)<e,x+' near '+y)
const exampleIDs=['BIDMC01','BIDMC02','BIDMC03']
const r=example('double')
assert.equal(eligibility(r),null)
assert.equal(eligibility(example('wang')),'modality')
assert.equal(eligibility({...r,approx:true}),'timing')
assert.equal(eligibility({...r,missing:[[1,1.15]]}),'timing')
assert.equal(eligibility({...r,kind:'optical'}),null)
assert.equal(eligibility({...r,fs:NaN}),'rate')
assert.equal(summarizeVectors(r),null)
assert.equal(summarizeVectors({...r,id:'BIDMC01',kind:'ppg'}),null)
for(const [n,fs] of [[249,25],[240,24],[5010,501],[125*121,125]])
  assert.throws(()=>networkInput(new Float64Array(n),fs),/rate/)
assert.throws(()=>networkInput(new Float64Array(250).fill(15),25),/flat/)
assert.throws(()=>networkInput(Float64Array.from(r.x,(v,k)=>k===1200?NaN:v),125),/flat/)
await assert.rejects(loadEncoder(new ArrayBuffer(4)),/weights/)
await assert.rejects(loadEncoder(new ArrayBuffer(spec.size)),/weights/)
let encode=null,maxDelta=0
if(process.env.PP_PAPAGEI){
  const buf=readFileSync(process.env.PP_PAPAGEI)
  encode=await loadEncoder(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength))
}
for(const id of exampleIDs){
  const clip=example(id),report=summarizeVectors(clip)
  assert.equal(report.mode,'bundled')
  assert.equal(report.embeddings.length,6)
  assert.equal(report.matches[0].previous,null)
  assert.ok(report.matches.every(m=>m.nearest.id!==id && Math.abs(m.nearest.cosine)<=1))
  assert.ok(report.embeddings.every(v=>v.length===512&&v.every(Number.isFinite)))
  const csv=vectorCSV(report).split('\n')
  assert.equal(csv[0].split(',').length,514)
  assert.match(csv.at(-1),/ODC-By/)
  if(encode){
    const live=summarizeVectors(clip,networkInput(clip.x,clip.fs).map(encode))
    assert.equal(live.mode,'on_device')
    maxDelta=Math.max(maxDelta,live.max_abs_diff)
    near(live.max_abs_diff,0)
  }
}
if(encode)console.log('Max |JS − Python| over 18 BIDMC windows',maxDelta)
// Independent scipy + PyTorch reference values for the fractional-rate path.
const fs=29.97
const x=Float64Array.from({length:609},(_,i)=>Math.sin(i/fs*7.69)+.45*Math.cos(i/fs*13.7))
const frames=networkInput(x,fs)
assert.equal(frames.length,2)
const input=[[.16011798,-1.5473092,.2177572],[.25843498,.49053246,.00860741]]
const expected=[[.05725916,.04402316,-.03217566],[.02837074,.00844636,-.00912346]]
for(const [i,row] of frames.entries()){
  ;[0,75,1249].forEach((k,j)=>near(row[k],input[i][j],1e-6))
  if(encode){
    const output=encode(row)
    ;[0,63,511].forEach((k,j)=>near(output[k],expected[i][j]))
  }
}
assert.equal(probes.sha256,spec.sha)
assert.equal(probes.protocol,spec.protocol)
assert.deepEqual([probes.n,probes.total,probes.groups],[396,424,46])
assert.deepEqual(probes.rates.map(r=>r.hz),[125,30])
for(const {models} of probes.rates){
  assert.equal(Object.keys(models).length,6)
  for(const target of ['hr','respiration']){
    for(const model of Object.values(models)){
      const {mae,minusWelch}=model[target]
      assert.ok(mae[1]<=mae[0]&&mae[0]<=mae[2])
      near(mae[0]-models.Welch[target].mae[0],minusWelch[0],.00011)
    }
  }
}
console.log('PaPaGei-S eligibility, timed windows, verification, derived vectors and paired estimates passed')
