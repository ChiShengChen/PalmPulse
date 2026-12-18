import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {contactSession,fingerAnalysis,fingerCSV,fingerFrame} from '../dist/contact.js'
import {parsePPG} from '../dist/ppg.js'
import {translate} from '../dist/i18n.js'
import {fingerCamera} from '../dist/contact-camera.js'

const size=12
let seed=1
const noise=()=>{seed=seed*16807%2147483647;return seed/2147483647-.5}
function frame(time,rgb,jitter=0){
  const pixels=new Uint8ClampedArray(size*size*4)
  for(let i=0;i<pixels.length;i+=4){
    for(let k=0;k<3;k++)pixels[i+k]=rgb[k]+jitter*noise()
    pixels[i+3]=255
  }
  return fingerFrame(pixels,size,time)
}
const wave=(t,bpm=72)=>Math.sin(2*Math.PI*t*bpm/60)
const red=(t,bpm=72)=>[255,75-2*wave(t,bpm)-.36*wave(t,bpm*2)+.8*wave(t,13),0]
const sample=(get,fs=30,duration=15,jitter=0)=>Array.from({length:duration*fs+1},(_,i)=>{
  const t=i/fs+(i&&i<fs*duration?noise()*.009:0)
  return frame(t,get(t),jitter)
})
const analyze=(...args)=>fingerAnalysis(sample(...args))
const off=frames=>assert.equal(fingerAnalysis(frames).bpm,null)
for(const [rgb,code] of [
  [[15,9,2],'dark'],[[120,130,135],'uncovered'],[[255,249,245],'clipped'],
  [[255,0,1],'clipped'],[[240,90,87],null],[[255,96,0],null]
])assert.equal(frame(0,rgb).code,code)
for(const fs of [15,24,30])for(const bpm of [45,55,74,86,120,156,180]){
  const r=analyze(t=>red(t,bpm),fs,15,3)
  assert.ok(Math.abs(r.bpm-bpm)<=1,[fs,bpm,r.bpm,r.code].join(' / '))
  assert.equal(r.channel,'G')
  assert.equal(r.fps,fs)
  assert.ok(r.signal.every(Number.isFinite))
  if(bpm===74){
    const parsed=parsePPG(fingerCSV(r))
    assert.equal(parsed.demo,false)
    assert.equal(parsed.bpm,74)
  }
}
const channelR=analyze(t=>[156-2*wave(t,99),41,13])
assert.equal(channelR.channel,'R')
assert.ok(Math.abs(channelR.bpm-99)<1)
assert.equal(analyze(t=>[255,54,32-2*wave(t,90)]).channel,'B')
off(sample(t=>[220,65,22]))
off(sample(t=>red(t,33)))
off(sample(t=>red(t,202)))
off(sample(t=>red(t,76),30,7))
off(sample(t=>red(t,t>7?126:80)))
off(sample(t=>[220,65+4*wave(t,80),24+2*wave(t,120)]))
off(sample(t=>t>12?[255,75,0]:red(t)))
assert.equal(analyze(t=>red(t),9).code,'slow')
assert.equal(analyze(t=>[191,82,46].map(v=>v*(1+.04*wave(t,78))),30,15,1).code,'flicker')
for(let i=0;i<40;i++)off(sample(()=>[202,90,40].map(v=>v+noise()*5),30,i<20?8:15,2))
const broken=sample(t=>red(t))
broken.splice(100,13)
assert.equal(fingerAnalysis(broken).code,'gap')
const repeated=sample(t=>red(t))
repeated[12].time=repeated[11].time
off(repeated)

const s=contactSession()
let last
for(let i=0;i<=330;i++){
  last=s.push(frame(i/30,red(i/30)))
  if(i<270)assert.equal(last.bpm,null)
}
assert.ok(last.bpm&&!last.done&&s.preview().length)
assert.equal(s.push(frame(11.05,[101,112,123])).bpm,null)
assert.equal(s.preview().length,0)
assert.equal(s.push(frame(11.1,red(11.1))).code,'settling')
assert.equal(s.push(frame(11.14,[211,107,12])).code,'motion')
assert.equal(s.push(frame(11.18,red(11.18))).code,'settling')
assert.equal(s.push(frame(12,red(12))).code,'gap')
for(let i=0;i<=490;i++){
  last=s.push(frame(13+i/30,red(i/30)))
  if(last.done)break
}
assert.ok(last.done&&last.seconds>=15&&Math.abs(last.bpm-72)<1)
console.log('Contact PPG · 21 rate/frame-rate combinations, RGB selection, CSV round-trip, exposure, motion, flicker, noise, loss and recovery passed')

// Fake only browser APIs. Exercise the actual controller with deterministic
// deadlines, including the case when a permission prompt resolves late.
const timers=new Map()
let timer=0
globalThis.setTimeout=(fn,ms)=>{timers.set(++timer,{fn,ms});return timer}
globalThis.clearTimeout=id=>timers.delete(id)
globalThis.document={createElement:()=>({getContext:()=>({})})}
function fake(options={}){
  let stops=0,ended,mode=false,cancelled=0,callback
  const calls=[]
  const track={kind:'video',stop(){stops++},getCapabilities:()=>({torch:options.available??true}),
    getSettings:()=>({facingMode:'environment',torch:mode}),
    async applyConstraints(c){
      const requested=(c.advanced?.[0]||c).torch
      calls.push(requested)
      if(options.fail)throw Error('Lamp unavailable')
      if(!options.ignore)mode=requested
    }}
  const stream={getTracks:()=>[track],getVideoTracks:()=>[track]}
  const video={play:async()=>{},pause(){},requestVideoFrameCallback(fn){callback=fn;return 1},cancelVideoFrameCallback(){cancelled++}}
  const camera=fingerCamera({media:{async getUserMedia(c){
    assert.equal(c.audio,false)
    assert.equal(c.video.facingMode.exact,'environment')
    if(options.wait)await options.wait
    return stream
  }},video,torch:true,devices(){},state(){},finish(code){ended=code}})
  return {camera,calls,video,track,frame:()=>callback(500,{mediaTime:0}),read:()=>({stops,ended,mode,cancelled})}
}
for(const options of [{ignore:true},{fail:true},{available:false}]){
  const test=fake(options)
  await test.camera.start()
  assert.equal(test.read().ended,'noLight')
  assert.equal(test.read().stops,1)
  assert.equal(test.video.srcObject,null)
  assert.equal(timers.size,0)
}
for(const [deadline,code] of [[30000,'timeout'],[7000,'interrupted']]){
  const test=fake()
  await test.camera.start()
  assert.deepEqual(test.calls,[true])
  Array.from(timers.values()).find(x=>x.ms===deadline).fn()
  test.camera.stop()
  assert.deepEqual(test.read(),{stops:1,ended:code,mode:false,cancelled:1})
  assert.deepEqual(test.calls,[true,false])
  assert.equal(timers.size,0)
}
let allow
const test=fake({wait:new Promise(resolve=>{allow=resolve})})
const pending=test.camera.start()
test.camera.stop()
allow()
await pending
assert.equal(test.read().stops,1)
assert.equal(test.calls.length,0)
assert.equal(timers.size,0)
const labels=readFileSync(new URL('../dist/contact-ui.js',import.meta.url),'utf8')
for(const [,label] of labels.matchAll(/'([^'\n]*\p{Script=Han}[^'\n]*)'/gu)){
  assert.doesNotMatch(translate(label,'en'),/\p{Script=Han}/u,label)
}
console.log('Contact camera · deadlines, unsupported torch, silent constraints, late stream release and labels passed')
