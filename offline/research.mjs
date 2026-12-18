// The desktop and browser runs share one research kernel. No socket or server.
import {translate} from '../dist/i18n.js'
import {createReadStream,writeFileSync} from 'node:fs'
import {createInterface} from 'node:readline'
import {join} from 'node:path'
import {analyzeStudy,csvRows} from '../dist/research.js'
const [, ,file,out,timing,lang='zh-Hant']=process.argv
const tr=value=>translate(value,lang)
const display=(key,v)=>tr(v)
const frames=[]
for await(const line of createInterface({input:createReadStream(file)})){
  const f=JSON.parse(line)
  for(const [k,Type] of [['green',Uint16Array],['map',Float32Array]]){
    const b=Buffer.from(f[k],'base64')
    if(b.byteLength!==f.W*f.H*Type.BYTES_PER_ELEMENT)throw Error('Truncated grid')
    f[k]=new Type(b.buffer,b.byteOffset,f.W*f.H)
  }
  f.bg??=NaN;f.bgLight??=NaN
  frames.push(f)
}
const study=analyzeStudy(frames,'OpenCV',timing==='estimated')
writeFileSync(join(out,'analysis.json'),JSON.stringify(study,display))
const tables=study.pulse?['windows','beats','spatial','sources']:['windows']
tables.push('experience')
for(const name of tables)writeFileSync(join(out,name+'.csv'),'\ufeff'+csvRows(study,name,tr))
const {accepted,series,pulse,bpm,range}=study
console.log(JSON.stringify({experience:study.experience,accepted,total:series.length,bpm:bpm??null,range,prv:pulse?.prv??null,
  rpm:pulse?.resp.rpm??null,reason:pulse?pulse.reason:study.missing||series.find(s=>s.reason)?.reason||'',tables},display))
