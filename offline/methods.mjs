// Same analysis as the browser, with no network or local history.
import {statSync,readFileSync} from 'node:fs'
import {example,examples,parseRecording,signalCSV} from '../dist/atlas.js'
import {report,study} from '../dist/study.js'
import {comparison} from '../dist/atlas-bench.js'

const [source,mode]=process.argv.slice(2)
if(!source||source==='--help'){
  console.log('node offline/methods.mjs <file.csv|finger.json|'+examples.join('|')+'> [--csv]')
  console.log('node offline/methods.mjs --benchmark')
}else if(source==='--benchmark'){
  console.log(JSON.stringify(comparison,null,2))
}else{
  if(!examples.includes(source)&&statSync(source).size>12e6)throw Error('Input exceeds 12 MB')
  const r=examples.includes(source)?example(source):parseRecording(readFileSync(source,'utf8'))
  if(mode==='--csv'&&r.x)console.log(signalCSV(r))
  else{
    const s=study(r)
    if(s.reason)process.exitCode=2
    console.log(JSON.stringify(report(r,s),null,2))
  }
}
