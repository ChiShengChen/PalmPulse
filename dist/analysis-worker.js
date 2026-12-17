import {analyzeStudy,simulate} from './research.js'
self.onmessage=e=>{
  const {frames,template,approx,pick}=e.data
  const input=template?simulate(template):frames
  const study=analyzeStudy(input,template?'demo':'video',approx,pick)
  self.postMessage(study)
}
