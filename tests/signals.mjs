import {videoHarmonics} from '../dist/harmonics.js'
import {extract, analyze, skin} from '../dist/rppg.js'
import {spawnSync} from 'node:child_process'
import {writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {strict as assert} from 'node:assert'
const size=180,bytes=size*size*4,fps=24,length=15
function ffmpeg(args,input){
  const p=spawnSync('ffmpeg',['-v','error','-threads','2',...args],{input,maxBuffer:100000000})
  if(p.status!==0)throw Error(p.stderr.toString())
  return p.stdout
}
const image=ffmpeg(['-i','dist/palm.webp','-vf','scale=180:180','-f','rawvideo','-pix_fmt','rgba','-'])
const skinMask=Uint8Array.from({length:size*size},(_,i)=>+skin(...image.subarray(i*4,i*4+3)))
function noiseSource(seed){
  return ()=>((seed=seed*16807%2147483647)/2147483647-.5)
}
const defaultNoise=noiseSource(137)
function trial(bpm,mode,encoded=false,{flicker=0,gray=false,random=defaultNoise}={}){
  const raw=Buffer.alloc(bytes*fps*length)
  for(let k=0;k<fps*length;k++){
    const t=k/fps,q=2*Math.PI*t*bpm/60,p=bpm?Math.sin(q)+.18*Math.sin(2*q-.25):0
    const illumination=1+.03*Math.sin(2*Math.PI*t*flicker/60)
    const shift=mode==='moving'?Math.round(Math.sin(q)*21):0
    for(let i=0;i<bytes;i+=4){
      const j=(i+4*shift+bytes)%bytes,id=k*bytes+i
      const mask=skinMask[j/4]
      const a=mode==='static'||mode==='noise'?0:(mask||mode==='light'||mode==='dark')?p*.009:0
      const light=mode==='dark' ? .05 : mode==='background'&&mask ? 1 : illumination
      const noise=mode==='noise'?7:mode==='static'?0:2
      for(let c=0;c<3;c++){
        const base=gray&&!mask?90:image[j+c]
        const val=base*light*(1+a*[.25,1,.45][c]*(mode==='weak' ? .5 : 1))+random()*noise
        raw[id+c]=Math.min(255,Math.max(0,Math.round(val)))
      }
      raw[id+3]=255
    }
  }
  let video=raw
  if(encoded){
    const clip=ffmpeg(['-f','rawvideo','-pix_fmt','rgba','-s','180x180','-r',String(fps),'-i','-','-an','-vcodec','libx264','-threads','2','-crf','16','-pix_fmt','yuv420p','-movflags','frag_keyframe+empty_moov','-f','mp4','-'],raw)
    if(process.env.FIXTURE&&bpm===74&&mode==='pulse')writeFileSync(process.env.FIXTURE,clip)
    if(process.env.FIXTURE_DIR){
      mkdirSync(process.env.FIXTURE_DIR,{recursive:true})
      writeFileSync(join(process.env.FIXTURE_DIR,[mode,bpm,flicker].join('-')+'.mp4'),clip)
    }
    video=ffmpeg(['-i','-','-pix_fmt','rgba','-f','rawvideo','-'],clip)
  }
  const frames=[]
  for(let k=0;k<fps*length;k++){
    if(mode==='dropped'&&k%5===2)continue
    frames.push(extract(video.subarray(bytes*k,bytes*(k+1)),size,size,k/fps))
  }
  const result=analyze(frames,length)
  if(encoded&&process.env.FIXTURE_DIR){
    const path=join(process.env.FIXTURE_DIR,[mode,bpm,flicker].join('-')+'.json')
    writeFileSync(path,JSON.stringify({bpm:result.bpm,status:result.code||'ok'}))
  }
  const count=result.frames[150].local?.filter(v=>v!==0).length
  console.log(mode,flicker?'flicker='+flicker:'',encoded?'H.264':'RGBA',bpm,'=>',result.bpm??result.code,result.quality,'active blocks',count||0)
  return result
}
let failures=0
for(const [bpm,mode,encoded] of [[74,'pulse',true],[54,'pulse',true],[108,'pulse',true],[144,'dropped',false],[74,'static',false],[74,'noise',false],[85,'dark',false],[74,'light',false],[76,'moving',false]]){
  const r=trial(bpm,mode,encoded)
  try{
    if(['pulse','dropped'].includes(mode)){
      assert(Math.abs(r.bpm-bpm)<1.5)
      assert(r.frames[150].local.filter(v=>v!==0).length>60)
      assert.equal(r.zones,5)
      if(mode==='pulse'&&bpm===74){
        const h=videoHarmonics(r)
        assert.equal(h.reason,null)
        assert(Math.abs(h.bpm-bpm)<1.5)
        assert(h.orders[0].cn_pct>0&&h.orders[10].cn_pct===null)
      }
    }else assert.equal(r.bpm,null)
  }catch(e){console.error(e.message,r.stats);failures++}
}
// Independent fixtures. The first seed reproduces the original H.264
// flicker regression without relying on the number of earlier random draws.
const flickerSeed=1840435030
for(const flicker of [75,37.5,40,42]){
  const r=trial(0,'global',true,{flicker,gray:flicker!==75,random:noiseSource(flickerSeed)})
  assert.equal(r.bpm,null,'Spurious pulse under global flicker at '+flicker)
  assert.equal(r.code,'light','Expected a lighting veto at '+flicker)
  assert.equal(videoHarmonics(r).reason,'quality')
  assert.ok(!r.frames.some(f=>f.local?.some(v=>v!==0)),'Rejected clips must not have a pulse map')
}
// A background that changes independently of the palm can happen to run
// at twice the true pulse rate. Compare against a steady-light control.
for(const flicker of [0,110,150,156]){
  const r=trial(75,'background',true,{flicker,random:noiseSource(137)})
  assert.ok(r.bpm!=null&&Math.abs(r.bpm-75)<1.5,'Lost the 75 BPM pulse at background rate '+flicker)
}
// A flat-frame veto must reject frozen video but preserve the weaker pulse.
const frozen=trial(0,'static',true,{random:noiseSource(137)})
assert.equal(frozen.bpm,null)
assert.equal(frozen.code,'flat')
const weak=trial(74,'weak',true,{random:noiseSource(137)})
assert.ok(weak.bpm!=null&&Math.abs(weak.bpm-74)<1.5)
assert.equal(analyze([],0).code,'short')
assert.equal(failures,0)
