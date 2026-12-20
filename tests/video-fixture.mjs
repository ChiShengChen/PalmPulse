import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {pipeline} from 'node:stream/promises'
import {strict as assert} from 'node:assert'

// Stage one source frame at a time. spawnSync otherwise copies several full RGBA movies.
async function transcode(args,source,consume){
  const p=spawn('ffmpeg',['-v','error','-threads','2',...args],{stdio:['pipe','pipe','inherit']})
  const [[code,signal]]=await Promise.all([
    once(p,'close'),pipeline(source,p.stdin),pipeline(p.stdout,consume)
  ])
  assert.equal(code,0,'ffmpeg failed '+(signal||code))
}
export async function movieFixture(width,height,fps,frames){
  const chunks=[]
  await transcode(['-f','rawvideo','-pix_fmt','rgba','-s',width+'x'+height,'-r',String(fps),'-i','-','-an',
    '-vcodec','libx264','-threads','2','-crf','14','-pix_fmt','yuv420p','-movflags','frag_keyframe+empty_moov','-f','mp4','-'],
    frames,async source=>{for await(const chunk of source)chunks.push(chunk)})
  return Buffer.concat(chunks)
}
export async function decodeFixture(movie,size){
  // The media-clock test needs random access to the original decoder output.
  const raw=Buffer.allocUnsafe(size)
  let pos=0
  await transcode(['-i','-','-pix_fmt','rgba','-f','rawvideo','-'],[movie],async source=>{
    for await(const chunk of source){
      assert.ok(pos+chunk.length<=size)
      chunk.copy(raw,pos)
      pos+=chunk.length
    }
  })
  assert.equal(pos,size)
  return raw
}
