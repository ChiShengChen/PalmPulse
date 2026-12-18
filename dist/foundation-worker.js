import {loadEncoder,networkInput} from './foundation.js'

// One file per job. A source change or cancellation terminates the worker.
self.onmessage=async({data:{file,x,fs}})=>{
  try{
    const encode=await loadEncoder(await file.arrayBuffer())
    const batch=networkInput(x,fs),rows=[]
    for(const frame of batch){
      rows.push(encode(frame))
      self.postMessage({done:rows.length,total:batch.length})
    }
    self.postMessage({rows})
  }catch(e){self.postMessage({error:e.message})}
}
