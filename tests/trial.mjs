import assert from 'node:assert/strict'
import {batchFrame} from '../dist/sites.js'
import {extract} from '../dist/rppg.js'
import {demonstration} from '../dist/studio-spatial.js'
import {manifest} from '../dist/palm-policy.js'
import {clipPair,clipWindows} from '../dist/clip-review.js'
import {alignClock,auditMovie,runFile} from '../dist/studio-protocol.js'
import {contactReference,contactWindow} from '../dist/trial-reference.js'
import {compareClip,trialWindow} from '../dist/trial.js'
import {candidates,metrics,pairedTrial,trialRows,trialCSV} from '../dist/trial-stats.js'
import {journalRows} from '../dist/trial-journal.js'
import {evidence7} from '../dist/trial-evidence.js'
import {stimulus} from '../research/stress7.mjs'
const seq=(n,f)=>Array.from({length:n},(_,i)=>f(i))
const rows=[
  {subject:'A',reference:70,v7:65,video_v6:70},
  {subject:'A',reference:null,v7:92,video_v6:70},
  {subject:'B',reference:70,v7:77,video_v6:null},
  {subject:'C',reference:70,v7:null,video_v6:85,status:'weak'},
  {subject:'D',reference:70,v7:75,video_v6:null}]
const pr=pairedTrial(rows)
assert.deepEqual(pr,pairedTrial(rows))
assert.deepEqual(pr.common,{n:1,a:0,b:5})
assert.deepEqual(pr.reasons,{weak:1})
assert.equal(pr.b.eligible,4)
assert.equal(pr.b.hit,2)
assert.equal(pr.b.loss,1.25)
assert.equal(pr.delta,25)
assert(pr.interval)
assert.equal(pairedTrial(rows.slice(0,4)).interval,null)
assert.equal(pairedTrial([...rows,{reference:80}]).subjectCount,null)
assert.equal(metrics([{reference:null,v7:75}],'v7').yield,null)
assert.equal(metrics([{reference:88}],'v7').mae,null)
assert.equal(Object.keys(evidence7).length,12)
const primary=evidence7.all_all.pairs.video_v6
assert.deepEqual([primary.a.total,primary.subjectCount,primary.a.eligible,primary.common.n],[288,14,223,9])
assert.deepEqual([primary.a.hit,primary.a.bad,primary.b.hit,primary.b.bad],[7,2,21,9])
assert(primary.interval[0]>0&&primary.b.loss>primary.a.loss)
assert(evidence7.all_all.pairs.pooled.delta<0)
for(const name of candidates)for(const key of ['total','eligible','hit','bad','withheld']){
  const expected=evidence7.all_all.all[name][key]
  for(const strata of [['front_all','left_all','right_all'],['all_before','all_after']])
    assert.equal(strata.reduce((n,k)=>n+evidence7[k].all[name][key],0),expected)
}
const header='record,subject,device,offset_s,condition,tone\n'
const entry=manifest(header+'ABC,Person_01,Phone,0,dim,unknown').get('abc')
assert.deepEqual(entry,{subject:'Person_01',device:'Phone',offset:0,condition:'dim',tone:'unknown'})
for(const tag of ['=1','x\n',',','-2','<X>','a'.repeat(29),''])assert.throws(()=>manifest(header+'ABC,S01,A,0,'+tag+',unknown'))
const log={day:'2026-07-07',task:'view',seconds:2.5,lang:'zh',rating:3}
assert.deepEqual(journalRows({getItem:()=>JSON.stringify([{...log,video:'do not store'},{...log,rating:5}])}),[log])
const csv=trialCSV(trialRows([{id:'secret.mp4',...entry,device:'=A',trials:rows}]))
assert(!csv.includes('secret.mp4')&&csv.includes("\"'=A\"")&&csv.includes('Person_01'))
const contact=(bpm,off=0)=>'time_s,ppg\n'+seq(4000,i=>[off+i/100,Math.sin(2*Math.PI*bpm*i/6000)].join(',')).join('\n')
const wave=contact(74,1)
const pp=contactReference(wave,1)
assert(Math.abs(contactWindow(pp.ref,0).reference-74)<1)
assert.equal(contactWindow(pp.ref.filter(w=>w.time<3||w.time>4),0).status,'gap')
assert.equal(contactWindow(contactReference(contact(0)).ref,0).status,'flat')
assert.equal(contactWindow(pp.ref,40).reference,null)
assert.throws(()=>contactReference(wave.replace('1.01,','1,')))
assert.throws(()=>contactReference(wave,5000))
assert.throws(()=>contactReference(wave.replace(',ppg',',ecg')))
const pixels=new Uint8ClampedArray(200*200*4)
for(let i=0;i<40000;i++)pixels.set(Math.hypot(i%200-100,Math.floor(i/200)-100)<80?[186,128,106,255]:[12,15,21,255],4*i)
const movie={...demonstration(extract(pixels,200,200,0)),bpm:74}
const ref=alignClock(wave,1,40,41)
const base=clipPair(clipWindows(movie),'\uFEFF'+ref.text,ref.offset)
const run=auditMovie(movie,wave,1)
assert.equal(run.type,'ppg')
assert.deepEqual(run.trials.map(w=>w.video_v6),base.windows.map(w=>w.bpm))
const compact=movie.frames.map(batchFrame)
assert(!('map' in compact[0])&&!('zoneIndex' in compact[0]))
assert.deepEqual(auditMovie({...movie,frames:compact},wave,1).trials,run.trials)
const shifted=auditMovie(movie,contact(90))
assert.deepEqual(run.trials.map(w=>w.v7),shifted.trials.map(w=>w.v7))
assert(Math.abs(shifted.trials[0].reference-90)<1&&Math.abs(run.trials[0].v7-74)<1)
assert.equal(run.trials[2].v7,null)
assert.throws(()=>compareClip({...movie,offline:true}))
assert.equal(trialWindow(movie.frames.slice(0,100)).status,'timing')
assert.equal(trialWindow(movie.frames.slice(0,300).map(w=>({...w,cover:.8}))).status,'framing')
let freed=false
const mock=await runFile({file:{name:'A.mp4'},reference:{text:async()=>wave}},{aborted:false},null,1,null,
  {loadVideo:()=>({video:1,duration:40}),scan:(...args)=>{assert.equal(args[5],false);return movie},release:()=>{freed=true}})
assert(freed)
assert.deepEqual(mock.trials,run.trials)
for(const kind of ['flicker','movement','flat'])assert.equal(stimulus(kind,74,3759).v7,null)
for(const kind of ['clean','dim','slip','irregular'])assert(Math.abs(stimulus(kind,74,3759).v7-74)<1)
console.log('7.0 · locked study, controls, clocks, raw contact PPG, abstentions, CSV, privacy and batch passed')
