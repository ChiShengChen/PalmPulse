import assert from 'node:assert/strict'
import {palmGeometry,projectCell,flow,fieldReview,pathCells,nextCapture} from '../dist/palm-field.js'
import {personalTrend,reviewState,editedSummary,revise,eventAverage,coherence,controlValues,agreementByWindow} from '../dist/palm-math.js'
import {decision,manifest,groups,deviceSplit} from '../dist/palm-policy.js'
import {linkDemo,signalTable,linkedEpoch,linkCSV,annotations,annotationCSV} from '../dist/palm-link.js'
import {morphology} from '../dist/methods.js'
import {example} from '../dist/atlas.js'
import {reviewWindows} from '../dist/window-review.js'
import {htmlReport} from '../dist/palm-report.js'
import {pairedCSV} from '../dist/studio-protocol.js'

const values=(n,fun)=>Array.from({length:n},(_,i)=>fun(i))
const near=(a,b,eps)=>assert.ok(Math.abs(a-b)<eps,[a,b].join(' vs '))
function frame(i,dx=0){
  const W=36,H=W,n=W*H,cx=17+dx,cy=19,time=i/25
  const mask=Uint8Array.from(values(n,k=>{
    const x=k%W-cx,y=Math.floor(k/W)-cy
    return Math.hypot(x,y)<=10||(y<0&&y>-18&&Math.abs(x)<=7&&x%3===0)?1:0
  }))
  const green=values(n,k=>(110+20*Math.sin((k-dx)**2))*256)
  const map=values(n,k=>.002*Math.sin(2*Math.PI*1.2*time+(k%W)*.03))
  return {cx,cy,W,H,mask,cover:.4,zoneIndex:mask,green,map,time}
}
const a=frame(0),b=frame(1,1),p=palmGeometry(a),q=palmGeometry(b,p)
assert.ok(p.tips.length>0&&p.tips.length<=5&&q.tracking)
near(q.x-p.x,1,.15);near(q.y-p.y,0,.15)
near(projectCell(p,0,0)[0],p.x,.001)
assert.equal(palmGeometry({...b,mask:null}),null)
assert.ok(flow(a,b).filter(v=>v.dx===1&&v.dy===0).length>15)
assert.deepEqual(flow(b,a),[])
const clip={score:{bpm:72},frames:values(250,i=>frame(i))}
for(const n of [8,16]){
  const field=fieldReview(clip,n)
  assert.ok(field.valid&&field.seen===1&&field.cells.filter(Boolean).length>n*n*.4)
  assert.ok(field.review&&field.common.length===250)
  near(field.scale,.002,.0007)
  assert.ok(field.cells.filter(v=>Number.isFinite(v?.phase)).length>n)
}
assert.ok(fieldReview({...clip,approx:true}).cells.filter(Boolean).every(v=>v.phase===null))
assert.ok(!fieldReview({...clip,frames:[a,...clip.frames.slice(0,-1)]}).valid)
assert.ok(!fieldReview({...clip,score:{bpm:null}}).valid)
assert.ok(!fieldReview({...clip,frames:clip.frames.filter((_,i)=>i<60||i>80)}).valid)
assert.deepEqual(pathCells(8,0,27),[0,9,18,27])
let smart={rates:[]}
const score={sqi:72,bpm:73,agree:4}
for(const u of [12,14,16]){
  smart=nextCapture(smart,score,u,30,true)
  assert.equal(smart.stop,u===16)
}
assert.equal(nextCapture(smart,score,19,30,false).stop,false)
assert.equal(nextCapture(smart,{...score,bpm:100},19,30,true).rates.length,1)
assert.ok(nextCapture(smart,{},21,30,true).extended)
assert.ok(nextCapture(smart,{},30,30,true).stop)
const r=example('BIDMC03'),m=morphology(r),s=reviewState(m,r),z=editedSummary(s,r)
assert.equal(z.count,m.beats.length)
assert.ok(z.dynamics.rqa&&z.bpm>70)
assert.equal(agreementByWindow(r,m,reviewWindows(r)).length,6)
const at=s.peaks[4],moved=revise(s,{type:'move',at,x:at+1},r)
assert.equal(s.peaks[4],at)
assert.equal(moved.peaks[4],at+1)
assert.throws(()=>revise(s,{type:'add',x:at+1},r))
const removed=revise(s,{type:'remove',at},r)
assert.deepEqual(revise(removed,{type:'add',x:at},r).peaks,s.peaks)
assert.ok(editedSummary(revise(s,{type:'exclude',x:at-4,y:at+12},r),r).count<z.count)
assert.equal(editedSummary(s,{...r,approx:true}).dynamics.n,0)
const response=eventAverage(z.pairs,[0,20,40,59])
assert.equal(response.trials.length,2);assert.equal(response.mean.length,31)
assert.ok(controlValues([72,71,74,70,69,100].map(x=>({x})),'x').at(-1).flag)
assert.equal(controlValues([1,1,1,1,1,2].map(x=>({x})),'x').at(-1).flag,null)
const report=htmlReport({r:{...r,id:'<img src=x>',attribution:'<script>'},m},s,z,[])
assert.ok(report.includes('&lt;img')&&!report.includes('<script>')&&report.includes('<svg'))
const src=linkDemo(),epoch=linkedEpoch(src,null,0,'alpha',2,0,0)
assert.equal(epoch.peaks.length,14)
assert.equal(epoch.C.grid.length,16)
const back=signalTable(linkCSV(epoch))
assert.ok(back.eeg.length===1&&back.ecg&&back.ppg)
near(back.start,2,1e-5);near(back.fs,src.fs,1e-4)
const joined=linkedEpoch({...src,ecg:null,ppg:null},r,1,'beta',5,1,100,src)
near(joined.start,5,.01);near(joined.ekg[0],src.ecg[Math.round((joined.start*1.0001+1)*src.fs)],.001)
assert.throws(()=>linkedEpoch(src,r,1,'beta',5,0,8000))
assert.throws(()=>linkedEpoch({...src,ppg:null},{...r,approx:true},0,'theta',0,0,0))
assert.throws(()=>signalTable(linkCSV(epoch).replace('2.0000000','9.0000000')))
assert.throws(()=>signalTable(linkCSV(epoch).replace('time_s','bad')))
const marks=[{time:3.5,duration:.5,label:'A, "b"'}]
assert.deepEqual(annotations(annotationCSV(marks)),marks)
assert.ok(annotationCSV([{time:1,label:'=2+2'}]).includes("'="))
assert.equal(annotations('onset\tduration\ttrial_type\n3\t1\tgo')[0].time,3)
assert.equal(coherence([0],[0],1),null)
const C=coherence(epoch.envelope,epoch.envelope,32)
assert.ok(C.grid.every(row=>row[0]==null&&row.at(-1)==null))
assert.ok(C.grid.flat().filter(Number.isFinite).every(k=>k>.999))
const trial=decision(),alt=decision({ref:'qrs'})
assert.deepEqual([trial.total,trial.base.n,trial.base.ok,trial.trial.n,trial.trial.ok],[1176,95,71,185,141])
assert.deepEqual([alt.base.ok,alt.trial.ok],[88,164])
assert.equal(decision({fold:'0'}).total+decision({fold:'1'}).total,1176)
assert.equal(decision({cut:0}).trial.missing,trial.conflict+trial.weak)
assert.ok(decision({cost:10}).trial.loss>trial.trial.loss)
assert.ok(decision({tol:3}).trial.ok<=trial.trial.ok)
const head='record,subject,device,offset_s\n'
assert.equal(manifest(head+'S1,X,Y,-1.2').get('s1').offset,-1.2)
for(const bad of ['A,S1,=Y,0','A,S1,Y,0\na,S2,Y,0','A,S1,Y,','A,S1,Y,8000'])assert.throws(()=>manifest(head+bad))
const runs=values(8,i=>({source:'csv',id:'a'+i,subject:'s'+i%4,device:i>=4?'B':'A',status:'ok',windows:[{bpm:72+i,reference:72,reviewBpm:72}]}))
const summary=groups(runs)
assert.deepEqual(summary.paired,[{a:'A',b:'B',n:4,diff:4}])
const comparison=deviceSplit(runs,'A')
assert.equal(comparison.sharedExcluded,4)
assert.equal(comparison.held.subjects,4)
assert.equal(comparison.other.subjects,0)
const baseline=values(10,i=>({x:70+i,context:i%2===0?'morning':'rest'}))
const history=personalTrend(baseline)
assert.equal(history.n,5)
assert.ok(history.mae>0)
assert.deepEqual(personalTrend(baseline.concat({x:95,context:'rest'})).points.slice(0,-1),history.points)
assert.ok(summary.overall.ci&&summary.overall.measured===4)
assert.ok(pairedCSV(runs).includes(',s0,A'))
console.log('PalmPulse 6 · spatial tracking, timing, peak edits, responses, linked records, reports, policy and device cohorts passed')
