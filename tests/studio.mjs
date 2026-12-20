import assert from 'node:assert/strict'
import {example,examples,parseRecording} from '../dist/atlas.js'
import {study} from '../dist/study.js'
import {referenceExample} from '../dist/verification.js'
import {modelView,memoryRow} from '../dist/studio-models.js'
import {beatView,chartNames,evidenceView} from '../dist/studio-view.js'
import {agreement,beatData,baselineProfile,encodeBeats,pca} from '../dist/studio-math.js'
import {alignClock,parsePlan,phaseAt,matchFiles,auditMovie,auditWave,pairedCSV,pooled,runFile} from '../dist/studio-protocol.js'
import {newExperiment,stamp,toggleTimer,elapsed} from '../dist/studio-experiment.js'
import {demonstration,slices,inspectSlice,assessScene} from '../dist/studio-spatial.js'
import {evidence} from '../dist/studio-evidence.js'
import {ecgAudit} from '../dist/ecg-audit.js'
import {extract} from '../dist/rppg.js'

const clean=markup=>assert.doesNotMatch(markup,/NaN|undefined|Infinity/)
const near=(x,y,eps=1e-6)=>assert(Math.abs(x-y)<eps,[x,y])
const seq=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
for(const id of examples){
  const r=example(id),s=study(r),m=s.m,stats=beatData(r,m),d={r,m,s,stats,device:'phone',beat:0,layout:'pca',yaw:-18,tilt:35}
  assert.equal(memoryRow(d),null)
  if(id==='artifact'){assert(!stats);continue}
  clean(modelView(d))
  for(const [chart] of chartNames()){
    d.chart=chart
    clean(beatView(d))
    if(chart==='shape'){d.layout='umap';clean(beatView(d))}
  }
  assert.equal(stats.x.length,m.beats.length)
  assert(stats.coord.variance.reduce((a,b)=>a+b)<=1.00001)
  stats.similarity.forEach((v,i)=>near(v[i],1))
  stats.power.forEach(row=>near(row.reduce((a,b)=>a+b),100))
  if(id.startsWith('BUT')){
    assert.equal(d.ai.rank,3)
    assert.equal(d.ai.mask.length,4)
    assert(d.ai.signals.find(v=>v.name==='Neural ICA'))
    assert(stats.maxOrder<11)
  }
  if(id.startsWith('BIDMC')){
    assert.equal(d.ai.network.matches.length,6)
    assert.equal(stats.maxOrder,11)
    const ae=stats.auto()
    assert.equal(ae.rows[ae.split].set,'gap')
    assert.equal(ae.rows[ae.worst].set,'test')
    const changed=m.beats.map((b,i)=>i>ae.split?{...b,shape:b.shape.map(k=>k+2)}:b)
    assert.deepEqual(encodeBeats(changed).rows[0],ae.rows[0])
  }
  const ref=referenceExample(r)
  if(ref)assert.equal(auditWave(r,ref.csv).status,'ok')
}
const demo=example('double'),s=study(demo)
assert.equal(beatData({...demo,approx:true},s.m).maxOrder,0)
assert.equal(beatData({...demo,missing:[[2,2.1]]},s.m).maxOrder,0)
assert.throws(()=>auditWave({...demo,approx:true},'time_s,bpm\n0,75'))
assert.deepEqual(pca([[2,2],[2,2]]).variance,[0,0])
const a=agreement([[70,68],[80,80],[90,92],[null,40],[74,NaN]])
assert.equal(a.n,3);near(a.bias,0);near(a.limits[1],3.92);near(a.mae,4/3)
const pair=[{id:'=cmd,trial',source:'ppg',offset:0,status:'ok',windows:[
  {reference:75,bpm:70,reviewBpm:null},{reference:75,bpm:73,reviewBpm:76},{reference:null,bpm:72,reviewBpm:74}]}]
