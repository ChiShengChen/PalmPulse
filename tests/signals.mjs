import {extract, analyze, skin} from '../dist/rppg.js'
import {spawnSync} from 'node:child_process'
import {writeFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
const size=180,bytes=size*size*4,fps=24,length=15
function ffmpeg(args,input){
  const p=spawnSync('ffmpeg',['-v','error','-threads','2',...args],{input,maxBuffer:100000000})
  if(p.status!==0)throw Error(p.stderr.toString())
  return p.stdout
}
const image=ffmpeg(['-i','dist/palm.webp','-vf','scale=180:180','-f','rawvideo','-pix_fmt','rgba','-'])
const skinMask=Uint8Array.from({length:size*size},(_,i)=>+skin(...image.subarray(i*4,i*4+3)))
let seed=137
const random=()=>((seed=seed*16807%2147483647)/2147483647-.5)
function trial(bpm,mode,encoded=false){
  const raw=Buffer.alloc(bytes*fps*length)
  for(let k=0;k<fps*length;k++){
    const t=k/fps,q=2*Math.PI*t*bpm/60,p=Math.sin(q)+.18*Math.sin(2*q-.25)
    const shift=mode==='moving'?Math.round(Math.sin(q)*21):0
    for(let i=0;i<bytes;i+=4){
      const j=(i+4*shift+bytes)%bytes,id=k*bytes+i
      const mask=skinMask[j/4]
      const a=mode==='static'||mode==='noise'||mode==='flicker'?0:(mask||mode==='light'||mode==='dark')?p*.009:0
      const light=mode==='dark'?.05:mode==='flicker'?1+.03*Math.sin(q):1
      const noise=mode==='noise'?7:mode==='static'?0:2
      for(let c=0;c<3;c++){
        const val=image[j+c]*light*(1+a*[.25,1,.45][c])+random()*noise
        raw[id+c]=Math.min(255,Math.max(0,Math.round(val)))
      }
      raw[id+3]=255
    }
  }
  let video=raw
  if(encoded){
    const clip=ffmpeg(['-f','rawvideo','-pix_fmt','rgba','-s','180x180','-r',String(fps),'-i','-','-an','-vcodec','libx264','-threads','2','-crf','16','-pix_fmt','yuv420p','-movflags','frag_keyframe+empty_moov','-f','mp4','-'],raw)
    if(process.env.FIXTURE&&bpm===74)writeFileSync(process.env.FIXTURE,clip)
    video=ffmpeg(['-i','-','-pix_fmt','rgba','-f','rawvideo','-'],clip)
  }
  const frames=[]
  for(let k=0;k<fps*length;k++){
    if(mode==='dropped'&&k%5===2)continue
    frames.push(extract(video.subarray(bytes*k,bytes*(k+1)),size,size,k/fps))
  }
  const result=analyze(frames,length)
  const count=result.frames[150].local?.filter(v=>v!==0).length
  console.log(mode,encoded?'H.264':'RGBA',bpm,'=>',result.bpm??result.code,result.quality,'active blocks',count||0)
  return result
}
let failures=0
for(const [bpm,mode,encoded] of [[74,'pulse',true],[54,'pulse',true],[108,'pulse',true],[144,'dropped',false],[74,'static',false],[74,'noise',false],[85,'dark',false],[74,'light',false],[75,'flicker',true],[76,'moving',false]]){
  const r=trial(bpm,mode,encoded)
  try{
    if(['pulse','dropped'].includes(mode)){
      assert(Math.abs(r.bpm-bpm)<1.5)
      assert(r.frames[150].local.filter(v=>v!==0).length>60)
      assert.equal(r.zones,5)
    }else assert.equal(r.bpm,null)
  }catch(e){console.error(e.message,r.stats);failures++}
}
assert.equal(analyze([],0).code,'short')
assert.equal(failures,0)
