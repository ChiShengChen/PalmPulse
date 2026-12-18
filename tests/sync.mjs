import {strict as assert} from 'node:assert'
import {spawnSync} from 'node:child_process'
import {writeFileSync} from 'node:fs'
import {region,sceneReference} from '../dist/sites.js'
import {extract} from '../dist/rppg.js'
import {syncDemo,syncStudy,orient,syncCSV,syncRanges,checkBoxes} from '../dist/sync.js'

const W=540,H=180,N=450,fs=30
const targets=['forehead','wrist','finger'].map((s,i)=>region(s,[i/3,0,1/3,1]))
const boxes=checkBoxes(targets,W,H)
assert.deepEqual(boxes,[[0,0,180,180],[180,0,180,180],[360,0,180,180]])
assert.throws(()=>checkBoxes([targets[0]],W,H))
assert.throws(()=>checkBoxes([targets[0],targets[0]],W,H),/重疊/)
assert.throws(()=>checkBoxes([targets[0],region('custom',[.6,0,.05,1])],W,H),/32/)
const demo=syncDemo(),s=syncStudy(demo,'simulation')
assert.deepEqual(s.pairs.map(p=>p.lagSamples),[2,3,1])
assert.ok(s.pairs.every((p,i)=>Math.abs(p.phaseDeg-[30,45,15][i])<1))
const swapped=orient(s,'C')
assert.equal(swapped.pairs[0].lagMs,-100)
assert.equal(swapped.pairs[0].phaseDeg,-s.pairs[1].phaseDeg)
assert.equal(swapped.pairs[0].coherence,s.pairs[1].coherence)
assert.equal(syncStudy([...demo,demo[1]]).pairs.length,6)
assert.equal(syncStudy([demo[0],demo[0]]).pairs[0].lagMs,0)
assert.throws(()=>syncStudy([demo[0],demo[1].slice(2)]),/時間/)
assert.throws(()=>syncStudy([demo[0],demo[1].map((f,i)=>i===3?{...f,time:.11}:f)]),/時間/)
assert.throws(()=>syncStudy([demo[0],demo[1].map((f,i)=>i===3?{...f,target:targets[0]}:f)]),/變動/)
for(const [k,change] of [['repeated',{repeated:true}],['dark',{light:0}],['reference',{cover:1,bgLight:NaN,target:targets[2]}]]){
  const r=syncStudy([demo[0],demo[1],demo[2].map(f=>({...f,...change}))])
  assert.equal(r.tracks[2].status,k)
  assert.equal(r.tracks[2].signal,null)
  assert.equal(r.pairs[0].status,'ok')
  assert.equal(r.pairs[1].lagMs,null)
  assert.equal(r.pairs[1].phaseDeg,null)
  assert.equal(r.pairs[1].coherence,null)
  assert.ok(syncCSV(r,'waves').split('\n')[1].trim().endsWith(','))
}
const other=demo[0].map((f,i)=>({...f,zones:demo[0][Math.round(1.4*i)%900].zones}))
assert.equal(syncStudy([demo[0],other]).pairs[0].status,'frequency')
const slow=syncStudy(demo.map(g=>g.filter((f,k)=>!(k%2))))
assert.equal(slow.pairs[0].lagMs,null)
assert.equal(slow.pairs[0].status,'low_rate')
assert.equal(syncStudy(demo,'video',true).pairs[0].status,'estimated')
assert.equal(syncStudy(demo.map(g=>g.filter((f,k)=>k<300||k>304))).pairs[0].status,'gaps')
const opposite=demo[1].map((f,i,g)=>({...f,zones:g[(i+888)%900].zones}))
assert.equal(syncStudy([demo[0],opposite]).pairs[0].lagMs,null)
assert.equal(syncStudy(demo.map(g=>g.slice(0,40))).pairs[0].status,'quality')
console.log('Synchronous timing, sign, overlap, 2–4 regions, weak/invalid signals and rejection passed')