assert.equal(pooled(pair).eligible,2)
assert.equal(pooled(pair).commonPrimary.mae,2)
assert.equal(pooled(pair).primary.mae,3.5)
assert.match(pairedCSV(pair),/"'=cmd,trial"/)
const rec={shape:Array(101).fill(.2),when:1e10,key:'a',side:'left',condition:'before',bpm:75}
const rows=seq(8,i=>({...rec,when:rec.when-100000*(i+1),bpm:70+i,side:i>5?'right':'left',condition:i===2?'after':'before'}))
const profile=baselineProfile(rec,[...rows,rec,{...rec,when:rec.when-9e8},{...rec,key:'b',when:rec.when-1}],7)
assert.equal(profile.n,6);assert.equal(profile.same,8);near(profile.drift,0)
assert.equal(profile.repeat.n,3)
assert.equal(profile.contrasts[0].n2,2)
assert.equal(baselineProfile(rec,rows,30,'after').summary,null)
const e=newExperiment()
e.text='Run,5\nPause,10'
toggleTimer(e,100)
near(elapsed(e,5100),5)
toggleTimer(e,5100)
assert.equal(phaseAt(e.steps,5).label,'Pause')
assert.equal(phaseAt(e.steps,15),null)
e.recordAt=500;e.take=1
near(stamp(e,'point',6500).video_s,6)
toggleTimer(e,7100)
near(elapsed(e,8100),6)
for(const v of ['bad','s,0','s,1.5','x,4,y',',9','run,1801',Array(22).fill('x,5').join('\n')])assert.throws(()=>parsePlan(v))
const aligned=alignClock('time_s,bpm\n3,75\n104,78',3,100,104)
near(aligned.scale,1.01);assert.equal(aligned.text,'time_s,bpm\n0,75\n100,78')
assert.throws(()=>alignClock('r_peak_s',1,5,7))
assert.throws(()=>alignClock('r_peak_s',0,null,7))
const files=names=>names.map(name=>({name}))
assert.throws(()=>matchFiles(files(['R.mp4','r.csv'])))
assert.throws(()=>matchFiles(files(['a.ref.csv'])))
assert.throws(()=>matchFiles(files(['abc.doc'])))
assert.equal(matchFiles(files(['A.ref.csv','A.mov','b.csv']))[0].reference.name,'A.ref.csv')
const csv='time_s,ppg\n'+Array.from(demo.x,(v,i)=>[i/demo.fs,v].join(',')).join('\n')
const ref='time_s,bpm\n'+seq(60,i=>i+',75').join('\n')
const run=await runFile({file:{name:'a.csv',text:async()=>csv},reference:{text:async()=>ref}},{aborted:false},null,0)
assert.equal(run.status,'ok');assert.equal(run.windows.length,6)
assert(parseRecording(csv.replace(',ppg',',ppg_demo')).synthetic)
assert.throws(()=>auditWave({reason:'format'},null))
const pixels=new Uint8ClampedArray(200*200*4)
for(let i=0;i<40000;i++)pixels.set(Math.hypot(i%200-100,Math.floor(i/200)-100)<80?[186,128,106,255]:[12,15,21,255],4*i)
const frame=extract(pixels,200,200,0)
assert.equal(new Set(frame.zoneIndex).size,6)
const movie=demonstration(frame),windows=slices(movie)
assert.equal(windows.length,4);near(windows[0].score.bpm,74,.4)
assert.equal(windows[2].score.status,'light')
const z=inspectSlice(windows[0])
assert(z.zones.every(v=>v.agrees&&Number.isFinite(v.phase)))
assert.equal(z.removed.length,5)
assert(inspectSlice({...windows[0],approx:true}).zones.every(v=>v.phase===null))
assert(slices({...movie,simulation:false}).every(v=>v.score.bpm==null))
assert.equal(auditMovie({...movie,bpm:74},ref).windows[2].bpm,null)
assert.throws(()=>auditMovie({...movie,bpm:74,offline:true},ref))
const stable=seq(22,i=>({...frame,time:i/10,bgLight:3.4}))
assert.equal(assessScene(stable).reason,'ready')
assert.equal(assessScene(stable.slice(0,19)).reason,'waiting')
assert.notEqual(assessScene(stable.map((x,i)=>i===4?{...x,clipped:.9}:x)).reason,'ready')
assert.equal(assessScene([...stable,{...stable.at(-1),light:10}]).reason,'dark')
assert.equal(assessScene([...stable,{...stable.at(-1),cx:14}]).reason,'motion')
for(const ref of ['target','qrs'])for(const cut of [0,14,19])clean(evidenceView({ref,cut}))
assert.equal(evidence.target.pairs.length,95)
assert.equal(evidence.target.intervals.find(v=>v.nominal===.9).hits,41)
assert.equal(ecgAudit.total,53*48);assert.equal(ecgAudit.shared.n,1898)
assert(ecgAudit.shared.mae[0]<ecgAudit.shared.mae[1]&&ecgAudit.beat.mae>ecgAudit.spectral.mae)
console.log('Studio · twelve signals, five regions, coaching, models, clocks, pairing, history and calibration passed')
