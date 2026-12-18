// Same analysis as the browser, with no network or local history.
import {statSync,readFileSync} from 'node:fs'
import {example,examples,parseRecording,signalCSV} from '../dist/atlas.js'
import {report,study} from '../dist/study.js'
import {comparison} from '../dist/atlas-bench.js'

import {spec} from '../dist/encoder-spec.js'
import {probes} from '../dist/probe-results.js'
import {summarizeVectors} from '../dist/foundation-data.js'
import {eligibility,loadEncoder,networkInput} from '../dist/foundation.js'

const [source,mode,weights]=process.argv.slice(2)
if(!source||source==='--help'){
  console.log('node offline/methods.mjs <file.csv|finger.json|'+examples.join('|')+'> [--csv | --weights papagei_s.pt]')
  console.log('node offline/methods.mjs --benchmark | --probes')
}else if(source==='--probes'){
  console.log(JSON.stringify(probes,null,2))
}else if(source==='--benchmark'){
  console.log(JSON.stringify(comparison,null,2))
}else{
  if(mode&&!['--csv','--weights'].includes(mode))throw Error('Unknown option')
  if(!examples.includes(source)&&statSync(source).size>12e6)throw Error('Input exceeds 12 MB')
  const r=examples.includes(source)?example(source):parseRecording(readFileSync(source,'utf8'))
  if(mode==='--csv'&&r.x)console.log(signalCSV(r))
  else{
    const s=study(r)
    if(s.reason)process.exitCode=2
    let foundation = s.reason ? null : summarizeVectors(r)
    if(mode==='--weights'&&!s.reason){
      const reason=eligibility(r)
      if(reason)throw Error('PaPaGei-S input rejected: '+reason)
      if(!weights||statSync(weights).size!==spec.size)throw Error('Expected original papagei_s.pt')
      const bytes=readFileSync(weights)
      const encode=await loadEncoder(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))
      foundation=summarizeVectors(r,networkInput(r.x,r.fs).map(encode))
    }
    console.log(JSON.stringify({...report(r,s),foundation},null,2))
  }
}
