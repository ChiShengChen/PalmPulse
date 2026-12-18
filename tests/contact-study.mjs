import assert from 'node:assert/strict'
import {contactSession,fingerFrame} from '../dist/contact.js'
import {captureFeatures,colorReader,cropSize,colorSamples,bestColor} from '../dist/contact-color.js'
import {contactStudy,contactSync,contactGroups,fingerRecord,contactTiles} from '../dist/contact-study.js'
import {finishContact} from '../dist/contact-camera.js'
import {History,stats} from '../dist/live-analysis.js'
import {syncCSV} from '../dist/sync.js'
import {csvRows} from '../dist/research.js'

function capture(duration,clipped=false,fps=30){
  const session=contactSession(duration),add=captureFeatures()
  let r
  for(let i=0;i<=(duration+1)*fps;i++){
    const t=i/fps,phase=2*Math.PI*1.35*t,slow=Math.sin(2*Math.PI*.2*t)
    const pixels=new Uint8ClampedArray(4*cropSize*cropSize)
    for(let j=0;j<pixels.length;j+=4){
      const right=(j/4)%cropSize>=cropSize/2
      pixels[j]=clipped?255:202+12*right-2*Math.sin(phase)
      pixels[j+1]=86+2*slow-(5+slow)*Math.sin(phase)-Math.sin(2*phase)
      pixels[j+2]=24+2*Math.cos(.4*phase)
      pixels[j+3]=255
    }
    const frame=fingerFrame(pixels,cropSize,t)
    r=session.push(frame)
    if(session.frames().length)add(frame,pixels,session.frames().length===1)
    if(t<duration+1)assert.ok(!r.done)
  }
  assert.ok(r.done&&Math.abs(r.bpm-81)<1)
  const frames=session.frames().map(({time,color,...f})=>({...f,time:time-1}))
  const record=fingerRecord({...r,frames,colors:colorSamples(session.frames()),approx:false},'off')
  assert.equal(session.push({code:'uncovered'}).bpm,null)
  assert.equal(session.frames().length,0)
  return record
}

// A timeout may preserve colour only for a fully captured valid segment.
const constant=new Uint8ClampedArray(cropSize*cropSize*4)
for(let j=0;j<constant.length;j+=4)constant.set([205,80,29,255],j)
const add=captureFeatures()
const flat=Array.from({length:451},(_,i)=>{
  const f=fingerFrame(constant,cropSize,i/30)
  add(f,constant,i===0)
  return f
})
assert.equal(finishContact(flat.slice(20),15,false),null)
const optical=fingerRecord(finishContact(flat,15,false),'off')
assert.equal(optical.bpm,null)
assert.ok(!optical.experience.available&&optical.colors.length>100)
assert.equal(contactStudy(optical.frames).accepted,0)
assert.ok(contactSync(contactGroups(optical),optical.channel,false).tracks.every(t=>!t.bpm))
const main=capture(15)
assert.equal(main.experience.available,true)
assert.equal(main.experience.source,'fingertip')
assert.equal(main.experience.rate.referenceBpm,86)
const rows=main.colors.map(s=>s.row)
assert.equal(rows[0].t,0)
assert.equal(rows.at(-1).t,15)
assert.ok(rows.length>140&&stats(rows,'a',0).span>2&&stats(rows,'a',1).span>.2)
const sample=bestColor(main.colors)
const reverse=colorReader()(sample.pixels,sample.row.t,[[.7,.5],[.3,.5]],.1)
assert.deepEqual(reverse.a,sample.row.b)
assert.equal(reverse.diff[1],-sample.row.diff[1])
const history=new History()
rows.forEach(r=>history.push(r))
assert.ok(history.csv('fingertip').includes('fingertip,0,'))
assert.equal(history.size,rows.length)
const study=contactStudy(main.frames)
assert.ok(study.bpm===main.bpm&&study.signal.every((v,i)=>Math.abs(v-main.signal[i])<1e-9))
assert.ok(study.series.length===3&&study.accepted===3)
assert.equal(study.spatial.points.length,64)
assert.ok(study.sources.methods.PCA&&study.sources.methods.CHROM&&study.graph)
assert.ok(!study.sources.methods.POS&&!study.sources.channels.Motion)
assert.ok(study.fft.power.length&&study.hilbert.hht.length&&study.wavelets.sync.length)
assert.equal(study.pulse.prv,null)
assert.equal(study.pulse.resp.rpm,null)
for(const what of ['beats','windows','spatial','sources','experience']){
  const csv=csvRows(study,what)
  assert.ok(csv.includes('finger')&&!csv.includes('NaN')&&!csv.includes('Infinity'),what)
}
const later=contactStudy(main.frames,false,1)
assert.equal(later.range.start,2)
assert.equal(later.experience.startS,2)
assert.equal(later.range.end,14)
const tile=contactTiles(main)
assert.equal(tile(5).filter(Number.isFinite).length,64)
assert.notDeepEqual(tile(5),tile(5.3))
const groups=contactGroups(main)
const sync=contactSync(groups,main.channel,false)
assert.equal(sync.tracks.length,4)
assert.equal(sync.pairs.length,6)
assert.ok(sync.pairs.every(p=>p.status==='ok'&&p.lagMs===0&&p.coherence>.99))
assert.ok(syncCSV(sync,'waves').includes('contact_ppg_'+main.channel))
groups[0][15].usable=false
assert.ok(!contactSync(groups,main.channel,false).tracks[0].signal)
const saturated=capture(15,true,15)
assert.ok(saturated.colors.every(({row})=>row.a[0]===null&&row.b[1]===null&&row.diff[0]===null))
assert.equal(saturated.channel,'G')
assert.equal(saturated.experience.timing,'low_rate')
const restricted=contactStudy(saturated.frames)
assert.ok(restricted.sources.limited&&!restricted.sources.channels.EI&&!restricted.sources.methods.CHROM)
assert.equal(restricted.sources.channels.AC.length,restricted.signal.length)
assert.ok(restricted.spatial.points.every(p=>p.lag===null))
const long=capture(60,true)
const extended=contactStudy(long.frames)
// A pure, quantized red pulse has no slow modulation even if aliases agree.
const steady=contactStudy(capture(60).frames)
assert.equal(steady.channel,'R')
assert.equal(steady.pulse.resp.rpm,null)
assert.ok(extended.pulse.prv&&extended.pulse.valid>60)
assert.ok(Math.abs(extended.pulse.resp.rpm-12)<1&&extended.pulse.resp.rpm!=null)
assert.equal(extended.pulse.prv.lf,null)
assert.ok(long.experience.opticalPpi.count>60)
assert.equal(fingerRecord({...long,approx:true},'off').experience.opticalPpi.count,0)
console.log('Fingertip · live EI/MI, recolouring, signal lab, same-lens quadrants, timing gates, clipping, 60 s PRV and respiration passed')