// A fresh H.264 encode with three distinct textures, pulse waveforms and
// known injected offsets. No recording or subject data is needed.
function encode(args,input){
  const proc=spawnSync('ffmpeg',['-v','error','-threads','2',...args],{input,maxBuffer:240000000})
  if(proc.status!==0)throw Error(String(proc.stderr))
  return proc.stdout
}
function generate(){
  const data=Buffer.alloc(W*H*N*4)
  for(let i=0;i<N;i++){
    const pulses=[0,2,3].map((d,j)=>{
      const t=(i-d)/fs,w=2*Math.PI*1.25*t
      return 1.18*Math.sin(w)+.18*Math.sin(2*w)+.04*Math.cos(9.1*t+j)
    })
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      const j=Math.floor(x/180),dx=x%180-90,dy=y-90,q=(i*W*H+y*W+x)*4
      const p=pulses[j],v=(((7*x+19*y)%17)-8)*.7+dx*.09+dy*.04
      const on=dx**2/(74-2*j)**2+dy**2/(65+2*j)**2<1
      data[q]=on?Math.round(184+5*j+v+p):52
      data[q+1]=on?Math.round(128+2*j+v+4.3*p):63
      data[q+2]=on?Math.round(105+3*j+v+1.3*p):75
      data[q+3]=255
    }
  }
  return encode(['-f','rawvideo','-pix_fmt','rgba','-s',W+'x'+H,'-r','30','-i','-','-an','-vcodec','libx264','-threads','2','-crf','14','-pix_fmt','yuv420p','-movflags','frag_keyframe+empty_moov','-f','mp4','-'],data)
}
const movie=generate()
if(process.env.PP_SYNC_VIDEO)writeFileSync(process.env.PP_SYNC_VIDEO,movie)
const raw=encode(['-i','-','-pix_fmt','rgba','-f','rawvideo','-'],movie)
const groups=targets.map(()=>[]),px=Buffer.alloc(H*H*4)
for(let i=0;i<N;i++){
  const img=raw.subarray(i*W*H*4,(i+1)*W*H*4)
  const scene=extract(img,W,H,i/fs)
  for(const [j,[x,y,w,h]] of boxes.entries()){
    for(let k=0;k<h;k++)img.copy(px,k*w*4,((y+k)*W+x)*4,((y+k)*W+x+w)*4)
    groups[j].push(sceneReference(extract(px,w,h,i/fs),scene,targets[j]))
  }
}
const ranges=syncRanges(groups)
assert.equal(ranges.length,3)
for(const {lo,hi} of ranges){
  const r=syncStudy(groups.map(g=>g.slice(lo,hi)))
  assert.ok(r.tracks.every(t=>Math.abs(t.bpm-75)<1))
  const error=r.pairs.map((p,i)=>Math.abs(p.phaseDeg-[30,45,15][i]))
  // Report the H.264 deviation, with a limit of half a frame at 1.25 Hz.
  assert.ok(error.every(v=>v<180*1.25/fs))
  assert.deepEqual(r.pairs.map(p=>p.lagSamples),[2,3,1])
  assert.ok(r.pairs.every(p=>p.coherence>.95&&p.plv>.95))
  assert.equal(syncCSV(r).split('\n').length,4)
  assert.equal(syncCSV(r,'waves').split('\n').length,r.n+1)
  console.log('H264',hi-lo,'samples',r.pairs.map(p=>[p.from+p.to,+p.phaseDeg.toFixed(2),+p.lagMs.toFixed(2),+p.coherence.toFixed(4)]))
}

// Feed the actual decoder output through the browser reader and a mock media
// clock. Test the application callback, buffer, timestamps and cancellation.
let callback=null,k=0
const video={
  videoWidth:W,videoHeight:H,readyState:4,currentTime:0,
  requestVideoFrameCallback(fn){callback=fn;return 17},
  cancelVideoFrameCallback(id){assert.equal(id,17);callback=null}
}
globalThis.document={createElement:()=>({getContext(){
  let out
  return {
    drawImage(source,x,y,a,b,u,v,w,h){
      assert.equal(source,video)
      out=Buffer.alloc(w*h*4)
      // All three local 180px rectangles are native size. The shared
      // background is downsampled only for flicker checks.
      for(let i=0;i<h;i++){
        const start=((k*H+y+Math.floor(i*b/h))*W+x)*4
        if(w===a)raw.copy(out,i*w*4,start,start+w*4)
        else for(let j=0;j<w;j++)out.writeUInt32LE(raw.readUInt32LE(start+4*Math.floor(j*a/w)),(i*w+j)*4)
      }
    },
    getImageData(){return {data:out}}
  }
}})}
const {rollingGroups,streamGroups}=await import('../dist/sync-media.js')
const append=rollingGroups(targets),updates=[]
const stop=streamGroups(video,targets,(row,time,approx)=>{
  assert.equal(approx,false)
  assert.equal(time,k/fs)
  assert.ok(row.every(f=>f.time===time&&f.map===undefined&&f.green===undefined))
  const {groups}=append(row,time)
  if(groups)updates.push(groups)
},err=>{throw err})
for(k=1;k<N;k++)callback(0,{mediaTime:k/fs})
stop()
assert.equal(callback,null)
assert.equal(updates.length,2)
assert.equal(updates[0][0][0].time,0)
assert.ok(updates[1].every(g=>g.length===361))
for(const batch of updates)assert.deepEqual(syncStudy(batch,'camera').pairs.map(p=>p.lagSamples),[2,3,1])
console.log('Simulated camera clock, shared frame callback, rolling 12 s updates and stop passed')
