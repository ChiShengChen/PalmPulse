import {clipWindows,clipPair,clipCSV} from '../dist/clip-review.js'
// Two independent test signals in one image. No human data or anatomical claims.
import {strict as assert} from 'node:assert'
import {spawnSync} from 'node:child_process'
import {writeFileSync} from 'node:fs'
import {sites,region,pixelBox,sceneReference,siteFields} from '../dist/sites.js'
import {extract,analyze} from '../dist/rppg.js'
import {windowScore} from '../dist/physio.js'
import {analyzeStudy,csvRows} from '../dist/research.js'

for(const site of Object.keys(sites)){
  const target=region(site),[x,y,w,h]=pixelBox(target,1280,720)
  assert.ok(x>=0&&y>=0&&w>=32&&h>=32&&x+w<=1280&&y+h<=720)
  assert.equal(siteFields(target).pulse_site,site)
}
for(const bad of [[.8,.1,.3,.2],[-1,0,.2,.2],[0,0,0,1],[0,0,1,NaN],[1,2]]){
  assert.throws(()=>region('custom',bad))
}
assert.throws(()=>region('unknown'))
assert.throws(()=>region('auto',[0,0,1,1]))
assert.deepEqual(pixelBox(region('cheek',[.11,.12,.3,.51]),181,371),[20,45,54,189])
const fps=24,N=15*fps,W=360,H=180,n=W*H*4
const raw=Buffer.alloc(n*N)
const pulses=[72,108]
for(let i=0;i<N;i++){
  const stim=pulses.map(rate=>Math.sin(2*Math.PI*rate*i/(60*fps)))
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const k=i*n+4*(y*W+x),left=x<180,dx=x%180-90,dy=y-90
    const pulse=stim[left?0:1]
    const active=dx*dx/75**2+dy*dy/69**2<1
    const grain=((x*17+y*19)%13)-6
    const v=grain+dx*.09+dy*.05
    raw[k]=active?Math.round(190+v+pulse):60
    raw[k+1]=active?Math.round(132+v+4*pulse):68
    raw[k+2]=active?Math.round(110+v+1.3*pulse):80
    raw[k+3]=255
  }
}
function ffmpeg(args,input){
  const p=spawnSync('ffmpeg',['-v','error','-threads','2',...args],{input,maxBuffer:128000000})
  if(p.status!==0)throw Error(p.stderr.toString())
  return p.stdout
}
const movie=ffmpeg(['-f','rawvideo','-pix_fmt','rgba','-s','360x180','-r','24','-i','-','-an','-vcodec','libx264','-threads','2','-crf','14','-pix_fmt','yuv420p','-movflags','frag_keyframe+empty_moov','-f','mp4','-'],raw)
if(process.env.PP_SITE_VIDEO)writeFileSync(process.env.PP_SITE_VIDEO,movie)
const rgba=ffmpeg(['-i','-','-pix_fmt','rgba','-f','rawvideo','-'],movie)
const frames=[[],[]],box=Buffer.alloc(180*180*4)
for(let i=0;i<N;i++){
  const image=rgba.subarray(i*n,(i+1)*n),t=i/fps
  const scene=extract(image,W,H,t)
  for(const side of [0,1]){
    const target=region('custom',[.5*side,0,.5,1])
    const [x,y,w,h]=pixelBox(target,W,H)
    for(let j=0;j<h;j++)image.copy(box,j*w*4,((y+j)*W+x)*4,((y+j)*W+x+w)*4)
    frames[side].push(sceneReference(extract(box,w,h,t),scene,target))
  }
}
for(const side of [0,1]){
  const list=frames[side],expected=pulses[side]
  const r=analyze(list,15)
  assert.ok(Math.abs(r.bpm-expected)<=1,'Unexpected pulse '+r.bpm+' '+r.reason)
  const segments=clipWindows(r)
  assert.equal(segments.accepted,1)
  assert.equal(segments.unused,5)
  const synced=clipPair(segments,'time_s,bpm\n'+Array.from({length:10},(_,i)=>(i+2)+','+expected).join('\n'),2)
  assert.equal(synced.paired,1)
  assert.ok(synced.mae<=1)
  assert.equal(clipCSV(synced).split('\r\n').length,2)
  assert.equal(clipWindows({...r,bpm:null}).windows[0].bpm,null)
  assert.equal(clipWindows({...r,offline:true}).approximate,true)
  const win=windowScore(list.slice(0,289))
  assert.ok(Math.abs(win.bpm-expected)<=1)
  const study=analyzeStudy(list)
  assert.ok(Math.abs(study.bpm-expected)<=1)
  assert.deepEqual(study.target.roi,[.5*side,0,.5,1])
  assert.deepEqual(study.experience.target,r.target)
  for(const kind of ['windows','spatial','beats','experience','sources']){
    const csv=csvRows(study,kind)
    assert.ok(csv.includes('pulse_site,roi_x,roi_y,roi_width,roi_height'))
    assert.ok(csv.includes('custom,'+(.5*side)+',0,0.5,1'))
  }
  console.log('Selected half',side,'target',expected,'BPM, recovered',r.bpm,'window',win.bpm,'study',study.bpm)
}
const modified=fn=>analyze(frames[0].map(f=>({...f,...fn(f)})),15,false)
assert.equal(modified(()=>({cover:1,bgLight:NaN})).code,'reference')
assert.equal(modified(()=>({cover:1})).bpm,72)
assert.equal(modified(()=>({cover:.04})).code,'region')
assert.equal(modified(f=>({bgLight:4+.03*Math.sin(2*Math.PI*72*f.time/60)})).code,'light')
console.log('ROI bounds, exports, selected-window and scene reference checks passed')
