// Isolate the cost of generating unused animation maps during batch measurement.
// Run with the synthetic 15-second, 180x180, 24 Hz 74 BPM sample.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {batchFrame} from '../dist/sites.js'
import {extract,analyze} from '../dist/rppg.js'
import {compareClip} from '../dist/trial.js'
import {performance} from 'node:perf_hooks'
const b=180*180*4
const bytes=execFileSync('ffmpeg',['-loglevel','error','-threads','1','-i',process.argv[2],
  '-pix_fmt','rgba','-threads','1','-f','rawvideo','-'],{maxBuffer:50000000})
assert.equal(bytes.byteLength,b*360)
const input=Array.from({length:360},(_,i)=>extract(bytes.subarray(i*b,i*b+b),180,180,i/24))
const elapsed=[[],[]]
let baseline=null,mapBytes=0
for(let i=0;i<33;i++){
  for(const flag of (i%2?[false,true]:[true,false])){
    const frames=input.map(f=>flag?{...f}:batchFrame(f))
    const t=performance.now()
    const r=analyze(frames,15,flag)
    const ms=performance.now()-t
    const n=frames.reduce((sum,v)=>sum+(v.local?.byteLength||0),0)
    if(flag){assert(n>0);mapBytes=n}else assert.equal(n,0)
    assert(Math.abs(r.bpm-74)<=1)
    if(i===0){
      const result={bpm:r.bpm,signal:r.signal,windows:compareClip(r)}
      if(baseline)assert.deepEqual(result,baseline)
      else baseline=result
    }
    if(i>=3)elapsed[+flag].push(ms)
  }
}
const med=x=>{x.sort((a,b)=>a-b);return +(0.5*(x[14]+x[15])).toFixed(3)}
console.log(JSON.stringify({node:process.version,seconds:15,hz:24,repeats:30,
  medianMs:{withMap:med(elapsed[1]),withoutMap:med(elapsed[0])},mapBytesAvoided:mapBytes,gridBytesReleased:input.reduce((v,f)=>v+f.mask.byteLength+f.zoneIndex.byteLength+f.green.byteLength+f.map.byteLength,0),bpm:baseline.bpm},null,2))
