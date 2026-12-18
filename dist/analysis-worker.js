import {contactStudy} from './contact-study.js'
import {analyzeStudy,simulate} from './research.js'
self.onmessage=e=>{
  const {frames,template,approx,pick}=e.data
  const input=template?simulate(template):frames
  const study=e.data.contact?contactStudy(input,approx,pick):analyzeStudy(input,template?'demo':'video',approx,pick)
  self.postMessage(study)
}
