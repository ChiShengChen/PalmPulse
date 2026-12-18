// Same analysis as the browser, with no network or local history.
import {statSync,readFileSync} from 'node:fs'
import {example,examples,parseRecording,signalCSV} from '../dist/atlas.js'
import {report,study} from '../dist/study.js'
import {comparison} from '../dist/atlas-bench.js'

import {spec} from '../dist/encoder-spec.js'
import {probes} from '../dist/probe-results.js'
import {summarizeVectors} from '../dist/foundation-data.js'
import {eligibility,loadEncoder,networkInput} from '../dist/foundation.js'

import {rgbResults} from '../dist/rgb-results.js'
import {windowCSV} from '../dist/window-review.js'
import {pairedReference,compareExample,adjudicate} from '../dist/verification.js'
import {intervalCSV} from '../dist/dynamics.js'
import {validation} from '../dist/validation.js'
import {external} from '../dist/external-results.js'
import {fields30} from '../dist/field-results.js'

const [source,mode,weights,offset]=process.argv.slice(2)
function read(file){
  if(!file||statSync(file).size>12e6)throw Error('Expected a local file up to 12 MB')
  return readFileSync(file,'utf8').replace(/^\uFEFF/,'')
}
if(!source||source==='--help'){
  console.log('node offline/methods.mjs <file.csv|finger.json|'+examples.join('|')+'> [--csv | --weights papagei_s.pt]')
  console.log('node offline/methods.mjs --benchmark | --probes | --transfer | --intervals ibi.csv | --ratings ratings.json')
  console.log('node offline/methods.mjs --rgb | <sample> --paired | <source> --windows [reference.csv|sample] [offset_seconds]')
  console.log('node offline/methods.mjs signal.csv --reference reference.csv [offset_seconds]')
}else if(source==='--rgb'){
  console.log(JSON.stringify(rgbResults,null,2))
}else if(source==='--intervals'){
  console.log(JSON.stringify(intervalCSV(read(mode)),null,2))
}else if(source==='--ratings'){
  console.log(JSON.stringify(adjudicate(JSON.parse(read(mode)).ratings),null,2))
}else if(source==='--transfer'){
  console.log(JSON.stringify({validation,external},null,2))
}else if(source==='--probes'){
  console.log(JSON.stringify({...probes,additional30Hz:fields30},null,2))
}else if(source==='--benchmark'){
  console.log(JSON.stringify(comparison,null,2))
}else{
  if(mode&&!['--csv','--weights','--reference','--paired','--windows'].includes(mode))throw Error('Unknown option')
  if(!examples.includes(source)&&statSync(source).size>12e6)throw Error('Input exceeds 12 MB')
  const r=examples.includes(source)?example(source):parseRecording(readFileSync(source,'utf8'))
  if(mode==='--csv'&&r.x)console.log(signalCSV(r))
  else{
    const s=study(r)
    if(s.reason)process.exitCode=2
    if(mode==='--windows'){
      const data=!s.reason&&s.profile().audit.review
      if(!data?.total)throw Error('No complete optical windows')
      const ref=weights==='sample'?compareExample(r,s.m):weights?pairedReference(r,s.m,read(weights),Number(offset||0)):null
      console.log(windowCSV(data,ref))
      process.exitCode=0
    }else{
    let foundation = s.reason ? null : summarizeVectors(r)
    if(mode==='--weights'&&!s.reason){
      const reason=eligibility(r)
      if(reason)throw Error('PaPaGei-S input rejected: '+reason)
      if(!weights||statSync(weights).size!==spec.size)throw Error('Expected original papagei_s.pt')
      const bytes=readFileSync(weights)
      const encode=await loadEncoder(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))
      foundation=summarizeVectors(r,networkInput(r.x,r.fs).map(encode))
    }
    const referenceCheck=mode==='--paired'&&!s.reason?compareExample(r,s.m):mode==='--reference'&&!s.reason?pairedReference(r,s.m,read(weights),Number(offset||0)):null
    console.log(JSON.stringify({...report(r,s),foundation,referenceCheck},null,2))
    }
  }
}
