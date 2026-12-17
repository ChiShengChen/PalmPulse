import {strict as assert} from 'node:assert'
import {History,MAX_SECONDS,stats,sampleFrame,demoSource,demoFrame,warnings} from '../dist/live-analysis.js'
import {fields,compare} from '../dist/pigment.js'
const w=150,h=100,points=[[.25,.5],[.75,.5]]
const rgba=new Uint8ClampedArray(w*h*4)
let shared=null
function frame(t,left=[188,145,122],right=[188,145,122],p=points){
  for(let i=0;i<w*h;i++)rgba.set(i%w<w/2?[...left,255]:[...right,255],4*i)
  shared=fields(rgba,w,h,true,shared)
  return sampleFrame(shared,p,.07,t)
}
const hist=new History()
for(let i=0;i<=240;i++){
  const t=i/12
  const r=frame(t,[188,145+Math.round(6*Math.sin(2*Math.PI*t)),122])
  assert(hist.push(r))
  assert(r.state==='ok' && r.diff[1]===0)
  assert.equal(r.diff[0],compare(shared,points,.07).ei)
}
assert.equal(hist.size,241);assert.equal(hist.window(10).length,121);assert.equal(hist.rate(),12)
assert(!hist.push(hist.last));assert(!hist.push(frame(2)))
assert(stats(hist.window(10),'diff',0).span>6)
assert.equal(stats(hist.window(10),'diff',1).span,0)
const invalid=frame(21,[0,0,0])
assert(!shared.valid[0]);assert.equal(invalid.state,'invalid_a')
assert.deepEqual(invalid.a,[null,null]);assert.deepEqual(invalid.diff,[null,null]);assert(invalid.b[0]>0)
assert.equal(warnings(invalid,'b'),'');assert(warnings(invalid,'diff'));hist.push(invalid)
assert.equal(hist.csv('camera').split('\r\n').at(-1).split(',')[6],'')
assert.equal(stats([invalid],'a',0).count,0)
const dark=frame(22,[110,82,69]);assert.equal(dark.state,'lighting')
const overlap=frame(23,undefined,undefined,[[.4,.5],[.401,.51]])
assert.deepEqual(overlap.diff,[null,null]);assert.equal(overlap.state,'overlap')
const recovered=frame(24);assert.deepEqual(recovered.diff,[0,0])
hist.clear();assert.equal(hist.size,0)
for(let i=0;i<8200;i++)hist.push({...recovered,t:i/12})
assert.equal(hist.size,MAX_SECONDS*12+1)
assert.equal(hist.csv('video').split('\r\n').length,hist.size+1)
const demo=demoSource(rgba.slice(),w,h)
demoFrame(demo,rgba,0);const one=sampleFrame(fields(rgba,w,h),points,.06,0)
demoFrame(demo,rgba,.25);const two=sampleFrame(fields(rgba,w,h),points,.06,.25)
assert.notDeepEqual(one.diff,two.diff)
console.log('Live PASS · timestamps, 12 Hz, sliding range, masked gaps, re-entry, light warning, overlap, bounded CSV and simulated RGB')

const irregular=new History()
for(const t of [0,.1,1.3,1.56,31.55,32,60.4,61.6,66,601])irregular.push({...recovered,t})
assert.equal(irregular.size,8)
assert.deepEqual(irregular.window(60).map(r=>r.t),[601])
assert.equal(irregular.rate(),null)
assert.equal(irregular.push({...recovered,t:NaN}),false)
const blockedB=frame(602,[179,142,123],[255,255,255])
assert.equal(blockedB.state,'invalid_b')
assert.ok(blockedB.a.every(Number.isFinite))
assert.equal(warnings(blockedB,'a'),'')
irregular.push(blockedB)
const columns=irregular.csv('camera').split('\r\n').at(-1).split(',')
assert.equal(columns.length,20)
assert.deepEqual(columns.slice(4,9),['','','','','invalid_b'])
assert.deepEqual(columns.slice(-8),['0.25','0.5','0.75','0.5','0.07','1','150','100'])
console.log('Live PASS · irregular time, loss of B, independent A readings, CSV missing values and sample geometry')
